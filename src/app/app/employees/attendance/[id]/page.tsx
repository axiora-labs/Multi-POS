import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { ArrowLeft, Save, Trash2 } from 'lucide-react';
import { requireAuth } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { updateShift, deleteShift } from '@/app/actions';
import { fmtDateTime } from '@/lib/utils';
import { Card, Flash, PageHeader } from '@/components/ui';

export const dynamic = 'force-dynamic';

function localInput(value: string | null) {
  if (!value) return '';
  const d = new Date(value);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

export default async function AttendanceEdit({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string; message?: string }> }) {
  const { id } = await params; const sp = await searchParams;
  const ctx = await requireAuth();
  if (ctx.role === 'cashier') redirect('/app');
  const supabase = await createClient();
  const { data: shift } = await supabase.from('shifts').select('*, employee:employees(name)').eq('id', id).eq('tenant_id', ctx.tenant.id).maybeSingle();
  if (!shift) notFound();
  const employee = Array.isArray(shift.employee) ? shift.employee[0] : shift.employee;
  return (
    <div>
      <Link href="/app/employees/attendance" className="mb-3 inline-flex items-center gap-1 text-xs font-semibold text-muted"><ArrowLeft size={13} /> Attendance</Link>
      <PageHeader kicker={employee?.name || 'Employee'} title="Correct attendance" description={`${fmtDateTime(shift.clock_in)} → ${shift.clock_out ? fmtDateTime(shift.clock_out) : 'open'}`} />
      <Flash error={sp.error} message={sp.message} />
      <Card>
        <form action={updateShift} className="grid gap-3 sm:grid-cols-2"><input type="hidden" name="shift_id" value={shift.id} /><input type="hidden" name="employee_id" value={shift.employee_id} /><div><label className="label">Clock in</label><input type="datetime-local" name="clock_in" defaultValue={localInput(shift.clock_in)} className="input" required /></div><div><label className="label">Clock out</label><input type="datetime-local" name="clock_out" defaultValue={localInput(shift.clock_out)} className="input" /></div><div><label className="label">Opening cash</label><input name="opening_cash" type="number" step="0.01" defaultValue={shift.opening_cash || 0} className="input" /></div><div><label className="label">Closing cash</label><input name="closing_cash" type="number" step="0.01" defaultValue={shift.closing_cash ?? ''} className="input" /></div><div className="sm:col-span-2"><label className="label">Note</label><input name="note" defaultValue={shift.note || ''} className="input" /></div><div className="sm:col-span-2"><button className="btn-primary"><Save size={14} /> Save correction</button></div></form>
        <form action={deleteShift} className="mt-4 border-t border-line pt-4"><input type="hidden" name="shift_id" value={shift.id} /><button className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose"><Trash2 size={13} /> Delete attendance</button></form>
      </Card>
    </div>
  );
}
