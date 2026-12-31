// 연인 연결, 일상을 누구에게 보여줄지, 홈 카드에 어떻게 보일지
import { $, set, html, raw, I, svg, toast, buzz, sheet } from './util.js';
import { store, why, isDemo } from './store/index.js';
import { go, back, urlOf } from './main.js';
import { av } from './ui.js';
import { login, signed } from './auth.js';
import { need } from './consent.js';
import { copy } from './share.js';
import { LI, getDeck, freshDeck, daysOf, kday } from './life.js';
import { viewOf } from './deck.js';
const top = (t, sub) => html`<header class="nv"><button class="gb1" id="bk" aria-label="뒤로">${raw(I.back)}</button></header><h1 class="pad lt">${t}</h1>${sub ? html`<p class="pad sub" style="font-size:15px;margin-top:5px">${sub}</p>` : ''}`;
const ask = (title, text, yes) => new Promise(ok => { let v = false; const s = sheet({ title, onClose: () => ok(v), body: html`<div class="sub" style="white-space:pre-line;margin-bottom:18px">${text}</div><button class="btn" id="y">${yes}</button><button class="btn line" data-x style="margin-top:8px">그만둘게요</button>` }); $('#y', s.body).onclick = () => { v = true; s.close(); }; });
const sw = (k, on, ic, col, t, sub, off) => html`<div class="srow">${ic ? html`<i class="sti" style="--k:${col}">${raw(ic)}</i>` : ''}<span class="grow"><strong>${t}</strong>${sub ? html`<small>${sub}</small>` : ''}</span><button class="sw" role="switch" aria-checked="${!!on}" data-sw="${k}" aria-label="${t}" ${off ? 'disabled' : ''}></button></div>`;

// 보여줄 친구 고르기. 고른 아이디들을 돌려준다
export function pickPals(D) {
  return new Promise(ok => { let v = null; const L = D.pals, on = new Set(D.share.to.filter(x => L.some(p => p.id === x))); const s = sheet({ title: '누구에게 보여줄까요?', cls: 'over', onClose: () => ok(v), body: L.length ? html`<p class="sub" style="font-size:15px;margin-bottom:10px">고른 친구만 내 일상을 볼 수 있어요.</p><div class="frg">${L.map(p => html`<button data-p="${p.id}" aria-pressed="${on.has(p.id)}">${av(p.avatar)}<i>${raw(I.check)}</i><span class="cut">${p.nickname}</span></button>`)}</div><button class="btn" id="ok"></button>` : html`<div class="empty" style="padding-top:10px"><img src="art/h/duck.webp" alt=""><h3>아직 친구가 없어요</h3><p>먼저 친구를 추가하면 여기에서 고를 수 있어요.</p><button class="btn sm" id="ad">친구 추가하기</button></div>` }); const b = $('#ok', s.body), lb = () => { if (b) { b.textContent = on.size ? `${on.size}명에게 보여주기` : '아무에게도 안 보여주기'; } }; lb();
    s.body.onclick = q => { const x = q.target.closest('button'); if (!x) return; if (x.dataset.p) { on.has(x.dataset.p) ? on.delete(x.dataset.p) : on.add(x.dataset.p); x.setAttribute('aria-pressed', on.has(x.dataset.p)); buzz(5); lb(); } if (x.id === 'ok') { v = [...on]; s.close(); } if (x.id === 'ad') { s.close(); go('/set/friends'); } }; });
}
// 묶음 하나를 켠다. 켜졌으면 true
export async function shareOn(g) {
  const D = await getDeck(); if (!D) return false; if (!await need('media')) return false;
  try { if (g === 'c') { if (!D.mate) { go('/set/mate'); return false; } await store.setShare({ c: true }); toast(`이제 ${D.mate.nickname}님에게 내 하루가 보여요`, D.mate.avatar); return true; }
    const to = await pickPals(D); if (!to?.length) return false; await store.setShare({ f: true, to }); toast(`친구 ${to.length}명에게 내 하루가 보여요`); return true; } catch (x) { toast(why(x)); return false; }
}

