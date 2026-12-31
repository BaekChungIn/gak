-- 커플 연결, 매일 1시간마다 올리는 일상(연인, 고른 친구), 추억 공개 범위
-- 규칙: 내 일상은 내가 켠 상대에게만 보인다. 연인은 서로 받아준 한 사람, 친구는 내가 고른 사람만. 끄면 그 순간부터 지난 것까지 안 보인다.

-- 1. 커플 ---------------------------------------------------------------------------------------
create table if not exists public.couples (
  a uuid not null references public.profiles(id) on delete cascade,   -- 신청한 사람
  b uuid not null references public.profiles(id) on delete cascade,   -- 받은 사람
  ok boolean not null default false,
  since date check (since between '1950-01-01' and '2100-01-01'),      -- 사귄 날. 둘 다 고칠 수 있다
  created_at timestamptz not null default now(),
  primary key (a, b), check (a <> b)
);
create unique index if not exists idx_couple_a on public.couples (a) where ok;
create unique index if not exists idx_couple_b on public.couples (b) where ok;
create index if not exists idx_couple_to on public.couples (b);
alter table public.couples enable row level security; revoke all on public.couples from anon, authenticated;

-- 2. 누구에게 보여줄까 ----------------------------------------------------------------------------
alter table public.profile_private add column if not exists share_c boolean not null default false;   -- 연인에게 일상 공유
alter table public.profile_private add column if not exists share_f boolean not null default false;   -- 고른 친구에게 일상 공유
create table if not exists public.daily_to (
  owner uuid not null references public.profiles(id) on delete cascade,
  viewer uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (owner, viewer), check (owner <> viewer)
);
create index if not exists idx_dailyto_viewer on public.daily_to (viewer);
alter table public.daily_to enable row level security; revoke all on public.daily_to from anon, authenticated;

create or replace function private.mate(u uuid) returns uuid language sql stable security definer set search_path = '' as $$
  select case when c.a = u then c.b else c.a end from public.couples c where c.ok and (c.a = u or c.b = u) limit 1 $$;
create or replace function private.pals(x uuid, y uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.friends f where f.ok and ((f.a = x and f.b = y) or (f.a = y and f.b = x))) $$;
-- o 가 고른 친구 목록에 v 가 있나 (지금도 친구이고, 서로 막지 않았을 때만)
create or replace function private.chose(o uuid, v uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.daily_to t where t.owner = o and t.viewer = v) and private.pals(o, v) and not private.blocked(o, v) $$;
-- o 가 지금 v 에게 일상을 보여주고 있나. c 연인, f 친구
create or replace function private.shows(o uuid, v uuid, g text) returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(case g
    when 'c' then private.mate(o) = v and (select q.share_c from public.profile_private q where q.id = o)
    when 'f' then (select q.share_f from public.profile_private q where q.id = o) and private.chose(o, v) end, false) $$;

