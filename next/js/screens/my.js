// 티켓북: 다가오는 티켓, 지난 각, 출석률, 계좌
import { $, $$, set, html, raw, I, fmt, dday, won } from '../util.js';
import { store } from '../store/index.js';
import { go, dock } from '../main.js';
import { av, hydrate, palVars } from '../ui.js';
import { login } from '../auth.js';
import { openProfile } from '../profile.js';
import { ticketCanvas, objOf, TK } from '../art/tickets.js';
import { onArt } from '../art/engine.js';
export const load = () => store.tickets();
export function mount(el, _, L) {
  L ||= []; el.className = 'home my'; const me = store.me(), end = e => +new Date(e.ends_at || +new Date(e.starts_at) + 6 * 36e5) < Date.now() || e.status === 'completed', up = L.filter(e => !end(e) && e.status !== 'canceled'), old = L.filter(end).reverse(); let off = [];
  const st = e => e.my.pending ? `대기 ${e.my.pending}명` : e.my.owe ? '정산 전' : { maybe: '재는 중', pending: '승인 대기', waitlist: '대기 중' }[e.my.status] || ''; // 티켓 오른쪽 작은 글씨
  const pct = me ? Math.round(me.attended / Math.max(1, me.attended + me.noshow) * 100) : 0;
  set(el, html`<header class="nv"><h1>티켓북</h1><button class="gb1" id="set" aria-label="설정">${raw(I.gear)}</button></header>
  ${me ? html`<section class="pad"><button class="prof" id="pf">${av(me.avatar)}<span class="grow"><strong>${me.nickname}</strong><small>${me.guest ? '프로필 바꾸기' : '프로필 바꾸기'}</small></span>${raw(I.fwd)}</button><div class="stats"><div><b class="num">${me.attended ? pct + '%' : '-'}</b><span>출석률</span></div><div><b class="num">${me.attended}</b><span>참석한 각</span></div><div class="${me.noshow ? 'bad' : 'good'}"><b class="num">${me.noshow}</b><span>노쇼</span></div></div></section>` : html`<section class="pad"><div class="empty"><img src="art/h/gamza.webp" alt=""><h3>로그인하면 티켓이 모여요</h3><p>참석한 모임, 사진, 출석률이 여기 쌓여요.</p><button class="btn sm" id="lg">로그인</button></div></section>`}
  ${up.length ? html`<section class="sec pad"><h2>다가오는 각</h2><div class="wallet" style="--n:${up.length}">${up.map((e, i) => html`<button data-e="${e.slug}" style="--i:${i};${palVars(e.cover)}" aria-label="${e.title}"><span class="wh"><canvas data-cv="${e.slug}"></canvas><span class="grow"><strong class="cut">${e.title}</strong><small class="cut">${fmt.near(e.starts_at)} ${fmt.time(e.starts_at)}, ${e.template_type === 'taxi' ? `${e.location_name} → ${e.meta_json?.destination}` : e.location_name}</small></span><span class="wr"><b>${dday(e)}</b>${st(e) ? html`<small>${st(e)}</small>` : ''}</span></span>${i === up.length - 1 ? html`<span class="wt"></span>` : ''}</button>`)}</div></section>` : me ? html`<section class="sec pad"><div class="empty"><img src="art/h/pigeon.webp" alt=""><h3>다가오는 각이 없어요</h3><p>오늘 한잔 각? 먼저 불러봐요.</p><button class="btn sm" id="nw">각 잡기</button></div></section>` : ''}
  ${old.length ? html`<section class="sec pad"><h2>지난 각</h2><div class="olds">${old.map(e => html`<button data-e="${e.slug}"><canvas data-cv="${e.slug}"></canvas><strong class="cut">${e.title}</strong><small class="${e.my.owe ? 'due' : ''}">${e.my.owe ? `보낼 돈 ${won(e.my.owe)}` : e.photos ? `필름 ${e.photos}장` : fmt.short(e.starts_at)}</small></button>`)}</div></section>` : ''}`);
  const put = () => $$('.wallet button:last-child', el).forEach(b => { const e = up.at(-1), T = TK[objOf(e)] || TK.magazine, D = Math.min(3, devicePixelRatio || 1); $('.wt', b).replaceChildren(ticketCanvas(280 * T.w / T.h * D, objOf(e), e, { ...e.my }, {})); }); put(); const un = onArt(() => { clearTimeout(un.t); un.t = setTimeout(() => el.isConnected && put(), 250); }); off = hydrate(el, s => L.find(e => e.slug === s)?.cover);
  const edit = () => openProfile({ money: true, onDone: () => go('/my', { replace: true }) });
  el.onclick = async q => { const b = q.target.closest('button'); if (!b) return; if (b.dataset.e) go('/e/' + b.dataset.e, { cover: $('canvas[width]', b)?.closest('.olds') ? $('canvas', b) : null }); if (b.id === 'pf') edit(); if (b.id === 'lg') (await login()) && go('/my', { replace: true }); if (b.id === 'nw') go('/create'); if (b.id === 'set') go('/set'); };
  return () => { off.forEach(f => f()); un(); clearTimeout(un.t); el.onclick = null; };
}
