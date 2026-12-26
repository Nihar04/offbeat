-- OFFBEAT 0.11.0. Run after offbeat-social.sql in the existing OFFBEAT project.
-- No changes to private checkpoint tables, auth, or local game storage.
begin;
-- Validate the exact audible arrangement payload (six original instruments).
-- No arbitrary JSON fields, project/owner IDs, external audio, or hidden notes.
create or replace function public.offbeat_release_valid_arrangement(d jsonb)
returns boolean language plpgsql immutable security invoker set search_path=''
as $$
declare
  t jsonb; o jsonb; s jsonb; n numeric; i integer; sid text;
  seen text[]:='{}'; active boolean; name text;
begin
  if jsonb_typeof(d) is distinct from 'object' or octet_length(d::text)>16384 then return false; end if;
  if not (d ?& array['bpm','swing','masterVolume','tracks']) or (select count(*) from jsonb_object_keys(d))<>4 then return false; end if;
  foreach name in array array['bpm','swing','masterVolume'] loop
    if jsonb_typeof(d->name) is distinct from 'number' then return false; end if;
  end loop;
  if (d->>'bpm')::numeric not between 60 and 180 or (d->>'swing')::numeric not between 0 and 60
    or (d->>'masterVolume')::numeric<=0 or (d->>'masterVolume')::numeric>1 then return false; end if;
  if jsonb_typeof(d->'tracks') is distinct from 'array' then return false; end if;
  if jsonb_array_length(d->'tracks') not between 1 and 6 then return false; end if;
  for t in select value from jsonb_array_elements(d->'tracks') loop
    if jsonb_typeof(t) is distinct from 'object' then return false; end if;
    if not (t ?& array['soundId','options','steps','notes','volume','muted','solo']) or (select count(*) from jsonb_object_keys(t))<>7 then return false; end if;
    sid:=t->>'soundId';
    if jsonb_typeof(t->'soundId') is distinct from 'string' or sid not in ('metro-heartbeat','static-bloom','neon-fracture','subterranean','ghost-signal','genesis-echo') or sid=any(seen) then return false; end if;
    seen:=array_append(seen,sid);
    if t->'muted' is distinct from 'false'::jsonb or t->'solo' is distinct from 'false'::jsonb or jsonb_typeof(t->'volume') is distinct from 'number' then return false; end if;
    if (t->>'volume')::numeric<=0 or (t->>'volume')::numeric>1 then return false; end if;
    o:=t->'options';
    if jsonb_typeof(o) is distinct from 'object' then return false; end if;
    if not (o ?& array['pitch','cutoff','duration']) or (select count(*) from jsonb_object_keys(o))<>3 then return false; end if;
    foreach name in array array['pitch','cutoff','duration'] loop
      if jsonb_typeof(o->name) is distinct from 'number' then return false; end if;
    end loop;
    if (o->>'pitch')::numeric not between -12 and 12 or (o->>'cutoff')::numeric not between 200 and 18000 or (o->>'duration')::numeric not between .5 and 2 then return false; end if;
    if jsonb_typeof(t->'steps') is distinct from 'array' or jsonb_typeof(t->'notes') is distinct from 'array' then return false; end if;
    if jsonb_array_length(t->'steps')<>16 or jsonb_array_length(t->'notes')<>16 then return false; end if;
    active:=false;
    for i in 0..15 loop
      s:=t->'steps'->i;
      if jsonb_typeof(s) is distinct from 'boolean' or jsonb_typeof(t->'notes'->i) is distinct from 'number' then return false; end if;
      n:=(t->'notes'->>i)::numeric;
      if n<>trunc(n) or n not between -12 and 12 then return false; end if;
      if (s='false'::jsonb or sid in ('metro-heartbeat','static-bloom','neon-fracture')) and n<>0 then return false; end if;
      if s='true'::jsonb then active:=true; end if;
    end loop;
    if not active then return false; end if;
  end loop;
  return true;
exception when others then return false;
end;
$$;
revoke all on function public.offbeat_release_valid_arrangement(jsonb) from public,anon,authenticated;

