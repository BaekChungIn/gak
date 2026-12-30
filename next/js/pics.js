// 사진 가져오기: 내 사진 / 핀터레스트 링크 / 사진 검색. 고른 사진은 올리기 전까지 이 기기에만 있다.
import { $, $$, set, html, raw, I, sheet, toast, buzz } from './util.js';
import { mk } from './art/engine.js';
import { keep, recent } from './local.js';
import { store, isDemo, why } from './store/index.js';

// 큰 사진은 줄이고, 방향을 바로잡고, 투명한 부분은 살린다
export async function take(blob, src) {
  let b; try { b = await createImageBitmap(blob, { imageOrientation: 'from-image' }); } catch { b = await new Promise((r, n) => { const i = new Image(); i.onload = () => r(i); i.onerror = n; i.src = URL.createObjectURL(blob); }); }
  const W = b.width || b.naturalWidth, H = b.height || b.naturalHeight, z = Math.min(1, 1500 / Math.max(W, H)), c = mk(W * z, H * z), x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(b, 0, 0, c.width, c.height);
  let al = false; if (/png|webp|gif/.test(blob.type)) { const t = mk(24, 24), y = t.getContext('2d'); y.drawImage(c, 0, 0, 24, 24); const d = y.getImageData(0, 0, 24, 24).data; for (let i = 3; i < d.length; i += 4) if (d[i] < 200) { al = true; break; } }
  const to = (t, q) => new Promise(r => c.toBlob(r, t, q)); let o = await to(al ? 'image/webp' : 'image/jpeg', .87); if (al && o?.type !== 'image/webp') o = await to('image/png'); return { u: await keep(o), a: c.height / c.width, al, ...(src ? { src } : {}) };
}
const PINS = ['파티 초대장', '디스코볼', 'Y2K 스티커', '빈티지 종이', '리본 코케트', '생일 케이크', '와인 감성', '키치 일러스트'];
const QS = ['파티', '와인', '생일 케이크', '강아지', '고양이', '꽃다발', '노을', '네온', '캠핑', '바다'];
export const isPin = s => /https?:\/\/(?:[a-z0-9-]+\.)*(?:pinterest\.[a-z.]{2,6}|pin\.it)\/\S+/i.exec(s || '')?.[0] || null;

