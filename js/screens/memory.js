// 모임 하나의 추억: 사진, 한줄평, 편지, 그날의 모임 정보
import { $, $$, set, node, html, raw, I, fmt, won, left, toast, buzz, sheet } from '../util.js';
import { store, why } from '../store/index.js';
import { go, back } from '../main.js';
import { av, palVars, hydrate, spr, GENRE } from '../ui.js';
import { kindOf } from '../kinds.js';
import { catIcon, pickCat } from '../cats.js';
import { hourTxt } from '../day.js';
import { addSheet, viewer, openLetter, writeLine, shrink, paper, stk } from '../memory.js';
export const load = async r => { try { return await store.memory(r.slug); } catch (e) { if (/not_member/.test(e.message)) return { no: true }; throw e; } };
const day = d => { d = new Date(d); return `${d.getFullYear()}년 ${fmt.date(d)}`; };
// 두 줄로 나눠 담는다. 긴 네컷도 자르지 않는다
const cols = L => { const C = [[], []], H = [0, 0]; L.forEach(m => { const k = H[0] <= H[1] ? 0 : 1; C[k].push(m); H[k] += (m.h || 4) / (m.w || 3) + .03; }); return C; };
export function mount(el, r, D) {
  const slug = r.slug; if (!D || D.no) { set(el, html`<div class="empty" style="padding-top:26vh"><img src="art/h/cat.webp" alt=""><h3>${D ? '온 사람만 볼 수 있는 추억이에요' : '추억을 못 불러왔어요'}</h3><p>${D ? '초대장에서 참석한 사람이면 같은 이름으로 들어와 주세요.' : '잠시 뒤 다시 열어주세요.'}</p><button class="btn sm" id="iv">초대장 열기</button></div>`); $('#iv', el).onclick = () => go('/e/' + slug, { replace: true }); return; }
  let d = D, alive = true, tm, tick, off = [], up = null, drawn = {}, seq = 0; const e = () => d.event, k = kindOf(e()); el.className = 'mem';
  const root = node(html`<div class="mm" style="${raw(palVars(e().cover))}"><i class="mbg" aria-hidden="true"></i><header class="nv"><button class="gb1" id="bk" aria-label="뒤로">${raw(I.back)}</button><span class="grow"></span><button class="gbt" id="iv">초대장</button></header><div class="pad mh"><p>${day(e().starts_at)}</p><h1>${e().title}</h1><div class="mhp"><span class="faces">${d.people.slice(0, 6).map(p => av(p.avatar))}</span><small class="cut">${e().location_name}, ${d.people.length}명</small></div><div class="mch2"><button class="chip mct" id="ct"></button></div></div><div id="dy"></div><div id="ph"></div><div id="ln"></div><div id="lt"></div><div id="fm"></div><div id="nf"></div></div>`), add = node(html`<div class="mad"><button class="btn" id="ad">${raw(I.plus)}추억 추가</button></div>`); el.append(root);
  const sec = (id, h) => { const s = h?.__html ?? ''; if (drawn[id] === s) return false; drawn[id] = s; set($('#' + id, root), h || ''); return true; };
  const photos = () => d.items.filter(m => m.kind === 'photo' || m.kind === 'cut').reverse(), film = () => d.film.map(f => ({ ...f, film: true }));
  const seen = (() => { try { return new Set(JSON.parse(localStorage.getItem('gak:lt') || '[]')); } catch { return new Set(); } })(), see = id => { seen.add(id); try { localStorage.setItem('gak:lt', JSON.stringify([...seen].slice(-300))); } catch {} };
  async function draw() {
    const my = ++seq, P = photos(), F = film(), [u, uf] = await Promise.all([store.memUrls(P, true).catch(() => ({})), store.memUrls(F.slice(0, 8), true).catch(() => ({}))]); if (!alive || my !== seq) return;
    const G = up ? up.L.filter(q => !q.ok).map(q => ({ ...q, ghost: 1 })) : [], C = cols([...G, ...P]), tile = m => m.ghost ? html`<span class="gt" style="aspect-ratio:${m.w}/${m.h}"><img src="${m.url}" alt=""><i></i></span>` : html`<button data-p="${m.id}" style="aspect-ratio:${m.w || 3}/${m.h || 4}" aria-label="${m.name}님이 남긴 사진"><img src="${u[m.id] || ''}" alt="" loading="lazy">${m.re.length ? html`<b class="hr">${stk(m.re[0].s, 22)}${m.re.length > 1 ? m.re.length : ''}</b>` : ''}</button>`;
    sec('ph', P.length + G.length ? html`<div class="mg ${P.length + G.length === 1 ? 'one' : ''}">${C.map(L => html`<div>${L.map(tile)}</div>`)}</div>` : html`<button class="mz" id="m0">${spr('camera', 150)}<strong>첫 사진을 올려주세요</strong><span>같이 찍은 사진, 인생네컷 다 좋아요</span></button>`);
    const N = d.items.filter(m => m.kind === 'line'), mineN = N.some(m => m.mine);
    sec('ln', html`<section class="pad ms"><h2>한줄평</h2><div class="nts">${N.map((m, i) => html`<div class="nt" style="${raw(paper(m.look))}">${stk(m.sticker, 58)}<p>${m.content || ''}</p><small>${m.name}</small>${m.mine ? html`<button data-le aria-label="내 한줄평 고치기">${raw(I.edit)}</button>` : ''}</div>`)}${mineN ? '' : html`<button class="nt add" data-le>${raw(I.plus)}<span>나도 한마디</span></button>`}</div></section>`);
    const T = d.items.filter(m => m.kind === 'letter').reverse(), nm = m => m.to === d.me.id ? '나에게' : m.to ? `${d.people.find(p => p.id === m.to)?.name || '친구'}에게` : '모두에게';
    sec('lt', html`<section class="ms"><h2 class="pad">편지</h2><div class="lts">${T.map(m => html`<button class="ev ${!m.mine && !seen.has(m.id) ? 'nw' : ''}" data-l="${m.id}" style="${raw(paper(m.look))}"><span class="eb"><i></i>${stk(STKof(m), 44)}</span><strong>${m.mine ? nm(m) : m.name}</strong><small>${m.mine ? '내가 쓴 편지' : nm(m)}</small></button>`)}<button class="ev add" id="lw"><span class="eb">${raw(I.plus)}</span><strong>편지 쓰기</strong><small>한 사람 또는 모두에게</small></button></div></section>`);
    sec('fm', F.length ? html`<section class="ms"><h2 class="pad">필름카메라<small>${F.length}장</small></h2><div class="fms">${F.slice(0, 8).map(f => html`<button data-f="${f.id}" aria-label="${f.name}님이 찍은 필름 사진"><img src="${uf[f.id] || ''}" alt="" loading="lazy"></button>`)}</div></section>` : '');
    if (sec('nf', html`<section class="pad ms"><h2>그날의 모임</h2><button class="ivc" id="iv2"><canvas data-cv="c"></canvas><span class="grow"><strong>${e().title}</strong><small>${e().meta_json?.k ? k.name : GENRE[e().template_type]?.[0] || ''}, ${fmt.time(e().starts_at)}</small><small>${e().location_name}</small>${d.spent ? html`<small>같이 쓴 돈 ${won(d.spent)}</small>` : ''}</span></button><div class="mwh">${d.people.map(p => html`<span>${av(p.avatar)}<small class="cut">${p.name}</small></span>`)}</div></section>`)) { off.forEach(f => f()); off = hydrate(root, () => e().cover, { px: 300, still: true, ratio: true }); }
  }
  const STKof = m => m.sticker || 'heart';
  // 그날의 하루: 시간마다 남긴 컷과 모임 영상
  let D2 = null; const catc = () => { const c = $('#ct', root), v = d.me?.cat || e().cat; if (c) set(c, html`<img src="art/i/${v ? catIcon(v) : 'star'}.webp" alt="">${v || '모임 종류 정하기'}`); };
  async function daily() {
    if (e().daily === false) return; const x = await store.day(slug).catch(() => null); if (!alive || !x) return; D2 = x; const L = x.items; if (!L.length) return sec('dy', ''); const u = await store.dayUrls(L.slice(0, 12), 't').catch(() => ({})); if (!alive) return;
    sec('dy', html`<section class="ms dyc"><div class="pad dyh"><h2>그날의 하루<small>${L.length}컷</small></h2><button id="dya">모두 보기</button></div><div class="dys">${L.slice(0, 12).map(m => html`<button data-dy="${m.id}" aria-label="${hourTxt(m.slot)} ${m.name}"><img src="${u[m.id] || ''}" alt="" loading="lazy"><b>${hourTxt(m.slot)}</b></button>`)}</div><div class="pad"><button class="rlb" id="rl"><i>${raw(I.play)}</i><span class="grow"><strong>모임 영상 만들기</strong><small>초대장이 열리고 우리 하루가 나오는 영상 한 편</small></span></button></div></section>`);
  }
  const reload = async () => { try { const n = await store.memory(slug); if (alive && n) { d = n; await draw(); } } catch {} };
  async function files(L) {
    if (up) return toast('올리는 중이에요. 끝나면 이어서 올려주세요'); up = { L: [] }; let bad = 0, er = null;
    const Q = []; for (const f of L) try { const q = await shrink(f); q.url = URL.createObjectURL(q.small); Q.push(q); up.L.push(q); if (Q.length === 1 || Q.length === L.length) await draw(); } catch { bad++; }
    if (Q.length) { root.scrollIntoView({ behavior: 'smooth' }); const bt = $('#ad', add); bt.disabled = true; let n = 0; const next = async () => { let q; while ((q = Q.shift())) { bt.textContent = `${n} / ${up.L.length}장 올리는 중`; try { await store.keepPhoto(slug, q); q.ok = 1; n++; } catch (x) { er = x; q.ok = 1; bad++; if (/memory_full|memory_closed|not_member/.test(x.message)) Q.length = 0; } } }; await Promise.all([next(), next()]); const U = up.L; up = null; await reload(); U.forEach(q => URL.revokeObjectURL(q.url)); if (alive) set(bt, html`${raw(I.plus)}추억 추가`); bt.disabled = false; if (n) { buzz([10, 40, 14]); toast(`사진 ${n}장을 남겼어요`, 'cat'); } if (bad) setTimeout(() => toast(er ? why(er) : `${bad}장은 못 올렸어요`), n ? 2200 : 0); } else { up = null; toast('이 사진은 열 수 없어요. 다른 사진으로 해주세요'); }
  }
  const openAdd = () => addSheet(d, { files, done: reload });
  catc(); if (d.open) { el.append(add); draw(); daily(); if (sessionStorage.getItem('gak:add') === slug) { sessionStorage.removeItem('gak:add'); setTimeout(() => alive && openAdd(), 450); } }
  else { const f = () => { const x = $('#cd', root), t = +new Date(d.opens) - Date.now(); if (t <= 0) { clearInterval(tick); return load(r).then(n => { if (alive && n.open) { d = n; el.append(add); drawn = {}; draw(); } }); } if (x) x.textContent = left(t); }; set($('#ph', root), html`<div class="mz">${spr('camera', 170)}<strong>모임이 끝나면 열려요</strong><span id="cd" class="num"></span></div>`); f(); tick = setInterval(f, 1000); }
  el.onclick = q => { const b = q.target.closest('button'); if (!b) return; const D = b.dataset; if (b.id === 'bk') return back('/mem'); if (b.id === 'dya') return go(`/e/${slug}/day`); if (b.id === 'rl') return import('../reel.js').then(m => m.openReel(slug, D2)); if (D.dy) return import('../story.js').then(m => m.openStories(D2, D2.items.slice(), D2.items.findIndex(q => q.id === D.dy), { slug, onChange: daily }));
    if (b.id === 'ct') return pickCat(d.me?.cat || e().cat, '추억을 어디에 모아둘까요?').then(async c => { if (!c) return; try { await store.myCat(slug, c); d.me.cat = c; catc(); toast(`${c}에 모아둘게요`); } catch (x) { toast(why(x)); } }); if (b.id === 'iv' || b.id === 'iv2') return go('/e/' + slug); if (b.id === 'ad' || b.id === 'm0') return openAdd(); if ('le' in D) return writeLine(d, reload); if (b.id === 'lw') return import('../memory.js').then(m => m.writeLetter(d, reload));
    if (D.p) { const L = photos(); return viewer(slug, L, L.findIndex(m => m.id === D.p), { me: d.me.id, isHost: d.is_host, people: d.people, done: reload }); } if (D.f) return go(`/e/${slug}/film`);
    if (D.l) { const m = d.items.find(x => x.id === D.l); see(m.id); b.classList.remove('nw'); drawn.lt = null; openLetter(d, m, reload); } };
  const un = store.subscribe(slug, m => { if (!['memory', 'change'].includes(m.kind) || up) return; clearTimeout(tm); tm = setTimeout(reload, 350); });
  return () => { alive = false; el.onclick = null; clearTimeout(tm); clearInterval(tick); un(); off.forEach(f => f()); $$('.mv,.ltr,.f4').forEach(x => x.remove()); };
}
