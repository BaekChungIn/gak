// 모임의 하루(/e/이름/day). 그림은 board.js 가 그린다
import { loadBoard, mountBoard } from '../board.js';
export const load = r => loadBoard(r).catch(e => { console.warn(e); return null; });
export const mount = (el, r, D) => mountBoard(el, r, D);
