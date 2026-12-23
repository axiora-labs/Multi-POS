'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { ctxOrRedirect, done, fail, N, S, safeBack } from '@/lib/action-helpers';

/** Receive a batch with an expiry date: adds stock and records the batch. */
export async function addBatch(fd: FormData) {
  const productId = S(fd, 'product_id');
  const back = safeBack(fd, `/app/inventory/${productId}`);
  const ctx = await ctxOrRedirect(back);
  const qty = N(fd, 'qty');
  const expiry = S(fd, 'expiry_date') || null;
  if (!productId) fail(back, 'Choose an item.');
  if (qty <= 0) fail(back, 'Quantity must be more than zero.');
  if (expiry && !/^\d{4}-\d{2}-\d{2}$/.test(expiry)) fail(back, 'Expiry date is not valid.');

  const supabase = await createClient();
  const { data: product } = await supabase.from('products').select('id,track_stock,cost_price').eq('id', productId).eq('tenant_id', ctx.tenant.id).maybeSingle();
  if (!product) fail(back, 'Item not found.');
  if (!product.track_stock) fail(back, 'Turn on stock tracking for this item before adding batches.');

  const cost = fd.get('cost_price') !== null && S(fd, 'cost_price') !== '' ? N(fd, 'cost_price') : Number(product.cost_price);
  const { data: current } = await supabase.from('stock_levels').select('quantity').eq('store_id', ctx.activeStore.id).eq('product_id', productId).maybeSingle();
  const { error: stockError } = await supabase.from('stock_levels').upsert({
    tenant_id: ctx.tenant.id, store_id: ctx.activeStore.id, product_id: productId,
    quantity: Number(current?.quantity || 0) + qty, updated_at: new Date().toISOString(),
  }, { onConflict: 'store_id,product_id' });
  if (stockError) fail(back, stockError.message);

  const { data: batch, error } = await supabase.from('product_batches').insert({
    tenant_id: ctx.tenant.id, store_id: ctx.activeStore.id, product_id: productId,
    batch_no: S(fd, 'batch_no') || null, expiry_date: expiry, qty_received: qty, qty_remaining: qty,
    cost_price: cost, note: S(fd, 'note') || null, created_by: ctx.user.id,
  }).select('id').single();
  if (error) fail(back, error.message);

  await supabase.from('stock_movements').insert({
    tenant_id: ctx.tenant.id, store_id: ctx.activeStore.id, product_id: productId, qty_change: qty,
    reason: 'batch_in', reference_type: 'batch', reference_id: batch.id, created_by: ctx.user.id,
  });
  revalidatePath('/app/inventory', 'layout');
  revalidatePath('/app/sell');
  done(back, 'Batch received and stock updated.');
}

/** Remove what is left of a batch (expired, damaged or recalled). */
export async function writeOffBatch(fd: FormData) {
  const back = safeBack(fd, '/app/inventory/expiry');
  const ctx = await ctxOrRedirect(back);
  const batchId = S(fd, 'batch_id');
  const supabase = await createClient();
  const { data: batch } = await supabase.from('product_batches').select('*').eq('id', batchId).eq('tenant_id', ctx.tenant.id).maybeSingle();
  if (!batch) fail(back, 'Batch not found.');
  const left = Number(batch.qty_remaining);
  if (left <= 0) fail(back, 'This batch is already empty.');

  const { data: current } = await supabase.from('stock_levels').select('quantity').eq('store_id', batch.store_id).eq('product_id', batch.product_id).maybeSingle();
  const onHand = Number(current?.quantity || 0);
  const remove = Math.min(left, onHand);
  if (remove > 0) {
    const { error } = await supabase.from('stock_levels').update({ quantity: onHand - remove, updated_at: new Date().toISOString() })
      .eq('store_id', batch.store_id).eq('product_id', batch.product_id);
    if (error) fail(back, error.message);
    await supabase.from('stock_movements').insert({
      tenant_id: ctx.tenant.id, store_id: batch.store_id, product_id: batch.product_id, qty_change: -remove,
      reason: 'batch_writeoff', reference_type: 'batch', reference_id: batch.id,
      note: S(fd, 'reason') || 'Expired batch removed', created_by: ctx.user.id,
    });
  }
  const { error } = await supabase.from('product_batches').update({ qty_remaining: 0, note: [batch.note, `Written off: ${S(fd, 'reason') || 'expired'}`].filter(Boolean).join(' · ') }).eq('id', batch.id);
  if (error) fail(back, error.message);
  revalidatePath('/app/inventory', 'layout');
  revalidatePath('/app/sell');
  done(back, `Batch written off. ${remove} removed from stock.`);
}

/** Split CSV text into rows, handling quoted fields ("a, b" and "" escapes). */
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      if (row.some((c) => c.trim())) rows.push(row);
      row = [];
    } else cell += ch;
  }
  row.push(cell);
  if (row.some((c) => c.trim())) rows.push(row);
  return rows.map((r) => r.map((c) => c.trim()));
}

/** Accepts 2026-12-24, 24/12/2026 or 24-12-2026. Returns YYYY-MM-DD or null. */
function normaliseDate(v: string) {
  if (!v) return '';
  let y: number, mo: number, d: number;
  let m = v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m) [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  else if ((m = v.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/))) [y, mo, d] = [Number(m[3]), Number(m[2]), Number(m[1])];
  else return null;
  // Reject impossible dates such as 31/13/2026 or 30/02/2027.
  const t = new Date(Date.UTC(y, mo - 1, d));
  if (t.getUTCFullYear() !== y || t.getUTCMonth() !== mo - 1 || t.getUTCDate() !== d) return null;
  return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/** Bulk-receive batches from a CSV: item, batch_no, expiry_date, quantity, cost_price. */