-- 3. 일상: 모임 없이도 올릴 수 있고, 컷마다 누구에게 보일지 정한다 ------------------------------------------
alter table public.dailies alter column event_id drop not null;
alter table public.dailies add column if not exists to_c boolean not null default false;   -- 연인에게
alter table public.dailies add column if not exists to_f boolean not null default false;   -- 고른 친구에게
alter table public.dailies add column if not exists mini boolean not null default false;   -- 작은 칸에서 트는 가벼운 움짤(key_s.mp4)이 있나
create unique index if not exists idx_daily_mine on public.dailies (author_id, slot) where event_id is null;   -- 모임 밖 일상도 한 시간에 하나
create index if not exists idx_daily_when on public.dailies (author_id, slot);
create table if not exists public.daily_likes (
  daily_id uuid not null references public.dailies(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  sticker text not null check (sticker ~ '^[a-z0-9]{2,12}$'), created_at timestamptz not null default now(),
  primary key (daily_id, user_id)
);
create index if not exists idx_dailylike_user on public.daily_likes (user_id);
alter table public.daily_likes enable row level security; revoke all on public.daily_likes from anon, authenticated;

-- 추억: 이 모임에서 내가 올린 것을 연인이나 고른 친구에게도 보여줄까
alter table public.event_participants add column if not exists mem_c boolean not null default false;
alter table public.event_participants add column if not exists mem_f boolean not null default false;

create or replace function private.sees_day(d public.dailies) returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(auth.uid() is not null and (d.author_id = auth.uid() or (d.to_c and private.shows(d.author_id, auth.uid(), 'c')) or (d.to_f and private.shows(d.author_id, auth.uid(), 'f'))), false) $$;
create or replace function private.sees_part(p public.event_participants) returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(auth.uid() is not null and p.user_id is not null and p.user_id <> auth.uid() and ((p.mem_c and private.mate(p.user_id) = auth.uid()) or (p.mem_f and private.chose(p.user_id, auth.uid()))), false) $$;

create or replace function private.can_add_daily(p_name text) returns boolean language plpgsql stable security definer set search_path = '' as $$
declare e public.events; m text[] := regexp_match(p_name, '^([0-9a-f-]{36})/([0-9a-f-]{36})/[0-9a-f-]{36}(_t|_m|_s)?\.(mp4|webm|jpg)$');
begin
  if auth.uid() is null or m is null or m[2] <> auth.uid()::text then return false; end if;
  if m[1] = m[2] then   -- 모임 밖 일상: 가입한 사람이, 하루에 정해진 만큼만
    return not coalesce((select is_guest from public.profiles where id = auth.uid()), true)
      and (select count(*) from storage.objects o where o.bucket_id = 'daily' and starts_with(o.name, m[1] || '/' || m[2] || '/') and o.created_at > now() - interval '1 day') < 200;
  end if;
  select * into e from public.events where id = m[1]::uuid;
  return e.id is not null and e.daily and private.day_open(e) and coalesce((private.me_in(e.id)).rsvp_status = 'going', false)
    and (select count(*) from storage.objects o where o.bucket_id = 'daily' and starts_with(o.name, m[1] || '/' || m[2] || '/')) < 400;
exception when others then return false; end $$;
create or replace function private.can_see_daily(p_name text) returns boolean language sql stable security definer set search_path = '' as $$
  select private.my_file(p_name) or exists (select 1 from public.dailies d where d.key = left(p_name, 110) and ((d.event_id is not null and private.is_member(d.event_id)) or private.sees_day(d)
    or exists (select 1 from public.event_participants p where p.id = d.participant_id and private.sees_part(p)))) $$;
create or replace function private.can_see_memory(p_name text) returns boolean language sql stable security definer set search_path = '' as $$
  select private.my_file(p_name) or exists (select 1 from public.memories m where m.image_path = replace(p_name, '_s.jpg', '.jpg') and (private.is_member(m.event_id)
    or (m.kind in ('photo','cut') and exists (select 1 from public.event_participants p where p.id = m.participant_id and private.sees_part(p))))) $$;

-- 신호: 내용은 싣지 않고 바뀌었다고만 알린다
create or replace function private.ping_user(u uuid, p_kind text) returns void language plpgsql security definer set search_path = '' as $$
begin if u is not null then perform realtime.send(jsonb_build_object('kind', p_kind), 'gak', 'u:' || u, false); end if; exception when others then null; end $$;
-- 이 컷을 볼 수 있는 연인과 친구
create or replace function private.seers(d public.dailies) returns table (id uuid, g text) language sql stable security definer set search_path = '' as $$
  select private.mate(d.author_id), 'c' where d.to_c and private.shows(d.author_id, private.mate(d.author_id), 'c')
  union all select t.viewer, 'f' from public.daily_to t where d.to_f and t.owner = d.author_id and private.shows(t.owner, t.viewer, 'f') and t.viewer is distinct from private.mate(d.author_id) $$;

create or replace function public.add_daily(p_slug text, p jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare e public.events; me public.event_participants; o public.dailies; r public.dailies; s timestamptz; k text := p->>'key'; kd text := p->>'kind'; ex text := p->>'ext'; de jsonb := coalesce(p->'deco', '[]'::jsonb); u uuid := auth.uid(); nm text; pre text; x record;
begin
  if u is null then raise exception 'not_member'; end if;
  if p_slug is null then
    u := private.real_me(); select nickname into nm from public.profiles where id = u; pre := u::text;
  else
    select * into e from public.events where slug = p_slug; if e.id is null then raise exception 'not_found'; end if;
    me := private.me_in(e.id); if coalesce(me.rsvp_status, '') <> 'going' then raise exception 'not_member'; end if;
    if not e.daily then raise exception 'day_off'; end if;
    if not private.day_open(e) then raise exception 'day_closed'; end if;
    nm := me.guest_name; pre := e.id::text;
  end if;
  if not exists (select 1 from public.profile_private q where q.id = u and q.agree->>'media' is not null) then raise exception 'need_agree'; end if;
  if kd is null or kd not in ('clip','photo','map','text') or ex is null or ex not in ('mp4','webm','jpg') or (kd in ('photo','text') and ex <> 'jpg') or not private.deco_ok(de) then raise exception 'bad_input'; end if;
  if k is null or k !~ ('^' || pre || '/' || u::text || '/[0-9a-f-]{36}$') or not exists (select 1 from storage.objects b where b.bucket_id = 'daily' and b.name = k || '.' || ex) then raise exception 'bad_input'; end if;
  begin s := date_trunc('hour', coalesce((p->>'slot')::timestamptz, now()) at time zone 'Asia/Seoul') at time zone 'Asia/Seoul'; exception when others then raise exception 'bad_input'; end;
  if s > now() or (e.id is not null and s < private.day_from(e)) then raise exception 'bad_input'; end if;   -- 모임은 지난 시간도 채울 수 있고, 아직 안 온 시간은 안 된다
  if e.id is null and s + interval '70 minutes' < now() then raise exception 'late'; end if;                  -- 평소 일상은 그 시간에만. 막 넘어간 시간은 10분까지 봐준다
  if (select count(*) from public.dailies where author_id = u and updated_at > now() - interval '1 minute') >= 12 then raise exception 'slow_down'; end if;
  if e.id is null then select * into o from public.dailies where author_id = u and event_id is null and slot = s for update;
  else select * into o from public.dailies where participant_id = me.id and slot = s for update; end if;
  delete from public.dailies where id = o.id;   -- 같은 시간에 다시 찍으면 바뀐다
  begin insert into public.dailies (event_id, participant_id, author_id, author_name, slot, kind, key, ext, w, h, ms, sound, deco, reel, to_c, to_f, mini)
    values (e.id, me.id, u, coalesce(nm, '친구'), s, kd, k, ex, least(greatest((p->>'w')::int, 1), 9999), least(greatest((p->>'h')::int, 1), 9999), least(greatest((p->>'ms')::int, 0), 20000), coalesce((p->>'sound')::boolean, false), de, coalesce((p->>'reel')::boolean, true),
      coalesce((p->>'c')::boolean, false), coalesce((p->>'f')::boolean, false), coalesce((p->>'mini')::boolean, false)) returning * into r;
  exception when invalid_text_representation or numeric_value_out_of_range or unique_violation then raise exception 'bad_input'; end;
  if e.id is not null then
    if o.id is null then
      insert into public.notifications (user_id, event_id, kind, title, body)
        select q.user_id, e.id, 'daily', me.guest_name || '님이 ' || extract(hour from s at time zone 'Asia/Seoul')::int || '시 한 컷을 올렸어요', e.title from public.event_participants q
        where q.event_id = e.id and q.rsvp_status = 'going' and q.user_id is not null and q.user_id <> u
          and not exists (select 1 from public.notifications n where n.user_id = q.user_id and n.event_id = e.id and n.kind = 'daily' and n.created_at > now() - interval '3 hours');
    end if;
    perform private.ping(e.id, 'daily');
  end if;
  for x in select * from private.seers(r) loop
    perform private.ping_user(x.id, 'day');
    if o.id is null and not exists (select 1 from public.notifications n where n.user_id = x.id and n.event_id is null and n.kind = case x.g when 'c' then 'mate' else 'pal' end and n.title like left(nm, 16) || '님이%' and n.created_at > now() - interval '3 hours') then
      perform private.notify(x.id, null, case x.g when 'c' then 'mate' else 'pal' end, nm || '님이 ' || extract(hour from s at time zone 'Asia/Seoul')::int || '시 일상을 올렸어요', '지금 뭐 하는지 보러 갈까요?'); end if;
  end loop;
  return jsonb_build_object('id', r.id, 'old', case when o.id is not null then jsonb_build_object('key', o.key, 'ext', o.ext) end);
end $$;

create or replace function public.edit_daily(p_id uuid, p jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare d public.dailies; n public.dailies; e public.events; x record;
begin
  select * into d from public.dailies where id = p_id; if d.id is null then raise exception 'not_found'; end if;
  if auth.uid() is null or d.author_id is distinct from auth.uid() then raise exception 'not_allowed'; end if;
  if d.event_id is not null then select * into e from public.events where id = d.event_id; end if;
  if p ? 'deco' then
    if e.id is not null and not private.day_open(e) then raise exception 'day_closed'; end if;
    if e.id is null and d.created_at < now() - interval '1 day' then raise exception 'day_closed'; end if;
    if not private.deco_ok(p->'deco') then raise exception 'bad_input'; end if;
  end if;
  update public.dailies set deco = case when p ? 'deco' then p->'deco' else deco end, reel = coalesce((p->>'reel')::boolean, reel), to_c = coalesce((p->>'c')::boolean, to_c), to_f = coalesce((p->>'f')::boolean, to_f), updated_at = now() where id = d.id returning * into n;
  if e.id is not null then perform private.ping(e.id, 'daily'); end if;
  for x in select id from private.seers(d) union select id from private.seers(n) loop perform private.ping_user(x.id, 'day'); end loop;
end $$;

create or replace function public.drop_daily(p_id uuid) returns void language plpgsql security definer set search_path = '' as $$
declare d public.dailies; L uuid[];
begin
  select * into d from public.dailies where id = p_id; if d.id is null then return; end if;
  if auth.uid() is null or not (d.author_id is not distinct from auth.uid() or (d.event_id is not null and private.is_host(d.event_id))) then raise exception 'not_allowed'; end if;
  L := array(select id from private.seers(d)); delete from public.dailies where id = d.id;
  if d.event_id is not null then perform private.ping(d.event_id, 'daily'); end if;
  perform private.ping_user(x, 'day') from unnest(L) x;
end $$;

-- 연인, 친구 화면에서 남기는 반응
create or replace function public.like_day(p_id uuid, p_sticker text default null) returns void language plpgsql security definer set search_path = '' as $$
declare d public.dailies; u uuid := private.real_me();
begin
  select * into d from public.dailies where id = p_id; if d.id is null then raise exception 'not_found'; end if;
  if d.author_id = u or not private.sees_day(d) then raise exception 'not_allowed'; end if;
  if p_sticker is null then delete from public.daily_likes where daily_id = d.id and user_id = u;
  else if p_sticker !~ '^[a-z0-9]{2,12}$' then raise exception 'bad_input'; end if;
    insert into public.daily_likes (daily_id, user_id, sticker) values (d.id, u, p_sticker) on conflict (daily_id, user_id) do update set sticker = excluded.sticker; end if;
  perform private.ping_user(d.author_id, 'day');
end $$;

-- 4. 읽기 ---------------------------------------------------------------------------------------
create or replace function private.day_json(d public.dailies) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', d.id, 'pid', d.author_id, 'name', d.author_name, 'slot', d.slot, 'kind', d.kind, 'key', d.key, 'ext', d.ext, 'w', d.w, 'h', d.h, 'ms', d.ms, 'sound', d.sound, 'deco', d.deco, 'reel', d.reel, 'mini', d.mini, 'mine', d.author_id is not distinct from auth.uid(), 'at', d.created_at,
    'c', d.to_c and (d.author_id = auth.uid() or private.shows(d.author_id, auth.uid(), 'c')), 'f', d.to_f and (d.author_id = auth.uid() or private.shows(d.author_id, auth.uid(), 'f')),
    're', coalesce((select jsonb_agg(jsonb_build_object('p', r.user_id, 's', r.sticker) order by r.created_at) from public.daily_likes r where r.daily_id = d.id), '[]'::jsonb)) $$;
create or replace function private.board_who(u uuid, g text) returns uuid[] language sql stable security definer set search_path = '' as $$
  select case g when 'c' then array_remove(array[private.mate(u)], null)
    when 'f' then array(select t.owner from public.daily_to t where t.viewer = u and t.owner is distinct from private.mate(u) and private.shows(t.owner, u, 'f') order by t.created_at limit 60) else '{}'::uuid[] end $$;

-- 홈 프로필 카드: 연인, 친구와 이번 시간의 일상
create or replace function public.my_deck() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare u uuid := private.real_me(); m uuid := private.mate(u); q public.profile_private; hh timestamptz := date_trunc('hour', now());
begin
  select * into q from public.profile_private where id = u;
  return jsonb_build_object('now', now(), 'share', jsonb_build_object('c', coalesce(q.share_c, false), 'f', coalesce(q.share_f, false), 'to', coalesce((select jsonb_agg(t.viewer) from public.daily_to t where t.owner = u and private.pals(u, t.viewer)), '[]'::jsonb)),
    'mate', case when m is not null then private.face(m) || jsonb_build_object('on', private.shows(m, u, 'c'), 'since', (select c.since from public.couples c where c.ok and u in (c.a, c.b))) end,
    'got', coalesce((select jsonb_agg(private.face(c.a) order by c.created_at desc) from public.couples c where not c.ok and c.b = u and not private.blocked(u, c.a)), '[]'::jsonb),
    'sent', (select private.face(c.b) from public.couples c where not c.ok and c.a = u order by c.created_at desc limit 1),
    'pals', coalesce((select jsonb_agg(z.o order by z.n desc, z.on_ desc, z.t desc) from (select private.face(x.id) || jsonb_build_object('on', private.shows(x.id, u, 'f')) o, private.shows(x.id, u, 'f') on_, x.t, (select count(*) from public.dailies d where d.author_id = x.id and d.slot = hh and d.to_f and private.shows(x.id, u, 'f')) n
        from (select case when f.a = u then f.b else f.a end id, f.created_at t from public.friends f where f.ok and u in (f.a, f.b)) x where x.id is distinct from m order by x.t desc limit 60) z), '[]'::jsonb),
    'items', coalesce((select jsonb_agg(private.day_json(d) order by d.created_at) from public.dailies d where d.slot = hh and (d.author_id = u or ((d.author_id = m or d.author_id = any (private.board_who(u, 'f'))) and private.sees_day(d)))), '[]'::jsonb));
end $$;

-- 하루를 1시간씩 같이 보기. c 연인, f 친구, m 나만
create or replace function public.get_board(p_g text, p_day date default null) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare u uuid := private.real_me(); td date := (now() at time zone 'Asia/Seoul')::date; dd date := coalesce(p_day, td); a timestamptz; b timestamptz; who uuid[];
begin
  if p_g not in ('c','f','m') or dd > td then raise exception 'bad_input'; end if;
  a := dd::timestamp at time zone 'Asia/Seoul'; b := (dd + 1)::timestamp at time zone 'Asia/Seoul'; who := private.board_who(u, p_g);
  return jsonb_build_object('g', p_g, 'day', dd, 'now', now(),
    'people', coalesce((select jsonb_agg(private.face(x.id) || jsonb_build_object('on', case when x.id = u then true else private.shows(x.id, u, p_g) end) order by x.i) from unnest(who || u) with ordinality x(id, i)), '[]'::jsonb),
    'items', coalesce((select jsonb_agg(private.day_json(d) order by d.slot, d.created_at) from public.dailies d where d.slot >= a and d.slot < b and (case when d.author_id = u then p_g = 'm' or (p_g = 'c' and d.to_c) or (p_g = 'f' and d.to_f)
        else d.author_id = any (who) and ((p_g = 'c' and d.to_c) or (p_g = 'f' and d.to_f)) and private.sees_day(d) end)), '[]'::jsonb));
end $$;
-- 달력: 일상이 있는 날과 그날의 첫 그림
create or replace function public.day_marks(p_g text, p_from date, p_to date) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare u uuid := private.real_me(); who uuid[];
begin
  if p_g not in ('c','f','m') or p_from is null or p_to is null or p_to < p_from or p_to - p_from > 62 then raise exception 'bad_input'; end if; who := private.board_who(u, p_g);
  return coalesce((select jsonb_agg(jsonb_build_object('d', z.d, 'n', z.n, 'id', z.id, 'key', z.key) order by z.d) from (
    select (d.slot at time zone 'Asia/Seoul')::date d, count(*) n, (array_agg(d.id order by (d.kind = 'text'), d.slot))[1] id, (array_agg(d.key order by (d.kind = 'text'), d.slot))[1] key from public.dailies d
    where d.slot >= p_from::timestamp at time zone 'Asia/Seoul' and d.slot < (p_to + 1)::timestamp at time zone 'Asia/Seoul' and (case when d.author_id = u then p_g = 'm' or (p_g = 'c' and d.to_c) or (p_g = 'f' and d.to_f)
      else d.author_id = any (who) and ((p_g = 'c' and d.to_c) or (p_g = 'f' and d.to_f)) and private.sees_day(d) end) group by 1) z), '[]'::jsonb);
end $$;

-- 5. 켜고 끄기, 연결하기 ---------------------------------------------------------------------------
create or replace function public.set_share(p jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := private.real_me(); was uuid[]; x uuid;
begin
  insert into public.profile_private (id) values (u) on conflict do nothing;
  was := array(select t.viewer from public.daily_to t where t.owner = u);
  update public.profile_private set share_c = coalesce((p->>'c')::boolean, share_c), share_f = coalesce((p->>'f')::boolean, share_f), updated_at = now() where id = u;
  if jsonb_typeof(p->'to') = 'array' then
    if jsonb_array_length(p->'to') > 200 then raise exception 'bad_input'; end if;
    begin delete from public.daily_to where owner = u and viewer <> all (select t::uuid from jsonb_array_elements_text(p->'to') t);
      insert into public.daily_to (owner, viewer) select u, t::uuid from jsonb_array_elements_text(p->'to') t where t::uuid <> u and private.pals(u, t::uuid) on conflict do nothing;
    exception when invalid_text_representation then raise exception 'bad_input'; end;
  end if;
  foreach x in array was || array(select t.viewer from public.daily_to t where t.owner = u and t.viewer <> all (was)) || array_remove(array[private.mate(u)], null) loop perform private.ping_user(x, 'day'); end loop;
end $$;

-- 연인 신청: 친구 목록에서 고르거나 친구 코드로. 받아줘야 연결된다
create or replace function public.ask_mate(p_id uuid default null, p_code text default null) returns text language plpgsql security definer set search_path = '' as $$
declare u uuid := private.real_me(); o uuid := p_id; t jsonb; n text;
begin
  if o is null then t := public.find_friend(p_code); if t is null or t->>'state' = 'me' then raise exception 'not_found'; end if; o := (t->>'id')::uuid;
  elsif not private.pals(u, o) then raise exception 'not_allowed'; end if;
  if o = u or private.blocked(u, o) then raise exception 'not_allowed'; end if;
  if private.mate(u) is not null then raise exception 'have_mate'; end if;
  if exists (select 1 from public.couples where a = o and b = u and not ok) then perform public.answer_mate(o, true); return 'ok'; end if;
  if exists (select 1 from public.couples where a = u and b = o) then return 'sent'; end if;
  if (select count(*) from public.notifications where kind = 'couple' and user_id = o and created_at > now() - interval '1 day') >= 5 then raise exception 'slow_down'; end if;
  delete from public.couples where a = u and not ok; insert into public.couples (a, b) values (u, o);   -- 신청은 한 사람에게만
  select nickname into n from public.profiles where id = u; perform private.notify(o, null, 'couple', n || '님이 연인으로 연결하고 싶어 해요', '눌러서 확인해 주세요'); perform private.ping_user(o, 'mate'); return 'sent';
end $$;
create or replace function public.answer_mate(p_id uuid, p_ok boolean default true) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := private.real_me();
begin
  if not p_ok then delete from public.couples where a = p_id and b = u and not ok; perform private.ping_user(p_id, 'mate'); return; end if;
  perform pg_advisory_xact_lock(hashtext('gak-mate'));   -- 한 사람이 두 사람과 이어지지 않게 한 번에 하나씩
  if not exists (select 1 from public.couples where a = p_id and b = u and not ok) then raise exception 'not_found'; end if;
  if private.mate(u) is not null or private.mate(p_id) is not null then raise exception 'have_mate'; end if;
  if private.blocked(u, p_id) then raise exception 'not_allowed'; end if;
  update public.couples set ok = true, created_at = now() where a = p_id and b = u;
  delete from public.couples where not ok and (a in (u, p_id) or b in (u, p_id));
  update public.friends set ok = true where not ok and ((a = u and b = p_id) or (a = p_id and b = u)); if not private.pals(u, p_id) then insert into public.friends (a, b, ok) values (p_id, u, true); end if;
  perform private.notify(p_id, null, 'couple', (select nickname from public.profiles where id = u) || '님과 연인으로 연결됐어요', '이제 서로의 하루를 볼 수 있어요'); perform private.ping_user(p_id, 'mate');
end $$;
create or replace function public.drop_mate() returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := private.real_me(); m uuid := private.mate(u);
begin
  delete from public.couples where (ok and u in (a, b)) or (not ok and a = u);
  update public.profile_private set share_c = false where id = u or id = m;   -- 다시 이어져도 저절로 보이지 않게
  update public.event_participants set mem_c = false where mem_c and (user_id = u or user_id = m); if m is not null then perform private.ping_user(m, 'mate'); end if;
end $$;
create or replace function public.set_since(p date default null) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := private.real_me(); begin
  if p > (now() at time zone 'Asia/Seoul')::date or p < '1950-01-01' then raise exception 'bad_input'; end if;
  update public.couples set since = p where ok and u in (a, b); perform private.ping_user(private.mate(u), 'mate'); end $$;

create or replace function public.drop_friend(p_id uuid, p_block boolean default false) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := private.real_me();
begin
  if private.mate(u) = p_id then perform public.drop_mate(); end if;
  delete from public.couples where (a = u and b = p_id) or (a = p_id and b = u); delete from public.daily_to where (owner = u and viewer = p_id) or (owner = p_id and viewer = u);
  delete from public.friends where (a = u and b = p_id) or (a = p_id and b = u); if p_block and p_id <> u then insert into public.user_blocks (blocker_id, blocked_id) values (u, p_id) on conflict do nothing; end if;
  perform private.ping_user(p_id, 'day');
end $$;

-- 6. 추억을 연인, 고른 친구에게 --------------------------------------------------------------------------
create or replace function public.open_memory(p_slug text, p_c boolean, p_f boolean) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := private.real_me();
begin update public.event_participants set mem_c = coalesce(p_c, false), mem_f = coalesce(p_f, false) where user_id = u and rsvp_status = 'going' and event_id = (select id from public.events where slug = p_slug); if not found then raise exception 'not_member'; end if; end $$;
-- 보여준 사람이 올린 사진과 컷만. 모임의 다른 사람이 올린 것, 편지와 한줄평, 장소는 보이지 않는다
create or replace function private.part_json(p public.event_participants, lim int) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', p.id, 'who', private.face(p.user_id), 'mate', coalesce(private.mate(p.user_id) = auth.uid(), false), 'title', e.title, 'cover', e.cover, 'starts_at', e.starts_at, 'template_type', e.template_type, 'k', e.meta_json->>'k',
    'n', (select count(*) from public.memories m where m.participant_id = p.id and m.kind in ('photo','cut')) + (select count(*) from public.dailies d where d.participant_id = p.id),
    'pics', coalesce((select jsonb_agg(jsonb_build_object('id', q.id, 'path', q.image_path, 'w', q.w, 'h', q.h, 'kind', q.kind, 'at', q.created_at) order by q.created_at) from (select * from public.memories m where m.participant_id = p.id and m.kind in ('photo','cut') order by m.created_at limit lim) q), '[]'::jsonb),
    'days', coalesce((select jsonb_agg(private.day_json(q) order by q.slot) from (select * from public.dailies d where d.participant_id = p.id order by d.slot limit lim) q), '[]'::jsonb))
  from public.events e where e.id = p.event_id $$;
create or replace function public.shared_memories() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare u uuid := private.real_me();
begin
  return coalesce((select jsonb_agg(x.o order by x.s desc) from (select private.part_json(p, 5) o, e.starts_at s from public.event_participants p join public.events e on e.id = p.event_id
    where (p.mem_c or p.mem_f) and p.rsvp_status = 'going' and p.user_id = any (array_remove(array[private.mate(u)], null) || array(select t.owner from public.daily_to t where t.viewer = u)) and private.sees_part(p) order by e.starts_at desc limit 200) x where (x.o->>'n')::int > 0), '[]'::jsonb);
end $$;
create or replace function public.get_shared(p_id uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare p public.event_participants;
begin
  perform private.real_me(); select * into p from public.event_participants where id = p_id; if p.id is null or not private.sees_part(p) then return null; end if; return private.part_json(p, 200);
end $$;

-- 하루와 추억을 읽을 때: 내 컷이 누구에게 보이는지, 가벼운 움짤이 있는지를 같이 준다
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
    'items', coalesce((select jsonb_agg(jsonb_build_object('id', d.id, 'pid', d.participant_id, 'name', d.author_name, 'slot', d.slot, 'kind', d.kind, 'key', d.key, 'ext', d.ext, 'w', d.w, 'h', d.h, 'ms', d.ms, 'sound', d.sound, 'deco', d.deco, 'reel', d.reel, 'mini', d.mini, 'mine', d.author_id is not distinct from auth.uid(), 'c', d.to_c and d.author_id is not distinct from auth.uid(), 'f', d.to_f and d.author_id is not distinct from auth.uid(), 'at', d.created_at,
        're', coalesce((select jsonb_agg(jsonb_build_object('p', r.participant_id, 's', r.sticker) order by r.created_at) from public.daily_reacts r where r.daily_id = d.id), '[]'::jsonb)) order by d.slot, d.created_at)
      from public.dailies d where d.event_id = e.id), '[]'::jsonb));
end $$;
create or replace function public.get_memory(p_slug text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare e public.events; me public.event_participants;
begin
  select * into e from public.events where slug = p_slug; if e.id is null then return null; end if;
  if auth.uid() is null or not private.is_member(e.id) then raise exception 'not_member'; end if; me := private.me_in(e.id);
  return jsonb_build_object('event', private.event_json(e), 'is_host', private.is_host(e.id), 'me', jsonb_build_object('id', me.id, 'name', me.guest_name, 'going', coalesce(me.rsvp_status = 'going', false), 'cat', me.my_cat, 'c', coalesce(me.mem_c, false), 'f', coalesce(me.mem_f, false)), 'open', private.memory_open(e), 'opens', private.memory_at(e),
    'spent', (select coalesce(sum(total_amount), 0) from public.settlement_rounds where event_id = e.id),
    'people', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.guest_name, 'avatar', p.avatar, 'is_host', p.user_id is not distinct from e.host_id) order by (p.user_id is not distinct from e.host_id) desc, p.created_at) from public.event_participants p where p.event_id = e.id and p.rsvp_status = 'going'), '[]'::jsonb),
    'items', coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'kind', m.kind, 'content', m.content, 'sticker', m.sticker, 'look', m.look, 'path', m.image_path, 'w', m.w, 'h', m.h, 'pid', m.participant_id, 'to', m.to_participant, 'name', m.author_name, 'mine', m.author_id is not distinct from auth.uid(), 'at', m.created_at,
        're', coalesce((select jsonb_agg(jsonb_build_object('p', r.participant_id, 's', r.sticker) order by r.created_at) from public.memory_reacts r where r.memory_id = m.id), '[]'::jsonb)) order by m.created_at)
      from public.memories m where m.event_id = e.id and private.sees_memory(m)), '[]'::jsonb),
    'film', coalesce((select jsonb_agg(jsonb_build_object('id', q.id, 'path', q.image_path, 'pid', q.participant_id, 'name', q.author_name, 'at', q.created_at) order by q.created_at) from public.event_posts q where q.event_id = e.id and q.post_type = 'photo' and (q.reveal_at is null or q.reveal_at <= now())), '[]'::jsonb));
