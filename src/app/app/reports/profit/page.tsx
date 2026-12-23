import Link from 'next/link';
import { AlertTriangle, ArrowLeft, Scale, Target, TrendingDown, TrendingUp, Wallet } from 'lucide-react';
import { requireAuth } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { fmtDate, lkr, num } from '@/lib/utils';
import { Badge, Card, PageHeader, Progress, Stat } from '@/components/ui';

export const dynamic = 'force-dynamic';

const PERIODS = { month: 'This month', last_month: 'Last month', '30d': 'Last 30 days', '90d': 'Last 90 days' } as const;
type PeriodKey = keyof typeof PERIODS;

function periodRange(key: PeriodKey) {
  const now = new Date();
  if (key === 'month') return { from: new Date(now.getFullYear(), now.getMonth(), 1), to: new Date(now.getFullYear(), now.getMonth() + 1, 1) };
  if (key === 'last_month') return { from: new Date(now.getFullYear(), now.getMonth() - 1, 1), to: new Date(now.getFullYear(), now.getMonth(), 1) };
  const days = key === '90d' ? 90 : 30;
  return { from: new Date(now.getTime() - days * 86400000), to: new Date(now.getTime() + 60000) };
}
const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Supabase returns at most 1000 rows per request; page through the rest. */
async function fetchAll<T>(make: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: any }>) {
  const out: T[] = [];
  for (let page = 0; page < 50; page++) {
    const { data, error } = await make(page * 1000, page * 1000 + 999);
    if (error || !data?.length) break;
    out.push(...data);
    if (data.length < 1000) break;
  }
  return out;
}

type Row = { key: string; productId: string | null; name: string; qty: number; revenue: number; cost: number; profit: number; zeroCost: boolean };

