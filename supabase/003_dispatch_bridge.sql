-- Server-only provider configuration; not visible to browser roles.
create table public.outreach_configuration (
  id boolean primary key default true check(id),
  owner_email text,
  gmail_sender text,
  gmail_enabled boolean not null default false,
  whatsapp_enabled boolean not null default false,
  twilio_account_sid text,
  sandbox_recipients text[] not null default '{}',
  sandbox_template_sid text,
  sandbox_template_variables jsonb not null default '{}',
  sandbox_template_preview text,
  gmail_webhook text,
  whatsapp_webhook text
);
alter table public.outreach_configuration enable row level security;
revoke all on public.outreach_configuration from anon,authenticated;
grant all on public.outreach_configuration to service_role;
insert into public.outreach_configuration(id) values(true);
-- Short-lived payloads, presented only to the workflow holding a one-time random ticket.
create table public.outreach_dispatch_tickets (
  token_hash text primary key,
  owner_id uuid not null references auth.users(id) on delete cascade,
  campaign_id uuid not null,
  recipient_key text not null,
  channel text not null check(channel in ('Gmail','WhatsApp')),
  payload jsonb not null,
  expires_at timestamptz not null default now()+interval '90 seconds'
);
create index outreach_dispatch_expiry_idx on public.outreach_dispatch_tickets(expires_at);
alter table public.outreach_dispatch_tickets enable row level security;
revoke all on public.outreach_dispatch_tickets from anon,authenticated;
grant all on public.outreach_dispatch_tickets to service_role;
create table public.outreach_unsubscribe_tokens (
  token_hash text primary key,
  owner_id uuid not null references auth.users(id) on delete cascade,
  recipient_key text not null,
  created_at timestamptz not null default now()
);
alter table public.outreach_unsubscribe_tokens enable row level security;
revoke all on public.outreach_unsubscribe_tokens from anon,authenticated;
grant all on public.outreach_unsubscribe_tokens to service_role;
-- Atomically consume the token and mark a reservation as uncertain before contacting a provider.
create function public.claim_outreach_ticket(p_hash text,p_channel text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare t public.outreach_dispatch_tickets%rowtype;
begin
 delete from public.outreach_dispatch_tickets where token_hash=p_hash and channel=p_channel and expires_at>now() returning * into t;
 if not found then return null; end if;
 if exists(select 1 from public.outreach_suppression where owner_id=t.owner_id and recipient_key=t.recipient_key) then
    update public.outreach_delivery_log set status='failed' where owner_id=t.owner_id and campaign_id=t.campaign_id and recipient_key=t.recipient_key and status='reserved';
    return null;
 end if;
 update public.outreach_delivery_log set status='uncertain' where owner_id=t.owner_id and campaign_id=t.campaign_id and recipient_key=t.recipient_key and status='reserved';
 if not found then return null; end if;
 return t.payload;
end; $$;
revoke all on function public.claim_outreach_ticket(text,text) from public,anon,authenticated;
grant execute on function public.claim_outreach_ticket(text,text) to service_role;
