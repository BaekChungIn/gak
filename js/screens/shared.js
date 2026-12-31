// 연인이나 친구가 나에게 보여준 추억 한 편: 그 사람이 올린 사진과 컷만 보인다
import { $, set, html, raw, I, fmt } from '../util.js';
import { store } from '../store/index.js';
import { go, back } from '../main.js';
import { av, palVars } from '../ui.js';
import { hourTxt } from '../day.js';
import { LI } from '../life.js';
import { viewer } from '../memory.js';
const cols = L => { const C = [[], []], H = [0, 0]; L.forEach(m => { const k = H[0] <= H[1] ? 0 : 1; C[k].push(m); H[k] += (m.h || 4) / (m.w || 3) + .03; }); return C; };
export const load = async r => { const d = await store.sharedMemory(r.id); if (!d) return null; const [a, b] = await Promise.all([store.memUrls(d.pics, true).catch(() => ({})), store.dayUrls(d.days, 't').catch(() => ({}))]); return { ...d, u: { ...a, ...b } }; };
export function mount(el, r, d) {
  el.className = 'mem'; if (!d) { set(el, html`<div class="empty" style="padding-top:26vh"><img src="art/h/cat.webp" alt=""><h3>지금은 볼 수 없는 추억이에요</h3><p>상대가 공개를 껐거나 지웠을 수 있어요.</p><button class="btn sm" id="bk">추억으로</button></div>`); $('#bk', el).onclick = () => go('/mem', { replace: true }); return; }
  const w = d.who, L = d.pics.map(m => ({ ...m, pid: w.id, name: w.nickname, re: [] })), dt = new Date(d.starts_at), D = { event: null, is_host: false, me: { id: null }, people: [{ ...w, name: w.nickname }] };
  set(el, html`<div class="mm" style="${raw(palVars(d.cover))}"><i class="mbg" aria-hidden="true"></i><header class="nv"><button class="gb1" id="bk" aria-label="뒤로">${raw(I.back)}</button></header><div class="pad mh"><p>${dt.getFullYear()}년 ${fmt.date(dt)}</p><h1>${d.title}</h1><div class="mhp">${av(w.avatar)}<small class="cut">${d.mate ? html`<i class="mhc">${raw(LI.c)}</i>` : ''}${w.nickname}님이 보여준 추억</small></div></div>
    ${d.days.length ? html`<section class="ms dyc"><div class="pad dyh"><h2>그날의 하루<small>${d.days.length}컷</small></h2></div><div class="dys">${d.days.map((m, i) => html`<button data-y="${i}" aria-label="${hourTxt(m.slot)}"><img src="${d.u[m.id] || ''}" alt="" loading="lazy"><b>${hourTxt(m.slot)}</b></button>`)}</div></section>` : ''}
    ${L.length ? html`<div class="mg ${L.length === 1 ? 'one' : ''}">${cols(L).map(C => html`<div>${C.map(m => html`<button data-p="${m.id}" style="aspect-ratio:${m.w || 3}/${m.h || 4}" aria-label="${w.nickname}님이 올린 사진"><img src="${d.u[m.id] || ''}" alt="" loading="lazy"></button>`)}</div>`)}</div>` : ''}</div>`);
  el.onclick = q => { const b = q.target.closest('button'); if (!b) return; const x = b.dataset; if (b.id === 'bk') return back('/mem'); if (x.p) return viewer('shared', L, L.findIndex(m => m.id === x.p), { people: D.people, ro: true }); if (x.y) import('../story.js').then(m => m.openStories(D, d.days, +x.y, { g: d.mate ? 'c' : 'f', ro: true })); };
  return () => { el.onclick = null; document.querySelectorAll('.mv').forEach(x => x.remove()); };
}