// 어떻게 보이는지 그림
const PV = { half: '<rect width="100" height="62" rx="13" fill="#d9ccff"/><path d="M50 0h37a13 13 0 0113 13v36a13 13 0 01-13 13H50z" fill="#8fd0ff"/><path d="M50 50q24-15 50-3v2a13 13 0 01-13 13H50z" fill="#8fd68a"/><circle cx="78" cy="17" r="7" fill="#fff6d0"/><circle cx="25" cy="24" r="10" fill="#fff"/><rect x="13" y="41" width="24" height="5" rx="2.500" fill="#3d2f66"/><rect x="17" y="50" width="16" height="3.600" rx="1.800" fill="#3d2f66" opacity=".45"/><path d="M50 0v62" stroke="#000" stroke-opacity=".22" stroke-width="1.600"/>',
  full: '<rect width="100" height="62" rx="13" fill="#8fd0ff"/><path d="M0 48q46-22 100-3v4a13 13 0 01-13 13H13A13 13 0 010 49z" fill="#8fd68a"/><circle cx="80" cy="16" r="8" fill="#fff6d0"/><rect x="7" y="43" width="32" height="13" rx="6.500" fill="#1c1c22" opacity=".62"/><circle cx="13.500" cy="49.500" r="4.500" fill="#fff"/><rect x="21" y="47.500" width="13" height="4" rx="2" fill="#fff"/>',
  flip: '<clipPath id="pvf"><rect width="100" height="62" rx="13"/></clipPath><g clip-path="url(#pvf)"><rect width="100" height="62" fill="#d9ccff"/><circle cx="20" cy="17" r="8.500" fill="#fff"/><rect x="34" y="11" width="28" height="5" rx="2.500" fill="#3d2f66"/><rect x="34" y="20" width="18" height="3.600" rx="1.800" fill="#3d2f66" opacity=".45"/><path d="M0 34h100v28H0z" fill="#8fd0ff"/><path d="M0 56q46-16 100-2v8H0z" fill="#8fd68a"/></g><circle cx="83" cy="34" r="11" fill="#fff"/><path d="M79 32l4-4 4 4M79 36l4 4 4-4" fill="none" stroke="#5b46c9" stroke-width="2.400" stroke-linecap="round" stroke-linejoin="round"/>' };
const VN = { half: ['반으로 접기', '프로필을 넘기면 반으로 접히고 절반에 지금 일상이 보여요'], full: ['꽉 차게', '프로필 자리 전체에 지금 일상이 보여요'], flip: ['위아래로 넘기기', '평소엔 프로필이 보이고, 위나 아래로 넘기면 일상이 나와요'] };

const gate = (el, t, sub) => { set(el, html`${top(t)}<section><div class="stj"><img src="art/h/heart.webp" alt="" style="width:96px;margin:0 auto 4px"><h2>가입하면 쓸 수 있어요</h2><p class="sub">${sub}</p><button class="btn" id="in">가입하거나 로그인</button></div></section>`); el.onclick = async q => { const id = q.target.closest('button')?.id; if (id === 'bk') back('/set'); if (id === 'in' && await login('일상 공유는 가입하고 쓸 수 있어요')) go(location.hash.slice(1).split('-').join('/').replace(/^/, '/'), { replace: true }); }; };

