-- RLS view hardening, tenant profiles and a real daily series for the dashboard.

alter view public.v_credit_balances set (security_invoker = true);
alter view public.v_low_stock set (security_invoker = true);

drop policy if exists "profiles tenant read" on public.profiles;
create policy "profiles tenant read" on public.profiles for select using (
  exists (
    select 1 from public.memberships m
    where m.user_id = public.profiles.id and public.is_member(m.tenant_id)
  )
);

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
    'product_count', coalesce((select count(*) from public.products where tenant_id=v_tenant and is_active),0),
    'customer_count', coalesce((select count(*) from public.customers where tenant_id=v_tenant and is_active),0),
    'today_sales', coalesce((select sum(total) from public.sales where store_id=p_store_id and status='completed' and created_at::date=current_date),0),
    'today_count', coalesce((select count(*) from public.sales where store_id=p_store_id and status='completed' and created_at::date=current_date),0),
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
    'products', coalesce((
      select jsonb_agg(jsonb_build_object('name',p.name,'category',p.category,'unit',p.unit,'price',p.price,'stock',coalesce(sl.quantity,0)) order by p.name)
      from public.products p
      left join public.stock_levels sl on sl.product_id=p.id and sl.store_id=p_store_id
      where p.tenant_id=v_tenant and p.is_active
      limit 60
    ),'[]'::jsonb),
    'customers_due', coalesce((
      select jsonb_agg(jsonb_build_object('name',c.name,'phone',c.phone,'balance',b.balance) order by b.balance desc)
      from public.customers c
      join (select customer_id, sum(case when type='charge' then amount when type='payment' then -amount else amount end) as balance
            from public.credit_entries where tenant_id=v_tenant group by customer_id) b on b.customer_id=c.id
      where c.tenant_id=v_tenant and b.balance > 0
      limit 20
    ),'[]'::jsonb),
    'recent_sales', coalesce((
      select jsonb_agg(jsonb_build_object('receipt',receipt_no,'total',total,'method',payment_method,'at',created_at) order by created_at desc)
      from (select receipt_no,total,payment_method,created_at from public.sales where store_id=p_store_id and status='completed' order by created_at desc limit 8) x
    ),'[]'::jsonb),
    'top_products', coalesce((select jsonb_agg(jsonb_build_object('name',name,'qty',qty,'revenue',revenue)) from (
      select si.name, sum(si.qty)::numeric as qty, sum(si.line_total)::numeric as revenue
      from public.sale_items si join public.sales s on s.id=si.sale_id
      where s.store_id=p_store_id and s.status='completed' and s.created_at >= current_date-30
      group by si.name order by revenue desc limit 5) t),'[]'::jsonb),
    'week_series', coalesce((
      select jsonb_agg(jsonb_build_object('date', d::date, 'total', coalesce(s.total,0)) order by d)
      from generate_series(current_date-6, current_date, interval '1 day') d
      left join (
        select created_at::date as day, sum(total) as total
        from public.sales
        where store_id=p_store_id and status='completed' and created_at >= current_date-6
        group by 1
      ) s on s.day = d::date
    ),'[]'::jsonb)
  ) into v_result;
  return v_result;
end;
$$;
