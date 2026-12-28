-- 추억: 모임이 끝나면 온 사람끼리 사진, 네컷, 한줄평, 편지를 남기고 나중에 꺼내 본다.
-- 사진은 비공개 저장소에 있고 그 모임에 온 사람만 볼 수 있다. 한 사람에게 쓴 편지는 쓴 사람과 받는 사람만 읽는다.
create table if not exists public.memories (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  participant_id uuid references public.event_participants(id) on delete set null,
  author_id uuid references public.profiles(id) on delete set null,
  author_name text not null,
  kind text not null check (kind in ('photo','cut','line','letter')),
  content text check (char_length(content) <= 1000),
  sticker text check (sticker ~ '^[a-z0-9]{2,12}$'),
  look text check (look ~ '^[a-z0-9]{1,12}$'),
  image_path text unique, w smallint, h smallint,
  to_participant uuid references public.event_participants(id) on delete cascade,   -- 비어 있으면 모두에게
  created_at timestamptz not null default now()
);
create index if not exists idx_mem_event on public.memories (event_id, created_at desc);
create index if not exists idx_mem_author on public.memories (author_id);
create index if not exists idx_mem_to on public.memories (to_participant);
create unique index if not exists idx_mem_line on public.memories (participant_id) where kind = 'line';   -- 한줄평은 한 사람에 하나
create index if not exists idx_mem_part on public.memories (participant_id, created_at desc);
create table if not exists public.memory_reacts (
  memory_id uuid not null references public.memories(id) on delete cascade,
  participant_id uuid not null references public.event_participants(id) on delete cascade,
  sticker text not null check (sticker ~ '^[a-z0-9]{2,12}$'), created_at timestamptz not null default now(),
  primary key (memory_id, participant_id)
);
create index if not exists idx_memre_part on public.memory_reacts (participant_id);
alter table public.memories enable row level security; alter table public.memory_reacts enable row level security;
revoke all on public.memories, public.memory_reacts from anon, authenticated;

-- 끝나는 시간이 없으면 시작하고 3시간 뒤에 열린다
create or replace function private.memory_at(e public.events) returns timestamptz language sql stable set search_path = '' as $$ select case when e.status = 'completed' then least(now(), coalesce(e.ends_at, e.starts_at + interval '3 hours')) else coalesce(e.ends_at, e.starts_at + interval '3 hours') end $$;
create or replace function private.memory_open(e public.events) returns boolean language sql stable set search_path = '' as $$ select e.status <> 'canceled' and now() >= private.memory_at(e) $$;
-- 이 추억을 내가 볼 수 있나
create or replace function private.sees_memory(m public.memories) returns boolean language sql stable security definer set search_path = '' as $$
  select private.is_member(m.event_id) and (m.to_participant is null or m.author_id = auth.uid() or exists (select 1 from public.event_participants p where p.id = m.to_participant and p.user_id = auth.uid())) $$;

-- 저장소: 경로는 모임/올린 사람/파일.jpg, 작은 그림은 파일_s.jpg
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('memory', 'memory', false, 5242880, array['image/jpeg']) on conflict (id) do nothing;
create or replace function private.can_keep_memory(p_name text) returns boolean language plpgsql stable security definer set search_path = '' as $$
declare e public.events;
begin
  if auth.uid() is null or p_name !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}(_s)?\.jpg$' or split_part(p_name,'/',2) <> auth.uid()::text then return false; end if;
  select * into e from public.events where id = split_part(p_name,'/',1)::uuid;
  return e.id is not null and private.memory_open(e) and private.is_member(e.id) and (select count(*) from storage.objects o where o.bucket_id = 'memory' and starts_with(o.name, split_part(p_name,'/',1) || '/' || auth.uid()::text || '/')) < 120;
