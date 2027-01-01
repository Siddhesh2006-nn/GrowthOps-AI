-- Standalone enquiries are independent of any campaign approval.
alter table public.growthops_social_links add column kind text not null default 'instagram'
 check(kind in ('instagram','standalone'));
create unique index growthops_direct_client on public.growthops_social_links(owner_id,client_id)
 where kind='standalone';
grant update(state,version,updated_at) on public.agency_workspaces to service_role;

-- Serialize submissions per link, enforce per-hour/day limits and deduplicate.
create or replace function public.growthops_receive_social(p_code uuid,p_name text,p_email text,p_interest text,p_consent boolean)
returns text language plpgsql security invoker set search_path='' as $$
declare l public.growthops_social_links%rowtype;
 ws jsonb; new_lead jsonb; request_id uuid; high_intent boolean;
begin
 if p_consent is distinct from true or char_length(trim(p_name)) not between 1 and 100 or char_length(p_email) not between 3 and 254
   or p_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' or p_interest not in ('Product details','Pricing','Consultation','Other')
   or p_name is null or p_email is null or p_interest is null then return 'invalid'; end if;
 select * into l from public.growthops_social_links where code=p_code and enabled for update;
 if not found then return 'not_available'; end if;
 if l.kind='standalone' then
   select state into ws from public.agency_workspaces where owner_id=l.owner_id for update;
   if not found or not exists(
     select 1 from jsonb_array_elements(ws->'clients') c
     where c->>'id'=l.client_id and c->>'name'=l.business
   ) then return 'not_available'; end if;
 elsif not exists(select 1 from public.agency_workspaces w,
   jsonb_array_elements(coalesce(w.state->'outreach'->'campaigns','[]'::jsonb)) c
   where w.owner_id=l.owner_id and c->>'id'=l.campaign_id and c->>'clientId'=l.client_id and c->>'status'='Approved' and c->>'channel'='Instagram') then return 'not_available'; end if;
 if exists(select 1 from public.growthops_social_inbox where code=l.code and email=lower(p_email)) then return 'accepted'; end if;
 if (select count(*) from public.growthops_social_inbox where code=l.code and consent_at>now()-interval '1 hour')>=20 or
    (select count(*) from public.growthops_social_inbox where code=l.code and consent_at>now()-interval '1 day')>=100 then return 'limited'; end if;
 insert into public.growthops_social_inbox(code,name,email,interest) values(l.code,trim(p_name),lower(trim(p_email)),p_interest) on conflict(code,email) do nothing returning id into request_id;
 if l.kind='standalone' and request_id is not null then
   -- The workspace lock protects concurrent owner saves. Keep existing leads unchanged.
   if not exists(select 1 from jsonb_array_elements(ws->'leads') x
      where x->>'clientId'=l.client_id and lower(trim(x->>'email'))=lower(trim(p_email))) then
     high_intent:=p_interest in ('Pricing','Consultation');
     new_lead:=jsonb_build_object(
       'id',gen_random_uuid(),'name',trim(p_name),'email',lower(trim(p_email)),
       'clientId',l.client_id,'source','Direct enquiry form','createdAt',now(),
       'intent',case when high_intent then 'High' else 'Medium' end,
       'budget','Unknown','score',case when high_intent then 65 else 40 end,'status','New',
       'contactRequest',jsonb_build_object('consentAt',now(),'sourceId',request_id,
         'interest',p_interest,'permission','Reply to request only'));
     ws:=jsonb_set(ws,'{leads}',jsonb_build_array(new_lead)||coalesce(ws->'leads','[]'::jsonb));
     -- Leave the request in New for manual review if the workspace is full.
     if octet_length(ws::text)>2000000 then return 'accepted'; end if;
     update public.agency_workspaces set state=ws,version=version+1,updated_at=now() where owner_id=l.owner_id;
   end if;
   update public.growthops_social_inbox set status='Imported' where id=request_id;
 end if;
 return 'accepted';
end; $$;
revoke all on function public.growthops_receive_social(uuid,text,text,text,boolean) from public,anon,authenticated;
grant execute on function public.growthops_receive_social(uuid,text,text,text,boolean) to service_role;
