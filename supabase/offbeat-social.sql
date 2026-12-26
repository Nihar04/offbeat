-- OFFBEAT 0.10.0: social layer. Run in the SAME OFFBEAT project as Phase 9.
-- Deliberately no changes to auth.users or offbeat_checkpoints.
begin;
create table if not exists public.offbeat_artist_profiles (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  artist_id uuid not null unique default gen_random_uuid(),
  handle text not null unique check (handle ~ '^[a-z][a-z0-9_]{2,19}$'
    and handle not in ('admin','administrator','offbeat','support','system','moderator','official','null','undefined')),
  display_name text not null check (display_name=btrim(display_name) and char_length(display_name) between 1 and 40 and display_name !~ '[[:cntrl:]]'),
  bio text not null default '' check (bio=btrim(bio) and char_length(bio)<=200 and bio !~ '[[:cntrl:]]'),
  style text not null check (style in ('exploring','rhythm','melody','texture','hybrid')),
  dna_archetype text,
  dna_rhythm integer,
  dna_melody integer,
  dna_texture integer,
  published boolean not null default false,
  revision integer not null default 1 check (revision>=1),
  updated_at timestamptz not null default now(),
  constraint offbeat_public_dna_shape check (
    case when dna_archetype is null or dna_archetype='signal-forming'
      then dna_rhythm is null and dna_melody is null and dna_texture is null
      else coalesce(dna_archetype in ('rhythm-architect','melody-weaver','atmosphere-sculptor','fusion-designer')
        and dna_rhythm between 0 and 100 and dna_melody between 0 and 100 and dna_texture between 0 and 100
        and (dna_rhythm+dna_melody+dna_texture)=100,false)
    end
  )
);
create table if not exists public.offbeat_artist_follows (
  owner_id uuid not null references auth.users(id) on delete cascade,
  artist_id uuid not null references public.offbeat_artist_profiles(artist_id) on delete cascade,
  primary key(owner_id,artist_id)
);
create index if not exists offbeat_artist_public_handle on public.offbeat_artist_profiles(handle) where published;
create index if not exists offbeat_artist_follow_target on public.offbeat_artist_follows(artist_id);

-- Neither table is directly accessible by the browser roles. RLS is enabled
-- with no allow policies; carefully scoped RPCs are the only API surface.
alter table public.offbeat_artist_profiles enable row level security;
alter table public.offbeat_artist_follows enable row level security;
revoke all on public.offbeat_artist_profiles,public.offbeat_artist_follows from public,anon,authenticated;

-- Explicit projection: never return owner_id, private draft status, dates,
-- cloud save, auth email, or any new columns that might be added later.
create or replace function public.offbeat_artist_public(p public.offbeat_artist_profiles)
returns jsonb language sql stable security invoker set search_path=''
as $$
  select jsonb_build_object('artist_id',($1).artist_id,'handle',($1).handle,'display_name',($1).display_name,
    'bio',($1).bio,'style',($1).style,'dna_archetype',($1).dna_archetype,
    'dna_rhythm',($1).dna_rhythm,'dna_melody',($1).dna_melody,'dna_texture',($1).dna_texture)
$$;
create or replace function public.offbeat_artist_require_owner(p_owner uuid)
returns uuid language plpgsql stable security invoker set search_path=''
as $$
declare v_owner uuid := auth.uid();
begin
  if v_owner is null or v_owner is distinct from p_owner then
    raise exception 'Account changed or sign-in required.' using errcode='42501';
  end if;
  return v_owner;
end;
$$;
revoke all on function public.offbeat_artist_public(public.offbeat_artist_profiles) from public,anon,authenticated;
revoke all on function public.offbeat_artist_require_owner(uuid) from public,anon,authenticated;

create or replace function public.offbeat_artist_find(p_artist uuid)
returns jsonb language sql stable security definer set search_path=''
as $$
  select public.offbeat_artist_public(p) from public.offbeat_artist_profiles p
  where p.artist_id=p_artist and p.published=true
$$;

-- Search by handle prefix; bounded result and keyset pagination. No dynamic SQL.
-- Following-only uses the caller's actual JWT identity.
create or replace function public.offbeat_artist_directory(
  p_prefix text,p_style text,p_after text,p_following boolean,p_owner uuid)
