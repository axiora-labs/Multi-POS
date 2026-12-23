import Link from 'next/link';
import Image from 'next/image';
import type { ReactNode } from 'react';
import { ArrowUpRight, LogOut } from 'lucide-react';
import type { AuthContext } from '@/lib/types';
import { PLAN_META } from '@/lib/plans';
import { SidebarNav, MobileNav } from '@/components/sidebar-nav';
import { MobileMenu } from '@/components/mobile-menu';
import { StoreSwitcher } from '@/components/store-switcher';
import { SidebarToggle } from '@/components/sidebar-toggle';
import { mergeSettings } from '@/lib/industry';
import { OfflineSync } from '@/components/offline-sync';
import { PwaRegister } from '@/components/pwa-register';
import { signOut } from '@/app/actions';
import { Avatar } from '@/components/ui';

export function AppShell({ ctx, children }: { ctx: AuthContext; children: ReactNode }) {
  const plan = PLAN_META[ctx.tenant.plan] || PLAN_META.growth;
  const settings = mergeSettings(ctx.tenant.business_settings, ctx.tenant.category);
  const trialDays = ctx.tenant.trial_ends_at ? Math.max(0, Math.ceil((new Date(ctx.tenant.trial_ends_at).getTime() - Date.now()) / 86400000)) : 0;
  const isTrial = ctx.tenant.status === 'trial';
  const firstName = ctx.profile?.full_name?.split(' ')[0] || 'there';

  return (
    <div className="min-h-dvh bg-white">
      <aside className="app-sidebar fixed inset-y-0 left-0 z-40 hidden w-[236px] flex-col border-r border-line bg-white px-3 py-5 lg:flex">
        <Link href="/app" className="flex items-center gap-2.5 px-2">
          <Image src="/logo.png" alt="Axiora" width={26} height={26} className="h-6 w-6" />
          <span className="text-[12px] font-semibold tracking-[.22em]">AXIORA</span>
        </Link>
        <div className="mt-7 rounded-[16px] bg-soft px-3 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-white text-[11px] font-semibold shadow-sm">{ctx.tenant.name.slice(0, 1)}</div>
            <div className="min-w-0">
              <div className="truncate text-[12px] font-semibold">{ctx.tenant.name}</div>
              <div className="text-[10px] text-muted">{ctx.stores.length === 1 ? 'Main shop' : `${ctx.stores.length} shops`}</div>
            </div>
          </div>
          {ctx.stores.length > 1 ? <StoreSwitcher stores={ctx.stores} activeStoreId={ctx.activeStore.id} /> : null}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto scroll-thin"><SidebarNav role={ctx.role} settings={settings} /></div>
        <div className="mt-2 shrink-0">
          {isTrial && ctx.role === 'owner' ? (
            <Link href="/app/billing" className="flex items-center justify-between rounded-[14px] border border-blue/15 bg-blue/[.05] px-3 py-2.5">
              <div><div className="text-[9px] font-semibold uppercase tracking-[.1em] text-blue">Free trial</div><div className="text-[11px] font-semibold">{trialDays} day{trialDays === 1 ? '' : 's'} left</div></div>
              <ArrowUpRight size={14} className="text-blue" />
            </Link>
          ) : (
            <Link href="/app/billing" className="flex items-center justify-between rounded-[14px] border border-line px-3 py-2.5"><div><div className="text-[9px] text-muted">Plan</div><div className="text-[11px] font-semibold">{plan.name}</div></div><ArrowUpRight size={14} className="text-muted" /></Link>
          )}
          <div className="mt-2 flex items-center justify-between px-1">
            <div className="flex items-center gap-2"><Avatar name={ctx.profile?.full_name || ctx.user.email} size="sm" /><div className="text-[10px] leading-tight"><div className="font-semibold">{firstName}</div><div className="text-muted">Owner</div></div></div>
            <form action={signOut}><button aria-label="Sign out" className="rounded-full p-2 text-muted hover:bg-soft hover:text-ink"><LogOut size={15} /></button></form>
          </div>
        </div>
      </aside>

      <div className="app-main">
        <header className="app-topbar sticky top-0 z-30 border-b border-line/80 bg-white/85 px-4 py-2.5 backdrop-blur-xl sm:px-6 lg:px-9">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <SidebarToggle />
              <Link href="/app" className="flex items-center gap-2 lg:hidden">
                <Image src="/logo.png" alt="" width={24} height={24} className="h-6 w-6" />
                <span className="text-[11px] font-semibold tracking-[.18em]">AXIORA</span>
                <span className="max-w-[110px] truncate text-[10px] font-medium text-muted">{ctx.tenant.name}</span>
              </Link>
              <span className="hidden text-[12px] font-medium text-muted lg:block">{ctx.tenant.name}</span>
              <span className="hidden h-1 w-1 rounded-full bg-[#C7C7CC] lg:block" />
              <span className="hidden text-[12px] text-muted lg:block">{ctx.activeStore.city || 'Sri Lanka'}</span>
            </div>
            <div className="flex items-center gap-2">
              {isTrial ? <span className="hidden rounded-full bg-soft px-3 py-1.5 text-[10px] font-semibold text-muted sm:block">{trialDays} days left</span> : null}
              <Link href="/app/insights" className="hidden items-center gap-1.5 rounded-full bg-ink px-3.5 py-2 text-[11px] font-semibold text-white sm:flex">Ask Axiora <ArrowUpRight size={12} /></Link>
              <Link href="/app/settings" aria-label="Settings"><Avatar name={ctx.profile?.full_name || ctx.user.email} size="sm" /></Link>
              <MobileMenu role={ctx.role} settings={settings} />
            </div>
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1280px] px-4 pb-28 pt-5 sm:px-6 sm:pt-7 lg:px-9 lg:pb-12 lg:pt-8">{children}</main>
      </div>
      <OfflineSync />
      <PwaRegister />
      <MobileNav settings={settings} />
    </div>
  );
}
