-- OFFBEAT Alpha 0.12.0. Apply in the same project AFTER Phases 9, 10 and 11.
-- Private discovery preferences and report intake; moderation remains SQL-owner-only.
begin;

create table if not exists public.offbeat_artist_mutes(
  owner_id uuid not null references auth.users(id) on delete cascade,
  artist_id uuid not null references public.offbeat_artist_profiles(artist_id) on delete cascade,
  primary key(owner_id,artist_id)
);
create index if not exists offbeat_artist_mutes_target on public.offbeat_artist_mutes(artist_id);
alter table public.offbeat_artist_mutes enable row level security;
revoke all on public.offbeat_artist_mutes from public,anon,authenticated;

-- No public accusations or copied content. Target IDs survive target deletion
-- so the reviewer can close a report even if the target disappears.
create table if not exists public.offbeat_content_reports(
  report_id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  target_kind text not null check(target_kind in ('artist','release')),
  target_id uuid not null,
  target_revision integer not null check(target_revision>=1),
  reason text not null check(reason in ('harassment','impersonation','explicit','spam','rights','other')),
  details text not null default '' check(details=btrim(details) and char_length(details)<=240 and details !~ '[[:cntrl:]]'),
  status text not null default 'pending' check(status in ('pending','dismissed','actioned')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  check((status='pending')=(reviewed_at is null)),
  unique(owner_id,target_kind,target_id)
);
create index if not exists offbeat_content_reports_pending on public.offbeat_content_reports(created_at,report_id) where status='pending';
create index if not exists offbeat_content_reports_target on public.offbeat_content_reports(target_kind,target_id);
alter table public.offbeat_content_reports enable row level security;
revoke all on public.offbeat_content_reports from public,anon,authenticated;

-- Admin holds are distinct from an ordinary unpublish. Legacy public-save
-- functions cannot override a hold because the invariant is enforced at the table.
alter table public.offbeat_artist_profiles add column if not exists moderation_hold boolean not null default false;
alter table public.offbeat_releases add column if not exists moderation_hold boolean not null default false;
alter table public.offbeat_artist_profiles drop constraint if exists offbeat_artist_hold_private;
alter table public.offbeat_artist_profiles add constraint offbeat_artist_hold_private check(not moderation_hold or not published);
alter table public.offbeat_releases drop constraint if exists offbeat_release_hold_private;
alter table public.offbeat_releases add constraint offbeat_release_hold_private check(not moderation_hold or not published);
create or replace function public.offbeat_community_hold_guard()
returns trigger language plpgsql security invoker set search_path=''
as $$
begin
  if new.moderation_hold and new.published then
    raise exception 'Publication is on a moderation hold. Review Community settings.' using errcode='22023';
  end if;
  return new;
end;
$$;
drop trigger if exists offbeat_artist_hold_guard on public.offbeat_artist_profiles;
create trigger offbeat_artist_hold_guard before insert or update on public.offbeat_artist_profiles
for each row execute function public.offbeat_community_hold_guard();
drop trigger if exists offbeat_release_hold_guard on public.offbeat_releases;
create trigger offbeat_release_hold_guard before insert or update on public.offbeat_releases
for each row execute function public.offbeat_community_hold_guard();
revoke all on function public.offbeat_community_hold_guard() from public,anon,authenticated;

create or replace function public.offbeat_community_mute(p_owner uuid,p_artist uuid,p_mute boolean)
returns boolean language plpgsql security definer set search_path=''
as $$
declare v_owner uuid:=public.offbeat_artist_require_owner(p_owner);
begin
  if p_artist is null or p_mute is null then raise exception 'Invalid mute request.' using errcode='22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended('offbeat:mutes:'||v_owner::text,0));
  if not p_mute then
    delete from public.offbeat_artist_mutes where owner_id=v_owner and artist_id=p_artist;
    return false;
  end if;
  if exists(select 1 from public.offbeat_artist_mutes m where m.owner_id=v_owner and m.artist_id=p_artist) then return true; end if;
  if not exists(select 1 from public.offbeat_artist_profiles a where a.artist_id=p_artist and a.published and a.owner_id<>v_owner) then
    raise exception 'Artist unavailable or this is your own profile.' using errcode='22023';
  end if;
  if (select count(*) from public.offbeat_artist_mutes m where m.owner_id=v_owner)>=200 then
    raise exception 'Mute limit reached (200).' using errcode='22023';
  end if;
  insert into public.offbeat_artist_mutes(owner_id,artist_id) values(v_owner,p_artist);
  return true;
end;
$$;

create or replace function public.offbeat_community_report(p_owner uuid,p_kind text,p_target uuid,p_reason text,p_details text)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare
  v_owner uuid:=public.offbeat_artist_require_owner(p_owner);
  v_revision integer;
  v_report public.offbeat_content_reports;
begin
  if p_kind is null or p_kind not in ('artist','release') or p_target is null
    or p_reason is null or p_reason not in ('harassment','impersonation','explicit','spam','rights','other')
    or p_details is null or p_details<>btrim(p_details) or char_length(p_details)>240 or p_details ~ '[[:cntrl:]]' then
    raise exception 'Invalid report.' using errcode='22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('offbeat:reports:'||v_owner::text,0));
  select * into v_report from public.offbeat_content_reports r where r.owner_id=v_owner and r.target_kind=p_kind and r.target_id=p_target;
  if not found then
    if p_kind='artist' then
      select a.revision into v_revision from public.offbeat_artist_profiles a where a.artist_id=p_target and a.published and a.owner_id<>v_owner;
    else
      select r.revision into v_revision from public.offbeat_releases r join public.offbeat_artist_profiles a using(artist_id)
      where r.release_id=p_target and r.published and a.published and a.owner_id<>v_owner;
    end if;
    if v_revision is null then raise exception 'Content unavailable or this is your own content.' using errcode='22023'; end if;
    if (select count(*) from public.offbeat_content_reports r where r.owner_id=v_owner and r.status='pending')>=20
      or (select count(*) from public.offbeat_content_reports r where r.owner_id=v_owner)>=100 then
      raise exception 'Report limit reached (20 open / 100 total).' using errcode='22023';
    end if;
    insert into public.offbeat_content_reports(owner_id,target_kind,target_id,target_revision,reason,details)
    values(v_owner,p_kind,p_target,v_revision,p_reason,p_details) returning * into v_report;
  end if;
  -- Duplicate submission returns the existing safe receipt, not another report.
  return jsonb_build_object('report_id',v_report.report_id,'target_kind',v_report.target_kind,'target_id',v_report.target_id,
    'reason',v_report.reason,'status',case when v_report.status='pending' then 'pending' else 'reviewed' end,'created_at',v_report.created_at);
end;
$$;

create or replace function public.offbeat_community_state(p_owner uuid)
returns jsonb language plpgsql stable security definer set search_path=''
as $$
declare v_owner uuid:=public.offbeat_artist_require_owner(p_owner);
begin
  return jsonb_build_object(
    'mutes',coalesce((select jsonb_agg(jsonb_build_object('artist_id',a.artist_id,
      'handle',case when a.published then a.handle else null end,
      'display_name',case when a.published then a.display_name else null end) order by a.artist_id)
      from public.offbeat_artist_mutes m join public.offbeat_artist_profiles a using(artist_id) where m.owner_id=v_owner),'[]'::jsonb),
    'reports',coalesce((select jsonb_agg(jsonb_build_object('report_id',r.report_id,'target_kind',r.target_kind,'target_id',r.target_id,
      'reason',r.reason,'status',case when r.status='pending' then 'pending' else 'reviewed' end,'created_at',r.created_at)
      order by r.created_at desc,r.report_id desc) from public.offbeat_content_reports r where r.owner_id=v_owner),'[]'::jsonb),
    'held_artist',(select jsonb_build_object('artist_id',a.artist_id,'handle',a.handle)
      from public.offbeat_artist_profiles a where a.owner_id=v_owner and a.moderation_hold),
    'held_releases',coalesce((select jsonb_agg(jsonb_build_object('release_id',r.release_id,'title',r.title) order by r.release_id)
      from public.offbeat_releases r join public.offbeat_artist_profiles a using(artist_id) where a.owner_id=v_owner and r.moderation_hold),'[]'::jsonb)
  );
end;
$$;

revoke all on function public.offbeat_community_mute(uuid,uuid,boolean),
 public.offbeat_community_report(uuid,text,uuid,text,text),public.offbeat_community_state(uuid)
 from public,anon,authenticated;
grant execute on function public.offbeat_community_mute(uuid,uuid,boolean),
 public.offbeat_community_report(uuid,text,uuid,text,text),public.offbeat_community_state(uuid) to authenticated;

-- Replace ONLY the two existing directory routines. Mutes use auth.uid()
-- rather than a supplied viewer ID; signed-out public directories are unchanged.
create or replace function public.offbeat_artist_directory(
  p_prefix text,p_style text,p_after text,p_following boolean,p_owner uuid)
returns jsonb language plpgsql stable security definer set search_path=''
as $$
declare v_owner uuid := null; v_viewer uuid := auth.uid();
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
      where p.published=true
        and not exists(select 1 from public.offbeat_artist_mutes m where m.owner_id=v_viewer and m.artist_id=p.artist_id)
        and left(p.handle,length(p_prefix))=p_prefix
        and (p_after is null or p.handle>p_after)
        and (p_style is null or p.style=p_style)
        and (not p_following or exists(select 1 from public.offbeat_artist_follows f where f.owner_id=v_owner and f.artist_id=p.artist_id))
      order by p.handle limit 25
    ) q
  ),'[]'::jsonb);
