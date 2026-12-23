'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { chargeSale } from '@/lib/charge';
import { ctxOrRedirect, done, fail, N, S, safeBack } from '@/lib/action-helpers';

const KITCHEN = ['new', 'preparing', 'ready', 'served', 'void'] as const;

function refresh(tableId?: string) {
  revalidatePath('/app/tables');
  revalidatePath('/app/kitchen');
  if (tableId) revalidatePath(`/app/tables/${tableId}`);
}

export async function addDiningTable(fd: FormData) {
  const back = safeBack(fd, '/app/tables');
  const ctx = await ctxOrRedirect(back);
  if (ctx.role === 'cashier') fail(back, 'Only an owner or manager can change the floor plan.');
  const names = S(fd, 'name').split(',').map((n) => n.trim()).filter(Boolean).slice(0, 50);
  if (!names.length) fail(back, 'Give the table a name or number.');
  const supabase = await createClient();
  const { error } = await supabase.from('dining_tables').insert(names.map((name) => ({
    tenant_id: ctx.tenant.id, store_id: ctx.activeStore.id, name, area: S(fd, 'area') || null, seats: Math.max(1, Math.round(N(fd, 'seats', 4))),
  })));
  if (error) fail(back, error.message);
  refresh();
  done(back, names.length > 1 ? `${names.length} tables added.` : 'Table added.');
}

export async function removeDiningTable(fd: FormData) {
  const back = safeBack(fd, '/app/tables');
  const ctx = await ctxOrRedirect(back);
  if (ctx.role === 'cashier') fail(back, 'Only an owner or manager can change the floor plan.');
  const id = S(fd, 'table_id');
  const supabase = await createClient();
  const { data: open } = await supabase.from('table_orders').select('id').eq('table_id', id).eq('status', 'open').maybeSingle();
  if (open) fail(back, 'Close the open bill on this table first.');
  const { error } = await supabase.from('dining_tables').update({ is_active: false }).eq('id', id).eq('tenant_id', ctx.tenant.id);
  if (error) fail(back, error.message);
  refresh();
  done(back, 'Table removed.');
}

export async function openTable(fd: FormData) {
  const tableId = S(fd, 'table_id');
  const back = `/app/tables/${tableId}`;
  const ctx = await ctxOrRedirect(back);
  const supabase = await createClient();
  const { data: table } = await supabase.from('dining_tables').select('id,store_id').eq('id', tableId).eq('tenant_id', ctx.tenant.id).eq('is_active', true).maybeSingle();
  if (!table) fail('/app/tables', 'Table not found.');
  const { error } = await supabase.from('table_orders').insert({
    tenant_id: ctx.tenant.id, store_id: table.store_id, table_id: tableId, guests: Math.max(1, Math.round(N(fd, 'guests', 2))), opened_by: ctx.user.id,
  });
  // The unique index allows one open bill per table; a double tap just lands on it.
  if (error && !/duplicate|unique/i.test(error.message)) fail(back, error.message);
  refresh(tableId);
  done(back, 'Table opened. Add what they order.');
}

async function openOrder(supabase: any, tenantId: string, orderId: string) {
  const { data } = await supabase.from('table_orders').select('id,table_id,store_id,status').eq('id', orderId).eq('tenant_id', tenantId).maybeSingle();
  return data as { id: string; table_id: string; store_id: string; status: string } | null;
}

export async function addOrderItem(fd: FormData) {
  const orderId = S(fd, 'order_id');
  const ctx = await ctxOrRedirect('/app/tables');
  const supabase = await createClient();
  const order = await openOrder(supabase, ctx.tenant.id, orderId);
  if (!order) fail('/app/tables', 'Order not found.');
  const back = safeBack(fd, `/app/tables/${order.table_id}`);
  if (order.status !== 'open') fail(back, 'This bill is already closed.');
  const { data: p } = await supabase.from('products').select('id,name,price,tax_rate').eq('id', S(fd, 'product_id')).eq('tenant_id', ctx.tenant.id).eq('is_active', true).maybeSingle();
  if (!p) fail(back, 'Choose a menu item.');
  const qty = N(fd, 'qty', 1);
  if (qty <= 0 || qty > 999) fail(back, 'Quantity must be between 1 and 999.');
  const note = S(fd, 'note') || null;
  if (!note) {
    // Tapping the same dish again bumps the line the kitchen hasn't started yet.
    const { data: same } = await supabase.from('table_order_items').select('id,qty').eq('order_id', order.id).eq('product_id', p.id)
      .eq('kitchen_status', 'new').is('sale_id', null).is('note', null).order('created_at', { ascending: false }).limit(1).maybeSingle();
    if (same) {
      const { error } = await supabase.from('table_order_items').update({ qty: Number(same.qty) + qty, updated_at: new Date().toISOString() }).eq('id', same.id);
      if (error) fail(back, error.message);
      refresh(order.table_id);
      done(back, `${p.name} → ${Number(same.qty) + qty} sent to the kitchen.`);
    }
  }
  const { error } = await supabase.from('table_order_items').insert({
    tenant_id: ctx.tenant.id, order_id: order.id, product_id: p.id, name: p.name, qty, unit_price: p.price, tax_rate: p.tax_rate,
    note, created_by: ctx.user.id,
  });
  if (error) fail(back, error.message);
  refresh(order.table_id);
  done(back, `${qty > 1 ? `${qty} × ` : ''}${p.name} sent to the kitchen.`);
}

