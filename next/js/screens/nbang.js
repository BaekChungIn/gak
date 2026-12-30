// N/1 계산기: 초대장도 로그인도 없이 바로. 차수마다 빠진 사람을 빼고, 결과는 링크 하나로 보낸다 (내용은 링크 안에만 있고 서버에 저장하지 않는다)
import { $, $$, set, html, raw, I, won, toast, sheet, buzz, clamp, reduced } from '../util.js';
import { store } from '../store/index.js';
import { go, back, urlOf } from '../main.js';
import { copy } from '../share.js';
import { split } from './settle.js';
const KEY = 'gak:n1', fresh = () => ({ t: '', p: ['나', '', ''], r: [{ n: '1차', a: 0, x: [], y: 0 }], u: 100, b: store.me()?.bank_info || '' });
const txt = (v, n) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').slice(0, n);
// 남이 보낸 링크에서 온 값이라 하나하나 확인하고 쓴다
function clean(o) { const P = (Array.isArray(o?.p) ? o.p : []).slice(0, 20).map(v => txt(v, 10)); if (P.length < 2) return null; const R = (Array.isArray(o.r) ? o.r : []).slice(0, 8).map((r, i) => ({ n: txt(r?.n || `${i + 1}차`, 12), a: clamp(Math.round(+r?.a || 0), 0, 1e8), x: [...new Set((Array.isArray(r?.x) ? r.x : []).map(Number))].filter(k => k >= 0 && k < P.length), y: clamp(+r?.y | 0, 0, P.length - 1) })); return R.length ? { t: txt(o.t, 24), p: P, r: R, u: [10, 100, 1000].includes(+o.u) ? +o.u : 100, b: txt(o.b, 60) } : null; }
export const pack = s => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify([s.t, s.p, s.r.map(r => [r.n, r.a, r.x, r.y]), s.u, s.b])))).replace(/=+$/, '').replace(/\+/g, '_0').replace(/\//g, '_1');
export function unpack(c) { try { const [t, p, r, u, b] = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(String(c).replace(/_0/g, '+').replace(/_1/g, '/')), k => k.charCodeAt(0)))); return clean({ t, p, r: r.map(([n, a, x, y]) => ({ n, a, x, y })), u, b }); } catch { return null; } }
const nm = (s, i) => s.p[i] || `친구 ${i}`;
// 누가 누구에게 얼마. 차수마다 낸 사람이 달라도 서로 빼서 한 번만 보내게 한다
export function solve(s) {
  const n = s.p.length, due = Array(n).fill(0), bal = Array(n).fill(0); let total = 0;
  for (const r of s.r) { const ids = s.p.map((_, i) => i).filter(i => !r.x.includes(i)); if (!r.a || !ids.length) continue; total += r.a; for (const q of split(r.a, ids, r.y, s.u)) { due[q.pid] += q.amount; bal[q.pid] -= q.amount; } bal[r.y] += r.a; }
  const A = bal.map((v, i) => ({ i, v })), to = A.filter(q => q.v > 0).sort((a, b) => b.v - a.v), from = A.filter(q => q.v < 0).sort((a, b) => a.v - b.v), mv = []; for (const f of from) for (const t of to) { if (f.v >= 0) break; const k = Math.min(-f.v, t.v); if (k > 0) { mv.push({ f: f.i, t: t.i, a: k }); f.v += k; t.v -= k; } }
  return { total, due, mv };
}
const same = (s, S) => { const L = S.mv.map(m => m.a); return L.length && L.every(v => v === L[0]) && s.r.every(r => !r.x.length) ? L[0] : 0; };

export function mount(el, r) { return r.code ? view(el, unpack(r.code)) : edit(el); }

