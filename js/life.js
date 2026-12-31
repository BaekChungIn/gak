// 홈 카드와 하루 화면이 같이 쓰는 것: 내가 가는 모임들, 온 사람들의 지금
import { store } from './store/index.js';
import { whoOf } from './char.js';
import { slotOf } from './day.js';
let D = null, at = 0, going = null, mine = null; const subs = new Set();
// 다른 사람으로 로그인하거나 로그아웃하면 먼저 읽어 둔 것을 버린다
const same = () => { const u = store.me(), k = u ? `${u.id}:${!!u.guest}` : ''; if (k !== mine) { mine = k; D = null; at = 0; going = null; } };
export const deckNow = () => { same(); return D; };
export const getDeck = (max = 15e3) => { same(); if (D && Date.now() - at < max) return Promise.resolve(D); if (going) return going; const k = mine, p = going = store.groups().then(d => { if (k !== mine) return null; D = d; at = Date.now(); subs.forEach(f => f(d)); return d; }).catch(e => { console.warn(e); return D; }).finally(() => { if (going === p) going = null; }); return p; };
export const freshDeck = () => { at = 0; return going ? going.then(() => { at = 0; return getDeck(0); }) : getDeck(0); };
export const onDeck = f => { subs.add(f); return () => subs.delete(f); };
// 그 사람의 지금: 이번 시간에 올린 것. 없으면 한 시간이 안 지난 바로 앞 시간 것
export const nowOf = (g, id) => { const n = Date.now(), s = slotOf(n); return g.items.filter(m => m.pid === id && (+new Date(m.slot) === s || +new Date(m.slot) === s - 36e5 && n - new Date(m.at) < 36e5)).sort((a, b) => new Date(a.slot) - new Date(b.slot)).at(-1) || null; };
export const mineNow = g => g.items.find(m => m.pid === g.me.id && +new Date(m.slot) === slotOf(Date.now())) || null;
export const kday = (t = Date.now()) => new Date(+new Date(t) + 9 * 36e5).toISOString().slice(0, 10), hourOf = t => new Date(+new Date(t) + 9 * 36e5).getUTCHours(), dayMs = k => +new Date(k + 'T00:00:00+09:00');
export const faceWho = p => ({ ...whoOf(p), id: p.id, name: p.name || p.nickname || '' });
