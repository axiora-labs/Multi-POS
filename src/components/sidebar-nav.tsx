'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Boxes, CalendarDays, ChefHat, ChevronDown, CircleDollarSign, ClipboardList, LayoutDashboard, Newspaper, ScrollText,
  ListChecks, PieChart, Settings, Tag, ShoppingCart, Sparkles, TrendingUp, Truck, Users, UsersRound, UtensilsCrossed, Wallet,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type { BusinessSettings, ModuleKey } from '@/lib/industry';

type NavItem = { href: string; label: string; icon: typeof LayoutDashboard };
type NavGroup = { key: string; label: string; icon: typeof LayoutDashboard; items: NavItem[] };

function Item({ href, label, icon: Icon, active, child = false }: { href: string; label: string; icon: typeof LayoutDashboard; active: boolean; child?: boolean }) {
  return (
    <Link href={href} className={cn('flex items-center gap-3 rounded-[12px] px-3 py-[9px] text-[13px] font-medium transition', child && 'ml-5 py-[7px] text-[12px]', active ? 'bg-soft text-ink' : 'text-muted hover:bg-soft hover:text-ink')}>
      <Icon size={child ? 15 : 17} strokeWidth={active ? 2 : 1.7} className={active ? 'text-ink' : 'text-[#86868B]'} />
      <span className="truncate">{label}</span>
    </Link>
  );
}

function Group({ group, pathname, defaultOpen }: { group: NavGroup; pathname: string; defaultOpen: boolean }) {
  // Highlight only the most specific matching link (e.g. /app/inventory/labels, not /app/inventory too).
  const best = group.items.map((i) => i.href).filter((h) => pathname === h || pathname.startsWith(h + '/')).sort((a, b) => b.length - a.length)[0];
  const active = Boolean(best);
  const Icon = group.icon;
  return (
    <details open={defaultOpen || active} className="group/nav">
      <summary className={cn('flex cursor-pointer list-none items-center gap-3 rounded-[12px] px-3 py-[9px] text-[13px] font-medium transition hover:bg-soft', active ? 'text-ink' : 'text-muted')}>
        <Icon size={17} strokeWidth={active ? 2 : 1.7} className={active ? 'text-ink' : 'text-[#86868B]'} />
        <span className="flex-1">{group.label}</span>
        <ChevronDown size={13} className="text-muted transition group-open/nav:rotate-180" />
      </summary>
      <div className="mt-1 space-y-0.5">{group.items.map((i) => <Item key={i.href} {...i} active={i.href === best} child />)}</div>
    </details>
  );
}

export function SidebarNav({ role = 'owner', settings }: { role?: string; settings: BusinessSettings }) {
  const pathname = usePathname();
  const canManage = role !== 'cashier';
  const active = (href: string) => href === '/app' ? pathname === '/app' : pathname.startsWith(href);
  const moduleOn = (key: ModuleKey) => settings.modules?.[key] !== false;

  const catalogItems: NavItem[] = [
    { href: '/app/inventory', label: settings.catalog_label || 'Inventory', icon: Boxes },
    ...(moduleOn('batches') ? [{ href: '/app/inventory/expiry', label: 'Expiry & batches', icon: CalendarDays }] : []),
    { href: '/app/inventory/labels', label: 'Barcode labels', icon: Tag },
    ...(canManage && moduleOn('purchases') ? [{ href: '/app/purchases', label: 'Purchases', icon: ClipboardList }] : []),
    ...(canManage && moduleOn('suppliers') ? [{ href: '/app/suppliers', label: 'Suppliers', icon: Truck }] : []),
  ];

  const intelligence: NavItem[] = [
    ...(moduleOn('ai') ? [{ href: '/app/insights', label: 'Ask Axiora', icon: Sparkles }] : []),
    ...(moduleOn('news') ? [{ href: '/app/news', label: 'Business news', icon: Newspaper }] : []),
    ...(canManage ? [{ href: '/app/reports', label: 'Reports', icon: TrendingUp }] : []),
    ...(canManage ? [{ href: '/app/reports/profit', label: 'Profit & breakeven', icon: PieChart }] : []),
  ];

  return (
    <nav className="mt-7 space-y-1">
      <Item href="/app" label="Home" icon={LayoutDashboard} active={active('/app')} />
      <Item href="/app/sell" label="Sell" icon={ShoppingCart} active={active('/app/sell')} />
      <Group group={{ key: 'catalog', label: settings.catalog_label || 'Inventory', icon: Boxes, items: catalogItems }} pathname={pathname} defaultOpen={false} />
      {moduleOn('tables') ? <Group group={{ key: 'tables', label: 'Tables', icon: ChefHat, items: [{ href: '/app/tables', label: 'Floor & orders', icon: UtensilsCrossed }, { href: '/app/kitchen', label: 'Kitchen screen', icon: ChefHat }] }} pathname={pathname} defaultOpen={false} /> : null}
      {moduleOn('appointments') ? <Item href="/app/appointments" label="Appointments" icon={CalendarDays} active={active('/app/appointments')} /> : null}
      <Item href="/app/customers" label="Customers" icon={Users} active={active('/app/customers')} />
      {moduleOn('credit') ? <Item href="/app/credit" label="Credit book" icon={CircleDollarSign} active={active('/app/credit')} /> : null}
      {canManage && moduleOn('team') ? <Item href="/app/employees" label="Team" icon={UsersRound} active={active('/app/employees')} /> : null}
      {canManage && moduleOn('money') ? <Item href="/app/money" label="Money" icon={Wallet} active={active('/app/money')} /> : null}
      {intelligence.length > 1 ? <Group group={{ key: 'intelligence', label: 'Intelligence', icon: Sparkles, items: intelligence }} pathname={pathname} defaultOpen={false} /> : intelligence.map((i) => <Item key={i.href} {...i} active={active(i.href)} />)}
      <div className="my-3 h-px bg-line" />
      {canManage ? <Item href="/app/get-started" label="Setup guide" icon={ListChecks} active={active('/app/get-started')} /> : null}
      {canManage ? <Item href="/app/settings" label="Settings" icon={Settings} active={active('/app/settings')} /> : null}
      {role === 'owner' ? <Item href="/app/audit" label="Audit log" icon={ScrollText} active={active('/app/audit')} /> : null}
    </nav>
  );
}

const mobileItems = [
  { href: '/app', label: 'Home', icon: LayoutDashboard },
  { href: '/app/sell', label: 'Sell', icon: ShoppingCart },
  { href: '/app/inventory', label: 'Catalog', icon: Boxes },
  { href: '/app/customers', label: 'Customers', icon: Users },
  { href: '/app/insights', label: 'AI', icon: Sparkles },
];

export function MobileNav({ settings }: { settings?: BusinessSettings }) {
  const pathname = usePathname();
  return (
    <nav className="app-mobile-nav fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 px-2 pb-[max(env(safe-area-inset-bottom),6px)] pt-1.5 backdrop-blur-xl lg:hidden">
      <div className="mx-auto flex max-w-lg items-center justify-around">
        {mobileItems.filter((i) => i.href !== '/app/insights' || settings?.modules?.ai !== false).map((item) => {
          const active = item.href === '/app' ? pathname === '/app' : pathname.startsWith(item.href);
          const Icon = item.icon;
          return <Link key={item.href} href={item.href} className={cn('flex min-w-14 flex-col items-center gap-1 rounded-xl px-2 py-1.5 text-[9px] font-semibold', active ? 'text-blue' : 'text-muted')}><Icon size={19} strokeWidth={active ? 2.2 : 1.7} />{item.label}</Link>;
        })}
      </div>
    </nav>
  );
}
