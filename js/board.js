// 같이 보기: 하루를 1시간씩, 모두 똑같은 크기 칸으로. 모임, 연인, 친구가 같은 화면을 쓴다
// 위: 묶음 고르기 / 가운데: 칸과 시각 / 아래: 날짜와 스물네 시간 막대
import { $, $$, set, node, html, raw, I, svg, fmt, toast, buzz, sheet, clamp, reduced, dayDiff } from './util.js';
import { store, why } from './store/index.js';
import { go, back } from './main.js';
import { av, showCover } from './ui.js';
import { burst } from './art/fx.js';
import { onArt, fontStr } from './art/engine.js';
import { drawDeco, moves } from './deco.js';
import { openCam } from './cam.js';
import { openStories } from './story.js';
import { envOf, headOf, phase, slotOf, hourTxt, dayWin, isDay } from './day.js';
import { cellsOf, cropOf, cornerOf, tuck, idle, idleWord, needIdle, skyCss } from './tiles.js';
import { LI, GN, getDeck, freshDeck, deckNow, onDeck, groupsOf, sharesTo, kday, hourOf, dayMs, faceWho } from './life.js';
import { faceOf } from './char.js';
const H = 36e5, DAY = 864e5, isV = m => ['clip', 'map'].includes(m.kind) && m.ext !== 'jpg';
const IC = { set: svg('<path d="M4 7.500h8.500M17.500 7.500H20M4 16.500h2.500M11.500 16.500H20"/><circle cx="15" cy="7.500" r="2.500"/><circle cx="9" cy="16.500" r="2.500"/>') };

// key: 'e:슬러그' 모임, 'c' 연인, 'f' 친구, 'm' 나만
const norm = (key, d) => key[0] === 'e' ? { key, d, ev: d.event, name: d.event.title, me: d.me.id, from: +new Date(d.from), to: +new Date(d.to), people: [...d.people.filter(p => p.id !== d.me.id), ...d.people.filter(p => p.id === d.me.id)], items: d.items, skew: +new Date(d.now) - Date.now() }
  : { key, d: { ...d, me: { id: d.people.at(-1)?.id }, people: d.people.map(p => ({ ...p, name: p.nickname })) }, name: GN[key], me: d.people.at(-1)?.id, from: dayMs(d.day), to: dayMs(d.day) + DAY, people: d.people.map(p => ({ ...p, name: p.nickname })), items: d.items, skew: +new Date(d.now) - Date.now() };

export async function loadBoard(r) { if (r.slug) { const [d] = await Promise.all([store.day(r.slug).catch(() => null), getDeck().catch(() => null)]); return d && norm('e:' + r.slug, d); } const k = await getDeck(); if (!k) return null; const G = groupsOf(k), g = G.includes(r.g) ? r.g : r.g === 'c' || r.g === 'f' ? null : G[0]; return g ? norm(g, await store.board(g, r.day)) : null; }