function edit(el) {
  let s; try { s = clean(JSON.parse(localStorage.getItem(KEY))); } catch {} s ||= fresh(); el.className = 'n1'; const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {} };
  set(el, html`<header class="nv"><button class="gb1" id="bk" aria-label="뒤로">${raw(I.back)}</button><span class="grow"></span><button class="gbt" id="nw">새로 계산</button></header><div class="pad"><h1 class="lt">N/1</h1><p class="sub">쓴 돈만 적으면 바로 나눠줘요</p>
  <div id="rs1"></div>
  <div class="grp"><div class="grc"><div class="gr"><span class="k">몇 명</span><span class="step"><button class="ib" data-n="-1" aria-label="한 명 빼기">${raw(I.minus)}</button><b class="num" id="cn"></b><button class="ib" data-n="1" aria-label="한 명 더">${raw(I.plus)}</button></span></div><div class="n1p" id="pp"></div></div></div>
  <div class="grp"><div class="gr"><span class="k">끝자리</span><div class="seg n1u" id="un" role="group" aria-label="끝자리">${[[10, '10원'], [100, '100원'], [1000, '1,000원']].map(([v, n]) => html`<button data-u="${v}">${n}</button>`)}</div></div>
  <label class="gr"><span class="k">받을 계좌</span><input id="bk2" maxlength="60" placeholder="토스뱅크 1000-0000-0000" value="${s.b}" aria-label="받을 계좌"></label></div><p class="gnote">남는 끝전은 돈 낸 사람이 내요</p></div>
  <div class="n1b" id="out" aria-live="polite"></div>`);
  let shown = 0; const O = $('#out', el), roll = (e, to) => { const from = shown; shown = to; if (reduced() || from === to) return void (e.textContent = won(to)); const t0 = performance.now(), f = t => { const k = Math.min(1, (t - t0) / 420); e.textContent = won(Math.round(from + (to - from) * (1 - Math.pow(1 - k, 3)))); if (k < 1 && e.isConnected) requestAnimationFrame(f); }; requestAnimationFrame(f); };
  const out = () => { const S = solve(s), q = same(s, S), max = Math.max(0, ...S.mv.map(m => m.a)); set(O, html`<div class="grow"><small>${!S.total ? '금액을 적어주세요' : q ? `1인, ${s.p.length}명` : S.mv.length ? `${S.mv.length}명이 보내면 끝` : '보낼 돈이 없어요'}</small><strong class="num" id="big">${won(shown)}</strong></div><button class="btn sm" id="go" ${raw(S.mv.length ? '' : 'disabled')}>${q ? '보내기' : '결과 보기'}</button>`); roll($('#big', O), q || max); keep(); };
  const rounds = () => set($('#rs1', el), html`<div class="grp n1g1">${s.r.map((r, i) => html`<article class="n1r" data-i="${i}"><div class="n1q"><input class="n1n" data-f="n" maxlength="12" value="${r.n}" aria-label="무슨 돈">${s.r.length > 1 ? html`<button class="ib" data-del="${i}" aria-label="지우기">${raw(I.x)}</button>` : ''}</div><label class="n1a"><input data-f="a" inputmode="numeric" placeholder="0" value="${r.a ? r.a.toLocaleString() : ''}" aria-label="금액"><span>원</span></label><button class="n1w" data-who="${i}"><span class="cut">${nm(s, r.y)} 결제, </span><span class="cut">${r.x.length ? `${r.x.map(k => nm(s, k)).join(', ')} 빼고` : '다 같이'}</span>${raw(I.down)}</button></article>`)}${s.r.length < 8 ? html`<button class="gr n1add" id="add">${raw(I.plus)}<span>${s.r.length + 1}차 추가</span></button>` : ''}</div>`);
  const people = () => { $('#cn', el).textContent = s.p.length; set($('#pp', el), html`${s.p.map((v, i) => html`<input class="in" data-p="${i}" maxlength="10" value="${v}" placeholder="친구 ${i}" aria-label="${i + 1}번째 이름">`)}`); };
  const all = () => { rounds(); people(); $$('[data-u]', el).forEach(b => b.setAttribute('aria-pressed', +b.dataset.u === s.u)); out(); };
  const who = i => { const r = s.r[i], S = sheet({ title: r.n || '누가 있었어?', body: html`<div id="w"></div><button class="btn" data-x style="margin-top:18px">됐어요</button>`, onClose: () => { rounds(); out(); } }), W = $('#w', S.body), dr = () => set(W, html`<h3 class="lb" style="margin-top:4px">누가 냈어?</h3><div class="wrapc">${s.p.map((_, k) => html`<button class="chip" data-y="${k}" aria-pressed="${r.y === k}">${nm(s, k)}</button>`)}</div><h3 class="lb">같이 있던 사람</h3><div class="wrapc">${s.p.map((_, k) => html`<button class="chip" data-k="${k}" aria-pressed="${!r.x.includes(k)}">${nm(s, k)}</button>`)}</div>`); dr(); W.onclick = q => { const d = q.target.closest('button')?.dataset; if (!d) return; buzz(6); if (d.y) r.y = +d.y; if (d.k) { const k = +d.k; if (r.x.includes(k)) r.x = r.x.filter(v => v !== k); else if (r.x.length < s.p.length - 1) r.x.push(k); else toast('한 명은 있어야 해요'); } dr(); }; };
  el.oninput = q => { const i = q.target, d = i.dataset; if (d.f) { const r = s.r[+i.closest('[data-i]').dataset.i]; if (d.f === 'a') { r.a = Math.min(1e8, +i.value.replace(/\D/g, '') || 0); i.value = r.a ? r.a.toLocaleString() : ''; } else r.n = i.value; } if (d.p) { s.p[+d.p] = i.value.trim(); clearTimeout(el._t); el._t = setTimeout(rounds, 500); } if (i.id === 'bk2') s.b = i.value.trim(); out(); };
  el.onclick = q => {
    const b = q.target.closest('button'); if (!b) return; const d = b.dataset;
    if (b.id === 'bk') return back(); if (b.id === 'add') { s.r.push({ n: `${s.r.length + 1}차`, a: 0, x: [], y: 0 }); all(); const L = $$('.n1a input', el); L[L.length - 1].focus(); return; }
    if (b.id === 'nw') { const k = s.b; s = fresh(); s.b = k || s.b; all(); $('.n1a input', el).focus(); return; }
    if (d.del) { s.r.splice(+d.del, 1); all(); } if (d.who) who(+d.who); if (d.u) { s.u = +d.u; buzz(5); all(); }
    if (d.n) { const n = clamp(s.p.length + +d.n, 2, 20); buzz(5); if (n > s.p.length) s.p.push(''); else if (n < s.p.length) { s.p.pop(); s.r.forEach(r => { r.x = r.x.filter(k => k < n); if (r.x.length >= n) r.x = []; if (r.y >= n) r.y = 0; }); } all(); }
    if (b.id === 'go') { keep(); document.activeElement?.blur(); go('/n/' + pack(s)); }
  };
  all(); if (!s.r[0].a) setTimeout(() => el.isConnected && !matchMedia('(pointer:coarse)').matches && $('.n1a input', el)?.focus(), 300);
  return () => { el.oninput = el.onclick = null; clearTimeout(el._t); };
}

