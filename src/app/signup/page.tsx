import Link from 'next/link';
import Image from 'next/image';
import { ArrowRight, Check, Clock3, ShieldCheck } from 'lucide-react';
import { signUp } from '@/app/actions';
import { DISTRICTS, VERTICALS } from '@/lib/templates';

export const metadata = { title: 'Create your shop · Axiora' };

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const sp = await searchParams;
  return (
    <div className="min-h-dvh bg-white">
      <header className="border-b border-line px-5 py-4 sm:px-8">
        <div className="mx-auto flex max-w-5xl items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5"><Image src="/logo.png" alt="Axiora" width={26} height={26} className="h-6 w-6" /><span className="text-[12px] font-semibold tracking-[.22em]">AXIORA</span></Link>
          <div className="text-xs text-muted">Already have a shop? <Link href="/login" className="font-semibold text-blue">Sign in</Link></div>
        </div>
      </header>
      <main className="mx-auto grid max-w-5xl gap-10 px-5 py-10 sm:px-8 lg:grid-cols-[.85fr_1.15fr] lg:py-16">
        <div className="lg:pt-5">
          <div className="inline-flex items-center gap-2 rounded-full bg-soft px-3 py-1.5 text-[10px] font-semibold text-muted"><Clock3 size={13} /> 3-day free trial</div>
          <h1 className="mt-4 text-[36px] font-semibold leading-[1.02] tracking-[-.05em] sm:text-[46px]">Set up your shop<br />in a few <span className="text-blue">simple steps.</span></h1>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-muted">No technical knowledge needed. We will walk you through adding your first product, your team and your suppliers — one step at a time.</p>
          <div className="mt-7 space-y-3">
            {['Create your account', 'Tell us what you sell', 'Add your first product', 'Start billing'].map((t, i) => <div key={t} className="flex items-center gap-3 text-sm"><span className="flex h-6 w-6 items-center justify-center rounded-full bg-soft text-[10px] font-semibold text-muted">{i + 1}</span>{t}</div>)}
          </div>
          <div className="mt-8 rounded-[18px] bg-soft p-4 text-[11px] leading-relaxed text-muted"><div className="flex items-center gap-2 font-semibold text-ink"><ShieldCheck size={14} className="text-[#248A3D]" /> Your shop starts empty.</div>We do not add fake products or fake customers. Everything in your Axiora is yours.</div>
        </div>

        <div className="card p-5 sm:p-7">
          <div className="kicker">Create your account</div>
          <h2 className="mt-1 text-2xl font-semibold tracking-[-.035em]">Your first step.</h2>
          <p className="mt-1 text-sm text-muted">This takes about two minutes.</p>
          {sp.error ? <div className="mt-4 rounded-[14px] border border-rose/20 bg-rose/[.04] px-4 py-3 text-sm text-rose">{sp.error}</div> : null}
          <form action={signUp} className="mt-6 grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2"><label className="label" htmlFor="business_name">What is your shop called?</label><input className="input" id="business_name" name="business_name" placeholder="Example: Rasa Grocery" required /></div>
            <div><label className="label" htmlFor="full_name">Your name</label><input className="input" id="full_name" name="full_name" placeholder="Nimal Perera" required /></div>
            <div><label className="label" htmlFor="phone">Mobile number</label><input className="input" id="phone" name="phone" placeholder="+94 77 123 4567" /></div>
            <div className="sm:col-span-2"><label className="label" htmlFor="category">What do you sell?</label><select className="select" id="category" name="category" defaultValue="grocery">{VERTICALS.map((v) => <option key={v.value} value={v.value}>{v.label}</option>)}</select><div className="mt-1 text-[10px] text-muted">This personalises your catalog labels, units and optional modules. It does not add products.</div></div>
            <div><label className="label" htmlFor="district">District *</label><select className="select" id="district" name="district" defaultValue="" required><option value="" disabled>Choose district</option>{DISTRICTS.map((d) => <option key={d} value={d}>{d}</option>)}</select></div>
            <div><label className="label" htmlFor="city">Town / city</label><input className="input" id="city" name="city" placeholder="Example: Peradeniya" /></div>
            <div className="sm:col-span-2"><label className="label" htmlFor="email">Email</label><input className="input" id="email" name="email" type="email" autoComplete="email" placeholder="you@shop.lk" required /></div>
            <div className="sm:col-span-2"><label className="label" htmlFor="password">Create a password</label><input className="input" id="password" name="password" type="password" minLength={8} autoComplete="new-password" placeholder="At least 8 characters" required /></div>
            <label className="flex items-start gap-2 text-[10px] leading-relaxed text-muted sm:col-span-2"><input type="checkbox" name="terms" className="mt-0.5 h-4 w-4" required /> I agree to the <a href="/terms" className="font-semibold text-blue">Terms</a>, <a href="/privacy" className="font-semibold text-blue">Privacy Policy</a> and <a href="/refund-policy" className="font-semibold text-blue">Refund Policy</a>.</label>
            <div className="sm:col-span-2"><button className="btn-primary w-full">Create my shop <ArrowRight size={15} /></button></div>
          </form>
          <div className="mt-4 flex items-center justify-center gap-2 text-[10px] text-muted"><Check size={12} className="text-[#248A3D]" /> 3 days free · no card · cancel anytime</div>
        </div>
      </main>
    </div>
  );
}
