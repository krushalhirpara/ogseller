begin;
create function public.platform_admin() returns boolean stable language sql security definer set search_path='' as $$
select exists(select from public.profiles where id=auth.uid() and is_super_admin)
$$;
revoke all on function public.platform_admin() from public,anon;
grant execute on function public.platform_admin() to authenticated;
create table public.plans (
 name text primary key, rupees integer not null check(rupees between 0 and 999999),
 days integer not null check(days between 1 and 366),imports integer check(imports>0)
);
insert into public.plans values ('Free',0,30,5),('Starter',199,30,30),('Growth',499,30,100),('Professional',999,30,null),('Annual',4999,365,100);
create table public.subscriptions(
 business_id uuid primary key references public.businesses,
 plan text not null references public.plans, expires_at timestamptz not null,
 updated_at timestamptz default now()
);
create table public.sandbox_orders(
 id uuid primary key, business_id uuid not null references public.businesses,plan text not null references public.plans,
 rupees integer not null check(rupees>0), days integer not null check(days between 1 and 366),
 status text not null default 'CREATED',created_at timestamptz default now(),paid_at timestamptz
);
create index sandbox_business on public.sandbox_orders(business_id);
create table public.tickets(
 id uuid primary key default gen_random_uuid(),business_id uuid not null references public.businesses,
 category text not null check(length(category) between 1 and 60),priority text check(priority in ('Normal','Urgent')),
 message text not null check(length(message) between 1 and 2000),reply text check(length(reply)<=2000),
 status text default 'Open' check(status in ('Open','Review','Resolved')),
 created_at timestamptz default now(),updated_at timestamptz default now()
);
create index ticket_business on public.tickets(business_id);
create table public.coupons(code text primary key check(code ~ '^[A-Z0-9]{3,20}$'),discount integer not null check(discount between 1 and 90),expires date not null);
do $$ declare t text;
begin
 foreach t in array array['plans','subscriptions','sandbox_orders','tickets','coupons'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from public,anon,authenticated',t);
 execute format('grant select on public.%I to authenticated',t);
 execute format('create policy platform_read on public.%I for select using(public.platform_admin())',t);
 end loop;
end $$;
grant select on public.plans to anon;
create policy pricing on public.plans for select using(true);
create policy active_coupon on public.coupons for select to authenticated using(expires>=current_date);
create policy see_sub on public.subscriptions for select using(seller_private.role_for(business_id) is not null);
create policy see_payment on public.sandbox_orders for select using(seller_private.role_for(business_id)='owner');
create policy see_tickets on public.tickets for select using(seller_private.role_for(business_id) is not null);
create policy open_ticket on public.tickets for insert with check(seller_private.role_for(business_id) is not null);
create policy answer_ticket on public.tickets for update using(public.platform_admin());
create policy plan_admin on public.plans for update using(public.platform_admin());
create policy coupon_admin on public.coupons for all using(public.platform_admin()) with check(public.platform_admin());
grant update(rupees,imports) on public.plans to authenticated;
grant insert(code,discount,expires),update(discount,expires) on public.coupons to authenticated;
grant insert(business_id,category,priority,message),update(status,reply) on public.tickets to authenticated;
grant select,insert,update on public.sandbox_orders to service_role;
create trigger ticket_stamp before update on public.tickets for each row execute function seller_private.touch();
create trigger ticket_log after insert or update on public.tickets for each row execute function seller_private.log_change();
create trigger coupon_log after insert or update on public.coupons for each row execute function seller_private.log_change();
create trigger plans_log after update on public.plans for each row execute function seller_private.log_change();
create trigger payment_log after insert or update on public.sandbox_orders for each row execute function seller_private.log_change();
create trigger sub_log after insert or update on public.subscriptions for each row execute function seller_private.log_change();
create policy admin_logs on public.audit_logs for select using(public.platform_admin());
create function seller_private.limit_imports() returns trigger language plpgsql security definer set search_path='' as $$
declare quota integer;
begin
 perform 1 from public.businesses where id=new.business_id for update;
 select imports into quota from public.plans where name=coalesce((select plan from public.subscriptions where business_id=new.business_id and expires_at>now()),'Free');
 if quota is not null and (select count(*) from public.report_batches where business_id=new.business_id and created_at>=date_trunc('month',now(),'Asia/Kolkata'))>=quota then raise exception 'Monthly import limit';end if;
 return new;
end $$;
create trigger enforce_imports before insert on public.report_batches for each row execute function seller_private.limit_imports();
create function public.confirm_sandbox(payment uuid,paid_inr integer) returns boolean language plpgsql security definer set search_path='' as $$
declare item public.sandbox_orders;
begin
 update public.sandbox_orders set status='PAID',paid_at=now() where id=payment and rupees=paid_inr and paid_at is null returning * into item;
 if not found then return false;end if;
 insert into public.subscriptions as s(business_id,plan,expires_at) values(item.business_id,item.plan,now()+make_interval(days=>item.days))
 on conflict(business_id) do update set plan=item.plan,updated_at=now(),expires_at=(case when s.plan=item.plan then greatest(now(),s.expires_at) else now() end)+make_interval(days=>item.days);
 return true;
end $$;
revoke all on function public.confirm_sandbox(uuid,integer) from public,anon,authenticated;
grant execute on function public.confirm_sandbox(uuid,integer) to service_role;

create function public.admin_directory() returns table(profile_id uuid,display_name text,registered timestamptz,business_count bigint)
language sql stable security definer set search_path='' as $$
select p.id,p.full_name,p.created_at,count(m.business_id) from public.profiles p left join public.business_members m on p.id=m.user_id where public.platform_admin() group by p.id
$$;
create function public.admin_imports() returns table(channel text,category text,rows integer,created timestamptz,reversed boolean)
language sql stable security definer set search_path='' as $$
select marketplace,kind,row_count,created_at,rolled_back_at is not null from public.report_batches where public.platform_admin() order by created_at desc
$$;
revoke all on function public.admin_directory(),public.admin_imports() from public,anon;
grant execute on function public.admin_directory(),public.admin_imports() to authenticated;
commit;
