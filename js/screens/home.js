// 홈: 초대장 고르기가 첫 화면. 그 아래 N/1, 지금 모이는 각
import { $, $$, set, html, raw, I, clamp, buzz, reduced } from '../util.js';
import { store } from '../store/index.js';
import { go, openNotis } from '../main.js';
import { logo } from '../ui.js';
import { kindBy } from '../kinds.js';
import { potRow, flipLike } from '../pot.js';
import { gallery } from '../studio.js';
import { designOf } from '../art/designs.js';
import { startWith } from './create.js';
const PICK = ['fcake', 'fnew', 'fphoto', 'fwine', 'fsun', 'fbow', 'fclub', 'fpool', 'ftulip', 'fdusk', 'fgold', 'fcherry', 'fpearl', 'hb', 'four', 'disco'];
const QUICK = ['taxi', 'concert', 'match', 'tag', 'fries', 'focus', 'escape'];
let cur = 0;
export const load = () => store.feed();
export function mount(el, _, feed) {
  el.className = 'home'; let all = feed || []; const D = PICK.map(designOf).filter(Boolean);
  set(el, html`<div class="aura" aria-hidden="true"><i></i><i></i><i></i></div>
  <header class="top"><span class="grow">${logo()}</span><button class="ib" id="tk" aria-label="채팅" style="position:relative">${raw(I.chat)}<i class="dot" hidden></i></button><button class="ib" id="bell" aria-label="알림" style="position:relative">${raw(I.bell)}<i class="dot" hidden></i></button></header>
  <h1 class="pad">어떤 초대장<br>보낼까?</h1>
  <div class="flow dz" tabindex="0" aria-label="초대장 디자인">${D.map(d => html`<button data-d="${d.id}" aria-label="${d.name} 디자인" style="--r:${d.r}"><canvas></canvas></button>`)}</div>
  <div class="dza"><button class="btn sm" id="use">이걸로 만들기</button><button class="btn sm line" id="more">디자인 더 보기</button></div>
  <section class="sec pad"><h2>어떤 팟 열까?</h2><div class="kq">${QUICK.map(kindBy).map(k => html`<button data-k="${k.id}"><img src="art/i/${k.icon}.webp" alt="" width="58" height="58"><span>${k.name.split('·')[0].replace('공연장 ', '').replace(' 모임', '')}</span></button>`)}<button data-k=""><i>${raw(I.grid)}</i><span>전체 보기</span></button></div></section>
  <section class="sec pad"><button class="n1t" id="n1"><span class="grow"><strong>N/1 정산</strong><small>쓴 돈만 적으면 바로 나눠줘요</small></span><b aria-hidden="true">÷</b></button></section>
  <section class="sec pad"><div class="row fdh"><h2 class="grow">지금 구하는 팟</h2><button class="chip" id="fnd">${raw(I.find)}팟 찾기</button></div><div id="wall"></div>${store.mode === 'demo' ? html`<p class="sub" style="text-align:center;font-size:14px;margin-top:18px">데모예요. 보이는 사람과 모임은 모두 만든 예시예요.</p>` : ''}</section>`);
  // 디자인 넘겨보기
  const fl = $('.flow', el), it = $$('button', fl); let raf = 0, last = -1; const now = new Date(); now.setHours(19, 0, 0, 0);
  gallery(fl, { template_type: 'party', title: '오늘 한잔 각?', starts_at: now.toISOString(), location_name: '우리집', host: { nickname: store.me()?.nickname || '나' }, meta_json: {} }, Math.min(900, Math.round(300 * Math.min(3, devicePixelRatio || 1))));
  const lay = () => { raf = 0; const c = fl.scrollLeft + fl.clientWidth / 2; let bi = 0, bd = 1e9; it.forEach((b, i) => { const d = (b.offsetLeft + b.offsetWidth / 2 - c) / b.offsetWidth, a = Math.abs(d); if (a < bd) { bd = a; bi = i; } if (!reduced()) { const q = clamp(d, -1.6, 1.6); b.style.transform = `translateX(${-q * 5}%) translateY(${Math.min(1.4, a) * 12}px) scale(${1 - Math.min(1, a) * .1}) rotate(${q * 2.4}deg)`; } b.style.zIndex = 20 - Math.round(a * 4); }); if (bi !== last) { last = cur = bi; D[bi].glow.slice(0, 3).forEach((v, i) => el.style.setProperty('--a' + (i + 1), v)); } };
  fl.addEventListener('scroll', () => raf ||= requestAnimationFrame(lay), { passive: true }); requestAnimationFrame(() => { fl.scrollLeft = cur * it[0].offsetWidth; lay(); }); fl.onkeydown = e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) it[clamp(cur + d, 0, it.length - 1)].scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); };
  const use = k => { buzz(12); startWith(k); go('/create'); };
  // 구하는 팟: 마감이 가까운 것부터 네 개
  const wall = () => set($('#wall', el), all.length ? html`${all.slice(0, 4).map(potRow)}<button class="btn line" id="fnd2" style="margin-top:10px">${all.length > 4 ? `${all.length}개 모두 보기` : '날짜별로 찾아보기'}</button>` : html`<div class="calm"><p>아직 올라온 팟이 없어요</p><small>이틀 뒤 공연장 택시처럼 미리 올려두면 같이 갈 사람이 찾아와요</small><button class="btn sm" id="ps" style="margin:14px auto 0">팟 구하기</button></div>`); wall();
  const reload = async () => { const n = await store.feed().catch(() => null); if (!n || !el.isConnected) return; all = n; wall(); };
  let tm; const un = store.onFeed(s => { clearTimeout(tm); tm = setTimeout(() => el.isConnected && reload(s), 400); });
  store.notis().then(n => { const d = $('#bell .dot', el); if (d) d.hidden = !n.some(x => !x.read_at); }).catch(() => {}); store.chats().then(L => { const d = $('#tk .dot', el); if (d) d.hidden = !L.some(c => c.unread); }).catch(() => {});
  el.onclick = async e => {
    const lk = e.target.closest('[data-like]'), c = e.target.closest('[data-e]'), d = e.target.closest('[data-d]'), id = e.target.closest('button')?.id;
    if (d) { const i = it.indexOf(d); return i === cur ? use(d.dataset.d) : d.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); }
    if (lk) return flipLike(all.find(z => z.slug === lk.dataset.like), lk); if (c) return go('/e/' + c.dataset.e); const kd = e.target.closest('[data-k]'); if (kd) { buzz(8); if (kd.dataset.k) startWith(null, kd.dataset.k); return go('/create'); }
    if (id === 'use') use(D[cur].id); if (id === 'more') go('/create'); if (id === 'n1') go('/n1'); if (id === 'bell') openNotis();
    if (id === 'fnd' || id === 'fnd2') go('/find'); if (id === 'ps') go('/post'); if (id === 'tk') go('/talk');
  };
  return () => { un(); clearTimeout(tm); el.onclick = null; };
}
