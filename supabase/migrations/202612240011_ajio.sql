begin;
set local lock_timeout = '5s';
alter table public.marketplace_accounts drop constraint if exists marketplace_accounts_marketplace_check,
  add constraint marketplace_accounts_marketplace_check check (marketplace in ('Amazon','Flipkart','Meesho','Myntra','AJIO'));
alter table public.report_batches drop constraint if exists report_batches_marketplace_check,
  add constraint report_batches_marketplace_check check (marketplace in ('Amazon','Flipkart','Meesho','Myntra','AJIO'));
create or replace function public.set_markets(b uuid, channels text[]) returns void language plpgsql security definer set search_path='' as $$
begin
 if coalesce(seller_private.role_for(b),'') not in ('manager','owner','super_admin') or coalesce(cardinality(channels),0) not between 1 and 5 then raise exception 'Invalid channels or access'; end if;
 perform 1 from public.businesses where id=b for update;
 delete from public.marketplace_accounts where business_id=b;
 insert into public.marketplace_accounts select b,unnest(channels);
end $$;
commit;