function text(s, S) { const q = same(s, S); return `${s.t || 'N/1 정산'}\n총 ${won(S.total)}${q ? `, ${s.p.length}명\n1인 ${won(q)}` : `\n${S.mv.map(m => `${nm(s, m.f)} → ${nm(s, m.t)} ${won(m.a)}`).join('\n')}`}${s.b ? `\n${s.b}` : ''}`; }
function view(el, s) {
  el.className = 'n1 n1v'; if (!s) { set(el, html`<div class="empty" style="padding-top:26vh"><h3>링크가 잘렸어요</h3><p>보낸 친구에게 다시 받아주세요.</p><button class="btn sm" id="mk">직접 계산하기</button></div>`); $('#mk', el).onclick = () => go('/n1', { replace: true }); return; }
  const S = solve(s), q = same(s, S), num = s.b.match(/[\d-]{8,}/)?.[0]; document.body.style.backgroundColor = '#e9d5c3';
  set(el, html`<div class="n1g" aria-hidden="true"></div><header class="ih"><button class="rb" id="bk" aria-label="뒤로">${raw(I.back)}</button><span class="grow"></span><button class="mini2" id="ed">나도 계산하기</button></header>
  <article class="rcp n1c"><p class="n1l">${s.t || 'N/1 정산'}</p>${q ? html`<strong class="num n1x">${won(q)}</strong><p class="n1l2">1인당, ${s.p.length}명이서</p>` : html`<strong class="num n1x">${won(S.total)}</strong><p class="n1l2">다 합쳐서, ${s.p.length}명이서</p>`}
  <ul class="n1i">${s.r.filter(r => r.a).map(r => html`<li><span class="grow">${r.n}<small>${nm(s, r.y)} 결제${r.x.length ? `, ${r.x.map(k => nm(s, k)).join(', ')} 빼고` : ''}</small></span><b class="num">${won(r.a)}</b></li>`)}</ul>
  <ul class="n1i mv">${(q ? [] : S.mv).map(m => html`<li><span class="grow">${nm(s, m.f)}<em>${raw(I.swap)}</em>${nm(s, m.t)}</span><b class="num">${won(m.a)}</b></li>`)}</ul>
  ${s.b ? html`<button class="n1k" id="cp"><span class="grow"><small>보낼 곳</small><strong>${s.b}</strong></span><i>${raw(I.copy)}복사</i></button>` : ''}</article>
  <div class="n1act"><button class="btn" id="sh">${raw(I.share)}친구에게 보내기</button><button class="btn line" id="tx">글로 복사하기</button></div><p class="law">계산만 해줘요. 돈은 앱을 거치지 않아요. 내용은 이 링크를 가진 사람만 볼 수 있어요.</p>`);
  el.onclick = async e => { const id = e.target.closest('button')?.id; if (id === 'bk') back('/n1'); if (id === 'ed') go('/n1'); if (id === 'cp') copy(num || s.b, '계좌를 복사했어요'); if (id === 'tx') copy(text(s, S), '정산 내용을 복사했어요'); if (id === 'sh') { const u = urlOf('/n/' + pack(s)), t = text(s, S); if (navigator.share && store.mode !== 'demo') navigator.share({ title: 'N/1 정산', text: t, url: u }).catch(() => {}); else copy(`${t}\n${u}`, '정산 링크를 복사했어요. 카톡에 붙여넣어요'); } };
  return () => { el.onclick = null; document.body.style.backgroundColor = ''; };
}
