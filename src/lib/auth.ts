import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import type { AuthContext, Entitlement, Membership, Profile, Store, Tenant } from '@/lib/types';

export async function getAuthContext(): Promise<AuthContext | null> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const [{ data: profile }, { data: memberships }, { data: admin }] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', user.id).maybeSingle(),
    supabase.from('memberships').select('*').eq('user_id', user.id),
    supabase.from('platform_admins').select('user_id').eq('user_id', user.id).maybeSingle(),
  ]);

  if (!memberships || memberships.length === 0) return null;

  const cookieStore = await cookies();
  const tenantCookie = cookieStore.get('ax_tenant')?.value;
  const storeCookie = cookieStore.get('ax_store')?.value;
  const membership = (memberships.find((m) => m.tenant_id === tenantCookie) || memberships[0]) as Membership;

  const [{ data: tenant }, { data: stores }, { data: entitlements }] = await Promise.all([
    supabase.from('tenants').select('*').eq('id', membership.tenant_id).maybeSingle(),
    supabase.from('stores').select('*').eq('tenant_id', membership.tenant_id).eq('is_active', true).order('created_at'),
    supabase.from('tenant_entitlements').select('feature_key,enabled,limit_value').eq('tenant_id', membership.tenant_id),
  ]);

  if (!tenant || !stores || stores.length === 0) return null;

  // A store-scoped member only sees their assigned outlet.
  const visibleStores = membership.store_id ? stores.filter((s) => s.id === membership.store_id) : stores;
  if (visibleStores.length === 0) return null;

  let activeStore = visibleStores.find((s) => s.id === storeCookie) || visibleStores[0];
  if (membership.store_id && !visibleStores.some((s) => s.id === activeStore.id)) activeStore = visibleStores[0];

  return {
    user: { id: user.id, email: user.email ?? null },
    profile: (profile as Profile) || null,
    membership,
    tenant: tenant as Tenant,
    stores: visibleStores as Store[],
    activeStore: activeStore as Store,
    entitlements: (entitlements || []) as Entitlement[],
    role: membership.role,
    isPlatformAdmin: Boolean(admin),
  };
}

export async function requireAuth(): Promise<AuthContext> {
  const ctx = await getAuthContext();
  if (!ctx) redirect('/login');
  return ctx;
}

export function can(ctx: AuthContext, feature: string) {
  return ctx.entitlements.some((e) => e.feature_key === feature && e.enabled);
}

export function limit(ctx: AuthContext, feature: string) {
  return ctx.entitlements.find((e) => e.feature_key === feature)?.limit_value ?? 0;
}

export function workspaceLocked(ctx: AuthContext) {
  if (['paused','cancelled','past_due'].includes(ctx.tenant.status)) return true;
  return ctx.tenant.status === 'trial' && Boolean(ctx.tenant.trial_ends_at) && new Date(ctx.tenant.trial_ends_at!).getTime() < Date.now();
}

export function isOwnerOrManager(ctx: AuthContext) {
  return ctx.role === 'owner' || ctx.role === 'manager';
}

export async function requireAdmin() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login?next=/admin');
  const { data: admin } = await supabase.from('platform_admins').select('user_id').eq('user_id', user.id).maybeSingle();
  if (!admin) redirect('/app');
  return { user, supabase };
}
