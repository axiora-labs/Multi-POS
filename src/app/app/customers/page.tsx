import Link from 'next/link';
import { ArrowRight, CircleDollarSign, Download, MessageCircle, Plus, Search, UserPlus, Users } from 'lucide-react';
import { requireAuth } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { createCustomer } from '@/app/actions';
import { mergeModuleSettings } from '@/lib/module-settings';
import { lkr, num } from '@/lib/utils';
import { Badge, Flash, PageHeader, Stat } from '@/components/ui';

export const dynamic = 'force-dynamic';

export default async function CustomersPage({ searchParams }: { searchParams: Promise<{ q?: string; error?: string; message?: string; add?: string }> }) {
  const sp = await searchParams;
  const ctx = await requireAuth();
  const moduleSettings = mergeModuleSettings(ctx.tenant.module_settings);
  const supabase = await createClient();
  const [{ data: customers }, { data: balances }] = await Promise.all([
    supabase.from('customers').select('*').eq('tenant_id', ctx.tenant.id).eq('is_active', true).order('name'),
    supabase.from('v_credit_balances').select('customer_id,balance').eq('tenant_id', ctx.tenant.id),
  ]);
  const map = new Map((balances || []).map((b: any) => [b.customer_id, Number(b.balance)]));
  let rows = (customers || []).map((c: any) => ({ ...c, balance: map.get(c.id) || 0 }));
  if (sp.q) { const q = sp.q.toLowerCase(); rows = rows.filter((c) => c.name.toLowerCase().includes(q) || (c.phone || '').includes(q)); }
  const totalCredit = rows.reduce((s, c) => s + Math.max(0, Number(c.balance)), 0);
  const withCredit = rows.filter((c) => Number(c.balance) > 0).length;
  return (
    <div>
      <PageHeader kicker="CRM & loyalty" title="Customers" description="Know who buys, who owes and who is worth a WhatsApp message." actions={<><Link href="/app/credit" className="btn-soft btn-sm"><CircleDollarSign size={14} /> Credit book</Link><a href="/app/customers?add=1#add-customer" className="btn-primary btn-sm"><UserPlus size={14} /> Add customer</a></>} />
      <Flash error={sp.error} message={sp.message} />
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
        <Stat label="Customers" value={num(rows.length)} hint="Active records" icon={<Users size={15} />} />
        <Stat label="With credit" value={num(withCredit)} hint="Positive balance" tone={withCredit ? 'warn' : 'good'} icon={<MessageCircle size={15} />} />
        <Stat label="Credit outstanding" value={lkr(totalCredit, true)} hint="Across all customers" tone={totalCredit ? 'warn' : 'good'} icon={<Plus size={15} />} />
        <Stat label="Loyalty points" value={num(rows.reduce((s, c) => s + Number(c.loyalty_points || 0), 0))} hint="Issued to date" icon={<ArrowRight size={15} />} />
      </div>
      <form className="mt-3 flex gap-2" action="/app/customers"><div className="relative flex-1"><Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><input name="q" defaultValue={sp.q || ''} className="input pl-9" placeholder="Search name or phone" /></div><button className="btn-soft btn-sm">Search</button></form>
      <div className="mt-3 table-wrap rounded-2xl border border-line bg-white">
        <table className="table">
          <thead><tr><th>Customer</th><th>Phone</th><th className="text-right">Credit limit</th><th className="text-right">Balance</th><th className="text-right">Points</th><th>WhatsApp</th><th></th></tr></thead>
          <tbody>
            {rows.map((c) => {
              const phone = (c.phone || '').replace(/[^0-9]/g, '');
              return <tr key={c.id} className="hover:bg-paper/50"><td><Link href={`/app/customers/${c.id}`} className="font-semibold hover:text-blue">{c.name}</Link><div className="text-[10px] text-muted">{c.address || 'No address'}</div></td><td className="text-[11px]">{c.phone || '—'}</td><td className="text-right text-[11px]">{lkr(c.credit_limit)}</td><td className={`text-right text-[12px] font-semibold ${Number(c.balance) > 0 ? 'text-amber' : 'text-muted'}`}>{lkr(c.balance)}</td><td className="text-right text-[11px]">{num(c.loyalty_points)}</td><td>{c.consent_whatsapp ? <Badge tone="teal">Opted in</Badge> : <span className="text-[10px] text-muted">No</span>}</td><td className="text-right">{phone ? <a href={`https://wa.me/${phone}?text=${encodeURIComponent(`Hello ${c.name}, this is ${ctx.tenant.name}.`)}`} target="_blank" rel="noreferrer" className="text-[10px] font-semibold text-teal">WhatsApp</a> : null}</td></tr>;
            })}
            {!rows.length ? <tr><td colSpan={7} className="py-10 text-center text-sm text-muted">No customers yet.</td></tr> : null}
          </tbody>
        </table>
      </div>
      <details id="add-customer" open={sp.add === '1'} className="card mt-3 p-0">
        <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-4"><div className="flex items-center gap-2 text-sm font-semibold"><UserPlus size={16} className="text-blue" /> Add a customer</div><span className="text-[10px] text-muted">Credit limit controls the naya potha</span></summary>
        <form action={createCustomer} className="grid gap-3 border-t border-line p-4 sm:grid-cols-2 lg:grid-cols-3">
          <div><label className="label">Name *</label><input name="name" className="input" required /></div>
          <div><label className="label">Phone</label><input name="phone" className="input" placeholder="+94 77 …" /></div>
          <div><label className="label">Email</label><input name="email" type="email" className="input" /></div>
          <div className="sm:col-span-2"><label className="label">Address</label><input name="address" className="input" /></div>
          <div><label className="label">Credit limit</label><input name="credit_limit" type="number" step="100" min="0" className="input" defaultValue={moduleSettings.customers.default_credit_limit} /></div>
          <div className="sm:col-span-2"><label className="label">Notes</label><input name="notes" className="input" placeholder="Payment habits, preferences…" /></div>
          <label className="flex items-center gap-2 text-xs font-medium"><input type="checkbox" name="consent_whatsapp" className="h-4 w-4" defaultChecked /> WhatsApp consent</label>
          <div className="flex items-end"><button className="btn-primary w-full">Save customer <ArrowRight size={14} /></button></div>
        </form>
      </details>
    </div>
  );
}
