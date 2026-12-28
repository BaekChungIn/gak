// 초대장 전체 꾸미기 서랍: 위쪽 제목, 배경. 서랍을 연 채로 뒤 화면이 바로 바뀐다
import { $, $$, set, node, html, raw, I, buzz, toast, over } from '../util.js';
import { F, domFont } from '../art/engine.js';
import { PATS, BACKS } from '../art/board.js';
import { FX } from '../art/fx.js';
import { FONTS } from '../studio.js';
import { pickPhoto } from '../pics.js';
import { SETS, SOLIDS, PAIRS, PAPERS, TST, pgOf, titleFont, titled, readPhoto, own, isFull } from '../page.js';
import { designOf } from '../art/designs.js';

const TC = ['#17131a', '#ffffff', '#ff2f6e', '#ff6a3d', '#ffd23f', '#1fae6a', '#2b57ff', '#7a4bff', '#ff8fd0', '#8a1230'];
const chips = (k, v, L, st) => html`<div class="chips">${L.map(([a, b]) => html`<button type="button" class="chip" data-k="${k}" data-v="${a}" aria-pressed="${String(v ?? '') === String(a)}" style="${raw(st ? st(a) : '')}">${b}</button>`)}</div>`;
const dots = (k, v, L, any) => html`<div class="cols">${L.map(c => html`<button type="button" data-k="${k}" data-v="${c}" style="--c:${c}" aria-label="색 ${c}" aria-pressed="${String(v || '').toLowerCase() === c}"></button>`)}${any ? html`<label class="any" aria-label="다른 색"><input type="color" data-c="${k}" value="${/^#[0-9a-f]{6}$/i.test(v || '') ? v : '#ff5fb0'}"></label>` : ''}</div>`;
const slide = (k, n, v, a, b, s) => html`<label class="rg"><span>${n}</span><input type="range" data-r="${k}" min="${a}" max="${b}" step="${s}" value="${v}"></label>`, lb = t => html`<span class="lb3">${t}</span>`;

