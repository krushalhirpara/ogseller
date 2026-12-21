begin;
create index queued_by_age on public.import_jobs(business_id,created_at) where status='Queued';

-- Scope recovery to the caller's own business permissions. Never impersonate submitters.
create function public.resume_imports(b uuid) returns int
language plpgsql security definer set search_path='' as $$
declare role_name text; item uuid; processed int:=0;
begin
 select role into role_name from public.business_members
 where user_id=auth.uid() and business_id=b;
 if not public.access_enabled() or coalesce(role_name,'') not in ('manager','owner','accountant')
 then raise exception 'Unauthorized'; end if;
 for item in
   select j.id from public.import_jobs j
   join public.business_members m on m.business_id=j.business_id and m.user_id=j.submitted_by
   join public.profiles p on p.id=j.submitted_by
   where j.business_id=b and j.status='Queued' and j.created_at<now()-interval '1 minute'
   and m.role in ('owner','manager','accountant') and not p.suspended
   and (role_name in ('owner','manager') or j.submitted_by=auth.uid())
   order by j.created_at,j.id limit 3 for update of j skip locked
 loop
   perform public.process_report(item,'run');
   processed:=processed+1;
 end loop;
 return processed;
end $$;

-- Seller entries are immutable except for reversal flags. Freeze the active batch set
-- and expected row counts in one statement without copying any customer fields.
create function public.export_manifest(b uuid) returns jsonb
language sql stable security invoker set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',id,'rows',row_count) order by id),'[]'::jsonb)
 from public.report_batches where business_id=b and rolled_back_at is null
$$;
revoke all on function public.resume_imports(uuid),public.export_manifest(uuid) from public,anon;
grant execute on function public.resume_imports(uuid),public.export_manifest(uuid) to authenticated;
commit;