end;
$$;

create or replace function public.offbeat_release_directory(p_mode text,p_owner uuid,p_artist uuid,p_before_time timestamptz,p_before_id uuid)
returns jsonb language plpgsql stable security definer set search_path=''
as $$
declare v_owner uuid:=null; v_viewer uuid:=auth.uid();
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
     where r.published and a.published
       and not exists(select 1 from public.offbeat_artist_mutes m where m.owner_id=v_viewer and m.artist_id=r.artist_id)
       and (p_artist is null or r.artist_id=p_artist)
       and (p_before_time is null or (r.published_at,r.release_id)<(p_before_time,p_before_id))
       and (p_mode<>'following' or exists(select 1 from public.offbeat_artist_follows f where f.owner_id=v_owner and f.artist_id=r.artist_id))
       and (p_mode<>'favorites' or exists(select 1 from public.offbeat_release_favorites f where f.owner_id=v_owner and f.release_id=r.release_id))
     order by r.published_at desc,r.release_id desc limit 25
   ) q
 ),'[]'::jsonb);
end;
$$;
revoke all on function public.offbeat_artist_directory(text,text,text,boolean,uuid),
 public.offbeat_release_directory(text,uuid,uuid,timestamptz,uuid) from public,anon,authenticated;
grant execute on function public.offbeat_artist_directory(text,text,text,boolean,uuid),
 public.offbeat_release_directory(text,uuid,uuid,timestamptz,uuid) to anon,authenticated;

