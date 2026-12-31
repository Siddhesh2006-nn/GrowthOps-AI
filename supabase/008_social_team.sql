-- Private public-link registrations and narrow client-report grants. No public table access.
create table public.growthops_social_links (
 code uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users(id) on delete cascade,
 campaign_id text not null, client_id text not null,
 title text not null check(char_length(title) between 1 and 100),
 business text not null check(char_length(business) between 1 and 180),
 enabled boolean not null default true, created_at timestamptz not null default now(),
 unique(owner_id,campaign_id)
);
create table public.growthops_social_inbox (
 id uuid primary key default gen_random_uuid(),
 code uuid not null references public.growthops_social_links(code) on delete cascade,
 name text not null check(char_length(name) between 1 and 100),
 email text not null check(char_length(email) between 3 and 254),
 interest text not null check(interest in ('Product details','Pricing','Consultation','Other')),
 consent_at timestamptz not null default now(),
 consent_version text not null default 'contact-request-v1',
 status text not null default 'New' check(status in ('New','Imported','Closed')),
 unique(code,email)
);
create table public.growthops_team_grants (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users(id) on delete cascade,
 viewer_email text not null check(char_length(viewer_email) between 3 and 254),
 client_id text not null,
 role text not null default 'report_viewer' check(role='report_viewer'),
 enabled boolean not null default true, created_at timestamptz not null default now(),
 unique(owner_id,viewer_email,client_id)
);
alter table public.growthops_social_links enable row level security;
alter table public.growthops_social_inbox enable row level security;
alter table public.growthops_team_grants enable row level security;
revoke all on public.growthops_social_links,public.growthops_social_inbox,public.growthops_team_grants from public,anon,authenticated;
grant select,insert,update,delete on public.growthops_social_links,public.growthops_social_inbox,public.growthops_team_grants to service_role;
create index growthops_social_inbox_recent on public.growthops_social_inbox(code,consent_at desc);
create index growthops_team_grants_viewer on public.growthops_team_grants(viewer_email) where enabled;
-- Serialize submissions per link, enforce per-hour/day limits and deduplicate.
create function public.growthops_receive_social(p_code uuid,p_name text,p_email text,p_interest text,p_consent boolean)
returns text language plpgsql security invoker set search_path='' as $$
declare l public.growthops_social_links%rowtype;
begin
 if p_consent is distinct from true or char_length(p_name) not between 1 and 100 or char_length(p_email) not between 3 and 254
   or p_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' or p_interest not in ('Product details','Pricing','Consultation','Other')
   or p_name is null or p_email is null or p_interest is null then return 'invalid'; end if;
 select * into l from public.growthops_social_links where code=p_code and enabled for update;
 if not found then return 'not_available'; end if;
 if not exists(select 1 from public.agency_workspaces w,
   jsonb_array_elements(coalesce(w.state->'outreach'->'campaigns','[]'::jsonb)) c
   where w.owner_id=l.owner_id and c->>'id'=l.campaign_id and c->>'clientId'=l.client_id and c->>'status'='Approved' and c->>'channel'='Instagram') then return 'not_available'; end if;
 if exists(select 1 from public.growthops_social_inbox where code=l.code and email=lower(p_email)) then return 'accepted'; end if;
 if (select count(*) from public.growthops_social_inbox where code=l.code and consent_at>now()-interval '1 hour')>=20 or
    (select count(*) from public.growthops_social_inbox where code=l.code and consent_at>now()-interval '1 day')>=100 then return 'limited'; end if;
 insert into public.growthops_social_inbox(code,name,email,interest) values(l.code,trim(p_name),lower(trim(p_email)),p_interest) on conflict(code,email) do nothing;
 return 'accepted';
end; $$;
revoke all on function public.growthops_receive_social(uuid,text,text,text,boolean) from public,anon,authenticated;
grant execute on function public.growthops_receive_social(uuid,text,text,text,boolean) to service_role;
-- Required for service invoker to inspect the specific workspace under existing RLS bypass.
grant select on public.agency_workspaces to service_role;
