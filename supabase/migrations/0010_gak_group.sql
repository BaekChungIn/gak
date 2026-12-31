-- 연인, 친구끼리 보던 일상을 없앤다. 대신 모임이 생기면 온 사람끼리 1시간마다 지금을 나눈다
-- 규칙: 올린 것은 그 모임에 온 사람만 본다. 여는 때는 모임을 만드는 사람이 고른다 (모임이 생기면 바로, 또는 약속 날만)

-- 0. 혹시 이미 쓰고 있는 사람이 있으면 멈춘다 -------------------------------------------------------------
do $$ begin
  if to_regclass('public.couples') is not null and exists (select 1 from public.couples) then raise exception 'couples_not_empty'; end if;
  if exists (select 1 from public.dailies where event_id is null) then raise exception 'solo_dailies_not_empty'; end if;
end $$;

-- 1. 여는 때 -------------------------------------------------------------------------------------
alter table public.events add column if not exists daily_from text not null default 'now';   -- now 모임이 생기면 바로, day 약속 날만
do $$ begin if not exists (select 1 from pg_constraint where conname = 'events_daily_from_check') then alter table public.events add constraint events_daily_from_check check (daily_from in ('now','day')); end if; end $$;
-- 약속 날 0시 (한국 시간)
create or replace function private.day_zero(e public.events) returns timestamptz language sql immutable set search_path = '' as $$
  select date_trunc('day', e.starts_at at time zone 'Asia/Seoul') at time zone 'Asia/Seoul' $$;
-- 일상 공유가 열리는 때: 모임을 만든 날 0시, 약속 날만 열기로 했으면 약속 날 0시
create or replace function private.day_from(e public.events) returns timestamptz language sql immutable set search_path = '' as $$
  select case when e.daily_from = 'day' then private.day_zero(e) else least(private.day_zero(e), date_trunc('day', e.created_at at time zone 'Asia/Seoul') at time zone 'Asia/Seoul') end $$;
-- 약속 날인가 (오늘 캐릭터와 아침 알림은 약속 날에만)
create or replace function private.on_day(e public.events) returns boolean language sql stable set search_path = '' as $$
  select e.status <> 'canceled' and now() >= private.day_zero(e) and now() < private.day_to(e) $$;
create or replace function public.create_event(p jsonb) returns text language plpgsql security definer set search_path = '' as $$
declare e public.events; pr public.profiles;
begin
  if auth.uid() is null then raise exception 'need_login'; end if;
  select * into pr from public.profiles where id = auth.uid();
  if pr.id is null then raise exception 'need_login'; end if;   -- 비공개 초대장은 로그인 전에도 만들 수 있다. 오픈 팟은 check_event가 막는다
  if (select count(*) from public.events where host_id = pr.id and created_at > now() - interval '1 hour') >= 20 then raise exception 'slow_down'; end if;
  e.host_id := pr.id; e.template_type := p->>'template_type'; e.theme_preset := coalesce(p->>'theme_preset','glow');
  e.effect := coalesce(p->>'effect','sparkle'); e.opening := coalesce(p->>'opening','tear');
  e.cover := coalesce(p->'cover','{}'::jsonb); e.stickers := coalesce(p->'stickers','[]'::jsonb);
  e.visibility := coalesce(p->>'visibility','private'); e.title := left(trim(p->>'title'),60); e.description := p->>'description';
  e.starts_at := (p->>'starts_at')::timestamptz; e.ends_at := (p->>'ends_at')::timestamptz;
  e.location_name := left(trim(coalesce(nullif(p->>'location_name',''),'장소 미정')),60); e.region_tag := p->>'region_tag';
  e.max_participants := coalesce((p->>'max_participants')::int, 4); e.approval_required := coalesce((p->>'approval_required')::boolean, false);
  e.gender_filter := coalesce(p->>'gender_filter','all'); e.age_min := (p->>'age_min')::smallint; e.age_max := (p->>'age_max')::smallint;
  e.meta_json := coalesce(p->'meta_json','{}'::jsonb);
  e.daily := coalesce((p->>'daily')::boolean, e.visibility = 'private'); e.daily_from := case when p->>'daily_from' = 'day' then 'day' else 'now' end; e.loc := coalesce((p->>'loc')::boolean, true); e.cat := private.clean_cat(p->>'cat');
  if e.starts_at < now() - interval '1 hour' then raise exception 'past_date'; end if;
  e := private.check_event(e);
  insert into public.events (host_id,template_type,theme_preset,effect,opening,cover,stickers,visibility,title,description,starts_at,ends_at,location_name,region_tag,max_participants,approval_required,gender_filter,age_min,age_max,meta_json,daily,daily_from,loc,cat)
  values (e.host_id,e.template_type,e.theme_preset,e.effect,e.opening,e.cover,e.stickers,e.visibility,e.title,e.description,e.starts_at,e.ends_at,e.location_name,e.region_tag,e.max_participants,e.approval_required,e.gender_filter,e.age_min,e.age_max,e.meta_json,e.daily,e.daily_from,e.loc,e.cat)
  returning * into e;
  insert into public.event_private (event_id, location_detail) values (e.id, nullif(left(p->>'location_detail',200),''));
  insert into public.event_participants (event_id, user_id, guest_name, avatar, assigned_team, seat)
  values (e.id, pr.id, pr.nickname, pr.avatar, private.pick_team(e), private.pick_seat(e, null));
  perform private.save_polls(e.id, coalesce(p->'polls','[]'::jsonb));
  perform private.recount(e.id);
  return e.slug;
