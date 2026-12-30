// 화면 조각: 아바타, 좌석 링, 커버 캔버스, 로고
import { html, raw, $$, hashStr } from './util.js';
import { animate, lum, mk, settle } from './art/engine.js';
import { drawCover, coverPal, byId } from './art/posters.js';
import { drawBoard, pace, introTime } from './art/board.js';
export const AVATARS = ['gamza', 'cat', 'raccoon', 'duck', 'sheep', 'pigeon', 'chick', 'capy', 'tofu', 'gimbap', 'fire', 'snail', 'beer', 'soju', 'coffee', 'book', 'ball', 'base', 'dice', 'mic', 'tissue', 'house', 'taxi'];
const TINT = ['#ffd9a8', '#ffc2dc', '#cfe3ff', '#d9ccff', '#c9f2d6', '#fff0a8', '#ffcfc2', '#c6f3f2'];
// 프로필 그림: 캐릭터 이름, 캐릭터~배경색, 올린 사진 주소 가운데 하나
const AVN = /^([a-z]{2,12})(?:~([0-9a-f]{6}))?$/;
export const avSrc = a => { const m = AVN.exec(a || ''); return m ? `art/av/${m[1]}.webp` : /^(https:\/\/|data:image\/(jpeg|png|webp);)/.test(a || '') ? a : 'art/av/gamza.webp'; };
export const avBg = a => { const c = AVN.exec(a || '')?.[2]; return c ? '#' + c : TINT[hashStr(a || 'x') % 8]; };
export const av = (a, cls = '') => html`<span class="av ${cls}" style="--avc:${avBg(a)}"><img src="${avSrc(a)}" alt="" loading="lazy"></span>`;
// 3D 그림을 앨범 그림처럼 얹는 색 타일
const TC = { S: ['#d8edff', '#9acdff'], P: ['#ffe0eb', '#ffa9c8'], L: ['#ece3ff', '#c2abff'], B: ['#fff3c4', '#ffd768'], M: ['#d9f8e7', '#93e4be'], O: ['#ffe7d6', '#ffb48c'], A: ['#d3f7f8', '#86dbe6'], N: ['#5a5fa8', '#23254d'], G: ['#eff9cf', '#c0e570'], R: ['#ffd9d6', '#ff9c97'] };
const TM = { taxi: 'S', bus: 'B', tofu: 'R', gimbap: 'G', chick: 'B', raccoon: 'L', fries: 'S', cake: 'P', laptop: 'A', note: 'M', stick: 'N', base: 'G', lock: 'L', dice: 'B', camera: 'L', bow: 'P', ramen: 'O', wine: 'P', beer: 'S', fish: 'A', tent: 'M', ball: 'G', fire: 'N', capy: 'A', heart: 'P', star: 'N', cherry: 'P', coffee: 'O', soju: 'M', book: 'B', mic: 'L', disco: 'N', house: 'S', cat: 'L', duck: 'S', gamza: 'B', pigeon: 'A', snail: 'M', sheep: 'G', tissue: 'S', coin: 'M' };
export const tileBg = k => { const [a, b] = TC[TM[k]] || TC.P; return `--a:${a};--b:${b}`; };
export const tile = (k, size, cls = '') => html`<span class="tl ${cls}" style="${size ? `--t:${size}px;` : ''}${tileBg(k)}"><img src="art/i/${k}.webp" alt="" loading="lazy"></span>`;
export const ring = (n, max, size = 44, label, cls = '') => html`<span class="ring ${cls}" style="width:${size}px;height:${size}px"><svg viewBox="0 0 100 100" aria-hidden="true"><circle class="t" cx="50" cy="50" r="44"/><circle class="f" cx="50" cy="50" r="44" pathLength="100" stroke-dashoffset="${100 - Math.min(1, n / max) * 100}"/></svg>${label ?? html`<b ${raw(`${n}/${max}`.length > 4 ? 'style="font-size:.74em;letter-spacing:-.05em"' : '')}>${n}/${max}</b>`}</span>`;
export const setRing = (el, n, max) => { const f = el?.querySelector('.f'); if (f) f.setAttribute('stroke-dashoffset', 100 - Math.min(1, n / max) * 100), f.style.strokeDashoffset = 100 - Math.min(1, n / max) * 100; };
export const deg = (n, max) => Math.round(Math.min(1, n / max) * 360);
export const spr = (n, z, st = '') => html`<i class="spr" style="--u:url(${new URL(`art/${n}.webp`, document.baseURI).href});--z:${z}px;${raw(st)}" role="img" aria-hidden="true"></i>`;
export const logo = (cls = '') => raw(`<svg class="logo ${cls}" viewBox="0 0 285 100" fill="none" stroke="currentColor" stroke-width="15" role="img" aria-label="GAK"><path d="M79 18.900A42.500 42.500 0 1 0 92.500 50H54"/><svg x="90" y="0" width="120" height="100" viewBox="90 0 120 100"><path class="leg" d="M104.600 109L150 8L195.400 109" stroke-linejoin="miter" stroke-miterlimit="9"/></svg><path class="arc" d="M127.800 63.700a60 60 0 0 0 44.400 0" stroke-width="11"/><path d="M214 0V100"/><svg x="205" y="0" width="80" height="100" viewBox="205 0 80 100"><path d="M283.600 -10L226 50L283.600 110" stroke-linejoin="bevel"/></svg></svg>`);
// 표지에서 뽑은 색을 배경에 번지게 한다. 그 위 글자가 늘 잘 읽히도록 밝기를 맞춘다
const WT = [.42, .26, .2, .12], hx = v => '#' + v.map(q => Math.round(q).toString(16).padStart(2, '0')).join(''), rg = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) || 0), full = h => /^#[0-9a-f]{3}$/i.test(h) ? '#' + [...h.slice(1)].map(q => q + q).join('') : /^#[0-9a-f]{6}/i.test(h || '') ? h.slice(0, 7) : '#d9d4e6';
const tune = (h, dark) => { const c = rg(full(h)), to = dark ? 0 : 255, ok = v => dark ? lum(hx(v)) <= .34 : lum(hx(v)) >= .60; if (ok(c)) return hx(c); let a = 0, b = 1; for (let i = 0; i < 9; i++) { const m = (a + b) / 2, v = c.map(q => q + (to - q) * m); ok(v) ? b = m : a = m; } return hx(c.map(q => q + (to - q) * b)); };
export const hex6 = full;
// 고른 색 네 개로 배경과 글자색을 정한다. dark 를 주면 그쪽에 맞춘다
export const colorVars = (C, dark) => { const d = dark ?? C.reduce((s, h, i) => s + lum(h) * WT[i], 0) < .5, p = C.map(h => tune(h, d)); return { dark: d, css: `--c1:${p[0]};--c2:${p[1]};--c3:${p[2]};--c4:${p[3]};` }; };
const four = c => { const p = coverPal(c).map(full); while (p.length < 4) p.push(p[p.length - 2] || p[0]); return p.slice(0, 4); };
export const isDark = c => c?.kind === 'board' || c?.kind === 'image' ? four(c).reduce((s, h, i) => s + lum(h) * WT[i], 0) < .44 : !!byId[c?.id]?.dark;
export const palVars = c => { const d = isDark(c), p = four(c).map(h => tune(h, d)); return `--c1:${p[0]};--c2:${p[1]};--c3:${p[2]};--c4:${p[3]};--on:${d ? '#fff' : '#000'};--inv:${d ? '#17131a' : '#fff'}`; };
// 표지 한 장을 캔버스에 살린다. 직접 꾸민 표지는 자기 비율대로, 필요한 박자만큼만 다시 그린다
export function showCover(c, cover, { W, intro, square, still, fade } = {}) {
  const b = cover?.kind === 'board', r = b && !square ? cover.r || 1 : 1, w = Math.max(96, W || Math.min(1170, Math.round((c.getBoundingClientRect().width || 300) * Math.min(3, devicePixelRatio || 1)))), x = c.getContext('2d'); c.width = w; c.height = Math.round(w * r);
  const draw = t => b && !square ? drawBoard(x, w, cover, t, { fade }) : drawCover(x, w, cover, t), fps = b ? pace(cover) : 15; let raf = 0, dead = false, off = () => {}; const run = () => { if (!dead) off = animate(c, draw, still || b && !fps, b && fps ? t => Math.floor(t * fps) : null); };
  if (!intro || !b || matchMedia('(prefers-reduced-motion:reduce)').matches) run();
  else { drawBoard(mk(8, 8).getContext('2d'), 60, cover, .9); drawBoard(x, w, { ...cover, it: [] }, .9, { fade }); settle(1100).then(() => { if (dead) return; const t0 = performance.now(), len = introTime(cover); const step = () => { if (dead || !c.isConnected) return; const s = (performance.now() - t0) / 1000; if (s >= len) return run(); drawBoard(x, w, cover, .9, { in: s, fade }); raf = requestAnimationFrame(step); }; raf = requestAnimationFrame(step); }); }
  return () => { dead = true; cancelAnimationFrame(raf); off(); };
}
// <canvas data-cv="키"> 를 살아있는 커버로 바꾼다. get(키) → cover
export function hydrate(root, get, { px, still, ratio } = {}) { return $$('canvas[data-cv]', root).map(c => { const cover = get(c.dataset.cv); if (!cover) return; c.removeAttribute('data-cv'); return showCover(c, cover, { W: px, still, square: !ratio }); }).filter(Boolean); }
export const GENRE = { taxi: ['택시팟', 'taxi'], openrun: ['오픈런', 'tofu'], game: ['경도·놀이', 'raccoon'], sports: ['용병', 'ball'], fan: ['직관·뒤풀이', 'base'], split: ['N빵', 'chick'], party: ['파티', 'cake'] };
export const seatTxt = e => { const r = e.max_participants - e.going_count; return e.status === 'closed' ? '모집 마감' : r <= 0 ? '꽉 참, 대기 가능' : r <= 2 ? `${r}자리 남음` : `${r}자리 비었음`; };
export const cond = e => [e.gender_filter === 'female_only' ? '여성 전용' : e.gender_filter === 'male_only' ? '남성 전용' : '', e.age_min || e.age_max ? `${e.age_min || ''}~${e.age_max || ''}세` : '', e.approval_required ? '승인제' : ''].filter(Boolean);
export const trust = (g, b) => b ? `출석 ${Math.round(g / Math.max(1, g + b) * 100)}%` : g ? '노쇼 0회' : '첫 모임';
