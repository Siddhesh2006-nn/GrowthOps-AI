-- Server-owned delivery ledger. Unique reservation avoids automatic duplicate delivery.
create table public.outreach_delivery_log (
 owner_id uuid not null references auth.users(id) on delete cascade,
 campaign_id uuid not null,
 recipient_key text not null,
 channel text not null check(channel in ('Gmail','WhatsApp')),
 status text not null check(status in ('reserved','accepted','failed','uncertain')),
 provider_id text,
 created_at timestamptz not null default now(),
 primary key(owner_id,campaign_id,recipient_key)
);
create index outreach_delivery_owner_date_idx on public.outreach_delivery_log(owner_id,created_at);
alter table public.outreach_delivery_log enable row level security;
revoke all on public.outreach_delivery_log from anon,authenticated;
grant select on public.outreach_delivery_log to authenticated;
grant all on public.outreach_delivery_log to service_role;
create policy "owner reads delivery ledger" on public.outreach_delivery_log for select to authenticated using ((select auth.uid())=owner_id);
create table public.outreach_suppression (
 owner_id uuid not null references auth.users(id) on delete cascade,
 recipient_key text not null,
 created_at timestamptz not null default now(),
 primary key(owner_id,recipient_key)
);
alter table public.outreach_suppression enable row level security;
revoke all on public.outreach_suppression from anon,authenticated;
grant select on public.outreach_suppression to authenticated;
grant all on public.outreach_suppression to service_role;
create policy "owner reads suppression" on public.outreach_suppression for select to authenticated using ((select auth.uid())=owner_id);
-- Only the service role can call this invoker RPC. Advisory lock serializes one owner's reservations.
create function public.reserve_outreach(p_owner uuid,p_campaign uuid,p_key text,p_channel text)
returns boolean language plpgsql security invoker set search_path='' as $$
begin
 perform pg_advisory_xact_lock(hashtextextended(p_owner::text,0));
 if exists(select 1 from public.outreach_suppression where owner_id=p_owner and recipient_key=p_key) or
 (select count(*) from public.outreach_delivery_log where owner_id=p_owner and created_at>=now()-interval '24 hours')>=50 then return false; end if;
 insert into public.outreach_delivery_log(owner_id,campaign_id,recipient_key,channel,status)
 values(p_owner,p_campaign,p_key,p_channel,'reserved') on conflict do nothing;
 return found;
end; $$;
revoke all on function public.reserve_outreach(uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.reserve_outreach(uuid,uuid,text,text) to service_role;
