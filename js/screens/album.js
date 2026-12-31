// 추억 꺼내 보기: 날짜별 모임 사진, 달력. 사진을 누르면 그 모임으로 간다
import { $, $$, set, html, raw, I, fmt, sheet } from '../util.js';
import { store } from '../store/index.js';
import { go } from '../main.js';
import { av, hydrate } from '../ui.js';
import { login } from '../auth.js';
import { catIcon } from '../cats.js';
import { ymd, dateOf } from '../cal.js';
const pick5 = L => L.slice(0, 5);
export const load = async () => {
  const L = await store.memories(), P = [], Q = []; L.forEach(e => { e.v = pick5([...e.pics, ...(e.days || []).map(q => ({ ...q, day: true })), ...e.film.map(f => ({ ...f, film: true }))]); e.v.forEach(m => (m.day ? Q : P).push(m)); });
  const [a, b] = await Promise.all([store.memUrls(P, true).catch(() => ({})), Q.length ? store.dayUrls(Q, 't').catch(() => ({})) : {}]); return { L, u: { ...a, ...b } };
};
const ym = d => { d = new Date(d); return d.getFullYear() * 12 + d.getMonth(); }, DAY = ['일', '월', '화', '수', '목', '금', '토'];
export function mount(el, _, D) {
  el.className = 'home alb'; const A = D?.L || [], u = D?.u || {}, me = store.me(); let off = [], tab = 'day', cat = ''; try { tab = sessionStorage.getItem('gak:alb') || 'day'; cat = sessionStorage.getItem('gak:cat') || ''; } catch {}
  let L, mon; const N = {}, yr = new Date().getFullYear(), mt = m => `${Math.floor(m / 12) === yr ? '' : Math.floor(m / 12) + '년 '}${m % 12 + 1}월`; A.forEach(e => { if (e.cat) N[e.cat] = (N[e.cat] || 0) + 1; }); const G = Object.entries(N).sort((a, b) => b[1] - a[1]); if (cat && !N[cat]) cat = '';
  const sift = () => { L = cat ? A.filter(e => e.cat === cat) : A; mon = [...new Set(L.map(e => ym(e.starts_at)))].sort((a, b) => b - a); };
  set(el, html`<header class="nv"><h1>추억</h1>${A.length ? html`<div class="seg sg" role="group" aria-label="보는 방법"><button data-t="day">날짜별</button><button data-t="cal">달력</button></div>` : ''}</header><div id="ct2"></div><div id="ab"></div>`); const B = $('#ab', el);
  const cats = () => set($('#ct2', el), G.length ? html`<div class="chips pad ctc" role="group" aria-label="모임 종류">${[['', A.length], ...G].map(([c, n]) => html`<button class="chip" data-ct="${c}" aria-pressed="${c === cat}">${c ? html`<img src="art/i/${catIcon(c)}.webp" alt="">` : ''}${c || '전체'}<small class="num">${n}</small></button>`)}</div>` : '');
  const mos = e => { const V = e.v, n = Math.min(3, V.length), more = Math.max(0, (e.n || 0) + (e.dn || 0) + (e.fn ?? e.film.length) - n); if (!n) return html`<span class="mo n0"><canvas data-cv="${e.slug}"></canvas><em>${raw(I.plus)}사진 추가</em></span>`; return html`<span class="mo n${n}">${V.slice(0, n).map((m, i) => html`<i><img src="${u[m.id] || ''}" alt="" loading="lazy">${i === n - 1 && more ? html`<b class="num">+${more}</b>` : ''}</i>`)}</span>`; };
  const tail = e => [e.lines ? `한줄평 ${e.lines}` : '', e.letters ? `편지 ${e.letters}` : ''].filter(Boolean).join(', ');
  function days() { set(B, html`${mon.map(m => html`<section class="am"><h2 class="pad">${mt(m)}</h2>${L.filter(e => ym(e.starts_at) === m).map(e => { const d = new Date(e.starts_at), t = tail(e); return html`<button class="ae" data-e="${e.slug}"><span class="ad ${d.getDay() === 0 ? 'su' : ''}"><b class="num">${d.getDate()}</b><small>${DAY[d.getDay()]}</small></span><span class="ac">${mos(e)}<strong>${e.title}</strong><span class="af"><span class="faces">${e.faces.slice(0, 5).map(f => av(f.a))}</span><small class="cut">${e.location_name}${t ? `, ${t}` : ''}</small></span></span></button>`; })}</section>`)}`); off = hydrate(B, s => L.find(e => e.slug === s)?.cover, { px: 640, still: true, ratio: true }); }
  function cal() { const by = {}; L.forEach(e => (by[ymd(e.starts_at)] ||= []).push(e)); set(B, html`${mon.map(m => { const y = Math.floor(m / 12), k = m % 12, f = new Date(y, k, 1).getDay(), n = new Date(y, k + 1, 0).getDate(); return html`<section class="am pad"><h2>${mt(m)}</h2><div class="cg">${DAY.map(x => html`<small>${x}</small>`)}${Array.from({ length: f }, () => html`<span></span>`)}${Array.from({ length: n }, (_, i) => { const q = new Date(y, k, i + 1), d = ymd(q), E = by[d]; if (!E) return html`<span class="cd num">${i + 1}</span>`; const pic = E.flatMap(e => e.v).find(v => u[v.id]); return html`<button class="cd on num" data-d="${d}" aria-label="${fmt.date(q)} ${E.map(e => e.title).join(', ')}">${pic ? html`<img src="${u[pic.id]}" alt="">` : html`<canvas data-cv="${E[0].slug}"></canvas>`}<b>${i + 1}</b>${E.length > 1 ? html`<em>${E.length}</em>` : ''}</button>`; })}</div></section>`; })}`); off = hydrate(B, s => L.find(e => e.slug === s)?.cover, { px: 120, still: true }); }
  const empty = () => set(B, html`<div class="empty" style="padding-top:8vh"><img src="art/h/camera.webp" alt=""><h3>아직 꺼내 볼 추억이 없어요</h3><p>모임이 끝나면 사진과 편지가<br>여기에 날짜별로 모여요.</p><button class="btn sm" id="${me ? 'nw' : 'lg'}">${me ? '각 잡기' : '로그인'}</button></div>`);
  const show = () => { off.forEach(f => f()); off = []; sift(); cats(); $$('[data-t]', el).forEach(b => b.setAttribute('aria-pressed', b.dataset.t === tab)); !mon.length ? empty() : tab === 'cal' ? cal() : days(); }; show();
  const open = s => go(`/e/${s}/memory`), keep = (k, v) => { try { v ? sessionStorage.setItem(k, v) : sessionStorage.removeItem(k); } catch {} };
  el.onclick = async q => { const b = q.target.closest('button'); if (!b) return; const x = b.dataset; if ('ct' in x) { cat = x.ct; keep('gak:cat', cat); return show(); } if (x.t) { tab = x.t; keep('gak:alb', tab); return show(); } if (b.id === 'nw') return go('/create'); if (b.id === 'lg') { if (await login()) go('/mem', { replace: true }); return; } if (x.e) return open(x.e);
    if (x.d) { const E = L.filter(e => ymd(e.starts_at) === x.d); if (E.length === 1) return open(E[0].slug); const s = sheet({ title: fmt.date(dateOf(x.d)), body: html`<div class="mlist">${E.map(e => html`<button data-s="${e.slug}">${raw(I.img)}<span class="grow">${e.title}</span></button>`)}</div>` }); s.body.onclick = z => { const c = z.target.closest('[data-s]'); if (c) { s.close(); open(c.dataset.s); } }; } };
  return () => { off.forEach(f => f()); el.onclick = null; };
}
