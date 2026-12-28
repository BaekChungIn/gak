-- 팟 찾기: 모집 마감, 관심 있음, 여는 사람과 1:1 채팅, 내가 만든 팟 종류
alter table public.events add column if not exists close_at timestamptz;   -- 모집 마감. 비어 있으면 시작할 때까지
alter table public.profile_private add column if not exists kinds jsonb not null default '[]'::jsonb;   -- 내가 만든 팟 종류
create table if not exists public.event_likes (
  event_id uuid not null references public.events(id) on delete cascade, user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(), primary key (event_id, user_id)
);
create index if not exists idx_likes_user on public.event_likes (user_id, created_at desc);
create table if not exists public.chats (
  id uuid primary key default gen_random_uuid(), event_id uuid not null references public.events(id) on delete cascade,
  host_id uuid not null references public.profiles(id) on delete cascade, asker_id uuid not null references public.profiles(id) on delete cascade,
  last_text text, last_by uuid, last_at timestamptz not null default now(), host_seen timestamptz, asker_seen timestamptz, created_at timestamptz not null default now(),
  unique (event_id, asker_id), check (host_id <> asker_id)
);
create index if not exists idx_chats_host on public.chats (host_id, last_at desc);
create index if not exists idx_chats_asker on public.chats (asker_id, last_at desc);
create table if not exists public.chat_msgs (
  id bigint generated always as identity primary key, chat_id uuid not null references public.chats(id) on delete cascade,
  sender_id uuid references public.profiles(id) on delete set null, body text not null check (char_length(body) between 1 and 500), created_at timestamptz not null default now()
);
create index if not exists idx_msgs_chat on public.chat_msgs (chat_id, id desc);
create index if not exists idx_msgs_sender on public.chat_msgs (sender_id, created_at desc);
alter table public.event_likes enable row level security; alter table public.chats enable row level security; alter table public.chat_msgs enable row level security;
revoke all on public.event_likes, public.chats, public.chat_msgs from anon, authenticated;

create or replace function private.closes(e public.events) returns timestamptz language sql immutable set search_path = '' as $$ select least(coalesce(e.close_at, e.starts_at), e.starts_at) $$;
create or replace function private.blocked(a uuid, b uuid) returns boolean language sql stable security definer set search_path = '' as $$ select exists (select 1 from public.user_blocks where (blocker_id = a and blocked_id = b) or (blocker_id = b and blocked_id = a)) $$;

-- 공통 규칙. 공개로 올리는 것은 로그인 전에도 되지만 한 번에 세 개까지. 모르는 사람 팟에 참석하는 것은 여전히 로그인 필수(join_event)
create or replace function private.check_event(e public.events) returns public.events language plpgsql stable security definer set search_path = '' as $$
declare g text;
begin
  if e.visibility = 'open' then
    if (select is_guest from public.profiles where id = e.host_id) and (select count(*) from public.events x where x.host_id = e.host_id and x.visibility = 'open' and x.status in ('open','closed') and x.starts_at > now() and x.id is distinct from e.id) >= 3 then raise exception 'too_many_open'; end if;
    if e.template_type = 'taxi' and coalesce(e.meta_json->>'car', 'mid') <> 'large' then
      select gender into g from public.profile_private where id = e.host_id;
      if g is null then raise exception 'need_gender'; end if;
      e.gender_filter := case g when 'F' then 'female_only' else 'male_only' end;
    end if;
  end if;
  if e.age_min is not null and e.age_max is not null and e.age_min > e.age_max then raise exception 'bad_age'; end if;
  if jsonb_typeof(e.cover) <> 'object' or jsonb_typeof(e.meta_json) <> 'object' or jsonb_typeof(e.stickers) <> 'array' then raise exception 'bad_input'; end if;
  if pg_column_size(e.cover) > 90000 or pg_column_size(e.meta_json) > 8000 or pg_column_size(e.stickers) > 8000 then raise exception 'too_big'; end if;
  if not private.cover_ok(e.cover) then raise exception 'bad_input'; end if;
  if e.ends_at is not null and e.ends_at <= e.starts_at then raise exception 'bad_end'; end if;
  return e;
end $$;

create or replace function public.set_deadline(p_slug text, p_at timestamptz) returns void language plpgsql security definer set search_path = '' as $$
declare e public.events;
begin
  select * into e from public.events where slug = p_slug; if e.id is null or auth.uid() is null or e.host_id <> auth.uid() then raise exception 'not_host'; end if;
  if p_at is not null and p_at > e.starts_at then p_at := e.starts_at; end if;
  update public.events set close_at = p_at, updated_at = now() where id = e.id;
