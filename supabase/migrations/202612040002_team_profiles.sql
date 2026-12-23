-- Owners and managers need names/emails for team records and the audit trail.
-- Members of the same tenant can read each other's basic profile.
drop policy if exists "profiles team read" on public.profiles;
create policy "profiles team read" on public.profiles for select using (
  exists (
    select 1
    from public.memberships mine
    join public.memberships theirs on theirs.tenant_id = mine.tenant_id
    where mine.user_id = auth.uid() and theirs.user_id = profiles.id
  )
);
