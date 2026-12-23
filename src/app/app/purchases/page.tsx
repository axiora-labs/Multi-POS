import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowDownToLine, ArrowRight, Boxes, Download, Plus, Truck } from 'lucide-react';
import { requireAuth } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { recordPurchase } from '@/app/actions';
import { mergeSettings } from '@/lib/industry';
import { fmtDate, lkr } from '@/lib/utils';
import { Badge, Flash, PageHeader, Stat } from '@/components/ui';

export const dynamic = 'force-dynamic';

export default async function PurchasesPage({ searchParams }: { searchParams: Promise<{ error?: string; message?: string; add?: string }> }) {
  const sp = await searchParams;
  const ctx = await requireAuth();
  const batchesOn = mergeSettings(ctx.tenant.business_settings, ctx.tenant.category).modules.batches !== false;
  if (ctx.role === 'cashier') redirect('/app');
  const supabase = await createClient();
  const [{ data: purchases }, { data: suppliers }, { data: products }] = await Promise.all([
    supabase.from('purchases').select('*, supplier:suppliers(name)').eq('tenant_id', ctx.tenant.id).order('created_at', { ascending: false }),
    supabase.from('suppliers').select('id,name').eq('tenant_id', ctx.tenant.id).eq('is_active', true).order('name'),
    supabase.from('products').select('id,name,cost_price,unit').eq('tenant_id', ctx.tenant.id).eq('is_active', true).eq('track_stock', true).order('name'),
  ]);
  const total = (purchases || []).reduce((s, p) => s + Number(p.total), 0);
  const due = (purchases || []).reduce((s, p) => s + Number(p.due), 0);
  return (
    <div>
      <PageHeader kicker="Supply chain" title="Purchases" description="Receive stock, update costs and keep supplier payables honest. One record, one ledger movement." actions={<><Link href="/app/suppliers" className="btn-soft btn-sm">Suppliers <ArrowRight size={13} /></Link><a href="/app/purchases?add=1#new-purchase" className="btn-primary btn-sm"><Plus size={14} /> Record purchase</a></>} />
      <Flash error={sp.error} message={sp.message} />
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
        <Stat label="Purchase value" value={lkr(total, true)} hint={`${purchases?.length || 0} records`} icon={<Truck size={15} />} />
        <Stat label="Payables" value={lkr(due, true)} hint="Unpaid supplier bills" tone={due ? 'warn' : 'good'} icon={<ArrowDownToLine size={15} />} />
        <Stat label="Products" value={products?.length || 0} hint="Can be received" icon={<Boxes size={15} />} />
        <Stat label="Suppliers" value={suppliers?.length || 0} hint="Active" icon={<Plus size={15} />} />
      </div>
      <div className="mt-3 table-wrap rounded-2xl border border-line bg-white">
        <table className="table"><thead><tr><th>Reference</th><th>Supplier</th><th>Status</th><th className="text-right">Total</th><th className="text-right">Due</th><th>Date</th></tr></thead><tbody>
          {(purchases || []).map((p: any) => <tr key={p.id}><td><Link href={`/app/purchases/${p.id}`} className="font-semibold hover:text-blue">{p.reference_no}</Link></td><td>{p.supplier?.name || '—'}</td><td><Badge tone={p.status === 'received' ? 'teal' : p.status === 'ordered' ? 'amber' : 'default'}>{p.status}</Badge></td><td className="text-right font-semibold">{lkr(p.total)}</td><td className={`text-right ${Number(p.due) ? 'text-amber' : 'text-muted'}`}>{lkr(p.due)}</td><td className="text-[11px] text-muted">{fmtDate(p.created_at)}</td></tr>)}
          {!purchases?.length ? <tr><td colSpan={6} className="py-10 text-center text-sm text-muted">No purchase records yet.</td></tr> : null}
        </tbody></table>
      </div>
      <details id="new-purchase" open={sp.add === '1'} className="card mt-3 scroll-mt-24 p-0">
        <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-4"><div className="flex items-center gap-2 text-sm font-semibold"><ArrowDownToLine size={16} className="text-teal" /> Receive a purchase</div><span className="text-[10px] text-muted">Adds stock and updates cost</span></summary>
        <form action={recordPurchase} className="border-t border-line p-4">
          <div className="grid gap-3 sm:grid-cols-4">
            <div><label className="label">Supplier</label><select name="supplier_id" className="select"><option value="">No supplier</option>{(suppliers || []).map((s: any) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
            <div><label className="label">Reference</label><input name="reference_no" className="input" placeholder="PO-2026-041" /></div>
            <div><label className="label">Paid now</label><input name="paid" type="number" step="0.01" min="0" className="input" defaultValue="0" /></div><div><label className="label">Due date</label><input name="due_date" type="date" className="input" /></div>
          </div>
          <div className="mt-4 overflow-x-auto"><table className="table"><thead><tr><th>Product</th><th>Qty</th><th>Unit cost</th>{batchesOn ? <><th>Batch no.</th><th>Expiry</th></> : null}</tr></thead><tbody>
            {[1,2,3,4,5].map((i) => <tr key={i}><td><select name={`product_id_${i}`} className="select min-w-[220px]"><option value="">Choose product</option>{(products || []).map((p: any) => <option key={p.id} value={p.id}>{p.name} · {p.unit}</option>)}</select></td><td><input name={`qty_${i}`} type="number" min="0" step="0.001" className="input w-24" placeholder="0" /></td><td><input name={`cost_${i}`} type="number" min="0" step="0.01" className="input w-32" placeholder="0.00" /></td>{batchesOn ? <><td><input name={`batch_no_${i}`} className="input w-28" placeholder="Optional" /></td><td><input name={`expiry_${i}`} type="date" className="input w-36" /></td></> : null}</tr>)}
          </tbody></table></div>
          <div className="mt-3"><label className="label">Note</label><input name="note" className="input" placeholder="Invoice number, delivery note…" /></div>
          <button className="btn-primary mt-3">Receive stock <ArrowRight size={14} /></button>
        </form>
      </details>
    </div>
  );
}
