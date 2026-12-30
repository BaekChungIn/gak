// 영상 파일 만들기: 그림을 한 장씩 넣으면 어디서나 열리는 MP4 하나로 묶는다.
// 아이폰 iOS 26 의 녹화 기능(MediaRecorder)은 영상이 눕거나 끊기는 버그가 있어서, 압축만 기기에 맡기고 파일은 우리가 직접 쓴다. 안 되는 브라우저에서만 녹화 기능을 쓴다
const u16 = n => [n >> 8 & 255, n & 255], u32 = n => [n >>> 24 & 255, n >>> 16 & 255, n >>> 8 & 255, n & 255], str = s => [...s].map(c => c.charCodeAt(0)), zero = n => new Uint8Array(n);
const join = L => { const o = new Uint8Array(L.reduce((a, b) => a + b.length, 0)); let p = 0; for (const b of L) { o.set(b, p); p += b.length; } return o; };
const box = (t, ...L) => { const b = join(L.map(x => x instanceof Uint8Array ? x : Uint8Array.from(x))); return join([Uint8Array.from([...u32(b.length + 8), ...str(t)]), b]); };
const full = (t, v, f, ...L) => box(t, [v, f >> 16 & 255, f >> 8 & 255, f & 255], ...L), MAT = [...u32(65536), ...zero(12), ...u32(65536), ...zero(12), ...u32(1073741824)];
const runs = L => { const o = []; for (const v of L) { const e = o[o.length - 1]; if (e && e[1] === v) e[0]++; else o.push([1, v]); } return o; };
const wait = ms => new Promise(r => setTimeout(r, ms));

function entry(T) {
  if (T.a) { const d = [0x05, T.conf.length, ...T.conf], c = [0x04, 13 + d.length, 0x40, 0x15, 0, 0, 0, ...u32(T.bps), ...u32(T.bps), ...d], es = [0x03, 3 + c.length + 3, 0, 0, 0, ...c, 0x06, 1, 2]; return box('mp4a', zero(6), u16(1), zero(8), u16(T.ch), u16(16), zero(4), u16(T.scale), u16(0), full('esds', 0, 0, es)); }
  const cs = T.cs, P = { bt709: 1, bt470bg: 5, smpte170m: 6, bt2020: 9, smpte432: 12 }, X = { bt709: 1, smpte170m: 6, linear: 8, 'iec61966-2-1': 13 }, M = { rgb: 0, bt709: 1, bt470bg: 5, smpte170m: 6, 'bt2020-ncl': 9 };
  return box('avc1', zero(6), u16(1), zero(16), u16(T.w), u16(T.h), u32(0x480000), u32(0x480000), zero(4), u16(1), zero(32), u16(24), [255, 255], box('avcC', T.conf), cs?.primaries ? box('colr', str('nclx'), u16(P[cs.primaries] || 1), u16(X[cs.transfer] || 1), u16(M[cs.matrix] ?? 1), [cs.fullRange ? 128 : 0]) : []);
}
function trak(T, id, MS) {
  const S = T.S, sum = S.reduce((a, s) => a + s.dur, 0), ms = Math.round(sum / T.scale * MS), stsc = []; T.C.forEach((c, i) => { if (!stsc.length || stsc[stsc.length - 1][1] !== c.n) stsc.push([i + 1, c.n]); });
  const stts = runs(S.map(s => s.dur)), off = S.some(s => s.off), ctts = off ? runs(S.map(s => s.off)) : null, keys = T.a ? null : S.flatMap((s, i) => s.key ? [i + 1] : []);
  return box('trak', full('tkhd', 0, 7, zero(8), u32(id), zero(4), u32(ms), zero(8), u16(0), u16(0), u16(T.a ? 256 : 0), zero(2), MAT, u32(T.a ? 0 : T.w * 65536), u32(T.a ? 0 : T.h * 65536)),
    box('mdia', full('mdhd', 0, 0, zero(8), u32(T.scale), u32(sum), u16(0x55c4), u16(0)), full('hdlr', 0, 0, zero(4), str(T.a ? 'soun' : 'vide'), zero(12), str('GAK'), [0]),
      box('minf', T.a ? full('smhd', 0, 0, zero(4)) : full('vmhd', 0, 1, zero(8)), box('dinf', full('dref', 0, 0, u32(1), full('url ', 0, 1))),
        box('stbl', full('stsd', 0, 0, u32(1), entry(T)), full('stts', 0, 0, u32(stts.length), stts.flatMap(r => [...u32(r[0]), ...u32(r[1])])), ctts ? full('ctts', 1, 0, u32(ctts.length), ctts.flatMap(r => [...u32(r[0]), ...u32(r[1])])) : [], keys ? full('stss', 0, 0, u32(keys.length), keys.flatMap(u32)) : [],
          full('stsc', 0, 0, u32(stsc.length), stsc.flatMap(r => [...u32(r[0]), ...u32(r[1]), ...u32(1)])), full('stsz', 0, 0, u32(0), u32(S.length), S.flatMap(s => u32(s.d.length))), full('stco', 0, 0, u32(T.C.length), T.C.flatMap(c => u32(c.at)))))));
}
// 트랙들을 0.5초씩 번갈아 담는다. 목차(moov)를 앞에 둬서 받으면서 바로 재생된다
export function writeMp4(TR) {
  const MS = 1000, all = []; TR.forEach(T => { T.C = []; let t = 0, c = null; for (const s of T.S) { if (!c || t - c.t0 >= T.scale / 2) { c = { T, t0: t, sec: t / T.scale, n: 0, L: [], size: 0, at: 0 }; T.C.push(c); all.push(c); } c.L.push(s.d); c.n++; c.size += s.d.length; t += s.dur; } });
  all.sort((a, b) => a.sec - b.sec || (a.T.a ? 1 : 0) - (b.T.a ? 1 : 0)); const dur = Math.max(...TR.map(T => T.S.reduce((a, s) => a + s.dur, 0) / T.scale)), ftyp = box('ftyp', str('isom'), u32(512), str('isomiso2avc1mp41'));
  const moov = () => box('moov', full('mvhd', 0, 0, zero(8), u32(MS), u32(Math.round(dur * MS)), u32(65536), u16(256), zero(10), MAT, zero(24), u32(TR.length + 1)), ...TR.map((T, i) => trak(T, i + 1, MS)));
  let at = ftyp.length + moov().length + 8; for (const c of all) { c.at = at; at += c.size; } const m = moov(), size = all.reduce((a, c) => a + c.size, 0);
  return new Blob([ftyp, m, Uint8Array.from([...u32(size + 8), ...str('mdat')]), ...all.flatMap(c => c.L)], { type: 'video/mp4' });
}

