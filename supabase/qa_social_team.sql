-- Rollback-only verification; no actual messages, grants or persisted contacts.
do $qa$
declare o uuid:=gen_random_uuid(); l uuid:=gen_random_uuid(); g uuid:=gen_random_uuid(); n integer; result text;
begin
 begin
 insert into auth.users(id,aud,role,created_at,updated_at) values(o,'authenticated','authenticated',now(),now());
 insert into public.agency_workspaces(owner_id,state) values(o,'{"clients":[{"id":"test-client","name":"Fixture","currency":"INR"}],"outreach":{"campaigns":[{"id":"qa-campaign","clientId":"test-client","channel":"Instagram","status":"Approved"}]}}');
 insert into public.growthops_social_links(code,owner_id,campaign_id,client_id,title,business) values(l,o,'qa-campaign','test-client','QA','Fixture');
 insert into public.growthops_team_grants(id,owner_id,viewer_email,client_id) values(g,o,'qa-viewer@example.test','test-client');
 if has_table_privilege('anon','public.growthops_social_inbox','SELECT') or has_table_privilege('authenticated','public.growthops_social_inbox','SELECT') or has_table_privilege('authenticated','public.growthops_team_grants','UPDATE') or has_function_privilege('anon','public.growthops_receive_social(uuid,text,text,text,boolean)','EXECUTE') then raise exception 'direct privileges too broad'; end if;
 set local role service_role;
 result:=public.growthops_receive_social(l,'QA Visitor','qa-visitor@example.test','Pricing',false);if result<>'invalid' then raise exception 'consent gate'; end if;
 result:=public.growthops_receive_social(l,'QA Visitor','qa-visitor@example.test','Pricing',true);if result<>'accepted' then raise exception 'valid capture failed: %',result; end if;
 result:=public.growthops_receive_social(l,'QA Visitor','QA-VISITOR@example.test','Pricing',true);if result<>'accepted' then raise exception 'duplicate response'; end if;
 select count(*) into n from public.growthops_social_inbox where code=l;if n<>1 then raise exception 'duplicate record'; end if;
 for i in 1..19 loop
  result:=public.growthops_receive_social(l,'QA Visitor','qa-'||i||'@example.test','Pricing',true);if result<>'accepted' then raise exception 'unexpected rate limit'; end if;
 end loop;
 result:=public.growthops_receive_social(l,'QA Visitor','qa-21@example.test','Pricing',true);if result<>'limited' then raise exception 'rate limit failed'; end if;
 update public.growthops_social_links set enabled=false where code=l;
 result:=public.growthops_receive_social(l,'QA Visitor','qa-last@example.test','Pricing',true);if result<>'not_available' then raise exception 'paused form accepted response'; end if;
 reset role;
 raise exception using errcode='ZX001',message='QA passed rollback';
 exception when sqlstate 'ZX001' then null; end;
 if exists(select 1 from auth.users where id=o) or exists(select 1 from public.growthops_social_links where code=l) or exists(select 1 from public.growthops_team_grants where id=g) then raise exception 'fixture persisted'; end if;
end; $qa$;
select 'PASS: direct access denied; consent gate; actual service-role acceptance; case-insensitive duplicate; per-hour limit; paused link; rollback' as result;
