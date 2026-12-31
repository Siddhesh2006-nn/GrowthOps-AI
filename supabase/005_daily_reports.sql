create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;
-- Daily owner-only monitoring: read-only aggregates of saved campaign exports.
-- No external sending unless the singleton delivery switch is enabled by the verified owner.
create table public.growthops_daily_reports (
 owner_id uuid not null references auth.users(id) on delete cascade,
 report_date date not null,
 generated_at timestamptz not null default now(),
 summary jsonb not null check(jsonb_typeof(summary)='object'),
 email_status text not null default 'disabled' check(email_status in ('disabled','queued','claimed','accepted','failed','uncertain')),
 email_updated_at timestamptz,
 primary key(owner_id,report_date)
);
alter table public.growthops_daily_reports enable row level security;
revoke all on public.growthops_daily_reports from public,anon,authenticated;
grant select on public.growthops_daily_reports to authenticated;
grant all on public.growthops_daily_reports to service_role;
create policy "owners read only their daily reports" on public.growthops_daily_reports for select to authenticated using ((select auth.uid())=owner_id);

create table public.growthops_report_delivery (
 id boolean primary key default true check(id),
 enabled boolean not null default false,
 webhook_url text,
 schedule_ist text not null default '20:00' check(schedule_ist in ('20:00','09:00'))
);
alter table public.growthops_report_delivery enable row level security;
revoke all on public.growthops_report_delivery from public,anon,authenticated;
grant all on public.growthops_report_delivery to service_role;
insert into public.growthops_report_delivery(id) values(true);

create table public.growthops_report_tickets (
 token_hash text primary key check(token_hash ~ '^[a-f0-9]{64}$'),
 owner_id uuid not null,
 report_date date not null,
 expires_at timestamptz not null,
 claimed_at timestamptz,
 ack_hash text unique check(ack_hash is null or ack_hash ~ '^[a-f0-9]{64}$'),
 foreign key(owner_id,report_date) references public.growthops_daily_reports(owner_id,report_date) on delete cascade,
 unique(owner_id,report_date)
);
alter table public.growthops_report_tickets enable row level security;
revoke all on public.growthops_report_tickets from public,anon,authenticated;
grant all on public.growthops_report_tickets to service_role;

-- JSON from an owner workspace is not trusted. Never cast arbitrary strings to numeric.
create function public.growthops_count(p_value jsonb) returns numeric language sql immutable security invoker set search_path='' as $$
 select case when jsonb_typeof(p_value)='number' then
   case when (p_value::text)::numeric between 0 and 1000000000000 and trunc((p_value::text)::numeric)=(p_value::text)::numeric then (p_value::text)::numeric end
 end
$$;
revoke all on function public.growthops_count(jsonb) from public,anon,authenticated;
grant execute on function public.growthops_count(jsonb) to service_role;

create function public.growthops_array(p_value jsonb) returns jsonb language sql immutable security invoker set search_path='' as $$
 select case when jsonb_typeof(p_value)='array' then p_value else '[]'::jsonb end
$$;
revoke all on function public.growthops_array(jsonb) from public,anon,authenticated;
grant execute on function public.growthops_array(jsonb) to service_role;

create function public.growthops_summary(p_state jsonb,p_date date) returns jsonb language sql stable security invoker set search_path='' as $$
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
 'highIntentCount',(select count(*) from jsonb_array_elements(public.growthops_array(p_state->'leads')) l where l->>'status' in ('New','Contacted','Qualified') and public.growthops_count(l->'score')>=70),
 'source','Saved campaign data; current day may be partial. No connected ad account required.')
$$;
revoke all on function public.growthops_summary(jsonb,date) from public,anon,authenticated;
grant execute on function public.growthops_summary(jsonb,date) to service_role;

