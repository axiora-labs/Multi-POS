import Link from 'next/link';
import { CalendarCheck, CalendarDays, CalendarPlus, ChevronLeft, ChevronRight, Clock, Phone, ReceiptText, UserX, Wallet } from 'lucide-react';
import { requireAuth } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { bookAppointment, completeAppointment, rescheduleAppointment, setAppointmentStatus } from '@/app/actions-appointments';
import { APPOINTMENT_STATUSES, addDays, dayLabel, isDate, shopDate, shopInstant, shopTime, shopToday, weekStart, type AppointmentStatus } from '@/lib/appointments';
import { CHARGE_METHODS } from '@/lib/charge';
import { lkr, num } from '@/lib/utils';
import { Badge, Card, Flash, PageHeader, Stat } from '@/components/ui';

export const dynamic = 'force-dynamic';

type Appt = { id: string; customer_id: string | null; customer_name: string; customer_phone: string | null; product_id: string | null; service_name: string; employee_id: string | null; starts_at: string; duration_minutes: number; price: number; status: AppointmentStatus; sale_id: string | null; note: string | null };

function StatusBadge({ status }: { status: AppointmentStatus }) {
  const s = APPOINTMENT_STATUSES[status];
  return <Badge tone={s.tone as any}>{s.label}</Badge>;
}

