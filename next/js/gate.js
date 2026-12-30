// 초대장 열기: 티켓 찢기 / 복권 긁기 / 봉투 스티커 떼기
import { $, node, html, raw, buzz, clamp, wait, reduced, over } from './util.js';
import { mk, img, spriteUrl, rgba } from './art/engine.js';
import { ticketCanvas, objOf, TK, drawLogo } from './art/tickets.js';
import { burst } from './art/fx.js';
import { palVars } from './ui.js';
import { hostName } from './page.js';
const HINT = { tear: '절취선을 옆으로 쭉 찢어요', scratch: '은박을 손가락으로 긁어요', peel: '스티커를 잡고 떼어내요' };
const dpr = () => Math.min(3, devicePixelRatio || 1);

export function openGate(e, me, ps, mode = e.opening) {
  if (!HINT[mode]) return Promise.resolve();
  return new Promise(done => {
    const type = objOf(e), T = TK[type], el = node(html`<div class="gate g-${mode}" style="${palVars(e.cover)}"><div class="amb" aria-hidden="true"><i></i><i></i><i></i></div><p class="gt">${hostName(e)}님이 보냈어요</p><div class="gb"></div><p class="gh">${HINT[mode]}</p><button class="gs">그냥 열기</button></div>`);
    document.body.append(el); document.body.style.overflow = 'hidden'; requestAnimationFrame(() => el.classList.add('on'));
    let fin = false; const finish = async (fast) => { if (fin) return; fin = true; el.classList.add('done'); buzz([12, 40, 20]); if (!fast) await wait(620); document.body.style.overflow = ''; done(); el.classList.add('bye'); setTimeout(() => el.remove(), 520); };
    $('.gs', el).onclick = () => finish(true); over(el, () => finish(true));
    const box = $('.gb', el), mh = Math.min(innerHeight - 230, 640), w = Math.min(innerWidth - 72, 330, mh * T.w / T.h), h = w * T.h / T.w; box.style.cssText = `width:${w}px;height:${h}px`;
    const paint = () => ticketCanvas(w * dpr(), type, e, me, { ps });
    ({ tear, scratch, peel })[mode]({ el, box, w, h, T, e, paint, finish });
  });
}