export default async function ProfitPage({ searchParams }: { searchParams: Promise<{ period?: string; sort?: string }> }) {
  const sp = await searchParams;
  const ctx = await requireAuth();
  const period: PeriodKey = (sp.period && sp.period in PERIODS ? sp.period : 'month') as PeriodKey;
  const sort = sp.sort === 'margin' || sp.sort === 'revenue' || sp.sort === 'loss' ? sp.sort : 'profit';
  const { from, to } = periodRange(period);
  const inclusive = (ctx.tenant as any).tax_mode === 'inclusive';
  const supabase = await createClient();
  const storeId = ctx.activeStore.id;

  const [items, sales, { data: expenses }, { data: payroll }, { data: kinds }] = await Promise.all([
    fetchAll<any>((a, b) => supabase.from('sale_items').select('product_id,name,qty,line_total,cost_price,tax_rate,sales!inner(store_id,created_at,status)')
      .eq('sales.store_id', storeId).eq('sales.status', 'completed').gte('sales.created_at', from.toISOString()).lt('sales.created_at', to.toISOString()).range(a, b)),
    fetchAll<any>((a, b) => supabase.from('sales').select('discount').eq('store_id', storeId).eq('status', 'completed').gte('created_at', from.toISOString()).lt('created_at', to.toISOString()).range(a, b)),
    supabase.from('expenses').select('amount,category').eq('tenant_id', ctx.tenant.id).or(`store_id.eq.${storeId},store_id.is.null`).gte('paid_at', ymd(from)).lt('paid_at', ymd(to)),
    supabase.from('payroll_runs').select('net_amount,status').eq('tenant_id', ctx.tenant.id).or(`store_id.eq.${storeId},store_id.is.null`).in('status', ['approved', 'paid']).gte('period_end', ymd(from)).lt('period_end', ymd(to)),
    supabase.from('products').select('id,kind').eq('tenant_id', ctx.tenant.id),
  ]);

  // Services and packages often have no stock cost, so only flag physical products.
  const isProduct = new Map((kinds || []).map((k: any) => [k.id, (k.kind || 'product') === 'product']));
  const byProduct = new Map<string, Row>();
  for (const i of items) {
    const line = Number(i.line_total);
    const rate = Number(i.tax_rate) || 0;
    const revenue = inclusive ? line / (1 + rate / 100) : line;
    const cost = Number(i.cost_price) * Number(i.qty);
    const key = i.product_id || `name:${i.name}`;
    const r = byProduct.get(key) || { key, productId: i.product_id, name: i.name, qty: 0, revenue: 0, cost: 0, profit: 0, zeroCost: false };
    r.qty += Number(i.qty); r.revenue += revenue; r.cost += cost; r.profit += revenue - cost;
    if (Number(i.cost_price) === 0 && i.product_id && isProduct.get(i.product_id) !== false) r.zeroCost = true;
    byProduct.set(key, r);
  }
  const rows = [...byProduct.values()];
  const margin = (r: Row) => (r.revenue ? (r.profit / r.revenue) * 100 : 0);
  rows.sort((a, b) => sort === 'margin' ? margin(b) - margin(a) : sort === 'revenue' ? b.revenue - a.revenue : sort === 'loss' ? a.profit - b.profit : b.profit - a.profit);

  const revenue = rows.reduce((s, r) => s + r.revenue, 0);
  const gross = rows.reduce((s, r) => s + r.profit, 0);
  const discounts = sales.reduce((s, x) => s + Number(x.discount || 0), 0);
  const expenseTotal = (expenses || []).reduce((s: number, e: any) => s + Number(e.amount), 0);
  const payrollTotal = (payroll || []).reduce((s: number, p: any) => s + Number(p.net_amount), 0);
  const fixed = expenseTotal + payrollTotal;
  const contribution = gross - discounts;
  const marginRatio = revenue > 0 ? contribution / revenue : 0;
  const net = contribution - fixed;
  const breakeven = marginRatio > 0 ? fixed / marginRatio : null;
  const lossMakers = rows.filter((r) => r.profit < 0);
  const zeroCost = rows.filter((r) => r.zeroCost);

  // Pace for the current month: how much more is needed per remaining day.
  const now = new Date();
  const daysInPeriod = Math.max(1, Math.round((to.getTime() - from.getTime()) / 86400000));
  const daysLeft = period === 'month' ? Math.max(0, new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate() - now.getDate() + 1) : 0;
  const stillNeeded = breakeven !== null ? Math.max(0, breakeven - revenue) : null;

  const expenseByCat = new Map<string, number>();
  for (const e of expenses || []) expenseByCat.set((e as any).category || 'Other', (expenseByCat.get((e as any).category || 'Other') || 0) + Number((e as any).amount));
  const q = (extra: Record<string, string>) => `/app/reports/profit?${new URLSearchParams({ period, sort, ...extra })}`;

  return (
    <div>
      <Link href="/app/reports" className="mb-3 inline-flex items-center gap-1 text-xs font-semibold text-muted"><ArrowLeft size={13} /> Reports</Link>
      <PageHeader kicker="Profit & breakeven" title="What each item really earns" description={`${PERIODS[period]} at ${ctx.activeStore.name} · ${fmtDate(from)} to ${fmtDate(new Date(Math.min(to.getTime() - 1, now.getTime())))}. Revenue is shown before tax.`} />

      <div className="mb-3 flex flex-wrap gap-1.5">{(Object.keys(PERIODS) as PeriodKey[]).map((k) => <Link key={k} href={`/app/reports/profit?period=${k}&sort=${sort}`} className={`pill ${period === k ? 'border-ink bg-ink text-white' : ''}`}>{PERIODS[k]}</Link>)}</div>

      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
        <Stat label="Revenue" value={lkr(revenue, true)} hint={`${num(rows.reduce((s, r) => s + r.qty, 0))} units sold`} icon={<Wallet size={15} />} />
        <Stat label="Gross profit" value={lkr(contribution, true)} hint={`${revenue ? Math.round(marginRatio * 100) : 0}% after ${lkr(discounts, true)} discounts`} tone={contribution >= 0 ? 'good' : 'bad'} icon={<TrendingUp size={15} />} />
        <Stat label="Running costs" value={lkr(fixed, true)} hint={`Expenses ${lkr(expenseTotal, true)} · payroll ${lkr(payrollTotal, true)}`} icon={<Scale size={15} />} />
        <Stat label="Net profit" value={lkr(net, true)} hint={net >= 0 ? 'Above breakeven' : 'Below breakeven'} tone={net >= 0 ? 'good' : 'bad'} icon={net >= 0 ? <TrendingUp size={15} /> : <TrendingDown size={15} />} />
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-[1.2fr_.8fr]">
        <Card>
          <div className="flex items-center gap-2 text-sm font-semibold"><Target size={15} className="text-blue" /> Breakeven</div>
          {fixed === 0 ? <p className="mt-2 text-sm text-muted">No expenses or approved payroll recorded for this period, so every rupee of gross profit is profit. Add rent, power and wages in <Link href="/app/money" className="font-semibold text-blue">Money</Link> to see your breakeven point.</p>
            : breakeven === null ? <p className="mt-2 text-sm text-rose">Your items are not making a gross profit yet, so no amount of sales covers the running costs. Check prices and costs below.</p>
            : <>
              <div className="mt-3 flex flex-wrap items-baseline justify-between gap-2"><div><div className="text-[10px] font-semibold uppercase tracking-[.12em] text-muted">Sales needed to cover costs</div><div className="mt-1 text-2xl font-semibold tracking-[-.03em]">{lkr(breakeven)}</div></div><Badge tone={revenue >= breakeven ? 'teal' : 'amber'}>{revenue >= breakeven ? 'Breakeven reached' : `${Math.round((revenue / breakeven) * 100)}% there`}</Badge></div>
              <div className="mt-3"><Progress value={revenue} max={breakeven} tone={revenue >= breakeven ? 'teal' : 'amber'} /></div>
              <div className="mt-3 grid gap-2 text-[12px] sm:grid-cols-3">
                <div className="rounded-xl bg-paper p-3"><div className="text-[10px] text-muted">Sold so far</div><div className="font-semibold">{lkr(revenue)}</div></div>
                <div className="rounded-xl bg-paper p-3"><div className="text-[10px] text-muted">Still needed</div><div className="font-semibold">{lkr(stillNeeded)}</div></div>
                <div className="rounded-xl bg-paper p-3"><div className="text-[10px] text-muted">{period === 'month' ? `Per day, ${daysLeft} days left` : 'Per day needed'}</div><div className="font-semibold">{lkr(period === 'month' ? (daysLeft ? (stillNeeded || 0) / daysLeft : 0) : breakeven / daysInPeriod)}</div></div>
              </div>
              <p className="mt-3 text-[11px] text-muted">Every LKR 100 of sales leaves about LKR {(marginRatio * 100).toFixed(0)} after the cost of goods. Breakeven = running costs ÷ that margin.</p>
            </>}
        </Card>
        <Card>
          <div className="text-[10px] font-semibold uppercase tracking-[.12em] text-muted">Running costs this period</div>
          <div className="mt-3 space-y-2">
            {[...expenseByCat.entries()].sort((a, b) => b[1] - a[1]).map(([cat, v]) => <div key={cat} className="flex justify-between text-[12px]"><span className="text-muted">{cat}</span><span className="font-semibold">{lkr(v)}</span></div>)}
            {payrollTotal ? <div className="flex justify-between text-[12px]"><span className="text-muted">Payroll (approved / paid)</span><span className="font-semibold">{lkr(payrollTotal)}</span></div> : null}
            {!fixed ? <div className="text-xs text-muted">Nothing recorded.</div> : null}
          </div>
          {lossMakers.length || zeroCost.length ? <div className="mt-4 space-y-2 border-t border-line pt-3">
            {lossMakers.length ? <div className="flex gap-2 text-[11px] text-rose"><AlertTriangle size={13} className="mt-0.5 shrink-0" /> {lossMakers.length} item{lossMakers.length === 1 ? ' sells' : 's sell'} below cost. <Link href={q({ sort: 'loss' })} className="font-semibold underline">Show</Link></div> : null}
            {zeroCost.length ? <div className="flex gap-2 text-[11px] text-amber"><AlertTriangle size={13} className="mt-0.5 shrink-0" /> {zeroCost.length} item{zeroCost.length === 1 ? ' has' : 's have'} no cost price, so profit looks higher than it is.</div> : null}
          </div> : null}
        </Card>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <div className="text-sm font-semibold">Profit per item</div>
        <div className="flex flex-wrap gap-1.5">{([['profit', 'Most profit'], ['margin', 'Best margin'], ['revenue', 'Most revenue'], ['loss', 'Least profit']] as const).map(([k, l]) => <Link key={k} href={q({ sort: k })} className={`pill ${sort === k ? 'border-ink bg-ink text-white' : ''}`}>{l}</Link>)}</div>
      </div>
      <div className="mt-2 table-wrap rounded-2xl border border-line bg-white">
        <table className="table">
          <thead><tr><th>Item</th><th className="text-right">Sold</th><th className="text-right">Revenue</th><th className="text-right">Cost</th><th className="text-right">Profit</th><th className="text-right">Margin</th><th className="text-right">Profit / unit</th><th className="text-right">Share of profit</th></tr></thead>
          <tbody>
            {rows.map((r) => {
              const m = margin(r);
              return <tr key={r.key}>
                <td>{r.productId ? <Link href={`/app/inventory/${r.productId}`} className="font-semibold hover:text-blue">{r.name}</Link> : <span className="font-semibold">{r.name}</span>}{r.zeroCost ? <div className="text-[10px] text-amber">No cost price set</div> : null}</td>
                <td className="text-right text-[12px]">{num(r.qty, r.qty % 1 ? 2 : 0)}</td>
                <td className="text-right text-[12px]">{lkr(r.revenue)}</td>
                <td className="text-right text-[12px] text-muted">{lkr(r.cost)}</td>
                <td className={`text-right text-[12px] font-semibold ${r.profit < 0 ? 'text-rose' : ''}`}>{lkr(r.profit)}</td>
                <td className={`text-right text-[11px] ${m < 0 ? 'text-rose' : m < 15 ? 'text-amber' : 'text-teal'}`}>{m.toFixed(0)}%</td>
                <td className="text-right text-[12px]">{lkr(r.qty ? r.profit / r.qty : 0)}</td>
                <td className="text-right text-[11px] text-muted">{gross > 0 && r.profit > 0 ? `${Math.round((r.profit / gross) * 100)}%` : '—'}</td>
              </tr>;
            })}
            {!rows.length ? <tr><td colSpan={8} className="py-10 text-center text-sm text-muted">No completed sales in this period.</td></tr> : null}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-[10px] text-muted">Cost uses the cost price saved on each sale line, so later price changes do not rewrite history. Bill-level discounts are taken off gross profit above, not per item.</p>
    </div>
  );
}