end $$;
create or replace function public.update_event(p_slug text, p jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare e public.events; o public.events;
begin
  select * into e from public.events where slug = p_slug for update;
  if e.id is null or e.host_id is distinct from auth.uid() then raise exception 'not_host'; end if;
  o := e;
  if p ? 'title' then e.title := left(trim(p->>'title'),60); end if;
  if p ? 'description' then e.description := p->>'description'; end if;
  if p ? 'starts_at' then e.starts_at := (p->>'starts_at')::timestamptz; end if;
  if p ? 'ends_at' then e.ends_at := (p->>'ends_at')::timestamptz; end if;
  if p ? 'location_name' then e.location_name := left(trim(p->>'location_name'),60); end if;
  if p ? 'region_tag' then e.region_tag := p->>'region_tag'; end if;
  if p ? 'max_participants' then e.max_participants := (p->>'max_participants')::int; end if;
  if p ? 'approval_required' then e.approval_required := (p->>'approval_required')::boolean; end if;
  if p ? 'gender_filter' then e.gender_filter := p->>'gender_filter'; end if;
  if p ? 'age_min' then e.age_min := (p->>'age_min')::smallint; end if;
  if p ? 'age_max' then e.age_max := (p->>'age_max')::smallint; end if;
  if p ? 'theme_preset' then e.theme_preset := p->>'theme_preset'; end if;
  if p ? 'effect' then e.effect := p->>'effect'; end if;
  if p ? 'opening' then e.opening := p->>'opening'; end if;
  if p ? 'cover' then e.cover := p->'cover'; end if;
  if p ? 'stickers' then e.stickers := p->'stickers'; end if;
  if p ? 'visibility' then e.visibility := p->>'visibility'; end if;
  if p ? 'status' then e.status := p->>'status'; end if;
  if p ? 'daily' then e.daily := coalesce((p->>'daily')::boolean, false); end if;
  if p ? 'daily_from' then e.daily_from := case when p->>'daily_from' = 'day' then 'day' else 'now' end; end if;
  if p ? 'loc' then e.loc := coalesce((p->>'loc')::boolean, false); end if;
  if p ? 'cat' then e.cat := private.clean_cat(p->>'cat'); end if;
  if p ? 'meta_json' then e.meta_json := e.meta_json || (p->'meta_json'); end if;
  if e.max_participants < e.going_count then raise exception 'max_too_small'; end if;
  e := private.check_event(e); e.updated_at := now();
  update public.events set title=e.title,description=e.description,starts_at=e.starts_at,ends_at=e.ends_at,location_name=e.location_name,region_tag=e.region_tag,max_participants=e.max_participants,approval_required=e.approval_required,
    gender_filter=e.gender_filter,age_min=e.age_min,age_max=e.age_max,theme_preset=e.theme_preset,effect=e.effect,opening=e.opening,cover=e.cover,stickers=e.stickers,visibility=e.visibility,status=e.status,meta_json=e.meta_json,daily=e.daily,daily_from=e.daily_from,loc=e.loc,cat=e.cat,updated_at=e.updated_at where id = e.id;
  if o.loc and not e.loc then delete from public.event_way where event_id = e.id; end if;   -- 위치 공유를 끄면 떠 있던 위치도 바로 지운다
  if p ? 'location_detail' then update public.event_private set location_detail = nullif(left(p->>'location_detail',200),'') where event_id = e.id; end if;
  if e.max_participants > o.max_participants or (e.status = 'open' and o.status <> 'open') then perform private.promote(e); end if;
  if e.status = 'canceled' and o.status <> 'canceled' then
    insert into public.notifications (user_id,event_id,kind,title,body) select user_id, e.id, 'canceled', '모임이 취소됐어요', e.title from public.event_participants where event_id = e.id and rsvp_status in ('going','pending','waitlist') and user_id is not null and user_id <> e.host_id;
  elsif e.starts_at <> o.starts_at or e.location_name <> o.location_name then
    insert into public.notifications (user_id,event_id,kind,title,body) select user_id, e.id, 'changed', '시간이나 장소가 바뀌었어요', e.title from public.event_participants where event_id = e.id and rsvp_status = 'going' and user_id is not null and user_id <> e.host_id;
  end if;
end $$;

-- 2. 올리기: 모임에 온 사람만, 그 모임 사람에게만 ------------------------------------------------------------
create or replace function private.can_add_daily(p_name text) returns boolean language plpgsql stable security definer set search_path = '' as $$
declare e public.events; z timestamptz; m text[] := regexp_match(p_name, '^([0-9a-f-]{36})/([0-9a-f-]{36})/[0-9a-f-]{36}(_t|_m|_s)?\.(mp4|webm|jpg)$');
begin
  if auth.uid() is null or m is null or m[2] <> auth.uid()::text then return false; end if;
  select * into e from public.events where id = m[1]::uuid; z := private.day_zero(e);   -- 약속 날 전에 많이 올렸어도 약속 날에는 새로 올릴 수 있게 따로 센다
  return e.id is not null and e.daily and private.day_open(e) and coalesce((private.me_in(e.id)).rsvp_status = 'going', false)
    and (select count(*) from storage.objects o where o.bucket_id = 'daily' and starts_with(o.name, m[1] || '/' || m[2] || '/') and (now() < z or o.created_at >= z)) < 400;
exception when others then return false; end $$;
create or replace function private.can_see_daily(p_name text) returns boolean language sql stable security definer set search_path = '' as $$
  select private.my_file(p_name) or exists (select 1 from public.dailies d where d.key = left(p_name, 110) and private.is_member(d.event_id)) $$;
create or replace function private.can_see_memory(p_name text) returns boolean language sql stable security definer set search_path = '' as $$
  select private.my_file(p_name) or exists (select 1 from public.memories m where m.image_path = replace(p_name, '_s.jpg', '.jpg') and private.is_member(m.event_id)) $$;
create or replace function public.add_daily(p_slug text, p jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare e public.events; me public.event_participants; o public.dailies; r public.dailies; s timestamptz; k text := p->>'key'; kd text := p->>'kind'; ex text := p->>'ext'; de jsonb := coalesce(p->'deco', '[]'::jsonb); u uuid := auth.uid();
begin
  if u is null then raise exception 'not_member'; end if;
  select * into e from public.events where slug = p_slug; if e.id is null then raise exception 'not_found'; end if;
  me := private.me_in(e.id); if coalesce(me.rsvp_status, '') <> 'going' then raise exception 'not_member'; end if;
  if not e.daily then raise exception 'day_off'; end if;
  if not private.day_open(e) then raise exception 'day_closed'; end if;
  if not exists (select 1 from public.profile_private q where q.id = u and q.agree->>'media' is not null) then raise exception 'need_agree'; end if;
  if kd is null or kd not in ('clip','photo','map','text') or ex is null or ex not in ('mp4','webm','jpg') or (kd in ('photo','text') and ex <> 'jpg') or not private.deco_ok(de) then raise exception 'bad_input'; end if;
  if k is null or k !~ ('^' || e.id::text || '/' || u::text || '/[0-9a-f-]{36}$') or not exists (select 1 from storage.objects b where b.bucket_id = 'daily' and b.name = k || '.' || ex) then raise exception 'bad_input'; end if;
  begin s := date_trunc('hour', coalesce((p->>'slot')::timestamptz, now()) at time zone 'Asia/Seoul') at time zone 'Asia/Seoul'; exception when others then raise exception 'bad_input'; end;
  if s > now() or s < private.day_from(e) then raise exception 'bad_input'; end if;   -- 지난 시간도 채울 수 있고, 아직 안 온 시간은 안 된다
  if (select count(*) from public.dailies where author_id = u and updated_at > now() - interval '1 minute') >= 12 then raise exception 'slow_down'; end if;
  select * into o from public.dailies where participant_id = me.id and slot = s for update;
  delete from public.dailies where id = o.id;   -- 같은 시간에 다시 찍으면 바뀐다
  begin insert into public.dailies (event_id, participant_id, author_id, author_name, slot, kind, key, ext, w, h, ms, sound, deco, reel, mini)
    values (e.id, me.id, u, me.guest_name, s, kd, k, ex, least(greatest((p->>'w')::int, 1), 9999), least(greatest((p->>'h')::int, 1), 9999), least(greatest((p->>'ms')::int, 0), 20000), coalesce((p->>'sound')::boolean, false), de, coalesce((p->>'reel')::boolean, true),
      coalesce((p->>'mini')::boolean, false)) returning * into r;
  exception when invalid_text_representation or numeric_value_out_of_range or unique_violation then raise exception 'bad_input'; end;
  if o.id is null then   -- 알림은 띄엄띄엄: 약속 날에는 3시간에 한 번, 그 전에는 12시간에 한 번
    insert into public.notifications (user_id, event_id, kind, title, body)
      select q.user_id, e.id, 'daily', me.guest_name || '님이 ' || extract(hour from s at time zone 'Asia/Seoul')::int || '시 한 컷을 올렸어요', e.title from public.event_participants q
      where q.event_id = e.id and q.rsvp_status = 'going' and q.user_id is not null and q.user_id <> u
        and not exists (select 1 from public.notifications n where n.user_id = q.user_id and n.event_id = e.id and n.kind = 'daily' and n.created_at > now() - case when private.on_day(e) then interval '3 hours' else interval '12 hours' end);
  end if;
  perform private.ping(e.id, 'daily');
  return jsonb_build_object('id', r.id, 'old', case when o.id is not null then jsonb_build_object('key', o.key, 'ext', o.ext) end);
end $$;
create or replace function public.edit_daily(p_id uuid, p jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare d public.dailies; e public.events;
begin
  select * into d from public.dailies where id = p_id; if d.id is null then raise exception 'not_found'; end if;
  if auth.uid() is null or d.author_id is distinct from auth.uid() then raise exception 'not_allowed'; end if;
  select * into e from public.events where id = d.event_id;
  if p ? 'deco' then
    if not private.day_open(e) then raise exception 'day_closed'; end if;
    if not private.deco_ok(p->'deco') then raise exception 'bad_input'; end if;
  end if;
  update public.dailies set deco = case when p ? 'deco' then p->'deco' else deco end, reel = coalesce((p->>'reel')::boolean, reel), updated_at = now() where id = d.id;
  perform private.ping(e.id, 'daily');
end $$;
create or replace function public.drop_daily(p_id uuid) returns void language plpgsql security definer set search_path = '' as $$
declare d public.dailies;
begin
  select * into d from public.dailies where id = p_id; if d.id is null then return; end if;
  if auth.uid() is null or not (d.author_id is not distinct from auth.uid() or private.is_host(d.event_id)) then raise exception 'not_allowed'; end if;
  delete from public.dailies where id = d.id; perform private.ping(d.event_id, 'daily');
end $$;
-- 모임에서 쓸 캐릭터(오늘 옷)는 약속 날에만 만든다. 지우는 것은 언제나 된다
create or replace function public.set_event_char(p_slug text, p_url text default null) returns void language plpgsql security definer set search_path = '' as $$
declare e public.events; me public.event_participants;
begin
  if auth.uid() is null then raise exception 'not_member'; end if;
  select * into e from public.events where slug = p_slug; if e.id is null then raise exception 'not_found'; end if;
  me := private.me_in(e.id); if coalesce(me.rsvp_status, '') <> 'going' then raise exception 'not_member'; end if;
  if nullif(p_url, '') is not null then
    if not private.on_day(e) then raise exception 'day_closed'; end if;
    if not private.pic_ok(p_url) then raise exception 'bad_input'; end if;
  end if;
  update public.event_participants set char_url = nullif(p_url, '') where id = me.id;
end $$;
-- 3. 읽기 ---------------------------------------------------------------------------------------
-- 컷 하나
create or replace function private.clip_json(d public.dailies) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', d.id, 'pid', d.participant_id, 'name', d.author_name, 'slot', d.slot, 'kind', d.kind, 'key', d.key, 'ext', d.ext, 'w', d.w, 'h', d.h, 'ms', d.ms, 'sound', d.sound, 'deco', d.deco, 'reel', d.reel, 'mini', d.mini, 'mine', d.author_id is not distinct from auth.uid(), 'at', d.created_at,
    're', coalesce((select jsonb_agg(jsonb_build_object('p', r.participant_id, 's', r.sticker) order by r.created_at) from public.daily_reacts r where r.daily_id = d.id), '[]'::jsonb)) $$;
-- 홈 카드: 내가 가는 모임마다 온 사람들과 지금(이번 시간과 바로 앞 시간)의 컷
create or replace function public.my_groups() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('now', now(), 'list', coalesce((select jsonb_agg(x.o order by x.s) from (
    select e.starts_at s, jsonb_build_object('event', private.event_json(e), 'is_host', e.host_id is not distinct from auth.uid(), 'open', private.day_open(e), 'n', e.going_count, 'loc', e.loc, 'way', w.v,
      'me', jsonb_build_object('id', p.id, 'name', p.guest_name, 'going', true, 'char', p.char_url),
      'people', coalesce((select jsonb_agg(z.o order by z.a desc, z.b desc, z.c desc, z.d) from (
          select jsonb_build_object('id', q.id, 'name', q.guest_name, 'avatar', q.avatar, 'char', private.char_of(q), 'is_host', q.user_id is not distinct from e.host_id, 'today', k.t,
              'way', case when w.v then (select jsonb_build_object('state', y.state, 'how', y.how, 'eta', y.eta, 'at', y.updated_at) from public.event_way y where y.participant_id = q.id) end) o,
            q.id = p.id a, k.h > 0 b, q.user_id is not distinct from e.host_id c, q.created_at d
          from public.event_participants q cross join lateral (select count(*) t, count(*) filter (where d.slot = date_trunc('hour', now()) or d.created_at > now() - interval '1 hour') h from public.dailies d
            where d.participant_id = q.id and d.slot >= date_trunc('day', now() at time zone 'Asia/Seoul') at time zone 'Asia/Seoul') k
          where q.event_id = e.id and q.rsvp_status = 'going' order by a desc, b desc, c desc, d limit 14) z), '[]'::jsonb),
      'items', coalesce((select jsonb_agg(private.clip_json(d) order by d.created_at) from public.dailies d where d.event_id = e.id and d.slot >= date_trunc('hour', now()) - interval '1 hour'), '[]'::jsonb)) o
    from public.event_participants p join public.events e on e.id = p.event_id cross join lateral (select private.way_open(e) v) w
    where auth.uid() is not null and p.user_id = auth.uid() and p.rsvp_status = 'going' and e.daily and e.status <> 'canceled' and now() < private.day_to(e) order by e.starts_at limit 8) x), '[]'::jsonb)) $$;
create or replace function public.get_day(p_slug text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare e public.events; me public.event_participants; way boolean;
begin
  select * into e from public.events where slug = p_slug; if e.id is null then return null; end if;
  if auth.uid() is null or not private.is_member(e.id) then raise exception 'not_member'; end if; me := private.me_in(e.id); way := private.way_open(e);
  return jsonb_build_object('event', private.event_json(e), 'is_host', private.is_host(e.id), 'now', now(), 'on', e.daily, 'open', e.daily and private.day_open(e), 'from', private.day_from(e), 'to', private.day_to(e), 'loc', e.loc, 'way', way,
    'geo', (select geo from public.event_private where event_id = e.id), 'agree', coalesce((select q.agree from public.profile_private q where q.id = auth.uid()), '{}'::jsonb),
    'me', jsonb_build_object('id', me.id, 'name', me.guest_name, 'going', coalesce(me.rsvp_status = 'going', false), 'char', me.char_url),
    'people', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.guest_name, 'avatar', p.avatar, 'char', private.char_of(p), 'is_host', p.user_id is not distinct from e.host_id,
        'way', case when way then (select jsonb_build_object('state', w.state, 'how', w.how, 'eta', w.eta, 'at', w.updated_at) from public.event_way w where w.participant_id = p.id) end) order by (p.user_id is not distinct from e.host_id) desc, p.created_at)
      from public.event_participants p where p.event_id = e.id and p.rsvp_status = 'going'), '[]'::jsonb),
    'items', coalesce((select jsonb_agg(private.clip_json(d) order by d.slot, d.created_at) from public.dailies d where d.event_id = e.id), '[]'::jsonb));
