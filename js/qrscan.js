// QR 읽기: 폰에 든 기능이 있으면 그걸 쓰고, 없으면(아이폰) 작은 도구를 받아서 읽는다. 화면은 이 휴대폰 밖으로 나가지 않는다
import { $, node, html, raw, I, over, toast, buzz } from './util.js';
const LIB = ['https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js', 'https://unpkg.com/jsqr@1.4.0/dist/jsQR.js'];
const load = async () => { for (const u of LIB) { if (window.jsQR) break; await new Promise(r => { const s = document.createElement('script'); s.src = u; s.onload = s.onerror = r; document.head.append(s); }); } return window.jsQR || null; };
export function scanQr(hint = '친구 코드의 QR을 비춰주세요') {
  return new Promise(done => {
    let alive = true, st = null, tm; const root = node(html`<div class="qsc" role="dialog" aria-modal="true" aria-label="QR 찍기"><video playsinline muted></video><div class="qw"></div><header><button class="ib" aria-label="닫기">${raw(I.x)}</button></header><p>${hint}</p></div>`), v = $('video', root); document.body.append(root); requestAnimationFrame(() => root.classList.add('on'));
    const close = r => { if (!alive) return; alive = false; clearTimeout(tm); st?.getTracks().forEach(t => t.stop()); root.classList.remove('on'); setTimeout(() => root.remove(), 260); done(r || null); }; over(root, () => close()); $('button', root).onclick = () => close();
    (async () => {
      try { st = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } }, audio: false }); } catch { toast('휴대폰 설정에서 카메라를 허용해 주세요'); return close(); }
      if (!alive) return st.getTracks().forEach(t => t.stop()); v.srcObject = st; await v.play().catch(() => {}); let det = null, js = null; try { if (window.BarcodeDetector && (await BarcodeDetector.getSupportedFormats()).includes('qr_code')) det = new BarcodeDetector({ formats: ['qr_code'] }); } catch {} if (!det && !(js = await load())) { toast('QR 도구를 못 받았어요. 코드를 직접 적어주세요'); return close(); }
      const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }); const step = async () => { if (!alive) return; let t = ''; try { if (v.videoWidth) { if (det) t = (await det.detect(v))[0]?.rawValue || ''; else { const s = Math.min(v.videoWidth, v.videoHeight), n = 480; c.width = c.height = n; x.drawImage(v, (v.videoWidth - s) / 2, (v.videoHeight - s) / 2, s, s, 0, 0, n, n); t = js(x.getImageData(0, 0, n, n).data, n, n, { inversionAttempts: 'dontInvert' })?.data || ''; } } } catch {} if (t) { buzz([12, 30, 12]); return close(t); } tm = setTimeout(step, 130); }; step();
    })();
  });
}
