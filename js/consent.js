// 동의 받기: 위치와 사진·영상은 처음 쓸 때 한 번, 무엇을 왜 쓰는지 알려 주고 묻는다. 언제 동의했는지 서버에 남고 설정에서 언제든 거둘 수 있다
import { $, html, sheet, toast } from './util.js';
import { store, why } from './store/index.js';
export const VER = '2026-12-31';
const TX = {
  media: ['올리기 전에 한 번만', [['내가 고른 사람만 봐요', '모임에 올린 것은 같이 간 사람만 봐요. 연인과 친구에게는 내가 켰을 때만 보여요'], ['언제든 지울 수 있어요', '설정에서 동의를 거두면 올린 사진과 영상이 모두 지워져요'], ['사진 속 위치 정보는 빼고 올려요', '찍은 곳과 기기 정보는 파일에서 지운 다음 올려요']], '사진과 영상 저장에 동의', '안 올릴래요'],
  loc: ['위치를 써도 될까요?', [['누를 때만 써요', '위치 스티커, 날씨, 지도를 붙일 때 그 순간의 위치만 물어봐요'], ['내 위치를 따로 모으지 않아요', '붙인 스티커에 적힌 것만 남아요. 지도는 동네까지만 보이게 할 수 있어요'], ['언제든 끌 수 있어요', '설정의 개인정보 보호에서 거둘 수 있어요']], '위치 이용에 동의', '안 쓸래요'],
};
export const agreed = k => !!store.me()?.agree?.[k];
export function need(k) {
  if (agreed(k)) return Promise.resolve(true); const [t, L, y, n] = TX[k];
  return new Promise(ok => { let v = false; const s = sheet({ title: t, cls: 'over', onClose: () => ok(v), body: html`<ul class="wask">${L.map(([a, b]) => html`<li><strong>${a}</strong><small>${b}</small></li>`)}</ul><button class="btn" id="y">${y}</button><button class="btn line" data-x style="margin-top:8px">${n}</button>` });
    $('#y', s.body).onclick = async e => { const b = e.currentTarget; b.disabled = true; try { await store.agree({ [k]: true }); v = true; s.close(); } catch (x) { b.disabled = false; toast(why(x)); } }; });
}
// 지금 위치 한 번. 3분 안에는 다시 묻지 않는다
let at = null; export async function whereAmI() {
  if (at && Date.now() - at.t < 18e4) return at; if (!navigator.geolocation) { toast('이 브라우저는 위치를 못 써요'); return null; } if (!await need('loc')) return null;
  return new Promise(ok => navigator.geolocation.getCurrentPosition(p => { at = { a: p.coords.latitude, o: p.coords.longitude, t: Date.now() }; ok(at); }, e => { toast(e.code === 1 ? '휴대폰 설정에서 위치를 허용해 주세요' : '위치 신호가 약해요. 잠시 뒤 다시 해주세요'); ok(null); }, { enableHighAccuracy: true, maximumAge: 6e4, timeout: 15000 }));
}
