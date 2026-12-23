import Link from 'next/link';
import { AlertTriangle, ArrowRight, Boxes, Download, Plus, Search, Tag, TrendingUp, Upload, XCircle } from 'lucide-react';
import { requireAuth } from '@/lib/auth';
import { categoryOptionsFor } from '@/lib/templates';
import { industryPreset, mergeSettings, kindLabel } from '@/lib/industry';
import { mergeModuleSettings } from '@/lib/module-settings';
import { createClient } from '@/lib/supabase/server';
import { createProduct } from '@/app/actions';
import { importProducts } from '@/app/actions-import';
import { lkr, num } from '@/lib/utils';
import { FormDialog } from '@/components/form-dialog';
import { Flash, PageHeader, Stat, Badge } from '@/components/ui';
import type { Product } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function InventoryPage({ searchParams }: { searchParams: Promise<{ q?: string; filter?: string; error?: string; message?: string }> }) {
  const sp = await searchParams;
  const ctx = await requireAuth();
  const settings = mergeSettings(ctx.tenant.business_settings, ctx.tenant.category);
  const preset = industryPreset(ctx.tenant.category);
  const moduleSettings = mergeModuleSettings(ctx.tenant.module_settings);
  const categories = categoryOptionsFor(ctx.tenant.category, settings.custom_categories);
  const supabase = await createClient();
  const soonDate = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
  const [{ data: products }, { data: stock }, { data: expiring }] = await Promise.all([
    supabase.from('products').select('*').eq('tenant_id', ctx.tenant.id).order('name'),
    supabase.from('stock_levels').select('product_id,quantity').eq('store_id', ctx.activeStore.id),
    settings.modules.batches !== false ? supabase.from('product_batches').select('id,expiry_date').eq('store_id', ctx.activeStore.id).gt('qty_remaining', 0).lte('expiry_date', soonDate) : Promise.resolve({ data: [] as any[] }),
  ]);
  const expiredCount = (expiring || []).filter((b: any) => b.expiry_date < new Date().toISOString().slice(0, 10)).length;
  const stockMap = new Map((stock || []).map((s: any) => [s.product_id, Number(s.quantity)]));
  let rows = (products || []).map((p: any) => ({ ...p, stock: stockMap.get(p.id) || 0 })) as Product[];
  if (sp.q) { const q = sp.q.toLowerCase(); rows = rows.filter((p) => p.name.toLowerCase().includes(q) || (p.sku || '').toLowerCase().includes(q) || (p.barcode || '').includes(q)); }
  if (sp.filter === 'low') rows = rows.filter((p) => p.track_stock && p.stock! <= p.reorder_level);
  if (sp.filter === 'out') rows = rows.filter((p) => p.track_stock && p.stock! <= 0);
  const low = (products || []).filter((p: any) => p.track_stock && (stockMap.get(p.id) || 0) <= p.reorder_level);
  const out = (products || []).filter((p: any) => p.track_stock && (stockMap.get(p.id) || 0) <= 0);
  const value = (products || []).reduce((s: number, p: any) => s + Number(p.cost_price) * (stockMap.get(p.id) || 0), 0);
  const retail = (products || []).reduce((s: number, p: any) => s + Number(p.price) * (stockMap.get(p.id) || 0), 0);

  const addProduct = (
    <FormDialog openParam="add" title={`Add ${settings.catalog_singular.toLowerCase()}`} hint="Opening stock is optional" trigger={<><Plus size={14} /> Add {settings.catalog_singular.toLowerCase()}</>}>
      <form action={createProduct} className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2"><label className="label">{settings.catalog_singular} name *</label><input name="name" className="input" placeholder={settings.catalog_singular === 'Product' ? 'Rice 5kg' : 'Haircut, room or package'} required /></div>
        <div><label className="label">Type</label><select name="kind" className="select" defaultValue={preset.defaultKind}><option value="product">Product</option><option value="service">Service</option><option value="package">Package</option></select></div>
        <div><label className="label">Category</label><select name="category" className="select">{categories.map((c)=><option key={c} value={c}>{c}</option>)}</select></div>
        <div><label className="label">Unit</label><select name="unit" className="select" defaultValue={moduleSettings.catalog.default_unit}>{settings.unit_options.map((u)=><option key={u} value={u}>{u}</option>)}</select></div>
        <div><label className="label">SKU</label><input name="sku" className="input" placeholder="RG-041" /></div>
        <div><label className="label">Barcode</label><input name="barcode" className="input" placeholder="4792…" /></div>
        <div><label className="label">Cost price</label><input name="cost_price" type="number" step="0.01" min="0" className="input" defaultValue="0" /></div>
        <div><label className="label">Selling price</label><input name="price" type="number" step="0.01" min="0" className="input" defaultValue="0" /></div>
        <div><label className="label">Tax rate %</label><input name="tax_rate" type="number" step="0.01" min="0" className="input" defaultValue={moduleSettings.catalog.default_tax_rate} /></div>
        {preset.trackStock ? <><div><label className="label">Reorder level</label><input name="reorder_level" type="number" min="0" className="input" defaultValue={moduleSettings.catalog.default_reorder_level} /></div><div><label className="label">Opening stock</label><input name="opening_stock" type="number" step="1" min="0" className="input" defaultValue="0" /></div></> : <div className="sm:col-span-2"><label className="label">Duration (minutes)</label><input name="duration_minutes" type="number" min="0" className="input" defaultValue="30" /></div>}
        <div className="sm:col-span-2"><label className="label">Description</label><input name="description" className="input" placeholder="Optional details for the POS" /></div>
        <input type="hidden" name="track_stock_present" value="1" />
        <label className="flex items-center gap-2 text-xs font-medium sm:col-span-2"><input type="checkbox" name="track_stock" defaultChecked={preset.trackStock && moduleSettings.catalog.default_track_stock} className="h-4 w-4" /> Track stock for this item</label>
        <div className="flex items-end sm:col-span-2"><button className="btn-primary w-full sm:w-auto">Add {settings.catalog_singular.toLowerCase()} <ArrowRight size={14} /></button></div>
      </form>
    </FormDialog>
  );

  const importCsv = (
    <FormDialog openParam="import" title="Import products" hint="In Excel, choose Save As → CSV UTF-8" triggerClass="btn-soft btn-sm" trigger={<><Upload size={14} /> Import CSV</>}>
      <form action={importProducts} className="grid gap-4 p-4">
        <div><label className="label" htmlFor="import-file">CSV file</label><input id="import-file" type="file" name="file" accept=".csv,text/csv" className="input py-2" required /><div className="mt-1.5 text-[10px] text-muted">Columns: name, category, unit, cost_price, price, tax_rate, reorder_level, opening_stock, sku, barcode, kind, track_stock. Only <b>name</b> is required. Items with a name that already exists are skipped.</div></div>
        <div className="flex flex-wrap justify-end gap-2"><a href="/sample-products.csv" download className="btn-soft btn-sm">Download sample</a><button className="btn-primary btn-sm"><Upload size={14} /> Import</button></div>
      </form>
    </FormDialog>
  );

  return (
    <div>
      <PageHeader kicker={settings.catalog_label} title={settings.catalog_label} description={`${products?.length || 0} ${settings.catalog_label.toLowerCase()} at ${ctx.activeStore.name}. Products, services and packages live in one catalog.`} actions={<>{ctx.role !== 'cashier' ? importCsv : null}<Link href="/app/inventory/labels" className="btn-soft btn-sm"><Tag size={14} /> Labels</Link><Link href="/api/export?type=products" className="btn-soft btn-sm"><Download size={14} /> Export</Link>{addProduct}</>} />
      <Flash error={sp.error} message={sp.message} />
      {expiring?.length ? <Link href="/app/inventory/expiry" className="mb-3 flex items-center justify-between gap-3 rounded-xl border border-amber/30 bg-amber/5 px-4 py-3 text-sm text-amber"><span className="flex items-center gap-2"><AlertTriangle size={15} /> {expiredCount ? `${expiredCount} batch${expiredCount === 1 ? '' : 'es'} expired, ` : ''}{expiring.length - expiredCount} expiring in the next 30 days.</span><span className="inline-flex items-center gap-1 text-xs font-semibold">Review <ArrowRight size={13} /></span></Link> : null}
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
        <Stat label={settings.catalog_label} value={num(products?.length)} hint={`${num(products?.filter((p:any)=>p.is_active).length)} active`} icon={<Boxes size={15} />} />
        <Stat label="Low stock" value={num(low.length)} hint="At or below reorder" tone={low.length ? 'warn' : 'good'} icon={<AlertTriangle size={15} />} />
        <Stat label="Out of stock" value={num(out.length)} hint="Needs a purchase order" tone={out.length ? 'bad' : 'good'} icon={<XCircle size={15} />} />
        <Stat label="Stock value" value={lkr(value, true)} hint={`${lkr(retail, true)} at retail`} icon={<TrendingUp size={15} />} />
      </div>

      <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <form className="flex flex-1 gap-2" action="/app/inventory">
          <div className="relative flex-1"><Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><input name="q" defaultValue={sp.q || ''} className="input pl-9" placeholder="Search name, SKU or barcode" /></div>
          {sp.filter ? <input type="hidden" name="filter" value={sp.filter} /> : null}<button className="btn-soft btn-sm">Search</button>
        </form>
        <div className="flex gap-1.5"><Link href="/app/inventory" className={`pill ${!sp.filter ? 'border-ink bg-ink text-white' : ''}`}>All</Link><Link href="/app/inventory?filter=low" className={`pill ${sp.filter === 'low' ? 'border-amber bg-amber/10 text-amber' : ''}`}>Low</Link><Link href="/app/inventory?filter=out" className={`pill ${sp.filter === 'out' ? 'border-rose bg-rose/5 text-rose' : ''}`}>Out</Link></div>
      </div>

      <div className="mt-3 table-wrap rounded-2xl border border-line bg-white">
        <table className="table">
          <thead><tr><th>{settings.catalog_singular}</th><th>SKU / barcode</th><th className="text-right">Cost</th><th className="text-right">Price</th><th className="text-right">Margin</th><th className="text-right">Stock</th><th>Status</th></tr></thead>
          <tbody>
            {rows.map((p) => {
              const margin = Number(p.price) ? ((Number(p.price) - Number(p.cost_price)) / Number(p.price)) * 100 : 0;
              const stockQty = Number(p.stock || 0);
              return <tr key={p.id} className="hover:bg-paper/50"><td><Link href={`/app/inventory/${p.id}`} className="font-semibold hover:text-blue">{p.name}</Link><div className="text-[10px] text-muted">{p.category} · per {p.unit}{p.kind && p.kind !== 'product' ? ` · ${kindLabel(p.kind)}` : ''}</div></td><td className="text-[11px] text-muted">{p.sku || '—'}<br /><span className="font-mono text-[10px]">{p.barcode || ''}</span></td><td className="text-right text-[12px]">{lkr(p.cost_price)}</td><td className="text-right text-[12px] font-semibold">{lkr(p.price)}</td><td className={`text-right text-[11px] ${margin < 15 ? 'text-rose' : 'text-teal'}`}>{margin.toFixed(0)}%</td><td className={`text-right text-[12px] font-semibold ${p.track_stock ? (stockQty <= 0 ? 'text-rose' : stockQty <= p.reorder_level ? 'text-amber' : '') : 'text-muted'}`}>{p.track_stock ? <>{num(stockQty)} <span className="text-[9px] font-normal text-muted">{p.unit}</span></> : <span className="text-[10px] font-normal">Not tracked</span>}</td><td>{!p.track_stock ? <Badge tone="blue">{kindLabel(p.kind || 'service')}</Badge> : stockQty <= 0 ? <Badge tone="rose">Out</Badge> : stockQty <= p.reorder_level ? <Badge tone="amber">Low</Badge> : <Badge tone="teal">In stock</Badge>}</td></tr>;
            })}
            {!rows.length ? <tr><td colSpan={7} className="py-10 text-center text-sm text-muted">No products match this view.</td></tr> : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
