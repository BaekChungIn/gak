// 시작점: 폰트 → 저장소 → 화면 전환
import { CFG } from '../config.js';
import { $, $$, set, html, raw, I, TI, node, sheet, closeSheet, popOver, toast, fmt, until, reduced, buzz } from './util.js';
import { initStore, store, isDemo, why } from './store/index.js';
import { fontsReset, APPLE } from './art/engine.js';
import { showCover, av } from './ui.js';
import { isDay, headOf } from './day.js';

// 애플 기기는 기기에 든 애플 글씨체를 그대로 쓴다. 나머지는 가장 닮은 Pretendard 를 뒤에서 받는다
if (!APPLE) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'https://cdnjs.cloudflare.com/ajax/libs/pretendard/1.3.9/variable/pretendardvariable-dynamic-subset.min.css'; l.onload = fontsReset; document.head.append(l); }

// 주소: 배포판은 /e/슬러그, 데모와 깃허브 페이지는 #e-슬러그
const HASH = !CFG.supabaseUrl || CFG.hash || /\.github\.io$/.test(location.hostname); const SUB = ['settle', 'film', 'way', 'memory', 'day'];
function parse() {
  const p = HASH ? location.hash.slice(1).split('-') : location.pathname.split('/').filter(Boolean);
  if (p[0] === 'e' && p[1]) return { name: SUB.includes(p[2]) ? p[2] : 'invite', slug: p[1] }; if (p[0] === 's' && p[1]) return { name: 'safe', token: p[1] }; if (p[0] === 'talk') return { name: 'talk', ...(p[1] === 'n' ? { slug: p[2] } : { id: p.slice(1).join('-') || null }) }; if (p[0] === 'n' && p[1]) return { name: 'n1', code: p[1] }; if (p[0] === 'set') return { name: 'set', tab: p[1] || null }; if (p[0] === 'f' && p[1]) return { name: 'set', tab: 'friends', code: p[1] }; if (p[0] === 'day') return { name: 'board', g: p[1] || 'c', ...(/^\d{4}-\d\d-\d\d$/.test(p.slice(2).join('-')) ? { day: p.slice(2).join('-') } : {}) }; if (p[0] === 'shared' && p[1]) return { name: 'shared', id: p.slice(1).join('-') };
  return { name: ['create', 'my', 'n1', 'mem', 'find', 'post'].includes(p[0]) ? p[0] : 'home' };
}
export const urlOf = path => { const base = CFG.siteUrl || (HASH ? location.origin + location.pathname : location.origin); return HASH ? base + '#' + path.split('/').filter(Boolean).join('-') : base.replace(/\/$/, '') + path; };
let clean = null, cur = null, busy = 0, at = 0, here = location.href; const SC = {}; try { history.scrollRestoration = 'manual'; } catch {}
export function go(path, { replace, cover } = {}) { closeSheet(); const u = HASH ? '#' + (path.split('/').filter(Boolean).join('-') || 'home') : path; if (cover) go.cover = cover; SC[at] = scrollY; at = (history.state?.n || 0) + (replace ? 0 : 1); SC[at] = 0; history[replace ? 'replaceState' : 'pushState']({ n: at }, '', u); return render(); }
export function back(fallback = '/') { closeSheet(); if (history.state?.n > 0) history.back(); else go(fallback, { replace: true }); }
addEventListener('popstate', () => { if ((history.state?.n ?? 1e9) < at && popOver()) return history.pushState({ n: at }, '', here); // 뒤로가기: 위에 뜬 화면이 있으면 그것만 닫고 제자리
  closeSheet(); SC[at] = scrollY; if (history.state) at = history.state.n || 0; else { at++; SC[at] = 0; history.replaceState({ n: at }, ''); } render(); });