returns jsonb language plpgsql stable security definer set search_path=''
as $$
declare v_owner uuid := null;
begin
  if p_prefix is null or p_prefix !~ '^[a-z0-9_]{0,20}$'
    or p_after is not null and p_after !~ '^[a-z][a-z0-9_]{2,19}$'
    or p_style is not null and p_style not in ('exploring','rhythm','melody','texture','hybrid')
    or p_following is null then
    raise exception 'Invalid directory filter.' using errcode='22023';
  end if;
  if p_following then v_owner:=public.offbeat_artist_require_owner(p_owner); end if;
  return coalesce((
    select jsonb_agg(public.offbeat_artist_public(q.profile) order by q.handle) from (
      select p as profile,p.handle from public.offbeat_artist_profiles p
      where p.published=true and left(p.handle,length(p_prefix))=p_prefix
        and (p_after is null or p.handle>p_after)
        and (p_style is null or p.style=p_style)
        and (not p_following or exists(select 1 from public.offbeat_artist_follows f where f.owner_id=v_owner and f.artist_id=p.artist_id))
      order by p.handle limit 25
    ) q
  ),'[]'::jsonb);
end;
$$;

create or replace function public.offbeat_artist_mine(p_owner uuid)
returns jsonb language plpgsql stable security definer set search_path=''
as $$
declare v_owner uuid:=public.offbeat_artist_require_owner(p_owner);
begin
  return (select public.offbeat_artist_public(p)||jsonb_build_object('published',p.published,'revision',p.revision,'updated_at',p.updated_at)
    from public.offbeat_artist_profiles p where p.owner_id=v_owner);
end;
$$;

create or replace function public.offbeat_artist_save(
  p_owner uuid,p_expected_artist uuid,p_expected_revision integer,p_handle text,p_name text,p_bio text,p_style text,
  p_archetype text,p_rhythm integer,p_melody integer,p_texture integer,p_publish boolean)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_owner uuid:=public.offbeat_artist_require_owner(p_owner);
v_profile public.offbeat_artist_profiles;
begin
  if p_publish is null or (p_expected_artist is null)<>(p_expected_revision is null) then
    raise exception 'Invalid profile revision.' using errcode='22023';
  end if;
  if p_expected_artist is null then
    insert into public.offbeat_artist_profiles(owner_id,handle,display_name,bio,style,dna_archetype,dna_rhythm,dna_melody,dna_texture,published)
    values(v_owner,p_handle,p_name,p_bio,p_style,p_archetype,p_rhythm,p_melody,p_texture,p_publish)
    on conflict(owner_id) do nothing returning * into v_profile;
  else
    update public.offbeat_artist_profiles p set handle=p_handle,display_name=p_name,bio=p_bio,style=p_style,
      dna_archetype=p_archetype,dna_rhythm=p_rhythm,dna_melody=p_melody,dna_texture=p_texture,published=p_publish,
      revision=p.revision+1,updated_at=clock_timestamp()
    where p.owner_id=v_owner and p.artist_id=p_expected_artist and p.revision=p_expected_revision
    returning * into v_profile;
  end if;
  if not found then raise exception 'Profile changed. Refresh before retrying.' using errcode='40001'; end if;
  return public.offbeat_artist_public(v_profile)||jsonb_build_object('published',v_profile.published,'revision',v_profile.revision,'updated_at',v_profile.updated_at);
end;
$$;

-- Hide without accidentally saving unsaved edits. Delete also releases handle
-- and removes incoming follows via FK; neither operation touches the save table.
create or replace function public.offbeat_artist_remove(p_owner uuid,p_artist uuid,p_revision integer,p_delete boolean)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_owner uuid:=public.offbeat_artist_require_owner(p_owner);
v_profile public.offbeat_artist_profiles;
begin
  if p_delete is null then raise exception 'Invalid action.' using errcode='22023'; end if;
  if p_delete then
    delete from public.offbeat_artist_profiles p where p.owner_id=v_owner and p.artist_id=p_artist and p.revision=p_revision returning * into v_profile;
  else
    update public.offbeat_artist_profiles p set published=false,revision=p.revision+1,updated_at=clock_timestamp()
    where p.owner_id=v_owner and p.artist_id=p_artist and p.revision=p_revision returning * into v_profile;
  end if;
  if not found then raise exception 'Profile changed. Refresh before retrying.' using errcode='40001'; end if;
  if p_delete then return null; end if;
  return public.offbeat_artist_public(v_profile)||jsonb_build_object('published',v_profile.published,'revision',v_profile.revision,'updated_at',v_profile.updated_at);
