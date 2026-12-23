export type Role = 'owner' | 'manager' | 'cashier' | 'stock' | 'accountant';
export type PlanCode = 'essential' | 'growth' | 'pro';

export interface Profile {
  id: string;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  avatar_url: string | null;
}

export interface Tenant {
  id: string;
  name: string;
  slug: string;
  category: string;
  plan: PlanCode;
  status: string;
  trial_ends_at: string | null;
  currency: string;
  timezone: string;
  phone: string | null;
  address: string | null;
  logo_url: string | null;
  business_settings?: Record<string, unknown> | null;
  module_settings?: Record<string, unknown> | null;
}

export interface Store {
  id: string;
  tenant_id: string;
  name: string;
  code: string | null;
  address: string | null;
  city: string | null;
  district: string | null;
  phone: string | null;
  is_active: boolean;
}

export interface Membership {
  id: string;
  tenant_id: string;
  user_id: string;
  role: Role;
  store_id: string | null;
}

export interface Entitlement {
  feature_key: string;
  enabled: boolean;
  limit_value: number | null;
}

export interface AuthContext {
  user: { id: string; email: string | null };
  profile: Profile | null;
  membership: Membership;
  tenant: Tenant;
  stores: Store[];
  activeStore: Store;
  entitlements: Entitlement[];
  role: Role;
  isPlatformAdmin: boolean;
}

export interface Product {
  id: string;
  tenant_id: string;
  sku: string | null;
  barcode: string | null;
  name: string;
  category: string | null;
  unit: string;
  cost_price: number;
  price: number;
  tax_rate: number;
  reorder_level: number;
  track_stock: boolean;
  is_active: boolean;
  kind?: 'product' | 'service' | 'package';
  duration_minutes?: number;
  description?: string | null;
  stock?: number;
}

export interface Customer {
  id: string;
  tenant_id: string;
  name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  credit_limit: number;
  loyalty_points: number;
  consent_whatsapp: boolean;
  notes: string | null;
  balance?: number;
}

export interface Sale {
  id: string;
  tenant_id: string;
  store_id: string;
  customer_id: string | null;
  receipt_no: string;
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  paid: number;
  due: number;
  payment_method: string;
  status: string;
  channel: string;
  created_at: string;
  customer?: { name: string; phone: string | null } | null;
  sale_items?: SaleItem[];
  store?: { name: string } | null;
}

export interface SaleItem {
  id: string;
  product_id: string | null;
  name: string;
  qty: number;
  unit_price: number;
  cost_price: number;
  tax_rate: number;
  line_total: number;
}

export interface Supplier {
  id: string;
  tenant_id: string;
  name: string;
  contact_name: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  payment_terms: number;
  lead_time_days: number;
  notes: string | null;
  is_active: boolean;
}

export interface Employee {
  id: string;
  tenant_id: string;
  store_id: string | null;
  name: string;
  role: string;
  phone: string | null;
  hourly_rate: number;
  commission_rate: number;
  is_active: boolean;
  created_at: string;
  email?: string | null;
  address?: string | null;
  monthly_salary?: number;
  joined_at?: string | null;
  leave_allowance?: number;
  user_id?: string | null;
}

export interface NewsPost {
  id: string;
  title: string;
  slug: string;
  summary: string | null;
  body: string | null;
  category: string;
  source_name: string | null;
  source_url: string | null;
  districts: string[] | null;
  categories: string[] | null;
  status: string;
  published_at: string | null;
  created_at: string;
}

export interface BriefAction {
  title: string;
  detail: string;
  impact: string;
  type: 'order' | 'credit' | 'staff' | 'promo' | 'price' | 'stock' | 'other';
  link?: string;
}

export interface Brief {
  greeting: string;
  headline: string;
  summary: string;
  actions: BriefAction[];
  numbers: { label: string; value: string; tone?: 'good' | 'warn' | 'bad' }[];
  confidence: 'high' | 'medium' | 'low';
  generated_at: string;
  model: string;
  cached?: boolean;
}

export interface WeatherDay {
  date: string;
  max: number;
  min: number;
  rain: number;
  code: number;
  label: string;
}

export interface WeatherHour {
  time: string;
  temp: number;
  rain_probability: number;
  precipitation: number;
  code: number;
  wind: number;
}

export interface WeatherData {
  district: string;
  current: { temp: number; rain: number; label: string; wind: number; humidity: number };
  hours: WeatherHour[];
  days: WeatherDay[];
  fetched_at: string;
}
