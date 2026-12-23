/** Whole days from today (local date) until the expiry date. Negative = already expired. */
export function daysToExpiry(expiry: string | null | undefined) {
  if (!expiry) return null;
  const today = new Date();
  const t = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  const [y, m, d] = expiry.slice(0, 10).split('-').map(Number);
  return Math.round((Date.UTC(y, m - 1, d) - t) / 86400000);
}

export type ExpiryTone = 'rose' | 'amber' | 'teal' | 'default';

export function expiryState(expiry: string | null | undefined, soonDays = 30): { label: string; tone: ExpiryTone } {
  const days = daysToExpiry(expiry);
  if (days === null) return { label: 'No expiry', tone: 'default' };
  if (days < 0) return { label: `Expired ${-days}d ago`, tone: 'rose' };
  if (days === 0) return { label: 'Expires today', tone: 'rose' };
  if (days <= soonDays) return { label: `${days}d left`, tone: 'amber' };
  return { label: `${days}d left`, tone: 'teal' };
}
