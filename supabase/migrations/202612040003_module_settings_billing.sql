-- Per-module settings and a launch-safe plan request flow.

alter table public.tenants
  add column if not exists module_settings jsonb not null default '{
    "sell": {"payment_methods":["cash","card","qr","credit"],"require_customer_for_credit":true,"show_out_of_stock":true,"low_stock_alert":true},
    "catalog": {"default_unit":"pcs","default_tax_rate":0,"default_reorder_level":5,"default_track_stock":true},
    "customers": {"default_credit_limit":0,"credit_reminder_days":30,"whatsapp_reminders":true,"require_phone_for_credit":true},
    "team": {"default_leave_allowance":14,"overtime_after_hours":8,"payroll_day":25,"require_clock_in":true},
    "suppliers": {"default_payment_terms":30,"default_lead_time_days":3,"auto_update_cost":true},
    "money": {"expense_categories":["Rent","Utilities","Transport","Salaries","Stock","Marketing","Other"],"income_categories":["Rent","Services","Scrap","Other"],"default_payment_method":"cash"},
    "ai": {"language":"en","tone":"concise","include_weather":true,"include_news":true}
  }'::jsonb;

create table if not exists public.billing_requests (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  plan text not null references public.plans(code),
  amount_lkr numeric(14,2) not null default 0,
  status text not null default 'pending' check (status in ('pending','approved','rejected','cancelled')),
  contact_name text,
  contact_phone text,
  contact_email text,
  note text,
  admin_note text,
  requested_by uuid references auth.users(id) on delete set null,
  decided_by uuid references auth.users(id) on delete set null,
  decided_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists billing_requests_status_idx on public.billing_requests(status, created_at desc);
create index if not exists billing_requests_tenant_idx on public.billing_requests(tenant_id, created_at desc);

alter table public.billing_requests enable row level security;
drop policy if exists "billing requests member read" on public.billing_requests;
drop policy if exists "billing requests owner write" on public.billing_requests;
create policy "billing requests member read" on public.billing_requests for select
  using (public.is_member(tenant_id) or public.is_platform_admin());
create policy "billing requests owner write" on public.billing_requests for insert
  with check (public.is_owner(tenant_id));
create policy "billing requests platform update" on public.billing_requests for update
  using (public.is_platform_admin()) with check (public.is_platform_admin());

drop trigger if exists audit_billing_requests on public.billing_requests;
create trigger audit_billing_requests after insert or update or delete on public.billing_requests
  for each row execute function public.log_audit_change();
