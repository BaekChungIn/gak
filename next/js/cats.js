// 모임 종류: 여는 사람이 고르고, 나중에 추억을 종류별로 꺼내 본다. 목록에 없으면 직접 적는다
import { $, $$, html, sheet, buzz, raw, I } from './util.js';
export const CATS = [['가족', 'house'], ['친구', 'gamza'], ['연인', 'heart'], ['직장', 'laptop'], ['학교', 'book'], ['동호회', 'ball'], ['새로운 사람', 'pigeon']];
export const catIcon = c => CATS.find(k => k[0] === c)?.[1] || 'star';
// 종류 고르기 창. 고르면 그 말을, 닫으면 undefined 를 돌려준다
export const pickCat = (now, title = '어떤 모임이에요?') => new Promise(done => {
  const mine = now && !CATS.some(c => c[0] === now) ? now : ''; let v; const s = sheet({ title, onClose: () => done(v), body: html`<div class="ctg">${CATS.map(([n, i]) => html`<button data-c="${n}" aria-pressed="${n === now}"><img src="art/i/${i}.webp" alt=""><span>${n}</span></button>`)}</div><form class="sendbar" style="margin-top:14px"><input class="in" maxlength="12" placeholder="직접 적기 (독서모임)" value="${mine}" aria-label="모임 종류 직접 적기"><button class="btn sm" style="min-height:50px">정하기</button></form>` });
  s.body.onclick = q => { const b = q.target.closest('[data-c]'); if (b) { v = b.dataset.c; buzz(8); s.close(); } }; $('form', s.body).onsubmit = q => { q.preventDefault(); const t = $('input', s.body).value.replace(/\s+/g, ' ').trim(); if (t) { v = t; s.close(); } }; void $$; void raw; void I;
});
