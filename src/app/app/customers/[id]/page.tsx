import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Save, Trash2 } from 'lucide-react';
import { requireAuth } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { updateCustomer, deleteCustomer } from '@/app/actions';
import { fmtDate, lkr } from '@/lib/utils';
import { Card, Flash, PageHeader, Badge } from '@/components/ui';

export const dynamic = 'force-dynamic';

export default async function CustomerPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string; message?: string }> }) {
  const { id } = await params; const sp = await searchParams;
  const ctx = await requireAuth();
  const supabase = await createClient();
  const [{ data: customer }, { data: balance }, { data: entries }] = await Promise.all([
    supabase.from('customers').select('*').eq('id', id).eq('tenant_id', ctx.tenant.id).maybeSingle(),
    supabase.from('v_credit_balances').select('balance').eq('customer_id', id).maybeSingle(),
    supabase.from('credit_entries').select('*').eq('customer_id', id).order('created_at', { ascending: false }).limit(20),
  ]);
  if (!customer) notFound();
  return (
    <div>
      <Link href="/app/customers" className="mb-3 inline-flex items-center gap-1 text-xs font-semibold text-muted"><ArrowLeft size={13} /> Customers</Link>
      <PageHeader kicker={customer.phone || 'No phone'} title={customer.name} description="Customer details, credit limit and ledger." actions={<Badge tone={Number(balance?.balance) > 0 ? 'amber' : 'teal'}>{lkr(balance?.balance || 0)} balance</Badge>} />
      <Flash error={sp.error} message={sp.message} />
      <div className="grid gap-3 lg:grid-cols-[1.1fr_.9fr]">
        <Card>
          <div className="text-sm font-semibold">Edit customer</div>
          <form action={updateCustomer} className="mt-4 grid gap-3 sm:grid-cols-2">
            <input type="hidden" name="customer_id" value={customer.id} />
            <div className="sm:col-span-2"><label className="label">Name</label><input name="name" className="input" defaultValue={customer.name} required /></div>
            <div><label className="label">Phone</label><input name="phone" className="input" defaultValue={customer.phone || ''} /></div>
            <div><label className="label">Email</label><input name="email" type="email" className="input" defaultValue={customer.email || ''} /></div>
            <div className="sm:col-span-2"><label className="label">Address</label><input name="address" className="input" defaultValue={customer.address || ''} /></div>
            <div><label className="label">Credit limit</label><input name="credit_limit" type="number" min="0" step="100" className="input" defaultValue={customer.credit_limit} /></div>
            <label className="flex items-center gap-2 text-xs"><input type="checkbox" name="consent_whatsapp" defaultChecked={customer.consent_whatsapp} className="h-4 w-4" /> WhatsApp consent</label>
            <div className="sm:col-span-2"><label className="label">Notes</label><textarea name="notes" className="input min-h-20" defaultValue={customer.notes || ''} /></div>
            <div className="flex gap-2 sm:col-span-2"><button className="btn-primary"><Save size={14} /> Save</button><Link href="/app/credit" className="btn-soft">Open credit book</Link></div>
          </form>
          <form action={deleteCustomer} className="mt-4 border-t border-line pt-4"><input type="hidden" name="customer_id" value={customer.id} /><button className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose"><Trash2 size={13} /> Delete customer</button><div className="mt-1 text-[9px] text-muted">Customers with sales or credit history are archived.</div></form>
        </Card>
        <Card className="p-0"><div className="border-b border-line px-4 py-3 text-[10px] font-semibold uppercase tracking-[.12em] text-muted">Credit ledger</div><div className="divide-y divide-line">{(entries||[]).map((e:any)=><div key={e.id} className="flex items-center justify-between px-4 py-2.5 text-[11px]"><div><div className="font-medium capitalize">{e.type}</div><div className="text-[9px] text-muted">{fmtDate(e.created_at)} · {e.note || ''}</div></div><span className={e.type==='payment'?'text-[#248A3D]':'font-semibold'}>{e.type==='payment'?'−':''}{lkr(Math.abs(e.amount))}</span></div>)}{!entries?.length?<div className="p-6 text-center text-xs text-muted">No ledger entries yet.</div>:null}</div></Card>
      </div>
    </div>
  );
}
