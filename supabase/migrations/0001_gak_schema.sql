-- GAK 0001 : 테이블, 권한(RLS), 공통 함수
-- 원칙: 읽기/쓰기는 거의 다 RPC(0002)로만. 테이블 직접 접근은 최소한만 연다.
create extension if not exists pgcrypto with schema extensions;
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated;

-- 1. 프로필 (누구나 보는 정보) ------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nickname text not null default '각쟁이' check (char_length(nickname) between 1 and 16),
  avatar text not null default 'gamza' check (char_length(avatar) <= 400),
  attended_count int not null default 0 check (attended_count >= 0),
  noshow_count int not null default 0 check (noshow_count >= 0),
  is_guest boolean not null default true,
  verified_at timestamptz,                       -- 2단계: PASS 본인인증 시각
  created_at timestamptz not null default now()
);
-- 성별·출생연도·계좌는 본인만 볼 수 있게 분리
create table public.profile_private (
  id uuid primary key references public.profiles(id) on delete cascade,
  gender text check (gender in ('M','F')),
  birth_year smallint check (birth_year between 1930 and 2020),
  bank_info text check (char_length(bank_info) <= 80),
  toss_link text check (toss_link ~ '^https://'),
  kakaopay_link text check (kakaopay_link ~ '^https://'),
  updated_at timestamptz not null default now()
);

-- 2. 모임 / 초대장 --------------------------------------------------------------
create or replace function private.new_slug() returns text language plpgsql volatile set search_path = '' as $$
declare a constant text := 'abcdefghjkmnpqrstuvwxyz23456789'; b bytea := extensions.gen_random_bytes(8); s text := '';
begin
  for i in 0..7 loop s := s || substr(a, (get_byte(b, i) % 31) + 1, 1); end loop;
  return s;
end $$;

