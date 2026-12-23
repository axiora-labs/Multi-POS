import { LegalShell } from '@/components/legal-shell';
import { SITE } from '@/lib/site';

export const metadata = { title: 'Refund Policy · Axiora' };

export default function RefundPage() {
  return <LegalShell kicker="Legal" title="Refund & Cancellation Policy">
    <section><h2 className="text-base font-semibold text-ink">1. Free trial</h2><p className="mt-2">The 3-day trial is free and does not require a card. You can stop using Axiora at any time during the trial without charge.</p></section>
    <section><h2 className="text-base font-semibold text-ink">2. Monthly subscriptions</h2><p className="mt-2">Paid plans are prepaid for the period shown on your invoice. You can cancel before the next renewal. Cancellation stops future charges; it does not automatically refund the current period.</p></section>
    <section><h2 className="text-base font-semibold text-ink">3. Refunds</h2><p className="mt-2">If you were charged in error, or the service was unavailable for a material part of a paid period, contact us within 7 days at <a className="font-semibold text-blue" href={`mailto:${SITE.supportEmail}`}>{SITE.supportEmail}</a>. We will review the account and, where appropriate, issue a refund or service credit to the original payment method where possible.</p></section>
    <section><h2 className="text-base font-semibold text-ink">4. Data after cancellation</h2><p className="mt-2">Export your data before cancellation. We may retain records for a limited period for legal, tax and fraud-prevention reasons, then delete or anonymise them.</p></section>
    <section><h2 className="text-base font-semibold text-ink">5. Contact</h2><p className="mt-2">Billing questions: <a className="font-semibold text-blue" href={`mailto:${SITE.supportEmail}`}>{SITE.supportEmail}</a>.</p></section>
  </LegalShell>;
}
