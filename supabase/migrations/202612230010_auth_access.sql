begin;
-- Restrictive policies from migration 005 call this for each authenticated user.
create or replace function public.access_enabled() returns boolean
stable language sql security definer set search_path='' as $$
 select exists (
  select from auth.users u where u.id=auth.uid()
  and u.email_confirmed_at is not null
  and (u.banned_until is null or u.banned_until<=now())
  and (u.raw_app_meta_data->>'suspended') is distinct from 'true'
 ) and not exists(select from public.profiles where id=auth.uid() and suspended)
$$;
create or replace function public.platform_admin() returns boolean
stable language sql security definer set search_path='' as $$
 select public.access_enabled() and exists(
  select from public.profiles where id=auth.uid() and is_super_admin)
$$;
create or replace function seller_private.role_for(b uuid) returns text
stable language sql security definer set search_path='' as $$
 select case when not public.access_enabled() then null
 when public.platform_admin() then 'super_admin'
 else (select role from public.business_members where user_id=auth.uid() and business_id=b) end
$$;
create policy verified_jobs on public.import_jobs as restrictive for all to authenticated
 using(public.access_enabled()) with check(public.access_enabled());
commit;
