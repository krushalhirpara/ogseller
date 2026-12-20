begin;
create schema if not exists seller_private;
revoke all on schema seller_private from public;
grant usage on schema seller_private to authenticated;

create table public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 full_name text not null check(length(full_name) between 1 and 120),
 mobile text check(mobile ~ '^[6-9][0-9]{9}$'),
 is_super_admin boolean not null default false
);
create table public.businesses (
 id uuid primary key default gen_random_uuid(),
 name text not null check(length(trim(name)) between 1 and 150),
 business_type text not null check(length(business_type) between 1 and 80),
 owner_name text not null check(length(owner_name) between 1 and 120),
 mobile text not null check(mobile ~ '^[6-9][0-9]{9}$'),
 email text not null check(email ~ '^[^ @]+@[^ @]+[.][^ @]+$'),
 gstin text check(gstin ~ '^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][0-9A-Z]Z[0-9A-Z]$'),
 address text not null check(length(address) between 1 and 500),
 state text not null check(length(state) between 1 and 100),
 city text not null check(length(city) between 1 and 100),
 pin text not null check(pin ~ '^[1-9][0-9]{5}$')
);
create table public.business_members (
 business_id uuid references public.businesses on delete cascade,
 user_id uuid references public.profiles on delete restrict,
 role text not null check(role in ('owner','manager','accountant','viewer')),
 primary key(business_id,user_id)
);
create index member_lookup on public.business_members(user_id);
create unique index single_owner on public.business_members(business_id) where role='owner';
create table public.marketplace_accounts (
 business_id uuid references public.businesses on delete cascade,
 marketplace text check(marketplace in ('Amazon','Meesho','Flipkart','Myntra')),
 primary key(business_id,marketplace)
);
create table public.business_settings (
 business_id uuid primary key references public.businesses on delete cascade,
 currency text not null default 'INR' check(currency='INR'),
 timezone text not null default 'Asia/Kolkata' check(timezone='Asia/Kolkata'),
 financial_year_start int not null default 4 check(financial_year_start=4),
 packaging numeric(12,2) not null check(packaging between 0 and 9999999999.99),
 expense_mode text not null check(expense_mode in ('Manual','Per order','Monthly'))
);
create table public.user_preferences (
 user_id uuid primary key references public.profiles on delete cascade,
 business_id uuid,
 foreign key(business_id,user_id) references public.business_members on delete set null (business_id)
);
create table public.notifications (
 id uuid primary key default gen_random_uuid(),
 business_id uuid not null,user_id uuid not null,
 foreign key(business_id,user_id) references public.business_members on delete cascade,
 message text not null, read_at timestamptz
);
create index notify_lookup on public.notifications(user_id,business_id);
create table public.audit_logs (
 id uuid primary key default gen_random_uuid(),
 business_id uuid references public.businesses on delete cascade,
 actor uuid references auth.users on delete set null,
 event text not null
);
create index audit_lookup on public.audit_logs(business_id);

create function seller_private.touch() returns trigger language plpgsql set search_path='' as $$
begin new.updated_at=now(); return new; end $$;
do $$
declare t text;
begin
foreach t in array array['profiles','businesses','business_members','marketplace_accounts','business_settings','user_preferences','notifications','audit_logs'] loop
 execute format('alter table public.%I add created_at timestamptz not null default now(), add updated_at timestamptz not null default now()',t);
 execute format('create trigger stamp before update on public.%I for each row execute function seller_private.touch()',t);
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from public, anon, authenticated',t);
 execute format('grant select on public.%I to authenticated',t);
end loop;
end $$;

create function seller_private.role_for(b uuid) returns text stable language sql security definer set search_path='' as $$
 select case when exists(select from public.profiles where id=auth.uid() and is_super_admin)
 then 'super_admin' else (select role from public.business_members where user_id=auth.uid() and business_id=b) end
$$;
revoke all on function seller_private.role_for(uuid) from public,anon;
grant execute on function seller_private.role_for(uuid) to authenticated;

