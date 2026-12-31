// 한 번 받은 짤과 사진은 휴대폰에 두고 다시 받지 않는다.
// 비공개 파일의 주소는 한 시간마다 바뀌어서 브라우저가 같은 파일인 줄 모른다. 그래서 바뀌지 않는 파일 이름으로 직접 기억한다
const BOX = 'gak-media', LIM = 700, mem = new Map(), going = new Map(), at = n => 'https://media.gak/' + encodeURI(n);
let box; const open = () => box ||= (globalThis.caches ? caches.open(BOX) : Promise.reject(0)).catch(() => null);
let tt; const trim = () => { clearTimeout(tt); tt = setTimeout(async () => { const c = await open(), K = await c?.keys().catch(() => []) || []; for (const k of K.slice(0, Math.max(0, K.length - LIM))) c.delete(k); }, 4000); };
const put = (n, b) => { const u = URL.createObjectURL(b); mem.set(n, u); return u; };

// names: 파일 이름들, sign(없는 이름들) → { 이름: 지금 쓸 수 있는 주소 }, each(이름, 주소): 하나 준비될 때마다
export async function grab(names, sign, each) {
  const out = {}, N = [...new Set(names)], got = (n, u) => { if (u) { out[n] = u; each?.(n, u); } }, miss = [], c = await open();
  await Promise.all(N.map(async n => {
    if (mem.has(n)) return got(n, mem.get(n)); if (going.has(n)) return got(n, await going.get(n));
    const r = await c?.match(at(n)).catch(() => null), b = r && await r.blob().catch(() => null); if (b?.size) return got(n, mem.get(n) || put(n, b)); miss.push(n);
  }));
  const L = miss.filter(n => !going.has(n)), late = miss.filter(n => going.has(n)); if (!L.length) { await Promise.all(late.map(async n => got(n, await going.get(n)))); return out; }
  const done = {}; L.forEach(n => going.set(n, new Promise(r => done[n] = r))); let U = {}; try { U = await sign(L); } catch (e) { L.forEach(n => { done[n](null); going.delete(n); }); if (!Object.keys(out).length) throw e; return out; }
  let i = 0; const run = async () => { while (i < L.length) { const n = L[i++], s = U[n]; let u = null; if (s) try { const r = await fetch(s); if (!r.ok) throw r.status; const b = await r.blob(); c?.put(at(n), new Response(b, { headers: { 'content-type': b.type || 'application/octet-stream' } })).then(trim).catch(() => {}); u = put(n, b); } catch { u = s; } done[n](u); going.delete(n); got(n, u); } };
  await Promise.all([...Array.from({ length: Math.min(6, L.length) }, run), ...late.map(async n => got(n, await going.get(n)))]); return out;
}
// 방금 내가 올린 파일은 받을 필요도 없다
export async function keepMine(n, blob) { put(n, blob); (await open())?.put(at(n), new Response(blob, { headers: { 'content-type': blob.type } })).then(trim).catch(() => {}); }
export async function forget(names) { const c = await open(); for (const n of names) { const u = mem.get(n); if (u) { mem.delete(n); setTimeout(() => URL.revokeObjectURL(u), 8000); } c?.delete(at(n)).catch(() => {}); } }
// 로그아웃하면 이 휴대폰에 남겨 둔 것도 모두 지운다
export async function wipe() { mem.forEach(u => URL.revokeObjectURL(u)); mem.clear(); box = null; try { await caches.delete(BOX); } catch {} }
