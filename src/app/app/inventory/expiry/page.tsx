import Link from 'next/link';
import { AlertTriangle, ArrowLeft, CalendarClock, Download, FileUp, PackagePlus, Trash2, XCircle } from 'lucide-react';
import { requireAuth } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { addBatch, importBatches, writeOffBatch } from '@/app/actions-batches';
import { daysToExpiry, expiryState } from '@/lib/batches';
import { fmtDate, lkr, num } from '@/lib/utils';
import { Badge, Card, Flash, PageHeader, Stat } from '@/components/ui';

export const dynamic = 'force-dynamic';

const WINDOWS = [7, 30, 90] as const;

export default async function ExpiryPage({ searchParams }: { searchParams: Promise<{ window?: string; error?: string; message?: string }> }) {
  const sp = await searchParams;
  const ctx = await requireAuth();
  const windowDays = WINDOWS.includes(Number(sp.window) as any) ? Number(sp.window) : 30;
  const view = sp.window === 'all' ? 'all' : sp.window === 'expired' ? 'expired' : 'window';
  const supabase = await createClient();
  const [{ data: batches }, { data: products }] = await Promise.all([
    supabase.from('product_batches').select('*, product:products(name,unit,price)').eq('store_id', ctx.activeStore.id).gt('qty_remaining', 0).order('expiry_date', { ascending: true, nullsFirst: false }),
    supabase.from('products').select('id,name,unit,cost_price').eq('tenant_id', ctx.tenant.id).eq('is_active', true).eq('track_stock', true).order('name'),
  ]);
  const all = (batches || []).map((b: any) => ({ ...b, product: Array.isArray(b.product) ? b.product[0] : b.product, days: daysToExpiry(b.expiry_date) }));
  const expired = all.filter((b) => b.days !== null && b.days < 0);
  const soon = all.filter((b) => b.days !== null && b.days >= 0 && b.days <= windowDays);
  const atRisk = [...expired, ...soon].reduce((s, b) => s + Number(b.qty_remaining) * Number(b.cost_price), 0);
  const rows = view === 'all' ? all : view === 'expired' ? expired : [...expired, ...soon];
  const back = `/app/inventory/expiry${sp.window ? `?window=${sp.window}` : ''}`;

  return (
    <div>
      <Link href="/app/inventory" className="mb-3 inline-flex items-center gap-1 text-xs font-semibold text-muted"><ArrowLeft size={13} /> Inventory</Link>
      <PageHeader kicker="Expiry & batches" title="What expires next" description={`Batches with stock left at ${ctx.activeStore.name}. Sales take stock from the batch that expires first.`} actions={<><a href="#import" className="btn-soft btn-sm"><FileUp size={14} /> Import CSV</a><a href="#receive" className="btn-primary btn-sm"><PackagePlus size={14} /> Receive a batch</a></>} />
      <Flash error={sp.error} message={sp.message} />
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
        <Stat label="Expired" value={num(expired.length)} hint="Batches to remove" tone={expired.length ? 'bad' : 'good'} icon={<XCircle size={15} />} />
        <Stat label={`Next ${windowDays} days`} value={num(soon.length)} hint="Sell these first" tone={soon.length ? 'warn' : 'good'} icon={<AlertTriangle size={15} />} />
        <Stat label="Value at risk" value={lkr(atRisk, true)} hint="At cost price" tone={atRisk ? 'warn' : 'default'} icon={<CalendarClock size={15} />} />
        <Stat label="Open batches" value={num(all.length)} hint="With stock left" icon={<PackagePlus size={15} />} />
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {WINDOWS.map((w) => <Link key={w} href={`/app/inventory/expiry?window=${w}`} className={`pill ${view === 'window' && windowDays === w ? 'border-ink bg-ink text-white' : ''}`}>Expired + next {w}d</Link>)}
        <Link href="/app/inventory/expiry?window=expired" className={`pill ${view === 'expired' ? 'border-rose bg-rose/5 text-rose' : ''}`}>Expired only</Link>
        <Link href="/app/inventory/expiry?window=all" className={`pill ${view === 'all' ? 'border-ink bg-ink text-white' : ''}`}>All batches</Link>
      </div>

      <div className="mt-3 table-wrap rounded-2xl border border-line bg-white">
        <table className="table">
          <thead><tr><th>Item</th><th>Batch</th><th>Expiry</th><th className="text-right">Left</th><th className="text-right">Cost value</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {rows.map((b) => {
              const st = expiryState(b.expiry_date, windowDays);
              return <tr key={b.id}>
                <td><Link href={`/app/inventory/${b.product_id}`} className="font-semibold hover:text-blue">{b.product?.name || 'Item'}</Link><div className="text-[10px] text-muted">Received {fmtDate(b.received_at)}</div></td>
                <td className="text-[11px] text-muted">{b.batch_no || '—'}</td>
                <td className="text-[12px]">{fmtDate(b.expiry_date)}</td>
                <td className="text-right text-[12px] font-semibold">{num(b.qty_remaining)} <span className="text-[9px] font-normal text-muted">{b.product?.unit}</span></td>
                <td className="text-right text-[12px]">{lkr(Number(b.qty_remaining) * Number(b.cost_price))}</td>
                <td><Badge tone={st.tone}>{st.label}</Badge></td>
                <td className="text-right">{b.days !== null && b.days <= windowDays ? <form action={writeOffBatch}><input type="hidden" name="batch_id" value={b.id} /><input type="hidden" name="back" value={back} /><input type="hidden" name="reason" value={b.days < 0 ? 'expired' : 'near expiry'} /><button className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose"><Trash2 size={12} /> Write off</button></form> : null}</td>
              </tr>;
            })}
            {!rows.length ? <tr><td colSpan={7} className="py-10 text-center text-sm text-muted">{all.length ? 'Nothing expires in this window.' : 'No batches yet. Receive stock with an expiry date below, on an item page, or when recording a purchase.'}</td></tr> : null}
          </tbody>
        </table>
      </div>

      <Card className="mt-3" >
        <div id="receive" className="flex items-center gap-2 text-sm font-semibold"><PackagePlus size={16} className="text-blue" /> Receive a batch</div>
        <p className="mt-1 text-[11px] text-muted">Adds the quantity to stock and remembers its expiry date.</p>
        <form action={addBatch} className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <input type="hidden" name="back" value={back} />
          <div className="sm:col-span-2"><label className="label">Item *</label><select name="product_id" className="select" required defaultValue=""><option value="" disabled>Choose an item</option>{(products || []).map((p: any) => <option key={p.id} value={p.id}>{p.name} · {p.unit}</option>)}</select></div>
          <div><label className="label">Batch / lot no.</label><input name="batch_no" className="input" placeholder="LOT-2412" /></div>
          <div><label className="label">Expiry date</label><input name="expiry_date" type="date" className="input" /></div>
          <div><label className="label">Quantity *</label><input name="qty" type="number" min="0.001" step="0.001" className="input" required /></div>
          <div><label className="label">Cost per unit</label><input name="cost_price" type="number" min="0" step="0.01" className="input" placeholder="Item cost" /></div>
          <div className="sm:col-span-2 lg:col-span-6"><button className="btn-primary">Receive batch</button></div>
        </form>
      </Card>

      <Card className="mt-3">
        <div id="import" className="flex scroll-mt-24 items-center gap-2 text-sm font-semibold"><FileUp size={16} className="text-blue" /> Import batches from a spreadsheet</div>
        <ol className="mt-2 list-decimal space-y-0.5 pl-5 text-[11px] text-muted">
          <li>Download the template and open it in Excel or Google Sheets.</li>
          <li>One row per batch: <span className="font-mono">item, batch_no, expiry_date, quantity, cost_price</span>. Item can be the name, barcode or SKU.</li>
          <li>Dates like 2026-12-24 or 24/12/2026. Leave cost blank to use the item&apos;s cost.</li>
          <li>Save as CSV and upload. If any row is wrong, nothing is imported and you&apos;re told which rows to fix.</li>
        </ol>
        <form action={importBatches} className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center">
          <input type="file" name="file" accept=".csv,text/csv" required className="input py-2 sm:max-w-sm" />
          <button className="btn-primary"><FileUp size={14} /> Import</button>
          <a href="/templates/batches-import.csv" download className="btn-soft btn-sm"><Download size={14} /> Download template</a>
        </form>
      </Card>
    </div>
  );
}
