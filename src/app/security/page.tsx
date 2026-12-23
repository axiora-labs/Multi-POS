import { LegalShell } from '@/components/legal-shell';
import { SITE } from '@/lib/site';

export const metadata = { title: 'Security · Axiora' };

export default function SecurityPage() {
  return <LegalShell kicker="Trust" title="Security & data protection">
    <section><h2 className="text-base font-semibold text-ink">Tenant isolation</h2><p className="mt-2">Every shop is a tenant. Row-level security restricts data to members of that tenant. Store-scoped staff only see their assigned shop. Platform admin access is limited to the <code className="rounded bg-soft px-1">platform_admins</code> table.</p></section>
    <section><h2 className="text-base font-semibold text-ink">Authentication</h2><p className="mt-2">Authentication is handled by Supabase Auth. Passwords are hashed by the provider and sessions use secure cookies. Owners can create, change and revoke team logins from Team.</p></section>
    <section><h2 className="text-base font-semibold text-ink">Encryption and hosting</h2><p className="mt-2">Traffic is served over HTTPS. Data is stored in Supabase Postgres and private object storage, controlled by policies and server-side keys. The service-role key is never sent to the browser.</p></section>
    <section><h2 className="text-base font-semibold text-ink">Audit trail</h2><p className="mt-2">Important writes are recorded with actor, action, target and before/after values. Owners can review the trail in Settings → Audit log.</p></section>
    <section><h2 className="text-base font-semibold text-ink">AI data</h2><p className="mt-2">AI features only run when you trigger them. Requests contain a limited snapshot of your shop data, never another tenant’s data. If no AI key is configured, Axiora uses deterministic local rules.</p></section>
    <section><h2 className="text-base font-semibold text-ink">Report a vulnerability</h2><p className="mt-2">Email <a className="font-semibold text-blue" href={`mailto:${SITE.supportEmail}`}>{SITE.supportEmail}</a> with steps to reproduce. Do not access other customers’ data or disrupt the service. We will acknowledge and investigate.</p></section>
  </LegalShell>;
}
