// 내 약속: 다음 약속까지 며칠, 달력, 다가오는 약속, 지난 약속, 출석
import { $, $$, set, html, raw, I, fmt, dday, won, buzz, dayDiff } from '../util.js';
import { store } from '../store/index.js';
import { go } from '../main.js';
import { av, hydrate, palVars, showCover } from '../ui.js';
import { login } from '../auth.js';
import { openProfile } from '../profile.js';
import { ticketCanvas, objOf, TK } from '../art/tickets.js';
import { onArt } from '../art/engine.js';
import { monthGrid, monOf, monName, ymd, dateOf } from '../cal.js';
import { getDeck } from '../life.js';
import { startOn } from './create.js';
export const load = () => store.tickets();
const KEEP = { m: null, d: null };
export function mount(el, _, L) {
  L ||= []; el.className = 'home my'; const me = store.me(), end = e => +new Date(e.ends_at || +new Date(e.starts_at) + 6 * 36e5) < Date.now() || e.status === 'completed', ok = e => e.status !== 'canceled', up = L.filter(e => !end(e) && ok(e)), old = L.filter(e => end(e) && ok(e)).reverse(), next = up[0]; let off = [], offH = () => {}, offC = [], alive = true;
  const st = e => e.my.pending ? `대기 ${e.my.pending}명` : e.my.owe ? '정산 전' : { maybe: '재는 중', pending: '승인 대기', waitlist: '대기 중' }[e.my.status] || ''; // 티켓 오른쪽 작은 글씨
  const pct = me ? Math.round(me.attended / Math.max(1, me.attended + me.noshow) * 100) : 0, by = {}; L.filter(ok).forEach(e => (by[ymd(e.starts_at)] ||= []).push(e)); const place = e => e.template_type === 'taxi' ? `${e.location_name} → ${e.meta_json?.destination}` : e.location_name;
  let m = KEEP.m ?? monOf(Date.now()), day = KEEP.d ?? ymd(Date.now()), love = null;
  const big = e => { const n = dayDiff(e.starts_at), s = new Date(e.starts_at) - Date.now(); return s <= 0 ? ['지금', ''] : n === 0 ? s < 36e5 ? [Math.ceil(s / 6e4), '분 뒤'] : [Math.floor(s / 36e5), '시간 뒤'] : [n, '일 뒤']; };
  set(el, html`<header class="nv"><h1>내 약속</h1><button class="gb1" id="set" aria-label="설정">${raw(I.gear)}</button></header>
  ${!me ? html`<section class="pad"><div class="empty"><img src="art/h/cal.webp" alt=""><h3>약속이 한눈에 모여요</h3><p>참석한 모임과 며칠 남았는지가 달력에 보여요.</p><button class="btn sm" id="lg">로그인</button></div></section>` : html`
  ${next ? html`<section class="pad"><button class="nxt" data-e="${next.slug}" style="${raw(palVars(next.cover))}"><canvas id="nc"></canvas><span class="grow"><small>다음 약속</small><strong>${next.title}</strong><span class="cut">${fmt.near(next.starts_at)} ${fmt.time(next.starts_at)}</span><span class="cut">${place(next)}</span></span><span class="nd"><b class="num">${big(next)[0]}</b><small>${big(next)[1]}</small></span></button></section>` : ''}
  <section class="sec pad cals"><div class="mch"><strong></strong><span class="grow"></span><button class="chip" id="td">오늘</button><button class="ib" data-m="-1" aria-label="전달">${raw(I.back)}</button><button class="ib" data-m="1" aria-label="다음 달">${raw(I.fwd)}</button></div><div class="mcb"></div><div class="agd"></div></section>
  ${up.length ? html`<section class="sec pad"><h2>다가오는 약속</h2><div class="wallet" style="--n:${up.length}">${up.map((e, i) => html`<button data-e="${e.slug}" style="--i:${i};${palVars(e.cover)}" aria-label="${e.title}"><span class="wh"><canvas data-cv="${e.slug}"></canvas><span class="grow"><strong class="cut">${e.title}</strong><small class="cut">${fmt.near(e.starts_at)} ${fmt.time(e.starts_at)}, ${place(e)}</small></span><span class="wr"><b>${dday(e)}</b>${st(e) ? html`<small>${st(e)}</small>` : ''}</span></span>${i === up.length - 1 ? html`<span class="wt"></span>` : ''}</button>`)}</div></section>` : ''}
  ${old.length ? html`<section class="sec pad"><h2>지난 약속</h2><div class="olds">${old.map(e => html`<button data-e="${e.slug}"><canvas data-cv="${e.slug}"></canvas><strong class="cut">${e.title}</strong><small class="${e.my.owe ? 'due' : ''}">${e.my.owe ? `보낼 돈 ${won(e.my.owe)}` : e.photos ? `필름 ${e.photos}장` : fmt.short(e.starts_at)}</small></button>`)}</div></section>` : ''}
  <section class="sec pad"><button class="prof" id="pf">${av(me.avatar)}<span class="grow"><strong>${me.nickname}</strong><small>프로필 바꾸기</small></span>${raw(I.fwd)}</button><div class="stats"><div><b class="num">${me.attended ? pct + '%' : '-'}</b><span>출석률</span></div><div><b class="num">${me.attended}</b><span>참석한 약속</span></div><div class="${me.noshow ? 'bad' : 'good'}"><b class="num">${me.noshow}</b><span>노쇼</span></div></div></section>`}`);

  // 달력: 약속이 있는 날에는 초대장 그림이 들어간다. 연인이 있으면 100일마다와 1년마다 하트
  const anni = k => { if (!love) return ''; const a = dateOf(love), d = dateOf(k), n = Math.round((d - a) / 864e5) + 1; if (n < 100) return ''; if (n % 100 === 0) return `${n}일`; const y = d.getFullYear() - a.getFullYear(); return y > 0 && d.getMonth() === a.getMonth() && d.getDate() === a.getDate() ? `${y}주년` : ''; };
  function cal() {
    if (!me) return; KEEP.m = m; KEEP.d = day; $('.cals .mch strong', el).textContent = monName(m); $('#td', el).hidden = m === monOf(Date.now()) && day === ymd(Date.now()); offC.forEach(f => f()); set($('.mcb', el), monthGrid(m, k => { const E = by[k], h = anni(k); return { cls: [k === day ? 'cur' : '', E ? 'pic' : '', h && !E ? 'luv' : ''].join(' '), in: E ? html`<canvas data-cv="${E[0].slug}"></canvas>${E.length > 1 ? html`<em>${E.length}</em>` : ''}` : h ? html`<u>${raw('<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 20.200c-4.600-3.200-8.700-6.700-8.700-11 0-2.700 2-4.700 4.500-4.700 1.800 0 3.300 1 4.200 2.600.9-1.600 2.400-2.600 4.200-2.600 2.500 0 4.500 2 4.500 4.700 0 4.300-4.100 7.800-8.700 11z"/></svg>')}</u>` : '', label: [E?.map(e => e.title).join(', '), h].filter(Boolean).join(', ') }; })); offC = hydrate($('.mcb', el), s => L.find(e => e.slug === s)?.cover, { px: 132, still: true }); agenda();
  }
  function agenda() {
    const E = by[day] || [], d = dateOf(day), n = dayDiff(d), h = anni(day), past = n < 0; set($('.agd', el), html`<h3>${fmt.near(d)}${n > 2 ? html`<small>${n}일 뒤</small>` : n < 0 ? html`<small>${-n}일 전</small>` : ''}</h3>${h ? html`<p class="ann">연인과 ${h}</p>` : ''}${E.length ? E.map(e => html`<button class="agr" data-e="${e.slug}" style="${raw(palVars(e.cover))}"><i></i><span class="agt num">${fmt.time(e.starts_at)}</span><span class="grow"><strong class="cut">${e.title}</strong><small class="cut">${place(e)}</small></span><b>${dday(e)}</b></button>`) : html`<p class="agn">${past ? '이날은 약속이 없었어요' : '아직 약속이 없어요'}${past ? '' : html`<button class="chip" id="on">${raw(I.plus)}이날 각 잡기</button>`}</p>`}`);
  }
  if (next) offH = showCover($('#nc', el), next.cover, { W: 240, square: true, still: true });
  const put = () => $$('.wallet button:last-child', el).forEach(b => { const e = up.at(-1), T = TK[objOf(e)] || TK.magazine, D = Math.min(3, devicePixelRatio || 1); $('.wt', b).replaceChildren(ticketCanvas(280 * T.w / T.h * D, objOf(e), e, { ...e.my }, {})); }); put(); const un = onArt(() => { clearTimeout(un.t); un.t = setTimeout(() => el.isConnected && put(), 250); }); off = hydrate(el, s => L.find(e => e.slug === s)?.cover); cal();
  getDeck(6e4).then(d => { if (alive && d?.mate?.since) { love = d.mate.since; cal(); } }).catch(() => {});
  let x0 = null; const G = $('.mcb', el); G?.addEventListener('touchstart', q => { x0 = q.touches.length === 1 ? [q.touches[0].clientX, q.touches[0].clientY] : null; }, { passive: true }); G?.addEventListener('touchend', q => { if (!x0) return; const t = q.changedTouches[0], dx = t.clientX - x0[0], dy = t.clientY - x0[1]; x0 = null; if (Math.abs(dx) > 52 && Math.abs(dx) > Math.abs(dy) * 1.6) turn(dx < 0 ? 1 : -1); }, { passive: true });
  const turn = n => { m += n; day = m === monOf(Date.now()) ? ymd(Date.now()) : ymd(new Date(Math.floor(m / 12), m % 12, 1)); const f = Object.keys(by).filter(k => monOf(k) === m).sort()[0]; if (f && m !== monOf(Date.now())) day = f; buzz(6); cal(); $('.mcb', el).animate?.([{ opacity: 0, transform: `translateX(${n * 26}px)` }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.22,1,.36,1)' }); };
  const edit = () => openProfile({ money: true, onDone: () => go('/my', { replace: true }) });
  el.onclick = async q => { const b = q.target.closest('button'); if (!b) return; if (b.dataset.m) return turn(+b.dataset.m); if (b.dataset.d) { const k = b.dataset.d; if (k === day && by[k]?.length === 1) return go('/e/' + by[k][0].slug); day = k; buzz(5); return cal(); } if (b.dataset.e) return go('/e/' + b.dataset.e, { cover: $('canvas[width]', b)?.closest('.olds') ? $('canvas', b) : null }); if (b.id === 'pf') edit(); if (b.id === 'lg') (await login()) && go('/my', { replace: true }); if (b.id === 'td') { m = monOf(Date.now()); day = ymd(Date.now()); cal(); } if (b.id === 'on') { startOn(day); go('/create'); } if (b.id === 'set') go('/set'); };
  return () => { alive = false; off.forEach(f => f()); offC.forEach(f => f()); offH(); un(); clearTimeout(un.t); el.onclick = null; };
}
