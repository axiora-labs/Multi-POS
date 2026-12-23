import Link from 'next/link';
import {
  ArrowRight, ArrowUpRight, CircleDollarSign, CloudRain, Newspaper, PackagePlus,
  ReceiptText, ShoppingCart, Sparkles, Sun, TrendingUp, Users
} from 'lucide-react';
import { requireAuth, can } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { getWeather } from '@/lib/weather';
import { getModuleOnboarding, progress } from '@/lib/onboarding';
import { industryPreset, mergeSettings } from '@/lib/industry';
import { fmtDate, lkr, num } from '@/lib/utils';
import { BriefCard } from '@/components/brief-card';
import { PageHeader, Stat, Badge, Card } from '@/components/ui';
import type { Brief } from '@/lib/types';

export const dynamic = 'force-dynamic';

function startISO(daysAgo = 0) {
  const d = new Date(); d.setDate(d.getDate() - daysAgo);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}T00:00:00+05:30`;
}

export default async function DashboardPage() {
  const ctx = await requireAuth();
  const settings = mergeSettings(ctx.tenant.business_settings, ctx.tenant.category);
  const preset = industryPreset(ctx.tenant.category);
  const supabase = await createClient();
  const storeId = ctx.activeStore.id;
  const tenantId = ctx.tenant.id;
  const today = new Date().toISOString().slice(0, 10);
  const firstName = (ctx.profile?.full_name || 'there').split(' ')[0];

  const [{ data: todaySales }, { data: recent }, { data: stockRows }, { data: creditRows }, { data: briefRow }, { data: news }, { count: productCount }, snapshotRes, weather] = await Promise.all([
    supabase.from('sales').select('total,status').eq('store_id', storeId).gte('created_at', startISO(0)),
    supabase.from('sales').select('*, customer:customers(name,phone)').eq('store_id', storeId).order('created_at', { ascending: false }).limit(6),
    supabase.from('stock_levels').select('quantity, product:products(id,name,reorder_level,unit,is_active,track_stock)').eq('store_id', storeId),
    supabase.from('v_credit_balances').select('*').eq('tenant_id', tenantId).order('balance', { ascending: false }).limit(5),
    supabase.from('ai_briefs').select('output_json').eq('store_id', storeId).eq('brief_date', today).maybeSingle(),
    supabase.from('news_posts').select('id,title,category,summary,published_at').eq('status', 'published').order('published_at', { ascending: false }).limit(3),
    supabase.from('products').select('id', { count: 'exact', head: true }).eq('tenant_id', tenantId).eq('is_active', true),
    supabase.rpc('get_brief_snapshot', { p_store_id: storeId }),
    getWeather(ctx.activeStore.district || ''),
  ]);

  const snapshot = (snapshotRes.data || {}) as any;
  const completedToday = (todaySales || []).filter((s) => s.status === 'completed');
  const todayTotal = completedToday.reduce((s, x) => s + Number(x.total), 0);
  const billsToday = completedToday.length;
  const weekSales = Number(snapshot.seven_day_sales || 0);
  const weekCount = Number(snapshot.seven_day_count || 0);
  const creditTotal = Number(snapshot.credit_outstanding || 0);
  const lowStock = (stockRows || []).map((r: any) => ({ ...r, product: Array.isArray(r.product) ? r.product[0] : r.product }))
    .filter((r: any) => r.product?.is_active && r.product?.track_stock && Number(r.quantity) <= Number(r.product.reorder_level))
    .sort((a: any, b: any) => Number(a.quantity) - Number(b.quantity)).slice(0, 4);
  const credit = (creditRows || []).filter((c: any) => Number(c.balance) > 0).slice(0, 3);
  const initialBrief = briefRow?.output_json ? { ...(briefRow.output_json as Brief), cached: true } : null;
  const hasProducts = (productCount || 0) > 0;
  const setupModules = await getModuleOnboarding(ctx, supabase);
  const setupProgress = progress(setupModules.flatMap((m) => m.steps));

  const days = Array.from({ length: 7 }).map((_, i) => {
    const d = new Date(); d.setDate(d.getDate() - (6 - i));
    const key = d.toISOString().slice(0, 10);
    const total = (snapshot.week_series || []).find((x: any) => x.date === key)?.total || 0;
    return { key, label: d.toLocaleDateString('en-LK', { weekday: 'short' }), total: Number(total) };
  });
  const chartMax = Math.max(1, ...days.map((d) => d.total));
  const rainSoon = weather.days.slice(0, 2).some((d) => d.rain >= 60);
  const rainAt3 = weather.hours.find((h) => new Date(h.time).getHours() === 15);

  if (!hasProducts) {
    return (
      <div>
        <PageHeader kicker={fmtDate(new Date())} title={`Welcome, ${firstName}.`} description={`Your ${preset.label.toLowerCase()} workspace is ready. Let's add your first real ${preset.catalogSingular.toLowerCase()}.`} />
        <div className="grid gap-3 lg:grid-cols-[1.25fr_.75fr]">
          <Card className="border-blue/15 bg-[#F5F9FF] p-6 sm:p-8">
            <div className="flex h-11 w-11 items-center justify-center rounded-[14px] bg-white text-blue shadow-sm"><PackagePlus size={20} /></div>
            <h2 className="mt-4 text-2xl font-semibold tracking-[-.04em]">Three small steps. Then you can bill.</h2>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted">No sample products. No fake customers. Everything in Axiora will be what you put here.</p>
            <div className="mt-6 space-y-2.5">
              {[
                { href: '/setup?step=1', n: '1', title: preset.firstItemTitle, body: preset.firstItemHint },
                { href: '/setup?step=2', n: '2', title: 'Add a customer (optional)', body: 'For credit or a purchase history.' },
                { href: '/app/sell', n: '3', title: 'Ring your first bill', body: 'Cash, card, QR or credit.' },
              ].map((s) => <Link key={s.n} href={s.href} className="flex items-center gap-4 rounded-[16px] border border-line bg-white p-4 transition hover:-translate-y-0.5 hover:shadow-soft"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-soft text-[11px] font-semibold">{s.n}</span><div className="min-w-0 flex-1"><div className="text-[13px] font-semibold">{s.title}</div><div className="text-[11px] text-muted">{s.body}</div></div><ArrowRight size={15} className="text-muted" /></Link>)}
            </div>
            <div className="mt-5 flex flex-wrap gap-2"><Link href="/setup?step=1" className="btn-primary">{preset.firstItemTitle} <ArrowRight size={14} /></Link><Link href="/app/get-started" className="btn-soft">Open setup guide</Link><Link href="/app/insights" className="btn-soft">See what Axiora does <Sparkles size={14} /></Link></div>
          </Card>
          <div className="space-y-3">
            <Card>
              <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[.12em] text-muted"><Sparkles size={13} className="text-blue" /> Your AI, when you need it</div>
              <p className="mt-2 text-sm font-semibold leading-snug">It will read your real sales, stock, credit and weather.</p>
              <p className="mt-1.5 text-[12px] leading-relaxed text-muted">Once you add products and sales, Ask Axiora turns them into three clear actions. It never invents numbers, and it only runs when you tap the button.</p>
              <Link href="/app/insights" className="mt-3 inline-flex items-center gap-1 text-[11px] font-semibold text-blue">Open Ask Axiora <ArrowUpRight size={12} /></Link>
            </Card>
            <Card>
              <div className="flex items-start justify-between"><div><div className="text-[10px] font-semibold uppercase tracking-[.12em] text-muted">Weather · {weather.district}</div><div className="mt-1 text-xl font-semibold tracking-[-.03em]">{weather.current.temp}°C</div><div className="text-[11px] text-muted">{weather.current.label}</div>{rainAt3 ? <div className="mt-1 text-[9px] text-blue">3pm · {rainAt3.rain_probability}% rain</div> : null}</div><div className="rounded-[12px] bg-amber/10 p-2 text-amber">{rainSoon ? <CloudRain size={18} /> : <Sun size={18} />}</div></div>
              <div className="mt-3 grid grid-cols-3 gap-1.5">{weather.days.slice(0, 3).map((d) => <div key={d.date} className="rounded-[10px] bg-soft p-2 text-center"><div className="text-[9px] text-muted">{new Date(d.date).toLocaleDateString('en-LK', { weekday: 'short' })}</div><div className="mt-1 text-[12px] font-semibold">{d.max}°</div><div className="text-[9px] text-blue">{d.rain}%</div></div>)}</div>
            </Card>
            <Card className="p-0"><div className="border-b border-line px-4 py-3 text-[10px] font-semibold uppercase tracking-[.12em] text-muted">Business news</div><div className="divide-y divide-line">{(news || []).slice(0, 2).map((n: any) => <Link key={n.id} href={`/app/news?post=${n.id}`} className="block px-4 py-3 hover:bg-soft"><div className="text-[9px] font-semibold text-blue">{n.category}</div><div className="mt-1 text-[12px] font-semibold leading-snug">{n.title}</div></Link>)}</div></Card>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      <PageHeader kicker={`${fmtDate(new Date())} · ${ctx.tenant.name}`} title={`Good morning, ${firstName}.`} description={lowStock.length ? `${lowStock.length} item${lowStock.length === 1 ? '' : 's'} need a reorder soon. Here is your day.` : 'A clear view of your shop today.'} actions={<><Link href="/app/sell" className="btn-primary btn-sm"><ShoppingCart size={14} /> Open till</Link><Link href="/app/inventory?add=1#add-product" className="btn-soft btn-sm">Add {preset.catalogSingular.toLowerCase()}</Link></>} />
      {setupProgress.pct < 100 ? <Link href="/app/get-started" className="mb-4 flex flex-col gap-2 rounded-[18px] border border-blue/15 bg-[#F5F9FF] px-4 py-3 transition hover:border-blue/30 sm:flex-row sm:items-center sm:justify-between"><div><div className="text-[10px] font-semibold uppercase tracking-[.1em] text-blue">Finish setting up</div><div className="mt-0.5 text-[12px] font-semibold">{setupProgress.done} of {setupProgress.total} small steps done</div></div><span className="text-[11px] font-semibold text-blue">Open setup guide <span aria-hidden>→</span></span></Link> : null}

      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
        <Stat label="Sales today" value={lkr(todayTotal)} hint={`${billsToday} bill${billsToday === 1 ? '' : 's'}`} icon={<ReceiptText size={15} />} />
        <Stat label="Last 7 days" value={lkr(weekSales, true)} hint={`${weekCount} bill${weekCount === 1 ? '' : 's'}`} icon={<TrendingUp size={15} />} />
        <Stat label="Credit outstanding" value={lkr(creditTotal, true)} hint={`${snapshot.overdue_count || 0} overdue`} tone={creditTotal ? 'warn' : 'good'} icon={<CircleDollarSign size={15} />} />
        {preset.trackStock ? <Stat label="Low stock" value={num(lowStock.length)} hint={lowStock.length ? 'Needs a reorder' : 'All good'} tone={lowStock.length ? 'warn' : 'good'} icon={<PackagePlus size={15} />} /> : <Stat label={settings.catalog_label} value={productCount || 0} hint="Services and packages" tone="good" icon={<PackagePlus size={15} />} />}
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-[1.4fr_.8fr]">
        <div className="min-w-0 space-y-3">
          <BriefCard storeId={storeId} initial={initialBrief} enabled={can(ctx, 'ai.brief')} />

          <Card>
            <div className="flex items-center justify-between"><div><div className="text-[10px] font-semibold uppercase tracking-[.12em] text-muted">Last 7 days</div><div className="mt-1 text-lg font-semibold tracking-[-.03em]">{lkr(weekSales)}</div></div><Badge tone="teal">{weekCount} bill{weekCount === 1 ? '' : 's'}</Badge></div>
            {weekSales > 0 ? <div className="mt-5 flex h-32 items-end gap-2 sm:gap-3">{days.map((d) => <div key={d.key} className="flex flex-1 flex-col items-center gap-1.5"><div className="flex h-24 w-full items-end rounded-[6px] bg-soft"><div className="w-full rounded-[6px] bg-blue/80" style={{ height: `${Math.max(5, (d.total / chartMax) * 100)}%` }} /></div><span className="text-[9px] text-muted">{d.label}</span></div>)}</div> : <div className="mt-4 rounded-[16px] bg-soft p-6 text-center"><div className="text-sm font-semibold">No bills yet.</div><p className="mt-1 text-[11px] text-muted">Ring your first sale and this chart starts building itself.</p><Link href="/app/sell" className="btn-primary btn-sm mt-3">Open the till <ArrowRight size={12} /></Link></div>}
          </Card>

          <Card className="p-0">
            <div className="flex items-center justify-between border-b border-line px-4 py-3.5 sm:px-5"><div><div className="text-[10px] font-semibold uppercase tracking-[.12em] text-muted">Recent bills</div><div className="text-[11px] text-muted">Latest at {ctx.tenant.name}</div></div><Link href="/app/reports" className="text-[11px] font-semibold text-blue">View reports</Link></div>
            <div className="table-wrap"><table className="table min-w-[600px]"><thead><tr><th>Receipt</th><th>Customer</th><th>Payment</th><th className="text-right">Total</th><th className="text-right">Time</th></tr></thead><tbody>
              {(recent || []).map((s: any) => <tr key={s.id}><td><Link href={`/receipt/${s.id}`} className="whitespace-nowrap font-semibold hover:text-blue">{s.receipt_no}</Link></td><td>{(Array.isArray(s.customer) ? s.customer[0] : s.customer)?.name || 'Walk-in'}</td><td><Badge tone={s.payment_method === 'credit' ? 'amber' : s.payment_method === 'card' ? 'blue' : 'default'}>{s.payment_method}</Badge></td><td className="text-right font-semibold">{lkr(s.total)}</td><td className="text-right text-[11px] text-muted">{new Date(s.created_at).toLocaleTimeString('en-LK', { hour: '2-digit', minute: '2-digit' })}</td></tr>)}
              {!recent?.length ? <tr><td colSpan={5} className="py-8 text-center text-sm text-muted">Your first bill will appear here.</td></tr> : null}
            </tbody></table></div>
          </Card>
        </div>

        <div className="min-w-0 space-y-3">
          <Card className="p-0">
            <div className="flex items-center justify-between border-b border-line px-4 py-3.5"><div><div className="text-[10px] font-semibold uppercase tracking-[.12em] text-muted">Needs attention</div><div className="text-[11px] text-muted">Small things, today</div></div></div>
            <div className="divide-y divide-line">
              {preset.trackStock ? lowStock.map((r: any) => <div key={r.product.id} className="flex items-center justify-between gap-3 px-4 py-3"><div className="min-w-0"><div className="truncate text-[12px] font-semibold">{r.product.name}</div><div className="text-[10px] text-muted">Reorder at {r.product.reorder_level} {r.product.unit}</div></div><span className={`text-[12px] font-semibold ${Number(r.quantity) <= 0 ? 'text-rose' : 'text-[#B26A00]'}`}>{num(r.quantity)} {r.product.unit}</span></div>) : null}
              {!lowStock.length ? <div className="px-4 py-5 text-[11px] text-muted">{preset.trackStock ? 'Stock levels look healthy.' : 'No stock tracking needed for this trade. Add services or packages instead.'}</div> : null}
              {credit.map((c: any) => <div key={c.customer_id} className="flex items-center justify-between gap-3 px-4 py-3"><div className="min-w-0"><div className="truncate text-[12px] font-semibold">{c.name}</div><div className="text-[10px] text-muted">Credit balance</div></div><span className="text-[12px] font-semibold text-[#B26A00]">{lkr(c.balance)}</span></div>)}
            </div>
            <div className="flex divide-x divide-line border-t border-line text-[10px] font-semibold"><Link href="/app/inventory" className="flex-1 px-3 py-3 text-center text-ink hover:bg-soft">{preset.trackStock ? 'Reorder stock' : 'Open catalog'}</Link><Link href="/app/credit" className="flex-1 px-3 py-3 text-center text-ink hover:bg-soft">Open credit book</Link></div>
          </Card>

          <Card>
            <div className="flex items-start justify-between"><div><div className="text-[10px] font-semibold uppercase tracking-[.12em] text-muted">Weather · {weather.district}</div><div className="mt-1 text-xl font-semibold tracking-[-.03em]">{weather.current.temp}°C</div><div className="text-[11px] text-muted">{weather.current.label}</div>{rainAt3 ? <div className="mt-1 text-[9px] text-blue">3pm · {rainAt3.rain_probability}% rain</div> : null}</div><div className="rounded-[12px] bg-amber/10 p-2 text-amber">{rainSoon ? <CloudRain size={18} /> : <Sun size={18} />}</div></div>
            <div className="mt-3 grid grid-cols-3 gap-1.5">{weather.days.slice(0, 3).map((d) => <div key={d.date} className="rounded-[10px] bg-soft p-2 text-center"><div className="text-[9px] text-muted">{new Date(d.date).toLocaleDateString('en-LK', { weekday: 'short' })}</div><div className="mt-1 text-[12px] font-semibold">{d.max}°</div><div className="text-[9px] text-blue">{d.rain}%</div></div>)}</div>
            <Link href="/app/insights" className="mt-3 inline-flex items-center gap-1 text-[11px] font-semibold text-blue">Ask what this means <ArrowRight size={12} /></Link>
          </Card>

          <Card className="p-0"><div className="flex items-center justify-between border-b border-line px-4 py-3.5"><div className="text-[10px] font-semibold uppercase tracking-[.12em] text-muted">Business news</div><Link href="/app/news" className="text-[10px] font-semibold text-blue">All</Link></div><div className="divide-y divide-line">{(news || []).map((n: any) => <Link key={n.id} href={`/app/news?post=${n.id}`} className="block px-4 py-3 hover:bg-soft"><div className="text-[9px] font-semibold text-blue">{n.category}</div><div className="mt-1 text-[12px] font-semibold leading-snug">{n.title}</div></Link>)}</div></Card>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {[{ href: '/app/sell', icon: ShoppingCart, label: 'Ring a bill' }, { href: '/app/inventory', icon: PackagePlus, label: `Add ${preset.catalogSingular.toLowerCase()}` }, { href: '/app/customers', icon: Users, label: 'Customers' }, { href: '/app/insights', icon: Sparkles, label: 'Ask Axiora' }].map((a) => <Link key={a.href} href={a.href} className="card flex items-center gap-2.5 p-3.5 text-[11px] font-semibold transition hover:-translate-y-0.5"><span className="rounded-[10px] bg-soft p-2 text-ink"><a.icon size={15} /></span>{a.label}</Link>)}
      </div>
    </div>
  );
}
