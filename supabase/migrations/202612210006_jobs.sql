begin;
create table public.import_jobs(
 id uuid primary key default gen_random_uuid(),
 business_id uuid not null references public.businesses,
 submitted_by uuid not null references auth.users,
 marketplace text not null,kind text not null,
 source text not null check(length(source) between 1 and 300),
 fingerprint text not null check(fingerprint ~ '^[0-9a-f]{64}$'),
 mapping jsonb not null, payload jsonb,
 status text not null default 'Queued' check(status in ('Queued','Failed','Completed','Cancelled')),
 error_message text, attempts int not null default 0,
 batch_id uuid references public.report_batches,
 created_at timestamptz not null default now(),updated_at timestamptz not null default now()
);
create unique index pending_file on public.import_jobs(business_id,marketplace,kind,fingerprint) where status in ('Queued','Failed');
create index jobs_history on public.import_jobs(business_id,created_at desc);
create trigger stamp before update on public.import_jobs for each row execute function seller_private.touch();
alter table public.import_jobs enable row level security;
revoke all on public.import_jobs from public,anon,authenticated;
grant select(id,business_id,submitted_by,marketplace,kind,source,status,error_message,attempts,batch_id,created_at,updated_at) on public.import_jobs to authenticated;
create policy jobs_read on public.import_jobs for select using(exists(select from public.business_members m where m.user_id=auth.uid() and m.business_id=import_jobs.business_id));
create function public.queue_report(b uuid,channel text,category text,digest text,filename text,template jsonb,records jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare job uuid;
begin
 if not public.access_enabled() or not exists(select from public.business_members where user_id=auth.uid() and business_id=b and role in ('accountant','manager','owner')) or not exists(select from public.marketplace_accounts where business_id=b and marketplace=channel) then raise exception 'Unauthorized';end if;
 if records is null or jsonb_array_length(records) not between 1 and 10000 or octet_length(records::text)>12000000 or octet_length(template::text)>32000 or length(category)>40 then raise exception 'Invalid batch';end if;
 perform 1 from public.businesses where id=b for update;
 if (select count(*) from public.import_jobs where business_id=b and payload is not null)>=12 then raise exception 'Queue full'; end if;
 if exists(select from public.report_batches where business_id=b and marketplace=channel and kind=category and fingerprint=digest and rolled_back_at is null) then raise unique_violation; end if;
 insert into public.import_jobs(business_id,submitted_by,marketplace,kind,source,fingerprint,mapping,payload)
 values(b,auth.uid(),channel,category,filename,digest,template,records) returning id into job;
 return job;
end $$;
create function public.process_report(job uuid,command text default 'run') returns text language plpgsql security definer set search_path='' as $$
declare j public.import_jobs; batch uuid; failure text;
begin
 select * into j from public.import_jobs where id=job for update;
 if not found or not public.access_enabled() or not exists(select from public.business_members where business_id=j.business_id and user_id=auth.uid() and (role in ('owner','manager') or (role='accountant' and user_id=j.submitted_by))) then raise exception 'Unauthorized';end if;
 if j.status in ('Completed','Cancelled') then return j.status;end if;
 if command='cancel' then
 update public.import_jobs set status='Cancelled',payload=null,error_message=null where id=job;
 insert into public.audit_logs(actor,business_id,event) values(auth.uid(),j.business_id,'cancel job '||job);
 return 'Cancelled';
 end if;
 if command='run' and j.status='Failed' then return j.status;end if;
 begin
 batch:=public.post_report(j.business_id,j.marketplace,j.kind,j.fingerprint,j.source,j.mapping,j.payload);
 exception when unique_violation then failure:='Duplicate file or reference. No rows saved.';
 when others then failure:=case when sqlerrm='Monthly import limit' then 'Monthly import limit' else 'Check mapped values and channel access' end;
 end;
 update public.import_jobs set status=case when failure is null then 'Completed' else 'Failed' end,
 attempts=attempts+1,error_message=failure,batch_id=batch,payload=case when failure is not null then payload end where id=job;
 return case when failure is null then 'Completed' else 'Failed' end;
end $$;
revoke all on function public.queue_report(uuid,text,text,text,text,jsonb,jsonb),public.process_report(uuid,text) from public,anon;
grant execute on function public.queue_report(uuid,text,text,text,text,jsonb,jsonb),public.process_report(uuid,text) to authenticated;
commit;
