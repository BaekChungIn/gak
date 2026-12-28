// 시작점: 폰트 → 저장소 → 화면 전환
import { CFG } from '../config.js';
import { $, set, html, raw, I, node, sheet, closeSheet, popOver, toast, fmt, until, reduced } from './util.js';
import { initStore, store, isDemo } from './store/index.js';
import { fontsReset } from './art/engine.js';
import { palVars, av } from './ui.js';

// 웹폰트는 화면을 막지 않고 뒤에서 받는다
[['https://cdnjs.cloudflare.com/ajax/libs/pretendard/1.3.9/variable/pretendardvariable-dynamic-subset.min.css'], ['https://cdn.jsdelivr.net/npm/galmuri@2.40.3/dist/galmuri.css']].forEach(([h]) => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = h; l.onload = fontsReset; document.head.append(l); });

// 주소: 배포판은 /e/슬러그, 데모와 깃허브 페이지는 #e-슬러그
const HASH = !CFG.supabaseUrl || CFG.hash || /\.github\.io$/.test(location.hostname); const SUB = ['settle', 'film', 'way', 'memory'];
function parse() {
  const p = HASH ? location.hash.slice(1).split('-') : location.pathname.split('/').filter(Boolean);
  if (p[0] === 'e' && p[1]) return { name: SUB.includes(p[2]) ? p[2] : 'invite', slug: p[1] }; if (p[0] === 's' && p[1]) return { name: 'safe', token: p[1] }; if (p[0] === 'talk') return { name: 'talk', ...(p[1] === 'n' ? { slug: p[2] } : { id: p.slice(1).join('-') || null }) }; if (p[0] === 'n' && p[1]) return { name: 'n1', code: p[1] };
  return { name: ['create', 'my', 'n1', 'mem', 'find', 'post'].includes(p[0]) ? p[0] : 'home' };
}
export const urlOf = path => { const base = CFG.siteUrl || (HASH ? location.origin + location.pathname : location.origin); return HASH ? base + '#' + path.split('/').filter(Boolean).join('-') : base.replace(/\/$/, '') + path; };
let clean = null, cur = null, busy = 0, at = 0, here = location.href; const SC = {}; try { history.scrollRestoration = 'manual'; } catch {}
export function go(path, { replace, cover } = {}) { closeSheet(); const u = HASH ? '#' + (path.split('/').filter(Boolean).join('-') || 'home') : path; if (cover) go.cover = cover; SC[at] = scrollY; at = (history.state?.n || 0) + (replace ? 0 : 1); SC[at] = 0; history[replace ? 'replaceState' : 'pushState']({ n: at }, '', u); return render(); }
export function back(fallback = '/') { closeSheet(); if (history.state?.n > 0) history.back(); else go(fallback, { replace: true }); }
addEventListener('popstate', () => { if ((history.state?.n ?? 1e9) < at && popOver()) return history.pushState({ n: at }, '', here); // 뒤로가기: 위에 뜬 화면이 있으면 그것만 닫고 제자리
  closeSheet(); SC[at] = scrollY; if (history.state) at = history.state.n || 0; else { at++; SC[at] = 0; history.replaceState({ n: at }, ''); } render(); });
