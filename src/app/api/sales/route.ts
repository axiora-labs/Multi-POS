import { NextResponse } from 'next/server';
import { getAuthContext, can, workspaceLocked } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';

export const runtime = 'nodejs';

export async function POST(req: Request) {
  const ctx = await getAuthContext();
  if (!ctx) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  if (workspaceLocked(ctx)) return NextResponse.json({ error: 'Your trial has ended. Request a plan to keep selling.' }, { status: 402 });
  if (!can(ctx, 'pos')) return NextResponse.json({ error: 'POS is not enabled on your plan.' }, { status: 402 });

  let body: any;
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }); }

  const storeId = String(body.store_id || '');
  if (!ctx.stores.some((s) => s.id === storeId)) return NextResponse.json({ error: 'Store access denied' }, { status: 403 });
  const items = Array.isArray(body.items) ? body.items : [];
  const payments = Array.isArray(body.payments) ? body.payments : [];
  if (!items.length) return NextResponse.json({ error: 'Cart is empty' }, { status: 400 });
  if (!body.idempotency_key) return NextResponse.json({ error: 'Missing idempotency key' }, { status: 400 });

  const supabase = await createClient();
  const { data, error } = await supabase.rpc('commit_sale', {
    p_store_id: storeId,
    p_customer_id: body.customer_id || null,
    p_items: items.map((i: any) => ({
      product_id: i.product_id,
      qty: Number(i.qty) || 0,
      unit_price: Number(i.unit_price) || 0,
      tax_rate: Number(i.tax_rate) || 0,
    })),
    p_payments: payments.map((p: any) => ({ method: p.method, amount: Number(p.amount) || 0, reference: p.reference || null, card_type: p.card_type || null, card_network: p.card_network || null })),
    p_discount: Number(body.discount) || 0,
    p_note: body.note || null,
    p_idempotency_key: String(body.idempotency_key),
    p_channel: body.channel || 'pos',
  });

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json(data);
}