const TRY = ['avc1.640028', 'avc1.4d0028', 'avc1.42e028', 'avc1.42e01f'], pick = {};
async function codec(w, h, fps, bps) { if (typeof VideoEncoder !== 'function') return null; for (const c of TRY) { const o = { codec: c, width: w, height: h, bitrate: bps, framerate: fps, avc: { format: 'avc' } }; try { if ((await VideoEncoder.isConfigSupported(o)).supported) return o; } catch {} } return null; }
const REC = () => typeof MediaRecorder === 'function' && ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1.42E01E,opus', 'video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp8,opus', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t));
export const canFilm = () => typeof VideoEncoder === 'function' || !!REC();

// const m = await movie({ canvas, fps, bps }); await m.add(초); ... const { blob, ext, ms } = await m.end({ pcm, rate })
export async function movie({ canvas, fps = 30, bps = 4e6, stream }) {
  const w = canvas.width, h = canvas.height, C = pick[w + 'x' + h] ||= await codec(w, h, fps, bps); let n = 0, bad = null, last = 0;
  if (C) {
    const S = []; let conf = null, cs = null; const enc = new VideoEncoder({ error: e => { bad = e; }, output: (k, m) => { const d = new Uint8Array(k.byteLength); k.copyTo(d); S.push({ d, pts: k.timestamp, key: k.type === 'key' }); if (m?.decoderConfig?.description) { const b = m.decoderConfig.description; conf ||= new Uint8Array(b instanceof ArrayBuffer ? b.slice(0) : b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); cs ||= m.decoderConfig.colorSpace; } } }); enc.configure({ ...C, bitrate: bps, framerate: fps });
    return { live: false, w, h, fps,
      async add(t) { if (bad) throw bad; const f = new VideoFrame(canvas, { timestamp: Math.round(t * 1e6), duration: Math.round(1e6 / fps) }); enc.encode(f, { keyFrame: n++ % (fps * 2) === 0 }); f.close(); last = t; while (enc.encodeQueueSize > 5 && !bad) await wait(3); },
      async end({ pcm, rate } = {}) {
        await enc.flush(); try { enc.close(); } catch {} if (bad) throw bad; if (!conf || !S.length) throw new Error('movie_empty'); const scale = 90000, ts = v => Math.round(v * scale / 1e6), D = S.map(s => s.pts).sort((a, b) => a - b).map(ts), b0 = D[0], step = Math.round(scale / fps);
        S.forEach((s, i) => { s.dur = Math.max(1, i + 1 < D.length ? D[i + 1] - D[i] : step); s.off = ts(s.pts) - D[i]; }); void b0; const TR = [{ S, scale, conf, cs, w, h }], a = pcm?.length ? await aac(pcm, rate).catch(e => { console.warn('소리는 빠졌어요', e); return null; }) : null; if (a) TR.push(a);
        return { blob: writeMp4(TR), ext: 'mp4', ms: Math.round((last + 1 / fps) * 1000), sound: !!a }; },
      cancel() { try { enc.close(); } catch {} } };
  }
  const type = REC(); if (!type) throw new Error('movie_none'); const st = canvas.captureStream(fps), L = []; stream?.getAudioTracks().forEach(t => st.addTrack(t)); const r = new MediaRecorder(st, { mimeType: type, videoBitsPerSecond: bps }); r.ondataavailable = e => e.data.size && L.push(e.data); r.onerror = e => { bad = e.error || e; }; let t0 = 0;
  return { live: true, w, h, fps,
    async add(t) { if (bad) throw bad; if (!t0) { r.start(); t0 = performance.now() - t * 1000; } last = t; const due = t0 + t * 1000 - performance.now(); if (due > 1) await wait(due); st.getVideoTracks()[0].requestFrame?.(); },
    async end() { await wait(80); await new Promise(ok => { r.onstop = ok; r.stop(); }); st.getVideoTracks().forEach(t => t.stop()); return { blob: new Blob(L, { type: type.split(';')[0] }), ext: /mp4/.test(type) ? 'mp4' : 'webm', ms: Math.round((last + 1 / fps) * 1000), sound: !!stream?.getAudioTracks().length }; },
    cancel() { try { r.state !== 'inactive' && r.stop(); } catch {} } };
}
// 소리(Float32 채널들)를 AAC 로
async function aac(pcm, rate) {
  if (typeof AudioEncoder !== 'function') return null; const ch = pcm.length, o = { codec: 'mp4a.40.2', sampleRate: rate, numberOfChannels: ch, bitrate: 128000 }; if (!(await AudioEncoder.isConfigSupported(o)).supported) return null;
  const S = []; let conf = null, bad = null; const enc = new AudioEncoder({ error: e => { bad = e; }, output: (k, m) => { const d = new Uint8Array(k.byteLength); k.copyTo(d); S.push({ d, dur: 1024, off: 0, key: true }); const b = m?.decoderConfig?.description; if (b) conf ||= new Uint8Array(b instanceof ArrayBuffer ? b.slice(0) : b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); } }); enc.configure(o);
  const N = pcm[0].length, Z = 4096; for (let i = 0; i < N; i += Z) { const n = Math.min(Z, N - i), d = new Float32Array(n * ch); for (let c = 0; c < ch; c++) d.set(pcm[c].subarray(i, i + n), c * n); const a = new AudioData({ format: 'f32-planar', sampleRate: rate, numberOfFrames: n, numberOfChannels: ch, timestamp: Math.round(i / rate * 1e6), data: d }); enc.encode(a); a.close(); if (enc.encodeQueueSize > 30) await wait(3); }
  await enc.flush(); enc.close(); if (bad) throw bad; if (!S.length) return null;
  if (!conf) { const ri = [96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000].indexOf(rate); conf = Uint8Array.from([2 << 3 | ri >> 1, (ri & 1) << 7 | ch << 3]); } return { a: true, S, scale: rate, conf, ch, bps: 128000 };
}
// 파일 속 소리를 꺼낸다. 소리가 없으면 null
export async function soundOf(blob, from = 0, sec = 0) {
  try { const A = window.AudioContext || window.webkitAudioContext, x = new (window.OfflineAudioContext || A)(2, 48000, 48000), b = await x.decodeAudioData(await blob.arrayBuffer()), i = Math.floor(from * b.sampleRate), n = sec ? Math.min(b.length - i, Math.ceil(sec * b.sampleRate)) : b.length - i; if (n <= 0) return null; const L = Array.from({ length: Math.min(2, b.numberOfChannels) }, (_, c) => b.getChannelData(c).slice(i, i + n)); return L.some(q => q.some(v => Math.abs(v) > .0004)) ? { pcm: L, rate: b.sampleRate } : null; } catch { return null; }
}