function tear({ el, box, w, h, T, paint, finish }) {
  const D = dpr(), W = Math.round(w * D), H = Math.round(h * D), ty = T.tear / T.h * H, J = Array.from({ length: 60 }, (_, i) => Math.sin(i * 1.9) * 2.2 + (i * 7919 % 13) / 13 * 5 - 2.5); // 삐뚤빼뚤 찢긴 선
  const edge = (x, dy = 0) => { for (let i = 0; i < 60; i++) x.lineTo(i / 59 * W, ty + J[i] * D * .7 + dy); };
  const top = mk(W, H), stub = mk(W, H), src = mk(W, H); top.className = 'gc'; stub.className = 'gc'; box.append(top, stub); const sx = stub.getContext('2d'), tx = top.getContext('2d'); let p = 0, dir = 1, dragging = false, lx = 0;
  const cut = (c, up) => { const x = c.getContext('2d'); x.clearRect(0, 0, W, H); x.save(); x.beginPath(); x.moveTo(0, up ? 0 : H); edge(x); x.lineTo(W, up ? 0 : H); x.closePath(); x.clip(); x.drawImage(src, 0, 0); x.restore(); };
  const part = mk(W, H); const refresh = () => { const x = src.getContext('2d'); x.clearRect(0, 0, W, H); x.drawImage(paint(), 0, 0); cut(top, true); cut(part, false); draw(); };
  const draw = () => { sx.clearRect(0, 0, W, H); const n = 72, s = W / n, y0 = ty - 8 * D, hh = H - y0; for (let i = 0; i < n; i++) { const c = (i + .5) / n, d = dir > 0 ? p - c : c - (1 - p), k = Math.max(0, d); sx.drawImage(part, i * s, y0, s + 1, hh, i * s - (dir > 0 ? 1 : -1) * k * k * 26 * D, y0 + Math.pow(k, 1.5) * 105 * D, s + 1, hh); } tx.save(); if (p > 0) { tx.globalCompositeOperation = 'source-atop'; tx.strokeStyle = 'rgba(255,255,255,.95)'; tx.lineWidth = 2.6 * D; tx.beginPath(); for (let i = 0; i < 60; i++) { const c = i / 59, on = dir > 0 ? c <= p : c >= 1 - p; if (on) tx.lineTo(c * W, ty + J[i] * D * .7 - D); } tx.stroke(); } tx.restore(); };
  refresh(); setTimeout(refresh, 500); setTimeout(() => p === 0 && refresh(), 1500);
  const guide = node(html`<i class="finger" style="top:${ty / D}px"></i>`); box.append(guide);
  const end = async () => { p = 1; draw(); buzz(30); guide.remove(); const r = box.getBoundingClientRect(); burst(r.left + w / 2, r.top + ty / D, { n: 34, colors: ['#fff', '#f4f0ff', '#ffe9f4'], power: .55, kind: 'x' }); stub.classList.add(dir > 0 ? 'fallL' : 'fallR'); top.classList.add('lift'); finish(); };
  box.addEventListener('pointerdown', ev => { const r = box.getBoundingClientRect(); if (Math.abs(ev.clientY - r.top - ty / D) > 130) return; dragging = true; box.setPointerCapture(ev.pointerId); lx = ev.clientX; if (p === 0) dir = ev.clientX - r.left < w / 2 ? 1 : -1; guide.style.opacity = 0; });
  box.addEventListener('pointermove', ev => { if (!dragging || p >= 1) return; const q = clamp(p + (ev.clientX - lx) * dir / w * 1.12, 0, 1); lx = ev.clientX; if (Math.floor(q * 14) !== Math.floor(p * 14)) buzz(6); p = q; draw(); if (p > .93) { dragging = false; end(); } });
  const up = () => { if (!dragging) return; dragging = false; const go = p > .5, t0 = performance.now(), a = p; const f = t => { const k = clamp((t - t0) / 260, 0, 1); p = go ? a + (1 - a) * k : a * (1 - k); draw(); k < 1 ? requestAnimationFrame(f) : go ? end() : (guide.style.opacity = '', refresh()); }; requestAnimationFrame(f); }; box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up);
}