end $$;
create or replace function public.get_memory(p_slug text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare e public.events; me public.event_participants;
begin
  select * into e from public.events where slug = p_slug; if e.id is null then return null; end if;
  if auth.uid() is null or not private.is_member(e.id) then raise exception 'not_member'; end if; me := private.me_in(e.id);
  return jsonb_build_object('event', private.event_json(e), 'is_host', private.is_host(e.id), 'me', jsonb_build_object('id', me.id, 'name', me.guest_name, 'going', coalesce(me.rsvp_status = 'going', false), 'cat', me.my_cat), 'open', private.memory_open(e), 'opens', private.memory_at(e),
    'spent', (select coalesce(sum(total_amount), 0) from public.settlement_rounds where event_id = e.id),
    'people', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.guest_name, 'avatar', p.avatar, 'is_host', p.user_id is not distinct from e.host_id) order by (p.user_id is not distinct from e.host_id) desc, p.created_at) from public.event_participants p where p.event_id = e.id and p.rsvp_status = 'going'), '[]'::jsonb),
    'items', coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'kind', m.kind, 'content', m.content, 'sticker', m.sticker, 'look', m.look, 'path', m.image_path, 'w', m.w, 'h', m.h, 'pid', m.participant_id, 'to', m.to_participant, 'name', m.author_name, 'mine', m.author_id is not distinct from auth.uid(), 'at', m.created_at,
        're', coalesce((select jsonb_agg(jsonb_build_object('p', r.participant_id, 's', r.sticker) order by r.created_at) from public.memory_reacts r where r.memory_id = m.id), '[]'::jsonb)) order by m.created_at)
      from public.memories m where m.event_id = e.id and private.sees_memory(m)), '[]'::jsonb),
    'film', coalesce((select jsonb_agg(jsonb_build_object('id', q.id, 'path', q.image_path, 'pid', q.participant_id, 'name', q.author_name, 'at', q.created_at) order by q.created_at) from public.event_posts q where q.event_id = e.id and q.post_type = 'photo' and (q.reveal_at is null or q.reveal_at <= now())), '[]'::jsonb));
