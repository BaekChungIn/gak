// 사진 도우미. 브라우저가 직접 못 하는 세 가지만 대신한다.
//  { pin: "https://pin.it/..." }  핀 링크 → 그 핀의 사진 파일
//  { q: "파티" }                   검색어 → 무료 사진 목록 (Pexels, 키가 없으면 위키미디어 공용)
//  { img: "https://..." }         목록에서 고른 사진 → 사진 파일
// 정해 둔 주소에만 접속한다. 필요한 비밀 값: PEXELS_API_KEY (없어도 동작)
const env = (k: string) => Deno.env.get(k) ?? '';
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, apikey, content-type, x-client-info', 'access-control-allow-methods': 'POST, OPTIONS', 'access-control-expose-headers': 'x-gak-by, x-gak-url' };
const json = (d: unknown, status = 200) => new Response(JSON.stringify(d), { status, headers: { ...CORS, 'content-type': 'application/json' } });
const fail = (code: string, status = 400) => json({ error: code }, status);
const UA = { 'user-agent': 'Mozilla/5.0 (compatible; GAK-invite/1.0)', 'accept-language': 'ko,en;q=0.8' };
const PIN = /^(?:[a-z0-9-]+\.)*pinterest\.(?:com|[a-z]{2}|co\.[a-z]{2}|com\.[a-z]{2})$|^pin\.it$/;
const PICS = new Set(['i.pinimg.com', 'images.pexels.com', 'thumb.wikimedia.org', 'upload.wikimedia.org']);
const MAX = 9_000_000;

const url = (s: unknown, ok: (h: string) => boolean) => { try { const u = new URL(String(s)); return u.protocol === 'https:' && !u.username && !u.port && ok(u.hostname) ? u : null; } catch { return null; } };
const get = (u: URL | string, o: RequestInit = {}) => fetch(u, { redirect: 'manual', signal: AbortSignal.timeout(9000), ...o, headers: { ...UA, ...(o.headers ?? {}) } });
// 넘겨주는 주소도 매번 확인하면서 따라간다
async function follow(u: URL, ok: (h: string) => boolean, hops = 5): Promise<{ u: URL; r: Response } | null> {
  for (let i = 0; i <= hops; i++) { const r = await get(u); const l = r.headers.get('location'); if (r.status < 300 || r.status > 399 || !l) return { u, r }; await r.body?.cancel(); const n = url(new URL(l, u).href.replace(/^http:/, 'https:'), ok); if (!n) return null; u = n; } return null;
}
async function picture(u: URL, src: { by?: string; url?: string } = {}) {
  const f = await follow(u, (h) => PICS.has(h), 2); if (!f) return null; const { r } = f, type = (r.headers.get('content-type') ?? '').split(';')[0].trim();
  if (!r.ok || !/^image\/(jpeg|png|webp|gif|avif)$/.test(type) || Number(r.headers.get('content-length') ?? 0) > MAX) { await r.body?.cancel(); return null; }
  const parts: Uint8Array[] = []; let n = 0; const rd = r.body!.getReader(); for (;;) { const { done, value } = await rd.read(); if (done) break; n += value.length; if (n > MAX) { await rd.cancel(); return null; } parts.push(value); }
  return new Response(new Blob(parts as BlobPart[], { type }), { headers: { ...CORS, 'content-type': type, 'cache-control': 'private, max-age=600', 'x-gak-by': encodeURIComponent((src.by ?? '').slice(0, 80)), 'x-gak-url': encodeURIComponent((src.url ?? '').slice(0, 300)) } });
}

