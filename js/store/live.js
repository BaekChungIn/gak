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
import { grab, keepMine, forget, wipe } from '../media.js';
export function create(CFG) {
  let sb, mail, user = null, me = null, back = null; const ways = { google: false, kakao: false, email: true }, subs = new Set(), keep = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} }, read = k => { try { return localStorage.getItem(k); } catch { return null; } }; const ids = new Map(), signed = new Map(), mark = () => { try { localStorage.setItem('gak:login-back', JSON.stringify({ t: Date.now(), h: location.hash })); } catch {} }; // 로그인하고 보던 화면으로 돌아오기
  const rpc = async (f, a) => { const { data, error } = await sb.rpc(f, a); if (error) throw new Error(!user && (error.code === '42501' || /permission denied/.test(error.message)) ? 'need_login' : error.message || error.code); return data; };
  const chk = r => { if (r.error) throw new Error(r.error.message); return r.data; };
  const loadMe = async () => { tune(); if (!user) return me = null; const [a, b] = await Promise.all([sb.from('profiles').select('*').eq('id', user.id).maybeSingle(), sb.from('profile_private').select('*').eq('id', user.id).maybeSingle()]); const p = a.data || {}, q = b.data || {}; setMine(q.kinds); return me = { id: user.id, nickname: p.nickname || '각쟁이', avatar: p.avatar || 'gamza', guest: !!user.is_anonymous, fresh: !user.is_anonymous && (p.nickname || '각쟁이') === '각쟁이', hint: user.user_metadata?.name || '', attended: p.attended_count || 0, noshow: p.noshow_count || 0, gender: q.gender, birth_year: q.birth_year, bank_info: q.bank_info || '', toss_link: q.toss_link || '', kakaopay_link: q.kakaopay_link || '', kinds: q.kinds || [], agree: q.agree || {}, prefs: q.prefs || {}, admin: !!q.is_admin, char: p.char_url || null, char_on: !!p.char_on, email: user.email || user.new_email || '', pend: user.new_email || '', confirmed: !!(user.email_confirmed_at || user.confirmed_at), how: (user.identities || []).map(i => i.provider) }; };
  const guest = async () => { if (user) return; user = chk(await sb.auth.signInAnonymously()).user; await loadMe(); };
  const here = () => location.origin + location.pathname.replace(/index\.html$/, ''), fail = e => new Error(e.code || e.message || 'auth');
  // 로그인하면 비회원으로 만든 초대장, 참석, 추억을 그 계정으로 옮긴다. 옮길 때 쓰는 쪽지는 이 기기에만 둔다
  const ticket = async () => { if (!user?.is_anonymous) return; try { const t = await rpc('guest_ticket'); if (t) keep('gak:move', t); } catch (e) { console.warn(e); } };
  const settle = async u => { if (u) user = u; if (!user || user.is_anonymous) return loadMe(); const t = read('gak:move'); if (t) await rpc('take_guest', { p_token: t }).then(() => keep('gak:move', null)).catch(e => console.warn(e)); await loadMe(); const g = user.user_metadata?.agree; if (!me.agree.at && g?.must) try { me.agree = await rpc('save_agree', { p: { must: true, ver: String(g.ver || ''), ...(g.loc ? { loc: true } : {}), ...(g.media ? { media: true } : {}) } }); } catch (e) { console.warn(e); } return me; };
  const tell = () => subs.forEach(f => f(me));
  // 같은 이름의 채널을 두 번 열면 supabase-js 가 멈춘다. 이름마다 하나만 열고, 듣는 쪽만 늘린다
  const hub = new Map(), open = (n, h) => { if (h.ch || h.off || !h.fs.size) return; try { h.ch = sb.channel(n).on('broadcast', { event: 'gak' }, m => h.fs.forEach(f => f(m.payload))).subscribe(); } catch (e) { console.warn(e); } };
  const hear = (n, f) => { let h = hub.get(n); if (!h) hub.set(n, h = { fs: new Set() }); clearTimeout(h.t); h.fs.add(f); open(n, h); return () => { h.fs.delete(f); if (h.fs.size) return; clearTimeout(h.t); h.t = setTimeout(async () => { const c = h.ch; if (h.fs.size || !c) return; h.ch = null; h.off = true; try { await sb.removeChannel(c); } catch {} h.off = false; open(n, h); }, 8000); }; };
  // 내 알림: 로그인한 사람이 바뀌면 새로 연다
  const notis = new Set(); let nch = null, nid = null; const tune = () => { const id = user?.id || null; if (id === nid || !notis.size) return; if (nch) Promise.resolve(sb.removeChannel(nch)).catch(() => {}); nch = null; nid = id; if (id) try { nch = sb.channel('noti-' + id).on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${id}` }, m => notis.forEach(f => f(m.new))).subscribe(); } catch (e) { console.warn(e); } };
  const uuid = () => crypto.randomUUID(), sign = b => async L => { const o = {}; for (let i = 0; i < L.length; i += 100) { const N = L.slice(i, i + 100), r = chk(await sb.storage.from(b).createSignedUrls(N.map(n => n.slice(b.length + 1)), 3600)); N.forEach((n, k) => { if (r[k]?.signedUrl) o[n] = r[k].signedUrl; }); } return o; };
  const fileOf = (m, w) => 'daily/' + (w === 't' || w === 'm' ? `${m.key}_${w}.jpg` : w === 's' ? m.mini ? `${m.key}_s.mp4` : m.ext === 'jpg' ? `${m.key}_t.jpg` : `${m.key}.${m.ext}` : `${m.key}.${m.ext}`), allOf = k => [`${k.key}.${k.ext}`, k.key + '_t.jpg', k.key + '_m.jpg', k.key + '_s.mp4'];
  return {
    mode: 'live',
    async init() {
      const createClient = await sdk(), q = new URLSearchParams(location.search), h = new URLSearchParams(location.hash.slice(1)), code = q.get('code'), at = h.get('access_token'), rt = h.get('refresh_token'), bad = h.get('error_code') || q.get('error_code') || h.get('error') || q.get('error');
      if (code || at || bad) history.replaceState(null, '', location.pathname); // 주소에 남은 열쇠는 바로 지운다
      sb = createClient(CFG.supabaseUrl, CFG.supabaseKey, { auth: { flowType: 'pkce', detectSessionInUrl: false } });
      // 메일 링크는 어느 브라우저에서 열어도 되게 따로 보낸다. 이 창구는 로그인 상태를 저장하지 않는다
      mail = createClient(CFG.supabaseUrl, CFG.supabaseKey, { auth: { flowType: 'implicit', detectSessionInUrl: false, persistSession: false, autoRefreshToken: false, storageKey: 'gak-mail' } });
      fetch(`${CFG.supabaseUrl}/auth/v1/settings`, { headers: { apikey: CFG.supabaseKey } }).then(r => r.json()).then(d => { const x = d?.external || {}; ways.google = !!x.google; ways.kakao = CFG.login.kakao = !!x.kakao; ways.email = x.email !== false; }).catch(() => {}); // 구글이나 카카오를 켜면 버튼이 저절로 생긴다
      if (at && rt) { const r = await sb.auth.setSession({ access_token: at, refresh_token: rt }); back = r.error ? { bad: 'otp_expired' } : { type: h.get('type') || 'signup' }; } else if (code) { const r = await sb.auth.exchangeCodeForSession(code); back = r.error ? { bad: r.error.code || 'code' } : { type: 'social' }; } else if (bad) back = { bad };
      user = (await sb.auth.getSession()).data.session?.user || null; await settle();
      sb.auth.onAuthStateChange((_, s) => { const n = s?.user || null; if (n?.id !== user?.id || n?.is_anonymous !== user?.is_anonymous) { user = n; setTimeout(() => settle().then(tell)); } });
    },
    back: () => { const b = back; back = null; return b; }, ways: () => ways, onMe(f) { subs.add(f); return () => subs.delete(f); },
    me: () => me,
    async signUp({ email, password, agree }) { await ticket(); mark(); const r = await mail.auth.signUp({ email, password, options: { emailRedirectTo: here(), data: { agree } } }); if (r.error) throw fail(r.error); if (r.data.user && !r.data.session && !r.data.user.identities?.length) throw new Error('user_already_exists'); if (r.data.session) { await sb.auth.setSession(r.data.session); await settle(r.data.user); return me; } return { mail: true }; },
    async signIn({ email, password }) { await ticket(); const r = await sb.auth.signInWithPassword({ email, password }); if (r.error) throw fail(r.error); return settle(r.data.user); },
    async verifyCode(email, token) { await ticket(); const r = await sb.auth.verifyOtp({ email, token, type: 'email' }); if (r.error) throw fail(r.error); return settle(r.data.user); },
    async resend(email) { const r = await mail.auth.resend({ type: 'signup', email, options: { emailRedirectTo: here() } }); if (r.error) throw fail(r.error); },
    async forgot(email) { mark(); const r = await mail.auth.resetPasswordForEmail(email, { redirectTo: here() }); if (r.error) throw fail(r.error); },
    async social(provider) { await ticket(); mark(); const r = await sb.auth.signInWithOAuth({ provider, options: { redirectTo: here(), ...(provider === 'google' ? { queryParams: { prompt: 'select_account' } } : {}) } }); if (r.error) throw fail(r.error); return new Promise(() => {}); },
    // 지금 비밀번호를 확인하면서 새로 로그인한 상태로 바꾼다
    async setPassword(password, old) { if (old != null) { const r = await mail.auth.signInWithPassword({ email: user.email, password: old }); if (r.error) throw new Error(r.error.code === 'invalid_credentials' ? 'wrong_password' : r.error.code || r.error.message); await sb.auth.setSession(r.data.session); } const r = await sb.auth.updateUser({ password }); if (r.error) throw fail(r.error); if (r.data.user) user = r.data.user; await loadMe(); },
    async logout(all) { const r = await sb.auth.signOut({ scope: all ? 'global' : 'local' }); if (r?.error && all) throw fail(r.error); user = me = null; wipe(); keep('gak:move', null); tell(); },
    async bye() { const t = (await sb.auth.getSession()).data.session?.access_token, r = await fetch(`${CFG.supabaseUrl}/functions/v1/bye`, { method: 'POST', headers: { 'content-type': 'application/json', apikey: CFG.supabaseKey, authorization: `Bearer ${t}` }, body: JSON.stringify({ sure: '탈퇴' }) }); if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'leave_failed'); await sb.auth.signOut({ scope: 'local' }).catch(() => {}); user = me = null; wipe(); try { Object.keys(localStorage).filter(k => /^gak:/.test(k)).forEach(k => localStorage.removeItem(k)); } catch {} tell(); },
    async updateMe(p) { await guest(); await rpc('set_profile', { p }); await loadMe(); },
    feed: ({ region, template, q, liked } = {}) => rpc('get_feed', { p_region: region || null, p_template: template || null, p_q: q || null, p_liked: !!liked }),
    // 팟 찾기: 마감, 관심, 채팅
    pot: s => rpc('get_pot', { p_slug: s }), async like(s, on) { await guest(); return rpc('like_event', { p_slug: s, p_on: on }); }, setDeadline: (s, at) => rpc('set_deadline', { p_slug: s, p_at: at || null }), async saveKinds(L) { await guest(); await rpc('save_kinds', { p: L }); me.kinds = L; setMine(L); },
    async chats() { return user ? rpc('my_chats') : []; }, chat: id => rpc('get_chat', { p_chat: id }), async sendChat({ slug, id }, b) { await guest(); return rpc('send_chat', { p_body: b, p_slug: id ? null : slug, p_chat: id || null }); }, blockChat: (id, why) => rpc('block_chat', { p_chat: id, p_reason: why || null }),
    onChat: (id, f) => hear('chat:' + id, () => f()),
    async invite(slug) { const d = await rpc('get_invite', { p_slug: slug }); if (d) ids.set(slug, d.event.id); return d; },
    async tickets() { return user ? rpc('my_events') : []; },
    async create(d) { await guest(); return rpc('create_event', { p: d }); }, update: (s, p) => rpc('update_event', { p_slug: s, p }),
    async join(s, { status = 'going', name, pin, answers = {}, team, seat } = {}) { await guest(); return rpc('join_event', { p_slug: s, p_status: status, p_name: name || null, p_pin: pin || null, p_answers: answers, p_team: team || null, p_seat: seat || null }); },
    async claim(s, name, pin) { await guest(); return rpc('claim_seat', { p_slug: s, p_name: name, p_pin: pin }); },
    host: (_, p, action, value) => rpc('host_action', { p_participant: p, p_action: action, p_value: value ?? null }), shuffle: s => rpc('shuffle_teams', { p_slug: s }), checkin: (s, c) => rpc('check_in', { p_slug: s, p_code: c }),
    post: (s, type, c) => rpc('add_post', { p_slug: s, p_type: type, p_content: c }), delPost: (_, id) => rpc('delete_post', { p_id: id }), poke: (_, p, m) => rpc('poke', { p_participant: p, p_message: m }),
    vote: (_, poll, o) => rpc('vote', { p_poll: poll, p_option: o ?? null }), addPoll: (s, q, o) => rpc('add_poll', { p_slug: s, p_question: q, p_options: o }),
    async photo(s, blob) { const path = `${ids.get(s)}/${uuid()}.jpg`; chk(await sb.storage.from('film').upload(path, blob, { contentType: 'image/jpeg' })); await rpc('add_post', { p_slug: s, p_type: 'photo', p_path: path }); },
    async photoUrls(list) { const U = list.length ? await grab(list.map(p => 'film/' + p.path), sign('film')) : {}; return Object.fromEntries(list.map(p => [p.id, U['film/' + p.path]])); },
    saveRound: (s, r) => rpc('save_round', { p_slug: s, p: { ...r, shares: r.shares.map(x => ({ participant_id: x.pid, amount: x.amount })) } }), delRound: (_, id) => rpc('delete_round', { p_id: id }),
    paid: (_, id, on = true) => rpc('claim_paid', { p_share: id, p_paid: on }), confirm: (_, id, ok = true) => rpc('confirm_paid', { p_share: id, p_ok: ok }),
    safety: (s, car, arrived = false) => rpc('make_safety_link', { p_slug: s, p_car: car || null, p_arrived: arrived }), safe: t => rpc('get_safety_link', { p_token: t }),
    way: s => rpc('get_way', { p_slug: s }), shareWay: (s, p) => rpc('share_way', { p_slug: s, p }), stopWay: s => rpc('stop_way', { p_slug: s }), setMeet: (s, p) => rpc('set_meet', { p_slug: s, p }),
    // 추억: 큰 사진과 작은 사진을 같이 올리고, 볼 때는 한 시간짜리 주소를 받아 쓴다
    async memory(s) { if (!user) throw new Error('not_member'); const d = await rpc('get_memory', { p_slug: s }); if (d) ids.set(s, d.event.id); return d; }, async memories() { return user ? rpc('my_memories') : []; },
    keepMemory: (s, p) => rpc('add_memory', { p_slug: s, p }), react: (_, id, k) => rpc('react_memory', { p_id: id, p_sticker: k || null }),
    async keepPhoto(s, q) { const path = `${ids.get(s)}/${user.id}/${uuid()}.jpg`, B = sb.storage.from('memory'), o = { contentType: 'image/jpeg', cacheControl: '31536000' }; await Promise.all([[path, q.big], [path.replace('.jpg', '_s.jpg'), q.small]].map(async ([n, b]) => chk(await B.upload(n, b, o)))); return rpc('add_memory', { p_slug: s, p: { kind: q.kind || 'photo', path, w: q.w, h: q.h } }); },
    async dropMemory(_, m) { if (m.path) await sb.storage.from('memory').remove([m.path, m.path.replace('.jpg', '_s.jpg')]).catch(() => {}); await rpc('delete_memory', { p_id: m.id }); },
    async memUrls(L, small) { const nm = m => (m.film ? 'film/' : 'memory/') + (small && !m.film ? m.path.replace('.jpg', '_s.jpg') : m.path), Q = L.filter(m => m.path), out = {}; for (const b of ['memory', 'film']) { const N = Q.filter(m => !!m.film === (b === 'film')); if (!N.length) continue; const U = await grab(N.map(nm), sign(b)); N.forEach(m => { if (U[nm(m)]) out[m.id] = U[nm(m)]; }); } return out; },
    // 일상 공유: 파일을 먼저 비공개 저장소에 올리고 한 줄을 남긴다. 같은 시간에 다시 올리면 옛 파일은 지운다
    async day(s) { if (!user) throw new Error('not_member'); const d = await rpc('get_day', { p_slug: s }); if (d) ids.set(s, d.event.id); return d; },
    async addDay(s, q) {
      if (!ids.has(s)) await this.day(s); const key = `${ids.get(s)}/${user.id}/${uuid()}`, B = sb.storage.from('daily'), type = { mp4: 'video/mp4', webm: 'video/webm', jpg: 'image/jpeg' }[q.ext], F = [[`${key}.${q.ext}`, q.blob, type], [key + '_t.jpg', q.thumb, 'image/jpeg'], ...(q.map ? [[key + '_m.jpg', q.map, 'image/jpeg']] : []), ...(q.mini ? [[key + '_s.mp4', q.mini, 'video/mp4']] : [])];
      try { await Promise.all(F.map(([n, b, t]) => B.upload(n, b, { contentType: t, cacheControl: '31536000' }).then(chk))); const r = await rpc('add_daily', { p_slug: s, p: { kind: q.kind, key, ext: q.ext, w: q.w, h: q.h, ms: q.ms || 0, sound: !!q.sound, deco: q.deco, reel: q.reel, slot: q.slot, mini: !!q.mini } }); F.forEach(([n, b, t]) => keepMine('daily/' + n, b.type ? b : new Blob([b], { type: t }))); if (r.old) { const O = allOf(r.old); forget(O.map(n => 'daily/' + n)); B.remove(O).catch(() => {}); } return r; } catch (e) { B.remove(F.map(x => x[0])).catch(() => {}); throw e; }
    },
    editDay: (id, p) => rpc('edit_daily', { p_id: id, p }), reactDay: (id, k) => rpc('react_daily', { p_id: id, p_sticker: k || null }),
    async dropDay(m) { const F = allOf(m); await sb.storage.from('daily').remove(F).catch(() => {}); await rpc('drop_daily', { p_id: m.id }); forget(F.map(n => 'daily/' + n)); },
    // what: v 원본, s 작은 칸용 움짤, t 멈춘 그림, m 지도 스티커 그림. each(컷, 주소) 는 하나씩 준비될 때마다 부른다
    async dayUrls(L, what = 'v', each) { const by = {}; L.forEach(m => (by[fileOf(m, what)] ||= []).push(m)); const U = await grab(Object.keys(by), sign('daily'), each && ((n, u) => by[n].forEach(m => each(m, u)))); return Object.fromEntries(L.map(m => [m.id, U[fileOf(m, what)]]).filter(x => x[1])); },
    // 홈 카드: 내가 가는 모임마다 온 사람들과 지금 올라온 컷
    async groups() { return user ? rpc('my_groups') : null; },
    // 캐릭터: 온몸과 얼굴 그림 한 쌍
    async putChar(full, head) { await guest(); const id = 'c_v3' + uuid().replace(/-/g, '').slice(0, 14), ext = full.type === 'image/webp' ? 'webp' : 'png', B = sb.storage.from('covers'), a = `${user.id}/${id}.${ext}`, b = `${user.id}/${id}_h.${ext}`; await Promise.all([[a, full], [b, head]].map(([n, f]) => B.upload(n, f, { contentType: f.type, cacheControl: '31536000' }).then(chk))); return B.getPublicUrl(a).data.publicUrl; },
    // 예전 캐릭터 그림은 남겨 두지 않는다
    async dropChar(u = me?.char, keepMe) { const h = String(u || '').replace(/\.(png|webp)$/, '_h.$1'), n = String(u || '').split('/object/public/covers/')[1]; if (!u) return; if (!keepMe) await this.updateMe({ char_url: '', char_on: false, ...(me.avatar === h ? { avatar: 'gamza' } : {}) }); if (n && me.avatar !== h && me.char !== u) await sb.storage.from('covers').remove([n, n.replace(/\.(png|webp)$/, '_h.$1')]).catch(() => {}); },
    eventChar: (s, u) => rpc('set_event_char', { p_slug: s, p_url: u || null }), myCat: (s, c) => rpc('set_my_cat', { p_slug: s, p_cat: c || null }),
    // 동의, 친구, 문의
    async agree(p) { await guest(); const a = await rpc('save_agree', { p }); if (me) me.agree = a; return a; },
    async wipeMedia() { const r = await rpc('wipe_media'); for (const b of ['daily', 'memory']) for (let i = 0; i < (r[b] || []).length; i += 100) await sb.storage.from(b).remove(r[b].slice(i, i + 100)).catch(() => {}); await loadMe(); },
    friends: () => rpc('my_friends'), newCode: () => rpc('new_friend_code'), findFriend: c => rpc('find_friend', { p_code: c }), askFriend: c => rpc('ask_friend', { p_code: c }), answerFriend: (id, ok) => rpc('answer_friend', { p_id: id, p_ok: !!ok }), dropFriend: (id, block) => rpc('drop_friend', { p_id: id, p_block: !!block }),
    inviteFriends: (s, L) => rpc('invite_friends', { p_slug: s, p_ids: L }), async invites() { return user ? rpc('my_invites') : []; }, blocks: () => rpc('my_blocks'), async unblock(id) { chk(await sb.from('user_blocks').delete().eq('blocker_id', user.id).eq('blocked_id', id)); },
    async ask(p) { await guest(); await rpc('send_inquiry', { p }); }, async asks() { return user ? rpc('my_inquiries') : { mine: [], all: null }; }, answer: (id, t) => rpc('answer_inquiry', { p_id: id, p_text: t }),
    async report(s, reason, detail, target, block) { await guest(); return rpc('report_event', { p_slug: s, p_reason: reason, p_detail: detail || null, p_target: target || null, p_block: !!block }); },
    async cover(blob) { const ext = { 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' }[blob.type] || 'jpg', path = `${user.id}/${uuid()}.${ext}`; chk(await sb.storage.from('covers').upload(path, blob, { contentType: blob.type })); return sb.storage.from('covers').getPublicUrl(path).data.publicUrl; },
    // 핀 링크, 검색어, 고른 사진을 서버 도우미(pics)에게 맡긴다
    async pic(q) { if (/^https:\/\/(thumb|upload)\.wikimedia\.org\//.test(q.img || '')) { const r = await fetch(q.img, { referrerPolicy: 'no-referrer' }).catch(() => null); if (r?.ok) return { blob: await r.blob() }; } await guest(); const t = (await sb.auth.getSession()).data.session?.access_token, r = await fetch(`${CFG.supabaseUrl}/functions/v1/pics`, { method: 'POST', headers: { 'content-type': 'application/json', apikey: CFG.supabaseKey, authorization: `Bearer ${t}` }, body: JSON.stringify(q) }); if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'pics_off'); if (q.q) { const d = await r.json(); return d.items?.length ? d : commons(q.q); } const h = k => decodeURIComponent(r.headers.get(k) || ''); return { blob: await r.blob(), src: { by: h('x-gak-by'), url: h('x-gak-url') } }; },
    async card(s, name, blob) { chk(await sb.storage.from('og').upload(`${s}/${name}.jpg`, blob, { contentType: 'image/jpeg', upsert: true, cacheControl: '300' })); return sb.storage.from('og').getPublicUrl(`${s}/${name}.jpg`).data.publicUrl; },
    async notis() { if (!user) return []; const { data } = await sb.from('notifications').select('id,kind,title,body,read_at,created_at,events(slug)').order('created_at', { ascending: false }).limit(50); return (data || []).map(n => ({ ...n, slug: n.events?.slug })); }, readNotis: () => rpc('read_notifications'),
    onNoti(f) { notis.add(f); tune(); return () => notis.delete(f); },
    onFeed: f => hear('feed', p => f(p?.slug)),
    subscribe(slug, f) { const off = hear('invite:' + slug, p => f(p || { kind: 'change' })), vis = () => document.hidden || f({ kind: 'change' }); document.addEventListener('visibilitychange', vis); return () => { document.removeEventListener('visibilitychange', vis); off(); }; },
    async push(sub) { const j = sub.toJSON(); await rpc('save_push', { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth }); },
  };
}