end $$;
-- 추억 목록의 그림은 약속 날 컷을 먼저 쓴다
create or replace function public.my_memories() returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(x.o order by x.s desc), '[]'::jsonb) from (
    select e.starts_at s, jsonb_build_object('slug', e.slug, 'title', e.title, 'cover', e.cover, 'starts_at', e.starts_at, 'ends_at', e.ends_at, 'location_name', e.location_name, 'template_type', e.template_type, 'k', e.meta_json->>'k', 'cat', coalesce(p.my_cat, e.cat), 'going', e.going_count,
      'mine', exists (select 1 from public.memories m where m.event_id = e.id and m.author_id = auth.uid()),
      'n', (select count(*) from public.memories m where m.event_id = e.id and m.kind in ('photo','cut')), 'fn', (select count(*) from public.event_posts z where z.event_id = e.id and z.post_type = 'photo' and (z.reveal_at is null or z.reveal_at <= now())),
      'lines', (select count(*) from public.memories m where m.event_id = e.id and m.kind = 'line'),
      'letters', (select count(*) from public.memories m where m.event_id = e.id and m.kind = 'letter' and private.sees_memory(m)),
      'pics', coalesce((select jsonb_agg(jsonb_build_object('id', q.id, 'path', q.image_path, 'w', q.w, 'h', q.h, 'kind', q.kind) order by q.hot desc, q.created_at) from (select m.*, (select count(*) from public.memory_reacts r where r.memory_id = m.id) hot from public.memories m where m.event_id = e.id and m.kind in ('photo','cut') order by hot desc, m.created_at limit 5) q), '[]'::jsonb),
      'film', coalesce((select jsonb_agg(jsonb_build_object('id', q.id, 'path', q.image_path, 'at', q.created_at) order by q.created_at) from (select * from public.event_posts z where z.event_id = e.id and z.post_type = 'photo' and (z.reveal_at is null or z.reveal_at <= now()) order by z.created_at limit 5) q), '[]'::jsonb),
      'days', coalesce((select jsonb_agg(jsonb_build_object('id', q.id, 'key', q.key) order by q.d desc, q.slot, q.created_at) from (select z.*, z.slot >= private.day_zero(e) d from public.dailies z where z.event_id = e.id and z.kind <> 'text' order by d desc, z.slot, z.created_at limit 5) q), '[]'::jsonb), 'dn', (select count(*) from public.dailies z where z.event_id = e.id),
      'faces', coalesce((select jsonb_agg(jsonb_build_object('n', q.guest_name, 'a', q.avatar) order by q.created_at) from (select * from public.event_participants z where z.event_id = e.id and z.rsvp_status = 'going' order by z.created_at limit 6) q), '[]'::jsonb)) o
    from public.event_participants p join public.events e on e.id = p.event_id where auth.uid() is not null and p.user_id = auth.uid() and p.rsvp_status = 'going' and private.memory_open(e) order by e.starts_at desc limit 300) x $$;
