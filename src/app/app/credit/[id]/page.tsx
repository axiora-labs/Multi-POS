import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { ArrowLeft, Save, Trash2 } from 'lucide-react';
import { requireAuth } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { updateCreditEntry, deleteCreditEntry } from '@/app/actions';
import { fmtDate, lkr } from '@/lib/utils';
import { Card, Flash, PageHeader, Badge } from '@/components/ui';

export const dynamic = 'force-dynamic';

export default async function CreditEntryPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string; message?: string }> }) {
  const { id } = await params; const sp = await searchParams;
  const ctx = await requireAuth();
  if (ctx.role === 'cashier') redirect('/app');
  const supabase = await createClient();
  const { data: entry } = await supabase.from('credit_entries').select('*, customer:customers(name,phone)').eq('id', id).eq('tenant_id', ctx.tenant.id).maybeSingle();
  if (!entry) notFound();
  const customer = Array.isArray(entry.customer) ? entry.customer[0] : entry.customer;
  return (
    <div>
      <Link href="/app/credit" className="mb-3 inline-flex items-center gap-1 text-xs font-semibold text-muted"><ArrowLeft size={13} /> Credit book</Link>
      <PageHeader kicker={`${customer?.name || 'Customer'} · ${fmtDate(entry.created_at)}`} title={`${entry.type === 'payment' ? 'Payment' : entry.type === 'charge' ? 'Credit charge' : 'Adjustment'} · ${lkr(Math.abs(entry.amount))}`} description="Correct an entry or remove a mistake. Every change affects the customer balance." actions={<Badge tone={entry.type === 'payment' ? 'teal' : 'amber'}>{entry.type}</Badge>} />
      <Flash error={sp.error} message={sp.message} />
      <Card>
        <form action={updateCreditEntry} className="grid gap-3 sm:grid-cols-2"><input type="hidden" name="entry_id" value={entry.id} /><div><label className="label">Type</label><select name="type" className="select" defaultValue={entry.type}><option value="charge">Credit charge</option><option value="payment">Payment received</option><option value="adjustment">Adjustment</option></select></div><div><label className="label">Amount</label><input name="amount" type="number" min="0.01" step="0.01" className="input" defaultValue={Math.abs(entry.amount)} required /></div><div><label className="label">Due date</label><input name="due_date" type="date" className="input" defaultValue={entry.due_date || ''} /></div><div><label className="label">Note</label><input name="note" className="input" defaultValue={entry.note || ''} /></div><div className="sm:col-span-2"><button className="btn-primary"><Save size={14} /> Save entry</button></div></form>
        <form action={deleteCreditEntry} className="mt-4 border-t border-line pt-4"><input type="hidden" name="entry_id" value={entry.id} /><button className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose"><Trash2 size={13} /> Delete entry</button><div className="mt-1 text-[9px] text-muted">Only an owner or manager can delete a ledger entry.</div></form>
      </Card>
    </div>
  );
}