-- Column grants below exclude is_super_admin from both insert and update.
create policy own_profile on public.profiles for all using(id=auth.uid()) with check(id=auth.uid());
grant insert(id,full_name,mobile), update(full_name,mobile) on public.profiles to authenticated;
create policy own_preferences on public.user_preferences for all using(user_id=auth.uid()) with check(user_id=auth.uid());
grant insert(user_id,business_id),update(business_id) on public.user_preferences to authenticated;
create policy own_notices on public.notifications for all using(user_id=auth.uid());
grant update(read_at) on public.notifications to authenticated;
create policy audit on public.audit_logs for select using(seller_private.role_for(business_id) in ('owner','super_admin'));
create policy read_company on public.businesses for select using(seller_private.role_for(id) is not null);
create policy edit_company on public.businesses for update using(seller_private.role_for(id) in ('owner','manager','super_admin'));
grant update(name,business_type,owner_name,mobile,email,gstin,address,state,city,pin) on public.businesses to authenticated;
create policy read_team on public.business_members for select using(seller_private.role_for(business_id) is not null);
create policy manage_team on public.business_members for all
 using(seller_private.role_for(business_id) in ('owner','super_admin') and role<>'owner' and user_id<>auth.uid())
 with check(seller_private.role_for(business_id) in ('owner','super_admin') and role<>'owner' and user_id<>auth.uid());
grant insert(business_id,user_id,role),update(role),delete on public.business_members to authenticated;
create policy read_accounts on public.marketplace_accounts for select using(seller_private.role_for(business_id) is not null);
create policy read_settings on public.business_settings for select using(seller_private.role_for(business_id) is not null);
create policy edit_settings on public.business_settings for update using(seller_private.role_for(business_id) in ('owner','manager','accountant','super_admin'));
grant update(packaging,expense_mode) on public.business_settings to authenticated;

create function public.set_markets(b uuid, channels text[]) returns void language plpgsql security definer set search_path='' as $$
begin
 if coalesce(seller_private.role_for(b),'') not in ('manager','owner','super_admin') or coalesce(cardinality(channels),0) not between 1 and 4 then raise exception 'Invalid channels or access'; end if;
 perform 1 from public.businesses where id=b for update;
 delete from public.marketplace_accounts where business_id=b;
 insert into public.marketplace_accounts select b,unnest(channels);
end $$;

create function public.create_workspace(info jsonb,channels text[],cost numeric,mode text) returns uuid language plpgsql security definer set search_path='' as $$
declare b uuid; u uuid:=auth.uid();
begin
 if not exists(select from auth.users where id=u and email_confirmed_at is not null) then raise exception 'Verification required'; end if;
 insert into public.profiles(id,full_name,mobile) values(u,info->>'owner_name',info->>'mobile') on conflict do nothing;
 insert into public.businesses(name,business_type,owner_name,mobile,email,gstin,address,state,city,pin)
 values(info->>'name',info->>'business_type',info->>'owner_name',info->>'mobile',info->>'email',nullif(info->>'gstin',''),info->>'address',info->>'state',info->>'city',info->>'pin') returning id into b;
 insert into public.business_members(business_id,user_id,role) values(b,u,'owner');
 insert into public.business_settings(business_id,packaging,expense_mode) values(b,cost,mode);
 perform public.set_markets(b,channels);
 insert into public.user_preferences(user_id,business_id) values(u,b) on conflict(user_id) do update set business_id=b;
 insert into public.notifications(business_id,user_id,message) values(b,u,'Business setup complete. Review your marketplace settings.');
 return b;
end $$;
revoke all on function public.create_workspace(jsonb,text[],numeric,text),public.set_markets(uuid,text[]) from public,anon;
grant execute on function public.create_workspace(jsonb,text[],numeric,text),public.set_markets(uuid,text[]) to authenticated;

create function seller_private.log_change() returns trigger language plpgsql security definer set search_path='' as $$
declare r jsonb:=case when tg_op='DELETE' then to_jsonb(old) else to_jsonb(new) end;
begin
 insert into public.audit_logs(business_id,actor,event) values(
 (case when tg_table_name='businesses' then r->>'id' else r->>'business_id' end)::uuid,auth.uid(),tg_table_name||'.'||tg_op);
 return null;
end $$;
create trigger company_log after insert or update on public.businesses for each row execute function seller_private.log_change();
create trigger member_log after insert or update or delete on public.business_members for each row execute function seller_private.log_change();
create trigger settings_log after insert or update on public.business_settings for each row execute function seller_private.log_change();
create trigger markets_log after insert or delete on public.marketplace_accounts for each row execute function seller_private.log_change();
commit;
