// Shared server-side checkout used by appointments and table orders. It goes through
// the same commit_sale database function as the Sell screen, so stock, receipts,
// credit limits, loyalty points and the audit trail all behave identically.

export const CHARGE_METHODS = [
  { value: 'cash', label: 'Cash' },
  { value: 'card', label: 'Card' },
  { value: 'qr', label: 'LankaQR' },
  { value: 'credit', label: 'Credit (customer owes)' },
] as const;

export type ChargeLine = { product_id: string; qty: number; unit_price: number; tax_rate: number };

const r2 = (n: number) => Math.round(n * 100) / 100;

/** Mirrors commit_sale's rounding so the payment exactly matches the bill. */
export function billTotal(lines: ChargeLine[], inclusive: boolean) {
  let subtotal = 0;
  let tax = 0;
  for (const l of lines) {
    const line = r2(l.qty * l.unit_price);
    subtotal += line;
    tax += inclusive ? r2(line - line / (1 + l.tax_rate / 100)) : r2((line * l.tax_rate) / 100);
  }
  return r2(inclusive ? subtotal : subtotal + tax);
}

export async function chargeSale(supabase: any, opts: {
  storeId: string; customerId: string | null; lines: ChargeLine[]; method: string; inclusive: boolean; note: string; channel: string; idempotencyKey: string;
}) {
  const method = CHARGE_METHODS.some((m) => m.value === opts.method) ? opts.method : 'cash';
  if (method === 'credit' && !opts.customerId) return { error: 'Choose a customer to put this bill on credit.' } as const;
  const total = billTotal(opts.lines, opts.inclusive);
  const { data, error } = await supabase.rpc('commit_sale', {
    p_store_id: opts.storeId,
    p_customer_id: opts.customerId,
    p_items: opts.lines,
    p_payments: method === 'credit' ? [{ method: 'credit', amount: 0 }] : [{ method, amount: total }],
    p_discount: 0,
    p_note: opts.note,
    p_idempotency_key: opts.idempotencyKey,
    p_channel: opts.channel,
  });
  if (error) return { error: error.message } as const;
  return { saleId: data?.sale?.id as string, total } as const;
}