export async function importBatches(fd: FormData) {
  const back = '/app/inventory/expiry';
  const ctx = await ctxOrRedirect(back);
  const file = fd.get('file');
  if (!(file instanceof File) || !file.size) fail(back, 'Choose a CSV file to import.');
  if (file.size > 1024 * 1024) fail(back, 'The file is too big. Keep it under 1 MB (about 10,000 rows).');
  const rows = parseCsv((await file.text()).replace(/^﻿/, ''));
  if (rows.length < 2) fail(back, 'The file has no rows under the header.');

  const header = rows[0].map((h) => h.toLowerCase().replace(/[^a-z]/g, ''));
  const col = (...names: string[]) => header.findIndex((h) => names.includes(h));
  const iItem = col('item', 'product', 'name', 'itemname', 'productname', 'barcode', 'sku');
  const iBatch = col('batch', 'batchno', 'lot', 'lotno', 'batchnumber');
  const iExpiry = col('expiry', 'expirydate', 'expires', 'exp');
  const iQty = col('quantity', 'qty');
  const iCost = col('cost', 'costprice', 'unitcost', 'costperunit');
  if (iItem < 0 || iQty < 0) fail(back, 'The header row needs at least "item" and "quantity" columns. Download the template to see the format.');
  if (rows.length - 1 > 2000) fail(back, 'Import up to 2,000 rows at a time.');

  const supabase = await createClient();
  const { data: products } = await supabase.from('products').select('id,name,barcode,sku,cost_price,track_stock').eq('tenant_id', ctx.tenant.id).eq('is_active', true);
  const find = (key: string) => {
    const k = key.toLowerCase();
    return (products || []).find((p: any) => (p.barcode && p.barcode === key) || (p.sku && p.sku.toLowerCase() === k)) ||
      (products || []).find((p: any) => p.name.toLowerCase() === k);
  };

  const problems: string[] = [];
  const good: { product: any; batch_no: string | null; expiry: string | null; qty: number; cost: number }[] = [];
  rows.slice(1).forEach((r, n) => {
    const line = n + 2;
    const product = find(r[iItem] || '');
    const qty = Number(r[iQty]);
    const expiry = iExpiry >= 0 ? normaliseDate(r[iExpiry] || '') : '';
    const costRaw = iCost >= 0 ? r[iCost] : '';
    if (!product) return problems.push(`row ${line}: no item called "${r[iItem]}"`);
    if (!product.track_stock) return problems.push(`row ${line}: ${product.name} does not track stock`);
    if (!Number.isFinite(qty) || qty <= 0) return problems.push(`row ${line}: quantity must be more than 0`);
    if (expiry === null) return problems.push(`row ${line}: expiry "${r[iExpiry]}" is not a date (use 2026-12-24)`);
    if (costRaw && !Number.isFinite(Number(costRaw))) return problems.push(`row ${line}: cost is not a number`);
    good.push({ product, batch_no: (iBatch >= 0 && r[iBatch]) || null, expiry: expiry || null, qty, cost: costRaw ? Number(costRaw) : Number(product.cost_price) });
  });
  // All-or-nothing: fix the file and import again, so nothing is half-loaded.
  if (problems.length) fail(back, `Nothing imported. Fix ${problems.length} row${problems.length === 1 ? '' : 's'}: ${problems.slice(0, 5).join('; ')}${problems.length > 5 ? '; …' : ''}`);

  // Add stock per item in one go, then the batches and the movements.
  const totals = new Map<string, number>();
  for (const g of good) totals.set(g.product.id, (totals.get(g.product.id) || 0) + g.qty);
  const { data: levels } = await supabase.from('stock_levels').select('product_id,quantity').eq('store_id', ctx.activeStore.id).in('product_id', [...totals.keys()]);
  const current = new Map((levels || []).map((l: any) => [l.product_id, Number(l.quantity)]));
  const now = new Date().toISOString();
  const { error: stockError } = await supabase.from('stock_levels').upsert([...totals.entries()].map(([pid, add]) => ({
    tenant_id: ctx.tenant.id, store_id: ctx.activeStore.id, product_id: pid, quantity: (current.get(pid) || 0) + add, updated_at: now,
  })), { onConflict: 'store_id,product_id' });
  if (stockError) fail(back, stockError.message);

  const { data: inserted, error } = await supabase.from('product_batches').insert(good.map((g) => ({
    tenant_id: ctx.tenant.id, store_id: ctx.activeStore.id, product_id: g.product.id, batch_no: g.batch_no, expiry_date: g.expiry,
    qty_received: g.qty, qty_remaining: g.qty, cost_price: g.cost, note: 'CSV import', created_by: ctx.user.id,
  }))).select('id,product_id,qty_received');
  if (error) fail(back, error.message);
  await supabase.from('stock_movements').insert((inserted || []).map((b: any) => ({
    tenant_id: ctx.tenant.id, store_id: ctx.activeStore.id, product_id: b.product_id, qty_change: b.qty_received,
    reason: 'batch_in', reference_type: 'batch', reference_id: b.id, note: 'CSV import', created_by: ctx.user.id,
  })));

  revalidatePath('/app/inventory', 'layout');
  revalidatePath('/app/sell');
  done(back + '?window=all', `Imported ${good.length} batch${good.length === 1 ? '' : 'es'} for ${totals.size} item${totals.size === 1 ? '' : 's'}.`);
}
