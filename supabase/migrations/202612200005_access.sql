begin;
alter table public.profiles add column suspended boolean not null default false;
alter table public.subscriptions add column trial boolean not null default false;
alter table public.plans add constraint free_stays_free check((name='Free' and rupees=0) or (name<>'Free' and rupees>0));
create function public.access_enabled() returns boolean stable language sql security definer set search_path='' as $$
 select auth.uid() is not null and not exists(select from public.profiles where id=auth.uid() and suspended)
$$;
revoke all on function public.access_enabled() from public,anon;
grant execute on function public.access_enabled() to authenticated;
do $$ declare t text;
begin
foreach t in array array['profiles','businesses','business_members','marketplace_accounts','business_settings','user_preferences','notifications','audit_logs','seller_entries','report_batches','subscriptions','sandbox_orders','tickets','ticket_messages','coupons'] loop
execute format('create policy active_account on public.%I as restrictive for all to authenticated using(public.access_enabled()) with check(public.access_enabled())',t);
end loop;
end $$;
create function seller_private.require_active() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is not null and not public.access_enabled() then raise exception 'Account suspended';end if;
 if tg_op='DELETE' then return old;end if;
 return new;
end $$;
do $$ declare t text;
begin
foreach t in array array['businesses','marketplace_accounts','report_batches','business_members'] loop
execute format('create trigger check_account before insert or update or delete on public.%I for each row execute function seller_private.require_active()',t);
end loop;
end $$;
create function public.manage_account(target uuid,blocked boolean) returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.platform_admin() or target=auth.uid() then raise exception 'Admin required';end if;
 update public.profiles set suspended=blocked where id=target and not is_super_admin;
 if not found then raise exception 'Account unavailable';end if;
 insert into public.audit_logs(actor,event) values(auth.uid(),case when blocked then 'suspend ' else 'restore ' end||target);
end $$;
create function public.assign_plan(b uuid,tier text,duration int,is_trial boolean) returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.platform_admin() or duration not between 1 and 730 then raise exception 'Invalid assignment';end if;
 insert into public.subscriptions(business_id,plan,expires_at,trial) values(b,tier,now()+make_interval(days=>duration),is_trial)
 on conflict(business_id) do update set expires_at=excluded.expires_at,plan=excluded.plan,trial=excluded.trial,updated_at=now();
 insert into public.notifications(business_id,user_id,message) select b,user_id,'Plan assigned: '||tier from public.business_members where business_id=b and role='owner';
end $$;
create function public.end_plan(b uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.access_enabled() or not exists(select from public.business_members where user_id=auth.uid() and business_id=b and role='owner') then raise exception 'Owner required'; end if;
 update public.subscriptions set expires_at=now(),updated_at=now() where business_id=b and expires_at>now();
end $$;
create function seller_private.end_trial() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.paid_at is not null and old.paid_at is null then
 update public.subscriptions set trial=false where business_id=new.business_id and trial;
 end if;
 return new;
end $$;
create trigger checkout_trial after update on public.sandbox_orders for each row execute function seller_private.end_trial();
revoke all on function public.manage_account(uuid,boolean), public.assign_plan(uuid,text,integer,boolean),public.end_plan(uuid) from public,anon;
grant execute on function public.manage_account(uuid,boolean), public.assign_plan(uuid,text,integer,boolean),public.end_plan(uuid) to authenticated;
commit;
