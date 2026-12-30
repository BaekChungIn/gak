// 지도 위를 달리는 캐릭터: 내 프로필 캐릭터가 버스나 차를 타고, 걸으면 통통 걷는다
import { node, html } from './util.js';
import { avSrc } from './ui.js';
import { fullOf, isChar } from './char.js';
export const INK = ['#e0246a', '#1f66e5', '#00805a', '#b85400', '#7a45e0', '#007f9c', '#c22a1b', '#5a6400'];
const CAR = { ride: ['bus', -1], car: ['taxi', 1] }; // 그림이 원래 바라보는 쪽
export function rider(p, c, me) { const s = avSrc(p.avatar), ch = /^art\/av\/(\w+)\.webp$/.exec(s), own = p.char || isChar(p.avatar) ? fullOf(p) : null; return node(html`<div class="zr"><div class="rdr" role="button" aria-label="${p.name}" style="--c:${c}"><i class="rsd"></i><i class="rpf"></i><i class="rpf"></i><span class="rbd"><img class="rch ${own ? 'own' : ch ? '' : 'pic'}" src="${own || (ch ? `art/i/${ch[1]}.webp` : s)}" alt=""><span class="rfl"><img class="rve" alt=""></span></span><span class="rbb"><b>${me ? '나' : p.name}</b><span></span></span></div></div>`); }
export function dress(nd, o) {
  const r = nd.firstElementChild, how = CAR[o.how] ? o.how : 'walk', set = (e, k, v) => { if (e[k] !== v) e[k] = v; }; r.dataset.how = how; ['here', 'old', 'on'].forEach(k => r.classList.toggle(k, !!o[k])); r.classList.toggle('lf', !!o.left); r.style.setProperty('--dx', o.dx + 'px'); r.style.setProperty('--dy', o.dy + 'px');
  const v = CAR[how], im = r.querySelector('.rve'); if (v) { const s = `art/i/${v[0]}.webp`; if (im.getAttribute('src') !== s) im.setAttribute('src', s); r.querySelector('.rfl').style.transform = (o.left ? -1 : 1) === v[1] ? '' : 'scaleX(-1)'; } set(r.querySelector('.rbb span'), 'textContent', o.t);
}
// 만날 곳까지 살짝 휜 점선
export function arc(a, b) { const n = 18, k = Math.cos(b[0] * Math.PI / 180), dx = (b[1] - a[1]) * k, dy = b[0] - a[0], s = dx >= 0 ? .14 : -.14, L = []; for (let i = 0; i <= n; i++) { const t = i / n, h = 4 * t * (1 - t) * s; L.push([a[0] + dy * t + dx * h, a[1] + (dx * t - dy * h) / k]); } return L; }
