// 지금 날씨: Open-Meteo (열쇠 없이 쓰는 공개 날씨. CC BY 4.0). 좌표는 1km쯤 뭉개서 물어본다
import { wxOf } from './deco.js';
const C = new Map();
export async function weatherAt(a, o) {
  const k = `${a.toFixed(2)},${o.toFixed(2)}`, c = C.get(k); if (c && Date.now() - c.t < 6e5) return c.v;
  const r = await fetch('https://api.open-meteo.com/v1/forecast?' + new URLSearchParams({ latitude: a.toFixed(2), longitude: o.toFixed(2), current: 'temperature_2m,weather_code,is_day', timezone: 'Asia/Seoul' })); if (!r.ok) throw new Error('weather'); const q = (await r.json()).current; if (!Number.isFinite(q?.temperature_2m)) throw new Error('weather');
  const v = { d: Math.round(q.temperature_2m), k: wxOf(q.weather_code, !!q.is_day) }; C.set(k, { t: Date.now(), v }); return v;
}
