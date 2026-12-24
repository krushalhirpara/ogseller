begin;
alter table public.seller_connections
 drop constraint seller_connections_pkey,
 add column id uuid primary key default gen_random_uuid(),
 add column label text not null default 'Primary' check (length(trim(label)) between 1 and 50);
create unique index seller_connection_labels on public.seller_connections(business_id,provider,lower(label));
notify pgrst,'reload schema';
commit;
