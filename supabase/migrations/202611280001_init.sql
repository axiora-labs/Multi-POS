-- Axiora SMART POS — core schema
-- Multi-tenant, RLS-first Postgres schema for the POS, stock, credit, purchasing,
-- invoicing, workforce, multi-store and on-demand AI brief.

create extension if not exists pgcrypto;

-- ============================================================
-- Reference: plans and features
-- ============================================================
create table if not exists public.plans (
  code text primary key,
  name text not null,
  monthly_price_lkr integer not null,
  annual_price_lkr integer not null,
  setup_fee_lkr integer not null default 0,
  sort_order integer not null default 0,
  description text,
  created_at timestamptz not null default now()
);

insert into public.plans (code,name,monthly_price_lkr,annual_price_lkr,setup_fee_lkr,sort_order,description) values
 ('essential','Essential',2900,29000,0,1,'One counter, one shop, the whole till and naya potha.'),
 ('growth','Growth',6900,69000,9900,2,'Staff, suppliers, credit reminders and the AI Daily Brief.'),
 ('pro','Pro',13900,139000,29900,3,'Multi-store control, workforce, news, weather and API.')
on conflict (code) do update set name=excluded.name, monthly_price_lkr=excluded.monthly_price_lkr,
 annual_price_lkr=excluded.annual_price_lkr, setup_fee_lkr=excluded.setup_fee_lkr,
 sort_order=excluded.sort_order, description=excluded.description;

create table if not exists public.plan_features (
  plan text not null references public.plans(code) on delete cascade,
  feature_key text not null,
  enabled boolean not null default true,
  limit_value integer,
  primary key (plan, feature_key)
);

insert into public.plan_features (plan,feature_key,enabled,limit_value) values
-- Essential
('essential','pos',true,null),('essential','inventory',true,null),('essential','purchases',true,null),
('essential','credit',true,null),('essential','invoices',true,null),('essential','crm',true,null),
('essential','employees',false,null),('essential','multi_store',false,null),
('essential','ai.brief',true,30),('essential','ai.copilot',false,0),('essential','ai.forecast',false,0),
('essential','ai.news',false,0),('essential','ai.weather',false,0),('essential','api',false,0),
('essential','audit',false,0),('essential','max_stores',true,1),('essential','max_users',true,3),
('essential','max_products',true,1000),('essential','max_registers',true,1),('essential','ai_actions',true,30),
-- Growth
('growth','pos',true,null),('growth','inventory',true,null),('growth','purchases',true,null),
('growth','credit',true,null),('growth','invoices',true,null),('growth','crm',true,null),
('growth','employees',true,null),('growth','multi_store',true,null),
('growth','ai.brief',true,500),('growth','ai.copilot',true,500),('growth','ai.forecast',false,0),
('growth','ai.news',false,0),('growth','ai.weather',false,0),('growth','api',false,0),
('growth','audit',true,null),('growth','max_stores',true,3),('growth','max_users',true,8),
('growth','max_products',true,10000),('growth','max_registers',true,3),('growth','ai_actions',true,500),
-- Pro
('pro','pos',true,null),('pro','inventory',true,null),('pro','purchases',true,null),
('pro','credit',true,null),('pro','invoices',true,null),('pro','crm',true,null),
('pro','employees',true,null),('pro','multi_store',true,null),
('pro','ai.brief',true,2000),('pro','ai.copilot',true,2000),('pro','ai.forecast',true,null),
('pro','ai.news',true,null),('pro','ai.weather',true,null),('pro','api',true,null),
('pro','audit',true,null),('pro','max_stores',true,10),('pro','max_users',true,25),
('pro','max_products',true,-1),('pro','max_registers',true,-1),('pro','ai_actions',true,2000)
on conflict (plan,feature_key) do update set enabled=excluded.enabled, limit_value=excluded.limit_value;

