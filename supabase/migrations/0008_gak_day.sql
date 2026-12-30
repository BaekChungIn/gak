-- 일상 공유, 위치와 일상 켜고 끄기, 모임 종류(가족, 친구...), 캐릭터, 친구, 문의, 동의 기록, 탈퇴
-- 일상은 약속 날 0시에 열리고 끝나는 날 24시에 닫힌다 (한국 시간). 시간마다 한 컷씩, 그 모임에 온 사람끼리만 본다.

-- 1. 모임 설정 ---------------------------------------------------------------------------------
alter table public.events add column if not exists daily boolean not null default true;   -- 일상 공유 허용
alter table public.events add column if not exists loc boolean not null default true;     -- 서로의 위치 보기 허용
alter table public.events add column if not exists cat text;                              -- 가족, 친구... 또는 직접 적은 말
update public.events set daily = false where visibility = 'open' and daily;               -- 모르는 사람과 만나는 팟은 꺼 둔 채로 시작한다
do $$ begin if not exists (select 1 from pg_constraint where conname = 'events_cat_check') then alter table public.events add constraint events_cat_check check (cat is null or char_length(cat) between 1 and 12); end if; end $$;
create or replace function private.clean_cat(p text) returns text language sql immutable set search_path = '' as $$ select nullif(left(regexp_replace(trim(coalesce(p, '')), '[\s<>]+', ' ', 'g'), 12), '') $$;

alter table public.profiles add column if not exists char_url text check (char_length(char_url) <= 400);    -- 내 캐릭터 (사진은 저장하지 않고 다 만든 그림만)
alter table public.profiles add column if not exists char_on boolean not null default false;               -- 지도와 모임에서 캐릭터 쓰기
alter table public.event_participants add column if not exists char_url text check (char_length(char_url) <= 400);   -- 이 모임에서만 쓰는 캐릭터 (오늘 옷)
alter table public.event_participants add column if not exists my_cat text check (char_length(my_cat) <= 12);        -- 추억을 볼 때 내가 정한 종류
alter table public.profile_private add column if not exists code text unique;                              -- 친구 코드 여섯 자리
alter table public.profile_private add column if not exists prefs jsonb not null default '{}'::jsonb;
alter table public.profile_private add column if not exists agree jsonb not null default '{}'::jsonb;      -- 동의한 때 {"ver","at","loc","media"}
alter table public.profile_private add column if not exists is_admin boolean not null default false;       -- 문의에 답하는 사람. 대시보드에서만 켠다
alter table public.profile_private add column if not exists was uuid[] not null default '{}';               -- 로그인하기 전에 쓰던 비회원 번호들 (파일을 지울 때 함께 찾는다)
alter table public.profile_private add column if not exists tries smallint not null default 0;
alter table public.profile_private add column if not exists tries_at timestamptz;

create or replace function private.pic_ok(p text) returns boolean language sql immutable set search_path = '' as $$ select char_length(p) <= 400 and p ~ '^https://[a-z0-9.-]+/storage/v1/object/public/covers/[0-9a-f-]{36}/[A-Za-z0-9_-]+\.(png|webp|jpg)$' $$;
-- 이 사람이 이 모임에서 보이는 캐릭터: 오늘 만든 것 → 평소 캐릭터(켠 사람만)
create or replace function private.char_of(p public.event_participants) returns text language sql stable security definer set search_path = '' as $$
  select coalesce(p.char_url, (select u.char_url from public.profiles u where u.id = p.user_id and u.char_on)) $$;

-- 2. 일상 ---------------------------------------------------------------------------------------
create or replace function private.day_from(e public.events) returns timestamptz language sql immutable set search_path = '' as $$
  select date_trunc('day', e.starts_at at time zone 'Asia/Seoul') at time zone 'Asia/Seoul' $$;
create or replace function private.day_to(e public.events) returns timestamptz language sql immutable set search_path = '' as $$
  select (date_trunc('day', (coalesce(e.ends_at, e.starts_at + interval '3 hours') - interval '1 second') at time zone 'Asia/Seoul') + interval '1 day') at time zone 'Asia/Seoul' $$;
create or replace function private.day_open(e public.events) returns boolean language sql stable set search_path = '' as $$
  select e.status <> 'canceled' and now() >= private.day_from(e) and now() < private.day_to(e) $$;

