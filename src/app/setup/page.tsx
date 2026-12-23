import Link from 'next/link';
import Image from 'next/image';
import { redirect } from 'next/navigation';
import { ArrowLeft, ArrowRight, Check, CircleDollarSign, PackagePlus, Store, Truck, UsersRound } from 'lucide-react';
import { getAuthContext } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { setupAddProduct, setupAddCustomer, setupAddSupplier, setupAddEmployee, signOut } from '@/app/actions';
import { Flash } from '@/components/ui';
import { categoryOptionsFor } from '@/lib/templates';
import { industryPreset, mergeSettings } from '@/lib/industry';
import { mergeModuleSettings } from '@/lib/module-settings';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Set up your shop · Axiora' };

export default async function SetupPage({ searchParams }: { searchParams: Promise<{ step?: string; error?: string; message?: string }> }) {
  const sp = await searchParams;
  const ctx = await getAuthContext();
  if (!ctx) redirect('/onboarding');
  if (ctx.role === 'cashier') redirect('/app');
  const preset = industryPreset(ctx.tenant.category);
  const settings = mergeSettings(ctx.tenant.business_settings, ctx.tenant.category);
  const moduleSettings = mergeModuleSettings(ctx.tenant.module_settings);
  const categories = categoryOptionsFor(ctx.tenant.category, settings.custom_categories);
  const steps = [
    { n: 1, title: preset.firstItemTitle.replace(/^Add your first /i, 'Add your first '), hint: preset.firstItemHint },
    { n: 2, title: 'Add a customer', hint: 'Optional' },
    { n: 3, title: preset.modules.suppliers ? 'Add a supplier' : 'Suppliers are off', hint: preset.modules.suppliers ? 'Optional' : 'Not needed for this trade' },
    { n: 4, title: 'Add your team', hint: 'Optional' },
  ];
  const supabase = await createClient();
  const [{ count: products }, { count: customers }, { count: suppliers }, { count: employees }] = await Promise.all([
    supabase.from('products').select('id', { count: 'exact', head: true }).eq('tenant_id', ctx.tenant.id),
    supabase.from('customers').select('id', { count: 'exact', head: true }).eq('tenant_id', ctx.tenant.id),
    supabase.from('suppliers').select('id', { count: 'exact', head: true }).eq('tenant_id', ctx.tenant.id),
    supabase.from('employees').select('id', { count: 'exact', head: true }).eq('tenant_id', ctx.tenant.id),
  ]);
  const counts = [products || 0, customers || 0, suppliers || 0, employees || 0];
  const step = Math.max(1, Math.min(4, Number(sp.step) || 1));
  const done = (n: number) => counts[n - 1] > 0;
  const trialDays = ctx.tenant.trial_ends_at ? Math.max(0, Math.ceil((new Date(ctx.tenant.trial_ends_at).getTime() - Date.now()) / 86400000)) : 0;
  const firstName = ctx.profile?.full_name?.split(' ')[0] || 'there';

  return (
    <div className="min-h-dvh bg-white">
      <header className="border-b border-line px-5 py-4 sm:px-8">
        <div className="mx-auto flex max-w-4xl items-center justify-between"><Link href="/" className="flex items-center gap-2.5"><Image src="/logo.png" alt="Axiora" width={26} height={26} className="h-6 w-6" /><span className="text-[12px] font-semibold tracking-[.22em]">AXIORA</span></Link><div className="flex items-center gap-3 text-[11px] text-muted"><span className="hidden sm:inline">{trialDays} days left in trial</span><form action={signOut}><button className="font-semibold text-muted hover:text-ink">Sign out</button></form></div></div>
      </header>

      <main className="mx-auto max-w-4xl px-5 py-8 sm:px-8 sm:py-12">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div><div className="kicker">Welcome, {firstName}</div><h1 className="mt-1 text-[30px] font-semibold tracking-[-.045em] sm:text-[36px]">Let&apos;s set up your shop.</h1><p className="mt-2 max-w-xl text-sm text-muted">Four small steps for <span className="font-semibold text-ink">{preset.label}</span>. Only the first one is needed to start selling. You can skip the rest and come back later.</p></div>
          <div className="rounded-full bg-soft px-3 py-1.5 text-[10px] font-semibold text-muted">Step {step} of 4</div>
        </div>

        <div className="mt-7 grid gap-3 lg:grid-cols-[.72fr_1.28fr]">
          <aside className="card h-fit p-4 sm:p-5">
            <div className="text-[10px] font-semibold uppercase tracking-[.12em] text-muted">Your setup</div>
            <div className="mt-3 space-y-1.5">{steps.map((s) => <Link key={s.n} href={`/setup?step=${s.n}`} className={`flex items-center gap-3 rounded-[14px] px-3 py-2.5 transition ${step === s.n ? 'bg-soft' : 'hover:bg-soft/60'}`}><span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[9px] font-semibold ${done(s.n) ? 'bg-[#34C759] text-white' : step === s.n ? 'bg-ink text-white' : 'bg-soft text-muted'}`}>{done(s.n) ? <Check size={12} /> : s.n}</span><div className="min-w-0"><div className="text-[11px] font-semibold">{s.title}</div><div className="text-[9px] text-muted">{s.hint}</div></div></Link>)}</div>
            <div className="mt-4 rounded-[12px] bg-soft p-3 text-[10px] leading-relaxed text-muted"><span className="font-semibold text-ink">Personalised for {preset.label}.</span> Catalog labels, units and optional modules can be changed later in Settings.</div>
          </aside>

          <div className="card p-5 sm:p-7">
            <Flash error={sp.error} message={sp.message} />
            {step === 1 ? (
              <div>
                <div className="flex h-11 w-11 items-center justify-center rounded-[14px] bg-soft text-blue"><PackagePlus size={20} /></div>
                <h2 className="mt-4 text-xl font-semibold tracking-[-.03em]">{preset.firstItemTitle}</h2>
                <p className="mt-1 text-sm text-muted">{preset.firstItemHint}</p>
                <form action={setupAddProduct} className="mt-5 grid gap-3 sm:grid-cols-2">
                  <div className="sm:col-span-2"><label className="label">{preset.catalogSingular} name *</label><input name="name" className="input" placeholder={preset.defaultKind === 'service' ? 'Example: Haircut or bridal package' : 'Example: Rice 5kg'} required autoFocus /></div>
                  <div><label className="label">Type</label><select name="kind" className="select" defaultValue={preset.defaultKind}><option value="product">Product</option><option value="service">Service</option><option value="package">Package</option></select></div>
                  <div><label className="label">Category</label><select name="category" className="select">{categories.map((c)=><option key={c} value={c}>{c}</option>)}</select></div>
                  <div><label className="label">Unit</label><select name="unit" className="select" defaultValue={moduleSettings.catalog.default_unit}>{preset.units.map((u)=><option key={u} value={u}>{u}</option>)}</select></div>
                  <div><label className="label">Price you sell at</label><input name="price" type="number" step="0.01" min="0" className="input" placeholder="0.00" /></div>
                  <div><label className="label">Cost price</label><input name="cost_price" type="number" step="0.01" min="0" className="input" placeholder="Optional" /></div>
                  {preset.trackStock ? <><div><label className="label">How many do you have?</label><input name="opening_stock" type="number" step="1" min="0" className="input" defaultValue="0" /></div><div><label className="label">Alert me when stock reaches</label><input name="reorder_level" type="number" min="0" className="input" defaultValue={moduleSettings.catalog.default_reorder_level} /></div></> : <div className="sm:col-span-2"><label className="label">Duration (minutes)</label><input name="duration_minutes" type="number" min="0" className="input" defaultValue="30" /></div>}
                  <div className="sm:col-span-2"><label className="label">Description</label><input name="description" className="input" placeholder="Optional details for the POS" /></div>
                  <input type="hidden" name="track_stock_present" value="1" />
                  <label className="flex items-center gap-2 text-xs font-medium sm:col-span-2"><input type="checkbox" name="track_stock" defaultChecked={preset.trackStock && moduleSettings.catalog.default_track_stock} className="h-4 w-4" /> Track stock for this item</label>
                  <div className="sm:col-span-2 flex flex-col gap-2 sm:flex-row sm:items-center"><button className="btn-primary">Save {preset.catalogSingular.toLowerCase()} <ArrowRight size={14} /></button><a href="/setup?step=2" className="btn-ghost">Skip for now</a></div>
                </form>
              </div>
            ) : null}
            {step === 2 ? (
              <div>
                <div className="flex h-11 w-11 items-center justify-center rounded-[14px] bg-soft text-[#248A3D]"><UsersRound size={20} /></div>
                <h2 className="mt-4 text-xl font-semibold tracking-[-.03em]">Add a customer.</h2>
                <p className="mt-1 text-sm text-muted">Optional. Useful if you sell on credit or want to keep a purchase history.</p>
                <form action={setupAddCustomer} className="mt-5 grid gap-3 sm:grid-cols-2">
                  <div className="sm:col-span-2"><label className="label">Customer name</label><input name="name" className="input" placeholder="Example: Nimal Perera" /></div>
                  <div><label className="label">Mobile number</label><input name="phone" className="input" placeholder="+94 77 123 4567" /></div>
                  <div><label className="label">Credit limit</label><input name="credit_limit" type="number" min="0" step="100" className="input" placeholder="0" /><div className="mt-1 text-[10px] text-muted">Leave 0 if you do not give credit.</div></div>
                  <label className="flex items-center gap-2 text-xs sm:col-span-2"><input type="checkbox" name="consent_whatsapp" className="h-4 w-4" /> This customer is happy to receive WhatsApp messages</label>
                  <div className="sm:col-span-2 flex flex-col gap-2 sm:flex-row"><button className="btn-primary">Save customer <ArrowRight size={14} /></button><a href="/setup?step=3" className="btn-ghost">Skip</a></div>
                </form>
              </div>
            ) : null}
            {step === 3 ? (
              <div>
                <div className="flex h-11 w-11 items-center justify-center rounded-[14px] bg-soft text-amber"><Truck size={20} /></div>
                <h2 className="mt-4 text-xl font-semibold tracking-[-.03em]">{preset.modules.suppliers ? 'Who supplies your stock?' : 'Suppliers are not part of this trade.'}</h2>
                <p className="mt-1 text-sm text-muted">{preset.modules.suppliers ? 'Optional. Add a supplier so reordering and purchase records are easier later.' : 'Service and room businesses usually do not need supplier records. You can turn suppliers on later in Settings → Workspace.'}</p>
                {preset.modules.suppliers ? <form action={setupAddSupplier} className="mt-5 grid gap-3 sm:grid-cols-2">
                  <div className="sm:col-span-2"><label className="label">Supplier name</label><input name="name" className="input" placeholder="Example: Kandy Fresh Produce" /></div>
                  <div><label className="label">Contact person</label><input name="contact_name" className="input" /></div>
                  <div><label className="label">Mobile number</label><input name="phone" className="input" /></div>
                  <div><label className="label">Payment terms (days)</label><input name="payment_terms" type="number" min="0" defaultValue="30" className="input" /></div>
                  <div><label className="label">Delivery takes (days)</label><input name="lead_time_days" type="number" min="0" defaultValue="3" className="input" /></div>
                  <div className="sm:col-span-2 flex flex-col gap-2 sm:flex-row"><button className="btn-primary">Save supplier <ArrowRight size={14} /></button><a href="/setup?step=4" className="btn-ghost">Skip</a></div>
                </form> : <a href="/setup?step=4" className="btn-primary mt-5">Continue without suppliers <ArrowRight size={14} /></a>}
              </div>
            ) : null}
            {step === 4 ? (
              <div>
                <div className="flex h-11 w-11 items-center justify-center rounded-[14px] bg-soft text-blue"><UsersRound size={20} /></div>
                <h2 className="mt-4 text-xl font-semibold tracking-[-.03em]">Who works with you?</h2>
                <p className="mt-1 text-sm text-muted">Optional. Add a cashier or manager now, or do it later from Team.</p>
                <form action={setupAddEmployee} className="mt-5 grid gap-3 sm:grid-cols-2">
                  <div className="sm:col-span-2"><label className="label">Name</label><input name="name" className="input" placeholder="Example: Sanduni Fernando" /></div>
                  <div><label className="label">Role</label><select name="role" className="select"><option value="cashier">Cashier</option><option value="manager">Manager</option><option value="stock">Stock</option></select></div>
                  <div><label className="label">Mobile number</label><input name="phone" className="input" /></div>
                  <div className="sm:col-span-2 flex flex-col gap-2 sm:flex-row"><button className="btn-primary">Save team member <ArrowRight size={14} /></button><a href="/app" className="btn-ghost">Skip</a></div>
                </form>
                <div className="mt-5 rounded-[14px] bg-soft p-3 text-[11px] text-muted">You can change all of this later in Settings. Nothing here locks you in.</div>
              </div>
            ) : null}
            <div className="mt-6 flex items-center justify-between border-t border-line pt-4 text-[10px] text-muted"><span>{counts[0]} product{counts[0] === 1 ? '' : 's'} · {counts[1]} customer{counts[1] === 1 ? '' : 's'} · {counts[2]} supplier{counts[2] === 1 ? '' : 's'}</span><Link href="/app" className="font-semibold text-ink">Go to dashboard <ArrowRight size={12} className="inline" /></Link></div>
          </div>
        </div>
      </main>
    </div>
  );
}
