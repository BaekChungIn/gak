// 초대장 화면을 보이는 그대로 이미지 한 장으로 옮긴다 (스토리, 카톡 카드).
// 화면 밖에 똑같은 초대장을 세워 놓고, 브라우저가 정한 자리와 색을 읽어 캔버스에 옮겨 그린다.
// 그래서 어떤 디자인, 무드, 글꼴을 골라도 초대장과 똑같이 나온다
import { $, $$, html, raw, node, fmt, dday, I } from './util.js';
import { mk, img, settle, loading, fontsReady, APPLE, F } from './art/engine.js';
import { drawBoard } from './art/board.js';
import { drawCover } from './art/posters.js';
import { dither, drawLogo } from './art/tickets.js';
import { av, GENRE } from './ui.js';
import { pageCls, isFull, pgOf, titleFont, backdrop, hostName } from './page.js';
import { headHtml, whenHtml, pageStyle } from './screens/invite.js';
import { kindOf } from './kinds.js';

const FW = 430; // 폰 한 화면의 폭. 여기에 맞춰 세워 두고 필요한 크기로 키워 그린다
const num = v => parseFloat(v) || 0;
const cut = s => { const o = []; let d = 0, b = 0; for (let i = 0; i < s.length; i++) { const c = s[i]; if (c === '(') d++; else if (c === ')') d--; else if (c === ',' && !d) { o.push(s.slice(b, i).trim()); b = i + 1; } } o.push(s.slice(b).trim()); return o; };
const col = c => { const m = /^color\(srgb ([\d.e+-]+) ([\d.e+-]+) ([\d.e+-]+)(?:\s*\/\s*([\d.e+-]+))?\)$/.exec(c || ''); return m ? `rgba(${[1, 2, 3].map(i => Math.round(Math.min(1, Math.max(0, +m[i])) * 255)).join(',')},${m[4] ?? 1})` : c; };
const clear = c => !c || c === 'transparent' || /[,/]\s*0\)$/.test(c) && /^(rgba|color)/.test(c);
const COL = /^(?:rgba?|color|hsla?|oklab)\([^)]*\)|^#[0-9a-f]+|^[a-z]+(?=\s|$)/i;
// "색 x y 흐림 번짐 inset" 목록
const shades = s => !s || s === 'none' ? [] : cut(s).map(t => { const c = (COL.exec(t) || ['#000'])[0], n = t.slice(c.length).replace('inset', '').trim().split(/\s+/).map(num); return { c: col(c), x: n[0] || 0, y: n[1] || 0, b: n[2] || 0, s: n[3] || 0, in: /inset/.test(t) }; });
const drops = s => [...String(s || '').matchAll(/drop-shadow\(((?:[^()]|\([^)]*\))*)\)/g)].flatMap(m => shades(m[1]));
const path = (X, Y, w, h, r) => { const p = new Path2D(); r = Math.max(0, Math.min(r, w / 2, h / 2)); if (!r) p.rect(X, Y, w, h); else if (p.roundRect) p.roundRect(X, Y, w, h, r); else { p.moveTo(X + r, Y); p.arcTo(X + w, Y, X + w, Y + h, r); p.arcTo(X + w, Y + h, X, Y + h, r); p.arcTo(X, Y + h, X, Y, r); p.arcTo(X, Y, X + w, Y, r); p.closePath(); } return p; };
const hole = p => { const q = new Path2D(); q.rect(-4000, -4000, 12000, 12000); q.addPath(p); return q; };
function slope(x, g, X, Y, w, h) { // linear-gradient(각도, 색 자리, …)
  const a = cut(g.slice(g.indexOf('(') + 1, -1)); let d = 180; if (/deg$/.test(a[0])) d = num(a.shift()); else if (/^to /.test(a[0])) d = { 'to right': 90, 'to left': 270, 'to top': 0 }[a.shift()] ?? 180;
  const t = d * Math.PI / 180, L = Math.abs(w * Math.sin(t)) + Math.abs(h * Math.cos(t)), dx = Math.sin(t) * L / 2, dy = -Math.cos(t) * L / 2, q = x.createLinearGradient(X + w / 2 - dx, Y + h / 2 - dy, X + w / 2 + dx, Y + h / 2 + dy);
  const S = a.map(s => { const c = (COL.exec(s) || ['transparent'])[0], p = /(-?[\d.]+)%/.exec(s.slice(c.length)); return { c: col(c), p: p ? +p[1] / 100 : null }; }); if (S[0].p == null) S[0].p = 0; if (S.at(-1).p == null) S.at(-1).p = 1;
  for (let i = 1; i < S.length; i++) if (S[i].p == null) { let j = i; while (S[j].p == null) j++; const n = j - i + 1, b = S[i - 1].p; for (let k = i; k < j; k++) S[k].p = b + (S[j].p - b) * (k - i + 1) / n; } for (const s of S) q.addColorStop(Math.min(1, Math.max(0, s.p)), s.c); return q;
}
// 사진 색감 (필름 무드의 표지, 영수증 무드의 프로필)
function tone(c, f) {
  const v = n => { const m = new RegExp(n + '\\(([\\d.]+)').exec(f || ''); return m ? +m[1] : null; }, s = v('sepia') ?? 0, sa = v('saturate') ?? 1, k = v('contrast') ?? 1, g = v('grayscale') ?? 0; if (!s && sa === 1 && k === 1 && !g) return c;
  const x = c.getContext('2d', { willReadFrequently: true }), d = x.getImageData(0, 0, c.width, c.height), a = d.data; for (let i = 0; i < a.length; i += 4) { let r = a[i], q = a[i + 1], b = a[i + 2]; if (g) { const l = .2126 * r + .7152 * q + .0722 * b; r += (l - r) * g; q += (l - q) * g; b += (l - b) * g; } if (s) { const R = .393 * r + .769 * q + .189 * b, G = .349 * r + .686 * q + .168 * b, B = .272 * r + .534 * q + .131 * b; r += (R - r) * s; q += (G - q) * s; b += (B - b) * s; } if (sa !== 1) { const l = .2126 * r + .7152 * q + .0722 * b; r = l + (r - l) * sa; q = l + (q - l) * sa; b = l + (b - l) * sa; } a[i] = (r - 127.5) * k + 127.5; a[i + 1] = (q - 127.5) * k + 127.5; a[i + 2] = (b - 127.5) * k + 127.5; } x.putImageData(d, 0, 0); return c;
}
const seg = self.Intl?.Segmenter ? new Intl.Segmenter('ko', { granularity: 'grapheme' }) : null, letters = s => seg ? [...seg.segment(s)].map(q => q.segment) : [...s];

