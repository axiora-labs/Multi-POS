import Link from 'next/link';
import Image from 'next/image';
import { ArrowRight, Check, ShieldCheck, Sparkles } from 'lucide-react';
import { signIn } from '@/app/actions';

export const metadata = { title: 'Sign in · Axiora' };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string; message?: string; next?: string }> }) {
  const sp = await searchParams;
  return (
    <div className="grid min-h-dvh bg-white lg:grid-cols-[1fr_1.04fr]">
      <div className="flex flex-col justify-center px-5 py-10 sm:px-10 lg:px-16">
        <div className="mx-auto w-full max-w-[400px]">
          <Link href="/" className="flex items-center gap-2.5">
            <Image src="/logo.png" alt="Axiora" width={28} height={28} className="h-7 w-7" />
            <span className="text-[12px] font-semibold tracking-[.22em]">AXIORA</span>
          </Link>
          <div className="mt-12">
            <div className="kicker">Welcome back</div>
            <h1 className="mt-2 text-[34px] font-semibold leading-[1.05] tracking-[-.045em]">Sign in to your shop.</h1>
            <p className="mt-2 text-sm leading-relaxed text-muted">Your sales, stock and customers are waiting.</p>
          </div>
          {sp.error ? <div className="mt-5 rounded-[14px] border border-rose/20 bg-rose/[.04] px-4 py-3 text-sm text-rose">{sp.error}</div> : null}
          {sp.message ? <div className="mt-5 rounded-[14px] border border-teal/20 bg-teal/[.06] px-4 py-3 text-sm text-[#248A3D]">{sp.message}</div> : null}
          <form action={signIn} className="mt-7 space-y-4">
            <input type="hidden" name="next" value={sp.next || ''} />
            <div><label className="label" htmlFor="email">Email</label><input className="input" id="email" name="email" type="email" autoComplete="email" placeholder="you@shop.lk" required /></div>
            <div><label className="label" htmlFor="password">Password</label><input className="input" id="password" name="password" type="password" autoComplete="current-password" placeholder="Your password" required /></div>
            <div className="flex items-center justify-between text-[11px]"><span className="text-muted">Keep me signed in on this device</span><Link href="/forgot-password" className="font-semibold text-blue">Forgot password?</Link></div>
            <button className="btn-primary w-full">Sign in <ArrowRight size={15} /></button>
          </form>
          <div className="mt-7 flex items-center justify-between border-t border-line pt-5 text-xs"><span className="text-muted">New to Axiora?</span><Link href="/signup" className="font-semibold text-ink">Create your shop <ArrowRight size={12} className="inline" /></Link></div>
          <div className="mt-8 flex items-center gap-2 text-[10px] text-muted"><ShieldCheck size={13} className="text-[#248A3D]" /> Your data stays private to your business.</div>
        </div>
      </div>

      <div className="relative hidden overflow-hidden bg-soft lg:flex lg:items-center lg:justify-center">
        <div className="absolute -right-28 -top-28 h-[460px] w-[460px] rounded-full bg-[#D6E9FF] blur-3xl" />
        <div className="absolute -bottom-40 -left-20 h-[380px] w-[380px] rounded-full bg-[#E8F8EC] blur-3xl" />
        <div className="relative w-full max-w-[430px] px-8">
          <div className="rounded-[30px] border border-white bg-white/80 p-6 shadow-lift backdrop-blur">
            <div className="flex items-center justify-between">
              <div><div className="text-[10px] font-semibold uppercase tracking-[.12em] text-muted">Today</div><div className="mt-1 text-lg font-semibold tracking-[-.03em]">Your shop, clearly.</div></div>
              <div className="rounded-full bg-blue/[.08] p-2 text-blue"><Sparkles size={18} /></div>
            </div>
            <div className="mt-5 space-y-2.5">
              {['Know what sold today', 'See what needs reordering', 'Collect the credit you are owed'].map((t) => <div key={t} className="flex items-center gap-2.5 rounded-[14px] bg-soft px-3.5 py-3 text-[12px] font-medium"><span className="flex h-5 w-5 items-center justify-center rounded-full bg-white text-[#248A3D] shadow-sm"><Check size={11} /></span>{t}</div>)}
            </div>
            <div className="mt-5 rounded-[18px] bg-ink p-4 text-white">
              <div className="text-[9px] font-semibold uppercase tracking-[.12em] text-white/45">Axiora brief</div>
              <div className="mt-1 text-[13px] font-semibold leading-snug">Three small moves for a better day.</div>
              <div className="mt-2 text-[10px] leading-relaxed text-white/50">Grounded in your real sales, stock and credit. Only when you ask.</div>
            </div>
          </div>
          <div className="mt-6 text-center text-[10px] text-muted">Simple enough for a busy shop. Powerful enough for the numbers.</div>
        </div>
      </div>
    </div>
  );
}