exception when others then return false; end $$;
create or replace function private.can_see_memory(p_name text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.memories m where m.image_path = replace(p_name, '_s.jpg', '.jpg') and private.is_member(m.event_id)) $$;
create or replace function private.can_drop_memory(p_name text) returns boolean language plpgsql stable security definer set search_path = '' as $$
begin return auth.uid() is not null and (split_part(p_name,'/',2) = auth.uid()::text or private.is_host(split_part(p_name,'/',1)::uuid)); exception when others then return false; end $$;
create policy "gak 추억 올리기: 온 사람만" on storage.objects for insert to authenticated with check (bucket_id = 'memory' and private.can_keep_memory(name));
create policy "gak 추억 보기: 온 사람만" on storage.objects for select to authenticated using (bucket_id = 'memory' and private.can_see_memory(name));
create policy "gak 추억 지우기: 올린 사람과 호스트" on storage.objects for delete to authenticated using (bucket_id = 'memory' and private.can_drop_memory(name));

create or replace function public.add_memory(p_slug text, p jsonb) returns uuid language plpgsql security definer set search_path = '' as $$
declare e public.events; me public.event_participants; k text := p->>'kind'; c text := nullif(trim(p->>'content'), ''); st text := nullif(p->>'sticker', ''); lk text := nullif(p->>'look', ''); pa text := p->>'path'; tgt public.event_participants; r uuid;
begin
  if auth.uid() is null then raise exception 'not_member'; end if;
  select * into e from public.events where slug = p_slug; if e.id is null then raise exception 'not_found'; end if;
  me := private.me_in(e.id); if coalesce(me.rsvp_status, '') <> 'going' then raise exception 'not_member'; end if;
  if not private.memory_open(e) then raise exception 'memory_closed'; end if;
  if k is null or k not in ('photo','cut','line','letter') or st !~ '^[a-z0-9]{2,12}$' or lk !~ '^[a-z0-9]{1,12}$' then raise exception 'bad_input'; end if;
  if (select count(*) from public.memories where participant_id = me.id and created_at > now() - interval '1 minute') >= 40 then raise exception 'slow_down'; end if;
  if k in ('photo','cut') then
    if pa is null or pa !~ ('^' || e.id::text || '/' || auth.uid()::text || '/[0-9a-f-]{36}\.jpg$') or not exists (select 1 from storage.objects o where o.bucket_id = 'memory' and o.name = pa) then raise exception 'bad_input'; end if;
    if (select count(*) from public.memories where participant_id = me.id and kind in ('photo','cut')) >= 60 then raise exception 'memory_full'; end if;
    begin insert into public.memories (event_id, participant_id, author_id, author_name, kind, content, image_path, w, h)
      values (e.id, me.id, auth.uid(), me.guest_name, k, left(c, 60), pa, least(greatest((p->>'w')::int, 1), 9999), least(greatest((p->>'h')::int, 1), 9999)) returning id into r;
    exception when invalid_text_representation or numeric_value_out_of_range or unique_violation then raise exception 'bad_input'; end;
    insert into public.notifications (user_id, event_id, kind, title, body)
      select q.user_id, e.id, 'photos', me.guest_name || '님이 사진을 올렸어요', e.title from public.event_participants q
      where q.event_id = e.id and q.rsvp_status = 'going' and q.user_id is not null and q.user_id <> auth.uid()
        and not exists (select 1 from public.notifications n where n.user_id = q.user_id and n.event_id = e.id and n.kind = 'photos' and n.created_at > now() - interval '12 hours');
  elsif k = 'line' then
    if (c is null and st is null) or char_length(c) > 60 then raise exception 'bad_input'; end if;
    insert into public.memories (event_id, participant_id, author_id, author_name, kind, content, sticker, look) values (e.id, me.id, auth.uid(), me.guest_name, 'line', c, st, lk)
      on conflict (participant_id) where kind = 'line' do update set content = excluded.content, sticker = excluded.sticker, look = excluded.look, author_name = excluded.author_name returning id into r;
  else
    if c is null or char_length(c) > 1000 then raise exception 'bad_input'; end if;
    if (select count(*) from public.memories where participant_id = me.id and kind = 'letter') >= 60 then raise exception 'memory_full'; end if;
    if nullif(p->>'to', '') is not null then
      begin select * into tgt from public.event_participants where id = (p->>'to')::uuid and event_id = e.id and rsvp_status = 'going'; exception when invalid_text_representation then raise exception 'bad_input'; end;
      if tgt.id is null or tgt.id = me.id then raise exception 'bad_input'; end if;
      if exists (select 1 from public.user_blocks b where b.blocker_id = tgt.user_id and b.blocked_id = auth.uid()) then raise exception 'not_allowed'; end if;
    end if;
    insert into public.memories (event_id, participant_id, author_id, author_name, kind, content, sticker, look, to_participant) values (e.id, me.id, auth.uid(), me.guest_name, 'letter', c, st, lk, tgt.id) returning id into r;
    if tgt.user_id is not null then perform private.notify(tgt.user_id, e.id, 'letter', me.guest_name || '님이 편지를 남겼어요', e.title); end if;
  end if;
  perform private.ping(e.id, 'memory'); return r;