create table if not exists public.dailies (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  participant_id uuid references public.event_participants(id) on delete set null,
  author_id uuid references public.profiles(id) on delete set null,
  author_name text not null,
  slot timestamptz not null,                      -- 몇 시의 한 컷인지 (정각)
  kind text not null check (kind in ('clip','photo','map','text')),
  key text not null unique,                       -- 저장소 경로에서 확장자를 뺀 것. 파일은 key.mp4, 미리보기는 key_t.jpg
  ext text not null check (ext in ('mp4','webm','jpg')),
  w smallint, h smallint, ms int check (ms between 0 and 20000), sound boolean not null default false,
  deco jsonb not null default '[]'::jsonb,        -- 위에 얹은 글, 위치, 날씨, 스티커
  reel boolean not null default true,             -- 모임 영상에 써도 되는지
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create unique index if not exists idx_daily_slot on public.dailies (participant_id, slot);   -- 한 사람이 한 시간에 하나
create index if not exists idx_daily_event on public.dailies (event_id, slot);
create index if not exists idx_daily_author on public.dailies (author_id);
create table if not exists public.daily_reacts (
  daily_id uuid not null references public.dailies(id) on delete cascade,
  participant_id uuid not null references public.event_participants(id) on delete cascade,
  sticker text not null check (sticker ~ '^[a-z0-9]{2,12}$'), created_at timestamptz not null default now(),
  primary key (daily_id, participant_id)
);
create index if not exists idx_dailyre_part on public.daily_reacts (participant_id);
alter table public.dailies enable row level security; alter table public.daily_reacts enable row level security;
revoke all on public.dailies, public.daily_reacts from anon, authenticated;

-- 저장소: 비공개. 경로는 모임/올린 사람/파일
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('daily', 'daily', false, 12582912, array['video/mp4','video/webm','image/jpeg']) on conflict (id) do nothing;
create or replace function private.can_add_daily(p_name text) returns boolean language plpgsql stable security definer set search_path = '' as $$
declare e public.events; m text[] := regexp_match(p_name, '^([0-9a-f-]{36})/([0-9a-f-]{36})/[0-9a-f-]{36}(_t|_m)?\.(mp4|webm|jpg)$');
begin
  if auth.uid() is null or m is null or m[2] <> auth.uid()::text then return false; end if;
  select * into e from public.events where id = m[1]::uuid;
  return e.id is not null and e.daily and private.day_open(e) and coalesce((private.me_in(e.id)).rsvp_status = 'going', false)
    and (select count(*) from storage.objects o where o.bucket_id = 'daily' and starts_with(o.name, m[1] || '/' || m[2] || '/')) < 400;
exception when others then return false; end $$;
-- 내가 올린 파일인가. 로그인하기 전에 쓰던 번호로 올린 것도 내 것이다
create or replace function private.my_file(p_name text, p_part int default 2) returns boolean language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and (split_part(p_name, '/', p_part) = auth.uid()::text or exists (select 1 from public.profile_private q where q.id = auth.uid() and split_part(p_name, '/', p_part) = any (q.was::text[]))) $$;
create or replace function private.can_see_daily(p_name text) returns boolean language sql stable security definer set search_path = '' as $$
  select private.my_file(p_name) or exists (select 1 from public.dailies d where d.key = left(p_name, 110) and private.is_member(d.event_id)) $$;
create or replace function private.can_drop_daily(p_name text) returns boolean language plpgsql stable security definer set search_path = '' as $$
begin return auth.uid() is not null and (private.my_file(p_name) or private.is_host(split_part(p_name,'/',1)::uuid)); exception when others then return false; end $$;
-- 추억 사진과 프로필 사진도 같은 기준: 올린 사람은 언제든 보고 지울 수 있다
create or replace function private.can_see_memory(p_name text) returns boolean language sql stable security definer set search_path = '' as $$
  select private.my_file(p_name) or exists (select 1 from public.memories m where m.image_path = replace(p_name, '_s.jpg', '.jpg') and private.is_member(m.event_id)) $$;
create or replace function private.can_drop_memory(p_name text) returns boolean language plpgsql stable security definer set search_path = '' as $$
begin return auth.uid() is not null and (private.my_file(p_name) or private.is_host(split_part(p_name,'/',1)::uuid)); exception when others then return false; end $$;
drop policy if exists "gak 커버 보기: 내 폴더" on storage.objects;
drop policy if exists "gak 커버 지우기: 내 폴더만" on storage.objects;
create policy "gak 커버 보기: 내 폴더" on storage.objects for select to authenticated using (bucket_id = 'covers' and private.my_file(name, 1));
create policy "gak 커버 지우기: 내 폴더만" on storage.objects for delete to authenticated using (bucket_id = 'covers' and private.my_file(name, 1));
drop policy if exists "gak 일상 올리기: 그날 온 사람만" on storage.objects;
drop policy if exists "gak 일상 보기: 온 사람만" on storage.objects;
drop policy if exists "gak 일상 지우기: 올린 사람과 호스트" on storage.objects;
create policy "gak 일상 올리기: 그날 온 사람만" on storage.objects for insert to authenticated with check (bucket_id = 'daily' and private.can_add_daily(name));
create policy "gak 일상 보기: 온 사람만" on storage.objects for select to authenticated using (bucket_id = 'daily' and private.can_see_daily(name));
create policy "gak 일상 지우기: 올린 사람과 호스트" on storage.objects for delete to authenticated using (bucket_id = 'daily' and private.can_drop_daily(name));

-- 얹은 것 검사: 목록이고, 너무 크지 않고, 태그가 없다
create or replace function private.deco_ok(d jsonb) returns boolean language sql immutable set search_path = '' as $$
  select jsonb_typeof(d) = 'array' and jsonb_array_length(d) <= 40 and pg_column_size(d) <= 24000 and d::text !~* '<\s*(script|img|svg|iframe)' and not exists (select 1 from jsonb_array_elements(d) x where jsonb_typeof(x) <> 'object') $$;

create or replace function public.add_daily(p_slug text, p jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare e public.events; me public.event_participants; o public.dailies; r public.dailies; s timestamptz; k text := p->>'key'; kd text := p->>'kind'; ex text := p->>'ext'; de jsonb := coalesce(p->'deco', '[]'::jsonb);
begin
  if auth.uid() is null then raise exception 'not_member'; end if;
  select * into e from public.events where slug = p_slug; if e.id is null then raise exception 'not_found'; end if;
  me := private.me_in(e.id); if coalesce(me.rsvp_status, '') <> 'going' then raise exception 'not_member'; end if;
  if not e.daily then raise exception 'day_off'; end if;
  if not private.day_open(e) then raise exception 'day_closed'; end if;
  if not exists (select 1 from public.profile_private q where q.id = auth.uid() and q.agree->>'media' is not null) then raise exception 'need_agree'; end if;
  if kd is null or kd not in ('clip','photo','map','text') or ex is null or ex not in ('mp4','webm','jpg') or (kd in ('photo','text') and ex <> 'jpg') or not private.deco_ok(de) then raise exception 'bad_input'; end if;
  if k is null or k !~ ('^' || e.id::text || '/' || auth.uid()::text || '/[0-9a-f-]{36}$') or not exists (select 1 from storage.objects b where b.bucket_id = 'daily' and b.name = k || '.' || ex) then raise exception 'bad_input'; end if;
  begin s := date_trunc('hour', coalesce((p->>'slot')::timestamptz, now()) at time zone 'Asia/Seoul') at time zone 'Asia/Seoul'; exception when others then raise exception 'bad_input'; end;
  if s > now() or s < private.day_from(e) then raise exception 'bad_input'; end if;   -- 지난 시간은 채울 수 있고, 아직 안 온 시간은 안 된다
  if (select count(*) from public.dailies where author_id = auth.uid() and updated_at > now() - interval '1 minute') >= 12 then raise exception 'slow_down'; end if;
  select * into o from public.dailies where participant_id = me.id and slot = s for update;
  delete from public.dailies where id = o.id;   -- 같은 시간에 다시 찍으면 바뀐다
  begin insert into public.dailies (event_id, participant_id, author_id, author_name, slot, kind, key, ext, w, h, ms, sound, deco, reel)
    values (e.id, me.id, auth.uid(), me.guest_name, s, kd, k, ex, least(greatest((p->>'w')::int, 1), 9999), least(greatest((p->>'h')::int, 1), 9999), least(greatest((p->>'ms')::int, 0), 20000), coalesce((p->>'sound')::boolean, false), de, coalesce((p->>'reel')::boolean, true)) returning * into r;
  exception when invalid_text_representation or numeric_value_out_of_range or unique_violation then raise exception 'bad_input'; end;
  if o.id is null then
    insert into public.notifications (user_id, event_id, kind, title, body)
      select q.user_id, e.id, 'daily', me.guest_name || '님이 ' || extract(hour from s at time zone 'Asia/Seoul')::int || '시 한 컷을 올렸어요', e.title from public.event_participants q
      where q.event_id = e.id and q.rsvp_status = 'going' and q.user_id is not null and q.user_id <> auth.uid()
        and not exists (select 1 from public.notifications n where n.user_id = q.user_id and n.event_id = e.id and n.kind = 'daily' and n.created_at > now() - interval '3 hours');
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

create or replace function public.react_daily(p_id uuid, p_sticker text default null) returns void language plpgsql security definer set search_path = '' as $$
declare d public.dailies; me public.event_participants;
begin
  if auth.uid() is null then raise exception 'not_member'; end if;
  select * into d from public.dailies where id = p_id; if d.id is null then raise exception 'not_found'; end if;
  me := private.me_in(d.event_id); if coalesce(me.rsvp_status, '') <> 'going' then raise exception 'not_member'; end if;
  if p_sticker is null then delete from public.daily_reacts where daily_id = d.id and participant_id = me.id;
  else if p_sticker !~ '^[a-z0-9]{2,12}$' then raise exception 'bad_input'; end if;
    insert into public.daily_reacts (daily_id, participant_id, sticker) values (d.id, me.id, p_sticker) on conflict (daily_id, participant_id) do update set sticker = excluded.sticker; end if;
  perform private.ping(d.event_id, 'daily');
end $$;

-- 하루 전부: 온 사람과 지금 상태, 시간별 컷. 닫힌 뒤에도 온 사람은 계속 볼 수 있다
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
    'items', coalesce((select jsonb_agg(jsonb_build_object('id', d.id, 'pid', d.participant_id, 'name', d.author_name, 'slot', d.slot, 'kind', d.kind, 'key', d.key, 'ext', d.ext, 'w', d.w, 'h', d.h, 'ms', d.ms, 'sound', d.sound, 'deco', d.deco, 'reel', d.reel, 'mine', d.author_id is not distinct from auth.uid(), 'at', d.created_at,
        're', coalesce((select jsonb_agg(jsonb_build_object('p', r.participant_id, 's', r.sticker) order by r.created_at) from public.daily_reacts r where r.daily_id = d.id), '[]'::jsonb)) order by d.slot, d.created_at)
      from public.dailies d where d.event_id = e.id), '[]'::jsonb));
end $$;

-- 모임에서 쓸 캐릭터: 약속 날 0시부터 끝나는 날 24시까지 언제든 바꿀 수 있다. 지우는 것은 언제나 된다
create or replace function public.set_event_char(p_slug text, p_url text default null) returns void language plpgsql security definer set search_path = '' as $$
declare e public.events; me public.event_participants;
begin
  if auth.uid() is null then raise exception 'not_member'; end if;
  select * into e from public.events where slug = p_slug; if e.id is null then raise exception 'not_found'; end if;
  me := private.me_in(e.id); if coalesce(me.rsvp_status, '') <> 'going' then raise exception 'not_member'; end if;
  if nullif(p_url, '') is not null then
    if not private.day_open(e) then raise exception 'day_closed'; end if;
    if not private.pic_ok(p_url) then raise exception 'bad_input'; end if;
  end if;
  update public.event_participants set char_url = nullif(p_url, '') where id = me.id;
end $$;
create or replace function public.set_my_cat(p_slug text, p_cat text default null) returns void language sql security definer set search_path = '' as $$
  update public.event_participants set my_cat = private.clean_cat(p_cat) where user_id = auth.uid() and auth.uid() is not null and event_id = (select id from public.events where slug = p_slug) $$;

-- 가는 길: 여는 사람이 위치 공유를 껐으면 열리지 않는다
create or replace function private.way_open(e public.events) returns boolean language sql stable set search_path = '' as $$
  select e.loc and e.status in ('open','closed') and now() between e.starts_at - interval '2 hours' and e.starts_at + interval '1 hour' $$;

-- 3. 고쳐 쓴 함수들 (만들기, 고치기, 초대장 읽기, 프로필, 추억 목록) ---------------------------------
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
  e.daily := coalesce((p->>'daily')::boolean, e.visibility = 'private'); e.loc := coalesce((p->>'loc')::boolean, true); e.cat := private.clean_cat(p->>'cat');
  if e.starts_at < now() - interval '1 hour' then raise exception 'past_date'; end if;
  e := private.check_event(e);
  insert into public.events (host_id,template_type,theme_preset,effect,opening,cover,stickers,visibility,title,description,starts_at,ends_at,location_name,region_tag,max_participants,approval_required,gender_filter,age_min,age_max,meta_json,daily,loc,cat)
  values (e.host_id,e.template_type,e.theme_preset,e.effect,e.opening,e.cover,e.stickers,e.visibility,e.title,e.description,e.starts_at,e.ends_at,e.location_name,e.region_tag,e.max_participants,e.approval_required,e.gender_filter,e.age_min,e.age_max,e.meta_json,e.daily,e.loc,e.cat)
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
  if p ? 'loc' then e.loc := coalesce((p->>'loc')::boolean, false); end if;
  if p ? 'cat' then e.cat := private.clean_cat(p->>'cat'); end if;
  if p ? 'meta_json' then e.meta_json := e.meta_json || (p->'meta_json'); end if;
  if e.max_participants < e.going_count then raise exception 'max_too_small'; end if;
  e := private.check_event(e); e.updated_at := now();
  update public.events set title=e.title,description=e.description,starts_at=e.starts_at,ends_at=e.ends_at,location_name=e.location_name,region_tag=e.region_tag,max_participants=e.max_participants,approval_required=e.approval_required,
    gender_filter=e.gender_filter,age_min=e.age_min,age_max=e.age_max,theme_preset=e.theme_preset,effect=e.effect,opening=e.opening,cover=e.cover,stickers=e.stickers,visibility=e.visibility,status=e.status,meta_json=e.meta_json,daily=e.daily,loc=e.loc,cat=e.cat,updated_at=e.updated_at where id = e.id;
  if o.loc and not e.loc then delete from public.event_way where event_id = e.id; end if;   -- 위치 공유를 끄면 떠 있던 위치도 바로 지운다
  if p ? 'location_detail' then update public.event_private set location_detail = nullif(left(p->>'location_detail',200),'') where event_id = e.id; end if;
  if e.max_participants > o.max_participants or (e.status = 'open' and o.status <> 'open') then perform private.promote(e); end if;
  if e.status = 'canceled' and o.status <> 'canceled' then
    insert into public.notifications (user_id,event_id,kind,title,body) select user_id, e.id, 'canceled', '모임이 취소됐어요', e.title from public.event_participants where event_id = e.id and rsvp_status in ('going','pending','waitlist') and user_id is not null and user_id <> e.host_id;
  elsif e.starts_at <> o.starts_at or e.location_name <> o.location_name then
    insert into public.notifications (user_id,event_id,kind,title,body) select user_id, e.id, 'changed', '시간이나 장소가 바뀌었어요', e.title from public.event_participants where event_id = e.id and rsvp_status = 'going' and user_id is not null and user_id <> e.host_id;
  end if;
end $$;

create or replace function public.get_invite(p_slug text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare e public.events; me public.event_participants; host boolean; mem boolean; o jsonb;
begin
  select * into e from public.events where slug = p_slug; if e.id is null then return null; end if;
  host := e.host_id is not distinct from auth.uid() and auth.uid() is not null;
  if auth.uid() is not null then me := private.me_in(e.id); end if; mem := host or coalesce(me.rsvp_status = 'going', false);
  o := jsonb_build_object('event', private.event_json(e), 'is_host', host, 'now', now(),
    'me', case when me.id is not null then jsonb_build_object('id', me.id, 'status', me.rsvp_status, 'team', me.assigned_team, 'seat', me.seat, 'name', me.guest_name, 'attended', me.is_attended, 'answers', me.custom_answers, 'char', me.char_url) end,
    'location_detail', case when mem then (select location_detail from public.event_private where event_id = e.id) end,
    'has_detail', exists (select 1 from public.event_private where event_id = e.id and location_detail is not null),
    'checkin_code', case when host then (select checkin_code from public.event_private where event_id = e.id) end,
    'participants', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.guest_name, 'avatar', p.avatar, 'char', private.char_of(p), 'status', p.rsvp_status, 'team', p.assigned_team, 'seat', p.seat, 'attended', case when mem then p.is_attended end,
        'is_host', p.user_id is not distinct from e.host_id, 'guest', coalesce(u.is_guest, true), 'good', coalesce(u.attended_count,0), 'bad', coalesce(u.noshow_count,0), 'answers', case when mem then p.custom_answers end) order by (p.user_id is not distinct from e.host_id) desc, p.created_at)
      from public.event_participants p left join public.profiles u on u.id = p.user_id where p.event_id = e.id and (p.rsvp_status in ('going','maybe') or (host and p.rsvp_status in ('pending','waitlist')) or p.id = me.id)), '[]'::jsonb),
    'day', jsonb_build_object('on', e.daily, 'loc', e.loc, 'from', private.day_from(e), 'to', private.day_to(e), 'n', case when mem then (select count(*) from public.dailies d where d.event_id = e.id) else 0 end, 'mine', case when me.id is not null then (select jsonb_agg(d.slot) from public.dailies d where d.participant_id = me.id) end),
    'waiting', (select count(*) from public.event_participants where event_id = e.id and rsvp_status = 'waitlist'),
    'polls', coalesce((select jsonb_agg(jsonb_build_object('id', q.id, 'question', q.question, 'options', q.options, 'votes', coalesce((select jsonb_agg(jsonb_build_object('p', v.participant_id, 'o', v.option_idx)) from public.event_poll_votes v where v.poll_id = q.id), '[]'::jsonb)) order by q.sort, q.id) from public.event_polls q where q.event_id = e.id), '[]'::jsonb),
    'posts', coalesce((select jsonb_agg(x order by x->>'created_at' desc) from (select jsonb_build_object('id', p.id, 'type', p.post_type, 'pid', p.participant_id, 'name', p.author_name, 'content', p.content, 'path', p.image_path, 'mine', p.author_id is not distinct from auth.uid() and auth.uid() is not null, 'created_at', p.created_at) x
      from public.event_posts p where p.event_id = e.id and ((p.post_type = 'notice') or (p.post_type = 'comment' and (mem or e.visibility = 'private')) or (p.post_type = 'photo' and mem and (p.reveal_at is null or p.reveal_at <= now()))) order by p.created_at desc limit 200) y), '[]'::jsonb),
    'film', jsonb_build_object('total', (select count(*) from public.event_posts where event_id = e.id and post_type = 'photo'), 'mine', (select count(*) from public.event_posts where participant_id = me.id and post_type = 'photo'), 'reveal_at', private.reveal_time(e)),
    'rounds', case when mem then coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'title', r.title, 'total', r.total_amount, 'mode', r.split_mode, 'payer', r.payer_id, 'bank_info', r.bank_info, 'toss_link', r.toss_link, 'kakaopay_link', r.kakaopay_link,
        'shares', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'pid', s.participant_id, 'amount', s.amount_due, 'status', s.payment_status)), '[]'::jsonb) from public.settlement_shares s where s.round_id = r.id)) order by r.created_at) from public.settlement_rounds r where r.event_id = e.id), '[]'::jsonb) else '[]'::jsonb end,
    'safety', case when me.id is not null then (select jsonb_build_object('token', token, 'car', car_number, 'status', status) from public.safety_links where event_id = e.id and participant_id = me.id and expires_at > now()) end);
  return o;
