import Link from 'next/link';
import Image from 'next/image';
import { SITE } from '@/lib/site';

export function SiteFooter() {
  return (
    <footer className="border-t border-line bg-white">
      <div className="mx-auto flex max-w-6xl flex-col gap-2 px-5 py-7 text-[11px] text-muted sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <div className="flex items-center gap-2"><Image src="/logo.png" alt="" width={18} height={18} className="h-4 w-4" /> {SITE.shortName} · Sri Lanka</div>
        <div className="flex flex-wrap gap-x-5 gap-y-2"><Link href="/privacy" className="hover:text-ink">Privacy</Link><Link href="/terms" className="hover:text-ink">Terms</Link><Link href="/refund-policy" className="hover:text-ink">Refunds</Link><Link href="/security" className="hover:text-ink">Security</Link><Link href="/contact" className="hover:text-ink">Contact</Link><span>© 2026 {SITE.shortName}</span></div>
      </div>
    </footer>
  );
}
