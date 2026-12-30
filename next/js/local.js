// 서버에 올리기 전 사진은 이 기기(IndexedDB)에 둔다. 주소는 gak-img:아이디
const mem = new Map(); let dbp;
const db = () => dbp ||= new Promise((ok, no) => { const q = indexedDB.open('gak', 1); q.onupgradeneeded = () => q.result.createObjectStore('img'); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); });
export const isLocal = u => typeof u === 'string' && u.startsWith('gak-img:');
export async function keep(blob) {
  const id = 'gak-img:' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); mem.set(id, { blob, url: URL.createObjectURL(blob) });
  try { const d = await db(); await new Promise((ok, no) => { const t = d.transaction('img', 'readwrite'); t.objectStore('img').put(blob, id); t.oncomplete = ok; t.onerror = no; }); } catch {} return id;
}
export async function localBlob(id) {
  const m = mem.get(id); if (m) return m.blob;
  try { const d = await db(), b = await new Promise((ok, no) => { const q = d.transaction('img').objectStore('img').get(id); q.onsuccess = () => ok(q.result); q.onerror = no; }); if (b) mem.set(id, { blob: b, url: URL.createObjectURL(b) }); return b || null; } catch { return null; }
}
export const localUrl = async id => (await localBlob(id)) ? mem.get(id).url : null;
// 최근에 쓴 사진 (새 것부터)
export async function recent(n = 9) { let K = [...mem.keys()]; try { const d = await db(); K = await new Promise((ok, no) => { const q = d.transaction('img').objectStore('img').getAllKeys(); q.onsuccess = () => ok(q.result); q.onerror = no; }); } catch {} const L = K.sort().reverse().slice(0, n); return (await Promise.all(L.map(async id => ({ id, url: await localUrl(id) })))).filter(r => r.url); }
