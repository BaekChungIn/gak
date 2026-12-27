// 필름 현상소: 찍은 사진에 필름 느낌과 날짜를 입힌다
import { mk, img, spriteUrl, F } from './art/engine.js';
import { rng, fmt } from './util.js';
let grain; const G = () => grain ||= (() => { const c = mk(256, 256), x = c.getContext('2d'), d = x.createImageData(256, 256); for (let i = 0; i < d.data.length; i += 4) { const v = 90 + Math.random() * 150; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } x.putImageData(d, 0, 0); return c; })();
export function filmify(x, W, H, date, seed = 1) {
  const r = rng(seed + 3), op = (m, a, f) => { x.save(); x.globalCompositeOperation = m; x.globalAlpha = a; f(); x.restore(); }, fill = c => { x.fillStyle = c; x.fillRect(0, 0, W, H); };
  op('soft-light', .45, () => fill('#ffb476')); op('lighten', 1, () => fill('#1f1826')); op('multiply', .16, () => fill('#9fd0c4'));
  op('multiply', .75, () => { const g = x.createRadialGradient(W / 2, H / 2, H * .30, W / 2, H / 2, H * .78); g.addColorStop(0, '#fff'); g.addColorStop(1, '#5a4a52'); fill(g); });
  if (r() > .45) op('screen', .55, () => { const s = r() > .5 ? 0 : W, g = x.createRadialGradient(s, H * r(), 0, s, H * r(), W * .75); g.addColorStop(0, '#ff6a2a'); g.addColorStop(.5, '#c2301e55'); g.addColorStop(1, '#00000000'); fill(g); });
  op('overlay', .32, () => { x.fillStyle = x.createPattern(G(), 'repeat'); x.fillRect(0, 0, W, H); });
  x.save(); x.font = `400 ${W * .062}px ${F.pixel}`; x.textAlign = 'right'; x.shadowColor = '#ff4a10'; x.shadowBlur = W * .022; x.fillStyle = '#ffa14a'; x.fillText(fmt.stamp(date || Date.now()), W * .935, H * .945); x.restore();
}
export async function shoot(src, sw, sh, date) { const W = 900, H = 1200, c = mk(W, H), x = c.getContext('2d'), k = Math.max(W / sw, H / sh); x.drawImage(src, (W - sw * k) / 2, (H - sh * k) / 2, sw * k, sh * k); filmify(x, W, H, date, Math.random() * 1e6 | 0); return new Promise(r => c.toBlob(r, 'image/jpeg', .84)); }
// 데모용 단체사진 (우리 캐릭터들)
const SC = [['flash', ['cat', .30, .58, .74], ['raccoon', .72, .62, .70]], ['bokeh', ['gamza', .5, .6, .95]], ['neon', ['mic', .30, .62, .62], ['duck', .70, .60, .70]], ['flash', ['beer', .5, .62, .82], ['beer', .16, .76, .5], ['beer', .84, .74, .52]], ['table', ['ramen', .5, .66, .92]], ['bokeh', ['capy', .5, .64, .95]], ['neon', ['fire', .28, .60, .62], ['cat', .70, .58, .76]], ['flash', ['pigeon', .5, .72, 1.25]], ['bokeh', ['taxi', .52, .64, 1.0]], ['table', ['chick', .32, .62, .66], ['soju', .70, .58, .74]], ['neon', ['disco', .5, .34, .7], ['tofu', .36, .74, .52], ['ball', .72, .76, .48]]];
const cache = new Map();
export async function filmScene(i, date) {
  i %= SC.length; if (cache.has(i)) return cache.get(i); const [bg, ...ch] = SC[i], W = 600, H = 800, c = mk(W, H), x = c.getContext('2d'), r = rng(i + 11); await Promise.all(ch.map(([n]) => img(spriteUrl(n)).p));
  const g = x.createLinearGradient(0, 0, 0, H), S = { flash: ['#5a4a44', '#2b2226'], bokeh: ['#141a3a', '#2a1c3c'], neon: ['#3a0f5c', '#101038'], table: ['#6a4630', '#3a2418'] }[bg]; g.addColorStop(0, S[0]); g.addColorStop(1, S[1]); x.fillStyle = g; x.fillRect(0, 0, W, H);
  if (bg === 'flash') { const q = x.createRadialGradient(W / 2, H * .5, 0, W / 2, H * .5, W * .8); q.addColorStop(0, 'rgba(255,240,220,.62)'); q.addColorStop(1, 'rgba(255,240,220,0)'); x.fillStyle = q; x.fillRect(0, 0, W, H); }
  if (bg === 'bokeh' || bg === 'neon') for (let k = 0; k < 34; k++) { x.globalAlpha = .18 + r() * .4; x.fillStyle = (bg === 'neon' ? ['#ff4fa3', '#25d0ff', '#ffe45e', '#8b6bff'] : ['#ffcf7a', '#ff8a5e', '#ffe9b0', '#7ab8ff'])[k % 4]; x.beginPath(); x.arc(r() * W, r() * H * .72, 10 + r() * 46, 0, 6.3); x.fill(); } x.globalAlpha = 1;
  if (bg === 'table') { x.fillStyle = '#b98a5e'; x.beginPath(); x.ellipse(W / 2, H * .92, W * .9, H * .36, 0, 0, 6.3); x.fill(); }
  ch.forEach(([n, a, b, s], k) => { const o = img(spriteUrl(n)); if (!o.ok) return; const w = o.el.naturalWidth / 4, f = (i * 3 + k * 2) % 8, z = s * W; x.save(); x.shadowColor = 'rgba(0,0,0,.38)'; x.shadowBlur = 16; x.shadowOffsetX = 20; x.shadowOffsetY = 14; x.drawImage(o.el, (f % 4) * w, (f >> 2) * w, w, w, a * W - z / 2, b * H - z / 2, z, z); x.restore(); });
  filmify(x, W, H, date, i + 1); const u = c.toDataURL('image/jpeg', .86); cache.set(i, u); return u;
}