end $$;
-- 마감이 지나면 새로 들어올 수 없다. 이미 기다리던 사람을 올려 주는 것은 된다
create or replace function private.on_late_join() returns trigger language plpgsql security definer set search_path = '' as $$
declare e public.events;
begin
  if new.rsvp_status not in ('going','pending','waitlist') or (tg_op = 'UPDATE' and old.rsvp_status in ('going','pending','waitlist')) then return new; end if;
  select * into e from public.events where id = new.event_id;
  if e.close_at is not null and now() >= e.close_at and new.user_id is distinct from e.host_id then raise exception 'closed'; end if;
  return new;
end $$;
drop trigger if exists gak_late_join on public.event_participants;
create trigger gak_late_join before insert or update of rsvp_status on public.event_participants for each row execute function private.on_late_join();

create or replace function public.like_event(p_slug text, p_on boolean default true) returns int language plpgsql security definer set search_path = '' as $$
declare e public.events; n int;
begin
  if auth.uid() is null then raise exception 'need_login'; end if;
  select * into e from public.events where slug = p_slug; if e.id is null or e.visibility <> 'open' then raise exception 'not_found'; end if;
  if p_on then
    if private.blocked(auth.uid(), e.host_id) then raise exception 'not_allowed'; end if;
    if (select count(*) from public.event_likes where user_id = auth.uid() and created_at > now() - interval '1 minute') >= 40 then raise exception 'slow_down'; end if;
    insert into public.event_likes (event_id, user_id) values (e.id, auth.uid()) on conflict do nothing;
    if found and e.host_id <> auth.uid() and not exists (select 1 from public.notifications where user_id = e.host_id and event_id = e.id and kind = 'liked' and created_at > now() - interval '6 hours') then
      perform private.notify(e.host_id, e.id, 'liked', '관심 있는 사람이 생겼어요', e.title); end if;
  else delete from public.event_likes where event_id = e.id and user_id = auth.uid(); end if;
  select count(*) into n from public.event_likes where event_id = e.id; return n;
end $$;

-- 찾기: 마감 안 된 공개 팟. 글자, 동네, 종류, 날짜로 거른다
drop function if exists public.get_feed(text, text);
create or replace function public.get_feed(p_region text default null, p_template text default null, p_q text default null, p_from timestamptz default null, p_to timestamptz default null, p_liked boolean default false) returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(private.event_json(e) || jsonb_build_object('closes', private.closes(e), 'likes', (select count(*) from public.event_likes l where l.event_id = e.id), 'liked', auth.uid() is not null and exists (select 1 from public.event_likes l where l.event_id = e.id and l.user_id = auth.uid()),
      'mine', auth.uid() is not null and e.host_id = auth.uid()) order by private.closes(e)), '[]'::jsonb) from (
    select * from public.events e where visibility = 'open' and status in ('open','closed') and ((p_liked and starts_at > now() - interval '1 day') or private.closes(e) > now()) and (p_region is null or region_tag = p_region or starts_with(region_tag, p_region || ' ')) and (p_template is null or template_type = p_template)
      and (p_from is null or starts_at >= p_from) and (p_to is null or starts_at < p_to)
      and (not p_liked or (auth.uid() is not null and exists (select 1 from public.event_likes l where l.event_id = e.id and l.user_id = auth.uid())))
      and (coalesce(trim(p_q), '') = '' or (select bool_and(strpos(lower(concat_ws(' ', e.title, e.location_name, e.region_tag, e.description, e.meta_json->>'destination', e.meta_json->'ck'->>'n', e.meta_json->>'kn', (e.meta_json->'q')::text)), w) > 0) from unnest(regexp_split_to_array(lower(left(trim(p_q), 40)), '\s+')) w))
      and not exists (select 1 from public.user_blocks b where auth.uid() is not null and ((b.blocker_id = auth.uid() and b.blocked_id = e.host_id) or (b.blocker_id = e.host_id and b.blocked_id = auth.uid())))
    order by private.closes(e) limit 80) e $$;

