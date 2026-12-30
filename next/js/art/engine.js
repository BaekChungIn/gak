// 짤 엔진: 커버, 티켓, 공유 이미지를 전부 같은 캔버스 코드로 그린다.
import { rng } from '../util.js';
import { isLocal, localUrl } from '../local.js';
// 기본은 기기에 든 애플 글씨체. 굵기만 다른 여섯 벌로 쓴다 (ui 굵게, uih 가장 굵게, uis 조금 굵게, uim 보통, uil 얇게, uit 가늘게)
const KR = '-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Pretendard Variable",Pretendard,"Noto Sans KR","Noto Sans CJK KR",sans-serif';
export const APPLE = CSS.supports('font', '-apple-system-body') || /Mac|iPhone|iPad/.test(navigator.platform);
export const F = {
  uih: KR, uis: KR, uim: KR, uil: KR, uit: KR,
  black: `"Black Han Sans",${KR}`, fat: `"Bagel Fat One",${KR}`, gas: `"Gasoek One",${KR}`, jua: `"Jua",${KR}`, brush: `"Dokdo",${KR}`, pen: `"Nanum Pen Script",${KR}`,
  serif: `"Gowun Batang","Noto Serif KR","Noto Serif CJK KR",serif`, song: `"Song Myung","Noto Serif KR","Noto Serif CJK KR",serif`, pixel: `Galmuri11,"DungGeunMo",${KR}`, gugi: `"Gugi",${KR}`, ui: KR, wide: `"Unbounded",${KR}`,
  dohyeon: `"Do Hyeon",${KR}`, myeong: `"Noto Serif KR","Noto Serif CJK KR",serif`, gaegu: `"Gaegu",${KR}`, melody: `"Hi Melody",${KR}`, cute: `"Cute Font",${KR}`, east: `"East Sea Dokdo",${KR}`, yeon: `"Yeon Sung",${KR}`, mono: `ui-monospace,Menlo,"Nanum Gothic Coding","Noto Sans Mono CJK KR",${KR}`,
  hahm: `"Hahmlet","Noto Serif KR","Noto Serif CJK KR",serif`, light: `"Nanum Myeongjo","Noto Serif KR","Noto Serif CJK KR",serif`, dodum: `"Gowun Dodum",${KR}`, inst: `"Instrument Serif","Nanum Myeongjo","Noto Serif KR","Noto Serif CJK KR",serif`,
  didot: `"Playfair Display","Noto Serif KR","Noto Serif CJK KR",serif`, cond: `"Anton","Black Han Sans",${KR}`, script: `"Great Vibes","Nanum Pen Script",${KR}`,
};
const WEBFONT = { black: 'Black Han Sans', fat: 'Bagel Fat One', gas: 'Gasoek One', jua: 'Jua', brush: 'Dokdo', pen: 'Nanum Pen Script', serif: 'Gowun Batang', song: 'Song Myung', pixel: 'Galmuri11', gugi: 'Gugi', wide: 'Unbounded', ui: 'Pretendard Variable', uih: 'Pretendard Variable', uis: 'Pretendard Variable', uim: 'Pretendard Variable', uil: 'Pretendard Variable', uit: 'Pretendard Variable', dohyeon: 'Do Hyeon', myeong: 'Noto Serif KR', gaegu: 'Gaegu', melody: 'Hi Melody', cute: 'Cute Font', east: 'East Sea Dokdo', yeon: 'Yeon Sung', mono: 'Nanum Gothic Coding', didot: ['Playfair Display', 'Noto Serif KR'], cond: ['Anton', 'Black Han Sans'], script: ['Great Vibes', 'Nanum Pen Script'], hahm: 'Hahmlet', light: 'Nanum Myeongjo', dodum: 'Gowun Dodum', inst: ['Instrument Serif', 'Nanum Myeongjo'] };
const heavy = { ui: 700, uih: 900, uis: 600, uim: 500, uil: 300, uit: 200, wide: 700, serif: 700, myeong: 900, didot: 900, gaegu: 700, mono: 700, hahm: 500 };
export const domWt = f => ({ hahm: 500, ui: 700, uih: 900, uis: 600, uim: 500, uil: 300, uit: 200, serif: 700 })[f] || ''; // 제목을 HTML로 쓸 때의 굵기
const GW = { Unbounded: '700', 'Gowun Batang': '700', 'Noto Serif KR': '900', Gaegu: '700', 'Nanum Gothic Coding': '700', 'Playfair Display': '900', Hahmlet: '500' }; // 구글 폰트에서 받을 굵기
export const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };

