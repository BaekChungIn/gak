// 실제 저장소: Supabase. 규칙 검사는 전부 DB 함수가 하고, 여기서는 부르기만 한다.
// 한 곳이 막히면 다음 곳에서 받는다
const SDK = ['https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm', 'https://esm.sh/@supabase/supabase-js@2', 'https://unpkg.com/@supabase/supabase-js@2/dist/umd/supabase.js'];
async function sdk() { let last; for (const u of SDK) try { const m = await import(u), c = m.createClient || m.default?.createClient || globalThis.supabase?.createClient; if (c) return c; } catch (e) { last = e; } throw last || new Error('sdk'); }
// 서버에서 무료 사진을 못 찾으면 브라우저가 위키미디어 공용에서 직접 찾는다
const EN = { 파티: 'party', 와인: 'wine', '생일 케이크': 'birthday cake', 생일: 'birthday', 케이크: 'cake', 강아지: 'puppy', 고양이: 'cat', 꽃다발: 'bouquet', 꽃: 'flower', 노을: 'sunset', 네온: 'neon lights', 캠핑: 'camping', 바다: 'sea beach', 맥주: 'beer', 커피: 'coffee', 풍선: 'balloons', 디스코볼: 'disco ball', 크리스마스: 'christmas', 하늘: 'sky', 밤: 'night city' };
async function commons(s) {
  const p = new URLSearchParams({ action: 'query', format: 'json', origin: '*', generator: 'search', gsrnamespace: '6', gsrlimit: '30', gsrsearch: `filetype:bitmap ${EN[s] || s}`, prop: 'imageinfo', iiprop: 'url|size|mime|extmetadata', iiextmetadatafilter: 'Artist|LicenseShortName', iiurlwidth: '500' }), d = await (await fetch('https://commons.wikimedia.org/w/api.php?' + p)).json(), tx = v => new DOMParser().parseFromString(String(v || ''), 'text/html').body.textContent.replace(/\s+/g, ' ').trim();
  return { from: '위키미디어 공용', items: Object.values(d.query?.pages || {}).sort((a, b) => a.index - b.index).map(g => ({ g, i: g.imageinfo?.[0] })).filter(({ i }) => i?.thumburl && /^image\/(jpeg|png|webp)$/.test(i.mime) && i.width >= 600).map(({ g, i }) => ({ thumb: i.thumburl, full: i.responsiveUrls?.['2'] || i.thumburl, w: i.width, h: i.height, by: [tx(i.extmetadata?.Artist?.value).slice(0, 40) || '위키미디어 공용', tx(i.extmetadata?.LicenseShortName?.value)].filter(Boolean).join(', '), link: i.descriptionurl, alt: String(g.title || '').replace(/^File:|\.\w+$/g, '') })) };
}
import { setMine } from '../kinds.js';
export function create(CFG) {
  let sb, user = null, me = null; const ids = new Map(), signed = new Map(), mark = () => { try { localStorage.setItem('gak:login-back', JSON.stringify({ t: Date.now(), h: location.hash })); } catch {} }; // 로그인하고 보던 화면으로 돌아오기
  const rpc = async (f, a) => { const { data, error } = await sb.rpc(f, a); if (error) throw new Error(!user && (error.code === '42501' || /permission denied/.test(error.message)) ? 'need_login' : error.message || error.code); return data; };
  const chk = r => { if (r.error) throw new Error(r.error.message); return r.data; };
  const loadMe = async () => { if (!user) return me = null; const [a, b] = await Promise.all([sb.from('profiles').select('*').eq('id', user.id).maybeSingle(), sb.from('profile_private').select('*').eq('id', user.id).maybeSingle()]); const p = a.data || {}, q = b.data || {}; setMine(q.kinds); return me = { id: user.id, nickname: p.nickname || '각쟁이', avatar: p.avatar || 'gamza', guest: !!user.is_anonymous, fresh: !user.is_anonymous && (p.nickname || '각쟁이') === '각쟁이' || !user.is_anonymous && !!user.created_at && Date.now() - Date.parse(user.created_at) < 9e5 && !named(), attended: p.attended_count || 0, noshow: p.noshow_count || 0, gender: q.gender, birth_year: q.birth_year, bank_info: q.bank_info || '', toss_link: q.toss_link || '', kakaopay_link: q.kakaopay_link || '', kinds: q.kinds || [] }; };
  const named = () => { try { return localStorage.getItem('gak:named') === user.id; } catch { return true; } };
  const guest = async () => { if (user) return; user = chk(await sb.auth.signInAnonymously()).user; await loadMe(); };
  const here = () => location.origin + location.pathname;
  const uuid = () => crypto.randomUUID();
  return {
    mode: 'live',
    async init() {
      const createClient = await sdk(); sb = createClient(CFG.supabaseUrl, CFG.supabaseKey, { auth: { flowType: 'pkce' } });
      const q = new URLSearchParams(location.search + '&' + location.hash.slice(1)), dup = q.get('error_code') === 'identity_already_exists';
      fetch(`${CFG.supabaseUrl}/auth/v1/settings`, { headers: { apikey: CFG.supabaseKey } }).then(r => r.json()).then(d => { if (d?.external) CFG.login.kakao = !!d.external.kakao; }).catch(() => {}); // 카카오 로그인을 켜면 버튼이 저절로 생긴다
      user = (await sb.auth.getSession()).data.session?.user || null; await loadMe(); sb.auth.onAuthStateChange((_, s) => { const n = s?.user || null; if (n?.id !== user?.id || n?.is_anonymous !== user?.is_anonymous) { user = n; setTimeout(loadMe); } });
      if (dup) { history.replaceState(null, '', here()); await sb.auth.signInWithOAuth({ provider: 'kakao', options: { redirectTo: here() } }); } // 이미 가입한 카카오 계정이면 그 계정으로 로그인
    },
    me: () => me,
    async login(how, o = {}) {
      if (how !== 'code') mark();
      if (how === 'kakao') { if (user?.is_anonymous) { const r = await sb.auth.linkIdentity({ provider: 'kakao', options: { redirectTo: here() } }); if (!r.error) return new Promise(() => {}); } chk(await sb.auth.signInWithOAuth({ provider: 'kakao', options: { redirectTo: here() } })); return new Promise(() => {}); }
      if (how === 'email') { chk(await sb.auth.signInWithOtp({ email: o.email, options: { emailRedirectTo: here() } })); return null; }
      if (how === 'code') { user = chk(await sb.auth.verifyOtp({ email: o.email, token: o.code, type: 'email' })).user; return loadMe(); }
    },
    async logout() { await sb.auth.signOut(); user = me = null; },
    async updateMe(p) { await guest(); await rpc('set_profile', { p }); if (p.nickname) try { localStorage.setItem('gak:named', user.id); } catch {} await loadMe(); },
    feed: ({ region, template, q, liked } = {}) => rpc('get_feed', { p_region: region || null, p_template: template || null, p_q: q || null, p_liked: !!liked }),
    // 팟 찾기: 마감, 관심, 채팅
    pot: s => rpc('get_pot', { p_slug: s }), async like(s, on) { await guest(); return rpc('like_event', { p_slug: s, p_on: on }); }, setDeadline: (s, at) => rpc('set_deadline', { p_slug: s, p_at: at || null }), async saveKinds(L) { await guest(); await rpc('save_kinds', { p: L }); me.kinds = L; setMine(L); },
    async chats() { return user ? rpc('my_chats') : []; }, chat: id => rpc('get_chat', { p_chat: id }), async sendChat({ slug, id }, b) { await guest(); return rpc('send_chat', { p_body: b, p_slug: id ? null : slug, p_chat: id || null }); }, blockChat: (id, why) => rpc('block_chat', { p_chat: id, p_reason: why || null }),
    onChat(id, f) { const ch = sb.channel('chat:' + id).on('broadcast', { event: 'gak' }, () => f()).subscribe(); return () => sb.removeChannel(ch); },
    async invite(slug) { const d = await rpc('get_invite', { p_slug: slug }); if (d) ids.set(slug, d.event.id); return d; },
    async tickets() { return user ? rpc('my_events') : []; },
    async create(d) { await guest(); return rpc('create_event', { p: d }); }, update: (s, p) => rpc('update_event', { p_slug: s, p }),
    async join(s, { status = 'going', name, pin, answers = {}, team, seat } = {}) { await guest(); return rpc('join_event', { p_slug: s, p_status: status, p_name: name || null, p_pin: pin || null, p_answers: answers, p_team: team || null, p_seat: seat || null }); },
    async claim(s, name, pin) { await guest(); return rpc('claim_seat', { p_slug: s, p_name: name, p_pin: pin }); },
    host: (_, p, action, value) => rpc('host_action', { p_participant: p, p_action: action, p_value: value ?? null }), shuffle: s => rpc('shuffle_teams', { p_slug: s }), checkin: (s, c) => rpc('check_in', { p_slug: s, p_code: c }),
    post: (s, type, c) => rpc('add_post', { p_slug: s, p_type: type, p_content: c }), delPost: (_, id) => rpc('delete_post', { p_id: id }), poke: (_, p, m) => rpc('poke', { p_participant: p, p_message: m }),
    vote: (_, poll, o) => rpc('vote', { p_poll: poll, p_option: o ?? null }), addPoll: (s, q, o) => rpc('add_poll', { p_slug: s, p_question: q, p_options: o }),
    async photo(s, blob) { const path = `${ids.get(s)}/${uuid()}.jpg`; chk(await sb.storage.from('film').upload(path, blob, { contentType: 'image/jpeg' })); await rpc('add_post', { p_slug: s, p_type: 'photo', p_path: path }); },
    async photoUrls(list) { if (!list.length) return {}; const r = chk(await sb.storage.from('film').createSignedUrls(list.map(p => p.path), 3600)); return Object.fromEntries(list.map((p, i) => [p.id, r[i]?.signedUrl])); },
    saveRound: (s, r) => rpc('save_round', { p_slug: s, p: { ...r, shares: r.shares.map(x => ({ participant_id: x.pid, amount: x.amount })) } }), delRound: (_, id) => rpc('delete_round', { p_id: id }),
    paid: (_, id, on = true) => rpc('claim_paid', { p_share: id, p_paid: on }), confirm: (_, id, ok = true) => rpc('confirm_paid', { p_share: id, p_ok: ok }),
    safety: (s, car, arrived = false) => rpc('make_safety_link', { p_slug: s, p_car: car || null, p_arrived: arrived }), safe: t => rpc('get_safety_link', { p_token: t }),
    way: s => rpc('get_way', { p_slug: s }), shareWay: (s, p) => rpc('share_way', { p_slug: s, p }), stopWay: s => rpc('stop_way', { p_slug: s }), setMeet: (s, p) => rpc('set_meet', { p_slug: s, p }),
    // 추억: 큰 사진과 작은 사진을 같이 올리고, 볼 때는 한 시간짜리 주소를 받아 쓴다
    async memory(s) { if (!user) throw new Error('not_member'); const d = await rpc('get_memory', { p_slug: s }); if (d) ids.set(s, d.event.id); return d; }, async memories() { return user ? rpc('my_memories') : []; },
    keepMemory: (s, p) => rpc('add_memory', { p_slug: s, p }), react: (_, id, k) => rpc('react_memory', { p_id: id, p_sticker: k || null }),
    async keepPhoto(s, q) { const path = `${ids.get(s)}/${user.id}/${uuid()}.jpg`, B = sb.storage.from('memory'), o = { contentType: 'image/jpeg', cacheControl: '31536000' }; await Promise.all([[path, q.big], [path.replace('.jpg', '_s.jpg'), q.small]].map(async ([n, b]) => chk(await B.upload(n, b, o)))); return rpc('add_memory', { p_slug: s, p: { kind: q.kind || 'photo', path, w: q.w, h: q.h } }); },
    async dropMemory(_, m) { if (m.path) await sb.storage.from('memory').remove([m.path, m.path.replace('.jpg', '_s.jpg')]).catch(() => {}); await rpc('delete_memory', { p_id: m.id }); },
    async memUrls(L, small) { const out = {}, now = Date.now(); for (const film of [false, true]) { const Q = L.filter(m => m.path && !!m.film === film), nm = m => small && !film ? m.path.replace('.jpg', '_s.jpg') : m.path, need = Q.filter(m => !(signed.get(nm(m))?.t > now)); for (let i = 0; i < need.length; i += 100) { const N = need.slice(i, i + 100), r = chk(await sb.storage.from(film ? 'film' : 'memory').createSignedUrls(N.map(nm), 3600)); N.forEach((m, k) => r[k]?.signedUrl && signed.set(nm(m), { u: r[k].signedUrl, t: now + 3e6 })); } Q.forEach(m => out[m.id] = signed.get(nm(m))?.u); } return out; },
    async report(s, reason, detail, target, block) { await guest(); return rpc('report_event', { p_slug: s, p_reason: reason, p_detail: detail || null, p_target: target || null, p_block: !!block }); },
    async cover(blob) { const ext = { 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' }[blob.type] || 'jpg', path = `${user.id}/${uuid()}.${ext}`; chk(await sb.storage.from('covers').upload(path, blob, { contentType: blob.type })); return sb.storage.from('covers').getPublicUrl(path).data.publicUrl; },
    // 핀 링크, 검색어, 고른 사진을 서버 도우미(pics)에게 맡긴다
    async pic(q) { if (/^https:\/\/(thumb|upload)\.wikimedia\.org\//.test(q.img || '')) { const r = await fetch(q.img, { referrerPolicy: 'no-referrer' }).catch(() => null); if (r?.ok) return { blob: await r.blob() }; } await guest(); const t = (await sb.auth.getSession()).data.session?.access_token, r = await fetch(`${CFG.supabaseUrl}/functions/v1/pics`, { method: 'POST', headers: { 'content-type': 'application/json', apikey: CFG.supabaseKey, authorization: `Bearer ${t}` }, body: JSON.stringify(q) }); if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'pics_off'); if (q.q) { const d = await r.json(); return d.items?.length ? d : commons(q.q); } const h = k => decodeURIComponent(r.headers.get(k) || ''); return { blob: await r.blob(), src: { by: h('x-gak-by'), url: h('x-gak-url') } }; },
    async card(s, name, blob) { chk(await sb.storage.from('og').upload(`${s}/${name}.jpg`, blob, { contentType: 'image/jpeg', upsert: true, cacheControl: '300' })); return sb.storage.from('og').getPublicUrl(`${s}/${name}.jpg`).data.publicUrl; },
    async notis() { if (!user) return []; const { data } = await sb.from('notifications').select('id,kind,title,body,read_at,created_at,events(slug)').order('created_at', { ascending: false }).limit(50); return (data || []).map(n => ({ ...n, slug: n.events?.slug })); }, readNotis: () => rpc('read_notifications'),
    onNoti(f) { if (!user) return () => {}; const ch = sb.channel('noti-' + user.id).on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${user.id}` }, m => f(m.new)).subscribe(); return () => sb.removeChannel(ch); },
    onFeed(f) { const ch = sb.channel('feed').on('broadcast', { event: 'gak' }, m => f(m.payload?.slug)).subscribe(); return () => sb.removeChannel(ch); },
    subscribe(slug, f) { const ch = sb.channel('invite:' + slug).on('broadcast', { event: 'gak' }, m => f(m.payload || { kind: 'change' })).subscribe(); const vis = () => document.hidden || f({ kind: 'change' }); document.addEventListener('visibilitychange', vis); return () => { document.removeEventListener('visibilitychange', vis); sb.removeChannel(ch); }; },
    async push(sub) { const j = sub.toJSON(); await rpc('save_push', { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth }); },
  };
}
