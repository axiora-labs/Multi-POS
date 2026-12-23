'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { can } from '@/lib/auth';
import { mergeModuleSettings } from '@/lib/module-settings';
import { ctxOrRedirect, done, fail } from '@/lib/action-helpers';

/** Small CSV parser that handles quoted fields with commas and quotes. */
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      if (row.some((x) => x.trim())) rows.push(row);
      row = [];
    } else cell += c;
  }
  row.push(cell);
  if (row.some((x) => x.trim())) rows.push(row);
  return rows;
}

const num = (v: string | undefined, d = 0) => {
  const n = Number(String(v ?? '').replace(/,/g, '').trim());
  return Number.isFinite(n) && String(v ?? '').trim() !== '' ? n : d;
};
const yes = (v: string | undefined, d: boolean) => {
  const s = String(v ?? '').trim().toLowerCase();
  if (!s) return d;
  return ['yes', 'y', 'true', '1'].includes(s);
};

export async function importProducts(fd: FormData) {
  const back = '/app/inventory';
  const ctx = await ctxOrRedirect(back);
  if (ctx.role === 'cashier') fail(back, 'Only an owner or manager can import products.');
  const file = fd.get('file');
  if (!(file instanceof File) || file.size === 0) fail(back, 'Choose a CSV file to import.');
  if (file.size > 2_000_000) fail(back, 'The file is too large (max 2 MB).');

  const rows = parseCsv((await file.text()).replace(/^﻿/, ''));
  if (rows.length < 2) fail(back, 'The file has no product rows.');
  const head = rows[0].map((h) => h.trim().toLowerCase().replace(/\s+/g, '_'));
  const col = (r: string[], name: string) => { const i = head.indexOf(name); return i >= 0 ? r[i]?.trim() : undefined; };
  if (!head.includes('name')) fail(back, 'The first row must be headings and include a "name" column.');

  const supabase = await createClient();
  const { data: existing } = await supabase.from('products').select('name,barcode').eq('tenant_id', ctx.tenant.id);
  const names = new Set((existing || []).map((p: any) => p.name.toLowerCase()));
  const barcodes = new Set((existing || []).map((p: any) => p.barcode).filter(Boolean));

  let added = 0;
  let skipped = 0;
  for (const r of rows.slice(1).slice(0, 2000)) {
    const name = col(r, 'name');
    if (!name || names.has(name.toLowerCase())) { skipped++; continue; }
    const kind = ['product', 'service', 'package'].includes(col(r, 'kind') || '') ? col(r, 'kind')! : 'product';
    const track = kind === 'product' && yes(col(r, 'track_stock'), true);
    let barcode = col(r, 'barcode') || null;
    if (barcode && barcodes.has(barcode)) barcode = null;
    const { data: product, error } = await supabase.from('products').insert({
      tenant_id: ctx.tenant.id, name, kind,
      sku: col(r, 'sku') || null, barcode,
      category: col(r, 'category') || 'General',
      unit: col(r, 'unit') || 'pcs',
      cost_price: num(col(r, 'cost_price')), price: num(col(r, 'price')),
      tax_rate: num(col(r, 'tax_rate')),
      reorder_level: track ? num(col(r, 'reorder_level'), 5) : 0,
      duration_minutes: Math.max(0, Math.round(num(col(r, 'duration_minutes')))),
      description: col(r, 'description') || null,
      track_stock: track, is_active: true,
    }).select('id').single();
    if (error) { skipped++; continue; }
    names.add(name.toLowerCase());
    if (barcode) barcodes.add(barcode);
    added++;
    const opening = track ? num(col(r, 'opening_stock')) : 0;
    if (opening > 0) {
      await supabase.from('stock_levels').insert({ tenant_id: ctx.tenant.id, store_id: ctx.activeStore.id, product_id: product.id, quantity: opening });
      await supabase.from('stock_movements').insert({ tenant_id: ctx.tenant.id, store_id: ctx.activeStore.id, product_id: product.id, qty_change: opening, reason: 'opening', note: 'CSV import', created_by: ctx.user.id });
    }
  }
  revalidatePath('/app/inventory', 'layout');
  revalidatePath('/app/sell');
  done(back, `Imported ${added} item${added === 1 ? '' : 's'}${skipped ? `, skipped ${skipped} (duplicate or invalid)` : ''}.`);
}