create table if not exists public.offbeat_releases(
  release_id uuid primary key default gen_random_uuid(),
  artist_id uuid not null references public.offbeat_artist_profiles(artist_id) on delete cascade,
  title text not null check(title=btrim(title) and char_length(title) between 1 and 64 and title !~ '[[:cntrl:]]'),
  description text not null default '' check(description=btrim(description) and char_length(description)<=200 and description !~ '[[:cntrl:]]'),
  arrangement jsonb not null check(public.offbeat_release_valid_arrangement(arrangement)),
  published boolean not null default false,
  published_at timestamptz,
  revision integer not null default 1 check(revision>=1),
  updated_at timestamptz not null default now(),
  check(not published or published_at is not null)
);
create table if not exists public.offbeat_release_favorites(
  owner_id uuid not null references auth.users(id) on delete cascade,
  release_id uuid not null references public.offbeat_releases(release_id) on delete cascade,
  primary key(owner_id,release_id)
);
create index if not exists offbeat_release_artist_index on public.offbeat_releases(artist_id);
create index if not exists offbeat_release_feed_index on public.offbeat_releases(published_at desc,release_id desc) where published;
create index if not exists offbeat_release_fav_target on public.offbeat_release_favorites(release_id);
alter table public.offbeat_releases enable row level security;
alter table public.offbeat_release_favorites enable row level security;
revoke all on public.offbeat_releases,public.offbeat_release_favorites from public,anon,authenticated;

-- Artist privacy takes precedence. Hiding an artist explicitly hides all
-- releases and advances their revisions; republishing a profile does NOT
-- reactivate previously published releases automatically.
create or replace function public.offbeat_release_on_artist_hide()
returns trigger language plpgsql security invoker set search_path=''
as $$
begin
  if old.published and not new.published then
    update public.offbeat_releases set published=false, revision=revision+1, updated_at=clock_timestamp()
      where artist_id=new.artist_id and published;
  end if;
  return new;
end;
$$;
drop trigger if exists offbeat_release_artist_hide on public.offbeat_artist_profiles;
create trigger offbeat_release_artist_hide after update of published on public.offbeat_artist_profiles
for each row execute function public.offbeat_release_on_artist_hide();
revoke all on function public.offbeat_release_on_artist_hide() from public,anon,authenticated;

-- Directory never returns arrangements; only a specifically chosen detail
-- or owner release includes the intentionally published audible snapshot.
create or replace function public.offbeat_release_card(r public.offbeat_releases,a public.offbeat_artist_profiles)
returns jsonb language sql stable security invoker set search_path=''
as $$
 select jsonb_build_object('release_id',($1).release_id,'artist_id',($1).artist_id,
 'artist_handle',($2).handle,'artist_name',($2).display_name,'title',($1).title,'description',($1).description,
 'bpm',(($1).arrangement->>'bpm')::numeric,'layers',jsonb_array_length(($1).arrangement->'tracks'),
 'published_at',($1).published_at)
$$;
create or replace function public.offbeat_release_owner_card(r public.offbeat_releases,a public.offbeat_artist_profiles)
returns jsonb language sql stable security invoker set search_path=''
as $$
 select public.offbeat_release_card($1,$2)||jsonb_build_object('arrangement',($1).arrangement,'published',($1).published,
 'revision',($1).revision,'updated_at',($1).updated_at)
$$;
revoke all on function public.offbeat_release_card(public.offbeat_releases,public.offbeat_artist_profiles),
public.offbeat_release_owner_card(public.offbeat_releases,public.offbeat_artist_profiles) from public,anon,authenticated;

create or replace function public.offbeat_release_find(p_release uuid)
returns jsonb language sql stable security definer set search_path=''
as $$
 select public.offbeat_release_card(r,a)||jsonb_build_object('arrangement',r.arrangement)
 from public.offbeat_releases r join public.offbeat_artist_profiles a using(artist_id)
 where r.release_id=p_release and r.published and a.published
