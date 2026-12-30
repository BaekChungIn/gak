// 공유: 카톡 카드, 링크, QR, 인스타 스토리 이미지
import { $, $$, html, raw, sheet, toast, I, wait, fmt, dday, won, buzz, clamp, hashStr } from './util.js';
import { CFG } from '../config.js';
import { store, isDemo, why } from './store/index.js';
import { mk, onArt, fontsReady, APPLE } from './art/engine.js';
import { drawCard, drawStory, brag, objOf, OBJ_NAME, drawQr, perHead } from './art/tickets.js';
import { urlOf, go } from './main.js';
import { seatTxt, av } from './ui.js';
export const linkOf = e => urlOf('/e/' + e.slug); export const pretty = e => isDemo() ? '/e/' + e.slug : linkOf(e).replace(/^https?:\/\//, '');
const blobOf = (c, type = 'image/png', q) => new Promise(r => c.toBlob(r, type, q));
export const copy = async (t, msg = '복사했어요') => { try { await navigator.clipboard.writeText(t); toast(msg, 'gamza'); return true; } catch { const s = sheet({ title: '길게 눌러 복사', body: html`<textarea class="in" readonly>${t}</textarea>` }); $('textarea', s.body).select(); return false; } };
const canFile = () => { try { return !!navigator.canShare?.({ files: [new File(['.'], 'a.jpg', { type: 'image/jpeg' })] }); } catch { return false; } };
export async function saveImage(c, name) {
  const type = /\.jpg$/.test(name) ? 'image/jpeg' : 'image/png', blob = await (c.blob || blobOf(c, type, .94)), file = new File([blob], name, { type });
  if (window.claude?.use) { const d = await Promise.race([window.claude.use('downloads').catch(() => null), wait(4000).then(() => null)]); if (d) try { await d.save({ filename: name, data: blob }); toast('저장했어요. 인스타에 올려봐요', 'cat'); return; } catch (e) { if (/declin|cancel|denied|abort/i.test(e?.code + e?.message)) return; } }
  else if (navigator.canShare?.({ files: [file] })) try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; }
  else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); toast('저장했어요', 'cat'); return; }
  sheet({ title: '이미지를 길게 눌러 저장', body: html`<img src="${URL.createObjectURL(blob)}" alt="${name}" style="width:100%;border-radius:18px">` });
}
export async function saveFile(blob, name) {
  if (window.claude?.use) { const d = await Promise.race([window.claude.use('downloads').catch(() => null), wait(4000).then(() => null)]); if (d) try { await d.save({ filename: name, data: blob }); } catch {} return; }
  const f = new File([blob], name, { type: blob.type }); if (/iPhone|iPad|Android/.test(navigator.userAgent) && navigator.canShare?.({ files: [f] })) try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === 'AbortError') return; } const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click();
}
// 카톡으로: 카카오 키가 있으면 버튼 달린 카드, 없으면 기기 공유창
let kk; const kakao = () => kk ||= CFG.kakaoJsKey ? new Promise(r => { const s = document.createElement('script'); s.src = 'https://t1.kakaocdn.net/kakao_js_sdk/2.7.4/kakao.min.js'; s.onload = () => { try { window.Kakao.init(CFG.kakaoJsKey); r(window.Kakao); } catch { r(null); } }; s.onerror = () => r(null); document.head.append(s); }) : Promise.resolve(null);
const lines = e => `${fmt.date(e.starts_at)} ${fmt.time(e.starts_at)}\n${seatTxt(e)}${perHead(e) ? ' / 1인 예상 ' + won(perHead(e)) : ''}`;
// 초대장 화면 그대로 만든 이미지. 스토리는 9:16, 카톡은 세로로 가장 길게 보이는 3:4
const shot = (e, o) => import('./shot.js').then(m => m.inviteShot(e, o)), TALL = { W: 900, H: 1200, rows: 0, day: false };
const cardUrl = (e, n) => `${CFG.supabaseUrl}/storage/v1/object/public/og/${e.slug}/${n}.jpg`;
const mark = e => hashStr(JSON.stringify([e.title, e.cover, e.starts_at, e.ends_at, e.theme_preset])).toString(36); // 초대장을 고치면 카톡이 예전 그림을 다시 쓰지 않게
const tallUrl = e => `${cardUrl(e, 'cover')}?v=${mark(e)}`, putTall = async (e, c) => { await store.card(e.slug, 'cover', await blobOf(c, 'image/jpeg', .88)); return tallUrl(e); };
const exists = u => new Promise(r => { const i = new Image(); i.onload = () => r(u); i.onerror = () => r(''); i.src = u; });
const infoCard = e => { const c = mk(1200, 600); drawCard(c.getContext('2d'), 1200, e); return c; };
export async function sendKakao(e, isHost, tall) {
  const url = linkOf(e), K = await kakao();
  if (K) { let img = tall ? await tall : ''; const big = !!img; if (!big) { img = cardUrl(e, cardName(e.max_participants - e.going_count)); if (isHost) try { await fontsReady([['uih', e.title]]); img = await store.card(e.slug, 'share-' + Date.now().toString(36), await blobOf(infoCard(e), 'image/jpeg', .86)); } catch {} } const link = { mobileWebUrl: url, webUrl: url }; K.Share.sendDefault({ objectType: 'feed', content: { title: `[${dday(e)}] ${e.title}`, description: lines(e), imageUrl: img, imageWidth: big ? 600 : 800, imageHeight: big ? 800 : 400, link }, buttons: [{ title: '각! 하러 가기', link }] }); return; }
  const text = `[${dday(e)}] ${e.title}\n${lines(e)}`; if (navigator.share && !isDemo()) { try { await navigator.share({ title: e.title, text, url }); } catch {} } else copy(`${text}\n${url}`, '초대 문구를 복사했어요. 카톡에 붙여넣어요');
}
export function openShare(e, me, ps, isHost) {
  let kind = 'shot', pic = null, tall = null, hold = 0; const s = sheet({ cls: 'shsh', title: '초대하기', body: html`<div class="seg" role="group" aria-label="카드 모양"><button data-cd="shot" aria-pressed="true">초대장 그대로</button><button data-cd="card" aria-pressed="false">정보 카드</button></div><div class="talkbg"><div class="bub"><canvas id="kc" width="900" height="1200"></canvas><div class="bt"><strong>[${dday(e)}] ${e.title}</strong><span>${lines(e)}</span></div><div class="bb">각! 하러 가기</div></div><small>${isDemo() ? '카톡에선 이렇게 보여요. 데모 링크는 이 기기에서만 열려요' : CFG.kakaoJsKey || !/github\.io$/.test(location.hostname) ? '카톡에 보내면 이렇게 보여요' : '카톡에는 초대 문구와 링크로 가요'}</small></div><button class="btn kakao" id="kt">카톡으로 보내기</button><div class="sh3"><button id="fr">${raw(I.men)}친구</button><button id="cp">${raw(I.link)}링크 복사</button><button id="st">${raw(I.img)}이미지</button><button id="qr">${raw(I.qr)}QR</button></div>` });
  const c = $('#kc', s.body), bub = $('.bub', s.body), bg = $('.talkbg', s.body);
  // 카드 크기: 아래 버튼이 화면 밖으로 밀리지 않는 만큼만 크게. 작은 폰에서는 말풍선 글을 줄이고 그림을 살린다
  const fit = () => { const t = kind === 'shot', over = () => s.body.scrollHeight - s.body.clientHeight; bg.style.minHeight = ''; bub.className = `bub ${t ? 'tbub' : ''} ${bub.classList.contains('wait') ? 'wait' : ''}`; bub.style.width = t ? '224px' : ''; for (const mini of [0, 1]) { bub.classList.toggle('mini', !!mini); if (t) { bub.style.width = '224px'; for (let i = 0; i < 4 && over() > 0; i++) bub.style.width = Math.max(mini ? 92 : 156, bub.offsetWidth - Math.ceil(over() * .75)) + 'px'; } if (over() <= 0) break; } if (t && over() <= 0) hold = bg.offsetHeight; if (hold) bg.style.minHeight = hold + 'px'; if (over() > 0) bg.style.minHeight = ''; };
  const show = () => { $$('[data-cd]', s.body).forEach(b => b.setAttribute('aria-pressed', b.dataset.cd === kind)); const o = kind === 'shot' ? pic : infoCard(e); c.width = o?.width || 900; c.height = o?.height || 1200; if (o) c.getContext('2d').drawImage(o, 0, 0); bub.classList.toggle('wait', !o); fit(); };
  show(); shot(e, TALL).then(o => { pic = o; if (kind === 'shot') show(); if (isDemo()) return; tall = isHost ? putTall(e, o).catch(x => (console.warn('카드 업로드 실패', x), '')) : exists(tallUrl(e)); if (!isHost) tall.then(u => { if (u || !s.el.isConnected) return; kind = 'card'; $('.seg', s.body).hidden = true; show(); }); }).catch(x => { console.error(x); kind = 'card'; show(); });
  const un = onArt(() => kind === 'card' && show()); setTimeout(un, 5000);
  s.body.addEventListener('click', q => { const b = q.target.closest('[data-cd]'); if (!b || b.dataset.cd === kind) return; kind = b.dataset.cd; buzz(5); show(); bub.animate([{ transform: 'scale(.94)', opacity: .5 }, { transform: 'none', opacity: 1 }], { duration: 380, easing: 'cubic-bezier(.22,1.2,.36,1)' }); });
  $('#kt', s.body).onclick = () => sendKakao(e, isHost, kind === 'shot' && tall); $('#cp', s.body).onclick = () => copy(linkOf(e), '링크를 복사했어요'); $('#fr', s.body).onclick = () => sendFriends(e); $('#st', s.body).onclick = () => openStory(e, me, ps, kind === 'shot' ? 'shot' : objOf(e));
  $('#qr', s.body).onclick = () => { const q = sheet({ title: 'QR 찍고 들어와요', body: html`<div style="display:grid;place-items:center;padding:10px 0 16px"><canvas id="q" width="800" height="800" style="width:min(72vw,300px);height:auto;border-radius:20px;background:#fff"></canvas><p style="margin-top:14px;font-weight:600;font-size:17px">${e.title}</p><p class="sub">${pretty(e)}</p></div>` }); const x = $('#q', q.body).getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 800, 800); drawQr(x, linkOf(e).slice(0, 105), 70, 70, 660); };
}
// 친구에게 바로 보내기: 받은 사람은 홈과 알림에서 초대장을 연다
export async function sendFriends(e) {
  const me = store.me(), real = me && !me.guest, D = real ? await store.friends().catch(() => null) : null, L = D?.list || [], on = new Set();
  const s = sheet({ title: '친구에게 보내기', body: L.length ? html`<div class="frg">${L.map(f => html`<button data-f="${f.id}" aria-pressed="false">${av(f.avatar)}<i>${raw(I.check)}</i><span class="cut">${f.nickname}</span></button>`)}</div><button class="btn" id="y" disabled>친구를 골라주세요</button>` : html`<div class="empty"><img src="art/h/duck.webp" alt=""><h3>${real ? '아직 친구가 없어요' : '친구 기능은 가입하고 써요'}</h3><p>${real ? '코드나 QR로 친구가 되면 링크 없이 바로 보낼 수 있어요.' : '가입하면 친구를 골라 초대장을 바로 보낼 수 있어요.'}</p><button class="btn sm" id="go">${real ? '친구 추가하기' : '가입하거나 로그인'}</button></div>` }), y = $('#y', s.body);
  if (!L.length) { $('#go', s.body).onclick = async () => { s.close(); if (real) return go('/set/friends'); const { login } = await import('./auth.js'); if (await login('친구에게 바로 보내려면 필요해요')) sendFriends(e); }; return; }
  s.body.onclick = async q => { const b = q.target.closest('[data-f]'); if (b) { const k = b.dataset.f, v = !on.has(k); v ? on.add(k) : on.delete(k); b.setAttribute('aria-pressed', v); buzz(8); y.disabled = !on.size; y.textContent = on.size ? `${on.size}명에게 보내기` : '친구를 골라주세요'; }
    if (q.target.closest('#y')) { y.disabled = true; try { const n = await store.inviteFriends(e.slug, [...on]); s.close(); toast(n ? `${n}명에게 초대장을 보냈어요` : '이미 받았거나 참석한 친구예요', 'gamza'); buzz([10, 30, 14]); } catch (x) { y.disabled = false; toast(why(x)); } } };
}
// 스토리 이미지: 초대장 그대로 한 장, 그 뒤로 티켓 테마들. 옆으로 넘겨서 고른다
const LOOK = { shot: '초대장 그대로', ...OBJ_NAME };
export function openStory(e, me, ps, start = 'shot') {
  const own = objOf(e), L = ['shot', own, ...Object.keys(OBJ_NAME).filter(k => k !== own)], verb = canFile() ? '공유하기' : '이미지 저장', url = pretty(e), fx = $('.inv .fx'); let cur = Math.max(0, L.indexOf(start)), text = brag(e, me), addr = true;
  const s = sheet({ cls: 'tall stsh', title: '스토리에 올리기', body: html`<div class="stc" tabindex="0" aria-label="이미지 모양">${L.map(k => html`<div class="sts"><canvas width="90" height="160" role="img" aria-label="${LOOK[k]}"></canvas></div>`)}</div><div class="chips" role="group" aria-label="이미지 모양">${L.map((k, i) => html`<button class="chip" data-o="${i}" aria-pressed="${i === cur}">${LOOK[k]}</button>`)}</div><div class="sto"><label class="sta"><span class="grow">초대장 주소 넣기</span><button type="button" class="sw" role="switch" aria-checked="true" aria-label="초대장 주소 넣기"></button></label><textarea class="in" rows="2" maxlength="40" aria-label="문구">${text}</textarea></div><button class="btn" id="sv">${raw(I.share)}<span>${verb}</span></button>` });
  const fl = $('.stc', s.body), it = $$('.sts', fl), cv = it.map(b => $('canvas', b)), tx = $('textarea', s.body), sw = $('.sw', s.body), PW = Math.min(720, Math.round(250 * Math.min(3, devicePixelRatio || 1)));
  const key = i => L[i] === 'shot' ? 's' + addr : 't' + text, opt = k => ({ type: k, ps, text, url });
  async function draw(i) { const c = cv[i], k = L[i], q = key(i); if (!c || c.key === q) return c?.job; c.key = q; if (k !== 'shot') { c.width = PW; c.height = PW * 16 / 9; drawStory(c.getContext('2d'), PW, e, me, opt(k)); return; }
    it[i].classList.add('wait'); return c.job = shot(e, { link: addr ? url : '', fx }).then(o => { if (c.key !== q) return c.job; c.width = o.width; c.height = o.height; c.getContext('2d').drawImage(o, 0, 0); c.late = o.late; c.blob = blobOf(c, 'image/jpeg', .94); it[i].classList.remove('wait'); }); }
  const near = async () => { for (const d of [0, 1, -1]) { if (!s.el.isConnected) return; await draw(cur + d); await new Promise(r => setTimeout(r, 20)); } };
  const pick = i => { cur = i; it.forEach((b, j) => b.classList.toggle('on', j === i)); $$('[data-o]', s.body).forEach((b, j) => { b.setAttribute('aria-pressed', j === i); if (j === i) b.parentNode.scrollTo({ left: b.offsetLeft - (b.parentNode.clientWidth - b.offsetWidth) / 2, behavior: 'smooth' }); }); s.body.classList.toggle('own', L[i] === 'shot'); near(); };
  const mid = () => { const x = fl.scrollLeft + fl.clientWidth / 2; let b = 0, d = 1e9; it.forEach((q, i) => { const v = Math.abs(q.offsetLeft + q.offsetWidth / 2 - x); if (v < d) { d = v; b = i; } }); return b; }, to = (i, soft) => fl.scrollTo({ left: it[i].offsetLeft + it[i].offsetWidth / 2 - fl.clientWidth / 2, behavior: soft ? 'smooth' : 'instant' });
  const size = () => { const h = fl.clientHeight - 34; if (h > 40) { fl.style.setProperty('--w', Math.round(Math.min(h * 9 / 16, fl.clientWidth * .78)) + 'px'); to(cur); } }; size(); const ro = new ResizeObserver(size); ro.observe(fl);
  let raf = 0; fl.addEventListener('scroll', () => raf ||= requestAnimationFrame(() => { raf = 0; const i = mid(); if (i !== cur) { buzz(4); pick(i); } }), { passive: true }); fl.onkeydown = q => { const d = { ArrowRight: 1, ArrowLeft: -1 }[q.key]; if (d) to(clamp(cur + d, 0, L.length - 1), true); }; pick(cur);
  let tm; const again = () => { clearTimeout(tm); tm = setTimeout(near, 140); }, un = onArt(() => { cv.forEach((c, i) => { if (L[i] !== 'shot' || c.late) c.key = null; }); again(); }); setTimeout(un, 8000);
  s.body.addEventListener('click', q => { const b = q.target.closest('[data-o]'), g = q.target.closest('.sts'); if (b) to(+b.dataset.o, true); else if (g) to(it.indexOf(g), true); });
  sw.onclick = () => { addr = !addr; sw.setAttribute('aria-checked', addr); buzz(6); near(); }; tx.oninput = () => { text = tx.value; again(); };
  $('#sv', s.body).onclick = async q => { const b = q.currentTarget, n = $('span', b), k = L[cur]; b.disabled = true; n.textContent = '굽는 중'; try { let c = cv[cur]; if (k === 'shot') await draw(cur); else { if (!APPLE) await fontsReady([['uih', text + e.title + e.location_name]]); c = mk(1080, 1920); drawStory(c.getContext('2d'), 1080, e, me, opt(k)); } await saveImage(c, `gak-${e.slug}.jpg`); } finally { b.disabled = false; n.textContent = verb; } };
}
// 호스트가 만들거나 고치면 "남은 자리"별 카드 이미지를 미리 구워 둔다 → 카톡 미리보기에 실시간 잔여석
const cardName = r => r > 9 ? 'many' : Math.max(0, r);
export async function bakeCards(e) { if (isDemo()) return; shot(e, TALL).then(c => putTall(e, c)).catch(x => console.warn('카드 업로드 실패', x)); await fontsReady([['uih', e.title + e.location_name + '자리남음마감대기가능0123456789']]); const c = mk(1200, 600), L = Array.from({ length: Math.min(9, e.max_participants) + 1 }, (_, i) => i).reverse(); if (e.max_participants > 9) L.unshift('many'); for (const r of L) { drawCard(c.getContext('2d'), 1200, e, { remain: r, showD: false }); try { await store.card(e.slug, r, await blobOf(c, 'image/jpeg', .82)); } catch (x) { console.warn('카드 업로드 실패', x); return; } } }