// 은박 긁기 (장소 공개에도 같이 쓴다)
export function foil(cv, onDone, label = '긁어보세요') {
  const D = dpr(), r = cv.getBoundingClientRect(), W = cv.width = Math.round(r.width * D), H = cv.height = Math.round(r.height * D), x = cv.getContext('2d', { willReadFrequently: true }); const g = x.createLinearGradient(0, 0, W, H); ['#d9d9e2', '#a9a9b8', '#f2f2f7', '#9d9dad', '#dcdce6'].forEach((c, i) => g.addColorStop(i / 4, c)); x.fillStyle = g; x.fillRect(0, 0, W, H); x.globalAlpha = .28; for (let y = 0, j = 0; y < H; y += 34 * D, j++) for (let q = j % 2 ? -30 * D : 0; q < W; q += 92 * D) drawLogo(x, q, y + 8 * D, 15 * D, '#6a6a7c'); x.globalAlpha = 1; x.fillStyle = '#4a4a5a'; x.font = `800 ${17 * D}px "Pretendard Variable",Pretendard,sans-serif`; x.textAlign = 'center'; const tw = x.measureText(label).width; x.fillStyle = 'rgba(255,255,255,.8)'; x.beginPath(); x.roundRect?.(W / 2 - tw / 2 - 18 * D, H / 2 - 20 * D, tw + 36 * D, 40 * D, 20 * D); x.fill(); x.fillStyle = '#33333f'; x.fillText(label, W / 2, H / 2 + 6 * D);
  let on = false, last = null, n = 0, over = false; const at = e => { const b = cv.getBoundingClientRect(); return [(e.clientX - b.left) * D, (e.clientY - b.top) * D]; };
  const rub = p => { x.globalCompositeOperation = 'destination-out'; x.lineCap = x.lineJoin = 'round'; x.lineWidth = Math.min(46, r.height * .42) * D; x.beginPath(); x.moveTo(...(last || p)); x.lineTo(p[0] + .1, p[1]); x.stroke(); last = p; if (++n % 5 === 0) { buzz(4); const d = x.getImageData(0, 0, W, H).data; let c = 0, t = 0; for (let i = 3; i < d.length; i += 4 * 97) { t++; if (d[i] < 60) c++; } if (c / t > .5 && !over) { over = true; cv.style.transition = 'opacity .45s'; cv.style.opacity = 0; cv.style.pointerEvents = 'none'; onDone(); } } };
  cv.addEventListener('pointerdown', e => { on = true; last = null; cv.setPointerCapture(e.pointerId); rub(at(e)); }); cv.addEventListener('pointermove', e => on && rub(at(e))); ['pointerup', 'pointercancel'].forEach(k => cv.addEventListener(k, () => on = false)); return () => { if (!over) { over = true; cv.style.opacity = 0; cv.style.pointerEvents = 'none'; onDone(); } };
}
function scratch({ box, w, h, paint, finish }) { const c = paint(); c.className = 'gc'; box.append(c); setTimeout(() => { const n = paint(); c.getContext('2d').clearRect(0, 0, c.width, c.height); c.getContext('2d').drawImage(n, 0, 0); }, 600); const f = document.createElement('canvas'); f.className = 'foil'; box.append(f); foil(f, () => { const r = box.getBoundingClientRect(); burst(r.left + w / 2, r.top + h * .4, { n: 60, colors: ['#d9d9e2', '#fff', '#b9b9c8', '#ffe45e'] }); finish(); }); const x = f.getContext('2d'); x.globalCompositeOperation = 'destination-in'; x.drawImage(c, 0, 0, f.width, f.height); x.globalCompositeOperation = 'source-over'; }