-- 초대장 화면에 붙는 것: 마감, 관심 수, 내 채팅
create or replace function public.get_pot(p_slug text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare e public.events; u uuid := auth.uid();
begin
  select * into e from public.events where slug = p_slug; if e.id is null then return null; end if;
  return jsonb_build_object('open', e.visibility = 'open', 'closes', private.closes(e), 'closed', e.status <> 'open' or now() >= private.closes(e), 'likes', (select count(*) from public.event_likes where event_id = e.id),
    'liked', u is not null and exists (select 1 from public.event_likes where event_id = e.id and user_id = u), 'chat', case when u is not null and u <> e.host_id then (select id from public.chats where event_id = e.id and asker_id = u) end,
    'chats', case when u = e.host_id then (select count(*) from public.chats where event_id = e.id) end,
    'unread', case when u is null then 0 else (select count(*) from public.chats c where c.event_id = e.id and ((c.host_id = u and c.last_by <> u and c.last_at > coalesce(c.host_seen, '-infinity')) or (c.asker_id = u and c.last_by <> u and c.last_at > coalesce(c.asker_seen, '-infinity')))) end);
end $$;

-- ── 1:1 채팅: 공개 팟을 본 사람과 여는 사람 ──
create or replace function public.send_chat(p_body text, p_slug text default null, p_chat uuid default null) returns uuid language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); e public.events; c public.chats; b text := left(trim(coalesce(p_body, '')), 500); t uuid; nm text;
begin
  if u is null then raise exception 'need_login'; end if; if b = '' then raise exception 'bad_input'; end if;
  if (select count(*) from public.chat_msgs where sender_id = u and created_at > now() - interval '1 minute') >= 20 then raise exception 'slow_down'; end if;
  if p_chat is not null then
    select * into c from public.chats where id = p_chat; if c.id is null or u not in (c.host_id, c.asker_id) then raise exception 'not_found'; end if;
    select * into e from public.events where id = c.event_id;
  else
    select * into e from public.events where slug = p_slug; if e.id is null or (e.visibility <> 'open' and not private.is_member(e.id)) then raise exception 'not_found'; end if;
    if e.host_id = u then raise exception 'bad_input'; end if;
    select * into c from public.chats where event_id = e.id and asker_id = u;
    if c.id is null then
      if e.status = 'canceled' or now() > e.starts_at + interval '1 day' then raise exception 'ended'; end if;
      if private.blocked(u, e.host_id) then raise exception 'not_allowed'; end if;
      if (select count(*) from public.chats where asker_id = u and created_at > now() - interval '1 hour') >= 15 then raise exception 'slow_down'; end if;
      insert into public.chats (event_id, host_id, asker_id) values (e.id, e.host_id, u) on conflict (event_id, asker_id) do update set last_at = now() returning * into c;
    end if;
  end if;
  t := case when u = c.host_id then c.asker_id else c.host_id end; if private.blocked(u, t) then raise exception 'not_allowed'; end if;
  insert into public.chat_msgs (chat_id, sender_id, body) values (c.id, u, b);
  update public.chats set last_text = left(b, 80), last_by = u, last_at = clock_timestamp(), host_seen = case when u = host_id then clock_timestamp() else host_seen end, asker_seen = case when u = asker_id then clock_timestamp() else asker_seen end where id = c.id;
  if not exists (select 1 from public.notifications where user_id = t and event_id = e.id and kind = 'chat' and read_at is null and created_at > now() - interval '10 minutes') then
    select nickname into nm from public.profiles where id = u; perform private.notify(t, e.id, 'chat', coalesce(nm, '누군가') || '님이 채팅을 보냈어요', e.title); end if;
  begin perform realtime.send('{"kind":"chat"}'::jsonb, 'gak', 'chat:' || c.id, false); exception when others then null; end;
  return c.id;
end $$;

create or replace function private.chat_json(c public.chats, u uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', c.id, 'slug', e.slug, 'title', e.title, 'k', e.meta_json->>'k', 'ck', e.meta_json->'ck', 'template_type', e.template_type, 'starts_at', e.starts_at, 'closes', private.closes(e), 'status', e.status, 'location_name', e.location_name, 'destination', e.meta_json->>'destination',
    'host', c.host_id = u, 'name', p.nickname, 'avatar', p.avatar, 'guest', p.is_guest, 'good', p.attended_count, 'bad', p.noshow_count, 'last', c.last_text, 'last_mine', c.last_by = u, 'at', c.last_at,
    'unread', c.last_by <> u and c.last_at > coalesce(case when c.host_id = u then c.host_seen else c.asker_seen end, '-infinity'), 'blocked', private.blocked(c.host_id, c.asker_id))
  from public.events e, public.profiles p where e.id = c.event_id and p.id = case when c.host_id = u then c.asker_id else c.host_id end $$;
