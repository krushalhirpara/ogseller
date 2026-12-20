begin;
alter table public.businesses add column brand text check(length(brand)<=120);
grant update(brand) on public.businesses to authenticated;
create function public.create_seller_workspace(info jsonb,channels text[],cost numeric,mode text) returns uuid language plpgsql security invoker set search_path='' as $$
declare b uuid;
begin
 b:=public.create_workspace(info,channels,cost,mode);
 update public.businesses set brand=info->>'brand' where id=b;
 return b;
end $$;
revoke all on function public.create_seller_workspace(jsonb,text[],numeric,text) from public,anon;
grant execute on function public.create_seller_workspace(jsonb,text[],numeric,text) to authenticated;

create table public.report_batches(
 id uuid primary key default gen_random_uuid(),
 business_id uuid not null references public.businesses,
 marketplace text not null check(marketplace in ('Meesho','Amazon','Myntra','Flipkart')),
 kind text not null check(kind in ('Order','Payment','Bank','Product','Stock','Expense','Claim','Supplier','Purchase','Refund','Rate','Supplier payment')),
 fingerprint text not null check(fingerprint ~ '^[0-9a-f]{64}$'),
 source text not null check(length(source) between 1 and 300),
 mapping jsonb not null default '{}',
 imported_by uuid not null references auth.users,
 created_at timestamptz default now() not null,
 rolled_back_at timestamptz,
 row_count int not null check(row_count between 1 and 10000),
 unique(business_id,id,marketplace,kind)
);
create unique index batch_dedup on public.report_batches(business_id,marketplace,kind,fingerprint) where rolled_back_at is null;
create table public.seller_entries(
 business_id uuid not null, batch_id uuid not null, marketplace text not null, kind text not null,
 line int not null check(line>0), reference text not null check(length(trim(reference)) between 1 and 150),
 posted date not null, details jsonb not null check(jsonb_typeof(details)='object'),
 reversed boolean not null default false,
 primary key(batch_id,line),
 foreign key(business_id,batch_id,marketplace,kind) references public.report_batches(business_id,id,marketplace,kind)
);
create unique index entry_dedup on public.seller_entries(business_id,marketplace,kind,reference) where not reversed;
create index seller_history on public.seller_entries(business_id,posted,batch_id,line) where not reversed;
alter table public.report_batches enable row level security;
alter table public.seller_entries enable row level security;
revoke all on public.report_batches,public.seller_entries from public,anon,authenticated;
grant select on public.report_batches,public.seller_entries to authenticated;
create policy member_batches on public.report_batches for select using(exists(select from public.business_members m where m.user_id=auth.uid() and m.business_id=report_batches.business_id));
create policy member_entries on public.seller_entries for select using(exists(select from public.business_members m where m.user_id=auth.uid() and m.business_id=seller_entries.business_id));
create function public.post_report(b uuid,channel text,category text,digest text,filename text,template jsonb,records jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare batch uuid;
begin
 if not exists(select from public.business_members where business_id=b and user_id=auth.uid() and role in ('owner','manager','accountant')) or not exists(select from public.marketplace_accounts where business_id=b and marketplace=channel) then raise exception 'Unauthorized report';end if;
 if pg_column_size(records)>16000000 or pg_column_size(template)>32000 then raise exception 'Report too large';end if;
 insert into public.report_batches(business_id,marketplace,kind,fingerprint,source,mapping,imported_by,row_count)
 values(b,channel,category,digest,filename,template,auth.uid(),jsonb_array_length(records)) returning id into batch;
 insert into public.seller_entries(business_id,batch_id,marketplace,kind,line,reference,posted,details)
 select b,batch,channel,category,n,v->>'reference',(v->>'date')::date,v from jsonb_array_elements(records) with ordinality as t(v,n);
 insert into public.audit_logs(business_id,actor,event) values(b,auth.uid(),'import '||batch);
 return batch;
end $$;
create function public.reverse_report(b uuid,batch uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 if not exists(select from public.business_members where business_id=b and user_id=auth.uid() and role in ('owner','manager')) then raise exception 'Unauthorized reversal';end if;
 update public.report_batches set rolled_back_at=now() where id=batch and business_id=b and rolled_back_at is null;
 if not found then raise exception 'Inactive batch';end if;
 update public.seller_entries set reversed=true where business_id=b and batch_id=batch;
 insert into public.audit_logs(business_id,actor,event) values(b,auth.uid(),'reverse '||batch);
end $$;
revoke all on function public.post_report(uuid,text,text,text,text,jsonb,jsonb), public.reverse_report(uuid,uuid) from public,anon;
grant execute on function public.post_report(uuid,text,text,text,text,jsonb,jsonb), public.reverse_report(uuid,uuid) to authenticated;
commit;
