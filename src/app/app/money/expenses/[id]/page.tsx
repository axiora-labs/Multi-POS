import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Save, Trash2 } from 'lucide-react';
import { requireAuth } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { updateExpense, deleteExpense } from '@/app/actions';
import { fmtDate, lkr } from '@/lib/utils';
import { Card, Flash, PageHeader } from '@/components/ui';

export const dynamic = 'force-dynamic';

export default async function ExpensePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string; message?: string }> }) {
  const { id } = await params; const sp = await searchParams;
  const ctx = await requireAuth();
  const supabase = await createClient();
  const { data: expense } = await supabase.from('expenses').select('*').eq('id', id).eq('tenant_id', ctx.tenant.id).maybeSingle();
  if (!expense) notFound();
  return (
    <div>
      <Link href="/app/money" className="mb-3 inline-flex items-center gap-1 text-xs font-semibold text-muted"><ArrowLeft size={13} /> Money</Link>
      <PageHeader kicker={`${expense.category} · ${fmtDate(expense.paid_at)}`} title={expense.description} description={`Paid ${lkr(expense.amount)} via ${expense.method}.`} />
      <Flash error={sp.error} message={sp.message} />
      <Card>
        <form action={updateExpense} className="grid gap-3 sm:grid-cols-2"><input type="hidden" name="expense_id" value={expense.id} /><div className="sm:col-span-2"><label className="label">Description</label><input name="description" className="input" defaultValue={expense.description} required /></div><div><label className="label">Amount</label><input name="amount" type="number" step="0.01" min="0.01" className="input" defaultValue={expense.amount} required /></div><div><label className="label">Category</label><select name="category" className="select" defaultValue={expense.category}><option>Rent</option><option>Utilities</option><option>Transport</option><option>Salaries</option><option>Stock</option><option>Marketing</option><option>Other</option></select></div><div><label className="label">Paid on</label><input name="paid_at" type="date" className="input" defaultValue={expense.paid_at} /></div><div><label className="label">Method</label><select name="method" className="select" defaultValue={expense.method}><option value="cash">Cash</option><option value="bank">Bank</option><option value="card">Card</option></select></div><div><label className="label">Vendor</label><input name="vendor" className="input" defaultValue={expense.vendor || ''} /></div><div><label className="label">Note</label><input name="note" className="input" defaultValue={expense.note || ''} /></div><div className="sm:col-span-2"><button className="btn-primary"><Save size={14} /> Save expense</button></div></form>
        <form action={deleteExpense} className="mt-4 border-t border-line pt-4"><input type="hidden" name="expense_id" value={expense.id} /><button className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose"><Trash2 size={13} /> Delete expense</button></form>
      </Card>
    </div>
  );
}