end $$;

create or replace function public.delete_memory(p_id uuid) returns void language plpgsql security definer set search_path = '' as $$
declare m public.memories;
begin
  select * into m from public.memories where id = p_id; if m.id is null then return; end if;
  if auth.uid() is null or not (m.author_id is not distinct from auth.uid() or (m.to_participant is null and private.is_host(m.event_id)) or exists (select 1 from public.event_participants p where p.id = m.to_participant and p.user_id = auth.uid())) then raise exception 'not_allowed'; end if;
  delete from public.memories where id = m.id; perform private.ping(m.event_id, 'memory');
end $$;

create or replace function public.react_memory(p_id uuid, p_sticker text default null) returns void language plpgsql security definer set search_path = '' as $$
declare m public.memories; me public.event_participants;
begin
  select * into m from public.memories where id = p_id; if m.id is null then raise exception 'not_found'; end if;
  if auth.uid() is null then raise exception 'not_member'; end if;
  me := private.me_in(m.event_id); if coalesce(me.rsvp_status, '') <> 'going' or not private.sees_memory(m) then raise exception 'not_member'; end if;
  if p_sticker is null then delete from public.memory_reacts where memory_id = m.id and participant_id = me.id;
  else if p_sticker !~ '^[a-z0-9]{2,12}$' then raise exception 'bad_input'; end if;
    insert into public.memory_reacts (memory_id, participant_id, sticker) values (m.id, me.id, p_sticker) on conflict (memory_id, participant_id) do update set sticker = excluded.sticker; end if;
  perform private.ping(m.event_id, 'memory');
end $$;

-- 모임 하나의 추억 전부
create or replace function public.get_memory(p_slug text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare e public.events; me public.event_participants;
begin
  select * into e from public.events where slug = p_slug; if e.id is null then return null; end if;
  if auth.uid() is null or not private.is_member(e.id) then raise exception 'not_member'; end if; me := private.me_in(e.id);
  return jsonb_build_object('event', private.event_json(e), 'is_host', private.is_host(e.id), 'me', jsonb_build_object('id', me.id, 'name', me.guest_name, 'going', coalesce(me.rsvp_status = 'going', false)), 'open', private.memory_open(e), 'opens', private.memory_at(e),
    'spent', (select coalesce(sum(total_amount), 0) from public.settlement_rounds where event_id = e.id),
    'people', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.guest_name, 'avatar', p.avatar, 'is_host', p.user_id is not distinct from e.host_id) order by (p.user_id is not distinct from e.host_id) desc, p.created_at) from public.event_participants p where p.event_id = e.id and p.rsvp_status = 'going'), '[]'::jsonb),
    'items', coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'kind', m.kind, 'content', m.content, 'sticker', m.sticker, 'look', m.look, 'path', m.image_path, 'w', m.w, 'h', m.h, 'pid', m.participant_id, 'to', m.to_participant, 'name', m.author_name, 'mine', m.author_id is not distinct from auth.uid(), 'at', m.created_at,
        're', coalesce((select jsonb_agg(jsonb_build_object('p', r.participant_id, 's', r.sticker) order by r.created_at) from public.memory_reacts r where r.memory_id = m.id), '[]'::jsonb)) order by m.created_at)
      from public.memories m where m.event_id = e.id and private.sees_memory(m)), '[]'::jsonb),
    'film', coalesce((select jsonb_agg(jsonb_build_object('id', q.id, 'path', q.image_path, 'pid', q.participant_id, 'name', q.author_name, 'at', q.created_at) order by q.created_at) from public.event_posts q where q.event_id = e.id and q.post_type = 'photo' and (q.reveal_at is null or q.reveal_at <= now())), '[]'::jsonb));
