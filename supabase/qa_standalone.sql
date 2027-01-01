-- All fixtures are rolled back. Run after 009.
do $qa$
declare o uuid:=gen_random_uuid(); d uuid:=gen_random_uuid(); ig uuid:=gen_random_uuid(); w jsonb;
begin
 begin
 insert into auth.users(id,aud,role,created_at,updated_at) values(o,'authenticated','authenticated',now(),now());
 insert into public.agency_workspaces(owner_id,state) values(o,'{"clients":[{"id":"one","name":"Test"}],"leads":[],"outreach":{"campaigns":[{"id":"ig","channel":"Instagram","clientId":"one","status":"Draft"}]}}');
 insert into public.growthops_social_links(code,owner_id,campaign_id,client_id,title,business,kind) values
 (ig,o,'ig','one','IG','Test','instagram'),(d,o,'standalone:one','one','Direct','Test','standalone');
 set local role service_role;
 if public.growthops_receive_social(ig,'Test','qa@example.test','Pricing',true)<>'not_available' then raise exception 'draft accepted'; end if;
 if public.growthops_receive_social(d,'Test','qa@example.test','Pricing',false)<>'invalid' then raise exception 'consent'; end if;
 if public.growthops_receive_social(d,'Test','qa@example.test','Pricing',true)<>'accepted' then raise exception 'pricing'; end if;
 perform public.growthops_receive_social(d,'Changed','QA@example.test','Other',true);
 perform public.growthops_receive_social(d,'Second','qa2@example.test','Other',true);
 perform public.growthops_receive_social(d,'Third','qa3@example.test','Consultation',true);
 select state into w from public.agency_workspaces where owner_id=o;
 if jsonb_array_length(w->'leads')<>3 or w#>>'{leads,2,name}' is distinct from 'Test'
    or w#>>'{leads,2,score}' is distinct from '65' or w#>>'{leads,1,score}' is distinct from '40'
    or w#>>'{leads,0,score}' is distinct from '65' or w#>>'{leads,0,contactRequest,permission}' is distinct from 'Reply to request only'
    or w->'outreach' is distinct from '{"campaigns":[{"id":"ig","channel":"Instagram","clientId":"one","status":"Draft"}]}'::jsonb
    or (select count(*) from public.growthops_social_inbox where code=d and status='Imported')<>3 then raise exception 'qualification'; end if;
 update public.growthops_social_links set enabled=false where code=d;
 if public.growthops_receive_social(d,'Test','qa4@example.test','Other',true)<>'not_available' then raise exception 'paused'; end if;
 reset role;
 raise exception using errcode='ZX001',message='rollback';
 exception when sqlstate 'ZX001' then null; end;
 if exists(select 1 from auth.users where id=o) then raise exception 'rollback failed'; end if;
end; $qa$;
select 'PASS: draft, consent, duplicate, scores, reply only, import, pause, rollback' as result;
