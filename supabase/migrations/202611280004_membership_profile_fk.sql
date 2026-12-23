-- Expose the member profile through PostgREST for the workspace team list.
alter table public.memberships
  drop constraint if exists memberships_user_profile_fkey;
alter table public.memberships
  add constraint memberships_user_profile_fkey
  foreign key (user_id) references public.profiles(id) on delete cascade;
notify pgrst, 'reload schema';
