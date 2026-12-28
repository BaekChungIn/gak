-- GAK 0002 : 앱이 부르는 함수(RPC). 규칙은 전부 여기서 검사한다.

-- 실시간 신호: 데이터는 안 싣고 "바뀌었다"만 알린다. 받은 쪽이 get_invite()로 다시 읽는다.
create or replace function private.ping(p_event uuid, p_kind text, p_payload jsonb default '{}'::jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare s text; v text;
begin
  select slug, visibility into s, v from public.events where id = p_event;
  if s is not null then perform realtime.send(p_payload || jsonb_build_object('kind', p_kind), 'gak', 'invite:' || s, false); end if;
  if v = 'open' and p_payload->>'t' = 'events' then perform realtime.send(jsonb_build_object('slug', s), 'gak', 'feed', false); end if;
exception when others then null;
end $$;
create or replace function private.on_change() returns trigger language plpgsql security definer set search_path = '' as $$
declare v jsonb := to_jsonb(case when tg_op = 'DELETE' then old else new end); eid uuid;
begin
  eid := case tg_table_name when 'events' then (v->>'id')::uuid
    when 'settlement_shares' then (select event_id from public.settlement_rounds where id = (v->>'round_id')::uuid)
    when 'event_poll_votes' then (select event_id from public.event_polls where id = (v->>'poll_id')::uuid)
    else (v->>'event_id')::uuid end;
  if eid is not null then perform private.ping(eid, 'change', jsonb_build_object('t', tg_table_name)); end if;
  return null;
end $$;
do $$ declare t text; begin
  foreach t in array array['events','event_participants','event_posts','settlement_rounds','settlement_shares','event_poll_votes'] loop
    execute format('create trigger gak_ping after insert or update or delete on public.%I for each row execute function private.on_change()', t);
  end loop;
end $$;

create or replace function private.notify(p_user uuid, p_event uuid, p_kind text, p_title text, p_body text) returns void
language sql security definer set search_path = '' as $$
  insert into public.notifications (user_id, event_id, kind, title, body) select p_user, p_event, p_kind, p_title, p_body where p_user is not null $$;

create or replace function private.me_in(p_event uuid) returns public.event_participants language sql stable security definer set search_path = '' as
$$ select * from public.event_participants where event_id = p_event and user_id = auth.uid() limit 1 $$;

-- 출석/노쇼 횟수: 오픈 팟에서만 신뢰 기록에 반영 (지인 모임 장난 방지)
create or replace function private.on_attend() returns trigger language plpgsql security definer set search_path = '' as $$
declare v text;
begin
  if new.is_attended is not distinct from old.is_attended or new.user_id is null then return null; end if;
  select visibility into v from public.events where id = new.event_id;
  if v = 'open' then
    update public.profiles set
      attended_count = greatest(0, attended_count + (coalesce(new.is_attended, false))::int - (coalesce(old.is_attended, false))::int),
      noshow_count   = greatest(0, noshow_count + (new.is_attended is false)::int - (old.is_attended is false)::int)
    where id = new.user_id;
  end if;
  return null;
end $$;
create trigger gak_attend after update of is_attended on public.event_participants for each row execute function private.on_attend();

-- 팀 자동 배정: 정해진 비율에서 제일 모자란 팀으로
create or replace function private.pick_team(e public.events, p_except uuid default null) returns text language sql volatile security definer set search_path = '' as $$
  select t->>'name' from jsonb_array_elements(case when jsonb_typeof(e.meta_json->'teams') = 'array' then e.meta_json->'teams' else '[]'::jsonb end) t
  order by (select count(*) from public.event_participants p where p.event_id = e.id and p.rsvp_status = 'going' and p.assigned_team = t->>'name' and p.id is distinct from p_except)::numeric
           / greatest(coalesce((t->>'ratio')::numeric, 1), 0.1), random() limit 1 $$;
create or replace function private.pick_seat(e public.events, p_want text, p_except uuid default null) returns text language sql stable security definer set search_path = '' as $$
  select s from jsonb_array_elements_text(case when jsonb_typeof(e.meta_json->'seats') = 'array' then e.meta_json->'seats' else '[]'::jsonb end) with ordinality x(s, n)
  where not exists (select 1 from public.event_participants p where p.event_id = e.id and p.rsvp_status = 'going' and p.seat = s and p.id is distinct from p_except)
  order by (s = p_want) desc nulls last, n limit 1 $$;

create or replace function private.recount(p_event uuid) returns void language sql security definer set search_path = '' as $$
  update public.events set going_count = (select count(*) from public.event_participants where event_id = p_event and rsvp_status = 'going') where id = p_event $$;
-- 자리가 나면 대기 1번부터 자동으로 올린다 (행 잠금은 부르는 쪽에서)
create or replace function private.promote(e public.events) returns void language plpgsql security definer set search_path = '' as $$
declare w public.event_participants; n int;
begin
  loop
    select count(*) into n from public.event_participants where event_id = e.id and rsvp_status = 'going';
    exit when n >= e.max_participants or e.status <> 'open';
    select * into w from public.event_participants where event_id = e.id and rsvp_status = 'waitlist' order by updated_at, created_at limit 1;
    exit when not found;
    update public.event_participants set rsvp_status = 'going', assigned_team = private.pick_team(e, w.id), seat = private.pick_seat(e, w.seat, w.id), updated_at = clock_timestamp() where id = w.id;
    perform private.notify(w.user_id, e.id, 'promoted', '자리 났다! 각 확정', e.title);
  end loop;
  perform private.recount(e.id);
end $$;

-- 직접 꾸민 표지 검사: 조각 수, 비율, 그리고 사진은 우리 저장소(covers)에 올린 것만
create or replace function private.cover_ok(c jsonb) returns boolean language plpgsql immutable set search_path = '' as $$
declare u text;
begin
  if jsonb_typeof(c) <> 'object' then return false; end if;
  if c->>'kind' is distinct from 'board' then return not (c ? 'url') or c->>'url' ~ '^https://'; end if;
  if jsonb_typeof(c->'it') is distinct from 'array' or jsonb_array_length(c->'it') > 60 then return false; end if;
  if coalesce((c->>'r')::numeric, 1) not between 0.5 and 2 or jsonb_typeof(coalesce(c->'bg', '{}'::jsonb)) <> 'object' then return false; end if;
  for u in select coalesce(x->>'u', '') from jsonb_array_elements(c->'it') x where x->>'t' = 'img' union all select coalesce(c->'bg'->>'u', '') where c->'bg'->>'t' = 'img' union all select coalesce(c->'pg'->>'u', '') where c->'pg'->>'t' = 'img' loop
    if u !~ '^([ckb]:[a-z0-9]{2,16}|https://[a-z0-9.-]+/storage/v1/object/public/covers/[A-Za-z0-9/_.-]+)$' then return false; end if;
  end loop;
  for u in select x->'src'->>'url' from jsonb_array_elements(c->'it') x where x->'src' ? 'url' union all select c->'bg'->'src'->>'url' where c->'bg'->'src' ? 'url' loop
    if u !~ '^https://' then return false; end if;
  end loop;
  return true;
exception when others then return false;
end $$;

-- 공통 규칙: 모르는 사람과 타는 택시팟은 같은 성별만 (중형 이하 차량), 오픈 팟은 로그인 필수
create or replace function private.check_event(e public.events) returns public.events language plpgsql stable security definer set search_path = '' as $$
declare g text;
begin
  if e.visibility = 'open' then
    if (select is_guest from public.profiles where id = e.host_id) then raise exception 'need_login'; end if;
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

create or replace function private.save_polls(p_event uuid, p jsonb) returns void language plpgsql security definer set search_path = '' as $$
begin
  if jsonb_typeof(p) <> 'array' or jsonb_array_length(p) > 4 then return; end if;
  insert into public.event_polls (event_id, question, options, sort)
  select p_event, left(q->>'question', 60), q->'options', n from jsonb_array_elements(p) with ordinality x(q, n)
  where coalesce(q->>'question','') <> '' and jsonb_typeof(q->'options') = 'array' and jsonb_array_length(q->'options') between 2 and 8;
end $$;

-- ── 만들기 / 고치기 ─────────────────────────────────────────────────────────────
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
  if e.starts_at < now() - interval '1 hour' then raise exception 'past_date'; end if;
  e := private.check_event(e);
  insert into public.events (host_id,template_type,theme_preset,effect,opening,cover,stickers,visibility,title,description,starts_at,ends_at,location_name,region_tag,max_participants,approval_required,gender_filter,age_min,age_max,meta_json)
  values (e.host_id,e.template_type,e.theme_preset,e.effect,e.opening,e.cover,e.stickers,e.visibility,e.title,e.description,e.starts_at,e.ends_at,e.location_name,e.region_tag,e.max_participants,e.approval_required,e.gender_filter,e.age_min,e.age_max,e.meta_json)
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
  if p ? 'meta_json' then e.meta_json := e.meta_json || (p->'meta_json'); end if;
  if e.max_participants < e.going_count then raise exception 'max_too_small'; end if;
  e := private.check_event(e); e.updated_at := now();
  update public.events set title=e.title,description=e.description,starts_at=e.starts_at,ends_at=e.ends_at,location_name=e.location_name,region_tag=e.region_tag,max_participants=e.max_participants,approval_required=e.approval_required,
    gender_filter=e.gender_filter,age_min=e.age_min,age_max=e.age_max,theme_preset=e.theme_preset,effect=e.effect,opening=e.opening,cover=e.cover,stickers=e.stickers,visibility=e.visibility,status=e.status,meta_json=e.meta_json,updated_at=e.updated_at where id = e.id;
  if p ? 'location_detail' then update public.event_private set location_detail = nullif(left(p->>'location_detail',200),'') where event_id = e.id; end if;
  if e.max_participants > o.max_participants or (e.status = 'open' and o.status <> 'open') then perform private.promote(e); end if;
  if e.status = 'canceled' and o.status <> 'canceled' then
    insert into public.notifications (user_id,event_id,kind,title,body) select user_id, e.id, 'canceled', '모임이 취소됐어요', e.title from public.event_participants where event_id = e.id and rsvp_status in ('going','pending','waitlist') and user_id is not null and user_id <> e.host_id;
  elsif e.starts_at <> o.starts_at or e.location_name <> o.location_name then
    insert into public.notifications (user_id,event_id,kind,title,body) select user_id, e.id, 'changed', '시간이나 장소가 바뀌었어요', e.title from public.event_participants where event_id = e.id and rsvp_status = 'going' and user_id is not null and user_id <> e.host_id;
  end if;
end $$;

-- ── 참석 (선착순 동시성 제어의 핵심) ─────────────────────────────────────────────────
create or replace function public.join_event(p_slug text, p_status text default 'going', p_name text default null, p_pin text default null, p_answers jsonb default '{}'::jsonb, p_team text default null, p_seat text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); e public.events; me public.event_participants; pr public.profiles; pv public.profile_private; n int; st text; nm text; was text; age int; tm text; se text; k text; v text;
begin
  if uid is null then raise exception 'need_login'; end if;
  if p_status not in ('going','maybe','declined') then raise exception 'bad_input'; end if;
  -- 같은 모임에 동시에 누른 사람들은 이 한 줄에서 순서대로 줄을 선다 → 정원 초과 불가능
  select * into e from public.events where slug = p_slug for update;
  if e.id is null then raise exception 'not_found'; end if;
  select * into pr from public.profiles where id = uid; select * into pv from public.profile_private where id = uid;
  select * into me from public.event_participants where event_id = e.id and user_id = uid; was := me.rsvp_status;
  if e.host_id = uid and p_status <> 'going' then raise exception 'host_cannot_leave'; end if;
  if e.status = 'canceled' then raise exception 'canceled'; end if;
  if now() > coalesce(e.ends_at, e.starts_at + interval '12 hours') then raise exception 'ended'; end if;
  if e.visibility = 'open' and e.host_id <> uid then
    if pr.is_guest then raise exception 'need_login'; end if;
    if p_status = 'going' and was is distinct from 'going' then
      if pr.noshow_count >= 3 then raise exception 'noshow_limit'; end if;
      if exists (select 1 from public.user_blocks where (blocker_id = e.host_id and blocked_id = uid) or (blocker_id = uid and blocked_id = e.host_id)) then raise exception 'not_allowed'; end if;
      if e.gender_filter <> 'all' then
        if pv.gender is null then raise exception 'need_gender'; end if;
        if pv.gender <> (case e.gender_filter when 'female_only' then 'F' else 'M' end) then raise exception 'gender_mismatch'; end if;
      end if;
      if e.age_min is not null or e.age_max is not null then
        if pv.birth_year is null then raise exception 'need_birth'; end if;
        age := extract(year from now() at time zone 'Asia/Seoul')::int - pv.birth_year;
        if age < coalesce(e.age_min, 0) or age > coalesce(e.age_max, 200) then raise exception 'age_mismatch'; end if;
      end if;
    end if;
  end if;
  nm := left(trim(coalesce(nullif(p_name,''), me.guest_name, pr.nickname)), 16);
  if coalesce(nm,'') = '' then raise exception 'need_name'; end if;

  if p_status = 'going' and was is distinct from 'going' then
    if e.status <> 'open' then raise exception 'closed'; end if;
    select count(*) into n from public.event_participants where event_id = e.id and rsvp_status = 'going';
    st := case when e.approval_required and e.host_id <> uid then 'pending' when n >= e.max_participants then 'waitlist' else 'going' end;
    if was in ('pending','waitlist') then st := was; end if;
  else st := p_status; end if;

  if st = 'going' then
    tm := coalesce((select t->>'name' from jsonb_array_elements(case when jsonb_typeof(e.meta_json->'teams')='array' then e.meta_json->'teams' else '[]'::jsonb end) t where t->>'name' = p_team and coalesce((e.meta_json->>'pick_team')::boolean,false)), me.assigned_team, private.pick_team(e, me.id));
    se := private.pick_seat(e, coalesce(p_seat, me.seat), me.id);
  else se := p_seat; end if;

  if me.id is null then
    insert into public.event_participants (event_id,user_id,guest_name,avatar,rsvp_status,assigned_team,seat,custom_answers)
    values (e.id, uid, nm, pr.avatar, st, tm, se, coalesce(p_answers,'{}'::jsonb)) returning * into me;
  else
    update public.event_participants set guest_name = nm, avatar = pr.avatar, rsvp_status = st, assigned_team = tm, seat = se,
      custom_answers = custom_answers || coalesce(p_answers,'{}'::jsonb), is_attended = case when st = 'going' then is_attended end, updated_at = clock_timestamp() where id = me.id returning * into me;
  end if;
  if pr.is_guest and p_pin ~ '^[0-9]{4}$' then
    insert into public.guest_pins (participant_id, pin_hash) values (me.id, extensions.crypt(p_pin, extensions.gen_salt('bf', 8)))
    on conflict (participant_id) do update set pin_hash = excluded.pin_hash, fail_count = 0, locked_until = null;
  end if;
  if was = 'going' and st <> 'going' then perform private.promote(e); else perform private.recount(e.id); end if;
  if e.host_id <> uid and was is distinct from st and st in ('going','pending') then
    perform private.notify(e.host_id, e.id, st, case st when 'going' then nm || '님 각!' else nm || '님이 승인을 기다려요' end, e.title);
  end if;
  return jsonb_build_object('id', me.id, 'status', me.rsvp_status, 'team', me.assigned_team, 'seat', me.seat, 'name', me.guest_name);
end $$;

-- 다른 기기에서 닉네임+PIN으로 내 자리 되찾기 (5번 틀리면 10분 잠금)
create or replace function public.claim_seat(p_slug text, p_name text, p_pin text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare e public.events; r record;
begin
  if auth.uid() is null then raise exception 'need_login'; end if;
  select * into e from public.events where slug = p_slug; if e.id is null then raise exception 'not_found'; end if;
  if exists (select 1 from public.event_participants where event_id = e.id and user_id = auth.uid()) then return jsonb_build_object('ok', false, 'code', 'already_in'); end if;
  select p.id, g.pin_hash, g.locked_until into r from public.event_participants p join public.guest_pins g on g.participant_id = p.id
    where p.event_id = e.id and lower(p.guest_name) = lower(trim(p_name)) limit 1 for update of g;
  if r.id is null then return jsonb_build_object('ok', false, 'code', 'wrong_pin'); end if;
  if r.locked_until > now() then return jsonb_build_object('ok', false, 'code', 'locked'); end if;
  if extensions.crypt(p_pin, r.pin_hash) = r.pin_hash then
    update public.event_participants set user_id = auth.uid(), updated_at = clock_timestamp() where id = r.id;
    update public.guest_pins set fail_count = 0, locked_until = null where participant_id = r.id;
    return jsonb_build_object('ok', true);
  end if;
  update public.guest_pins set fail_count = fail_count + 1, locked_until = case when fail_count + 1 >= 5 then now() + interval '10 minutes' end where participant_id = r.id;
  return jsonb_build_object('ok', false, 'code', 'wrong_pin');
end $$;

-- 호스트: 승인/거절/출석/노쇼/팀 이동/내보내기
create or replace function public.host_action(p_participant uuid, p_action text, p_value text default null) returns void language plpgsql security definer set search_path = '' as $$
declare e public.events; p public.event_participants; n int;
begin
  select * into p from public.event_participants where id = p_participant;
  select * into e from public.events where id = p.event_id for update;
  if e.id is null or e.host_id is distinct from auth.uid() then raise exception 'not_host'; end if;
  select * into p from public.event_participants where id = p_participant;
  if p_action = 'approve' and p.rsvp_status in ('pending','waitlist') then
    select count(*) into n from public.event_participants where event_id = e.id and rsvp_status = 'going';
    if n >= e.max_participants then raise exception 'full'; end if;
    update public.event_participants set rsvp_status = 'going', assigned_team = private.pick_team(e, p.id), seat = private.pick_seat(e, p.seat, p.id), updated_at = clock_timestamp() where id = p.id;
    perform private.recount(e.id); perform private.notify(p.user_id, e.id, 'approved', '승인 완료! 각 확정', e.title);
  elsif p_action = 'reject' and p.user_id is distinct from e.host_id then
    update public.event_participants set rsvp_status = 'canceled', updated_at = clock_timestamp() where id = p.id;
    if p.rsvp_status = 'going' then perform private.promote(e); end if;
    perform private.notify(p.user_id, e.id, 'rejected', '이번엔 같이 못 하게 됐어요', e.title);
  elsif p_action in ('attended','noshow','uncheck') and p.rsvp_status = 'going' then
    if now() < e.starts_at - interval '1 hour' then raise exception 'too_early'; end if;
    update public.event_participants set is_attended = case p_action when 'attended' then true when 'noshow' then false end where id = p.id;
  elsif p_action = 'team' then
    update public.event_participants set assigned_team = p_value where id = p.id and exists (select 1 from jsonb_array_elements(e.meta_json->'teams') t where t->>'name' = p_value);
  else raise exception 'bad_input'; end if;
end $$;

create or replace function public.shuffle_teams(p_slug text) returns void language plpgsql security definer set search_path = '' as $$
declare e public.events; r record;
begin
  select * into e from public.events where slug = p_slug for update;
  if e.host_id is distinct from auth.uid() then raise exception 'not_host'; end if;
  update public.event_participants set assigned_team = null where event_id = e.id;
  for r in select id from public.event_participants where event_id = e.id and rsvp_status = 'going' order by random() loop
    update public.event_participants set assigned_team = private.pick_team(e, r.id) where id = r.id;
  end loop;
end $$;

-- 현장 체크인: 호스트 화면의 4자리 코드 (위치정보를 안 모아도 됨)
create or replace function public.check_in(p_slug text, p_code text) returns boolean language plpgsql security definer set search_path = '' as $$
declare e public.events; ok boolean;
begin
  select * into e from public.events where slug = p_slug;
  if now() < e.starts_at - interval '2 hours' then raise exception 'too_early'; end if;
  if now() > coalesce(e.ends_at, e.starts_at) + interval '12 hours' then raise exception 'ended'; end if;
  select checkin_code = p_code into ok from public.event_private where event_id = e.id;
  if not coalesce(ok,false) then perform pg_sleep(0.4); return false; end if;
  update public.event_participants set is_attended = true where event_id = e.id and user_id = auth.uid() and rsvp_status = 'going';
  if not found then raise exception 'not_member'; end if;
  return true;
end $$;

-- ── 톡 / 공지 / 필름 / 찌르기 / 투표 ─────────────────────────────────────────────────
create or replace function private.reveal_time(e public.events) returns timestamptz language sql immutable set search_path = '' as $$
  select case when e.meta_json->>'film' = 'instant' then null else (((e.starts_at at time zone 'Asia/Seoul')::date + 1) + time '09:00') at time zone 'Asia/Seoul' end $$;

create or replace function public.add_post(p_slug text, p_type text, p_content text default null, p_path text default null) returns uuid language plpgsql security definer set search_path = '' as $$
declare e public.events; me public.event_participants; pid uuid; day0 timestamptz;
begin
  select * into e from public.events where slug = p_slug; me := private.me_in(e.id);
  if e.id is null then raise exception 'not_found'; end if;
  if me.id is null or me.rsvp_status not in ('going','maybe') then raise exception 'not_member'; end if;
  if p_type = 'notice' and e.host_id <> auth.uid() then raise exception 'not_host'; end if;
  if p_type in ('notice','comment') and coalesce(trim(p_content),'') = '' then raise exception 'bad_input'; end if;
  if (select count(*) from public.event_posts where participant_id = me.id and post_type <> 'photo' and created_at > now() - interval '1 minute') >= 12 then raise exception 'slow_down'; end if;
  if p_type = 'photo' then
    if me.rsvp_status <> 'going' then raise exception 'not_member'; end if;
    day0 := ((e.starts_at at time zone 'Asia/Seoul')::date)::timestamp at time zone 'Asia/Seoul';
    if now() < day0 or now() >= (((e.starts_at at time zone 'Asia/Seoul')::date + 1) + time '09:00') at time zone 'Asia/Seoul' then raise exception 'film_closed'; end if;
    if p_path is null or split_part(p_path,'/',1) <> e.id::text then raise exception 'bad_input'; end if;
    if (select count(*) from public.event_posts where participant_id = me.id and post_type = 'photo') >= 24 then raise exception 'film_empty'; end if;
  end if;
  insert into public.event_posts (event_id,participant_id,author_id,author_name,post_type,content,image_path,reveal_at)
  values (e.id, me.id, auth.uid(), me.guest_name, p_type, left(trim(p_content),500), case when p_type='photo' then p_path end, case when p_type='photo' then private.reveal_time(e) end) returning id into pid;
  if p_type = 'notice' then
    insert into public.notifications (user_id,event_id,kind,title,body) select user_id, e.id, 'notice', '공지: ' || e.title, left(p_content,80) from public.event_participants where event_id = e.id and rsvp_status = 'going' and user_id is not null and user_id <> auth.uid();
  end if;
  return pid;
end $$;
create or replace function public.delete_post(p_id uuid) returns void language plpgsql security definer set search_path = '' as $$
begin delete from public.event_posts p where p.id = p_id and (p.author_id = auth.uid() or private.is_host(p.event_id)); if not found then raise exception 'not_allowed'; end if; end $$;

create or replace function public.poke(p_participant uuid, p_message text) returns void language plpgsql security definer set search_path = '' as $$
declare t public.event_participants; me public.event_participants;
begin
  select * into t from public.event_participants where id = p_participant; me := private.me_in(t.event_id);
  if me.id is null or me.rsvp_status not in ('going','maybe') then raise exception 'not_member'; end if;
  if (select count(*) from public.event_pokes where from_participant = me.id and created_at > now() - interval '1 minute') >= 10 then raise exception 'slow_down'; end if;
  insert into public.event_pokes (event_id,from_participant,to_participant,message) values (t.event_id, me.id, t.id, left(p_message,20));
  perform private.ping(t.event_id, 'poke', jsonb_build_object('from', me.id, 'name', me.guest_name, 'to', t.id, 'message', left(p_message,20)));
  if not exists (select 1 from public.notifications where user_id = t.user_id and event_id = t.event_id and kind = 'poke' and created_at > now() - interval '10 minutes') then
    perform private.notify(t.user_id, t.event_id, 'poke', me.guest_name || '님이 콕!', left(p_message,20)); end if;
end $$;

create or replace function public.vote(p_poll uuid, p_option int) returns void language plpgsql security definer set search_path = '' as $$
declare q public.event_polls; me public.event_participants;
begin
  select * into q from public.event_polls where id = p_poll; me := private.me_in(q.event_id);
  if me.id is null or me.rsvp_status not in ('going','maybe') then raise exception 'not_member'; end if;
  if p_option is null then delete from public.event_poll_votes where poll_id = q.id and participant_id = me.id; return; end if;
  if p_option < 0 or p_option >= jsonb_array_length(q.options) then raise exception 'bad_input'; end if;
  insert into public.event_poll_votes (poll_id,participant_id,option_idx) values (q.id, me.id, p_option) on conflict (poll_id,participant_id) do update set option_idx = excluded.option_idx;
end $$;
create or replace function public.add_poll(p_slug text, p_question text, p_options jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare e public.events;
begin
  select * into e from public.events where slug = p_slug; if e.host_id is distinct from auth.uid() then raise exception 'not_host'; end if;
  if (select count(*) from public.event_polls where event_id = e.id) >= 6 then raise exception 'too_many'; end if;
  perform private.save_polls(e.id, jsonb_build_array(jsonb_build_object('question',p_question,'options',p_options)));
  perform private.ping(e.id, 'change');
end $$;

-- ── N/1 정산 ─────────────────────────────────────────────────────────────────────────
create or replace function public.save_round(p_slug text, p jsonb) returns uuid language plpgsql security definer set search_path = '' as $$
declare e public.events; me public.event_participants; r public.settlement_rounds; tot int := (p->>'total')::int; s bigint; x record;
begin
  select * into e from public.events where slug = p_slug; me := private.me_in(e.id);
  if me.id is null or me.rsvp_status <> 'going' then raise exception 'not_member'; end if;
  if jsonb_typeof(p->'shares') <> 'array' or jsonb_array_length(p->'shares') = 0 then raise exception 'bad_input'; end if;
  select sum((v->>'amount')::int) into s from jsonb_array_elements(p->'shares') v;
  if s is distinct from tot then raise exception 'sum_mismatch'; end if;      -- 1원도 안 맞으면 저장 안 함
  if exists (select 1 from jsonb_array_elements(p->'shares') v where not exists (select 1 from public.event_participants q where q.id = (v->>'participant_id')::uuid and q.event_id = e.id)) then raise exception 'bad_input'; end if;
  if p->>'id' is not null then
    select * into r from public.settlement_rounds where id = (p->>'id')::uuid and event_id = e.id for update;
    if r.id is null or (r.payer_id is distinct from me.id and e.host_id <> auth.uid()) then raise exception 'not_allowed'; end if;
    update public.settlement_rounds set title = left(p->>'title',40), total_amount = tot, split_mode = coalesce(p->>'mode','equal'), bank_info = p->>'bank_info', toss_link = nullif(p->>'toss_link',''), kakaopay_link = nullif(p->>'kakaopay_link','') where id = r.id;
    delete from public.settlement_shares where round_id = r.id and participant_id not in (select (v->>'participant_id')::uuid from jsonb_array_elements(p->'shares') v);
  else
    insert into public.settlement_rounds (event_id,payer_id,title,total_amount,split_mode,bank_info,toss_link,kakaopay_link)
    values (e.id, me.id, left(p->>'title',40), tot, coalesce(p->>'mode','equal'), p->>'bank_info', nullif(p->>'toss_link',''), nullif(p->>'kakaopay_link','')) returning * into r;
  end if;
  for x in select (v->>'participant_id')::uuid pid, (v->>'amount')::int amt from jsonb_array_elements(p->'shares') v loop
    insert into public.settlement_shares (round_id,participant_id,amount_due,payment_status) values (r.id, x.pid, x.amt, case when x.pid = r.payer_id or x.amt = 0 then 'confirmed' else 'unpaid' end)
    on conflict (round_id,participant_id) do update set payment_status = case when public.settlement_shares.amount_due = excluded.amount_due then public.settlement_shares.payment_status else excluded.payment_status end, amount_due = excluded.amount_due, updated_at = now();
  end loop;
  if p->>'id' is null then
    insert into public.notifications (user_id,event_id,kind,title,body) select q.user_id, e.id, 'settle', '정산 왔어요: ' || left(p->>'title',40), to_char(s2.amount_due,'FM999,999,999') || '원' from public.settlement_shares s2 join public.event_participants q on q.id = s2.participant_id
    where s2.round_id = r.id and s2.payment_status = 'unpaid' and q.user_id is not null;
  end if;
  return r.id;
end $$;
create or replace function public.delete_round(p_id uuid) returns void language plpgsql security definer set search_path = '' as $$
declare r public.settlement_rounds; begin
  select * into r from public.settlement_rounds where id = p_id;
  if r.id is null or not (private.is_host(r.event_id) or (private.me_in(r.event_id)).id = r.payer_id) then raise exception 'not_allowed'; end if;
  delete from public.settlement_rounds where id = r.id; end $$;
-- 게스트: 송금했어요  →  돈 낸 사람: 확인
create or replace function public.claim_paid(p_share uuid, p_paid boolean default true) returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.settlement_shares s set payment_status = case when p_paid then 'sent_claim' else 'unpaid' end, updated_at = now()
  from public.event_participants p where s.id = p_share and p.id = s.participant_id and p.user_id = auth.uid() and s.payment_status in ('unpaid','sent_claim');
  if not found then raise exception 'not_allowed'; end if;
end $$;
create or replace function public.confirm_paid(p_share uuid, p_ok boolean default true) returns void language plpgsql security definer set search_path = '' as $$
declare r public.settlement_rounds; q public.event_participants;
begin
  select r2.* into r from public.settlement_rounds r2 join public.settlement_shares s on s.round_id = r2.id where s.id = p_share;
  if r.id is null or not (private.is_host(r.event_id) or (private.me_in(r.event_id)).id = r.payer_id) then raise exception 'not_allowed'; end if;
  update public.settlement_shares set payment_status = case when p_ok then 'confirmed' else 'unpaid' end, updated_at = now() where id = p_share;
  select p.* into q from public.event_participants p join public.settlement_shares s on s.participant_id = p.id where s.id = p_share;
  if p_ok then perform private.notify(q.user_id, r.event_id, 'paid', '입금 확인 완료!', r.title); end if;
end $$;

-- ── 안심 링크 ─────────────────────────────────────────────────────────────────────────
create or replace function public.make_safety_link(p_slug text, p_car text default null, p_arrived boolean default false) returns text language plpgsql security definer set search_path = '' as $$
declare e public.events; me public.event_participants; t text;
begin
  select * into e from public.events where slug = p_slug; me := private.me_in(e.id);
  if me.id is null or me.rsvp_status <> 'going' then raise exception 'not_member'; end if;
  insert into public.safety_links (event_id,participant_id,car_number) values (e.id, me.id, nullif(left(trim(p_car),20),''))
  on conflict (event_id,participant_id) do update set car_number = coalesce(excluded.car_number, public.safety_links.car_number), status = case when p_arrived then 'arrived' else 'riding' end,
    arrived_at = case when p_arrived then now() end, expires_at = now() + interval '12 hours' returning token into t;
  return t;
end $$;
create or replace function public.get_safety_link(p_token text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('name', p.guest_name, 'avatar', p.avatar, 'car', s.car_number, 'status', s.status, 'departed_at', s.departed_at, 'arrived_at', s.arrived_at, 'title', e.title, 'starts_at', e.starts_at,
    'from', e.location_name, 'to', e.meta_json->>'destination', 'riders', (select count(*) from public.event_participants x where x.event_id = e.id and x.rsvp_status = 'going'))
  from public.safety_links s join public.event_participants p on p.id = s.participant_id join public.events e on e.id = s.event_id where s.token = p_token and s.expires_at > now() $$;

create or replace function public.report_event(p_slug text, p_reason text, p_detail text default null, p_target uuid default null, p_block boolean default false) returns void language plpgsql security definer set search_path = '' as $$
declare e public.events; tgt uuid;
begin
  if auth.uid() is null then raise exception 'need_login'; end if;
  select * into e from public.events where slug = p_slug;
  if (select count(*) from public.reports where reporter_id = auth.uid() and created_at > now() - interval '1 hour') >= 10 then raise exception 'slow_down'; end if;
  tgt := coalesce((select user_id from public.event_participants where id = p_target and event_id = e.id), e.host_id);
  insert into public.reports (reporter_id,event_id,target_id,reason,detail) values (auth.uid(), e.id, tgt, p_reason, left(p_detail,500));
  if p_block and tgt <> auth.uid() then insert into public.user_blocks values (auth.uid(), tgt) on conflict do nothing; end if;
end $$;

-- ── 읽기 ──────────────────────────────────────────────────────────────────────────────
create or replace function private.event_json(e public.events) returns jsonb language sql stable security definer set search_path = '' as $$
  select to_jsonb(e) - 'host_id' || jsonb_build_object('host', (select jsonb_build_object('nickname', nickname, 'avatar', avatar, 'attended', attended_count, 'noshow', noshow_count, 'verified', verified_at is not null) from public.profiles where id = e.host_id),
    'reveal_at', private.reveal_time(e)) $$;

create or replace function public.get_invite(p_slug text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare e public.events; me public.event_participants; host boolean; mem boolean; o jsonb;
begin
  select * into e from public.events where slug = p_slug; if e.id is null then return null; end if;
  host := e.host_id is not distinct from auth.uid() and auth.uid() is not null;
  if auth.uid() is not null then me := private.me_in(e.id); end if; mem := host or coalesce(me.rsvp_status = 'going', false);
  o := jsonb_build_object('event', private.event_json(e), 'is_host', host, 'now', now(),
    'me', case when me.id is not null then jsonb_build_object('id', me.id, 'status', me.rsvp_status, 'team', me.assigned_team, 'seat', me.seat, 'name', me.guest_name, 'attended', me.is_attended, 'answers', me.custom_answers) end,
    'location_detail', case when mem then (select location_detail from public.event_private where event_id = e.id) end,
    'has_detail', exists (select 1 from public.event_private where event_id = e.id and location_detail is not null),
    'checkin_code', case when host then (select checkin_code from public.event_private where event_id = e.id) end,
    'participants', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.guest_name, 'avatar', p.avatar, 'status', p.rsvp_status, 'team', p.assigned_team, 'seat', p.seat, 'attended', case when mem then p.is_attended end,
        'is_host', p.user_id is not distinct from e.host_id, 'guest', coalesce(u.is_guest, true), 'good', coalesce(u.attended_count,0), 'bad', coalesce(u.noshow_count,0), 'answers', case when mem then p.custom_answers end) order by (p.user_id is not distinct from e.host_id) desc, p.created_at)
      from public.event_participants p left join public.profiles u on u.id = p.user_id where p.event_id = e.id and (p.rsvp_status in ('going','maybe') or (host and p.rsvp_status in ('pending','waitlist')) or p.id = me.id)), '[]'::jsonb),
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

create or replace function public.get_feed(p_region text default null, p_template text default null) returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(private.event_json(e) order by e.starts_at), '[]'::jsonb) from (
    select * from public.events e where visibility = 'open' and status in ('open','closed') and starts_at > now() - interval '30 minutes' and (p_region is null or region_tag = p_region or starts_with(region_tag, p_region || ' ')) and (p_template is null or template_type = p_template)
      and not exists (select 1 from public.user_blocks b where auth.uid() is not null and ((b.blocker_id = auth.uid() and b.blocked_id = e.host_id) or (b.blocker_id = e.host_id and b.blocked_id = auth.uid()))) order by starts_at limit 60) e $$;

create or replace function public.my_events() returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(private.event_json(e) || jsonb_build_object('my', jsonb_build_object('id', p.id, 'status', p.rsvp_status, 'team', p.assigned_team, 'seat', p.seat, 'name', p.guest_name, 'attended', p.is_attended, 'is_host', e.host_id = auth.uid(),
      'pending', case when e.host_id = auth.uid() then (select count(*) from public.event_participants w where w.event_id = e.id and w.rsvp_status = 'pending') else 0 end,
      'owe', (select coalesce(sum(s.amount_due),0) from public.settlement_shares s where s.participant_id = p.id and s.payment_status = 'unpaid'))) order by e.starts_at), '[]'::jsonb)
  from public.event_participants p join public.events e on e.id = p.event_id where p.user_id = auth.uid() and p.rsvp_status in ('going','maybe','pending','waitlist') and e.starts_at > now() - interval '180 days' $$;

