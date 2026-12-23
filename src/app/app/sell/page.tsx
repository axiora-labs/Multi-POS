import Link from 'next/link';
import { ArrowRight, Lock } from 'lucide-react';
import { requireAuth, can } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { PosTerminal } from '@/components/pos-terminal';
import { mergeModuleSettings } from '@/lib/module-settings';
import type { Customer, Product } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function SellPage() {
  const ctx = await requireAuth();
  if (!can(ctx, 'pos')) {
    return <div className="card mx-auto max-w-lg p-8 text-center"><div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-paper"><Lock size={20} /></div><h1 className="mt-3 text-xl font-semibold">POS is not enabled</h1><p className="mt-2 text-sm text-muted">Your plan does not include the till. Upgrade to start selling.</p><Link href="/app/billing" className="btn-primary mt-4">See plans <ArrowRight size={14} /></Link></div>;
  }
  const supabase = await createClient();
  const [{ data: products }, { data: stock }, { data: customers }, { data: balances }] = await Promise.all([
    supabase.from('products').select('*').eq('tenant_id', ctx.tenant.id).eq('is_active', true).order('name'),
    supabase.from('stock_levels').select('product_id,quantity').eq('store_id', ctx.activeStore.id),
    supabase.from('customers').select('*').eq('tenant_id', ctx.tenant.id).eq('is_active', true).order('name').limit(200),
    supabase.from('v_credit_balances').select('customer_id,balance').eq('tenant_id', ctx.tenant.id),
  ]);
  const stockMap = new Map((stock || []).map((s: any) => [s.product_id, Number(s.quantity)]));
  const balanceMap = new Map((balances || []).map((b: any) => [b.customer_id, Number(b.balance)]));
  const enriched = (products || []).map((p: any) => ({ ...p, stock: stockMap.get(p.id) || 0 })) as Product[];
  const customerList = (customers || []).map((c: any) => ({ ...c, balance: balanceMap.get(c.id) || 0 })) as Customer[];
  return <PosTerminal products={enriched} customers={customerList} storeId={ctx.activeStore.id} storeName={ctx.activeStore.name} cashierName={ctx.profile?.full_name || 'Cashier'} settings={mergeModuleSettings(ctx.tenant.module_settings).sell} />;
}