end $$;

create or replace function public.set_profile(p jsonb) returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'need_login'; end if;
  update public.profiles set nickname = case when p ? 'nickname' then left(trim(p->>'nickname'),16) else nickname end, avatar = case when p ? 'avatar' then p->>'avatar' else avatar end where id = auth.uid();
  if p ? 'char_url' and nullif(p->>'char_url', '') is not null and not private.pic_ok(p->>'char_url') then raise exception 'bad_input'; end if;
  if p ? 'char_url' or p ? 'char_on' then update public.profiles set char_url = case when p ? 'char_url' then nullif(p->>'char_url', '') else char_url end, char_on = case when p ? 'char_on' then coalesce((p->>'char_on')::boolean, false) else char_on end where id = auth.uid(); end if;
  -- 이미 참석한 모임에 보이는 얼굴도 같이 바꾼다
  if p ? 'avatar' then update public.event_participants set avatar = p->>'avatar' where user_id = auth.uid() and avatar is distinct from p->>'avatar'; end if;
  insert into public.profile_private (id) values (auth.uid()) on conflict do nothing;
  -- 성별은 한 번 정하면 못 바꾼다 (여성 전용 팟 보호). 바꾸려면 고객센터/본인인증
  update public.profile_private set gender = coalesce(gender, p->>'gender'), birth_year = coalesce(birth_year, (p->>'birth_year')::smallint),
    bank_info = case when p ? 'bank_info' then nullif(p->>'bank_info','') else bank_info end, toss_link = case when p ? 'toss_link' then nullif(p->>'toss_link','') else toss_link end,
    kakaopay_link = case when p ? 'kakaopay_link' then nullif(p->>'kakaopay_link','') else kakaopay_link end, prefs = case when jsonb_typeof(p->'prefs') = 'object' and pg_column_size(p->'prefs') < 2000 then prefs || (p->'prefs') else prefs end, updated_at = now() where id = auth.uid();
