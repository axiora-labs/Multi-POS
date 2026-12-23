import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowRight, CalendarDays, Clock, Download, Plus, Upload, UserCheck, UsersRound, Wallet } from 'lucide-react';
import { requireAuth, can } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { createEmployee, toggleEmployee, clockShift, decideLeave, createTeamAccount, updateTeamRole, revokeTeamAccount } from '@/app/actions';
import { importEmployees } from '@/app/actions-import';
import { FormDialog } from '@/components/form-dialog';
import { mergeModuleSettings } from '@/lib/module-settings';
import { fmtDateTime, lkr, num } from '@/lib/utils';
import { Badge, Card, Flash, PageHeader, Stat } from '@/components/ui';

export const dynamic = 'force-dynamic';

export default async function EmployeesPage({ searchParams }: { searchParams: Promise<{ error?: string; message?: string; addlogin?: string }> }) {
  const sp = await searchParams;
  const ctx = await requireAuth();
  if (ctx.role === 'cashier') redirect('/app');
  const moduleSettings = mergeModuleSettings(ctx.tenant.module_settings);
  if (!can(ctx, 'employees')) return <div className="card mx-auto max-w-lg p-8 text-center"><h1 className="text-xl font-semibold">Team is a Growth feature</h1><p className="mt-2 text-sm text-muted">Upgrade to add staff, shifts, commissions and cash variance.</p><a href="/app/billing" className="btn-primary mt-4">See plans <ArrowRight size={14} /></a></div>;
  const supabase = await createClient();
  const monthStart = new Date(); monthStart.setDate(1);
  const [{ data: employees }, { data: shifts }, { data: leaves }, { data: members }, { data: payroll }] = await Promise.all([
    supabase.from('employees').select('*, store:stores(name)').eq('tenant_id', ctx.tenant.id).order('name'),
    supabase.from('shifts').select('*, employee:employees(name)').eq('tenant_id', ctx.tenant.id).gte('clock_in', new Date(Date.now()-30*86400000).toISOString()).order('clock_in', { ascending: false }),
    supabase.from('leave_requests').select('*, employee:employees(name)').eq('tenant_id', ctx.tenant.id).order('created_at', { ascending: false }).limit(8),
    supabase.from('memberships').select('role,user_id,store_id,profile:profiles(full_name,email)').eq('tenant_id', ctx.tenant.id),
    supabase.from('payroll_runs').select('net_amount').eq('tenant_id', ctx.tenant.id).gte('period_start', monthStart.toISOString().slice(0,10)),
  ]);
  const open = new Map((shifts || []).filter((s: any) => !s.clock_out).map((s: any) => [s.employee_id, s]));
  const active = (employees || []).filter((e: any) => e.is_active);
  const payrollEstimate = active.reduce((s: number, e: any) => s + (Number(e.monthly_salary) > 0 ? Number(e.monthly_salary) : Number(e.hourly_rate) * 160), 0);
  const payrollTotal = (payroll || []).reduce((s: number, r: any) => s + Number(r.net_amount), 0);
  const monthHours = (shifts || []).filter((x: any) => x.clock_out && new Date(x.clock_in) >= monthStart).reduce((s: number, x: any) => s + Math.max(0, (new Date(x.clock_out).getTime() - new Date(x.clock_in).getTime()) / 3600000), 0);
  const approvedLeave = new Map<string, number>();
  for (const l of leaves || []) if (l.status === 'approved' && new Date(l.start_date).getFullYear() === new Date().getFullYear()) approvedLeave.set(l.employee_id, (approvedLeave.get(l.employee_id) || 0) + Number(l.days));
  const addEmployee = (
    <FormDialog openParam="add" title="Add employee" hint="Only the name is required" trigger={<><Plus size={14} /> Add employee</>}>
      <form action={createEmployee} className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3">
        <div><label className="label">Name *</label><input name="name" className="input" required /></div>
        <div><label className="label">Role</label><select name="role" className="select"><option value="cashier">Cashier</option><option value="manager">Manager</option><option value="stock">Stock</option><option value="accountant">Accountant</option></select></div>
        <div><label className="label">Email</label><input name="email" type="email" className="input" /></div>
        <div><label className="label">Phone</label><input name="phone" className="input" /></div>
        <div><label className="label">Joined</label><input name="joined_at" type="date" className="input" /></div>
        <div><label className="label">Hourly rate</label><input name="hourly_rate" type="number" min="0" step="0.01" className="input" defaultValue="350" /></div>
        <div><label className="label">Monthly salary</label><input name="monthly_salary" type="number" min="0" step="0.01" className="input" defaultValue="0" /></div>
        <div><label className="label">Commission %</label><input name="commission_rate" type="number" min="0" step="0.01" className="input" defaultValue="0" /></div>
        <div><label className="label">Leave days / year</label><input name="leave_allowance" type="number" min="0" className="input" defaultValue={moduleSettings.team.default_leave_allowance} /></div>
        <div className="flex items-end sm:col-span-2 lg:col-span-3"><button className="btn-primary">Add employee <ArrowRight size={14} /></button></div>
      </form>
    </FormDialog>
  );
  const importDialog = (
    <FormDialog openParam="import" title="Import employees" hint="In Excel, choose Save As → CSV UTF-8" triggerClass="btn-soft btn-sm" trigger={<><Upload size={14} /> Import CSV</>}>
      <form action={importEmployees} className="grid gap-4 p-4">
        <div><label className="label">CSV file</label><input type="file" name="file" accept=".csv,text/csv" className="input py-2" required /><div className="mt-1.5 text-[10px] text-muted">Columns: name, role, phone, email, joined_at, hourly_rate, monthly_salary, commission_rate, leave_allowance, address, active. Only <b>name</b> is required. Write dates as 2026-01-15. People already in your team are skipped.</div></div>
        <div className="flex flex-wrap gap-2"><button className="btn-primary btn-sm"><Upload size={14} /> Import</button><a href="/sample-employees.csv" download className="btn-soft btn-sm"><Download size={14} /> Download sample</a></div>
      </form>
    </FormDialog>
  );
  return (
    <div>
      <PageHeader kicker="People" title="Team" description="Who is on the floor, what they cost and who opened the till." actions={<><Link href="/app/employees/attendance" className="btn-soft btn-sm"><CalendarDays size={14} /> Attendance</Link><Link href="/app/employees/payroll" className="btn-soft btn-sm"><Wallet size={14} /> Payroll</Link>{importDialog}<a href="/api/export?type=employees" download className="btn-soft btn-sm"><Download size={14} /> Export</a>{addEmployee}</>} />
      <Flash error={sp.error} message={sp.message} />
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
        <Stat label="Team" value={active.length} hint={`${(employees||[]).length-active.length} inactive`} icon={<UsersRound size={15} />} />
        <Stat label="On shift" value={open.size} hint="Clocked in now" tone="good" icon={<Clock size={15} />} />
        <Stat label="Payroll this month" value={lkr(payrollTotal || payrollEstimate, true)} hint={payrollTotal ? "Prepared runs" : "Estimate at 160h"} icon={<Wallet size={15} />} />
        <Stat label="Attendance" value={`${monthHours.toFixed(1)}h`} hint="Closed shifts this month" icon={<CalendarDays size={15} />} />
      </div>
      <div className="mt-3 grid gap-3 lg:grid-cols-2">
        <Card className="p-0">
          <div className="flex items-center justify-between border-b border-line px-4 py-3.5"><div className="text-[10px] font-semibold uppercase tracking-[.12em] text-muted">Login accounts</div><span className="text-[10px] text-muted">{(members||[]).length} / {ctx.entitlements.find((e)=>e.feature_key==='max_users')?.limit_value || 1}</span></div>
          <div className="divide-y divide-line">{(members||[]).map((m:any)=>{const p=Array.isArray(m.profile)?m.profile[0]:m.profile;return <div key={m.user_id} className="px-4 py-2.5"><div className="flex items-center justify-between gap-2"><div><div className="text-[11px] font-semibold">{p?.full_name || 'Team member'}</div><div className="text-[9px] text-muted">{p?.email || '—'}</div></div><div className="flex items-center gap-1.5"><Badge tone={m.role==='owner'?'blue':'default'}>{m.role}</Badge>{ctx.role==='owner' && m.role!=='owner' ? <details className="relative"><summary className="cursor-pointer rounded-full border border-line px-2 py-1 text-[9px] font-semibold text-muted">Manage</summary><div className="absolute right-0 z-20 mt-1 w-52 rounded-[14px] border border-line bg-white p-2 shadow-lift"><form action={updateTeamRole} className="space-y-1.5"><input type="hidden" name="user_id" value={m.user_id} /><select name="role" defaultValue={m.role} className="select h-8 py-0 text-[10px]"><option value="cashier">Cashier</option><option value="manager">Manager</option><option value="stock">Stock</option><option value="accountant">Accountant</option></select><button className="btn-soft btn-sm w-full">Change role</button></form><form action={revokeTeamAccount} className="mt-1 border-t border-line pt-1"><button className="text-[9px] font-semibold text-rose">Remove login</button></form></div></details> : null}</div></div></div>;})}</div>
          <details id="add-login" open={sp.addlogin === '1'} className="border-t border-line scroll-mt-24"><summary className="cursor-pointer list-none px-4 py-3 text-[11px] font-semibold text-blue">Create a login for a manager or cashier</summary><form action={createTeamAccount} className="grid gap-2 border-t border-line p-4 sm:grid-cols-2"><div className="sm:col-span-2"><label className="label">Name</label><input name="name" className="input" required /></div><div className="sm:col-span-2"><label className="label">Email / username</label><input name="email" type="email" className="input" required /></div><div><label className="label">Password</label><input name="password" type="password" minLength={8} className="input" required /></div><div><label className="label">Role</label><select name="role" className="select"><option value="cashier">Cashier</option>{ctx.role==='owner'?<option value="manager">Manager</option>:null}</select></div><div><label className="label">Phone</label><input name="phone" className="input" /></div><div className="sm:col-span-2"><button className="btn-primary btn-sm">Create login</button><div className="mt-2 text-[9px] text-muted">Share the password privately. The cashier is limited to this shop.</div></div></form></details>
        </Card>
        <Card>
          <div className="text-sm font-semibold">Staff records</div>
          <p className="mt-1 text-[11px] text-muted">Employees, shifts, commission and leave — no outside payroll service needed.</p>
          <div className="mt-3 grid grid-cols-3 gap-2 text-center"><div className="rounded-[12px] bg-soft p-3"><div className="text-[9px] text-muted">Active</div><div className="text-lg font-semibold">{active.length}</div></div><div className="rounded-[12px] bg-soft p-3"><div className="text-[9px] text-muted">On shift</div><div className="text-lg font-semibold">{open.size}</div></div><div className="rounded-[12px] bg-soft p-3"><div className="text-[9px] text-muted">Payroll</div><div className="text-lg font-semibold">{lkr(payrollTotal || payrollEstimate,true)}</div></div></div>
          <div className="mt-3 flex flex-wrap gap-3"><Link href="/app/employees/payroll" className="text-[11px] font-semibold text-blue">Open payroll <ArrowRight size={12} className="ml-1" /></Link><Link href="/app/employees/attendance" className="text-[11px] font-semibold text-blue">Attendance <ArrowRight size={12} className="ml-1" /></Link></div>
        </Card>
      </div>

      <div className="mt-3 card p-0">
        <div className="flex items-center justify-between border-b border-line px-4 py-3.5"><div className="text-[10px] font-semibold uppercase tracking-[.12em] text-muted">Leave requests</div><span className="text-[10px] text-muted">{leaves?.filter((l:any)=>l.status==='pending').length || 0} pending</span></div>
        <div className="divide-y divide-line">{(leaves||[]).map((l:any)=><div key={l.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-[11px]"><div><div className="font-semibold">{l.employee?.name} · <span className="capitalize">{l.leave_type}</span></div><div className="text-[10px] text-muted">{l.start_date} → {l.end_date} · {l.days} day{l.days===1?'':'s'}{l.reason?` · ${l.reason}`:''}</div></div><div className="flex items-center gap-2"><Badge tone={l.status==='approved'?'teal':l.status==='rejected'?'rose':'amber'}>{l.status}</Badge>{l.status==='pending'?<><form action={decideLeave}><input type="hidden" name="leave_id" value={l.id} /><input type="hidden" name="status" value="approved" /><button className="text-[10px] font-semibold text-[#248A3D]">Approve</button></form><form action={decideLeave}><input type="hidden" name="leave_id" value={l.id} /><input type="hidden" name="status" value="rejected" /><button className="text-[10px] font-semibold text-rose">Reject</button></form></>:null}</div></div>)}{!leaves?.length?<div className="px-4 py-5 text-[11px] text-muted">No leave requests yet. Open an employee to add one.</div>:null}</div>
      </div>

      <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {(employees || []).map((e: any) => {
          const shift = open.get(e.id);
          const remaining = Math.max(0, Number(e.leave_allowance || 14) - (approvedLeave.get(e.id) || 0));
          return <div key={e.id} className="card p-4"><div className="flex items-start justify-between gap-2"><div><Link href={`/app/employees/${e.id}`} className="text-sm font-semibold hover:text-blue">{e.name}</Link><div className="text-[11px] text-muted capitalize">{e.role} · {e.store?.name || 'All stores'}</div></div><Badge tone={e.is_active ? (shift ? 'teal' : 'default') : 'rose'}>{e.is_active ? (shift ? 'On shift' : 'Active') : 'Inactive'}</Badge></div><div className="mt-3 grid grid-cols-2 gap-2 text-[11px]"><div className="rounded-lg bg-paper p-2"><div className="text-[9px] text-muted">Hourly</div><div className="font-semibold">{lkr(e.hourly_rate)}</div></div><div className="rounded-lg bg-paper p-2"><div className="text-[9px] text-muted">Commission</div><div className="font-semibold">{num(e.commission_rate,1)}%</div></div></div><div className="mt-3 flex justify-between text-[10px] text-muted"><span>{e.phone || 'No phone'}{shift ? ` · in at ${new Date(shift.clock_in).toLocaleTimeString('en-LK',{hour:'2-digit',minute:'2-digit'})}` : ''}</span><span>{remaining} leave days left</span></div><div className="mt-3 flex gap-2"><form action={clockShift} className="flex-1"><input type="hidden" name="employee_id" value={e.id} />{shift ? <input name="closing_cash" type="number" min="0" step="0.01" placeholder="Closing cash" className="input mb-1 h-8 py-1 text-[10px]" /> : <input type="hidden" name="opening_cash" value="0" />}<button className={`btn-sm w-full ${shift ? 'btn-soft' : 'btn-primary'}`}>{shift ? 'Clock out' : 'Clock in'}</button></form><form action={toggleEmployee}><input type="hidden" name="employee_id" value={e.id} /><input type="hidden" name="active" value={e.is_active ? 'false' : 'true'} /><button className="btn-sm btn-ghost">{e.is_active ? 'Disable' : 'Enable'}</button></form></div></div>;
        })}
        {!employees?.length ? <div className="card col-span-full p-8 text-center text-sm text-muted">No team yet. Add your first employee.</div> : null}
      </div>
      <div className="mt-3 table-wrap rounded-2xl border border-line bg-white"><div className="border-b border-line px-4 py-3 text-[10px] font-semibold uppercase tracking-[.12em] text-muted">Recent shifts</div><table className="table"><thead><tr><th>Employee</th><th>Store</th><th>In</th><th>Out</th><th className="text-right">Opening</th><th className="text-right">Closing</th></tr></thead><tbody>{(shifts||[]).slice(0,10).map((s:any)=><tr key={s.id}><td className="font-medium">{s.employee?.name || '—'}</td><td className="text-[11px] text-muted">{s.store_id ? 'Active store' : '—'}</td><td className="text-[11px]">{fmtDateTime(s.clock_in)}</td><td className="text-[11px]">{s.clock_out ? fmtDateTime(s.clock_out) : <Badge tone="teal">Open</Badge>}</td><td className="text-right text-[11px]">{lkr(s.opening_cash)}</td><td className="text-right text-[11px]">{s.closing_cash ? lkr(s.closing_cash) : '—'}</td></tr>)}{!shifts?.length?<tr><td colSpan={6} className="py-8 text-center text-xs text-muted">No shifts recorded.</td></tr>:null}</tbody></table></div>
    </div>
  );
}
