// 홈: 마감 임박 표지 넘겨보기 + 지금 모이는 각
import { $, $$, set, html, raw, I, fmt, clamp, won, toast, sheet, reduced } from '../util.js';
import { store } from '../store/index.js';
import { go, openNotis } from '../main.js';
import { hydrate, ring, logo, seatTxt, GENRE } from '../ui.js';
import { coverPal } from '../art/posters.js';
import { perHead } from '../art/tickets.js';
const REG = ['영종도', '고척', '성수', '홍대', '용산', '신촌', '여의도'];
const SPOT = [['영종도', '인스파이어', 'taxi', '#ff7a2f', '#fff'], ['고척', '고척돔', 'base', '#2348d8', '#fff'], ['성수', '성수·뚝섬', 'raccoon', '#ffd93b', '#000'], ['여의도', '더현대', 'tofu', '#ff8fb8', '#000'], ['신촌', '신촌 대학가', 'chick', '#1c1c22', '#fff']];
let F = { region: null, template: null };
export const load = () => store.feed(F);
export function mount(el, _, feed) {
  el.className = 'home'; let off = [], all = feed || [], cur = 0;
  const me = store.me();
  set(el, html`<div class="aura" aria-hidden="true"><i></i><i></i><i></i></div>
  <header class="top"><span class="grow">${logo()}</span><button class="chip" id="region">${raw(I.pin.replace(/24/g, (m, i, s) => m))}<span>${F.region || '전국'}</span></button><button class="ib" id="bell" aria-label="알림" style="position:relative">${raw(I.bell)}<i class="dot"></i></button></header>
  <h1 class="pad">오늘 뭐 각?</h1><div id="flow"></div>
  <section class="sec pad"><h2>핫스팟</h2><div class="hot">${SPOT.map(([r, n, s, c, i]) => html`<button data-spot="${r}" style="--hc:${c};--hi:${i}"><strong>${n}</strong><span data-cnt="${r}"></span><img src="art/av/${s}.webp" alt=""></button>`)}</div></section>
  <section class="sec pad"><h2>지금 모이는 각</h2><div class="chips" id="gen"><button class="chip" data-g="">전체</button>${Object.entries(GENRE).map(([k, [n]]) => html`<button class="chip" data-g="${k}">${n}</button>`)}</div><div class="wall" id="wall"></div>${store.mode === 'demo' ? html`<p class="sub" style="text-align:center;font-size:14px;margin-top:18px">데모예요. 보이는 사람과 모임은 모두 만든 예시예요.</p>` : ''}</section>`);
  const get = s => all.find(e => e.slug === s)?.cover;
  const aura = e => { const p = coverPal(e?.cover); ['--a1', '--a2', '--a3'].forEach((k, i) => el.style.setProperty(k, p[i])); };
  function info(e, jump) { const box = $('#fi', el); if (!box || !e) return; set(box, html`<h2>${e.title}</h2><p>${fmt.near(e.starts_at)} ${fmt.time(e.starts_at)}, ${e.location_name}</p><span class="seat">${ring(e.going_count, e.max_participants, 38)}${seatTxt(e)}${perHead(e) ? html`<span class="sub">1인 ${won(perHead(e))}</span>` : ''}</span>`); if (jump) { box.classList.remove('sw-in'); void box.offsetWidth; box.classList.add('sw-in'); } aura(e); }
  function flow(list) {
    const w = $('#flow', el); if (!list.length) { set(w, html`<div class="empty"><img src="art/av/pigeon.webp" alt=""><h3>여긴 아직 조용해요</h3><p>먼저 팟을 열면 여기 맨 앞에 떠요.</p><button class="btn sm" style="margin:0 auto" data-new>각 잡기</button></div>`); return; }
    set(w, html`<div class="flow" tabindex="0" aria-label="마감 임박">${list.map(e => html`<button data-e="${e.slug}" aria-label="${e.title}" style="--r:${e.cover?.kind === 'board' ? +e.cover.r || 1 : 1}"><canvas data-cv="${e.slug}"></canvas></button>`)}</div><div class="fi" id="fi"></div>`);
    const fl = $('.flow', w), it = $$('button', fl); cur = Math.min(cur, list.length - 1); let raf = 0, last = -1;
    const lay = () => { raf = 0; const c = fl.scrollLeft + fl.clientWidth / 2; let bi = 0, bd = 1e9; it.forEach((b, i) => { const d = (b.offsetLeft + b.offsetWidth / 2 - c) / b.offsetWidth, a = Math.abs(d); if (a < bd) { bd = a; bi = i; } if (!reduced()) { const q = clamp(d, -1.6, 1.6); b.style.transform = `translateX(${-q * 26}%) translateZ(${-Math.min(1, a) * 150}px) rotateY(${-q * 38}deg)`; } b.style.zIndex = 20 - Math.round(a * 4); }); if (bi !== last) { last = cur = bi; info(list[bi], true); } };
    fl.addEventListener('scroll', () => raf ||= requestAnimationFrame(lay), { passive: true }); requestAnimationFrame(() => { fl.scrollLeft = cur * it[0].offsetWidth; lay(); }); fl.onkeydown = e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) it[clamp(cur + d, 0, it.length - 1)].scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); };
  }
  function wall(hop) {
    const L = all.filter(e => !F.template || e.template_type === F.template).map(e => ({ e, h: e.going_count / e.max_participants * 2 + 6 / (2 + Math.max(0, (new Date(e.starts_at) - Date.now()) / 36e5)) })).sort((a, b) => b.h - a.h).map(o => o.e), H = [0, 0], col = [[], []]; L.forEach(e => { const r = e.cover?.kind === 'board' ? e.cover.r || 1 : 1, i = H[0] <= H[1] ? 0 : 1; H[i] += r + .42; col[i].push(e); });
    set($('#wall', el), L.length ? col.map(C => html`<div>${C.map((e, i) => html`<button data-e="${e.slug}" class="${hop === e.slug ? 'hop' : ''}" style="--i:${i}"><span class="wc" style="aspect-ratio:1/${e.cover?.kind === 'board' ? +e.cover.r || 1 : 1}"><canvas data-cv="${e.slug}"></canvas></span><strong>${e.title}</strong><small>${fmt.near(e.starts_at)} ${fmt.hm(e.starts_at)}, ${e.location_name}</small><span class="wr">${ring(e.going_count, e.max_participants, 26, '')}<b>${seatTxt(e)}</b></span></button>`)}</div>`) : html`<div class="empty"><img src="art/av/snail.webp" alt=""><h3>이 종류는 아직 없어요</h3><p>1번으로 열어볼래요?</p></div>`); $('#wall', el).classList.toggle('no', !L.length);
    $$('[data-cnt]', el).forEach(s => { const n = all.filter(e => e.region_tag === s.dataset.cnt).length; s.textContent = n ? `팟 ${n}개 모이는 중` : '첫 팟을 열어봐'; }); $$('#gen .chip', el).forEach(c => c.setAttribute('aria-pressed', (F.template || '') === c.dataset.g));
  }
  const hyd = () => { off.forEach(f => f()); off = [...hydrate($('#flow', el), get, { ratio: 1 }), ...hydrate($('#wall', el), get, { ratio: 1, px: 420 })]; };
  const draw = () => { flow(all.filter(e => e.status === 'open' && e.going_count < e.max_participants).slice(0, 8)); wall(); hyd(); };
  draw();
  const reload = async slug => { all = await store.feed(F); wall(slug); const a = $$('#flow [data-e]', el)[cur], e = all.find(q => q.slug === a?.dataset.e); if (e) info(e); hyd2(); }; const hyd2 = () => { off.push(...hydrate($('#wall', el), get, { ratio: 1, px: 420 })); };
  let tm; const un = store.onFeed(s => { clearTimeout(tm); tm = setTimeout(() => el.isConnected && reload(s), 400); });
  store.notis().then(n => { if (!n.some(x => !x.read_at)) $('.dot', el)?.remove(); });
  el.onclick = async e => {
    const c = e.target.closest('[data-e]'), g = e.target.closest('[data-g]'), sp = e.target.closest('[data-spot]');
    if (c) { const f = c.closest('.flow'); if (f && $$('button', f).indexOf(c) !== cur) return c.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); return go('/e/' + c.dataset.e, { cover: $('canvas', c) }); }
    if (g) { F.template = g.dataset.g || null; wall(); hyd2(); } if (e.target.closest('#bell')) openNotis(); if (e.target.closest('[data-new]')) go('/create');
    const setR = async r => { F.region = r; $('#region span', el).textContent = r || '전국'; cur = 0; all = await store.feed(F); draw(); scrollTo({ top: 0, behavior: 'smooth' }); };
    if (sp) setR(F.region === sp.dataset.spot ? null : sp.dataset.spot);
    if (e.target.closest('#region')) { const s = sheet({ title: '어디서 놀까?', body: html`<div style="display:flex;flex-wrap:wrap;gap:8px;padding:6px 0 12px">${['', ...REG].map(r => html`<button class="chip" data-r="${r}" aria-pressed="${(F.region || '') === r}">${r || '전국'}</button>`)}</div>` }); s.body.onclick = q => { const b = q.target.closest('[data-r]'); if (b) { s.close(); setR(b.dataset.r || null); } }; }
  };
  return () => { off.forEach(f => f()); un(); clearTimeout(tm); };
}