end $$;

create or replace function public.my_memories() returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(x.o order by x.s desc), '[]'::jsonb) from (
    select e.starts_at s, jsonb_build_object('slug', e.slug, 'title', e.title, 'cover', e.cover, 'starts_at', e.starts_at, 'ends_at', e.ends_at, 'location_name', e.location_name, 'template_type', e.template_type, 'k', e.meta_json->>'k', 'cat', coalesce(p.my_cat, e.cat), 'going', e.going_count,
      'mine', exists (select 1 from public.memories m where m.event_id = e.id and m.author_id = auth.uid()),
      'n', (select count(*) from public.memories m where m.event_id = e.id and m.kind in ('photo','cut')), 'fn', (select count(*) from public.event_posts z where z.event_id = e.id and z.post_type = 'photo' and (z.reveal_at is null or z.reveal_at <= now())),
      'lines', (select count(*) from public.memories m where m.event_id = e.id and m.kind = 'line'),
      'letters', (select count(*) from public.memories m where m.event_id = e.id and m.kind = 'letter' and private.sees_memory(m)),
      'pics', coalesce((select jsonb_agg(jsonb_build_object('id', q.id, 'path', q.image_path, 'w', q.w, 'h', q.h, 'kind', q.kind) order by q.hot desc, q.created_at) from (select m.*, (select count(*) from public.memory_reacts r where r.memory_id = m.id) hot from public.memories m where m.event_id = e.id and m.kind in ('photo','cut') order by hot desc, m.created_at limit 5) q), '[]'::jsonb),
      'film', coalesce((select jsonb_agg(jsonb_build_object('id', q.id, 'path', q.image_path, 'at', q.created_at) order by q.created_at) from (select * from public.event_posts z where z.event_id = e.id and z.post_type = 'photo' and (z.reveal_at is null or z.reveal_at <= now()) order by z.created_at limit 5) q), '[]'::jsonb),
      'days', coalesce((select jsonb_agg(jsonb_build_object('id', q.id, 'key', q.key) order by q.slot, q.created_at) from (select * from public.dailies z where z.event_id = e.id and z.kind <> 'text' order by z.slot, z.created_at limit 5) q), '[]'::jsonb), 'dn', (select count(*) from public.dailies z where z.event_id = e.id),
      'faces', coalesce((select jsonb_agg(jsonb_build_object('n', q.guest_name, 'a', q.avatar) order by q.created_at) from (select * from public.event_participants z where z.event_id = e.id and z.rsvp_status = 'going' order by z.created_at limit 6) q), '[]'::jsonb)) o
    from public.event_participants p join public.events e on e.id = p.event_id where auth.uid() is not null and p.user_id = auth.uid() and p.rsvp_status = 'going' and private.memory_open(e) order by e.starts_at desc limit 300) x $$;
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

