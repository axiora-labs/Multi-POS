import Link from 'next/link';
import { ArrowLeft, Barcode, Search, Wand2 } from 'lucide-react';
import { requireAuth } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { assignMissingBarcodes } from '@/app/actions-labels';
import { code128Svg, isEncodable } from '@/lib/barcode';
import { lkr } from '@/lib/utils';
import { Card, Flash, PageHeader } from '@/components/ui';
import { PrintButton } from '@/components/print-button';

export const dynamic = 'force-dynamic';

const SIZES = {
  '50x30': { label: 'Thermal 50 × 30 mm', w: 50, h: 30, sheet: false },
  '38x25': { label: 'Thermal 38 × 25 mm', w: 38, h: 25, sheet: false },
  a4: { label: 'A4 sheet · 24 labels (70 × 37 mm)', w: 70, h: 37, sheet: true },
} as const;
type SizeKey = keyof typeof SIZES;

export default async function LabelsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const ctx = await requireAuth();
  const supabase = await createClient();
  const { data: products } = await supabase.from('products').select('id,name,barcode,sku,price,unit').eq('tenant_id', ctx.tenant.id).eq('is_active', true).order('name');
  const all = (products || []) as { id: string; name: string; barcode: string | null; sku: string | null; price: number; unit: string }[];
  const q = (sp.q || '').toLowerCase();
  const list = q ? all.filter((p) => p.name.toLowerCase().includes(q) || (p.barcode || '').includes(q) || (p.sku || '').toLowerCase().includes(q)) : all;
  const preselected = new Set((sp.ids || '').split(',').filter(Boolean));
  const size: SizeKey = (sp.size && sp.size in SIZES ? sp.size : '50x30') as SizeKey;
  const spec = SIZES[size];
  const showPrice = sp.go ? sp.price === '1' : true;
  const showName = sp.go ? sp.name === '1' : true;
  const missing = all.filter((p) => !p.barcode).length;

  // Build the print queue from c_<id>=copies.
  const queue: typeof all = [];
  if (sp.go) {
    for (const p of all) {
      const copies = Math.min(200, Math.max(0, Math.floor(Number(sp[`c_${p.id}`]) || 0)));
      if (copies && p.barcode && isEncodable(p.barcode)) for (let i = 0; i < copies; i++) queue.push(p);
    }
  }
  const back = '/app/inventory/labels';

  return (
    <div>
      <style>{`
        .label-cell { width:${spec.w}mm; height:${spec.h}mm; box-sizing:border-box; padding:1.5mm 2mm; display:flex; flex-direction:column; justify-content:space-between; overflow:hidden; background:#fff; color:#000; font-family:Inter,Arial,sans-serif; }
        .label-cell svg { width:100%; height:${Math.round(spec.h * 0.42)}mm; display:block; }
        ${spec.sheet
          ? `.label-sheet { display:grid; grid-template-columns:repeat(3, ${spec.w}mm); grid-auto-rows:${spec.h}mm; width:210mm; padding:0; }
             @media print { @page { size:A4; margin:0 } }`
          : `.label-sheet { display:flex; flex-wrap:wrap; gap:3mm; }
             @media print { @page { size:${spec.w}mm ${spec.h}mm; margin:0 } .label-sheet { display:block } .label-cell { page-break-after:always; break-after:page; } }`}
        @media screen { .label-cell { outline:1px dashed #d2d2d7; } }
        @media print { body * { visibility:hidden !important } .label-sheet, .label-sheet * { visibility:visible !important } .label-sheet { position:absolute; left:0; top:0; gap:0 } }
      `}</style>

      <div className="no-print">
        <Link href="/app/inventory" className="mb-3 inline-flex items-center gap-1 text-xs font-semibold text-muted"><ArrowLeft size={13} /> Inventory</Link>
        <PageHeader kicker="Barcode labels" title="Print barcode labels" description="Pick items and how many labels you need, then print on a thermal label printer or an A4 label sheet." />
        <Flash error={sp.error} message={sp.message} />

        {missing ? <Card className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div><div className="text-sm font-semibold">{missing} item{missing === 1 ? ' has' : 's have'} no barcode</div><div className="text-[11px] text-muted">Axiora can give each one its own in-store number (starting with 20) that scans at the till.</div></div>
          {ctx.role !== 'cashier' ? <form action={assignMissingBarcodes}><input type="hidden" name="back" value={back} /><button className="btn-primary btn-sm"><Wand2 size={14} /> Generate barcodes</button></form> : null}
        </Card> : null}

        <form action="/app/inventory/labels" className="mb-3 flex gap-2">
          <div className="relative flex-1"><Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><input name="q" defaultValue={sp.q || ''} className="input pl-9" placeholder="Search name, SKU or barcode" /></div>
          <button className="btn-soft btn-sm">Search</button>
        </form>

        <form action="/app/inventory/labels" className="card p-0">
          <input type="hidden" name="go" value="1" />
          {sp.q ? <input type="hidden" name="q" value={sp.q} /> : null}
          <div className="grid gap-3 border-b border-line p-4 sm:grid-cols-3">
            <div><label className="label">Label size</label><select name="size" defaultValue={size} className="select">{(Object.keys(SIZES) as SizeKey[]).map((k) => <option key={k} value={k}>{SIZES[k].label}</option>)}</select></div>
            <label className="flex items-end gap-2 pb-2 text-xs font-medium"><input type="checkbox" name="name" value="1" defaultChecked={showName} className="h-4 w-4" /> Show item name</label>
            <label className="flex items-end gap-2 pb-2 text-xs font-medium"><input type="checkbox" name="price" value="1" defaultChecked={showPrice} className="h-4 w-4" /> Show price</label>
          </div>
          <div className="table-wrap max-h-[420px] overflow-y-auto">
            <table className="table">
              <thead><tr><th>Item</th><th>Barcode</th><th className="text-right">Price</th><th className="w-28 text-right">Labels</th></tr></thead>
              <tbody>
                {list.map((p) => {
                  const printable = Boolean(p.barcode && isEncodable(p.barcode));
                  const def = sp.go ? Number(sp[`c_${p.id}`]) || 0 : preselected.has(p.id) ? 1 : 0;
                  return <tr key={p.id}>
                    <td className="font-semibold">{p.name}<div className="text-[10px] font-normal text-muted">per {p.unit}</div></td>
                    <td className="font-mono text-[11px]">{p.barcode || <span className="font-sans text-[10px] text-amber">No barcode</span>}</td>
                    <td className="text-right text-[12px]">{lkr(p.price)}</td>
                    <td className="text-right">{printable ? <input name={`c_${p.id}`} type="number" min="0" max="200" defaultValue={def || ''} placeholder="0" className="input ml-auto w-20 text-right" /> : <span className="text-[10px] text-muted">—</span>}</td>
                  </tr>;
                })}
                {!list.length ? <tr><td colSpan={4} className="py-8 text-center text-sm text-muted">No items found.</td></tr> : null}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between gap-3 border-t border-line p-4"><span className="text-[11px] text-muted">Preview appears below. Then press Print.</span><button className="btn-primary"><Barcode size={14} /> Preview labels</button></div>
        </form>

        {sp.go ? <div className="mt-5 flex items-center justify-between gap-3"><div><div className="text-sm font-semibold">{queue.length} label{queue.length === 1 ? '' : 's'} · {spec.label}</div><div className="text-[11px] text-muted">In the print dialog choose your label printer, scale 100% and no margins.</div></div>{queue.length ? <PrintButton label="Print labels" /> : null}</div> : null}
        {sp.go && !queue.length ? <div className="mt-3 text-sm text-muted">Enter a number of labels next to at least one item.</div> : null}
      </div>

      {queue.length ? <div className="label-sheet mt-3">
        {queue.map((p, i) => <div key={`${p.id}-${i}`} className="label-cell">
          {showName ? <div style={{ fontSize: spec.h < 28 ? '6.5pt' : '7.5pt', fontWeight: 600, lineHeight: 1.1, maxHeight: '2.3em', overflow: 'hidden' }}>{p.name}</div> : <div />}
          <div dangerouslySetInnerHTML={{ __html: code128Svg(p.barcode!) }} />
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', fontSize: '6.5pt' }}>
            <span style={{ fontFamily: 'monospace', letterSpacing: '.04em' }}>{p.barcode}</span>
            {showPrice ? <span style={{ fontSize: spec.h < 28 ? '8pt' : '9pt', fontWeight: 700 }}>{lkr(p.price)}</span> : null}
          </div>
        </div>)}
      </div> : null}
    </div>
  );
}
