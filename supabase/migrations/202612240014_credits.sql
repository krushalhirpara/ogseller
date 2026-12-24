begin;
create table public.credit_recharges (
 id text primary key check(id ~ '^order_[A-Za-z0-9]+$'),
 business_id uuid not null references public.businesses,
 base integer not null, credits integer not null, rupees integer not null,
 created_at timestamptz not null default now(), paid_at timestamptz,
 check (rupees*100=base*118 and (base,credits) in
 ((1000,667),(3000,2400),(5000,5000),(10000,11111),(25000,31250),(50000,71429),(100000,200000)))
);
create index recharge_history on public.credit_recharges(business_id,created_at desc);
create table public.credit_wallets (
 business_id uuid primary key references public.businesses,
 balance bigint not null check(balance>=0)
);
create table seller_private.order_debits (
 batch_id uuid not null, line integer not null,
 primary key(batch_id,line),
 foreign key(batch_id,line) references public.seller_entries
);
alter table public.credit_recharges enable row level security;
alter table public.credit_wallets enable row level security;
revoke all on public.credit_recharges,public.credit_wallets from public,anon,authenticated;
revoke all on seller_private.order_debits from public,anon,authenticated;
grant select on public.credit_recharges,public.credit_wallets to authenticated;
grant select,insert on public.credit_recharges to service_role;
create policy server_recharges on public.credit_recharges for all to service_role using(true) with check(true);
create policy owner_recharges on public.credit_recharges for select to authenticated
 using(public.access_enabled() and seller_private.role_for(business_id) in ('owner','super_admin'));
create policy member_balance on public.credit_wallets for select to authenticated
 using(public.access_enabled() and seller_private.role_for(business_id) is not null);

create function public.confirm_recharge(payment text, paid_inr integer) returns boolean
language plpgsql security definer set search_path='' as $$
declare item public.credit_recharges;
begin
 update public.credit_recharges set paid_at=now()
 where id=payment and rupees=paid_inr and paid_at is null returning * into item;
 if not found then return exists(select from public.credit_recharges where id=payment and rupees=paid_inr and paid_at is not null); end if;
 perform 1 from public.businesses where id=item.business_id for update;
 insert into public.credit_wallets as w(business_id,balance) values(item.business_id,item.credits)
 on conflict(business_id) do update set balance=w.balance+excluded.balance;
 return true;
end $$;
revoke all on function public.confirm_recharge(text,integer) from public,anon,authenticated;
grant execute on function public.confirm_recharge(text,integer) to service_role;

-- Preserve the existing free/legacy import rules until a business buys credits.
create or replace function seller_private.limit_imports() returns trigger language plpgsql security definer set search_path='' as $$
declare quota integer;
begin
 perform 1 from public.businesses where id=new.business_id for update;
 if exists(select from public.credit_wallets where business_id=new.business_id) then return new; end if;
 select imports into quota from public.plans where name=coalesce((select plan from public.subscriptions where business_id=new.business_id and expires_at>now()),'Free');
 if quota is not null and (select count(*) from public.report_batches where business_id=new.business_id and created_at>=date_trunc('month',now(),'Asia/Kolkata'))>=quota then raise exception 'Monthly import limit';end if;
 return new;
end $$;
create function seller_private.charge_orders() returns trigger language plpgsql security definer set search_path='' as $$
declare usage record;
begin
 if tg_op='INSERT' then
  for usage in select e.business_id,count(*) as qty from changed e join public.credit_wallets w using(business_id)
    where e.kind='Order' and not e.reversed and lower(trim(coalesce(e.details->>'status',''))) not in ('cancelled','canceled') group by e.business_id
  loop
   update public.credit_wallets set balance=balance-usage.qty where business_id=usage.business_id and balance>=usage.qty;
   if not found then raise exception 'Insufficient order credits. Recharge before importing.'; end if;
   insert into seller_private.order_debits select batch_id,line from changed where business_id=usage.business_id and kind='Order' and not reversed and lower(trim(coalesce(details->>'status',''))) not in ('cancelled','canceled');
  end loop;
 else
  with refunds as (
   delete from seller_private.order_debits d using changed e where e.batch_id=d.batch_id and e.line=d.line and e.reversed returning e.business_id
  ), amounts as (select business_id,count(*) qty from refunds group by business_id)
  update public.credit_wallets w set balance=balance+a.qty from amounts a where w.business_id=a.business_id;
 end if;
 return null;
end $$;
create trigger charge_order_import after insert on public.seller_entries referencing new table as changed for each statement execute function seller_private.charge_orders();
create trigger restore_order_credits after update on public.seller_entries referencing new table as changed for each statement execute function seller_private.charge_orders();
notify pgrst,'reload schema';
commit;