function peel({ el, box, w, h, e, paint, finish }) {
  const D = dpr(), eh = w * .74; box.classList.add('env'); const env = node(html`<div class="envl" style="height:${eh}px"><div class="pkt"></div><div class="fl"></div><div class="fr"></div></div>`); const c = paint(); c.className = 'gt-in'; c.style.width = w * .86 + 'px'; $('.pkt', env).append(c); setTimeout(() => { const n = paint(); c.getContext('2d').drawImage(n, 0, 0); }, 600); box.append(env);
  const S = Math.min(170, w * .5), M = S * 1.0, Z = S + M * 2, cv = mk(Z * D, Z * D); cv.className = 'seal'; cv.style.cssText = `width:${Z}px;height:${Z}px;left:${w / 2 - Z / 2}px;top:${h / 2 - eh / 2 + eh * .56 - Z / 2}px`; box.append(cv); const x = cv.getContext('2d'), R = S / 2, C = Z / 2;
  const face = mk(S * D, S * D), paintFace = () => { const q = face.getContext('2d'); q.setTransform(D, 0, 0, D, 0, 0); q.clearRect(0, 0, S, S); q.beginPath(); q.arc(R, R, R, 0, 6.3); q.fillStyle = '#fff'; q.fill(); q.save(); q.beginPath(); q.arc(R, R, R - 6, 0, 6.3); q.clip(); const cs = getComputedStyle(el), g = q.createLinearGradient(0, 0, S, S); g.addColorStop(0, cs.getPropertyValue('--c2') || '#ff9fd2'); g.addColorStop(1, cs.getPropertyValue('--c3') || '#9fe6f2'); q.fillStyle = g; q.fillRect(0, 0, S, S); const o = img(spriteUrl('gak')); if (o.ok) { const k = o.el.naturalWidth / 4; q.drawImage(o.el, 0, 0, k, k, 6, 6, S - 12, S - 12); } q.restore(); }; paintFace(); img(spriteUrl('gak')).p.then(() => { paintFace(); draw(); });
  let A = null, B = null, on = false, idle = true, t0 = performance.now();
  const draw = () => { x.setTransform(D, 0, 0, D, 0, 0); x.clearRect(0, 0, Z, Z); x.save(); x.shadowColor = 'rgba(0,0,0,.3)'; x.shadowBlur = 12; x.shadowOffsetY = 4; if (!A || !B || Math.hypot(B[0] - A[0], B[1] - A[1]) < 2) { x.drawImage(face, C - R, C - R, S, S); x.restore(); return; } x.restore();
    const mx = (A[0] + B[0]) / 2, my = (A[1] + B[1]) / 2, an = Math.atan2(B[1] - A[1], B[0] - A[0]), half = side => { x.beginPath(); x.save(); x.translate(mx, my); x.rotate(an); x.rect(side > 0 ? 0 : -999, -999, 999, 1998); x.restore(); x.clip(); };
    x.save(); half(1); x.drawImage(face, C - R, C - R, S, S); x.restore(); // 아직 붙어 있는 쪽
    x.save(); x.beginPath(); x.save(); x.translate(mx, my); x.rotate(an); x.rect(0, -999, 999, 1998); x.restore(); x.clip(); x.translate(mx, my); x.rotate(an); x.scale(-1, 1); x.rotate(-an); x.translate(-mx, -my); x.beginPath(); x.arc(C, C, R, 0, 6.3); x.shadowColor = 'rgba(0,0,0,.35)'; x.shadowBlur = 16; const g = x.createLinearGradient(mx, my, mx + Math.cos(an) * -60, my + Math.sin(an) * -60); g.addColorStop(0, '#cfcad8'); g.addColorStop(.35, '#ffffff'); g.addColorStop(1, '#eeeaf4'); x.fillStyle = g; x.fill(); x.restore(); };
  const wob = t => { if (!idle || !cv.isConnected) return; const k = Math.max(0, Math.sin((t - t0) / 700)) * 26; A = [C + R * .72, C - R * .72]; B = [A[0] - k, A[1] + k]; draw(); requestAnimationFrame(wob); }; reduced() ? draw() : requestAnimationFrame(wob);
  const at = ev => { const r = cv.getBoundingClientRect(); return [ev.clientX - r.left, ev.clientY - r.top]; };
  const off = async () => { if (!on && !A) return; on = false; buzz(26); const an = Math.atan2(B[1] - A[1], B[0] - A[0]); cv.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${Math.cos(an) * 90}px,${Math.sin(an) * 60 + 240}px) rotate(${an > 1.5 || an < -1.5 ? -80 : 80}deg)`, opacity: 0 }], { duration: 620, easing: 'cubic-bezier(.4,0,.8,.4)', fill: 'forwards' }); env.classList.add('open'); await wait(reduced() ? 0 : 900); const r = box.getBoundingClientRect(); burst(r.left + w / 2, r.top + h / 2, { n: 50 }); finish(); };
  cv.addEventListener('pointerdown', ev => { const p = at(ev), d = Math.hypot(p[0] - C, p[1] - C); if (d > R + 16) return; idle = false; on = true; cv.setPointerCapture(ev.pointerId); const a = d < 4 ? -.8 : Math.atan2(p[1] - C, p[0] - C); A = [C + Math.cos(a) * R, C + Math.sin(a) * R]; B = p; draw(); });
  cv.addEventListener('pointermove', ev => { if (!on) return; B = at(ev); draw(); if (Math.hypot(B[0] - A[0], B[1] - A[1]) > S * 1.25) off(); });
  const up = () => { if (!on) return; if (Math.hypot(B[0] - A[0], B[1] - A[1]) > S * .8) return off(); on = false; const b = [...B], s = performance.now(); const f = t => { const k = clamp((t - s) / 220, 0, 1); B = [b[0] + (A[0] - b[0]) * k, b[1] + (A[1] - b[1]) * k]; draw(); if (k < 1) requestAnimationFrame(f); else { idle = true; t0 = t; requestAnimationFrame(wob); } }; requestAnimationFrame(f); }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
}
