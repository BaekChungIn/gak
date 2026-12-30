// 지도: 카카오 키가 있으면 카카오맵, 없거나 막히면 오픈스트리트맵. 화면 쪽에서는 어느 지도인지 몰라도 되게 같은 모양으로 감싼다
import { CFG } from '../config.js';
const js = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { s.remove(); no(new Error('map_script')); }; document.head.append(s); });
const LEAF = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/';
let kk, lf;
const kakao = () => kk ||= CFG.kakaoJsKey ? Promise.race([js(`https://dapi.kakao.com/v2/maps/sdk.js?appkey=${encodeURIComponent(CFG.kakaoJsKey)}&libraries=services&autoload=false`).then(() => new Promise(r => window.kakao.maps.load(() => r(window.kakao.maps)))), new Promise((_, no) => setTimeout(() => no(new Error('map_slow')), 8000))]).catch(e => { console.error(e); return null; }) : Promise.resolve(null);
const leaflet = () => lf ||= (async () => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = LEAF + 'leaflet.min.css'; document.head.append(l); await js(LEAF + 'leaflet.min.js'); return window.L; })().catch(e => { lf = null; throw e; });

// at: [위도, 경도]. zoom 은 오픈스트리트맵 기준(클수록 가까이)
export async function openMap(el, at, zoom = 15) {
  const K = await kakao(); if (!el.isConnected) return null; if (K) return kakaoMap(K, el, at, zoom); const L = await leaflet(); return el.isConnected ? leafMap(L, el, at, zoom) : null;
}
function kakaoMap(K, el, at, zoom) {
  const P = q => new K.LatLng(q[0], q[1]), lv = z => Math.max(1, Math.min(14, 19 - z)), m = new K.Map(el, { center: P(at), level: lv(zoom) });
  el.classList.add('kk');
  return { kind: 'kakao',
    line(L, c) { const o = new K.Polyline({ map: m, path: L.map(P), strokeWeight: 4, strokeColor: c, strokeOpacity: .8, strokeStyle: 'shortdash' }); return { set: v => o.setPath(v.map(P)), off: () => o.setMap(null) }; },
    pin(q, node, z = 1, y = .5) { const o = new K.CustomOverlay({ position: P(q), content: node, xAnchor: .5, yAnchor: y, zIndex: z, clickable: true }); o.setMap(m); return { move: v => o.setPosition(P(v)), off: () => o.setMap(null) }; },
    center: () => { const c = m.getCenter(); return [c.getLat(), c.getLng()]; }, go: (q, z) => { if (z) m.setLevel(lv(z)); m.panTo(P(q)); },
    fit(L, p) { if (L.length < 2) return L[0] && this.go(L[0], 16); const b = new K.LatLngBounds(); L.forEach(q => b.extend(P(q))); m.setBounds(b, p[0], p[1], p[2], p[3]); },
    on: f => { K.event.addListener(m, 'dragstart', f); }, idle: f => { K.event.addListener(m, 'idle', f); }, resize: () => m.relayout(), end() { el.replaceChildren(); } };
}
function leafMap(L, el, at, zoom) {
  const m = L.map(el, { zoomControl: false, attributionControl: false }).setView(at, zoom); L.control.attribution({ position: 'topright', prefix: false }).addTo(m); L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>' }).addTo(m); el.classList.add('osm');
  return { kind: 'osm',
    line(P, c) { const o = L.polyline(P, { color: c, weight: 4, opacity: .8, dashArray: '1 9', interactive: false }).addTo(m); return { set: v => o.setLatLngs(v), off: () => o.remove() }; },
    pin(q, node, z = 1, y = .5) { const w = document.createElement('div'); w.className = 'opin'; w.style.setProperty('--py', -y * 100 + '%'); w.append(node); const o = L.marker(q, { icon: L.divIcon({ html: w, className: 'opin0', iconSize: [0, 0] }), zIndexOffset: z * 1000 }).addTo(m); return { move: v => o.setLatLng(v), off: () => o.remove() }; },
    center: () => { const c = m.getCenter(); return [c.lat, c.lng]; }, go: (q, z) => m.flyTo(q, z || m.getZoom(), { duration: .6 }),
    fit(P, p) { if (P.length < 2) return P[0] && m.setView(P[0], 16); m.fitBounds(P, { paddingTopLeft: [p[3], p[0]], paddingBottomRight: [p[1], p[2]], maxZoom: 17 }); },
    on: f => { m.on('dragstart', f); }, idle: f => { m.on('moveend', f); }, resize: () => m.invalidateSize(), end: () => m.remove() };
}
// 장소 이름으로 찾기 → [{n 이름, s 주소, a, o}]
export async function findPlace(q) {
  const K = await kakao();
  if (K?.services) return new Promise((ok, no) => new K.services.Places().keywordSearch(q, (d, st) => st === K.services.Status.OK ? ok(d.slice(0, 10).map(r => ({ n: r.place_name, s: r.road_address_name || r.address_name, a: +r.y, o: +r.x }))) : st === K.services.Status.ZERO_RESULT ? ok([]) : no(new Error('map_find'))));
  const r = await fetch('https://nominatim.openstreetmap.org/search?' + new URLSearchParams({ format: 'jsonv2', countrycodes: 'kr', limit: '8', 'accept-language': 'ko', q })); if (!r.ok) throw new Error('map_find');
  return (await r.json()).map(v => { const p = String(v.display_name || '').split(', '); return { n: v.name || p[0], s: p.slice(1, 5).reverse().join(' '), a: +v.lat, o: +v.lon }; });
}
// 좌표가 있는 동네 이름. 카카오맵일 때만 나온다
export async function townOf(q) { const K = await kakao(); if (!K?.services?.Geocoder) return null; return new Promise(ok => { const t = setTimeout(() => ok(null), 6000); try { new K.services.Geocoder().coord2RegionCode(q[1], q[0], (d, st) => { clearTimeout(t); const r = st === K.services.Status.OK && (d.find(v => v.region_type === 'H') || d[0]); ok(r ? r.region_3depth_name || r.region_2depth_name || null : null); }); } catch { clearTimeout(t); ok(null); } }); }
export const sideOf = (from, to) => { const x = (from[1] - to[1]) * Math.cos(to[0] * Math.PI / 180), y = from[0] - to[0]; return ['동', '북동', '북', '북서', '서', '남서', '남', '남동'][(Math.round(Math.atan2(y, x) / (Math.PI / 4)) + 8) % 8] + '쪽'; };
export const kmOf = d => d < 950 ? `${Math.max(1, Math.round(d / 50)) * 50}m` : `${(d / 1000).toFixed(d < 9950 ? 1 : 0)}km`;
// 두 점 사이 거리(m)
export const far = (a, b) => { const R = Math.PI / 180, x = (b[1] - a[1]) * R * Math.cos((a[0] + b[0]) / 2 * R), y = (b[0] - a[0]) * R; return Math.hypot(x, y) * 6371000; };
// 어림한 도착까지 걸리는 분. 직선 거리에 돌아가는 만큼을 곱하고, 최근에 실제로 가까워진 속도가 있으면 섞는다
export function etaOf(d, how, v) { const w = d * 1.3 / 72; let t = how === 'walk' || d < 700 ? w : how === 'car' ? d * 1.35 / (d > 15000 ? 750 : 400) + 3 : d * 1.25 / (d > 15000 ? 520 : 340) + 6; if (v > 25) t = t * .45 + d / v * .55; return Math.max(1, Math.round(t)); }