-- Called only by cron/administrator. Unique date prevents duplicate snapshots and dispatches.
-- Network call uses a short-lived capability, not a database/service credential.
create function public.growthops_daily_snapshot(p_queue boolean default false) returns jsonb language plpgsql security invoker set search_path='' as $$
declare d date:=(now() at time zone 'Asia/Kolkata')::date; n int; target record; raw text; request_id bigint;
begin
 insert into public.growthops_daily_reports(owner_id,report_date,summary)
 select w.owner_id,d,public.growthops_summary(w.state,d) from public.agency_workspaces w
 join auth.users u on u.id=w.owner_id where u.email_confirmed_at is not null and not coalesce(u.is_anonymous,false)
 on conflict(owner_id,report_date) do nothing;
 get diagnostics n=row_count;
 -- Expired reservations are visibly uncertain, not automatically retried.
 update public.growthops_daily_reports r set email_status='uncertain',email_updated_at=now()
 where r.email_status in ('queued','claimed') and r.email_updated_at<now()-interval '30 minutes';
 if not p_queue then return jsonb_build_object('snapshotsCreated',n,'queued',false);end if;
 select r.owner_id,r.report_date,dc.webhook_url into target from public.growthops_daily_reports r
 join auth.users u on u.id=r.owner_id
 join public.outreach_configuration o on o.id and lower(o.owner_email)=lower(u.email) and o.gmail_enabled and lower(o.gmail_sender)=lower(u.email)
 join public.growthops_report_delivery dc on dc.id and dc.enabled
 where r.report_date=d and r.email_status='disabled' and u.email_confirmed_at is not null and not coalesce(u.is_anonymous,false)
 and dc.webhook_url='https://siddhesh.n8ns.host/webhook/growthops-owner-digest-v1'
 for update of r;
 if not found then return jsonb_build_object('snapshotsCreated',n,'queued',false);end if;
 raw:=encode(extensions.gen_random_bytes(32),'hex');
 insert into public.growthops_report_tickets(token_hash,owner_id,report_date,expires_at)
 values(encode(extensions.digest(raw,'sha256'),'hex'),target.owner_id,target.report_date,now()+interval '3 minutes');
 update public.growthops_daily_reports set email_status='queued',email_updated_at=now()
 where owner_id=target.owner_id and report_date=target.report_date;
 select net.http_post(url:=target.webhook_url,body:=jsonb_build_object('ticket',raw),timeout_milliseconds:=10000) into request_id;
 return jsonb_build_object('snapshotsCreated',n,'queued',true);
end;
$$;
revoke all on function public.growthops_daily_snapshot(boolean) from public,anon,authenticated;
grant execute on function public.growthops_daily_snapshot(boolean) to service_role;

create function public.growthops_claim_digest(p_hash text,p_ack_hash text) returns jsonb language plpgsql security invoker set search_path='' as $$
declare t record; payload jsonb;
begin
 if p_hash !~ '^[a-f0-9]{64}$' or p_ack_hash !~ '^[a-f0-9]{64}$' then return null;end if;
 select tt.owner_id,tt.report_date,r.summary,u.email into t from public.growthops_report_tickets tt
 join public.growthops_daily_reports r using(owner_id,report_date)
 join auth.users u on u.id=tt.owner_id
 join public.outreach_configuration o on o.id and lower(o.owner_email)=lower(u.email) and o.gmail_enabled and lower(o.gmail_sender)=lower(u.email)
 join public.growthops_report_delivery dc on dc.id and dc.enabled
 where tt.token_hash=p_hash and tt.claimed_at is null and tt.expires_at>now() and r.email_status='queued'
 and u.email_confirmed_at is not null and not coalesce(u.is_anonymous,false)
 for update of tt,r;
 if not found then return null;end if;
 update public.growthops_report_tickets set claimed_at=now(),ack_hash=p_ack_hash where token_hash=p_hash;
 update public.growthops_daily_reports set email_status='claimed',email_updated_at=now() where owner_id=t.owner_id and report_date=t.report_date;
 return jsonb_build_object('recipient',t.email,'date',t.report_date,'summary',t.summary);
end;
$$;
revoke all on function public.growthops_claim_digest(text,text) from public,anon,authenticated;
grant execute on function public.growthops_claim_digest(text,text) to service_role;

create function public.growthops_ack_digest(p_hash text,p_status text) returns boolean language plpgsql security invoker set search_path='' as $$
declare t record;
begin
 if p_hash !~ '^[a-f0-9]{64}$' or p_status not in ('accepted','failed','uncertain') then return false;end if;
 select owner_id,report_date into t from public.growthops_report_tickets where ack_hash=p_hash and claimed_at>now()-interval '30 minutes' for update;
 if not found then return false;end if;
 update public.growthops_daily_reports set email_status=p_status,email_updated_at=now()
 where owner_id=t.owner_id and report_date=t.report_date and email_status='claimed';
 if not found then return false;end if;
 update public.growthops_report_tickets set ack_hash=null where ack_hash=p_hash;
 return true;
end;
$$;
revoke all on function public.growthops_ack_digest(text,text) from public,anon,authenticated;
grant execute on function public.growthops_ack_digest(text,text) to service_role;

-- No scheduler or email switch is activated by this migration. Configure separately.
