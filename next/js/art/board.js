// 직접 꾸미는 커버(보드): 배경 위에 사진, 스티커, 글자, 낙서를 쌓아 그린다.
// 좌표는 보드 가로를 1로 본 비율. 세로 끝은 r(세로/가로).
import { mk, img, artGen, fontStr, needFont, inflate, spriteUrl, palette, painter, rgba, rr, star4, lum } from './engine.js';
import { PROPS, PROP_C, TINT, PAPERS, DOODLES, seedOf, torn, tex, holes, perf, shadowScale } from './craft.js';
import { byId } from './posters.js';
import { CFG } from '../../config.js';
import { rng, hashStr, clamp, fmt, dday } from '../util.js';
const U = 1000, PI2 = Math.PI * 2;

// ── 만들어 둔 그림 재사용 (면적 기준으로 오래된 것부터 버린다) ──
const LRU = new Map(); let area = 0;
function cached(key, make) {
  let c = LRU.get(key); if (c) { LRU.delete(key); LRU.set(key, c); return c; } c = make(); if (!c || c.wait) return c;
  LRU.set(key, c); area += c.width * c.height; while (area > 22e6 && LRU.size > 2) { const [k, v] = LRU.entries().next().value; LRU.delete(k); area -= v.width * v.height; } return c;
}
const step = v => { const q = Math.min(1900, Math.max(24, +v || 24)); return Math.ceil(q / Math.max(16, q * .12)) * Math.max(16, q * .12) | 0; }; // 크기가 조금 바뀔 때마다 새로 굽지 않게

