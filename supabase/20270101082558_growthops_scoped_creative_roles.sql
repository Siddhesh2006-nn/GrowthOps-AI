create or replace function public.growthops_summary(p_state jsonb,p_date date) returns jsonb language sql stable security invoker set search_path='' as $$
 with clients as (
   select distinct on (x->>'id') x->>'id' as id,left(x->>'name',120) as name,x->>'currency' as currency
   from jsonb_array_elements(public.growthops_array(p_state->'clients')) x
   where length(x->>'id') between 1 and 80 and x->>'currency' in ('INR','USD','EUR','GBP','AUD','CAD','SGD','AED')
   order by x->>'id', x->>'name'
 ), raw as (
   select c.id,c.name,c.currency,left(x->>'platform',30) platform,left(x->>'campaign',120) campaign,x->>'date' as metric_date,
    public.growthops_count(x->'spend') spend,public.growthops_count(x->'revenue') revenue,public.growthops_count(x->'leads') leads
   from jsonb_array_elements(public.growthops_array(p_state->'metrics')) x join clients c on c.id=x->>'clientId' and c.currency=x->>'currency'
   where x->>'date' ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' and x->>'date'<=p_date::text
    and length(x->>'platform') between 1 and 30 and length(x->>'campaign') between 1 and 180
 ), valid as (
   select * from raw where spend is not null and revenue is not null and leads is not null
 ), latest as (select max(metric_date) as latest_date from valid),
 current_rows as (select * from valid where metric_date >= (p_date-6)::text),
 grouped as (
   select id,name,currency,platform,campaign,sum(spend) spend,sum(revenue) revenue,sum(leads) leads,
     sum(revenue)/nullif(sum(spend),0) roas,sum(spend)/nullif(sum(leads),0) cpl
   from current_rows group by id,name,currency,platform,campaign
 ), thresholds as (
   select case when jsonb_typeof(p_state->'settings'->'minRoas')='number' then greatest(0,least(100,(p_state->'settings'->>'minRoas')::numeric)) else 2 end roas,
          coalesce(public.growthops_count(p_state->'settings'->'maxCpl'),1000)*100 cpl
 ), flags as (
   select g.*,array_remove(array[
     case when g.roas<t.roas then 'ROAS below target' end,
     case when g.spend>0 and g.leads=0 then 'Spend without leads' end,
     case when g.currency='INR' and g.cpl>t.cpl then 'CPL above target' end],null) as reasons
   from grouped g cross join thresholds t
 ), flagged as (select * from flags where cardinality(reasons)>0),
 by_currency as (
   select currency,sum(spend) spend,sum(revenue) revenue,sum(leads) leads,sum(revenue)/nullif(sum(spend),0) roas,sum(spend)/nullif(sum(leads),0) cpl
   from current_rows group by currency
 ), by_client as (
   select name,currency,sum(spend) spend,sum(revenue) revenue,sum(leads) leads,sum(revenue)/nullif(sum(spend),0) roas
   from current_rows group by id,name,currency
 )
 select jsonb_build_object(
 'periodStart',(p_date-6)::text,'periodEnd',p_date::text,'latestMetricDate',(select latest_date from latest),
 'metricRows',(select count(*) from current_rows),'clientCount',(select count(*) from clients),
 'currencies',coalesce((select jsonb_agg(to_jsonb(t) order by currency) from by_currency t),'[]'::jsonb),
 'clients',coalesce((select jsonb_agg(to_jsonb(t) order by name,currency) from (select * from by_client order by name,currency limit 30) t),'[]'::jsonb),
 'alertCount',(select count(*) from flagged),
 'alerts',coalesce((select jsonb_agg(to_jsonb(t)-'id' order by roas nulls last,name,campaign) from (select * from flagged order by roas nulls last,name,campaign limit 20) t),'[]'::jsonb),
 'reviewCount',(select count(*) from jsonb_array_elements(public.growthops_array(p_state->'creatives')) c where c->>'status'='Review'),
 'highIntentCount',(select count(*) from jsonb_array_elements(public.growthops_array(p_state->'leads')) l where l->>'status' in ('New','Contacted','Qualified') and (l->>'intent'='High' or public.growthops_count(l->'score')>=70)),
 'source','Saved campaign data; current day may be partial. No connected ad account required.')
$$;
revoke all on function public.growthops_summary(jsonb,date) from public,anon,authenticated;
grant execute on function public.growthops_summary(jsonb,date) to service_role;


alter table public.growthops_team_grants drop constraint growthops_team_grants_role_check,
 add constraint growthops_team_grants_role_check check(role in ('report_viewer','creative_editor','creative_reviewer'));

-- Authenticated actor email is obtained by the Edge Function from Supabase Auth.
create function public.growthops_creative_action(p_actor text,p_grant uuid,p_id text,p_version int,p_action text,p_fields jsonb)
returns boolean language plpgsql security invoker set search_path='' as $$
declare g public.growthops_team_grants%rowtype; w jsonb; c jsonb; pos integer;
 next_status text; note text:=left(trim(coalesce(p_fields->>'note','')),500); v int;
begin
 select * into g from public.growthops_team_grants where id=p_grant and enabled
    and viewer_email=lower(p_actor) and role in ('creative_editor','creative_reviewer') for update;
 if not found then return false; end if;
 select state into w from public.agency_workspaces where owner_id=g.owner_id for update;
 if not found or not exists(select 1 from jsonb_array_elements(w->'clients') x where x->>'id'=g.client_id) then return false; end if;
 select x,(i-1)::int into c,pos from jsonb_array_elements(w->'creatives') with ordinality a(x,i)
   where x->>'clientId'=g.client_id and x->>'id'=p_id and x->>'version'=p_version::text;
 if not found then return false; end if;
 v:=p_version;
 if g.role='creative_editor' and c->>'status' in ('Draft','Changes requested') then
   if p_action='submit' then next_status:='Review';
   elsif p_action='edit' then
     if coalesce(char_length(trim(p_fields->>'title')),0) not between 1 and 180 or
       coalesce(char_length(trim(p_fields->>'hook')),0) not between 1 and 100 or
       coalesce(char_length(trim(p_fields->>'body')),0) not between 1 and 240 or
       coalesce(char_length(trim(p_fields->>'cta')),0) not between 1 and 80 then return false; end if;
     v:=v+1; next_status:='Draft';
     c:=c||jsonb_build_object('title',trim(p_fields->>'title'),'hook',trim(p_fields->>'hook'),
       'body',trim(p_fields->>'body'),'cta',trim(p_fields->>'cta'));
   else return false; end if;
 elsif g.role='creative_reviewer' and c->>'status'='Review' then
   if p_action='approve' then next_status:='Approved';
   elsif p_action='changes' and char_length(note)>0 then next_status:='Changes requested';
   else return false; end if;
 else return false; end if;
 c:=c||jsonb_build_object('version',v,'updatedAt',now(),'status',next_status,'history',
   coalesce(c->'history','[]'::jsonb)||jsonb_build_array(jsonb_build_object('at',now(),'version',v,'status',next_status,'note',note,'by',g.viewer_email,'role',g.role)));
 update public.agency_workspaces set version=version+1,updated_at=now(),state=jsonb_set(w,array['creatives',pos::text],c)
   where owner_id=g.owner_id;
 return found;
end; $$;
revoke all on function public.growthops_creative_action(text,uuid,text,int,text,jsonb) from public,anon,authenticated;
grant execute on function public.growthops_creative_action(text,uuid,text,int,text,jsonb) to service_role;

