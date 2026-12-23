-- Store-level read scoping for cashier/store roles.
-- Owners, managers and platform admins keep tenant-wide visibility; a member
-- assigned to one store only reads that store's operational rows.

drop policy if exists "sales read" on public.sales;
create policy "sales store read" on public.sales for select using (
  public.is_owner(tenant_id) or public.has_store(store_id) or public.is_platform_admin()
);
drop policy if exists "stock read" on public.stock_levels;
create policy "stock store read" on public.stock_levels for select using (
  public.is_owner(tenant_id) or public.has_store(store_id) or public.is_platform_admin()
);
drop policy if exists "movements read" on public.stock_movements;
create policy "movements store read" on public.stock_movements for select using (
  public.is_owner(tenant_id) or public.has_store(store_id) or public.is_platform_admin()
);
drop policy if exists "sale items read" on public.sale_items;
create policy "sale items store read" on public.sale_items for select using (
  exists (select 1 from public.sales s where s.id=sale_id and (public.is_owner(s.tenant_id) or public.has_store(s.store_id) or public.is_platform_admin()))
);
drop policy if exists "payments read" on public.payments;
create policy "payments store read" on public.payments for select using (
  exists (select 1 from public.sales s where s.id=sale_id and (public.is_owner(s.tenant_id) or public.has_store(s.store_id) or public.is_platform_admin()))
);
drop policy if exists "purchases read" on public.purchases;
create policy "purchases store read" on public.purchases for select using (
  public.is_owner(tenant_id) or public.has_store(store_id) or public.is_platform_admin()
);
drop policy if exists "purchase items read" on public.purchase_items;
create policy "purchase items store read" on public.purchase_items for select using (
  exists (select 1 from public.purchases p where p.id=purchase_id and (public.is_owner(p.tenant_id) or public.has_store(p.store_id) or public.is_platform_admin()))
);
drop policy if exists "documents read" on public.documents;
create policy "documents store read" on public.documents for select using (
  public.is_owner(tenant_id) or (store_id is not null and public.has_store(store_id)) or public.is_platform_admin()
);
drop policy if exists "document items read" on public.document_items;
create policy "document items store read" on public.document_items for select using (
  exists (select 1 from public.documents d where d.id=document_id and (public.is_owner(d.tenant_id) or (d.store_id is not null and public.has_store(d.store_id)) or public.is_platform_admin()))
);
drop policy if exists "shifts read" on public.shifts;
create policy "shifts store read" on public.shifts for select using (
  public.is_owner(tenant_id) or public.has_store(store_id) or public.is_platform_admin()
);
drop policy if exists "briefs read" on public.ai_briefs;
create policy "briefs store read" on public.ai_briefs for select using (
  public.is_owner(tenant_id) or public.has_store(store_id) or public.is_platform_admin()
);