async function pin(link: unknown) {
  const isPin = (h: string) => PIN.test(h), u = url(link, isPin); if (!u) return fail('bad_link'); let id = /\/pin\/(?:[^/]*--)?(\d+)/.exec(u.pathname)?.[1];
  if (!id) { const f = await follow(u, isPin); await f?.r.body?.cancel(); id = f ? /\/pin\/(?:[^/]*--)?(\d+)/.exec(f.u.pathname)?.[1] : undefined; } if (!id) return fail('not_found', 404);
  const page = `https://www.pinterest.com/pin/${id}/`; let thumb = '', by = '';
  try { const r = await get(`https://www.pinterest.com/oembed.json?url=${encodeURIComponent(page)}`); if (r.ok) { const d = await r.json(); thumb = d.thumbnail_url ?? ''; by = d.author_name ?? ''; } else await r.body?.cancel(); } catch { /* 아래에서 한 번 더 */ }
  if (!thumb) { const f = await follow(new URL(page), isPin); if (f?.r.ok) { const h = (await f.r.text()).slice(0, 600_000); thumb = (/<meta[^>]+property="og:image"[^>]+content="([^"]+)"/.exec(h) ?? /<meta[^>]+content="([^"]+)"[^>]+property="og:image"/.exec(h))?.[1] ?? ''; } else await f?.r.body?.cancel(); }
  const t = url(thumb, (h) => h === 'i.pinimg.com'); if (!t) return fail('not_public', 404); const big = (s: string) => t.pathname.replace(/^\/[^/]+\//, `/${s}/`), src = { by, url: page };
  for (const p of [...new Set([big('1200x'), big('736x'), big('564x'), t.pathname])]) { const r = await picture(new URL(p, t.origin), src); if (r) return r; } return fail('not_public', 404);
}

const EN: Record<string, string> = { 파티: 'party', 와인: 'wine', '생일 케이크': 'birthday cake', 생일: 'birthday', 케이크: 'cake', 강아지: 'puppy', 고양이: 'cat', 꽃다발: 'bouquet', 꽃: 'flower', 노을: 'sunset', 네온: 'neon', 캠핑: 'camping', 바다: 'sea', 맥주: 'beer', 커피: 'coffee', 축구: 'soccer', 야구: 'baseball', 콘서트: 'concert', 택시: 'taxi', 풍선: 'balloon', 디스코볼: 'disco ball', 크리스마스: 'christmas', 새해: 'new year', 음식: 'food', 하늘: 'sky', 밤: 'night' };
async function find(q: unknown) {
  const s = String(q ?? '').trim().slice(0, 60); if (!s) return fail('bad_input'); const key = env('PEXELS_API_KEY');
  if (key) { const r = await get(`https://api.pexels.com/v1/search?per_page=30&query=${encodeURIComponent(s)}${/[가-힣]/.test(s) ? '&locale=ko-KR' : ''}`, { headers: { authorization: key } }); if (r.ok) { const d = await r.json(); return json({ from: 'Pexels', items: (d.photos ?? []).map((p: any) => ({ thumb: p.src.medium, full: p.src.large2x ?? p.src.large, w: p.width, h: p.height, by: p.photographer, link: p.url, alt: p.alt, c: p.avg_color })) }); } await r.body?.cancel(); }
  const p = new URLSearchParams({ action: 'query', format: 'json', generator: 'search', gsrnamespace: '6', gsrlimit: '30', gsrsearch: `filetype:bitmap ${EN[s] ?? s}`, prop: 'imageinfo', iiprop: 'url|size|mime|extmetadata', iiextmetadatafilter: 'Artist|LicenseShortName', iiurlwidth: '500' });
  const r = await get(`https://commons.wikimedia.org/w/api.php?${p}`); if (!r.ok) { await r.body?.cancel(); return fail('slow_down', 429); } const d = await r.json();
  const items = Object.values(d.query?.pages ?? {}).sort((a: any, b: any) => a.index - b.index).map((g: any) => ({ g, i: g.imageinfo?.[0] })).filter(({ i }) => i?.thumburl && /^image\/(jpeg|png|webp)$/.test(i.mime) && i.width >= 600).map(({ g, i }) => { const m = i.extmetadata ?? {}, by = String(m.Artist?.value ?? '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim().slice(0, 40), lic = String(m.LicenseShortName?.value ?? ''); return { thumb: i.thumburl, full: i.responsiveUrls?.['2'] ?? i.thumburl, w: i.width, h: i.height, by: [by || '위키미디어 공용', lic].filter(Boolean).join(', '), link: i.descriptionurl, alt: String(g.title ?? '').replace(/^File:|\.\w+$/g, '') }; });
  return json({ from: '위키미디어 공용', items });
}

// 한 사람이 너무 자주 부르지 못하게 (한 서버 안에서 1분에 40번)
const hits = new Map<string, number[]>(); const busy = (k: string) => { const now = Date.now(), L = (hits.get(k) ?? []).filter((t) => now - t < 60_000); L.push(now); hits.set(k, L); if (hits.size > 5000) hits.clear(); return L.length > 40; };
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS }); if (req.method !== 'POST') return fail('bad_input', 405);
  const who = (req.headers.get('authorization') ?? '').slice(-40) || (req.headers.get('x-forwarded-for') ?? 'x'); if (busy(who)) return fail('slow_down', 429);
  try { const b = await req.json(); if (b.pin) return await pin(b.pin); if (b.q) return await find(b.q); if (b.img) { const u = url(b.img, (h) => PICS.has(h)); return (u && await picture(u)) || fail('not_found', 404); } return fail('bad_input'); }
  catch (e) { console.error(e); return fail('try_again', 502); }
});
