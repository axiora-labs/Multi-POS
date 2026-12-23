'use server';

import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getAuthContext, can, workspaceLocked } from '@/lib/auth';
import { slugify } from '@/lib/utils';
import { defaultSettings, mergeSettings, industryPreset, MODULE_KEYS } from '@/lib/industry';
import { mergeModuleSettings } from '@/lib/module-settings';

const S = (fd: FormData, k: string) => String(fd.get(k) ?? '').trim();
const N = (fd: FormData, k: string, d = 0) => {
  const n = Number(fd.get(k));
  return Number.isFinite(n) ? n : d;
};
const B = (fd: FormData, k: string) => fd.get(k) === 'on' || fd.get(k) === 'true';

async function ctxOrRedirect(path = '/app') {
  const ctx = await getAuthContext();
  if (!ctx) redirect('/login');
  if (workspaceLocked(ctx) && !path.startsWith('/app/billing')) fail('/app/billing', 'Your trial has ended. Request a plan to continue.');
  return ctx;
}

function fail(path: string, message: string): never {
  redirect(`${path}?error=${encodeURIComponent(message)}`);
}

async function applyWorkspaceDefaults(supabase: any, tenantId: string, category: string) {
  await supabase.from('tenants').update({ business_settings: defaultSettings(category) }).eq('id', tenantId);
}

export async function signIn(fd: FormData) {
  const email = S(fd, 'email').toLowerCase();
  const password = S(fd, 'password');
  const next = S(fd, 'next');
  if (!email || !password) redirect('/login?error=Enter your email and password');
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) redirect('/login?error=' + encodeURIComponent(error.message));
  const { data: admin } = await supabase.from('platform_admins').select('user_id').eq('user_id', data.user.id).maybeSingle();
  redirect(admin ? '/admin' : (next && next.startsWith('/') ? next : '/app'));
}

export async function signUp(fd: FormData) {
  const email = S(fd, 'email').toLowerCase();
  const password = S(fd, 'password');
  const fullName = S(fd, 'full_name');
  const businessName = S(fd, 'business_name');
  const category = S(fd, 'category') || 'grocery';
  const phone = S(fd, 'phone');
  const city = S(fd, 'city');
  const district = S(fd, 'district');
  if (!email || !password || !businessName) redirect('/signup?error=Complete all required fields');
  if (fd.get('terms') !== 'on') redirect('/signup?error=Accept the Terms and Privacy Policy to continue');
  if (!district) redirect('/signup?error=Choose your district');
  if (password.length < 8) redirect('/signup?error=Password must be at least 8 characters');

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { full_name: fullName }, emailRedirectTo: `${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/auth/callback?next=/setup` },
  });
  if (error) redirect('/signup?error=' + encodeURIComponent(error.message));
  if (!data.session) redirect('/login?message=' + encodeURIComponent('Check your email to confirm your account, then sign in.'));

  const { data: created, error: tenantError } = await supabase.rpc('create_tenant_for_user', {
    p_name: businessName,
    p_category: category,
    p_phone: phone,
    p_city: city || null,
    p_district: district,
  });
  if (tenantError) redirect('/signup?error=' + encodeURIComponent(tenantError.message));

  const payload = (created || {}) as { tenant_id?: string; store_id?: string };
  const tenantId = payload.tenant_id;
  const storeId = payload.store_id;
  if (!tenantId || !storeId) redirect('/login?message=Account created. Sign in to continue.');
  await applyWorkspaceDefaults(supabase, tenantId, category);

  // A new shop starts empty. The owner adds their real products, staff and
  // suppliers in the guided setup. No demo catalogue is written to the database.
  revalidatePath('/app', 'layout');
  redirect('/setup');
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect('/login');
}


export async function setActiveStore(fd: FormData) {
  const ctx = await ctxOrRedirect('/app');
  const storeId = S(fd, 'store_id');
  if (!storeId || !ctx.stores.some((s) => s.id === storeId)) return;
  const cookieStore = await cookies();
  cookieStore.set('ax_store', storeId, { path: '/', maxAge: 60 * 60 * 24 * 30, sameSite: 'lax' });
  revalidatePath('/', 'layout');
}

export async function addStore(fd: FormData) {
  const ctx = await ctxOrRedirect('/app/settings');
  if (!can(ctx, 'multi_store')) fail('/app/settings', 'Multiple shops are available on the Pro plan.');
  const max = ctx.entitlements.find((e) => e.feature_key === 'max_stores')?.limit_value ?? 1;
  if (max > 0 && ctx.stores.length >= max) fail('/app/settings', `Your plan allows ${max} shop${max === 1 ? '' : 's'}.`);
  const name = S(fd, 'name');
  if (!name) fail('/app/settings', 'Give the shop a name.');
  const supabase = await createClient();
  const { error } = await supabase.from('stores').insert({
    tenant_id: ctx.tenant.id, name, code: S(fd, 'code') || null,
    address: S(fd, 'address') || null, city: S(fd, 'city') || null,
    district: S(fd, 'district') || null, phone: S(fd, 'phone') || null,
  });
  if (error) fail('/app/settings', error.message);
  revalidatePath('/app', 'layout');
  redirect('/app/settings?message=' + encodeURIComponent('Shop added.'));
}

export async function createProduct(fd: FormData) {
  const ctx = await ctxOrRedirect('/app/inventory');
  if (!can(ctx, 'inventory')) fail('/app/inventory', 'Catalog is not enabled on your plan.');
  const settings = mergeSettings(ctx.tenant.business_settings, ctx.tenant.category);
  const moduleSettings = mergeModuleSettings((ctx.tenant as any).module_settings);
  const max = ctx.entitlements.find((e) => e.feature_key === 'max_products')?.limit_value ?? 0;
  if (max > 0) {
    const { count } = await (await createClient()).from('products').select('id', { count: 'exact', head: true }).eq('tenant_id', ctx.tenant.id).eq('is_active', true);
    if ((count || 0) >= max) fail('/app/inventory', `Your plan allows ${max.toLocaleString()} products. Upgrade to add more.`);
  }
  const supabase = await createClient();
  const name = S(fd, 'name');
  if (!name) fail('/app/inventory', 'Item name is required.');
  const kind = ['product','service','package'].includes(S(fd,'kind')) ? S(fd,'kind') : 'product';
  const track = kind === 'product' && (fd.get('track_stock_present') ? B(fd, 'track_stock') : true);
  const opening = track ? N(fd, 'opening_stock', 0) : 0;
  const { data: product, error } = await supabase.from('products').insert({
    tenant_id: ctx.tenant.id,
    name,
    kind,
    sku: S(fd, 'sku') || null,
    barcode: S(fd, 'barcode') || null,
    description: S(fd, 'description') || null,
    category: S(fd, 'category') || settings.custom_categories[0] || 'General',
    unit: S(fd, 'unit') || (kind === 'service' ? 'session' : moduleSettings.catalog.default_unit),
    cost_price: N(fd, 'cost_price'),
    price: N(fd, 'price'),
    tax_rate: fd.get('tax_rate') !== null ? N(fd, 'tax_rate') : moduleSettings.catalog.default_tax_rate,
    duration_minutes: Math.max(0, Math.round(N(fd, 'duration_minutes'))),
    reorder_level: track ? N(fd, 'reorder_level', moduleSettings.catalog.default_reorder_level) : 0,
    track_stock: track,
    is_active: true,
  }).select('id').single();
  if (error) fail('/app/inventory', error.message);
  if (track && opening !== 0) {
    await supabase.from('stock_levels').insert({ tenant_id: ctx.tenant.id, store_id: ctx.activeStore.id, product_id: product.id, quantity: opening });
    await supabase.from('stock_movements').insert({ tenant_id: ctx.tenant.id, store_id: ctx.activeStore.id, product_id: product.id, qty_change: opening, reason: 'opening', created_by: ctx.user.id });
  }
  revalidatePath('/app/inventory');
  revalidatePath('/app/sell');
  redirect('/app/inventory?message=' + encodeURIComponent(kind === 'service' || kind === 'package' ? `${kind === 'package' ? 'Package' : 'Service'} added.` : 'Item added.'));
}
export async function updateProduct(fd: FormData) {
  const ctx = await ctxOrRedirect('/app/inventory');
  const moduleSettings = mergeModuleSettings((ctx.tenant as any).module_settings);
  const id = S(fd, 'product_id');
  if (!id) fail('/app/inventory', 'Item not found.');
  const kind = ['product','service','package'].includes(S(fd,'kind')) ? S(fd,'kind') : 'product';
  const track = kind === 'product' && (fd.get('track_stock_present') ? B(fd, 'track_stock') : true);
  const supabase = await createClient();
  const { error } = await supabase.from('products').update({
    name: S(fd, 'name'),
    kind,
    sku: S(fd, 'sku') || null,
    barcode: S(fd, 'barcode') || null,
    price: N(fd, 'price'),
    cost_price: N(fd, 'cost_price'),
    tax_rate: N(fd, 'tax_rate'),
    reorder_level: track ? N(fd, 'reorder_level', moduleSettings.catalog.default_reorder_level) : 0,
    category: S(fd, 'category') || 'General',
    unit: S(fd, 'unit') || 'pcs',
    description: S(fd, 'description') || null,
    duration_minutes: Math.max(0, Math.round(N(fd, 'duration_minutes'))),
    track_stock: track,
    is_active: B(fd, 'is_active'),
  }).eq('id', id).eq('tenant_id', ctx.tenant.id);
  if (error) fail('/app/inventory', error.message);
  revalidatePath('/app/inventory');
  revalidatePath('/app/sell');
  redirect(`/app/inventory/${id}?message=` + encodeURIComponent('Item updated.'));
}
export async function adjustStock(fd: FormData) {
  const ctx = await ctxOrRedirect('/app/inventory');
  const productId = S(fd, 'product_id');
  const target = N(fd, 'quantity');
  if (!productId) fail('/app/inventory', 'Product not found.');
  const supabase = await createClient();
  const { data: tracked } = await supabase.from('products').select('track_stock').eq('id', productId).eq('tenant_id', ctx.tenant.id).maybeSingle();
  if (!tracked?.track_stock) fail('/app/inventory', 'This item does not track stock.');
  if (target < 0) fail('/app/inventory', 'Stock cannot be negative.');
  const { data: current } = await supabase.from('stock_levels').select('quantity').eq('store_id', ctx.activeStore.id).eq('product_id', productId).maybeSingle();
  const delta = target - Number(current?.quantity || 0);
  if (delta === 0) return;
  const { error } = await supabase.from('stock_levels').upsert({
    tenant_id: ctx.tenant.id, store_id: ctx.activeStore.id, product_id: productId, quantity: target, updated_at: new Date().toISOString(),
  }, { onConflict: 'store_id,product_id' });
  if (error) fail('/app/inventory', error.message);
  await supabase.from('stock_movements').insert({
    tenant_id: ctx.tenant.id, store_id: ctx.activeStore.id, product_id: productId, qty_change: delta,
    reason: S(fd, 'reason') || 'adjustment', note: S(fd, 'note') || null, created_by: ctx.user.id,
  });
  revalidatePath('/app/inventory');
  revalidatePath('/app/sell');
  redirect('/app/inventory?message=' + encodeURIComponent('Stock count saved.'));
}

