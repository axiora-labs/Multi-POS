import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Boxes, CalendarClock, History, Save, SlidersHorizontal, Tag, Trash2 } from 'lucide-react';
import { addBatch, writeOffBatch } from '@/app/actions-batches';
import { expiryState } from '@/lib/batches';
import { requireAuth } from '@/lib/auth';
import { categoryOptionsFor } from '@/lib/templates';
import { mergeSettings, kindLabel } from '@/lib/industry';
import { createClient } from '@/lib/supabase/server';
import { updateProduct, adjustStock, deleteProduct } from '@/app/actions';
import { fmtDate, fmtDateTime, lkr, num } from '@/lib/utils';
import { Badge, Card, Flash, PageHeader } from '@/components/ui';

export const dynamic = 'force-dynamic';

export default async function ProductPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string; message?: string }> }) {
  const { id } = await params; const sp = await searchParams;
  const ctx = await requireAuth();
  const settings = mergeSettings(ctx.tenant.business_settings, ctx.tenant.category);
  const categories = categoryOptionsFor(ctx.tenant.category, settings.custom_categories);
  const supabase = await createClient();
  const [{ data: product }, { data: stock }, { data: movements }, { data: batches }] = await Promise.all([
    supabase.from('products').select('*').eq('id', id).eq('tenant_id', ctx.tenant.id).maybeSingle(),
    supabase.from('stock_levels').select('quantity').eq('store_id', ctx.activeStore.id).eq('product_id', id).maybeSingle(),
    supabase.from('stock_movements').select('*').eq('store_id', ctx.activeStore.id).eq('product_id', id).order('created_at', { ascending: false }).limit(12),
    supabase.from('product_batches').select('*').eq('store_id', ctx.activeStore.id).eq('product_id', id).gt('qty_remaining', 0).order('expiry_date', { ascending: true, nullsFirst: false }),
  ]);
  if (!product) notFound();
  const qty = Number(stock?.quantity || 0);
  return (
    <div>
      <Link href="/app/inventory" className="mb-3 inline-flex items-center gap-1 text-xs font-semibold text-muted"><ArrowLeft size={13} /> Inventory</Link>
      <PageHeader kicker={`${kindLabel(product.kind || 'product')} · ${product.category || 'General'} · ${product.sku || 'No SKU'}`} title={product.name} description={`${product.barcode ? `Barcode ${product.barcode} · ` : ''}Stock at ${ctx.activeStore.name}: ${num(qty)} ${product.unit}`} actions={<><Link href={`/app/inventory/labels?ids=${product.id}`} className="btn-soft btn-sm"><Tag size={14} /> Print labels</Link>{!product.track_stock ? <Badge tone="blue">{kindLabel(product.kind || 'service')}</Badge> : qty <= 0 ? <Badge tone="rose">Out of stock</Badge> : qty <= product.reorder_level ? <Badge tone="amber">Low stock</Badge> : <Badge tone="teal">In stock</Badge>}</>} />
      <Flash error={sp.error} message={sp.message} />
      <div className="grid gap-3 lg:grid-cols-[1.1fr_.9fr]">
        <Card>
          <div className="flex items-center gap-2 text-sm font-semibold"><SlidersHorizontal size={15} className="text-blue" /> Edit product</div>
          <form action={updateProduct} className="mt-4 grid gap-3 sm:grid-cols-2">
            <input type="hidden" name="product_id" value={product.id} />
            <div className="sm:col-span-2"><label className="label">Name</label><input name="name" defaultValue={product.name} className="input" required /></div>
            <div><label className="label">SKU</label><input name="sku" className="input" defaultValue={product.sku || ''} /></div><div><label className="label">Barcode</label><input name="barcode" className="input" defaultValue={product.barcode || ''} /></div><div><label className="label">Type</label><select name="kind" defaultValue={product.kind || 'product'} className="select"><option value="product">Product</option><option value="service">Service</option><option value="package">Package</option></select></div><div><label className="label">Category</label><select name="category" defaultValue={product.category || 'General'} className="select">{categories.map((c)=><option key={c} value={c}>{c}</option>)}</select></div>
            <div><label className="label">Unit</label><select name="unit" defaultValue={product.unit} className="select">{settings.unit_options.map((u)=><option key={u} value={u}>{u}</option>)}</select></div><div><label className="label">Duration (minutes)</label><input name="duration_minutes" type="number" min="0" defaultValue={product.duration_minutes || 0} className="input" /></div>
            <div><label className="label">Cost price</label><input name="cost_price" type="number" step="0.01" defaultValue={product.cost_price} className="input" /></div>
            <div><label className="label">Selling price</label><input name="price" type="number" step="0.01" defaultValue={product.price} className="input" /></div>
            <div><label className="label">Tax rate %</label><input name="tax_rate" type="number" step="0.01" defaultValue={product.tax_rate} className="input" /></div>
            <div><label className="label">Reorder level</label><input name="reorder_level" type="number" defaultValue={product.reorder_level} className="input" /></div><div className="sm:col-span-2"><label className="label">Description</label><input name="description" defaultValue={product.description || ''} className="input" /></div><input type="hidden" name="track_stock_present" value="1" /><label className="flex items-center gap-2 text-xs font-medium"><input type="checkbox" name="track_stock" defaultChecked={product.track_stock} className="h-4 w-4" /> Track stock</label>
            <label className="flex items-center gap-2 text-xs font-medium sm:col-span-2"><input type="checkbox" name="is_active" defaultChecked={product.is_active} className="h-4 w-4 rounded border-line" /> Active in catalog and POS</label>
            <div className="sm:col-span-2"><button className="btn-primary"><Save size={14} /> Save changes</button></div>
          </form>
          <form action={deleteProduct} className="mt-4 border-t border-line pt-4"><input type="hidden" name="product_id" value={product.id} /><button className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose"><Trash2 size={13} /> Delete item</button><div className="mt-1 text-[9px] text-muted">Items with sales history are archived, never erased.</div></form>
        </Card>
        <div className="space-y-3">
          {product.track_stock ? <Card>
            <div className="flex items-center gap-2 text-sm font-semibold"><Boxes size={15} className="text-teal" /> Adjust stock</div>
            <div className="mt-2 text-[11px] text-muted">Current: <span className="font-semibold text-ink">{num(qty)} {product.unit}</span> at {ctx.activeStore.name}</div>
            <form action={adjustStock} className="mt-3 space-y-3">
              <input type="hidden" name="product_id" value={product.id} />
              <div><label className="label">New quantity</label><input name="quantity" type="number" step="0.001" defaultValue={qty} className="input" required /></div>
              <div><label className="label">Reason</label><select name="reason" className="select"><option value="count">Stock count</option><option value="damage">Damage</option><option value="expiry">Expiry</option><option value="return">Customer return</option><option value="adjustment">Other adjustment</option></select></div>
              <div><label className="label">Note</label><input name="note" className="input" placeholder="Optional" /></div>
              <button className="btn-soft w-full">Save count</button>
            </form>
          </Card> : null}
          {product.track_stock ? <Card>
            <div className="flex items-center gap-2 text-sm font-semibold"><CalendarClock size={15} className="text-blue" /> Batches & expiry</div>
            <div className="mt-3 divide-y divide-line/70">
              {(batches || []).map((b: any) => { const st = expiryState(b.expiry_date); return <div key={b.id} className="flex items-center justify-between gap-2 py-2 text-[11px]"><div><div className="font-medium">{b.batch_no || 'Batch'} · {num(b.qty_remaining)} {product.unit}</div><div className="text-[10px] text-muted">Expires {fmtDate(b.expiry_date)}</div></div><div className="flex items-center gap-2"><Badge tone={st.tone}>{st.label}</Badge><form action={writeOffBatch}><input type="hidden" name="batch_id" value={b.id} /><input type="hidden" name="back" value={`/app/inventory/${product.id}`} /><button title="Write off this batch" className="text-rose"><Trash2 size={12} /></button></form></div></div>; })}
              {!batches?.length ? <div className="py-3 text-center text-xs text-muted">No batches with stock.</div> : null}
            </div>
            <form action={addBatch} className="mt-3 grid grid-cols-2 gap-2 border-t border-line pt-3">
              <input type="hidden" name="product_id" value={product.id} /><input type="hidden" name="back" value={`/app/inventory/${product.id}`} />
              <div><label className="label">Batch no.</label><input name="batch_no" className="input" placeholder="Optional" /></div>
              <div><label className="label">Expiry</label><input name="expiry_date" type="date" className="input" /></div>
              <div><label className="label">Quantity *</label><input name="qty" type="number" min="0.001" step="0.001" className="input" required /></div>
              <div><label className="label">Cost / unit</label><input name="cost_price" type="number" min="0" step="0.01" className="input" placeholder={String(product.cost_price)} /></div>
              <button className="btn-soft col-span-2">Receive batch</button>
            </form>
          </Card> : null}
          <Card>
            <div className="flex items-center gap-2 text-sm font-semibold"><History size={15} className="text-amber" /> Recent movements</div>
            <div className="mt-3 divide-y divide-line/70">
              {(movements || []).map((m: any) => <div key={m.id} className="flex items-center justify-between py-2 text-[11px]"><div><div className="font-medium capitalize">{String(m.reason).replace(/_/g, ' ')}</div><div className="text-[10px] text-muted">{fmtDateTime(m.created_at)}</div></div><span className={`font-semibold ${Number(m.qty_change) < 0 ? 'text-rose' : 'text-teal'}`}>{Number(m.qty_change) > 0 ? '+' : ''}{num(m.qty_change, 0)}</span></div>)}
              {!movements?.length ? <div className="py-4 text-center text-xs text-muted">No movements yet.</div> : null}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
