import type { AuthContext } from '@/lib/types';
import { mergeSettings, industryPreset, type ModuleKey } from '@/lib/industry';

export interface OnboardingStep { label: string; done: boolean; href: string; cta: string }
export interface ModuleOnboarding {
  key: string;
  label: string;
  description: string;
  href: string;
  settingsHref: string;
  module: ModuleKey | 'workspace';
  steps: OnboardingStep[];
}

export async function getModuleOnboarding(ctx: AuthContext, supabase: any): Promise<ModuleOnboarding[]> {
  const business = mergeSettings(ctx.tenant.business_settings, ctx.tenant.category);
  const preset = industryPreset(ctx.tenant.category);
  const tenantId = ctx.tenant.id;
  const storeId = ctx.activeStore.id;
  const count = async (table: string, build?: (q: any) => any) => {
    let q = supabase.from(table).select('id', { count: 'exact', head: true }).eq('tenant_id', tenantId);
    if (build) q = build(q);
    const { count: n } = await q;
    return n || 0;
  };
  const [products, customers, sales, employees, shifts, payroll, suppliers, purchases, expenses, incomes, briefs, messages, credit, stock] = await Promise.all([
    count('products', (q: any) => q.eq('is_active', true)),
    count('customers', (q: any) => q.eq('is_active', true)),
    count('sales', (q: any) => q.eq('status', 'completed')),
    count('employees', (q: any) => q.eq('is_active', true)),
    count('shifts'),
    count('payroll_runs'),
    count('suppliers', (q: any) => q.eq('is_active', true)),
    count('purchases'),
    count('expenses'),
    count('other_incomes'),
    count('ai_briefs', (q: any) => q.eq('store_id', storeId)),
    count('ai_messages', (q: any) => q.eq('store_id', storeId)),
    count('credit_entries'),
    count('stock_levels', (q: any) => q.eq('store_id', storeId)),
  ]);
  const mods = business.modules;
  const all: ModuleOnboarding[] = [
    {
      key: 'workspace', label: 'Workspace', description: 'Name, location, logo and the words your shop uses.', href: '/app/settings', settingsHref: '/app/settings', module: 'workspace',
      steps: [
        { label: 'Shop name and phone', done: Boolean(ctx.tenant.name && ctx.tenant.phone), href: '/app/settings', cta: 'Edit shop details' },
        { label: 'District and town', done: Boolean(ctx.activeStore.district && ctx.activeStore.city), href: '/app/settings', cta: 'Set location' },
        { label: 'Logo or receipt header', done: Boolean(ctx.tenant.logo_url || (ctx.tenant as any).receipt_settings?.header), href: '/app/settings', cta: 'Add branding' },
      ],
    },
    {
      key: 'sell', label: 'Sell', description: 'The till, payment methods and receipts.', href: '/app/sell', settingsHref: '/app/settings/sell', module: 'catalog',
      steps: [
        { label: 'Add something you sell', done: products > 0, href: `/app/inventory?add=1#add-product`, cta: 'Add first item' },
        { label: 'Choose payment methods', done: Boolean((ctx.tenant as any).module_settings?.sell), href: '/app/settings/sell', cta: 'Sell settings' },
        { label: 'Ring the first bill', done: sales > 0, href: '/app/sell', cta: 'Open the till' },
      ],
    },
    {
      key: 'catalog', label: business.catalog_label, description: 'Products, services, packages, units and stock.', href: '/app/inventory', settingsHref: '/app/settings/catalog', module: 'catalog',
      steps: [
        { label: 'Add the first item', done: products > 0, href: '/app/inventory?add=1#add-product', cta: 'Add item' },
        { label: 'Set units and tax defaults', done: Boolean((ctx.tenant as any).module_settings?.catalog), href: '/app/settings/catalog', cta: 'Catalog settings' },
        { label: 'Record opening stock', done: !preset.trackStock || stock > 0 || products === 0, href: '/app/inventory', cta: 'Check stock' },
      ],
    },
    {
      key: 'customers', label: 'Customers & credit', description: 'Customer records, naya potha and reminders.', href: '/app/customers', settingsHref: '/app/settings/customers', module: 'credit',
      steps: [
        { label: 'Add a customer', done: customers > 0, href: '/app/customers?add=1#add-customer', cta: 'Add customer' },
        { label: 'Add a credit limit', done: customers > 0, href: '/app/settings/customers', cta: 'Credit settings' },
        { label: 'Record a credit payment', done: credit > 0, href: '/app/credit', cta: 'Open credit book' },
      ],
    },
    {
      key: 'team', label: 'Team', description: 'People, attendance, leave and payroll.', href: '/app/employees', settingsHref: '/app/settings/team', module: 'team',
      steps: [
        { label: 'Add a team member', done: employees > 0, href: '/app/employees?add=1#add-employee', cta: 'Add employee' },
        { label: 'Clock in or out', done: shifts > 0, href: '/app/employees', cta: 'Open team' },
        { label: 'Prepare payroll', done: payroll > 0, href: '/app/employees/payroll', cta: 'Open payroll' },
      ],
    },
    {
      key: 'suppliers', label: 'Suppliers & purchases', description: 'Suppliers, purchase records and payables.', href: '/app/suppliers', settingsHref: '/app/settings/suppliers', module: 'suppliers',
      steps: [
        { label: 'Add a supplier', done: suppliers > 0, href: '/app/suppliers?add=1#add-supplier', cta: 'Add supplier' },
        { label: 'Record a purchase', done: purchases > 0, href: '/app/purchases?add=1#new-purchase', cta: 'New purchase' },
      ],
    },
    {
      key: 'money', label: 'Money', description: 'Expenses, other income, payment mix and bills.', href: '/app/money', settingsHref: '/app/settings/money', module: 'money',
      steps: [
        { label: 'Record an expense', done: expenses > 0, href: '/app/money#add-expense', cta: 'Add expense' },
        { label: 'Record other income', done: incomes > 0, href: '/app/money#add-income', cta: 'Add income' },
        { label: 'Review categories', done: Boolean((ctx.tenant as any).module_settings?.money), href: '/app/settings/money', cta: 'Money settings' },
      ],
    },
    {
      key: 'ai', label: 'Ask Axiora', description: 'Grounded briefs, questions and local context.', href: '/app/insights', settingsHref: '/app/settings/ai', module: 'ai',
      steps: [
        { label: 'Prepare a daily brief', done: briefs > 0, href: '/app/insights', cta: 'Open Ask Axiora' },
        { label: 'Ask one question', done: messages > 0, href: '/app/insights', cta: 'Ask a question' },
        { label: 'Choose language and context', done: Boolean((ctx.tenant as any).module_settings?.ai), href: '/app/settings/ai', cta: 'AI settings' },
      ],
    },
  ];
  return all.filter((m) => m.module === 'workspace' || mods?.[m.module as ModuleKey] !== false);
}

export function progress(steps: OnboardingStep[]) {
  const done = steps.filter((s) => s.done).length;
  return { done, total: steps.length, pct: steps.length ? Math.round((done / steps.length) * 100) : 0 };
}
