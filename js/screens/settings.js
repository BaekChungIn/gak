// 설정: 프로필과 캐릭터, 친구(코드와 QR), 개인정보 보호, 계정, 문의하기
import { $, $$, set, html, raw, I, svg, fmt, toast, buzz, sheet } from '../util.js';
import { store, why, isDemo } from '../store/index.js';
import { go, back, dock, urlOf } from '../main.js';
import { av } from '../ui.js';
import { login, newPassword, signed } from '../auth.js';
import { openProfile } from '../profile.js';
import { makeChar } from '../charmake.js';
import { headUrl, oldChar } from '../char.js';
import { need } from '../consent.js';
import { drawQr } from '../art/codes.js';
import { copy } from '../share.js';
import { viewOf } from '../deck.js';
import { CFG } from '../../config.js';
const IC = { pals: raw('<svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true"><circle cx="8.600" cy="8.300" r="3.500"/><path d="M2.400 18.300c0-3.500 2.700-5.700 6.200-5.700s6.200 2.200 6.200 5.700c0 .8-.6 1.400-1.400 1.400H3.800c-.8 0-1.400-.6-1.400-1.400z"/><path d="M14.900 5.200a3.200 3.200 0 110 6.200 5 5 0 000-6.200zM16.700 19.700c.3-.4.4-.9.4-1.400 0-2.300-.9-4.200-2.400-5.500 3.700-.500 6.900 1.500 6.900 5.100 0 1-.8 1.800-1.800 1.800z"/></svg>'), walk: svg('<circle cx="13" cy="4.500" r="2"/><path d="M9 21l2.500-6L9 12l2-5 4 2 2.500 2M11.500 15l3.500 2v4M11 7L7.500 9 7 12"/>'), key: svg('<circle cx="8" cy="15" r="4"/><path d="M11 12l8-8M16 7l3 3M13.500 9.500l2 2"/>'), doc: svg('<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>'), new: svg('<path d="M4 12a8 8 0 0114-5.300L20 9M20 4v5h-5M20 12a8 8 0 01-14 5.300L4 15M4 20v-5h5"/>'), out: svg('<path d="M14 4h5v16h-5M4 12h11M11 8l4 4-4 4"/>') };
const row = (k, ic, col, t, { sub, val, n, tag = 'button', href, red } = {}) => html`<${raw(tag)} class="srow ${red ? 'red' : ''}" ${href ? html`href="${href}" target="_blank" rel="noopener"` : html`data-k="${k}"`}>${ic ? html`<i class="sti" style="--k:${col}">${raw(ic)}</i>` : ''}<span class="grow"><strong>${t}</strong>${sub ? html`<small>${sub}</small>` : ''}</span>${val ? html`<span class="val cut">${val}</span>` : ''}${n ? html`<span class="cnt2">${n}</span>` : ''}${red ? '' : raw(I.fwd)}</${raw(tag)}>`;
const sw = (k, on, t, sub) => html`<div class="srow"><span class="grow"><strong>${t}</strong>${sub ? html`<small>${sub}</small>` : ''}</span><button class="sw" role="switch" aria-checked="${!!on}" data-sw="${k}" aria-label="${t}"></button></div>`;
const top = (t, sub) => html`<header class="nv"><button class="gb1" id="bk" aria-label="뒤로">${raw(I.back)}</button></header><h1 class="pad lt">${t}</h1>${sub ? html`<p class="pad sub" style="font-size:15px;margin-top:5px">${sub}</p>` : ''}`;
const sure = (title, text, yes, { red = true, word } = {}) => new Promise(ok => { let v = false; const s = sheet({ title, onClose: () => ok(v), body: html`<div class="sub" style="white-space:pre-line;margin-bottom:18px">${text}</div>${word ? html`<input class="in" id="wd" placeholder="${word}" aria-label="확인하는 말" autocomplete="off" style="margin-bottom:10px">` : ''}<button class="btn" id="y" style="${red ? 'background:var(--bad);color:#fff' : ''}" ${word ? 'disabled' : ''}>${yes}</button><button class="btn line" data-x style="margin-top:8px">그만둘게요</button>` }); if (word) $('#wd', s.body).oninput = q => $('#y', s.body).disabled = q.target.value.trim() !== word; $('#y', s.body).onclick = () => { v = true; s.close(); }; });
const day = t => { const d = new Date(t); return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일`; }, HOW = { google: '구글', kakao: '카카오', email: '메일과 비밀번호' };
export const load = async r => { const m = store.me(), real = m && !m.guest; try { if (r.tab === 'friends') return real ? await store.friends() : null; if (r.tab === 'ask') return await store.asks(); if (r.tab === 'safe') return m ? await store.blocks() : []; if (!r.tab) { if (!real) return {}; return { got: (await store.friends()).got.length }; } } catch (e) { console.warn(e); } return null; };
export function mount(el, r, D) { el.className = 'setp'; const f = { friends, safe, account, ask }[r.tab] || main; const off = f(el, D, r); return () => { el.onclick = null; off?.(); }; }
const again = p => go(p, { replace: true });

function main(el, D) {
  const me = store.me(), real = me && !me.guest;
  set(el, html`${top('설정')}
  <section>${real ? html`<div class="stbx"><button class="stm" data-k="me">${av(me.avatar)}<span class="grow"><strong class="cut">${me.nickname}</strong><small class="cut">${me.email || '프로필 바꾸기'}</small></span>${raw(I.fwd)}</button></div>` : html`<div class="stj">${me ? av(me.avatar) : ''}<h2>${me ? me.nickname === '각쟁이' ? '비회원으로 쓰는 중' : `${me.nickname}, 비회원으로 쓰는 중` : 'GAK에 가입할까요?'}</h2><p class="sub">가입하면 친구에게 초대장을 바로 보내고, 추억과 캐릭터가 다른 휴대폰에서도 이어져요.</p><button class="btn" data-k="in">가입하거나 로그인</button>${me ? html`<button class="btn line" data-k="me" style="margin-top:8px">이름과 그림 바꾸기</button>` : ''}</div>`}</section>
  <section><div class="stc2"><div class="cp"><img src="${me?.char || 'art/i/gamza.webp'}" alt=""></div><div class="ct"><strong>${me?.char ? '내 캐릭터' : '나만의 캐릭터'}</strong><p>${oldChar(me?.char) ? '이제 얼굴이 사진 그대로 나와요. 다시 만들어 보세요' : me?.char ? '지도와 모임 영상에 나와요' : '사진 한 장으로 만들어요'}</p><button class="btn sm" data-k="char">${me?.char ? '바꾸기' : '만들기'}</button></div></div>${me?.char ? html`<div class="stbx" style="margin-top:10px">${sw('char_on', me.char_on, '캐릭터 사용하기', '지도에서 서로의 위치를 볼 때 이 모습으로 나와요')}</div>` : ''}</section>
  ${real ? html`<section><div class="stbx">${row('/set/friends', IC.pals, '#0a84ff', '친구', { n: D?.got })}</div></section>` : ''}
  ${me ? html`<section><span class="lb">홈 카드가 보이는 방식</span><div class="stbx" style="padding:14px"><div class="pvs">${Object.keys(PV).map(k => html`<button data-v="${k}" aria-pressed="${k === viewOf()}"><svg viewBox="0 0 100 62" aria-hidden="true">${raw(PV[k])}</svg><span>${VN[k][0]}</span></button>`)}</div><p class="cap" id="vc" style="margin:12px 4px 2px">${VN[viewOf()][1]}</p></div></section>` : ''}
  <section><div class="stbx">${!isDemo() && CFG.vapidPublicKey ? row('push', I.bell, '#ff9500', '알림') : ''}${row('/set/safe', I.shield, '#0a84ff', '개인정보 보호')}${real ? row('/set/account', IC.key, '#8e8e93', '계정') : ''}</div></section>
  <section><div class="stbx">${row('/set/ask', I.chat, '#34c759', '문의하기')}${row('', IC.doc, '#5e5ce6', '이용약관', { tag: 'a', href: 'terms.html' })}${row('', I.lock, '#5e5ce6', '개인정보 처리방침', { tag: 'a', href: 'privacy.html' })}</div></section>
  ${real || isDemo() ? html`<section><div class="stbx">${real ? html`<button class="srow" data-k="out"><span class="grow">로그아웃</span></button>` : ''}${isDemo() ? html`<button class="srow" data-k="rs"><span class="grow">데모 처음부터 다시</span></button><claude-share hidden><button class="srow"><span class="grow">이 데모 공유하기</span></button></claude-share>` : ''}</div></section>` : ''}
  <p class="ftv">${isDemo() ? '지금은 데모예요. 나오는 사람과 모임은 모두 만든 예시고, 바꾼 내용은 이 기기에만 저장돼요.' : 'GAK는 정산 금액을 계산만 하고 돈을 보관하지 않아요.'}<br>지도 OpenStreetMap, OpenFreeMap, 카카오. 날씨 Open-Meteo, MET Norway</p>`);
  el.onclick = async q => {
    const v = q.target.closest('[data-v]')?.dataset.v; if (v) { buzz(8); const m = store.me(); m.prefs = { ...m.prefs, vg: v }; $$('[data-v]', el).forEach(b => b.setAttribute('aria-pressed', b.dataset.v === v)); $('#vc', el).textContent = VN[v][1]; return store.updateMe({ prefs: { vg: v } }).catch(x => toast(why(x))); }
    const s = q.target.closest('[data-sw]'), b = q.target.closest('[data-k]'), id = q.target.closest('button')?.id; if (id === 'bk') return back('/'); if (s) return flip(s, v => store.updateMe({ char_on: v }).then(() => toast(v ? '이제 지도에 내 캐릭터가 나와요' : '지도에 프로필 그림이 나와요', v ? headUrl(store.me().char) : undefined))); if (!b) return; const k = b.dataset.k;
    if (k[0] === '/') return go(k); if (k === 'me') return openProfile({ money: true, onDone: () => again('/set') }); if (k === 'in') return (await login()) && again('/set'); if (k === 'push') return push();
    if (k === 'char') return charSheet(() => again('/set')); if (k === 'out') { if (await sure('로그아웃할까요?', '다시 로그인하면 모두 그대로 있어요.', '로그아웃', { red: false })) { await store.logout(); toast('로그아웃했어요'); dock(); again('/set'); } } if (k === 'rs') { store.reset(); toast('처음 상태로 돌렸어요', 'gamza'); go('/', { replace: true }); }
  };
}
// 홈 카드 세 가지 방식 그림
const PV = { half: '<rect width="100" height="62" rx="13" fill="#d9ccff"/><path d="M50 0h37a13 13 0 0113 13v36a13 13 0 01-13 13H50z" fill="#8fd0ff"/><path d="M50 50q24-15 50-3v2a13 13 0 01-13 13H50z" fill="#8fd68a"/><circle cx="78" cy="17" r="7" fill="#fff6d0"/><circle cx="25" cy="24" r="10" fill="#fff"/><rect x="13" y="41" width="24" height="5" rx="2.500" fill="#3d2f66"/><rect x="17" y="50" width="16" height="3.600" rx="1.800" fill="#3d2f66" opacity=".45"/><path d="M50 0v62" stroke="#000" stroke-opacity=".22" stroke-width="1.600"/>',
  full: '<rect width="100" height="62" rx="13" fill="#8fd0ff"/><path d="M0 48q46-22 100-3v4a13 13 0 01-13 13H13A13 13 0 010 49z" fill="#8fd68a"/><circle cx="80" cy="16" r="8" fill="#fff6d0"/><rect x="7" y="43" width="32" height="13" rx="6.500" fill="#1c1c22" opacity=".62"/><circle cx="13.500" cy="49.500" r="4.500" fill="#fff"/><rect x="21" y="47.500" width="13" height="4" rx="2" fill="#fff"/>',
  flip: '<clipPath id="pvf"><rect width="100" height="62" rx="13"/></clipPath><g clip-path="url(#pvf)"><rect width="100" height="62" fill="#d9ccff"/><circle cx="20" cy="17" r="8.500" fill="#fff"/><rect x="34" y="11" width="28" height="5" rx="2.500" fill="#3d2f66"/><rect x="34" y="20" width="18" height="3.600" rx="1.800" fill="#3d2f66" opacity=".45"/><path d="M0 34h100v28H0z" fill="#8fd0ff"/><path d="M0 56q46-16 100-2v8H0z" fill="#8fd68a"/></g><circle cx="83" cy="34" r="11" fill="#fff"/><path d="M79 32l4-4 4 4M79 36l4 4 4-4" fill="none" stroke="#5b46c9" stroke-width="2.400" stroke-linecap="round" stroke-linejoin="round"/>' };
const VN = { half: ['반으로 접기', '넘기면 카드가 반으로 접히고 절반에 지금 뭐 하는지 보여요'], full: ['꽉 차게', '카드 전체에 지금 뭐 하는지 보여요'], flip: ['위아래로 넘기기', '평소엔 프로필이 보이고, 위나 아래로 넘기면 지금이 나와요'] };
const flip = async (b, f) => { const v = b.getAttribute('aria-checked') !== 'true'; b.setAttribute('aria-checked', v); buzz(10); try { await f(v); } catch (x) { b.setAttribute('aria-checked', !v); if (x !== 'no') toast(why(x)); } };
// 내 캐릭터: 없으면 바로 만들기, 있으면 고르기
function charSheet(done) {
  const me = store.me(); if (!me?.char) return makeChar({ onDone: done }); const h = headUrl(me.char), s = sheet({ title: '내 캐릭터', body: html`<div class="mlist"><button data-c="new">${raw(I.cam)}<span class="grow">새로 만들기</span></button>${me.avatar !== h ? html`<button data-c="pic">${raw(I.img)}<span class="grow">프로필 사진으로 쓰기</span></button>` : ''}<button data-c="del" class="red">${raw(I.trash)}<span class="grow">캐릭터 지우기</span></button></div>` });
  s.body.onclick = async q => { const k = q.target.closest('[data-c]')?.dataset.c; if (!k) return; s.close(); if (k === 'new') return makeChar({ onDone: done }); try { if (k === 'pic') { await store.updateMe({ avatar: h }); toast('프로필 사진을 바꿨어요', h); } if (k === 'del') { if (!await sure('캐릭터를 지울까요?', '저장해 둔 그림까지 지워져요. 언제든 다시 만들 수 있어요.', '지우기')) return; await store.dropChar(); toast('캐릭터를 지웠어요'); } done(); } catch (x) { toast(why(x)); } };
}
async function push() { if (!('PushManager' in window)) return toast('아이폰은 공유 버튼에서 홈 화면에 추가한 뒤 켤 수 있어요'); if (await Notification.requestPermission() !== 'granted') return toast('브라우저 설정에서 알림을 허용해 주세요'); try { const r = await navigator.serviceWorker.ready, k = atob(CFG.vapidPublicKey.replace(/-/g, '+').replace(/_/g, '/')); await store.push(await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: Uint8Array.from(k, c => c.charCodeAt(0)) })); toast('알림을 켰어요', 'mic'); } catch (x) { toast(why(x)); } }

// ── 친구 ──
const codeIn = t => { const m = /[#/]f[-/]([A-Za-z0-9]{6})\b/.exec(t) || /^\s*([A-Za-z0-9]{3}[\s-]?[A-Za-z0-9]{3})\s*$/.exec(t); return m ? m[1].replace(/[\s-]/g, '').toUpperCase() : ''; };
function friends(el, D, r) {
  if (!signed()) { set(el, html`${top('친구')}<section><div class="stj"><div class="chi" aria-hidden="true">${['cat', 'gamza', 'duck'].map((k, i) => html`<img src="art/i/${k}.webp" alt="" style="--i:${i}">`)}</div><h2>${r.code ? '친구가 기다리고 있어요' : '친구를 추가해 보세요'}</h2><p class="sub">가입하면 코드나 QR로 친구가 되고, 초대장을 링크 없이 바로 보낼 수 있어요.</p><button class="btn" id="in">가입하거나 로그인</button></div></section>`); el.onclick = async q => { const id = q.target.closest('button')?.id; if (id === 'bk') back('/set'); if (id === 'in' && await login('친구 추가는 가입하고 쓸 수 있어요')) again(r.code ? '/f/' + r.code : '/set/friends'); }; return; }
  if (!D) { set(el, html`${top('친구')}<section><div class="stj"><h2>친구 목록을 못 불러왔어요</h2><button class="btn sm" id="re" style="margin:14px auto 0">다시 불러오기</button></div></section>`); el.onclick = q => { const id = q.target.closest('button')?.id; if (id === 'bk') back('/set'); if (id === 're') again('/set/friends'); }; return; }
  const me = store.me(), link = () => urlOf('/f/' + D.code), who = (f, x) => html`<div class="srow" data-f="${f.id}">${av(f.avatar)}<span class="grow cut"><strong class="cut">${f.nickname}</strong></span>${x}</div>`; let alive = true;
  const draw = () => {
    set(el, html`${top('친구')}
    <section><div class="fcd"><div class="fchd">${av(me.avatar)}<span class="grow"><strong class="cut">${me.nickname}</strong><small>친구가 이 QR을 찍으면 연결돼요</small></span><button class="ib" data-a="new" aria-label="새 코드 받기">${raw(IC.new)}</button></div><div class="fcq"><canvas width="640" height="640" role="img" aria-label="내 친구 코드 QR"></canvas></div><button class="fcc" data-a="copy" aria-label="내 코드 ${D.code} 복사">${D.code.slice(0, 3)} ${D.code.slice(3)}</button><div class="fcb"><button class="btn" data-a="link">${raw(I.share)}링크 보내기</button><button class="btn" data-a="copy">${raw(I.copy)}코드 복사</button></div></div></section>
    <section><span class="lb">친구 코드로 추가</span><form class="fad"><input class="in" id="fc" maxlength="8" autocapitalize="characters" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search" placeholder="여섯 자리 코드" aria-label="친구 코드"><button type="button" class="qrb" data-a="scan" aria-label="QR 찍기">${raw(I.qr)}</button><button class="btn sm" style="min-height:50px">찾기</button></form></section>
    ${D.got.length ? html`<section><span class="lb">받은 신청</span><div class="stbx">${D.got.map(f => who(f, html`<button class="mini3" data-a="no">거절</button><button class="mini3 k" data-a="yes">받기</button>`))}</div></section>` : ''}
    <section><span class="lb">친구 ${D.list.length ? `${D.list.length}명` : ''}</span>${D.list.length ? html`<div class="stbx">${D.list.map(f => who(f, html`<button class="ib" data-a="more" aria-label="${f.nickname} 더 보기">${raw(I.more)}</button>`))}</div>` : html`<div class="stj" style="padding:28px 20px"><p class="sub" style="margin:0">아직 친구가 없어요.<br>위의 링크를 카톡으로 보내보세요.</p></div>`}</section>
    ${D.sent.length ? html`<section><span class="lb">보낸 신청</span><div class="stbx">${D.sent.map(f => who(f, html`<button class="mini3" data-a="drop">취소</button>`))}</div></section>` : ''}`);
    const c = $('.fcq canvas', el), x = c.getContext('2d'); x.clearRect(0, 0, 640, 640); drawQr(x, link(), 0, 0, 640, '#111');
  };
  const pull = async () => { const n = await store.friends().catch(() => null); if (n && alive) { D = n; const v = $('#fc', el)?.value; draw(); if (v) $('#fc', el).value = v; } };
  async function find(code) {
    if (code.length !== 6) return toast('친구 코드는 여섯 자리예요'); let f; try { f = await store.findFriend(code); } catch (x) { return toast(why(x)); } if (!f) return toast('이 코드를 쓰는 사람이 없어요'); if (f.state === 'me') return toast('이건 내 코드예요');
    const T = { none: ['친구 신청하기', '받아주면 초대장을 바로 주고받을 수 있어요'], ok: ['', '이미 친구예요'], sent: ['', '신청을 보내뒀어요. 받아줄 때까지 기다려요'], got: ['친구 신청 받기', '이미 나에게 신청을 보냈어요'] }[f.state], s = sheet({ body: html`<div class="ffd">${av(f.avatar)}<h2>${f.nickname}</h2><p class="sub">${T[1]}</p>${T[0] ? html`<button class="btn" id="y">${T[0]}</button>` : ''}<button class="btn line" data-x style="margin-top:8px">닫기</button></div>` }), y = $('#y', s.body);
    if (y) y.onclick = async () => { y.disabled = true; try { const v = await store.askFriend(code); s.close(); toast(v === 'ok' ? `${f.nickname}님과 친구가 됐어요` : '친구 신청을 보냈어요', f.avatar); buzz([10, 30, 10]); pull(); } catch (x) { y.disabled = false; toast(why(x)); } };
  }
  draw(); if (r.code) setTimeout(() => alive && find(codeIn(r.code) || r.code.toUpperCase()), 350); const un = store.onNoti(n => n.kind === 'friend' && pull());
  el.onsubmit = q => { q.preventDefault(); const i = $('#fc', el); i.blur(); find(i.value.replace(/[^A-Za-z0-9]/g, '').toUpperCase()); };
  el.onclick = async q => {
    const b = q.target.closest('button'); if (!b) return; if (b.id === 'bk') return back('/set'); const a = b.dataset.a, id = b.closest('[data-f]')?.dataset.f, f = [...D.list, ...D.got, ...D.sent].find(x => x.id === id); if (!a) return; buzz(6);
    try {
      if (a === 'copy') return copy(D.code, '코드를 복사했어요'); if (a === 'link') { const t = `${me.nickname}님이 GAK 친구로 초대했어요`; if (navigator.share && !isDemo()) { try { await navigator.share({ title: 'GAK 친구 추가', text: t, url: link() }); } catch {} return; } return copy(`${t}\n${link()}`, '친구 추가 링크를 복사했어요'); }
      if (a === 'new') { if (await sure('새 코드로 바꿀까요?', '예전 코드와 QR로는 더 이상 나를 찾을 수 없어요. 지금 친구는 그대로예요.', '바꾸기', { red: false })) { D.code = await store.newCode(); draw(); toast('새 코드를 받았어요'); } return; }
      if (a === 'scan') { const { scanQr } = await import('../qrscan.js'), t = await scanQr(); if (t) { const c = codeIn(t); c ? find(c) : toast('GAK 친구 QR이 아니에요'); } return; }
      if (a === 'yes' || a === 'no') { b.disabled = true; await store.answerFriend(id, a === 'yes'); if (a === 'yes') toast(`${f.nickname}님과 친구가 됐어요`, f.avatar); return pull(); } if (a === 'drop') { await store.dropFriend(id); return pull(); }
      if (a === 'more') { const s = sheet({ title: f.nickname, body: html`<div class="mlist"><button data-m="cut">${raw(I.x)}<span class="grow">친구 끊기</span></button><button data-m="block" class="red">${raw(I.shield)}<span class="grow">차단하기<small>나를 찾거나 신청할 수 없게 돼요</small></span></button></div>` }); s.body.onclick = async z => { const m = z.target.closest('[data-m]')?.dataset.m; if (!m) return; s.close(); if (m === 'block' && !await sure(`${f.nickname}님을 차단할까요?`, '친구가 끊기고, 서로 초대장과 채팅을 보낼 수 없어요. 개인정보 보호에서 풀 수 있어요.', '차단하기')) return; try { await store.dropFriend(id, m === 'block'); toast(m === 'block' ? '차단했어요' : '친구를 끊었어요'); pull(); } catch (x) { toast(why(x)); } }; }
    } catch (x) { b.disabled = false; toast(why(x)); }
  };
  return () => { alive = false; un?.(); el.onsubmit = null; };
}

// ── 개인정보 보호 ──
function safe(el, B) {
  const me = store.me(), A = me?.agree || {}, real = me && !me.guest; B ||= [];
  set(el, html`${top('개인정보 보호', '무엇을 쓰게 할지 여기서 언제든 바꿔요')}
  <section><span class="lb">동의한 것</span><div class="stbx">${sw('media', A.media, '사진과 영상 저장', A.media ? `${day(A.media)}에 동의했어요` : '일상 공유와 추억에 올릴 때 필요해요')}${sw('loc', A.loc, '위치정보 이용', A.loc ? `${day(A.loc)}에 동의했어요` : '가는 길 지도, 위치 스티커, 날씨에 필요해요')}</div><p class="cap">위치는 약속 두 시간 전부터 한 시간 뒤까지, 내가 켰을 때만 같은 모임 사람에게 보여요. 마지막 위치 하나만 두고 끝나면 바로 지워요.</p></section>
  ${real ? html`<section><span class="lb">친구</span><div class="stbx">${sw('find', me.prefs?.find !== false, '코드로 나를 찾기', '끄면 내 코드를 알아도 새로 신청할 수 없어요')}</div></section>` : ''}
  ${B.length ? html`<section><span class="lb">차단한 사람</span><div class="stbx">${B.map(b => html`<div class="srow">${av(b.avatar)}<span class="grow cut"><strong>${b.nickname}</strong></span><button class="mini3" data-un="${b.id}">풀기</button></div>`)}</div></section>` : ''}
  <section><span class="lb">앱 접근권한</span><div class="stbx">${[[I.cam, '카메라와 마이크', '일상 찍기, 캐릭터 만들기, QR 찍기'], [I.img, '사진', '내가 고른 사진과 영상만 가져와요'], [I.pin, '위치', '가는 길 지도, 위치 스티커, 날씨'], [I.bell, '알림', '초대, 약속, 정산 소식']].map(([i, t, s]) => html`<div class="srow"><i class="sti" style="--k:#8e8e93">${raw(i)}</i><span class="grow"><strong>${t}</strong><small>${s}</small></span></div>`)}</div><p class="cap">모두 그 기능을 처음 쓸 때 물어보고, 허용하지 않아도 나머지는 그대로 쓸 수 있어요. 바꾸려면 휴대폰 설정에서 브라우저 권한을 고쳐주세요.</p></section>
  <section><div class="stbx">${row('', I.lock, '#5e5ce6', '개인정보 처리방침', { tag: 'a', href: 'privacy.html' })}${me?.guest ? row('wipe', '', '', '이 기기의 비회원 기록 지우기', { red: true }) : ''}</div></section>`);
  el.onclick = async q => {
    const s = q.target.closest('[data-sw]'), b = q.target.closest('button'); if (!b) return; if (b.id === 'bk') return back('/set');
    if (s) { const k = s.dataset.sw; return flip(s, async v => { if (k === 'find') { await store.updateMe({ prefs: { find: v } }); return toast(v ? '코드로 나를 찾을 수 있어요' : '이제 코드로 나를 찾을 수 없어요'); } if (v) { if (!await need(k)) throw 'no'; return again('/set/safe'); }
      if (k === 'loc') { if (!await sure('위치 이용을 멈출까요?', '떠 있던 내 위치가 바로 지워지고, 지도에 더 이상 보이지 않아요.', '멈추기')) throw 'no'; await store.agree({ loc: false }); toast('위치 이용을 멈췄어요'); } if (k === 'media') { if (!await sure('올린 사진과 영상을 모두 지울까요?', '동의를 거두면 일상 공유와 추억에 올린 내 사진과 영상이 모두 지워져요.\n되돌릴 수 없어요. 간직하고 싶은 것은 먼저 저장해 주세요.', '모두 지우기')) throw 'no'; await store.wipeMedia(); toast('모두 지웠어요'); } again('/set/safe'); }); }
    if (b.dataset.un) { try { await store.unblock(b.dataset.un); toast('차단을 풀었어요'); again('/set/safe'); } catch (x) { toast(why(x)); } } if (b.dataset.k === 'wipe') leave(true);
  };
}
async function leave(guest) {
  const ok = await sure(guest ? '비회원 기록을 지울까요?' : '정말 떠나시겠어요?', `내 프로필과 캐릭터, 올린 사진과 영상, 편지와 글${guest ? '' : ', 친구 목록'}이 모두 지워져요.\n내가 연 모임은 먼저 참석한 사람에게 넘어가고, 아무도 없으면 지워져요.\n되돌릴 수 없어요. 계속하려면 아래에 ‘탈퇴’라고 적어주세요.`, guest ? '모두 지우기' : '탈퇴하기', { word: '탈퇴' }); if (!ok) return;
  const s = sheet({ title: '지우고 있어요', body: html`<div class="pwait"><i></i>잠시만 기다려 주세요</div>` }); try { await store.bye(); s.close(); toast('모두 지웠어요. 그동안 고마웠어요', 'gamza'); go('/', { replace: true }); } catch (x) { s.close(); toast(why(x)); }
}

// ── 계정 ──
function account(el) {
  const me = signed(); if (!me) { set(el, html`${top('계정')}<section><div class="stj"><h2>로그인이 필요해요</h2><button class="btn" id="in" style="margin-top:16px">로그인</button></div></section>`); el.onclick = async q => { const id = q.target.closest('button')?.id; if (id === 'bk') back('/set'); if (id === 'in' && await login()) again('/set/account'); }; return; }
  const pw = me.how?.includes('email');
  set(el, html`${top('계정')}
  <section><div class="stbx"><div class="srow"><span class="grow"><strong>메일</strong><small>${me.confirmed ? '인증을 마쳤어요' : '아직 인증 전이에요'}</small></span><span class="val cut">${me.email || '없음'}</span></div><div class="srow"><span class="grow"><strong>로그인 방법</strong></span><span class="val">${(me.how || []).map(h => HOW[h] || h).join(', ')}</span></div>${me.agree?.at ? html`<div class="srow"><span class="grow"><strong>약관 동의</strong></span><span class="val">${day(me.agree.at)}</span></div>` : ''}</div></section>
  <section><div class="stbx">${row('pw', '', '', pw ? '비밀번호 바꾸기' : '비밀번호 만들기', { sub: pw ? '' : '메일과 비밀번호로도 로그인할 수 있어요' })}${row('all', '', '', '모든 기기에서 로그아웃', { sub: '잃어버린 휴대폰이 있을 때 써요' })}</div></section>
  <section><div class="stbx"><button class="srow" data-k="out"><span class="grow">로그아웃</span></button>${row('bye', '', '', '회원 탈퇴', { red: true })}</div></section>`);
  el.onclick = async q => { const b = q.target.closest('button'); if (!b) return; if (b.id === 'bk') return back('/set'); const k = b.dataset.k; if (k === 'pw') return (await newPassword()) && again('/set/account'); if (k === 'bye') return leave(); if (k === 'out' || k === 'all') { if (!await sure(k === 'all' ? '모든 기기에서 로그아웃할까요?' : '로그아웃할까요?', k === 'all' ? '이 휴대폰도 함께 로그아웃돼요. 다시 로그인하면 모두 그대로 있어요.' : '다시 로그인하면 모두 그대로 있어요.', '로그아웃', { red: false })) return; try { await store.logout(k === 'all'); toast('로그아웃했어요'); dock(); go('/set', { replace: true }); } catch (x) { toast(why(x)); } } };
}

// ── 문의하기 ──
const KIND = [['bug', '안 돼요'], ['idea', '제안'], ['account', '계정'], ['report', '신고'], ['etc', '그 밖에']];
function ask(el, D) {
  let kind = 'bug'; D ||= { mine: [], all: null }; const me = store.me(), nm = k => KIND.find(x => x[0] === k)?.[1] || '', one = (q, adm) => html`<div class="inq"><small><span>${nm(q.kind)}</span><span>${fmt.ago(q.created_at)}</span>${adm ? html`<span>${q.who || '떠난 사람'}</span>` : ''}${q.answer ? html`<b>답변 완료</b>` : ''}</small><p>${q.body}</p>${adm && (q.reply_to || q.device) ? html`<small>${[q.reply_to, q.device].filter(Boolean).join(', ')}</small>` : ''}${q.answer ? html`<div class="ans">${q.answer}</div>` : adm ? html`<button class="btn sm" data-an="${q.id}" style="margin-top:10px">답하기</button>` : ''}</div>`;
  set(el, html`${top('문의하기', '하나하나 읽고 여기로 답을 드려요')}
  <section><form class="ask3"><div class="chips" role="group" aria-label="무슨 이야기">${KIND.map(([k, n], i) => html`<button type="button" class="chip" data-q="${k}" aria-pressed="${!i}">${n}</button>`)}</div><textarea class="in" maxlength="1900" placeholder="어떤 화면에서 무슨 일이 있었는지 적어주세요" aria-label="내용"></textarea>${me?.guest || !me ? html`<input class="in" id="rp" type="email" inputmode="email" maxlength="120" placeholder="답을 받을 메일 (안 적어도 돼요)" aria-label="답 받을 메일" style="margin-top:8px">` : ''}<button class="btn" style="margin-top:12px">보내기</button></form>${CFG.contact ? html`<p class="cap">메일로도 받아요. <a href="mailto:${CFG.contact}">${CFG.contact}</a></p>` : ''}</section>
  ${D.all ? html`<section><span class="lb">받은 문의 ${D.all.filter(q => !q.answer).length}개 남음</span><div class="stbx">${D.all.length ? D.all.map(q => one(q, true)) : html`<div class="inq"><p class="sub">아직 없어요</p></div>`}</div></section>` : ''}
  ${D.mine.length ? html`<section><span class="lb">내 문의</span><div class="stbx">${D.mine.map(q => one(q))}</div></section>` : ''}`);
  el.onsubmit = async q => { q.preventDefault(); const t = $('textarea', el), v = t.value.trim(), b = $('.ask3 .btn', el); if (v.length < 2) return toast('내용을 적어주세요'), t.focus(); b.disabled = true; try { await store.ask({ kind, body: v, reply_to: $('#rp', el)?.value.trim() || store.me()?.email || '', device: `${/iPhone|iPad/.test(navigator.userAgent) ? '아이폰' : /Android/.test(navigator.userAgent) ? '안드로이드' : '컴퓨터'} ${innerWidth}x${innerHeight}` }); toast('보냈어요. 답이 오면 알려드릴게요', 'mic'); again('/set/ask'); } catch (x) { b.disabled = false; toast(why(x)); } };
  el.onclick = q => { const b = q.target.closest('button'); if (!b) return; if (b.id === 'bk') return back('/set'); if (b.dataset.q) { kind = b.dataset.q; buzz(5); $$('[data-q]', el).forEach(x => x.setAttribute('aria-pressed', x === b)); }
    if (b.dataset.an) { const o = D.all.find(x => x.id === b.dataset.an), s = sheet({ title: '답하기', body: html`<p class="sub" style="white-space:pre-line;margin-bottom:12px">${o.body}</p><textarea class="in" maxlength="2000" aria-label="답"></textarea><button class="btn" style="margin-top:12px">보내기</button>` }); $('.btn', s.body).onclick = async z => { const v = $('textarea', s.body).value.trim(); if (!v) return; z.target.disabled = true; try { await store.answer(o.id, v); s.close(); toast('답을 보냈어요'); again('/set/ask'); } catch (x) { z.target.disabled = false; toast(why(x)); } }; } };
  return () => { el.onsubmit = null; };
}
