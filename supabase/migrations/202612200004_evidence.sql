begin;
-- Restrict support uploads to private, size-limited evidence for an existing ticket.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('ogseller-support','ogseller-support',false,5242880,array['image/png','image/jpeg','application/pdf']);
create policy ticket_attachment_read on storage.objects for select to authenticated using(
 bucket_id='ogseller-support' and exists(select from public.tickets t where t.id::text=split_part(name,'/',2)
 and t.business_id::text=split_part(name,'/',1))
);
create policy ticket_attachment_insert on storage.objects for insert to authenticated with check(
 bucket_id='ogseller-support' and name ~ '^[a-f0-9-]+/[a-f0-9-]+/evidence$'
 and exists(select from public.tickets t join public.business_members m on m.business_id=t.business_id
 where t.id::text=split_part(name,'/',2) and t.business_id::text=split_part(name,'/',1) and m.user_id=auth.uid())
);
create table public.ticket_messages(
 id uuid primary key default gen_random_uuid(),ticket_id uuid not null references public.tickets,author uuid not null default auth.uid() references auth.users,
 body text not null check(length(trim(body)) between 1 and 2000), created_at timestamptz default now()
);
create index ticket_thread on public.ticket_messages(ticket_id,created_at);
alter table public.ticket_messages enable row level security;
revoke all on public.ticket_messages from anon,public,authenticated;
grant select,insert(ticket_id,body) on public.ticket_messages to authenticated;
create policy thread_read on public.ticket_messages for select using(exists(select from public.tickets where id=ticket_id));
create policy thread_reply on public.ticket_messages for insert with check(author=auth.uid() and exists(select from public.tickets where id=ticket_id));
create function seller_private.ticket_activity() returns trigger language plpgsql security definer set search_path='' as $$
declare b uuid;subject uuid;
begin
 if tg_table_name='tickets' then b:=new.business_id;subject:=new.id;
 else select business_id into b from public.tickets where id=new.ticket_id;subject:=new.ticket_id;end if;
 insert into public.audit_logs(business_id,actor,event) values(b,auth.uid(),'support activity '||subject);
 insert into public.notifications(business_id,user_id,message) select b,user_id,'Support update on ticket '||left(subject::text,8) from public.business_members where business_id=b and user_id<>auth.uid();
 return null;
end $$;
create trigger thread_event after insert on public.ticket_messages for each row execute function seller_private.ticket_activity();
create trigger support_status after update on public.tickets for each row execute function seller_private.ticket_activity();
commit;
