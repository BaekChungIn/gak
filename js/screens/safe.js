// 안심 링크: 가족이나 친구가 받아 보는 화면 (로그인 필요 없음, 12시간 뒤 사라짐)
import { $, set, html, raw, I, fmt } from '../util.js';
import { store } from '../store/index.js';
import { go } from '../main.js';
import { av, spr, logo } from '../ui.js';
export const load = r => store.safe(r.token);
export function mount(el, r, d) {
  let t; const draw = d => { if (!d) { set(el, html`<div class="empty" style="padding-top:26vh"><img src="art/av/taxi.webp" alt=""><h3>끝난 안심 링크예요</h3><p>12시간이 지나면 자동으로 사라져요.</p></div>`); return; } const ok = d.status === 'arrived';
    set(el, html`<div class="safe ${ok ? 'ok' : ''}"><header class="top"><button class="grow" id="hm" aria-label="GAK 홈">${logo()}</button></header><div class="road" aria-hidden="true">${spr('taxi', 250)}</div><section class="pad"><h1>${ok ? `${d.name}님, 잘 도착했어요` : `${d.name}님이 택시로 이동 중이에요`}</h1><dl class="kv" style="margin-top:20px"><dt>경로</dt><dd>${d.from} → ${d.to || '집'}</dd><dt>차량번호</dt><dd>${d.car || '적지 않았어요'}</dd><dt>출발</dt><dd>${fmt.time(d.departed_at)}</dd>${ok ? html`<dt>도착</dt><dd>${fmt.time(d.arrived_at)}</dd>` : ''}<dt>같이 탄 사람</dt><dd>${d.riders}명</dd></dl><p class="sub" style="margin-top:20px;font-size:15px">${ok ? '이 링크는 곧 사라져요.' : '도착을 누르면 여기서 바로 바뀌어요. 연락이 안 되고 걱정되면 112에 신고하세요.'}</p></section></div>`); $('#hm', el).onclick = () => go('/'); };
  draw(d); if (d && d.status !== 'arrived') t = setInterval(async () => { const n = await store.safe(r.token).catch(() => null); if (n && n.status !== d.status) { d = n; draw(n); } }, 15000); return () => clearInterval(t);
}
