begin;
-- Optional provider-side guard. Enable the Before User Created hook after
-- configuring the registration server. No changes to existing identities.
create table seller_private.google_signup_intents (
 email_hash bytea primary key,
 expires_at timestamptz not null
);
revoke all on seller_private.google_signup_intents from public, anon, authenticated;
create index google_signup_expiry on seller_private.google_signup_intents(expires_at);

create function public.begin_google_signup(address text) returns void
language plpgsql security definer set search_path='' as $$
begin
 if address is null or length(address) not between 3 and 254 or position('@' in address)<2 then
   raise exception 'Invalid signup address';
 end if;
 delete from seller_private.google_signup_intents where expires_at<=now();
 insert into seller_private.google_signup_intents values
 (sha256(convert_to(lower(trim(address)), 'UTF8')),now()+interval '10 minutes')
 on conflict(email_hash) do update set expires_at=excluded.expires_at;
end $$;
revoke all on function public.begin_google_signup(text) from public, anon, authenticated;
grant execute on function public.begin_google_signup(text) to service_role;

create function public.check_google_signup(event jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
 if event#>>'{user,app_metadata,provider}'='google'
    or (event#>'{user,app_metadata,providers}') ? 'google' then
    delete from seller_private.google_signup_intents
      where email_hash=sha256(convert_to(lower(trim(event#>>'{user,email}')), 'UTF8'))
      and expires_at>now();
    if not found then
      return '{"error":{"http_code":403,"message":"Start Google signup on the OgSeller registration page."}}'::jsonb;
    end if;
 end if;
 return '{}'::jsonb;
end $$;
revoke all on function public.check_google_signup(jsonb) from public, anon, authenticated;
grant execute on function public.check_google_signup(jsonb) to supabase_auth_admin;
commit;
