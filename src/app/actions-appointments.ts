'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { APPOINTMENT_STATUSES, isDate, isTime, shopInstant, type AppointmentStatus } from '@/lib/appointments';
import { chargeSale } from '@/lib/charge';
import { B, ctxOrRedirect, done, fail, N, S, safeBack } from '@/lib/action-helpers';

async function overlaps(supabase: any, storeId: string, employeeId: string, start: Date, minutes: number, ignoreId?: string) {
  const end = new Date(start.getTime() + minutes * 60000);
  // Look back 12 hours for anything that could still be running at `start`.
  let q = supabase.from('appointments').select('id,starts_at,duration_minutes,customer_name')
    .eq('store_id', storeId).eq('employee_id', employeeId).in('status', ['booked', 'confirmed'])
    .gte('starts_at', new Date(start.getTime() - 12 * 3600000).toISOString()).lt('starts_at', end.toISOString());
  if (ignoreId) q = q.neq('id', ignoreId);
  const { data } = await q;
  return (data || []).find((a: any) => new Date(a.starts_at).getTime() + a.duration_minutes * 60000 > start.getTime());
}

export async function bookAppointment(fd: FormData) {
  const back = safeBack(fd, '/app/appointments');
  const ctx = await ctxOrRedirect(back);
  const supabase = await createClient();
  const date = S(fd, 'date');
  const time = S(fd, 'time');
  if (!isDate(date) || !isTime(time)) fail(back, 'Choose a date and time.');
  const start = shopInstant(date, time);

  let customerId = S(fd, 'customer_id') || null;
  let customerName = S(fd, 'customer_name');
  let customerPhone = S(fd, 'customer_phone') || null;
  if (customerId) {
    const { data: c } = await supabase.from('customers').select('id,name,phone').eq('id', customerId).eq('tenant_id', ctx.tenant.id).maybeSingle();
    if (!c) fail(back, 'Customer not found.');
    customerName = c.name; customerPhone = customerPhone || c.phone;
  } else if (customerName && B(fd, 'save_customer')) {
    const { data: c, error } = await supabase.from('customers').insert({ tenant_id: ctx.tenant.id, name: customerName, phone: customerPhone }).select('id').single();
    if (error) fail(back, error.message);
    customerId = c.id;
  }
  if (!customerName) fail(back, 'Enter the customer name or choose a customer.');

  const productId = S(fd, 'product_id') || null;
  let serviceName = S(fd, 'service_name');
  let price = N(fd, 'price', -1);
  let minutes = Math.round(N(fd, 'duration_minutes', 0));
  if (productId) {
    const { data: p } = await supabase.from('products').select('name,price,duration_minutes').eq('id', productId).eq('tenant_id', ctx.tenant.id).maybeSingle();
    if (!p) fail(back, 'Service not found.');
    serviceName = serviceName || p.name;
    if (price < 0 || S(fd, 'price') === '') price = Number(p.price);
    if (!minutes) minutes = Number(p.duration_minutes) || 30;
  }
  if (!serviceName) fail(back, 'Choose a service or type what the booking is for.');
  if (minutes <= 0 || minutes > 24 * 60) minutes = 30;

  const employeeId = S(fd, 'employee_id') || null;
  if (employeeId) {
    const clash = await overlaps(supabase, ctx.activeStore.id, employeeId, start, minutes);
    if (clash) fail(back, `That staff member is already booked then (${clash.customer_name}). Pick another time or person.`);
  }

  const { error } = await supabase.from('appointments').insert({
    tenant_id: ctx.tenant.id, store_id: ctx.activeStore.id, customer_id: customerId, customer_name: customerName, customer_phone: customerPhone,
    product_id: productId, service_name: serviceName, employee_id: employeeId, starts_at: start.toISOString(), duration_minutes: minutes,
    price: Math.max(0, price), status: B(fd, 'confirmed') ? 'confirmed' : 'booked', note: S(fd, 'note') || null, created_by: ctx.user.id,
  });
  if (error) fail(back, error.message);
  revalidatePath('/app/appointments');
  // Land on the day that was booked so the new appointment is visible.
  done(`/app/appointments?view=${back.includes('view=week') ? 'week' : 'day'}&date=${date}`, `Booked ${customerName} for ${serviceName}.`);
}

