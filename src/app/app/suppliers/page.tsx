import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowRight, Phone, Plus, Truck, Users } from 'lucide-react';
import { requireAuth } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { createSupplier } from '@/app/actions';
import { mergeModuleSettings } from '@/lib/module-settings';
import { lkr } from '@/lib/utils';
import { Flash, PageHeader, Stat } from '@/components/ui';

export const dynamic = 'force-dynamic';

export default async function SuppliersPage({ searchParams }: { searchParams: Promise<{ error?: string; message?: string; add?: string }> }) {
  const sp = await searchParams;
  const ctx = await requireAuth();
  if (ctx.role === 'cashier') redirect('/app');
  const moduleSettings = mergeModuleSettings(ctx.tenant.module_settings);
  const supabase = await createClient();
  const [{ data: suppliers }, { data: purchases }] = await Promise.all([
    supabase.from('suppliers').select('*').eq('tenant_id', ctx.tenant.id).order('name'),
    supabase.from('purchases').select('supplier_id,total,due,created_at').eq('tenant_id', ctx.tenant.id),
  ]);
  const bySupplier = new Map<string, { total: number; due: number; count: number }>();
  for (const p of purchases || []) { const x = bySupplier.get(p.supplier_id) || { total: 0, due: 0, count: 0 }; x.total += Number(p.total); x.due += Number(p.due); x.count++; bySupplier.set(p.supplier_id, x); }
  const payables = (purchases || []).reduce((s, p) => s + Number(p.due), 0);
  return (
    <div>
      <PageHeader kicker="Supply chain" title="Suppliers" description="Contacts, terms, lead times and what you still owe. Built for the way shops actually order." actions={<><Link href="/app/purchases" className="btn-soft btn-sm">Purchases <ArrowRight size={13} /></Link><a href="/app/suppliers?add=1#add-supplier" className="btn-primary btn-sm"><Plus size={14} /> Add supplier</a></>} />
      <Flash error={sp.error} message={sp.message} />
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
        <Stat label="Suppliers" value={suppliers?.length || 0} hint="Active relationships" icon={<Truck size={15} />} />
        <Stat label="Purchase value" value={lkr((purchases || []).reduce((s,p)=>s+Number(p.total),0), true)} hint="All recorded" icon={<Users size={15} />} />
        <Stat label="Payables" value={lkr(payables, true)} hint="Unpaid supplier bills" tone={payables ? 'warn' : 'good'} icon={<Phone size={15} />} />
        <Stat label="Orders" value={purchases?.length || 0} hint="Received purchase records" icon={<ArrowRight size={15} />} />
      </div>
      <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {(suppliers || []).map((s: any) => {
          const x = bySupplier.get(s.id) || { total: 0, due: 0, count: 0 };
          return <div key={s.id} className="card p-4"><div className="flex items-start justify-between"><div><Link href={`/app/suppliers/${s.id}`} className="text-sm font-semibold hover:text-blue">{s.name}</Link><div className="text-[11px] text-muted">{s.contact_name || 'No contact'} · {s.phone || 'No phone'}</div></div><span className="rounded-lg bg-paper p-2 text-muted"><Truck size={15} /></span></div><div className="mt-3 grid grid-cols-3 gap-1.5 text-center"><div className="rounded-lg bg-paper p-2"><div className="text-[9px] text-muted">Orders</div><div className="text-xs font-semibold">{x.count}</div></div><div className="rounded-lg bg-paper p-2"><div className="text-[9px] text-muted">Value</div><div className="text-xs font-semibold">{lkr(x.total, true)}</div></div><div className="rounded-lg bg-paper p-2"><div className="text-[9px] text-muted">Due</div><div className={`text-xs font-semibold ${x.due ? 'text-amber' : ''}`}>{lkr(x.due, true)}</div></div></div><div className="mt-3 flex items-center justify-between text-[10px] text-muted"><span>Terms {s.payment_terms} days · lead {s.lead_time_days} days</span><Link href="/app/purchases" className="font-semibold text-blue">Order</Link></div></div>;
        })}
        {!suppliers?.length ? <div className="card col-span-full p-8 text-center text-sm text-muted">No suppliers yet. Add the first one below.</div> : null}
      </div>
      <details id="add-supplier" open={sp.add === '1'} className="card mt-3 p-0">
        <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-4"><div className="flex items-center gap-2 text-sm font-semibold"><Plus size={16} className="text-blue" /> Add a supplier</div><span className="text-[10px] text-muted">Payment terms matter</span></summary>
        <form action={createSupplier} className="grid gap-3 border-t border-line p-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="sm:col-span-2"><label className="label">Supplier name *</label><input name="name" className="input" required /></div>
          <div><label className="label">Contact person</label><input name="contact_name" className="input" /></div>
          <div><label className="label">Phone</label><input name="phone" className="input" /></div>
          <div><label className="label">Email</label><input name="email" type="email" className="input" /></div>
          <div><label className="label">Address</label><input name="address" className="input" /></div>
          <div><label className="label">Payment terms (days)</label><input name="payment_terms" type="number" min="0" defaultValue={moduleSettings.suppliers.default_payment_terms} className="input" /></div>
          <div><label className="label">Lead time (days)</label><input name="lead_time_days" type="number" min="0" defaultValue={moduleSettings.suppliers.default_lead_time_days} className="input" /></div>
          <div className="sm:col-span-2"><label className="label">Notes</label><input name="notes" className="input" /></div>
          <div className="flex items-end"><button className="btn-primary w-full">Save supplier</button></div>
        </form>
      </details>
    </div>
  );
}
