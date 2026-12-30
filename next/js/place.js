// 만날 곳을 지도에 찍기: 찾아서 고르거나, 지도를 움직여 가운데 핀을 맞춘다
import { $, set, html, raw, I, sheet, toast, buzz } from './util.js';
import { openMap, findPlace } from './map.js';
import { VENUES } from './kinds.js';
export function pickPlace({ value, q = '' } = {}) {
  return new Promise(done => {
    let out, m = null, name = value?.n || '', hold = 0; const at = value ? [value.a, value.o] : [37.5559, 126.9723];
    const s = sheet({ cls: 'tall plc', title: '어디서 만나?', onClose: () => { m?.end(); done(out); }, body: html`<form class="sendbar" id="pf2"><input class="in" id="pq2" type="search" enterkeyhint="search" autocomplete="off" placeholder="장소 이름이나 주소" aria-label="장소 찾기" value="${q}"><button class="btn sm" style="min-height:52px">찾기</button></form><div id="pl2"></div><div class="mapbox"><div class="map" id="mp2"></div><i class="mid" aria-hidden="true">${raw(I.pin)}</i><button type="button" class="rb loc" id="me2" aria-label="지금 내 위치">${raw(I.aim)}</button></div><p class="sub note" id="pn2">지도를 움직여서 핀을 맞춰요</p><button class="btn" id="ok2">여기로 할게요</button>` });
    const B = s.body, Q = $('#pq2', B), L = $('#pl2', B), say = t => { $('#pn2', B).textContent = t || '지도를 움직여서 핀을 맞춰요'; }; if (name) say(name);
    openMap($('#mp2', B), at, value ? 16 : 11).then(x => { if (!x) return; m = x; m.on(() => { hold = 0; if (name) { name = ''; say('핀이 있는 곳'); } }); if (!value && q) find(q, true); }).catch(() => set($('#mp2', B), html`<p class="mapno">지도를 못 불러왔어요. 잠시 뒤 다시 열어주세요.</p>`));
    const choose = r => { name = r.n; hold = 1; set(L, ''); Q.value = r.n; Q.blur(); say(r.n); m?.go([r.a, r.o], 16); };
    async function find(v, first) {
      const k = v.replace(/\s/g, '').toLowerCase(), V = VENUES.filter(x => x[0].replace(/\s/g, '').toLowerCase().includes(k)).map(([n, a, o]) => ({ n, a, o, s: '공연장, 경기장' })); if (first && V.length === 1) return choose(V[0]);
      set(L, html`<p class="sub" style="padding:14px 4px">찾는 중</p>`); let R = []; try { R = await findPlace(v); } catch { if (!V.length) { set(L, html`<p class="sub" style="padding:14px 4px">검색이 안 돼요. 지도를 움직여서 찍어주세요.</p>`); return; } }
      R = [...V, ...R].slice(0, 6); if (!R.length) return set(L, html`<p class="sub" style="padding:14px 4px">못 찾았어요. 근처 역 이름으로 찾은 다음 지도를 움직여보세요.</p>`); 
      set(L, html`<ul class="rgl">${R.map((r, i) => html`<li><button type="button" data-i="${i}">${raw(I.pin)}<span class="grow"><strong class="cut">${r.n}</strong><small class="cut">${r.s}</small></span></button></li>`)}</ul>`); L.onclick = e => { const b = e.target.closest('[data-i]'); if (b) { buzz(6); choose(R[+b.dataset.i]); } };
    }
    $('#pf2', B).onsubmit = e => { e.preventDefault(); const v = Q.value.trim(); if (v) find(v); };
    $('#me2', B).onclick = () => navigator.geolocation?.getCurrentPosition(p => { name = ''; say('지금 내 위치'); m?.go([p.coords.latitude, p.coords.longitude], 17); }, () => toast('위치를 못 가져왔어요'), { enableHighAccuracy: true, timeout: 12000 });
    $('#ok2', B).onclick = () => { if (!m) return toast('지도가 아직 안 열렸어요'); const c = m.center(); out = { a: +c[0].toFixed(6), o: +c[1].toFixed(6), n: name }; buzz(12); s.close(); }; void hold;
  });
}
