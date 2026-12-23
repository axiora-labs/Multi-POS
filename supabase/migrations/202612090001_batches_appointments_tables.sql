-- Expiry/batch tracking, appointments, and restaurant tables with a kitchen screen.

-- ============================================================
-- Product batches (expiry tracking)
-- ============================================================
create table if not exists public.product_batches (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  store_id uuid not null references public.stores(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  batch_no text,
  expiry_date date,
  qty_received numeric(14,3) not null default 0,
  qty_remaining numeric(14,3) not null default 0 check (qty_remaining >= 0),
  cost_price numeric(14,2) not null default 0,
  purchase_id uuid references public.purchases(id) on delete set null,
  note text,
  received_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null
);
create index if not exists batches_store_product_idx on public.product_batches(store_id, product_id, expiry_date);
create index if not exists batches_tenant_expiry_idx on public.product_batches(tenant_id, expiry_date) where qty_remaining > 0;

-- Any stock that leaves (sale, count down, damage) is taken from the batch that
-- expires first (FEFO). Batch write-offs adjust their own batch and are skipped.
create or replace function public.consume_batches_fefo()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_left numeric(14,3);
  v_batch record;
  v_take numeric(14,3);
begin
  if new.qty_change >= 0 or new.reason = 'batch_writeoff' then return new; end if;
  v_left := -new.qty_change;
  for v_batch in
    select id, qty_remaining from public.product_batches
    where store_id = new.store_id and product_id = new.product_id and qty_remaining > 0
    order by expiry_date asc nulls last, received_at asc
    for update
  loop
    exit when v_left <= 0;
    v_take := least(v_left, v_batch.qty_remaining);
    update public.product_batches set qty_remaining = qty_remaining - v_take where id = v_batch.id;
    v_left := v_left - v_take;
  end loop;
  return new;
end;
$$;

drop trigger if exists stock_movement_consume_batches on public.stock_movements;
create trigger stock_movement_consume_batches after insert on public.stock_movements
  for each row execute function public.consume_batches_fefo();

-- ============================================================
-- Appointments
-- ============================================================
create table if not exists public.appointments (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  store_id uuid not null references public.stores(id) on delete cascade,
  customer_id uuid references public.customers(id) on delete set null,
  customer_name text not null,
  customer_phone text,
  product_id uuid references public.products(id) on delete set null,
  service_name text not null,
  employee_id uuid references public.employees(id) on delete set null,
  starts_at timestamptz not null,
  duration_minutes integer not null default 30 check (duration_minutes > 0),
  price numeric(14,2) not null default 0,
  status text not null default 'booked' check (status in ('booked','confirmed','completed','cancelled','no_show')),
  sale_id uuid references public.sales(id) on delete set null,
  note text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists appointments_store_time_idx on public.appointments(store_id, starts_at);

-- ============================================================
-- Restaurant tables, orders and kitchen tickets
-- ============================================================
create table if not exists public.dining_tables (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  store_id uuid not null references public.stores(id) on delete cascade,
  name text not null,
  area text,
  seats integer not null default 4 check (seats > 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists dining_tables_store_idx on public.dining_tables(store_id);

create table if not exists public.table_orders (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  store_id uuid not null references public.stores(id) on delete cascade,
  table_id uuid not null references public.dining_tables(id) on delete cascade,
  status text not null default 'open' check (status in ('open','closed','cancelled')),
  guests integer not null default 1,
  note text,
  opened_by uuid references auth.users(id) on delete set null,
  opened_at timestamptz not null default now(),
  closed_at timestamptz
);
create unique index if not exists table_orders_one_open_uq on public.table_orders(table_id) where status = 'open';
create index if not exists table_orders_store_idx on public.table_orders(store_id, status);

create table if not exists public.table_order_items (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  order_id uuid not null references public.table_orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  name text not null,
  qty numeric(14,3) not null check (qty > 0),
  unit_price numeric(14,2) not null default 0,
  tax_rate numeric(5,2) not null default 0,
  note text,
  kitchen_status text not null default 'new' check (kitchen_status in ('new','preparing','ready','served','void')),
  sale_id uuid references public.sales(id) on delete set null,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists table_order_items_order_idx on public.table_order_items(order_id);
create index if not exists table_order_items_kitchen_idx on public.table_order_items(tenant_id, kitchen_status);

-- ============================================================
-- Row level security
-- ============================================================
alter table public.product_batches enable row level security;
alter table public.appointments enable row level security;
alter table public.dining_tables enable row level security;
alter table public.table_orders enable row level security;
alter table public.table_order_items enable row level security;

do $$
declare t text;
begin
  foreach t in array array['product_batches','appointments','dining_tables','table_orders','table_order_items']
  loop
    execute format('drop policy if exists %I on public.%I', t || ' read', t);
    execute format('drop policy if exists %I on public.%I', t || ' write', t);
    execute format('create policy %I on public.%I for select using (public.is_member(tenant_id) or public.is_platform_admin())', t || ' read', t);
    execute format('create policy %I on public.%I for all using (public.is_member(tenant_id)) with check (public.is_member(tenant_id))', t || ' write', t);
  end loop;
end $$;

-- Audit trail for the records owners care about.
do $$
declare t text;
begin
  foreach t in array array['product_batches','appointments','dining_tables','table_orders']
  loop
    execute format('drop trigger if exists %I on public.%I', 'audit_' || t, t);
    execute format('create trigger %I after insert or update or delete on public.%I for each row execute function public.log_audit_change()', 'audit_' || t, t);
  end loop;
end $$;
