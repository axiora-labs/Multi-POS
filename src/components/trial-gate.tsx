import Link from 'next/link';
import Image from 'next/image';
import { ArrowRight, Lock, Mail } from 'lucide-react';
import type { AuthContext } from '@/lib/types';
import { signOut } from '@/app/actions';

export function TrialGate({ ctx }: { ctx: AuthContext }) {
  const support = process.env.NEXT_PUBLIC_SUPPORT_EMAIL || 'hello@axiora.lk';
  const status = ctx.tenant.status === 'trial' ? 'trial' : ctx.tenant.status;
  return (
    <div className="flex min-h-dvh items-center justify-center bg-white px-5 py-12">
      <div className="w-full max-w-lg text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-[18px] bg-soft text-muted"><Lock size={23} /></div>
        <div className="mt-5 text-[10px] font-semibold uppercase tracking-[.14em] text-muted">Axiora · {ctx.tenant.name}</div>
        <h1 className="mt-2 text-[32px] font-semibold leading-tight tracking-[-.05em]">{status === 'trial' ? 'Your trial has ended.' : 'This workspace is paused.'}</h1>
        <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-muted">Your products, sales, customers and credit records are safe. Request a plan to keep using the till, stock, team and AI. Nothing has been deleted.</p>
        <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row"><Link href="/app/billing" className="btn-primary">Choose a plan <ArrowRight size={15} /></Link><a href={`mailto:${support}?subject=${encodeURIComponent(`Axiora activation · ${ctx.tenant.name}`)}`} className="btn-soft"><Mail size={14} /> Contact support</a></div><form action={signOut} className="mt-3"><button className="text-[10px] font-semibold text-muted hover:text-ink">Sign out</button></form>
        <div className="mt-8 flex items-center justify-center gap-2 text-[10px] text-muted"><Image src="/logo.png" alt="" width={16} height={16} className="h-4 w-4" /> Powered by Axiora SMART POS</div>
      </div>
    </div>
  );
}
