-- GAK 0003 : 사진 저장소
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('covers', 'covers', true, 5242880, array['image/jpeg','image/png','image/webp','image/gif']),   -- 직접 올린 커버 짤
  ('og',     'og',     true, 1048576, array['image/jpeg','image/png']),                             -- 카톡 카드 이미지
  ('film',   'film',   false, 5242880, array['image/jpeg'])                                         -- 필름카메라 (현상 전엔 아무도 못 봄)
on conflict (id) do nothing;

create or replace function private.can_see_photo(p_name text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.event_posts p where p.image_path = p_name and p.post_type = 'photo' and (p.reveal_at is null or p.reveal_at <= now()) and private.is_member(p.event_id)) $$;
create or replace function private.can_shoot(p_name text) returns boolean language plpgsql stable security definer set search_path = '' as $$
begin return exists (select 1 from public.event_participants p where p.event_id = split_part(p_name,'/',1)::uuid and p.user_id = auth.uid() and p.rsvp_status = 'going'); exception when others then return false; end $$;
create or replace function private.owns_og(p_name text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.events e where e.slug = split_part(p_name,'/',1) and e.host_id = auth.uid()) $$;
revoke all on function private.can_see_photo(text), private.can_shoot(text), private.owns_og(text) from public;
grant execute on function private.can_see_photo(text), private.can_shoot(text), private.owns_og(text) to anon, authenticated;

create policy "gak 커버 올리기: 내 폴더만" on storage.objects for insert to authenticated with check (bucket_id = 'covers' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "gak 카드 올리기: 호스트만" on storage.objects for insert to authenticated with check (bucket_id = 'og' and private.owns_og(name));
create policy "gak 카드 바꾸기: 호스트만" on storage.objects for update to authenticated using (bucket_id = 'og' and private.owns_og(name));
create policy "gak 카드 조회: 호스트만" on storage.objects for select to authenticated using (bucket_id = 'og' and private.owns_og(name));
create policy "gak 필름 찍기: 참석자만" on storage.objects for insert to authenticated with check (bucket_id = 'film' and private.can_shoot(name));
create policy "gak 필름 보기: 현상된 뒤 참석자만" on storage.objects for select to authenticated using (bucket_id = 'film' and private.can_see_photo(name));

-- 내 알림은 앱이 열려 있으면 바로 뜬다 (RLS로 본인 것만 전달)
do $$ begin if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then alter publication supabase_realtime add table public.notifications; end if; exception when duplicate_object then null; end $$;