-- 4. 친구 ---------------------------------------------------------------------------------------
create table if not exists public.friends (
  a uuid not null references public.profiles(id) on delete cascade,   -- 신청한 사람
  b uuid not null references public.profiles(id) on delete cascade,   -- 받은 사람
  ok boolean not null default false, created_at timestamptz not null default now(),
  primary key (a, b), check (a <> b)
);
create unique index if not exists idx_friend_pair on public.friends (least(a, b), greatest(a, b));
create index if not exists idx_friend_b on public.friends (b);
alter table public.friends enable row level security; revoke all on public.friends from anon, authenticated;
create or replace function private.new_code() returns text language plpgsql volatile set search_path = '' as $$
declare a constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; b bytea; s text;
begin
  for n in 1..20 loop b := extensions.gen_random_bytes(6); s := ''; for i in 0..5 loop s := s || substr(a, (get_byte(b, i) % 31) + 1, 1); end loop;
    if not exists (select 1 from public.profile_private where code = s) then return s; end if; end loop;
  raise exception 'slow_down';
end $$;
create or replace function private.real_me() returns uuid language plpgsql stable security definer set search_path = '' as $$
begin if auth.uid() is null or coalesce((select is_guest from public.profiles where id = auth.uid()), true) then raise exception 'need_login'; end if; return auth.uid(); end $$;
create or replace function private.face(p uuid) returns jsonb language sql stable security definer set search_path = '' as $$ select jsonb_build_object('id', id, 'nickname', nickname, 'avatar', avatar, 'char', case when char_on then char_url end) from public.profiles where id = p $$;

create or replace function public.my_friends() returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := private.real_me(); c text;
begin
  insert into public.profile_private (id) values (u) on conflict do nothing;
  select code into c from public.profile_private where id = u; if c is null then c := private.new_code(); update public.profile_private set code = c where id = u; end if;
  return jsonb_build_object('code', c, 'find', coalesce((select (prefs->>'find')::boolean from public.profile_private where id = u), true),
    'list', coalesce((select jsonb_agg(private.face(case when f.a = u then f.b else f.a end) order by f.created_at desc) from public.friends f where f.ok and u in (f.a, f.b)), '[]'::jsonb),
    'got', coalesce((select jsonb_agg(private.face(f.a) order by f.created_at desc) from public.friends f where not f.ok and f.b = u), '[]'::jsonb),
    'sent', coalesce((select jsonb_agg(private.face(f.b) order by f.created_at desc) from public.friends f where not f.ok and f.a = u), '[]'::jsonb));
