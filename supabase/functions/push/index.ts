// 알림이 한 줄 생길 때마다 그 사람 기기로 웹 푸시를 보낸다.
// Database > Webhooks 에서 notifications INSERT → 이 함수, 헤더 x-gak-secret 을 PUSH_SECRET 과 같게.
import webpush from 'npm:web-push@3.6.7';
import { createClient } from 'npm:@supabase/supabase-js@2';

const env = (k: string) => Deno.env.get(k) ?? '';
const secret = env('SUPABASE_SECRET_KEYS') ? JSON.parse(env('SUPABASE_SECRET_KEYS')).default : env('SUPABASE_SERVICE_ROLE_KEY');
const db = createClient(env('SUPABASE_URL'), secret, { auth: { persistSession: false } });
webpush.setVapidDetails(env('VAPID_SUBJECT') || 'mailto:hello@example.com', env('VAPID_PUBLIC_KEY'), env('VAPID_PRIVATE_KEY'));

Deno.serve(async (req) => {
  if (!env('PUSH_SECRET') || req.headers.get('x-gak-secret') !== env('PUSH_SECRET')) return new Response('unauthorized', { status: 401 });
  const { record } = await req.json();
  if (!record?.user_id) return new Response('skip');
  const { data: subs } = await db.from('push_subscriptions').select('id,endpoint,p256dh,auth').eq('user_id', record.user_id);
  if (!subs?.length) return new Response('no device');
  const { data: ev } = record.event_id ? await db.from('events').select('slug').eq('id', record.event_id).maybeSingle() : { data: null };
  const sub = ({ settle: '/settle', paid: '/settle', film: '/film' } as Record<string, string>)[record.kind] ?? '';
  const body = JSON.stringify({ title: record.title, body: record.body ?? '', url: ev ? `/e/${ev.slug}${sub}` : '/', tag: `${record.kind}-${record.event_id}` });
  await Promise.all(subs.map(async (s) => {
    try { await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, body, { TTL: 43200 }); }
    catch (e) { if ([404, 410].includes((e as { statusCode?: number }).statusCode ?? 0)) await db.from('push_subscriptions').delete().eq('id', s.id); }
  }));
  return new Response('ok');
});
