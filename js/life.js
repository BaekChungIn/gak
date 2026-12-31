// 연인, 친구와 나누는 일상에서 여러 화면이 같이 쓰는 것: 홈 카드 정보, 묶음, 이름
import { store } from './store/index.js';
import { svg } from './util.js';
import { whoOf } from './char.js';
import { slotOf } from './day.js';
const fil = d => `<svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true">${d}</svg>`;
// 연인: 겹친 하트 둘, 친구: 두 사람, 나만: 자물쇠 달린 일기장
export const LI = {
  c: fil('<path d="M8.700 5.200c1.600 0 2.900.8 3.700 2 .8-1.200 2.100-2 3.700-2 2.600 0 4.600 2 4.600 4.600 0 4.300-4.700 7.500-7.700 9.200a1.200 1.200 0 01-1.200 0c-3-1.700-7.700-4.900-7.700-9.200 0-2.600 2-4.600 4.600-4.600z" transform="translate(-.4 -.2)"/>'),
  f: fil('<circle cx="8.600" cy="8.300" r="3.500"/><path d="M2.400 18.300c0-3.500 2.700-5.700 6.200-5.700s6.200 2.200 6.200 5.700c0 .8-.6 1.400-1.400 1.400H3.800c-.8 0-1.400-.6-1.400-1.400z"/><path d="M14.900 5.200a3.200 3.200 0 110 6.200 5 5 0 000-6.200zM16.700 19.700c.3-.4.4-.9.4-1.400 0-2.300-.9-4.200-2.400-5.500 3.700-.500 6.900 1.500 6.900 5.100 0 1-.8 1.800-1.800 1.800z"/>'),
  m: fil('<path fill-rule="evenodd" d="M6.200 3h10.600A2.200 2.200 0 0119 5.200v13.600a2.200 2.200 0 01-2.200 2.200H6.200A1.700 1.700 0 014.500 19.300V4.700C4.500 3.800 5.300 3 6.200 3zm5.800 4.200a2.700 2.700 0 00-2.700 2.700v.8a1.200 1.200 0 00-.8 1.200v2.700c0 .7.5 1.200 1.200 1.200h4.600c.7 0 1.200-.5 1.200-1.200v-2.700c0-.6-.3-1-.8-1.200v-.8A2.700 2.700 0 0012 7.200zm1.200 3.500h-2.400v-.8a1.200 1.200 0 012.400 0z"/>'),
};
export const GN = { c: '연인', f: '친구', m: '나만' };
let D = null, at = 0, going = null, mine = null; const subs = new Set();
// 다른 사람으로 로그인하거나 로그아웃하면 먼저 읽어 둔 것을 버린다
const same = () => { const u = store.me(), k = u ? `${u.id}:${!!u.guest}` : ''; if (k !== mine) { mine = k; D = null; at = 0; going = null; } };
export const deckNow = () => { same(); return D; };
export const getDeck = (max = 15e3) => { same(); if (D && Date.now() - at < max) return Promise.resolve(D); if (going) return going; const k = mine, p = going = store.deck().then(d => { if (k !== mine) return null; D = d; at = Date.now(); subs.forEach(f => f(d)); return d; }).catch(e => { console.warn(e); return D; }).finally(() => { if (going === p) going = null; }); return p; };
export const freshDeck = () => { at = 0; return going ? going.then(() => { at = 0; return getDeck(0); }) : getDeck(0); };
export const onDeck = f => { subs.add(f); return () => subs.delete(f); };
// 볼 수 있는 묶음. 친구 묶음은 나에게 보여주는 친구가 있거나 내가 보여주고 있을 때
export const groupsOf = d => d ? [d.mate && 'c', (d.pals.some(p => p.on) || d.share.f && d.share.to.length) && 'f', 'm'].filter(Boolean) : [];
export const sharesTo = (d, g) => !!d && (g === 'c' ? !!d.mate && d.share.c : g === 'f' ? d.share.f && d.share.to.length > 0 : true);
// 이번 시간에 그 사람이 올린 것 (나중 것)
export const nowOf = (d, id, g) => { const s = slotOf(Date.now()); return d.items.filter(m => m.pid === id && +new Date(m.slot) === s && (g === 'm' || !g || m[g])).at(-1) || null; };
// 처음 만난 날부터 며칠째 (사귄 날이 1일)
export const daysOf = since => { if (!since) return 0; const [y, m, d] = since.split('-').map(Number), a = new Date(y, m - 1, d), n = new Date(); n.setHours(0, 0, 0, 0); return Math.round((n - a) / 864e5) + 1; };
export const kday = (t = Date.now()) => new Date(+new Date(t) + 9 * 36e5).toISOString().slice(0, 10), hourOf = t => new Date(+new Date(t) + 9 * 36e5).getUTCHours(), dayMs = k => +new Date(k + 'T00:00:00+09:00');
export const faceWho = p => ({ ...whoOf(p), id: p.id, name: p.name || p.nickname || '' });
