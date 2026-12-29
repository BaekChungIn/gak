// 초대장 한 장의 겉모습: 위쪽 제목, 전체 배경, 아래쪽 글 모양. 만드는 화면과 보는 화면이 같이 쓴다.
// 저장은 cover 안에: pg(배경) tt(제목 모양) tf(제목 글꼴) ds(아래쪽 글 모양). 남이 만든 값이라 쓸 때마다 정해 둔 것인지 확인한다
import { $, clamp, rng } from './util.js';
import { mk, F, domFont, domWt, onArt, lum, palette } from './art/engine.js';
import { drawBoard, PATS } from './art/board.js';
import { drawCover, coverPal } from './art/posters.js';
import { palVars, colorVars, isDark, hex6 } from './ui.js';
import { designOf } from './art/designs.js';

export const SETS = [
  ['#ffc7d9', '#ffe9a8', '#ff9e8a', '#b9e7ff'], ['#c9b3ff', '#f2c4ff', '#9fc4ff', '#ffe3f4'], ['#8fe3d0', '#ff8fa8', '#d6f08a', '#ff6f8b'], ['#ffb36b', '#ff7aa8', '#ffe07a', '#ff5f6d'],
  ['#b8f0ff', '#d4ffe0', '#7fc8ff', '#fff3b8'], ['#e8e4ff', '#c4b1f0', '#f7d9ec', '#b9d4ff'], ['#ff5fa2', '#ff9d5c', '#8b5bff', '#ffd25f'], ['#d9f26b', '#6fe0a0', '#fff27a', '#5fd0e0'],
  ['#1b1036', '#7a2fd0', '#1f4fd8', '#ff3f9e'], ['#0d1f1a', '#1f6b4a', '#0f3f5a', '#7fc06a'], ['#2a0d14', '#a01f3a', '#5a2a10', '#e0703a'], ['#0b1026', '#1f3f9e', '#0f6f8f', '#6f4fd0'],
  ['#f7ead2', '#efc9a0', '#e9a58a', '#cfd8b0'], ['#ffffff', '#ececf2', '#f4eef6', '#e4eef4'], ['#ff7043', '#ffd23f', '#3bceac', '#ee4266'], ['#111114', '#3a3a44', '#1c1c22', '#5a5866'],
];
export const SOLIDS = ['#ffffff', '#f6f0e4', '#ffe14d', '#ffb14a', '#ff6b4a', '#ff4f7b', '#ffb3cd', '#f3d6ff', '#b79bff', '#6a4bff', '#2b57ff', '#8fd3ff', '#8ef0d0', '#c6f26b', '#1f7a4d', '#7a1f33', '#5b4636', '#000000'];
export const PAIRS = [['#fff4f8', '#ff9dbf'], ['#fff8d8', '#ffc83d'], ['#e9f6ff', '#7fbcff'], ['#eefbe6', '#8fd06a'], ['#f3edff', '#b093ff'], ['#ffffff', '#17131a'], ['#17131a', '#3b3444'], ['#d81e3a', '#ffffff'], ['#1f4a38', '#e9d9b0'], ['#ff6a3d', '#ffd9b8']];
export const PAPERS = [['paper', '고운 종이'], ['crumple', '구긴 종이'], ['grid', '모눈'], ['lines', '줄 노트'], ['pt', '점 노트']];
export const TST = [['', '기본'], ['shadow', '그림자'], ['outline', '외곽선'], ['pop', '입체'], ['sticker', '스티커'], ['glow', '네온']];
export const DFONT = ['ui', 'uil', 'mono', 'jua', 'gaegu', 'melody', 'pen', 'serif', 'dohyeon', 'pixel'];
export const DBOX = [['', '알아서'], ['none', '상자 없이'], ['glass', '유리'], ['solid', '단단한 종이']];
const has = (L, k) => L.some(q => (Array.isArray(q) ? q[0] : q) === k), one = (L, k, d) => has(L, k) ? k : d;
// 직접 고른 글꼴은 그대로, 디자인이 정해 준 글꼴(dz)은 지금 디자인의 것을 쓴다. 예전에 만든 초대장도 새 글씨체로 보인다
export const DEF_TF = { glow: 'ui', y2k: 'ui', receipt: 'ui', brutal: 'uih', film: 'serif' };
export const titleFont = e => { const c = e.cover, k = c?.dz?.includes('tf') ? designOf(c.d)?.tf || 'ui' : c?.tf; return Object.hasOwn(F, k || '') ? k : DEF_TF[e.theme_preset] || 'ui'; };

