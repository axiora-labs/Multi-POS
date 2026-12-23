-- MSME release: industry workspace settings, service/package catalog,
-- attendance notes, payroll runs and a complete per-shop audit trail.

alter table public.tenants
  add column if not exists business_settings jsonb not null default '{
    "modules": {"catalog": true, "suppliers": true, "purchases": true, "team": true, "credit": true, "money": true, "ai": true, "news": true},
    "catalog_label": "Inventory",
    "catalog_singular": "Product",
    "unit_options": ["pcs","kg","g","pack","bag","bottle","loaf","litre","ml","box","dozen","night","session","package"],
    "custom_categories": [],
    "item_types": ["product","service","package"]
  }'::jsonb;

alter table public.products
  add column if not exists kind text not null default 'product',
  add column if not exists duration_minutes integer not null default 0,
  add column if not exists description text;

alter table public.products drop constraint if exists products_kind_check;
alter table public.products add constraint products_kind_check check (kind in ('product','service','package'));

alter table public.shifts
  add column if not exists note text,
  add column if not exists status text not null default 'closed';

alter table public.shifts drop constraint if exists shifts_status_check;
alter table public.shifts add constraint shifts_status_check check (status in ('open','closed','corrected'));

create table if not exists public.payroll_runs (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  store_id uuid references public.stores(id) on delete set null,
  employee_id uuid not null references public.employees(id) on delete cascade,
  period_start date not null,
  period_end date not null,
  hours numeric(8,2) not null default 0,
  base_amount numeric(14,2) not null default 0,
  commission numeric(14,2) not null default 0,
  deductions numeric(14,2) not null default 0,
  net_amount numeric(14,2) not null default 0,
  status text not null default 'draft' check (status in ('draft','approved','paid')),
  paid_at timestamptz,
  note text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (tenant_id, employee_id, period_start)
);
create index if not exists payroll_tenant_period_idx on public.payroll_runs(tenant_id, period_start desc);

alter table public.payroll_runs enable row level security;
drop policy if exists "payroll read" on public.payroll_runs;
drop policy if exists "payroll write" on public.payroll_runs;
create policy "payroll read" on public.payroll_runs for select
  using (public.is_member(tenant_id) or public.is_platform_admin());
create policy "payroll write" on public.payroll_runs for all
  using (public.is_member(tenant_id)) with check (public.is_member(tenant_id));

-- One trigger function keeps every shop's audit trail consistent, including
-- edits made by server actions and by platform admins.
create or replace function public.log_audit_change()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_tenant uuid;
  v_before jsonb;
  v_after jsonb;
  v_target uuid;
begin
  v_tenant := coalesce((case when tg_op = 'DELETE' then old.tenant_id else new.tenant_id end), null);
  v_before := case when tg_op in ('UPDATE','DELETE') then to_jsonb(old) else null end;
  v_after := case when tg_op in ('INSERT','UPDATE') then to_jsonb(new) else null end;
  v_target := coalesce((case when tg_op = 'DELETE' then old.id else new.id end), null);
  if v_tenant is null then return coalesce(new, old); end if;
  insert into public.audit_log (tenant_id, actor_id, action, target_type, target_id, before, after)
  values (v_tenant, auth.uid(), lower(tg_op), tg_table_name, v_target, v_before, v_after);
  return coalesce(new, old);
end;
$$;

do $$
declare t text;
begin
  foreach t in array array['stores','products','customers','suppliers','employees','memberships','tenant_entitlements','purchases','expenses','other_incomes','credit_entries','shifts','leave_requests','sales','payments','payroll_runs']
  loop
    execute format('drop trigger if exists %I on public.%I', 'audit_' || t, t);
    execute format('create trigger %I after insert or update or delete on public.%I for each row execute function public.log_audit_change()', 'audit_' || t, t);
  end loop;
end $$;

create index if not exists audit_tenant_time_idx on public.audit_log(tenant_id, created_at desc);
create index if not exists audit_target_idx on public.audit_log(target_type, target_id);