end $$;
create or replace function public.new_friend_code() returns text language plpgsql security definer set search_path = '' as $$
declare u uuid := private.real_me(); c text := private.new_code(); begin update public.profile_private set code = c where id = u; return c; end $$;
-- 코드로 찾기. 마구 넣어 보지 못하게 10분에 스무 번까지
create or replace function public.find_friend(p_code text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := private.real_me(); q public.profile_private; f public.friends; me public.profile_private;
begin
  select * into me from public.profile_private where id = u for update;
  if me.tries_at > now() - interval '10 minutes' and me.tries >= 20 then raise exception 'slow_down'; end if;
  update public.profile_private set tries = case when tries_at > now() - interval '10 minutes' then tries + 1 else 1 end, tries_at = case when tries_at > now() - interval '10 minutes' then tries_at else now() end where id = u;
  select * into q from public.profile_private where code = upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  if q.id is null or private.blocked(u, q.id) then return null; end if;
  if q.id = u then return private.face(u) || jsonb_build_object('state', 'me'); end if;
  select * into f from public.friends where (a = u and b = q.id) or (a = q.id and b = u);
  if f.a is null and not coalesce((q.prefs->>'find')::boolean, true) then return null; end if;
  return private.face(q.id) || jsonb_build_object('state', case when f.a is null then 'none' when f.ok then 'ok' when f.a = u then 'sent' else 'got' end);
end $$;
create or replace function public.ask_friend(p_code text) returns text language plpgsql security definer set search_path = '' as $$
declare u uuid := private.real_me(); t jsonb := public.find_friend(p_code); o uuid;
begin
  if t is null then raise exception 'not_found'; end if; o := (t->>'id')::uuid;
  if t->>'state' in ('me','ok','sent') then return t->>'state'; end if;
  if t->>'state' = 'got' then update public.friends set ok = true, created_at = now() where a = o and b = u; perform private.notify(o, null, 'friend', (select nickname from public.profiles where id = u) || '님과 친구가 됐어요', '초대장을 바로 보낼 수 있어요'); return 'ok'; end if;
  if (select count(*) from public.friends where a = u and not ok) >= 50 then raise exception 'slow_down'; end if;
  insert into public.friends (a, b) values (u, o); perform private.notify(o, null, 'friend', (select nickname from public.profiles where id = u) || '님이 친구 신청했어요', '눌러서 받아주세요'); return 'sent';
end $$;
create or replace function public.answer_friend(p_id uuid, p_ok boolean default true) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := private.real_me();
begin
  if p_ok then update public.friends set ok = true, created_at = now() where a = p_id and b = u and not ok; if found then perform private.notify(p_id, null, 'friend', (select nickname from public.profiles where id = u) || '님과 친구가 됐어요', '초대장을 바로 보낼 수 있어요'); end if;
  else delete from public.friends where a = p_id and b = u and not ok; end if;
end $$;
create or replace function public.drop_friend(p_id uuid, p_block boolean default false) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := private.real_me();
begin delete from public.friends where (a = u and b = p_id) or (a = p_id and b = u); if p_block and p_id <> u then insert into public.user_blocks (blocker_id, blocked_id) values (u, p_id) on conflict do nothing; end if; end $$;
-- 친구에게 초대장 보내기: 앱 안 알림으로 간다
create or replace function public.invite_friends(p_slug text, p_ids uuid[]) returns int language plpgsql security definer set search_path = '' as $$
declare u uuid := private.real_me(); e public.events; me public.event_participants; n int;
begin
  select * into e from public.events where slug = p_slug; if e.id is null then raise exception 'not_found'; end if;
  me := private.me_in(e.id); if e.host_id <> u and coalesce(me.rsvp_status, '') <> 'going' then raise exception 'not_member'; end if;
  if e.status not in ('open','closed') or coalesce(array_length(p_ids, 1), 0) not between 1 and 100 then raise exception 'bad_input'; end if;
  insert into public.notifications (user_id, event_id, kind, title, body)
    select x, e.id, 'invite', (select nickname from public.profiles where id = u) || '님이 초대장을 보냈어요', e.title from unnest(p_ids) x
    where exists (select 1 from public.friends f where f.ok and ((f.a = u and f.b = x) or (f.a = x and f.b = u))) and not private.blocked(u, x)
      and not exists (select 1 from public.event_participants p where p.event_id = e.id and p.user_id = x and p.rsvp_status in ('going','pending','waitlist'))
      and not exists (select 1 from public.notifications q where q.user_id = x and q.event_id = e.id and q.kind = 'invite' and q.created_at > now() - interval '12 hours');
  get diagnostics n = row_count; return n;
end $$;
-- 받은 초대장: 아직 답하지 않은 것
create or replace function public.my_invites() returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(x.o order by x.t desc), '[]'::jsonb) from (select distinct on (e.id) n.created_at t, private.event_json(e) || jsonb_build_object('from', n.title) o from public.notifications n join public.events e on e.id = n.event_id
    where n.user_id = auth.uid() and n.kind = 'invite' and e.status in ('open','closed') and e.starts_at > now() - interval '3 hours'
      and not exists (select 1 from public.event_participants p where p.event_id = e.id and p.user_id = auth.uid()) order by e.id, n.created_at desc) x $$;
create or replace function public.my_blocks() returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(private.face(b.blocked_id) order by b.created_at desc), '[]'::jsonb) from public.user_blocks b where b.blocker_id = auth.uid() $$;

-- 5. 문의 ---------------------------------------------------------------------------------------
create table if not exists public.inquiries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  kind text not null check (kind in ('bug','idea','account','report','etc')),
  body text not null check (char_length(body) between 2 and 2000),
  reply_to text check (char_length(reply_to) <= 120), device text check (char_length(device) <= 200),
  answer text check (char_length(answer) <= 2000), answered_at timestamptz, created_at timestamptz not null default now()
);
create index if not exists idx_inq_user on public.inquiries (user_id, created_at desc);
alter table public.inquiries enable row level security; revoke all on public.inquiries from anon, authenticated;
create or replace function public.send_inquiry(p jsonb) returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'need_login'; end if;
  if (select count(*) from public.inquiries where user_id = auth.uid() and created_at > now() - interval '1 hour') >= 5 then raise exception 'slow_down'; end if;
  begin insert into public.inquiries (user_id, kind, body, reply_to, device) values (auth.uid(), p->>'kind', trim(p->>'body'), nullif(trim(p->>'reply_to'), ''), left(p->>'device', 200)); exception when check_violation or not_null_violation then raise exception 'bad_input'; end;
  insert into public.notifications (user_id, kind, title, body) select id, 'inquiry', '새 문의가 왔어요', left(trim(p->>'body'), 60) from public.profile_private where is_admin;
end $$;
create or replace function private.on_answer() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.answer is not null and new.answer is distinct from old.answer then new.answered_at := now(); if new.user_id is not null and old.answer is null then perform private.notify(new.user_id, null, 'inquiry', '문의에 답이 왔어요', left(new.answer, 60)); end if; end if;
  return new;
end $$;
create or replace trigger gak_answer before update of answer on public.inquiries for each row execute function private.on_answer();
create or replace function public.my_inquiries() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('mine', coalesce((select jsonb_agg(to_jsonb(q) - 'user_id' - 'device' order by q.created_at desc) from public.inquiries q where q.user_id = auth.uid()), '[]'::jsonb),
    'all', case when exists (select 1 from public.profile_private where id = auth.uid() and is_admin) then coalesce((select jsonb_agg(to_jsonb(q) - 'user_id' || jsonb_build_object('who', (select nickname from public.profiles where id = q.user_id)) order by (q.answer is not null), q.created_at desc) from (select * from public.inquiries order by created_at desc limit 200) q), '[]'::jsonb) end) $$;
create or replace function public.answer_inquiry(p_id uuid, p_text text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.profile_private where id = auth.uid() and is_admin) then raise exception 'not_allowed'; end if;
  if char_length(trim(coalesce(p_text, ''))) not between 1 and 2000 then raise exception 'bad_input'; end if;
  update public.inquiries set answer = trim(p_text) where id = p_id;
end $$;