// ── 사진 ──
export const SHAPES = [['rect', '네모'], ['round', '둥근'], ['circle', '동그라미'], ['arch', '아치'], ['heart', '하트'], ['star', '별'], ['flower', '꽃'], ['blob', '물방울']];
const SQ = new Set(['circle', 'heart', 'star', 'flower', 'blob']);
export const FXS = [['none', '원본'], ['bw', '흑백'], ['half', '망점'], ['warm', '필름'], ['pop', '쨍하게'], ['duo', '두 가지 색']];
export const FRAMES = [['none', '없음'], ['cut', '스티커'], ['marker', '마커'], ['white', '흰 테'], ['polaroid', '폴라로이드'], ['torn', '찢은 종이'], ['stamp', '우표'], ['film', '필름'], ['tape', '테이프']];
const PAD = { polaroid: [.055, .055, .20, .055], film: [.02, .115, .02, .115], torn: [.03, .03, .03, .03], stamp: [.075, .075, .075, .075], white: [.03, .03, .03, .03] };
const dims = it => { const a = SQ.has(it.sh) ? 1 : it.a || 1, [t, r, b, l] = PAD[it.bd] || [0, 0, 0, 0], iw = 1 - l - r, ih = iw * a; return { t, l, iw, ih, h: ih + t + b }; };
function shape(x, k, w, h) {
  x.beginPath(); if (k === 'soft') return rr(x, 0, 0, w, h, Math.min(w, h) * .034); if (k === 'round') return rr(x, 0, 0, w, h, Math.min(w, h) * .12); if (k === 'circle') return x.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, 7); if (k === 'arch') { x.moveTo(0, h); x.lineTo(0, w / 2); x.arc(w / 2, w / 2, w / 2, Math.PI, 0); x.lineTo(w, h); return x.closePath(); }
  if (k === 'heart') { const s = v => v / 100 * w, b = (...a) => x.bezierCurveTo(...a.map(s)); x.moveTo(s(50), s(94)); b(30, 76, 1, 58, 1, 32); b(1, 12, 18, 3, 32, 8); b(42, 12, 48, 20, 50, 28); b(52, 20, 58, 12, 68, 8); b(82, 3, 99, 12, 99, 32); b(99, 58, 70, 76, 50, 94); return x.closePath(); }
  if (k === 'star') { for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, q = i % 2 ? .235 : .53; x.lineTo(w / 2 + Math.cos(a) * q * w, w * .53 + Math.sin(a) * q * w); } x.closePath(); x.lineJoin = 'round'; return; }
  if (k === 'flower') { const n = 8; for (let i = 0; i <= 120; i++) { const a = i / 120 * PI2, q = w * (.43 + .065 * Math.cos(a * n)); x.lineTo(w / 2 + Math.cos(a) * q, w / 2 + Math.sin(a) * q); } return x.closePath(); }
  if (k === 'blob') { for (let i = 0; i <= 90; i++) { const a = i / 90 * PI2, q = w * (.43 + .045 * Math.sin(a * 3 + .6) + .03 * Math.sin(a * 5 + 2)); x.lineTo(w / 2 + Math.cos(a) * q, w / 2 + Math.sin(a) * q); } return x.closePath(); }
  x.rect(0, 0, w, h);
}
const hexs = h => { h = String(h || '#000').replace('#', ''); if (h.length === 3) h = [...h].map(c => c + c).join(''); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) || 0); };
function filter(c, fx, c1 = '#2a1a6e', c2 = '#ffd9ec') {
  if (!fx || fx === 'none') return c; const x = c.getContext('2d', { willReadFrequently: true }), w = c.width, h = c.height, id = x.getImageData(0, 0, w, h), d = id.data, r = rng(9); let lo = 255, hi = 0; const H = new Uint32Array(256);
  for (let i = 0; i < d.length; i += 16) if (d[i + 3] > 128) H[(d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8]++; let n = 0; for (const v of H) n += v; let a = 0; for (let i = 0; i < 256; i++) { a += H[i]; if (a > n * .02) { lo = i; break; } } a = 0; for (let i = 255; i >= 0; i--) { a += H[i]; if (a > n * .02) { hi = i; break; } } const sp = Math.max(60, hi - lo), P = Math.max(3.4, w / 88), q = PI2 / P / Math.SQRT2, A = hexs(c1), B = hexs(c2);
  for (let y = 0; y < h; y++) for (let X = 0; X < w; X++) { const i = (y * w + X) * 4; if (!d[i + 3]) continue; const L = (d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11), l = clamp((L - lo) / sp, 0, 1), s = l * l * (3 - 2 * l) * .55 + l * .45;
    if (fx === 'bw') { const v = 14 + s * 236 + (r() - .5) * 20; d[i] = v * 1.0; d[i + 1] = v * .992; d[i + 2] = v * .985; }
    else if (fx === 'half') { const u = (X + y) * q, v = (X - y) * q, th = .5 + .25 * (Math.cos(u) + Math.cos(v)), k = clamp((s * 1.06 - th * .94) * P * .9 + .5, 0, 1); d[i] = 18 + k * 236; d[i + 1] = 16 + k * 237; d[i + 2] = 20 + k * 228; }
    else if (fx === 'duo') { for (let j = 0; j < 3; j++) d[i + j] = A[j] + (B[j] - A[j]) * s; }
    else if (fx === 'warm') { const g = (r() - .5) * 22; d[i] = clamp(d[i] * .92 + 26 + g, 0, 255); d[i + 1] = clamp(d[i + 1] * .88 + 18 + g, 0, 255); d[i + 2] = clamp(d[i + 2] * .76 + 20 + g, 0, 255); }
    else if (fx === 'pop') { for (let j = 0; j < 3; j++) d[i + j] = clamp((L + (d[i + j] - L) * 1.45 - 128) * 1.14 + 134, 0, 255); } }
  x.putImageData(id, 0, 0); return c;
}
const ghost = (c, col) => { const o = mk(c.width, c.height), x = o.getContext('2d'); x.drawImage(c, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = col; x.fillRect(0, 0, o.width, o.height); return o; };
// 테두리를 따라 오린 스티커: 그림을 빙 둘러 찍어 흰 여백을 만든다
function dieCut(x, c, dx, dy, rad, col, shadow = true) { const g = ghost(c, col), o = mk(x.canvas.width, x.canvas.height), q = o.getContext('2d'); for (const k of [1, .62, .3]) for (let i = 0; i < 26; i++) { const a = i / 26 * PI2; q.drawImage(g, dx + Math.cos(a) * rad * k, dy + Math.sin(a) * rad * k); } if (shadow) { x.shadowColor = 'rgba(30,15,30,.30)'; x.shadowBlur = rad * 1.5; x.shadowOffsetY = rad * .55; } x.drawImage(o, 0, 0); x.shadowColor = 'transparent'; x.shadowBlur = x.shadowOffsetY = 0; }
// 바깥 윤곽선 따기 → 손으로 두른 마커 선
function contour(c, grow) {
  const S = 120, k = S / Math.max(c.width, c.height), g = Math.max(1, grow * k), w = Math.ceil(c.width * k + g * 2 + 6), h = Math.ceil(c.height * k + g * 2 + 6), m = mk(w, h), x = m.getContext('2d', { willReadFrequently: true }); for (let i = 0; i < 20; i++) { const a = i / 20 * PI2; x.drawImage(c, 3 + g + Math.cos(a) * g, 3 + g + Math.sin(a) * g, c.width * k, c.height * k); }
  const d = x.getImageData(0, 0, w, h).data, on = (a, b) => a >= 0 && b >= 0 && a < w && b < h && d[(b * w + a) * 4 + 3] > 90; let sx = -1, sy; for (let b = 0; b < h && sx < 0; b++) for (let a = 0; a < w; a++) if (on(a, b)) { sx = a; sy = b; break; } if (sx < 0) return [];
  const N = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]], P = []; let a = sx, b = sy, dir = 6, n = 0; do { P.push([a, b]); let f = false; for (let i = 0; i < 8; i++) { const j = (dir + 6 + i) % 8, u = a + N[j][0], v = b + N[j][1]; if (on(u, v)) { a = u; b = v; dir = j; f = true; break; } } if (!f) break; } while ((a !== sx || b !== sy) && ++n < 3000);
  const M = 90, Q = Array.from({ length: M }, (_, i) => P[Math.floor(i / M * P.length)]), W = 3; return Q.map((_, i) => { let u = 0, v = 0; for (let j = -W; j <= W; j++) { const p = Q[(i + j + M) % M]; u += p[0]; v += p[1]; } return [(u / (2 * W + 1) - 3 - g) / k, (v / (2 * W + 1) - 3 - g) / k]; });
}
function loopLine(x, P, dx, dy, w, col, seed) { if (P.length < 8) return; const r = rng(seed), n = P.length, st = r() * n | 0; x.strokeStyle = col; x.lineCap = x.lineJoin = 'round'; for (const [o, k, a] of [[0, 1, 1], [n * .55 | 0, .7, .32]]) { x.beginPath(); for (let i = 0; i <= n * a + 4; i++) { const p = P[(st + o + i) % n], j = Math.sin(i * .5 + o) * w * .8 + Math.sin(i * 1.3) * w * .3; x[i ? 'lineTo' : 'moveTo'](p[0] + dx + j, p[1] + dy + j * .7); } x.lineWidth = w * k; x.stroke(); } }
// 남의 서버 주소는 불러오지 않는다: 우리 그림, 이 기기 사진, 우리 저장소만
const mineUrl = u => /^(gak-img:|blob:|data:image\/)/.test(u || '') || !!CFG.supabaseUrl && String(u).startsWith(CFG.supabaseUrl + '/storage/v1/object/public/');
const source = u => { if (!/^[ckb]:[a-z0-9]{2,16}$/.test(u || '') && !mineUrl(u)) return { ok: false, err: true }; if (/^[kb]:/.test(u || '')) { const o = img(`art/${u[0]}/${u.slice(2)}.webp`); return { ok: o.ok, err: o.err, el: o.el, w: o.el.naturalWidth, h: o.el.naturalHeight }; } if (u?.startsWith?.('c:')) { const o = img(`art/h/${u.slice(2)}.webp`); return { ok: o.ok, err: o.err, el: o.el, w: o.el.naturalWidth, h: o.el.naturalHeight }; } const o = img(u); return { ok: o.ok, err: o.err, el: o.el, w: o.el.naturalWidth, h: o.el.naturalHeight }; };
function photo(it, k) {
  const W = step(it.s * U * k), key = ['p', it.u, it.a, it.sh, it.fx, it.bd, it.bc, it.c1, it.c2, W, it.cx, it.cy, it.cz, it.fl, it.sd, it.bd === 'marker' || it.bd === 'torn' ? it.id : 0].join('|');
  return cached(key, () => {
    const o = source(it.u), D = dims(it), iw = Math.max(2, D.iw * W | 0), ih = Math.max(2, D.ih * W | 0), M = Math.ceil(W * (it.sh === 'soft' ? .15 : .085)) + 6, H = Math.ceil(D.h * W), out = mk(W + M * 2, H + M * 2), x = out.getContext('2d'); out.M = M; out.W = W; out.H = H; out.wait = !o.ok && !o.err;
    const ic = mk(iw, ih), q = ic.getContext('2d', { willReadFrequently: true }); if (it.fl) { q.fillStyle = it.fl; q.fillRect(0, 0, iw, ih); } if (o.ok) { const z = Math.max(iw / o.w, ih / o.h) * (it.cz || 1), w = o.w * z, h = o.h * z; q.drawImage(o.el, 0, 0, o.w, o.h, (iw - w) / 2 + (it.cx || 0) * (w - iw) / 2, (ih - h) / 2 + (it.cy || 0) * (h - ih) / 2, w, h); filter(ic, it.fx, it.c1, it.c2); } else if (!/^[ckb]:/.test(it.u || '')) { q.fillStyle = 'rgba(120,110,130,.18)'; q.fillRect(0, 0, iw, ih); }
    if (it.bd === 'torn') { q.globalCompositeOperation = 'destination-in'; torn(q, iw, ih, W * .010, seedOf({ id: it.id, k: 'a' })); q.fillStyle = '#000'; q.fill(); } else if (it.sh && it.sh !== 'rect') { q.globalCompositeOperation = 'destination-in'; shape(q, it.sh, iw, ih); q.fillStyle = '#000'; q.fill(); }
    x.translate(M, M); const sh = (b, y, a) => { x.shadowColor = `rgba(25,12,25,${a})`; x.shadowBlur = b; x.shadowOffsetY = y; }, no = () => { x.shadowColor = 'transparent'; x.shadowBlur = x.shadowOffsetY = 0; }, L = D.l * W, T = D.t * W;
    if (it.bd === 'cut' || it.bd === 'marker') { x.setTransform(1, 0, 0, 1, 0, 0); if (it.bd === 'cut') { dieCut(x, ic, M, M, W * .024 + 2, it.bc || '#fff'); x.drawImage(ic, M, M); } else { x.drawImage(ic, M, M); loopLine(x, contour(ic, W * .035), M, M, Math.max(2.5, W * .012), it.bc || '#e0142c', seedOf({ id: it.id, k: 'm' })); } return out; }
    if (it.bd === 'polaroid' || it.bd === 'white') { sh(W * .05, W * .02, .30); x.fillStyle = it.bc || '#fdfcf8'; x.fillRect(0, 0, W, H); no(); const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(120,100,90,.10)'); x.fillStyle = g; x.fillRect(0, 0, W, H); x.drawImage(ic, L, T); if (it.bd === 'polaroid') { x.strokeStyle = 'rgba(0,0,0,.12)'; x.lineWidth = 1; x.strokeRect(L, T, iw, ih); } }
    else if (it.bd === 'film') { sh(W * .04, W * .015, .30); x.fillStyle = '#15110f'; x.fillRect(0, 0, W, H); no(); x.drawImage(ic, L, T); x.globalCompositeOperation = 'destination-out'; const n = Math.round(H / (W * .085)); for (let i = 0; i < n; i++) for (const a of [W * .03, W * .925]) { rr(x, a, (i + .25) * H / n, W * .045, H / n * .5, W * .010); x.fill(); } x.globalCompositeOperation = 'source-over'; }
    else if (it.bd === 'torn') { sh(W * .04, W * .015, .28); torn(x, W, H, W * .012, seedOf({ id: it.id, k: 'b' })); x.fillStyle = it.bc || '#fffdf8'; x.fill(); no(); x.drawImage(ic, L, T); }
    else if (it.bd === 'stamp') { const n = 14, m = Math.max(6, Math.round(n * H / W)); sh(W * .035, W * .012, .26); x.fillStyle = it.bc || '#fffdf6'; x.fillRect(0, 0, W, H); no(); x.drawImage(ic, L, T); holes(x, perf(W, H, n, m), W * .021); }
    else { if (it.sd !== 0) it.sh === 'soft' ? sh(W * .10, W * .034, .34) : sh(W * .035, W * .014, .22); x.drawImage(ic, 0, 0); no(); if (it.bd === 'tape') for (const [a, b, r, i] of [[W * .02, H * .02, -.7, 1], [W * .98, H * .02, .7, 2]]) { x.save(); x.translate(a, b); x.rotate(r); const w = W * .26; x.translate(-w / 2, -w * .16); shadowScale(w / 400); x.scale(w / 400, w / 400); PAPERS.tape[2](x, 400, 124, it.bc || '#f6e7bd', i); x.restore(); } }
    return out;
  });
}

// ── 스티커 ──
const tint = (c, col) => { const x = c.getContext('2d'), o = ghost(c, col); const s = mk(c.width, c.height); s.getContext('2d').drawImage(c, 0, 0); x.globalCompositeOperation = 'multiply'; x.drawImage(o, 0, 0); x.globalCompositeOperation = 'screen'; x.globalAlpha = .16; x.drawImage(s, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = 'destination-in'; x.drawImage(s, 0, 0); x.globalCompositeOperation = 'source-over'; return c; };
let grain = {}; const pat = (x, col, kind) => { const k = col + kind; let c = grain[k]; if (!c) { const o = img('art/k/glitter.webp'); if (!o.ok) return col; c = mk(256, 256); const q = c.getContext('2d', { willReadFrequently: true }); if (kind === 'glitter') { q.fillStyle = col; q.fillRect(0, 0, 256, 256); q.globalCompositeOperation = 'multiply'; q.drawImage(o.el, 0, 0); q.globalCompositeOperation = 'screen'; q.globalAlpha = .42; q.drawImage(o.el, 40, 90, 256, 256); q.drawImage(o.el, 40 - 256, 90, 256, 256); } else { q.drawImage(o.el, 0, 0, 512, 512); const id = q.getImageData(0, 0, 256, 256), [r, g, b] = hexs(col); for (let i = 0; i < id.data.length; i += 4) { const v = id.data[i]; id.data[i] = r; id.data[i + 1] = g; id.data[i + 2] = b; id.data[i + 3] = v < 74 ? 70 : v < 100 ? 170 : 245; } q.putImageData(id, 0, 0); } grain[k] = c; } return x.createPattern(c, 'repeat'); };
export const stkA = k => { const [t, n] = String(k).split(':'); return t === 'k' ? PROPS[n] || 1 : t === 'w' ? PAPERS[n]?.[0] || 1 : 1; };
function sticker(it, k, t) {
  const [ty, n] = String(it.k).split(':'), W = step(it.s * U * k), a = it.a || stkA(it.k), plain = (!it.fx || it.fx === 'none') && !it.bd, fr = ty === 'c' && plain ? Math.floor(t * 8 + (it.id || 0) * 3) % 8 : 0;
  return cached(['s', it.k, it.a, it.c, it.lw, it.br, it.fx, it.bd, it.bc, it.c1, it.c2, it.sd, fr, W, it.tx, ty === 'w' ? it.id + '.' + artGen() : 0].join('|'), () => {
    const H = Math.max(2, Math.ceil(W * a)), M = Math.ceil(Math.min(W, H) * .10) + 8, out = mk(W + M * 2, H + M * 2), x = out.getContext('2d'), ic = mk(W, H), q = ic.getContext('2d', { willReadFrequently: !!it.fx }); out.M = M; out.W = W; out.H = H;
    if (ty === 'k') { const o = img(`art/k/${n}.webp`); out.wait = !o.ok; if (!o.ok) return out; q.imageSmoothingQuality = 'high'; q.drawImage(o.el, 0, 0, W, H); const pc = it.c || PROP_C[n]; if (pc && TINT.has(n)) tint(ic, pc); }
    else if (ty === 'c' && !plain) { const o = img(W < 170 ? spriteUrl(n, true) : `art/h/${n}.webp`); out.wait = !o.ok; if (!o.ok) return out; const f = o.el.naturalWidth / (W < 170 ? 4 : 1); q.imageSmoothingQuality = 'high'; q.drawImage(o.el, 0, 0, f, f, 0, 0, W, H); }
    else if (ty === 'c') { const o = img(spriteUrl(n, W < 170)); out.wait = !o.ok; if (!o.ok) return out; const f = o.el.naturalWidth / 4; q.drawImage(o.el, (fr % 4) * f, (fr >> 2) * f, f, f, 0, 0, W, H); }
    else if (ty === 'd') { const z = W / 100; q.scale(z, H / 100); q.lineCap = q.lineJoin = 'round'; const col = it.c || '#111', s = it.br === 'crayon' || it.br === 'glitter' ? pat(q, col, it.br) : col; out.wait = it.br && it.br !== 'pen' && s === col; q.strokeStyle = q.fillStyle = s; if (s.setTransform) s.setTransform(new DOMMatrix().scale(1 / z * (W / 420), 1 / z * (W / 420))); q.lineWidth = it.lw || 5; for (const p of DOODLES[n] || []) p.startsWith('fill ') ? q.fill(new Path2D(p.slice(5))) : q.stroke(new Path2D(p)); }
    else { const P = PAPERS[n]; if (!P) return out; const z = W / 700; shadowScale(z); x.save(); x.translate(M, M); x.scale(z, z); P[2](x, 700, 700 * a, it.c || P[1], seedOf(it), it); x.restore(); return out; }
    filter(ic, it.fx, it.c1, it.c2); if (it.bd === 'cut') dieCut(x, ic, M, M, Math.min(W, H) * .032 + 2, it.bc || '#fff'); else if (it.bd === 'marker') loopLine(x, contour(ic, W * .04), M, M, Math.max(2.5, W * .014), it.bc || '#e0142c', seedOf(it));
    else if (ty !== 'd' && it.sd !== 0) { x.shadowColor = 'rgba(25,12,25,.24)'; x.shadowBlur = W * .035; x.shadowOffsetY = W * .018; } x.drawImage(ic, M, M); return out;
  });
}

// ── 글자 ──
export const TSTY = [['plain', '기본'], ['label', '라벨'], ['mark', '형광펜'], ['sticker', '스티커'], ['foil', '은박 풍선'], ['puff', '말랑'], ['ransom', '오려붙이기'], ['outline', '테두리만'], ['shadow', '입체'], ['glitter', '글리터'], ['neon', '네온']];
const probe = mk(4, 4).getContext('2d');
function lay(it, px) { // 글자 위치 계산
  const f = it.f || 'ui', S = String(it.s ?? ''), L = S.split('\n'), ls = (it.ls || 0) * px, lh = (it.lh || (it.st === 'label' ? 1.32 : it.st === 'ransom' ? 1.42 : 1.14)) * px, al = it.al || 'c'; needFont(f, S || '가'); probe.font = fontStr(f, px); const m = probe.measureText('각힣A'), asc = m.actualBoundingBoxAscent || px * .8, des = Math.max(m.actualBoundingBoxDescent || 0, px * .06); const chars = ls || it.cv || it.st === 'ransom' || it.st === 'neon' && 0;
  const ws = L.map(l => (it.st === 'ransom' ? [...l].reduce((a, c) => a + (c === ' ' ? px * .42 : px * 1.12), 0) : probe.measureText(l).width + ls * Math.max(0, [...l].length - 1))), W = Math.max(px * .5, ...ws), G = [], cv = (it.cv || 0) * Math.PI / 180; let y0 = 0, y1 = 0;
  L.forEach((l, i) => { const x0 = al === 'l' ? -W / 2 : al === 'r' ? W / 2 - ws[i] : -ws[i] / 2, y = i * lh; if (!chars) { G.push({ c: l, x: x0, y, r: 0, w: ws[i], i }); return; } let x = x0; for (const c of l) { const w = it.st === 'ransom' ? (c === ' ' ? px * .42 : px * 1.12) : probe.measureText(c).width; if (c !== ' ') { let u = x + w / 2, v = y, r = 0; if (cv) { const R = W / cv, a = u / R; u = Math.sin(a) * (R - y * Math.sign(1)); v = R - Math.cos(a) * (R - y); r = a; } G.push({ c, x: u, y: v, r, w, i, m: 1 }); y0 = Math.min(y0, v); y1 = Math.max(y1, v); } x += w + ls; } });
  const h = cv ? y1 - y0 + asc + des : asc + des + (L.length - 1) * lh; return { G, W, h, asc, des, lh, ws, al, oy: cv ? -y0 : 0, n: L.length, px, f };
}
// 상자(bx: 가로, 세로)에 가장 크게 들어가는 줄바꿈을 찾는다. 제목이 짧든 길든 자리를 꽉 채우게
const widths = new Map(), breaks = new Map();
function wid(f, l) { const k = f + '|' + artGen() + '|' + l; let v = widths.get(k); if (v == null) { if (widths.size > 6000) widths.clear(); probe.font = fontStr(f, 100); v = probe.measureText(l).width; widths.set(k, v); } return v; }
export function brk(it) {
  const s = String(it.s ?? '').trim(); if (!it.bx || s.includes('\n') || s.length < 3) return s; const f = it.f || 'ui', key = [s, f, it.bx, it.fs, it.ls, it.lh, it.st, artGen()].join('|'); let r = breaks.get(key); if (r) return r;
  probe.font = fontStr(f, 100); const m = probe.measureText('각힣A'), v = m.actualBoundingBoxAscent + Math.max(6, m.actualBoundingBoxDescent), lh = (it.lh || (it.st === 'label' ? 1.32 : it.st === 'ransom' ? 1.42 : 1.14)) * 100, [bw, bh] = [it.bx[0] * U, it.bx[1] * U], cap = (it.fs || .1) * U, w1 = l => it.st === 'ransom' ? [...l].reduce((a, c) => a + (c === ' ' ? 42 : 112), 0) : wid(f, l) + (it.ls || 0) * 100 * Math.max(0, l.length - 1);
  let W = s.split(/\s+/); if (W.length > 9) { const o = []; for (const w of W) { if (o.length && o[o.length - 1].length + w.length < 6) o[o.length - 1] += ' ' + w; else o.push(w); } W = o.length > 9 ? [s] : o; } let best = null;
  const test = L => { const sz = Math.min(cap, bw / Math.max(1, ...L.map(w1)) * 100, bh / (v + (L.length - 1) * lh) * 100), sc = sz * (1 - .035 * (L.length - 1)) * (L.length > 1 && L.some(l => l.replace(/[^\p{L}\p{N}]/gu, '').length < 2) ? .72 : 1); if (!best || sc > best[0] * 1.002) best = [sc, L.join('\n')]; };
  const go = (i, a) => { if (i === W.length) return test(a); if (a.length > 3) return; for (let j = i + 1; j <= W.length; j++) go(j, [...a, W.slice(i, j).join(' ')]); }; go(0, []);
  if (W.length === 1 && s.length > 5) for (const n of [2, 3]) { const q = Math.ceil(s.length / n); test(Array.from({ length: n }, (_, i) => s.slice(i * q, i * q + q)).filter(Boolean)); }
  if (breaks.size > 800) breaks.clear(); breaks.set(key, best[1]); return best[1];
}
const natural = it => { const q = 100, L = lay({ ...it, s: brk(it) }, q), fs = (it.fs || .1) * U, w = L.W / q * fs, h = L.h / q * fs, z = Math.min(1, it.mx ? it.mx * U / w : 1, it.bx ? it.bx[0] * U / w : 1, it.bx ? it.bx[1] * U / h : 1); return { w: w * z, h: h * z, fs: fs * z }; };
// 기준점에서 글자 상자 가운데까지의 거리 (왼쪽 맞춤이면 x가 왼쪽 끝)
const anchor = (it, w, h) => it.t !== 'txt' ? [0, 0] : [it.al === 'l' ? w / 2 : it.al === 'r' ? -w / 2 : 0, it.va === 't' ? h / 2 : it.va === 'b' ? -h / 2 : 0];
function text(it, k) {
  const N = natural(it), S = brk(it), px = clamp(step(N.fs * k), 8, it.st === 'foil' || it.st === 'puff' ? 230 : 420);
  const c = cached(['t', S, it.f, it.st, it.c, it.c2, it.al, it.ls, it.lh, it.cv, px, artGen(), it.st === 'ransom' ? it.id : 0].join('|'), () => {
    const L = lay({ ...it, s: S }, px), st = it.st || 'plain', M = Math.ceil(px * (st === 'neon' ? .8 : st === 'ransom' ? .4 : .45)) + 6, out = mk(L.W + M * 2, L.h + M * 2), x = out.getContext('2d', { willReadFrequently: st === 'foil' || st === 'puff' }), c1 = it.c || '#111', c2 = it.c2 || '#fff'; out.M = M; out.W = L.W; out.H = L.h; out.px = px; x.font = fontStr(L.f, px); x.textBaseline = 'alphabetic'; x.lineJoin = x.lineCap = 'round'; x.translate(M + L.W / 2, M + L.asc + L.oy);
    const put = (fn, dx = 0, dy = 0) => L.G.forEach(g => { if (g.m) { x.save(); x.translate(g.x + dx, g.y + dy); x.rotate(g.r); x.textAlign = 'center'; x[fn](g.c, 0, 0); x.restore(); } else { x.textAlign = 'left'; x[fn](g.c, g.x + dx, g.y + dy); } });
    if (st === 'label') { const r = rng(7); L.ws.forEach((w, i) => { if (!w) return; const X = L.al === 'l' ? -L.W / 2 : L.al === 'r' ? L.W / 2 - w : -w / 2, y = i * L.lh; x.save(); x.fillStyle = c2; rr(x, X - px * .20, y - L.asc - px * .15, w + px * .40, L.asc + L.des + px * .28, it.rd ? px * .3 : 0); x.fill(); x.restore(); r(); }); x.fillStyle = c1; put('fillText'); }
    else if (st === 'mark') { const r = rng(5); x.save(); x.globalCompositeOperation = 'source-over'; x.fillStyle = c2; L.ws.forEach((w, i) => { if (!w) return; const X = (L.al === 'l' ? -L.W / 2 : L.al === 'r' ? L.W / 2 - w : -w / 2) - px * .14, y = i * L.lh, t = y - L.asc * .52, b = y + L.des + px * .06; x.beginPath(); x.moveTo(X, t + px * .08); for (let j = 0; j <= 12; j++) x.lineTo(X + (w + px * .28) * j / 12, t + (r() - .5) * px * .06); for (let j = 12; j >= 0; j--) x.lineTo(X + (w + px * .28) * j / 12 + (r() - .5) * px * .05, b + (r() - .5) * px * .06); x.closePath(); x.fill(); }); x.restore(); x.fillStyle = c1; put('fillText'); }
    else if (st === 'sticker') { x.strokeStyle = c2; x.lineWidth = px * .30; x.shadowColor = 'rgba(25,10,25,.34)'; x.shadowBlur = px * .10; x.shadowOffsetY = px * .05; put('strokeText'); x.shadowColor = 'transparent'; put('strokeText'); x.fillStyle = c1; put('fillText'); }
    else if (st === 'outline') { x.strokeStyle = c1; x.lineWidth = px * .045; put('strokeText'); }
    else if (st === 'shadow') { x.fillStyle = x.strokeStyle = c2; x.lineWidth = px * .06; const D = px * .13, n = Math.max(3, D / 1.6 | 0); for (let i = n; i > 0; i--) { put('fillText', D * i / n, D * i / n); if (i === n || i === 1) put('strokeText', D * i / n, D * i / n); } x.lineWidth = px * .07; put('strokeText'); x.fillStyle = c1; put('fillText'); }
    else if (st === 'neon') { x.shadowColor = c1; x.fillStyle = c1; for (const b of [.55, .28, .12]) { x.shadowBlur = px * b; put('fillText'); } x.shadowColor = 'transparent'; x.fillStyle = '#fff'; x.globalAlpha = .82; put('fillText'); }
    else if (st === 'glitter') { const p = pat(x, c1, 'glitter'); out.wait = p === c1; if (p.setTransform) p.setTransform(new DOMMatrix().scale(Math.max(.5, px / 170))); x.strokeStyle = c2; if (it.c2) { x.lineWidth = px * .22; put('strokeText'); } x.fillStyle = p; put('fillText'); }
    else if (st === 'foil' || st === 'puff') { const cap = img('art/k/foilcap.webp'); out.wait = st === 'foil' && !cap.ok; const lw = px * ({ uih: .012, ui: .02, uis: .03, uim: .05, fat: .022, gas: .012, black: .03, cond: .03, wide: .05, dohyeon: .07, jua: .07 }[it.f] ?? .09); x.fillStyle = x.strokeStyle = '#fff'; x.lineWidth = lw; put('strokeText'); put('fillText'); x.setTransform(1, 0, 0, 1, 0, 0); inflate(out, st === 'foil' ? 'foil' : c1, px * .125); if (st === 'foil' && it.c && !/^#(fff|ffffff|111)$/.test(it.c)) tint(out, it.c); const s = mk(out.width, out.height), y = s.getContext('2d'); y.shadowColor = 'rgba(25,10,25,.32)'; y.shadowBlur = px * .07; y.shadowOffsetY = px * .045; y.drawImage(out, 0, 0); return Object.assign(s, { M, W: L.W, H: L.h, px, wait: out.wait }); }
    else if (st === 'ransom') { const r = rng((it.id || 1) * 31 + 7), Q = [['#fff', '#111'], ['#111', '#fff'], ['#e3142d', '#fff'], ['#ffd400', '#111'], ['#f3ead6', '#1b2a8a'], ['#ff8fb4', '#111'], ['#1d5cff', '#fff'], ['#d9d5cc', '#c01024'], ['#bfe8c9', '#123']], FN = ['black', 'myeong', 'ui', 'dohyeon', 'song', 'jua', 'gas', 'serif']; let last = -1; L.G.forEach(g => { let q = r() * Q.length | 0; if (q === last) q = (q + 1) % Q.length; last = q; const f = FN[r() * FN.length | 0], w = px * (1.0 + r() * .16), h = px * (1.10 + r() * .18), tx = r(); needFont(f, g.c); x.save(); x.translate(g.x, g.y - L.asc * .46 + (r() - .5) * px * .10); x.rotate((r() - .5) * .20 + g.r); x.shadowColor = 'rgba(20,10,20,.32)'; x.shadowBlur = px * .07; x.shadowOffsetY = px * .03; x.fillStyle = Q[q][0]; x.beginPath(); const j = () => (r() - .5) * px * .07; x.moveTo(-w / 2 + j(), -h / 2 + j()); x.lineTo(w / 2 + j(), -h / 2 + j()); x.lineTo(w / 2 + j(), h / 2 + j()); x.lineTo(-w / 2 + j(), h / 2 + j()); x.closePath(); x.fill(); x.shadowColor = 'transparent'; if (tx > .62) { x.save(); x.clip(); x.fillStyle = Q[q][1]; x.globalAlpha = .12; for (let a = -8; a < 8; a++) for (let b = -8; b < 8; b++) { x.beginPath(); x.arc(a * px * .12 + (b & 1) * px * .06, b * px * .10, px * .024, 0, 7); x.fill(); } x.restore(); } x.font = fontStr(f, px * (.86 + r() * .16)); x.textAlign = 'center'; x.fillStyle = Q[q][1]; const m = x.measureText(g.c); x.fillText(g.c, 0, (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2); x.restore(); }); }
    else { x.fillStyle = c1; put('fillText'); }
    return out;
  }); return { c, z: N.fs / c.px, N };
}

// ── 낙서 (직접 그린 선) ──
export const TF = {}; // 디자인이 정해 준 제목 글꼴 (designs.js 가 채운다)
export const BRUSH = [['pen', '펜'], ['marker', '형광펜'], ['crayon', '크레용'], ['glitter', '글리터']];
export function strokes(x, L, z, w0 = 1) { x.lineCap = x.lineJoin = 'round'; for (const l of L) { const P = l.p, n = P.length; if (!n) continue; x.save(); x.lineWidth = l.w * w0; const s = l.b === 'crayon' || l.b === 'glitter' ? pat(x, l.c, l.b) : l.c; if (s.setTransform) s.setTransform(new DOMMatrix().scale(.9)); x.strokeStyle = s; if (l.b === 'marker') { x.globalAlpha = .5; x.globalCompositeOperation = 'multiply'; x.lineCap = 'butt'; } x.beginPath(); x.moveTo(P[0][0] * z, P[0][1] * z); if (n === 1) x.lineTo(P[0][0] * z + .1, P[0][1] * z); for (let i = 1; i < n - 1; i++) { const a = (P[i][0] + P[i + 1][0]) / 2, b = (P[i][1] + P[i + 1][1]) / 2; x.quadraticCurveTo(P[i][0] * z, P[i][1] * z, a * z, b * z); } if (n > 1) x.lineTo(P[n - 1][0] * z, P[n - 1][1] * z); x.stroke(); x.restore(); } }

// ── 배경 ──
export const BGS = ['paper', 'crumple', 'grid', 'lines', 'dots'], PATS = [['check', '체크'], ['gingham', '깅엄'], ['dots', '도트'], ['stripe', '줄무늬'], ['ray', '햇살'], ['heart', '하트'], ['star', '별'], ['wave', '물결']], EDGES = [['none', '없음'], ['loop', '낙서'], ['scallop', '레이스'], ['line', '얇은 선'], ['check', '체크'], ['zig', '지그재그'], ['air', '항공 우편']];
function ground(x, b, H, k, t) {
  const g = b.bg || { t: 'paper', c: '#f6f0e4' }, ty = g.t;
  if (ty === 'grad') { const C = g.c?.length ? g.c : ['#ff8a5c', '#8fe0a0', '#f7e97a', '#ff6f61'], q = k / 5, c = mk(U * q, H * q), y = c.getContext('2d'); y.scale(q, q); painter(y, U * q, g.st ? 1.3 : t).bg(C[0], 0, U, H).mesh([C[1], C[2], C[3] || C[0], C[1], C[2]], g.sd || 4, U, H, .8); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, U, H); if (!g.st) painter(x, U * k, 1).grain(.10, U, H); return; }
  if (ty === 'poster') { const d = byId[g.id] || byId.gak, s = 1; x.fillStyle = d.pal[0]; x.fillRect(0, 0, U, H); x.save(); x.translate(0, (H - U * s) / 2); x.beginPath(); x.rect(0, 0, U, U); x.clip(); d.draw(painter(x, U * k, t), { lines: g.text?.length ? g.text : d.lines }); x.restore(); return; }
  if (ty === 'img') { x.fillStyle = '#d9d4e0'; x.fillRect(0, 0, U, H); const it = { id: 0, u: g.u, a: H / U, s: 1, fx: g.fx, c1: g.c1, c2: g.c2, sd: 0, cx: g.cx, cy: g.cy, cz: g.cz, fl: g.fl }, c = photo(it, k); x.drawImage(c, c.M, c.M, c.W, c.H, 0, 0, U, H); if (g.dim) { x.fillStyle = `rgba(0,0,0,${g.dim})`; x.fillRect(0, 0, U, H); } if (g.gr !== 0) painter(x, U * k, 1).grain(.10, U, H); return; }
  if (ty === 'pat') { const [a, c] = g.c || ['#ffd6e4', '#ff8fb8'], n = g.n || 9, s = U / n; x.fillStyle = a; x.fillRect(0, 0, U, H); x.fillStyle = c; const J = Math.ceil(H / s) + 1;
    if (g.p === 'gingham') { x.globalAlpha = .5; for (let i = 0; i < n; i += 2) x.fillRect(i * s, 0, s, H); for (let j = 0; j < J; j += 2) x.fillRect(0, j * s, U, s); x.globalAlpha = 1; }
    else if (g.p === 'dots') { x.beginPath(); for (let j = 0; j < J * 1.2; j++) for (let i = 0; i <= n; i++) { const X = (i + (j % 2 ? .5 : 0)) * s, Y = j * s * .866; x.moveTo(X + s * .2, Y); x.arc(X, Y, s * .2, 0, PI2); } x.fill(); }
    else if (g.p === 'stripe') for (let i = 0; i < n; i += 2) x.fillRect(i * s, 0, s, H);
    else if (g.p === 'ray') { const m = 14, R = 2200, cy = H * (g.cy || .5); for (let i = 0; i < m; i++) { const u = i / m * PI2 + t * .06, v = u + Math.PI / m; x.beginPath(); x.moveTo(U / 2, cy); x.lineTo(U / 2 + Math.cos(u) * R, cy + Math.sin(u) * R); x.lineTo(U / 2 + Math.cos(v) * R, cy + Math.sin(v) * R); x.fill(); } }
    else if (g.p === 'heart' || g.p === 'star') { const p = new Path2D(DOODLES[g.p === 'heart' ? 'heartf' : 'starf'][0].slice(5)); for (let j = 0; j < J * 1.1; j++) for (let i = 0; i <= n; i++) { x.save(); x.translate((i + (j % 2 ? .5 : 0)) * s - s * .25, j * s * .95 - s * .2); x.scale(s * .005, s * .005); x.fill(p); x.restore(); } }
    else if (g.p === 'wave') { for (let j = -1; j < J; j += 2) { x.beginPath(); x.moveTo(0, j * s); for (let i = 0; i <= 80; i++) x.lineTo(i / 80 * U, j * s + Math.sin(i / 80 * PI2 * n / 3) * s * .34); for (let i = 80; i >= 0; i--) x.lineTo(i / 80 * U, (j + 1) * s + Math.sin(i / 80 * PI2 * n / 3) * s * .34); x.fill(); } }
    else for (let j = 0; j < J; j++) for (let i = 0; i < n; i++) if ((i + j) & 1) x.fillRect(i * s, j * s, s + 1, s + 1);
    if (g.x) { x.save(); x.beginPath(); x.rect(0, 0, U, H); x.clip(); tex(x, U, H, g.x === 'crumple' ? 'crumple' : 'paper', .9); x.restore(); } return; }
  x.fillStyle = g.c || '#f6f0e4'; x.fillRect(0, 0, U, H); const q = g.x || 'paper'; if (q === 'flat') return; if (q === 'grid' || q === 'lines' || q === 'dots') { const s = 50, c = lum(hex6(g.c || '#f6f0e4')) > .5 ? 'rgba(60,110,210,.26)' : 'rgba(255,255,255,.20)'; x.strokeStyle = x.fillStyle = c; x.lineWidth = 2.4; x.beginPath(); if (q === 'dots') for (let Y = s; Y < H; Y += s) for (let X = s; X < U; X += s) { x.moveTo(X + 4, Y); x.arc(X, Y, 4, 0, PI2); } else { for (let Y = q === 'lines' ? 120 : s; Y < H; Y += q === 'lines' ? 62 : s) { x.moveTo(0, Y); x.lineTo(U, Y); } if (q === 'grid') for (let X = s; X < U; X += s) { x.moveTo(X, 0); x.lineTo(X, H); } } q === 'dots' ? x.fill() : x.stroke(); }
  x.save(); x.beginPath(); x.rect(0, 0, U, H); x.clip(); tex(x, U, H, q === 'crumple' ? 'crumple' : 'paper'); x.restore();
}
const hex6 = c => /^#[0-9a-f]{6}$/i.test(c) ? c : /^#[0-9a-f]{3}$/i.test(c) ? '#' + [...c.slice(1)].map(v => v + v).join('') : '#888888';
function edge(x, e, H) {
  if (!e?.k || e.k === 'none') return; const c = e.c || '#f2b705'; x.save(); x.strokeStyle = x.fillStyle = c; x.lineCap = x.lineJoin = 'round';
  if (e.k === 'loop') { const m = 52, w = U - m * 2, h = H - m * 2, L = 2 * (w + h), n = Math.round(L / 92), r = rng(3); x.lineWidth = 9; x.beginPath(); const at = s => { s = (s % L + L) % L; if (s < w) return [m + s, m, 1, 0]; s -= w; if (s < h) return [m + w, m + s, 0, 1]; s -= h; if (s < w) return [m + w - s, m + h, -1, 0]; s -= w; return [m, m + h - s, 0, -1]; }; const A = Array.from({ length: n + 1 }, () => .75 + r() * .5); for (let i = 0; i <= n * 26; i++) { const u = i / 26, [X, Y, tx, ty] = at(u / n * L), j = u | 0, R = 26 * (A[j % n] + (A[(j + 1) % n] - A[j % n]) * (u - j)), a = u * PI2; x[i ? 'lineTo' : 'moveTo'](X + tx * Math.sin(a) * R * 1.5 + ty * Math.cos(a) * R, Y + ty * Math.sin(a) * R * 1.5 - tx * Math.cos(a) * R); } x.stroke(); }
  else if (e.k === 'scallop') { const n = 15, s = U / n, m = Math.round(H / s), v = H / m; x.beginPath(); x.rect(-20, -20, U + 40, H + 40); const R = s * .62; x.moveTo(s * .6, s * .6); const i0 = s * .55; x.save(); x.beginPath(); for (let i = 0; i <= n; i++) for (const y of [0, H]) { x.moveTo(i * s + R, y); x.arc(i * s, y, R, 0, PI2); } for (let j = 1; j < m; j++) for (const X of [0, U]) { x.moveTo(X + R, j * v); x.arc(X, j * v, R, 0, PI2); } x.fill(); x.restore(); void i0; }
  else if (e.k === 'line') { x.lineWidth = 4; x.strokeRect(34, 34, U - 68, H - 68); x.lineWidth = 1.6; x.strokeRect(46, 46, U - 92, H - 92); }
  else if (e.k === 'check') { const s = 40, n = Math.round(U / s), m = Math.round(H / s), v = H / m; for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) if ((i < 2 || j < 2 || i >= n - 2 || j >= m - 2) && (i + j) % 2 === 0) x.fillRect(i * U / n, j * v, U / n + .5, v + .5); }
  else if (e.k === 'air') { const m = 34, s = 62, C = [c, e.c2 || '#1f4fa8']; x.save(); x.beginPath(); x.rect(0, 0, U, H); x.rect(m, m, U - m * 2, H - m * 2); x.clip('evenodd'); let i = 0; for (let a = -H; a < U + H; a += s, i++) { x.fillStyle = C[i % 2]; x.beginPath(); x.moveTo(a, H); x.lineTo(a + s * .56, H); x.lineTo(a + s * .56 + H * .5, 0); x.lineTo(a + H * .5, 0); x.fill(); } x.restore(); }
  else if (e.k === 'zig') { const s = 50, z = (a, b, f, n) => { x.beginPath(); for (let i = 0; i <= n; i++) f(i, i % 2 ? b : a); x.stroke(); }; x.lineWidth = 12; const n = Math.round(U / s), m = Math.round(H / s); z(26, 62, (i, y) => x.lineTo(i * U / n, y), n); z(H - 26, H - 62, (i, y) => x.lineTo(i * U / n, y), n); z(26, 62, (i, X) => x.lineTo(X, i * H / m), m); z(U - 26, U - 62, (i, X) => x.lineTo(X, i * H / m), m); }
  x.restore();
}

// ── 한 장 그리기 ──
export function drawItem(x, it, k, t = 0, j) {
  x.save(); x.translate((it.x + (j?.x || 0)) * U, (it.y + (j?.y || 0)) * U); x.rotate(((it.r || 0) + (j?.r || 0)) * Math.PI / 180); if (j?.z) x.scale(j.z, j.z); if (j?.a != null) x.globalAlpha = j.a; if (it.f1) x.scale(-1, 1); if (it.o != null && it.o < 1) x.globalAlpha *= it.o; if (it.mul) x.globalCompositeOperation = 'multiply'; x.imageSmoothingQuality = 'high';
  if (it.t === 'txt') { if (String(it.s || '').trim()) { const { c, z, N } = text(it, k), [ax, ay] = anchor(it, N.w, N.h); x.drawImage(c, ax - (c.W / 2 + c.M) * z, ay - (c.H / 2 + c.M) * z, c.width * z, c.height * z); } }
  else if (it.t === 'draw') { const w = it.s * U; strokes(x, it.L, w, w); }
  else { const c = it.t === 'img' ? photo(it, k) : sticker(it, k, t); if (c) { const z = it.s * U / c.W; x.drawImage(c, -(c.W / 2 + c.M) * z, -(c.H / 2 + c.M) * z, c.width * z, c.height * z); } }
  x.restore();
}
// 꼼지락: 스톱모션처럼 1초에 네 번 살짝 어긋나게. 열릴 때(o.in초)는 한 장씩 착착 붙는다
const wob = (it, q, k) => { const r = rng(hashStr(it.id + ':' + q) % 99991 + 1), a = (it.b ? .4 : 1) * k; return { x: (r() - .5) * .007 * a, y: (r() - .5) * .007 * a, r: (r() - .5) * 1.9 * a }; };
const pin = (it, i, n, s) => { const st = .12 + i * Math.min(.075, 1.15 / n), p = clamp((s - st) / .34, 0, 1); if (p <= 0) return null; const e = 1 - Math.pow(1 - p, 3), big = it.t !== 'txt' && it.s > .7, d = i % 2 ? 1 : -1; return { a: Math.min(1, p * 3.5) * (it.o ?? 1), z: big ? 1 + (1 - e) * .10 : 1 + (1 - e) * .55 - Math.sin(p * Math.PI) * .045, r: (1 - e) * d * (big ? 5 : 15), y: big ? (1 - e) * .16 : 0 }; };
export const introTime = b => .12 + Math.min(1.15, (b.it?.length || 0) * .075) + .36;
// 화면 가득 표지(o.fade)는 아래로 갈수록 배경에 스며든다. 제목 자리까지 내려오지 않는 사진과 스티커는 바래지 않게 그 위에 그린다
const FADE = [[0, 0], [.54, 0], [.70, .26], [.88, .78], [1, 1]];
const melt = (x, H) => { const g = x.createLinearGradient(0, 0, 0, H); for (const [p, a] of FADE) g.addColorStop(p, `rgba(0,0,0,${a})`); x.save(); x.globalCompositeOperation = 'destination-out'; x.fillStyle = g; x.fillRect(0, 0, U, H + 9); x.restore(); };
const foot = it => { const { y, w, h, r } = boxOf(it), a = r * Math.PI / 180; return y + (Math.abs(Math.sin(a)) * w + Math.abs(Math.cos(a)) * h) / 2; };
// 화면 가득 표지에 올린 사진은 앨범 그림처럼 모서리를 아주 살짝 굴린다 (모양이나 테두리를 고른 사진은 그대로)
export const skin = (b, it) => b.ly === 'full' && it.t === 'img' && !/^[ckb]:/.test(it.u || '') && (!it.sh || it.sh === 'rect') && (!it.bd || it.bd === 'none') ? { ...it, sh: 'soft' } : it;
export function drawBoard(ctx, W, b, t = 0, o = {}) {
  const k = W / U, H = U * (b.r || 1), L = b.it || [], q = b.mv && !o.calm ? Math.floor(t * 4) : 0; ctx.save(); ctx.scale(k, k); if (o.fade) ctx.clearRect(0, 0, U, H + 9); ctx.beginPath(); ctx.rect(0, 0, U, H + (o.fade ? 9 : 0)); ctx.clip();
  if (!o.from) { ground(ctx, b, H, k, t); edge(ctx, b.fr, H); }
  let cut = o.fade ? L.findLastIndex(it => foot(it) > (b.r || 1) - .19) : -2; if (cut === -1) { melt(ctx, H); cut = -2; }
  for (let i = o.from || 0; i < Math.min(L.length, o.to ?? L.length); i++) { if (cut >= 0 && i === cut + 1) { melt(ctx, H); cut = -2; } const it = skin(b, L[i]); if (it.id === o.skip) continue; let j = null; if (o.in != null) { j = pin(it, i, L.length, o.in); if (!j) continue; } else if (q && !it.nw && (it.t === 'txt' || it.s < .72)) j = wob(it, q, 1); try { drawItem(ctx, it, k, t, j); } catch (e) { console.error(e); } }
  if (cut >= 0) melt(ctx, H);
  if (o.ov && b.ov) for (const it of b.ov) try { ctx.save(); if (lum(it.c || '#000') > .8) { ctx.shadowColor = 'rgba(0,0,0,.42)'; ctx.shadowBlur = W * .05; } drawItem(ctx, it.b === 'title' && b.dz?.includes('tf') ? { ...it, f: TF[b.d] || 'ui' } : it, k, t); ctx.restore(); } catch (e) { console.error(e); } // 목록에서만 보이는 제목 (초대장에서는 진짜 글자로 쓴다)
  ctx.restore();
}
export function sizeOf(it) { if (it.t === 'txt') { const n = natural(it); return [Math.max(n.w, 30) / U, Math.max(n.h, 30) / U]; } if (it.t === 'img') return [it.s, dims(it).h * it.s]; if (it.t === 'draw') return [it.s, it.s * (it.a || 1)]; return [it.s, it.s * (it.a || stkA(it.k))]; }
export function boxOf(it) { const [w, h] = sizeOf(it), [ax, ay] = anchor(it, w, h), a = (it.r || 0) * Math.PI / 180, c = Math.cos(a), n = Math.sin(a); return { x: it.x + ax * c - ay * n, y: it.y + ax * n + ay * c, w, h, r: it.r || 0 }; }
export function hit(b, X, Y, pad = .012) { for (let i = (b.it || []).length - 1; i >= 0; i--) { const it = b.it[i]; if (it.lk) continue; const { x, y, w, h } = boxOf(it), a = -(it.r || 0) * Math.PI / 180, dx = X - x, dy = Y - y, u = dx * Math.cos(a) - dy * Math.sin(a), v = dx * Math.sin(a) + dy * Math.cos(a), p = Math.max(pad, .04 - Math.min(w, h) / 2); if (Math.abs(u) < w / 2 + p && Math.abs(v) < h / 2 + p) return it; } return null; }
// 1초에 몇 번 다시 그려야 하나 (0이면 멈춘 그림)
export const pace = b => Math.max(b?.bg?.t === 'poster' ? 15 : (b?.bg?.t === 'grad' && !b.bg.st) || b?.bg?.p === 'ray' ? 8 : 0, (b?.it || []).some(i => i.t === 'stk' && i.k?.startsWith('c:') && !i.bd && (!i.fx || i.fx === 'none')) ? 8 : 0, b?.mv ? 4 : 0);
const pals = new Map();
export function boardPal(b) { if (b.glow?.length) return b.glow; const key = JSON.stringify([b.bg, b.fr, (b.it || []).map(i => [i.u, i.k, i.c, i.x, i.y, i.s])]) + LRU.size; let p = pals.get(key); if (p) return p; const c = mk(40, 40 * (b.r || 1)); try { drawBoard(c.getContext('2d'), 40, b, .9); p = palette(c); } catch { p = ['#d9d4e6', '#ffb3cf', '#a8e6df']; } pals.set(key, p); if (pals.size > 40) pals.delete(pals.keys().next().value); return p; }

// ── 모임 정보와 이어진 글자 (dn: 모임 날짜를 따라가는 숫자 풍선, 10의 자리와 1의 자리) ──
const EN = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'], MO = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
export const BIND = { title: ['제목', e => e.title], say: ['표지 문구', (e, b) => b?.say || e.title], date: ['날짜', e => fmt.short(e.starts_at)], dateK: ['날짜 (한글)', e => fmt.date(e.starts_at)], dateE: ['날짜 (영문)', e => { const d = new Date(e.starts_at); return `${EN[d.getDay()]}, ${MO[d.getMonth()]} ${d.getDate()}`; }], time: ['시간', e => fmt.time(e.starts_at)], hm: ['시계', e => fmt.hm(e.starts_at)], place: ['장소', e => e.template_type === 'taxi' && e.meta_json?.destination ? `${e.location_name || '출발지'} → ${e.meta_json.destination}` : e.location_name || '장소'], host: ['여는 사람', e => e.host?.nickname || '나'], dday: ['디데이', e => dday(e)], day: ['일', e => String(new Date(e.starts_at).getDate())], mon: ['월', e => String(new Date(e.starts_at).getMonth() + 1)], dress: ['드레스코드', e => e.meta_json?.dress || '편한 옷'] };
export const swapNum = (it, k) => { it.s = +(it.s * stkA(it.k) / stkA(k)).toFixed(4); it.k = k; }; // 숫자를 바꿔도 풍선 키는 그대로
export function bindBoard(b, e) { let ch = false; const D = new Date(e?.starts_at).getDate(); if (b?.ov) for (const it of b.ov) { if (it.b === 'title') { if (b.tf) it.f = b.tf; if (b.tt?.c) it.c = b.tt.c; } if (BIND[it.b]) it.s = String(BIND[it.b][1](e, b) ?? ''); } for (const it of b?.it || []) if (it.dn && D) { const k = 'k:n' + (it.dn === 10 ? D / 10 | 0 : D % 10); if (k !== it.k) { swapNum(it, k); ch = true; } } else if (it.b && BIND[it.b]) { const v = `${it.pre || ''}${BIND[it.b][1](e, b) ?? ''}${it.suf || ''}`; if (v !== it.s) { it.s = v; ch = true; } } return ch; }
// 어떤 커버든 편집할 수 있는 보드로
export function toBoard(c) { if (c?.kind === 'board') return structuredClone(c); let id = 1; const st = (c?.st || []).map(s => { const p = /^(heart|star|bow|cherry|bubble)$/.test(s.id) ? s.id : s.id; return { id: id++, t: 'stk', k: 'c:' + p, x: s.x, y: s.y, s: .26 * (+s.s || 1), r: +s.r || 0 }; }); if (c?.kind === 'image') return { kind: 'board', r: 1, bg: { t: 'img', u: c.url, gr: 0 }, it: [...(c.text?.[0] ? [{ id: id++, t: 'txt', s: c.text[0], x: .5, y: .84, fs: .13, f: 'ui', c: '#fff', c2: '#111', st: 'sticker', mx: .9 }] : []), ...st] }; return { kind: 'board', r: 1, bg: { t: 'poster', id: c?.id || 'gak', text: c?.text || [] }, it: st }; }
export const BACKS = [['silkc', '아이보리 새틴'], ['silkp', '핑크 새틴'], ['silkb', '하늘 새틴'], ['silkw', '와인 새틴'], ['silkk', '블랙 새틴'], ['sun', '창가 햇살'], ['pool', '물결'], ['dusk', '노을'], ['night', '불꽃놀이'], ['pearl', '진주'], ['reedo', '노을 유리'], ['reedb', '파란 유리'], ['reedg', '초록 유리'], ['bokg', '금빛'], ['snow', '첫눈']];
export const urls = b => [...(b?.bg?.u ? [b.bg.u] : []), ...(b?.it || []).filter(i => i.t === 'img').map(i => i.u)];