create or replace function public.drop_friend(p_id uuid, p_block boolean default false) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := private.real_me();
begin delete from public.friends where (a = u and b = p_id) or (a = p_id and b = u); if p_block and p_id <> u then insert into public.user_blocks (blocker_id, blocked_id) values (u, p_id) on conflict do nothing; end if; end $$;
-- 4. 약속 날 아침 알림 -----------------------------------------------------------------------------
create or replace function private.tick() returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from public.event_way w using public.events e where e.id = w.event_id and not private.way_open(e);
  insert into public.notifications (user_id, event_id, kind, title, body)
  select p.user_id, e.id, 'film', '필름이 현상됐어요', e.title || ', 사진 ' || c.n || '장'
  from public.events e
  cross join lateral (select count(*) as n from public.event_posts q where q.event_id = e.id and q.post_type = 'photo') c
  join public.event_participants p on p.event_id = e.id and p.rsvp_status = 'going' and p.user_id is not null
  where e.starts_at between now() - interval '3 days' and now() and e.status <> 'canceled' and c.n > 0
    and private.reveal_time(e) between now() - interval '6 hours' and now()
    and not exists (select 1 from public.notifications n where n.event_id = e.id and n.user_id = p.user_id and n.kind = 'film');

  insert into public.notifications (user_id, event_id, kind, title, body)
  select p.user_id, e.id, 'soon', '가는 길 지도가 열렸어요', e.title || ', ' || to_char(e.starts_at at time zone 'Asia/Seoul', 'HH24:MI') || ' ' || e.location_name
  from public.events e join public.event_participants p on p.event_id = e.id and p.rsvp_status = 'going' and p.user_id is not null
  where e.starts_at between now() + interval '30 minutes' and now() + interval '2 hours' and e.status in ('open', 'closed') and e.created_at < now() - interval '1 hour'
    and not exists (select 1 from public.notifications n where n.event_id = e.id and n.user_id = p.user_id and n.kind = 'soon');

  insert into public.notifications (user_id, event_id, kind, title, body)
  select p.user_id, e.id, 'memory', '오늘 어땠어요? 추억을 남겨봐요', e.title
  from public.events e join public.event_participants p on p.event_id = e.id and p.rsvp_status = 'going' and p.user_id is not null
  where e.starts_at > now() - interval '30 days' and private.memory_open(e) and private.memory_at(e) > now() - interval '6 hours'
    and not exists (select 1 from public.notifications n where n.event_id = e.id and n.user_id = p.user_id and n.kind = 'memory');

  -- 약속 날 아침(이른 약속은 두 시간 전)
  insert into public.notifications (user_id, event_id, kind, title, body)
  select p.user_id, e.id, 'day', '오늘이에요! 오늘 하루도 같이 남겨요', e.title || ', 오늘 옷 그대로 캐릭터도 만들 수 있어요'
  from public.events e join public.event_participants p on p.event_id = e.id and p.rsvp_status = 'going' and p.user_id is not null
  where e.daily and e.starts_at between now() - interval '3 days' and now() + interval '1 day' and private.on_day(e)
    and now() >= greatest(private.day_zero(e), least(private.day_zero(e) + interval '8 hours', e.starts_at - interval '2 hours'))
    and not exists (select 1 from public.notifications n where n.event_id = e.id and n.user_id = p.user_id and n.kind = 'day');

  delete from public.safety_links where expires_at < now() - interval '1 day';
  delete from public.notifications where created_at < now() - interval '60 days';
