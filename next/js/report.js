// 신고: 어디서 열어도 같은 창
import { $, $$, html, sheet, toast } from './util.js';
import { store, why } from './store/index.js';
export function report(slug, { who = '이 호스트', target } = {}) {
  const s = sheet({ title: '어떤 문제가 있나요?', cls: 'over', body: html`<form><div class="chips" style="flex-wrap:wrap;margin:0;padding:0">${[['scam', '돈 관련 사기'], ['harassment', '불쾌한 행동'], ['fake', '거짓 모임'], ['noshow_dispute', '억울한 노쇼 처리'], ['etc', '기타']].map(([k, n], i) => html`<button type="button" class="chip" data-w="${k}" aria-pressed="${!i}">${n}</button>`)}</div><textarea class="in" style="margin-top:12px" maxlength="480" placeholder="무슨 일이 있었는지 알려주세요" aria-label="내용"></textarea><button class="btn" style="margin-top:14px">신고 보내기</button><p class="sub" style="font-size:14px;margin-top:10px">지금 위험하다면 먼저 112에 신고하세요.</p></form>` }); let w = 'scam';
  s.body.onclick = q => { const b = q.target.closest('[data-w]'); if (b) { w = b.dataset.w; $$('[data-w]', s.body).forEach(k => k.setAttribute('aria-pressed', k === b)); } };
  $('form', s.body).onsubmit = q => { q.preventDefault(); const t = $('textarea', s.body).value; s.close(); store.report(slug, w, `${who}: ${t}`.slice(0, 500), target, false).then(() => toast('신고를 접수했어요. 확인할게요')).catch(x => toast(why(x))); };
}