// ── 리소스 로딩: 늦게 온 폰트/그림은 도착하면 다시 그리게 알려준다 ──
const subs = new Set(); let gen = 0; export const artGen = () => gen;
export const onArt = f => { subs.add(f); return () => subs.delete(f); };
const bump = () => { gen++; layers.clear(); subs.forEach(f => f()); };
const fonts = new Map(), sheets = new Set();
// 글꼴 CSS는 그 글꼴을 쓰는 순간에만 받는다 (한글 폰트 CSS가 무거워서)
function css(name) { if (sheets.has(name) || /Pretendard/.test(name) || APPLE && name === 'Nanum Gothic Coding') return; sheets.add(name); if (name === 'Galmuri11') { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'https://cdn.jsdelivr.net/npm/galmuri@2.40.3/dist/galmuri.css'; l.onload = () => { fonts.clear(); bump(); }; return document.head.append(l); } const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = `https://fonts.googleapis.com/css2?family=${name.replace(/ /g, '+')}${GW[name] ? ':wght@' + GW[name] : ''}&display=swap`; l.onload = () => { fonts.clear(); bump(); }; document.head.append(l); }
const loadF = (f, text) => Promise.all([].concat(WEBFONT[f]).map(n => document.fonts.load(`${heavy[f] || 400} 40px "${n}"`, text).then(r => { if (!r.length && ![...document.fonts].some(q => q.family.replace(/["']/g, '') === n)) css(n); return r.length; })));
export function needFont(f, text) {
  const k = f + '|' + [...new Set(text)].sort().join(''); if (fonts.has(k) || !document.fonts) return; fonts.set(k, 0);
  loadF(f, text).then(r => { fonts.set(k, 1); if (r.some(Boolean)) bump(); }).catch(() => {});
}
export const domFont = f => [].concat(WEBFONT[f] || []).forEach(css); // HTML 글자에 쓸 때
export const fontStr = (f, size, wt) => `${wt || heavy[f] || 400} ${size}px ${F[f] || F.ui}`;
export const fontsReset = () => { fonts.clear(); bump(); }; // 웹폰트 CSS가 늦게 도착했을 때
export const fontsReady = async list => { const go = () => Promise.all(list.map(([f, t]) => loadF(f, t).catch(() => {}))); await Promise.race([go().then(() => new Promise(r => setTimeout(r, 350))).then(go), new Promise(r => setTimeout(r, 3500))]); };
const imgs = new Map();
export function img(url) {
  let o = imgs.get(url); if (o) return o; o = { ok: false, el: new Image() }; imgs.set(url, o);
  if (/^https?:/.test(url)) o.el.crossOrigin = 'anonymous'; const lc = isLocal(url);
  o.p = new Promise(r => { o.el.onload = () => { o.ok = true; subs.forEach(f => f()); r(o); }; o.el.onerror = () => { o.err = true; r(o); }; if (lc) localUrl(url).then(u => { if (u) o.el.src = u; else { o.err = true; r(o); } }); }); if (!lc) o.el.src = url; return o;
}
// 지금 받고 있는 그림이 다 올 때까지 (길어도 ms까지만) 기다린다
export const settle = (ms = 900) => new Promise(r => { const t0 = performance.now(), f = () => { if (performance.now() - t0 > ms || ![...imgs.values()].some(o => !o.ok && !o.err)) r(); else setTimeout(f, 40); }; setTimeout(f, 30); });
export const loading = () => [...imgs.values()].some(o => !o.ok && !o.err);
export const spriteUrl = (n, small) => `art/${small ? 's/' : ''}${n}.webp`;

// ── 레이어 캐시 (글자 효과처럼 비싼 것) ──
const layers = new Map();
function layer(key, make) { let c = layers.get(key); if (!c) { c = make(); layers.set(key, c); if (layers.size > 90) layers.delete(layers.keys().next().value); } else { layers.delete(key); layers.set(key, c); } return c; }

// ── 풍선/크롬 글자: 글자 모양을 부풀려 빛을 입힌다 (어떤 글자든 즉석에서) ──
const mix = (a, b, t) => a + (b - a) * t, sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const hex = h => { h = h.replace('#', ''); if (h.length === 3) h = [...h].map(c => c + c).join(''); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); };
export const rgba = (h, a) => { const [r, g, b] = hex(h); return `rgba(${r},${g},${b},${a})`; };
const caps = new Map();
function foilcap() { const o = img('art/k/foilcap.webp'); if (!o.ok) return null; const c = mk(128, 128), x = c.getContext('2d'); x.drawImage(o.el, 0, 0, 128, 128); const d = x.getImageData(0, 0, 128, 128).data, m = new Uint8Array(128 * 128 * 3); for (let i = 0; i < 16384; i++) { m[i * 3] = d[i * 4]; m[i * 3 + 1] = d[i * 4 + 1]; m[i * 3 + 2] = d[i * 4 + 2]; } return m; }
function matcap(kind) { // 128x128 법선 → 색
  if (caps.has(kind)) return caps.get(kind); if (kind === 'foil') { const m = foilcap(); if (m) caps.set(kind, m); return m || matcap('chrome'); } const N = 128, o = new Uint8Array(N * N * 3), chrome = kind === 'chrome' || kind.startsWith('chrome'); const base = chrome ? (kind.split(':')[1] ? hex(kind.split(':')[1]) : [235, 232, 250]) : hex(kind);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    let x = i / (N - 1) * 2 - 1, y = 1 - j / (N - 1) * 2, r2 = x * x + y * y; if (r2 > .98) { const k = Math.sqrt(.98 / r2); x *= k; y *= k; r2 = .98; } const z = Math.sqrt(1 - r2), rx = 2 * z * x, ry = 2 * z * y, rz = 2 * z * z - 1; let c;
    const soft = (cx, cy, w, h, s) => sm(w + s, w - s, Math.abs(rx - cx)) * sm(h + s, h - s, Math.abs(ry - cy)) * (rz > -.2 ? 1 : 0), fr = Math.pow(1 - z, 3);
    if (chrome) { const t = sm(-.9, .9, ry); c = [mix(150, 250, t), mix(120, 245, t), mix(205, 255, t)]; const b = Math.exp(-(((ry + .05) / .17) ** 2)); c = c.map((v, k) => v * (1 - .72 * b) + [40, 18, 70][k] * .3 * b); const ang = Math.atan2(y, x) + r2 * 2.2; const ir = [0, 2.1, 4.2].map(q => .5 + .5 * Math.cos(ang * 1.5 + q)); c = c.map((v, k) => v * (.72 + .42 * ir[k] * (.35 + r2 * .8)) * base[k] / 238); }
    else { const d = Math.max(0, x * -.42 + y * .74 + z * .52), dark = base.map(v => Math.pow(v / 255, 1.5) * 255 * .55); c = base.map((v, k) => mix(dark[k], v * 1.08 + 10, sm(-.05, .85, d))); c = c.map((v, k) => v + fr * [255, 190, 240][k] * .55); }
    const h = soft(-.42, .72, .30, .17, .09) * (chrome ? 1 : .92) + soft(.55, .52, .09, .11, .05) * .6 + soft(.93, -.05, .10, .55, .08) * (chrome ? .5 : .22); c = c.map((v, k) => Math.min(255, v + h * 255));
    const q = (j * N + i) * 3; o[q] = c[0]; o[q + 1] = c[1]; o[q + 2] = c[2];
  } caps.set(kind, o); return o;
}
export function inflate(src, kind = 'chrome', R) {
  const fo = kind === 'foil';
  const w = src.width, h = src.height, cx = src.getContext('2d', { willReadFrequently: true }), id = cx.getImageData(0, 0, w, h), a = id.data, n = w * h, d = new Float32Array(n); R ||= h * .12;
  for (let i = 0; i < n; i++) d[i] = a[i * 4 + 3] > 100 ? 1e6 : 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (!d[i]) continue; let m = x && y ? 1e6 : 1; if (x) m = Math.min(m, d[i - 1] + 1); if (y) { m = Math.min(m, d[i - w] + 1); if (x) m = Math.min(m, d[i - w - 1] + 1.414); if (x < w - 1) m = Math.min(m, d[i - w + 1] + 1.414); } d[i] = m; }
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) { const i = y * w + x; if (!d[i]) continue; let m = d[i]; if (x < w - 1) m = Math.min(m, d[i + 1] + 1); if (y < h - 1) { m = Math.min(m, d[i + w] + 1); if (x < w - 1) m = Math.min(m, d[i + w + 1] + 1.414); if (x) m = Math.min(m, d[i + w - 1] + 1.414); } d[i] = m; }
  let H = new Float32Array(n), T = new Float32Array(n); for (let i = 0; i < n; i++) { const t = Math.min(1, d[i] / R); H[i] = Math.sqrt(1 - (1 - t) * (1 - t)) * R; }
  const br = Math.max(1, Math.round(R * .16)); // 능선이 각지지 않게 살짝 뭉갠다
  for (let k = 0; k < 2; k++) { for (let y = 0; y < h; y++) { let s = 0; const o = y * w; for (let x = -br; x < w; x++) { if (x + br < w) s += H[o + x + br]; if (x - br - 1 >= 0) s -= H[o + x - br - 1]; if (x >= 0) T[o + x] = s / (2 * br + 1); } } for (let x = 0; x < w; x++) { let s = 0; for (let y = -br; y < h; y++) { if (y + br < h) s += T[(y + br) * w + x]; if (y - br - 1 >= 0) s -= T[(y - br - 1) * w + x]; if (y >= 0) H[y * w + x] = s / (2 * br + 1); } } }
  if (fo) { const f = 6.28 / (R * .62), q = R * .20; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (d[i] > 0 && d[i] < R * .8) H[i] += Math.exp(-((d[i] / q) ** 2)) * R * .085 * Math.sin(x * f + 1.7 * Math.sin(y * f * .53)) * Math.cos(y * f * 1.07 + 1.3 * Math.sin(x * f * .41)); } }
  const M = matcap(kind);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (!a[i * 4 + 3]) continue; const gx = (H[x < w - 1 ? i + 1 : i] - H[x ? i - 1 : i]) * .5, gy = (H[y < h - 1 ? i + w : i] - H[y ? i - w : i]) * .5, l = 1 / Math.sqrt(gx * gx + gy * gy + 1), q = ((Math.round((1 - gy * l) * 63.5) | 0) * 128 + Math.round((-gx * l + 1) * 63.5)) * 3; a[i * 4] = M[q]; a[i * 4 + 1] = M[q + 1]; a[i * 4 + 2] = M[q + 2]; }
  cx.putImageData(id, 0, 0); return src;
}

// ── 글자 배치 ──
const probe = mk(8, 8).getContext('2d');
export function fit(text, f, w, h, { lh = 1.06, sx = 1, max = 900, wt } = {}) {
  const lines = String(text).split('\n'); probe.font = fontStr(f, 100, wt); const mw = Math.max(1, ...lines.map(l => probe.measureText(l).width)) * sx / 100, m = probe.measureText('각힣g'); const asc = m.actualBoundingBoxAscent / 100 || .8, des = probe.measureText('각').actualBoundingBoxDescent / 100 || .1;
  const size = Math.min(w / mw, h / (asc + des + (lines.length - 1) * lh), max); return { lines, size, asc, des, lh, width: mw * size, height: (asc + des + (lines.length - 1) * lh) * size };
}
function textLayer(text, o, k) {
  const { f = 'uih', w = 800, h = 300, sx = 1, lh = 1.06, style = 'flat', c = '#fff', side = '#000', line = '#fff', depth = 26, lw = 14, wt, dir = [1, 1], align = 'center', glow } = o;
  return layer(['t', text, f, w, h, sx, lh, style, c, side, line, depth, lw, wt, dir, align, glow, k.toFixed(2)].join('|'), () => {
    needFont(f, text); const L = fit(text, f, w, h, { lh, sx, wt }), pad = (style === 'ext' ? depth : 0) + lw + 20 + (glow ? 40 : 0), W = L.width + pad * 2, H = L.height + pad * 2, cv = mk(W * k, H * k), x = cv.getContext('2d'); x.scale(k, k); cv.lw = W; cv.lh = H; cv.tw = L.width; cv.th = L.height; cv.pad = pad;
    const put = (fn, dx = 0, dy = 0) => { x.font = fontStr(f, L.size, wt); x.textAlign = align; x.textBaseline = 'alphabetic'; x.lineJoin = 'round'; L.lines.forEach((l, i) => { x.save(); x.translate((align === 'center' ? W / 2 : align === 'left' ? pad : W - pad) + dx, pad + L.asc * L.size + i * lh * L.size + dy); x.scale(sx, 1); x[fn](l, 0, 0); x.restore(); }); };
    if (glow) { x.shadowColor = glow; x.shadowBlur = 34 * k; }
    if (style === 'ext') { const n = Math.ceil(depth / 1.5); x.fillStyle = x.strokeStyle = side; x.lineWidth = lw; for (let i = n; i >= 0; i--) { const q = i / n * depth; if (lw) put('strokeText', q * dir[0], q * dir[1]); put('fillText', q * dir[0], q * dir[1]); } x.shadowBlur = 0; if (o.edge) { x.strokeStyle = o.edge; x.lineWidth = lw * .55; put('strokeText'); } x.fillStyle = grad(x, c, pad, L.height); put('fillText'); }
    else if (style === 'sticker') { x.strokeStyle = side; x.lineWidth = lw * 2 + 10; put('strokeText'); x.strokeStyle = line; x.lineWidth = lw * 2; x.shadowBlur = 0; put('strokeText'); x.fillStyle = grad(x, c, pad, L.height); put('fillText'); }
    else if (style === 'puff') { x.fillStyle = x.strokeStyle = '#fff'; x.lineWidth = lw; if (lw) put('strokeText'); put('fillText'); inflate(cv, c, L.size * k * (o.bevel || .13)); }
    else if (style === 'line') { x.strokeStyle = c; x.lineWidth = lw; put('strokeText'); }
    else { x.fillStyle = grad(x, c, pad, L.height); put('fillText'); }
    return cv;
  });
}
const grad = (x, c, y0, h) => { if (!Array.isArray(c)) return c; const g = x.createLinearGradient(0, y0, 0, y0 + h); c.forEach((v, i) => g.addColorStop(i / (c.length - 1), v)); return g; };

// ── 질감 ──
let noiseC; const noiseTile = () => noiseC ||= (() => { const c = mk(200, 200), x = c.getContext('2d'), d = x.createImageData(200, 200); for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } x.putImageData(d, 0, 0); return c; })();
export const rr = (x, a, b, w, h, r) => { x.beginPath(); if (x.roundRect) x.roundRect(a, b, w, h, r); else { r = Math.min(typeof r === 'number' ? r : 0, w / 2, h / 2); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); } };
export const star4 = (x, cx, cy, r, th = .12) => { x.beginPath(); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 - Math.PI / 2, b = a + Math.PI / 4; x[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * r, cy + Math.sin(a) * r); x.quadraticCurveTo(cx + Math.cos(b) * r * th, cy + Math.sin(b) * r * th, cx + Math.cos(a + Math.PI / 2) * r, cy + Math.sin(a + Math.PI / 2) * r); } x.closePath(); };

