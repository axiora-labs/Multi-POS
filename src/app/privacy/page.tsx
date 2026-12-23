import { LegalShell } from '@/components/legal-shell';
import { SITE } from '@/lib/site';

export const metadata = { title: 'Privacy Policy · Axiora' };

export default function PrivacyPage() {
  return <LegalShell kicker="Legal" title="Privacy Policy">
    <section><h2 className="text-base font-semibold text-ink">1. Who we are</h2><p className="mt-2">Axiora is business software for Sri Lankan shops. This policy explains what we collect, why and your choices. Contact <a className="font-semibold text-blue" href={`mailto:${SITE.supportEmail}`}>{SITE.supportEmail}</a>.</p></section>
    <section><h2 className="text-base font-semibold text-ink">2. Information we collect</h2><p className="mt-2">We collect the name, email, phone, shop name, trade, district, town and password you provide at signup (passwords are hashed by our auth provider). Inside the product you may add products, customers, suppliers, employees, sales, payments, expenses and notes. That business data belongs to you. We also process essential authentication cookies, device/browser information, IP address, error logs and AI usage counts. We do not use advertising trackers.</p></section>
    <section><h2 className="text-base font-semibold text-ink">3. How we use it</h2><p className="mt-2">To provide the workspace, authenticate you, calculate stock/credit/reports, protect the service, provide support and improve the product. We use aggregated, non-identifying usage to understand what works.</p></section>
    <section><h2 className="text-base font-semibold text-ink">4. Service providers</h2><p className="mt-2">Supabase (auth, Postgres, storage), Vercel (hosting), DeepSeek (AI when a key is configured) and Open-Meteo (weather). They process data on our behalf. AI requests are only made when you press an AI button and contain a limited snapshot of the shop data needed to answer.</p></section>
    <section><h2 className="text-base font-semibold text-ink">5. Cookies</h2><p className="mt-2">Essential cookies keep you signed in and secure. We do not sell personal information or use advertising cookies.</p></section>
    <section><h2 className="text-base font-semibold text-ink">6. Retention and deletion</h2><p className="mt-2">We keep your workspace while the account is active. Contact us to request deletion. Some records may be retained for legal, tax or fraud-prevention reasons. You can export products, customers, sales and credit records from Settings.</p></section>
    <section><h2 className="text-base font-semibold text-ink">7. Your rights</h2><p className="mt-2">You may request access, correction or deletion of personal information, or object to certain processing. Email us; we may verify account ownership. You may also complain to the relevant Sri Lankan data protection authority.</p></section>
    <section><h2 className="text-base font-semibold text-ink">8. Security</h2><p className="mt-2">We use row-level security, HTTPS, access controls and audit logs. No online service is completely secure; report concerns to <a className="font-semibold text-blue" href={`mailto:${SITE.supportEmail}`}>{SITE.supportEmail}</a>.</p></section>
    <section><h2 className="text-base font-semibold text-ink">9. Changes</h2><p className="mt-2">We may update this policy as the product changes. The new version will be published here with a new date.</p></section>
  </LegalShell>;
}