// ── 위쪽 제목 ──
const flat = t => String(t || '').replace(/[\s?!.,]/g, '');
// 표지에 같은 제목이 크게 있으면 위에 또 쓰지 않는다. 직접 켜고 끄면 그 말을 따른다
export const isFull = e => e.cover?.ly === 'full' && e.cover.kind === 'board' && e.theme_preset === 'glow'; // 표지가 화면 위를 꽉 채우는 모양
export const titled = e => { const c = e.cover, t = flat(e.title), v = c?.tt?.v; if (v === 1) return false; if (v === 0) return true; return c?.kind === 'board' && (c.it || []).some(i => i.t === 'txt' && (i.b === 'title' || t.length > 1 && flat(i.s).includes(t)) && (i.fs || 0) > .075); };
const tz = t => { const n = [...String(t || '')].length; return n <= 7 ? 's1' : n <= 13 ? 's2' : n <= 24 ? 's3' : 's4'; };
export function titleLook(e, text = e.title) {
  const q = e.cover?.tt || {}, f = titleFont(e), c = /^#[0-9a-f]{6}$/i.test(q.c || '') ? q.c : ''; domFont(f);
  const wt = domWt(f); return { f, cls: `tt ${tz(text)} al-${one(['l', 'c', 'r'], q.al, 'c')} ${c ? 'tc' : ''} ${q.st && has(TST, q.st) ? 'tx-' + q.st : ''}`, css: `font-family:${F[f].replace(/"/g, "'")};${wt ? `font-weight:${wt};` : ''}--tz:${{ s: .56, m: .76, l: 1, x: 1.24 }[q.sz] || .76};${c ? `--tc:${c};--te:${lum(c) > .6 ? '#17131a' : '#fff'}` : ''}` };
}

