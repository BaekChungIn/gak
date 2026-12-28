// 처음부터 꾸미기 어려울 때 고르는 밑그림. 전부 조각으로 되어 있어서 하나하나 바꿀 수 있다.
// nw: 꼼지락거리지 않는 조각 (한 덩어리로 맞춰 놓은 것)
import { bindBoard } from './board.js';
const S = (k, x, y, s, r = 0, o = {}) => ({ t: 'stk', k, x, y, s, r, ...o });
const T = (s, x, y, fs, f, c, o = {}) => ({ t: 'txt', s, x, y, fs, f, c, r: 0, ...o });
const B = (b, x, y, fs, f, c, o = {}) => T('', x, y, fs, f, c, { b, ...o });
const P = (u, x, y, s, a, r = 0, o = {}) => ({ t: 'img', u, x, y, s, a, r, slot: 1, ...o });
const G = (cx, cy, rot, list) => list.map(i => { const a = rot * Math.PI / 180, c = Math.cos(a), n = Math.sin(a); return { ...i, nw: 1, x: cx + i.x * c - i.y * n, y: cy + i.x * n + i.y * c, r: (i.r || 0) + rot }; });
const paper = (c, x = 'paper') => ({ t: 'paper', c, x });
const line = (x, y, s, c, a = .006, r = 0) => S('w:rect', x, y, s, r, { a, c, sd: 0 });

