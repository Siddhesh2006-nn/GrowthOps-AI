create or replace function public.reserve_outreach(p_owner uuid,p_campaign uuid,p_key text,p_channel text)
returns boolean language plpgsql security invoker set search_path='' as $$
begin
 perform pg_advisory_xact_lock(hashtextextended(p_owner::text,0));
 if exists(select 1 from public.outreach_suppression where owner_id=p_owner and recipient_key=p_key) or
 (select count(*) from public.outreach_delivery_log where owner_id=p_owner and created_at>=now()-interval '24 hours')>=50 or
 (p_channel='WhatsApp' and exists(select 1 from public.outreach_delivery_log where owner_id=p_owner and channel='WhatsApp' and created_at>=now()-interval '3 seconds')) then return false; end if;
 insert into public.outreach_delivery_log(owner_id,campaign_id,recipient_key,channel,status)
 values(p_owner,p_campaign,p_key,p_channel,'reserved') on conflict do nothing;
 return found;
end; $$;
revoke all on function public.reserve_outreach(uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.reserve_outreach(uuid,uuid,text,text) to service_role;
