import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowLeft, Banknote, Check, Clock, Play, Save, Trash2 } from 'lucide-react';
import { requireAuth, can } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { deletePayrollRun, generatePayroll, setPayrollStatus } from '@/app/actions';
import { fmtDate, lkr } from '@/lib/utils';
import { Badge, Card, Flash, PageHeader, Stat } from '@/components/ui';

export const dynamic = 'force-dynamic';

export default async function PayrollPage({ searchParams }: { searchParams: Promise<{ month?: string; error?: string; message?: string }> }) {
  const sp = await searchParams;
  const ctx = await requireAuth();
  if (ctx.role === 'cashier') redirect('/app');
  if (!can(ctx, 'employees')) return <div className="card mx-auto max-w-lg p-8 text-center"><h1 className="text-xl font-semibold">Payroll is a Growth feature</h1><p className="mt-2 text-sm text-muted">Upgrade to run attendance-based payroll.</p><Link href="/app/billing" className="btn-primary mt-4">See plans</Link></div>;
  const month = /^\d{4}-\d{2}$/.test(sp.month || '') ? sp.month! : new Date().toISOString().slice(0, 7);
  const start = `${month}-01`;
  const supabase = await createClient();
  const [{ data: runs }, { data: employees }, { data: shifts }] = await Promise.all([
    supabase.from('payroll_runs').select('*, employee:employees(name,role)').eq('tenant_id', ctx.tenant.id).eq('period_start', start).order('created_at', { ascending: false }),
    supabase.from('employees').select('id,name,role,monthly_salary,hourly_rate').eq('tenant_id', ctx.tenant.id).eq('is_active', true).order('name'),
    supabase.from('shifts').select('employee_id,clock_in,clock_out').eq('tenant_id', ctx.tenant.id).gte('clock_in', `${start}T00:00:00+05:30`).lte('clock_in', `${month}-31T23:59:59+05:30`),
  ]);
  const hours = new Map<string, number>();
  for (const s of shifts || []) if (s.clock_out) hours.set(s.employee_id, (hours.get(s.employee_id) || 0) + Math.max(0, (new Date(s.clock_out).getTime() - new Date(s.clock_in).getTime()) / 3600000));
  const total = (runs || []).reduce((sum: number, r: any) => sum + Number(r.net_amount), 0);
  const paid = (runs || []).filter((r: any) => r.status === 'paid').length;
  return (
    <div>
      <Link href="/app/employees" className="mb-3 inline-flex items-center gap-1 text-xs font-semibold text-muted"><ArrowLeft size={13} /> Team</Link>
      <PageHeader kicker="Workforce" title="Payroll" description="Attendance and salary in one place. Prepare, review, then mark paid." actions={<><Link href="/app/employees/attendance" className="btn-soft btn-sm"><Clock size={13} /> Attendance</Link><Link href="/app/employees?add=1#add-employee" className="btn-primary btn-sm">Add employee</Link></>} />
      <Flash error={sp.error} message={sp.message} />
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
        <Stat label="Payroll this month" value={lkr(total, true)} hint={`${runs?.length || 0} entries`} icon={<Banknote size={15} />} />
        <Stat label="Paid" value={paid} hint={`${(runs?.length || 0) - paid} outstanding`} tone={paid === (runs?.length || 0) ? 'good' : 'warn'} icon={<Check size={15} />} />
        <Stat label="Active team" value={employees?.length || 0} hint="Included in the run" icon={<Clock size={15} />} />
        <Stat label="Attendance hours" value={`${Array.from(hours.values()).reduce((s, h) => s + h, 0).toFixed(1)}h`} hint="Closed shifts this month" icon={<Clock size={15} />} />
      </div>
      <Card className="mt-3">
        <div className="flex flex-wrap items-end justify-between gap-3"><div><div className="text-sm font-semibold">Prepare payroll</div><p className="mt-1 text-[11px] text-muted">Monthly salaried staff use their monthly salary. Hourly staff use recorded attendance hours. Nothing is charged automatically.</p></div><form action={generatePayroll} className="flex items-end gap-2"><div><label className="label">Month</label><input type="month" name="month" defaultValue={month} className="input" /></div><button className="btn-primary btn-sm"><Play size={13} /> Prepare run</button></form></div>
      </Card>
      <div className="mt-3 table-wrap rounded-[22px] border border-line bg-white">
        <table className="table"><thead><tr><th>Employee</th><th>Period</th><th className="text-right">Hours</th><th className="text-right">Base</th><th className="text-right">Deductions</th><th className="text-right">Net</th><th>Status</th><th></th></tr></thead><tbody>
          {(runs || []).map((r: any) => <tr key={r.id}><td><div className="font-semibold">{r.employee?.name || '—'}</div><div className="text-[10px] text-muted capitalize">{r.employee?.role}</div></td><td className="text-[11px] text-muted">{fmtDate(r.period_start)} → {fmtDate(r.period_end)}</td><td className="text-right text-[11px]">{Number(r.hours).toFixed(1)}h</td><td className="text-right text-[11px]">{lkr(r.base_amount)}</td><td className="text-right text-[11px]">{lkr(r.deductions)}</td><td className="text-right text-[12px] font-semibold">{lkr(r.net_amount)}</td><td><Badge tone={r.status === 'paid' ? 'teal' : r.status === 'approved' ? 'blue' : 'amber'}>{r.status}</Badge></td><td className="text-right"><div className="flex justify-end gap-2">{r.status !== 'paid' ? <form action={setPayrollStatus}><input type="hidden" name="payroll_id" value={r.id} /><input type="hidden" name="status" value="paid" /><button className="text-[10px] font-semibold text-[#248A3D]">Mark paid</button></form> : <form action={setPayrollStatus}><input type="hidden" name="payroll_id" value={r.id} /><input type="hidden" name="status" value="draft" /><button className="text-[10px] font-semibold text-muted">Undo</button></form>}<form action={deletePayrollRun}><input type="hidden" name="payroll_id" value={r.id} /><button className="text-[10px] font-semibold text-rose"><Trash2 size={12} /></button></form></div></td></tr>)}
          {!runs?.length ? <tr><td colSpan={8} className="py-10 text-center text-sm text-muted">No payroll for {month}. Prepare the run above.</td></tr> : null}
        </tbody></table>
      </div>
      <div className="mt-3 rounded-[18px] border border-line bg-soft p-4 text-[11px] leading-relaxed text-muted"><span className="font-semibold text-ink">How it works:</span> payroll is generated from monthly salary or hourly rate × attendance hours. Commissions and deductions are shown as zero until you add them. This is a payroll record, not an EPF/ETF filing.</div>
    </div>
  );
}