$$;
create or replace function public.offbeat_release_directory(p_mode text,p_owner uuid,p_artist uuid,p_before_time timestamptz,p_before_id uuid)
returns jsonb language plpgsql stable security definer set search_path=''
as $$
declare v_owner uuid:=null;
begin
 if p_mode is null or p_mode not in ('discover','following','favorites') or (p_before_time is null)<>(p_before_id is null) then
   raise exception 'Invalid release filter.' using errcode='22023';
 end if;
 if p_mode<>'discover' then v_owner:=public.offbeat_artist_require_owner(p_owner); end if;
 return coalesce((
   select jsonb_agg(public.offbeat_release_card(q.release_row,q.artist_row) order by q.release_time desc,q.release_uuid desc)
   from (
     select r as release_row,a as artist_row,r.published_at as release_time,r.release_id as release_uuid
     from public.offbeat_releases r join public.offbeat_artist_profiles a using(artist_id)
     where r.published and a.published and (p_artist is null or r.artist_id=p_artist)
       and (p_before_time is null or (r.published_at,r.release_id)<(p_before_time,p_before_id))
       and (p_mode<>'following' or exists(select 1 from public.offbeat_artist_follows f where f.owner_id=v_owner and f.artist_id=r.artist_id))
       and (p_mode<>'favorites' or exists(select 1 from public.offbeat_release_favorites f where f.owner_id=v_owner and f.release_id=r.release_id))
     order by r.published_at desc,r.release_id desc limit 25
   ) q
 ),'[]'::jsonb);
end;
$$;
create or replace function public.offbeat_release_mine(p_owner uuid)
returns jsonb language plpgsql stable security definer set search_path=''
as $$
declare v_owner uuid:=public.offbeat_artist_require_owner(p_owner);
begin
 return coalesce((select jsonb_agg(public.offbeat_release_owner_card(r,a) order by r.updated_at desc,r.release_id)
   from public.offbeat_releases r join public.offbeat_artist_profiles a using(artist_id) where a.owner_id=v_owner),'[]'::jsonb);
end;
$$;
create or replace function public.offbeat_release_save(p_owner uuid,p_release uuid,p_revision integer,p_title text,p_description text,p_arrangement jsonb,p_publish boolean)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare
 v_owner uuid:=public.offbeat_artist_require_owner(p_owner);
 v_artist public.offbeat_artist_profiles;
 v_release public.offbeat_releases;
begin
 if p_publish is null or (p_release is null)<>(p_revision is null) or not public.offbeat_release_valid_arrangement(p_arrangement) then
   raise exception 'Invalid release data.' using errcode='22023';
 end if;
 select * into v_artist from public.offbeat_artist_profiles where owner_id=v_owner for update;
 if not found then raise exception 'Create an artist profile first.' using errcode='22023'; end if;
 if p_publish and not v_artist.published then raise exception 'Publish your artist profile first.' using errcode='22023'; end if;
 if p_release is null then
   if (select count(*) from public.offbeat_releases where artist_id=v_artist.artist_id)>=30 then raise exception 'Release limit reached (30).' using errcode='22023'; end if;
   insert into public.offbeat_releases(artist_id,title,description,arrangement,published,published_at)
   values(v_artist.artist_id,p_title,p_description,p_arrangement,p_publish,case when p_publish then clock_timestamp() else null end)
   returning * into v_release;
 else
   update public.offbeat_releases r set title=p_title,description=p_description,arrangement=p_arrangement,published=p_publish,
     published_at=case when p_publish then coalesce(r.published_at,clock_timestamp()) else r.published_at end,
     revision=r.revision+1,updated_at=clock_timestamp()
     where r.artist_id=v_artist.artist_id and r.release_id=p_release and r.revision=p_revision returning * into v_release;
   if not found then raise exception 'Release changed. Refresh before retrying.' using errcode='40001'; end if;
 end if;
 return public.offbeat_release_owner_card(v_release,v_artist);
end;
$$;
create or replace function public.offbeat_release_remove(p_owner uuid,p_release uuid,p_revision integer,p_delete boolean)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare
 v_owner uuid:=public.offbeat_artist_require_owner(p_owner);
 v_artist public.offbeat_artist_profiles;
 v_release public.offbeat_releases;
