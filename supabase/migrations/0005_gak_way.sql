-- 가는 길: 모임 2시간 전부터 1시간 뒤까지만, 참석한 사람끼리만, 본인이 켠 동안만 서로의 위치가 보인다.
-- 지나온 길은 남기지 않는다. 한 사람당 지금 위치 한 줄뿐이고, 끄거나 시간이 지나면 지운다.
alter table public.event_private add column if not exists geo jsonb;   -- 만날 곳 {"a":위도,"o":경도,"n":이름}. 참석한 사람에게만 보인다
create table if not exists public.event_way (
  participant_id uuid primary key references public.event_participants(id) on delete cascade,
  event_id uuid not null references public.events(id) on delete cascade,
  state text not null default 'going' check (state in ('going','here')),
  how text not null default 'ride' check (how in ('walk','ride','car')),
  lat double precision, lng double precision,    -- 백 미터쯤 뭉갠 값. 출발지 근처에서는 비워 둔다
  eta smallint check (eta between 0 and 999),
  started_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index if not exists idx_way_event on public.event_way (event_id);
alter table public.event_way enable row level security;
revoke all on public.event_way from anon, authenticated;

create or replace function private.way_open(e public.events) returns boolean language sql stable set search_path = '' as $$
  select e.status in ('open','closed') and now() between e.starts_at - interval '2 hours' and e.starts_at + interval '1 hour' $$;

-- 만날 곳을 지도에 찍는다 (호스트만)
create or replace function public.set_meet(p_slug text, p jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare e public.events; a double precision; o double precision;
begin
  select * into e from public.events where slug = p_slug; if e.id is null then raise exception 'not_found'; end if;
  if auth.uid() is null or e.host_id <> auth.uid() then raise exception 'not_host'; end if;
  if p is null or p = 'null'::jsonb then update public.event_private set geo = null where event_id = e.id; return; end if;
  begin a := (p->>'a')::double precision; o := (p->>'o')::double precision; exception when others then raise exception 'bad_input'; end;
  if a is null or o is null or not (a between 32 and 40 and o between 123 and 133) then raise exception 'bad_input'; end if;
  update public.event_private set geo = jsonb_build_object('a', round(a::numeric, 6), 'o', round(o::numeric, 6), 'n', left(coalesce(p->>'n',''), 40)) where event_id = e.id;
  perform private.ping(e.id, 'way');
end $$;

create or replace function public.get_way(p_slug text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare e public.events; me public.event_participants; open boolean;
begin
  select * into e from public.events where slug = p_slug; if e.id is null then raise exception 'not_found'; end if;
  if auth.uid() is null then raise exception 'not_member'; end if;
  me := private.me_in(e.id); if coalesce(me.rsvp_status, '') <> 'going' then raise exception 'not_member'; end if;
  open := private.way_open(e);
  return jsonb_build_object('open', open, 'from', e.starts_at - interval '2 hours', 'to', e.starts_at + interval '1 hour', 'now', now(), 'geo', (select geo from public.event_private where event_id = e.id),
    'people', case when open then coalesce((select jsonb_agg(jsonb_build_object('id', w.participant_id, 'state', w.state, 'how', w.how, 'a', w.lat, 'o', w.lng, 'eta', w.eta, 'at', w.updated_at))
      from public.event_way w join public.event_participants p on p.id = w.participant_id and p.rsvp_status = 'going' where w.event_id = e.id), '[]'::jsonb) else '[]'::jsonb end);
end $$;

-- 내 위치를 알린다. 좌표를 비워 보내면 '가는 중'이라는 것과 도착 예정만 보인다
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

create or replace function public.stop_way(p_slug text) returns void language plpgsql security definer set search_path = '' as $$
declare e public.events; n int;
begin
  if auth.uid() is null then return; end if; select * into e from public.events where slug = p_slug; if e.id is null then return; end if;
  delete from public.event_way w using public.event_participants p where p.id = w.participant_id and p.user_id = auth.uid() and w.event_id = e.id; get diagnostics n = row_count;
  if n > 0 then perform private.ping(e.id, 'way'); end if;
end $$;

-- 못 가게 되면 위치도 바로 지운다
create or replace function private.way_gone() returns trigger language plpgsql security definer set search_path = '' as $$ begin delete from public.event_way where participant_id = new.id; return null; end $$;
drop trigger if exists gak_way_gone on public.event_participants;
create trigger gak_way_gone after update of rsvp_status on public.event_participants for each row when (new.rsvp_status <> 'going') execute function private.way_gone();

revoke all on function private.way_open(public.events), private.way_gone() from public, anon, authenticated;
revoke all on function public.set_meet(text, jsonb), public.get_way(text), public.share_way(text, jsonb), public.stop_way(text) from public, anon;
grant execute on function public.set_meet(text, jsonb), public.get_way(text), public.share_way(text, jsonb), public.stop_way(text) to authenticated;

-- 5분마다: 시간이 지난 위치를 지운다. 2시간 전 알림에 지도가 열렸다고 알려 준다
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

  delete from public.safety_links where expires_at < now() - interval '1 day';
  delete from public.notifications where created_at < now() - interval '60 days';
end $$;
revoke all on function private.tick() from public;
