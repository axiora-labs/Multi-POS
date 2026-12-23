import { LegalShell } from '@/components/legal-shell';
import { SITE } from '@/lib/site';

export const metadata = { title: 'Terms of Service · Axiora' };

export default function TermsPage() {
  return <LegalShell kicker="Legal" title="Terms of Service">
    <section><h2 className="text-base font-semibold text-ink">1. The service</h2><p className="mt-2">Axiora provides a web-based shop operating system for point of sale, stock, customers, credit, suppliers, team, money records, reports and optional AI assistance. By creating an account you agree to these terms.</p></section>
    <section><h2 className="text-base font-semibold text-ink">2. Accounts</h2><p className="mt-2">Provide accurate shop details and keep your login secure. You are responsible for activity under your account and for people you invite. Do not share owner credentials. Notify us of suspected unauthorized access.</p></section>
    <section><h2 className="text-base font-semibold text-ink">3. Trial and plans</h2><p className="mt-2">New workspaces receive a 3-day trial. Paid plans are activated after Axiora confirms payment. Plan limits for users, shops, products and AI actions are shown in the app. We may change plans and prices with reasonable notice; existing prepaid periods are honoured.</p></section>
    <section><h2 className="text-base font-semibold text-ink">4. Your data</h2><p className="mt-2">You own the business data you enter. You grant us the limited right to host, process and back it up to provide the service. You are responsible for a lawful basis to store customer and employee information and for the accuracy of tax, credit and payroll records.</p></section>
    <section><h2 className="text-base font-semibold text-ink">5. Acceptable use</h2><p className="mt-2">Do not use Axiora to break the law, infringe rights, distribute malware, access another tenant’s data, overload the service or resell access without permission. We may suspend a workspace that creates a security or legal risk.</p></section>
    <section><h2 className="text-base font-semibold text-ink">6. AI assistance</h2><p className="mt-2">AI output is a suggestion, not professional, legal, tax or accounting advice. It can be wrong. You remain responsible for prices, credit, tax filings, payroll and business decisions. AI runs only when you trigger it and is subject to plan limits.</p></section>
    <section><h2 className="text-base font-semibold text-ink">7. Availability and support</h2><p className="mt-2">We aim to keep Axiora available but do not guarantee uninterrupted service. Maintenance, third-party outages and internet failures can affect access. Support: <a className="font-semibold text-blue" href={`mailto:${SITE.supportEmail}`}>{SITE.supportEmail}</a>.</p></section>
    <section><h2 className="text-base font-semibold text-ink">8. Liability</h2><p className="mt-2">To the extent permitted by law, Axiora is not liable for indirect or consequential loss, lost profits, or loss caused by inaccurate data entered by you. Our aggregate liability for a paid plan is limited to the fees paid for the affected subscription period. Nothing excludes liability that cannot be excluded by Sri Lankan law.</p></section>
    <section><h2 className="text-base font-semibold text-ink">9. Termination</h2><p className="mt-2">You may stop using the service at any time. We may suspend or terminate an account for non-payment, security risk or breach of these terms. Request an export before closure.</p></section>
    <section><h2 className="text-base font-semibold text-ink">10. Governing law</h2><p className="mt-2">These terms are governed by the laws of Sri Lanka. Disputes will first be raised with us in good faith.</p></section>
  </LegalShell>;
}
