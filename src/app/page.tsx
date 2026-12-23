import Link from 'next/link';
import Image from 'next/image';
import { ArrowRight, BarChart3, Boxes, Check, CircleDollarSign, Clock3, FileText, Newspaper, ScanBarcode, ShieldCheck, Sparkles, Sun, Truck, Users } from 'lucide-react';
import { PLAN_META, PLAN_ORDER } from '@/lib/plans';
import { SITE } from '@/lib/site';
import { VERTICALS } from '@/lib/templates';
import { SiteFooter } from '@/components/site-footer';

const features = [
  { icon: ScanBarcode, title: 'Sell without friction', body: 'Scan a barcode, tap a product and take cash, card, QR or credit. The receipt prints or goes on WhatsApp.' },
  { icon: Boxes, title: 'Know your stock', body: 'See what is low, what has run out and what to reorder. Every sale and purchase updates the same ledger.' },
  { icon: CircleDollarSign, title: 'Keep the naya potha', body: 'Credit limits, balances, due dates and polite WhatsApp reminders — without the paper book.' },
  { icon: Users, title: 'Know your customers', body: 'Phone numbers, purchase history, loyalty and consent in one simple list.' },
  { icon: Truck, title: 'Manage suppliers', body: 'Contacts, terms and purchase records. Receive stock and update your cost in one go.' },
  { icon: Sparkles, title: 'Ask Axiora', body: 'A short daily brief with three things worth doing, grounded in your own shop data. Only when you tap the button.' },
];

export const metadata = { alternates: { canonical: SITE.url } };

