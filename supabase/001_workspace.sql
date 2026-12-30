-- A private workspace document per authenticated agency owner. No anonymous access.
create table public.agency_workspaces (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  state jsonb not null check (jsonb_typeof(state) = 'object' and octet_length(state::text) <= 2000000),
  version bigint not null default 1 check (version > 0),
  updated_at timestamptz not null default now()
);
alter table public.agency_workspaces enable row level security;
revoke all on public.agency_workspaces from anon;
grant select,insert,update,delete on public.agency_workspaces to authenticated;
create policy "owner reads own workspace" on public.agency_workspaces for select to authenticated using ((select auth.uid()) = owner_id);
create policy "owner creates own workspace" on public.agency_workspaces for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy "owner updates own workspace" on public.agency_workspaces for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy "owner deletes own workspace" on public.agency_workspaces for delete to authenticated using ((select auth.uid()) = owner_id);