-- 6. 동의와 개인정보 ------------------------------------------------------------------------------
-- 필수 동의(만 14세 이상, 이용약관, 개인정보)와 선택 동의(위치, 사진과 영상)를 언제 했는지 서버 시각으로 남긴다
create or replace function public.save_agree(p jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare a jsonb; t text := to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"');
begin
  if auth.uid() is null then raise exception 'need_login'; end if;
  insert into public.profile_private (id) values (auth.uid()) on conflict do nothing;
  select agree into a from public.profile_private where id = auth.uid() for update;
  if coalesce((p->>'must')::boolean, false) then a := a || jsonb_build_object('at', t, 'ver', left(p->>'ver', 20)); end if;
  if p ? 'loc' then a := a || jsonb_build_object('loc', case when (p->>'loc')::boolean then coalesce(a->>'loc', t) end); end if;
  if p ? 'media' then a := a || jsonb_build_object('media', case when (p->>'media')::boolean then coalesce(a->>'media', t) end); end if;
  if p ? 'loc' and not (p->>'loc')::boolean then delete from public.event_way w using public.event_participants q where q.id = w.participant_id and q.user_id = auth.uid(); end if;
  update public.profile_private set agree = a, updated_at = now() where id = auth.uid(); return a;
end $$;
-- 사진, 영상 저장 동의를 거두면 올린 것을 모두 지운다. 지울 파일 이름을 돌려준다
create or replace function public.wipe_media() returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); r jsonb; w text[];
begin
  if u is null then raise exception 'need_login'; end if;
  select array(select x::text from unnest(was || id) x) into w from public.profile_private where id = u;
  select jsonb_build_object('daily', coalesce((select jsonb_agg(o.name) from storage.objects o where o.bucket_id = 'daily' and split_part(o.name, '/', 2) = any(w)), '[]'::jsonb), 'memory', coalesce((select jsonb_agg(o.name) from storage.objects o where o.bucket_id = 'memory' and split_part(o.name, '/', 2) = any(w)), '[]'::jsonb)) into r;
  delete from public.dailies where author_id = u; delete from public.memories where author_id = u and kind in ('photo','cut');
  update public.profile_private set agree = agree || '{"media":null}'::jsonb, updated_at = now() where id = u; return r;
