begin;
create table public.seller_connections (
 business_id uuid references public.businesses(id) on delete cascade,
 provider text check(provider in ('amazon','flipkart')),
 credential text not null,
 primary key (business_id,provider)
);
alter table public.seller_connections enable row level security;
revoke all on public.seller_connections from public,anon,authenticated;
grant select,insert,update,delete on public.seller_connections to service_role;
create policy server_connections on public.seller_connections
 for all to service_role using (true) with check (true);
notify pgrst,'reload schema';
commit;