export async function createCustomer(fd: FormData) {
  const ctx = await ctxOrRedirect('/app/customers');
  const supabase = await createClient();
  const name = S(fd, 'name');
  const moduleSettings = mergeModuleSettings((ctx.tenant as any).module_settings);
  const phone = S(fd, 'phone');
  if (!name) fail('/app/customers', 'Customer name is required.');
  if (!phone && (moduleSettings.customers.require_phone_for_credit || N(fd, 'credit_limit') > 0)) fail('/app/customers', 'Add a phone number for a credit customer.');
  const { error } = await supabase.from('customers').insert({
    tenant_id: ctx.tenant.id, name, phone: phone || null, email: S(fd, 'email') || null,
    address: S(fd, 'address') || null, credit_limit: fd.get('credit_limit') ? N(fd, 'credit_limit') : moduleSettings.customers.default_credit_limit,
    consent_whatsapp: B(fd, 'consent_whatsapp'), notes: S(fd, 'notes') || null,
  });
  if (error) fail('/app/customers', error.message);
  revalidatePath('/app/customers');
  revalidatePath('/app/credit');
  redirect('/app/customers?message=' + encodeURIComponent('Customer added.'));
}

export async function recordCreditPayment(fd: FormData) {
  const ctx = await ctxOrRedirect('/app/credit');
  const customerId = S(fd, 'customer_id');
  const amount = N(fd, 'amount');
  if (!customerId || amount <= 0) fail('/app/credit', 'Enter a customer and an amount.');
  const supabase = await createClient();
  const { error } = await supabase.from('credit_entries').insert({
    tenant_id: ctx.tenant.id, customer_id: customerId, type: 'payment', amount: -amount,
    note: S(fd, 'note') || 'Credit payment', created_by: ctx.user.id,
  });
  if (error) fail('/app/credit', error.message);
  revalidatePath('/app/credit');
  revalidatePath('/app/customers');
  revalidatePath('/app');
  redirect('/app/credit?message=' + encodeURIComponent('Payment posted.'));
}

export async function createSupplier(fd: FormData) {
  const ctx = await ctxOrRedirect('/app/suppliers');
  const supabase = await createClient();
  const name = S(fd, 'name');
  const moduleSettings = mergeModuleSettings((ctx.tenant as any).module_settings);
  if (!name) fail('/app/suppliers', 'Supplier name is required.');
  const { error } = await supabase.from('suppliers').insert({
    tenant_id: ctx.tenant.id, name, contact_name: S(fd, 'contact_name') || null,
    phone: S(fd, 'phone') || null, email: S(fd, 'email') || null, address: S(fd, 'address') || null,
    payment_terms: N(fd, 'payment_terms', moduleSettings.suppliers.default_payment_terms), lead_time_days: N(fd, 'lead_time_days', moduleSettings.suppliers.default_lead_time_days),
    notes: S(fd, 'notes') || null,
  });
  if (error) fail('/app/suppliers', error.message);
  revalidatePath('/app/suppliers');
  revalidatePath('/app/purchases');
  redirect('/app/suppliers?message=' + encodeURIComponent('Supplier added.'));
}

export async function recordPurchase(fd: FormData) {
  const ctx = await ctxOrRedirect('/app/purchases');
  if (!can(ctx, 'purchases')) fail('/app/purchases', 'Purchasing is not enabled on your plan.');
  const supplierId = S(fd, 'supplier_id') || null;
  const supabase = await createClient();
  const lines: { product_id: string; qty: number; cost: number; batch_no: string; expiry: string }[] = [];
  for (let i = 1; i <= 5; i++) {
    const pid = S(fd, `product_id_${i}`);
    const qty = N(fd, `qty_${i}`);
    const cost = N(fd, `cost_${i}`);
    const expiry = S(fd, `expiry_${i}`);
    if (pid && qty > 0) lines.push({ product_id: pid, qty, cost, batch_no: S(fd, `batch_no_${i}`), expiry: /^\d{4}-\d{2}-\d{2}$/.test(expiry) ? expiry : '' });
  }
  if (!lines.length) fail('/app/purchases', 'Add at least one product.');
  const resolved: { product_id: string; name: string; qty: number; cost: number; batch_no: string; expiry: string }[] = [];
  for (const line of lines) {
    const { data: product } = await supabase.from('products').select('name,cost_price').eq('id', line.product_id).eq('tenant_id', ctx.tenant.id).single();
    if (!product) continue;
    resolved.push({ product_id: line.product_id, name: product.name, qty: line.qty, cost: line.cost > 0 ? line.cost : Number(product.cost_price), batch_no: line.batch_no, expiry: line.expiry });
  }
  if (!resolved.length) fail('/app/purchases', 'No valid products in this purchase.');
  const total = resolved.reduce((s, l) => s + l.qty * l.cost, 0);
  const { data: purchase, error } = await supabase.from('purchases').insert({
    tenant_id: ctx.tenant.id, store_id: ctx.activeStore.id, supplier_id: supplierId,
    reference_no: S(fd, 'reference_no') || `PO-${Date.now().toString().slice(-6)}`,
    status: 'received', subtotal: total, tax: 0, total, paid: N(fd, 'paid'), due: Math.max(0, total - N(fd, 'paid')),
    due_date: S(fd, 'due_date') || null, note: S(fd, 'note') || null, created_by: ctx.user.id,
  }).select('id').single();
  if (error) fail('/app/purchases', error.message);
  for (const line of resolved) {
    await supabase.from('purchase_items').insert({ purchase_id: purchase.id, product_id: line.product_id, name: line.name, qty: line.qty, unit_cost: line.cost, line_total: line.qty * line.cost });
    const { data: current } = await supabase.from('stock_levels').select('quantity').eq('store_id', ctx.activeStore.id).eq('product_id', line.product_id).maybeSingle();
    await supabase.from('stock_levels').upsert({ tenant_id: ctx.tenant.id, store_id: ctx.activeStore.id, product_id: line.product_id, quantity: Number(current?.quantity || 0) + line.qty, updated_at: new Date().toISOString() }, { onConflict: 'store_id,product_id' });
    await supabase.from('stock_movements').insert({ tenant_id: ctx.tenant.id, store_id: ctx.activeStore.id, product_id: line.product_id, qty_change: line.qty, reason: 'purchase', reference_type: 'purchase', reference_id: purchase.id, created_by: ctx.user.id });
    await supabase.from('products').update({ cost_price: line.cost }).eq('id', line.product_id).eq('tenant_id', ctx.tenant.id);
    if (line.batch_no || line.expiry) {
      await supabase.from('product_batches').insert({ tenant_id: ctx.tenant.id, store_id: ctx.activeStore.id, product_id: line.product_id, batch_no: line.batch_no || null, expiry_date: line.expiry || null, qty_received: line.qty, qty_remaining: line.qty, cost_price: line.cost, purchase_id: purchase.id, created_by: ctx.user.id });
    }
  }
  revalidatePath('/app/purchases');
  revalidatePath('/app/inventory');
  redirect('/app/purchases?message=' + encodeURIComponent('Purchase received and stock updated.'));
}

export async function createDocument(fd: FormData) {
  const ctx = await ctxOrRedirect('/app/invoices');
  if (!can(ctx, 'invoices')) fail('/app/invoices', 'Invoicing is not enabled on your plan.');
  const type = S(fd, 'doc_type') === 'quotation' ? 'quotation' : 'invoice';
  const supabase = await createClient();
  const lines: { description: string; qty: number; price: number; tax: number }[] = [];
  for (let i = 1; i <= 6; i++) {
    const desc = S(fd, `description_${i}`);
    const qty = N(fd, `qty_${i}`);
    const price = N(fd, `price_${i}`);
    const tax = N(fd, `tax_${i}`);
    if (desc && qty > 0) lines.push({ description: desc, qty, price, tax });
  }
  if (!lines.length) fail('/app/invoices', 'Add at least one line item.');
  const subtotal = lines.reduce((s, l) => s + l.qty * l.price, 0);
  const tax = lines.reduce((s, l) => s + l.qty * l.price * l.tax / 100, 0);
  const total = subtotal + tax;
  const prefix = type === 'invoice' ? 'INV' : 'QT';
  const number = `${prefix}-${new Date().getFullYear()}-${String(Date.now()).slice(-5)}`;
  const { data: doc, error } = await supabase.from('documents').insert({
    tenant_id: ctx.tenant.id, store_id: ctx.activeStore.id, customer_id: S(fd, 'customer_id') || null,
    doc_type: type, number, status: type === 'quotation' ? 'issued' : 'issued',
    issue_date: S(fd, 'issue_date') || new Date().toISOString().slice(0, 10),
    due_date: S(fd, 'due_date') || null, subtotal, tax, total, paid: 0,
    notes: S(fd, 'notes') || null, created_by: ctx.user.id,
  }).select('id').single();
  if (error) fail('/app/invoices', error.message);
  await supabase.from('document_items').insert(lines.map((l) => ({
    document_id: doc.id, description: l.description, qty: l.qty, unit_price: l.price,
    tax_rate: l.tax, line_total: l.qty * l.price,
  })));
  revalidatePath('/app/invoices');
  redirect('/app/invoices?message=' + encodeURIComponent('Document created.'));
}

