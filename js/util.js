// 공용 도우미
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const wait = ms => new Promise(r => setTimeout(r, ms));
export const reduced = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
export const buzz = (p = 10) => { try { if (navigator.userActivation?.hasBeenActive !== false) navigator.vibrate?.(p); } catch {} };
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// html`...` : 끼워 넣는 값은 자동으로 이스케이프. 마크업을 넣을 땐 raw()로 감싼다
// 서버에서 온 JSON이 마크업인 척하지 못하게, 우리 코드가 만든 Raw만 그대로 넣는다
class Raw { constructor(s) { this.__html = String(s ?? ''); } }
export const raw = s => new Raw(s?.__html ?? s);
const val = v => v == null || v === false ? '' : Array.isArray(v) ? v.map(val).join('') : v instanceof Raw ? v.__html : typeof v === 'object' ? '' : esc(v);
export const html = (s, ...v) => raw(s.reduce((o, x, i) => o + x + (i < v.length ? val(v[i]) : ''), ''));
export const set = (el, h) => { if (el) el.innerHTML = val(h); return el; };
export const node = h => { const t = document.createElement('template'); t.innerHTML = (h instanceof Raw ? h.__html : String(h)).trim(); return t.content.firstElementChild; };
export const rng = seed => { let a = seed * 2654435761 >>> 0 || 1; return () => { a ^= a << 13; a >>>= 0; a ^= a >>> 17; a ^= a << 5; a >>>= 0; return a / 4294967296; }; };
export const hashStr = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
export const won = n => Number(n || 0).toLocaleString('ko-KR') + '원';
export const pick = (a, r = Math.random) => a[Math.floor(r() * a.length)];