export const DESIGNS = [
  { id: 'hb', mv: 1, name: '생일 콜라주', cat: 'party', r: 1.25, glow: ['#ff8573', '#ffe08a', '#ffb3cd', '#a9dcf2'], make: () => ({ bg: paper('#ece4d4', 'crumple'), it: [
    S('w:grid', .295, .325, .66, -5, { c: '#fffef9' }), S('k:mirror', .84, .15, .40), S('k:mirror', .585, .075, .18), S('w:rect', .74, .965, .74, -4, { a: .72, c: '#c9142b' }),
    P('c:cat', .68, .755, .66, 1, 4, { fx: 'half', bd: 'cut', cz: 1.04 }), S('k:hat1', .665, .395, .215, 6), S('k:glasses', .672, .725, .33, 4),
    S('k:n2', .155, .745, .27, -8, { dn: 10 }), S('k:n7', .375, .845, .27, 7, { dn: 1 }), S('k:fheart', .115, 1.10, .17, -14, { c: '#d8142a' }),
    B('title', .055, .315, .17, 'dohyeon', '#1a1416', { bx: [.47, .36], r: -5, lh: 1.04, al: 'l' }), S('d:under', .27, .515, .42, -5, { c: '#d8142a', br: 'crayon', a: .34 }),
    B('dateE', .77, 1.165, .052, 'didot', '#fff', { r: -4, mx: .5 }), S('w:tape', .10, .045, .22, -38), S('d:starf', .93, .50, .11, 12, { c: '#d8142a' }), S('k:spark', .455, .615, .10)] }) },

  { id: 'four', mv: 1, name: '네컷 사진', cat: 'party', r: 1.32, glow: ['#ffb1cb', '#fff0b8', '#ff8fb6', '#c5e2ff'], make: () => ({ bg: { t: 'pat', p: 'gingham', c: ['#fff4f8', '#ff8fb6'], n: 11, x: 'paper' }, it: [
    ...G(.735, .71, 9, [S('w:strip', 0, 0, .40, 0, { a: 3.2, c: '#fffdf8' }), ...[['c:duck', '#8fd0ff'], ['c:chick', '#ffb1cd'], ['c:tofu', '#bfe8a8'], ['c:capy', '#ffd76b']].map(([u, fl], i) => P(u, 0, -.462 + i * .278, .345, .76, 0, { fl, sd: 0, cz: 1.05 }))]),
    ...G(.315, .63, -6, [S('w:strip', 0, 0, .46, 0, { a: 2.62, c: '#17131a' }), ...[['c:cat', '#ffd3e2'], ['c:raccoon', '#ffe58a'], ['c:gamza', '#b9e4ff'], ['c:sheep', '#d5c9ff']].map(([u, fl], i) => P(u, 0, -.462 + i * .262, .405, .62, 0, { fl, sd: 0, cz: 1.05 }))]),
    B('title', .5, 1.145, .20, 'gas', '#ff2f77', { st: 'sticker', c2: '#fff', bx: [.90, .29], r: -3, lh: 1.02 }), S('k:ribbon', .20, .08, .25, -14, { c: '#ff4f8b' }), S('d:heartf', .55, .30, .11, 14, { c: '#ff2f77' }), S('d:spark', .915, .10, .13, 8, { c: '#fff', lw: 9 }), S('k:fstar', .53, .86, .13, -10, { c: '#ffd34d' })] }) },

  { id: 'mag', name: '매거진', cat: 'party', r: 1.32, glow: ['#3a22c4', '#ff4f9a', '#b9a8ff', '#1a0f66'], make: () => ({ bg: { t: 'img', u: 'c:model', fl: '#2f1cb0', cz: .80, cy: -.10 }, slot: 1, it: [
    T('각', .05, .03, .34, 'myeong', '#fff', { al: 'l', va: 't' }), T('2026년 12월호', .955, .062, .032, 'ui', '#fff', { al: 'r' }), T('갈 사람만 보는 잡지', .955, .105, .032, 'ui', '#fff', { al: 'r' }),
    B('title', .055, 1.135, .17, 'black', '#fff', { al: 'l', va: 'b', bx: [.72, .34], lh: 1.03 }), B('dateK', .055, 1.185, .040, 'ui', '#fff', { al: 'l', mx: .5 }), B('place', .055, 1.243, .040, 'ui', '#fff', { al: 'l', mx: .55 }), S('w:rect', .84, 1.205, .225, 0, { a: .56, c: '#fff', sd: 0 }), S('w:bar', .84, 1.205, .19, 0, { a: .50, c: '#17131a' }), S('w:burst', .845, .80, .25, 14, { c: '#ff3d8a' }), B('dday', .845, .80, .072, 'black', '#fff', { r: 14, mx: .19 })] }) },

  { id: 'mail', name: '에어메일', cat: 'chill', r: .74, glow: ['#f7e6c4', '#ff9c8c', '#9cc0f0', '#fff4dd'], make: () => ({ bg: paper('#f8f0de'), fr: { k: 'air', c: '#dc3d36', c2: '#24539f' }, it: [
    S('w:post', .845, .185, .17, 3, { c: '#ff6b5e' }), S('w:mark', .70, .16, .30, -9, { c: '#2b3767', o: .8 }), S('w:pill', .185, .125, .215, 0, { a: .32, c: '#24539f', sd: 0 }), T('빠른 우편', .185, .126, .040, 'dohyeon', '#fff'),
    B('title', .08, .365, .165, 'pen', '#1d2a55', { al: 'l', bx: [.80, .24], r: -2, lh: .92 }), T('받는 사람', .47, .553, .034, 'dohyeon', '#dc3d36', { al: 'l' }), T('각 잡힌 너', .62, .553, .062, 'pen', '#1d2a55', { al: 'l' }),
    line(.69, .590, .46, '#24539f'), line(.69, .665, .46, '#24539f'), B('place', .47, .630, .056, 'pen', '#1d2a55', { al: 'l', mx: .45 }), T('보낸 사람', .08, .553, .034, 'dohyeon', '#24539f', { al: 'l' }), B('host', .08, .625, .062, 'pen', '#1d2a55', { al: 'l', mx: .22 }), S('c:heart', .355, .585, .13, -10, { bd: 'cut' })] }) },

  { id: 'form', name: '참석 신청서', cat: 'party', r: 1.32, glow: ['#4d7dff', '#c3d4ff', '#ff9c9c', '#8fb2ff'], make: () => ({ bg: { t: 'pat', p: 'check', c: ['#2d62ff', '#3a6dff'], n: 14, x: 'paper' }, it: [
    S('w:form', .52, .70, .86, 3, { a: 1.36, c: '#e9e5dc' }), ...G(.50, .672, -2, [S('w:form', 0, 0, .86, 0, { a: 1.36 }), T('참석 신청서', -.345, -.482, .094, 'song', '#17131a', { ls: .05, al: 'l' }), T('제2026-1231호', -.345, -.402, .024, 'mono', '#555', { al: 'l' }),
      P('c:gamza', .285, -.462, .150, 1.22, 0, { fl: '#a9cdf5', sd: 0, cz: 1.02 }),
      ...['모임명', '일시', '장소', '연 사람', '사유'].map((t, i) => T(t, -.27, -.249 + i * .1298, .036, 'myeong', '#17131a')),
      B('title', -.145, -.249, .060, 'pen', '#123a9c', { al: 'l', bx: [.48, .10], lh: .95 }), B('dateK', -.145, -.119, .056, 'pen', '#123a9c', { al: 'l', mx: .47 }), B('place', -.145, .010, .056, 'pen', '#123a9c', { al: 'l', mx: .47 }), B('host', -.145, .140, .056, 'pen', '#123a9c', { al: 'l', mx: .47 }), T('안 가면 손해라서', -.145, .270, .056, 'pen', '#123a9c', { al: 'l', mx: .47 }),
      T('위와 같이 참석을 신청하오니 각 잡아 주시기 바랍니다.', 0, .425, .026, 'myeong', '#17131a'), B('dateK', 0, .490, .028, 'myeong', '#17131a')]),
    S('w:okay', .775, 1.105, .27, -14, { tx: '승인' }), S('k:clip', .60, .105, .085, 6, { c: '#ff5a5a' })] }) },

  { id: 'album', mv: 1, name: '앨범 커버', cat: 'play', r: 1, glow: ['#ff6a3c', '#ffd08a', '#ff9fb0', '#b39bff'], make: () => ({ bg: paper('#ff4a17'), it: [
    B('title', .5, .05, .40, 'gas', '#170a05', { bx: [.91, .41], va: 't', lh: .95 }), P('c:raccoon', .55, .755, .66, 1, -4, { fx: 'half', sd: 0 }),
    B('dateE', .045, .945, .034, 'ui', '#170a05', { al: 'l' }), B('place', .955, .945, .034, 'ui', '#170a05', { al: 'r', mx: .42 }), S('w:burst', .155, .655, .21, -12, { c: '#fff' }), B('dday', .155, .655, .060, 'black', '#ff4a17', { r: -12, mx: .16 })] }) },

  { id: 'disco', name: '디스코 밤', cat: 'party', r: 1.25, glow: ['#3a0f6b', '#ff4fb0', '#6b8cff', '#1a0633'], make: () => ({ bg: { t: 'pat', p: 'ray', c: ['#1c0838', '#34105f'], cy: .33, x: 'paper' }, it: [
    S('w:string', .5, .06, .30, 0, { a: .8, c: '#a78bd8' }), S('k:mirror', .5, .43, .60, 0, { c: '#ffb3e0' }), S('w:string', .155, -.02, .20, 0, { a: 1.2, c: '#a78bd8' }), S('k:mirror', .155, .20, .20, 0, { c: '#a9c4ff' }), S('w:string', .87, .02, .20, 0, { a: 1.9, c: '#a78bd8' }), S('k:mirror', .87, .30, .15, 0, { c: '#d9b8ff' }),
    S('w:shine', .40, .30, .16), S('w:shine', .645, .52, .10), S('w:shine', .20, .155, .07), S('w:shine', .885, .275, .06),
    B('title', .5, .91, .26, 'fat', '#ff8fd0', { st: 'foil', bx: [.90, .36], lh: 1.02 }), B('dateE', .055, 1.185, .058, 'cond', '#ffe1f4', { al: 'l', mx: .42 }), B('time', .945, 1.185, .054, 'black', '#ffe1f4', { al: 'r', mx: .4 })] }) },

  { id: 'lock', name: '잠금화면', cat: 'drink', r: 1.5, glow: ['#ff9a5c', '#5a7bff', '#ffd9b0', '#c56bff'], make: () => ({ bg: { t: 'grad', c: ['#4f6bff', '#ff8f5a', '#ff6fa8', '#8a5cff'], sd: 9 }, it: [
    B('dateK', .5, .155, .056, 'ui', '#fff', { mx: .7 }), B('hm', .5, .315, .29, 'wide', '#fff', { mx: .84 }), P('c:beer', .5, .755, .50, 1, -5, { bd: 'cut' }),
    ...G(.5, 1.115, 0, [S('w:pill', 0, 0, .88, 0, { a: .205, c: '#ffffff', o: .92 }), S('c:gak', -.355, 0, .125, 0, { sd: 0 }), B('host', -.265, -.032, .040, 'ui', '#17131a', { al: 'l', mx: .4 }), B('title', -.265, .030, .044, 'ui', '#17131a', { al: 'l', mx: .62 }), T('지금', .395, -.032, .030, 'ui', '#8a8590', { al: 'r' })]),
    ...G(.5, 1.32, 0, [S('w:pill', 0, 0, .88, 0, { a: .205, c: '#ffffff', o: .92 }), S('c:taxi', -.355, 0, .125, 0, { sd: 0 }), T('위치', -.265, -.032, .040, 'ui', '#17131a', { al: 'l' }), B('place', -.265, .030, .044, 'ui', '#17131a', { al: 'l', mx: .62 })])] }) },

  { id: 'note', mv: 1, name: '낙서장', cat: 'chill', r: 1.25, glow: ['#fff3a8', '#ffd1e0', '#b4d2ff', '#fffbe6'], make: () => ({ bg: paper('#fffef6', 'grid'), it: [
    S('d:ring', .50, .415, .92, -2, { a: .52, c: '#ff4a4a', br: 'crayon', lw: 2.4 }), B('title', .5, .415, .26, 'pen', '#1d3fbf', { bx: [.72, .36], lh: .86, r: -4 }),
    S('d:arrow', .175, .815, .22, 78, { c: '#1d3fbf', lw: 4.4 }), B('dateK', .335, .775, .078, 'gaegu', '#1b1a22', { al: 'l', st: 'mark', c2: '#ffe45c', mx: .56 }), B('time', .335, .885, .078, 'gaegu', '#1b1a22', { al: 'l', mx: .5 }), B('place', .335, .995, .078, 'gaegu', '#1b1a22', { al: 'l', st: 'mark', c2: '#ffc2d6', mx: .60 }),
    S('d:cheers', .165, 1.065, .23, -6, { c: '#1d3fbf', lw: 4 }), S('d:star2', .125, .125, .15, -10, { c: '#ffb300', br: 'crayon', lw: 6 }), S('d:smile', .885, .125, .145, 10, { c: '#1d3fbf', lw: 5 }), S('d:flower', .68, .095, .13, 0, { c: '#ff6fa0', br: 'crayon', lw: 6 }), S('d:bolt', .37, .095, .10, 8, { c: '#ff4a4a', lw: 6 }), S('d:heart2', .895, 1.145, .13, 12, { c: '#ff4a4a', br: 'crayon', lw: 5 }), S('d:loop', .56, 1.14, .20, 0, { c: '#1b1a22', lw: 3.4 }), S('d:spark', .925, .735, .09, 0, { c: '#ffb300', lw: 7 })] }) },

  { id: 'bear', name: '리본 곰돌이', cat: 'chill', r: 1.25, glow: ['#ffc3d6', '#fff4f7', '#c98b6b', '#ff9dbd'], make: () => ({ bg: { t: 'pat', p: 'gingham', c: ['#fff8fa', '#ffbfd2'], n: 15, x: 'paper' }, fr: { k: 'scallop', c: '#fff' }, it: [
    S('w:lace', .5, .465, .78), S('w:dot', .5, .465, .545, 0, { c: '#ffdbe6', sd: 0 }), P('k:bear', .5, .435, .37, 1.328, 0, { sd: 0 }), S('k:ribbon', .5, .625, .27, 0, { c: '#ff6f9d' }), S('k:ribbon', .165, .175, .215, -18, { c: '#ff9dbd' }), S('k:ribbon', .835, .175, .215, 18, { c: '#ff9dbd' }),
    B('title', .5, .955, .165, 'serif', '#a8375c', { bx: [.76, .24], lh: 1.08 }), B('dateE', .5, 1.13, .062, 'script', '#c9557b', { mx: .5 }), S('k:berry', .115, .80, .10, -14), S('k:berry', .885, .80, .10, 16), S('d:heartf', .20, 1.13, .055, -10, { c: '#ff6f9d' }), S('d:heartf', .80, 1.13, .055, 10, { c: '#ff6f9d' })] }) },

  { id: 'cut', mv: 1, name: '글자 오리기', cat: 'party', r: 1, glow: ['#a9d5f5', '#ffe58a', '#ffa99c', '#d5e9ff'], make: () => ({ bg: paper('#a9d5f5', 'crumple'), it: [
    S('w:scrap', .24, .80, .56, -10, { c: '#ffe14a', a: .62 }), S('w:scrap', .80, .19, .56, 8, { c: '#ff5a4a', a: .56 }), B('title', .5, .405, .24, 'black', '#111', { st: 'ransom', bx: [.88, .52], r: -2 }),
    P('c:cat', .185, .835, .34, 1, -8, { fx: 'bw', bd: 'cut' }), S('k:lips', .835, .105, .22, 10), S('k:hat3', .185, .665, .105, -12, { c: '#ff4d6d' }), B('date', .40, .800, .066, 'mono', '#111', { al: 'l', st: 'label', c2: '#fff', r: 2 }), B('place', .40, .905, .050, 'mono', '#fff', { al: 'l', st: 'label', c2: '#111', r: -1.5, mx: .54 }), S('d:starf', .10, .115, .15, -12, { c: '#fff', br: 'crayon' }), S('w:tape', .56, .07, .20, -6, { c: '#fff2c2' })] }) },

  { id: 'wine', name: '와인 라벨', cat: 'drink', r: 1.36, glow: ['#2f4a3a', '#7a2036', '#c9a06a', '#16291f'], make: () => ({ bg: paper('#16291f'), it: [
    S('w:label', .5, .70, .80, 0, { a: 1.52 }), P('c:wine', .5, .345, .32, 1, 0, { fx: 'duo', c1: '#4a0a1a', c2: '#f6e4cc', sd: 0 }), T('각 양조장', .5, .555, .032, 'serif', '#5a2a1c', { ls: .16 }),
    B('title', .5, .745, .175, 'song', '#4a0a1a', { bx: [.62, .27], lh: 1.08 }), line(.5, .925, .56, '#5a2a1c', .005), B('dateE', .5, .977, .046, 'didot', '#5a2a1c', { mx: .6 }), B('place', .5, 1.05, .042, 'serif', '#5a2a1c', { mx: .6 }), T('한 잔만 하자고 한 게 맞습니다', .5, 1.145, .027, 'serif', '#7a4a34'), S('k:seal', .83, 1.20, .22, -10, { c: '#a3152e' }), T('각', .83, 1.202, .075, 'myeong', '#5e0818', { r: -10 })] }) },

  { id: 'daisy', name: '들꽃', cat: 'chill', r: 1.25, glow: ['#dcebb4', '#fffdf0', '#ffd34d', '#9fc77e'], make: () => ({ bg: paper('#eef3dc'), it: [
    ...[[.07, .07, .25, 10], [.27, .02, .17, 40], [.46, .055, .13, 0], [.70, .02, .20, 70], [.93, .10, .27, 20], [.985, .33, .16, 50], [.965, .52, .11, 10], [.03, .28, .15, 80], [.055, .455, .10, 30], [.02, .72, .13, 0], [.055, .95, .22, 60], [.16, 1.17, .27, 15], [.385, 1.225, .17, 35], [.57, 1.19, .12, 5], [.76, 1.215, .21, 80], [.955, 1.13, .26, 40], [.985, .88, .15, 10]].map(([x, y, s, r]) => S('k:daisy', x, y, s, r)),
    B('title', .5, .485, .22, 'serif', '#2f4a22', { bx: [.72, .48], lh: 1.14 }), S('d:under', .5, .80, .24, 0, { a: .34, c: '#e0b01e', lw: 5 }), B('dateK', .5, .895, .050, 'serif', '#4f6a3c', { mx: .6 }), B('place', .5, .970, .050, 'serif', '#4f6a3c', { mx: .6 })] }) },

  { id: 'eight', name: '8볼 클럽', cat: 'play', r: 1.25, glow: ['#0b6b4c', '#f4e9c9', '#111111', '#3fae83'], make: () => ({ bg: paper('#0b6b4c', 'crumple'), fr: { k: 'check', c: '#f6edd2' }, it: [
    S('d:star2', .20, .215, .16, -14, { c: '#f6edd2', br: 'crayon', lw: 5 }), S('k:eight', .5, .415, .54, -8), B('title', .5, .875, .30, 'black', '#f6edd2', { bx: [.80, .34], lh: 1.02 }), S('d:burst', .795, .205, .17, 38, { c: '#f6edd2', br: 'crayon', lw: 6 }), B('dateE', .5, 1.112, .056, 'cond', '#ffd23e', { mx: .7 }), S('k:spark', .285, .625, .09), S('k:spark', .745, .58, .07)] }) },

  { id: 'scrap', mv: 1, name: '스크랩북', cat: 'chill', r: 1.25, glow: ['#d8b283', '#ffe9c0', '#a9c8ea', '#f0a68c'], make: () => ({ bg: paper('#c9a478', 'crumple'), it: [
    S('w:lines', .68, .40, .58, 7, { a: 1.18 }), S('w:film', .47, 1.03, 1.12, -7), ...G(.47, 1.03, -7, [['c:coffee', '#e8c9a0'], ['c:base', '#a8c8a0'], ['c:cat', '#e0a8a8']].map(([u, fl], i) => P(u, (i - 1) * .366, 0, .34, .755, 0, { fl, fx: 'warm', sd: 0 }))),
    P('c:gamza', .295, .43, .47, 1, -7, { fl: '#9fc6e8', bd: 'polaroid', fx: 'warm' }), B('date', .305, .695, .052, 'pen', '#2a2420', { r: -7, mx: .4 }), S('w:tape', .31, .13, .22, -4, { c: '#f7e4b0' }), B('title', .745, .345, .16, 'pen', '#2a2420', { bx: [.36, .36], r: 7, lh: .92 }), S('d:heart2', .83, .62, .11, 14, { c: '#d8342a', br: 'crayon', lw: 5 }), S('w:tapeS', .83, .105, .20, 32, { c: '#7fb2ea' }), S('k:daisy', .10, .80, .17, 12), S('w:ticket', .80, .80, .34, 12, { c: '#ff6a55' })] }) },

  { id: 'taxi', mv: 1, name: '택시 각', cat: 'move', r: 1.12, glow: ['#ffc800', '#111111', '#fff2b0', '#ff9d1c'], make: () => ({ bg: paper('#ffcb12'), fr: { k: 'check', c: '#14110a' }, it: [
    B('title', .5, .275, .24, 'black', '#14110a', { bx: [.78, .28], lh: 1.02 }), P('c:taxi', .5, .645, .56, 1, 0, { bd: 'cut' }), S('d:burst', .16, .60, .12, -80, { c: '#14110a', lw: 7 }), S('w:pill', .5, .955, .80, 0, { a: .145, c: '#14110a' }), B('place', .5, .957, .056, 'dohyeon', '#ffcb12', { mx: .72 })] }) },

  { id: 'wanted', name: '수배 전단', cat: 'play', r: 1.3, glow: ['#d3a467', '#f6e2b4', '#e58a5c', '#c7b08a'], make: () => ({ bg: paper('#7d5230', 'crumple'), it: [
    S('w:kraft', .5, .645, .90, -1.5, { a: 1.33 }), ...G(.5, .645, -1.5, [T('수  배', 0, -.445, .19, 'myeong', '#2a130a'), line(0, -.325, .72, '#2a130a', .012), P('c:raccoon', 0, -.06, .52, .92, 0, { fl: '#d9bd86', fx: 'half', sd: 0 }), B('title', 0, .295, .125, 'black', '#2a130a', { bx: [.76, .19], lh: 1.04 }), B('date', 0, .435, .046, 'myeong', '#2a130a', { suf: ' 도주 예정', mx: .7 }), B('place', 0, .50, .046, 'myeong', '#2a130a', { pre: '최종 목격지 ', mx: .74 })]), S('w:okay', .805, .745, .22, 16, { tx: '도둑', c: '#c0182a' }), S('w:magnet', .5, .072, .06, 0, { c: '#d8342a' })] }) },

  { id: 'card', mv: 1, name: '용병 구함', cat: 'play', r: 1.3, glow: ['#2f66ff', '#d9ff57', '#7fa4ff', '#1550ff'], make: () => ({ bg: { t: 'pat', p: 'ray', c: ['#1550ff', '#2f66ff'], cy: .5, x: 'paper' }, it: [
    T('용병\n구함', .5, .045, .50, 'gas', '#d9ff57', { va: 't', lh: .98, bx: [.94, .92] }), P('c:ball', .55, .735, .62, 1, -8, { bd: 'cut' }), S('w:rect', .5, 1.165, 1.06, 0, { a: .27, c: '#fff', sd: 0 }), B('title', .05, 1.120, .072, 'black', '#0a1f7a', { al: 'l', mx: .64 }), B('place', .05, 1.215, .038, 'ui', '#0a1f7a', { al: 'l', mx: .64 }), B('dday', .95, 1.165, .105, 'cond', '#1550ff', { al: 'r', mx: .26 }), S('d:bolt', .13, .84, .16, -10, { c: '#d9ff57', lw: 7 }), S('d:burst', .905, .53, .13, 40, { c: '#fff', lw: 7 })] }) },

  { id: 'fan', mv: 1, name: '직관 티켓', cat: 'fan', r: 1.2, glow: ['#ff9a86', '#ffeac8', '#9ab8f0', '#ffc9b0'], make: () => ({ bg: paper('#efe6d3', 'crumple'), it: [
    S('w:bunt', .5, .12, 1.06, 0, { c: '#e63a2e' }), B('title', .5, .395, .20, 'dohyeon', '#1b1518', { bx: [.88, .24], lh: 1.02 }), S('w:ticket', .47, .825, .90, -9, { c: '#1e3f8f', a: .44 }), S('w:ticket', .53, .765, .90, 5, { c: '#e63a2e', a: .44 }), P('c:base', .215, 1.03, .38, 1, -12, { bd: 'cut' }), B('dateE', .945, 1.085, .062, 'cond', '#1b1518', { al: 'r', mx: .5 }), B('place', .945, 1.155, .048, 'dohyeon', '#1b1518', { al: 'r', mx: .52 }), S('c:fire', .885, .60, .18, 10, { bd: 'cut' })] }) },

  { id: 'queue', mv: 1, name: '대기번호', cat: 'move', r: 1.25, glow: ['#ff8a5c', '#ffe0a0', '#ffb4c4', '#ffd9c4'], make: () => ({ bg: paper('#ff6a3d'), it: [
    ...G(.5, .62, 3, [S('w:slip', 0, 0, .70, 0, { a: 1.52 }), T('대기번호', 0, -.462, .048, 'dohyeon', '#1a1517', { ls: .06 }), T('001', 0, -.262, .26, 'cond', '#1a1517'), line(0, -.085, .56, '#1a1517', .008), B('title', 0, .035, .115, 'black', '#1a1517', { bx: [.56, .17], lh: 1.06 }), B('dateK', 0, .185, .040, 'mono', '#1a1517', { mx: .56 }), B('place', 0, .245, .040, 'mono', '#1a1517', { mx: .56 }), S('w:bar', 0, .395, .46, 0, { a: .30 })]),
    P('c:tofu', .855, 1.06, .34, 1, 8, { bd: 'cut' }), P('c:tofu', .125, .985, .25, 1, -10, { bd: 'cut' }), S('d:bang', .895, .80, .12, 14, { c: '#fff', lw: 9 }), S('d:burst', .10, .13, .15, -34, { c: '#fff', lw: 8 })] }) },

  { id: 'bill', mv: 1, name: '영수증', cat: 'drink', r: 1.3, glow: ['#cbbcff', '#ffd0e6', '#fff0c4', '#b3d4ff'], make: () => ({ bg: { t: 'pat', p: 'dots', c: ['#cbbcff', '#e2d9ff'], n: 9, x: 'paper' }, it: [
    ...G(.5, .645, -3, [S('w:slip', 0, 0, .74, 0, { a: 1.56 }), B('title', 0, -.415, .125, 'dohyeon', '#1a1517', { bx: [.60, .20], lh: 1.05 }), T('- - - - - - - - - - - - - - - - - -', 0, -.275, .036, 'mono', '#1a1517', { mx: .62 }), T('즐거움\n수다\n지각비', -.30, -.145, .044, 'mono', '#1a1517', { al: 'l', lh: 1.62 }), T('무제한\n리필\n본인 부담', .30, -.145, .044, 'mono', '#1a1517', { al: 'r', lh: 1.62 }), T('- - - - - - - - - - - - - - - - - -', 0, -.010, .036, 'mono', '#1a1517', { mx: .62 }), T('합계', -.30, .078, .084, 'black', '#1a1517', { al: 'l' }), T('N/1', .30, .078, .100, 'cond', '#1a1517', { al: 'r' }), B('dateK', 0, .205, .042, 'mono', '#1a1517', { mx: .58 }), B('place', 0, .27, .042, 'mono', '#1a1517', { mx: .58 }), S('w:bar', 0, .405, .48, 0, { a: .28 })]),
    S('c:ramen', .865, .165, .28, 12, { bd: 'cut' }), S('c:coin', .13, 1.08, .25, -12, { bd: 'cut' }), S('d:smile', .915, .83, .13, 10, { c: '#6b4be0', lw: 6 })] }) },

  { id: 'mesh', mv: 1, name: '번진 색', cat: 'drink', r: 1, glow: ['#ff7a5c', '#8fe3b4', '#ffe66b', '#ff9fd0'], make: () => ({ bg: { t: 'grad', c: ['#ff8f6b', '#8fe3b4', '#ffe66b', '#ff8fc4'], sd: 6 }, it: [
    B('title', .055, .06, .20, 'black', '#17131a', { al: 'l', va: 't', bx: [.89, .32], lh: 1.02 }), P('c:beer', .60, .655, .60, 1, -4, { bd: 'cut' }), B('dateK', .055, .935, .050, 'ui', '#17131a', { al: 'l', mx: .5 }), S('d:spark', .885, .455, .11, 10, { c: '#17131a', lw: 6 }), S('d:loop', .20, .66, .24, -14, { c: '#17131a', lw: 5 })] }) },

  { id: 'rep', name: '글자 포스터', cat: 'drink', r: 1.25, glow: ['#8ea0ff', '#f6f3ec', '#ffb0dc', '#bfd0ff'], make: () => ({ bg: paper('#f6f3ec'), it: [
    ...[.125, .320, .515, .710, .905].map((y, i) => B('title', .5, y, .20, 'black', '#2340ff', { mx: .92, ...(i === 2 ? {} : { st: 'outline' }) })), P('c:heart', .5, .515, .46, 1, -6, { bd: 'cut' }), B('dateK', .045, 1.085, .056, 'dohyeon', '#2340ff', { al: 'l', mx: .6 }), B('place', .045, 1.165, .056, 'dohyeon', '#2340ff', { al: 'l', mx: .7 }), S('d:starf', .90, 1.125, .11, 10, { c: '#2340ff' })] }) },

  { id: 'quad', mv: 1, name: '네 칸', cat: 'fan', r: 1, glow: ['#ff8fb4', '#ffe07a', '#7fd9c6', '#9fb0ff'], make: () => ({ bg: paper('#17131a', 'flat'), it: [
    P('c:mic', .249, .249, .492, 1, 0, { fl: '#ff7aa8', sd: 0, nw: 1 }), P('c:star', .751, .249, .492, 1, 0, { fl: '#ffd23e', sd: 0, nw: 1 }), P('c:camera', .249, .751, .492, 1, 0, { fl: '#36c2a8', sd: 0, nw: 1 }), P('c:heart', .751, .751, .492, 1, 0, { fl: '#6f8bff', sd: 0, nw: 1 }), S('w:burst', .5, .5, .47, 8, { c: '#fff' }), B('title', .5, .48, .13, 'black', '#17131a', { bx: [.31, .20], r: -4, lh: 1.04 }), B('date', .5, .608, .036, 'ui', '#17131a', { r: -4, mx: .26 })] }) },

  { id: 'photo', name: '사진 한 장', cat: 'chill', r: 1.25, glow: ['#f6d9d6', '#d8344a', '#fff3ee', '#9fc08a'], make: () => ({ bg: { t: 'img', u: 'k:tulip', fl: '#f6d9d6', cz: .345, cy: .1 }, slot: 1, it: [
    B('title', .5, .165, .15, 'serif', '#5c1420', { bx: [.84, .20], lh: 1.1 }), B('dateK', .07, 1.175, .040, 'serif', '#5c1420', { al: 'l', mx: .42 }), B('place', .93, 1.175, .040, 'serif', '#5c1420', { al: 'r', mx: .42 })] }) },

  { id: 'bomb', mv: 1, name: '스티커 폭탄', cat: 'party', r: 1, glow: ['#ff4f8f', '#ffe04a', '#5ec8ff', '#a6f08c'], make: () => ({ bg: { t: 'pat', p: 'check', c: ['#fff', '#1a1517'], n: 10 }, it: [
    ...[['cat', .16, .15, .30, -12], ['beer', .84, .13, .28, 12], ['heart', .50, .09, .20, 6], ['duck', .10, .47, .26, 8], ['fire', .91, .42, .25, -8], ['mic', .14, .82, .29, -16], ['cherry', .86, .83, .29, 10], ['star', .39, .90, .22, -8], ['ramen', .63, .885, .24, 8], ['cake', .325, .205, .22, 10], ['disco', .665, .215, .21, -6]].map(([k, x, y, s, r]) => S('c:' + k, x, y, s, r, { bd: 'cut' })),
    B('title', .5, .515, .26, 'fat', '#ff2f77', { st: 'sticker', c2: '#fff', bx: [.72, .36], lh: 1.02, r: -4 }), B('date', .5, .745, .052, 'dohyeon', '#fff', { st: 'label', c2: '#1a1517', r: -4 })] }) },

  { id: 'fridge', mv: 1, name: '냉장고 메모', cat: 'chill', r: 1.2, glow: ['#c4dbe2', '#fff0a0', '#ffc0b8', '#e4eff2'], make: () => ({ bg: { t: 'grad', c: ['#cfdde1', '#dfe9ec', '#c3d4d9', '#d6e3e7'], st: 1 }, it: [
    S('w:memo', .325, .43, .56, -4, { c: '#ffe66b' }), B('title', .325, .45, .17, 'pen', '#2a2420', { bx: [.44, .38], r: -4, lh: .90 }), S('w:magnet', .325, .175, .10, 0, { c: '#ff4d4d' }), P('c:capy', .765, .33, .36, 1, 6, { fl: '#ffb7a0', bd: 'polaroid' }), S('w:magnet', .765, .125, .085, 0, { c: '#2f6bff' }), S('w:grid', .62, .915, .62, 3, { a: .56 }), B('dateK', .62, .865, .068, 'pen', '#2a2420', { r: 3, mx: .5 }), B('place', .62, .965, .068, 'pen', '#2a2420', { r: 3, mx: .5 }), S('w:magnet', .62, .755, .08, 0, { c: '#17a673' }), S('k:berry', .145, .92, .15, -10), S('k:fheart', .15, 1.10, .11, 8, { c: '#ff4d4d' })] }) },

  { id: 'blank', name: '백지', cat: 'chill', r: 1.25, glow: ['#ffffff', '#e9e4f5', '#ffe3ea', '#e2f1ff'], make: () => ({ bg: paper('#fbfaf6'), it: [B('title', .5, .62, .16, 'dohyeon', '#17131a', { bx: [.80, .60], lh: 1.06 })] }) },
];

