// 달력: 한 달을 그리고, 날짜를 고른다. 내 약속, 같이 보기, 추억이 같이 쓴다
import { $, set, html, raw, I, sheet, pad2, buzz } from './util.js';
import { store } from './store/index.js';
import { kday } from './life.js';
const DAY = ['일', '월', '화', '수', '목', '금', '토'];
export const ymd = d => { d = new Date(d); return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; };
export const dateOf = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
export const monOf = k => { const d = typeof k === 'string' ? dateOf(k) : new Date(k); return d.getFullYear() * 12 + d.getMonth(); };
export const monName = m => { const y = Math.floor(m / 12); return `${y === new Date().getFullYear() ? '' : y + '년 '}${m % 12 + 1}월`; };
// cell(날짜 'YYYY-MM-DD', Date) → { cls, in: 안에 그릴 것, off: 못 누름, label }
export function monthGrid(m, cell) { const y = Math.floor(m / 12), k = m % 12, f = new Date(y, k, 1).getDay(), n = new Date(y, k + 1, 0).getDate(), t = ymd(Date.now()); return html`<div class="mcal">${DAY.map((d, i) => html`<small class="${i ? '' : 'sndy'}">${d}</small>`)}${Array.from({ length: f }, () => html`<span></span>`)}${Array.from({ length: n }, (_, i) => { const d = new Date(y, k, i + 1), key = ymd(d), c = cell(key, d) || {}; return html`<button class="mday ${key === t ? 'td' : ''} ${d.getDay() ? '' : 'sndy'} ${c.cls || ''}" data-d="${key}" ${c.off ? 'disabled' : ''} aria-label="${d.getMonth() + 1}월 ${i + 1}일 ${c.label || ''}">${c.in || ''}<b>${i + 1}</b></button>`; })}</div>`; }

// 날짜 고르기 시트. days: 올라온 컷들. 컷이 있는 날은 그날 첫 컷이 그림으로 보인다
export function pickDay({ at, from, to, days = [] } = {}) {
  return new Promise(ok => {
    let v = null, m = monOf(at), alive = true; const mk = {}, th = {}, lo = from ? monOf(from) : m - 240, hi = to ? monOf(to) : m + 24, s = sheet({ title: '언제로 갈까요?', cls: 'over', onClose: () => { alive = false; ok(v); }, body: html`<div class="mch"><button class="ib" data-m="-1" aria-label="전달">${raw(I.back)}</button><strong></strong><button class="ib" data-m="1" aria-label="다음 달">${raw(I.fwd)}</button></div><div class="mcb"></div>` });
    days.slice().sort((a, b) => (a.kind === 'text') - (b.kind === 'text') || new Date(a.slot) - new Date(b.slot)).forEach(q => { mk[kday(q.slot)] ||= q; });
    const draw = () => { $('.mch strong', s.body).textContent = monName(m); $('[data-m="-1"]', s.body).disabled = m <= lo; $('[data-m="1"]', s.body).disabled = m >= hi; set($('.mcb', s.body), monthGrid(m, k => { const q = mk[k]; return { off: from && k < from || to && k > to, cls: [k === at ? 'cur' : '', q ? 'has' : '', q && th[q.id] ? 'pic' : ''].join(' '), in: q ? th[q.id] ? html`<img src="${th[q.id]}" alt="">` : html`<i></i>` : '', label: q ? '일상 있음' : '' }; })); };
    draw(); store.dayUrls(Object.values(mk), 't').then(U => { if (alive) { Object.assign(th, U); draw(); } }).catch(() => {});
    s.body.onclick = q => { const b = q.target.closest('button'); if (!b) return; if (b.dataset.m) { m += +b.dataset.m; buzz(5); draw(); } if (b.dataset.d) { v = b.dataset.d; buzz(8); s.close(); } };
  });
}
