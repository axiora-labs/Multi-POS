import Link from 'next/link';
import Image from 'next/image';
import type { ReactNode } from 'react';
import { SITE } from '@/lib/site';
import { SiteFooter } from '@/components/site-footer';

export function LegalShell({ title, kicker, children }: { title: string; kicker: string; children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-white">
      <header className="border-b border-line">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-5 py-4 sm:px-8">
          <Link href="/" className="flex items-center gap-2.5"><Image src="/logo.png" alt="Axiora" width={24} height={24} className="h-6 w-6" /><span className="text-[11px] font-semibold tracking-[.2em]">AXIORA</span></Link>
          <Link href="/signup" className="btn-primary btn-sm">Start free trial</Link>
        </div>
      </header>
      <main className="mx-auto max-w-4xl px-5 py-10 sm:px-8 sm:py-14">
        <div className="kicker">{kicker}</div>
        <h1 className="mt-2 text-[34px] font-semibold tracking-[-.05em] sm:text-[44px]">{title}</h1>
        <div className="mt-2 text-[11px] text-muted">Last updated {SITE.lastUpdated} · {SITE.supportEmail}</div>
        <div className="prose-axiora mt-8 space-y-7 text-[13px] leading-relaxed text-ink2">{children}</div>
      </main>
      <SiteFooter />
    </div>
  );
}