end $$;

-- 사람이 지워지면 모임 밖 일상도 함께 지운다
create or replace function private.on_gone() returns trigger language plpgsql security definer set search_path = '' as $$ begin delete from public.dailies where author_id = old.id and event_id is null; return old; end $$;
create or replace trigger gak_gone before delete on public.profiles for each row execute function private.on_gone();

-- 7. 권한 ---------------------------------------------------------------------------------------
revoke all on function private.mate(uuid), private.pals(uuid, uuid), private.chose(uuid, uuid), private.shows(uuid, uuid, text), private.sees_day(public.dailies), private.sees_part(public.event_participants), private.ping_user(uuid, text), private.seers(public.dailies), private.day_json(public.dailies), private.board_who(uuid, text), private.part_json(public.event_participants, int), private.on_gone() from public, anon, authenticated;
do $$ declare f text; begin
  for f in select format('public.%I(%s)', p.proname, pg_get_function_identity_arguments(p.oid)) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public'
    and p.proname in ('add_daily','edit_daily','drop_daily','like_day','my_deck','get_board','day_marks','set_share','ask_mate','answer_mate','drop_mate','set_since','drop_friend','open_memory','shared_memories','get_shared','get_day','get_memory','my_memories') loop
    execute 'revoke all on function ' || f || ' from public, anon'; execute 'grant execute on function ' || f || ' to authenticated';
  end loop;
end $$;
