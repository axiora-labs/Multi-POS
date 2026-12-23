import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { ArrowLeft, Bot, Boxes, CircleDollarSign, Save, ShoppingCart, Truck, UsersRound, Wallet } from 'lucide-react';
import { requireAuth } from '@/lib/auth';
import { updateModuleSettings } from '@/app/actions';
import { mergeModuleSettings } from '@/lib/module-settings';
import { mergeSettings } from '@/lib/industry';
import { Flash, PageHeader, Card } from '@/components/ui';

export const dynamic = 'force-dynamic';

const META: Record<string, { label: string; title: string; description: string; icon: typeof ShoppingCart }> = {
  sell: { label: 'Sell', title: 'Sell settings', description: 'Payment methods, credit rules and stock behaviour at the counter.', icon: ShoppingCart },
  catalog: { label: 'Catalog', title: 'Catalog settings', description: 'Defaults for new products, services and packages.', icon: Boxes },
  customers: { label: 'Customers', title: 'Customer & credit settings', description: 'Default credit terms, reminders and phone rules.', icon: UsersRound },
  team: { label: 'Team', title: 'Team settings', description: 'Leave, overtime, payroll day and attendance rules.', icon: Wallet },
  suppliers: { label: 'Suppliers & purchases', title: 'Supplier settings', description: 'Default terms, lead time and cost behaviour.', icon: Truck },
  money: { label: 'Money', title: 'Money settings', description: 'Expense and income categories and default payment method.', icon: CircleDollarSign },
  ai: { label: 'Ask Axiora', title: 'AI settings', description: 'Language, tone and the context Axiora may use.', icon: Bot },
};
const ORDER = ['sell','catalog','customers','team','suppliers','money','ai'];

