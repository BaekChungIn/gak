// 시간별 칸: 모두 같은 크기로 나누고, 컷을 칸에 맞춰 자르고, 안 올린 시간에는 그 사람의 캐릭터로 그림을 그린다.
// 보는 화면(board.js), 홈 카드(deck.js), 모임 영상(reel.js)이 똑같은 그림을 쓴다
import { img, rr, fontStr } from './art/engine.js';
import { clamp, lerp, rng, hashStr } from './util.js';
import { sizeOf } from './deco.js';
const PI2 = Math.PI * 2;

// 사람 수 → [가로, 세로]. 남는 칸은 초대장이나 날짜가 채운다
export const gridOf = (n, rows) => n <= 1 ? [1, 1] : rows && n <= 6 ? [1, n] : n === 2 ? [1, 2] : n <= 4 ? [2, 2] : n <= 6 ? [2, 3] : n <= 8 ? [2, 4] : n === 9 ? [3, 3] : [3, Math.ceil(n / 3)];
export function cellsOf(n, W, H, gap = 0, rows) { const [c, r] = gridOf(n, rows), w = (W - gap * (c - 1)) / c, h = (H - gap * (r - 1)) / r; return { c, r, w, h, L: Array.from({ length: c * r }, (_, i) => ({ x: (i % c) * (w + gap), y: Math.floor(i / c) * (h + gap), w, h, spare: i >= n })), seam: r % 2 ? (Math.floor(r / 2) || 0) * (h + gap) - gap / 2 : H / 2 }; }

// 컷을 칸에 꽉 채울 때 어디를 보여줄까: 얼굴이 있을 만한 조금 위쪽에서 시작해서, 얹은 것들이 덜 잘리게 옮긴다
const boxOf = (l, k, env = {}) => { const [a, b] = sizeOf(l, env), z = k * (l.z || 1), r = (l.r || 0) * Math.PI / 180, c = Math.abs(Math.cos(r)), s = Math.abs(Math.sin(r)); return [(a * c + b * s) * z, (a * s + b * c) * z]; };
const spanOf = (m, W, H) => { let a = 1, b = 0; for (const l of m.deco || []) { if (l.t === 'draw') continue; const s = boxOf(l, W / 360)[1] / H / 2; a = Math.min(a, l.y - s); b = Math.max(b, l.y + s); } return b > a ? [clamp(a, 0, 1), clamp(b, 0, 1)] : null; };
export function cropOf(m, w, h) { const mw = m.w || 3, mh = m.h || 4, z = Math.max(w / mw, h / mh), W = mw * z, H = mh * z, v = h / H, s = v < .995 && spanOf(m, W, H); let top = .44 - v / 2; if (s) { const lo = s[1] - v, hi = s[0]; top = lo <= hi ? clamp(top, lo, hi) : (lo + hi) / 2; } return { w: W, h: H, x: (w - W) / 2, y: -clamp(top, 0, 1 - v) * H }; }
// 칸에서 잘리거나 이름표에 가리는 것은 이 칸 안에서만 옆으로 비킨다. 원본 자리는 그대로다. avoid: 비워 둘 자리 [[x, y, w, h], …]
export function tuck(m, q, w, h, avoid = [], env) {
  const k = q.w / 360, g = Math.min(w, h) * .025; return (m.deco || []).map(l => {
    if (l.t === 'draw') return l; let [a, b] = boxOf(l, k, env); const f = Math.min(1, (w - g * 2) / a, (h - g * 2) / b); a *= f / 2; b *= f / 2; let X = clamp(q.x + l.x * q.w, a + g, w - a - g), Y = clamp(q.y + l.y * q.h, b + g, h - b - g);
    for (const [x, y, rw, rh] of avoid) if (X + a > x && X - a < x + rw && Y + b > y && Y - b < y + rh) Y = y + rh / 2 > h / 2 ? Math.max(b + g, y - b - g * .6) : Math.min(h - b - g, y + rh + b + g * .6);
    return { ...l, z: (l.z || 1) * f, x: (X - q.x) / q.w, y: (Y - q.y) / q.h };
  });
}
// 이름표 자리: 얹은 것과 가장 덜 겹치는 구석. D: tuck 이 돌려준 것, L: [[x, y, w, h], …] 앞에 적은 자리를 먼저 쓴다
export function cornerOf(D, q, L, env) {
  let best = 0, low = 1e9; const k = q.w / 360, B = D.filter(l => l.t !== 'draw').map(l => { const [a, b] = boxOf(l, k, env); return [q.x + l.x * q.w - a / 2, q.y + l.y * q.h - b / 2, a, b]; });
  L.forEach(([X, Y, w, h], i) => { let s = i * 8; for (const d of B) s += Math.max(0, Math.min(X + w, d[0] + d[2]) - Math.max(X, d[0])) * Math.max(0, Math.min(Y + h, d[1] + d[3]) - Math.max(Y, d[1])) / (w * h) * 100; if (s < low) { low = s; best = i; } }); return best;
}

