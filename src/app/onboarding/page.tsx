import Link from 'next/link';
import Image from 'next/image';
import { redirect } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { completeOnboarding } from '@/app/actions';
import { DISTRICTS, VERTICALS } from '@/lib/templates';

export const dynamic = 'force-dynamic';

export default async function OnboardingPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const sp = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');
  const { data: memberships } = await supabase.from('memberships').select('id').eq('user_id', user.id).limit(1);
  if (memberships?.length) redirect('/app');
  return (
    <div className="flex min-h-dvh items-center justify-center bg-paper px-4 py-10">
      <div className="w-full max-w-lg">
        <Link href="/" className="mb-8 flex items-center gap-2.5"><Image src="/logo.png" alt="Axiora" width={28} height={28} className="h-7 w-7" /><span className="text-[12px] font-semibold tracking-[.22em]">AXIORA<span className="text-blue">.</span></span></Link>
        <div className="kicker">One last step</div>
        <h1 className="mt-2 text-3xl font-semibold tracking-[-.04em]">Set up your shop.</h1>
        <p className="mt-2 text-sm text-muted">We will create your workspace and one shop. Then you will add your first real product — no sample data.</p>
        {sp.error ? <div className="mt-4 rounded-xl border border-rose/20 bg-rose/5 px-4 py-3 text-sm text-rose">{sp.error}</div> : null}
        <form action={completeOnboarding} className="card mt-6 space-y-4 p-5">
          <div><label className="label">Business name *</label><input name="business_name" className="input" placeholder="Rasa Grocery" required /></div>
          <div><label className="label">What kind of business?</label><select name="category" className="select" defaultValue="grocery">{VERTICALS.map(v=><option key={v.value} value={v.value}>{v.label}</option>)}</select></div>
          <div><label className="label">Phone</label><input name="phone" className="input" placeholder="+94 77 123 4567" /></div>
          <div><label className="label">District *</label><select name="district" className="select" required defaultValue=""><option value="" disabled>Choose district</option>{DISTRICTS.map((d)=><option key={d} value={d}>{d}</option>)}</select></div>
          <div><label className="label">Town / city</label><input name="city" className="input" placeholder="Example: Peradeniya" /></div>
          <button className="btn-primary w-full">Create my workspace <ArrowRight size={15} /></button>
          <div className="text-center text-[10px] text-muted">Signed in as {user.email}</div>
        </form>
      </div>
    </div>
  );
}