export default async function AppointmentsPage({ searchParams }: { searchParams: Promise<{ date?: string; view?: string; error?: string; message?: string; receipt?: string }> }) {
  const sp = await searchParams;
  const ctx = await requireAuth();
  const today = shopToday();
  const date = sp.date && isDate(sp.date) ? sp.date : today;
  const view = sp.view === 'day' ? 'day' : 'week';
  const from = view === 'day' ? date : weekStart(date);
  const days = view === 'day' ? [date] : Array.from({ length: 7 }, (_, i) => addDays(from, i));
  const to = addDays(days[days.length - 1], 1);

  const supabase = await createClient();
  const [{ data: appts }, { data: services }, { data: staff }, { data: customers }] = await Promise.all([
    supabase.from('appointments').select('*').eq('store_id', ctx.activeStore.id).gte('starts_at', shopInstant(from).toISOString()).lt('starts_at', shopInstant(to).toISOString()).order('starts_at'),
    supabase.from('products').select('id,name,price,duration_minutes,kind').eq('tenant_id', ctx.tenant.id).eq('is_active', true).order('name'),
    supabase.from('employees').select('id,name').eq('tenant_id', ctx.tenant.id).eq('is_active', true).order('name'),
    supabase.from('customers').select('id,name,phone').eq('tenant_id', ctx.tenant.id).eq('is_active', true).order('name').limit(500),
  ]);
  const list = (appts || []) as Appt[];
  const staffName = new Map((staff || []).map((s: any) => [s.id, s.name]));
  const byDay = new Map<string, Appt[]>();
  for (const a of list) { const d = shopDate(a.starts_at); byDay.set(d, [...(byDay.get(d) || []), a]); }
  const live = list.filter((a) => a.status === 'booked' || a.status === 'confirmed');
  const expected = list.filter((a) => a.status !== 'cancelled' && a.status !== 'no_show').reduce((s, a) => s + Number(a.price), 0);
  const noShows = list.filter((a) => a.status === 'no_show').length;
  const sortedServices = [...(services || [])].sort((a: any, b: any) => (a.kind === 'product' ? 1 : 0) - (b.kind === 'product' ? 1 : 0));
  const step = view === 'day' ? 1 : 7;
  const href = (d: string, v = view) => `/app/appointments?view=${v}&date=${d}`;
  const back = href(date);
  const nowMs = Date.now();

  return (
    <div>
      <PageHeader kicker="Appointments" title={view === 'day' ? dayLabel(date) : `Week of ${dayLabel(from)}`} description={`Bookings at ${ctx.activeStore.name}. Times are Sri Lanka time.`} actions={<a href="#book" className="btn-primary btn-sm"><CalendarPlus size={14} /> New booking</a>} />
      <Flash error={sp.error} message={sp.message} />
      {sp.receipt ? <div className="-mt-2 mb-4 text-sm"><Link href={`/receipt/${sp.receipt}`} className="inline-flex items-center gap-1 font-semibold text-blue"><ReceiptText size={14} /> Open receipt</Link></div> : null}

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Link href={href(addDays(date, -step))} className="btn-soft btn-sm" aria-label="Previous"><ChevronLeft size={14} /></Link>
          <Link href={href(today)} className="btn-soft btn-sm">Today</Link>
          <Link href={href(addDays(date, step))} className="btn-soft btn-sm" aria-label="Next"><ChevronRight size={14} /></Link>
          <form action="/app/appointments" className="flex items-center gap-1.5"><input type="hidden" name="view" value={view} /><input type="date" name="date" defaultValue={date} className="input h-9 w-40" /><button className="btn-soft btn-sm">Go</button></form>
        </div>
        <div className="flex gap-1.5"><Link href={href(date, 'day')} className={`pill ${view === 'day' ? 'border-ink bg-ink text-white' : ''}`}>Day</Link><Link href={href(date, 'week')} className={`pill ${view === 'week' ? 'border-ink bg-ink text-white' : ''}`}>Week</Link></div>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
        <Stat label={view === 'day' ? 'Bookings' : 'This week'} value={num(list.length)} hint={`${live.length} still to come or open`} icon={<CalendarDays size={15} />} />
        <Stat label="Today" value={num((byDay.get(today) || []).filter((a) => a.status !== 'cancelled').length)} hint={dayLabel(today)} icon={<Clock size={15} />} />
        <Stat label="Expected" value={lkr(expected, true)} hint="Excludes cancelled and no-shows" icon={<Wallet size={15} />} />
        <Stat label="No-shows" value={num(noShows)} hint="Consider a reminder call" tone={noShows ? 'warn' : 'good'} icon={<UserX size={15} />} />
      </div>

      {view === 'week' ? (
        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-7">
          {days.map((d) => {
            const items = byDay.get(d) || [];
            return <div key={d} className={`rounded-2xl border bg-white p-2.5 ${d === today ? 'border-blue/50' : 'border-line'}`}>
              <Link href={href(d, 'day')} className="flex items-center justify-between px-1 pb-2 text-[11px] font-semibold hover:text-blue"><span>{dayLabel(d)}</span>{items.length ? <span className="text-muted">{items.length}</span> : null}</Link>
              <div className="space-y-1.5">
                {items.map((a) => <Link key={a.id} href={href(d, 'day') + `#a-${a.id}`} className={`block rounded-xl border px-2 py-1.5 text-[11px] transition hover:border-blue/40 ${a.status === 'cancelled' || a.status === 'no_show' ? 'border-line/60 opacity-50' : a.status === 'completed' ? 'border-line bg-paper' : 'border-line'}`}>
                  <div className="font-semibold">{shopTime(a.starts_at)}</div>
                  <div className="truncate">{a.customer_name}</div>
                  <div className="truncate text-[10px] text-muted">{a.service_name}{a.employee_id ? ` · ${staffName.get(a.employee_id) || ''}` : ''}</div>
                </Link>)}
                {!items.length ? <div className="px-1 py-3 text-center text-[10px] text-muted">Free</div> : null}
              </div>
            </div>;
          })}
        </div>
      ) : (
        <div className="mt-3 space-y-2">
          {list.map((a) => {
            const end = new Date(new Date(a.starts_at).getTime() + a.duration_minutes * 60000);
            const open = a.status === 'booked' || a.status === 'confirmed';
            const late = open && end.getTime() < nowMs;
            return <Card key={a.id} className="p-0">
              <div id={`a-${a.id}`} className="flex scroll-mt-24 flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3">
                  <div className="w-20 shrink-0"><div className="text-sm font-semibold">{shopTime(a.starts_at)}</div><div className="text-[10px] text-muted">{a.duration_minutes} min</div></div>
                  <div>
                    <div className="text-sm font-semibold">{a.customer_id ? <Link href={`/app/customers/${a.customer_id}`} className="hover:text-blue">{a.customer_name}</Link> : a.customer_name}</div>
                    <div className="text-[11px] text-muted">{a.service_name} · {lkr(a.price)}{a.employee_id ? ` · with ${staffName.get(a.employee_id) || 'staff'}` : ''}</div>
                    {a.customer_phone ? <a href={`tel:${a.customer_phone}`} className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-blue"><Phone size={11} /> {a.customer_phone}</a> : null}
                    {a.note ? <div className="mt-0.5 text-[11px] text-muted">“{a.note}”</div> : null}
                  </div>
                </div>
                <div className="flex items-center gap-2">{late ? <Badge tone="amber">Overdue</Badge> : null}<StatusBadge status={a.status} />{a.sale_id ? <Link href={`/receipt/${a.sale_id}`} className="text-[11px] font-semibold text-blue">Receipt</Link> : null}</div>
              </div>
              {open ? <div className="flex flex-col gap-2 border-t border-line bg-paper/40 p-3 lg:flex-row lg:items-end lg:justify-between">
                <form action={completeAppointment} className="flex flex-wrap items-end gap-2">
                  <input type="hidden" name="appointment_id" value={a.id} /><input type="hidden" name="back" value={back} />
                  <div><label className="label">Finish</label><select name="method" className="select h-9" defaultValue={a.product_id ? 'cash' : 'none'}>{a.product_id ? CHARGE_METHODS.map((m) => <option key={m.value} value={m.value}>Charge · {m.label}</option>) : null}<option value="none">Done, no charge</option></select></div>
                  <button className="btn-primary btn-sm"><CalendarCheck size={14} /> Complete</button>
                </form>
                <div className="flex flex-wrap items-end gap-2">
                  {a.status === 'booked' ? <form action={setAppointmentStatus}><input type="hidden" name="appointment_id" value={a.id} /><input type="hidden" name="back" value={back} /><input type="hidden" name="status" value="confirmed" /><button className="btn-soft btn-sm">Confirm</button></form> : null}
                  <form action={setAppointmentStatus}><input type="hidden" name="appointment_id" value={a.id} /><input type="hidden" name="back" value={back} /><input type="hidden" name="status" value="no_show" /><button className="btn-soft btn-sm">No-show</button></form>
                  <form action={setAppointmentStatus}><input type="hidden" name="appointment_id" value={a.id} /><input type="hidden" name="back" value={back} /><input type="hidden" name="status" value="cancelled" /><button className="btn-soft btn-sm text-rose">Cancel</button></form>
                  <details className="relative"><summary className="btn-soft btn-sm cursor-pointer list-none">Move</summary>
                    <form action={rescheduleAppointment} className="absolute right-0 z-10 mt-1 flex gap-1.5 rounded-xl border border-line bg-white p-2 shadow-lg">
                      <input type="hidden" name="appointment_id" value={a.id} /><input type="hidden" name="back" value={back} />
                      <input type="date" name="date" defaultValue={shopDate(a.starts_at)} className="input h-9 w-36" required />
                      <input type="time" name="time" step="300" className="input h-9 w-28" required />
                      <button className="btn-primary btn-sm">Save</button>
                    </form>
                  </details>
                </div>
              </div> : a.status === 'cancelled' || a.status === 'no_show' ? <div className="border-t border-line p-3"><form action={setAppointmentStatus}><input type="hidden" name="appointment_id" value={a.id} /><input type="hidden" name="back" value={back} /><input type="hidden" name="status" value="booked" /><button className="text-[11px] font-semibold text-blue">Restore booking</button></form></div> : null}
            </Card>;
          })}
          {!list.length ? <div className="empty"><div className="text-sm font-semibold">No bookings this day</div><p className="mt-1 text-sm text-muted">Add one below.</p></div> : null}
        </div>
      )}

      <Card className="mt-3">
        <div id="book" className="flex scroll-mt-24 items-center gap-2 text-sm font-semibold"><CalendarPlus size={16} className="text-blue" /> New booking</div>
        <form action={bookAppointment} className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <input type="hidden" name="back" value={back} />
          <div><label className="label">Date *</label><input type="date" name="date" defaultValue={date < today ? today : date} className="input" required /></div>
          <div><label className="label">Time *</label><input type="time" name="time" step="300" defaultValue="10:00" className="input" required /></div>
          <div className="sm:col-span-2"><label className="label">Service</label><select name="product_id" className="select" defaultValue=""><option value="">Other (type below)</option>{sortedServices.map((p: any) => <option key={p.id} value={p.id}>{p.name} · {lkr(p.price)}{p.duration_minutes ? ` · ${p.duration_minutes} min` : ''}</option>)}</select></div>
          <div className="sm:col-span-2"><label className="label">Existing customer</label><select name="customer_id" className="select" defaultValue=""><option value="">New / walk-in (type below)</option>{(customers || []).map((c: any) => <option key={c.id} value={c.id}>{c.name}{c.phone ? ` · ${c.phone}` : ''}</option>)}</select></div>
          <div><label className="label">Customer name</label><input name="customer_name" className="input" placeholder="If not in the list" /></div>
          <div><label className="label">Phone</label><input name="customer_phone" className="input" placeholder="07X XXX XXXX" /></div>
          <div><label className="label">Staff</label><select name="employee_id" className="select" defaultValue=""><option value="">Anyone</option>{(staff || []).map((s: any) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
          <div><label className="label">Duration (min)</label><input name="duration_minutes" type="number" min="5" max="1440" step="5" className="input" placeholder="From service" /></div>
          <div><label className="label">Price</label><input name="price" type="number" min="0" step="0.01" className="input" placeholder="From service" /></div>
          <div><label className="label">Booking for (if Other)</label><input name="service_name" className="input" placeholder="Phone screen repair" /></div>
          <div className="sm:col-span-2"><label className="label">Note</label><input name="note" className="input" placeholder="Optional" /></div>
          <div className="flex flex-col justify-end gap-1.5 text-xs font-medium sm:col-span-2">
            <label className="flex items-center gap-2"><input type="checkbox" name="save_customer" className="h-4 w-4" /> Save new customer to Customers</label>
            <label className="flex items-center gap-2"><input type="checkbox" name="confirmed" className="h-4 w-4" /> Already confirmed</label>
          </div>
          <div className="sm:col-span-2 lg:col-span-4"><button className="btn-primary"><CalendarPlus size={14} /> Book</button></div>
        </form>
      </Card>
    </div>
  );
}