export async function setAppointmentStatus(fd: FormData) {
  const back = safeBack(fd, '/app/appointments');
  const ctx = await ctxOrRedirect(back);
  const status = S(fd, 'status') as AppointmentStatus;
  if (!(status in APPOINTMENT_STATUSES) || status === 'completed') fail(back, 'Unknown status.');
  const supabase = await createClient();
  const { error } = await supabase.from('appointments').update({ status }).eq('id', S(fd, 'appointment_id')).eq('tenant_id', ctx.tenant.id).neq('status', 'completed');
  if (error) fail(back, error.message);
  revalidatePath('/app/appointments');
  done(back, `Marked ${APPOINTMENT_STATUSES[status].label.toLowerCase()}.`);
}

export async function rescheduleAppointment(fd: FormData) {
  const back = safeBack(fd, '/app/appointments');
  const ctx = await ctxOrRedirect(back);
  const id = S(fd, 'appointment_id');
  const date = S(fd, 'date');
  const time = S(fd, 'time');
  if (!isDate(date) || !isTime(time)) fail(back, 'Choose a date and time.');
  const supabase = await createClient();
  const { data: a } = await supabase.from('appointments').select('*').eq('id', id).eq('tenant_id', ctx.tenant.id).maybeSingle();
  if (!a) fail(back, 'Appointment not found.');
  if (a.status === 'completed') fail(back, 'This appointment is already done.');
  const start = shopInstant(date, time);
  if (a.employee_id) {
    const clash = await overlaps(supabase, a.store_id, a.employee_id, start, a.duration_minutes, a.id);
    if (clash) fail(back, `That staff member is already booked then (${clash.customer_name}).`);
  }
  const { error } = await supabase.from('appointments').update({ starts_at: start.toISOString(), status: a.status === 'cancelled' || a.status === 'no_show' ? 'booked' : a.status }).eq('id', id);
  if (error) fail(back, error.message);
  revalidatePath('/app/appointments');
  done(back, 'Appointment moved.');
}

/** Mark done and, if it is linked to a service, ring it up as a sale. */
export async function completeAppointment(fd: FormData) {
  const back = safeBack(fd, '/app/appointments');
  const ctx = await ctxOrRedirect(back);
  const supabase = await createClient();
  const { data: a } = await supabase.from('appointments').select('*').eq('id', S(fd, 'appointment_id')).eq('tenant_id', ctx.tenant.id).maybeSingle();
  if (!a) fail(back, 'Appointment not found.');
  if (a.status === 'completed') fail(back, 'Already marked done.');

  let saleId: string | null = null;
  const method = S(fd, 'method');
  if (method && method !== 'none') {
    if (!a.product_id) fail(back, 'This booking is not linked to a service, so it cannot be charged here. Use Sell instead.');
    const { data: p } = await supabase.from('products').select('tax_rate').eq('id', a.product_id).eq('tenant_id', ctx.tenant.id).maybeSingle();
    if (!p) fail(back, 'The linked service no longer exists. Use Sell instead.');
    const res = await chargeSale(supabase, {
      storeId: a.store_id, customerId: a.customer_id, method, inclusive: (ctx.tenant as any).tax_mode === 'inclusive',
      lines: [{ product_id: a.product_id, qty: 1, unit_price: Number(a.price), tax_rate: Number(p.tax_rate) || 0 }],
      note: `Appointment · ${a.service_name}`, channel: 'appointment', idempotencyKey: `appt-${a.id}`,
    });
    if ('error' in res) fail(back, res.error!);
    saleId = res.saleId;
  }
  const { error } = await supabase.from('appointments').update({ status: 'completed', sale_id: saleId }).eq('id', a.id);
  if (error) fail(back, error.message);
  revalidatePath('/app/appointments');
  revalidatePath('/app');
  if (saleId) done(`${back}${back.includes('?') ? '&' : '?'}receipt=${saleId}`, 'Done and charged.');
  done(back, 'Marked done.');
}
