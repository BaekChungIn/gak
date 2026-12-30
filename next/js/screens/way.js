// 가는 길: 서로 어디쯤인지, 몇 분 뒤 도착하는지 한 지도에서 본다
import { $, $$, set, node, html, raw, I, fmt, toast, sheet, buzz, clamp, reduced } from '../util.js';
import { store, why } from '../store/index.js';
import { go, back } from '../main.js';
import { av, palVars } from '../ui.js';
import { faceOf } from '../char.js';
import { kindOf } from '../kinds.js';
import { burst } from '../art/fx.js';
import { openMap, far } from '../map.js';
import { rider, dress, arc, INK } from '../rider.js';
import { pickPlace } from '../place.js';
import * as W from '../way.js';
import { agreed } from '../consent.js';
export const load = async r => { const [d, w] = await Promise.all([store.invite(r.slug), store.way(r.slug).catch(() => null)]); return { d, w }; };
const HOW = [['walk', '걸어서'], ['ride', '대중교통'], ['car', '차']];
export function mount(el, r, D) {
  const slug = r.slug; let { d, w } = D || {}; if (!d || !w || d.me?.status !== 'going') { toast('각 잡은 사람만 볼 수 있어요'); setTimeout(() => go('/e/' + slug, { replace: true })); return; }
  const e = d.event, me = d.me.id, skew = +new Date(w.now) - Date.now(), t0 = +new Date(e.starts_at), P = id => d.participants.find(p => p.id === id); let map = null, dest = null, pins = {}, alive = true, tm, free = false, prev = {}, foc = null, raf = 0, min = false; const ink = id => INK[Math.max(0, d.participants.findIndex(p => p.id === id)) % INK.length];
  const root = node(html`<div class="way" style="${palVars(e.cover)}"><div class="map" id="mp"></div><header class="ih"><button class="rb" id="bk" aria-label="뒤로">${raw(I.back)}</button><p class="wtt"><strong class="cut">${e.title}</strong><span id="lt"></span></p><button class="rb" id="all" aria-label="모두 한눈에 보기">${raw(I.men)}</button></header><section class="wsh"><button class="wgr" id="gr" aria-label="목록 접기"><i></i></button><div id="sh"></div></section></div>`); el.append(root); const B = $('#sh', root), box = $('.wsh', root), mp = $('#mp', root);
  const now = () => Date.now() + skew, left = () => { const m = Math.round((t0 - now()) / 6e4); return m > 60 ? `${fmt.time(t0)}, ${Math.floor(m / 60)}시간 ${m % 60}분 남음` : m > 0 ? `${fmt.time(t0)}, ${m}분 남음` : m > -5 ? '지금 만날 시간' : `${-m}분 지났어요`; };
  // 사람마다 지금 상태
  const rows = () => d.participants.filter(p => p.status === 'going').map(p => {
    return W.statusOf(p, { q: w.people.find(x => x.id === p.id), S: p.id === me ? W.wayOf(slug) : null, geo: w.geo, t0, now: now() });
  }).sort((a, b) => a.k - b.k);
  function draw() {
    if (!alive) return; const R = rows(), S = W.wayOf(slug), h = d.is_host, open = w.open; $('#lt', root).textContent = left(); $('#all', root).hidden = !open;
    const list = html`<ul class="wl">${R.map(x => html`<li class="${x.off ? 'off' : ''}"><button data-p="${x.p.id}" aria-pressed="${foc === x.p.id}" style="--c:${ink(x.p.id)}">${av(x.p.char ? faceOf(x.p) : x.p.avatar)}<span class="grow"><strong class="cut">${x.p.id === me ? '나' : x.p.name}</strong><small>${x.t}</small></span>${x.here ? html`<em class="ok">${raw(I.check)}</em>` : x.eta ? html`<span class="wm"><b class="num">약 ${x.eta}분</b><small class="${x.late > 2 ? 'late' : ''}">${x.late > 2 ? `${x.late}분 늦을 듯` : `${fmt.time(x.arr)} 도착`}</small></span>` : ''}</button></li>`)}</ul>`;
    const n = R.filter(x => x.here).length, head = n === R.length && n > 1 ? '다 모였어요!' : n ? `${n}명 도착, ${R.length - n}명 남았어요` : R.some(x => x.eta) ? (k => k === R.length ? '다들 오는 중이에요' : `${k}명 오는 중이에요`)(R.filter(x => x.eta).length) : '아직 아무도 출발 안 했어요';
    const F = R.find(x => x.p.id === foc), nm = x => x.p.id === me ? '나는' : `${x.p.name}님은`, first = R.find(x => x.eta && x.p.id !== me), tit = F?.here ? `${F.p.id === me ? '나' : F.p.name + '님'} 도착!` : F?.eta ? `${nm(F)} 약 ${F.eta}분 뒤 도착` : head, sub = F ? `${F.t}${F.km && !F.t.includes('남음') ? F.km : ''}${F.late > 2 ? `. ${F.late}분 늦을 것 같아요` : ''}` : first ? `${first.p.name}님이 약 ${first.eta}분 뒤 ${n ? '다음으로' : '제일 먼저'} 와요` : '';
    const v = e.loc === false ? html`<h2>위치 보기가 꺼진 모임이에요</h2><p class="wn">${h ? '초대장 고치기의 ‘어떤 모임이야?’에서 켤 수 있어요.' : '여는 사람이 켜면 서로 어디쯤인지 볼 수 있어요.'}</p>` : !open ? html`<h2>${now() < +new Date(w.from) ? `${fmt.near(w.from)} ${fmt.time(w.from)}에 열려요` : '가는 길 지도가 닫혔어요'}</h2><p class="wn">${now() < +new Date(w.from) ? '모임 2시간 전부터 서로 어디쯤인지, 몇 분 뒤 도착하는지 여기에 떠요. 위치는 직접 켜야만 보여요.' : '모두의 위치는 지워졌어요.'}</p>${h ? html`<button class="btn line" id="pk">${raw(I.pin)}${w.geo ? '만날 곳 바꾸기' : '만날 곳 찍기'}</button>` : ''}`
      : html`<h2>${tit}</h2>${sub ? html`<p class="wsb">${sub}</p>` : ''}${w.geo ? '' : html`<p class="wn">${h ? '만날 곳을 찍어야 도착 시간이 나와요.' : '호스트가 만날 곳을 찍으면 도착 시간이 나와요.'}</p>`}${list}${h && !w.geo ? html`<button class="btn" id="pk">${raw(I.pin)}만날 곳 찍기</button>` : ''}${S ? S.state === 'here' ? html`<button class="btn line" id="off">내 위치 끄기</button>` : html`${S.err === 'weak' ? html`<p class="wn">위치 신호가 약해요. 창가나 바깥에서 다시 잡혀요.</p>` : ''}<div class="seg">${HOW.map(([k, t]) => html`<button data-how="${k}" aria-pressed="${S.how === k}">${t}</button>`)}</div><div class="w2"><button class="btn line" id="off">위치 끄기</button><button class="btn" id="im">도착했어요</button></div><p class="wf">GAK를 켜둬야 위치가 바뀌어요</p>` : (q => q?.state === 'here' ? html`<button class="btn line" id="off">내 위치 끄기</button>` : html`<button class="btn ${h && !w.geo ? 'line' : ''}" id="on">${q ? '내 위치 다시 켜기' : '출발했어요, 내 위치 켜기'}</button>${q ? html`<button class="btn line" id="off">위치 끄기</button>` : ''}`)(w.people.find(x => x.id === me))}`;
    if (B._h !== v.__html) { const y = $('.wl', B)?.scrollTop; B._h = v.__html; set(B, v); if (y) $('.wl', B).scrollTop = y; } place(R);
  }
  function place(R) {
    if (!map) return; const g = w.geo && [w.geo.a, w.geo.o]; if (g) { if (!dest) dest = map.pin(g, node(html`<div class="zr"><div class="wd"><b class="cut">${w.geo.n || e.location_name}</b><img src="art/h/${kindOf(e).icon || 'house'}.webp" alt=""><i></i></div></div>`), 2, 0); else dest.move(g); } else { dest?.off(); dest = null; }
    const seen = new Set(), H = R.filter(x => x.here); if (w.open) R.forEach((x, i) => { const at = x.here && g ? g : x.pos; if (!at) return; seen.add(x.p.id); let q = pins[x.p.id];
      if (!q) { const nd = rider(x.p, ink(x.p.id), x.p.id === me); q = pins[x.p.id] = { nd, cur: at, to: at, pin: map.pin(at, nd, x.p.id === me ? 40 : 30 - Math.min(20, i), 0) }; nd.onclick = () => focus(x.p.id); }
      if (q.to[0] !== at[0] || q.to[1] !== at[1]) { const t = performance.now(), gap = far(q.cur, at); if (gap > 15) q.left = at[1] < q.cur[1]; q.from = q.cur; q.to = at; q.t0 = t; q.dur = reduced() || document.hidden ? 1 : x.here ? 1400 : gap > 6000 ? 1500 : clamp(t - (q.last || t - 7000), 3500, 14000); q.last = t; spin(); }
      const k = H.indexOf(x); dress(q.nd, { how: x.how, here: x.here, old: x.stale, left: q.left ?? (g ? at[1] > g[1] : false), t: x.here ? '' : x.eta ? `${x.eta}분` : '', on: foc === x.p.id, dx: k < 0 ? 0 : (k - (H.length - 1) / 2) * 46, dy: k < 0 ? 0 : 58 });
      if (g && !x.here && !x.stale) { const L = arc(q.cur, g); q.ln ? q.ln.set(L) : q.ln = map.line(L, ink(x.p.id)); } else if (q.ln) { q.ln.off(); q.ln = null; }
      W.askTown(x, () => alive && draw()); });
    for (const k in pins) if (!seen.has(k)) { pins[k].pin.off(); pins[k].ln?.off(); delete pins[k]; } if (foc && !pins[foc]) foc = null; if (!free) fit(); else if (foc && pins[foc].to !== pins[foc].shown) { pins[foc].shown = pins[foc].to; map.go(pins[foc].to); }
  }
  // 새 위치로 툭 튀지 않고, 다음 소식이 올 때까지 천천히 움직인다
  let lastF = 0; function spin() { if (!raf) raf = requestAnimationFrame(step); }
  function step(t) { raf = 0; if (!alive || !map) return; let go = false; const ok = t - lastF > 32; if (ok) lastF = t; for (const k in pins) { const q = pins[k]; if (!q.from) continue; go = true; if (!ok) continue; const f = clamp((t - q.t0) / q.dur, 0, 1); q.cur = f >= 1 ? q.to : [q.from[0] + (q.to[0] - q.from[0]) * f, q.from[1] + (q.to[1] - q.from[1]) * f]; q.pin.move(q.cur); if (q.ln && w.geo) q.ln.set(arc(q.cur, [w.geo.a, w.geo.o])); if (f >= 1) q.from = null; q.nd.firstElementChild.classList.toggle('mv0', !q.from); } if (go) spin(); }
  function focus(id) { const q = pins[id]; if (!q) return; foc = foc === id ? null : id; buzz(8); if (foc) { free = true; q.shown = q.to; map.go(q.cur, 15); } else { free = false; last = ''; } draw(); }
  let last = ''; const fit = f => { const L = [...(w.geo ? [[w.geo.a, w.geo.o]] : []), ...Object.values(pins).map(p => p.to)], k = L.map(q => q.map(v => v.toFixed(3))).join() + mp.clientHeight; if (!L.length || !f && k === last) return; last = k; map.fit(L, [Math.min(190, mp.clientHeight * .36), 56, 56, 56]); };
  // 지도는 아래 판 바로 위까지만. 접으면 지도가 넓어진다
  const size = () => { const h = box.offsetHeight; if (mp._h === h) return; mp._h = h; mp.style.bottom = h - 24 + 'px'; if (map) { map.resize(); if (!free) fit(true); } }, ro = new ResizeObserver(size); ro.observe(box);
  const boot = async () => { const g = w.geo ? [w.geo.a, w.geo.o] : [37.5559, 126.9723]; try { map = await openMap(mp, g, w.geo ? 15 : 11); if (!map) return; map.on(() => { free = true; if (foc) { foc = null; draw(); } }); draw(); setTimeout(() => alive && map && (map.resize(), fit(true)), 400); } catch { if (alive) set(mp, html`<p class="mapno">지도를 못 불러왔어요. 목록은 그대로 볼 수 있어요.</p>`); } };
  const pull = async () => { clearTimeout(tm); if (!alive) return; if (document.visibilityState === 'visible') { const n = await store.way(slug).catch(() => null); if (n && alive) { w = n; const S = W.wayOf(slug); if (S) S.geo = n.geo; for (const q of w.people) { if (q.state === 'here' && prev[q.id] && prev[q.id] !== 'here' && q.id !== me) { toast(`${P(q.id)?.name || '친구'}님 도착!`, 'gamza'); buzz(14); } prev[q.id] = q.state; } draw(); } } tm = setTimeout(pull, w.open ? w.people.some(q => q.state !== 'here') ? 7000 : 15000 : 45000); };
  w.people.forEach(q => { prev[q.id] = q.state; }); const un = store.subscribe(slug, m => { if (m.kind === 'way') { clearTimeout(tm); tm = setTimeout(pull, 300); } else if (m.kind === 'poke' && m.to === me) { toast(`${m.name}: ${m.message}`, P(m.from)?.avatar); buzz([14, 50, 14]); } else if (['join', 'change'].includes(m.kind)) store.invite(slug).then(n => { if (n && alive) { d = n; draw(); } }).catch(() => {}); }), uw = W.onWay(s => { if (s?.state === 'here' && s.slug === slug && !s.cheer) { s.cheer = 1; burst(innerWidth / 2, innerHeight * .4, { n: 70 }); buzz([20, 40, 60]); toast('도착! 위치 알리기는 껐어요', 'gamza'); } draw(); }), tk = setInterval(draw, 20000);
  // 위치 켜기: 누구에게 언제까지 보이는지 먼저 알려 준다
  function turnOn(from, how) {
    if (!navigator.geolocation) return toast('이 브라우저는 위치를 못 써요'); W.start(slug, { geo: w.geo, how: how || guess(), until: w.to, from }); buzz(14); draw();
    const u = W.onWay(s => { if (s === null || s?.at) { u(); if (s === null && alive) { const c = sheet({ title: '위치가 꺼져 있어요', body: html`<p class="sub" style="line-height:1.6;margin-bottom:16px">아이폰은 설정 앱에서 개인정보 보호 및 보안, 위치 서비스, Safari 웹사이트를 ‘앱을 사용하는 동안’으로 바꿔주세요. 그다음 이 화면을 새로고침하고 다시 켜면 돼요.</p><button class="btn" data-x>알겠어요</button>` }); void c; } } });
  }
  const guess = () => 'ride';
  function ask() { if (agreed('loc') && localStorage.getItem('gak:wayok')) return turnOn(); const s = sheet({ title: '내 위치를 켤까요?', body: html`<ul class="wask"><li><strong>${d.participants.filter(p => p.status === 'going').length > 1 ? '온다고 한 사람들만' : '이 모임에 온다고 한 사람만'} 봐요</strong><small>${e.visibility === 'open' ? '처음 만나는 사람도 있으니 부담되면 켜지 않아도 돼요' : '링크만 받은 사람에게는 안 보여요'}</small></li><li><strong>출발한 곳은 안 보여요</strong><small>출발지에서 300m쯤 벗어나야 지도에 떠요</small></li><li><strong>끝나면 지워져요</strong><small>도착하거나 끄면 멈추고, 모임 1시간 뒤에는 서버에서도 지워요</small></li></ul><button class="btn" id="y">${agreed('loc') ? '위치 켜기' : '동의하고 위치 켜기'}</button><button class="btn line" data-x style="margin-top:8px">안 켤래요</button>` }); $('#y', s.body).onclick = async q => { const b = q.currentTarget; b.disabled = true; try { if (!agreed('loc')) await store.agree({ loc: true }); } catch (x) { b.disabled = false; return toast(why(x)); } try { localStorage.setItem('gak:wayok', '1'); } catch {} s.close(); turnOn(); }; }
  root.addEventListener('click', async q => {
    const b = q.target.closest('button'); if (!b) return; const a = b.dataset; if (b.id === 'bk') back('/e/' + slug); if (b.id === 'all') { free = false; foc = null; draw(); fit(true); } if (b.id === 'gr') { min = !min; box.classList.toggle('min', min); b.setAttribute('aria-label', min ? '목록 펼치기' : '목록 접기'); } if (b.id === 'on') ask(); if (b.id === 'off') { await W.stop(); store.stopWay(slug).catch(() => {}); toast('내 위치를 껐어요'); pull(); } if (b.id === 'im') W.here(); if (a.how) { buzz(5); W.setHow(a.how); }
    if (b.id === 'pk') { const v = await pickPlace({ value: w.geo, q: w.geo ? '' : e.location_name }); if (!v) return; try { await store.setMeet(slug, v); dest?.off(); dest = null; free = false; await pull(); toast('만날 곳을 찍었어요', 'gamza'); } catch (x) { toast(why(x)); } }
    if (a.p) { const x = rows().find(z => z.p.id === a.p); if (pins[a.p] && map) focus(a.p); else if (a.p !== me && x.off && w.open) store.poke(slug, a.p, '어디야?').then(() => toast(`${x.p.name}님에게 어디냐고 물어봤어요`, 'fire')).catch(z => toast(why(z))); }
  });
  boot(); draw(); try { if (sessionStorage.getItem('gak:wgo') === slug) { sessionStorage.removeItem('gak:wgo'); if (w.open && !W.wayOf(slug)) setTimeout(() => alive && ask(), 500); } } catch {} tm = setTimeout(pull, 7000);
  // 새로고침해도 이어서. 이미 허락한 브라우저일 때만 묻지 않고 켠다
  const sv = agreed('loc') && W.saved(slug); if (sv && w.open && !W.wayOf(slug)) navigator.permissions?.query({ name: 'geolocation' }).then(p => { if (p.state === 'granted' && alive) turnOn(sv.start, sv.how); }).catch(() => {});
  return () => { alive = false; un(); uw(); clearTimeout(tm); clearInterval(tk); ro.disconnect(); cancelAnimationFrame(raf); map?.end(); };
}
