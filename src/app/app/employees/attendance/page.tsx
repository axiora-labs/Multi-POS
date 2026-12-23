import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowLeft, CalendarDays, Clock, Download, Save, Trash2 } from 'lucide-react';
import { requireAuth, can } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { deleteShift, updateShift } from '@/app/actions';
import { fmtDate, fmtDateTime, lkr } from '@/lib/utils';
import { Badge, Card, Flash, PageHeader, Stat } from '@/components/ui';

export const dynamic = 'force-dynamic';

function localInput(value: string | null) {
  if (!value) return '';
  const d = new Date(value);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

export default async function AttendancePage({ searchParams }: { searchParams: Promise<{ month?: string; error?: string; message?: string }> }) {
  const sp = await searchParams;
  const ctx = await requireAuth();
  if (ctx.role === 'cashier') redirect('/app');
  if (!can(ctx, 'employees')) return <div className="card mx-auto max-w-lg p-8 text-center"><h1 className="text-xl font-semibold">Attendance is a Growth feature</h1><p className="mt-2 text-sm text-muted">Upgrade to manage attendance and payroll.</p><Link href="/app/billing" className="btn-primary mt-4">See plans</Link></div>;
  const month = /^\d{4}-\d{2}$/.test(sp.month || '') ? sp.month! : new Date().toISOString().slice(0, 7);
  const [year, mon] = month.split('-').map(Number);
  const start = `${month}-01`;
  const end = `${month}-${String(new Date(year, mon, 0).getDate()).padStart(2, '0')}`;
  const supabase = await createClient();
  const [{ data: shifts }, { data: employees }] = await Promise.all([
    supabase.from('shifts').select('*, employee:employees(name,role)').eq('tenant_id', ctx.tenant.id).gte('clock_in', `${start}T00:00:00+05:30`).lte('clock_in', `${end}T23:59:59+05:30`).order('clock_in', { ascending: false }),
    supabase.from('employees').select('id,name,role,is_active').eq('tenant_id', ctx.tenant.id).eq('is_active', true).order('name'),
  ]);
  const rows = shifts || [];
  const closed = rows.filter((s: any) => s.clock_out);
  const hours = closed.reduce((sum: number, s: any) => sum + Math.max(0, (new Date(s.clock_out).getTime() - new Date(s.clock_in).getTime()) / 3600000), 0);
  const open = rows.filter((s: any) => !s.clock_out);
  const byEmployee = new Map<string, number>();
  for (const s of closed) byEmployee.set(s.employee_id, (byEmployee.get(s.employee_id) || 0) + Math.max(0, (new Date(s.clock_out).getTime() - new Date(s.clock_in).getTime()) / 3600000));
  return (
    <div>
      <Link href="/app/employees" className="mb-3 inline-flex items-center gap-1 text-xs font-semibold text-muted"><ArrowLeft size={13} /> Team</Link>
      <PageHeader kicker="Workforce" title="Attendance" description="Check-ins, check-outs and corrections for the month. Every entry feeds payroll." actions={<><Link href="/app/employees/payroll" className="btn-soft btn-sm"><Download size={13} /> Payroll</Link><Link href="/app/employees?add=1#add-employee" className="btn-primary btn-sm">Add employee</Link></>} />
      <Flash error={sp.error} message={sp.message} />
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
        <Stat label="Entries" value={rows.length} hint={`${open.length} still open`} icon={<CalendarDays size={15} />} />
        <Stat label="Hours worked" value={`${hours.toFixed(1)}h`} hint="Closed shifts this month" icon={<Clock size={15} />} />
        <Stat label="Team covered" value={byEmployee.size} hint={`${employees?.length || 0} active employees`} icon={<Clock size={15} />} />
        <Stat label="Payroll hours" value={`${hours.toFixed(1)}h`} hint="Hourly employees use this" icon={<Download size={15} />} />
      </div>
      <div className="mt-3 card p-4">
        <div className="flex flex-wrap items-end justify-between gap-3"><form className="flex items-end gap-2"><div><label className="label">Month</label><input type="month" name="month" defaultValue={month} className="input" /></div><button className="btn-soft btn-sm">View</button></form><div className="text-[10px] text-muted">Employees can clock in from the Team screen. Owners and managers can correct a timestamp here.</div></div>
      </div>
      <div className="mt-3 table-wrap rounded-[22px] border border-line bg-white">
        <table className="table"><thead><tr><th>Employee</th><th>In</th><th>Out</th><th className="text-right">Hours</th><th className="text-right">Cash</th><th>Status</th><th></th></tr></thead><tbody>
          {rows.map((s: any) => {
            const h = s.clock_out ? Math.max(0, (new Date(s.clock_out).getTime() - new Date(s.clock_in).getTime()) / 3600000) : 0;
            return <tr key={s.id}><td className="font-medium">{s.employee?.name || '—'}</td><td className="text-[11px]">{fmtDateTime(s.clock_in)}</td><td className="text-[11px]">{s.clock_out ? fmtDateTime(s.clock_out) : <Badge tone="teal">Open</Badge>}</td><td className="text-right text-[12px] font-semibold">{h ? h.toFixed(1) : '—'}</td><td className="text-right text-[11px]">{s.closing_cash ? lkr(s.closing_cash) : lkr(s.opening_cash)}</td><td><Badge tone={s.status === 'corrected' ? 'amber' : s.clock_out ? 'default' : 'teal'}>{s.status === 'corrected' ? 'Corrected' : s.clock_out ? 'Closed' : 'On shift'}</Badge></td><td className="text-right"><Link href={`/app/employees/attendance/${s.id}`} className="text-[10px] font-semibold text-blue">Edit</Link></td></tr>;
          })}
          {!rows.length ? <tr><td colSpan={7} className="py-10 text-center text-sm text-muted">No attendance for {month}.</td></tr> : null}
        </tbody></table>
      </div>
    </div>
  );
}