// ── 배경 ──
const PT = ['mesh', 'dye', 'line', 'solid', 'img', 'cover', 'pat', 'paper'], plain = e => ['glow', 'film'].includes(e.theme_preset);
export const pgOf = e => { const g = e.cover?.pg; return g && PT.includes(g.t) ? g : null; };
const cols = g => { const C = (g.c || []).map(hex6); while (C.length < 4) C.push(C[C.length - 2] || C[0] || '#d9d4e6'); return C.slice(0, 4); };
const boxOf = e => { if (isFull(e) && !e.cover.ds?.s) return 'none'; const v = one(DBOX, e.cover?.ds?.s || '', ''), g = pgOf(e); return v || (g?.t === 'pat' ? 'solid' : (g?.t === 'img' || g?.t === 'cover') && (g.bl ?? .5) < .65 ? 'glass' : 'none'); };
export const pageCls = e => `t-${e.theme_preset} ${isFull(e) ? 'full' : ''} ${pgOf(e) ? `pgx pg-${pgOf(e).t}` : ''} ${plain(e) ? 'bx-' + boxOf(e) : ''}`;
export function pageStyle(e, grain) {
  const g = pgOf(e), th = e.theme_preset; let s = `--grain:${grain};`; const df = e.cover?.ds?.f; if (df && DFONT.includes(df) && df !== 'ui') { domFont(df); s += `--df:${F[df].replace(/"/g, "'")};`; }
  if (!g) return s + (th === 'glow' ? palVars(e.cover) : th === 'film' ? (p => `--fc:${p[0]};--c2:${p[1]};--c3:${p[2] || p[0]};--c4:#fff`)(coverPal(e.cover)) : '');
  let C = g.t === 'cover' ? coverPal(e.cover).map(hex6) : cols(g), on = g.on === 'w' ? 1 : g.on === 'b' ? 0 : null; while (C.length < 4) C.push(C[0]);
  if (g.t === 'solid' || g.t === 'pat' || g.t === 'paper') { const d = on ?? lum(C[0]) < .5; C = g.t === 'pat' ? [C[0], C[1], C[0], C[1]] : [C[0], C[0], C[0], C[0]]; s += `--c1:${C[0]};--c2:${C[1]};--c3:${C[2]};--c4:${C[3]};`; on = d ? 1 : 0; }
  else { const d = on ?? (g.t === 'img' && g.l != null ? g.l < .52 : null); const v = colorVars(C, d == null ? null : !!d); s += v.css; on = v.dark ? 1 : 0; }
  const tc = e.cover?.tt?.c, o = isFull(e) && /^#[0-9a-f]{6}$/i.test(tc || '') && (on ? lum(tc) > .75 : lum(tc) < .36) ? tc : on ? '#fff' : '#000', i = on ? '#17131a' : '#fff'; return s + (plain(e) ? `--on:${o};--inv:${i};` : '') + `--pon:${o};--pdim:${on ? '0,0,0' : '255,255,255'};--fc:var(--c1)`;
}
// 작게 그린 그림을 두 배씩 키우면 부드럽게 번진다
const soften = (c, W) => { while (c.width < W) { const n = mk(Math.min(W, c.width * 2), c.height * Math.min(W, c.width * 2) / c.width), x = n.getContext('2d'); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, n.width, n.height); c = n; } return c; };
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
function dye(C, sd, r) {
  const W = 64, H = Math.max(24, Math.min(200, Math.round(W * r))), c = mk(W, H), x = c.getContext('2d'), d = x.createImageData(W, H), R = rng(sd * 977 + 13), N = Array.from({ length: 1024 }, R), P = C.map(rgb), sm = v => v * v * (3 - 2 * v);
  const at = (a, b) => N[((a & 31) * 32 + (b & 31)) & 1023], ns = (u, v) => { const a = Math.floor(u), b = Math.floor(v), p = sm(u - a), q = sm(v - b); return (at(a, b) * (1 - p) + at(a + 1, b) * p) * (1 - q) + (at(a, b + 1) * (1 - p) + at(a + 1, b + 1) * p) * q; };
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const u = i / W * 3.1, v = j / W * 3.1, wx = ns(u + 9, v + 3) * 2.2, wy = ns(u + 21, v + 17) * 2.2; let t = clamp((ns(u + wx, v + wy) * .72 + ns(u * 2.3 + 5, v * 2.3 + wx) * .28 - .2) / .6, 0, .9999) * 4; const k = Math.floor(t), f = sm(clamp((t - k - .18) / .64, 0, 1)), a = P[k % 4], b = P[(k + 1) % 4], o = (j * W + i) * 4; for (let z = 0; z < 3; z++) d.data[o + z] = a[z] + (b[z] - a[z]) * f; d.data[o + 3] = 255; }
  x.putImageData(d, 0, 0); return soften(c, 512);
}
function paint(c, e, g, W = innerWidth, H = innerHeight, D = Math.min(2, devicePixelRatio || 1)) {
  const r = H / W, put = (s, w = s.width, h = s.height) => { c.width = w; c.height = h; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; const z = Math.max(w / s.width, h / s.height); x.drawImage(s, (w - s.width * z) / 2, (h - s.height * z) / 2, s.width * z, s.height * z); return x; };
  const C = cols(g), w = Math.min(1600, W * D);
  if (g.t === 'dye') return put(dye(C, +g.sd || 3, r));
  if (g.t === 'line') { c.width = 32; c.height = 512; const x = c.getContext('2d'), q = x.createLinearGradient(0, 0, 0, 512); C.forEach((v, i) => q.addColorStop(i / 3, v)); x.fillStyle = q; x.fillRect(0, 0, 32, 512); return; }
  if (g.t === 'pat' || g.t === 'paper') { const b = g.t === 'pat' ? { t: 'pat', p: one(PATS, g.p, 'check'), c: [C[0], C[1]], n: clamp(Math.round(W / (46 * clamp(+g.z || 1, .4, 3))), 3, 60) } : { t: 'paper', c: C[0], x: g.p === 'pt' ? 'dots' : one(PAPERS, g.p, 'paper') }; const s = mk(w, w * r); drawBoard(s.getContext('2d'), s.width, { r: s.height / s.width, bg: b, it: [] }, 1); return put(s); }
  const bl = clamp(g.bl ?? .5, 0, 1), sw = bl ? Math.round(12 + Math.pow(1 - bl, 2.2) * 380) : w; let s;
  if (g.t === 'cover') { s = mk(sw, sw * (e.cover.r || 1)); if (e.cover.kind === 'board') drawBoard(s.getContext('2d'), sw, { ...e.cover, mv: 0, ...(isFull(e) && e.cover.bg?.t !== 'poster' && (e.cover.it || []).length < 6 ? { it: [] } : {}) }, .9, { calm: true }); else drawCover(s.getContext('2d'), sw, e.cover, .9); } else { s = mk(sw, sw * r); drawBoard(s.getContext('2d'), sw, { r: s.height / s.width, bg: { t: 'img', u: g.u, gr: 0 }, it: [] }, .9); }
  put(bl ? soften(s, Math.min(900, w)) : s, bl ? Math.min(900, w) : w, (bl ? Math.min(900, w) : w) * r);
}
// 화면 배경 한 장을 그림으로 옮긴다 (공유 이미지, 시계 자리 색). V('--c1') 처럼 그 화면의 색을 읽어 준다
const mix = (a, b, k) => { a = rgb(hex6(a)); b = rgb(hex6(b)); return '#' + a.map((v, i) => Math.round(v * k + b[i] * (1 - k)).toString(16).padStart(2, '0')).join(''); };
export function backdrop(x, e, w, h, V, D = 1) {
  const g = pgOf(e), th = e.theme_preset, C = [1, 2, 3, 4].map(i => hex6(V('--c' + i))), M = Math.max(w, h); x.save(); x.beginPath(); x.rect(0, 0, w, h); x.clip(); x.imageSmoothingQuality = 'high'; x.fillStyle = C[0]; x.fillRect(0, 0, w, h);
  if (g && g.t !== 'mesh' && g.t !== 'solid') {
    const c = mk(8, 8), q = g.t === 'dye' ? .14 : g.t === 'line' ? 0 : .03; paint(c, e, g, w, h, D); const T = h + 140, z = Math.max(w * (1 + 2 * q) / c.width, T * (1 + 2 * q) / c.height); if (g.t === 'line') x.drawImage(c, 0, 0, w, T); else x.drawImage(c, (w - c.width * z) / 2, (T - c.height * z) / 2, c.width * z, c.height * z);
    if (g.t === 'img' || g.t === 'cover') { x.fillStyle = `rgba(${V('--pdim') || '255,255,255'},${clamp(+g.dim || 0, 0, .8)})`; x.fillRect(0, 0, w, h); }
  } else if (!g && th === 'receipt') { x.fillStyle = '#c6c4c1'; x.fillRect(0, 0, w, h); x.fillStyle = '#bdbbb8'; for (let y = 0; y < h; y += 26) x.fillRect(0, y, w, 1); }
  else if (!g && th === 'brutal') { x.globalAlpha = .16; x.fillStyle = '#000'; for (let b = 11; b < h; b += 22) for (let a = 11; a < w; a += 22) { x.beginPath(); x.arc(a, b, 1.8, 0, 7); x.fill(); } }
  else { if (!g && th === 'film') { x.fillStyle = mix(V('--fc') || C[0], '#f1eeea', .09); x.fillRect(0, 0, w, h); x.globalAlpha = .14; } const R = M * .6, u = M * .07, v = M * .045; // 번지는 색 네 덩이 (화면에서 움직이는 것의 중간 자리)
    for (const [a, b, c, s] of [[-.46 * M + R, -.64 * M + R, C[1], .08], [w + .74 * M - R, -.22 * M + R, C[2], .14], [-.70 * M + R, h + 140 + .58 * M - R, C[3], .14], [w + .50 * M - R, h + 140 + .78 * M - R, C[1], .06]]) { const X = a + u, Y = b + v, q = x.createRadialGradient(X, Y, 0, X, Y, R * 1.1), [r, z, l] = rgb(c); q.addColorStop(s, c); q.addColorStop(1, `rgba(${r},${z},${l},0)`); x.fillStyle = q; x.fillRect(0, 0, w, h); } }
  x.restore();
}
export function paintPg(root, e) {
  const amb = $('.amb', root), g = pgOf(e); let c = $('canvas.pg', amb); if (!g || g.t === 'mesh' || g.t === 'solid') { c?.remove(); return () => {}; }
  if (!c) { c = document.createElement('canvas'); c.className = 'pg'; c.setAttribute('aria-hidden', 'true'); amb.append(c); } amb.style.setProperty('--dimv', ['img', 'cover'].includes(g.t) ? clamp(+g.dim || 0, 0, .8) : 0);
  let tm; const run = () => { try { paint(c, e, g); } catch (x) { console.error(x); } }, soon = () => { clearTimeout(tm); tm = setTimeout(run, 160); }; run(); const un = ['img', 'cover', 'paper'].includes(g.t) ? onArt(soon) : () => {}; addEventListener('resize', soon); return () => { un(); clearTimeout(tm); removeEventListener('resize', soon); };
}
// 배경 사진에서 밝기와 색을 뽑아 둔다 (글자가 읽히게)
export async function readPhoto(u) {
  for (let i = 0; i < 40; i++) { const c = mk(40, 80), x = c.getContext('2d', { willReadFrequently: true }); drawBoard(x, 40, { r: 2, bg: { t: 'img', u, gr: 0 }, it: [] }, .9); const d = x.getImageData(0, 0, 40, 80).data; let s = 0, v = 0; for (let k = 0; k < d.length; k += 4) { const l = (.299 * d[k] + .587 * d[k + 1] + .114 * d[k + 2]) / 255; s += l * (k < d.length * .34 ? 2 : .5); v += Math.abs(l - .847); } const n = d.length / 4; s /= 1.01; if (v / n > .012 || i > 20) return { l: +(s / n).toFixed(3), c: palette(c).slice(0, 4).map(hex6) }; await new Promise(r => setTimeout(r, 90)); }
}

