import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { ArrowLeft, ArrowRight, Save, Trash2 } from 'lucide-react';
import { requireAuth } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { payPurchase, updatePurchaseStatus, updatePurchase, deletePurchase } from '@/app/actions';
import { fmtDate, lkr } from '@/lib/utils';
import { Badge, Card, Flash, PageHeader } from '@/components/ui';

export const dynamic = 'force-dynamic';

export default async function PurchasePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string; message?: string }> }) {
  const { id } = await params; const sp = await searchParams;
  const ctx = await requireAuth();
  if (ctx.role === 'cashier') redirect('/app');
  const supabase = await createClient();
  const [{ data: purchase }, { data: items }, { data: payments }, { data: suppliers }] = await Promise.all([
    supabase.from('purchases').select('*, supplier:suppliers(name,phone)').eq('id', id).eq('tenant_id', ctx.tenant.id).maybeSingle(),
    supabase.from('purchase_items').select('*').eq('purchase_id', id),
    supabase.from('purchase_payments').select('*').eq('purchase_id', id).order('paid_at', { ascending: false }),
    supabase.from('suppliers').select('id,name').eq('tenant_id', ctx.tenant.id).eq('is_active', true).order('name'),
  ]);
  if (!purchase) notFound();
  return (
    <div>
      <Link href="/app/purchases" className="mb-3 inline-flex items-center gap-1 text-xs font-semibold text-muted"><ArrowLeft size={13} /> Purchases</Link>
      <PageHeader kicker={purchase.supplier?.name || 'No supplier'} title={purchase.reference_no} description={`${fmtDate(purchase.created_at)} · ${purchase.status}`} actions={<Badge tone={Number(purchase.due) > 0 ? 'amber' : 'teal'}>{lkr(purchase.due)} due</Badge>} />
      <Flash error={sp.error} message={sp.message} />
      <div className="grid gap-3 lg:grid-cols-[1.2fr_.8fr]">
        <Card className="p-0"><div className="border-b border-line px-4 py-3 text-[10px] font-semibold uppercase tracking-[.12em] text-muted">Items received</div><table className="table"><thead><tr><th>Product</th><th className="text-right">Qty</th><th className="text-right">Unit cost</th><th className="text-right">Line</th></tr></thead><tbody>{(items||[]).map((i:any)=><tr key={i.id}><td>{i.name}</td><td className="text-right">{i.qty}</td><td className="text-right">{lkr(i.unit_cost)}</td><td className="text-right font-semibold">{lkr(i.line_total)}</td></tr>)}</tbody></table><div className="border-t border-line p-4 text-[11px]"><div className="ml-auto max-w-[260px] space-y-1"><div className="flex justify-between text-muted"><span>Total</span><span className="font-semibold text-ink">{lkr(purchase.total)}</span></div><div className="flex justify-between text-muted"><span>Paid</span><span>{lkr(purchase.paid)}</span></div><div className="flex justify-between font-semibold"><span>Balance</span><span>{lkr(purchase.due)}</span></div>{purchase.due_date?<div className="flex justify-between text-muted"><span>Due date</span><span>{fmtDate(purchase.due_date)}</span></div>:null}</div></div></Card>
        <div className="space-y-3">
          <Card><div className="text-sm font-semibold">Edit purchase</div><form action={updatePurchase} className="mt-3 space-y-2"><input type="hidden" name="purchase_id" value={purchase.id} /><div><label className="label">Supplier</label><select name="supplier_id" className="select" defaultValue={purchase.supplier_id || ''}><option value="">No supplier</option>{(suppliers||[]).map((s:any)=><option key={s.id} value={s.id}>{s.name}</option>)}</select></div><div><label className="label">Reference</label><input name="reference_no" className="input" defaultValue={purchase.reference_no} required /></div><div><label className="label">Due date</label><input name="due_date" type="date" className="input" defaultValue={purchase.due_date || ''} /></div><div><label className="label">Status</label><select name="status" className="select" defaultValue={purchase.status}><option value="draft">Draft</option><option value="ordered">Ordered</option><option value="received">Received</option><option value="cancelled">Cancelled</option></select></div><div><label className="label">Note</label><input name="note" className="input" defaultValue={purchase.note || ''} /></div><button className="btn-soft btn-sm w-full"><Save size={13} /> Save purchase</button></form><form action={deletePurchase} className="mt-3 border-t border-line pt-3"><input type="hidden" name="purchase_id" value={purchase.id} /><button className="inline-flex items-center gap-1 text-[10px] font-semibold text-rose"><Trash2 size={12} /> Delete purchase and reverse stock</button></form></Card>
          <Card><div className="text-sm font-semibold">Status</div><form action={updatePurchaseStatus} className="mt-3 flex gap-2"><input type="hidden" name="purchase_id" value={purchase.id} /><select name="status" defaultValue={purchase.status} className="select"><option value="draft">Draft</option><option value="ordered">Ordered</option><option value="received">Received</option><option value="cancelled">Cancelled</option></select><button className="btn-soft btn-sm">Save</button></form></Card>
          <Card><div className="text-sm font-semibold">Record payment</div><p className="mt-1 text-[11px] text-muted">Paying a supplier reduces the balance immediately.</p><form action={payPurchase} className="mt-3 space-y-2"><input type="hidden" name="purchase_id" value={purchase.id} /><div><label className="label">Amount</label><input name="amount" type="number" min="0.01" step="0.01" className="input" required /></div><div><label className="label">Method</label><select name="method" className="select"><option value="cash">Cash</option><option value="bank">Bank transfer</option><option value="card">Card</option><option value="cheque">Cheque</option></select></div><div><label className="label">Reference</label><input name="reference" className="input" /></div><button className="btn-primary w-full">Record payment <ArrowRight size={13} /></button></form></Card>
          <Card className="p-0"><div className="border-b border-line px-4 py-3 text-[10px] font-semibold uppercase tracking-[.12em] text-muted">Payments</div><div className="divide-y divide-line">{(payments||[]).map((p:any)=><div key={p.id} className="flex justify-between px-4 py-2 text-[11px]"><span>{fmtDate(p.paid_at)} · {p.method}</span><span className="font-semibold">{lkr(p.amount)}</span></div>)}{!payments?.length?<div className="p-4 text-[11px] text-muted">No payments recorded.</div>:null}</div></Card>
        </div>
      </div>
    </div>
  );
}
