-- Avoid broad grant on auth.users; scheduler verified owner ID when issuing the ticket.
-- Edge checks current Auth identity separately using the Auth admin API.
create or replace function public.growthops_claim_digest(p_hash text,p_ack_hash text) returns jsonb language plpgsql security invoker set search_path='' as $$
declare t record; payload jsonb;
begin
 if p_hash !~ '^[a-f0-9]{64}$' or p_ack_hash !~ '^[a-f0-9]{64}$' then return null;end if;
 select tt.owner_id,tt.report_date,r.summary,o.owner_email as email into t from public.growthops_report_tickets tt
 join public.growthops_daily_reports r using(owner_id,report_date)
 join public.outreach_configuration o on o.id and o.gmail_enabled and lower(o.gmail_sender)=lower(o.owner_email)
 join public.growthops_report_delivery dc on dc.id and dc.enabled
 where tt.token_hash=p_hash and tt.claimed_at is null and tt.expires_at>now() and r.email_status='queued'
 for update of tt,r;
 if not found then return null;end if;
 update public.growthops_report_tickets set claimed_at=now(),ack_hash=p_ack_hash where token_hash=p_hash;
 update public.growthops_daily_reports set email_status='claimed',email_updated_at=now() where owner_id=t.owner_id and report_date=t.report_date;
 return jsonb_build_object('ownerId',t.owner_id,'recipient',t.email,'date',t.report_date,'summary',t.summary);
end;
$$;
revoke all on function public.growthops_claim_digest(text,text) from public,anon,authenticated;
grant execute on function public.growthops_claim_digest(text,text) to service_role;


revoke execute on function public.growthops_daily_snapshot(boolean) from service_role;
