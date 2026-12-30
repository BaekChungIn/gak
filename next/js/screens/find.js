// 팟 찾기: 미리 올려 둔 팟을 날짜, 동네, 종류로 찾는다. 마감이 가까운 것부터
import { $, $$, set, html, raw, I, fmt, buzz, dayDiff } from '../util.js';
import { store } from '../store/index.js';
import { go } from '../main.js';
import { CATS, KINDS, kindOf } from '../kinds.js';
import { pickRegion, short } from '../regions.js';
import { potRow, flipLike } from '../pot.js';
const BROWSE = [['move', '#6bb4ff', '#2f6bff', 'taxi'], ['play', '#b987ff', '#7a35f0', 'stick'], ['flash', '#ffbe55', '#ff7f1f', 'raccoon'], ['friend', '#ff8fb5', '#ff2f6e', 'cake'], ['season', '#4fdba2', '#0fa56a', 'tent'], ['liked', '#ff8a86', '#e8173f', 'heart']];
let F = { region: null, q: '', liked: false }, C = '', DAY0 = null;
export const load = () => store.feed(F);
const key = d => new Date(d).toDateString();
export function mount(el, _, feed) {
  el.className = 'home fnd'; let all = feed || [], tm, alive = true, tk; const D = Array.from({ length: 14 }, (_, i) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + i); return d; }); if (DAY0 && !D.some(d => key(d) === DAY0)) DAY0 = null;
  set(el, html`<header class="nv"><h1>팟 찾기</h1><button class="gb1" id="ct" aria-label="채팅">${raw(I.chat)}<i class="dot" hidden></i></button><button class="btn sm" id="np">팟 구하기</button></header>
  <div class="pad"><label class="fs2">${raw(I.find)}<input type="search" id="q" enterkeyhint="search" autocomplete="off" maxlength="40" placeholder="고척돔 택시, 성수, 방탈출" aria-label="팟 검색" value="${F.q}"></label>
  <div class="chips" id="fc"></div></div><div class="dstrip" id="ds" role="group" aria-label="날짜"></div><div id="ls" class="pad"></div><section class="sec pad" id="br"></section>`);
  const hit = e => (!C || kindOf(e).cat === C) && (!DAY0 || key(e.starts_at) === DAY0);
  function draw() {
    set($('#fc', el), html`<button class="chip" data-rg>${raw(I.pin)}${short(F.region)}</button><button class="chip lk" data-lk aria-pressed="${F.liked}">${raw(I.heart)}관심</button>${[...CATS, ...(all.some(e => kindOf(e).cat === 'my') ? [['my', '새로운 팟']] : [])].map(([k, n]) => html`<button class="chip" data-c="${k}" aria-pressed="${C === k}">${n}</button>`)}`);
    const has = new Set(all.filter(e => !C || kindOf(e).cat === C).map(e => key(e.starts_at))); set($('#ds', el), html`<button data-d="" aria-pressed="${!DAY0}"><small></small><b>전체</b></button>${D.map((d, i) => html`<button data-d="${key(d)}" aria-pressed="${DAY0 === key(d)}" class="${has.has(key(d)) ? 'has' : ''} ${d.getDay() === 0 ? 'su' : ''}" aria-label="${fmt.date(d)}"><small>${i === 0 ? '오늘' : i === 1 ? '내일' : fmt.dow(d)}</small><b class="num">${d.getDate()}</b></button>`)}`);
    const L = all.filter(hit), G = []; L.sort((a, b) => dayDiff(a.starts_at) - dayDiff(b.starts_at) || new Date(a.closes || a.starts_at) - new Date(b.closes || b.starts_at)).forEach(e => { const k = key(e.starts_at), g = G[G.length - 1]; g?.[0] === k ? g[1].push(e) : G.push([k, [e]]); });
    set($('#ls', el), L.length ? G.map(([k, E]) => { const n = dayDiff(k); return html`<section class="pg"><h2>${n === 0 ? '오늘' : n === 1 ? '내일' : n === 2 ? '모레' : fmt.date(k)}${n >= 0 && n < 3 ? html`<small>${fmt.date(k)}</small>` : ''}</h2>${E.map(e => potRow(e, 0))}</section>`; }) : html`<div class="empty"><img src="art/h/${F.liked ? 'heart' : C ? BROWSE.find(b => b[0] === C)?.[3] || 'taxi' : 'taxi'}.webp" alt=""><h3>${F.liked ? '아직 담아둔 팟이 없어요' : F.q || C || DAY0 || F.region ? '딱 맞는 팟이 아직 없어요' : '아직 올라온 팟이 없어요'}</h3><p>${F.liked ? '마음에 드는 팟의 하트를 누르면 여기 모여요' : '먼저 올려두면 같은 걸 찾는 사람이 봐요'}</p><button class="btn sm" id="${F.liked ? 'lx' : 'np2'}">${F.liked ? '팟 둘러보기' : '팟 구하기'}</button></div>`);
    set($('#br', el), html`<h2>둘러보기</h2><div class="cts">${BROWSE.map(([k, a, b, i]) => { const n = k === 'liked' ? 0 : all.filter(e => kindOf(e).cat === k).length; return html`<button data-ct="${k}" style="--a:${a};--b:${b}"><img src="art/h/${i}.webp" alt="" loading="lazy">${n ? html`<small>${n}개</small>` : ''}<strong>${k === 'liked' ? '관심 있는 팟' : CATS.find(c => c[0] === k)[1]}</strong></button>`; })}</div>`);
  }
  const reload = async () => { const n = await store.feed(F).catch(() => null); if (n && alive) { all = n; draw(); } }; draw();
  $('#q', el).oninput = q => { F.q = q.target.value; clearTimeout(tm); tm = setTimeout(reload, 320); }; $('#q', el).onkeydown = q => q.key === 'Enter' && q.target.blur();
  const un = store.onFeed(() => { clearTimeout(tk); tk = setTimeout(reload, 500); }), iv = setInterval(() => alive && document.visibilityState === 'visible' && reload(), 6e4); store.chats().then(L => { const d = $('#ct .dot', el); if (d) d.hidden = !L.some(c => c.unread); }).catch(() => {});
  el.onclick = async q => { const b = q.target.closest('button'); if (!b) return; const x = b.dataset;
    if (x.like) { const e = all.find(z => z.slug === x.like); return flipLike(e, b); } if (x.e) return go('/e/' + x.e); if (b.id === 'np' || b.id === 'np2') { if (C && C !== 'my') try { sessionStorage.setItem('gak:pk', KINDS.find(k => k.cat === C).id); } catch {} return go('/post'); } if (b.id === 'ct') return go('/talk'); if (b.id === 'lx') { F.liked = false; return reload(); }
    if (x.ct) { buzz(8); if (x.ct === 'liked') { F.liked = true; C = ''; reload(); } else C = x.ct; DAY0 = null; draw(); $(`#fc [aria-pressed=true]`, el)?.scrollIntoView({ inline: 'center', block: 'nearest' }); return scrollTo({ top: 0, behavior: 'smooth' }); }
    if ('c' in x) { buzz(5); C = C === x.c ? '' : x.c; const s = $('#fc', el).scrollLeft; draw(); $('#fc', el).scrollLeft = s; } if ('d' in x) { buzz(5); DAY0 = x.d || null; const s = $('#ds', el).scrollLeft; draw(); $('#ds', el).scrollLeft = s; } if ('lk' in x) { buzz(6); F.liked = !F.liked; DAY0 = null; draw(); reload(); } if ('rg' in x) { const r = await pickRegion({ value: F.region || '' }); if (r == null) return; F.region = r || null; reload(); } };
  return () => { alive = false; el.onclick = null; clearTimeout(tm); clearTimeout(tk); clearInterval(iv); un(); };
}
