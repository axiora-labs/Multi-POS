import Link from 'next/link';
import { ArrowRight, FilePlus2, FileText, Plus, ReceiptText, Wallet } from 'lucide-react';
import { requireAuth, can } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { createDocument } from '@/app/actions';
import { fmtDate, lkr } from '@/lib/utils';
import { Badge, Flash, PageHeader, Stat } from '@/components/ui';

export const dynamic = 'force-dynamic';

export default async function InvoicesPage({ searchParams }: { searchParams: Promise<{ error?: string; message?: string; add?: string }> }) {
  const sp = await searchParams;
  const ctx = await requireAuth();
  const supabase = await createClient();
  const [{ data: docs }, { data: customers }] = await Promise.all([
    supabase.from('documents').select('*, customer:customers(name)').eq('tenant_id', ctx.tenant.id).order('created_at', { ascending: false }),
    supabase.from('customers').select('id,name').eq('tenant_id', ctx.tenant.id).eq('is_active', true).order('name'),
  ]);
  const invoices = (docs || []).filter((d: any) => d.doc_type === 'invoice');
  const quotes = (docs || []).filter((d: any) => d.doc_type === 'quotation');
  const outstanding = invoices.reduce((s, d: any) => s + Math.max(0, Number(d.total) - Number(d.paid)), 0);
  return (
    <div>
      <PageHeader kicker="Documents" title="Invoices & quotations" description="VAT-ready documents with a number, a due date and a clear status." actions={<a href="/app/invoices?add=1#new-doc" className="btn-primary btn-sm"><Plus size={14} /> New document</a>} />
      <Flash error={sp.error} message={sp.message} />
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
        <Stat label="Invoices" value={invoices.length} hint="Issued" icon={<ReceiptText size={15} />} />
        <Stat label="Quotations" value={quotes.length} hint="Open pipeline" icon={<FileText size={15} />} />
        <Stat label="Outstanding" value={lkr(outstanding, true)} hint="Unpaid invoice value" tone={outstanding ? 'warn' : 'good'} icon={<Wallet size={15} />} />
        <Stat label="Paid" value={lkr(invoices.reduce((s, d:any)=>s+Number(d.paid),0), true)} hint="Collected" tone="good" icon={<ArrowRight size={15} />} />
      </div>
      <div className="mt-3 table-wrap rounded-2xl border border-line bg-white">
        <table className="table"><thead><tr><th>Number</th><th>Type</th><th>Customer</th><th>Status</th><th>Issued</th><th>Due</th><th className="text-right">Total</th><th></th></tr></thead><tbody>
          {(docs || []).map((d: any) => <tr key={d.id} className="hover:bg-paper/50"><td className="font-semibold">{d.number}</td><td><Badge tone={d.doc_type === 'invoice' ? 'blue' : 'default'}>{d.doc_type}</Badge></td><td>{d.customer?.name || '—'}</td><td><Badge tone={d.status === 'paid' ? 'teal' : d.status === 'partial' ? 'amber' : d.status === 'accepted' ? 'blue' : 'default'}>{d.status}</Badge></td><td className="text-[11px] text-muted">{fmtDate(d.issue_date)}</td><td className="text-[11px] text-muted">{fmtDate(d.due_date)}</td><td className="text-right font-semibold">{lkr(d.total)}</td><td className="text-right"><Link href={`/invoice/${d.id}`} className="text-[10px] font-semibold text-blue">Open</Link></td></tr>)}
          {!docs?.length ? <tr><td colSpan={8} className="py-10 text-center text-sm text-muted">No documents yet.</td></tr> : null}
        </tbody></table>
      </div>
      <details id="new-doc" open={sp.add === '1'} className="card mt-3 scroll-mt-24 p-0">
        <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-4"><div className="flex items-center gap-2 text-sm font-semibold"><FilePlus2 size={16} className="text-blue" /> Create invoice or quotation</div><span className="text-[10px] text-muted">Up to six lines</span></summary>
        <form action={createDocument} className="border-t border-line p-4">
          <div className="grid gap-3 sm:grid-cols-4">
            <div><label className="label">Type</label><select name="doc_type" className="select"><option value="invoice">Invoice</option><option value="quotation">Quotation</option></select></div>
            <div><label className="label">Customer</label><select name="customer_id" className="select"><option value="">Walk-in / no customer</option>{(customers || []).map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
            <div><label className="label">Issue date</label><input name="issue_date" type="date" className="input" defaultValue={new Date().toISOString().slice(0,10)} /></div>
            <div><label className="label">Due date</label><input name="due_date" type="date" className="input" defaultValue={new Date(Date.now()+30*86400000).toISOString().slice(0,10)} /></div>
          </div>
          <div className="mt-4 overflow-x-auto"><table className="table"><thead><tr><th>Description</th><th>Qty</th><th>Unit price</th><th>Tax %</th></tr></thead><tbody>
            {[1,2,3,4,5,6].map((i) => <tr key={i}><td><input name={`description_${i}`} className="input min-w-[220px]" placeholder="Item or service" /></td><td><input name={`qty_${i}`} type="number" min="0" step="0.01" className="input w-24" placeholder="1" /></td><td><input name={`price_${i}`} type="number" min="0" step="0.01" className="input w-32" placeholder="0.00" /></td><td><input name={`tax_${i}`} type="number" min="0" step="0.01" className="input w-24" placeholder="0" /></td></tr>)}
          </tbody></table></div>
          <div className="mt-3"><label className="label">Notes</label><input name="notes" className="input" placeholder="Payment terms, bank details…" /></div>
          <button className="btn-primary mt-3">Create document <ArrowRight size={14} /></button>
        </form>
      </details>
    </div>
  );
}
