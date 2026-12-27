-- 시간 맞춰 가는 알림: 필름 현상(다음 날 아침 9시), 모임 2시간 전. 5분마다 돈다.
create or replace function private.tick() returns void language plpgsql security definer set search_path = '' as $$
begin
  insert into public.notifications (user_id, event_id, kind, title, body)
  select p.user_id, e.id, 'film', '필름이 현상됐어요', e.title || ', 사진 ' || c.n || '장'
  from public.events e
  cross join lateral (select count(*) as n from public.event_posts q where q.event_id = e.id and q.post_type = 'photo') c
  join public.event_participants p on p.event_id = e.id and p.rsvp_status = 'going' and p.user_id is not null
  where e.starts_at between now() - interval '3 days' and now() and e.status <> 'canceled' and c.n > 0
    and private.reveal_time(e) between now() - interval '6 hours' and now()
    and not exists (select 1 from public.notifications n where n.event_id = e.id and n.user_id = p.user_id and n.kind = 'film');

  insert into public.notifications (user_id, event_id, kind, title, body)
  select p.user_id, e.id, 'soon', '곧 만나요! 각 잡고 출발', e.title || ', ' || to_char(e.starts_at at time zone 'Asia/Seoul', 'HH24:MI') || ' ' || e.location_name
  from public.events e join public.event_participants p on p.event_id = e.id and p.rsvp_status = 'going' and p.user_id is not null
  where e.starts_at between now() + interval '30 minutes' and now() + interval '2 hours' and e.status in ('open', 'closed') and e.created_at < now() - interval '1 hour'
    and not exists (select 1 from public.notifications n where n.event_id = e.id and n.user_id = p.user_id and n.kind = 'soon');

  delete from public.safety_links where expires_at < now() - interval '1 day';
  delete from public.notifications where created_at < now() - interval '60 days';
end $$;
revoke all on function private.tick() from public;

-- 푸시 보내는 Edge Function(service_role)이 읽을 것만 연다
grant select on public.events to service_role;
grant select, delete on public.push_subscriptions to service_role;

do $$ begin
  create extension if not exists pg_cron;
  perform cron.schedule('gak-tick', '*/5 * * * *', 'select private.tick()');
exception when others then raise notice 'pg_cron을 켤 수 없어 시간 알림은 건너뜀: %', sqlerrm; end $$;
