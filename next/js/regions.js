// 전국 지역 고르기. 저장 값은 '서울 성동구 성수'처럼 큰 곳부터 적어서, '서울'만 골라도 그 안의 모임이 다 나온다
import { $, set, html, raw, I, sheet, buzz } from './util.js';
const L = (n, s) => [n, s.split(' ')];
export const REGIONS = [
  L('서울', '강남구 강동구 강북구 강서구 관악구 광진구 구로구 금천구 노원구 도봉구 동대문구 동작구 마포구 서대문구 서초구 성동구 성북구 송파구 양천구 영등포구 용산구 은평구 종로구 중구 중랑구'),
  L('경기', '가평군 고양시 과천시 광명시 광주시 구리시 군포시 김포시 남양주시 동두천시 부천시 성남시 수원시 시흥시 안산시 안성시 안양시 양주시 양평군 여주시 연천군 오산시 용인시 의왕시 의정부시 이천시 파주시 평택시 포천시 하남시 화성시'),
  L('인천', '강화군 검단구 계양구 남동구 미추홀구 부평구 서해구 연수구 영종구 옹진군 제물포구'),
  L('부산', '강서구 금정구 기장군 남구 동구 동래구 부산진구 북구 사상구 사하구 서구 수영구 연제구 영도구 중구 해운대구'),
  L('대구', '군위군 남구 달서구 달성군 동구 북구 서구 수성구 중구'),
  L('대전', '대덕구 동구 서구 유성구 중구'), L('광주', '광산구 남구 동구 북구 서구'), L('울산', '남구 동구 북구 울주군 중구'), L('세종', '세종시'),
  L('강원', '강릉시 고성군 동해시 삼척시 속초시 양구군 양양군 영월군 원주시 인제군 정선군 철원군 춘천시 태백시 평창군 홍천군 화천군 횡성군'),
  L('충북', '괴산군 단양군 보은군 영동군 옥천군 음성군 제천시 증평군 진천군 청주시 충주시'),
  L('충남', '계룡시 공주시 금산군 논산시 당진시 보령시 부여군 서산시 서천군 아산시 예산군 천안시 청양군 태안군 홍성군'),
  L('전북', '고창군 군산시 김제시 남원시 무주군 부안군 순창군 완주군 익산시 임실군 장수군 전주시 정읍시 진안군'),
  L('전남', '강진군 고흥군 곡성군 광양시 구례군 나주시 담양군 목포시 무안군 보성군 순천시 신안군 여수시 영광군 영암군 완도군 장성군 장흥군 진도군 함평군 해남군 화순군'),
  L('경북', '경산시 경주시 고령군 구미시 김천시 문경시 봉화군 상주시 성주군 안동시 영덕군 영양군 영주시 영천시 예천군 울릉군 울진군 의성군 청도군 청송군 칠곡군 포항시'),
  L('경남', '거제시 거창군 고성군 김해시 남해군 밀양시 사천시 산청군 양산시 의령군 진주시 창녕군 창원시 통영시 하동군 함안군 함양군 합천군'),
  L('제주', '제주시 서귀포시'),
];
export const HOT = ['서울 성동구 성수', '서울 마포구 홍대', '서울 강남구 강남역', '서울 용산구 이태원', '서울 종로구 익선동', '서울 송파구 잠실', '서울 영등포구 여의도', '서울 서대문구 신촌', '인천 영종구 영종도', '인천 연수구 송도', '경기 수원시 행궁동', '경기 성남시 판교', '부산 부산진구 서면', '부산 수영구 광안리', '부산 해운대구 해운대', '대구 중구 동성로', '대전 서구 둔산동', '광주 동구 충장로', '전북 전주시 한옥마을', '강원 강릉시 안목', '강원 양양군 서피비치', '전남 여수시 낭만포차', '경북 경주시 황리단길', '제주 제주시 애월'];
export const short = r => { const p = String(r || '').split(' '); return p.length < 2 ? p[0] || '전국' : p.length === 3 ? p[2] : `${p[0]} ${p[1]}`; };
export const inRegion = (tag, r) => !r || tag === r || String(tag || '').startsWith(r + ' ');
const ALL = REGIONS.flatMap(([a, b]) => [a, ...b.map(x => `${a} ${x}`)]);
// 고르면 값('' 는 전국), 그냥 닫으면 undefined
export function pickRegion({ value = '', all = true, title = '어디서 놀까?' } = {}) {
  return new Promise(done => {
    let out, big = String(value || '').split(' ')[0] || '';
    const s = sheet({ cls: 'tall rgs', title, onClose: () => done(out), body: html`<input class="in" id="rq" type="search" enterkeyhint="search" autocomplete="off" placeholder="동네, 구, 도시 검색" aria-label="지역 검색"><div id="rb"></div>` }), B = $('#rb', s.body), Q = $('#rq', s.body);
    const chip = (r, t, x = '') => html`<button class="chip" data-r="${r}" aria-pressed="${(value || '') === r && !(r === '' && big)}" ${raw(x)}>${t}</button>`;
    const draw = () => {
      const q = Q.value.replace(/\s+/g, '');
      if (q) { const H = HOT.filter(r => r.replace(/\s/g, '').includes(q)), A = ALL.filter(r => r.replace(/\s/g, '').includes(q)); return set(B, H.length + A.length ? html`<ul class="rgl">${[...H, ...A].slice(0, 40).map(r => { const p = r.split(' ').reverse(); return html`<li><button data-r="${r}">${raw(I.pin)}<strong>${p[0]}</strong><small>${p.slice(1).reverse().join(' ')}</small></button></li>`; })}</ul>` : html`<p class="sub" style="padding:26px 0;text-align:center">그런 동네는 못 찾았어요. 구나 시 이름으로 찾아보세요.</p>`); }
      const cur = REGIONS.find(r => r[0] === big);
      set(B, html`<div class="wrapc" style="margin-top:16px">${all ? chip('', '전국') : ''}${REGIONS.map(([a]) => html`<button class="chip" data-b="${a}" aria-pressed="${a === big}">${a}</button>`)}</div>
      ${cur ? html`<h3 class="lb">${big}</h3><div class="wrapc">${chip(big, `${big} 전체`)}${cur[1].map(x => chip(`${big} ${x}`, x))}</div>` : ''}<h3 class="lb">${cur && HOT.some(r => r.startsWith(big)) ? `${big} 핫플` : '많이 모이는 곳'}</h3><div class="wrapc">${HOT.filter(r => !cur || !HOT.some(z => z.startsWith(big)) || r.startsWith(big)).map(r => chip(r, short(r)))}</div>`);
    };
    draw(); Q.oninput = draw; s.body.addEventListener('click', q => { const b = q.target.closest('[data-b]'), r = q.target.closest('[data-r]'); if (b) { big = big === b.dataset.b ? '' : b.dataset.b; buzz(5); draw(); } if (r) { out = r.dataset.r; buzz(8); s.close(); } });
  });
}
