import Link from 'next/link';
import Image from 'next/image';
import type { ReactNode } from 'react';
import { ArrowLeft, CreditCard, History, LayoutDashboard, Newspaper, Sparkles, Store } from 'lucide-react';
import { signOut } from '@/app/actions';

const nav = [
  { href: '/admin', label: 'Overview', icon: LayoutDashboard },
  { href: '/admin/tenants', label: 'Shops', icon: Store },
  { href: '/admin/billing', label: 'Plan requests', icon: CreditCard },
  { href: '/admin/news', label: 'Newsroom', icon: Newspaper },
  { href: '/admin/ai', label: 'AI operations', icon: Sparkles },
  { href: '/admin/audit', label: 'Audit trail', icon: History },
];

export function AdminShell({ children, email }: { children: ReactNode; email: string }) {
  return (
    <div className="min-h-dvh bg-white">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[220px] flex-col border-r border-line bg-white px-3 py-5 lg:flex">
        <Link href="/admin" className="flex items-center gap-2.5 px-2"><Image src="/logo.png" alt="Axiora" width={24} height={24} className="h-6 w-6" /><span className="text-[11px] font-semibold tracking-[.2em]">AXIORA</span></Link>
        <div className="mt-1 px-2 text-[9px] uppercase tracking-[.16em] text-muted">Platform</div>
        <nav className="mt-6 space-y-1">{nav.map((n) => { const Icon = n.icon; return <Link key={n.href} href={n.href} className="flex items-center gap-3 rounded-[12px] px-3 py-2.5 text-[12px] font-medium text-muted hover:bg-soft hover:text-ink"><Icon size={15} />{n.label}</Link>; })}</nav>
        <div className="mt-auto space-y-2"><Link href="/app" className="flex items-center gap-2 rounded-[12px] px-3 py-2.5 text-[11px] text-muted hover:bg-soft"><ArrowLeft size={13} /> Back to shop</Link><div className="rounded-[12px] bg-soft p-3 text-[10px] text-muted">{email}</div><form action={signOut}><button className="w-full rounded-[12px] px-3 py-2 text-left text-[11px] text-muted hover:bg-soft">Sign out</button></form></div>
      </aside>
      <div className="lg:pl-[220px]">
        <header className="sticky top-0 z-30 border-b border-line bg-white/90 px-4 py-3 backdrop-blur-xl lg:hidden"><div className="flex items-center justify-between"><Link href="/admin" className="flex items-center gap-2"><Image src="/logo.png" alt="" width={22} height={22} className="h-5 w-5" /><span className="text-[11px] font-semibold tracking-[.18em]">AXIORA</span></Link><Link href="/app" className="text-[10px] font-semibold text-muted">Back to shop</Link></div><div className="mt-2 flex gap-1 overflow-x-auto no-scrollbar">{nav.map((n)=><Link key={n.href} href={n.href} className="shrink-0 rounded-full border border-line bg-white px-3 py-1.5 text-[10px] font-semibold text-muted">{n.label}</Link>)}</div></header>
        <main className="mx-auto max-w-[1240px] px-4 py-5 sm:px-6 lg:px-9 lg:py-8">{children}</main>
      </div>
    </div>
  );
}
