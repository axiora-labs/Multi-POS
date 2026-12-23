export type AiLanguage = 'en' | 'si' | 'ta';
export type AiTone = 'concise' | 'friendly' | 'detailed';

export interface SellSettings {
  payment_methods: string[];
  require_customer_for_credit: boolean;
  show_out_of_stock: boolean;
  low_stock_alert: boolean;
}
export interface CatalogSettings {
  default_unit: string;
  default_tax_rate: number;
  default_reorder_level: number;
  default_track_stock: boolean;
}
export interface CustomerSettings {
  default_credit_limit: number;
  credit_reminder_days: number;
  whatsapp_reminders: boolean;
  require_phone_for_credit: boolean;
}
export interface TeamSettings {
  default_leave_allowance: number;
  overtime_after_hours: number;
  payroll_day: number;
  require_clock_in: boolean;
}
export interface SupplierSettings {
  default_payment_terms: number;
  default_lead_time_days: number;
  auto_update_cost: boolean;
}
export interface MoneySettings {
  expense_categories: string[];
  income_categories: string[];
  default_payment_method: string;
}
export interface AiSettings {
  language: AiLanguage;
  tone: AiTone;
  include_weather: boolean;
  include_news: boolean;
}
export interface ModuleSettings {
  sell: SellSettings;
  catalog: CatalogSettings;
  customers: CustomerSettings;
  team: TeamSettings;
  suppliers: SupplierSettings;
  money: MoneySettings;
  ai: AiSettings;
}

export const MODULE_SETTINGS_DEFAULTS: ModuleSettings = {
  sell: { payment_methods: ['cash', 'card', 'qr', 'credit'], require_customer_for_credit: true, show_out_of_stock: true, low_stock_alert: true },
  catalog: { default_unit: 'pcs', default_tax_rate: 0, default_reorder_level: 5, default_track_stock: true },
  customers: { default_credit_limit: 0, credit_reminder_days: 30, whatsapp_reminders: true, require_phone_for_credit: true },
  team: { default_leave_allowance: 14, overtime_after_hours: 8, payroll_day: 25, require_clock_in: true },
  suppliers: { default_payment_terms: 30, default_lead_time_days: 3, auto_update_cost: true },
  money: { expense_categories: ['Rent', 'Utilities', 'Transport', 'Salaries', 'Stock', 'Marketing', 'Other'], income_categories: ['Rent', 'Services', 'Scrap', 'Other'], default_payment_method: 'cash' },
  ai: { language: 'en', tone: 'concise', include_weather: true, include_news: true },
};

function object(value: unknown): Record<string, any> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, any> : {};
}
function arr(value: unknown, fallback: string[]) {
  return Array.isArray(value) ? value.filter((x): x is string => typeof x === 'string' && Boolean(x.trim())).map((x) => x.trim()).slice(0, 40) : fallback;
}
function bool(value: unknown, fallback: boolean) { return typeof value === 'boolean' ? value : fallback; }
function num(value: unknown, fallback: number) { const n = Number(value); return Number.isFinite(n) ? n : fallback; }

export function mergeModuleSettings(raw: unknown): ModuleSettings {
  const value = object(raw);
  const sell = object(value.sell);
  const catalog = object(value.catalog);
  const customers = object(value.customers);
  const team = object(value.team);
  const suppliers = object(value.suppliers);
  const money = object(value.money);
  const ai = object(value.ai);
  const methods = arr(sell.payment_methods, MODULE_SETTINGS_DEFAULTS.sell.payment_methods).filter((m) => ['cash', 'card', 'qr', 'credit'].includes(m));
  const language: AiLanguage = ['en', 'si', 'ta'].includes(ai.language) ? ai.language : 'en';
  const tone: AiTone = ['concise', 'friendly', 'detailed'].includes(ai.tone) ? ai.tone : 'concise';
  return {
    sell: {
      payment_methods: methods.length ? methods : MODULE_SETTINGS_DEFAULTS.sell.payment_methods,
      require_customer_for_credit: bool(sell.require_customer_for_credit, true),
      show_out_of_stock: bool(sell.show_out_of_stock, true),
      low_stock_alert: bool(sell.low_stock_alert, true),
    },
    catalog: {
      default_unit: typeof catalog.default_unit === 'string' && catalog.default_unit.trim() ? catalog.default_unit.trim() : 'pcs',
      default_tax_rate: Math.max(0, num(catalog.default_tax_rate, 0)),
      default_reorder_level: Math.max(0, Math.round(num(catalog.default_reorder_level, 5))),
      default_track_stock: bool(catalog.default_track_stock, true),
    },
    customers: {
      default_credit_limit: Math.max(0, num(customers.default_credit_limit, 0)),
      credit_reminder_days: Math.max(1, Math.round(num(customers.credit_reminder_days, 30))),
      whatsapp_reminders: bool(customers.whatsapp_reminders, true),
      require_phone_for_credit: bool(customers.require_phone_for_credit, true),
    },
    team: {
      default_leave_allowance: Math.max(0, Math.round(num(team.default_leave_allowance, 14))),
      overtime_after_hours: Math.max(0, num(team.overtime_after_hours, 8)),
      payroll_day: Math.min(28, Math.max(1, Math.round(num(team.payroll_day, 25)))),
      require_clock_in: bool(team.require_clock_in, true),
    },
    suppliers: {
      default_payment_terms: Math.max(0, Math.round(num(suppliers.default_payment_terms, 30))),
      default_lead_time_days: Math.max(0, Math.round(num(suppliers.default_lead_time_days, 3))),
      auto_update_cost: bool(suppliers.auto_update_cost, true),
    },
    money: {
      expense_categories: arr(money.expense_categories, MODULE_SETTINGS_DEFAULTS.money.expense_categories),
      income_categories: arr(money.income_categories, MODULE_SETTINGS_DEFAULTS.money.income_categories),
      default_payment_method: ['cash', 'bank', 'card'].includes(money.default_payment_method) ? money.default_payment_method : 'cash',
    },
    ai: {
      language,
      tone,
      include_weather: bool(ai.include_weather, true),
      include_news: bool(ai.include_news, true),
    },
  };
}
