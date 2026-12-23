import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowRight, Bot, Boxes, Building2, CircleDollarSign, Download, MapPin, ShieldCheck, ShoppingCart, Truck, Users, UsersRound, Wallet } from 'lucide-react';
import { requireAuth, can } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { updateBusiness, updateStoreLocation, updateReceiptSettings, uploadLogo, addStore, updateWorkspace, resetWorkspaceDefaults } from '@/app/actions';
import { DISTRICTS, VERTICALS } from '@/lib/templates';
import { mergeSettings, type ModuleKey } from '@/lib/industry';
import { fmtDate } from '@/lib/utils';
import { Badge, Flash, PageHeader, Card } from '@/components/ui';

export const dynamic = 'force-dynamic';

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ error?: string; message?: string; addstore?: string }> }) {
  const sp = await searchParams;
  const ctx = await requireAuth();
  if (ctx.role === 'cashier') redirect('/app');
  const settings = mergeSettings(ctx.tenant.business_settings, ctx.tenant.category);
  const supabase = await createClient();
  const { data: members } = await supabase.from('memberships').select('role,user_id,created_at,profile:profiles(full_name,email)').eq('tenant_id', ctx.tenant.id);
  const trialDays = ctx.tenant.trial_ends_at ? Math.max(0, Math.ceil((new Date(ctx.tenant.trial_ends_at).getTime() - Date.now()) / 86400000)) : 0;
  return (
    <div>
      <PageHeader kicker="Your workspace" title="Settings" description="Your shop details, your team and your data." />
      <Flash error={sp.error} message={sp.message} />
      <Card className="mb-3 p-0">
        <div className="flex flex-col gap-2 border-b border-line px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"><div><div className="text-[10px] font-semibold uppercase tracking-[.12em] text-muted">Module settings</div><div className="text-[11px] text-muted">Each part of the shop has its own defaults and setup guide.</div></div><Link href="/app/get-started" className="text-[10px] font-semibold text-blue">Open setup guide <ArrowRight size={12} className="inline" /></Link></div>
        <div className="grid gap-2 p-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { href: '/app/settings/sell', label: 'Sell', body: 'Payments & credit', icon: ShoppingCart },
            { href: '/app/settings/catalog', label: 'Catalog', body: 'Units, tax & stock', icon: Boxes },
            { href: '/app/settings/customers', label: 'Customers', body: 'Credit & reminders', icon: UsersRound },
            { href: '/app/settings/team', label: 'Team', body: 'Leave & payroll', icon: Wallet },
            { href: '/app/settings/suppliers', label: 'Suppliers', body: 'Terms & cost', icon: Truck },
            { href: '/app/settings/money', label: 'Money', body: 'Expense categories', icon: CircleDollarSign },
            { href: '/app/settings/ai', label: 'Ask Axiora', body: 'Language & context', icon: Bot },
            { href: '/app/get-started', label: 'Setup guide', body: 'Next best action', icon: ShieldCheck },
          ].map((m) => <Link key={m.href} href={m.href} className="flex items-center gap-2.5 rounded-[14px] border border-line px-3 py-3 transition hover:bg-soft"><span className="rounded-[10px] bg-soft p-2 text-ink"><m.icon size={14} /></span><span><span className="block text-[11px] font-semibold">{m.label}</span><span className="block text-[9px] text-muted">{m.body}</span></span></Link>)}
        </div>
      </Card>
      <div className="grid gap-3 lg:grid-cols-[1.1fr_.9fr]">
        <Card>
          <div className="flex items-center gap-2 text-sm font-semibold"><Building2 size={16} className="text-blue" /> Shop details</div>
          <p className="mt-1 text-[11px] text-muted">This is the name and number your customers see on receipts.</p>
          <form action={updateBusiness} className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2"><label className="label">Shop name</label><input name="name" defaultValue={ctx.tenant.name} className="input" required /></div>
            <div><label className="label">Mobile number</label><input name="phone" defaultValue={ctx.tenant.phone || ''} className="input" /></div>
            <div><label className="label">What do you sell?</label><select name="category" defaultValue={ctx.tenant.category} className="select">{VERTICALS.map((v) => <option key={v.value} value={v.value}>{v.label}</option>)}</select></div>
            <div className="sm:col-span-2"><label className="label">Address</label><input name="address" defaultValue={ctx.tenant.address || ''} className="input" /></div>
            <div className="sm:col-span-2"><button className="btn-primary">Save changes</button></div>
          </form>
        </Card>
        <div className="space-y-3">
          <Card>
            <div className="flex items-center gap-2 text-sm font-semibold"><ShieldCheck size={16} className="text-[#248A3D]" /> Your plan</div>
            <div className="mt-3 flex items-center justify-between"><div><div className="text-xl font-semibold capitalize">{ctx.tenant.plan}</div><div className="text-[11px] text-muted">{ctx.tenant.status === 'trial' ? `${trialDays} days left in your free trial` : `Renews ${ctx.tenant.trial_ends_at ? fmtDate(ctx.tenant.trial_ends_at) : '—'}`}</div></div><Badge tone={ctx.tenant.status === 'trial' ? 'amber' : 'teal'}>{ctx.tenant.status}</Badge></div>
            <Link href="/app/billing" className="btn-soft btn-sm mt-4">View plans <ArrowRight size={13} /></Link>
          </Card>
          <Card>
            <div className="flex items-center gap-2 text-sm font-semibold"><MapPin size={16} className="text-muted" /> Shop location</div>
            <p className="mt-1 text-[11px] text-muted">Used for weather, delivery advice and your dashboard. We never guess it.</p>
            <form action={updateStoreLocation} className="mt-3 grid gap-3 sm:grid-cols-2">
              <div><label className="label">District *</label><select name="district" className="select" defaultValue={ctx.activeStore.district || ''} required><option value="" disabled>Choose district</option>{DISTRICTS.map((d)=><option key={d} value={d}>{d}</option>)}</select></div>
              <div><label className="label">Town / city</label><input name="city" className="input" defaultValue={ctx.activeStore.city || ''} /></div>
              <div><label className="label">Phone</label><input name="phone" className="input" defaultValue={ctx.activeStore.phone || ''} /></div>
              <div><label className="label">Address</label><input name="address" className="input" defaultValue={ctx.activeStore.address || ''} /></div>
              <div className="sm:col-span-2"><button className="btn-primary btn-sm">Save location</button></div>
            </form>
          </Card>
        </div>
      </div>

      <Card className="mt-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div><div className="flex items-center gap-2 text-sm font-semibold">Workspace personalisation</div><p className="mt-1 text-[11px] text-muted">Change the words, units and modules for your trade. A salon should feel like a salon, not a grocery shop.</p></div>
          <form action={resetWorkspaceDefaults}><button className="btn-ghost btn-sm">Restore trade defaults</button></form>
        </div>
        <form action={updateWorkspace} className="mt-4 space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className="label">Catalog name</label><input name="catalog_label" className="input" defaultValue={settings.catalog_label} placeholder="Menu, Inventory, Services…" /></div>
            <div><label className="label">Single item label</label><input name="catalog_singular" className="input" defaultValue={settings.catalog_singular} placeholder="Product, Service, Room…" /></div>
            <div className="sm:col-span-2"><label className="label">Units / measures (comma separated)</label><input name="unit_options" className="input" defaultValue={settings.unit_options.join(', ')} /><div className="mt-1 text-[10px] text-muted">Examples: pcs, kg, metre, night, session, package. These appear in the catalog and POS.</div></div>
            <div className="sm:col-span-2"><label className="label">Your own categories (comma separated)</label><input name="custom_categories" className="input" defaultValue={settings.custom_categories.join(', ')} placeholder="Bridal, Colour, Treatments…" /></div>
          </div>
          <div>
            <div className="label">Modules in your sidebar</div>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {([['catalog','Catalog'],['suppliers','Suppliers'],['purchases','Purchases'],['team','Team'],['credit','Credit book'],['money','Money'],['ai','Ask Axiora'],['news','Business news'],['batches','Expiry & batches'],['appointments','Appointments'],['tables','Tables & kitchen']] as [ModuleKey,string][]).map(([key,label])=><label key={key} className="flex items-center gap-2 rounded-[12px] border border-line px-3 py-2.5 text-[11px] font-medium"><input type="checkbox" name={`module_${key}`} defaultChecked={settings.modules[key]} className="h-4 w-4" /> {label}</label>)}
            </div>
            <div className="mt-1 text-[10px] text-muted">Turning a module off hides it but keeps its data. Turn it back on anytime.</div>
          </div>
          <div><button className="btn-primary btn-sm">Save personalisation</button></div>
        </form>
      </Card>

      <Card className="mt-3">
        <div className="flex items-center gap-2 text-sm font-semibold">Shop logo</div>
        <p className="mt-1 text-[11px] text-muted">PNG, JPG or WebP up to 2 MB. It appears on receipts when “Show logo” is on.</p>
        <div className="mt-3 flex flex-wrap items-center gap-4">
          {ctx.tenant.logo_url ? <img src={ctx.tenant.logo_url} alt="Shop logo" className="h-14 w-14 rounded-[14px] border border-line object-contain p-1" /> : <div className="flex h-14 w-14 items-center justify-center rounded-[14px] bg-soft text-[10px] text-muted">No logo</div>}
          <form action={uploadLogo} className="flex flex-wrap items-center gap-2"><input name="logo" type="file" accept="image/png,image/jpeg,image/webp" className="text-[11px] text-muted file:mr-3 file:rounded-full file:border-0 file:bg-ink file:px-3 file:py-2 file:text-[11px] file:font-semibold file:text-white" /><button className="btn-soft btn-sm">Upload logo</button></form>
        </div>
      </Card>

      <Card className="mt-3">
        <div className="flex items-center gap-2 text-sm font-semibold">Bill & receipt design</div>
        <p className="mt-1 text-[11px] text-muted">Make the receipt look like your shop. “Powered by Axiora SMART POS” always stays at the bottom.</p>
        <form action={updateReceiptSettings} className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2"><label className="label">Receipt header</label><input name="header" className="input" placeholder="Example: Fresh food, fair prices" defaultValue={(ctx.tenant as any).receipt_settings?.header || ''} /></div>
          <div className="sm:col-span-2"><label className="label">Footer note</label><input name="footer" className="input" placeholder="Example: Thank you. Please come again." defaultValue={(ctx.tenant as any).receipt_settings?.footer || ''} /></div>
          <div><label className="label">Accent colour</label><input name="accent" type="color" className="input h-11 p-1" defaultValue={(ctx.tenant as any).receipt_settings?.accent || '#1D1D1F'} /></div>
          <div><label className="label">Paper width</label><select name="paper" className="select" defaultValue={(ctx.tenant as any).receipt_settings?.paper || '80mm'}><option value="80mm">80 mm</option><option value="58mm">58 mm</option></select></div>
          <div><label className="label">VAT number</label><input name="tax_number" className="input" defaultValue={(ctx.tenant as any).tax_number || ''} /></div>
          <div><label className="label">Tax mode</label><select name="tax_mode" className="select" defaultValue={(ctx.tenant as any).tax_mode || 'exclusive'}><option value="exclusive">Prices exclude tax</option><option value="inclusive">Prices include tax</option></select></div>
          <div><label className="label">Default tax rate %</label><input name="default_tax_rate" type="number" min="0" step="0.01" className="input" defaultValue={(ctx.tenant as any).default_tax_rate || 0} /></div>
          <div className="flex flex-wrap items-center gap-4 text-[11px] text-muted sm:col-span-2 lg:col-span-4"><label className="flex items-center gap-2"><input type="checkbox" name="show_logo" defaultChecked={(ctx.tenant as any).receipt_settings?.show_logo !== false} /> Show logo</label><label className="flex items-center gap-2"><input type="checkbox" name="show_customer" defaultChecked={(ctx.tenant as any).receipt_settings?.show_customer !== false} /> Show customer</label><label className="flex items-center gap-2"><input type="checkbox" name="show_tax" defaultChecked={(ctx.tenant as any).receipt_settings?.show_tax !== false} /> Show tax</label><label className="flex items-center gap-2"><input type="checkbox" name="show_address" defaultChecked={(ctx.tenant as any).receipt_settings?.show_address !== false} /> Show address</label></div>
          <div className="sm:col-span-2 lg:col-span-4"><button className="btn-primary btn-sm">Save bill design</button></div>
        </form>
      </Card>

      {can(ctx, 'multi_store') ? (
        <Card className="mt-3 p-0">
          <div className="flex items-center justify-between border-b border-line px-4 py-3.5"><div className="flex items-center gap-2 text-sm font-semibold"><MapPin size={15} className="text-blue" /> Shops</div><span className="text-[10px] text-muted">{ctx.stores.length} / {ctx.entitlements.find((e)=>e.feature_key==='max_stores')?.limit_value || 3}</span></div>
          <div className="divide-y divide-line">{ctx.stores.map((s)=><div key={s.id} className="flex items-center justify-between px-4 py-3"><div><div className="text-[12px] font-semibold">{s.name}</div><div className="text-[10px] text-muted">{s.city || 'No town'}, {s.district || 'No district'}</div></div>{s.id === ctx.activeStore.id ? <Badge tone="teal">Active</Badge> : null}</div>)}</div>
          <details open={sp.addstore === '1'} className="border-t border-line scroll-mt-24"><summary className="cursor-pointer list-none px-4 py-3 text-[11px] font-semibold text-blue">Add another shop</summary><form action={addStore} className="grid gap-2 border-t border-line p-4 sm:grid-cols-2"><div className="sm:col-span-2"><label className="label">Shop name</label><input name="name" className="input" required /></div><div><label className="label">Town / city</label><input name="city" className="input" /></div><div><label className="label">District</label><select name="district" className="select">{DISTRICTS.map((d)=><option key={d} value={d}>{d}</option>)}</select></div><div className="sm:col-span-2"><label className="label">Address</label><input name="address" className="input" /></div><div><label className="label">Phone</label><input name="phone" className="input" /></div><div><label className="label">Code</label><input name="code" className="input" /></div><div className="sm:col-span-2"><button className="btn-primary btn-sm">Add shop</button></div></form></details>
        </Card>
      ) : null}

      <div className="mt-3 grid gap-3 lg:grid-cols-2">
        <Card className="p-0">
          <div className="flex items-center justify-between border-b border-line px-4 py-3.5"><div className="flex items-center gap-2 text-sm font-semibold"><Users size={15} className="text-blue" /> Team</div><span className="text-[10px] text-muted">{(members || []).length} member{(members || []).length === 1 ? '' : 's'}</span></div>
          <div className="divide-y divide-line">{(members || []).map((m: any) => { const p = Array.isArray(m.profile) ? m.profile[0] : m.profile; return <div key={m.user_id} className="flex items-center justify-between gap-3 px-4 py-3"><div><div className="text-[12px] font-semibold">{p?.full_name || 'Team member'}</div><div className="text-[10px] text-muted">{p?.email || '—'}</div></div><Badge tone={m.role === 'owner' ? 'blue' : 'default'}>{m.role}</Badge></div>; })}</div>
          <Link href="/app/employees" className="flex items-center justify-between border-t border-line px-4 py-3 text-[11px] font-semibold">Manage team <ArrowRight size={13} /></Link>
        </Card>
        <Card>
          <div className="text-sm font-semibold">Your data</div>
          <p className="mt-1 text-[11px] text-muted">Download a copy whenever you need it. Your data belongs to you.</p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">{[['products', 'Products'], ['customers', 'Customers'], ['sales', 'Sales'], ['credit', 'Credit book']].map(([type, label]) => <Link key={type} href={`/api/export?type=${type}`} className="flex items-center justify-between rounded-[14px] border border-line px-3 py-3 text-[11px] font-semibold hover:bg-soft"><span>{label}</span><Download size={14} className="text-muted" /></Link>)}</div>
          <div className="mt-3 rounded-[14px] bg-soft p-3 text-[10px] leading-relaxed text-muted">Axiora never adds sample products or fake customers to your workspace.</div>
        </Card>
      </div>
    </div>
  );
}