end $$;

-- 꺼내 보기: 내가 갔던 모임을 새것부터, 모임마다 대표 사진 몇 장
create or replace function public.my_memories() returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(x.o order by x.s desc), '[]'::jsonb) from (
    select e.starts_at s, jsonb_build_object('slug', e.slug, 'title', e.title, 'cover', e.cover, 'starts_at', e.starts_at, 'ends_at', e.ends_at, 'location_name', e.location_name, 'template_type', e.template_type, 'k', e.meta_json->>'k', 'going', e.going_count,
      'mine', exists (select 1 from public.memories m where m.event_id = e.id and m.author_id = auth.uid()),
      'n', (select count(*) from public.memories m where m.event_id = e.id and m.kind in ('photo','cut')), 'fn', (select count(*) from public.event_posts z where z.event_id = e.id and z.post_type = 'photo' and (z.reveal_at is null or z.reveal_at <= now())),
      'lines', (select count(*) from public.memories m where m.event_id = e.id and m.kind = 'line'),
      'letters', (select count(*) from public.memories m where m.event_id = e.id and m.kind = 'letter' and private.sees_memory(m)),
      'pics', coalesce((select jsonb_agg(jsonb_build_object('id', q.id, 'path', q.image_path, 'w', q.w, 'h', q.h, 'kind', q.kind) order by q.hot desc, q.created_at) from (select m.*, (select count(*) from public.memory_reacts r where r.memory_id = m.id) hot from public.memories m where m.event_id = e.id and m.kind in ('photo','cut') order by hot desc, m.created_at limit 5) q), '[]'::jsonb),
      'film', coalesce((select jsonb_agg(jsonb_build_object('id', q.id, 'path', q.image_path, 'at', q.created_at) order by q.created_at) from (select * from public.event_posts z where z.event_id = e.id and z.post_type = 'photo' and (z.reveal_at is null or z.reveal_at <= now()) order by z.created_at limit 5) q), '[]'::jsonb),
      'faces', coalesce((select jsonb_agg(jsonb_build_object('n', q.guest_name, 'a', q.avatar) order by q.created_at) from (select * from public.event_participants z where z.event_id = e.id and z.rsvp_status = 'going' order by z.created_at limit 6) q), '[]'::jsonb)) o
    from public.event_participants p join public.events e on e.id = p.event_id where auth.uid() is not null and p.user_id = auth.uid() and p.rsvp_status = 'going' and private.memory_open(e) order by e.starts_at desc limit 300) x $$;

revoke all on function private.memory_at(public.events), private.memory_open(public.events), private.sees_memory(public.memories), private.can_keep_memory(text), private.can_see_memory(text), private.can_drop_memory(text) from public, anon, authenticated;
grant execute on function private.can_keep_memory(text), private.can_see_memory(text), private.can_drop_memory(text) to anon, authenticated;
revoke all on function public.add_memory(text, jsonb), public.delete_memory(uuid), public.react_memory(uuid, text), public.get_memory(text), public.my_memories() from public, anon;
grant execute on function public.add_memory(text, jsonb), public.delete_memory(uuid), public.react_memory(uuid, text), public.get_memory(text), public.my_memories() to authenticated;

-- 5분마다 하던 일에 하나를 더한다: 모임이 끝나면 추억을 남기라고 알려 준다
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

  delete from public.safety_links where expires_at < now() - interval '1 day';
  delete from public.notifications where created_at < now() - interval '60 days';
end $$;
revoke all on function private.tick() from public;