addEventListener('hashchange', () => { const r = parse(); if (JSON.stringify(r) !== JSON.stringify(cur)) render(); });
const load = { home: () => import('./screens/home.js'), create: () => import('./screens/create.js'), my: () => import('./screens/my.js'), invite: () => import('./screens/invite.js'), settle: () => import('./screens/settle.js'), film: () => import('./screens/film.js'), way: () => import('./screens/way.js'), day: () => import('./screens/day.js'), board: () => import('./screens/day.js'), shared: () => import('./screens/shared.js'), set: () => import('./screens/settings.js'), memory: () => import('./screens/memory.js'), mem: () => import('./screens/album.js'), find: () => import('./screens/find.js'), post: () => import('./screens/post.js'), talk: () => import('./screens/talk.js'), safe: () => import('./screens/safe.js'), n1: () => import('./screens/nbang.js') };
async function render() {
  const id = ++busy, r = parse(), src = go.cover; go.cover = null; let mod, data;
  try { mod = await load[r.name](); data = await mod.load?.(r); } catch (e) { console.error(e); data = null; toast('연결이 불안해요. 다시 열어주세요'); if (!mod) return; }
  if (id !== busy) return; const app = $('#app');
  const swap = () => { popOver(true); try { clean?.(); } catch {} clean = null; cur = r; app.replaceChildren(); app.className = ''; app.removeAttribute('style'); document.body.style.backgroundColor = ''; $$('meta[name=theme-color]').forEach((m, i) => { m.dataset.o ||= m.content; m.content = ['day', 'board'].includes(r.name) ? '#000000' : !i && ['post', 'n1', 'set'].includes(r.name) ? '#f2f2f7' : m.dataset.o; }); if (['day', 'board'].includes(r.name)) document.body.style.backgroundColor = '#000'; const y = SC[at] || 0; scrollTo(0, 0); clean = mod.mount(app, r, data) || null; here = location.href; if (y) scrollTo(0, y); $('#dock').classList.toggle('off', !['home', 'my', 'mem', 'find'].includes(r.name)); if (['home', 'my', 'mem', 'find'].includes(r.name)) dock(r.name); };
  if (document.startViewTransition && !reduced() && document.visibilityState === 'visible') { if (src) src.style.viewTransitionName = 'cover'; const t = document.startViewTransition(swap); t.finished.finally(() => { if (src) src.style.viewTransitionName = ''; }); t.ready.catch(() => {}); await t.updateCallbackDone.catch(e => console.error(e)); } else swap();
}
// 하단: 떠 있는 탭과 다음 약속 한 줄. 내려서 보는 동안에는 작게 모인다
const TABS = [['/', 'home', '홈'], ['/find', 'find', '팟 찾기'], ['/n1', 'won', 'N/1'], ['/mem', 'img', '추억'], ['/my', 'cal', '내 약속']], TAB = { home: 0, find: 1, mem: 3, my: 4 };
let miniKey = '', miniOff = () => {}, ly = 0;
export async function dock(name = cur?.name) {
  const el = $('#dock'), i = TAB[name] ?? 0; ly = scrollY;
  if (!$('.tabs', el)) { set(el, html`<div class="tabs"><div class="tbs"><i></i>${TABS.map(([p, k, n]) => html`<button data-tab="${p}">${raw(TI[k])}${n}</button>`)}</div><button class="tnow" data-open aria-label="메뉴 펼치기"></button></div><button class="make" data-tab="/create" aria-label="각 잡기">${raw(I.plus)}</button>`);
    el.onclick = e => { const t = e.target.closest('[data-tab]'), m = e.target.closest('[data-go]'); if (e.target.closest('[data-open]')) { el.classList.remove('min'); ly = scrollY; return buzz(6); } if (t) { buzz(6); const now = TABS[TAB[cur?.name]]?.[0]; if (t.dataset.tab === now) return scrollTo({ top: 0, behavior: 'smooth' }); go(t.dataset.tab); } if (m) go('/e/' + m.dataset.go); }; }
  el.classList.remove('min'); $('.tbs', el).style.setProperty('--i', i); $$('.tbs button', el).forEach((b, n) => n === i ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')); set($('.tnow', el), raw(TI[TABS[i][1]]));
  const T = await store.tickets().catch(() => []), next = T.filter(e => ['going', 'pending'].includes(e.my.status) && !['canceled', 'completed'].includes(e.status) && +new Date(e.ends_at || +new Date(e.starts_at) + 6 * 36e5) > Date.now())[0], live = next && next.my.status === 'going' && isDay(next), key = next ? [next.slug, next.title, next.starts_at, until(next), live, JSON.stringify(next.cover)].join('|') : '';
  if (key === miniKey && !!$('.mini', el) === !!next) return; miniKey = key; miniOff(); miniOff = () => {}; $('.mini', el)?.remove(); if (!next) return;
  const h = live && headOf(next), m = node(live ? html`<button class="mini live" data-go="${next.slug}/day" aria-label="${next.title} 일상 공유"><canvas></canvas><span class="tk"><strong class="cut">${h.a} ${h.b}</strong><small class="cut">${h.s}</small></span><span class="st mcam">${raw(I.cam)}</span></button>` : html`<button class="mini" data-go="${next.slug}" aria-label="다음 약속 ${next.title}"><canvas></canvas><span class="tk"><strong class="cut">${next.title}</strong><small class="cut">${fmt.near(next.starts_at)} ${fmt.time(next.starts_at)}</small></span><span class="st">${until(next)}</span></button>`); el.prepend(m); miniOff = showCover($('canvas', m), next.cover, { W: 120, square: true, still: true });
}
// 스크롤: 맨 위 줄 뒤를 흐리게, 아래 막대는 내리면 모으고 올리면 편다
addEventListener('scroll', () => { const y = scrollY, d = y - ly, el = $('#dock'); $$('#app .nv').forEach(n => n.classList.toggle('stuck', y > 6)); if (y < 0 || el.classList.contains('off') || y + innerHeight > document.documentElement.scrollHeight - 4) return; if (y < 60 || d < -10) el.classList.remove('min'); else if (d > 10 && y > 130) el.classList.add('min'); if (Math.abs(d) > 10 || y < 60) ly = y; }, { passive: true });
// 알림
export async function openNotis() {
  const L = await store.notis(); const icon = { pending: 'duck', going: 'gamza', settle: 'soju', film: 'cat', poke: 'fire', approved: 'gamza', notice: 'mic', paid: 'gamza', promoted: 'tofu', changed: 'snail', canceled: 'snail', memory: 'cat', photos: 'cat', letter: 'gamza', chat: 'duck', liked: 'cat', closing: 'fire', day: 'cat', daily: 'cat', invite: 'gamza', friend: 'duck', inquiry: 'mic', couple: 'cat', mate: 'cat', pal: 'duck' };
  const s = sheet({ title: '알림', body: L.length ? html`<ul class="ppl">${L.map(n => html`<li><button class="row grow" data-n="${n.kind === 'chat' ? '/talk' : n.kind === 'friend' ? '/set/friends' : n.kind === 'inquiry' ? '/set/ask' : n.kind === 'couple' ? '/set/mate' : n.kind === 'mate' ? '/day/c' : n.kind === 'pal' ? '/day/f' : n.slug ? '/e/' + n.slug + (n.kind === 'soon' ? '/way' : ['day', 'daily'].includes(n.kind) ? '/day' : ['memory', 'photos', 'letter'].includes(n.kind) ? '/memory' : '') : ''}" style="text-align:left;min-height:52px">${av(icon[n.kind] || 'gamza')}<span class="grow"><strong>${n.title}</strong><small>${n.body || ''}</small></span><small class="sub" style="flex:none">${fmt.ago(n.created_at)}</small></button></li>`)}</ul>` : html`<div class="empty"><h3>아직 조용해요</h3><p>참석, 정산, 콕 찌르기 소식이 여기 모여요.</p></div>` });
  s.body.onclick = e => { const b = e.target.closest('[data-n]'); if (b?.dataset.n) { s.close(); go(b.dataset.n); } }; store.readNotis(); $('.dot')?.remove();
}
(async () => {
  const t0 = performance.now();
  try { await initStore(); } catch (e) { console.error(e); toast('서버에 연결하지 못했어요'); }
  if (HASH && !location.hash) { let to = '#home'; try { const b = JSON.parse(localStorage.getItem('gak:login-back')); if (store?.me() && b && Date.now() - b.t < 9e5 && b.h) to = b.h; localStorage.removeItem('gak:login-back'); } catch {} history.replaceState({ n: 0 }, '', location.pathname + to); } else history.replaceState({ n: 0 }, '', location.href);
  await render(); try { store?.onNoti(n => { toast(n.title, n.kind === 'film' ? 'cat' : 'gamza'); }); } catch (e) { console.error(e); }
  const seen = (() => { try { const v = sessionStorage.getItem('gak:i'); sessionStorage.setItem('gak:i', '1'); return v; } catch { return null; } })(); setTimeout(() => { $('#intro')?.classList.add('off'); setTimeout(() => $('#intro')?.remove(), 500); }, seen || parse().name !== 'home' ? 0 : Math.max(0, 1250 - (performance.now() - t0)));
  // 메일 링크나 구글, 카카오에서 돌아왔을 때: 새 비밀번호, 동의, 이름, 캐릭터를 이어서
  const b = store?.back(), m = store?.me(); if (b || m && !m.guest && (!m.agree?.at || m.nickname === '각쟁이')) {
    const A = await import('./auth.js'); if (b?.type === 'recovery') { if (await A.newPassword({ reset: true })) await A.onboard(); } else if (b?.bad) { if (b.bad !== 'access_denied') toast(why(b.bad)); if (/otp|code|flow/.test(b.bad)) A.login('', { step: 'in' }); } else { if (b?.type === 'signup') await A.mailDone(); await A.onboard(); } if (cur) render();
  }
  if (!isDemo() && 'serviceWorker' in navigator) navigator.serviceWorker.register(HASH ? 'sw.js' : '/sw.js').catch(() => {});
})();