export async function createEmployee(fd: FormData) {
  const ctx = await ctxOrRedirect('/app/employees');
  if (!can(ctx, 'employees')) fail('/app/employees', 'Workforce is a Growth/Pro feature.');
  const supabase = await createClient();
  const name = S(fd, 'name');
  if (!name) fail('/app/employees', 'Employee name is required.');
  const { error } = await supabase.from('employees').insert({
    tenant_id: ctx.tenant.id, store_id: S(fd, 'store_id') || ctx.activeStore.id,
    name, role: S(fd, 'role') || 'cashier', phone: S(fd, 'phone') || null,
    email: S(fd, 'email') || null, address: S(fd, 'address') || null,
    hourly_rate: N(fd, 'hourly_rate'), monthly_salary: N(fd, 'monthly_salary'),
    commission_rate: N(fd, 'commission_rate'), leave_allowance: N(fd, 'leave_allowance', mergeModuleSettings((ctx.tenant as any).module_settings).team.default_leave_allowance),
    joined_at: S(fd, 'joined_at') || null,
  });
  if (error) fail('/app/employees', error.message);
  revalidatePath('/app/employees');
  redirect('/app/employees?message=' + encodeURIComponent('Employee added.'));
}

export async function toggleEmployee(fd: FormData) {
  const ctx = await ctxOrRedirect('/app/employees');
  const id = S(fd, 'employee_id');
  const active = fd.get('active') === 'true';
  const supabase = await createClient();
  await supabase.from('employees').update({ is_active: active }).eq('id', id).eq('tenant_id', ctx.tenant.id);
  revalidatePath('/app/employees');
  redirect('/app/employees?message=' + encodeURIComponent('Employee updated.'));
}

export async function updateBusiness(fd: FormData) {
  const ctx = await ctxOrRedirect('/app/settings');
  const supabase = await createClient();
  const category = S(fd, 'category') || ctx.tenant.category;
  const patch: Record<string, unknown> = {
    name: S(fd, 'name'), phone: S(fd, 'phone') || null, address: S(fd, 'address') || null,
    category, updated_at: new Date().toISOString(),
  };
  // Changing trade re-applies its sensible defaults. Owners can then fine-tune
  // modules, labels and units in the Workspace form without losing the preset.
  if (category !== ctx.tenant.category) patch.business_settings = defaultSettings(category);
  const { error } = await supabase.from('tenants').update(patch).eq('id', ctx.tenant.id);
  if (error) fail('/app/settings', error.message);
  revalidatePath('/app', 'layout');
  redirect('/app/settings?message=' + encodeURIComponent('Business profile saved.'));
}

export async function updateWorkspace(fd: FormData) {
  const ctx = await ctxOrRedirect('/app/settings');
  if (ctx.role !== 'owner' && ctx.role !== 'manager') fail('/app/settings', 'Only an owner or manager can change workspace settings.');
  const base = mergeSettings(ctx.tenant.business_settings, ctx.tenant.category);
  const modules = Object.fromEntries(
    MODULE_KEYS.map((key) => [key, B(fd, `module_${key}`)])
  ) as Record<string, boolean>;
  const units = S(fd, 'unit_options').split(',').map((x) => x.trim()).filter(Boolean).slice(0, 40);
  const categories = S(fd, 'custom_categories').split(',').map((x) => x.trim()).filter(Boolean).slice(0, 80);
  const settings = {
    ...base,
    modules,
    catalog_label: S(fd, 'catalog_label') || base.catalog_label,
    catalog_singular: S(fd, 'catalog_singular') || base.catalog_singular,
    unit_options: units.length ? units : base.unit_options,
    custom_categories: categories,
  };
  const supabase = await createClient();
  const { error } = await supabase.from('tenants').update({ business_settings: settings }).eq('id', ctx.tenant.id);
  if (error) fail('/app/settings', error.message);
  revalidatePath('/app', 'layout');
  redirect('/app/settings?message=' + encodeURIComponent('Workspace personalisation saved.'));
}

export async function resetWorkspaceDefaults() {
  const ctx = await ctxOrRedirect('/app/settings');
  if (ctx.role !== 'owner' && ctx.role !== 'manager') fail('/app/settings', 'Only an owner or manager can reset workspace settings.');
  const supabase = await createClient();
  const { error } = await supabase.from('tenants').update({ business_settings: defaultSettings(ctx.tenant.category) }).eq('id', ctx.tenant.id);
  if (error) fail('/app/settings', error.message);
  revalidatePath('/app', 'layout');
  redirect('/app/settings?message=' + encodeURIComponent('Trade defaults restored.'));
}

export async function changePlan() {
  // Plan activation is intentionally handled by a billing request + admin approval.
  // This prevents a customer from granting themselves a paid plan for free.
  fail('/app/billing', 'Request a plan below. Axiora will contact you to arrange payment and activation.');
}

export async function createNews(fd: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');
  const { data: admin } = await supabase.from('platform_admins').select('user_id').eq('user_id', user.id).maybeSingle();
  if (!admin) redirect('/app');
  const title = S(fd, 'title');
  if (!title) fail('/admin/news', 'Title is required.');
  const status = S(fd, 'status') === 'published' ? 'published' : 'draft';
  const slug = `${slugify(title)}-${Date.now().toString().slice(-4)}`;
  const { error } = await supabase.from('news_posts').insert({
    title, slug, summary: S(fd, 'summary') || null, body: S(fd, 'body') || null,
    title_si: S(fd, 'title_si') || null, title_ta: S(fd, 'title_ta') || null,
    summary_si: S(fd, 'summary_si') || null, summary_ta: S(fd, 'summary_ta') || null,
    body_si: S(fd, 'body_si') || null, body_ta: S(fd, 'body_ta') || null,
    category: S(fd, 'category') || 'Business', source_name: S(fd, 'source_name') || null,
    source_url: S(fd, 'source_url') || null, status, published_at: status === 'published' ? new Date().toISOString() : null,
    created_by: user.id,
  });
  if (error) fail('/admin/news', error.message);
  revalidatePath('/admin/news');
  revalidatePath('/app/news');
  redirect('/admin/news?message=' + encodeURIComponent('Story saved.'));
}

export async function toggleNews(fd: FormData) {
  const supabase = await createClient();
  const { data: admin } = await supabase.from('platform_admins').select('user_id').eq('user_id', (await supabase.auth.getUser()).data.user?.id || '').maybeSingle();
  if (!admin) redirect('/app');
  const id = S(fd, 'post_id');
  const publish = fd.get('publish') === 'true';
  await supabase.from('news_posts').update({ status: publish ? 'published' : 'draft', published_at: publish ? new Date().toISOString() : null }).eq('id', id);
  revalidatePath('/admin/news');
  revalidatePath('/app/news');
}

export async function clockShift(fd: FormData) {
  const ctx = await ctxOrRedirect('/app/employees');
  if (!can(ctx, 'employees')) fail('/app/employees', 'Workforce is a Growth/Pro feature.');
  const employeeId = S(fd, 'employee_id');
  const supabase = await createClient();
  const { data: employee } = await supabase.from('employees').select('id,is_active').eq('id', employeeId).eq('tenant_id', ctx.tenant.id).maybeSingle();
  if (!employee || !employee.is_active) fail('/app/employees', 'This employee is not active.');
  const { data: open } = await supabase.from('shifts').select('*').eq('employee_id', employeeId).is('clock_out', null).order('clock_in', { ascending: false }).maybeSingle();
  if (open) {
    const { error } = await supabase.from('shifts').update({ clock_out: new Date().toISOString(), closing_cash: N(fd, 'closing_cash'), status: 'closed', note: S(fd, 'note') || null }).eq('id', open.id).eq('tenant_id', ctx.tenant.id);
    if (error) fail('/app/employees', error.message);
  } else {
    const { error } = await supabase.from('shifts').insert({ tenant_id: ctx.tenant.id, store_id: ctx.activeStore.id, employee_id: employeeId, opening_cash: N(fd, 'opening_cash'), status: 'open', note: S(fd, 'note') || null });
    if (error) fail('/app/employees', error.message);
  }
  revalidatePath('/app/employees');
  redirect('/app/employees?message=' + encodeURIComponent(open ? 'Attendance closed. Hours saved.' : 'Checked in. The shift timer is running.'));
}

export async function updateShift(fd: FormData) {
  const ctx = await ctxOrRedirect('/app/employees');
  if (ctx.role !== 'owner' && ctx.role !== 'manager') fail('/app/employees', 'Only an owner or manager can correct attendance.');
  const id = S(fd, 'shift_id');
  const employeeId = S(fd, 'employee_id');
  const clockIn = S(fd, 'clock_in');
  const clockOut = S(fd, 'clock_out');
  if (!id || !employeeId || !clockIn) fail('/app/employees', 'Attendance entry not found.');
  const supabase = await createClient();
  const { error } = await supabase.from('shifts').update({
    clock_in: new Date(clockIn).toISOString(),
    clock_out: clockOut ? new Date(clockOut).toISOString() : null,
    opening_cash: N(fd, 'opening_cash'), closing_cash: fd.get('closing_cash') ? N(fd, 'closing_cash') : null,
    note: S(fd, 'note') || null, status: clockOut ? 'corrected' : 'open',
  }).eq('id', id).eq('tenant_id', ctx.tenant.id);
  if (error) fail('/app/employees/attendance', error.message);
  revalidatePath('/app/employees'); revalidatePath('/app/employees/attendance');
  redirect('/app/employees/attendance?message=' + encodeURIComponent('Attendance corrected.'));
}

export async function deleteShift(fd: FormData) {
  const ctx = await ctxOrRedirect('/app/employees');
  if (ctx.role !== 'owner' && ctx.role !== 'manager') fail('/app', 'Only an owner or manager can delete this record.');
  if (ctx.role !== 'owner' && ctx.role !== 'manager') fail('/app/employees', 'Only an owner or manager can delete attendance.');
  const id = S(fd, 'shift_id');
  const supabase = await createClient();
  const { error } = await supabase.from('shifts').delete().eq('id', id).eq('tenant_id', ctx.tenant.id);
  if (error) fail('/app/employees/attendance', error.message);
  revalidatePath('/app/employees'); revalidatePath('/app/employees/attendance');
  redirect('/app/employees/attendance?message=' + encodeURIComponent('Attendance entry deleted.'));
}