create table public.events (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null default private.new_slug(),
  host_id uuid not null references public.profiles(id) on delete cascade,
  template_type text not null check (template_type in ('taxi','openrun','game','sports','fan','split','party')),
  theme_preset text not null default 'glow' check (theme_preset in ('glow','y2k','receipt','brutal','film')),
  effect text not null default 'sparkle' check (char_length(effect) <= 20),
  opening text not null default 'tear' check (opening in ('tear','scratch','peel','none')),
  cover jsonb not null default '{}'::jsonb,      -- {"kind":"board","r":1.25,"bg":{...},"it":[사진, 글자, 스티커, 낙서...]} | {"kind":"poster","id":"payday"} | {"kind":"image","url":"https://..."}
  stickers jsonb not null default '[]'::jsonb,
  visibility text not null default 'private' check (visibility in ('private','open')),
  title text not null check (char_length(title) between 1 and 60),
  description text check (char_length(description) <= 1000),
  starts_at timestamptz not null,
  ends_at timestamptz,
  location_name text not null check (char_length(location_name) between 1 and 60),
  region_tag text check (char_length(region_tag) <= 20),
  max_participants int not null default 4 check (max_participants between 2 and 200),
  going_count int not null default 0,
  approval_required boolean not null default false,
  gender_filter text not null default 'all' check (gender_filter in ('all','female_only','male_only')),
  age_min smallint, age_max smallint,
  -- taxi {"destination","fare","car":"mid|large","seats":[]}  game/sports {"teams":[{"name","ratio"}],"dress","level","fee"}
  meta_json jsonb not null default '{}'::jsonb,
  status text not null default 'open' check (status in ('open','closed','completed','canceled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index idx_events_open_feed on public.events (starts_at) where visibility = 'open' and status in ('open','closed');
create index idx_events_region_template on public.events (region_tag, template_type);
create index idx_events_host on public.events (host_id);

-- 정확한 장소와 체크인 코드는 참석자/호스트에게만
create table public.event_private (
  event_id uuid primary key references public.events(id) on delete cascade,
  location_detail text check (char_length(location_detail) <= 200),
  checkin_code text not null default lpad((floor(random() * 10000))::int::text, 4, '0')
);

-- 3. 참석자 / 티켓 ----------------------------------------------------------------
create table public.event_participants (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete set null,
  guest_name text not null check (char_length(guest_name) between 1 and 16),
  avatar text not null default 'gamza',
  rsvp_status text not null default 'going' check (rsvp_status in ('going','maybe','declined','pending','waitlist','canceled')),
  assigned_team text, seat text,
  custom_answers jsonb not null default '{}'::jsonb,
  is_attended boolean,                            -- NULL 미체크 / TRUE 출석 / FALSE 노쇼
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index idx_unique_member_event on public.event_participants (event_id, user_id) where user_id is not null;
create index idx_participants_event on public.event_participants (event_id, rsvp_status, created_at);
create index idx_participants_user on public.event_participants (user_id);

create table public.guest_pins (                  -- 비회원 4자리 PIN (해시만 저장, API로는 절대 안 보임)
  participant_id uuid primary key references public.event_participants(id) on delete cascade,
  pin_hash text not null, fail_count int not null default 0, locked_until timestamptz
);

-- 4. 투표 ----------------------------------------------------------------------------
create table public.event_polls (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  question text not null check (char_length(question) between 1 and 60),
  options jsonb not null check (jsonb_typeof(options) = 'array'),
  sort int not null default 0
);
create index idx_polls_event on public.event_polls (event_id);
create table public.event_poll_votes (
  poll_id uuid not null references public.event_polls(id) on delete cascade,
  participant_id uuid not null references public.event_participants(id) on delete cascade,
  option_idx smallint not null, created_at timestamptz not null default now(),
  primary key (poll_id, participant_id)
);
create index idx_votes_participant on public.event_poll_votes (participant_id);

-- 5. 공지 / 톡 / 필름 사진 -------------------------------------------------------------
create table public.event_posts (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  participant_id uuid references public.event_participants(id) on delete set null,
  author_id uuid references public.profiles(id) on delete set null,
  author_name text not null,
  post_type text not null check (post_type in ('notice','comment','photo')),
  content text check (char_length(content) <= 500),
  image_path text,                                -- storage 'film' 버킷 경로
  reveal_at timestamptz,                          -- 현상 시각 (NULL이면 바로 공개)
  created_at timestamptz not null default now()
);
create index idx_posts_event_created on public.event_posts (event_id, created_at desc);
create index idx_posts_image on public.event_posts (image_path) where image_path is not null;
create index idx_posts_participant on public.event_posts (participant_id);
create index idx_posts_author on public.event_posts (author_id);

create table public.event_pokes (
  id bigint generated always as identity primary key,
  event_id uuid not null references public.events(id) on delete cascade,
  from_participant uuid not null references public.event_participants(id) on delete cascade,
  to_participant uuid not null references public.event_participants(id) on delete cascade,
  message text not null check (char_length(message) <= 20),
  created_at timestamptz not null default now()
);
create index idx_pokes_from on public.event_pokes (from_participant, created_at desc);
create index idx_pokes_event on public.event_pokes (event_id);
create index idx_pokes_to on public.event_pokes (to_participant);

-- 6. 1/N 정산 (돈은 앱을 거치지 않는다: 계산 + 계좌/링크 안내만) --------------------------
create table public.settlement_rounds (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  payer_id uuid references public.event_participants(id) on delete set null,
  title text not null check (char_length(title) between 1 and 40),
  total_amount int not null check (total_amount between 0 and 100000000),
  split_mode text not null default 'equal' check (split_mode in ('equal','drink','custom')),
  bank_info text, toss_link text check (toss_link ~ '^https://'), kakaopay_link text check (kakaopay_link ~ '^https://'),
  created_at timestamptz not null default now()
);
create index idx_rounds_event on public.settlement_rounds (event_id);
create index idx_rounds_payer on public.settlement_rounds (payer_id);
create table public.settlement_shares (
  id uuid primary key default gen_random_uuid(),
  round_id uuid not null references public.settlement_rounds(id) on delete cascade,
  participant_id uuid not null references public.event_participants(id) on delete cascade,
  amount_due int not null check (amount_due >= 0),
  payment_status text not null default 'unpaid' check (payment_status in ('unpaid','sent_claim','confirmed')),
  updated_at timestamptz not null default now(),
  unique (round_id, participant_id)
);
create index idx_shares_participant on public.settlement_shares (participant_id);

-- 7. 안심 링크 / 알림 / 푸시 / 신고 / 차단 ------------------------------------------------
create table public.safety_links (
  id uuid primary key default gen_random_uuid(),
  token text unique not null default private.new_slug() || private.new_slug(),
  event_id uuid not null references public.events(id) on delete cascade,
  participant_id uuid not null references public.event_participants(id) on delete cascade,
  car_number text check (char_length(car_number) <= 20),
  status text not null default 'riding' check (status in ('riding','arrived')),
  departed_at timestamptz not null default now(), arrived_at timestamptz,
  expires_at timestamptz not null default now() + interval '12 hours',
  unique (event_id, participant_id)
);
create index idx_safety_participant on public.safety_links (participant_id);
create table public.notifications (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  event_id uuid references public.events(id) on delete cascade,
  kind text not null, title text not null, body text,
  read_at timestamptz, created_at timestamptz not null default now()
);
create index idx_noti_user on public.notifications (user_id, created_at desc);
create index idx_noti_event on public.notifications (event_id);
create table public.push_subscriptions (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  endpoint text unique not null, p256dh text not null, auth text not null,
  created_at timestamptz not null default now()
);
create index idx_push_user on public.push_subscriptions (user_id);
create table public.reports (
  id bigint generated always as identity primary key,
  reporter_id uuid references public.profiles(id) on delete set null,
  event_id uuid references public.events(id) on delete set null,
  target_id uuid references public.profiles(id) on delete set null,
  reason text not null check (reason in ('scam','harassment','fake','noshow_dispute','etc')),
  detail text check (char_length(detail) <= 500),
  created_at timestamptz not null default now()
);
create index idx_reports_event on public.reports (event_id);
create index idx_reports_reporter on public.reports (reporter_id);
create index idx_reports_target on public.reports (target_id);
create table public.user_blocks (
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(), primary key (blocker_id, blocked_id)
);
create index idx_blocks_blocked on public.user_blocks (blocked_id);

-- 8. 판별 함수 ---------------------------------------------------------------------------
create or replace function private.is_guest() returns boolean language sql stable set search_path = '' as
$$ select coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) $$;
create or replace function private.is_host(p_event uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.events where id = p_event and host_id = (select auth.uid())) $$;
create or replace function private.is_member(p_event uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.events where id = p_event and host_id = (select auth.uid()))
       or exists (select 1 from public.event_participants where event_id = p_event and user_id = (select auth.uid()) and rsvp_status = 'going') $$;
revoke all on all functions in schema private from public;
grant execute on function private.is_guest(), private.is_host(uuid), private.is_member(uuid) to anon, authenticated;

-- 9. RLS : 전부 켜고, 꼭 필요한 읽기만 연다 ---------------------------------------------------
do $$ declare t text; begin
  foreach t in array array['profiles','profile_private','events','event_private','event_participants','guest_pins','event_polls','event_poll_votes','event_posts','event_pokes','settlement_rounds','settlement_shares','safety_links','notifications','push_subscriptions','reports','user_blocks'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from anon, authenticated', t);
  end loop;
end $$;

grant select on public.profiles to anon, authenticated;
create policy "프로필은 누구나 읽기" on public.profiles for select to anon, authenticated using (true);
grant select on public.profile_private to authenticated;
create policy "내 비공개 정보만 읽기" on public.profile_private for select to authenticated using (id = (select auth.uid()));
-- 비공개 초대장은 목록 조회에 절대 안 나온다. 링크(slug)로만 get_invite()가 열어준다.
grant select on public.events to anon, authenticated;
create policy "오픈 팟과 내 모임만 읽기" on public.events for select to anon, authenticated
  using (visibility = 'open' or host_id = (select auth.uid()) or private.is_member(id));
grant select on public.notifications to authenticated;
create policy "내 알림만 읽기" on public.notifications for select to authenticated using (user_id = (select auth.uid()));
grant select, delete on public.push_subscriptions to authenticated;
create policy "내 푸시만 읽기" on public.push_subscriptions for select to authenticated using (user_id = (select auth.uid()));
create policy "내 푸시만 삭제" on public.push_subscriptions for delete to authenticated using (user_id = (select auth.uid()));
grant select, delete on public.user_blocks to authenticated;
create policy "내 차단만 읽기" on public.user_blocks for select to authenticated using (blocker_id = (select auth.uid()));
create policy "내 차단만 해제" on public.user_blocks for delete to authenticated using (blocker_id = (select auth.uid()));

-- 10. 가입하면 프로필 자동 생성 --------------------------------------------------------------
create or replace function private.handle_user() returns trigger language plpgsql security definer set search_path = '' as $$
declare m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb); c text[] := array['gamza','cat','raccoon','duck','sheep','pigeon','chick','capy','tofu','gimbap','fire','snail'];
begin
  if tg_op = 'INSERT' then
    insert into public.profiles (id, nickname, avatar, is_guest)
    values (new.id, coalesce(nullif(left(trim(coalesce(m->>'name', m->>'nickname', m->>'preferred_username', '')), 16), ''), '각쟁이'),
            c[1 + floor(random() * array_length(c, 1))::int], coalesce(new.is_anonymous, false))
    on conflict (id) do nothing;
    insert into public.profile_private (id) values (new.id) on conflict (id) do nothing;
  elsif old.is_anonymous is distinct from new.is_anonymous then
    update public.profiles set is_guest = coalesce(new.is_anonymous, false),
      nickname = case when nickname = '각쟁이' then coalesce(nullif(left(trim(coalesce(m->>'name', '')), 16), ''), nickname) else nickname end where id = new.id;
  end if;
  return new;
end $$;
create trigger gak_on_auth_user_created after insert on auth.users for each row execute function private.handle_user();
create trigger gak_on_auth_user_updated after update of is_anonymous on auth.users for each row execute function private.handle_user();