// ctx: e 초대장, paint(무엇이 바뀌었나) 다시 그리기, themes 분위기 목록
export function dresser(root, ctx) {
  const { e, themes } = ctx, el = node(html`<div class="tray" role="dialog" aria-label="꾸미기" hidden><header><div class="tseg"></div><button type="button" class="ib" data-x aria-label="닫기">${raw(I.check)}</button></header><div class="tb"></div></div>`); root.append(el); const B = $('.tb', el), H = $('.tseg', el); let kind = null, tab = null;
  const TT = () => { own(e, 'tt'); return e.cover.tt ||= {}; }, PG = () => e.cover.pg, setPg = (g, w = 'bg') => { own(e, 'pg'); if (g) e.cover.pg = g; else delete e.cover.pg; ctx.paint(w); };
  const TABS = { title: [['font', '글꼴'], ['size', '크기'], ['color', '색']], bg: [['photo', '그림, 사진'], ['color', '색'], ['pat', '무늬'], ['fx', '효과'], ['mood', '분위기']] };
  const on = g => html`${lb('글자색')}${chips('on', g?.on || '', [['', '알아서'], ['b', '검정'], ['w', '흰색']])}`;
  const VIEW = {
    font: () => html`<div class="fonts">${FONTS.map(([k, n]) => html`<button type="button" data-k="tf" data-v="${k}" style="font-family:${raw(F[k].replace(/"/g, "'"))}" aria-pressed="${titleFont(e) === k}">${n}</button>`)}</div>`,
    size: () => { const t = e.cover.tt || {}; return html`${chips('sz', t.sz || 'm', [['s', '작게'], ['m', '보통'], ['l', '크게'], ['x', '아주 크게']])}${chips('al', t.al || 'c', [['l', '왼쪽'], ['c', '가운데'], ['r', '오른쪽']])}<div class="row swr"><span class="grow"><strong>표지 위에 제목 보이기</strong><small>끄면 표지가 맨 위로 올라가요</small></span><button type="button" class="sw" role="switch" data-k="v" aria-label="표지 위에 제목 보이기" aria-checked="${!titled(e)}"></button></div>`; },
    color: () => kind === 'title' ? (t => html`${chips('st', t.st || '', TST)}${dots('c', t.c, TC, true)}${t.c ? html`<button type="button" class="chip" data-k="c" data-v="">색 알아서</button>` : ''}`)(e.cover.tt || {}) : bgColor(),
    photo: () => { const g = pgOf(e), p = g?.t === 'img' || g?.t === 'cover'; return html`<div class="bks">${BACKS.map(([u, n]) => html`<button type="button" data-k="back" data-v="${u}" aria-label="${n}" aria-pressed="${(isFull(e) ? e.cover.bg?.u : g?.u) === 'b:' + u}" style="background-image:url(art/b/${u}.webp)"></button>`)}</div><div class="tp2"><button type="button" class="btn line" data-k="pick">${raw(I.img)}${g?.t === 'img' ? '다른 사진' : '사진 고르기'}</button>${isFull(e) ? '' : html`<button type="button" class="btn line" data-k="cover" aria-pressed="${g?.t === 'cover'}">표지를 크게 깔기</button>`}</div>${p ? html`${slide('bl', '흐리게', g.bl ?? .5, 0, 1, .02)}${slide('dim', '차분하게', g.dim || 0, 0, .8, .02)}${on(g)}${isFull(e) ? '' : html`<button type="button" class="chip" data-k="off">배경 사진 빼기</button>`}` : html`<p class="tnote">내 사진, 핀터레스트에서 저장한 이미지 뭐든 배경이 돼요</p>`}`; },
    pat: () => { const g = pgOf(e), p = g && ['pat', 'paper'].includes(g.t) ? g : null; return html`${chips('pat', p ? p.t + ':' + p.p : '', [...PATS.map(([k, n]) => ['pat:' + k, n]), ...PAPERS.map(([k, n]) => ['paper:' + k, n])])}<div class="cols bigc">${PAIRS.map(([a, b], i) => html`<button type="button" data-k="pair" data-v="${i}" style="--c:linear-gradient(135deg,${a} 50%,${b} 50%)" aria-label="무늬 색 ${i + 1}" aria-pressed="${!!p && p.c?.[0] === a && p.c?.[1] === b}"></button>`)}</div>${p ? html`<div class="wells">${p.c.slice(0, p.t === 'pat' ? 2 : 1).map((c, i) => well(c, i))}${p.t === 'pat' ? slide('z', '크기', p.z || 1, .5, 3, .05) : ''}</div>${on(p)}` : ''}`; },
    fx: () => html`<div class="wrapc">${FX.map(([k, n]) => html`<button type="button" class="chip" data-k="fx" data-v="${k}" aria-pressed="${e.effect === k}">${n}</button>`)}</div><p class="tnote">화면 전체에 떠다녀요</p>`,
    mood: () => html`<div class="moods">${themes.map(([k, n]) => html`<button type="button" data-k="th" data-v="${k}" aria-pressed="${e.theme_preset === k}"><i class="mo mo-${k}">각</i>${n}</button>`)}</div>`,
  };
  const well = (c, i) => html`<label class="well" style="--c:${c}" aria-label="색 ${i + 1}"><input type="color" data-w="${i}" value="${c}"></label>`;
  const kinds = [['mesh', '번짐'], ['dye', '마블'], ['line', '노을'], ['solid', '단색']];
  function bgColor() {
    const g = pgOf(e), t = kinds.some(k => k[0] === g?.t) ? g.t : g ? '' : 'auto'; return html`${chips('kind', t, [['auto', '표지 색 따라가기'], ...kinds])}${t === 'solid' ? dots('one', g.c[0], SOLIDS, true) : html`<div class="cols bigc">${SETS.map((c, i) => html`<button type="button" data-k="set" data-v="${i}" style="--c:conic-gradient(from 210deg,${[...c, c[0]].join(',')})" aria-label="색 조합 ${i + 1}" aria-pressed="${!!g && g.c?.join() === c.join()}"></button>`)}</div>`}${t && t !== 'auto' && t !== 'solid' ? html`<div class="wells">${g.c.slice(0, 4).map(well)}<button type="button" class="chip" data-k="mix">${raw(I.swap)}섞기</button></div>` : ''}${g ? on(g) : ''}`;
  }
  const draw = () => { const at = $$('.chips,.cols,.fonts,.bks', B).map(q => q.scrollLeft), y = B.scrollTop; set(H, html`${TABS[kind].map(([k, n]) => html`<button type="button" data-tab="${k}" aria-pressed="${k === tab}">${n}</button>`)}`); set(B, VIEW[tab]()); $$('.chips,.cols,.fonts,.bks', B).forEach((q, i) => { q.scrollLeft = at[i] || 0; }); B.scrollTop = y; if (tab === 'font') { const o = new IntersectionObserver(E => E.forEach(q => { if (q.isIntersecting) { domFont(q.target.dataset.v); o.unobserve(q.target); } }), { root: B, rootMargin: '80px' }); $$('[data-k=tf]', B).forEach(b => o.observe(b)); } };
  // 화면 가득 모양에서는 배경이 곧 표지다. 카드 모양에서는 카드 뒤 배경만 바뀐다
  async function fill(u, src, mine) {
    const i = await readPhoto(u); if (!isFull(e)) { const o = pgOf(e); return setPg({ t: 'img', u, c: i.c, l: i.l, bl: mine ? (o?.t === 'img' ? o.bl : .35) : 0, dim: mine ? (Math.abs(i.l - .5) < .18 ? .34 : .18) : .08, ...(src ? { src } : {}) }); }
    const c = e.cover, w = i.l < .6; if (mine) { const n = designOf(c.d)?.make().it.length || 0; if (designOf(c.d)?.full) c.it = c.it.filter(q => q.id > n); } c.bg = { t: 'img', u, gr: 0, ...(src ? { src } : {}) }; c.glow = i.c; if (c.dz?.includes('tt') && c.tt) delete c.tt.c; c.ov?.forEach(o => { o.c = w ? '#ffffff' : '#17131a'; }); own(e, 'pg'); c.pg = { t: 'cover', bl: 1, dim: w ? .22 : .12, on: w ? 'w' : 'b' }; ctx.paint('mood');
  }
  const back = u => fill(u).then(draw);
  const photo = async () => { const r = await pickPhoto({ title: '배경 사진' }); if (!r) return; toast('배경 색을 읽는 중'); await fill(r.u, r.src, true); draw(); };
  const base = t => { const g = pgOf(e), c = g?.c?.length === 4 ? g.c : SETS[0]; return { t, c: t === 'solid' ? [g?.c?.[0] || SOLIDS[2]] : [...c], ...(t === 'dye' ? { sd: g?.sd || 3 } : {}), ...(g?.on ? { on: g.on } : {}) }; };
  const DO = {
    tf: v => { own(e, 'tf'); e.cover.tf = v; ctx.paint('title'); }, sz: v => { TT().sz = v; ctx.paint('title'); }, al: v => { TT().al = v; ctx.paint('title'); }, st: v => { v ? TT().st = v : delete TT().st; ctx.paint('title'); }, c: v => { v ? TT().c = v : delete TT().c; ctx.paint('title'); }, v: () => { TT().v = titled(e) ? 1 : 0; ctx.paint('title'); },
    kind: v => setPg(v === 'auto' ? null : base(v)), set: v => { const g = pgOf(e), t = ['mesh', 'dye', 'line'].includes(g?.t) ? g.t : 'mesh'; setPg({ ...base(t), c: [...SETS[v]] }); }, one: v => setPg({ ...base('solid'), c: [v] }), mix: () => { const g = PG(); g.c.sort(() => Math.random() - .5); if (g.t === 'dye') g.sd = 1 + Math.floor(Math.random() * 90); setPg(g); },
    pat: v => { const [t, p] = v.split(':'), g = pgOf(e), o = ['pat', 'paper'].includes(g?.t) ? g : { c: t === 'pat' ? PAIRS[0] : ['#f6f0e4', '#e9d9b0'] }; setPg({ t, p, c: [...o.c], ...(o.z ? { z: o.z } : {}), ...(o.on ? { on: o.on } : {}) }); }, pair: v => { const g = pgOf(e), o = ['pat', 'paper'].includes(g?.t) ? g : { t: 'pat', p: 'check' }; setPg({ ...o, c: [...PAIRS[v]] }); },
    on: v => { const g = PG(); v ? g.on = v : delete g.on; setPg(g); }, off: () => setPg(null), cover: () => setPg({ t: 'cover', bl: .75, dim: .1 }), pick: photo, back: v => back('b:' + v), fx: v => { e.effect = v; ctx.paint('fx'); }, th: v => { e.theme_preset = v; ctx.paint('mood'); },
  };
  el.addEventListener('click', q => { const b = q.target.closest('button'); if (!b) return; const d = b.dataset; if ('x' in d) return api.close(); if (d.tab) { tab = d.tab; B.scrollTop = 0; buzz(5); return draw(); } if (d.k && DO[d.k]) { buzz(6); const r = DO[d.k](d.v); if (!(r instanceof Promise)) draw(); } });
  let raf = 0; const later = f => { cancelAnimationFrame(raf); raf = requestAnimationFrame(f); };
  el.addEventListener('input', q => { const i = q.target, d = i.dataset, v = i.value; if (d.r) { const g = PG(); if (g) { g[d.r] = +v; later(() => ctx.paint('bg')); } } if (d.w) { const g = PG(); g.c[+d.w] = v; i.parentElement.style.setProperty('--c', v); later(() => ctx.paint('bg')); } if (d.c) later(() => DO[d.c](v)); });
  el.addEventListener('change', q => { if (q.target.type === 'color') draw(); });
  const api = {
    get kind() { return kind; },
    open(k, t) { if (kind === k && !t) return api.close(); const was = kind; kind = k; tab = t || TABS[k][0][0]; el.hidden = false; draw(); if (!was) { requestAnimationFrame(() => el.classList.add('on')); over(el, () => api.close()); } ctx.moved?.(k); },
    close() { if (!kind) return; kind = null; el.classList.remove('on'); setTimeout(() => { if (!kind) el.hidden = true; }, 260); ctx.moved?.(null); },
  };
  return api;
}
