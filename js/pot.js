// 공개 팟 한 줄: 마감까지 남은 시간, 어디서 어디로, 관심
import { html, raw, I, fmt, buzz, toast } from './util.js';
import { store, why } from './store/index.js';
import { kindOf } from './kinds.js';
import { who } from './auth.js';
export const closesAt = e => +new Date(e.closes || e.close_at || e.starts_at);
// 마감 말: [글자, 급한지]
export function closeTxt(e, now = Date.now()) { const m = (closesAt(e) - now) / 6e4; if (e.status === 'closed' || m <= 0) return ['모집 마감', 'end']; if (m < 60) return [`${Math.max(1, Math.ceil(m))}분 뒤 마감`, 'hot']; if (m < 1440) return [`${Math.floor(m / 60)}시간 뒤 마감`, m < 360 ? 'hot' : '']; return [`${Math.floor(m / 1440)}일 뒤 마감`, '']; }
export const routeOf = e => { const to = e.meta_json?.destination || e.destination; return e.template_type === 'taxi' && to ? `${e.location_name} → ${to}` : e.location_name; };
const only = e => e.gender_filter === 'female_only' ? '여성만' : e.gender_filter === 'male_only' ? '남성만' : '';
export function potRow(e) { const k = kindOf(e), [t, c] = closeTxt(e), left = e.max_participants - e.going_count; return html`<article class="pt"><button class="ptb" data-e="${e.slug}"><img src="art/i/${k.icon}.webp" alt="" width="56" height="56" loading="lazy"><span class="grow"><span class="ptd"><b class="dl ${c}">${t}</b><small class="cut">${k.name}</small></span><strong>${e.title}</strong><span class="ptl cut">${fmt.near(e.starts_at)} ${fmt.time(e.starts_at)}, ${e.template_type === 'taxi' && e.title.includes(e.meta_json?.destination || '\n') ? `${e.location_name} 출발` : routeOf(e)}</span><small class="ptn">${[left > 0 ? `${left}자리 남음` : '꽉 참', only(e), e.likes ? `관심 ${e.likes}` : ''].filter(Boolean).join(', ')}</small></span></button>${e.mine ? html`<em class="mne">내 팟</em>` : html`<button class="hb" data-like="${e.slug}" aria-pressed="${!!e.liked}" aria-label="관심 있음">${raw(I.heart)}</button>`}</article>`; }
// 관심 켜고 끄기. 누르자마자 바뀌고, 실패하면 되돌린다
export async function flipLike(e, b, after) { if (!await who()) return; const on = !e.liked; e.liked = on; e.likes = Math.max(0, (e.likes || 0) + (on ? 1 : -1)); buzz(on ? [8, 30, 10] : 6); b?.setAttribute('aria-pressed', on); if (on) b?.classList.add('pop'); after?.(); try { e.likes = await store.like(e.slug, on); if (on) toast('관심 있음에 담았어요. 마감 전에 알려줄게요', 'cat'); } catch (x) { e.liked = !on; e.likes += on ? -1 : 1; b?.setAttribute('aria-pressed', !on); toast(why(x)); } after?.(); }
