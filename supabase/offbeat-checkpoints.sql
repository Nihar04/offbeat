-- OFFBEAT 0.9.0. Run in your OFFBEAT Supabase project's SQL Editor.
-- Dedicated table: no changes to other apps, auth users or existing tables.
begin;
create table if not exists public.offbeat_checkpoints (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  id uuid not null unique default gen_random_uuid(),
  revision integer not null default 1 check (revision >= 1),
  updated_at timestamptz not null default now(),
  snapshot jsonb not null,
  constraint offbeat_snapshot_shape check (
    jsonb_typeof(snapshot) = 'object'
    and coalesce(snapshot->>'format' = 'offbeat-checkpoint', false)
    and coalesce(snapshot->>'schema' = '1', false)
    and coalesce(snapshot->>'playerVersion' = '7', false)
    and coalesce(jsonb_typeof(snapshot->'player') = 'object', false)
    and coalesce(jsonb_typeof(snapshot->'captured') = 'array', false)
    and coalesce(jsonb_typeof(snapshot->'projects') = 'array', false)
    and octet_length(snapshot::text) <= 1048576
  )
);
alter table public.offbeat_checkpoints enable row level security;
revoke all on public.offbeat_checkpoints from public, anon, authenticated;
grant select, delete on public.offbeat_checkpoints to authenticated;
grant insert (owner_id, snapshot), update (snapshot) on public.offbeat_checkpoints to authenticated;

drop policy if exists offbeat_checkpoint_select on public.offbeat_checkpoints;
create policy offbeat_checkpoint_select on public.offbeat_checkpoints for select to authenticated
  using ((select auth.uid()) = owner_id);
drop policy if exists offbeat_checkpoint_insert on public.offbeat_checkpoints;
create policy offbeat_checkpoint_insert on public.offbeat_checkpoints for insert to authenticated
  with check ((select auth.uid()) = owner_id);
drop policy if exists offbeat_checkpoint_update on public.offbeat_checkpoints;
create policy offbeat_checkpoint_update on public.offbeat_checkpoints for update to authenticated
  using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
drop policy if exists offbeat_checkpoint_delete on public.offbeat_checkpoints;
create policy offbeat_checkpoint_delete on public.offbeat_checkpoints for delete to authenticated
  using ((select auth.uid()) = owner_id);

create or replace function public.offbeat_checkpoint_revision()
returns trigger language plpgsql security invoker set search_path = ''
as $$
begin
  new.revision := old.revision + 1;
  new.updated_at := clock_timestamp();
  return new;
end;
$$;
drop trigger if exists offbeat_checkpoint_revision_trigger on public.offbeat_checkpoints;
create trigger offbeat_checkpoint_revision_trigger before update on public.offbeat_checkpoints
for each row execute function public.offbeat_checkpoint_revision();
revoke all on function public.offbeat_checkpoint_revision() from public, anon, authenticated;
commit;