export async function generatePayroll(fd: FormData) {
  const ctx = await ctxOrRedirect('/app/employees/payroll');
  if (!can(ctx, 'employees')) fail('/app/employees', 'Workforce is a Growth/Pro feature.');
  if (ctx.role !== 'owner' && ctx.role !== 'manager') fail('/app/employees/payroll', 'Only an owner or manager can run payroll.');
  const month = /^\d{4}-\d{2}$/.test(S(fd, 'month')) ? S(fd, 'month') : new Date().toISOString().slice(0, 7);
  const [year, mon] = month.split('-').map(Number);
  const start = `${month}-01`;
  const last = new Date(year, mon, 0).getDate();
  const end = `${month}-${String(last).padStart(2, '0')}`;
  const supabase = await createClient();
  const [{ data: employees }, { data: shifts }, { data: existing }] = await Promise.all([
    supabase.from('employees').select('*').eq('tenant_id', ctx.tenant.id).eq('is_active', true).order('name'),
    supabase.from('shifts').select('employee_id,clock_in,clock_out').eq('tenant_id', ctx.tenant.id).gte('clock_in', `${start}T00:00:00+05:30`).lte('clock_in', `${end}T23:59:59+05:30`),
    supabase.from('payroll_runs').select('employee_id,status').eq('tenant_id', ctx.tenant.id).eq('period_start', start),
  ]);
  if (!employees?.length) fail('/app/employees/payroll', 'Add an active employee first.');
  const paid = new Set((existing || []).filter((r: any) => r.status === 'paid').map((r: any) => r.employee_id));
  const hours = new Map<string, number>();
  for (const sh of shifts || []) {
    if (!sh.clock_out) continue;
    const h = Math.max(0, (new Date(sh.clock_out).getTime() - new Date(sh.clock_in).getTime()) / 3600000);
    hours.set(sh.employee_id, (hours.get(sh.employee_id) || 0) + h);
  }
  let created = 0;
  for (const e of employees) {
    if (paid.has(e.id)) continue;
    const h = Math.round((hours.get(e.id) || 0) * 100) / 100;
    const monthly = Number(e.monthly_salary || 0);
    const base = monthly > 0 ? monthly : Math.round(Number(e.hourly_rate || 0) * h * 100) / 100;
    const net = Math.round((base + 0 - 0) * 100) / 100;
    const { error } = await supabase.from('payroll_runs').upsert({
      tenant_id: ctx.tenant.id, store_id: ctx.activeStore.id, employee_id: e.id,
      period_start: start, period_end: end, hours: h, base_amount: base, commission: 0,
      deductions: 0, net_amount: net, status: 'draft', created_by: ctx.user.id,
    }, { onConflict: 'tenant_id,employee_id,period_start' });
    if (!error) created++;
  }
  revalidatePath('/app/employees/payroll');
  redirect(`/app/employees/payroll?month=${month}&message=` + encodeURIComponent(`Payroll prepared for ${created} employee${created === 1 ? '' : 's'}. Review before marking paid.`));
}

export async function setPayrollStatus(fd: FormData) {
  const ctx = await ctxOrRedirect('/app/employees/payroll');
  if (ctx.role !== 'owner' && ctx.role !== 'manager') fail('/app/employees/payroll', 'Only an owner or manager can update payroll.');
  const id = S(fd, 'payroll_id');
  const status = S(fd, 'status') === 'paid' ? 'paid' : S(fd, 'status') === 'approved' ? 'approved' : 'draft';
  const supabase = await createClient();
  const { error } = await supabase.from('payroll_runs').update({ status, paid_at: status === 'paid' ? new Date().toISOString() : null }).eq('id', id).eq('tenant_id', ctx.tenant.id);
  if (error) fail('/app/employees/payroll', error.message);
  revalidatePath('/app/employees/payroll');
  redirect('/app/employees/payroll?message=' + encodeURIComponent('Payroll status updated.'));
}

export async function deletePayrollRun(fd: FormData) {
  const ctx = await ctxOrRedirect('/app/employees/payroll');
  if (ctx.role !== 'owner' && ctx.role !== 'manager') fail('/app', 'Only an owner or manager can delete this record.');
  if (ctx.role !== 'owner' && ctx.role !== 'manager') fail('/app/employees/payroll', 'Only an owner or manager can delete payroll.');
  const id = S(fd, 'payroll_id');
  const supabase = await createClient();
  const { error } = await supabase.from('payroll_runs').delete().eq('id', id).eq('tenant_id', ctx.tenant.id);
  if (error) fail('/app/employees/payroll', error.message);
  revalidatePath('/app/employees/payroll');
  redirect('/app/employees/payroll?message=' + encodeURIComponent('Payroll entry deleted.'));
}

export async function completeOnboarding(fd: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');
  const name = S(fd, 'business_name');
  const category = S(fd, 'category') || 'grocery';
  const phone = S(fd, 'phone');
  const city = S(fd, 'city');
  const district = S(fd, 'district');
  if (!name) redirect('/onboarding?error=Enter your business name');
  if (!district) redirect('/onboarding?error=Choose your district');
  const { data: created, error } = await supabase.rpc('create_tenant_for_user', { p_name: name, p_category: category, p_phone: phone, p_city: city || null, p_district: district });
  if (error) redirect('/onboarding?error=' + encodeURIComponent(error.message));
  const payload = (created || {}) as { tenant_id?: string; store_id?: string };
  if (!payload.tenant_id || !payload.store_id) redirect('/onboarding?error=Could not create the workspace');
  await applyWorkspaceDefaults(supabase, payload.tenant_id, category);
  // The workspace is intentionally empty; setup guides the owner through real data.
  revalidatePath('/app', 'layout');
  redirect('/setup');
}

export async function adminSetPlan(fd: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');
  const { data: admin } = await supabase.from('platform_admins').select('user_id').eq('user_id', user.id).maybeSingle();
  if (!admin) redirect('/app');
  const tenantId = S(fd, 'tenant_id');
  const plan = S(fd, 'plan');
  if (!tenantId || !['essential','growth','pro'].includes(plan)) redirect('/admin/tenants?error=Invalid plan change');
  const { error } = await supabase.rpc('change_plan', { p_tenant: tenantId, p_plan: plan });
  if (error) redirect('/admin/tenants?error=' + encodeURIComponent(error.message));
  revalidatePath('/admin'); revalidatePath('/admin/tenants');
  redirect(`/admin/tenants?tenant=${tenantId}&message=` + encodeURIComponent('Plan updated.'));
}

export async function adminToggleFeature(fd: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');
  const { data: admin } = await supabase.from('platform_admins').select('user_id').eq('user_id', user.id).maybeSingle();
  if (!admin) redirect('/app');
  const tenantId = S(fd, 'tenant_id');
  const key = S(fd, 'feature_key');
  const enabled = fd.get('enabled') === 'true';
  const { error } = await supabase.from('tenant_entitlements').upsert({ tenant_id: tenantId, feature_key: key, enabled, source: 'override' }, { onConflict: 'tenant_id,feature_key' });
  if (error) redirect(`/admin/tenants?tenant=${tenantId}&error=${encodeURIComponent(error.message)}`);
  revalidatePath('/admin/tenants');
  redirect(`/admin/tenants?tenant=${tenantId}&message=` + encodeURIComponent('Feature updated.'));
}