addEventListener('hashchange', () => { const r = parse(); if (JSON.stringify(r) !== JSON.stringify(cur)) render(); });
const load = { home: () => import('./screens/home.js'), create: () => import('./screens/create.js'), my: () => import('./screens/my.js'), invite: () => import('./screens/invite.js'), settle: () => import('./screens/settle.js'), film: () => import('./screens/film.js'), way: () => import('./screens/way.js'), memory: () => import('./screens/memory.js'), mem: () => import('./screens/album.js'), find: () => import('./screens/find.js'), post: () => import('./screens/post.js'), talk: () => import('./screens/talk.js'), safe: () => import('./screens/safe.js'), n1: () => import('./screens/nbang.js') };
async function render() {
  const id = ++busy, r = parse(), src = go.cover; go.cover = null; let mod, data;
  try { mod = await load[r.name](); data = await mod.load?.(r); } catch (e) { console.error(e); data = null; toast('연결이 불안해요. 다시 열어주세요'); if (!mod) return; }
  if (id !== busy) return; const app = $('#app');
  const swap = () => { popOver(true); try { clean?.(); } catch {} clean = null; cur = r; app.replaceChildren(); app.className = ''; app.removeAttribute('style'); document.body.style.backgroundColor = ''; const y = SC[at] || 0; scrollTo(0, 0); clean = mod.mount(app, r, data) || null; here = location.href; if (y) scrollTo(0, y); $('#dock').classList.toggle('off', !['home', 'my', 'mem', 'find'].includes(r.name)); if (['home', 'my', 'mem', 'find'].includes(r.name)) dock(r.name); };
  if (document.startViewTransition && !reduced() && document.visibilityState === 'visible') { if (src) src.style.viewTransitionName = 'cover'; const t = document.startViewTransition(swap); t.finished.finally(() => { if (src) src.style.viewTransitionName = ''; }); t.ready.catch(() => {}); await t.updateCallbackDone.catch(e => console.error(e)); } else swap();
}
// 하단: 다음 약속 한 줄 + 탭
export async function dock(name = cur?.name) {
  const el = $('#dock'), T = await store.tickets().catch(() => []), next = T.filter(e => ['going', 'pending'].includes(e.my.status) && !['canceled', 'completed'].includes(e.status) && +new Date(e.ends_at || +new Date(e.starts_at) + 6 * 36e5) > Date.now())[0]; 
  set(el, html`${next ? html`<button class="mini" data-go="${next.slug}" style="${palVars(next.cover)}" aria-label="다음 약속 ${next.title}"><span class="tk"><small class="cut">${fmt.near(next.starts_at)} ${fmt.time(next.starts_at)}</small><strong class="cut">${next.title}</strong></span><span class="st"><b>${until(next)}</b><i></i></span></button>` : ''}
  <div class="tabs"><button data-tab="/" ${raw(name === 'home' ? 'aria-current="page"' : '')}>${raw(I.home)}홈</button><button data-tab="/find" ${raw(name === 'find' ? 'aria-current="page"' : '')}>${raw(I.find)}팟 찾기</button><button data-tab="/n1">${raw(I.won)}N/1</button><button data-tab="/mem" ${raw(name === 'mem' ? 'aria-current="page"' : '')}>${raw(I.img)}추억</button><button data-tab="/my" ${raw(name === 'my' ? 'aria-current="page"' : '')}>${raw(I.ticket)}티켓북</button><button class="make" data-tab="/create" aria-label="각 잡기"><i>${raw(I.plus)}</i></button></div>`);
  el.onclick = e => { const t = e.target.closest('[data-tab]'), m = e.target.closest('[data-go]'); if (t) go(t.dataset.tab); if (m) go('/e/' + m.dataset.go); };
}
// 알림
export async function openNotis() {
  const L = await store.notis(); const icon = { pending: 'duck', going: 'gamza', settle: 'soju', film: 'cat', poke: 'fire', approved: 'gamza', notice: 'mic', paid: 'gamza', promoted: 'tofu', changed: 'snail', canceled: 'snail', memory: 'cat', photos: 'cat', letter: 'gamza', chat: 'duck', liked: 'cat', closing: 'fire' };
  const s = sheet({ title: '알림', body: L.length ? html`<ul class="ppl">${L.map(n => html`<li><button class="row grow" data-n="${n.kind === 'chat' ? '/talk' : n.slug ? '/e/' + n.slug + (n.kind === 'soon' ? '/way' : ['memory', 'photos', 'letter'].includes(n.kind) ? '/memory' : '') : ''}" style="text-align:left;min-height:52px">${av(icon[n.kind] || 'gamza')}<span class="grow"><strong>${n.title}</strong><small>${n.body || ''}</small></span><small class="sub" style="flex:none">${fmt.ago(n.created_at)}</small></button></li>`)}</ul>` : html`<div class="empty"><h3>아직 조용해요</h3><p>참석, 정산, 콕 찌르기 소식이 여기 모여요.</p></div>` });
  s.body.onclick = e => { const b = e.target.closest('[data-n]'); if (b?.dataset.n) { s.close(); go(b.dataset.n); } }; store.readNotis(); $('.dot')?.remove();
}
(async () => {
  const t0 = performance.now();
  try { await initStore(); } catch (e) { console.error(e); toast('서버에 연결하지 못했어요'); }
  if (HASH && !location.hash) { let to = '#home'; try { const b = JSON.parse(localStorage.getItem('gak:login-back')); if (store?.me() && b && Date.now() - b.t < 9e5 && b.h) to = b.h; localStorage.removeItem('gak:login-back'); } catch {} history.replaceState({ n: 0 }, '', location.pathname + to); } else history.replaceState({ n: 0 }, '', location.href);
  await render(); if (store) store.onNoti(n => { toast(n.title, n.kind === 'film' ? 'cat' : 'gamza'); });
  const seen = (() => { try { const v = sessionStorage.getItem('gak:i'); sessionStorage.setItem('gak:i', '1'); return v; } catch { return null; } })(); setTimeout(() => { $('#intro')?.classList.add('off'); setTimeout(() => $('#intro')?.remove(), 500); }, seen || parse().name !== 'home' ? 0 : Math.max(0, 1250 - (performance.now() - t0)));
  if (store?.me()?.fresh) import('./auth.js').then(m => m.askName()).then(n => { if (n && cur) render(); });
  if (!isDemo() && 'serviceWorker' in navigator) navigator.serviceWorker.register(HASH ? 'sw.js' : '/sw.js').catch(() => {});
})();
