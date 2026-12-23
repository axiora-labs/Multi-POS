import { LegalShell } from '@/components/legal-shell';
import { SITE } from '@/lib/site';

export const metadata = { title: 'Contact · Axiora' };

export default function ContactPage() {
  return <LegalShell kicker="Support" title="Talk to us.">
    <section><h2 className="text-base font-semibold text-ink">Product and billing support</h2><p className="mt-2">Email <a className="font-semibold text-blue" href={`mailto:${SITE.supportEmail}`}>{SITE.supportEmail}</a>. Include your shop name and account email so we can help faster.</p>{SITE.supportWhatsApp ? <p className="mt-2">WhatsApp: <a className="font-semibold text-blue" href={`https://wa.me/${SITE.supportWhatsApp.replace(/[^0-9]/g, '')}`}>{SITE.supportWhatsApp}</a></p> : null}</section>
    <section><h2 className="text-base font-semibold text-ink">Sales and plan activation</h2><p className="mt-2">Choose a plan inside Axiora and send a request. We confirm payment and activate the workspace. For guided setup, mention your trade and district.</p></section>
    <section><h2 className="text-base font-semibold text-ink">Security</h2><p className="mt-2">For security reports, use “Security” in the subject. Do not include passwords or full customer data in email.</p></section>
  </LegalShell>;
}
