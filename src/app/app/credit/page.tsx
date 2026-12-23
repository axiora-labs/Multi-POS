import Link from 'next/link';
import { AlertCircle, ArrowRight, CircleDollarSign, Download, MessageCircle, Wallet } from 'lucide-react';
import { requireAuth } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { recordCreditPayment } from '@/app/actions';
import { fmtDate, lkr, num } from '@/lib/utils';
import { Badge, Flash, PageHeader, Stat } from '@/components/ui';

export const dynamic = 'force-dynamic';

export default async function CreditPage({ searchParams }: { searchParams: Promise<{ customer?: string; error?: string; message?: string }> }) {
  const sp = await searchParams;
  const ctx = await requireAuth();
  const supabase = await createClient();
  const [{ data: balances }, { data: entries }, { data: customers }] = await Promise.all([
    supabase.from('v_credit_balances').select('*').eq('tenant_id', ctx.tenant.id).order('balance', { ascending: false }),
    supabase.from('credit_entries').select('*, customer:customers(name,phone)').eq('tenant_id', ctx.tenant.id).order('created_at', { ascending: false }).limit(120),
    supabase.from('customers').select('id,name,phone,credit_limit').eq('tenant_id', ctx.tenant.id).eq('is_active', true).order('name'),
  ]);
  const rows = (balances || []).filter((b: any) => Number(b.balance) > 0);
  const selected = sp.customer ? rows.find((r: any) => r.customer_id === sp.customer) : null;
  const total = rows.reduce((s: number, r: any) => s + Number(r.balance), 0);
  const today = new Date().toISOString().slice(0, 10);
  const overdue = (entries || []).filter((e: any) => e.type === 'charge' && e.due_date && e.due_date < today).reduce((s: number, e: any) => s + Number(e.amount), 0);
  const aging = { current: 0, d30: 0, d60: 0, d90: 0 };
  for (const e of entries || []) {
    if (e.type !== 'charge' || !e.due_date) continue;
    const days = Math.floor((Date.now() - new Date(e.due_date).getTime()) / 86400000);
    if (days <= 0) aging.current += Number(e.amount); else if (days <= 30) aging.d30 += Number(e.amount); else if (days <= 60) aging.d60 += Number(e.amount); else aging.d90 += Number(e.amount);
  }
  const visibleEntries = selected ? (entries || []).filter((e: any) => e.customer_id === selected.customer_id) : entries || [];
  return (
    <div>
      <PageHeader kicker="Naya potha" title="Credit book" description="Every charge, payment and due date in one ledger. Collect politely, before it becomes a problem." actions={<Link href="/api/export?type=credit" className="btn-soft btn-sm"><Download size={14} /> Export</Link>} />
      <Flash error={sp.error} message={sp.message} />
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
        <Stat label="Outstanding" value={lkr(total, true)} hint={`${rows.length} customers`} tone={total ? 'warn' : 'good'} icon={<CircleDollarSign size={15} />} />
        <Stat label="Overdue charges" value={lkr(overdue, true)} hint="Past their due date" tone={overdue ? 'bad' : 'good'} icon={<AlertCircle size={15} />} />
        <Stat label="1–30 days" value={lkr(aging.d30, true)} hint="Watch this bucket" tone="warn" icon={<Wallet size={15} />} />
        <Stat label="60+ days" value={lkr(aging.d60 + aging.d90, true)} hint="Escalate" tone={aging.d60 + aging.d90 ? 'bad' : 'good'} icon={<MessageCircle size={15} />} />
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-[1.25fr_.75fr]">
        <div className="table-wrap rounded-2xl border border-line bg-white">
          <table className="table">
            <thead><tr><th>Customer</th><th>Phone</th><th className="text-right">Balance</th><th>Oldest due</th><th></th></tr></thead>
            <tbody>
              {rows.map((r: any) => {
                const phone = (r.phone || '').replace(/[^0-9]/g, '');
                return <tr key={r.customer_id} className="hover:bg-paper/50"><td><Link href={`/app/credit?customer=${r.customer_id}`} className="font-semibold hover:text-blue">{r.name}</Link></td><td className="text-[11px]">{r.phone || '—'}</td><td className="text-right text-[12px] font-semibold text-amber">{lkr(r.balance)}</td><td className="text-[11px]">{r.oldest_due ? fmtDate(r.oldest_due) : '—'}</td><td className="text-right">{phone ? <a href={`https://wa.me/${phone}?text=${encodeURIComponent(`Hello ${r.name}, a friendly reminder from ${ctx.tenant.name}: your credit balance is ${lkr(r.balance)}. Please let us know when you can settle. Thank you.`)}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[10px] font-semibold text-teal"><MessageCircle size={11} /> Remind</a> : null}</td></tr>;
              })}
              {!rows.length ? <tr><td colSpan={5} className="py-10 text-center text-sm text-muted">No outstanding credit. Good.</td></tr> : null}
            </tbody>
          </table>
        </div>
        <div className="space-y-3">
          <div className="card p-4 sm:p-5">
            <div className="text-sm font-semibold">Record a payment</div>
            <p className="mt-1 text-[11px] text-muted">Cash, card or bank transfer. It posts to the customer ledger immediately.</p>
            <form action={recordCreditPayment} className="mt-3 space-y-3">
              <div><label className="label">Customer</label><select name="customer_id" className="select" defaultValue={selected?.customer_id || ''} required><option value="">Choose customer</option>{(customers || []).map((c: any) => <option key={c.id} value={c.id}>{c.name} · {lkr(rows.find((r:any)=>r.customer_id===c.id)?.balance || 0)}</option>)}</select></div>
              <div><label className="label">Amount</label><input name="amount" type="number" step="0.01" min="0.01" className="input" placeholder="0.00" required /></div>
              <div><label className="label">Note</label><input name="note" className="input" placeholder="Cash received by…" /></div>
              <button className="btn-primary w-full">Post payment <ArrowRight size={14} /></button>
            </form>
          </div>
          <div className="card p-4 sm:p-5">
            <div className="text-[10px] font-semibold uppercase tracking-[.12em] text-muted">Aging</div>
            <div className="mt-3 space-y-2 text-[11px]">{[['Current', aging.current],['1–30 days', aging.d30],['31–60 days', aging.d60],['60+ days', aging.d90]].map(([l,v]) => <div key={l as string} className="flex items-center justify-between"><span className="text-muted">{l}</span><span className="font-semibold">{lkr(v as number)}</span></div>)}</div>
          </div>
        </div>
      </div>

      <div className="mt-3 table-wrap rounded-2xl border border-line bg-white">
        <div className="flex items-center justify-between border-b border-line px-4 py-3.5"><div><div className="text-[10px] font-semibold uppercase tracking-[.12em] text-muted">{selected ? `${selected.name} · ledger` : 'Recent credit activity'}</div><div className="text-[11px] text-muted">{visibleEntries.length} entries</div></div>{selected ? <Link href="/app/credit" className="text-[10px] font-semibold text-blue">Clear filter</Link> : null}</div>
        <table className="table">
          <thead><tr><th>Date</th><th>Customer</th><th>Type</th><th>Note</th><th className="text-right">Amount</th><th>Due</th></tr></thead>
          <tbody>
            {visibleEntries.slice(0, 30).map((e: any) => { const c = Array.isArray(e.customer) ? e.customer[0] : e.customer; return <tr key={e.id}><td className="text-[11px] text-muted">{fmtDate(e.created_at)}</td><td className="text-[11px] font-medium">{c?.name || '—'}</td><td><Badge tone={e.type === 'payment' ? 'teal' : e.type === 'charge' ? 'amber' : 'default'}>{e.type}</Badge></td><td className="max-w-[220px] truncate text-[11px] text-muted"><Link href={`/app/credit/${e.id}`} className="hover:text-blue">{e.note || 'Edit entry'}</Link></td><td className={`text-right text-[12px] font-semibold ${e.type === 'payment' ? 'text-teal' : 'text-ink'}`}>{e.type === 'payment' ? '−' : ''}{lkr(Math.abs(e.amount))}</td><td className="text-[10px] text-muted">{e.due_date ? fmtDate(e.due_date) : '—'}</td></tr>; })}
            {!visibleEntries.length ? <tr><td colSpan={6} className="py-10 text-center text-sm text-muted">No credit activity yet.</td></tr> : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