export async function requestPasswordReset(fd: FormData) {
  const email = S(fd, 'email').toLowerCase();
  if (!email) redirect('/forgot-password?error=Enter your email');
  const supabase = await createClient();
  const base = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${base}/auth/callback?next=/reset-password` });
  if (error) redirect('/forgot-password?error=' + encodeURIComponent(error.message));
  redirect('/forgot-password?message=' + encodeURIComponent('Check your email for the reset link.'));
}

export async function updatePassword(fd: FormData) {
  const password = S(fd, 'password');
  if (password.length < 8) redirect('/reset-password?error=Password must be at least 8 characters');
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) redirect('/reset-password?error=' + encodeURIComponent(error.message));
  redirect('/app?message=' + encodeURIComponent('Password updated.'));
}

function setupNext(step: number) {
  return step >= 4 ? '/app' : `/setup?step=${step + 1}`;
}

export async function setupAddProduct(fd: FormData) {
  const ctx = await ctxOrRedirect('/setup');
  const supabase = await createClient();
  const settings = mergeSettings(ctx.tenant.business_settings, ctx.tenant.category);
  const moduleSettings = mergeModuleSettings((ctx.tenant as any).module_settings);
  const max = ctx.entitlements.find((e) => e.feature_key === 'max_products')?.limit_value ?? 0;
  if (max > 0) {
    const { count } = await supabase.from('products').select('id', { count: 'exact', head: true }).eq('tenant_id', ctx.tenant.id).eq('is_active', true);
    if ((count || 0) >= max) fail('/setup?step=1', `Your plan allows ${max} products. Upgrade to add more.`);
  }
  const name = S(fd, 'name');
  if (!name) fail('/setup?step=1', 'Give the item a name.');
  const kind = ['product','service','package'].includes(S(fd,'kind')) ? S(fd,'kind') : 'product';
  const track = kind === 'product' && (fd.get('track_stock_present') ? B(fd,'track_stock') : true);
  const opening = track ? N(fd, 'opening_stock', 0) : 0;
  const { data: product, error } = await supabase.from('products').insert({
    tenant_id: ctx.tenant.id, name,
    kind,
    description: S(fd,'description') || null,
    category: S(fd, 'category') || settings.custom_categories[0] || 'General',
    unit: S(fd, 'unit') || (kind === 'service' ? 'session' : moduleSettings.catalog.default_unit),
    cost_price: N(fd, 'cost_price'), price: N(fd, 'price'), tax_rate: N(fd, 'tax_rate'),
    duration_minutes: Math.max(0, Math.round(N(fd,'duration_minutes'))),
    reorder_level: track ? N(fd, 'reorder_level', moduleSettings.catalog.default_reorder_level) : 0,
    track_stock: track, is_active: true,
  }).select('id').single();
  if (error) fail('/setup?step=1', error.message);
  if (track && opening !== 0) {
    await supabase.from('stock_levels').insert({ tenant_id: ctx.tenant.id, store_id: ctx.activeStore.id, product_id: product.id, quantity: opening });
    await supabase.from('stock_movements').insert({ tenant_id: ctx.tenant.id, store_id: ctx.activeStore.id, product_id: product.id, qty_change: opening, reason: 'opening', created_by: ctx.user.id });
  }
  revalidatePath('/app', 'layout');
  redirect('/setup?step=2');
}
export async function setupAddCustomer(fd: FormData) {
  const ctx = await ctxOrRedirect('/setup');
  const name = S(fd, 'name');
  if (!name) fail('/setup?step=2', 'Give the customer a name.');
  const supabase = await createClient();
  const { error } = await supabase.from('customers').insert({
    tenant_id: ctx.tenant.id, name, phone: S(fd, 'phone') || null,
    credit_limit: N(fd, 'credit_limit'), consent_whatsapp: B(fd, 'consent_whatsapp'),
  });
  if (error) fail('/setup?step=2', error.message);
  revalidatePath('/app', 'layout');
  redirect('/setup?step=3');
}

export async function setupAddSupplier(fd: FormData) {
  const ctx = await ctxOrRedirect('/setup');
  const name = S(fd, 'name');
  if (!name) fail('/setup?step=3', 'Give the supplier a name.');
  const supabase = await createClient();
  const { error } = await supabase.from('suppliers').insert({
    tenant_id: ctx.tenant.id, name, contact_name: S(fd, 'contact_name') || null,
    phone: S(fd, 'phone') || null, payment_terms: N(fd, 'payment_terms', 30),
    lead_time_days: N(fd, 'lead_time_days', 3),
  });
  if (error) fail('/setup?step=3', error.message);
  revalidatePath('/app', 'layout');
  redirect('/setup?step=4');
}

export async function setupAddEmployee(fd: FormData) {
  const ctx = await ctxOrRedirect('/setup');
  const name = S(fd, 'name');
  if (!name) fail('/setup?step=4', 'Give the team member a name.');
  const supabase = await createClient();
  const { error } = await supabase.from('employees').insert({
    tenant_id: ctx.tenant.id, store_id: ctx.activeStore.id, name,
    role: S(fd, 'role') || 'cashier', phone: S(fd, 'phone') || null,
    hourly_rate: N(fd, 'hourly_rate'),
  });
  if (error) fail('/setup?step=4', error.message);
  revalidatePath('/app', 'layout');
  redirect('/app');
}

export async function updateStoreLocation(fd: FormData) {
  const ctx = await ctxOrRedirect('/app/settings');
  const district = S(fd, 'district');
  if (!district) fail('/app/settings', 'Choose your district.');
  const supabase = await createClient();
  const { error } = await supabase.from('stores').update({
    city: S(fd, 'city') || null,
    district,
    address: S(fd, 'address') || null,
    phone: S(fd, 'phone') || null,
  }).eq('id', ctx.activeStore.id).eq('tenant_id', ctx.tenant.id);
  if (error) fail('/app/settings', error.message);
  revalidatePath('/app', 'layout');
  redirect('/app/settings?message=' + encodeURIComponent('Shop location saved.'));
}

export async function updateReceiptSettings(fd: FormData) {
  const ctx = await ctxOrRedirect('/app/settings');
  const current = (ctx.tenant as any).receipt_settings || {};
  const next = {
    ...current,
    show_logo: B(fd, 'show_logo'),
    show_customer: B(fd, 'show_customer'),
    show_tax: B(fd, 'show_tax'),
    show_address: B(fd, 'show_address'),
    header: S(fd, 'header'),
    footer: S(fd, 'footer'),
    accent: S(fd, 'accent') || '#1D1D1F',
    paper: S(fd, 'paper') === '58mm' ? '58mm' : '80mm',
  };
  const supabase = await createClient();
  const { error } = await supabase.from('tenants').update({
    receipt_settings: next,
    tax_number: S(fd, 'tax_number') || null,
    tax_mode: S(fd, 'tax_mode') === 'inclusive' ? 'inclusive' : 'exclusive',
    default_tax_rate: N(fd, 'default_tax_rate'),
  }).eq('id', ctx.tenant.id);
  if (error) fail('/app/settings', error.message);
  revalidatePath('/app', 'layout');
  redirect('/app/settings?message=' + encodeURIComponent('Bill settings saved.'));
}

export async function uploadLogo(fd: FormData) {
  const ctx = await ctxOrRedirect('/app/settings');
  if (ctx.role !== 'owner' && ctx.role !== 'manager') fail('/app/settings', 'Only an owner or manager can change the logo.');
  const file = fd.get('logo');
  if (!(file instanceof File) || file.size === 0) fail('/app/settings', 'Choose an image file.');
  if (file.size > 2 * 1024 * 1024) fail('/app/settings', 'Logo must be smaller than 2 MB.');
  if (!file.type.startsWith('image/')) fail('/app/settings', 'Logo must be an image.');
  const { createServiceClient } = await import('@/lib/supabase/server');
  const service = createServiceClient();
  const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
  const path = `${ctx.tenant.id}/logo-${Date.now()}.${ext}`;
  const { error } = await service.storage.from('branding').upload(path, file, { contentType: file.type, upsert: true });
  if (error) fail('/app/settings', error.message);
  const { data } = service.storage.from('branding').getPublicUrl(path);
  const supabase = await createClient();
  const { error: updateError } = await supabase.from('tenants').update({ logo_url: data.publicUrl }).eq('id', ctx.tenant.id);
  if (updateError) fail('/app/settings', updateError.message);
  revalidatePath('/app', 'layout');
  redirect('/app/settings?message=' + encodeURIComponent('Logo updated.'));
}

export async function archiveProduct(fd: FormData) {
  const ctx = await ctxOrRedirect('/app/inventory');
  const id = S(fd, 'product_id');
  if (!id) fail('/app/inventory', 'Product not found.');
  const supabase = await createClient();
  await supabase.from('products').update({ is_active: false }).eq('id', id).eq('tenant_id', ctx.tenant.id);
  revalidatePath('/app/inventory'); revalidatePath('/app/sell');
  redirect('/app/inventory?message=' + encodeURIComponent('Product archived.'));
}

export async function updateCustomer(fd: FormData) {
  const ctx = await ctxOrRedirect('/app/customers');
  const id = S(fd, 'customer_id');
  const supabase = await createClient();
  const { error } = await supabase.from('customers').update({
    name: S(fd, 'name'), phone: S(fd, 'phone') || null, email: S(fd, 'email') || null,
    address: S(fd, 'address') || null, credit_limit: N(fd, 'credit_limit'),
    consent_whatsapp: B(fd, 'consent_whatsapp'), notes: S(fd, 'notes') || null,
  }).eq('id', id).eq('tenant_id', ctx.tenant.id);
  if (error) fail(`/app/customers/${id}`, error.message);
  revalidatePath('/app/customers'); revalidatePath('/app/credit');
  redirect(`/app/customers/${id}?message=` + encodeURIComponent('Customer updated.'));
}

export async function archiveCustomer(fd: FormData) {
  const ctx = await ctxOrRedirect('/app/customers');
  const id = S(fd, 'customer_id');
  const supabase = await createClient();
  await supabase.from('customers').update({ is_active: false }).eq('id', id).eq('tenant_id', ctx.tenant.id);
  revalidatePath('/app/customers');
  redirect('/app/customers?message=' + encodeURIComponent('Customer archived.'));
}

export async function updateSupplier(fd: FormData) {
  const ctx = await ctxOrRedirect('/app/suppliers');
  const id = S(fd, 'supplier_id');
  const supabase = await createClient();
  const { error } = await supabase.from('suppliers').update({
    name: S(fd, 'name'), contact_name: S(fd, 'contact_name') || null,
    phone: S(fd, 'phone') || null, email: S(fd, 'email') || null,
    address: S(fd, 'address') || null, payment_terms: N(fd, 'payment_terms', 30),
    lead_time_days: N(fd, 'lead_time_days', 3), notes: S(fd, 'notes') || null,
  }).eq('id', id).eq('tenant_id', ctx.tenant.id);
  if (error) fail(`/app/suppliers/${id}`, error.message);
  revalidatePath('/app/suppliers');
  redirect(`/app/suppliers/${id}?message=` + encodeURIComponent('Supplier updated.'));
}

export async function archiveSupplier(fd: FormData) {
  const ctx = await ctxOrRedirect('/app/suppliers');
  const id = S(fd, 'supplier_id');
  const supabase = await createClient();
  await supabase.from('suppliers').update({ is_active: false }).eq('id', id).eq('tenant_id', ctx.tenant.id);
  revalidatePath('/app/suppliers');
  redirect('/app/suppliers?message=' + encodeURIComponent('Supplier archived.'));
}

export async function updateEmployee(fd: FormData) {
  const ctx = await ctxOrRedirect('/app/employees');
  if (!can(ctx, 'employees')) fail('/app/employees', 'Workforce is a Growth/Pro feature.');
  const id = S(fd, 'employee_id');
  const supabase = await createClient();
  const { error } = await supabase.from('employees').update({
    name: S(fd, 'name'), role: S(fd, 'role') || 'cashier', phone: S(fd, 'phone') || null,
    email: S(fd, 'email') || null, address: S(fd, 'address') || null,
    hourly_rate: N(fd, 'hourly_rate'), monthly_salary: N(fd, 'monthly_salary'),
    commission_rate: N(fd, 'commission_rate'), leave_allowance: N(fd, 'leave_allowance', mergeModuleSettings((ctx.tenant as any).module_settings).team.default_leave_allowance),
    joined_at: S(fd, 'joined_at') || null, is_active: B(fd, 'is_active'),
  }).eq('id', id).eq('tenant_id', ctx.tenant.id);
  if (error) fail(`/app/employees/${id}`, error.message);
  revalidatePath('/app/employees');
  redirect(`/app/employees/${id}?message=` + encodeURIComponent('Employee updated.'));
}

export async function archiveEmployee(fd: FormData) {
  const ctx = await ctxOrRedirect('/app/employees');
  const id = S(fd, 'employee_id');
  const supabase = await createClient();
  await supabase.from('employees').update({ is_active: false }).eq('id', id).eq('tenant_id', ctx.tenant.id);
  revalidatePath('/app/employees');
  redirect('/app/employees?message=' + encodeURIComponent('Employee archived.'));
}

export async function requestLeave(fd: FormData) {
  const ctx = await ctxOrRedirect('/app/employees');
  const employeeId = S(fd, 'employee_id');
  const start = S(fd, 'start_date');
  const end = S(fd, 'end_date');
  if (!employeeId || !start || !end) fail('/app/employees', 'Choose an employee and dates.');
  const days = Math.max(0.5, Math.round(((new Date(end).getTime() - new Date(start).getTime()) / 86400000 + 1) * 2) / 2);
  const supabase = await createClient();
  const { error } = await supabase.from('leave_requests').insert({
    tenant_id: ctx.tenant.id, employee_id: employeeId, leave_type: S(fd, 'leave_type') || 'annual',
    start_date: start, end_date: end, days, reason: S(fd, 'reason') || null, created_by: ctx.user.id,
  });
  if (error) fail('/app/employees', error.message);
  revalidatePath('/app/employees');
  redirect('/app/employees?message=' + encodeURIComponent('Leave request added.'));
}

export async function decideLeave(fd: FormData) {
  const ctx = await ctxOrRedirect('/app/employees');
  if (ctx.role !== 'owner' && ctx.role !== 'manager') fail('/app/employees', 'Only an owner or manager can approve leave.');
  const id = S(fd, 'leave_id');
  const status = S(fd, 'status') === 'approved' ? 'approved' : 'rejected';
  const supabase = await createClient();
  await supabase.from('leave_requests').update({ status, decided_by: ctx.user.id, decided_at: new Date().toISOString() }).eq('id', id).eq('tenant_id', ctx.tenant.id);
  revalidatePath('/app/employees');
  redirect('/app/employees?message=' + encodeURIComponent('Leave updated.'));
}

export async function createTeamAccount(fd: FormData) {
  const ctx = await ctxOrRedirect('/app/employees');
  if (ctx.role !== 'owner' && ctx.role !== 'manager') fail('/app/employees', 'Only an owner or manager can create logins.');
  const name = S(fd, 'name');
  const email = S(fd, 'email').toLowerCase();
  const password = S(fd, 'password');
  const role = S(fd, 'role') === 'manager' ? 'manager' : 'cashier';
  if (!name || !email || password.length < 8) fail('/app/employees', 'Enter a name, email and a password of at least 8 characters.');
  if (ctx.role === 'manager' && role === 'manager') fail('/app/employees', 'Only the owner can create another manager.');
  const maxUsers = ctx.entitlements.find((e) => e.feature_key === 'max_users')?.limit_value ?? 1;
  const supabase = await createClient();
  const { count } = await supabase.from('memberships').select('id', { count: 'exact', head: true }).eq('tenant_id', ctx.tenant.id);
  if (maxUsers > 0 && (count || 0) >= maxUsers) fail('/app/employees', `Your plan allows ${maxUsers} login${maxUsers === 1 ? '' : 's'}. Upgrade to add more.`);
  const { createServiceClient } = await import('@/lib/supabase/server');
  const service = createServiceClient();
  const { data: authUser, error } = await service.auth.admin.createUser({
    email, password, email_confirm: true, user_metadata: { full_name: name },
  });
  if (error || !authUser.user) fail('/app/employees', error?.message || 'Could not create the login.');
  const { error: memberError } = await service.from('memberships').insert({
    tenant_id: ctx.tenant.id, user_id: authUser.user.id, role,
    store_id: role === 'cashier' ? ctx.activeStore.id : null,
  });
  if (memberError) {
    await service.auth.admin.deleteUser(authUser.user.id);
    fail('/app/employees', memberError.message);
  }
  await service.from('employees').insert({
    tenant_id: ctx.tenant.id, store_id: ctx.activeStore.id, user_id: authUser.user.id,
    name, role, email, phone: S(fd, 'phone') || null, is_active: true,
  });
  revalidatePath('/app/employees'); revalidatePath('/app/settings');
  redirect('/app/employees?message=' + encodeURIComponent('Login created. Share the email and password privately.'));
}

export async function payPurchase(fd: FormData) {
  const ctx = await ctxOrRedirect('/app/purchases');
  const id = S(fd, 'purchase_id');
  const amount = N(fd, 'amount');
  if (!id || amount <= 0) fail('/app/purchases', 'Enter a payment amount.');
  const supabase = await createClient();
  const { data: purchase } = await supabase.from('purchases').select('total,paid,due').eq('id', id).eq('tenant_id', ctx.tenant.id).maybeSingle();
  if (!purchase) fail('/app/purchases', 'Purchase not found.');
  const paid = Number(purchase.paid) + amount;
  const due = Math.max(0, Number(purchase.total) - paid);
  await supabase.from('purchase_payments').insert({ tenant_id: ctx.tenant.id, purchase_id: id, amount, method: S(fd, 'method') || 'cash', reference: S(fd, 'reference') || null, created_by: ctx.user.id });
  await supabase.from('purchases').update({ paid, due, status: due <= 0 ? 'received' : 'ordered' }).eq('id', id).eq('tenant_id', ctx.tenant.id);
  revalidatePath('/app/purchases');
  redirect(`/app/purchases/${id}?message=` + encodeURIComponent('Payment recorded.'));
}

export async function updatePurchaseStatus(fd: FormData) {
  const ctx = await ctxOrRedirect('/app/purchases');
  const id = S(fd, 'purchase_id');
  const status = S(fd, 'status');
  if (!['draft','ordered','received','cancelled'].includes(status)) fail('/app/purchases', 'Invalid status.');
  const supabase = await createClient();
  await supabase.from('purchases').update({ status }).eq('id', id).eq('tenant_id', ctx.tenant.id);
  revalidatePath('/app/purchases');
  redirect(`/app/purchases/${id}?message=` + encodeURIComponent('Purchase status updated.'));
}

export async function addExpense(fd: FormData) {
  const ctx = await ctxOrRedirect('/app/money');
  const description = S(fd, 'description');
  const amount = N(fd, 'amount');
  if (!description || amount <= 0) fail('/app/money', 'Enter a description and amount.');
  const supabase = await createClient();
  await supabase.from('expenses').insert({ tenant_id: ctx.tenant.id, store_id: ctx.activeStore.id, category: S(fd, 'category') || 'Other', description, amount, paid_at: S(fd, 'paid_at') || new Date().toISOString().slice(0,10), method: S(fd, 'method') || 'cash', vendor: S(fd, 'vendor') || null, note: S(fd, 'note') || null, created_by: ctx.user.id });
  revalidatePath('/app/money');
  redirect('/app/money?message=' + encodeURIComponent('Expense recorded.'));
}

export async function addOtherIncome(fd: FormData) {
  const ctx = await ctxOrRedirect('/app/money');
  const source = S(fd, 'source');
  const amount = N(fd, 'amount');
  if (!source || amount <= 0) fail('/app/money', 'Enter a source and amount.');
  const supabase = await createClient();
  await supabase.from('other_incomes').insert({ tenant_id: ctx.tenant.id, store_id: ctx.activeStore.id, source, description: S(fd, 'description') || null, amount, received_at: S(fd, 'received_at') || new Date().toISOString().slice(0,10), method: S(fd, 'method') || 'cash', note: S(fd, 'note') || null, created_by: ctx.user.id });
  revalidatePath('/app/money');
  redirect('/app/money?message=' + encodeURIComponent('Income recorded.'));
}
export async function deleteProduct(fd: FormData) {
  const ctx = await ctxOrRedirect('/app/inventory');
  if (ctx.role !== 'owner' && ctx.role !== 'manager') fail('/app', 'Only an owner or manager can delete this record.');
  const id = S(fd, 'product_id');
  if (!id) fail('/app/inventory', 'Item not found.');
  const supabase = await createClient();
  const [{ count: sold }, { count: bought }] = await Promise.all([
    supabase.from('sale_items').select('id', { count: 'exact', head: true }).eq('product_id', id),
    supabase.from('purchase_items').select('id', { count: 'exact', head: true }).eq('product_id', id),
  ]);
  if ((sold || 0) + (bought || 0) > 0) {
    await supabase.from('products').update({ is_active: false }).eq('id', id).eq('tenant_id', ctx.tenant.id);
    redirect('/app/inventory?message=' + encodeURIComponent('Item has history, so it was archived instead of permanently deleted.'));
  }
  const { error } = await supabase.from('products').delete().eq('id', id).eq('tenant_id', ctx.tenant.id);
  if (error) fail('/app/inventory', error.message);
  revalidatePath('/app/inventory'); revalidatePath('/app/sell');
  redirect('/app/inventory?message=' + encodeURIComponent('Item deleted.'));
}

export async function deleteCustomer(fd: FormData) {
  const ctx = await ctxOrRedirect('/app/customers');
  if (ctx.role !== 'owner' && ctx.role !== 'manager') fail('/app', 'Only an owner or manager can delete this record.');
  const id = S(fd, 'customer_id');
  if (!id) fail('/app/customers', 'Customer not found.');
  const supabase = await createClient();
  const [{ count: sales }, { count: credit }] = await Promise.all([
    supabase.from('sales').select('id', { count: 'exact', head: true }).eq('customer_id', id),
    supabase.from('credit_entries').select('id', { count: 'exact', head: true }).eq('customer_id', id),
  ]);
  if ((sales || 0) + (credit || 0) > 0) {
    await supabase.from('customers').update({ is_active: false }).eq('id', id).eq('tenant_id', ctx.tenant.id);
    redirect('/app/customers?message=' + encodeURIComponent('Customer has history, so they were archived instead of permanently deleted.'));
  }
  const { error } = await supabase.from('customers').delete().eq('id', id).eq('tenant_id', ctx.tenant.id);
  if (error) fail('/app/customers', error.message);
  revalidatePath('/app/customers'); revalidatePath('/app/credit');
  redirect('/app/customers?message=' + encodeURIComponent('Customer deleted.'));
}

export async function deleteSupplier(fd: FormData) {
  const ctx = await ctxOrRedirect('/app/suppliers');
  if (ctx.role !== 'owner' && ctx.role !== 'manager') fail('/app', 'Only an owner or manager can delete this record.');
  const id = S(fd, 'supplier_id');
  if (!id) fail('/app/suppliers', 'Supplier not found.');
  const supabase = await createClient();
  const { count } = await supabase.from('purchases').select('id', { count: 'exact', head: true }).eq('supplier_id', id);
  if ((count || 0) > 0) {
    await supabase.from('suppliers').update({ is_active: false }).eq('id', id).eq('tenant_id', ctx.tenant.id);
    redirect('/app/suppliers?message=' + encodeURIComponent('Supplier has purchase history, so they were archived instead of permanently deleted.'));
  }
  const { error } = await supabase.from('suppliers').delete().eq('id', id).eq('tenant_id', ctx.tenant.id);
  if (error) fail('/app/suppliers', error.message);
  revalidatePath('/app/suppliers');
  redirect('/app/suppliers?message=' + encodeURIComponent('Supplier deleted.'));
}

export async function deleteEmployee(fd: FormData) {
  const ctx = await ctxOrRedirect('/app/employees');
  if (ctx.role !== 'owner' && ctx.role !== 'manager') fail('/app', 'Only an owner or manager can delete this record.');
  const id = S(fd, 'employee_id');
  if (!id) fail('/app/employees', 'Employee not found.');
  const supabase = await createClient();
  const [{ count: shifts }, { count: leaves }, { count: payroll }, { data: employee }] = await Promise.all([
    supabase.from('shifts').select('id', { count: 'exact', head: true }).eq('employee_id', id),
    supabase.from('leave_requests').select('id', { count: 'exact', head: true }).eq('employee_id', id),
    supabase.from('payroll_runs').select('id', { count: 'exact', head: true }).eq('employee_id', id),
    supabase.from('employees').select('user_id').eq('id', id).eq('tenant_id', ctx.tenant.id).maybeSingle(),
  ]);
  if ((shifts || 0) + (leaves || 0) + (payroll || 0) > 0 || employee?.user_id) {
    await supabase.from('employees').update({ is_active: false }).eq('id', id).eq('tenant_id', ctx.tenant.id);
    redirect('/app/employees?message=' + encodeURIComponent('Employee has attendance or payroll history, so they were archived.'));
  }
  const { error } = await supabase.from('employees').delete().eq('id', id).eq('tenant_id', ctx.tenant.id);
  if (error) fail('/app/employees', error.message);
  revalidatePath('/app/employees');
  redirect('/app/employees?message=' + encodeURIComponent('Employee deleted.'));
}

export async function updatePurchase(fd: FormData) {
  const ctx = await ctxOrRedirect('/app/purchases');
  const id = S(fd, 'purchase_id');
  if (!id) fail('/app/purchases', 'Purchase not found.');
  const supabase = await createClient();
  const { error } = await supabase.from('purchases').update({
    supplier_id: S(fd, 'supplier_id') || null,
    reference_no: S(fd, 'reference_no'),
    due_date: S(fd, 'due_date') || null,
    note: S(fd, 'note') || null,
    status: S(fd, 'status') || undefined,
  }).eq('id', id).eq('tenant_id', ctx.tenant.id);
  if (error) fail(`/app/purchases/${id}`, error.message);
  revalidatePath('/app/purchases');
  redirect(`/app/purchases/${id}?message=` + encodeURIComponent('Purchase updated.'));
}

export async function deletePurchase(fd: FormData) {
  const ctx = await ctxOrRedirect('/app/purchases');
  if (ctx.role !== 'owner' && ctx.role !== 'manager') fail('/app/purchases', 'Only an owner or manager can delete a purchase.');
  const id = S(fd, 'purchase_id');
  if (!id) fail('/app/purchases', 'Purchase not found.');
  const supabase = await createClient();
  const [{ data: purchase }, { data: items }] = await Promise.all([
    supabase.from('purchases').select('*').eq('id', id).eq('tenant_id', ctx.tenant.id).maybeSingle(),
    supabase.from('purchase_items').select('*').eq('purchase_id', id),
  ]);
  if (!purchase) fail('/app/purchases', 'Purchase not found.');
  if (purchase.status === 'received') {
    for (const item of items || []) {
      if (!item.product_id) continue;
      const { data: level } = await supabase.from('stock_levels').select('quantity').eq('store_id', purchase.store_id).eq('product_id', item.product_id).maybeSingle();
      const next = Number(level?.quantity || 0) - Number(item.qty);
      if (next < 0) fail(`/app/purchases/${id}`, 'Cannot delete: some received stock has already been sold.');
      await supabase.from('stock_levels').update({ quantity: next }).eq('store_id', purchase.store_id).eq('product_id', item.product_id);
      await supabase.from('stock_movements').insert({ tenant_id: ctx.tenant.id, store_id: purchase.store_id, product_id: item.product_id, qty_change: -Number(item.qty), reason: 'purchase_delete', reference_type: 'purchase', reference_id: id, created_by: ctx.user.id });
    }
  }
  const { error } = await supabase.from('purchases').delete().eq('id', id).eq('tenant_id', ctx.tenant.id);
  if (error) fail(`/app/purchases/${id}`, error.message);
  revalidatePath('/app/purchases'); revalidatePath('/app/inventory');
  redirect('/app/purchases?message=' + encodeURIComponent('Purchase deleted and stock reversed.'));
}

export async function updateExpense(fd: FormData) {
  const ctx = await ctxOrRedirect('/app/money');
  const id = S(fd, 'expense_id');
  const amount = N(fd, 'amount');
  if (!id || !S(fd, 'description') || amount <= 0) fail(`/app/money/expenses/${id}`, 'Enter a description and amount.');
  const supabase = await createClient();
  const { error } = await supabase.from('expenses').update({
    description: S(fd, 'description'), amount, category: S(fd, 'category') || 'Other',
    paid_at: S(fd, 'paid_at') || new Date().toISOString().slice(0, 10), method: S(fd, 'method') || 'cash',
    vendor: S(fd, 'vendor') || null, note: S(fd, 'note') || null,
  }).eq('id', id).eq('tenant_id', ctx.tenant.id);
  if (error) fail(`/app/money/expenses/${id}`, error.message);
  revalidatePath('/app/money');
  redirect(`/app/money/expenses/${id}?message=` + encodeURIComponent('Expense updated.'));
}

export async function deleteExpense(fd: FormData) {
  const ctx = await ctxOrRedirect('/app/money');
  if (ctx.role !== 'owner' && ctx.role !== 'manager') fail('/app', 'Only an owner or manager can delete this record.');
  const id = S(fd, 'expense_id');
  const supabase = await createClient();
  const { error } = await supabase.from('expenses').delete().eq('id', id).eq('tenant_id', ctx.tenant.id);
  if (error) fail('/app/money', error.message);
  revalidatePath('/app/money');
  redirect('/app/money?message=' + encodeURIComponent('Expense deleted.'));
}

export async function updateIncome(fd: FormData) {
  const ctx = await ctxOrRedirect('/app/money');
  const id = S(fd, 'income_id');
  const amount = N(fd, 'amount');
  if (!id || !S(fd, 'source') || amount <= 0) fail(`/app/money/incomes/${id}`, 'Enter a source and amount.');
  const supabase = await createClient();
  const { error } = await supabase.from('other_incomes').update({
    source: S(fd, 'source'), description: S(fd, 'description') || null, amount,
    received_at: S(fd, 'received_at') || new Date().toISOString().slice(0, 10),
    method: S(fd, 'method') || 'cash', note: S(fd, 'note') || null,
  }).eq('id', id).eq('tenant_id', ctx.tenant.id);
  if (error) fail(`/app/money/incomes/${id}`, error.message);
  revalidatePath('/app/money');
  redirect(`/app/money/incomes/${id}?message=` + encodeURIComponent('Income updated.'));
}

export async function deleteIncome(fd: FormData) {
  const ctx = await ctxOrRedirect('/app/money');
  if (ctx.role !== 'owner' && ctx.role !== 'manager') fail('/app', 'Only an owner or manager can delete this record.');
  const id = S(fd, 'income_id');
  const supabase = await createClient();
  const { error } = await supabase.from('other_incomes').delete().eq('id', id).eq('tenant_id', ctx.tenant.id);
  if (error) fail('/app/money', error.message);
  revalidatePath('/app/money');
  redirect('/app/money?message=' + encodeURIComponent('Income deleted.'));
}

export async function updateCreditEntry(fd: FormData) {
  const ctx = await ctxOrRedirect('/app/credit');
  const id = S(fd, 'entry_id');
  const amount = Math.abs(N(fd, 'amount'));
  const type = S(fd, 'type');
  if (!id || amount <= 0 || !['charge','payment','adjustment'].includes(type)) fail(`/app/credit/${id}`, 'Enter a valid amount and type.');
  const supabase = await createClient();
  const signed = type === 'payment' ? -amount : amount;
  const { error } = await supabase.from('credit_entries').update({
    type, amount: signed, due_date: S(fd, 'due_date') || null,
    note: S(fd, 'note') || null, created_by: ctx.user.id,
  }).eq('id', id).eq('tenant_id', ctx.tenant.id);
  if (error) fail(`/app/credit/${id}`, error.message);
  revalidatePath('/app/credit'); revalidatePath('/app/customers');
  redirect(`/app/credit/${id}?message=` + encodeURIComponent('Credit entry updated.'));
}

export async function deleteCreditEntry(fd: FormData) {
  const ctx = await ctxOrRedirect('/app/credit');
  if (ctx.role !== 'owner' && ctx.role !== 'manager') fail('/app/credit', 'Only an owner or manager can delete a credit entry.');
  const id = S(fd, 'entry_id');
  const supabase = await createClient();
  const { error } = await supabase.from('credit_entries').delete().eq('id', id).eq('tenant_id', ctx.tenant.id);
  if (error) fail('/app/credit', error.message);
  revalidatePath('/app/credit'); revalidatePath('/app/customers');
  redirect('/app/credit?message=' + encodeURIComponent('Credit entry deleted.'));
}
export async function adminSetStatus(fd: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');
  const { data: admin } = await supabase.from('platform_admins').select('user_id').eq('user_id', user.id).maybeSingle();
  if (!admin) redirect('/app');
  const tenantId = S(fd, 'tenant_id');
  const status = S(fd, 'status');
  if (!tenantId || !['trial','active','past_due','paused','cancelled'].includes(status)) redirect('/admin/tenants?error=Invalid status');
  const { error } = await supabase.from('tenants').update({ status, updated_at: new Date().toISOString() }).eq('id', tenantId);
  if (error) redirect(`/admin/tenants?tenant=${tenantId}&error=${encodeURIComponent(error.message)}`);
  revalidatePath('/admin'); revalidatePath('/admin/tenants');
  redirect(`/admin/tenants?tenant=${tenantId}&message=` + encodeURIComponent('Tenant status updated.'));
}

export async function adminExtendTrial(fd: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');
  const { data: admin } = await supabase.from('platform_admins').select('user_id').eq('user_id', user.id).maybeSingle();
  if (!admin) redirect('/app');
  const tenantId = S(fd, 'tenant_id');
  const days = Math.max(1, Math.min(90, Math.round(N(fd, 'days', 7))));
  const { data: tenant } = await supabase.from('tenants').select('trial_ends_at').eq('id', tenantId).maybeSingle();
  if (!tenantId || !tenant) redirect('/admin/tenants?error=Tenant not found');
  const base = tenant.trial_ends_at && new Date(tenant.trial_ends_at) > new Date() ? new Date(tenant.trial_ends_at) : new Date();
  const next = new Date(base.getTime() + days * 86400000);
  const { error } = await supabase.from('tenants').update({ status: 'trial', trial_ends_at: next.toISOString() }).eq('id', tenantId);
  if (error) redirect(`/admin/tenants?tenant=${tenantId}&error=${encodeURIComponent(error.message)}`);
  revalidatePath('/admin'); revalidatePath('/admin/tenants');
  redirect(`/admin/tenants?tenant=${tenantId}&message=` + encodeURIComponent(`Trial extended by ${days} days.`));
}

export async function adminSetFeature(fd: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');
  const { data: admin } = await supabase.from('platform_admins').select('user_id').eq('user_id', user.id).maybeSingle();
  if (!admin) redirect('/app');
  const tenantId = S(fd, 'tenant_id');
  const key = S(fd, 'feature_key');
  if (!tenantId || !key) redirect('/admin/tenants?error=Choose a feature');
  const rawLimit = S(fd, 'limit_value');
  const limitValue = rawLimit === '' ? null : Math.round(Number(rawLimit));
  const enabled = fd.get('enabled') === 'true';
  const { error } = await supabase.from('tenant_entitlements').upsert({
    tenant_id: tenantId, feature_key: key, enabled,
    limit_value: Number.isFinite(limitValue as number) ? limitValue : null, source: 'override',
  }, { onConflict: 'tenant_id,feature_key' });
  if (error) redirect(`/admin/tenants?tenant=${tenantId}&error=${encodeURIComponent(error.message)}`);
  revalidatePath('/admin/tenants');
  redirect(`/admin/tenants?tenant=${tenantId}&message=` + encodeURIComponent('Entitlement updated.'));
}
export async function updateTeamRole(fd: FormData) {
  const ctx = await ctxOrRedirect('/app/employees');
  if (ctx.role !== 'owner') fail('/app/employees', 'Only the owner can change login roles.');
  const userId = S(fd, 'user_id');
  const role = S(fd, 'role');
  if (!userId || !['manager','cashier','stock','accountant'].includes(role)) fail('/app/employees', 'Choose a valid role.');
  const supabase = await createClient();
  const { data: target } = await supabase.from('memberships').select('role').eq('tenant_id', ctx.tenant.id).eq('user_id', userId).maybeSingle();
  if (!target || target.role === 'owner') fail('/app/employees', 'The owner login cannot be changed here.');
  const { error } = await supabase.from('memberships').update({ role, store_id: role === 'cashier' ? ctx.activeStore.id : null }).eq('tenant_id', ctx.tenant.id).eq('user_id', userId);
  if (error) fail('/app/employees', error.message);
  revalidatePath('/app/employees'); revalidatePath('/app/settings');
  redirect('/app/employees?message=' + encodeURIComponent('Login role updated.'));
}

export async function revokeTeamAccount(fd: FormData) {
  const ctx = await ctxOrRedirect('/app/employees');
  if (ctx.role !== 'owner') fail('/app/employees', 'Only the owner can remove a login.');
  const userId = S(fd, 'user_id');
  if (!userId) fail('/app/employees', 'Login not found.');
  const supabase = await createClient();
  const { data: member } = await supabase.from('memberships').select('role').eq('tenant_id', ctx.tenant.id).eq('user_id', userId).maybeSingle();
  if (!member) fail('/app/employees', 'Login not found.');
  if (member.role === 'owner') fail('/app/employees', 'The owner login cannot be removed.');
  const { error } = await supabase.from('memberships').delete().eq('tenant_id', ctx.tenant.id).eq('user_id', userId);
  if (error) fail('/app/employees', error.message);
  await supabase.from('employees').update({ user_id: null, is_active: false }).eq('tenant_id', ctx.tenant.id).eq('user_id', userId);
  revalidatePath('/app/employees'); revalidatePath('/app/settings');
  redirect('/app/employees?message=' + encodeURIComponent('Login removed from this shop. The employee record is kept.'));
}
export async function deleteNews(fd: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');
  const { data: admin } = await supabase.from('platform_admins').select('user_id').eq('user_id', user.id).maybeSingle();
  if (!admin) redirect('/app');
  const id = S(fd, 'post_id');
  if (!id) redirect('/admin/news?error=Story not found');
  const { error } = await supabase.from('news_posts').delete().eq('id', id);
  if (error) redirect('/admin/news?error=' + encodeURIComponent(error.message));
  revalidatePath('/admin/news'); revalidatePath('/app/news');
  redirect('/admin/news?message=' + encodeURIComponent('Story deleted.'));
}

export async function updateModuleSettings(fd: FormData) {
  const moduleKey = S(fd, 'module');
  const allowed = ['sell','catalog','customers','team','suppliers','money','ai'];
  if (!allowed.includes(moduleKey)) fail('/app/settings', 'Choose a valid settings module.');
  const ctx = await ctxOrRedirect('/app/settings');
  if (ctx.role !== 'owner' && ctx.role !== 'manager') fail('/app/settings', 'Only an owner or manager can change module settings.');
  const settings = mergeModuleSettings((ctx.tenant as any).module_settings);
  if (moduleKey === 'sell') {
    const methods = ['cash','card','qr','credit'].filter((m) => B(fd, `method_${m}`));
    settings.sell = {
      payment_methods: methods.length ? methods : ['cash'],
      require_customer_for_credit: B(fd, 'require_customer_for_credit'),
      show_out_of_stock: B(fd, 'show_out_of_stock'),
      low_stock_alert: B(fd, 'low_stock_alert'),
    };
  } else if (moduleKey === 'catalog') {
    settings.catalog = {
      default_unit: S(fd, 'default_unit') || 'pcs',
      default_tax_rate: Math.max(0, N(fd, 'default_tax_rate')),
      default_reorder_level: Math.max(0, Math.round(N(fd, 'default_reorder_level', 5))),
      default_track_stock: B(fd, 'default_track_stock'),
    };
  } else if (moduleKey === 'customers') {
    settings.customers = {
      default_credit_limit: Math.max(0, N(fd, 'default_credit_limit')),
      credit_reminder_days: Math.max(1, Math.round(N(fd, 'credit_reminder_days', 30))),
      whatsapp_reminders: B(fd, 'whatsapp_reminders'),
      require_phone_for_credit: B(fd, 'require_phone_for_credit'),
    };
  } else if (moduleKey === 'team') {
    settings.team = {
      default_leave_allowance: Math.max(0, Math.round(N(fd, 'default_leave_allowance', 14))),
      overtime_after_hours: Math.max(0, N(fd, 'overtime_after_hours', 8)),
      payroll_day: Math.min(28, Math.max(1, Math.round(N(fd, 'payroll_day', 25)))),
      require_clock_in: B(fd, 'require_clock_in'),
    };
  } else if (moduleKey === 'suppliers') {
    settings.suppliers = {
      default_payment_terms: Math.max(0, Math.round(N(fd, 'default_payment_terms', 30))),
      default_lead_time_days: Math.max(0, Math.round(N(fd, 'default_lead_time_days', 3))),
      auto_update_cost: B(fd, 'auto_update_cost'),
    };
  } else if (moduleKey === 'money') {
    const expenses = S(fd, 'expense_categories').split(',').map((x) => x.trim()).filter(Boolean).slice(0, 40);
    const incomes = S(fd, 'income_categories').split(',').map((x) => x.trim()).filter(Boolean).slice(0, 40);
    settings.money = {
      expense_categories: expenses.length ? expenses : settings.money.expense_categories,
      income_categories: incomes.length ? incomes : settings.money.income_categories,
      default_payment_method: ['cash','bank','card'].includes(S(fd, 'default_payment_method')) ? S(fd, 'default_payment_method') : 'cash',
    };
  } else {
    settings.ai = {
      language: (['en','si','ta'].includes(S(fd, 'language')) ? S(fd, 'language') : 'en') as any,
      tone: (['concise','friendly','detailed'].includes(S(fd, 'tone')) ? S(fd, 'tone') : 'concise') as any,
      include_weather: B(fd, 'include_weather'),
      include_news: B(fd, 'include_news'),
    };
  }
  const supabase = await createClient();
  const { error } = await supabase.from('tenants').update({ module_settings: settings }).eq('id', ctx.tenant.id);
  if (error) fail(`/app/settings/${moduleKey}`, error.message);
  revalidatePath('/app', 'layout');
  redirect(`/app/settings/${moduleKey}?message=` + encodeURIComponent('Module settings saved.'));
}

export async function requestPlan(fd: FormData) {
  const ctx = await ctxOrRedirect('/app/billing');
  if (ctx.role !== 'owner') fail('/app/billing', 'Only the owner can request a plan.');
  const plan = S(fd, 'plan');
  if (!['essential','growth','pro'].includes(plan)) fail('/app/billing', 'Choose a valid plan.');
  const supabase = await createClient();
  const { data: pending } = await supabase.from('billing_requests').select('id').eq('tenant_id', ctx.tenant.id).eq('status', 'pending').maybeSingle();
  if (pending) fail('/app/billing', 'You already have a pending plan request. We will contact you shortly.');
  const amount = plan === 'essential' ? 2900 : plan === 'growth' ? 6900 : 13900;
  const { error } = await supabase.from('billing_requests').insert({
    tenant_id: ctx.tenant.id, plan, amount_lkr: amount, status: 'pending',
    contact_name: ctx.profile?.full_name || null, contact_phone: ctx.tenant.phone || null,
    contact_email: ctx.user.email || null, requested_by: ctx.user.id,
    note: S(fd, 'note') || null,
  });
  if (error) fail('/app/billing', error.message);
  revalidatePath('/app/billing');
  revalidatePath('/admin/billing');
  redirect('/app/billing?message=' + encodeURIComponent('Plan request sent. Axiora will contact you to arrange payment and activation.'));
}

export async function adminDecideBilling(fd: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');
  const { data: admin } = await supabase.from('platform_admins').select('user_id').eq('user_id', user.id).maybeSingle();
  if (!admin) redirect('/app');
  const id = S(fd, 'request_id');
  const decision = S(fd, 'decision');
  if (!id || !['approved','rejected'].includes(decision)) redirect('/admin/billing?error=Invalid decision');
  const { data: request } = await supabase.from('billing_requests').select('*').eq('id', id).maybeSingle();
  if (!request) redirect('/admin/billing?error=Request not found');
  if (decision === 'approved') {
    const { error: planError } = await supabase.rpc('change_plan', { p_tenant: request.tenant_id, p_plan: request.plan });
    if (planError) redirect(`/admin/billing?error=${encodeURIComponent(planError.message)}`);
    await supabase.from('tenants').update({ status: 'active' }).eq('id', request.tenant_id);
  }
  const { error } = await supabase.from('billing_requests').update({ status: decision, admin_note: S(fd, 'admin_note') || null, decided_by: user.id, decided_at: new Date().toISOString() }).eq('id', id);
  if (error) redirect(`/admin/billing?error=${encodeURIComponent(error.message)}`);
  revalidatePath('/admin/billing'); revalidatePath('/app/billing'); revalidatePath('/app', 'layout');
  redirect('/admin/billing?message=' + encodeURIComponent(decision === 'approved' ? 'Plan approved and activated.' : 'Request rejected.'));
}