// 서버에서 못 읽었을 때
const miss = (el, t) => { set(el, html`${top(t)}<section><div class="stj"><img src="art/h/snail.webp" alt="" style="width:92px;margin:0 auto 6px"><h2>아직 준비하고 있어요</h2><p class="sub">조금 뒤에 다시 열어주세요</p><button class="btn" id="re">다시 불러오기</button></div></section>`); el.onclick = q => { const id = q.target.closest('button')?.id; if (id === 'bk') back('/set'); if (id === 're') { const [, a, b] = location.hash.match(/^#(\w+)-(\w+)/) || [, 'set', '']; go(`/${a}/${b}`, { replace: true }); } }; };

// ── 일상 공유 설정 ──
export function life(el, D0) {
  if (!signed()) return gate(el, '일상 공유', '연인이나 고른 친구와 1시간마다 서로의 하루를 볼 수 있어요.'); let D = D0, g = 'c', alive = true; if (!D) return miss(el, '일상 공유'); if (!D.mate && D.pals.length) g = 'f';
  const draw = () => { const S = D.share, v = viewOf(g), n = S.to.length;
    set(el, html`${top('일상 공유', '1시간마다 움짤, 사진, 글로 지금을 나눠요')}
    <section><span class="lb">누구에게 보여줄까요</span><div class="stbx">${D.mate ? sw('c', S.c, LI.c, '#ff2d55', D.mate.nickname, S.c ? '연인에게 내 하루가 보여요' : '연인에게 내 하루 보여주기') : html`<button class="srow" data-k="mate"><i class="sti" style="--k:#ff2d55">${raw(LI.c)}</i><span class="grow"><strong>연인</strong><small>연결하면 서로의 하루를 볼 수 있어요</small></span>${raw(I.fwd)}</button>`}${sw('f', S.f && n, LI.f, '#0a84ff', '친구', S.f && n ? `고른 친구 ${n}명에게만 보여요` : '보여줄 친구를 직접 골라요')}${S.f && n ? html`<button class="srow" data-k="pick"><span class="grow" style="padding-left:44px"><strong>보여줄 친구 고르기</strong></span>${raw(I.fwd)}</button>` : ''}</div><p class="cap">끄면 그 순간부터 지난 일상도 안 보여요. 올릴 때마다 누구에게 보일지도 고를 수 있어요.</p></section>
    <section><span class="lb">홈 프로필에 보이는 방식</span><div class="stbx" style="padding:14px"><div class="seg s2" role="group">${[['c', '연인'], ['f', '친구']].map(([k, t]) => html`<button data-g="${k}" aria-pressed="${k === g}">${t}</button>`)}</div><div class="pvs">${Object.keys(PV).map(k => html`<button data-v="${k}" aria-pressed="${k === v}"><svg viewBox="0 0 100 62" aria-hidden="true">${raw(PV[k])}</svg><span>${VN[k][0]}</span></button>`)}</div><p class="cap" style="margin:12px 4px 2px">${VN[v][1]}</p></div></section>
    <section><div class="stbx"><button class="srow" data-k="see"><span class="grow"><strong>${D.mate || D.pals.some(p => p.on) ? '지금 같이 보기' : '내 하루 보기'}</strong><small>하루를 1시간씩 넘겨 봐요</small></span>${raw(I.fwd)}</button></div><p class="cap">올린 일상은 자동으로 지워지지 않고 날짜별로 남아요. 안 올린 시간에는 낮에는 ‘열심히 일상생활 중’, 밤에는 자는 그림이 보여요.</p></section>`); };
  const re = async () => { const d = await freshDeck(); if (d && alive) { D = d; draw(); } }; draw(); const un = store.onMine?.(re);
  el.onclick = async q => { const b = q.target.closest('button'); if (!b) return; if (b.id === 'bk') return back('/set'); const k = b.dataset; if (k.g) { g = k.g; buzz(5); return draw(); } if (k.v) { buzz(8); const m = store.me(); m.prefs = { ...m.prefs, ['v' + g]: k.v }; draw(); return store.updateMe({ prefs: { ['v' + g]: k.v } }).catch(x => toast(why(x))); }
    if (k.k === 'mate') return go('/set/mate'); if (k.k === 'see') return go('/day/' + (D.mate ? 'c' : D.pals.some(p => p.on) ? 'f' : 'm')); if (k.k === 'pick') { const to = await pickPals(D); if (to) { try { await store.setShare({ f: to.length > 0, to }); toast(to.length ? `친구 ${to.length}명에게 보여요` : '친구에게 공유를 껐어요'); } catch (x) { toast(why(x)); } re(); } return; }
    if (k.sw) { buzz(10); const on = b.getAttribute('aria-checked') === 'true'; if (on) { try { await store.setShare({ [k.sw]: false }); toast(k.sw === 'c' ? '연인에게 공유를 껐어요' : '친구에게 공유를 껐어요'); } catch (x) { toast(why(x)); } } else await shareOn(k.sw); re(); } };
  return () => { alive = false; un?.(); };
}

// ── 연인 ──
export function mate(el, D0) {
  if (!signed()) return gate(el, '연인', '연인과 연결하면 서로의 하루와 추억을 볼 수 있어요.'); let D = D0?.deck, F = D0?.pals, alive = true; if (!D || !F) return miss(el, '연인'); const me = store.me(), code = F.code, link = () => urlOf('/f/' + code);
  const draw = () => { const M = D.mate; set(el, html`${top('연인', M ? '' : '연결하면 서로의 하루와 추억을 볼 수 있어요')}
    ${M ? html`<section><div class="cpl"><div class="cpf">${av(me.avatar)}<i>${raw(LI.c)}</i>${av(M.avatar)}</div><h2>${me.nickname} 그리고 ${M.nickname}</h2>${M.since ? html`<b class="num">${daysOf(M.since)}<small>일째</small></b>` : html`<p>처음 만난 날을 넣으면 며칠째인지 세어드려요</p>`}<label class="btn sm">${M.since ? `${M.since.replace(/-/g, '. ')}부터` : '처음 만난 날 넣기'}<input type="date" id="sd" value="${M.since || ''}" max="${kday()}" aria-label="처음 만난 날"></label></div></section>
    <section><div class="stbx">${sw('c', D.share.c, LI.c, '#ff2d55', '내 하루 보여주기', D.share.c ? `${M.nickname}님에게 보여요` : '꺼져 있어요')}<button class="srow" data-k="see"><i class="sti" style="--k:#ff9500">${raw(I.cam)}</i><span class="grow"><strong>같이 보기</strong><small>${M.on ? '서로의 하루를 1시간씩' : `${M.nickname}님은 아직 공유를 안 켰어요`}</small></span>${raw(I.fwd)}</button><button class="srow" data-k="mem"><i class="sti" style="--k:#5e5ce6">${raw(I.img)}</i><span class="grow"><strong>${M.nickname}님의 추억</strong><small>나에게 보여준 것만 보여요</small></span>${raw(I.fwd)}</button></div></section>
    <section><div class="stbx"><button class="srow red" data-k="cut"><span class="grow">연결 끊기</span></button></div></section>`
    : html`${D.got.length ? html`<section><span class="lb">받은 신청</span><div class="stbx">${D.got.map(f => html`<div class="srow" data-f="${f.id}">${av(f.avatar)}<span class="grow"><strong class="cut">${f.nickname}</strong><small>연인으로 연결하고 싶어 해요</small></span><button class="mini3" data-a="no">거절</button><button class="mini3 k" data-a="yes">받기</button></div>`)}</div></section>` : ''}
    ${D.sent ? html`<section><span class="lb">보낸 신청</span><div class="stbx"><div class="srow">${av(D.sent.avatar)}<span class="grow"><strong class="cut">${D.sent.nickname}</strong><small>받아주면 바로 연결돼요</small></span><button class="mini3" data-a="drop">취소</button></div></div></section>` : ''}
    <section><div class="stj cpl0"><div class="chi" aria-hidden="true"><img src="art/i/gamza.webp" alt="" style="--i:0"><img src="art/i/heart.webp" alt="" style="--i:1"><img src="art/i/cat.webp" alt="" style="--i:2"></div><h2>내 코드를 보내세요</h2><button class="fcc" data-a="copy" aria-label="내 코드 ${code} 복사">${code.slice(0, 3)} ${code.slice(3)}</button><p class="sub">상대가 이 코드를 넣으면 신청이 와요.</p><button class="btn" data-a="link">${raw(I.share)}코드 보내기</button></div></section>
    <section><span class="lb">상대 코드로 연결</span><form class="fad"><input class="in" id="fc" maxlength="8" autocapitalize="characters" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="send" placeholder="여섯 자리 코드" aria-label="상대 코드"><button class="btn sm" style="min-height:50px">신청</button></form></section>
    ${F.list.length ? html`<section><span class="lb">친구에서 고르기</span><div class="stbx">${F.list.map(f => html`<div class="srow" data-f="${f.id}">${av(f.avatar)}<span class="grow cut"><strong class="cut">${f.nickname}</strong></span><button class="mini3" data-a="ask">신청</button></div>`)}</div></section>` : ''}`}`);
    const sd = $('#sd', el); if (sd) sd.onchange = async () => { try { await store.setSince(sd.value); toast(sd.value ? `${daysOf(sd.value)}일째예요` : '날짜를 지웠어요', 'heart'); } catch (x) { toast(why(x)); } re(); }; };
  const re = async () => { const [d, f] = await Promise.all([freshDeck(), store.friends().catch(() => F)]); if (d && alive) { const was = D.mate; D = d; F = f; draw(); if (!was && D.mate) toast(`${D.mate.nickname}님과 연결됐어요`, D.mate.avatar); } }, send = async p => { try { const r = await store.askMate(p); toast(r === 'ok' ? '연결됐어요' : '연인 신청을 보냈어요'); buzz([10, 30, 10]); } catch (x) { toast(why(x)); } re(); };
  draw(); const un = store.onMine?.(m => re(m)), u2 = store.onNoti(n => ['couple', 'friend'].includes(n.kind) && re());
  el.onsubmit = async q => { q.preventDefault(); const i = $('#fc', el), c = i.value.replace(/[^A-Za-z0-9]/g, '').toUpperCase(); if (c.length !== 6) return toast('코드는 여섯 자리예요'); i.blur(); let f; try { f = await store.findFriend(c); } catch (x) { return toast(why(x)); } if (!f) return toast('이 코드를 쓰는 사람이 없어요'); if (f.state === 'me') return toast('이건 내 코드예요'); if (await ask(`${f.nickname}님에게 신청할까요?`, '상대가 받아주면 연인으로 연결돼요. 내 하루는 내가 켜야 보여요.', '연인 신청하기')) { i.value = ''; send({ code: c }); } };
  el.onclick = async q => { const b = q.target.closest('button'); if (!b) return; if (b.id === 'bk') return back('/set'); const k = b.dataset, id = b.closest('[data-f]')?.dataset.f; if (k.sw) { buzz(10); if (D.share.c) { try { await store.setShare({ c: false }); toast('연인에게 공유를 껐어요'); } catch (x) { toast(why(x)); } } else await shareOn('c'); return re(); } if (k.k === 'see') return go('/day/c'); if (k.k === 'mem') { try { sessionStorage.setItem('gak:alw', D.mate.id); } catch {} return go('/mem'); }
    if (k.k === 'cut') { if (await ask('연결을 끊을까요?', '서로의 하루와 추억이 더 이상 보이지 않아요. 내가 올린 것은 나에게 그대로 남아요.', '연결 끊기')) { try { await store.dropMate(); toast('연결을 끊었어요'); } catch (x) { toast(why(x)); } re(); } return; }
    if (k.a === 'copy') return copy(code, '코드를 복사했어요'); if (k.a === 'link') { const t = `${me.nickname}님이 GAK에서 연인으로 연결하고 싶어 해요.\n앱의 설정 > 연인에서 코드 ${code} 를 넣어주세요`; if (navigator.share && !isDemo()) { try { await navigator.share({ text: t, url: link() }); } catch {} return; } return copy(`${t}\n${link()}`, '보낼 말을 복사했어요'); }
    if (k.a === 'ask') { const f = F.list.find(x => x.id === id); if (await ask(`${f.nickname}님에게 신청할까요?`, '상대가 받아주면 연인으로 연결돼요. 내 하루는 내가 켜야 보여요.', '연인 신청하기')) send({ id }); } if (k.a === 'yes' || k.a === 'no') { try { await store.answerMate(id, k.a === 'yes'); buzz([10, 30, 10]); } catch (x) { toast(why(x)); } re(); } if (k.a === 'drop') { try { await store.dropMate(); } catch (x) { toast(why(x)); } re(); } };
  return () => { alive = false; el.onsubmit = null; un?.(); u2?.(); };
}

// 홈에서 친구 프로필을 눌렀을 때
export function palSheet(p, done) {
  const s = sheet({ title: p.nickname, body: html`<div class="mlist">${p.on ? html`<button data-m="day">${raw(I.cam)}<span class="grow">하루 같이 보기</span></button>` : ''}<button data-m="mem">${raw(I.img)}<span class="grow">${p.nickname}님의 추억<small>나에게 보여준 것만 보여요</small></span></button><button data-m="set">${raw(I.gear)}<span class="grow">일상 공유 설정</span></button></div>` });
  s.body.onclick = q => { const m = q.target.closest('[data-m]')?.dataset.m; if (!m) return; s.close(); if (m === 'day') go('/day/f'); if (m === 'mem') { try { sessionStorage.setItem('gak:alw', p.id); } catch {} go('/mem'); } if (m === 'set') go('/set/life'); };
}
