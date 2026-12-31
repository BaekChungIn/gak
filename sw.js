// 오프라인에서도 열리고, 푸시 알림을 받는다
const V = 'gak-30', B = new URL('./', location.href).pathname, SHELL = ['', 'config.js', 'css/app.css', 'css/invite.css', 'css/more.css', 'css/studio.css', 'css/memory.css', 'css/find.css', 'css/day.css', 'css/set.css', 'css/board.css', 'js/main.js'].map(p => B + p); // B: 앱이 놓인 폴더
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(SHELL.map(p => new Request(p, { cache: 'reload' })))).catch(() => {}).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => ![V, 'gak-tools', 'gak-media'].includes(x)).map(x => caches.delete(x)))).then(() => self.clients.claim())));
const keep = (q, r) => { if (r.ok && r.type === 'basic') { const c = r.clone(); caches.open(V).then(x => x.put(q, c)); } return r; };
self.addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url); if (q.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/') || !u.pathname.startsWith(B)) return; const p = u.pathname.slice(B.length);
  if (q.mode === 'navigate') return e.respondWith(fetch(q).catch(() => caches.match(B)));
  if (/^(art|icons)\//.test(p)) return e.respondWith(caches.match(q).then(r => r || fetch(q).then(n => keep(q, n))));
  if (/^(js|css)\/|^config\.js$/.test(p)) e.respondWith(fetch(q, { cache: 'no-cache' }).then(n => keep(q, n)).catch(() => caches.match(q))); // 고친 파일이 바로 보이게 매번 새 버전인지 묻는다
});
self.addEventListener('push', e => { let d = {}; try { d = e.data.json(); } catch {} e.waitUntil(self.registration.showNotification(d.title || 'GAK', { body: d.body || '', icon: B + 'icons/icon-192.png', badge: B + 'icons/badge.png', tag: d.tag, data: d.url || B })); });
self.addEventListener('notificationclick', e => { e.notification.close(); const url = new URL(e.notification.data || B, location.origin).href; e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(L => { const w = L[0]; return w ? w.focus().then(x => x.navigate(url)).catch(() => clients.openWindow(url)) : clients.openWindow(url); })); });