begin
 if p_delete is null then raise exception 'Invalid action.' using errcode='22023'; end if;
 select * into v_artist from public.offbeat_artist_profiles where owner_id=v_owner for update;
 if not found then raise exception 'Artist unavailable.' using errcode='22023'; end if;
 if p_delete then
   delete from public.offbeat_releases r where r.artist_id=v_artist.artist_id and r.release_id=p_release and r.revision=p_revision returning * into v_release;
 else
   update public.offbeat_releases r set published=false,revision=r.revision+1,updated_at=clock_timestamp()
   where r.artist_id=v_artist.artist_id and r.release_id=p_release and r.revision=p_revision returning * into v_release;
 end if;
 if not found then raise exception 'Release changed. Refresh before retrying.' using errcode='40001'; end if;
 if p_delete then return null; end if;
 return public.offbeat_release_owner_card(v_release,v_artist);
end;
$$;

create or replace function public.offbeat_release_favorites_list(p_owner uuid)
returns jsonb language plpgsql stable security definer set search_path=''
as $$
declare v_owner uuid:=public.offbeat_artist_require_owner(p_owner);
begin
 return coalesce((select jsonb_agg(f.release_id order by f.release_id) from public.offbeat_release_favorites f where f.owner_id=v_owner),'[]'::jsonb);
end;
$$;
create or replace function public.offbeat_release_favorite(p_owner uuid,p_release uuid,p_save boolean)
returns boolean language plpgsql security definer set search_path=''
as $$
declare v_owner uuid:=public.offbeat_artist_require_owner(p_owner);
begin
 if p_release is null or p_save is null then raise exception 'Invalid favorite request.' using errcode='22023'; end if;
 perform pg_advisory_xact_lock(hashtextextended('offbeat:release-favs:'||v_owner::text,0));
 if not p_save then
   delete from public.offbeat_release_favorites f where f.owner_id=v_owner and f.release_id=p_release;
   return false;
 end if;
 if not exists(select 1 from public.offbeat_releases r join public.offbeat_artist_profiles a using(artist_id) where r.release_id=p_release and r.published and a.published)
 then raise exception 'Release unavailable.' using errcode='22023'; end if;
 if exists(select 1 from public.offbeat_release_favorites f where f.owner_id=v_owner and f.release_id=p_release) then return true; end if;
 if (select count(*) from public.offbeat_release_favorites where owner_id=v_owner)>=200 then raise exception 'Favorites limit reached (200).' using errcode='22023'; end if;
 insert into public.offbeat_release_favorites(owner_id,release_id) values(v_owner,p_release);
 return true;
end;
$$;
create or replace function public.offbeat_release_prune_favorites(p_owner uuid)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_owner uuid:=public.offbeat_artist_require_owner(p_owner);
begin
 perform pg_advisory_xact_lock(hashtextextended('offbeat:release-favs:'||v_owner::text,0));
 delete from public.offbeat_release_favorites f where f.owner_id=v_owner and not exists(
   select 1 from public.offbeat_releases r join public.offbeat_artist_profiles a using(artist_id) where r.release_id=f.release_id and r.published and a.published);
 return coalesce((select jsonb_agg(f.release_id order by f.release_id) from public.offbeat_release_favorites f where f.owner_id=v_owner),'[]'::jsonb);
end;
$$;
revoke all on function public.offbeat_release_find(uuid),public.offbeat_release_directory(text,uuid,uuid,timestamptz,uuid),
 public.offbeat_release_mine(uuid),public.offbeat_release_save(uuid,uuid,integer,text,text,jsonb,boolean),
 public.offbeat_release_remove(uuid,uuid,integer,boolean),public.offbeat_release_favorites_list(uuid),
 public.offbeat_release_favorite(uuid,uuid,boolean),public.offbeat_release_prune_favorites(uuid) from public,anon,authenticated;
grant execute on function public.offbeat_release_find(uuid),public.offbeat_release_directory(text,uuid,uuid,timestamptz,uuid) to anon,authenticated;
grant execute on function public.offbeat_release_mine(uuid),public.offbeat_release_save(uuid,uuid,integer,text,text,jsonb,boolean),
 public.offbeat_release_remove(uuid,uuid,integer,boolean),public.offbeat_release_favorites_list(uuid),
 public.offbeat_release_favorite(uuid,uuid,boolean),public.offbeat_release_prune_favorites(uuid) to authenticated;
commit;
notify pgrst,'reload schema';
