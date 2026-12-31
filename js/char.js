// 캐릭터 그림 주소. 온몸 그림 하나(c_아이디.png)와 얼굴만 자른 그림(c_아이디_h.png)이 한 쌍이다
import { avSrc, avBg } from './ui.js';
export const HEAD = new Map(); // 데모에서 만든 것: 온몸 → 얼굴
export const isChar = a => /\/c_[\w-]+_h\.(png|webp)$/.test(a || '') || [...HEAD.values()].includes(a);
export const headUrl = u => HEAD.get(u) || String(u).replace(/\.(png|webp)$/, '_h.$1');
export const bodyUrl = a => { for (const [f, h] of HEAD) if (h === a) return f; return String(a).replace(/_h\.(png|webp)$/, '.$1'); };
// 얼굴을 사진 그대로 두기 전에 만든 캐릭터인지 (새 것은 이름이 c_v3 로 시작한다)
export const oldChar = u => /\/c_(?!v3)[\w-]+\.(png|webp)$/.test(u || '');
const own = a => /^([a-z]{2,12})(?:~[0-9a-f]{6})?$/.exec(a || '')?.[1];
// 이 사람의 온몸 그림: 오늘 만든 캐릭터 → 프로필에 쓴 캐릭터 → 우리 3D 캐릭터. 사진 프로필이면 null (얼굴 동그라미로 그린다)
export const fullOf = p => p?.char || (isChar(p?.avatar) ? bodyUrl(p.avatar) : own(p?.avatar) ? `art/i/${own(p.avatar)}.webp` : null);
export const faceOf = p => p?.char ? headUrl(p.char) : avSrc(p?.avatar);
export const whoOf = p => ({ name: p?.name || p?.nickname || '', src: faceOf(p), full: fullOf(p), bg: avBg(p?.avatar) });
