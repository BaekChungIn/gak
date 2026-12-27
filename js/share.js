// 공유: 카톡 카드, 링크, QR, 인스타 스토리 이미지
import { $, $$, html, raw, set, sheet, toast, I, node, wait, fmt, dday, won, esc, buzz } from './util.js';
import { CFG } from '../config.js';
import { store, isDemo } from './store/index.js';
import { mk, onArt, fontsReady } from './art/engine.js';
import { drawCard, drawStory, brag, objOf, OBJ_NAME, drawQr, perHead, ticketCanvas } from './art/tickets.js';
import { urlOf } from './main.js';
import { seatTxt } from './ui.js';
export const linkOf = e => urlOf('/e/' + e.slug); export const pretty = e => isDemo() ? '/e/' + e.slug : linkOf(e).replace(/^https?:\/\//, '');
const blobOf = (c, type = 'image/png', q) => new Promise(r => c.toBlob(r, type, q));
export const copy = async (t, msg = '복사했어요') => { try { await navigator.clipboard.writeText(t); toast(msg, 'gamza'); return true; } catch { const s = sheet({ title: '길게 눌러 복사', body: html`<textarea class="in" readonly>${t}</textarea>` }); $('textarea', s.body).select(); return false; } };
export async function saveImage(c, name) {
  const blob = await blobOf(c), file = new File([blob], name, { type: 'image/png' });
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
export async function sendKakao(e, isHost) {
  const url = linkOf(e), K = await kakao();
  if (K) { let img = `${CFG.supabaseUrl}/storage/v1/object/public/og/${e.slug}/${cardName(e.max_participants - e.going_count)}.jpg`; if (isHost) try { const c = mk(1200, 600); await fontsReady([['black', e.title]]); drawCard(c.getContext('2d'), 1200, e); img = await store.card(e.slug, 'share-' + Date.now().toString(36), await blobOf(c, 'image/jpeg', .86)); } catch {} const link = { mobileWebUrl: url, webUrl: url }; K.Share.sendDefault({ objectType: 'feed', content: { title: `[${dday(e)}] ${e.title}`, description: lines(e), imageUrl: img, imageWidth: 800, imageHeight: 400, link }, buttons: [{ title: '각! 하러 가기', link }] }); return; }
  const text = `[${dday(e)}] ${e.title}\n${lines(e)}`; if (navigator.share && !isDemo()) { try { await navigator.share({ title: e.title, text, url }); } catch {} } else copy(`${text}\n${url}`, '초대 문구를 복사했어요. 카톡에 붙여넣어요');
}
export function openShare(e, me, ps, isHost) {
  const s = sheet({ title: '초대하기', body: html`<div class="talkbg"><div class="bub"><canvas id="kc" width="1040" height="520"></canvas><div class="bt"><strong>[${dday(e)}] ${e.title}</strong><span>${lines(e)}</span></div><div class="bb">각! 하러 가기</div></div><small>${isDemo() ? '카톡에선 이렇게 보여요. 데모 링크는 이 기기에서만 열려요' : CFG.kakaoJsKey || !/github\.io$/.test(location.hostname) ? '카톡에 보내면 이렇게 보여요' : '카톡에는 초대 문구와 링크로 가요'}</small></div><button class="btn kakao" id="kt">카톡으로 보내기</button><div class="pk" style="margin-top:10px"><button id="cp">링크 복사</button><button id="st">스토리 이미지</button></div><button class="btn line" id="qr" style="margin-top:10px">${raw(I.qr)}QR로 보여주기</button>` });
  const c = $('#kc', s.body), d = () => { const x = c.getContext('2d'); x.clearRect(0, 0, 1040, 520); drawCard(x, 1040, e); }; d(); const un = onArt(d); setTimeout(un, 5000);
  $('#kt', s.body).onclick = () => sendKakao(e, isHost); $('#cp', s.body).onclick = () => copy(linkOf(e), '링크를 복사했어요'); $('#st', s.body).onclick = () => openStory(e, me, ps);
  $('#qr', s.body).onclick = () => { const q = sheet({ title: 'QR 찍고 들어와요', body: html`<div style="display:grid;place-items:center;padding:10px 0 16px"><canvas id="q" width="800" height="800" style="width:min(72vw,300px);height:auto;border-radius:20px;background:#fff"></canvas><p style="margin-top:14px;font-weight:800;font-size:18px">${e.title}</p><p class="sub">${pretty(e)}</p></div>` }); const x = $('#q', q.body).getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 800, 800); drawQr(x, linkOf(e).slice(0, 105), 70, 70, 660); };
}
export function openStory(e, me, ps) {
  let type = objOf(e), text = brag(e, me); const s = sheet({ title: '스토리에 올리기', body: html`<canvas id="sc" class="story"></canvas><div class="chips" style="margin-top:14px" role="radiogroup" aria-label="티켓 모양">${Object.entries(OBJ_NAME).map(([k, n]) => html`<button class="chip" data-o="${k}" aria-pressed="${k === type}">${n}</button>`)}</div><textarea class="in" id="tx" rows="2" maxlength="40" aria-label="문구" style="margin-top:12px;min-height:76px">${text}</textarea><button class="btn" id="sv" style="margin-top:12px">이미지 저장</button>` });
  const c = $('#sc', s.body); c.width = 648; c.height = 1152; const opt = () => ({ type, ps, text, url: pretty(e) }); let tm; const d = () => { clearTimeout(tm); tm = setTimeout(() => drawStory(c.getContext('2d'), 648, e, me, opt()), 30); }; d(); const un = onArt(d); setTimeout(un, 8000);
  s.body.addEventListener('click', q => { const b = q.target.closest('[data-o]'); if (b) { type = b.dataset.o; $$('[data-o]', s.body).forEach(k => k.setAttribute('aria-pressed', k === b)); d(); } }); $('#tx', s.body).oninput = q => { text = q.target.value; d(); };
  $('#sv', s.body).onclick = async q => { const b = q.currentTarget; b.disabled = true; b.textContent = '굽는 중'; await fontsReady([['black', text + e.title + e.location_name]]); const f = mk(1080, 1920); drawStory(f.getContext('2d'), 1080, e, me, opt()); await saveImage(f, `gak-${e.slug}.png`); b.disabled = false; b.textContent = '이미지 저장'; };
}
// 호스트가 만들거나 고치면 "남은 자리"별 카드 이미지를 미리 구워 둔다 → 카톡 미리보기에 실시간 잔여석
const cardName = r => r > 9 ? 'many' : Math.max(0, r);
export async function bakeCards(e) { if (isDemo()) return; await fontsReady([['black', e.title + e.location_name + '자리남음마감대기가능0123456789']]); const c = mk(1200, 600), L = Array.from({ length: Math.min(9, e.max_participants) + 1 }, (_, i) => i).reverse(); if (e.max_participants > 9) L.unshift('many'); for (const r of L) { drawCard(c.getContext('2d'), 1200, e, { remain: r, showD: false }); try { await store.card(e.slug, r, await blobOf(c, 'image/jpeg', .82)); } catch (x) { console.warn('카드 업로드 실패', x); return; } } }
