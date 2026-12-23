-- Operations: richer staff, purchases, expenses, receipts, card metadata and shop location.

alter table public.tenants
  add column if not exists receipt_settings jsonb not null default '{"show_logo":true,"show_customer":true,"show_tax":true,"show_address":true,"header":"","footer":"","accent":"#1D1D1F","paper":"80mm"}'::jsonb,
  add column if not exists tax_number text,
  add column if not exists tax_mode text not null default 'exclusive',
  add column if not exists default_tax_rate numeric(5,2) not null default 0;

alter table public.stores
  add column if not exists latitude numeric(9,6),
  add column if not exists longitude numeric(9,6);

alter table public.payments
  add column if not exists card_type text,
  add column if not exists card_network text;

alter table public.purchases
  add column if not exists due_date date,
  add column if not exists received_at timestamptz;

alter table public.employees
  add column if not exists email text,
  add column if not exists user_id uuid references auth.users(id) on delete set null,
  add column if not exists address text,
  add column if not exists monthly_salary numeric(14,2) not null default 0,
  add column if not exists joined_at date,
  add column if not exists leave_allowance integer not null default 14,
  add column if not exists updated_at timestamptz not null default now();

create table if not exists public.leave_requests (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  employee_id uuid not null references public.employees(id) on delete cascade,
  leave_type text not null default 'annual' check (leave_type in ('annual','sick','no_pay','other')),
  start_date date not null,
  end_date date not null,
  days numeric(5,1) not null,
  reason text,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  decided_by uuid references auth.users(id) on delete set null,
  decided_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists leave_tenant_idx on public.leave_requests(tenant_id, created_at desc);

create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  store_id uuid references public.stores(id) on delete set null,
  category text not null default 'Other',
  description text not null,
  amount numeric(14,2) not null,
  paid_at date not null default current_date,
  method text not null default 'cash',
  vendor text,
  note text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists expenses_tenant_idx on public.expenses(tenant_id, paid_at desc);

create table if not exists public.other_incomes (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  store_id uuid references public.stores(id) on delete set null,
  source text not null,
  description text,
  amount numeric(14,2) not null,
  received_at date not null default current_date,
  method text not null default 'cash',
  note text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists incomes_tenant_idx on public.other_incomes(tenant_id, received_at desc);

create table if not exists public.purchase_payments (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  purchase_id uuid not null references public.purchases(id) on delete cascade,
  amount numeric(14,2) not null,
  method text not null default 'cash',
  reference text,
  paid_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null
);

alter table public.leave_requests enable row level security;
alter table public.expenses enable row level security;
alter table public.other_incomes enable row level security;
alter table public.purchase_payments enable row level security;

create policy "leave read" on public.leave_requests for select using (public.is_member(tenant_id) or public.is_platform_admin());
create policy "leave write" on public.leave_requests for all using (public.is_member(tenant_id)) with check (public.is_member(tenant_id));
create policy "expenses read" on public.expenses for select using (public.is_member(tenant_id) or public.is_platform_admin());
create policy "expenses write" on public.expenses for all using (public.is_member(tenant_id)) with check (public.is_member(tenant_id));
create policy "incomes read" on public.other_incomes for select using (public.is_member(tenant_id) or public.is_platform_admin());
create policy "incomes write" on public.other_incomes for all using (public.is_member(tenant_id)) with check (public.is_member(tenant_id));
create policy "purchase payments read" on public.purchase_payments for select using (public.is_member(tenant_id) or public.is_platform_admin());
create policy "purchase payments write" on public.purchase_payments for all using (public.is_member(tenant_id)) with check (public.is_member(tenant_id));

-- Packages: 100 / 1,000 / unlimited products; AI available everywhere with limits.
update public.plan_features set limit_value = 100 where plan='essential' and feature_key='max_products';
update public.plan_features set limit_value = 1000 where plan='growth' and feature_key='max_products';
update public.plan_features set limit_value = -1 where plan='pro' and feature_key='max_products';
update public.plan_features set limit_value = 1 where plan='essential' and feature_key='max_users';
update public.plan_features set limit_value = 4 where plan='growth' and feature_key='max_users';
update public.plan_features set limit_value = 25 where plan='pro' and feature_key='max_users';
update public.plan_features set limit_value = 1 where plan in ('essential','growth') and feature_key='max_stores';
update public.plan_features set limit_value = 3 where plan='pro' and feature_key='max_stores';

insert into public.plan_features (plan,feature_key,enabled,limit_value) values
('essential','ai.brief',true,2),('essential','ai.copilot',true,2),('essential','ai.news',false,0),('essential','ai.forecast',false,0),
('growth','ai.brief',true,50),('growth','ai.copilot',true,50),('growth','ai.news',true,10),('growth','ai.forecast',false,0),
('pro','ai.brief',true,500),('pro','ai.copilot',true,500),('pro','ai.news',true,100),('pro','ai.forecast',true,0),
('essential','ai_chat_daily',true,2),('growth','ai_chat_daily',true,50),('pro','ai_chat_daily',true,500),
('essential','ai_brief_daily',true,2),('growth','ai_brief_daily',true,20),('pro','ai_brief_daily',true,100),
('essential','ai_news_daily',false,0),('growth','ai_news_daily',true,10),('pro','ai_news_daily',true,50)
on conflict (plan,feature_key) do update set enabled=excluded.enabled, limit_value=excluded.limit_value;

update public.plan_features set enabled=false where feature_key='multi_store' and plan in ('essential','growth');
update public.plan_features set enabled=true where feature_key='multi_store' and plan='pro';