// 날짜 (모두 사용자의 현지 시각)
const DAY = ['일', '월', '화', '수', '목', '금', '토'], p2 = n => String(n).padStart(2, '0');
const mid = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
export const dayDiff = d => Math.round((mid(d) - mid(Date.now())) / 864e5);
export const fmt = {
  date: d => { d = new Date(d); return `${d.getMonth() + 1}월 ${d.getDate()}일 (${DAY[d.getDay()]})`; },
  short: d => { d = new Date(d); return `${d.getMonth() + 1}.${p2(d.getDate())} ${DAY[d.getDay()]}`; },
  time: d => { d = new Date(d); const h = d.getHours(), m = d.getMinutes(); return `${h < 12 ? '오전' : '오후'} ${h % 12 || 12}${m ? ':' + p2(m) : '시'}`; },
  clock: d => { d = new Date(d); const h = d.getHours(); return `${h < 12 ? '오전' : '오후'} ${h % 12 || 12}:${p2(d.getMinutes())}`; },
  hm: d => { d = new Date(d); return `${p2(d.getHours())}:${p2(d.getMinutes())}`; },
  dow: d => DAY[new Date(d).getDay()],
  near: d => { const n = dayDiff(d); return n === 0 ? '오늘' : n === 1 ? '내일' : n === 2 ? '모레' : fmt.date(d); },
  stamp: d => { d = new Date(d); return `'${p2(d.getFullYear() % 100)} ${p2(d.getMonth() + 1)} ${p2(d.getDate())}`; },
  input: d => { d = new Date(d); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}T${p2(d.getHours())}:${p2(d.getMinutes())}`; },
  ago: d => { const s = (Date.now() - new Date(d)) / 1000; return s < 60 ? '방금' : s < 3600 ? `${s / 60 | 0}분 전` : s < 86400 ? `${s / 3600 | 0}시간 전` : fmt.short(d); },
};
export const dday = e => { const s = new Date(e.starts_at), n = dayDiff(s), end = e.ends_at ? new Date(e.ends_at) : new Date(+s + 6 * 36e5); return Date.now() > end ? '끝' : Date.now() >= s ? '진행 중' : n === 0 ? 'D-DAY' : `D-${n}`; };
export const until = e => { const s = new Date(e.starts_at) - Date.now(); return s > 0 && s < 36e5 ? `${Math.ceil(s / 6e4)}분 뒤` : s > 0 && s < 864e5 ? `${Math.floor(s / 36e5)}시간 뒤` : dday(e); };
export const left = ms => { ms = Math.max(0, ms); const s = ms / 1000 | 0, d = s / 86400 | 0; return (d ? `${d}일 ` : '') + `${p2(s / 3600 % 24 | 0)}:${p2(s / 60 % 60 | 0)}:${p2(s % 60)}`; };
export const pad2 = p2;
// 추억이 열리는 때: 끝나는 시간, 없으면 시작하고 3시간 뒤
export const opensAt = e => e.status === 'completed' ? Math.min(Date.now(), +new Date(e.ends_at || +new Date(e.starts_at) + 3 * 36e5)) : +new Date(e.ends_at || +new Date(e.starts_at) + 3 * 36e5);

// 위에 뜬 화면들 (봉투, 꾸미기, 오리기, 티켓, 시트). 폰에서 뒤로가기를 누르면 맨 위 것만 닫고, 다른 화면으로 넘어가면 전부 치운다
const OV = [], shown = ([el]) => el.isConnected && el.classList.contains('on') && !el.matches('.bye,.done');
export const over = (el, close, kill = close) => { OV.push([el, close, kill]); };
export function popOver(all) { let n = 0; while (OV.length) { const o = OV[OV.length - 1]; if (!shown(o)) { OV.pop(); continue; } if (!all) { o[1](); return true; } OV.pop(); n++; o[2](); } return n > 0; }

// 토스트 / 바텀시트
let tt; export function toast(msg, icon) {
  let el = $('#toast'); if (!el) { el = document.createElement('div'); el.id = 'toast'; el.setAttribute('role', 'status'); document.body.append(el); }
  el.innerHTML = (icon ? `<img src="${esc(/^(https:|data:image)/.test(icon) ? icon : `art/av/${icon.split('~')[0]}.webp`)}" alt="">` : '') + `<span>${esc(msg)}</span>`; el.className = 'on'; clearTimeout(tt); tt = setTimeout(() => el.className = '', 2600);
}
// 아이폰 사파리(iOS 26)는 화면 맨 위와 맨 아래에 붙은 얇은 띠의 색으로 시계 자리와 주소창 자리를 칠한다. 창을 열면 위는 어두워진 바탕색, 아래는 창 색으로 맞춰서 화면 끝까지 이어져 보이게 한다
const edges = () => { const c = (getComputedStyle(document.body).backgroundColor.match(/[\d.]+/g) || [255, 255, 255]).slice(0, 3).map(v => Math.round(v * .68)); return html`<i class="s-ed t" data-x style="background:rgb(${c.join()})"></i><i class="s-ed b"></i>`; };
let openSheet = null;
export function closeSheet() { openSheet?.close(); }
export function sheet({ title, body, cls = '', onClose }) {
  closeSheet();
  const el = node(html`<div class="sheet-wrap ${cls}"><div class="sheet-dim" data-x></div><section class="sheet" role="dialog" aria-modal="true" aria-label="${title || '메뉴'}"><div class="sheet-grab" data-x><i></i></div>${title ? html`<header><h2>${title}</h2><button class="ib" data-x aria-label="닫기">${raw(I.x)}</button></header>` : ''}<div class="sheet-body"></div></section>${edges()}</div>`);
  const box = $('.sheet', el), bodyEl = $('.sheet-body', el); if (body) set(bodyEl, body); document.body.append(el); const back = document.activeElement;
  const api = { el, body: bodyEl, close() { if (openSheet !== api) return; openSheet = null; el.classList.remove('on'); setTimeout(() => el.remove(), 320); back?.focus?.({ preventScroll: true }); onClose?.(); } };
  openSheet = api; over(el, api.close); requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('on')));
  el.addEventListener('click', e => e.target.closest('[data-x]') && api.close());
  let y0 = null, dy = 0; const grab = $('.sheet-grab', el);
  grab.addEventListener('pointerdown', e => { y0 = e.clientY; grab.setPointerCapture(e.pointerId); box.style.transition = 'none'; });
  grab.addEventListener('pointermove', e => { if (y0 == null) return; dy = Math.max(0, e.clientY - y0); box.style.transform = `translateY(${dy}px)`; });
  const up = () => { if (y0 == null) return; y0 = null; box.style.transition = box.style.transform = ''; if (dy > 90) api.close(); dy = 0; };
  grab.addEventListener('pointerup', up); grab.addEventListener('pointercancel', up);
  return api;
}
addEventListener('keydown', e => e.key === 'Escape' && closeSheet());

// 아이콘 (24px, 선 굵기 2)
export const svg = d => `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const I = {
  heart: svg('<path d="M12 20.200c-4.600-3.200-8.700-6.700-8.700-11 0-2.700 2-4.700 4.500-4.700 1.800 0 3.300 1 4.200 2.600.9-1.600 2.400-2.600 4.200-2.600 2.500 0 4.500 2 4.500 4.700 0 4.300-4.100 7.800-8.700 11z"/>'), chat: svg('<path d="M12 4.200c5 0 9 3.300 9 7.500s-4 7.500-9 7.500c-1.100 0-2.200-.2-3.200-.5-1.100.9-2.600 1.500-4.300 1.600.8-.9 1.300-1.900 1.400-3C4.100 15.900 3 13.900 3 11.700c0-4.200 4-7.500 9-7.500z"/>'), clock: svg('<circle cx="12" cy="12" r="8.500"/><path d="M12 7.500V12l3 2"/>'),
  undo: svg('<path d="M8 5L3.500 9.500 8 14"/><path d="M4 9.500h10a6 6 0 010 12h-3"/>'), redo: svg('<path d="M16 5l4.500 4.500L16 14"/><path d="M20 9.500H10a6 6 0 000 12h3"/>'), text: svg('<path d="M5 7V5h14v2M12 5v14M9 19h6"/>'), pencil: svg('<path d="M3 17c3-6 5-9 7-8s-3 6-1 7 4-6 6-5-1 4 1 5 3-1 5-3"/>'), cut: svg('<circle cx="6" cy="7" r="2.500"/><circle cx="6" cy="17" r="2.500"/><path d="M8.200 8.300L20 16M8.200 15.700L20 8"/>'), bg: svg('<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 12L12 4M4 20L20 4M12 20l8-8"/>'), grid: svg('<rect x="4" y="4" width="7" height="10" rx="1.500"/><rect x="13" y="4" width="7" height="6" rx="1.500"/><rect x="4" y="16" width="7" height="4" rx="1.500"/><rect x="13" y="12" width="7" height="8" rx="1.500"/>'),
  flip: svg('<path d="M12 3v18" stroke-dasharray="2.500 3"/><path d="M9 7L3 17h6zM15 7l6 10h-6z"/>'), dup: svg('<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V4H4v12h4"/>'), layer: svg('<path d="M12 4l8.500 4.500L12 13 3.500 8.500z"/><path d="M3.500 13L12 17.500 20.500 13"/>'), trash: svg('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/>'), drop: svg('<path d="M12 3.500s6.500 6.500 6.500 11a6.500 6.500 0 01-13 0c0-4.500 6.500-11 6.500-11z"/>'), frame: svg('<rect x="3.500" y="3.500" width="17" height="17" rx="2"/><rect x="7.500" y="7.500" width="9" height="9"/>'), shape: svg('<path d="M12 20S4 15.500 4 9.800A4.300 4.300 0 0112 7.500a4.300 4.300 0 018 2.300C20 15.500 12 20 12 20z"/>'), crop: svg('<path d="M7 2.500V17h14.500M2.500 7H17v14.500"/>'), size: svg('<path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7"/>'), align: svg('<path d="M4 6h16M7 11h10M4 16h16M8 21h8" transform="translate(0 -1.500)"/>'), font: svg('<path d="M3.500 18L9 5l5.500 13M5.500 13.500h7"/><path d="M20.500 11v7M20.500 14.500a2.700 3.300 0 10-5.400 0 2.700 3.300 0 005.400 0z"/>'), pin2: svg('<circle cx="12" cy="12" r="9"/><path d="M10 20.500L12.500 9"/><path d="M8.300 13.200c-1.600-3 .3-6.200 4-6.200 3.400 0 5 2.700 4 5.500-.900 2.700-4 3.300-5 1.300"/>'), find: svg('<circle cx="10.700" cy="10.700" r="6.700"/><path d="M15.700 15.700l4.800 4.800"/>'), ball: svg('<path d="M12 3a7 8 0 017 8c0 4-3 7-7 7s-7-3-7-7a7 8 0 017-8zM10.500 18l-1 3h5l-1-3"/>'), eye: svg('<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="3"/>'),
  x: svg('<path d="M6 6l12 12M18 6L6 18"/>'), back: svg('<path d="M15 5l-7 7 7 7"/>'), down: svg('<path d="M5 9l7 7 7-7"/>'), up: svg('<path d="M5 15l7-7 7 7"/>'), fwd: svg('<path d="M9 5l7 7-7 7"/>'), div: svg('<path d="M5 12h14M12 6h.01M12 18h.01" stroke-width="3"/>'), more: svg('<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3"/>'),
  share: svg('<path d="M12 15V3.5M8 7l4-4 4 4M6 11H5v9h14v-9h-1"/>'), queue: svg('<path d="M4 6h11M4 11h11M4 16h7"/><path d="M18 9v8.5"/><circle cx="16" cy="18" r="2"/>'), lyric: svg('<path d="M4 5h16v11h-9l-4.500 3.500V16H4z"/><path d="M8.500 9v2.500M12 9v2.500"/>'),
  bell: svg('<path d="M6 10a6 6 0 0112 0c0 5 2 6 2 6H4s2-1 2-6zM10 20h4"/>'), plus: svg('<path d="M12 5v14M5 12h14"/>'), home: svg('<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>'), lib: svg('<path d="M4 5v14M9 5v14"/><path d="M13.500 5.500l3.900-1 3.700 14-3.900 1z"/>'),
  lock: svg('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>'), open: svg('<circle cx="12" cy="12" r="2"/><path d="M8 16a5.500 5.500 0 010-8M16 8a5.500 5.500 0 010 8M5 19a10 10 0 010-14M19 5a10 10 0 010 14"/>'),
  pin: svg('<path d="M12 21s7-6 7-11.500A7 7 0 005 9.500C5 15 12 21 12 21z"/><circle cx="12" cy="9.500" r="2.300"/>'), cal: svg('<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>'), men: svg('<circle cx="9" cy="8" r="3.300"/><path d="M3 20c0-3.500 2.500-6 6-6s6 2.500 6 6M16 5a3.300 3.300 0 010 6M17.500 14.300c2.200.7 3.500 2.900 3.500 5.700"/>'),
  won: svg('<path d="M4 6l4 12 4-12 4 12 4-12M3 11h18"/>'), check: svg('<path d="M5 12.500l4.500 4.500L19 7.500"/>'), crown: svg('<path d="M4 17l-1-9 5 4 4-7 4 7 5-4-1 9z"/>'), edit: svg('<path d="M4 20l1-4L16.500 4.500l3 3L8 19z"/>'), img: svg('<rect x="3.500" y="4.500" width="17" height="15" rx="3.200"/><path d="M4 16.500l4.400-4a1.300 1.300 0 011.800 0l3 2.800 1.700-1.500a1.300 1.300 0 011.700 0l3.600 3.300"/><circle cx="15.300" cy="9" r="1.200"/>'),
  brush: svg('<path d="M14 4l6 6-7 6-5-5zM8 11c-3 1-2 5-5 7 3 2 9 1 10-2"/>'), wand: svg('<path d="M4 20L15 9M17.500 3v4M15.500 5h4M20 11v3M18.500 12.500h3M9 4v3M7.500 5.500h3"/>'), ticket: svg('<path d="M4 7h16v3.500a1.700 1.700 0 000 3V17H4v-3.500a1.700 1.700 0 000-3z"/><path d="M14 8v1.500M14 11.500v1M14 15v1.500"/>'), sticker: svg('<path d="M4 12a8 8 0 018-8h.5L20 11.500v.5a8 8 0 01-16 0z"/><path d="M12.500 4c0 5 2.500 7.500 7.500 7.500"/>'),
  gear: svg('<path d="M10.35 5.14L10.65 2.75A9.35 9.35 0 0113.35 2.75L13.65 5.14A7.05 7.05 0 0115.68 5.99L17.58 4.5A9.35 9.35 0 0119.5 6.42L18.01 8.32A7.05 7.05 0 0118.86 10.35L21.25 10.65A9.35 9.35 0 0121.25 13.35L18.86 13.65A7.05 7.05 0 0118.01 15.68L19.5 17.58A9.35 9.35 0 0117.58 19.5L15.68 18.01A7.05 7.05 0 0113.65 18.86L13.35 21.25A9.35 9.35 0 0110.65 21.25L10.35 18.86A7.05 7.05 0 018.32 18.01L6.42 19.5A9.35 9.35 0 014.5 17.58L5.99 15.68A7.05 7.05 0 015.14 13.65L2.75 13.35A9.35 9.35 0 012.75 10.65L5.14 10.35A7.05 7.05 0 015.99 8.32L4.5 6.42A9.35 9.35 0 016.42 4.5L8.32 5.99A7.05 7.05 0 0110.35 5.14z"/><circle cx="12" cy="12" r="2.900"/>'), cam: svg('<rect x="3" y="7" width="18" height="13" rx="3"/><path d="M8 7l1.500-3h5L16 7"/><circle cx="12" cy="13.500" r="3.500"/>'), shield: svg('<path d="M12 3l7 3v5.500c0 4.500-3 8-7 9.500-4-1.500-7-5-7-9.500V6z"/><path d="M9 12l2 2 4-4"/>'),
  copy: svg('<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V4H4v12h4"/>'), link: svg('<path d="M10 14l4-4M8.500 12L6 14.500a3.500 3.500 0 005 5L13.500 17M15.500 12L18 9.500a3.500 3.500 0 00-5-5L10.500 7"/>'), swap: svg('<path d="M4 8h13l-3-3M20 16H7l3 3"/>'), send: svg('<path d="M4 12l16-8-6 16-2.500-6.500z"/>'), play: '<svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true"><path d="M7 4.500v15l13-7.500z"/></svg>',
  aim: svg('<circle cx="12" cy="12" r="6.500"/><path d="M12 2.500v4M12 17.500v4M2.500 12h4M17.500 12h4"/>'),
  angle: svg('<path d="M19 19H5L14.500 5.500"/><path d="M10.500 11.200a8 8 0 013 7.800"/>'), flag: svg('<path d="M6 21V4h11l-2 4 2 4H6"/>'), minus: svg('<path d="M5 12h14"/>'), qr: svg('<rect x="4" y="4" width="6" height="6"/><rect x="14" y="4" width="6" height="6"/><rect x="4" y="14" width="6" height="6"/><path d="M14 14h2v2M20 14v.01M20 18v2h-4M14 20v-.01"/>'), chart: svg('<path d="M5 20v-6M12 20V4M19 20v-9"/>'),
};
// 아래 탭에 쓰는 속이 찬 그림
const fil = d => `<svg viewBox="0 0 24 24" width="25" height="25" fill="currentColor" aria-hidden="true">${d}</svg>`;
export const TI = {
  home: fil('<path d="M10.700 3.400a2 2 0 012.600 0l7 5.900c.5.400.7 1 .7 1.600v7.600a2.500 2.500 0 01-2.500 2.500h-3a1 1 0 01-1-1v-4.500a1 1 0 00-1-1h-3a1 1 0 00-1 1V20a1 1 0 01-1 1h-3A2.500 2.500 0 013 18.500v-7.600c0-.6.200-1.200.7-1.600z"/>'),
  find: '<svg viewBox="0 0 24 24" width="25" height="25" fill="none" stroke="currentColor" stroke-width="2.400" stroke-linecap="round" aria-hidden="true"><circle cx="10.600" cy="10.600" r="6.400"/><path d="M15.500 15.500l5 5"/></svg>',
  won: fil('<path fill-rule="evenodd" d="M12 2.800a9.200 9.200 0 100 18.400 9.200 9.200 0 000-18.400zm0 3.900a1.400 1.400 0 110 2.800 1.400 1.400 0 010-2.800zM8 11h8a1 1 0 010 2H8a1 1 0 010-2zm4 3.500a1.400 1.400 0 110 2.800 1.400 1.400 0 010-2.800z"/>'),
  img: fil('<path fill-rule="evenodd" d="M6.200 4h11.600A3.200 3.200 0 0121 7.200v9.600a3.200 3.200 0 01-3.200 3.200H6.200A3.200 3.200 0 013 16.800V7.200A3.200 3.200 0 016.200 4zm9.100 3.600a1.700 1.700 0 100 3.400 1.700 1.700 0 000-3.400zM5 16.700c0 .7.600 1.300 1.300 1.300h11.400c.700 0 1.300-.600 1.300-1.300v-.300l-2.600-2.300a1.100 1.100 0 00-1.400 0l-1.700 1.400-3.400-3.200a1.200 1.200 0 00-1.600 0L5 15.200z"/>'),
  ticket: fil('<path fill-rule="evenodd" d="M4.800 6h14.400A1.800 1.800 0 0121 7.800v1.900a2.500 2.500 0 000 4.600v1.900a1.800 1.800 0 01-1.800 1.800H4.800A1.800 1.800 0 013 16.200v-1.900a2.500 2.500 0 000-4.600V7.800A1.800 1.800 0 014.800 6zm9.700 1.900a.8.8 0 00-.8.8v.6a.8.8 0 001.600 0v-.6a.8.8 0 00-.8-.8zm0 3a.8.8 0 00-.8.8v.6a.8.8 0 001.600 0v-.6a.8.8 0 00-.8-.8zm0 3a.8.8 0 00-.8.800v.600a.8.800 0 001.600 0v-.600a.8.800 0 00-.8-.800z"/>'),
  cal: fil('<path fill-rule="evenodd" d="M8 2.600a1.100 1.100 0 011.100 1.100V4.600h5.800v-.900a1.100 1.100 0 012.200 0v.900h.700A3.200 3.200 0 0121 7.800v10a3.200 3.200 0 01-3.200 3.200H6.200A3.200 3.200 0 013 17.800v-10a3.200 3.200 0 013.200-3.200h.700v-.900A1.100 1.100 0 018 2.600zM5 10.300v7.400c0 .700.600 1.300 1.300 1.300h11.400c.700 0 1.300-.600 1.300-1.300v-7.400zm10.800 2.100a1 1 0 010 1.400l-3.800 3.900a1 1 0 01-1.400 0l-2-2a1 1 0 011.400-1.400l1.300 1.300 3.100-3.200a1 1 0 011.400 0z"/>'),
};
// 날짜와 시간을 따로 고르는 단추 두 개. 글자는 우리가 쓰고, 누르면 휴대폰 달력이 뜬다
export const dtHtml = (k, v, label = '') => { const s = v ? fmt.input(v) : ''; return html`<span class="dts" data-dt="${k}" data-v="${s}"><label class="dtb"><span>${v ? fmt.date(v) : '날짜'}</span><input type="date" value="${s.slice(0, 10)}" aria-label="${label} 날짜"></label><label class="dtb"><span>${v ? fmt.clock(v) : '시간'}</span><input type="time" value="${s.slice(11)}" aria-label="${label} 시간"></label></span>`; };
export const dtSet = (w, v) => { if (!w) return; const s = fmt.input(v), [d, t] = $$('input', w), [a, b] = $$('span', w); w.dataset.v = s; d.value = s.slice(0, 10); t.value = s.slice(11); a.textContent = fmt.date(v); b.textContent = fmt.clock(v); };
// 둘 중 하나가 바뀌면 합쳐서 알려준다. 지우면 원래 값으로 되돌린다
export function dtBind(root, on) {
  root.addEventListener('change', e => { const w = e.target.closest?.('[data-dt]'); if (!w) return; const [d, t] = $$('input', w); if (!d.value || !t.value) { const o = w.dataset.v; if (o) { [d.value, t.value] = o.split('T'); } return; } w.dataset.v = `${d.value}T${t.value}`; const v = new Date(`${d.value}T${t.value}`); $$('span', w)[0].textContent = fmt.date(v); $$('span', w)[1].textContent = fmt.clock(v); on(w.dataset.dt, v.toISOString(), w); });
  root.addEventListener('click', e => { const i = e.target.closest?.('.dtb')?.querySelector('input'); if (i && matchMedia('(hover:hover)').matches) try { i.showPicker?.(); } catch {} });
}
