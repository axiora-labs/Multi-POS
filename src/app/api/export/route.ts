import { can, getAuthContext } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';

function csv(rows: Record<string, unknown>[]) {
  if (!rows.length) return '';
  const headers = Object.keys(rows[0]);
  const escape = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  return [headers.join(','), ...rows.map((r) => headers.map((h) => escape(r[h])).join(','))].join('\n');
}

export async function GET(req: Request) {
  const ctx = await getAuthContext();
  if (!ctx) return new Response('Unauthorized', { status: 401 });
  const type = new URL(req.url).searchParams.get('type') || 'products';
  const supabase = await createClient();
  let rows: Record<string, unknown>[] = [];
  if (type === 'products') {
    const [{ data: products }, { data: stock }] = await Promise.all([
      supabase.from('products').select('*').eq('tenant_id', ctx.tenant.id).order('name'),
      supabase.from('stock_levels').select('product_id,quantity').eq('store_id', ctx.activeStore.id),
    ]);
    const map = new Map((stock || []).map((s: any) => [s.product_id, s.quantity]));
    rows = (products || []).map((p: any) => ({ name: p.name, sku: p.sku, barcode: p.barcode, category: p.category, unit: p.unit, cost: p.cost_price, price: p.price, tax_rate: p.tax_rate, reorder_level: p.reorder_level, stock: map.get(p.id) || 0, active: p.is_active }));
  } else if (type === 'employees') {
    // Pay details: same access rule as the Team page.
    if (ctx.role === 'cashier' || !can(ctx, 'employees')) return new Response('Forbidden', { status: 403 });
    const { data } = await supabase.from('employees').select('name,role,phone,email,joined_at,hourly_rate,monthly_salary,commission_rate,leave_allowance,address,is_active').eq('tenant_id', ctx.tenant.id).order('name');
    // Stop Excel running a cell as a formula; phone numbers like +94 77… are left alone.
    const safe = (v: unknown) => typeof v === 'string' && /^([=@]|[+-](?![\d\s()-]+$))/.test(v) ? `'${v}` : v;
    // Same columns as the import, so an edited export can be imported again.
    rows = (data || []).map(({ is_active, ...e }: any) => ({ ...Object.fromEntries(Object.entries(e).map(([k, v]) => [k, safe(v)])), active: is_active ? 'yes' : 'no' }));
  } else if (type === 'customers') {
    const { data } = await supabase.from('customers').select('name,phone,email,address,credit_limit,loyalty_points,consent_whatsapp,created_at').eq('tenant_id', ctx.tenant.id).order('name');
    rows = (data || []) as any;
  } else if (type === 'credit') {
    const { data } = await supabase.from('v_credit_balances').select('*').eq('tenant_id', ctx.tenant.id).order('balance', { ascending: false });
    rows = (data || []) as any;
  } else {
    const { data } = await supabase.from('sales').select('receipt_no,created_at,customer_id,subtotal,discount,tax,total,paid,due,payment_method,status').eq('tenant_id', ctx.tenant.id).order('created_at', { ascending: false }).limit(5000);
    rows = (data || []) as any;
  }
  // The BOM makes Excel read Sinhala and Tamil names correctly.
  const body = (type === 'employees' ? '\uFEFF' : '') + csv(rows);
  return new Response(body, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="axiora-${type}.csv"` } });
}
