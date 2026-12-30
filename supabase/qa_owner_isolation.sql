-- Run only in GrowthOps project as an administrator. No email, real user, or persisted test data.
-- All test writes are rolled back by a deliberately raised, caught sentinel inside a subtransaction.
do $qa$
declare
 a uuid := gen_random_uuid();
 b uuid := gen_random_uuid();
 c uuid := gen_random_uuid();
 n integer;
begin
 begin
  insert into auth.users(id,aud,role,created_at,updated_at)
    values (a,'authenticated','authenticated',now(),now()),(b,'authenticated','authenticated',now(),now());
  insert into public.outreach_delivery_log(owner_id,campaign_id,recipient_key,channel,status)
    values (a,c,'qa-fixture-a','Gmail','accepted'),(b,c,'qa-fixture-b','Gmail','accepted');
  insert into public.outreach_suppression(owner_id,recipient_key)
    values (a,'qa-fixture-a'),(b,'qa-fixture-b');
  set local role authenticated;
  perform set_config('request.jwt.claim.sub',a::text,true);
  if auth.uid() is distinct from a then raise exception 'QA identity A not set'; end if;
  insert into public.agency_workspaces(owner_id,state) values(a,'{"qa":"A"}');
  update public.agency_workspaces set state='{"qa":"A updated"}' where owner_id=a;
  get diagnostics n=row_count; if n<>1 then raise exception 'Owner A update failed'; end if;
  perform set_config('request.jwt.claim.sub',b::text,true);
  if auth.uid() is distinct from b then raise exception 'QA identity B not set'; end if;
  insert into public.agency_workspaces(owner_id,state) values(b,'{"qa":"B"}');
  select count(*) into n from public.agency_workspaces where owner_id in (a,b);
  if n<>1 then raise exception 'B can see A workspace'; end if;
  update public.agency_workspaces set state='{"qa":"forged"}' where owner_id=a;
  get diagnostics n=row_count; if n<>0 then raise exception 'B can edit A workspace'; end if;
  delete from public.agency_workspaces where owner_id=a;
  get diagnostics n=row_count; if n<>0 then raise exception 'B can delete A workspace'; end if;
  begin
   insert into public.agency_workspaces(owner_id,state) values(a,'{"qa":"forged"}');
   raise exception 'B forged insert was allowed';
  exception when insufficient_privilege then null; end;
  begin
   update public.agency_workspaces set owner_id=a where owner_id=b;
   raise exception 'B reassignment was allowed';
  exception when insufficient_privilege then null; end;
  select count(*) into n from public.outreach_delivery_log where owner_id in (a,b);
  if n<>1 then raise exception 'B delivery ledger isolation failed'; end if;
  select count(*) into n from public.outreach_suppression where owner_id in (a,b);
  if n<>1 then raise exception 'B suppression isolation failed'; end if;
  begin
   insert into public.outreach_delivery_log(owner_id,campaign_id,recipient_key,channel,status) values(b,c,'qa-forged','Gmail','accepted');
   raise exception 'B forged delivery ledger was allowed';
  exception when insufficient_privilege then null; end;
  perform set_config('request.jwt.claim.sub',a::text,true);
  select count(*) into n from public.agency_workspaces where owner_id=a and state='{"qa":"A updated"}';
  if n<>1 then raise exception 'A data changed or lost'; end if;
  delete from public.agency_workspaces where owner_id=a;
  get diagnostics n=row_count; if n<>1 then raise exception 'A could not delete own workspace'; end if;
  reset role;
  set local role anon;
  perform set_config('request.jwt.claim.sub','',true);
  begin
   perform 1 from public.agency_workspaces where owner_id=b;
   raise exception 'Anonymous read was allowed';
  exception when insufficient_privilege then null; end;
  reset role;
  raise exception using errcode='ZX001',message='QA succeeded; rollback fixtures';
 exception when sqlstate 'ZX001' then
  -- Subtransaction rollback removes all synthetic identities, rows, and role changes.
  null;
 end;
 if exists(select 1 from auth.users where id in (a,b)) then raise exception 'QA fixtures were not rolled back'; end if;
end
$qa$;
select 'PASS: owner isolation, cross-owner read/update/delete/insert/reassign denial, ledger and suppression isolation, forged delivery rejection, anonymous denial, rollback' as qa_result;
