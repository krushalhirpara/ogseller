begin;
create table public.razorpay_orders (
 id text primary key, business_id uuid not null references public.businesses,
 plan text not null references public.plans, rupees integer not null check(rupees>0),
 days integer not null check(days between 1 and 366),
 created_at timestamptz not null default now(), paid_at timestamptz
);
create index razorpay_business on public.razorpay_orders(business_id,created_at);
alter table public.razorpay_orders enable row level security;
revoke all on public.razorpay_orders from public,anon,authenticated;
grant select on public.razorpay_orders to authenticated;
grant select,insert on public.razorpay_orders to service_role;
create policy read_razorpay on public.razorpay_orders for select to authenticated
using(public.access_enabled() and (seller_private.role_for(business_id)='owner' or public.platform_admin()));

create function public.confirm_razorpay(payment text,paid_inr integer) returns boolean
language plpgsql security definer set search_path='' as $$
declare item public.razorpay_orders;
begin
 update public.razorpay_orders set paid_at=now()
 where id=payment and rupees=paid_inr and paid_at is null returning * into item;
 if not found then return exists(select from public.razorpay_orders where id=payment and rupees=paid_inr and paid_at is not null); end if;
 insert into public.subscriptions as s(business_id,plan,expires_at,trial)
 values(item.business_id,item.plan,now()+make_interval(days=>item.days),false)
 on conflict(business_id) do update set plan=item.plan,trial=false,updated_at=now(),
 expires_at=(case when s.plan=item.plan then greatest(now(),s.expires_at) else now() end)+make_interval(days=>item.days);
 return true;
end $$;
revoke all on function public.confirm_razorpay(text,integer) from public,anon,authenticated;
grant execute on function public.confirm_razorpay(text,integer) to service_role;
commit;
