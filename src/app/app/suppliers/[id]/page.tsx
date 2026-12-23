import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { ArrowLeft, Save, Trash2 } from 'lucide-react';
import { requireAuth } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { updateSupplier, deleteSupplier } from '@/app/actions';
import { fmtDate, lkr } from '@/lib/utils';
import { Badge, Card, Flash, PageHeader } from '@/components/ui';

export const dynamic = 'force-dynamic';

export default async function SupplierPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string; message?: string }> }) {
  const { id } = await params; const sp = await searchParams;
  const ctx = await requireAuth();
  if (ctx.role === 'cashier') redirect('/app');
  const supabase = await createClient();
  const [{ data: supplier }, { data: purchases }] = await Promise.all([
    supabase.from('suppliers').select('*').eq('id', id).eq('tenant_id', ctx.tenant.id).maybeSingle(),
    supabase.from('purchases').select('*').eq('supplier_id', id).order('created_at', { ascending: false }).limit(12),
  ]);
  if (!supplier) notFound();
  const due = (purchases||[]).reduce((s:number,p:any)=>s+Number(p.due),0);
  return (
    <div>
      <Link href="/app/suppliers" className="mb-3 inline-flex items-center gap-1 text-xs font-semibold text-muted"><ArrowLeft size={13} /> Suppliers</Link>
      <PageHeader kicker={supplier.phone || 'No phone'} title={supplier.name} description="Supplier details, terms and purchase history." actions={<Badge tone={due ? 'amber' : 'teal'}>{lkr(due)} payable</Badge>} />
      <Flash error={sp.error} message={sp.message} />
      <div className="grid gap-3 lg:grid-cols-[1.1fr_.9fr]">
        <Card><div className="text-sm font-semibold">Edit supplier</div><form action={updateSupplier} className="mt-4 grid gap-3 sm:grid-cols-2"><input type="hidden" name="supplier_id" value={supplier.id} /><div className="sm:col-span-2"><label className="label">Name</label><input name="name" className="input" defaultValue={supplier.name} required /></div><div><label className="label">Contact person</label><input name="contact_name" className="input" defaultValue={supplier.contact_name || ''} /></div><div><label className="label">Phone</label><input name="phone" className="input" defaultValue={supplier.phone || ''} /></div><div><label className="label">Email</label><input name="email" type="email" className="input" defaultValue={supplier.email || ''} /></div><div><label className="label">Address</label><input name="address" className="input" defaultValue={supplier.address || ''} /></div><div><label className="label">Payment terms (days)</label><input name="payment_terms" type="number" min="0" className="input" defaultValue={supplier.payment_terms} /></div><div><label className="label">Delivery takes (days)</label><input name="lead_time_days" type="number" min="0" className="input" defaultValue={supplier.lead_time_days} /></div><div className="sm:col-span-2"><label className="label">Notes</label><textarea name="notes" className="input min-h-20" defaultValue={supplier.notes || ''} /></div><div className="flex gap-2 sm:col-span-2"><button className="btn-primary"><Save size={14} /> Save</button><Link href="/app/purchases?add=1#new-purchase" className="btn-soft">Record purchase</Link></div></form><form action={deleteSupplier} className="mt-4 border-t border-line pt-4"><input type="hidden" name="supplier_id" value={supplier.id} /><button className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose"><Trash2 size={13} /> Delete supplier</button><div className="mt-1 text-[9px] text-muted">Suppliers with purchases are archived.</div></form></Card>
        <Card className="p-0"><div className="border-b border-line px-4 py-3 text-[10px] font-semibold uppercase tracking-[.12em] text-muted">Purchase history</div><div className="divide-y divide-line">{(purchases||[]).map((p:any)=><div key={p.id} className="flex items-center justify-between px-4 py-2.5 text-[11px]"><div><div className="font-semibold">{p.reference_no}</div><div className="text-[9px] text-muted">{fmtDate(p.created_at)} · {p.status}</div></div><div className="text-right"><div className="font-semibold">{lkr(p.total)}</div><div className="text-[9px] text-muted">due {lkr(p.due)}</div></div></div>)}{!purchases?.length?<div className="p-6 text-center text-xs text-muted">No purchases yet.</div>:null}</div></Card>
      </div>
    </div>
  );
}