export default function Home() {
  return (
    <div className="min-h-dvh bg-white">
      <header className="sticky top-0 z-40 border-b border-line/80 bg-white/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-8">
          <Link href="/" className="flex items-center gap-2.5"><Image src="/logo.png" alt="Axiora" width={28} height={28} className="h-7 w-7" /><span className="text-[12px] font-semibold tracking-[.24em]">AXIORA</span></Link>
          <nav className="hidden items-center gap-7 text-[13px] text-muted sm:flex"><Link href="#features" className="hover:text-ink">Features</Link><Link href="#how" className="hover:text-ink">How it works</Link><Link href="#pricing" className="hover:text-ink">Pricing</Link></nav>
          <div className="flex items-center gap-2"><Link href="/login" className="hidden rounded-full px-4 py-2 text-[13px] font-medium hover:bg-soft sm:block">Sign in</Link><Link href="/signup" className="btn-primary btn-sm">Start free <ArrowRight size={14} /></Link></div>
        </div>
      </header>

      <main>
        <section className="relative overflow-hidden bg-white">
          <div className="pointer-events-none absolute left-1/2 top-[-220px] h-[560px] w-[900px] -translate-x-1/2 rounded-full bg-[#EAF3FF] blur-3xl" />
          <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-5 pb-16 pt-14 sm:px-8 sm:pb-24 sm:pt-20 lg:grid-cols-[1.05fr_.95fr] lg:gap-16 lg:pb-28">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-line bg-white px-3 py-1.5 text-[10px] font-semibold text-muted shadow-sm"><span className="h-1.5 w-1.5 rounded-full bg-[#34C759]" /> Made for Sri Lankan shops</div>
              <h1 className="mt-5 max-w-[620px] text-[46px] font-semibold leading-[.98] tracking-[-.055em] sm:text-[64px]">A calmer way<br />to run your <span className="text-blue">shop.</span></h1>
              <p className="mt-5 max-w-[520px] text-[15px] leading-relaxed text-muted sm:text-base">Sales, stock, credit and your team in one simple app. No training manual. No fake data. Just your shop, clearly organised.</p>
              <div className="mt-7 flex flex-col gap-3 sm:flex-row"><Link href="/signup" className="btn-primary">Start 3-day free trial <ArrowRight size={16} /></Link><Link href="#how" className="btn-soft">See how it works</Link></div>
              <div className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-[11px] text-muted"><span className="inline-flex items-center gap-1.5"><Check size={13} className="text-[#248A3D]" /> No card required</span><span className="inline-flex items-center gap-1.5"><Check size={13} className="text-[#248A3D]" /> Works on your phone</span><span className="inline-flex items-center gap-1.5"><Check size={13} className="text-[#248A3D]" /> Set up in minutes</span></div>
            </div>

            <div className="relative mx-auto w-full max-w-[400px]">
              <div className="relative rounded-[38px] border-[7px] border-[#F2F2F4] bg-white p-2 shadow-lift">
                <div className="overflow-hidden rounded-[28px] border border-line bg-white text-ink">
                  <div className="flex items-center justify-between border-b border-line px-4 py-3"><div><div className="text-[10px] font-semibold">My shop</div><div className="text-[9px] text-muted">Good morning</div></div><div className="flex h-6 w-6 items-center justify-center rounded-full bg-soft text-[9px] font-semibold">N</div></div>
                  <div className="p-3.5">
                    <div className="rounded-[16px] bg-soft p-3"><div className="text-[8px] font-semibold uppercase tracking-[.1em] text-muted">Sales today</div><div className="mt-1 text-[22px] font-semibold tracking-[-.04em]">LKR 0</div><div className="text-[9px] text-muted">Your first bill starts here.</div></div>
                    <div className="mt-2 grid grid-cols-2 gap-2"><div className="rounded-[14px] border border-line p-2.5"><div className="text-[8px] text-muted">Stock</div><div className="mt-1 text-[12px] font-semibold">—</div></div><div className="rounded-[14px] border border-line p-2.5"><div className="text-[8px] text-muted">Credit</div><div className="mt-1 text-[12px] font-semibold">—</div></div></div>
                    <div className="mt-2.5 rounded-[14px] border border-blue/15 bg-blue/[.05] p-3"><div className="flex items-center gap-1.5 text-[9px] font-semibold text-blue"><Sparkles size={10} /> ASK AXIORA</div><div className="mt-1 text-[10px] leading-snug">Add your first product, then I can start helping.</div></div>
                    <div className="mt-3 grid grid-cols-4 gap-1.5 text-center text-[7px] text-muted"><span className="rounded-md bg-soft py-1.5 font-semibold text-blue">Home</span><span>Step 2</span><span>Step 3</span><span>Step 4</span></div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="features" className="mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-24">
          <div className="max-w-2xl"><div className="kicker">Everything in one place</div><h2 className="mt-2 text-[30px] font-semibold leading-tight tracking-[-.045em] sm:text-[40px]">The shop. The numbers. The next step.</h2><p className="mt-3 text-sm leading-relaxed text-muted">Six simple parts that work together. No modules to learn, no dashboards to decode.</p></div>
          <div className="mt-9 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((f) => <div key={f.title} className="card p-6 transition duration-300 hover:-translate-y-1 hover:shadow-lift"><div className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-soft text-ink"><f.icon size={18} strokeWidth={1.7} /></div><h3 className="mt-4 text-sm font-semibold">{f.title}</h3><p className="mt-1.5 text-[13px] leading-relaxed text-muted">{f.body}</p></div>)}
          </div>
        </section>

        <section id="how" className="bg-soft">
          <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-24">
            <div className="grid gap-10 lg:grid-cols-[.9fr_1.1fr] lg:items-center">
              <div><div className="kicker">Built for real life</div><h2 className="mt-2 text-[30px] font-semibold leading-tight tracking-[-.045em] sm:text-[40px]">If you can use WhatsApp, you can use Axiora.</h2><p className="mt-3 max-w-lg text-sm leading-relaxed text-muted">The first screen asks one question. Then the next. We do not throw a blank dashboard at you and call it software.</p><div className="mt-6 space-y-3">{[['1','Tell us your shop','Name, trade and mobile. Two minutes.'],['2','Add your first product','Name, price and how many you have. We handle the rest.'],['3','Start billing','Tap, scan, take payment. Your reports build themselves.']].map(([n,t,b]) => <div key={n} className="flex gap-3 rounded-[18px] bg-white p-4"><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-ink text-[10px] font-semibold text-white">{n}</span><div><div className="text-[12px] font-semibold">{t}</div><div className="mt-0.5 text-[11px] text-muted">{b}</div></div></div>)}</div></div>
              <div className="rounded-[30px] bg-white p-6 shadow-soft sm:p-8"><div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[.1em] text-muted"><Clock3 size={13} /> A shop that starts empty</div><div className="mt-3 text-2xl font-semibold tracking-[-.035em]">No sample products. No fake customers. No confusing filler.</div><p className="mt-3 text-[13px] leading-relaxed text-muted">Your Axiora only contains what you put in it. That means the stock, credit and AI advice are about your shop — not a made-up one.</p><div className="mt-5 grid grid-cols-2 gap-2"><div className="rounded-[14px] bg-soft p-3"><div className="text-[9px] text-muted">Your products</div><div className="mt-1 text-lg font-semibold">0</div><div className="text-[9px] text-muted">Add the first one</div></div><div className="rounded-[14px] bg-soft p-3"><div className="text-[9px] text-muted">Your customers</div><div className="mt-1 text-lg font-semibold">0</div><div className="text-[9px] text-muted">Add when you are ready</div></div></div><div className="mt-4 flex items-center gap-2 text-[10px] text-muted"><ShieldCheck size={13} className="text-[#248A3D]" /> Private to your business. No cross-shop data.</div></div>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-24">
          <div className="grid gap-4 lg:grid-cols-[1.15fr_.85fr]">
            <div className="rounded-[30px] bg-ink p-7 text-white sm:p-10"><div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[.14em] text-white/45"><Sparkles size={13} className="text-[#7AB8FF]" /> The AI brief</div><h2 className="mt-3 max-w-xl text-[30px] font-semibold leading-tight tracking-[-.045em] sm:text-[38px]">Your shop, explained in three small moves.</h2><p className="mt-3 max-w-xl text-sm leading-relaxed text-white/55">Axiora reads your sales, stock, credit and the weather. Then it gives you three things worth doing today — with the numbers and the reason. It never invents a figure and never runs on its own.</p><div className="mt-6 flex flex-wrap gap-2 text-[10px] text-white/50"><span className="rounded-full border border-white/15 px-3 py-1.5">Button-triggered</span><span className="rounded-full border border-white/15 px-3 py-1.5">Grounded in your data</span><span className="rounded-full border border-white/15 px-3 py-1.5">Cached for the day</span></div></div>
            <div className="rounded-[30px] bg-soft p-7 sm:p-8"><div className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-white text-amber shadow-sm"><Sun size={18} /></div><h3 className="mt-4 text-lg font-semibold tracking-[-.03em]">Weather that changes the plan.</h3><p className="mt-2 text-[13px] leading-relaxed text-muted">Rain at 3pm? Axiora suggests moving staff to delivery and protecting stock. Not a widget — a decision.</p><div className="mt-4 rounded-[16px] bg-white p-3 text-[11px] shadow-sm"><div className="font-semibold">Kandy · 3pm</div><div className="mt-1 text-muted">78% rain · 27°C<br />Move two staff to delivery.</div></div></div>
          </div>
        </section>

        <section id="pricing" className="border-t border-line bg-white">
          <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-24">
            <div className="max-w-2xl"><div className="kicker">Simple pricing</div><h2 className="mt-2 text-[30px] font-semibold leading-tight tracking-[-.045em] sm:text-[40px]">Start with a 3-day trial.</h2><p className="mt-3 text-sm text-muted">No card. Upgrade when the shop needs more. Cancel anytime.</p></div>
            <div className="mt-8 grid gap-3 lg:grid-cols-3">
              {PLAN_ORDER.map((code) => { const p = PLAN_META[code]; const featured = code === 'growth'; return <div key={code} className={`card p-6 ${featured ? 'border-ink' : ''}`}><div className="flex items-center justify-between"><div className="text-[10px] font-semibold uppercase tracking-[.12em] text-muted">{p.name}</div>{featured ? <span className="pill border-ink bg-ink text-white">Most popular</span> : null}</div><div className="mt-3 text-[28px] font-semibold tracking-[-.045em]">LKR {p.price.toLocaleString()}<span className="text-xs font-normal text-muted"> /mo</span></div><p className="mt-2 min-h-[42px] text-[13px] leading-relaxed text-muted">{p.blurb}</p><div className="my-4 h-px bg-line" /><div className="space-y-2">{p.features.map((f) => <div key={f} className="flex items-start gap-2 text-[12px] text-ink2"><Check size={14} className="mt-0.5 shrink-0 text-[#248A3D]" />{f}</div>)}</div><div className="mt-4 text-[10px] text-muted">{p.limits}</div><Link href="/signup" className={`mt-5 flex w-full items-center justify-center rounded-full px-4 py-3 text-sm font-semibold ${featured ? 'bg-ink text-white' : 'border border-line bg-white text-ink hover:bg-soft'}`}>Start free trial</Link></div>; })}
            </div>
            <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-[11px] text-muted"><span className="inline-flex items-center gap-1.5"><ShieldCheck size={13} /> Private workspace</span><span className="inline-flex items-center gap-1.5"><BarChart3 size={13} /> Real reports</span><span className="inline-flex items-center gap-1.5"><FileText size={13} /> VAT-ready invoices</span><span className="inline-flex items-center gap-1.5"><Newspaper size={13} /> Business news</span></div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 pb-16 sm:px-8 sm:pb-24"><div className="rounded-[30px] bg-soft p-7 sm:p-10"><div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between"><div><div className="kicker">For your trade</div><h2 className="mt-2 max-w-xl text-[28px] font-semibold leading-tight tracking-[-.04em] sm:text-[36px]">One app. The words change with your shop.</h2><p className="mt-2 max-w-lg text-sm text-muted">Grocery, restaurant, pharmacy, bookshop, hardware, hotel and more. The labels fit; the data is always yours.</p><div className="mt-4 flex flex-wrap gap-1.5">{VERTICALS.slice(0, 8).map((v) => <span key={v.value} className="rounded-full border border-line bg-white px-3 py-1.5 text-[10px] font-medium text-muted">{v.label}</span>)}</div></div><Link href="/signup" className="btn-primary shrink-0">Create your shop <ArrowRight size={15} /></Link></div></div></section>
      </main>

      <SiteFooter />
    </div>
  );
}