// 화면 조각(el)을 캔버스 x에 옮겨 그린다. k: 화면 1px이 이미지에서 몇 px인지, art: 표지를 원하는 크기로 그려 주는 함수
function trace(x, root, k, art) {
  const O = root.getBoundingClientRect(), rg = document.createRange(), turn = new Map();
  for (const el of $$('*', root)) { const t = getComputedStyle(el).transform; if (t && t !== 'none') { turn.set(el, new DOMMatrix(t)); el.style.transform = 'none'; } }
  const box = (s, X, Y, w, h, P) => {
    for (const q of shades(s.boxShadow).filter(q => !q.in).reverse()) { if (clear(q.c)) continue; x.save(); x.clip(hole(P), 'evenodd'); const B = path(X - q.s, Y - q.s, w + q.s * 2, h + q.s * 2, P.r ? Math.max(0, P.r + q.s) : 0); if (!q.b && !q.x && !q.y) { x.fillStyle = q.c; x.fill(B); } else { x.shadowColor = q.c; x.shadowBlur = q.b * k; x.shadowOffsetX = (q.x + 3000) * k; x.shadowOffsetY = q.y * k; x.translate(-3000, 0); x.fillStyle = '#000'; x.fill(B); } x.restore(); }
    const bd = s.backdropFilter || s.webkitBackdropFilter; if (bd && bd !== 'none') { let c = mk(Math.max(4, w / 14), Math.max(4, h / 14)); const q = c.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(x.canvas, X * k, Y * k, w * k, h * k, 0, 0, c.width, c.height); while (c.width < w * k / 2) { const n = mk(c.width * 2, c.height * 2), y = n.getContext('2d'); y.imageSmoothingQuality = 'high'; y.drawImage(c, 0, 0, n.width, n.height); c = n; } x.save(); x.clip(P); x.drawImage(c, X, Y, w, h); x.restore(); } // 뒤가 비치는 유리
    if (!clear(s.backgroundColor)) { x.fillStyle = col(s.backgroundColor); x.fill(P); }
    if (/linear-gradient/.test(s.backgroundImage) && !/repeating/.test(s.backgroundImage)) for (const g of cut(s.backgroundImage).reverse()) if (g.startsWith('linear-gradient')) { x.fillStyle = slope(x, g, X, Y, w, h); x.fill(P); }
    for (const q of shades(s.boxShadow).filter(q => q.in).reverse()) { if (clear(q.c)) continue; x.save(); x.clip(P); const B = hole(path(X + q.s, Y + q.s, w - q.s * 2, h - q.s * 2, Math.max(0, (P.r || 0) - q.s))); if (!q.b && !q.x && !q.y) { x.fillStyle = q.c; x.fill(B, 'evenodd'); } else { x.shadowColor = q.c; x.shadowBlur = q.b * k; x.shadowOffsetX = (q.x + 20000) * k; x.shadowOffsetY = q.y * k; x.translate(-20000, 0); x.fillStyle = '#000'; x.fill(B, 'evenodd'); } x.restore(); }
    const b = num(s.borderTopWidth); if (b && s.borderTopStyle !== 'none' && !clear(s.borderTopColor)) { x.strokeStyle = col(s.borderTopColor); x.lineWidth = b; if (num(s.borderBottomWidth)) x.stroke(path(X + b / 2, Y + b / 2, w - b, h - b, Math.max(0, (P.r || 0) - b / 2))); else { if (s.borderTopStyle === 'dashed') x.setLineDash([b * 3, b * 3]); x.beginPath(); x.moveTo(X, Y + b / 2); x.lineTo(X + w, Y + b / 2); x.stroke(); x.setLineDash([]); } }
  };
  // 글자: 한 글자씩 브라우저가 놓은 자리에 그린다 (자간, 줄바꿈, 정렬이 그대로 따라온다)
  const words = (n, s, ink) => {
    const T = n.data; if (!T.trim()) return; const font = `${s.fontStyle === 'normal' ? '' : s.fontStyle + ' '}${s.fontWeight} ${s.fontSize} ${s.fontFamily}`; x.font = font; x.textBaseline = 'alphabetic'; x.textAlign = 'left'; const m = x.measureText('가A'), A = m.fontBoundingBoxAscent ?? num(s.fontSize) * .92, D = m.fontBoundingBoxDescent ?? num(s.fontSize) * .24, G = []; let i = 0;
    for (const c of letters(T)) { const j = i + c.length; if (c.trim()) { rg.setStart(n, i); rg.setEnd(n, j); const q = rg.getClientRects()[0]; if (q?.width) G.push([c, q.left - O.left, q.top - O.top + (q.height - A - D) / 2 + A]); } i = j; } if (!G.length) return;
    const fill = ink || col(s.webkitTextFillColor || s.color), sw = num(s.webkitTextStrokeWidth), sc = col(s.webkitTextStrokeColor), first = /^stroke/.test(s.paintOrder || ''), put = f => { for (const [c, X, Y] of G) x[f](c, X, Y); }, line = () => { x.lineJoin = 'round'; x.lineWidth = sw; x.strokeStyle = sc; put('strokeText'); }, body = () => { x.fillStyle = fill; put('fillText'); };
    for (const q of [...drops(s.filter).map(q => ({ ...q, d: 1 })), ...shades(s.textShadow)].reverse()) { if (clear(q.c)) continue; x.save(); x.shadowColor = q.c; x.shadowBlur = q.b * k; x.shadowOffsetX = (q.x + 3000) * k; x.shadowOffsetY = q.y * k; x.translate(-3000, 0); x.fillStyle = '#000'; put('fillText'); if (sw && q.d) { x.lineJoin = 'round'; x.lineWidth = sw; x.strokeStyle = '#000'; put('strokeText'); } x.restore(); }
    if (sw && first) line(); if (ink || !clear(fill)) body(); if (sw && !first) line();
  };
  const icon = (el, X, Y, w, h) => { const V = (el.getAttribute('viewBox') || '0 0 24 24').split(/[\s,]+/).map(Number), z = Math.min(w / V[2], h / V[3]); x.save(); x.translate(X + (w - V[2] * z) / 2, Y + (h - V[3] * z) / 2); x.scale(z, z); x.translate(-V[0], -V[1]); for (const q of $$('path,circle,rect,line,polyline,polygon,ellipse', el)) { const s = getComputedStyle(q), g = a => num(q.getAttribute(a)); let P; if (q.tagName === 'path') P = new Path2D(q.getAttribute('d')); else { P = new Path2D(); if (q.tagName === 'circle' || q.tagName === 'ellipse') P.ellipse(g('cx'), g('cy'), g('r') || g('rx'), g('r') || g('ry'), 0, 0, 7); else if (q.tagName === 'rect') P.addPath(path(g('x'), g('y'), g('width'), g('height'), g('rx'))); else if (q.tagName === 'line') { P.moveTo(g('x1'), g('y1')); P.lineTo(g('x2'), g('y2')); } else { (q.getAttribute('points') || '').trim().split(/[\s,]+/).forEach((v, i, L) => i % 2 || P.lineTo(+v, +L[i + 1])); if (q.tagName === 'polygon') P.closePath(); } } if (s.fill !== 'none' && !clear(s.fill)) { x.fillStyle = col(s.fill); x.fill(P); } if (s.stroke !== 'none') { x.strokeStyle = col(s.stroke); x.lineWidth = num(s.strokeWidth); x.lineCap = s.strokeLinecap; x.lineJoin = s.strokeLinejoin; x.stroke(P); } } x.restore(); };
  const pic = (el, s, X, Y, w, h, P) => { let c; if (el.tagName === 'CANVAS') c = art(el, w, h); else { const o = img(el.getAttribute('src')); if (!o.ok) return; const W = o.el.naturalWidth, H = o.el.naturalHeight, z = (s.objectFit === 'contain' ? Math.min : Math.max)(w / W, h / H); c = mk(w * k, h * k); const y = c.getContext('2d'); y.imageSmoothingQuality = 'high'; y.drawImage(o.el, (w - W * z) / 2 * k, (h - H * z) / 2 * k, W * z * k, H * z * k); } if (!c) return; if (!/none/.test(s.filter || 'none')) c = tone(c, s.filter); x.save(); if (P.r) x.clip(P); x.imageSmoothingQuality = 'high'; x.drawImage(c, X, Y, w, h); x.restore(); };
  // 가는 줄처럼 ::before, ::after 로 그린 것 (자리가 정해진 것만)
  const ghost = (el, w, X, Y) => { const s = getComputedStyle(el, w); if (!s.content || s.content === 'none' || s.position !== 'absolute' || s.display === 'none') return; const W = num(s.width), H = num(s.height); if (!W || !H) return; const p = getComputedStyle(el), a = X + num(p.borderLeftWidth) + num(s.left), b = Y + num(p.borderTopWidth) + num(s.top); x.save(); x.globalAlpha *= +s.opacity; const P = path(a, b, W, H, num(s.borderTopLeftRadius)); P.r = num(s.borderTopLeftRadius); box(s, a, b, W, H, P); x.restore(); };
  const walk = (el, ink) => {
    const s = getComputedStyle(el); if (s.display === 'none' || !+s.opacity || el.matches('.sr,.glare')) return; const r = el.getBoundingClientRect(), X = r.left - O.left, Y = r.top - O.top, w = r.width, h = r.height; if (!w || !h) return;
    x.save(); x.globalAlpha *= +s.opacity; const M = turn.get(el); if (M) { x.translate(X + w / 2, Y + h / 2); x.transform(M.a, M.b, M.c, M.d, M.e, M.f); x.translate(-X - w / 2, -Y - h / 2); }
    const br = s.borderTopLeftRadius, R = Math.min(/%/.test(br) ? num(br) / 100 * w : num(br), w / 2, h / 2), P = el.dataset.zig ? teeth(X, Y, w, h, +el.dataset.zig) : path(X, Y, w, h, R); if (!el.dataset.zig) P.r = R; const clipT = (s.webkitBackgroundClip || s.backgroundClip) === 'text';
    if (clipT) ink = /linear-gradient/.test(s.backgroundImage) ? slope(x, cut(s.backgroundImage)[0], X, Y, w, h) : null; else box(s, X, Y, w, h, P);
    if (el.tagName === 'CANVAS' || el.tagName === 'IMG') pic(el, s, X, Y, w, h, P); else if (el.tagName === 'svg') icon(el, X, Y, w, h);
    else { if (s.overflowX !== 'visible') x.clip(P); ghost(el, '::before', X, Y); for (const n of el.childNodes) n.nodeType === 3 ? words(n, s, ink) : n.nodeType === 1 && walk(n, ink); ghost(el, '::after', X, Y); }
    x.restore();
  };
  for (const c of root.children) walk(c);
}
// 영수증 무드의 톱니 종이
const teeth = (X, Y, w, h, z) => { const p = new Path2D(), n = Math.round(w / z / 2), d = w / n / 2; p.moveTo(X, Y + z); for (let i = 0; i < n; i++) { p.lineTo(X + d * (2 * i + 1), Y); p.lineTo(X + d * (2 * i + 2), Y + z); } p.lineTo(X + w, Y + h - z); for (let i = n; i > 0; i--) { p.lineTo(X + d * (2 * i - 1), Y + h); p.lineTo(X + d * (2 * i - 2), Y + h - z); } p.closePath(); return p; };
let noise; const sand = () => { if (noise) return noise; const c = noise = mk(120, 120), x = c.getContext('2d'), d = x.createImageData(120, 120); for (let i = 0; i < d.data.length; i += 4) { d.data[i] = d.data[i + 1] = d.data[i + 2] = Math.random() < .5 ? 0 : 255; d.data[i + 3] = Math.random() * 56; } x.putImageData(d, 0, 0); return c; };