-- Review from the authenticated Supabase SQL Editor as the database owner.
-- SECURITY INVOKER, no grants to browser roles, no frontend admin role/secret.
-- A report records the submitted revision, not a copy of the user content.
-- Current text and revision are for human review, not automatic adjudication.
create or replace function public.offbeat_moderation_queue()
returns jsonb language sql stable security invoker set search_path=''
as $$
 select coalesce(jsonb_agg(to_jsonb(q) order by q.created_at,q.report_id),'[]'::jsonb) from (
   select c.report_id,c.target_kind,c.target_id,c.reason,c.details,c.target_revision as reported_revision,c.created_at,
    case when c.target_kind='artist' then a.revision else r.revision end as current_revision,
    case when c.target_kind='artist' then a.display_name else r.title end as current_title,
    case when c.target_kind='artist' then a.bio else r.description end as current_text,
    case when c.target_kind='artist' then a.moderation_hold else r.moderation_hold end as current_hold,
    case when c.target_kind='artist' then a.published else r.published and ra.published end as current_public
   from public.offbeat_content_reports c
   left join public.offbeat_artist_profiles a on c.target_kind='artist' and a.artist_id=c.target_id
   left join public.offbeat_releases r on c.target_kind='release' and r.release_id=c.target_id
   left join public.offbeat_artist_profiles ra on ra.artist_id=r.artist_id
   where c.status='pending' order by c.created_at,c.report_id limit 100
 ) q
