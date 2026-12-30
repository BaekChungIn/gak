// 초대장 위를 떠다니는 효과 + 한 번 터지는 폭죽
import { img, spriteUrl, star4, mk } from './engine.js';
import { reduced } from '../util.js';
export const FX = [['none', '없음'], ['sparkle', '반짝이'], ['bubble', '크롬 버블'], ['confetti', '폭죽'], ['heart', '하트'], ['star', '별'], ['snow', '눈'], ['petal', '꽃잎'], ['money', '돈'], ['dust', '필름 먼지']];
const N = { sparkle: 22, bubble: 11, confetti: 26, heart: 12, star: 11, snow: 38, petal: 18, money: 12, dust: 26 };
const sprite = (x, name, f, s) => { const o = img(spriteUrl(name, s < 90)); if (!o.ok) return; const w = o.el.naturalWidth / 4; x.drawImage(o.el, (f % 4) * w, (f >> 2) * w, w, w, -s / 2, -s / 2, s, s); };
function draw(x, type, p, t, W, H) {
  x.save(); x.translate(p.x, p.y); const f = Math.floor(t * 7 + p.ph * 8) % 8;
  if (type === 'sparkle') { const q = Math.max(0, Math.sin(t * 1.7 * p.v + p.ph * 6.3)); x.globalAlpha = q; x.fillStyle = '#fff'; star4(x, 0, 0, p.s * 13 * (.5 + q * .5), .09); x.fill(); x.globalAlpha = q * .35; x.beginPath(); x.arc(0, 0, p.s * 5, 0, 6.3); x.fill(); }
  else if (type === 'bubble') sprite(x, p.i % 5 === 3 ? 'heart' : 'bubble', f, 26 + p.s * p.s * 78);
  else if (type === 'heart') { x.rotate(Math.sin(t + p.ph * 6) * .3); sprite(x, 'heart', f, 20 + p.s * 38); } else if (type === 'star') { x.rotate(t * .3 * p.v); sprite(x, 'star', f, 24 + p.s * 46); }
  else if (type === 'snow') { x.globalAlpha = .35 + p.s * .55; x.fillStyle = '#fff'; x.beginPath(); x.arc(0, 0, 1.2 + p.s * 3.4, 0, 6.3); x.fill(); }
  else if (type === 'dust') { x.globalAlpha = (Math.floor(t * 9 + p.ph * 50) % 7 ? 0 : .55); x.strokeStyle = x.fillStyle = '#fff'; if (p.i % 6) { x.beginPath(); x.arc(0, 0, .7 + p.s * 1.3, 0, 6.3); x.fill(); } else { x.lineWidth = .8; x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(8, -10, 14, 12, 26 * p.s, 4); x.stroke(); } }
  else { x.rotate(p.ph * 6.3 + t * p.v * 1.4); x.scale(1, Math.cos(t * 2.4 * p.v + p.ph * 6)); const s = 6 + p.s * 8; if (type === 'petal') { x.fillStyle = ['#ffc0d8', '#ffa3c4', '#ffe0ec'][p.i % 3]; x.beginPath(); x.ellipse(0, 0, s, s * .62, 0, 0, 6.3); x.fill(); } else if (type === 'money') { x.fillStyle = '#7fdc8f'; x.fillRect(-s * 1.7, -s * .85, s * 3.4, s * 1.7); x.strokeStyle = '#2f8f4a'; x.lineWidth = 1.5; x.strokeRect(-s * 1.7, -s * .85, s * 3.4, s * 1.7); x.beginPath(); x.arc(0, 0, s * .45, 0, 6.3); x.stroke(); } else { x.fillStyle = ['#ff5ab3', '#ffe14d', '#4fd8ff', '#8b6bff', '#7af0a8'][p.i % 5]; p.i % 4 ? x.fillRect(-s / 2, -s * .35, s, s * .7) : (x.beginPath(), x.arc(0, 0, s * .4, 0, 6.3), x.fill()); } }
  x.restore();
}
export function startFx(cv, type) {
  if (!cv || !N[type]) return () => {}; const x = cv.getContext('2d'); let W, H, id, last = 0, on = true; const d = Math.min(2, devicePixelRatio || 1), P = Array.from({ length: N[type] }, (_, i) => ({ i, x: Math.random(), y: Math.random(), s: Math.random(), v: .5 + Math.random(), ph: Math.random() }));
  const size = () => { const r = cv.getBoundingClientRect(); W = r.width; H = r.height; cv.width = W * d; cv.height = H * d; }; size(); const ro = new ResizeObserver(size); ro.observe(cv); P.forEach(p => { p.x *= W; p.y *= H; });
  const up = type === 'bubble' || type === 'heart', still = type === 'sparkle' || type === 'dust';
  const step = now => { if (!on) return; id = requestAnimationFrame(step); if (document.hidden || now - last < 30) return; const dt = Math.min(.05, (now - last) / 1000), t = now / 1000; last = now; x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, W, H);
    for (const p of P) { if (still) { if (Math.sin(t * 1.7 * p.v + p.ph * 6.3) < -.97) { p.x = Math.random() * W; p.y = Math.random() * H; } } else { p.y += (up ? -1 : 1) * p.v * (type === 'snow' ? 26 : 34) * dt; p.x += Math.sin(t * p.v + p.ph * 6) * 14 * dt; if (up && p.y < -90) { p.y = H + 80; p.x = Math.random() * W; } if (!up && p.y > H + 50) { p.y = -50; p.x = Math.random() * W; } } draw(x, type, p, t, W, H); } };
  if (reduced()) { last = 0; const t = 1.2; x.setTransform(d, 0, 0, d, 0, 0); P.forEach(p => draw(x, type, p, t, W, H)); } else id = requestAnimationFrame(step);
  return () => { on = false; cancelAnimationFrame(id); ro.disconnect(); };
}
// 폭죽: burst(x, y) 화면 좌표에서 터진다
let bc, parts = [], bid;
export function burst(cx = innerWidth / 2, cy = innerHeight * .45, { n = 70, colors = ['#ff5ab3', '#ffe14d', '#4fd8ff', '#8b6bff', '#fff', '#7af0a8'], power = 1, kind = 'mix', sprites = ['star', 'heart'] } = {}) {
  if (reduced()) return; if (!bc) { bc = mk(1, 1); bc.id = 'burst'; document.body.append(bc); } const d = Math.min(2, devicePixelRatio || 1); bc.width = innerWidth * d; bc.height = innerHeight * d; bc.style.display = 'block';
  for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = (180 + Math.random() * 560) * power; parts.push({ x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 260 * power, r: Math.random() * 6, w: (Math.random() - .5) * 12, s: 5 + Math.random() * 8, c: colors[i % colors.length], k: kind === 'mix' && i % 9 === 0 ? sprites[i / 9 % sprites.length | 0] : i % 3, l: 1.5 + Math.random() * .8 }); }
  if (bid) return; let last = performance.now(); const x = bc.getContext('2d'); const step = now => { const dt = Math.min(.04, (now - last) / 1000); last = now; x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, innerWidth, innerHeight); parts = parts.filter(p => (p.l -= dt) > 0); for (const p of parts) { p.vy += 900 * dt; p.vx *= .985; p.vy *= .985; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.w * dt; x.save(); x.globalAlpha = Math.min(1, p.l * 2); x.translate(p.x, p.y); x.rotate(p.r); if (typeof p.k === 'string') sprite(x, p.k, 0, 30 + p.s * 3); else { x.fillStyle = p.c; p.k === 0 ? (x.beginPath(), x.arc(0, 0, p.s * .5, 0, 6.3), x.fill()) : (x.scale(1, Math.cos(p.r * 1.7)), x.fillRect(-p.s / 2, -p.s * .35, p.s, p.s * .7)); } x.restore(); } if (parts.length) bid = requestAnimationFrame(step); else { bid = 0; bc.style.display = 'none'; } }; bid = requestAnimationFrame(step);
}
