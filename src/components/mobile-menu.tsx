'use client';
import Link from 'next/link';
import { ArrowUpRight, CircleDollarSign, Menu, Newspaper, ScrollText, Settings, Truck, UsersRound, Wallet, Boxes, ClipboardList } from 'lucide-react';
import type { BusinessSettings } from '@/lib/industry';

export function MobileMenu({ role = 'owner', settings }: { role?: string; settings: BusinessSettings }) {
  const links = [
    { href: '/app/inventory', label: settings.catalog_label || 'Inventory', icon: Boxes, module: 'catalog' as const },
    { href: '/app/credit', label: 'Credit book', icon: CircleDollarSign, module: 'credit' as const },
    { href: '/app/employees', label: 'Team', icon: UsersRound, module: 'team' as const },
    { href: '/app/suppliers', label: 'Suppliers', icon: Truck, module: 'suppliers' as const },
    { href: '/app/purchases', label: 'Purchases', icon: ClipboardList, module: 'purchases' as const },
    { href: '/app/money', label: 'Money', icon: Wallet, module: 'money' as const },
    { href: '/app/news', label: 'Business news', icon: Newspaper, module: 'news' as const },
  ];
  const visible = links.filter((l) => settings.modules?.[l.module] !== false && (role !== 'cashier' || ['/app/inventory', '/app/credit'].includes(l.href)));
  return (
    <details className="relative lg:hidden">
      <summary className="flex h-9 w-9 list-none items-center justify-center rounded-full border border-line bg-white text-ink"><Menu size={17} /></summary>
      <div className="absolute right-0 z-50 mt-2 w-60 overflow-hidden rounded-[20px] border border-line bg-white p-1.5 shadow-lift">
        {visible.map((l) => { const Icon = l.icon; return <Link key={l.href} href={l.href} className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm text-ink hover:bg-soft"><Icon size={15} />{l.label}</Link>; })}
        {role !== 'cashier' ? <div className="my-1 h-px bg-line" /> : null}
        {role === 'owner' ? <Link href="/app/audit" className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm text-ink hover:bg-soft"><ScrollText size={15} /> Audit log</Link> : null}
        {role !== 'cashier' ? <><Link href="/app/settings" className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm text-ink hover:bg-soft"><Settings size={15} /> Settings</Link><Link href="/app/billing" className="flex items-center justify-between rounded-xl px-3 py-2.5 text-sm text-ink hover:bg-soft">Trial & plan <ArrowUpRight size={14} className="text-muted" /></Link></> : null}
      </div>
    </details>
  );
}