export function pickPhoto({ title = '사진 넣기', tab, link } = {}) {
  return new Promise(done => {
    let out = null; const demo = isDemo(), s = sheet({ cls: 'tall', title, onClose: () => { removeEventListener('paste', paste); done(out); }, body: html`<div class="seg"><button data-tab="me">내 사진</button><button data-tab="pin">핀터레스트</button><button data-tab="find">사진 검색</button></div><div id="pb"></div>` }), pb = $('#pb', s.body);
    const use = async (blob, src) => { toast('사진 가져오는 중'); try { out = await take(blob, src); buzz(12); s.close(); } catch (e) { console.error(e); toast('이 사진은 못 열었어요. 다른 사진으로 해볼까요?'); } };
    const file = f => { if (!f) return; if (!/^image\//.test(f.type)) return toast('사진 파일만 넣을 수 있어요'); if (f.size > 25e6) return toast('25MB보다 작은 사진으로 골라주세요'); use(f); };
    const paste = e => { const f = [...(e.clipboardData?.files || [])].find(f => /^image\//.test(f.type)); if (f) { e.preventDefault(); return file(f); } const l = isPin(e.clipboardData?.getData('text')); if (l && !e.target.closest?.('input')) { e.preventDefault(); show('pin'); $('#pu', pb).value = l; pin(l); } }; addEventListener('paste', paste);

    async function me() {
      set(pb, html`<label class="drop"><input type="file" accept="image/*" hidden>${raw(I.img)}<strong>갤러리에서 고르기</strong><span class="sub">핀터레스트에서 저장한 이미지도 여기서 고를 수 있어요</span></label><div id="rc"></div><p class="sub note">복사한 이미지는 이 화면에서 바로 붙여넣기 해도 돼요.</p>`); $('input', pb).onchange = q => file(q.target.files[0]);
      const L = await recent(9); if (L.length && $('#rc', pb)) { set($('#rc', pb), html`<h3 class="lb">최근에 쓴 사진</h3><div class="pg3">${L.map(r => html`<button data-r="${r.id}" aria-label="최근 사진"><img src="${r.url}" alt=""></button>`)}</div>`); }
    }
    const pinq = q => `https://www.pinterest.co.kr/search/pins/?q=${encodeURIComponent(q)}`;
    function pinTab(v = '') {
      set(pb, html`<form class="sendbar" id="pf"><input class="in" id="pu" inputmode="url" autocomplete="off" placeholder="핀 링크 붙여넣기" aria-label="핀터레스트 핀 링크" value="${v}"><button class="btn sm" style="min-height:52px">불러오기</button></form><div id="pr"></div>
      <h3 class="lb">핀터레스트에서 찾아보기</h3><div class="wrap">${PINS.map(q => html`<a class="chip" href="${pinq(q)}" target="_blank" rel="noopener">${q}</a>`)}</div>
      <ol class="how"><li>마음에 드는 핀에서 공유를 누르고 링크를 복사해요</li><li>여기로 돌아와서 붙여넣으면 사진만 쏙 들어와요</li></ol><p class="sub note">핀 이미지의 주인은 만든 사람이에요. 친구끼리 보는 초대장에만 쓰고, 출처는 초대장 아래에 같이 남겨요.</p>`);
      $('#pf', pb).onsubmit = q => { q.preventDefault(); const l = isPin($('#pu', pb).value); l ? pin(l) : toast('핀터레스트 링크를 붙여넣어 주세요'); }; $('#pu', pb).oninput = q => { const l = isPin(q.target.value); if (l && !pinTab.busy) pin(l); };
    }
    async function pin(l) {
      const b = $('#pr', pb); if (!b) return; if (demo) return set(b, html`<div class="tip"><strong>링크로 바로 불러오기는 실제 앱에서 켜져요</strong><p>지금 이 미리보기는 바깥 사이트에 연결할 수 없어요. 핀에서 이미지를 저장한 다음, 내 사진에서 골라주세요. 결과는 똑같아요.</p><button type="button" class="btn sm" data-tab="me">내 사진에서 고르기</button></div>`);
      pinTab.busy = true; set(b, html`<div class="pwait"><i></i>핀 가져오는 중</div>`); try { const r = await store.pic({ pin: l }); const u = URL.createObjectURL(r.blob); if (!b.isConnected) return; set(b, html`<figure class="pone"><img src="${u}" alt="가져온 핀"><figcaption class="sub">${r.src?.by ? `${r.src.by}님의 핀` : '가져온 핀'}</figcaption><button type="button" class="btn" id="pk">이 사진 쓰기</button></figure>`); $('#pk', b).onclick = () => use(r.blob, r.src); } catch (e) { set(b, html`<div class="tip"><strong>이 핀은 못 가져왔어요</strong><p>${/not_public|not_found/.test(e.message) ? '비공개 핀이거나 지워진 핀 같아요.' : why(e)} 핀 이미지를 저장한 다음 내 사진에서 골라도 돼요.</p></div>`); } finally { pinTab.busy = false; }
    }
    let seq = 0; function findTab() {
      set(pb, html`<form class="sendbar" id="ff"><input class="in" id="fq" enterkeyhint="search" autocomplete="off" placeholder="파티, 와인, 고양이" aria-label="사진 검색"><button class="btn sm" style="min-height:52px">찾기</button></form><div class="chips" style="margin-block:12px">${QS.map(q => html`<button type="button" class="chip" data-q="${q}">${q}</button>`)}</div><div id="fr"></div>`);
      $('#ff', pb).onsubmit = q => { q.preventDefault(); find($('#fq', pb).value.trim()); $('#fq', pb).blur(); }; if (!demo) find('party'); else set($('#fr', pb), html`<div class="tip"><strong>사진 검색은 실제 앱에서 켜져요</strong><p>무료로 써도 되는 사진만 모아서 찾아줘요. 지금은 내 사진에서 골라주세요.</p><button type="button" class="btn sm" data-tab="me">내 사진에서 고르기</button></div>`);
    }
    async function find(q) { if (!q || demo) return; const k = ++seq, b = $('#fr', pb); set(b, html`<div class="pwait"><i></i>찾는 중</div>`); try { const r = await store.pic({ q }); if (k !== seq || !b.isConnected) return; set(b, r.items?.length ? html`<div class="mas">${r.items.map((p, i) => html`<button data-f="${i}" style="aspect-ratio:${p.w}/${p.h};background:${p.c || 'var(--fill)'}" aria-label="${p.alt || '사진'}"><img src="${p.thumb}" alt="" loading="lazy"></button>`)}</div><p class="sub note">사진 제공: ${r.from}</p>` : html`<div class="tip"><strong>딱 맞는 사진이 없어요</strong><p>다른 말로 찾아볼까요?</p></div>`); b._l = r.items; } catch (e) { set(b, html`<div class="tip"><strong>검색이 안 돼요</strong><p>${why(e)}</p></div>`); } }
    function show(t) { $$('.seg [data-tab]', s.body).forEach(b => b.setAttribute('aria-pressed', b.dataset.tab === t)); ({ me, pin: pinTab, find: findTab })[t](); }
    s.body.addEventListener('click', async q => { const t = q.target.closest('[data-tab]'), r = q.target.closest('[data-r]'), c = q.target.closest('[data-q]'), f = q.target.closest('[data-f]'); if (t) show(t.dataset.tab); if (r) { const i = $('img', r); out = { u: r.dataset.r, a: i.naturalHeight / i.naturalWidth || 1, al: true }; s.close(); } if (c) { $('#fq', pb).value = c.dataset.q; find(c.dataset.q); if (demo) toast('사진 검색은 실제 앱에서 켜져요'); } if (f) { const p = $('#fr', pb)._l[+f.dataset.f]; f.classList.add('ld'); try { const o = await store.pic({ img: p.full }); use(o.blob, { by: p.by, url: p.link }); } catch (e) { f.classList.remove('ld'); toast(why(e)); } } });
    show(tab || 'me'); if (link) { $('#pu', pb).value = link; pin(link); }
  });
}