end $$;
-- 탈퇴: 서버 도우미(bye)만 부른다. 내가 만든 모임은 먼저 참석한 사람에게 넘기고, 나머지 내 흔적을 지운 뒤 지울 파일 목록을 돌려준다
create or replace function public.leave_gak(p_user uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
declare e public.events; h public.event_participants; r jsonb; w text[]; ev uuid[];
begin
  if p_user is null then raise exception 'bad_input'; end if;
  select array(select x::text from unnest(was || id) x) into w from public.profile_private where id = p_user; w := coalesce(w, array[p_user::text]);
  select coalesce(jsonb_agg(jsonb_build_object('b', o.bucket_id, 'n', o.name)), '[]'::jsonb) into r from storage.objects o where o.owner_id = any(w) or (o.bucket_id = 'covers' and split_part(o.name, '/', 1) = any(w)) or (o.bucket_id in ('memory','daily') and split_part(o.name, '/', 2) = any(w));
  for e in select * from public.events where host_id = p_user loop
    select * into h from public.event_participants where event_id = e.id and user_id is not null and user_id <> p_user and rsvp_status = 'going' order by created_at limit 1;
    if h.id is null then delete from public.events where id = e.id;
    else update public.events set host_id = h.user_id, updated_at = now() where id = e.id; perform private.notify(h.user_id, e.id, 'notice', '모임을 이어받았어요', e.title || ', 이제 초대장을 고칠 수 있어요'); end if;
  end loop;
  delete from public.dailies where author_id = p_user; delete from public.memories where author_id = p_user; delete from public.event_posts where author_id = p_user;
  delete from public.memory_reacts x using public.event_participants q where q.id = x.participant_id and q.user_id = p_user; delete from public.daily_reacts x using public.event_participants q where q.id = x.participant_id and q.user_id = p_user;
  ev := array(select event_id from public.event_participants where user_id = p_user); update public.event_participants q set rsvp_status = 'canceled' from public.events v where v.id = q.event_id and q.user_id = p_user and v.starts_at > now() and q.rsvp_status in ('going','maybe','pending','waitlist');
  update public.event_participants set user_id = null, guest_name = '떠난 사람', avatar = 'gamza', char_url = null, my_cat = null, custom_answers = '{}'::jsonb where user_id = p_user;
  delete from public.inquiries where user_id = p_user; perform private.recount(x) from unnest(ev) x;
  return r;
end $$;

-- 비회원으로 쓰던 것을 원래 계정으로 옮긴다: 로그인하기 직전에 쪽지를 받아 두고, 로그인한 다음 그 쪽지로 옮긴다
create table if not exists public.guest_moves (token text primary key, from_id uuid not null references public.profiles(id) on delete cascade, expires_at timestamptz not null);
create index if not exists idx_moves_from on public.guest_moves (from_id);
alter table public.guest_moves enable row level security; revoke all on public.guest_moves from anon, authenticated;
create or replace function public.guest_ticket() returns text language plpgsql security definer set search_path = '' as $$
declare t text := encode(extensions.gen_random_bytes(24), 'hex');
begin
  if auth.uid() is null or not coalesce((select is_guest from public.profiles where id = auth.uid()), false) then return null; end if;
  delete from public.guest_moves where from_id = auth.uid() or expires_at < now(); insert into public.guest_moves values (t, auth.uid(), now() + interval '7 days'); return t;
end $$;
create or replace function public.take_guest(p_token text) returns int language plpgsql security definer set search_path = '' as $$
declare u uuid := private.real_me(); g uuid; n int; ev uuid[];
begin
  delete from public.guest_moves where token = p_token and expires_at > now() returning from_id into g; if g is null or g = u or not coalesce((select is_guest from public.profiles where id = g), false) then return 0; end if;
  ev := array(select event_id from public.event_participants where user_id = g); update public.events set host_id = u where host_id = g;
  update public.event_participants p set user_id = u where p.user_id = g and not exists (select 1 from public.event_participants q where q.event_id = p.event_id and q.user_id = u); get diagnostics n = row_count;
  update public.event_participants set user_id = null, rsvp_status = case when rsvp_status in ('going','maybe','pending','waitlist') then 'canceled' else rsvp_status end where user_id = g;
  update public.event_posts set author_id = u where author_id = g; update public.memories set author_id = u where author_id = g; update public.dailies set author_id = u where author_id = g;
  delete from public.chats where (host_id = g and asker_id = u) or (host_id = u and asker_id = g); delete from public.chats c where c.asker_id = g and exists (select 1 from public.chats d where d.event_id = c.event_id and d.asker_id = u);
  update public.chats set host_id = u where host_id = g; update public.chats set asker_id = u where asker_id = g; update public.chats set last_by = u where last_by = g; update public.chat_msgs set sender_id = u where sender_id = g;
  insert into public.event_likes (event_id, user_id) select event_id, u from public.event_likes where user_id = g on conflict do nothing; delete from public.event_likes where user_id = g;
  update public.notifications set user_id = u where user_id = g; update public.inquiries set user_id = u where user_id = g; delete from public.push_subscriptions where user_id = g;
  update public.profile_private a set kinds = case when a.kinds = '[]'::jsonb then b.kinds else a.kinds end, bank_info = coalesce(a.bank_info, b.bank_info), toss_link = coalesce(a.toss_link, b.toss_link), kakaopay_link = coalesce(a.kakaopay_link, b.kakaopay_link), was = a.was || g || b.was from public.profile_private b where a.id = u and b.id = g;
  update public.profile_private a set gender = coalesce(a.gender, b.gender), birth_year = coalesce(a.birth_year, b.birth_year), agree = (b.agree - 'at' - 'ver') || a.agree, prefs = b.prefs || a.prefs from public.profile_private b where a.id = u and b.id = g;
  -- 아직 이름을 안 정한 새 계정이면 비회원 때 쓰던 이름과 캐릭터도 그대로 이어 준다
  update public.profiles a set nickname = b.nickname, avatar = b.avatar, char_url = b.char_url, char_on = b.char_on from public.profiles b where a.id = u and b.id = g and a.nickname = '각쟁이' and b.nickname <> '각쟁이';
  perform private.recount(x) from unnest(ev) x; return n;
end $$;

-- 구글이나 카카오에 적힌 실명을 그대로 쓰지 않는다. 이름은 가입한 다음 본인이 직접 정한다
create or replace function private.handle_user() returns trigger language plpgsql security definer set search_path = '' as $$
declare c text[] := array['gamza','cat','raccoon','duck','sheep','pigeon','chick','capy','tofu','gimbap','fire','snail'];
begin
  if tg_op = 'INSERT' then
    insert into public.profiles (id, nickname, avatar, is_guest) values (new.id, '각쟁이', c[1 + floor(random() * array_length(c, 1))::int], coalesce(new.is_anonymous, false)) on conflict (id) do nothing;
    insert into public.profile_private (id) values (new.id) on conflict (id) do nothing;
  elsif old.is_anonymous is distinct from new.is_anonymous then update public.profiles set is_guest = coalesce(new.is_anonymous, false) where id = new.id; end if;
  return new;
end $$;

-- 위치는 동의한 사람만 보낼 수 있다
create or replace function public.share_way(p_slug text, p jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare e public.events; me public.event_participants; old public.event_way; g jsonb; a double precision; o double precision; st text; hw text; et int; near boolean := false;
begin
  if auth.uid() is null then raise exception 'not_member'; end if;
  select * into e from public.events where slug = p_slug; if e.id is null then raise exception 'not_found'; end if;
  me := private.me_in(e.id); if coalesce(me.rsvp_status, '') <> 'going' then raise exception 'not_member'; end if;
  if not private.way_open(e) then raise exception 'way_closed'; end if;
  st := coalesce(p->>'state', 'going'); hw := coalesce(p->>'how', 'ride');
  begin a := (p->>'a')::double precision; o := (p->>'o')::double precision; et := round((p->>'eta')::numeric)::int; exception when others then raise exception 'bad_input'; end;
  if st not in ('going','here') or hw not in ('walk','ride','car') or (a is null) <> (o is null) or a not between -90 and 90 or o not between -180 and 180 then raise exception 'bad_input'; end if;
  if a is not null and (select agree->>'loc' from public.profile_private where id = auth.uid()) is null then raise exception 'need_loc'; end if;
  et := least(greatest(et, 0), 999);
  select geo into g from public.event_private where event_id = e.id;
  if a is not null and g is not null then near := abs(a - (g->>'a')::double precision) < 0.009 and abs(o - (g->>'o')::double precision) < 0.0115; end if;
  a := round(a::numeric, case when near then 4 else 3 end); o := round(o::numeric, case when near then 4 else 3 end);   -- 다 와 갈 때만 자세히
  select * into old from public.event_way where participant_id = me.id;
  if old.participant_id is not null and old.state = st and old.how = hw and old.updated_at > now() - interval '4 seconds' then return; end if;
  insert into public.event_way (participant_id, event_id, state, how, lat, lng, eta) values (me.id, e.id, st, hw, a, o, et)
    on conflict (participant_id) do update set state = excluded.state, how = excluded.how, lat = excluded.lat, lng = excluded.lng, eta = excluded.eta, updated_at = now();
  if old.participant_id is null or old.state <> st then perform private.ping(e.id, 'way'); end if;   -- 신호에는 이름도 위치도 싣지 않는다
end $$;

-- 7. 5분마다 하는 일 --------------------------------------------------------------------------------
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

  -- 약속 날 아침(이른 약속은 두 시간 전): 일상 공유가 열렸다고 알려 준다
  insert into public.notifications (user_id, event_id, kind, title, body)
  select p.user_id, e.id, 'day', '오늘이에요! 일상 공유가 열렸어요', e.title || ', 오늘 옷 그대로 캐릭터도 만들 수 있어요'
  from public.events e join public.event_participants p on p.event_id = e.id and p.rsvp_status = 'going' and p.user_id is not null
  where e.daily and e.starts_at between now() - interval '3 days' and now() + interval '1 day' and private.day_open(e)
    and now() >= greatest(private.day_from(e), least(private.day_from(e) + interval '8 hours', e.starts_at - interval '2 hours'))
    and not exists (select 1 from public.notifications n where n.event_id = e.id and n.user_id = p.user_id and n.kind = 'day');

  delete from public.safety_links where expires_at < now() - interval '1 day';
  delete from public.notifications where created_at < now() - interval '60 days';
end $$;

-- 8. 권한 ---------------------------------------------------------------------------------------
revoke all on function private.clean_cat(text), private.pic_ok(text), private.char_of(public.event_participants), private.day_from(public.events), private.day_to(public.events), private.day_open(public.events), private.way_open(public.events), private.deco_ok(jsonb), private.new_code(), private.real_me(), private.face(uuid), private.on_answer(), private.can_add_daily(text), private.can_see_daily(text), private.can_drop_daily(text), private.tick() from public, anon, authenticated;
grant execute on function private.can_add_daily(text), private.can_see_daily(text), private.can_drop_daily(text) to anon, authenticated;
do $$ declare f text; begin
  for f in select format('public.%I(%s)', p.proname, pg_get_function_identity_arguments(p.oid)) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public'
    and p.proname in ('create_event','update_event','set_profile','my_memories','add_daily','edit_daily','drop_daily','react_daily','get_day','set_event_char','set_my_cat','my_friends','new_friend_code','find_friend','ask_friend','answer_friend','drop_friend','invite_friends','my_invites','my_blocks','send_inquiry','my_inquiries','answer_inquiry','save_agree','wipe_media','guest_ticket','take_guest') loop
    execute 'revoke all on function ' || f || ' from public, anon'; execute 'grant execute on function ' || f || ' to authenticated';
  end loop;
end $$;
revoke all on function public.get_invite(text) from public; grant execute on function public.get_invite(text) to anon, authenticated;
revoke all on function public.leave_gak(uuid) from public, anon, authenticated; grant execute on function public.leave_gak(uuid) to service_role;