// ── 아래쪽: 직접 적은 줄, 답장 버튼, 순서 ──
export const XI = ['cake', 'beer', 'soju', 'wine', 'coffee', 'ramen', 'chick', 'taxi', 'house', 'mic', 'dice', 'ball', 'base', 'book', 'fire', 'gamza', 'cat', 'tissue'];
export const xRows = e => (Array.isArray(e.meta_json?.x) ? e.meta_json.x : []).filter(r => r && (r.a || r.b)).slice(0, 8).map(r => ({ i: XI.includes(r.i) ? r.i : 'gamza', a: String(r.a || '').slice(0, 30), b: String(r.b || '').slice(0, 120), u: /^https:\/\/[^\s"'<>]+$/.test(r.u || '') ? r.u : '' }));
export const RSET = [[['gak', '각!'], ['snail', '각 재는 중'], ['pigeon', '각 안 나옴']], [['heart', '갈게!'], ['dice', '고민 중'], ['tissue', '못 가']], [['beer', '콜'], ['coffee', '글쎄'], ['house', '집콕']], [['fire', '무조건'], ['cat', '봐서'], ['gamza', '다음에']]];
export const rsvp = e => { const q = e.meta_json?.rs || {}, s = RSET[q.i] || RSET[0], n = Array.isArray(q.n) ? q.n : []; return ['going', 'maybe', 'declined'].map((k, i) => [k, s[i][0], String(n[i] || '').trim().slice(0, 8) || s[i][1]]); };
export const PARTS = [['facts', '기본 정보'], ['who', '누가 와?'], ['place', '자세한 주소'], ['kind', '팟 정보, 가져올 것'], ['spec', '챙길 것, 팀'], ['polls', '투표'], ['talk', '톡']];
export const order = e => { const K = PARTS.map(p => p[0]), o = Array.isArray(e.meta_json?.ord) ? [...new Set(e.meta_json.ord)].filter(k => K.includes(k)) : []; return [...o, ...K.filter(k => !o.includes(k))]; };
export const hidden = (e, k) => ['who', 'talk'].includes(k) && Array.isArray(e.meta_json?.hide) && e.meta_json.hide.includes(k);
export const hostName = e => String(e.meta_json?.by || '').trim().slice(0, 16) || e.host?.nickname || '친구';
// 디자인을 바꿔도 배경, 제목, 글 모양은 그대로 둔다
export const carry = (from, to) => { for (const k of ['pg', 'tt', 'tf', 'ds', 'ly']) if (from?.[k] != null && !from.dz?.includes(k)) { to[k] = from[k]; if (to.dz) to.dz = to.dz.filter(q => q !== k); } if (from?.sayx) { to.say = from.say; to.sayx = 1; } return to; };
// 디자인이 정해 준 값(dz)과 내가 고른 값을 구분한다. 내가 고른 것만 디자인을 바꿔도 남는다
export const own = (e, k) => { if (e.cover?.dz) e.cover.dz = e.cover.dz.filter(q => q !== k); };
export function setLay(e, full) { const c = e.cover; own(e, 'ly'); if (full) { c.ly = 'full'; if (!c.pg) { c.pg = { t: 'cover', bl: 1, dim: .12 }; c.dz = [...(c.dz || []), 'pg']; } } else { delete c.ly; c.ly = 'card'; if (c.dz?.includes('pg')) { delete c.pg; own(e, 'pg'); } } }
// 휴대폰 맨 위 시계 자리까지 색이 이어지게 한다. 맨 윗줄 색의 평균을 화면 바탕색으로 두고, 머리 부분(.ih::before)이 그 색에서 배경으로 스며든다
let untint = () => {};
export function tintTop(e) {
  untint(); let tm; const calc = () => {
    let col = ''; const r = e && document.querySelector('.inv'); if (e && !r) return untint();
    if (r) try { const s = mk(40, 72), y = s.getContext('2d', { willReadFrequently: true }), cs = getComputedStyle(r); if (isFull(e)) drawBoard(y, 40, { ...e.cover, mv: 0 }, .9, { calm: true }); else backdrop(y, e, 40, 72, k => cs.getPropertyValue(k).trim()); const d = y.getImageData(0, 0, 40, 3).data, q = [0, 0, 0], n = d.length / 4; for (let i = 0; i < d.length; i += 4) for (let j = 0; j < 3; j++) q[j] += d[i + j] / n; col = `rgb(${q.map(Math.round).join(', ')})`; } catch {}
    document.body.style.backgroundColor = col; r?.style.setProperty('--top', col || 'transparent'); document.querySelectorAll('meta[name=theme-color]').forEach(m => { m.dataset.o ||= m.content; m.content = col || m.dataset.o; });
  };
  const un = e ? onArt(() => { clearTimeout(tm); tm = setTimeout(calc, 220); }) : () => {}; untint = () => { un(); clearTimeout(tm); untint = () => {}; }; calc();
}