// ── 하늘: 시간에 따라 천천히 바뀐다 ──
const KEY = [[0, '#0b1036', '#1b2263', '#3d4488'], [5, '#0f1440', '#262c74', '#5a4f97'], [6.4, '#3b3f8c', '#a77bb8', '#ffc39a'], [8, '#6fc0ff', '#bfe4ff', '#fff2da'], [12, '#4db0ff', '#9ad6ff', '#e8f7ff'], [16, '#58b2ff', '#a8dcff', '#f1f8ff'], [18, '#5a62c8', '#e07fae', '#ffc491'], [19.6, '#2a2f78', '#7a4fa0', '#d98bb0'], [21, '#12184a', '#2b3180', '#5a56a4'], [24, '#0b1036', '#1b2263', '#3d4488']];
const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), mixc = (a, b, t) => { const A = rgb(a), B = rgb(b); return `rgb(${A.map((v, i) => Math.round(lerp(v, B[i], t))).join()})`; };
const skyAt = h => { h = (h % 24 + 24) % 24; let i = 0; while (i < KEY.length - 2 && KEY[i + 1][0] <= h) i++; const a = KEY[i], b = KEY[i + 1], t = (h - a[0]) / (b[0] - a[0]); return [1, 2, 3].map(k => mixc(a[k], b[k], t)); };
export const darkAt = h => { h = (h % 24 + 24) % 24; return h < 5 || h >= 21 ? 1 : h < 7 ? (7 - h) / 2 : h < 18 ? 0 : (h - 18) / 3; };
export const sleepy = h => h >= 21 || h < 7;
// 안 올린 시간에 띄우는 말. 여러 명이면 칸마다 조금씩 다르게 (i: 몇 번째 칸)
const SAY = { z: ['쿨쿨 자는 중', '꿈나라 여행 중', '이불 속이 제일 좋아', '세상 모르고 자는 중', '알람은 못 들은 척'], r: ['뒹굴뒹굴 쉬는 중', '침대와 한 몸', '씻고 누운 사람', '오늘은 여기까지', '충전 중'], m: ['하루 시작하는 중', '알람과 싸우는 중', '눈만 뜬 상태', '5분만 더'], e: ['하루 마무리하는 중', '오늘도 수고했어', '기운 아끼는 중', '저녁의 여유'], d: ['열심히 일상생활 중', '바쁘게 사는 중', '열일하는 중', '폰 볼 틈 없는 중', '할 일 하는 중'] };
export const idleWord = (h, i = 0) => { const L = SAY[h >= 23 || h < 7 ? 'z' : h >= 21 ? 'r' : h < 9 ? 'm' : h >= 19 ? 'e' : 'd']; return L[i % L.length]; };
export const skyCss = h => `linear-gradient(${skyAt(h).join()})`;