-- 카톡 미리보기용 최소 정보
create or replace function public.get_og(p_slug text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('title', title, 'template', template_type, 'starts_at', starts_at, 'place', location_name, 'to', meta_json->>'destination', 'going', going_count, 'max', max_participants, 'fare', meta_json->>'fare', 'status', status, 'v', extract(epoch from updated_at)::bigint) from public.events where slug = p_slug $$;

create or replace function public.set_profile(p jsonb) returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'need_login'; end if;
  update public.profiles set nickname = case when p ? 'nickname' then left(trim(p->>'nickname'),16) else nickname end, avatar = case when p ? 'avatar' then p->>'avatar' else avatar end where id = auth.uid();
  -- 이미 참석한 모임에 보이는 얼굴도 같이 바꾼다
  if p ? 'avatar' then update public.event_participants set avatar = p->>'avatar' where user_id = auth.uid() and avatar is distinct from p->>'avatar'; end if;
  insert into public.profile_private (id) values (auth.uid()) on conflict do nothing;
  -- 성별은 한 번 정하면 못 바꾼다 (여성 전용 팟 보호). 바꾸려면 고객센터/본인인증
  update public.profile_private set gender = coalesce(gender, p->>'gender'), birth_year = coalesce(birth_year, (p->>'birth_year')::smallint),
    bank_info = case when p ? 'bank_info' then nullif(p->>'bank_info','') else bank_info end, toss_link = case when p ? 'toss_link' then nullif(p->>'toss_link','') else toss_link end,
    kakaopay_link = case when p ? 'kakaopay_link' then nullif(p->>'kakaopay_link','') else kakaopay_link end, updated_at = now() where id = auth.uid();
end $$;
create or replace function public.read_notifications() returns void language sql security definer set search_path = '' as $$ update public.notifications set read_at = now() where user_id = auth.uid() and read_at is null $$;
create or replace function public.save_push(p_endpoint text, p_p256dh text, p_auth text) returns void language plpgsql security definer set search_path = '' as $$
begin if auth.uid() is null then raise exception 'need_login'; end if;
  insert into public.push_subscriptions (user_id,endpoint,p256dh,auth) values (auth.uid(),p_endpoint,p_p256dh,p_auth) on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth; end $$;

-- 실행 권한: 기본 전부 막고 필요한 것만
revoke all on all functions in schema private from public, anon, authenticated;
grant execute on function private.is_guest(), private.is_host(uuid), private.is_member(uuid) to anon, authenticated;
do $$ declare f text; begin
  for f in select format('public.%I(%s)', p.proname, pg_get_function_identity_arguments(p.oid)) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public'
    and p.proname in ('create_event','update_event','join_event','claim_seat','host_action','shuffle_teams','check_in','add_post','delete_post','poke','vote','add_poll','save_round','delete_round','claim_paid','confirm_paid','make_safety_link','report_event','my_events','set_profile','read_notifications','save_push') loop
    execute 'revoke all on function ' || f || ' from public, anon'; execute 'grant execute on function ' || f || ' to authenticated';
  end loop;
  for f in select format('public.%I(%s)', p.proname, pg_get_function_identity_arguments(p.oid)) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname in ('get_invite','get_feed','get_og','get_safety_link') loop
    execute 'revoke all on function ' || f || ' from public'; execute 'grant execute on function ' || f || ' to anon, authenticated';
  end loop;
end $$;