const row = (i, a, b) => html`<li>${i}<p><strong>${a}</strong>${b ? html`<small>${b}</small>` : ''}</p></li>`, ci = k => html`<i class="ci">${raw(I[k])}</i>`;
// 정보 줄: 누가 여는지, 어디서 모이는지
const facts = (e, n) => { const tx = e.template_type === 'taxi', m = e.meta_json || {}, place = row(ci(tx ? 'swap' : 'pin'), tx ? `${e.location_name} → ${m.destination || '도착지'}` : e.location_name || '장소는 곧 알려줄게요'), host = row(av(e.host?.avatar), hostName(e), `${m.k ? kindOf(e).name : (GENRE[e.template_type] || GENRE.party)[0]} 여는 사람`); return html`<section class="deck"><div class="card" data-card="facts"><ul class="facts">${n > 1 ? host : ''}${place}</ul></div></section>`; };

/** 초대장 한 장을 W x H 이미지로. rows: 정보 줄을 몇 개까지 넣을지, link: 맨 아래 주소, fx: 화면에 떠다니는 효과 캔버스, day: D-4 같은 표시 */
export async function inviteShot(e, { W = 1080, H = 1920, rows = 2, link = '', fx, day = true } = {}) {
  const k = W / FW, h = H / k, full = isFull(e), st = dday(e), foot = link ? 60 : 0, story = H / W > 1.6; // 인스타 스토리는 맨 위에 프로필이 겹쳐서 제목을 조금 내린다
  const build = n => node(html`<div class="shot ${link ? 'ft' : ''} ${story ? 'st9' : ''}" style="width:${FW}px;height:${h}px" aria-hidden="true"><div class="inv ${pageCls(e)}" style="${raw(pageStyle(e))}"><div class="paper"><section>${headHtml(e)}<div class="when"><div class="grow">${whenHtml(e)}</div>${full || !day || st === '끝' ? '' : html`<b class="dd">${st}</b>`}</div></section>${n ? facts(e, n) : ''}</div></div></div>`);
  if (!APPLE || !/apple-system/.test(F[titleFont(e)]?.slice(0, 14) || '')) await fontsReady([[titleFont(e), e.title || '제목'], ['uim', `${e.title}${e.location_name}${hostName(e)}월일시오전후 0123456789`]]);
  let box; const lay = n => { box?.remove(); box = build(n); document.body.append(box); const c = $('canvas.cv', box); if (c) { c.width = 200; c.height = 200 * (e.cover?.kind === 'board' ? e.cover.r || 1 : 1); } const p = $('.paper', box); if (full) return p.offsetHeight <= h - foot + 28; // 조금 넘치면 표지 윗부분을 그만큼 올려서 맞춘다
     const cv = $('.cov', box), pad = foot + (story ? 62 : 40), w0 = cv.offsetWidth; for (let i = 0; i < 4; i++) { const ov = p.offsetHeight - (h - pad); if (ov <= .5) break; cv.style.width = Math.max(120, cv.offsetWidth - ov * cv.offsetWidth / cv.offsetHeight) + 'px'; } const z = cv.offsetWidth / w0; box.style.setProperty('--cw', z < 1 ? cv.offsetWidth + 'px' : '100%'); return z > .74; }; // 카드형은 표지 폭을 줄여 한 장에 담는다
  try {
    for (let n = rows; n >= 0; n--) if (lay(n) || !n) break;
    const p = $('.paper', box), V = (s => q => s.getPropertyValue(q).trim())(getComputedStyle($('.inv', box))); if (full) { const over = p.offsetHeight - (h - foot); if (over > 0) p.style.marginTop = -Math.min(over, 90) + 'px'; } if (e.theme_preset === 'receipt') p.dataset.zig = 11;
    for (const i of $$('img', box)) img(i.getAttribute('src')); backdrop(mk(43, h / 10).getContext('2d'), e, 43, h / 10, V); if (e.cover?.kind === 'board') drawBoard(mk(8, 8).getContext('2d'), 860, { ...e.cover, mv: 0 }, .9, { calm: true }); else drawCover(mk(8, 8).getContext('2d'), 60, e.cover, .9); await settle(2600); const late = loading();
    const out = mk(W, H), x = out.getContext('2d'); x.scale(k, k); backdrop(x, e, FW, h, V, k);
    const film = e.theme_preset === 'film' && !pgOf(e); x.save(); x.globalAlpha = film ? .22 : .07; if (film) x.globalCompositeOperation = 'multiply'; x.fillStyle = x.createPattern(sand(), 'repeat'); x.fillRect(0, 0, FW, h); x.restore();
    if (fx?.width > 1) { const z = Math.max(FW / fx.width, h / fx.height); x.drawImage(fx, (FW - fx.width * z) / 2, (h - fx.height * z) / 2, fx.width * z, fx.height * z); }
    trace(x, $('.inv', box), k, (el, w, hh) => { const c = mk(w * k, hh * k), y = c.getContext('2d'), b = e.cover?.kind === 'board'; if (!b && e.theme_preset === 'receipt') { y.imageSmoothingEnabled = false; y.drawImage(dither(e.cover, 200, [22, 20, 24], .9), 0, 0, c.width, c.height); } else if (b) drawBoard(y, c.width, { ...e.cover, mv: 0 }, .9, { calm: true, fade: full }); else drawCover(y, c.width, e.cover, .9); return c; });
    if (link) { const c = col(getComputedStyle($('.when', box)).color); x.globalAlpha = .82; drawLogo(x, 28, h - 45, 18, c); x.fillStyle = c; x.textAlign = 'right'; x.textBaseline = 'alphabetic'; x.font = `500 13px ${F.ui}`; x.fillText(link, FW - 28, h - 31.5); x.globalAlpha = 1; }
    out.late = late; return out;
  } finally { box?.remove(); }
}