/** Excel drops the leading 0 from phone numbers and our export quotes risky cells with '. */
const cleanPhone = (v: string | undefined) => {
  const s = String(v ?? '').trim().replace(/^'/, '');
  return /^\d{9}$/.test(s) ? `0${s}` : s;
};
const digits = (v: string | null | undefined) => String(v ?? '').replace(/\D/g, '').replace(/^94(?=\d{9}$)/, '0');
/** Accepts 2026-01-15 or 2026/1/15. Anything else is ambiguous (day or month first?), so it is refused. */
const isoDate = (v: string) => {
  const m = v.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (!m) return null;
  const iso = `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  const d = new Date(`${iso}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === iso ? iso : null;
};

export async function importEmployees(fd: FormData) {
  const back = '/app/employees';
  const ctx = await ctxOrRedirect(back);
  if (ctx.role === 'cashier') fail(back, 'Only an owner or manager can import employees.');
  if (!can(ctx, 'employees')) fail(back, 'Workforce is a Growth/Pro feature.');
  const file = fd.get('file');
  if (!(file instanceof File) || file.size === 0) fail(back, 'Choose a CSV file to import.');
  if (file.size > 900_000) fail(back, 'The file is too large (max 900 KB).');
  const text = (await file.text()).replace(/^\uFEFF/, '');
  if (text.startsWith('PK')) fail(back, 'That is an Excel workbook. In Excel choose File → Save As → CSV UTF-8, then import that file.');

  const rows = parseCsv(text);
  if (rows.length < 2) fail(back, 'The file has no employee rows.');
  if (rows.length > 1001) fail(back, 'Import up to 1,000 employees at a time.');
  const head = rows[0].map((h) => h.trim().toLowerCase().replace(/\s+/g, '_'));
  if (!head.includes('name')) fail(back, 'The first row must be headings and include a "name" column.');
  const col = (r: string[], name: string) => { const i = head.indexOf(name); return i >= 0 ? r[i]?.trim().replace(/^'(?=[=+\-@])/, '') : undefined; };

  const supabase = await createClient();
  const { data: existing, error: readError } = await supabase.from('employees').select('name,phone').eq('tenant_id', ctx.tenant.id);
  if (readError) fail(back, readError.message);
  // Two people can share a name, so a different phone number means a different person.
  const known = (existing || []).map((e: any) => ({ name: e.name.toLowerCase(), phone: digits(e.phone) }));
  const leave = mergeModuleSettings((ctx.tenant as any).module_settings).team.default_leave_allowance;

  const insert: Record<string, unknown>[] = [];
  let skipped = 0;
  let badDates = 0;
  for (const r of rows.slice(1)) {
    const name = col(r, 'name');
    const phone = cleanPhone(col(r, 'phone'));
    const key = { name: (name || '').toLowerCase(), phone: digits(phone) };
    if (!name || known.some((k) => k.name === key.name && (!k.phone || !key.phone || k.phone === key.phone))) { skipped++; continue; }
    known.push(key);
    const role = (col(r, 'role') || '').toLowerCase();
    const joined = col(r, 'joined_at');
    const joinedAt = joined ? isoDate(joined) : null;
    if (joined && !joinedAt) badDates++;
    insert.push({
      tenant_id: ctx.tenant.id, store_id: ctx.activeStore.id, name,
      role: ['cashier', 'manager', 'stock', 'accountant'].includes(role) ? role : 'cashier',
      phone: phone || null, email: col(r, 'email') || null, address: col(r, 'address') || null, joined_at: joinedAt,
      hourly_rate: Math.max(0, num(col(r, 'hourly_rate'))), monthly_salary: Math.max(0, num(col(r, 'monthly_salary'))),
      commission_rate: Math.min(100, Math.max(0, num(col(r, 'commission_rate')))),
      leave_allowance: Math.max(0, Math.round(num(col(r, 'leave_allowance'), leave))),
      is_active: yes(col(r, 'active'), true),
    });
  }
  if (insert.length) {
    const { error } = await supabase.from('employees').insert(insert);
    if (error) fail(back, `Nothing was imported: ${error.message}`);
  }
  revalidatePath('/app/employees', 'layout');
  done(back, `Imported ${insert.length} employee${insert.length === 1 ? '' : 's'}${skipped ? `, skipped ${skipped} (already added or no name)` : ''}.${badDates ? ` ${badDates} joined date${badDates === 1 ? ' was' : 's were'} left blank; use YYYY-MM-DD.` : ''}`);
}