$$;

create or replace function public.offbeat_moderation_resolve(p_report uuid,p_action text,p_current_revision integer)
returns text language plpgsql security invoker set search_path=''
as $$
declare v_report public.offbeat_content_reports;
begin
  if p_action is null or p_action not in ('dismiss','hold') then raise exception 'Choose dismiss or hold.' using errcode='22023'; end if;
  select * into v_report from public.offbeat_content_reports c where c.report_id=p_report for update;
  if not found or v_report.status<>'pending' then raise exception 'Report unavailable or already reviewed.' using errcode='40001'; end if;
  if p_action='hold' then
    if p_current_revision is null or p_current_revision<1 then raise exception 'Review current content and supply its revision.' using errcode='22023'; end if;
    if v_report.target_kind='artist' then
      update public.offbeat_artist_profiles a set moderation_hold=true,published=false,revision=a.revision+1,updated_at=clock_timestamp()
      where a.artist_id=v_report.target_id and a.revision=p_current_revision;
    else
      update public.offbeat_releases r set moderation_hold=true,published=false,revision=r.revision+1,updated_at=clock_timestamp()
      where r.release_id=v_report.target_id and r.revision=p_current_revision;
    end if;
    if not found then raise exception 'Target deleted or changed. Review the current queue before retrying.' using errcode='40001'; end if;
  end if;
  update public.offbeat_content_reports set status=case when p_action='hold' then 'actioned' else 'dismissed' end, reviewed_at=clock_timestamp()
  where report_id=p_report;
  return case when p_action='hold' then 'Hold applied; report reviewed.' else 'Report dismissed.' end;
end;
$$;

create or replace function public.offbeat_moderation_lift(p_kind text,p_target uuid,p_current_revision integer)
returns text language plpgsql security invoker set search_path=''
as $$
begin
  if p_kind is null or p_kind not in ('artist','release') or p_current_revision is null or p_current_revision<1 then
    raise exception 'Invalid hold review.' using errcode='22023';
  end if;
  if p_kind='artist' then
    update public.offbeat_artist_profiles a set moderation_hold=false,published=false,revision=a.revision+1,updated_at=clock_timestamp()
    where a.artist_id=p_target and a.moderation_hold and a.revision=p_current_revision;
  else
    update public.offbeat_releases r set moderation_hold=false,published=false,revision=r.revision+1,updated_at=clock_timestamp()
    where r.release_id=p_target and r.moderation_hold and r.revision=p_current_revision;
  end if;
  if not found then raise exception 'Held target unavailable or changed. Review its current revision.' using errcode='40001'; end if;
  return 'Hold lifted. Content remains private until the artist explicitly publishes it.';
end;
$$;
revoke all on function public.offbeat_moderation_queue(),
 public.offbeat_moderation_resolve(uuid,text,integer),public.offbeat_moderation_lift(text,uuid,integer)
 from public,anon,authenticated,service_role;
commit;
notify pgrst,'reload schema';
