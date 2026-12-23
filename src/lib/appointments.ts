// Appointments are entered and shown in Sri Lanka time, whatever timezone the server runs in.
export const SHOP_TZ = 'Asia/Colombo';
const OFFSET = '+05:30';

export const APPOINTMENT_STATUSES = {
  booked: { label: 'Booked', tone: 'blue' },
  confirmed: { label: 'Confirmed', tone: 'teal' },
  completed: { label: 'Done', tone: 'default' },
  cancelled: { label: 'Cancelled', tone: 'rose' },
  no_show: { label: 'No-show', tone: 'amber' },
} as const;
export type AppointmentStatus = keyof typeof APPOINTMENT_STATUSES;

/** "2026-12-09" + "14:30" in shop time → ISO instant. */
export function shopInstant(date: string, time = '00:00') {
  return new Date(`${date}T${time}:00${OFFSET}`);
}

/** Today's date in shop time as YYYY-MM-DD. */
export function shopToday() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: SHOP_TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}

/** YYYY-MM-DD of an instant in shop time. */
export function shopDate(value: string | Date) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: SHOP_TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(value));
}

export function shopTime(value: string | Date) {
  return new Intl.DateTimeFormat('en-LK', { timeZone: SHOP_TZ, hour: '2-digit', minute: '2-digit', hour12: true }).format(new Date(value));
}

export function addDays(date: string, days: number) {
  const [y, m, d] = date.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + days));
  return t.toISOString().slice(0, 10);
}

/** Monday of the week containing the date. */
export function weekStart(date: string) {
  const [y, m, d] = date.split('-').map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 = Sunday
  return addDays(date, dow === 0 ? -6 : 1 - dow);
}

export function dayLabel(date: string) {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-LK', { timeZone: 'UTC', weekday: 'short', day: '2-digit', month: 'short' });
}

export const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v);
export const isTime = (v: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
