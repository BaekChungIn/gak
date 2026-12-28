// 팟 종류. 큰 묶음 다섯 개 아래에 종류를 둔다. base 는 DB의 template_type (팀 나누기, 좌석 같은 큰 기능), f 는 그 팟에만 필요한 칸
// f: [키, 이름, 예시] 또는 [키, 이름, [고를 것들]]
export const CATS = [['move', '이동·N빵'], ['flash', '번개'], ['play', '공연·직관·놀이'], ['friend', '친구끼리'], ['season', '제철·운동']];
const K = (id, cat, base, name, desc, title, max, icon, design, f = [], o = {}) => ({ id, cat, base, name, desc, title, max, icon, design, f, ...o });
export const KINDS = [
  K('taxi', 'move', 'taxi', '공연장 택시팟', '공연, 야구 끝나고 역까지', '같이 타고 갈 사람', 4, 'taxi', 'ftaxi', [], { venue: 1 }),
  K('trip', 'move', 'party', '원정 버스·카풀', '콘서트 원정, 스키장, 서핑', '원정 같이 갈 사람', 8, 'bus', 'fbus', [['from', '어디서 출발', '강남역 3번 출구'], ['via', '들르는 곳', '죽전 휴게소'], ['bag', '짐', ['가방만', '캐리어', '보드 있음']], ['cost', '기름값, 톨비', 'N/1, 1인 15,000원쯤']], { polls: [] }),
  K('openrun', 'move', 'openrun', '오픈런·줄 교대', '팝업, 굿즈, 빵집 줄 같이', '오픈런 같이 설 사람', 4, 'tofu', 'fqueue'),
  K('bulk', 'move', 'party', '장보기 소분', '코스트코, 이케아 반띵', '코스트코 반띵할 사람', 4, 'gimbap', 'fbulk', [['items', '나눌 것', '연어, 베이글, 휴지'], ['card', '회원권', ['있어요', '구해요']], ['car', '차', ['있어요', '없어요']]], { polls: [] }),
  K('deliv', 'move', 'split', '배달·공구 N빵', '최소주문 채우기, 합배송', '치킨 N빵 할 사람', 5, 'chick', 'fchick'),

  K('tag', 'flash', 'game', '경찰과 도둑', '팀은 알아서 나눠줘요', '경찰과 도둑 할 사람', 20, 'raccoon', 'ftag'),
  K('fries', 'flash', 'party', '감튀 모임', '감자튀김 쌓아놓고 수다', '감튀 식기 전에 모여', 6, 'fries', 'ffries', [['each', '1인 예산', '5,000원'], ['end', '몇 분?', ['30분', '1시간', '식을 때까지']]], { polls: [['소스 뭐 찍어?', ['케첩', '칠리', '그냥']]] }),
  K('dessert', 'flash', 'party', '디저트 도장깨기', '홀케이크, 떡볶이 한 입씩', '케이크 한 입씩 할 사람', 6, 'cake', 'fcherry', [['menu', '먹을 것', '딸기 케이크, 바스크 치즈'], ['each', '1인 예산', '12,000원']], { bring: 1, polls: [] }),
  K('focus', 'flash', 'party', '각할모', '각자 할 일만 하고 헤어져요', '각자 할 일 할 사람', 6, 'laptop', 'flap', [['hours', '몇 시간', ['2시간', '3시간', '마감까지']], ['quiet', '말 걸기', ['무소음', '쉬는 시간만', '편하게']], ['need', '있으면 좋은 것', '콘센트, 와이파이']], { polls: [] }),
  K('read', 'flash', 'party', '독서·필사', '한 시간 읽고 한 문장씩', '조용히 책 읽을 사람', 8, 'note', 'fnote', [['book', '책', '각자 읽던 거'], ['way', '진행', ['읽기만', '필사까지', '한 문장 나누기']]], { polls: [] }),

  K('concert', 'play', 'fan', '공연 동행', '혼콘러 모여라, 대기부터 뒤풀이', '공연 같이 볼 사람', 6, 'stick', 'fstick', [['show', '무슨 공연', '연말 콘서트'], ['seat', '자리, 대기 번호', '스탠딩 A구역 300번대'], ['share', '나눔', '포카 나눔해요']], { venue: 1, plain: 1 }),
  K('match', 'play', 'fan', '직관·뒤풀이', '야구, 축구, 롤 같이 응원', '같이 응원 갈 사람', 6, 'base', 'fbase', [['team', '응원 팀', '홈팀'], ['seat', '자리', '3루 응원석 305블록'], ['wear', '유니폼', ['입고 와요', '없어도 돼요']]], { venue: 1, plain: 1 }),
  K('escape', 'play', 'party', '방탈출', '한 명만 비어도 못 가니까', '방탈출 한 명 구함', 4, 'lock', 'flock', [['theme', '테마', '공포 테마'], ['scare', '공포도', ['안 무서움', '조금', '많이']], ['level', '방탈출 경험', ['처음도 환영', '10방 이상', '50방 이상']], ['pay', '예약금', '1인 1만 원, 먼저 보내요']], { polls: [['쫄보야?', ['탱커 가능', '뒤에 있을게']]] }),
  K('board', 'play', 'party', '보드게임·마피아', '인원 딱 맞아야 재밌으니까', '보드게임 할 사람', 8, 'dice', 'fdice', [['game', '무슨 게임', '마피아, 스플렌더'], ['rule', '룰', ['몰라도 돼요', '알면 좋아요', '아는 사람만']], ['fee1', '이용료', '시간당 3,000원, N/1']], { polls: [] }),
  K('photo', 'play', 'party', '필카 출사·릴스', '서로 찍어주는 날', '서로 찍어줄 사람', 4, 'camera', 'fcam', [['cam', '카메라', ['필카', '디카', '폰']], ['mood', '컨셉', '을지로 밤거리'], ['wear', '옷', '검은 옷']], { polls: [] }),

  K('birth', 'friend', 'party', '생일·연말 파티', '비밀 장소, 선물, 케이크', '내 생일인데 올 각?', 8, 'cake', 'fcake', [['gift', '선물', '2만 원 안쪽으로 하나씩'], ['dress', '드레스코드', '레드 하나씩']], { bring: 1 }),
  K('girls', 'friend', 'party', '걸스나잇·파자마', '드레스코드 맞추고 밤새', '오늘 밤은 우리끼리', 6, 'bow', 'fbow', [['dress', '드레스코드', '파스텔 파자마'], ['stay', '자고 가?', ['자고 가요', '막차 타요', '마음대로']]], { bring: 1 }),
  K('mt', 'friend', 'party', 'MT·개총·종총', '차량, 회비, 장보기 한 번에', '엠티 갈 사람', 30, 'ramen', 'fmt', [['go', '출발', '선발대 2시, 후발대 6시'], ['bus', '타는 곳', '학교 정문'], ['pack', '준비물', '세면도구, 두꺼운 옷']], { bring: 1, polls: [['언제 출발해?', ['선발대', '후발대']], ['술 마실 거야?', ['마심', '안 마심']]] }),
  K('bottle', 'friend', 'party', '와인·위스키 나눔', '비싼 병은 나눠 마시기', '한 병 나눠 마실 각?', 6, 'wine', 'fwine', [['bottle', '무슨 술', '내추럴 와인 두 병'], ['each', '1인 예산', '25,000원']], { bring: 1 }),
  K('home', 'friend', 'party', '홈파티·한잔', '집들이부터 가볍게 한잔까지', '오늘 한잔 각?', 8, 'beer', 'fmart', [['dress', '드레스코드나 준비물', '양말은 귀여운 걸로']], { bring: 1 }),

  K('food', 'season', 'party', '제철 음식', '방어, 주꾸미, 딸기 나눠 먹기', '방어 먹으러 갈 각?', 6, 'fish', 'ffish', [['menu', '메뉴', '대방어 대자, 매운탕'], ['each', '1인 예산', '35,000원']]),
  K('picnic', 'season', 'party', '시즌 나들이', '벚꽃, 불꽃축제, 마켓, 피크닉', '자리 맡아둘게, 와', 8, 'tent', 'ftent', [['spot', '자리', '돗자리 두 개 깔아둬요'], ['pack', '챙길 것', '담요, 핫팩']], { bring: 1, polls: [] }),
  K('sport', 'season', 'sports', '운동 용병', '풋살, 농구, 배드민턴, 테니스', '풋살 한 명 급구', 12, 'ball', 'fball'),
  K('run', 'season', 'party', '러닝 뒤 먹방', '뛰고 나서 국밥까지', '뛰고 국밥 먹을 사람', 10, 'fire', 'frun', [['dist', '거리', ['3km', '5km', '10km']], ['pace', '페이스', ['걷뛰', '7분대', '6분대', '5분대']], ['after', '뛰고 나서', '국밥, 아아']], { polls: [] }),
  K('sauna', 'season', 'party', '등산·사우나', '올라갔다 내려와서 지지기', '산 갔다 사우나 갈 각', 6, 'capy', 'fcapy', [['course', '코스', '관악산 초보 코스, 2시간'], ['after', '끝나고', ['막걸리에 파전', '사우나', '바로 집']]], { polls: [] }),
];
const BY = Object.fromEntries(KINDS.map(k => [k.id, k])), OLD = { taxi: 'taxi', openrun: 'openrun', game: 'tag', sports: 'sport', fan: 'match', split: 'deliv', party: 'home' };
// 직접 만든 팟 종류: { n 이름, i 그림, f: [{ n 칸 이름, o: [고를 것] }] }. 초대장마다 통째로 적어 둬서 받은 사람에게도 똑같이 보인다
export const ICONS = ['heart', 'star', 'fire', 'bow', 'cake', 'cherry', 'coffee', 'ramen', 'fries', 'fish', 'beer', 'soju', 'wine', 'book', 'note', 'laptop', 'camera', 'mic', 'stick', 'dice', 'lock', 'disco', 'ball', 'base', 'tent', 'taxi', 'bus', 'house', 'cat', 'raccoon', 'duck', 'capy', 'tofu', 'gamza', 'chick', 'pigeon', 'snail', 'sheep', 'gimbap', 'tissue', 'coin'];
const cut = (v, n) => String(v ?? '').replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, n);
export const cleanKind = c => { const n = cut(c?.n, 14); return n ? { n, i: ICONS.includes(c.i) ? c.i : 'heart', f: (Array.isArray(c.f) ? c.f : []).slice(0, 6).map(q => ({ n: cut(q?.n, 14), o: (Array.isArray(q?.o) ? q.o : []).slice(0, 6).map(v => cut(v, 14)).filter(Boolean) })).filter(q => q.n) } : null; };
const custom = c => { const k = cleanKind(c); return k && { id: 'my', cat: 'my', base: 'party', name: k.n, desc: k.f.length ? k.f.map(q => q.n).join(', ') : '내가 만든 팟', title: `${k.n} 할 사람`, max: 6, icon: k.i, design: KINDS.find(q => q.icon === k.i)?.design || 'fdice', f: k.f.map((q, i) => ['c' + i, q.n, q.o.length ? q.o : '']), polls: [], ck: k }; };
let MINE = []; export const setMine = L => { MINE = (Array.isArray(L) ? L : []).map(cleanKind).filter(Boolean); }; export const mine = () => MINE;
export const kindBy = id => /^my:\d+$/.test(id || '') ? custom(MINE[+id.slice(3)]) || BY.home : BY[id];
// 예전에 만든 초대장처럼 종류가 안 적혀 있으면 큰 기능으로 짐작한다. 남이 적은 값이라 목록에 있는 것만 받는다
export const kindOf = e => { if (e?.meta_json?.k === 'my') { const c = custom(e.meta_json.ck); if (c) return c; } const k = Object.hasOwn(BY, e?.meta_json?.k || '') ? BY[e.meta_json.k] : null; return k && k.base === e.template_type ? k : BY[OLD[e?.template_type]] || BY.home; };
export const rowsOf = e => { const k = e?.meta_json?.k ? kindOf(e) : null, q = e?.meta_json?.q || {}; return k ? k.f.map(([a, n]) => [n, String(q[a] ?? '').trim().slice(0, 40)]).filter(r => r[1]) : []; };
export const brings = e => !!(e?.meta_json?.k && kindOf(e).bring);

// 공연장, 경기장. 좌표는 건물 한가운데라 만날 곳은 지도에서 조금 옮겨 쓰면 된다
export const VENUES = [['인스파이어 아레나', 37.466757, 126.390594], ['고척스카이돔', 37.498222, 126.86725], ['KSPO돔', 37.51916, 127.127514], ['잠실야구장', 37.512389, 127.071972], ['잠실종합운동장', 37.515889, 127.07275], ['잠실실내체육관', 37.516364, 127.075958], ['킨텍스', 37.66889, 126.74556], ['고양종합운동장', 37.676422, 126.743056], ['서울월드컵경기장', 37.56823, 126.897243], ['수원월드컵경기장', 37.286421, 127.036855], ['부산 사직야구장', 35.194077, 129.061584], ['부산아시아드주경기장', 35.190103, 129.058361], ['벡스코', 35.1691, 129.1363], ['대구스타디움', 35.829739, 128.690205]];