export default async function ModuleSettingsPage({ params, searchParams }: { params: Promise<{ module: string }>; searchParams: Promise<{ error?: string; message?: string }> }) {
  const { module: moduleKey } = await params; const sp = await searchParams;
  if (!ORDER.includes(moduleKey)) notFound();
  const ctx = await requireAuth();
  if (ctx.role === 'cashier') redirect('/app');
  const meta = META[moduleKey];
  const Icon = meta.icon;
  const s = mergeModuleSettings((ctx.tenant as any).module_settings);
  const catalog = mergeSettings(ctx.tenant.business_settings, ctx.tenant.category);
  return (
    <div>
      <Link href="/app/settings" className="mb-3 inline-flex items-center gap-1 text-xs font-semibold text-muted"><ArrowLeft size={13} /> Settings</Link>
      <PageHeader kicker={`Module settings · ${meta.label}`} title={meta.title} description={meta.description} actions={<><Link href="/app/get-started" className="btn-soft btn-sm">Setup guide</Link><span className="flex h-9 w-9 items-center justify-center rounded-full bg-soft text-ink"><Icon size={16} /></span></>} />
      <Flash error={sp.error} message={sp.message} />
      <div className="grid gap-3 lg:grid-cols-[.7fr_1.3fr]">
        <Card className="h-fit"><div className="text-[10px] font-semibold uppercase tracking-[.12em] text-muted">Module settings</div><div className="mt-3 space-y-1">{ORDER.map((key) => { const M = META[key]; const I = M.icon; return <Link key={key} href={`/app/settings/${key}`} className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-[11px] font-medium ${key === moduleKey ? 'bg-soft text-ink' : 'text-muted hover:bg-soft'}`}><I size={14} />{M.label}</Link>; })}</div><div className="mt-4 border-t border-line pt-3 text-[10px] leading-relaxed text-muted">Each module has its own defaults and onboarding. Changes here apply to new records immediately.</div></Card>
        <Card>
          <form action={updateModuleSettings} className="grid gap-3 sm:grid-cols-2">
            <input type="hidden" name="module" value={moduleKey} />
            {moduleKey === 'sell' ? <>
              <div className="sm:col-span-2"><div className="label">Payment methods at the till</div><div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{['cash','card','qr','credit'].map((m)=><label key={m} className="flex items-center gap-2 rounded-xl border border-line px-3 py-2.5 text-[11px] font-medium capitalize"><input type="checkbox" name={`method_${m}`} defaultChecked={s.sell.payment_methods.includes(m)} className="h-4 w-4" />{m === 'qr' ? 'LankaQR' : m}</label>)}</div></div>
              <label className="flex items-center gap-2 text-xs sm:col-span-2"><input type="checkbox" name="require_customer_for_credit" defaultChecked={s.sell.require_customer_for_credit} className="h-4 w-4" /> Require a customer for a credit bill</label>
              <label className="flex items-center gap-2 text-xs"><input type="checkbox" name="show_out_of_stock" defaultChecked={s.sell.show_out_of_stock} className="h-4 w-4" /> Show out-of-stock items</label>
              <label className="flex items-center gap-2 text-xs"><input type="checkbox" name="low_stock_alert" defaultChecked={s.sell.low_stock_alert} className="h-4 w-4" /> Low-stock warnings</label>
            </> : null}
            {moduleKey === 'catalog' ? <>
              <div><label className="label">Default unit</label><select name="default_unit" defaultValue={s.catalog.default_unit} className="select">{catalog.unit_options.map((u)=><option key={u} value={u}>{u}</option>)}</select></div>
              <div><label className="label">Default tax rate %</label><input name="default_tax_rate" type="number" min="0" step="0.01" defaultValue={s.catalog.default_tax_rate} className="input" /></div>
              <div><label className="label">Default reorder level</label><input name="default_reorder_level" type="number" min="0" defaultValue={s.catalog.default_reorder_level} className="input" /></div>
              <label className="flex items-center gap-2 self-end text-xs"><input type="checkbox" name="default_track_stock" defaultChecked={s.catalog.default_track_stock} className="h-4 w-4" /> Track stock for new products</label>
            </> : null}
            {moduleKey === 'customers' ? <>
              <div><label className="label">Default credit limit</label><input name="default_credit_limit" type="number" min="0" step="100" defaultValue={s.customers.default_credit_limit} className="input" /></div>
              <div><label className="label">Credit reminder after (days)</label><input name="credit_reminder_days" type="number" min="1" defaultValue={s.customers.credit_reminder_days} className="input" /></div>
              <label className="flex items-center gap-2 self-end text-xs"><input type="checkbox" name="whatsapp_reminders" defaultChecked={s.customers.whatsapp_reminders} className="h-4 w-4" /> Show WhatsApp reminders</label>
              <label className="flex items-center gap-2 text-xs sm:col-span-2"><input type="checkbox" name="require_phone_for_credit" defaultChecked={s.customers.require_phone_for_credit} className="h-4 w-4" /> Require a phone number for credit customers</label>
            </> : null}
            {moduleKey === 'team' ? <>
              <div><label className="label">Default leave days / year</label><input name="default_leave_allowance" type="number" min="0" defaultValue={s.team.default_leave_allowance} className="input" /></div>
              <div><label className="label">Overtime after (hours)</label><input name="overtime_after_hours" type="number" min="0" step="0.5" defaultValue={s.team.overtime_after_hours} className="input" /></div>
              <div><label className="label">Payroll day</label><input name="payroll_day" type="number" min="1" max="28" defaultValue={s.team.payroll_day} className="input" /></div>
              <label className="flex items-center gap-2 self-end text-xs"><input type="checkbox" name="require_clock_in" defaultChecked={s.team.require_clock_in} className="h-4 w-4" /> Track attendance</label>
            </> : null}
            {moduleKey === 'suppliers' ? <>
              <div><label className="label">Default payment terms (days)</label><input name="default_payment_terms" type="number" min="0" defaultValue={s.suppliers.default_payment_terms} className="input" /></div>
              <div><label className="label">Default lead time (days)</label><input name="default_lead_time_days" type="number" min="0" defaultValue={s.suppliers.default_lead_time_days} className="input" /></div>
              <label className="flex items-center gap-2 text-xs sm:col-span-2"><input type="checkbox" name="auto_update_cost" defaultChecked={s.suppliers.auto_update_cost} className="h-4 w-4" /> Update product cost when receiving a purchase</label>
            </> : null}
            {moduleKey === 'money' ? <>
              <div className="sm:col-span-2"><label className="label">Expense categories (comma separated)</label><input name="expense_categories" defaultValue={s.money.expense_categories.join(', ')} className="input" /></div>
              <div className="sm:col-span-2"><label className="label">Other income categories (comma separated)</label><input name="income_categories" defaultValue={s.money.income_categories.join(', ')} className="input" /></div>
              <div><label className="label">Default payment method</label><select name="default_payment_method" defaultValue={s.money.default_payment_method} className="select"><option value="cash">Cash</option><option value="bank">Bank</option><option value="card">Card</option></select></div>
            </> : null}
            {moduleKey === 'ai' ? <>
              <div><label className="label">Answer language</label><select name="language" defaultValue={s.ai.language} className="select"><option value="en">English</option><option value="si">සිංහල</option><option value="ta">தமிழ்</option></select></div>
              <div><label className="label">Tone</label><select name="tone" defaultValue={s.ai.tone} className="select"><option value="concise">Short and direct</option><option value="friendly">Friendly</option><option value="detailed">Detailed</option></select></div>
              <label className="flex items-center gap-2 text-xs"><input type="checkbox" name="include_weather" defaultChecked={s.ai.include_weather} className="h-4 w-4" /> Include weather context</label>
              <label className="flex items-center gap-2 text-xs"><input type="checkbox" name="include_news" defaultChecked={s.ai.include_news} className="h-4 w-4" /> Include business news context</label>
              <div className="sm:col-span-2 rounded-xl bg-soft p-3 text-[10px] leading-relaxed text-muted">Axiora only reads this shop’s data. Language and tone apply to new AI answers; existing cached briefs stay unchanged.</div>
            </> : null}
            <div className="sm:col-span-2"><button className="btn-primary"><Save size={14} /> Save {meta.label} settings</button></div>
          </form>
        </Card>
      </div>
    </div>
  );
}