end $$;

-- 5. 안 쓰는 것 지우기 ------------------------------------------------------------------------------
drop trigger if exists gak_gone on public.profiles;
drop function if exists public.ask_mate(uuid, text), public.answer_mate(uuid, boolean), public.drop_mate(), public.set_since(date), public.my_deck(), public.get_board(text, date), public.day_marks(text, date, date), public.set_share(jsonb), public.like_day(uuid, text),
  public.open_memory(text, boolean, boolean), public.shared_memories(), public.get_shared(uuid);
drop function if exists private.on_gone(), private.seers(public.dailies), private.day_json(public.dailies), private.sees_day(public.dailies), private.sees_part(public.event_participants), private.part_json(public.event_participants, int), private.board_who(uuid, text), private.shows(uuid, uuid, text), private.chose(uuid, uuid), private.mate(uuid), private.pals(uuid, uuid), private.ping_user(uuid, text);
drop table if exists public.daily_likes, public.daily_to, public.couples;
drop index if exists public.idx_daily_mine, public.idx_daily_when;
alter table public.dailies drop column if exists to_c, drop column if exists to_f, alter column event_id set not null;
alter table public.event_participants drop column if exists mem_c, drop column if exists mem_f;
alter table public.profile_private drop column if exists share_c, drop column if exists share_f;
delete from public.notifications where kind in ('couple','mate','pal');

-- 6. 권한 ---------------------------------------------------------------------------------------
revoke all on function private.day_zero(public.events), private.on_day(public.events), private.clip_json(public.dailies) from public, anon, authenticated;
revoke all on function public.my_groups() from public, anon; grant execute on function public.my_groups() to authenticated;
