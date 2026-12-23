-- AI run log (for rate limits and cost visibility), credit-limit guard and loyalty accrual.

create table if not exists public.ai_runs (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  store_id uuid references public.stores(id) on delete set null,
  kind text not null default 'brief',
  model text,
  provider text default 'deepseek',
  tokens integer default 0,
  cost_lkr numeric(14,4) default 0,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists ai_runs_tenant_time on public.ai_runs(tenant_id, created_at desc);
alter table public.ai_runs enable row level security;
create policy "ai runs member read" on public.ai_runs for select using (public.is_member(tenant_id) or public.is_platform_admin());
create policy "ai runs member write" on public.ai_runs for insert with check (public.is_member(tenant_id));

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
  v_limit numeric(14,2);
  v_balance numeric(14,2);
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
  if v_due > 0 then
    select credit_limit into v_limit from public.customers where id=p_customer_id and tenant_id=v_tenant;
    select coalesce(sum(case when type='charge' then amount when type='payment' then -amount else amount end),0)
      into v_balance from public.credit_entries where tenant_id=v_tenant and customer_id=p_customer_id;
    if coalesce(v_limit,0) > 0 and coalesce(v_balance,0) + v_due > v_limit then
      raise exception 'credit limit exceeded: balance %, new bill %, limit %', coalesce(v_balance,0), v_due, v_limit;
    end if;
  end if;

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
    values (v_tenant, p_customer_id, v_sale.id, 'charge', v_due, (current_date + interval '30 days')::date, 'Credit sale ' || v_sale.receipt_no, auth.uid());
  end if;
  if p_customer_id is not null then
    update public.customers set loyalty_points = loyalty_points + greatest(0, floor(v_total/100))::int where id=p_customer_id and tenant_id=v_tenant;
  end if;

  select jsonb_build_object(
    'sale', to_jsonb(v_sale),
    'items', coalesce((select jsonb_agg(to_jsonb(si) order by si.created_at) from public.sale_items si where si.sale_id=v_sale.id),'[]'::jsonb)
  ) into v_result;
  return v_result;
end;
$$;