-- ============================================================
-- Tenancy
-- ============================================================
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  email text,
  phone text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.tenants (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text unique not null,
  category text not null default 'grocery',
  plan text not null default 'growth' references public.plans(code),
  status text not null default 'trial' check (status in ('trial','active','past_due','paused','cancelled')),
  trial_ends_at timestamptz default (now() + interval '3 days'),
  currency text not null default 'LKR',
  timezone text not null default 'Asia/Colombo',
  phone text,
  address text,
  logo_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.stores (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  name text not null,
  code text,
  address text,
  city text,
  district text default 'Kandy',
  phone text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists stores_tenant_idx on public.stores(tenant_id);

create table if not exists public.memberships (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'cashier' check (role in ('owner','manager','cashier','stock','accountant')),
  store_id uuid references public.stores(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (tenant_id, user_id)
);
create index if not exists memberships_user_idx on public.memberships(user_id);
create index if not exists memberships_tenant_idx on public.memberships(tenant_id);

create table if not exists public.platform_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

-- ============================================================
-- Catalog and stock
-- ============================================================
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  sku text,
  barcode text,
  name text not null,
  category text default 'General',
  unit text not null default 'pcs',
  cost_price numeric(14,2) not null default 0,
  price numeric(14,2) not null default 0,
  tax_rate numeric(5,2) not null default 0,
  reorder_level integer not null default 5,
  track_stock boolean not null default true,
  is_active boolean not null default true,
  image_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists products_tenant_idx on public.products(tenant_id);
create unique index if not exists products_tenant_barcode_uq on public.products(tenant_id, barcode) where barcode is not null;

create table if not exists public.stock_levels (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  store_id uuid not null references public.stores(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  quantity numeric(14,3) not null default 0,
  updated_at timestamptz not null default now(),
  unique (store_id, product_id)
);
create index if not exists stock_tenant_idx on public.stock_levels(tenant_id);

create table if not exists public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  store_id uuid not null references public.stores(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  qty_change numeric(14,3) not null,
  reason text not null,
  reference_type text,
  reference_id uuid,
  note text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists movements_store_time_idx on public.stock_movements(store_id, created_at desc);

-- ============================================================
-- Customers and credit
-- ============================================================
create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  name text not null,
  phone text,
  email text,
  address text,
  credit_limit numeric(14,2) not null default 0,
  loyalty_points integer not null default 0,
  consent_whatsapp boolean not null default false,
  notes text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists customers_tenant_idx on public.customers(tenant_id);
create index if not exists customers_phone_idx on public.customers(tenant_id, phone);

-- ============================================================
-- Sales, payments, credit ledger
-- ============================================================
create sequence if not exists public.sale_receipt_seq start 1;

create table if not exists public.sales (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  store_id uuid not null references public.stores(id) on delete cascade,
  customer_id uuid references public.customers(id) on delete set null,
  receipt_no text not null,
  idempotency_key text not null,
  subtotal numeric(14,2) not null default 0,
  discount numeric(14,2) not null default 0,
  tax numeric(14,2) not null default 0,
  total numeric(14,2) not null default 0,
  paid numeric(14,2) not null default 0,
  due numeric(14,2) not null default 0,
  payment_method text not null default 'cash',
  status text not null default 'completed' check (status in ('completed','held','void','refunded')),
  channel text not null default 'pos',
  note text,
  offline_id text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create unique index if not exists sales_tenant_idem_uq on public.sales(tenant_id, idempotency_key);
create index if not exists sales_tenant_time_idx on public.sales(tenant_id, created_at desc);
create index if not exists sales_store_time_idx on public.sales(store_id, created_at desc);

create table if not exists public.sale_items (
  id uuid primary key default gen_random_uuid(),
  sale_id uuid not null references public.sales(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  name text not null,
  qty numeric(14,3) not null,
  unit_price numeric(14,2) not null,
  cost_price numeric(14,2) not null default 0,
  discount numeric(14,2) not null default 0,
  tax_rate numeric(5,2) not null default 0,
  line_total numeric(14,2) not null,
  created_at timestamptz not null default now()
);
create index if not exists sale_items_sale_idx on public.sale_items(sale_id);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  sale_id uuid not null references public.sales(id) on delete cascade,
  method text not null,
  amount numeric(14,2) not null,
  reference text,
  created_at timestamptz not null default now()
);

create table if not exists public.credit_entries (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete cascade,
  sale_id uuid references public.sales(id) on delete set null,
  type text not null check (type in ('charge','payment','adjustment')),
  amount numeric(14,2) not null,
  due_date date,
  note text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists credit_tenant_customer_idx on public.credit_entries(tenant_id, customer_id, created_at desc);

-- ============================================================
-- Suppliers and purchases
-- ============================================================
create table if not exists public.suppliers (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  name text not null,
  contact_name text,
  phone text,
  email text,
  address text,
  payment_terms integer not null default 30,
  lead_time_days integer not null default 3,
  notes text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.purchases (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  store_id uuid not null references public.stores(id) on delete cascade,
  supplier_id uuid references public.suppliers(id) on delete set null,
  reference_no text not null,
  status text not null default 'received' check (status in ('draft','ordered','received','cancelled')),
  subtotal numeric(14,2) not null default 0,
  tax numeric(14,2) not null default 0,
  total numeric(14,2) not null default 0,
  paid numeric(14,2) not null default 0,
  due numeric(14,2) not null default 0,
  note text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.purchase_items (
  id uuid primary key default gen_random_uuid(),
  purchase_id uuid not null references public.purchases(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  name text not null,
  qty numeric(14,3) not null,
  unit_cost numeric(14,2) not null,
  line_total numeric(14,2) not null
);

-- ============================================================
-- Invoices and quotations
-- ============================================================
create sequence if not exists public.document_seq start 1;
create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  store_id uuid references public.stores(id) on delete set null,
  customer_id uuid references public.customers(id) on delete set null,
  doc_type text not null check (doc_type in ('invoice','quotation')),
  number text not null,
  status text not null default 'issued' check (status in ('draft','issued','paid','partial','void','accepted','expired')),
  issue_date date not null default current_date,
  due_date date,
  subtotal numeric(14,2) not null default 0,
  tax numeric(14,2) not null default 0,
  total numeric(14,2) not null default 0,
  paid numeric(14,2) not null default 0,
  notes text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create table if not exists public.document_items (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.documents(id) on delete cascade,
  description text not null,
  qty numeric(14,3) not null,
  unit_price numeric(14,2) not null,
  tax_rate numeric(5,2) not null default 0,
  line_total numeric(14,2) not null
);

-- ============================================================
-- Workforce
-- ============================================================
create table if not exists public.employees (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  store_id uuid references public.stores(id) on delete set null,
  name text not null,
  role text not null default 'cashier',
  phone text,
  pin text,
  hourly_rate numeric(14,2) not null default 0,
  commission_rate numeric(5,2) not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create table if not exists public.shifts (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  store_id uuid not null references public.stores(id) on delete cascade,
  employee_id uuid not null references public.employees(id) on delete cascade,
  clock_in timestamptz not null default now(),
  clock_out timestamptz,
  opening_cash numeric(14,2) not null default 0,
  closing_cash numeric(14,2),
  note text
);

-- ============================================================
-- Entitlements, subscription, audit
-- ============================================================
create table if not exists public.tenant_entitlements (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  feature_key text not null,
  enabled boolean not null default true,
  limit_value integer,
  source text not null default 'plan',
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  unique (tenant_id, feature_key)
);

create table if not exists public.subscription_events (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  event_type text not null,
  from_plan text,
  to_plan text,
  amount_lkr numeric(14,2),
  note text,
  created_at timestamptz not null default now()
);

create table if not exists public.audit_log (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid references public.tenants(id) on delete set null,
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  target_type text,
  target_id uuid,
  before jsonb,
  after jsonb,
  created_at timestamptz not null default now()
);

-- ============================================================
-- Content, AI, weather
-- ============================================================
create table if not exists public.news_posts (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text unique not null,
  summary text,
  body text,
  category text not null default 'Business',
  source_name text,
  source_url text,
  districts text[] default '{}',
  categories text[] default '{}',
  status text not null default 'draft' check (status in ('draft','review','published')),
  published_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.ai_briefs (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  store_id uuid not null references public.stores(id) on delete cascade,
  brief_date date not null default current_date,
  status text not null default 'ready' check (status in ('queued','generating','ready','failed')),
  output_json jsonb,
  model text,
  provider text default 'deepseek',
  prompt_version text default '1.0',
  tokens integer default 0,
  cost_lkr numeric(14,4) default 0,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (tenant_id, store_id, brief_date)
);

create table if not exists public.ai_messages (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  store_id uuid references public.stores(id) on delete set null,
  user_id uuid references auth.users(id) on delete set null,
  role text not null check (role in ('user','assistant','system')),
  content text not null,
  tokens integer default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.weather_cache (
  id uuid primary key default gen_random_uuid(),
  district text not null,
  payload jsonb not null,
  fetched_at timestamptz not null default now(),
  unique (district)
);

-- ============================================================
-- Indexes
-- ============================================================
create index if not exists products_name_idx on public.products(tenant_id, name);
create index if not exists purchases_tenant_time_idx on public.purchases(tenant_id, created_at desc);
create index if not exists documents_tenant_time_idx on public.documents(tenant_id, created_at desc);
create index if not exists employees_tenant_idx on public.employees(tenant_id);
create index if not exists news_published_idx on public.news_posts(status, published_at desc);
create index if not exists ai_briefs_tenant_idx on public.ai_briefs(tenant_id, created_at desc);

-- ============================================================
-- Helper functions
-- ============================================================
create or replace function public.is_member(p_tenant uuid)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from public.memberships m where m.tenant_id = p_tenant and m.user_id = auth.uid());
$$;

create or replace function public.is_owner(p_tenant uuid)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from public.memberships m where m.tenant_id = p_tenant and m.user_id = auth.uid() and m.role in ('owner','manager'));
$$;

create or replace function public.is_platform_admin()
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from public.platform_admins a where a.user_id = auth.uid());
$$;

create or replace function public.has_store(p_store uuid)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from public.stores s
    join public.memberships m on m.tenant_id = s.tenant_id
    where s.id = p_store and m.user_id = auth.uid()
      and (m.store_id is null or m.store_id = s.id)
  );
$$;

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end;
$$;

drop trigger if exists tenants_touch on public.tenants;
create trigger tenants_touch before update on public.tenants for each row execute function public.touch_updated_at();
drop trigger if exists products_touch on public.products;
create trigger products_touch before update on public.products for each row execute function public.touch_updated_at();

-- Create a profile for every auth user.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  insert into public.profiles (id, full_name, email, phone)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name',''), new.email, new.phone)
  on conflict (id) do update set email = excluded.email;
  return new;
end;
$$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- Provision a tenant and its owner membership.
create or replace function public.create_tenant_for_user(
  p_name text,
  p_category text default 'grocery',
  p_phone text default null,
  p_plan text default 'growth',
  p_city text default null,
  p_district text default null
)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_user uuid := auth.uid();
  v_tenant uuid;
  v_store uuid;
  v_slug text;
begin
  if v_user is null then raise exception 'not authenticated'; end if;
  v_slug := lower(regexp_replace(p_name, '[^a-zA-Z0-9]+', '-', 'g')) || '-' || substr(v_user::text,1,6);
  insert into public.tenants (name, slug, category, plan, status, trial_ends_at, phone)
  values (p_name, v_slug, coalesce(p_category,'grocery'), coalesce(p_plan,'growth'), 'trial', now()+interval '3 days', p_phone)
  returning id into v_tenant;
  insert into public.stores (tenant_id, name, city, district, phone)
  values (v_tenant, p_name || ' — Main Store', p_city, p_district, p_phone)
  returning id into v_store;
  insert into public.memberships (tenant_id, user_id, role)
  values (v_tenant, v_user, 'owner');
  insert into public.tenant_entitlements (tenant_id, feature_key, enabled, limit_value, source)
  select v_tenant, pf.feature_key, pf.enabled, pf.limit_value, 'plan'
  from public.plan_features pf where pf.plan = coalesce(p_plan,'growth')
  on conflict (tenant_id, feature_key) do update set enabled=excluded.enabled, limit_value=excluded.limit_value, source='plan';
  return jsonb_build_object('tenant_id', v_tenant, 'store_id', v_store);
end;
$$;

-- Change plan and refresh entitlements.
create or replace function public.change_plan(p_tenant uuid, p_plan text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not public.is_owner(p_tenant) and not public.is_platform_admin() then raise exception 'not authorised'; end if;
  if not exists (select 1 from public.plans where code = p_plan) then raise exception 'unknown plan'; end if;
  update public.tenants set plan = p_plan, status = case when status='trial' then 'trial' else 'active' end where id = p_tenant;
  insert into public.tenant_entitlements (tenant_id, feature_key, enabled, limit_value, source)
  select p_tenant, pf.feature_key, pf.enabled, pf.limit_value, 'plan'
  from public.plan_features pf where pf.plan = p_plan
  on conflict (tenant_id, feature_key) do update set enabled=excluded.enabled, limit_value=excluded.limit_value, source='plan', expires_at=null;
  insert into public.subscription_events (tenant_id, event_type, to_plan, note)
  values (p_tenant, 'plan_changed', p_plan, 'Changed from app settings');
end;
$$;

create or replace function public.has_feature(p_tenant uuid, p_feature text)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce((select enabled from public.tenant_entitlements where tenant_id=p_tenant and feature_key=p_feature), false);
$$;

-- ============================================================
-- Sale commit (atomic, idempotent)
-- ============================================================
create or replace function public.commit_sale(
  p_store_id uuid,
  p_customer_id uuid,
  p_items jsonb,
  p_payments jsonb,
  p_discount numeric default 0,
  p_note text default null,
  p_idempotency_key text default null,
  p_channel text default 'pos'
)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_tenant uuid;
  v_sale public.sales%rowtype;
  v_item jsonb;
  v_pay jsonb;
  v_product public.products%rowtype;
  v_subtotal numeric(14,2) := 0;
  v_tax numeric(14,2) := 0;
  v_total numeric(14,2) := 0;
  v_paid numeric(14,2) := 0;
  v_due numeric(14,2) := 0;
  v_qty numeric;
  v_price numeric;
  v_tax_rate numeric;
  v_line numeric;
  v_method text;
  v_key text := coalesce(p_idempotency_key, gen_random_uuid()::text);
  v_existing public.sales%rowtype;
  v_result jsonb;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  if not public.has_store(p_store_id) then raise exception 'store access denied'; end if;
  select tenant_id into v_tenant from public.stores where id = p_store_id;
  if v_tenant is null then raise exception 'store not found'; end if;
  if not public.has_feature(v_tenant, 'pos') then raise exception 'pos not enabled'; end if;

  select * into v_existing from public.sales where tenant_id=v_tenant and idempotency_key=v_key;
  if found then
    select jsonb_build_object('sale', to_jsonb(v_existing), 'items', coalesce((select jsonb_agg(to_jsonb(si) order by si.created_at) from public.sale_items si where si.sale_id=v_existing.id),'[]'::jsonb)) into v_result;
    return v_result;
  end if;

  if p_items is null or jsonb_array_length(p_items) = 0 then raise exception 'empty sale'; end if;

  for v_item in select * from jsonb_array_elements(p_items) loop
    select * into v_product from public.products where id = (v_item->>'product_id')::uuid and tenant_id = v_tenant;
    if not found then raise exception 'product not found'; end if;
    v_qty := coalesce((v_item->>'qty')::numeric,0);
    v_price := coalesce((v_item->>'unit_price')::numeric, v_product.price);
    v_tax_rate := coalesce((v_item->>'tax_rate')::numeric, v_product.tax_rate);
    v_line := round(v_qty * v_price,2);
    v_subtotal := v_subtotal + v_line;
    v_tax := v_tax + round(v_line * v_tax_rate / 100,2);
  end loop;
  v_total := round(v_subtotal - coalesce(p_discount,0) + v_tax,2);
  if v_total < 0 then raise exception 'invalid total'; end if;

  for v_pay in select * from jsonb_array_elements(coalesce(p_payments,'[]'::jsonb)) loop
    v_paid := v_paid + coalesce((v_pay->>'amount')::numeric,0);
  end loop;
  v_paid := least(v_paid, v_total);
  v_due := round(v_total - v_paid,2);
  if v_due > 0 and p_customer_id is null then raise exception 'customer required for credit'; end if;

  insert into public.sales (tenant_id, store_id, customer_id, receipt_no, idempotency_key, subtotal, discount, tax, total, paid, due, payment_method, channel, note, created_by)
  values (v_tenant, p_store_id, p_customer_id, 'R-' || to_char(now(),'YYMMDD') || '-' || lpad(nextval('public.sale_receipt_seq')::text,5,'0'), v_key, v_subtotal, coalesce(p_discount,0), v_tax, v_total, v_paid, v_due,
    coalesce((p_payments->0->>'method'),'cash'), coalesce(p_channel,'pos'), p_note, auth.uid())
  returning * into v_sale;

  for v_item in select * from jsonb_array_elements(p_items) loop
    select * into v_product from public.products where id = (v_item->>'product_id')::uuid and tenant_id = v_tenant;
    v_qty := coalesce((v_item->>'qty')::numeric,0);
    v_price := coalesce((v_item->>'unit_price')::numeric, v_product.price);
    v_tax_rate := coalesce((v_item->>'tax_rate')::numeric, v_product.tax_rate);
    v_line := round(v_qty * v_price,2);
    insert into public.sale_items (sale_id, product_id, name, qty, unit_price, cost_price, discount, tax_rate, line_total)
    values (v_sale.id, v_product.id, v_product.name, v_qty, v_price, v_product.cost_price, 0, v_tax_rate, v_line);
    if v_product.track_stock then
      insert into public.stock_levels (tenant_id, store_id, product_id, quantity)
      values (v_tenant, p_store_id, v_product.id, -v_qty)
      on conflict (store_id, product_id) do update set quantity = public.stock_levels.quantity - v_qty, updated_at = now();
      insert into public.stock_movements (tenant_id, store_id, product_id, qty_change, reason, reference_type, reference_id, created_by)
      values (v_tenant, p_store_id, v_product.id, -v_qty, 'sale', 'sale', v_sale.id, auth.uid());
    end if;
  end loop;

  for v_pay in select * from jsonb_array_elements(coalesce(p_payments,'[]'::jsonb)) loop
    v_method := coalesce(v_pay->>'method','cash');
    insert into public.payments (tenant_id, sale_id, method, amount, reference)
    values (v_tenant, v_sale.id, v_method, least(coalesce((v_pay->>'amount')::numeric,0), v_total), v_pay->>'reference');
  end loop;

  if v_due > 0 and p_customer_id is not null then
    insert into public.credit_entries (tenant_id, customer_id, sale_id, type, amount, due_date, note, created_by)
    values (v_tenant, p_customer_id, v_sale.id, 'charge', v_due, current_date + interval '30 days', 'Credit sale ' || v_sale.receipt_no, auth.uid());
  end if;

  select jsonb_build_object(
    'sale', to_jsonb(v_sale),
    'items', coalesce((select jsonb_agg(to_jsonb(si) order by si.created_at) from public.sale_items si where si.sale_id=v_sale.id),'[]'::jsonb)
  ) into v_result;
  return v_result;
end;
$$;

-- ============================================================
-- Snapshot used by the AI brief
-- ============================================================
create or replace function public.get_brief_snapshot(p_store_id uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_tenant uuid;
  v_store public.stores%rowtype;
  v_result jsonb;
begin
  if not public.has_store(p_store_id) then raise exception 'store access denied'; end if;
  select * into v_store from public.stores where id=p_store_id;
  v_tenant := v_store.tenant_id;
  select jsonb_build_object(
    'store', v_store.name, 'city', v_store.city, 'date', current_date,
    'yesterday_sales', coalesce((select sum(total) from public.sales where store_id=p_store_id and status='completed' and created_at::date=current_date-1),0),
    'yesterday_count', coalesce((select count(*) from public.sales where store_id=p_store_id and status='completed' and created_at::date=current_date-1),0),
    'seven_day_sales', coalesce((select sum(total) from public.sales where store_id=p_store_id and status='completed' and created_at >= current_date-7),0),
    'seven_day_count', coalesce((select count(*) from public.sales where store_id=p_store_id and status='completed' and created_at >= current_date-7),0),
    'gross_profit_7d', coalesce((
      select sum(si.line_total - si.cost_price*si.qty) from public.sale_items si
      join public.sales s on s.id=si.sale_id
      where s.store_id=p_store_id and s.status='completed' and s.created_at >= current_date-7),0),
    'stockouts', coalesce((select count(*) from public.stock_levels sl join public.products p on p.id=sl.product_id where sl.store_id=p_store_id and sl.quantity <= 0 and p.track_stock and p.is_active),0),
    'low_stock', coalesce((select jsonb_agg(jsonb_build_object('name',p.name,'qty',sl.quantity,'reorder',p.reorder_level) order by sl.quantity asc) from public.stock_levels sl join public.products p on p.id=sl.product_id where sl.store_id=p_store_id and p.track_stock and p.is_active and sl.quantity <= p.reorder_level limit 6),'[]'::jsonb),
    'credit_outstanding', coalesce((select sum(amount) from public.credit_entries where tenant_id=v_tenant and type='charge'),0) - coalesce((select sum(amount) from public.credit_entries where tenant_id=v_tenant and type='payment'),0),
    'overdue_count', coalesce((select count(*) from public.credit_entries where tenant_id=v_tenant and type='charge' and due_date < current_date),0),
    'top_products', coalesce((select jsonb_agg(jsonb_build_object('name',name,'qty',qty,'revenue',revenue)) from (
      select si.name, sum(si.qty)::numeric as qty, sum(si.line_total)::numeric as revenue
      from public.sale_items si join public.sales s on s.id=si.sale_id
      where s.store_id=p_store_id and s.status='completed' and s.created_at >= current_date-30
      group by si.name order by revenue desc limit 5) t),'[]'::jsonb)
  ) into v_result;
  return v_result;
end;
$$;

-- ============================================================
-- RLS
-- ============================================================
alter table public.profiles enable row level security;
alter table public.tenants enable row level security;
alter table public.stores enable row level security;
alter table public.memberships enable row level security;
alter table public.platform_admins enable row level security;
alter table public.products enable row level security;
alter table public.stock_levels enable row level security;
alter table public.stock_movements enable row level security;
alter table public.customers enable row level security;
alter table public.sales enable row level security;
alter table public.sale_items enable row level security;
alter table public.payments enable row level security;
alter table public.credit_entries enable row level security;
alter table public.suppliers enable row level security;
alter table public.purchases enable row level security;
alter table public.purchase_items enable row level security;
alter table public.documents enable row level security;
alter table public.document_items enable row level security;
alter table public.employees enable row level security;
alter table public.shifts enable row level security;
alter table public.tenant_entitlements enable row level security;
alter table public.subscription_events enable row level security;
alter table public.audit_log enable row level security;
alter table public.news_posts enable row level security;
alter table public.ai_briefs enable row level security;
alter table public.ai_messages enable row level security;
alter table public.weather_cache enable row level security;
alter table public.plans enable row level security;
alter table public.plan_features enable row level security;

-- profiles
create policy "profiles self read" on public.profiles for select using (id=auth.uid() or public.is_platform_admin());
create policy "profiles self update" on public.profiles for update using (id=auth.uid()) with check (id=auth.uid());

-- tenants
create policy "tenants member read" on public.tenants for select using (public.is_member(id) or public.is_platform_admin());
create policy "tenants owner update" on public.tenants for update using (public.is_owner(id) or public.is_platform_admin());

-- stores
create policy "stores member read" on public.stores for select using (public.is_member(tenant_id) or public.is_platform_admin());
create policy "stores owner write" on public.stores for insert with check (public.is_owner(tenant_id) or public.is_platform_admin());
create policy "stores owner update" on public.stores for update using (public.is_owner(tenant_id) or public.is_platform_admin());
create policy "stores owner delete" on public.stores for delete using (public.is_owner(tenant_id) or public.is_platform_admin());

-- memberships
create policy "memberships self read" on public.memberships for select using (user_id=auth.uid() or public.is_owner(tenant_id) or public.is_platform_admin());
create policy "memberships owner write" on public.memberships for insert with check (public.is_owner(tenant_id) or public.is_platform_admin());
create policy "memberships owner update" on public.memberships for update using (public.is_owner(tenant_id) or public.is_platform_admin());
create policy "memberships owner delete" on public.memberships for delete using (public.is_owner(tenant_id) or public.is_platform_admin());

-- platform_admins
create policy "platform admins read" on public.platform_admins for select using (user_id=auth.uid() or public.is_platform_admin());

-- generic tenant tables
create policy "products read" on public.products for select using (public.is_member(tenant_id) or public.is_platform_admin());
create policy "products write" on public.products for insert with check (public.is_member(tenant_id));
create policy "products update" on public.products for update using (public.is_member(tenant_id));
create policy "products delete" on public.products for delete using (public.is_owner(tenant_id));

create policy "stock read" on public.stock_levels for select using (public.is_member(tenant_id) or public.is_platform_admin());
create policy "stock write" on public.stock_levels for all using (public.is_member(tenant_id)) with check (public.is_member(tenant_id));
create policy "movements read" on public.stock_movements for select using (public.is_member(tenant_id) or public.is_platform_admin());
create policy "movements write" on public.stock_movements for insert with check (public.is_member(tenant_id));

create policy "customers read" on public.customers for select using (public.is_member(tenant_id) or public.is_platform_admin());
create policy "customers write" on public.customers for all using (public.is_member(tenant_id)) with check (public.is_member(tenant_id));

create policy "sales read" on public.sales for select using (public.is_member(tenant_id) or public.is_platform_admin());
create policy "sales write" on public.sales for insert with check (public.is_member(tenant_id));
create policy "sale items read" on public.sale_items for select using (exists(select 1 from public.sales s where s.id=sale_id and (public.is_member(s.tenant_id) or public.is_platform_admin())));
create policy "payments read" on public.payments for select using (public.is_member(tenant_id) or public.is_platform_admin());
create policy "credit read" on public.credit_entries for select using (public.is_member(tenant_id) or public.is_platform_admin());
create policy "credit write" on public.credit_entries for all using (public.is_member(tenant_id)) with check (public.is_member(tenant_id));

create policy "suppliers read" on public.suppliers for select using (public.is_member(tenant_id) or public.is_platform_admin());
create policy "suppliers write" on public.suppliers for all using (public.is_member(tenant_id)) with check (public.is_member(tenant_id));
create policy "purchases read" on public.purchases for select using (public.is_member(tenant_id) or public.is_platform_admin());
create policy "purchases write" on public.purchases for all using (public.is_member(tenant_id)) with check (public.is_member(tenant_id));
create policy "purchase items read" on public.purchase_items for select using (exists(select 1 from public.purchases p where p.id=purchase_id and (public.is_member(p.tenant_id) or public.is_platform_admin())));
create policy "purchase items write" on public.purchase_items for insert with check (exists(select 1 from public.purchases p where p.id=purchase_id and public.is_member(p.tenant_id)));

create policy "documents read" on public.documents for select using (public.is_member(tenant_id) or public.is_platform_admin());
create policy "documents write" on public.documents for all using (public.is_member(tenant_id)) with check (public.is_member(tenant_id));
create policy "document items read" on public.document_items for select using (exists(select 1 from public.documents d where d.id=document_id and (public.is_member(d.tenant_id) or public.is_platform_admin())));
create policy "document items write" on public.document_items for insert with check (exists(select 1 from public.documents d where d.id=document_id and public.is_member(d.tenant_id)));

create policy "employees read" on public.employees for select using (public.is_member(tenant_id) or public.is_platform_admin());
create policy "employees write" on public.employees for all using (public.is_member(tenant_id)) with check (public.is_member(tenant_id));
create policy "shifts read" on public.shifts for select using (public.is_member(tenant_id) or public.is_platform_admin());
create policy "shifts write" on public.shifts for all using (public.is_member(tenant_id)) with check (public.is_member(tenant_id));

create policy "entitlements read" on public.tenant_entitlements for select using (public.is_member(tenant_id) or public.is_platform_admin());
create policy "entitlements write" on public.tenant_entitlements for all using (public.is_owner(tenant_id) or public.is_platform_admin()) with check (public.is_owner(tenant_id) or public.is_platform_admin());
create policy "subscription read" on public.subscription_events for select using (public.is_member(tenant_id) or public.is_platform_admin());
create policy "audit read" on public.audit_log for select using (public.is_owner(tenant_id) or public.is_platform_admin());
create policy "audit write" on public.audit_log for insert with check (public.is_member(tenant_id) or public.is_platform_admin());

-- news: published for everyone authenticated, all for platform admin
create policy "news published read" on public.news_posts for select using (status='published' or public.is_platform_admin());
create policy "news admin write" on public.news_posts for all using (public.is_platform_admin()) with check (public.is_platform_admin());

-- AI
create policy "briefs read" on public.ai_briefs for select using (public.is_member(tenant_id) or public.is_platform_admin());
create policy "briefs write" on public.ai_briefs for all using (public.is_member(tenant_id)) with check (public.is_member(tenant_id));
create policy "ai messages read" on public.ai_messages for select using (public.is_member(tenant_id) or public.is_platform_admin());
create policy "ai messages write" on public.ai_messages for all using (public.is_member(tenant_id)) with check (public.is_member(tenant_id));
create policy "weather read" on public.weather_cache for select using (true);

-- plans are public reference data
create policy "plans read" on public.plans for select using (true);
create policy "plan features read" on public.plan_features for select using (true);

-- ============================================================
-- Views
-- ============================================================
create or replace view public.v_credit_balances as
select c.id as customer_id, c.tenant_id, c.name, c.phone,
  coalesce(sum(case when ce.type='charge' then ce.amount when ce.type='payment' then -ce.amount else ce.amount end),0) as balance,
  max(case when ce.type='charge' then ce.due_date end) as oldest_due
from public.customers c
left join public.credit_entries ce on ce.customer_id=c.id
group by c.id, c.tenant_id, c.name, c.phone;

create or replace view public.v_low_stock as
select sl.tenant_id, sl.store_id, p.id as product_id, p.name, p.sku, p.reorder_level, sl.quantity, p.unit
from public.stock_levels sl join public.products p on p.id=sl.product_id
where p.track_stock and p.is_active and sl.quantity <= p.reorder_level;