export function mountBoard(el, r, D) {
  if (!D) return void none(el, r); let G = D, drag = false, now = () => Date.now() + G.skew, alive = true, tm, day = clamp(dayMs(kday(now())), dayMs(kday(G.from)), dayMs(kday(G.to - 1))), slot = Math.min(slotOf(now()), G.to - H), live = slot === slotOf(now()), ph = null, page = null, thumbs = {}, maps = {}, un = () => {}, raf = 0, t0 = performance.now(), off = () => {}; if (!live) slot = lastSlot();
  function E() { return G.ev; } function tail() { return Math.min(slotOf(now()), G.to - H); } // 아래 줄보다 먼저 불릴 수 있어서 function 으로 둔다
  const mine = p => p.id === G.me, atSlot = (s, id) => G.items.filter(m => +new Date(m.slot) === s && (id == null || m.pid === id)), can = () => E() ? isDay(E(), now()) && G.d.me.going : now() < G.to;
  function lastSlot() { const L = G.items.map(m => +new Date(m.slot)); return L.length ? E() && phase(E(), now()) === 'over' ? Math.min(...L) : Math.max(...L) : E() ? clamp(slotOf(dayWin(E()).s), G.from, G.to - H) : Math.min(tail(), G.from + 12 * H); }
  el.className = 'bdx'; set(el, html`<div class="bd"><header class="bdh"><button class="cb" data-a="bk" aria-label="뒤로">${raw(I.back)}</button><div class="bdg" role="tablist" aria-label="묶음"></div><button class="cb" data-a="more" aria-label="더 보기"></button></header><div class="bdc"><div class="bdv"></div><button class="bdt" data-a="day" aria-label="날짜 고르기"><span></span></button></div><footer class="bdf"><div class="bdd"></div><div class="bds" role="slider" tabindex="0" aria-label="시각" aria-valuemin="0" aria-valuemax="23"><div class="bdk"></div><b class="bdn"></b></div></footer><i class="s-ed t blk"></i><i class="s-ed b blk"></i></div>`);
  const V = $('.bdv', el), card = $('.bdc', el), T = $('.bdt', el), bar = $('.bds', el), knob = $('.bdn', el);

  // ── 위: 묶음 ──
  function head() {
    const L = groupsOf(deckNow()), ev = [E() && { k: G.key, e: E() }, ...(head.ev || []).filter(e => 'e:' + e.slug !== G.key).map(e => ({ k: 'e:' + e.slug, e }))].filter(Boolean), all = [...ev, ...L.map(k => ({ k }))]; off(); const fs = []; $('.bdg', el).classList.toggle('one', all.length < 2);
    set($('.bdg', el), html`${all.map(({ k, e }) => html`<button role="tab" data-g="${k}" aria-selected="${k === G.key}" aria-label="${e ? e.title : GN[k]}">${e ? html`<canvas data-s="${e.slug}"></canvas>` : html`<i class="g-${k}">${raw(LI[k])}</i>`}<span class="cut">${e ? e.title : GN[k]}</span></button>`)}`); $$('.bdg canvas', el).forEach(c => { const e = ev.find(q => q.e.slug === c.dataset.s)?.e; if (e) fs.push(showCover(c, e.cover, { W: 84, square: true, still: true })); }); off = () => fs.forEach(f => f()); set($('[data-a=more]', el), raw(E() ? I.more : IC.set)); $('[data-a=more]', el).setAttribute('aria-label', E() ? '더 보기' : '일상 공유 설정'); $('.bdg [aria-selected=true]', el)?.scrollIntoView({ inline: 'center', block: 'nearest' });
  }
  store.tickets().then(L => { head.ev = L.filter(e => e.my.status === 'going' && isDay(e)).slice(0, 3); if (alive) head(); }).catch(() => {});

  // ── 가운데: 칸 ──
  const label = (p, m) => html`<span class="bn">${html`<span class="av"><img src="${faceOf(p)}" alt=""></span>`}<b class="cut">${mine(p) ? '나' : p.name}</b>${m && G.people.length < 3 ? html`<small class="num">${fmt.hm(m.at)}</small>` : ''}</span>`;
  function build() {
    const n = G.people.length, W = card.clientWidth, HH = card.clientHeight, many = n > 12, C = cellsOf(n, W, HH, 3), rowH = many ? C.w * 4 / 3 : C.h, cur = slot === slotOf(now()), hr = hourOf(slot), p0 = E() && phase(E(), now()), fresh = cur && can(), fill = E() && !cur && can() && slot <= tail();
    const box = node(html`<div class="bdp ${many ? 'many' : ''}" data-c="${C.c}" style="--c:${C.c};--rh:${rowH}px"></div>`), who = [];
    G.people.forEach((p, i) => {
      const M = atSlot(slot, p.id), m = M.at(-1), me = mine(p), w = p.way, on = E() || me || p.on !== false; let t;
      if (m) { t = node(html`<button class="bti" data-m="${m.id}" aria-label="${me ? '나' : p.name}, ${hourTxt(m.slot)}"><span class="bm"><img src="${thumbs[m.id] || ''}" alt=""></span><canvas></canvas>${label(p, m)}${M.length > 1 ? html`<em class="bx num">${M.length}</em>` : m.re.length ? html`<em class="bre"><img src="art/i/${m.re.at(-1).s}.webp" alt="">${m.re.length > 1 ? html`<b class="num">${m.re.length}</b>` : ''}</em>` : ''}</button>`); t._m = m; }
      else if (me && (fresh || fill)) { const ok = E() || G.key === 'm' || sharesTo(deckNow(), G.key); t = node(html`<button class="bti new" data-new="${ok ? slot : 'on'}" style="background:${raw(skyCss(hr + .5))}" aria-label="${ok ? `${hourTxt(slot)} 한 컷 올리기` : '내 일상도 보여주기'}"><i class="shr"><u></u></i><strong>${ok ? cur ? `${hourTxt(slot)} 한 컷` : '이 시간 채우기' : '내 하루도 보여주기'}</strong><small>${ok ? cur ? '움짤, 사진, 글로 남겨요' : '앨범에서 골라도 돼요' : `${G.key === 'c' ? '연인' : '고른 친구'}에게 공유를 켜요`}</small>${label(p)}</button>`); }
      else { const st = E() && cur && ['go', 'start'].includes(p0) && w ? w.state === 'here' ? { say: '도착!', dots: false, sleep: false } : { say: w.eta ? `가는 중, ${w.eta}분 뒤` : '가는 중', go: true, sleep: false } : !on ? { say: '아직 일상 공유를 안 켰어요', dots: false, sleep: false } : E() && cur && p0 !== 'over' ? { say: me ? '오늘은 구경 중' : '아직 안 올렸어요', dots: false, sleep: false } : E() && !['go'].includes(p0) && slot >= slotOf(dayWin(E()).s) ? { say: ['노느라 바쁜 중', '수다 떠는 중', '먹느라 바쁜 중', '찍는 걸 깜빡한 중', '분위기에 취한 중'][i % 5], sleep: false } : { say: idleWord(hr, i) }; t = node(html`<button class="bti no" data-u="${p.id}" aria-label="${me ? '나' : p.name}, ${st.say}"><canvas></canvas>${label(p)}${E() && cur && !me && can() && !['over'].includes(p0) ? html`<em class="bpk">콕</em>` : ''}</button>`); t._i = { who: faceWho(p), h: hr + .5, side: $('.bpk', t) ? 46 : 0, ...st }; who.push(t._i.who); }
      t.style.setProperty('--i', i); box.append(t);
    });
    if (!many) C.L.filter(q => q.spare).forEach((_, i, A) => { const t = node(html`<div class="bti sp" aria-hidden="true"><canvas></canvas></div>`); t._sp = i === A.length - 1 ? 'main' : 'side'; box.append(t); });
    needIdle(who); return { box, C, many };
  }
  // 빈자리(홀수일 때 남는 칸): 모임은 초대장, 나머지는 시각에 맞는 하늘과 날짜
  function spare(t) { const c = $('canvas', t); if (E()) { t.classList.add('cvr'); if (!t._off) t._off = showCover(c, E().cover, { W: Math.round(Math.max(t.clientWidth, t.clientHeight) * 1.6), square: true, still: true }); return; } const x = fit(c), w = t.clientWidth, h = t.clientHeight; x.clearRect(0, 0, w, h); idle(x, w, h, { h: hourOf(slot) + .5, bare: true, t: 1 }); const d = new Date(slot); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.font = fontStr('uil', Math.min(w, h) * .40); x.fillText(d.getDate(), w / 2, h * .47); x.font = fontStr('uis', Math.min(w, h) * .085); x.fillText(`${d.getMonth() + 1}월 ${'일월화수목금토'[d.getDay()]}요일`, w / 2, h * .72); }
  const fit = c => { const D = Math.min(2, devicePixelRatio || 1), w = c.clientWidth, h = c.clientHeight, x = c.getContext('2d'); if (c.width !== Math.round(w * D) || c.height !== Math.round(h * D)) { c.width = Math.round(w * D); c.height = Math.round(h * D); } x.setTransform(c.width / Math.max(1, w), 0, 0, c.height / Math.max(1, h), 0, 0); return x; };
  const env = () => (mountBoard.env = page.env ||= envOf(G.d));
  // 컷 하나를 칸에 맞춘다. 얹은 것은 원본 비율 그대로 그린 다음 칸 밖만 잘린다
  function lay(t) {
    const m = t._m, w = t.clientWidth, h = t.clientHeight, q = cropOf(m, w, h), b = $('.bm', t); b.style.cssText = `left:${q.x}px;top:${q.y}px;width:${q.w}px;height:${q.h}px`; t._q = q; if (!m.deco?.length) return; const n = $('.bn', t), nw = n.offsetWidth, nh = n.offsetHeight, a = n.offsetLeft, tw = T.offsetWidth, tm = [(card.clientWidth - tw) / 2 - t.offsetLeft, parseFloat(T.style.top) - 24 - t.offsetTop, tw, 48], bd = $('.bx,.bre', t), e = env(), S = [[a, h - nh - 9, nw, nh], [a, 9, nw, nh]];
    const i = bd && a + nw > w - 70 ? 0 : cornerOf(tuck(m, q, w, h, page.many ? [] : [tm], e), q, S, e); n.classList.toggle('tp', i === 1); t._d = tuck(m, q, w, h, [...(page.many ? [] : [tm]), S[i], ...(bd ? [[w - 9 - bd.offsetWidth, 9, bd.offsetWidth, 30]] : [])], e);
  }
  function deco(t, s) { const m = t._m; if (!m.deco?.length || !t._q) return; const x = fit($('canvas', t)), e = env(), q = t._q; x.clearRect(0, 0, t.clientWidth, t.clientHeight); x.save(); x.translate(q.x, q.y); e.cur = m.pid; e.map = maps[m.id] || null; drawDeco(x, q.w, q.h, t._d || m.deco, { t: s, env: e }); x.restore(); }
  async function media(P) {
    const N = $$('.bti[data-m]', P.box), L = N.map(t => t._m); if (!L.length) return; const big = P.C.w > 260 && !P.many; const mp = L.filter(m => !maps[m.id] && m.deco?.some(l => l.t === 'map' && l.m)); if (mp.length) store.dayUrls(mp, 'm', (m, u) => { maps[m.id] = u; const t = N.find(q => q._m === m); if (t?.isConnected) deco(t, 1.4); }).catch(() => {});
    store.dayUrls(L.filter(m => !thumbs[m.id]), 't', (m, u) => { thumbs[m.id] = u; const t = N.find(q => q._m === m), i = t && $('.bm img', t); if (i && !t._v) i.src = u; }).catch(() => {});
    store.dayUrls(L, big ? 'v' : 's', (m, u) => { const t = N.find(q => q._m === m); if (!t?.isConnected || t._v) return; const b = $('.bm', t); if (!isV(m)) { t._v = 1; const i = $('img', b); i.src = u; return; } const v = document.createElement('video'); v.muted = v.loop = v.playsInline = v.autoplay = true; for (const a of ['muted', 'playsinline', 'loop', 'autoplay']) v.setAttribute(a, ''); v.disableRemotePlayback = true; v.onplaying = () => v.classList.add('on'); v.src = u; b.append(v); t._v = v; v.play().catch(() => {}); }).catch(e => console.warn(e));
  }
  const drop = P => { $$('video', P.box).forEach(v => { v.pause(); v.removeAttribute('src'); v.load?.(); }); $$('.bti.sp', P.box).forEach(t => t._off?.()); P.box.remove(); };
  function show(dir = 0) {
    const old = page, P = page = build(); V.append(P.box); T.style.top = (P.C.r === 1 || P.many ? 34 : P.C.seam) + 'px'; $$('.bti', P.box).forEach(t => { if (t._m) { lay(t); deco(t, 1.4); } else if (t._sp) spare(t); }); media(P); tick(); if (!reduced() && dir != null) { P.box.style.setProperty('--d', dir); P.box.classList.add('ent'); } if (old) { old.box.classList.add('lev'); old.box.style.setProperty('--d', dir || 0); setTimeout(() => drop(old), reduced() || dir == null ? 0 : 380); }
    const cur = slot === slotOf(now()), O = $$('span', T), s = O.pop(), txt = hourTxt(slot); O.forEach(q => q.remove()); T.classList.toggle('live', cur); if (s.textContent !== txt) { const b = node(html`<span style="--d:${dir || 1}">${txt}</span>`); if (reduced() || !s.textContent || drag) s.replaceWith(b); else { s.className = 'tgo'; s.style.setProperty('--d', dir || 1); T.append(b); b.classList.add('tco'); setTimeout(() => s.remove(), 300); } } T.setAttribute('aria-label', `${txt}, 날짜 고르기`); foot();
  }

  // ── 아래: 날짜와 시간 막대 ──
  // 바뀐 것이 있을 때만 다시 그린다. 누르는 중에 단추가 바뀌면 누른 게 사라진다
  const same = {}, put = (q, h) => { const s = h.__html ?? String(h); if (same[q] === s) return; same[q] = s; set($(q, el), h); };
  function foot() {
    const e = E(), n = dayDiff(slot), d = new Date(slot), dt = `${n === 0 ? '오늘, ' : n === -1 ? '어제, ' : ''}${d.getMonth() + 1}월 ${d.getDate()}일 ${'일월화수목금토'[d.getDay()]}요일`, h = e && headOf(e, now()), p = e && phase(e, now()), act = e ? G.d.way && p !== 'over' ? ['way', I.pin, '가는 길'] : ['end', 'over'].includes(p) && G.items.length ? ['reel', I.play, '모임 영상'] : null : null, d0 = dayMs(kday(slot)), pv = d0 > (e ? dayMs(kday(G.from)) : 0), nx = d0 + DAY < (e ? G.to : now());
    put('.bdd', html`<button class="ar" data-a="pd" aria-label="전날" ${pv ? '' : 'disabled'}>${raw(I.back)}</button><button class="bdy" data-a="day"><strong>${dt}</strong>${h ? html`<small class="cut">${h.p === 'go' || h.p === 'on' ? h.s : h.b}</small>` : ''}</button><button class="ar" data-a="nd" aria-label="다음 날" ${nx ? '' : 'disabled'}>${raw(I.fwd)}</button>${act ? html`<button class="bda" data-a="${act[0]}">${raw(act[1])}${act[2]}</button>` : ''}`); $('.bdd', el).classList.toggle('ac', !!act);
    const hr = hourOf(slot), mx = tail(), K = Array.from({ length: 24 }, (_, i) => { const s = d0 + i * H, L = atSlot(s); return html`<i class="${s > mx || s < G.from ? 'fut' : ''} ${L.length ? 'on' : ''} ${L.some(m => m.pid === G.me) ? 'my' : ''}" style="--n:${Math.min(5, new Set(L.map(m => m.pid)).size)}"></i>`; }); put('.bdk', html`${K}`); bar.style.setProperty('--h', hr); bar.dataset.k = G.key[0]; knob.textContent = hr; bar.setAttribute('aria-valuenow', hr); bar.setAttribute('aria-valuetext', hourTxt(slot));
  }

  function goto(s, dir) { s = clamp(s, G.from, tail()); if (s === slot) return false; const d = dir ?? Math.sign(s - slot); slot = s; live = s === slotOf(now()); buzz(5); show(d); return true; }
  async function setDay(k) { if (E()) { const a = dayMs(k); goto(clamp(a + hourOf(slot) * H, G.from, tail())); return; } if (dayMs(k) > now()) return; const hr = hourOf(slot), d = await store.board(G.key, k).catch(x => { toast(why(x)); return null; }); if (!d || !alive) return; const dir = Math.sign(dayMs(k) - dayMs(kday(slot))) || null; G = norm(G.key, d); const L = G.items.map(m => +new Date(m.slot)), want = G.from + hr * H; slot = Math.min(L.includes(want) || !L.length ? want : L.reduce((a, b) => Math.abs(b - want) < Math.abs(a - want) ? b : a), tail()); live = slot === slotOf(now()); show(dir); }
  const step = n => { const s = slot + n * H; if (s > tail()) return bump(n); if (s < G.from) { if (E()) return bump(n); return setDay(kday(G.from - H)).then(() => { goto(G.to - H); }); } if (s >= G.to) return E() ? bump(n) : setDay(kday(G.to)).then(() => goto(G.from)); goto(s); };
  const bump = n => { if (reduced()) return; card.animate([{ transform: 'none' }, { transform: `translateX(${-n * 14}px)` }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.3,1.4,.5,1)' }); buzz(8); };

  // ── 그리기: 캐릭터와 움직이는 스티커 ──
  let last = 0; function tick() { cancelAnimationFrame(raf); const f = t => { if (!alive) return; raf = requestAnimationFrame(f); if (t - last < 42 || document.hidden) return; last = t; const s = reduced() ? 1 : (t - t0) / 1000; $$('.bti', page.box).forEach(q => { if (q._i) { const c = $('canvas', q), x = fit(c); if (c.width > 2) idle(x, q.clientWidth, q.clientHeight, { ...q._i, t: s + (q._i.who.name?.length || 0) * .7 }); } else if (q._m && moves(q._m.deco)) deco(q, s); }); if (reduced()) cancelAnimationFrame(raf); }; raf = requestAnimationFrame(f); }
  const unArt = onArt(() => { clearTimeout(unArt.t); unArt.t = setTimeout(() => alive && page && $$('.bti', page.box).forEach(t => t._m ? deco(t, 1.4) : t._sp && !E() && spare(t)), 120); });

  // ── 새로 읽기 ──
  const sig = g => JSON.stringify([g.items.map(m => [m.id, m.deco, m.re, m.c, m.f, m.reel]), g.people.map(p => [p.id, p.name, p.avatar, p.char, p.on, p.way]), g.d.open, g.d.way]);
  async function pull(to) { const jump = typeof to === 'number' ? to : 0; clearTimeout(tm); // 다른 화면이 끝나고 부를 때 딸려 오는 값은 버린다
    if (!alive) return; if (document.visibilityState === 'visible') { const k = G.key, n = await (E() ? store.day(E().slug) : store.board(k, kday(G.from))).catch(() => null); if (n && alive && k === G.key) { const g = norm(k, n), ch = sig(g) !== sig(G); G = g; if (jump) slot = jump; if (ch || jump) show(null); else foot(); } } state(); tm = setTimeout(pull, G.d.way ? 14000 : 40000); }
  function state() { const e = E(); if (!e) return; const p = phase(e, now()), was = ph; ph = p; if (p === 'start' && was !== 'start') { let seen; try { seen = sessionStorage.getItem('gak:st' + e.slug); sessionStorage.setItem('gak:st' + e.slug, '1'); } catch {} if (!seen || was === 'go') kick(e); } if (was && was !== p) show(null); }
  function kick(e) { const n = node(html`<div class="dgo blk" role="status"><b>모임 시작!</b><span>${e.title}</span></div>`); document.body.append(n); buzz([20, 60, 20, 60, 40]); setTimeout(() => burst(innerWidth / 2, innerHeight * .42, { n: 110, power: 1.25 }), 260); setTimeout(() => n.classList.add('off'), 2000); setTimeout(() => n.remove(), 2600); }
  function listen() { un(); const later = () => { clearTimeout(tm); tm = setTimeout(pull, 350); }; un = E() ? store.subscribe(E().slug, m => { if (m.kind === 'poke' && m.to === G.me) { toast(`${m.name}: ${m.message}`, 'gamza'); buzz([14, 50, 14]); return; } if (['daily', 'way', 'change', 'join'].includes(m.kind)) later(); }) : store.onMine(() => { freshDeck(); later(); }); }
  const hourTk = setInterval(() => { const s = slotOf(now()); if (live && s !== slot && s < G.to) { slot = s; show(1); } else if (live && s >= G.to && !E()) setDay(kday(now())); state(); if (E()) foot(); }, 5000);

  // ── 올리기, 넘겨 보기 ──
  const shoot = (s, file) => { if (!can()) return toast('지금은 올릴 수 없어요'); const f = () => openCam({ ...G.d, group: G.key }, { slot: s, file, done: ok => { if (ok) { toast(`${hourTxt(s)} 한 컷을 올렸어요`, 'gamza'); burst(innerWidth / 2, innerHeight * .5, { n: 46 }); } freshDeck(); pull(s); } }), had = atSlot(s, G.me).filter(m => E() || !m.ev).at(-1); if (had) { const q = sheet({ title: `${hourTxt(s)} 컷을 바꿀까요?`, cls: 'over', body: html`<p class="sub" style="margin-bottom:16px">1시간에 한 컷이에요. 새로 올리면 지금 컷은 사라져요.</p><button class="btn" id="y">새로 찍기</button><button class="btn line" data-x style="margin-top:8px">그대로 둘게요</button>` }); $('#y', q.body).onclick = () => { q.close(); f(); }; } else f(); };
  const play = id => { const O = G.people.map(p => p.id), L = G.items.slice().sort((a, b) => new Date(a.slot) - new Date(b.slot) || O.indexOf(a.pid) - O.indexOf(b.pid)); if (!L.length) return toast('아직 올라온 컷이 없어요'); openStories(G.d, L, id ? L.findIndex(m => m.id === id) : 0, { slug: E()?.slug, g: G.key, onChange: pull, again: s => shoot(s) }); };
  async function turnOn() { const { shareOn } = await import('./shareset.js'); if (await shareOn(G.key)) { await freshDeck(); pull(); } }
  function menu() {
    if (!E()) return go('/set/life'); const e = E(), p = phase(e, now()), on = can(), way = G.d.loc && now() < dayWin(e).s + H && e.status !== 'canceled', b = (k, i, t, s) => html`<button data-k="${k}">${raw(i)}<span class="grow">${t}${s ? html`<small>${s}</small>` : ''}</span></button>`;
    const s = sheet({ title: e.title, cls: 'over', body: html`<div class="mlist">${b('iv', I.ticket, '초대장 보기')}${way ? b('way', I.pin, '가는 길', G.d.way ? '서로 어디쯤인지 봐요' : `${fmt.time(dayWin(e).s - 2 * H)}에 열려요`) : ''}${on ? b('ch', I.men, '오늘 캐릭터', G.d.me.char ? '바꾸거나 지워요' : '오늘 옷 그대로 만들어요') : ''}${on ? b('lb', I.img, '앨범에서 올리기') : ''}${G.items.length ? html`${b('pl', I.play, '이어보기', `${G.items.length}컷을 차례대로`)}${b('reel', I.cam, '모임 영상 만들기', '초대장이 열리고 우리 하루가 나와요')}` : ''}</div>` });
    s.body.onclick = q => { const k = q.target.closest('[data-k]')?.dataset.k; if (!k) return; s.close(); act(k); };
  }
  const pick = () => { const i = node('<input type="file" accept="image/*,video/*" hidden>'); el.append(i); i.onchange = () => { const f = i.files[0]; i.remove(); if (f) shoot(live ? slot : tail(), f); }; i.click(); };
  async function act(a) { const e = E();
    if (a === 'bk') return back(e ? '/e/' + e.slug : '/'); if (a === 'more') return menu(); if (a === 'iv') return go('/e/' + e.slug); if (a === 'way') return go(`/e/${e.slug}/way`); if (a === 'reel') return import('./reel.js').then(m => m.openReel(e.slug, G.d)); if (a === 'ch') return import('./charmake.js').then(m => m.dayChar(G.d, e.slug, pull)); if (a === 'lb') return pick(); if (a === 'pl') return play();
    if (a === 'pd') return setDay(kday(dayMs(kday(slot)) - DAY)); if (a === 'nd') return setDay(kday(dayMs(kday(slot)) + DAY)); if (a === 'day') { const { pickDay } = await import('./cal.js'), k = await pickDay({ g: e ? null : G.key, at: kday(slot), from: e ? kday(G.from) : null, to: e ? kday(G.to - 1) : kday(now()), days: e && G.items }); if (k && alive) setDay(k); }
  }
  let sw = null; card.addEventListener('pointerdown', q => { sw = q.isPrimary ? { x: q.clientX, y: q.clientY, t: performance.now() } : null; }); card.addEventListener('pointerup', q => { if (!sw) return; const dx = q.clientX - sw.x, dy = q.clientY - sw.y; if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.4) { el._sw = performance.now(); step(dx < 0 ? 1 : -1); } sw = null; }); card.addEventListener('pointercancel', () => { sw = null; });
  el.onclick = async q => {
    if (performance.now() - (el._sw || -1e4) < 350) return; const b = q.target.closest('button'); if (!b) return; const k = b.dataset; if (k.a) return act(k.a); if (k.g) { if (k.g === G.key) return E() ? go('/e/' + E().slug) : null; buzz(8); return turn(k.g); }
    if (k.new === 'on') return turnOn(); if (k.new) return shoot(+k.new); if (k.m) return play(k.m); if (k.u) { b.animate?.([{ transform: 'none' }, { transform: 'scale(.97)' }, { transform: 'none' }], { duration: 260 }); const p = G.people.find(z => z.id === k.u); if (E() && $('.bpk', b)) { buzz(12); $('.bpk', b).remove(); store.poke(E().slug, p.id, phase(E(), now()) === 'go' ? '어디야?' : `${hourTxt(slot)} 한 컷 찍자`).then(() => toast(`${p.name}님을 콕 찔렀어요`, 'fire')).catch(x => toast(why(x))); } }
  };
  // 묶음 바꾸기: 화면은 그대로 두고 칸만 바꾼다
  async function turn(key) { const s0 = slot, n = await (key[0] === 'e' ? store.day(key.slice(2)) : store.board(key, kday(s0) === kday(now()) ? null : kday(s0))).catch(x => { toast(why(x)); return null; }); if (!n || !alive) return; G = norm(key, n); slot = clamp(s0, G.from, tail()); live = slot === slotOf(now()); ph = null; head(); show(0); listen(); state(); history.replaceState(history.state, '', key[0] === 'e' ? `#e-${key.slice(2)}-day` : '#day-' + key); clearTimeout(tm); tm = setTimeout(pull, 20000); }
  // 시간 막대: 끌면 그 시간으로
  const at = q => { const b = $('.bdk', bar).getBoundingClientRect(); return dayMs(kday(slot)) + clamp(Math.floor((q.clientX - b.left) / b.width * 24), 0, 23) * H; }; bar.addEventListener('pointerdown', q => { drag = true; bar.setPointerCapture(q.pointerId); bar.classList.add('dr'); goto(at(q)); }); bar.addEventListener('pointermove', q => { if (drag) goto(at(q)); }); const up = () => { drag = false; bar.classList.remove('dr'); }; bar.addEventListener('pointerup', up); bar.addEventListener('pointercancel', up);
  const key = q => { if (document.querySelector('.cmx,.sheet-wrap')) return; if (q.key === 'ArrowRight') step(1); if (q.key === 'ArrowLeft') step(-1); }; addEventListener('keydown', key); const rs = () => { clearTimeout(rs.t); rs.t = setTimeout(() => alive && show(null), 160); }; addEventListener('resize', rs);
  const offDeck = onDeck(() => alive && head()); head(); show(null); listen(); { const p0 = E() && phase(E(), now()); ph = p0 === 'start' ? null : p0; state(); } tm = setTimeout(pull, 12000); setTimeout(() => alive && store.dayUrls(G.items, 't', (m, u) => { thumbs[m.id] = u; }).catch(() => {}), 900);
  if (E() && isDay(E(), now()) && G.d.me.going && !G.d.me.char) { let k; try { k = localStorage.getItem('gak:dc' + E().slug); localStorage.setItem('gak:dc' + E().slug, '1'); } catch {} if (!k) setTimeout(() => alive && E() && import('./charmake.js').then(m => m.askDayChar(G.d, E().slug, pull)), 900); }
  return () => { alive = false; un(); offDeck(); off(); unArt(); clearTimeout(unArt.t); clearTimeout(tm); clearInterval(hourTk); cancelAnimationFrame(raf); removeEventListener('keydown', key); removeEventListener('resize', rs); if (page) drop(page); el.onclick = null; };
}
// 아직 볼 수 없는 사람에게
function none(el, r) {
  if (r.slug) { toast('각 잡은 사람만 볼 수 있어요'); return setTimeout(() => go('/e/' + r.slug, { replace: true })); } const g = r.g === 'f' ? 'f' : 'c', real = store.me() && !store.me().guest; el.className = 'bdx'; set(el, html`<div class="bd"><header class="bdh"><button class="cb" data-a="bk" aria-label="뒤로">${raw(I.back)}</button><span class="grow"></span></header><div class="bdz"><img src="art/h/${g === 'c' ? 'heart' : 'duck'}.webp" alt=""><h2>${!real ? '가입하면 쓸 수 있어요' : g === 'c' ? '연인과 하루를 나눠요' : '친구와 하루를 나눠요'}</h2><p>${!real ? '연인이나 친구와 1시간마다 서로의 하루를 볼 수 있어요' : g === 'c' ? '연인을 연결하면 서로의 지금이 1시간마다 보여요' : '나에게 하루를 보여주는 친구가 생기면 여기에 모여요'}</p><button class="btn" data-a="go">${!real ? '가입하거나 로그인' : g === 'c' ? '연인 연결하기' : '일상 공유 설정'}</button></div></div>`);
  el.onclick = async q => { const a = q.target.closest('button')?.dataset.a; if (a === 'bk') back('/'); if (a === 'go') { if (!real) { const { login } = await import('./auth.js'); if (await login('일상 공유는 가입하고 쓸 수 있어요')) go('/day/' + g, { replace: true }); return; } go(g === 'c' ? '/set/mate' : '/set/life'); } };
}
