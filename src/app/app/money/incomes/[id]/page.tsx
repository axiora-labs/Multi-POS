import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Save, Trash2 } from 'lucide-react';
import { requireAuth } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { updateIncome, deleteIncome } from '@/app/actions';
import { fmtDate, lkr } from '@/lib/utils';
import { Card, Flash, PageHeader } from '@/components/ui';

export const dynamic = 'force-dynamic';

export default async function IncomePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string; message?: string }> }) {
  const { id } = await params; const sp = await searchParams;
  const ctx = await requireAuth();
  const supabase = await createClient();
  const { data: income } = await supabase.from('other_incomes').select('*').eq('id', id).eq('tenant_id', ctx.tenant.id).maybeSingle();
  if (!income) notFound();
  return (
    <div>
      <Link href="/app/money" className="mb-3 inline-flex items-center gap-1 text-xs font-semibold text-muted"><ArrowLeft size={13} /> Money</Link>
      <PageHeader kicker={`Other income · ${fmtDate(income.received_at)}`} title={income.source} description={`Received ${lkr(income.amount)} via ${income.method}.`} />
      <Flash error={sp.error} message={sp.message} />
      <Card>
        <form action={updateIncome} className="grid gap-3 sm:grid-cols-2"><input type="hidden" name="income_id" value={income.id} /><div className="sm:col-span-2"><label className="label">Source</label><input name="source" className="input" defaultValue={income.source} required /></div><div><label className="label">Amount</label><input name="amount" type="number" step="0.01" min="0.01" className="input" defaultValue={income.amount} required /></div><div><label className="label">Received on</label><input name="received_at" type="date" className="input" defaultValue={income.received_at} /></div><div><label className="label">Method</label><select name="method" className="select" defaultValue={income.method}><option value="cash">Cash</option><option value="bank">Bank</option><option value="card">Card</option></select></div><div><label className="label">Description</label><input name="description" className="input" defaultValue={income.description || ''} /></div><div><label className="label">Note</label><input name="note" className="input" defaultValue={income.note || ''} /></div><div className="sm:col-span-2"><button className="btn-primary"><Save size={14} /> Save income</button></div></form>
        <form action={deleteIncome} className="mt-4 border-t border-line pt-4"><input type="hidden" name="income_id" value={income.id} /><button className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose"><Trash2 size={13} /> Delete income</button></form>
      </Card>
    </div>
  );
}
