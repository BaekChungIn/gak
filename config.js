// GAK 설정. supabaseUrl과 supabaseKey를 비워 두면 데모 모드(가짜 데이터)로 돌아간다.
export const CFG = {
  name: 'GAK',
  supabaseUrl: 'https://etccnvrawrineunsbzij.supabase.co',            // 예: 'https://xxxx.supabase.co'
  supabaseKey: 'sb_publishable_QaKSMw9mTLk2vxES2hPoDQ_MSo-LyVG',            // Publishable key (sb_publishable_...). 공개돼도 되는 키. service_role 키는 절대 넣지 말 것
  siteUrl: '',                // 배포 주소. 비우면 현재 주소 사용
  login: { kakao: false, email: true }, // 카카오 키를 넣으면 { kakao: true, email: false }
  kakaoJsKey: 'cb5387fd7b721dadcdcf4cb4a9398f0e',             // 카카오 JavaScript 키 (공개돼도 되는 키). 넣으면 가는 길 지도가 카카오맵으로 바뀌고, 카톡 공유가 버튼 달린 카드로 나간다
  vapidPublicKey: '',         // 웹 푸시 공개키 (docs/setup.md 참고)
};
