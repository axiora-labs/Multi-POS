import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowRight, Banknote, CreditCard, Download, ReceiptText, TrendingDown, TrendingUp, Wallet } from 'lucide-react';
import { requireAuth } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { addExpense, addOtherIncome } from '@/app/actions';
import { mergeModuleSettings } from '@/lib/module-settings';
import { fmtDate, lkr, num } from '@/lib/utils';
import { Badge, Flash, PageHeader, Stat } from '@/components/ui';

export const dynamic = 'force-dynamic';

export default async function MoneyPage({ searchParams }: { searchParams: Promise<{ error?: string; message?: string }> }) {
  const sp = await searchParams;
  const ctx = await requireAuth();
  if (ctx.role === 'cashier') redirect('/app');
  const moduleSettings = mergeModuleSettings(ctx.tenant.module_settings);
  const supabase = await createClient();
  const month = new Date(); month.setDate(1);
  const monthISO = month.toISOString().slice(0, 10);
  const [{ data: expenses }, { data: incomes }, { data: sales }] = await Promise.all([
    supabase.from('expenses').select('*').eq('tenant_id', ctx.tenant.id).order('paid_at', { ascending: false }).limit(40),
    supabase.from('other_incomes').select('*').eq('tenant_id', ctx.tenant.id).order('received_at', { ascending: false }).limit(40),
    supabase.from('sales').select('id,receipt_no,total,tax,payment_method,created_at,status,payments(method,amount,card_type,card_network)').eq('store_id', ctx.activeStore.id).gte('created_at', monthISO).order('created_at', { ascending: false }).limit(80),
  ]);
  const monthSales = (sales||[]).filter((s:any)=>s.status==='completed');
  const salesTotal = monthSales.reduce((s:number,x:any)=>s+Number(x.total),0);
  const taxTotal = monthSales.reduce((s:number,x:any)=>s+Number(x.tax),0);
  const expenseTotal = (expenses||[]).filter((e:any)=>e.paid_at >= monthISO).reduce((s:number,e:any)=>s+Number(e.amount),0);
  const incomeTotal = (incomes||[]).filter((e:any)=>e.received_at >= monthISO).reduce((s:number,e:any)=>s+Number(e.amount),0);
  const net = salesTotal + incomeTotal - expenseTotal;
  const mix = new Map<string, number>();
  const cardMix = new Map<string, number>();
  for (const s of monthSales) {
    const pays = Array.isArray(s.payments) ? s.payments : [];
    for (const p of pays) {
      mix.set(p.method, (mix.get(p.method)||0) + Number(p.amount));
      if (p.method === 'card') cardMix.set(`${p.card_type || 'card'} · ${p.card_network || 'other'}`, (cardMix.get(`${p.card_type || 'card'} · ${p.card_network || 'other'}`)||0) + Number(p.amount));
    }
  }
  return (
    <div>
      <PageHeader kicker="Money" title="Income, expenses & bills" description="Sales, other income, expenses and the day-to-day cash picture." actions={<Link href="/api/export?type=sales" className="btn-soft btn-sm"><Download size={14} /> Sales CSV</Link>} />
      <Flash error={sp.error} message={sp.message} />
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
        <Stat label="Sales this month" value={lkr(salesTotal, true)} hint={`${monthSales.length} bills`} icon={<Banknote size={15} />} />
        <Stat label="Other income" value={lkr(incomeTotal, true)} hint="Rent, scrap, services" icon={<TrendingUp size={15} />} />
        <Stat label="Expenses" value={lkr(expenseTotal, true)} hint="Rent, utilities, transport" tone="warn" icon={<TrendingDown size={15} />} />
        <Stat label="Net this month" value={lkr(net, true)} hint={`VAT collected ${lkr(taxTotal, true)}`} tone={net >= 0 ? 'good' : 'bad'} icon={<Wallet size={15} />} />
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-2">
        <div className="card p-0"><div className="border-b border-line px-4 py-3.5 text-[10px] font-semibold uppercase tracking-[.12em] text-muted">Payment mix</div><div className="space-y-3 p-4">{Array.from(mix.entries()).sort((a,b)=>b[1]-a[1]).map(([k,v])=><div key={k}><div className="flex justify-between text-[11px]"><span className="capitalize text-muted">{k}</span><span className="font-semibold">{lkr(v)}</span></div><div className="mt-1 h-1.5 rounded-full bg-soft"><div className="h-full rounded-full bg-[#34C759]" style={{width:`${salesTotal?Math.min(100,v/salesTotal*100):0}%`}} /></div></div>)}{!mix.size?<div className="text-xs text-muted">No card or cash payments yet.</div>:null}</div></div>
        <div className="card p-0"><div className="border-b border-line px-4 py-3.5 text-[10px] font-semibold uppercase tracking-[.12em] text-muted">Card mix · debit / credit</div><div className="space-y-3 p-4">{Array.from(cardMix.entries()).sort((a,b)=>b[1]-a[1]).map(([k,v])=><div key={k} className="flex justify-between text-[11px]"><span className="capitalize text-muted">{k}</span><span className="font-semibold">{lkr(v)}</span></div>)}{!cardMix.size?<div className="text-xs text-muted">No card payments this month.</div>:null}</div></div>
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-2">
        <div className="card p-4"><div className="text-sm font-semibold">Record an expense</div><form id="add-expense" action={addExpense} className="mt-3 grid gap-2 scroll-mt-24 sm:grid-cols-2"><div className="sm:col-span-2"><label className="label">Description</label><input name="description" className="input" placeholder="Example: Electricity bill" required /></div><div><label className="label">Amount</label><input name="amount" type="number" min="0.01" step="0.01" className="input" required /></div><div><label className="label">Category</label><select name="category" className="select">{moduleSettings.money.expense_categories.map((c)=><option key={c}>{c}</option>)}</select></div><div><label className="label">Paid on</label><input name="paid_at" type="date" className="input" defaultValue={new Date().toISOString().slice(0,10)} /></div><div><label className="label">Method</label><select name="method" className="select" defaultValue={moduleSettings.money.default_payment_method}><option value="cash">Cash</option><option value="bank">Bank</option><option value="card">Card</option></select></div><div className="sm:col-span-2"><button className="btn-primary btn-sm">Save expense</button></div></form></div>
        <div className="card p-4"><div className="text-sm font-semibold">Record other income</div><form id="add-income" action={addOtherIncome} className="mt-3 grid gap-2 scroll-mt-24 sm:grid-cols-2"><div className="sm:col-span-2"><label className="label">Source</label><input name="source" className="input" placeholder="Example: Rent from upstairs" required /></div><div><label className="label">Amount</label><input name="amount" type="number" min="0.01" step="0.01" className="input" required /></div><div><label className="label">Received on</label><input name="received_at" type="date" className="input" defaultValue={new Date().toISOString().slice(0,10)} /></div><div className="sm:col-span-2"><label className="label">Description</label><input name="description" className="input" /></div><div className="sm:col-span-2"><button className="btn-primary btn-sm">Save income</button></div></form></div>
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-3">
        <div className="table-wrap rounded-[22px] border border-line bg-white"><div className="border-b border-line px-4 py-3.5 text-[10px] font-semibold uppercase tracking-[.12em] text-muted">Expenses</div><table className="table"><thead><tr><th>Date</th><th>Description</th><th className="text-right">Amount</th></tr></thead><tbody>{(expenses||[]).map((e:any)=><tr key={e.id}><td className="text-[11px] text-muted">{fmtDate(e.paid_at)}</td><td><Link href={`/app/money/expenses/${e.id}`} className="text-[12px] font-medium hover:text-blue">{e.description}</Link><div className="text-[9px] text-muted">{e.category}</div></td><td className="text-right font-semibold">{lkr(e.amount)}</td></tr>)}{!expenses?.length?<tr><td colSpan={3} className="py-6 text-center text-xs text-muted">No expenses yet.</td></tr>:null}</tbody></table></div>
        <div className="table-wrap rounded-[22px] border border-line bg-white"><div className="border-b border-line px-4 py-3.5 text-[10px] font-semibold uppercase tracking-[.12em] text-muted">Other income</div><table className="table"><thead><tr><th>Date</th><th>Source</th><th className="text-right">Amount</th></tr></thead><tbody>{(incomes||[]).map((e:any)=><tr key={e.id}><td className="text-[11px] text-muted">{fmtDate(e.received_at)}</td><td><Link href={`/app/money/incomes/${e.id}`} className="text-[12px] font-medium hover:text-blue">{e.source}</Link><div className="text-[9px] text-muted">{e.method}</div></td><td className="text-right font-semibold">{lkr(e.amount)}</td></tr>)}{!incomes?.length?<tr><td colSpan={3} className="py-6 text-center text-xs text-muted">No other income yet.</td></tr>:null}</tbody></table></div>
        <div className="table-wrap rounded-[22px] border border-line bg-white"><div className="border-b border-line px-4 py-3.5 text-[10px] font-semibold uppercase tracking-[.12em] text-muted">Bills this month</div><table className="table"><thead><tr><th>Receipt</th><th>Payment</th><th className="text-right">Total</th></tr></thead><tbody>{monthSales.slice(0,12).map((s:any)=><tr key={s.id}><td><Link href={`/receipt/${s.id}`} className="font-semibold hover:text-blue">{s.receipt_no}</Link><div className="text-[9px] text-muted">{fmtDate(s.created_at)}</div></td><td><Badge tone={s.payment_method==='credit'?'amber':s.payment_method==='card'?'blue':'default'}>{s.payment_method}</Badge></td><td className="text-right font-semibold">{lkr(s.total)}</td></tr>)}{!monthSales.length?<tr><td colSpan={3} className="py-6 text-center text-xs text-muted">No bills this month.</td></tr>:null}</tbody></table></div>
      </div>
    </div>
  );
}
