// 일상 공유는 모임이 생긴 날 0시에(여는 사람이 '약속 날만'으로 고르면 그날 0시에) 열리고, 끝나는 날 24시에 닫힌다. 서버와 같은 셈 (한국 시간)
import { fmt } from './util.js';
import { whoOf } from './char.js';
const K9 = 9 * 36e5, DAY = 864e5, H = 36e5;
export const dayOf = t => Math.floor((+new Date(t) + K9) / DAY) * DAY - K9;
// from 여는 때, day 약속 날 0시, s 모이는 시각, z 끝나는 시각, to 닫히는 때
export const dayWin = e => { const s = +new Date(e.starts_at), z = +new Date(e.ends_at || s + 3 * H), day = dayOf(s); return { s, z: +new Date(e.ends_at || s + 5 * H), day, from: e.daily_from === 'now' && e.created_at ? Math.min(day, dayOf(e.created_at)) : day, to: dayOf(z - 1000) + DAY }; };
// isDay 지금 올릴 수 있나, onDay 약속 날인가
export const isDay = (e, now = Date.now()) => { const w = dayWin(e); return !!e.daily && e.status !== 'canceled' && now >= w.from && now < w.to; };
export const onDay = (e, now = Date.now()) => { const w = dayWin(e); return e.status !== 'canceled' && now >= w.day && now < w.to; };
// pre 아직 며칠 전 → go 가는 중 → start 막 시작 → on 하는 중 → end 끝났지만 아직 열림 → over 닫힘
export const phase = (e, now = Date.now()) => { const w = dayWin(e); return now < w.day ? 'pre' : now < w.s ? 'go' : now >= w.to ? 'over' : now < w.s + 6e5 ? 'start' : now < w.z ? 'on' : 'end'; };
export const slotOf = t => Math.floor(+new Date(t) / H) * H;
export const hourTxt = t => { const h = new Date(+new Date(t) + 9 * H).getUTCHours(); return `${h < 12 ? '오전' : '오후'} ${h % 12 || 12}시`; }; // 칸은 한국 시각으로 센다
const span = ms => { const m = Math.max(1, Math.round(ms / 6e4)), h = Math.floor(m / 60); return h ? `${h}시간${m % 60 ? ` ${m % 60}분` : ''}` : `${m}분`; };
// 큰 글씨 한 줄과 작은 글씨 한 줄
export function headOf(e, now = Date.now()) {
  const w = dayWin(e), p = phase(e, now), t = e.title, n = Math.round((w.day - dayOf(now)) / DAY); return p === 'pre' ? { p, a: `${t}까지`, b: `${n}일`, s: now < w.from ? `${fmt.near(w.day)}부터 같이 나눠요` : `만나기까지 ${n}일` } : p === 'go' ? { p, a: `${t}에`, b: '가는 중', s: `모임까지 ${span(w.s - now)}` } : p === 'start' ? { p, a: t, b: '모임 시작!', s: '1시간에 한 컷씩, 오늘을 같이 남겨요' } : p === 'on' ? { p, a: t, b: '하는 중', s: `${span(now - w.s)}째 같이 있어요` } : p === 'end' ? { p, a: t, b: '오늘 어땠어?', s: `${fmt.near(w.to - 1000)} 자정까지 올릴 수 있어요` } : { p, a: t, b: '그날의 우리', s: fmt.date(e.starts_at) };
}
// 얹은 것을 그릴 때 쓰는 사람 정보
// 나간 사람은 명단에 없다. 그럴 때는 그 컷을 올린 사람(cur)으로 본다
export const envOf = d => { const M = new Map(d.people.map(p => [p.id, whoOf(p)])), env = { cur: null, peer: id => M.get(id), who: id => M.get(id) || (env.cur ? M.get(env.cur) : undefined), map: null, url: () => env.map }; return env; };