// ── 깔끔한 디자인: 그림 한 장이 화면 위를 꽉 채우고, 제목은 진짜 글자로 그 위에 얹는다 ──
// on: 글자색(w 흰색, b 검정), tf 제목 글꼴, tc 제목 색, dim 배경을 얼마나 가라앉힐지
const back = (u, o = {}) => ({ t: 'img', u: 'b:' + u, gr: 0, ...o });
const FULL = [
  { id: 'fcake', name: '핑크 케이크', cat: 'party', on: 'b', tf: 'hahm', tc: '#7a2440', glow: ['#f7c3d2', '#fff0f3', '#f2a9bf', '#ffe3ea'], say: '내 생일인데 올 각?', make: () => ({ bg: back('silkp'), it: [P('c:cake', .5, .50, .74, 1, 0)] }) },
  { id: 'fnew', name: '불꽃놀이', cat: 'party', on: 'w', tf: 'song', dim: .18, glow: ['#1d1a52', '#5a2b83', '#ffd27a', '#ff7fa8'], say: '새해 카운트다운', make: () => ({ bg: back('night', { cy: -1 }), it: [] }) },
  { id: 'fsun', name: '창가 햇살', cat: 'chill', on: 'b', tf: 'serif', tc: '#5a4334', glow: ['#e2d3c1', '#fff3e2', '#cdb7a5', '#efe4d6'], say: '우리 집에서 브런치', make: () => ({ bg: back('sun', { cy: -1 }), it: [] }) },
  { id: 'fbow', name: '리본', cat: 'party', on: 'b', tf: 'light', tc: '#6b4b3a', glow: ['#ecd9c6', '#fff8ee', '#d9bda3', '#f6eadc'], say: '초대합니다', make: () => ({ bg: back('silkc'), it: [S('k:ribbon', .5, .52, .66, 0, { c: '#d9203f' })] }) },
  { id: 'fwine', name: '와인 새틴', cat: 'drink', on: 'w', tf: 'song', dim: .16, glow: ['#5e0a1c', '#a01f3a', '#2a040c', '#7d0f26'], say: '와인 한잔 각?', make: () => ({ bg: back('silkw'), it: [P('c:wine', .5, .50, .72, 1, 0)] }) },
  { id: 'fpool', name: '물결', cat: 'play', on: 'b', tf: 'ui', tc: '#063b52', glow: ['#8fe3ea', '#c9f6f6', '#49b9d6', '#a9ecf0'], say: '풀파티 각', make: () => ({ bg: back('pool'), it: [] }) },
  { id: 'fclub', name: '블랙 디스코', cat: 'party', on: 'w', tf: 'didot', dim: .2, glow: ['#101014', '#2a2a32', '#4a4a55', '#0a0a0c'], say: '오늘 밤 춤출 각', make: () => ({ bg: back('silkk'), it: [S('w:string', .5, .06, .30, 0, { a: .55, c: '#8a8a94' }), S('k:mirror', .5, .50, .62)] }) },
  { id: 'fdusk', name: '노을 바다', cat: 'chill', on: 'w', tf: 'serif', dim: .32, glow: ['#e7a9c4', '#ffb59a', '#9d9ad6', '#5c6fb0'], say: '바다 보러 갈 각?', make: () => ({ bg: back('dusk', { cy: .4 }), it: [] }) },
  { id: 'fmart', name: '칵테일', cat: 'drink', on: 'b', tf: 'inst', tc: '#7a1f2a', glow: ['#ffe3d0', '#ffc2ae', '#ffd9e6', '#fff1e2'], say: '홈파티 각', make: () => ({ bg: { t: 'grad', c: ['#ffd9c2', '#ffb6a6', '#ffe9d2', '#ffc6d8'], st: 1, sd: 8 }, it: [S('k:martini', .5, .50, .60)] }) },
  { id: 'forange', name: '노을 유리', cat: 'drink', on: 'b', tf: 'ui', tc: '#5a1420', glow: ['#ffcfb0', '#ff9d7e', '#f3a9cf', '#d6c8ff'], say: '퇴근하고 한잔 각?', make: () => ({ bg: back('reedo'), it: [] }) },
  { id: 'ftulip', name: '튤립', cat: 'chill', on: 'b', tf: 'serif', tc: '#2f4a6b', glow: ['#c8dcf0', '#f6fbff', '#9fbcdc', '#e2edf8'], say: '봄 소풍 갈 각?', make: () => ({ bg: back('silkb'), it: [S('k:tulip', .31, .60, .27, -15), S('k:tulip', .70, .60, .27, 14), S('k:tulip', .5, .54, .32, 0)] }) },
  { id: 'fgold', name: '연말 금빛', cat: 'party', on: 'w', tf: 'hahm', dim: .18, glow: ['#3b2016', '#a3662f', '#1a0f12', '#6b4020'], say: '올해도 고생했다, 송년회', make: () => ({ bg: back('bokg'), it: [S('k:n2', .20, .50, .22, -7), S('k:n0', .40, .50, .21, 4), S('k:n2', .60, .50, .22, -3), S('k:n7', .80, .50, .21, 7)] }) },
  { id: 'fpearl', name: '진주 하트', cat: 'party', on: 'b', tf: 'inst', tc: '#4b3a72', glow: ['#e9e0ff', '#ffe3ee', '#d3ecff', '#fff3df'], say: '브라이덜 샤워', make: () => ({ bg: back('pearl'), it: [P('c:heart', .5, .50, .62, 1, 0), S('k:spark', .80, .26, .13), S('k:spark', .20, .74, .09)] }) },
  { id: 'fblue', name: '파란 유리', cat: 'play', on: 'w', tf: 'wide', dim: .2, glow: ['#1f3fd0', '#3f8bff', '#0a1440', '#9fe0ff'], say: '한 판 붙을 사람', make: () => ({ bg: back('reedb'), it: [] }) },
  { id: 'fsnow', fx: 'snow', name: '첫눈', cat: 'chill', on: 'b', tf: 'light', tc: '#24405f', glow: ['#c7d8ec', '#f2f7fc', '#9db9da', '#e3ecf6'], say: '눈 오는 날 만나', make: () => ({ bg: back('snow'), it: [] }) },
  { id: 'fcherry', name: '체리', cat: 'drink', on: 'b', tf: 'dodum', tc: '#8c1326', glow: ['#ffe2e4', '#fff6f3', '#ffc3c9', '#ffeae2'], say: '디저트 먹을 각', make: () => ({ bg: { t: 'grad', c: ['#fff1ee', '#ffd7da', '#fff7ef', '#ffc9cf'], st: 1, sd: 5 }, it: [P('c:cherry', .5, .50, .72, 1, 0)] }) },
  { id: 'fgreen', name: '초록 유리', cat: 'play', on: 'b', tf: 'black', tc: '#0d3b32', glow: ['#cdeebd', '#f3fbdc', '#8fd6ae', '#e2f7d2'], say: '주말에 나갈 각', make: () => ({ bg: back('reedg'), it: [] }) },
  { id: 'ftaxi', name: '심야 택시', cat: 'move', on: 'w', tf: 'black', dim: 0.2, glow: ['#2a1a10', '#6b4020', '#140c12', '#a3662f'], say: '같이 타고 갈 사람', make: () => ({ bg: back('bokg'), it: [P('c:taxi', .5, .52, .74, 1, 0)] }) },
  { id: 'fbus', name: '원정 버스', cat: 'move', on: 'b', tf: 'jua', tc: '#143a6b', dim: 0.1, glow: ['#cfe6ff', '#a9d0ff', '#fff1d6', '#e3f1ff'], say: '원정 같이 갈 사람', make: () => ({ bg: { t: 'grad', c: ['#a9d4ff', '#d9ecff', '#fff0d2', '#bfe0ff'], st: 1, sd: 4 }, it: [P('c:bus', .5, .52, .76, 1, 0)] }) },
  { id: 'fqueue', name: '오픈런', cat: 'move', on: 'b', tf: 'dohyeon', tc: '#a01a1f', dim: 0.1, glow: ['#fff3e6', '#ffe0c9', '#ffd0c0', '#fff8ef'], say: '오픈런 같이 설 사람', make: () => ({ bg: { t: 'grad', c: ['#fff4e8', '#ffdcc6', '#fffaf2', '#ffcfc0'], st: 1, sd: 6 }, it: [P('c:tofu', .29, .56, .34, 1, -4), P('c:tofu', .73, .57, .34, 1, 5), P('c:tofu', .5, .53, .44, 1, 0)] }) },
  { id: 'fbulk', name: '반띵', cat: 'move', on: 'b', tf: 'jua', tc: '#1f5a34', dim: 0.1, glow: ['#e3f6cf', '#f7fbe4', '#c5e8a8', '#eefadf'], say: '코스트코 반띵할 사람', make: () => ({ bg: { t: 'grad', c: ['#e6f7cf', '#c9eaa9', '#fbfde9', '#b9e3a0'], st: 1, sd: 3 }, it: [P('c:gimbap', .5, .51, .62, 1, -8)] }) },
  { id: 'fchick', name: '치킨 N빵', cat: 'move', on: 'b', tf: 'fat', tc: '#7a2a08', dim: 0.1, glow: ['#ffe08a', '#ffc24a', '#fff0bd', '#ffd76b'], say: '치킨 N빵 할 사람', make: () => ({ bg: { t: 'grad', c: ['#ffe48f', '#ffc24d', '#fff3c4', '#ffb23c'], st: 1, sd: 5 }, it: [P('c:chick', .5, .51, .66, 1, 0)] }) },
  { id: 'ftag', name: '경찰과 도둑', cat: 'play', on: 'b', tf: 'black', tc: '#0d3b32', dim: 0.1, glow: ['#cdeebd', '#f3fbdc', '#8fd6ae', '#e2f7d2'], say: '경찰과 도둑 할 사람', make: () => ({ bg: back('reedg'), it: [P('c:raccoon', .63, .53, .58, 1, 4), P('c:duck', .28, .57, .44, 1, -6)] }) },
  { id: 'ffries', name: '감튀', cat: 'play', on: 'b', tf: 'fat', tc: '#a8121a', dim: 0.1, glow: ['#ffe27a', '#fff0b8', '#ffc83d', '#ffe9a0'], say: '감튀 식기 전에 모여', make: () => ({ bg: { t: 'grad', c: ['#ffe680', '#ffcf45', '#fff3c2', '#ffbf33'], st: 1, sd: 7 }, it: [P('c:fries', .5, .50, .72, 1, 0)] }) },
  { id: 'flap', name: '각자 할 일', cat: 'chill', on: 'b', tf: 'ui', tc: '#1d3a63', dim: 0.1, glow: ['#d3e4f5', '#f3f9ff', '#adc8e6', '#e4eff9'], say: '각자 할 일 할 사람', make: () => ({ bg: back('silkb'), it: [P('c:laptop', .5, .51, .78, 1, 0)] }) },
  { id: 'fnote', name: '조용한 독서', cat: 'chill', on: 'b', tf: 'light', tc: '#4d3b2c', dim: 0.1, glow: ['#e2d3c1', '#fff3e2', '#cdb7a5', '#efe4d6'], say: '조용히 책 읽을 사람', make: () => ({ bg: back('sun', { cy: -1 }), it: [P('c:note', .5, .54, .76, 1, 0)] }) },
  { id: 'fstick', name: '응원봉', cat: 'fan', on: 'w', tf: 'ui', dim: 0.16, glow: ['#3a1660', '#b03f94', '#1a0a33', '#6a2fa0'], say: '공연 같이 볼 사람', make: () => ({ bg: { t: 'grad', c: ['#2a1050', '#8a2f9a', '#14072b', '#d0589f'], st: 1, sd: 9 }, it: [P('c:stick', .5, .50, .80, 1, 0)] }) },
  { id: 'fbase', name: '직관', cat: 'fan', on: 'w', tf: 'black', dim: 0.16, glow: ['#0f5a3a', '#1f8a56', '#07331f', '#5fc08a'], say: '같이 응원 갈 사람', make: () => ({ bg: { t: 'grad', c: ['#0e5c3a', '#2a9a62', '#0a3f28', '#1f7f50'], st: 1, sd: 2 }, it: [P('c:base', .5, .50, .66, 1, -8)] }) },
  { id: 'flock', name: '방탈출', cat: 'play', on: 'w', tf: 'song', dim: 0.16, glow: ['#14202e', '#2f4a5e', '#070c14', '#5a4630'], say: '방탈출 한 명 구함', make: () => ({ bg: { t: 'grad', c: ['#101a28', '#31506a', '#070b13', '#6b4c22'], st: 1, sd: 8 }, it: [P('c:lock', .5, .49, .72, 1, 0)] }) },
  { id: 'fdice', name: '보드게임', cat: 'play', on: 'b', tf: 'dohyeon', tc: '#5a1030', dim: 0.1, glow: ['#ffd6e2', '#fff0f4', '#ffb3c8', '#ffe4ec'], say: '보드게임 할 사람', make: () => ({ bg: { t: 'grad', c: ['#ffd9e4', '#ffb8cc', '#fff2f6', '#ffa3bd'], st: 1, sd: 4 }, it: [P('c:dice', .5, .50, .64, 1, 0)] }) },
  { id: 'fcam', name: '필카 출사', cat: 'chill', on: 'b', tf: 'serif', tc: '#4a3a80', dim: 0.1, glow: ['#e3dbff', '#fff6d9', '#cdbfff', '#f0eaff'], say: '서로 찍어줄 사람', make: () => ({ bg: { t: 'grad', c: ['#e6deff', '#cfc0ff', '#fff4cf', '#f3edff'], st: 1, sd: 6 }, it: [P('c:camera', .5, .51, .70, 1, -5)] }) },
  { id: 'fmt', name: '엠티', cat: 'party', on: 'w', tf: 'jua', dim: 0.16, glow: ['#1f2f5a', '#3f5fa0', '#0f1733', '#c86a4a'], say: '엠티 갈 사람', make: () => ({ bg: { t: 'grad', c: ['#1c2c58', '#40639f', '#0f1734', '#d97a4f'], st: 1, sd: 5 }, it: [P('c:ramen', .5, .51, .72, 1, 0)] }) },
  { id: 'ffish', name: '제철 방어', cat: 'drink', on: 'b', tf: 'song', tc: '#12304f', dim: 0.1, glow: ['#d5e8f3', '#f4fafd', '#a9cbe0', '#e6f2f8'], say: '방어 먹으러 갈 각?', make: () => ({ bg: back('snow'), it: [P('c:fish', .5, .52, .82, 1, 0)] }) },
  { id: 'ftent', name: '캠핑', cat: 'chill', on: 'w', tf: 'serif', dim: 0.32, glow: ['#e7a9c4', '#ffb59a', '#9d9ad6', '#5c6fb0'], say: '자리 맡아둘게, 와', make: () => ({ bg: back('dusk', { cy: .4 }), it: [P('c:tent', .5, .60, .68, 1, 0)] }) },
  { id: 'fball', name: '풋살', cat: 'play', on: 'b', tf: 'black', tc: '#07343f', dim: 0.1, glow: ['#8fe3ea', '#c9f6f6', '#49b9d6', '#a9ecf0'], say: '풋살 한 명 급구', make: () => ({ bg: back('pool'), it: [P('c:ball', .5, .51, .64, 1, -8)] }) },
  { id: 'frun', name: '러닝', cat: 'play', on: 'b', tf: 'black', tc: '#8a1d05', dim: 0.1, glow: ['#ffd0a6', '#ffb07a', '#ffe6cf', '#ff9d6b'], say: '뛰고 국밥 먹을 사람', make: () => ({ bg: { t: 'grad', c: ['#ffd3aa', '#ffa86f', '#ffebd8', '#ff9360'], st: 1, sd: 3 }, it: [P('c:fire', .5, .50, .66, 1, 6)] }) },
  { id: 'fcapy', name: '뜨끈한 탕', cat: 'chill', on: 'b', tf: 'serif', tc: '#5c3a22', dim: 0.1, glow: ['#ecd9c6', '#fff8ee', '#d9bda3', '#f6eadc'], say: '산 갔다 사우나 갈 각', make: () => ({ bg: back('silkc'), it: [P('c:capy', .5, .51, .72, 1, 0)] }) },
].map(d => ({ ...d, r: 1.28, full: 1, mood: 1 }));
FULL.splice(3, 0, { id: 'fphoto', name: '내 사진 꽉 차게', cat: 'chill', r: 1.28, full: 1, mood: 1, on: 'b', tf: 'serif', tc: '#7a2440', glow: ['#f6d9d6', '#fff3ee', '#efb9c2', '#ffe9e4'], say: '우리 만날 각?', make: () => ({ bg: { t: 'img', u: 'k:tulip', fl: '#f6d9d6', cz: .345, cy: .1, gr: 0 }, slot: 1, it: [] }) });
DESIGNS.unshift(...FULL);
export const DCAT = [['all', '전체'], ['mood', '깔끔'], ['party', '생일·파티'], ['drink', '한잔'], ['chill', '감성'], ['play', '놀이·운동'], ['move', '택시·이동'], ['fan', '직관']];
export const designOf = id => DESIGNS.find(d => d.id === id);
export const FOR = { party: 'fcake', taxi: 'taxi', openrun: 'queue', game: 'wanted', sports: 'card', fan: 'fan', split: 'bill' };
// 디자인 → 편집 가능한 커버. e의 제목, 날짜, 장소가 자동으로 들어간다
// 표지에 크게 들어가는 말. 초대장 제목은 표지 위에 따로 있어서 서로 다르게 쓸 수 있다. 두 번째는 제목을 아직 안 썼을 때 채워 줄 제목
export const SAY = { ...Object.fromEntries(FULL.map(d => [d.id, [null, d.say]])), hb: ['생일 축하해', '내 생일인데 올 각?'], four: ['인생샷 각', '사진 찍고 놀 각?'], mag: ['주인공은 너'], mail: ['보고 싶은 너에게'], album: ['오늘 밤'], disco: ['불타는 밤', '춤추러 갈 각?'], note: ['놀 사람 여기 붙어라'], bear: ['나랑 놀자'], cut: ['너 오늘 나와'], wine: ['딱 한 잔만', '와인 한잔 각?'], daisy: ['꽃 피는 모임'], eight: ['한판 붙자'], scrap: ['우리의 하루'], taxi: ['같이 탈 사람'], wanted: ['도둑을 찾습니다'], fan: ['목 터질 각'], queue: ['줄 서는 중'], bill: ['나눠 먹을 각'], mesh: ['오늘 밤 만나'], rep: ['나와라'], quad: ['놀자'], photo: ['우리 만나'], bomb: ['파티 파티'], fridge: ['오늘 뭐 먹지'], blank: ['내 맘대로'] };
export function makeDesign(id, e) { const d = designOf(id) || DESIGNS[0], m = d.make(); const b = { kind: 'board', v: 2, d: d.id, r: d.r, ...(d.mv ? { mv: 1 } : {}), bg: m.bg, ...(m.fr ? { fr: m.fr } : {}), it: m.it.map((i, n) => ({ id: n + 1, ...structuredClone(i) })), glow: d.glow }; if (SAY[d.id]?.[0]) { b.say = SAY[d.id][0]; b.it.forEach(i => { if (i.b === 'title') i.b = 'say'; }); } if (d.full) { Object.assign(b, { ly: 'full', tf: d.tf, pg: { t: 'cover', bl: 1, dim: d.dim ?? .1, on: d.on }, dz: ['ly', 'tf', 'pg', 'tt'] }); if (d.tc) b.tt = { c: d.tc }; b.ov = [{ t: 'txt', b: 'title', x: .5, y: 1.105, fs: .125, f: d.tf, c: d.tc || (d.on === 'w' ? '#ffffff' : '#17131a'), bx: [.86, .24], lh: 1.16, ls: ['hahm', 'light', 'serif', 'song', 'myeong'].includes(d.tf) ? -.045 : 0 }]; }
  if (e) bindBoard(b, e); return b; }
export const inCat = (d, cat) => cat === 'all' || (cat === 'mood' ? !!d.mood : d.cat === cat);
