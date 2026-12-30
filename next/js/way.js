// 내 위치 알리기. 화면이 켜져 있는 동안만 돌고, 도착하거나 끄면 바로 멈춘다. 지나온 길은 어디에도 남기지 않는다
import { store, codeOf } from './store/index.js';
import { far, etaOf, townOf, sideOf, kmOf } from './map.js';
const KEY = 'gak:way', HIDE = 300, HERE = 120; let S = null; const subs = new Set();
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } }, write = v => { try { v ? localStorage.setItem(KEY, JSON.stringify(v)) : localStorage.removeItem(KEY); } catch {} };
const tell = () => subs.forEach(f => f(S)); export const onWay = f => { subs.add(f); return () => subs.delete(f); };
export const wayOf = slug => S?.slug === slug ? S : null;
export const saved = slug => { const v = read(); return v?.slug === slug && v.until > Date.now() ? v : null; };
const awake = async () => { try { if (S && !S.lock && document.visibilityState === 'visible') { S.lock = await navigator.wakeLock?.request('screen'); S.lock?.addEventListener('release', () => { if (S) S.lock = null; }); } } catch {} };
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && S && S.state !== 'here') { awake(); watch(); } });

function watch() { if (!S) return; if (S.w != null) navigator.geolocation.clearWatch(S.w); S.w = navigator.geolocation.watchPosition(got, e => { if (!S) return; S.err = e.code === 1 ? 'denied' : 'weak'; if (e.code === 1 && !S.at) stop(true); tell(); }, { enableHighAccuracy: true, maximumAge: 8000, timeout: 25000 }); }
function got(p) {
  if (!S) return; const c = p.coords, at = [c.latitude, c.longitude], now = Date.now(); if (c.accuracy > 2500) { S.err = 'weak'; return tell(); } S.err = null; S.start ||= at; S.at = at; S.t = now; write({ slug: S.slug, start: S.start, how: S.how, until: S.until });
  const g = S.geo && [S.geo.a, S.geo.o]; let v = 0; if (g) { const d = S.d = far(at, g); S.hist = S.hist.filter(h => now - h[0] < 6e5); S.hist.push([now, d]); const h = S.hist.find(q => now - q[0] > 12e4); if (h) v = (h[1] - d) / ((now - h[0]) / 6e4); S.eta = etaOf(d, S.how, v); if (d < Math.min(200, Math.max(HERE, c.accuracy))) return arrive(); }
  tell(); send();
}
// 출발한 곳(집일 수 있어서) 300m 안에서는 좌표를 보내지 않는다. 만날 곳이 가까우면 그냥 보인다
const veiled = () => !!(S.start && S.at && far(S.start, S.at) < HIDE && (S.d == null || S.d > 800));
async function send(force) {
  if (!S) return; const now = Date.now(); if (S.busy || !force && now - (S.sent || 0) < 8000) return; S.busy = true; S.sent = now; const me = S;
  try { await store.shareWay(me.slug, { state: me.state, how: me.how, eta: me.state === 'here' ? 0 : me.eta ?? null, ...(me.at && !veiled() ? { a: me.at[0], o: me.at[1] } : {}) }); me.fail = 0; } catch (e) { me.fail = (me.fail || 0) + 1; if (['way_closed', 'not_member', 'not_found', 'need_loc'].includes(codeOf(e))) { if (S === me) stop(true); } } finally { me.busy = false; tell(); }
}
function halt() { if (!S) return; if (S.w != null) navigator.geolocation.clearWatch(S.w); clearInterval(S.iv); S.w = null; try { S.lock?.release(); } catch {} S.lock = null; }
async function arrive() { S.state = 'here'; S.eta = 0; halt(); write(null); tell(); S.busy = false; await send(true); }
export function start(slug, { geo, how, until, from }) {
  halt(); S = { slug, geo, how, until: +new Date(until), start: from || null, state: 'going', hist: [], at: null, eta: null }; S.iv = setInterval(() => { if (S && Date.now() > S.until) stop(); else if (S && document.visibilityState === 'visible' && S.at && Date.now() - S.t < 18e4) send(); }, 10000); watch(); awake(); tell();
}
export function setHow(h) { if (!S) return; S.how = h; S.hist = []; if (S.d != null) S.eta = etaOf(S.d, h, 0); tell(); S.sent = 0; send(true); }
export function here() { if (S) arrive(); }
export async function stop(quiet) { const s = S?.slug; halt(); S = null; write(null); tell(); if (s && !quiet) await store.stopWay(s).catch(() => {}); }

// 한 사람의 지금 상태. 지도 화면과 초대장이 같은 말을 쓴다
const GO = { walk: '열심히 걷는 중', ride: '열심히 오는 중', car: '달려오는 중' }, SAID = { 출발함: '열심히 오는 중', '거의 다 옴': '거의 다 왔어요', '좀 늦음': '조금 늦는대요' }, town = {};
export function statusOf(p, { q, S, geo, t0, now }) {
  if (!q && !S?.at) { const a = p.answers?.status; if (a === '도착') return { p, k: 0, t: '도착 완료', here: 1, said: 1 }; return SAID[a] ? { p, k: 6, t: SAID[a], said: 1 } : { p, k: 9, t: S ? '위치 찾는 중' : '아직 출발 전', off: !S }; }
  const st = S?.state || q.state, at = q ? +new Date(q.at) : now, old = (now - at) / 6e4, base = S?.eta ?? q?.eta, eta = base == null ? null : Math.max(1, Math.round(base - (S ? 0 : old))), how = S?.how || q?.how, pos = S?.at || (q?.a != null ? [q.a, q.o] : null);
  if (st === 'here') return { p, k: 0, t: '도착 완료', here: 1, pos, how }; const g = geo && [geo.a, geo.o], m = pos && g ? far(pos, g) : null, tn = town[p.id]?.n, km = m == null ? '' : `, ${kmOf(m)} 남음`;
  if (eta == null) return { p, k: 5, t: tn ? `${tn}에서 ${GO[how]}` : GO[how], pos, how, km }; const arr = now + eta * 6e4;
  return { p, k: 1 + eta / 1000, eta, pos, how, km, late: Math.round((arr - t0) / 6e4), arr, stale: old > 4, t: old > 4 ? `${Math.round(old)}분 전 위치예요` : !pos ? '방금 출발했어요' : eta <= 3 ? `거의 다 왔어요${km}` : tn ? `${tn}에서 ${GO[how]}` : g ? `${sideOf(pos, g)}에서 ${GO[how]}` : GO[how] };
}
// 지금 있는 동네 이름을 알아 온다. 350m 넘게 움직였을 때만 다시 묻는다
export function askTown(x, done) { const id = x.p.id; if (!x.pos || x.here || town[id] && far(town[id].at, x.pos) <= 350) return; const T = town[id] = { at: x.pos, n: town[id]?.n }; townOf(x.pos).then(n => { if (n && town[id] === T && T.n !== n) { T.n = n; done(); } }); }