// ── 붓: 1000 x 1000 좌표로 그린다. t(초)에 따라 움직인다 ──
export function painter(ctx, S, t = 0, o = {}) {
  const k = S / (o.units || 1000), small = S < 300, x = ctx, P = {
    x, t, k, small, S,
    bg(c, ang = 90, W = 1000, H = 1000) { if (Array.isArray(c)) { const a = ang * Math.PI / 180, dx = Math.cos(a) * W / 2, dy = Math.sin(a) * H / 2, g = x.createLinearGradient(W / 2 - dx, H / 2 - dy, W / 2 + dx, H / 2 + dy); c.forEach((v, i) => g.addColorStop(i / (c.length - 1), v)); c = g; } x.fillStyle = c; x.fillRect(0, 0, W, H); return P; },
    mesh(cs, seed = 1, W = 1000, H = 1000, amp = 1) { const r = rng(seed + 7); cs.forEach((c, i) => { const px = (r() * .9 + .05) * W + Math.sin(t * .5 + i * 2) * 60 * amp, py = (r() * .9 + .05) * H + Math.cos(t * .4 + i * 3) * 60 * amp, R = Math.max(W, H) * (.45 + r() * .25), g = x.createRadialGradient(px, py, 0, px, py, R); g.addColorStop(0, rgba(c, 1)); g.addColorStop(.5, rgba(c, .5)); g.addColorStop(1, rgba(c, 0)); x.fillStyle = g; x.fillRect(0, 0, W, H); }); return P; },
    rays(c, { cx = 500, cy = 560, n = 16, spin = .12, R = 1100 } = {}) { x.fillStyle = c; x.save(); x.translate(cx, cy); x.rotate(t * spin); for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = a + Math.PI / n; x.beginPath(); x.moveTo(0, 0); x.lineTo(Math.cos(a) * R, Math.sin(a) * R); x.lineTo(Math.cos(b) * R, Math.sin(b) * R); x.fill(); } x.restore(); return P; },
    dots(c, { gap = 44, max = 17, from = 1, to = 0, W = 1000, H = 1000 } = {}) { x.fillStyle = c; x.beginPath(); for (let j = 0, y = 0; y < H + gap; y += gap * .866, j++) for (let q = j % 2 ? gap / 2 : 0; q < W + gap; q += gap) { const r = max * mix(from, to, y / H); if (r > .6) { x.moveTo(q + r, y); x.arc(q, y, r, 0, 6.2832); } } x.fill(); return P; },
    check(a, b, n = 8, mv = 0) { const s = 1000 / n, off = mv ? (t * mv % (s * 2)) : 0; x.fillStyle = a; x.fillRect(0, 0, 1000, 1000); x.fillStyle = b; for (let j = -2; j < n + 2; j++) for (let i = -2; i < n + 2; i++) if ((i + j) & 1) x.fillRect(i * s + off, j * s + off, s + 1, s + 1); return P; },
    stars(n, seed = 1, c = '#fff', big = 70) { const r = rng(seed); for (let i = 0; i < n; i++) { const a = r() * 1000, b = r() * 1000, s = (.25 + r() * .75) * big, ph = r() * 6.28, q = .55 + .45 * Math.sin(t * 3 + ph); x.globalAlpha = .35 + .65 * q; x.fillStyle = c; star4(x, a, b, s * (.6 + .4 * q)); x.fill(); } x.globalAlpha = 1; return P; },
    bits(n, seed, cs, fall = 60) { const r = rng(seed); for (let i = 0; i < n; i++) { const a = r() * 1000, sp = .6 + r(), y = (r() * 1100 + t * fall * sp) % 1100 - 50, s = 10 + r() * 16, ph = r() * 6; x.save(); x.translate(a + Math.sin(t * 2 + ph) * 14, y); x.rotate(ph + t * 2 * sp); x.scale(1, .45 + .55 * Math.abs(Math.sin(t * 3 + ph))); x.fillStyle = cs[i % cs.length]; i % 3 ? x.fillRect(-s / 2, -s / 3, s, s * .66) : (x.beginPath(), x.arc(0, 0, s / 2.4, 0, 6.3), x.fill()); x.restore(); } return P; },
    grain(a = .12, W = 1000, H = 1000) { if (small) return P; x.save(); x.globalAlpha = a; x.globalCompositeOperation = 'overlay'; x.fillStyle = x.createPattern(noiseTile(), 'repeat'); const j = Math.floor(t * 8); x.translate((j * 37) % 100, (j * 71) % 100); x.scale(1 / k, 1 / k); x.fillRect(-200, -200, W * k + 400, H * k + 400); x.restore(); return P; },
    folds(seed = 3, a = .16, W = 1000, H = 1000) { const r = rng(seed); x.save(); for (let i = 0; i < 26; i++) { const an = r() * 3.14, px = r() * W, py = r() * H, w = 40 + r() * 190, s = r() > .5; x.save(); x.translate(px, py); x.rotate(an); const g = x.createLinearGradient(0, 0, w, 0); g.addColorStop(0, s ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a})`); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, -1600, w, 3200); x.restore(); } x.restore(); return P; },
    s(name, cx, cy, size, { r = 0, fps = 8, ph = 0, shadow = .22, flip, a = 1 } = {}) { const o = img(spriteUrl(name, size * k < 200)); if (!o.ok) return P; const fw = o.el.naturalWidth / 4, f = Math.floor(t * fps + ph) % 8; if (shadow) { x.save(); x.globalAlpha = shadow; const g = x.createRadialGradient(0, 0, 0, 0, 0, size * .34); g.addColorStop(0, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.translate(cx, cy + size * .45); x.scale(1, .22); x.fillStyle = g; x.fillRect(-size / 2, -size / 2, size, size); x.restore(); } x.save(); x.globalAlpha = a; x.translate(cx, cy); if (r) x.rotate(r); if (flip) x.scale(-1, 1); x.imageSmoothingQuality = 'high'; x.drawImage(o.el, (f % 4) * fw, Math.floor(f / 4) * fw, fw, fw, -size / 2, -size / 2, size, size); x.restore(); return P; },
    // 글자. jig: 짤 특유의 덜컹거림
    text(str, o = {}) { if (!str) return P; const cv = textLayer(String(str), o, Math.min(k * 1, 1.1)), { x: a = 500, y: b = 500, r = 0, jig = 0, z = 1, a: al = 1, align = 'center' } = o, j = jig && t ? Math.floor(t * 6) : 0; x.save(); x.globalAlpha *= al; x.translate(a, b); x.rotate(r + (j ? (j % 2 ? 1 : -1) * jig * .012 : 0)); const q = z * (jig && t ? 1 + .012 * jig * Math.sin(t * 6) : 1); x.scale(q, q); const ox = align === 'center' ? -cv.lw / 2 : align === 'left' ? -cv.pad : -cv.lw + cv.pad; x.drawImage(cv, ox, -cv.lh / 2, cv.lw, cv.lh); x.restore(); return P; },
    arc(str, o = {}) { const { x: cx = 500, y: cy = 500, R = 700, f = 'uih', size = 150, up = true, gap = 1, jig = 1 } = o, cs = [...str]; probe.font = fontStr(f, 100); const ws = cs.map(c => probe.measureText(c).width / 100 * size * gap), tot = ws.reduce((a, b) => a + b, 0); let a = -tot / 2 / R; cs.forEach((c, i) => { const q = a + ws[i] / 2 / R; a += ws[i] / R; if (c === ' ') return; const an = up ? q : -q, w = jig ? Math.sin(t * 5 + i * .8) * 6 * jig : 0; P.text(c, { ...o, w: size * 2.2, h: size * .92, x: cx + Math.sin(q) * R, y: up ? cy + R - Math.cos(q) * R + w : cy - R + Math.cos(q) * R + w, r: an, jig: 0 }); }); return P; },
    box(a, b, w, h, r, fill, stroke, lw = 6) { rr(x, a, b, w, h, r); if (fill) { x.fillStyle = fill; x.fill(); } if (stroke) { x.strokeStyle = stroke; x.lineWidth = lw; x.stroke(); } return P; },
    line(pts, c, lw = 6, dash) { x.save(); x.beginPath(); pts.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](a, b)); x.strokeStyle = c; x.lineWidth = lw; x.lineCap = 'round'; if (dash) x.setLineDash(dash); x.stroke(); x.restore(); return P; },
    // 짧은 안내 글자 (효과 없음)
    say(str, a, b, size, c = '#000', { f = 'ui', wt = 700, align = 'left', max, sx = 1 } = {}) { needFont(f, String(str)); x.save(); x.font = `${wt} ${size}px ${F[f]}`; x.fillStyle = c; x.textAlign = align; x.textBaseline = 'alphabetic'; let w = x.measureText(str).width * sx, z = max && w > max ? max / w : 1; x.translate(a, b); x.scale(sx * z, z); x.fillText(str, 0, 0); x.restore(); return Math.min(w, max || w); },
  };
  return P;
}

// ── 화면에 보이는 커버만 애니메이션 ──
const live = new Map(); let last = 0, raf = 0;
const io = new IntersectionObserver(es => es.forEach(e => { const o = live.get(e.target); if (o) o.vis = e.isIntersecting; }), { rootMargin: '80px' });
function tick(now) { raf = requestAnimationFrame(tick); if (document.hidden || now - last < 66) return; last = now; for (const [c, o] of live) { if (!c.isConnected) { live.delete(c); io.unobserve(c); continue; } if (!o.vis) continue; if (o.still && o.gen === gen && o.drawn && !o.dirty) continue; if (o.key) { const q = o.key(now / 1000); if (q === o.q && o.gen === gen && o.drawn && !o.dirty) continue; o.q = q; } o.dirty = false; o.gen = gen; o.drawn = true; try { o.draw(o.still ? .9 : now / 1000); } catch (e) { console.error(e); o.vis = false; } } if (!live.size) { cancelAnimationFrame(raf); raf = 0; } }
onArt(() => live.forEach(o => o.dirty = true));
export function animate(canvas, draw, still = false, key) { live.set(canvas, { draw, still, key, vis: false }); io.observe(canvas); if (!raf) raf = requestAnimationFrame(tick); return () => { live.delete(canvas); io.unobserve(canvas); }; }
export const redraw = canvas => { const o = live.get(canvas); if (o) o.dirty = true; };

// 올린 사진에서 색 뽑기 → 초대장 배경
export function palette(el) { const c = mk(24, 24), x = c.getContext('2d', { willReadFrequently: true }); try { x.drawImage(el, 0, 0, 24, 24); const d = x.getImageData(0, 0, 24, 24).data, b = {}; for (let i = 0; i < d.length; i += 4) { const k = [d[i], d[i + 1], d[i + 2]].map(v => v >> 5).join(), q = b[k] ||= [0, 0, 0, 0]; q[0] += d[i]; q[1] += d[i + 1]; q[2] += d[i + 2]; q[3]++; } const L = Object.values(b).map(q => { const c = q.slice(0, 3).map(v => v / q[3]), s = Math.max(...c) - Math.min(...c); return { c, w: q[3] * (1 + s / 60) }; }).sort((a, b) => b.w - a.w), out = []; for (const o of L) { if (out.every(p => Math.hypot(...p.map((v, i) => v - o.c[i])) > 60)) out.push(o.c); if (out.length === 4) break; } while (out.length < 3) out.push(out[0] || [140, 120, 200]); return out.map(c => '#' + c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('')); } catch { return ['#8a7bd8', '#ff9ac6', '#6fd3d8']; } }
export const lum = h => { const [r, g, b] = hex(h); return (.299 * r + .587 * g + .114 * b) / 255; };