const CLOUD = new Path2D('M22 42a14 14 0 01-1.500-27.900A20 20 0 0158 12.500 15 15 0 0163 42z');
const art = k => img(`art/h/${k}.webp`), big = u => /^art\/i\//.test(u || '') ? u.replace('/i/', '/h/') : u;
const shade = (x, a, b, ...C) => { const g = x.createLinearGradient(0, a, 0, b); C.forEach((c, i) => g.addColorStop(i / (C.length - 1), c)); return g; };
export const needIdle = L => Promise.all(['moon', 'zz', ...L.map(p => big(p.full) || p.src)].filter(Boolean).map(u => (/\//.test(u) ? img(u) : art(u)).p));

// 말풍선: 아이메시지처럼, 끝에 점 세 개가 통통 뛴다
function bubble(x, s, X, Y, z, t, dots, max) {
  x.font = fontStr('uim', z); let tw = x.measureText(s).width; const dw = dots ? z * 1.5 : 0, k = Math.min(1, (max - z * 1.7 - dw) / tw); if (k < 1) { z = Math.max(z * k, 9); x.font = fontStr('uim', z); tw = x.measureText(s).width; } const w = tw + dw + z * 1.7, h = z * 2.15, y = Y - h;
  x.save(); x.translate(X, Y); x.scale(1 + Math.sin(t * 1.7) * .008, 1 + Math.sin(t * 1.7) * .012); x.translate(-X, -Y); x.fillStyle = '#ffffff'; x.shadowColor = 'rgba(0,0,0,.14)'; x.shadowBlur = z * .9; x.shadowOffsetY = z * .16; rr(x, X - w / 2, y, w, h, h / 2); x.fill(); x.shadowColor = 'transparent'; x.beginPath(); x.moveTo(X - z * .42, Y - z * .1); x.quadraticCurveTo(X, Y + z * .16, X + z * .12, Y + z * .56); x.quadraticCurveTo(X + z * .42, Y + z * .3, X + z * .5, Y - z * .1); x.fill();
  x.fillStyle = '#111113'; x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillText(s, X - w / 2 + z * .85, y + h / 2 + z * .05); if (dots) for (let i = 0; i < 3; i++) { const q = Math.max(0, Math.sin(t * 5 - i * .8)); x.globalAlpha = .28 + .5 * q; x.beginPath(); x.arc(X - w / 2 + z * .85 + tw + z * (.5 + i * .42), y + h / 2 + z * .12 - q * z * .16, z * .13, 0, PI2); x.fill(); } x.restore(); return { top: y, w };
}
// 키가 h 일 때 그림의 폭
export const bodyW = (p, h) => { const o = p?.full && img(p.full), el = o?.ok && o.el; return el ? h * (/^art\//.test(p.full) ? 1 : 1.05) * el.naturalWidth / el.naturalHeight : h * .76; };
// 온몸 그림. 발이 (0, 0), 키 h. 사진 프로필이면 동그라미 얼굴
export function body(x, p, h) {
  const u = big(p?.full), o = u && img(u), o2 = p?.full && p.full !== u ? img(p.full) : null, m = o?.ok ? o : o2?.ok ? o2 : null; if (m) { const own = /^art\//.test(u), H = own ? h : h * 1.05, w = H * m.el.naturalWidth / m.el.naturalHeight; x.drawImage(m.el, -w / 2, -H * (own ? .98 : .962), w, H); return; }
  const f = img(p?.src || 'art/av/gamza.webp'), r = h * .36; x.save(); x.translate(0, -r - h * .06); x.fillStyle = '#fff'; x.beginPath(); x.arc(0, 0, r * 1.06, 0, PI2); x.fill(); x.beginPath(); x.arc(0, 0, r, 0, PI2); x.fillStyle = p?.bg || '#ffd9a8'; x.fill(); x.clip(); if (f.ok) x.drawImage(f.el, -r, -r, r * 2, r * 2); x.restore();
}

// 빈 칸 하나. o: { who, h: 몇 시(소수도 됨), t: 초, say: 말, dots, sleep, bare: 사람 없이 하늘만, low: 아래에 비워 둘 높이, side: 오른쪽 위 단추 폭 }
export function idle(x, W, H, o) {
  const { who, h, t = 0 } = o, S = skyAt(h), dk = darkAt(h), u = Math.min(W, H), sl = o.sleep ?? sleepy(h), r = rng(hashStr((who?.name || 'x') + W) % 97 + 5); x.save(); x.beginPath(); x.rect(0, 0, W, H); x.clip(); x.imageSmoothingQuality = 'high'; const g = x.createLinearGradient(0, 0, 0, H * .96); S.forEach((c, i) => g.addColorStop([0, .55, 1][i], c)); x.fillStyle = g; x.fillRect(0, 0, W, H);
  if (dk > .1) for (let i = 0; i < 26; i++) { const a = r() * W, b = r() * H * .6, z = u * (.0025 + r() * .005); x.globalAlpha = dk * (.25 + .65 * Math.abs(Math.sin(t * .9 + i * 1.7))); x.fillStyle = '#fff'; x.beginPath(); x.arc(a, b, z, 0, PI2); x.fill(); } x.globalAlpha = 1;
  if (dk < .7) { const k = clamp((h - 6) / 12, 0, 1), a = lerp(.16, .84, k) * W, b = H * (.34 - .17 * Math.sin(k * Math.PI)), z = u * .085, q = x.createRadialGradient(a, b, z * .2, a, b, z * 4.4); q.addColorStop(0, 'rgba(255,246,206,.95)'); q.addColorStop(.2, 'rgba(255,238,178,.55)'); q.addColorStop(1, 'rgba(255,238,178,0)'); x.globalAlpha = 1 - dk; x.fillStyle = q; x.fillRect(a - z * 4.4, b - z * 4.4, z * 8.8, z * 8.8); x.fillStyle = '#fffbe9'; x.beginPath(); x.arc(a, b, z, 0, PI2); x.fill(); x.globalAlpha = 1; }
  for (let i = 0; i < 3; i++) { const z = u / 80 * (.34 + r() * .26), a = ((r() * 1.2 + t * (.006 + i * .003)) % 1.3 - .2) * W, b = H * (.08 + r() * .30); x.save(); x.globalAlpha = lerp(.82, .10, dk) * (.55 + r() * .45); x.translate(a, b); x.scale(z, z); x.fillStyle = '#fff'; x.fill(CLOUD); x.restore(); }
  if (o.bare) return x.restore(); const low = o.low || 0, B = H - low;
  if (sl) bed(x, W, H, B, u, dk, o); else {
    const c1 = dk > .5 ? '#5a5fb2' : dk > .1 ? '#e0a7a6' : '#c9efb2', c2 = dk > .5 ? '#363c86' : dk > .1 ? '#a4749a' : '#85cf7a', gy = H * .80; const q = x.createLinearGradient(0, gy, 0, H); q.addColorStop(0, c1); q.addColorStop(1, c2); x.fillStyle = q; x.beginPath(); x.ellipse(W / 2, gy + W * 1.05, W * 1.35, W * 1.05, 0, 0, PI2); x.fill(); x.fillRect(0, gy + W * .5, W, H);
    const ch = Math.min(H * (/^art\//.test(who?.full || '') || !who?.full ? .60 : .70), W * .78), y = Math.min(B - H * .035, H * .93), z = clamp(u * .052, 9, 46), hop = o.go ? Math.abs(Math.sin(t * 6)) * ch * .05 : Math.max(0, Math.sin(t * 2.1)) * ch * .012, sq = Math.sin(t * 2.1) * .010; x.fillStyle = 'rgba(0,0,0,.16)'; x.beginPath(); x.ellipse(W / 2, y, ch * .25, ch * .042, 0, 0, PI2); x.fill(); x.save(); x.translate(W / 2 + (o.go ? Math.sin(t * 1.4) * W * .06 : 0), y - hop); x.rotate(o.go ? Math.sin(t * 6) * .035 : 0); x.scale(1 - sq, 1 + sq); body(x, who, ch); x.restore(); if (o.say) bubble(x, o.say, W / 2 + ch * .10 - (o.side || 0) * .45, Math.max(z * 2.6, y - ch * 1.05 - z * .5), z, t, o.dots !== false, W * .92 - (o.side || 0) * 1.1);
  } x.restore();
}
// 밤: 이불 덮고 자는 그림. 달 친구가 옆에서 같이 존다
function bed(x, W, H, B, u, dk, o) {
  const { who, t = 0 } = o, m = art('moon'), z = art('zz'), wide = W > H * 1.05, br = Math.sin(t * 1.5), k = Math.min(H * .92, W * (wide ? .72 : .95)), cx = W * .5, top = H * .60; if (m.ok) { const s = u * (wide ? .34 : .30), [qx, qy] = o.moon || (wide ? [.15, .28] : [.21, .17]), bx = W * qx, by = H * qy; x.save(); x.translate(bx, by + Math.sin(t * 1.1) * u * .008); x.rotate(Math.sin(t * .8) * .05); x.globalAlpha = clamp(dk * 1.4, 0, 1); x.shadowColor = 'rgba(255,224,130,.5)'; x.shadowBlur = s * .35 * Math.hypot(x.getTransform().a, x.getTransform().b); x.drawImage(m.el, -s / 2, -s / 2, s, s); x.restore(); }
  // 베개
  const pw = k * .74, ph = k * .36, py = top - ph * .52; x.save(); x.translate(cx, py); x.rotate(-.03); x.fillStyle = shade(x, -ph / 2, ph / 2, '#ffffff', '#cfd6f3'); x.shadowColor = 'rgba(6,8,40,.35)'; x.shadowBlur = k * .06; x.shadowOffsetY = k * .02; x.beginPath(); const a = pw / 2, b = ph / 2; x.moveTo(-a * .94, -b * .9); x.quadraticCurveTo(0, -b * 1.14, a * .94, -b * .9); x.quadraticCurveTo(a * 1.12, 0, a * .96, b * .95); x.lineTo(-a * .96, b * .95); x.quadraticCurveTo(-a * 1.12, 0, -a * .94, -b * .9); x.fill(); x.restore();
  // 머리만 이불 밖으로
  const round = !who?.full, own = round || /^art\//.test(who.full), ch = own ? k * .74 : k * 1.18, sink = round ? .12 : own ? .40 : .60; x.save(); x.translate(cx, top + ch * sink + br * k * .004); x.scale(1 + br * .006, 1 + br * .010); body(x, who, ch); x.restore();
  // 이불
  const y0 = top + br * -k * .010, w2 = Math.max(W * 1.05, k), fold = k * .13; x.save(); x.shadowColor = 'rgba(6,8,40,.34)'; x.shadowBlur = k * .07; x.shadowOffsetY = -k * .012; x.fillStyle = shade(x, y0, H, '#8f86ff', '#5a50dc'); x.beginPath(); x.moveTo(cx - w2 / 2, H + 2); x.lineTo(cx - w2 / 2, y0 + k * .15); x.bezierCurveTo(cx - w2 * .30, y0 + k * .10, cx - k * .34, y0 + k * .01, cx, y0); x.bezierCurveTo(cx + k * .34, y0 + k * .01, cx + w2 * .30, y0 + k * .10, cx + w2 / 2, y0 + k * .15); x.lineTo(cx + w2 / 2, H + 2); x.closePath(); x.fill(); x.shadowColor = 'transparent'; x.clip();
  x.fillStyle = 'rgba(255,255,255,.20)'; for (let i = 0, R = rng(4); i < 22; i++) { const px = cx + (R() - .5) * w2, py2 = y0 + fold * 1.2 + R() * (H - y0), s = k * (.010 + R() * .010); x.beginPath(); x.arc(px, py2, s, 0, PI2); x.fill(); }
  x.lineWidth = fold; x.lineCap = 'round'; x.strokeStyle = shade(x, y0 - fold * .3, y0 + fold * 1.3, '#ffffff', '#cdd2f8'); x.beginPath(); x.moveTo(cx - w2 / 2 - fold, y0 + k * .15 + fold * .46); x.bezierCurveTo(cx - w2 * .30, y0 + k * .10 + fold * .46, cx - k * .34, y0 + k * .01 + fold * .46, cx, y0 + fold * .46); x.bezierCurveTo(cx + k * .34, y0 + k * .01 + fold * .46, cx + w2 * .30, y0 + k * .10 + fold * .46, cx + w2 / 2 + fold, y0 + k * .15 + fold * .46); x.stroke(); x.restore();
  if (z.ok) for (let i = 0; i < 3; i++) { const p = (t * .22 + i / 3) % 1, s = k * lerp(.055, .155, p), X = cx + Math.min(k * lerp(own ? .22 : .18, .52, p), W * .5 - s * .7) + Math.sin(p * 7 + i) * k * .014, Y = top - k * lerp(own ? .24 : .30, own ? .70 : .76, p); x.save(); x.globalAlpha = Math.sin(Math.min(1, p * 1.15) * Math.PI) * .96; x.translate(X, Y); x.rotate(Math.sin(p * 5 + i * 2) * .16); x.drawImage(z.el, -s / 2, -s / 2, s, s * z.el.naturalHeight / z.el.naturalWidth); x.restore(); }
  if (o.say) { const f = clamp(u * .046, 9, 42), y = Math.min(B - f * 1.2, lerp(y0 + fold * 1.6, H, .42)); x.font = fontStr('uis', f); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = 'rgba(255,255,255,.94)'; x.fillText(o.say, cx, y, W * .9); }
}
