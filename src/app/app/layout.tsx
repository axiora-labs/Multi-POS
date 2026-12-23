import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { getAuthContext } from '@/lib/auth';
import { AppShell } from '@/components/app-shell';
import { TrialGate } from '@/components/trial-gate';

export const dynamic = 'force-dynamic';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const ctx = await getAuthContext();
  if (!ctx) redirect('/onboarding');
  const pathname = (await headers()).get('x-pathname') || '';
  const trialEnded = ctx.tenant.status === 'trial' && Boolean(ctx.tenant.trial_ends_at) && new Date(ctx.tenant.trial_ends_at!).getTime() < Date.now();
  const paused = ['paused', 'cancelled', 'past_due'].includes(ctx.tenant.status);
  if ((trialEnded || paused) && !pathname.startsWith('/app/billing')) return <TrialGate ctx={ctx} />;
  return <AppShell ctx={ctx}>{children}</AppShell>;
}