end;
$$;

create or replace function public.offbeat_artist_following(p_owner uuid)
returns jsonb language plpgsql stable security definer set search_path=''
as $$
declare v_owner uuid:=public.offbeat_artist_require_owner(p_owner);
begin
  return coalesce((select jsonb_agg(f.artist_id order by f.artist_id)
    from public.offbeat_artist_follows f where f.owner_id=v_owner),'[]'::jsonb);
end;
$$;

create or replace function public.offbeat_artist_follow(p_owner uuid,p_artist uuid,p_follow boolean)
returns boolean language plpgsql security definer set search_path=''
as $$
declare v_owner uuid:=public.offbeat_artist_require_owner(p_owner);
begin
  if p_artist is null or p_follow is null then raise exception 'Invalid follow request.' using errcode='22023'; end if;
  -- Serialize a user's own list edits so simultaneous devices respect the cap.
  perform pg_advisory_xact_lock(hashtextextended('offbeat:follow:'||v_owner::text,0));
  if not p_follow then
    delete from public.offbeat_artist_follows where owner_id=v_owner and artist_id=p_artist;
    return false;
  end if;
  if not exists(select 1 from public.offbeat_artist_profiles p where p.artist_id=p_artist and p.published and p.owner_id<>v_owner) then
    raise exception 'Artist unavailable or this is your own profile.' using errcode='22023';
  end if;
  if exists(select 1 from public.offbeat_artist_follows f where f.owner_id=v_owner and f.artist_id=p_artist) then return true; end if;
  if (select count(*) from public.offbeat_artist_follows where owner_id=v_owner)>=200 then
    raise exception 'Following limit reached (200).' using errcode='22023';
  end if;
  insert into public.offbeat_artist_follows(owner_id,artist_id) values(v_owner,p_artist);
  return true;
end;
$$;
-- Explicitly allow a user to remove their own unavailable follows; private
-- rows never reveal the unavailable artist's details.
create or replace function public.offbeat_artist_prune_follows(p_owner uuid)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_owner uuid:=public.offbeat_artist_require_owner(p_owner);
begin
  perform pg_advisory_xact_lock(hashtextextended('offbeat:follow:'||v_owner::text,0));
  delete from public.offbeat_artist_follows f where f.owner_id=v_owner
    and not exists(select 1 from public.offbeat_artist_profiles p where p.artist_id=f.artist_id and p.published);
  return coalesce((select jsonb_agg(f.artist_id order by f.artist_id) from public.offbeat_artist_follows f where f.owner_id=v_owner),'[]'::jsonb);
end;
$$;
revoke all on function public.offbeat_artist_prune_follows(uuid) from public,anon,authenticated;
grant execute on function public.offbeat_artist_prune_follows(uuid) to authenticated;
revoke all on function public.offbeat_artist_find(uuid) from public,anon,authenticated;
revoke all on function public.offbeat_artist_directory(text,text,text,boolean,uuid) from public,anon,authenticated;
revoke all on function public.offbeat_artist_mine(uuid) from public,anon,authenticated;
revoke all on function public.offbeat_artist_save(uuid,uuid,integer,text,text,text,text,text,integer,integer,integer,boolean) from public,anon,authenticated;
revoke all on function public.offbeat_artist_remove(uuid,uuid,integer,boolean) from public,anon,authenticated;
revoke all on function public.offbeat_artist_following(uuid) from public,anon,authenticated;
revoke all on function public.offbeat_artist_follow(uuid,uuid,boolean) from public,anon,authenticated;

grant execute on function public.offbeat_artist_find(uuid), public.offbeat_artist_directory(text,text,text,boolean,uuid) to anon,authenticated;
grant execute on function public.offbeat_artist_mine(uuid),
  public.offbeat_artist_save(uuid,uuid,integer,text,text,text,text,text,integer,integer,integer,boolean),
  public.offbeat_artist_remove(uuid,uuid,integer,boolean),
  public.offbeat_artist_following(uuid),public.offbeat_artist_follow(uuid,uuid,boolean) to authenticated;
commit;
notify pgrst, 'reload schema';