create or replace function public.my_chats() returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(private.chat_json(c, auth.uid()) order by c.last_at desc), '[]'::jsonb) from (select * from public.chats where auth.uid() in (host_id, asker_id) order by last_at desc limit 100) c $$;
create or replace function public.get_chat(p_chat uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); c public.chats; o jsonb;
begin
  select * into c from public.chats where id = p_chat; if c.id is null or u is null or u not in (c.host_id, c.asker_id) then raise exception 'not_found'; end if;
  o := private.chat_json(c, u) || jsonb_build_object('msgs', coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'me', m.sender_id is not distinct from u, 'b', m.body, 'at', m.created_at) order by m.id) from (select * from public.chat_msgs where chat_id = c.id order by id desc limit 200) m), '[]'::jsonb));
  update public.chats set host_seen = case when u = host_id then clock_timestamp() else host_seen end, asker_seen = case when u = asker_id then clock_timestamp() else asker_seen end where id = c.id;
  update public.notifications set read_at = now() where user_id = u and event_id = c.event_id and kind = 'chat' and read_at is null;
  return o;
end $$;
-- 차단하면 서로 더 보낼 수 없고, 신고는 대화 상대 이름으로 남는다
create or replace function public.block_chat(p_chat uuid, p_reason text default null) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); c public.chats; t uuid;
begin
  select * into c from public.chats where id = p_chat; if c.id is null or u is null or u not in (c.host_id, c.asker_id) then raise exception 'not_found'; end if; t := case when u = c.host_id then c.asker_id else c.host_id end;
  insert into public.user_blocks values (u, t) on conflict do nothing;
  if p_reason is not null then
    if (select count(*) from public.reports where reporter_id = u and created_at > now() - interval '1 hour') >= 10 then raise exception 'slow_down'; end if;
    insert into public.reports (reporter_id, event_id, target_id, reason, detail) values (u, c.event_id, t, 'harassment', left('채팅: ' || p_reason, 500)); end if;
end $$;

create or replace function public.save_kinds(p jsonb) returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'need_login'; end if;
  if jsonb_typeof(p) is distinct from 'array' or jsonb_array_length(p) > 30 or pg_column_size(p) > 16000 then raise exception 'bad_input'; end if;
  insert into public.profile_private (id, kinds) values (auth.uid(), p) on conflict (id) do update set kinds = excluded.kinds;
end $$;

-- 5분마다: 관심 있는 팟이 3시간 안에 마감되면 알려 준다
create or replace function private.tick_find() returns void language plpgsql security definer set search_path = '' as $$
begin
  insert into public.notifications (user_id, event_id, kind, title, body)
  select l.user_id, e.id, 'closing', '관심 있는 팟이 곧 마감돼요', e.title || ', ' || to_char(private.closes(e) at time zone 'Asia/Seoul', 'HH24:MI') || ' 마감'
  from public.events e join public.event_likes l on l.event_id = e.id
  where e.visibility = 'open' and e.status = 'open' and private.closes(e) between now() + interval '10 minutes' and now() + interval '3 hours' and l.user_id <> e.host_id
    and not exists (select 1 from public.event_participants p where p.event_id = e.id and p.user_id = l.user_id and p.rsvp_status in ('going','pending','waitlist'))
    and not exists (select 1 from public.notifications n where n.event_id = e.id and n.user_id = l.user_id and n.kind = 'closing');
end $$;
do $$ begin if exists (select 1 from pg_namespace where nspname = 'cron') then perform cron.schedule('gak-find', '*/5 * * * *', 'select private.tick_find()'); end if; end $$;

revoke all on function private.closes(public.events), private.blocked(uuid, uuid), private.on_late_join(), private.chat_json(public.chats, uuid), private.tick_find(), private.check_event(public.events) from public, anon, authenticated;
revoke all on function public.set_deadline(text, timestamptz), public.like_event(text, boolean), public.send_chat(text, text, uuid), public.my_chats(), public.get_chat(uuid), public.block_chat(uuid, text), public.save_kinds(jsonb), public.get_feed(text, text, text, timestamptz, timestamptz, boolean), public.get_pot(text) from public, anon;
grant execute on function public.set_deadline(text, timestamptz), public.like_event(text, boolean), public.send_chat(text, text, uuid), public.my_chats(), public.get_chat(uuid), public.block_chat(uuid, text), public.save_kinds(jsonb), public.get_feed(text, text, text, timestamptz, timestamptz, boolean), public.get_pot(text) to authenticated;
grant execute on function public.get_feed(text, text, text, timestamptz, timestamptz, boolean), public.get_pot(text) to anon;