export async function setKitchenStatus(fd: FormData) {
  const back = safeBack(fd, '/app/kitchen');
  const ctx = await ctxOrRedirect(back);
  const status = S(fd, 'status') as (typeof KITCHEN)[number];
  if (!KITCHEN.includes(status)) fail(back, 'Unknown status.');
  const ids = fd.getAll('item_id').map(String).filter(Boolean);
  if (!ids.length) fail(back, 'Nothing selected.');
  const supabase = await createClient();
  // Paid lines are locked so a voided line can never hide money already taken.
  let q = supabase.from('table_order_items').update({ kitchen_status: status, updated_at: new Date().toISOString() })
    .in('id', ids).eq('tenant_id', ctx.tenant.id);
  if (status === 'void') q = q.is('sale_id', null);
  const { error } = await q;
  if (error) fail(back, error.message);
  refresh(S(fd, 'table_id') || undefined);
  if (back.startsWith('/app/kitchen')) done(back, status === 'ready' ? 'Marked ready for service.' : status === 'preparing' ? 'Cooking.' : 'Updated.');
  done(back, status === 'void' ? 'Item removed from the bill.' : 'Updated.');
}

/** Pay all or some of the unpaid lines (split bill by item). */
export async function payTableBill(fd: FormData) {
  const orderId = S(fd, 'order_id');
  const ctx = await ctxOrRedirect('/app/tables');
  const supabase = await createClient();
  const order = await openOrder(supabase, ctx.tenant.id, orderId);
  if (!order) fail('/app/tables', 'Order not found.');
  const back = `/app/tables/${order.table_id}`;
  if (order.status !== 'open') fail(back, 'This bill is already closed.');

  const { data: unpaid } = await supabase.from('table_order_items').select('*').eq('order_id', order.id).is('sale_id', null).neq('kitchen_status', 'void');
  const chosen = new Set(fd.getAll('item_id').map(String));
  const lines = (unpaid || []).filter((i: any) => S(fd, 'scope') === 'all' || chosen.has(i.id));
  if (!lines.length) fail(back, 'Tick the items this person is paying for.');
  if (lines.some((i: any) => !i.product_id)) fail(back, 'A line on this bill is no longer on the menu. Void it and add it again.');

  const res = await chargeSale(supabase, {
    storeId: order.store_id, customerId: S(fd, 'customer_id') || null, method: S(fd, 'method'),
    inclusive: (ctx.tenant as any).tax_mode === 'inclusive',
    lines: lines.map((i: any) => ({ product_id: i.product_id, qty: Number(i.qty), unit_price: Number(i.unit_price), tax_rate: Number(i.tax_rate) })),
    note: `Table bill`, channel: 'table',
    idempotencyKey: `table-${order.id}-${lines.map((i: any) => i.id).sort().join('.')}`.slice(0, 200),
  });
  if ('error' in res) fail(back, res.error!);

  await supabase.from('table_order_items').update({ sale_id: res.saleId, updated_at: new Date().toISOString() }).in('id', lines.map((i: any) => i.id));
  const remaining = (unpaid || []).length - lines.length;
  if (remaining <= 0) {
    await supabase.from('table_orders').update({ status: 'closed', closed_at: new Date().toISOString() }).eq('id', order.id);
  }
  refresh(order.table_id);
  done(`${back}?receipt=${res.saleId}`, remaining > 0 ? `Paid. ${remaining} item${remaining === 1 ? '' : 's'} still on the bill.` : 'Bill paid. Table is free.');
}

export async function cancelTableOrder(fd: FormData) {
  const orderId = S(fd, 'order_id');
  const ctx = await ctxOrRedirect('/app/tables');
  const supabase = await createClient();
  const order = await openOrder(supabase, ctx.tenant.id, orderId);
  if (!order) fail('/app/tables', 'Order not found.');
  const back = `/app/tables/${order.table_id}`;
  const { data: paid } = await supabase.from('table_order_items').select('id').eq('order_id', order.id).not('sale_id', 'is', null).limit(1);
  const { data: unpaid } = await supabase.from('table_order_items').select('id').eq('order_id', order.id).is('sale_id', null).neq('kitchen_status', 'void').limit(1);
  if (unpaid?.length) fail(back, 'Void or pay the remaining items first.');
  const { error } = await supabase.from('table_orders').update({ status: paid?.length ? 'closed' : 'cancelled', closed_at: new Date().toISOString() }).eq('id', order.id);
  if (error) fail(back, error.message);
  refresh(order.table_id);
  done('/app/tables', 'Table cleared.');
}
