# 켜는 순서

## 0. 이미 해 둔 것

Supabase 프로젝트 GAK (`etccnvrawrineunsbzij`, 서울)에 DB 0001~0010(0010은 모임이 생기면 그 모임 사람끼리 일상 나누기. 0009의 연인, 친구 일상은 0010에서 지웁니다)와 도우미 `pics`(사진 가져오기), `bye`(회원 탈퇴)가 올라가 있고, `config.js`에 주소와 Publishable key도 들어 있습니다. 깃허브 페이지(https://baekchungin.github.io/gak/)로 열려 있고, 익명 로그인도 켜져 있습니다. 사이트에 나오는 건 `gh-pages` 브랜치이고, `main`은 같은 내용의 원본입니다.

남은 것은 **아래 1번 회원가입 켜기**뿐입니다. 열쇠와 비밀번호가 필요해서 주인만 할 수 있습니다. 새 프로젝트로 옮길 때만 2번부터 처음부터 따라 하세요.

## 1. 회원가입 켜기

셋 다 따로따로 켤 수 있습니다. 켜면 앱에 단추가 저절로 나타나고, 코드를 고칠 필요는 없습니다. 켜기 전에도 비회원으로는 모두 쓸 수 있고, 나중에 가입하면 만들어 둔 것이 그대로 옮겨집니다.

### 1-1. 주소 등록 (꼭 먼저)

바로 열기: https://supabase.com/dashboard/project/etccnvrawrineunsbzij/auth/url-configuration (Supabase 대시보드 > Authentication > URL Configuration)

- Site URL: `https://baekchungin.github.io/gak/`
- Redirect URLs에 추가: `https://baekchungin.github.io/gak/**`

이걸 안 하면 구글 로그인이나 메일 링크를 눌렀을 때 엉뚱한 주소로 갑니다.

### 1-2. 메일 인증 (지메일로 보내기)

Supabase 기본 메일은 프로젝트 팀원 주소로만 갑니다. 다른 사람도 가입하려면 보내는 메일을 연결해야 합니다.

1. 구글 계정에서 2단계 인증을 켜고, https://myaccount.google.com/apppasswords 에서 앱 비밀번호 16자리를 만듭니다.
2. https://supabase.com/dashboard/project/etccnvrawrineunsbzij/auth/smtp (Authentication > Emails > SMTP Settings)에서 Custom SMTP를 켜고 넣습니다.
   - Sender email: 내 지메일 주소, Sender name: `GAK`
   - Host: `smtp.gmail.com`, Port: `465`, Username: 내 지메일 주소, Password: 앱 비밀번호 16자리
3. https://supabase.com/dashboard/project/etccnvrawrineunsbzij/auth/templates 에서 메일 글을 한국어로 바꿉니다.
   - Confirm signup: 제목 `GAK 가입을 마쳐주세요`, 내용은 `docs/mail/confirm.html`을 통째로
   - Reset password: 제목 `GAK 비밀번호를 새로 정해주세요`, 내용은 `docs/mail/recovery.html`을 통째로
   - 맨 위 그림은 사이트의 `art/mail`에 있는 두 장(`join.jpg`, `pass.jpg`)입니다. 사이트 주소를 바꾸면 메일 속 그림 주소도 같이 바꿉니다.
4. https://supabase.com/dashboard/project/etccnvrawrineunsbzij/auth/rate-limits (Authentication > Rate Limits)에서 메일 한도를 넉넉히 올립니다. 지메일은 하루 500통쯤이 한계라, 사람이 많아지면 메일 전용 서비스(Resend 등)로 바꾸는 게 좋습니다.

### 1-3. 구글로 가입하기

1. https://console.cloud.google.com 에서 프로젝트를 고르고 Google Auth Platform에 앱 이름 `GAK`과 내 메일을 넣습니다. 짬타이거에서 쓰던 프로젝트를 그대로 써도 됩니다.
2. Clients > Create client > Web application
   - Authorized JavaScript origins: `https://baekchungin.github.io`
   - Authorized redirect URIs: `https://etccnvrawrineunsbzij.supabase.co/auth/v1/callback`
3. 나온 Client ID와 Client secret을 https://supabase.com/dashboard/project/etccnvrawrineunsbzij/auth/providers (Authentication > Sign In / Providers)의 Google에 넣고 켭니다.
4. Audience에서 앱을 Production으로 바꿔야 누구나 가입할 수 있습니다.

### 1-4. 문의 답하는 사람 정하기

가입한 다음 Supabase > SQL Editor에서 한 번 실행하면, 그 계정의 설정 > 문의하기에 받은 문의가 모두 보이고 답할 수 있습니다.

```sql
update public.profile_private set is_admin = true
where id = (select id from auth.users where email = '내메일@gmail.com');
```

## 2. Supabase (새 프로젝트로 옮길 때만)

1. 새 프로젝트를 만듭니다. 지역은 Seoul (ap-northeast-2).
2. SQL Editor에서 `supabase/migrations`의 파일을 번호 순서대로 붙여 넣고 실행합니다 (0001~0010).
3. Authentication > Sign In / Providers에서 **Allow anonymous sign-ins**를 켭니다. 가입 없이 닉네임과 PIN으로 참석하려면 꼭 필요합니다.
4. Authentication > URL Configuration에 배포 주소를 넣습니다 (1-1과 같음).
5. Authentication > Rate Limits: 익명 로그인은 IP 하나에 1시간 30번이 기본값입니다. 모임 장소 와이파이에서 한꺼번에 들어오면 막힐 수 있으니 올려 두세요.
6. 공개하기 전에 Authentication > Attack Protection에서 CAPTCHA도 검토하세요. 켜면 앱 코드에 CAPTCHA 토큰을 넘기는 작업이 추가로 필요합니다.

7. Edge Functions에서 `supabase/functions/pics/index.ts`를 `pics`라는 이름으로 배포합니다. 핀터레스트 링크로 사진 가져오기와 사진 검색이 이걸로 돌아갑니다. JWT 검증은 켠 채로 둡니다. 회원 탈퇴에 쓰는 `supabase/functions/bye/index.ts`도 `bye`라는 이름으로 배포합니다.
   - 사진 검색을 더 좋게 하려면 pexels.com/api에서 무료 키를 받아 Edge Function Secrets에 `PEXELS_API_KEY`로 넣습니다. 한국어 검색이 되고 기본 한도는 1시간 200번, 한 달 2만 번입니다. 키가 없으면 위키미디어 공용에서 찾는데, 예쁜 사진은 훨씬 적습니다.

## 3. 카카오 로그인 (선택)

1. developers.kakao.com에서 앱을 만들고 플랫폼 키 화면에서 REST API 키와 Kakao Login Client Secret을 복사합니다.
2. 같은 화면의 Kakao Login Redirect URI에 `https://프로젝트ID.supabase.co/auth/v1/callback`을 넣습니다.
3. 카카오 로그인 사용을 ON으로 바꾸고, 동의항목에서 profile_nickname과 profile_image를 켭니다.
4. Supabase의 Kakao Provider에 REST API 키(Client ID)와 Client Secret을 넣고 켭니다. 이메일 동의를 받지 않으면 **Allow users without an email**도 켭니다.

## 4. config.js

```js
supabaseUrl: 'https://프로젝트ID.supabase.co',
supabaseKey: 'sb_publishable_...',
siteUrl: 'https://baekchungin.github.io/gak',
```

여기에는 Publishable key만 넣습니다. `sb_secret_`이나 `service_role` 키는 DB 전체를 열 수 있으니 절대 넣지 마세요.

## 5. 배포

- **Vercel**: 이 폴더를 GitHub에 올리고 Import. 설정은 그대로 두면 됩니다 (`vercel.json`이 처리).
- **Netlify**: GitHub 저장소를 연결. 설정은 `netlify.toml`에 있습니다. 끌어다 놓기로 올리면 카톡 미리보기 기능은 빠질 수 있습니다.

배포한 뒤 `public/index.html`의 `og:image`를 `https://내주소/icons/og.jpg`로 바꾸면 첫 화면 링크에도 그림이 나옵니다. 카카오톡은 미리보기를 저장해 두기 때문에, 바꾼 뒤 옛 그림이 보이면 카카오 공유 디버거(developers.kakao.com/tool/debugger/sharing)에서 초기화합니다.

## 6. 있으면 좋은 것

| 기능 | 할 일 |
| --- | --- |
| 카톡 버튼 카드 | 카카오 JavaScript 키를 `kakaoJsKey`에. 카카오 콘솔에 배포 도메인 등록 |
| 웹 푸시 | 아래 순서 |

웹 푸시

1. `npx web-push generate-vapid-keys`로 키 한 쌍을 만듭니다.
2. 공개키는 `config.js`의 `vapidPublicKey`에 넣습니다.
3. `supabase/functions/push`를 Edge Function으로 배포합니다 (JWT 검증은 끄기. 대신 아래 비밀값으로 막습니다).
4. Edge Function Secrets에 `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`(mailto:내메일), `PUSH_SECRET`(아무 긴 문자열)을 넣습니다.
5. Database > Webhooks에서 `notifications` 테이블의 INSERT가 이 함수를 부르게 하고, 헤더에 `x-gak-secret: PUSH_SECRET 값`을 넣습니다.

아이폰은 홈 화면에 추가한 앱에서만 웹 푸시가 됩니다.

## 7. 운영하면서 알아둘 것

- **모르는 사람끼리 타는 택시팟**: 일반(중형) 택시는 같은 성별끼리만 열리도록 서버가 막습니다. 돈을 받고 중개하거나 규모가 커지면 플랫폼 합승 중개 규정에 해당하는지 먼저 확인하세요.
- **정산**: 금액 계산과 계좌 안내만 합니다. 앱이 돈을 받거나 맡으면 전자금융업 등록 문제가 생길 수 있습니다.
- **신고**: `reports` 테이블에 쌓입니다. Supabase Table Editor에서 봅니다.
- **약관과 처리방침**: `privacy.html`과 `terms.html`은 앱이 실제로 하는 일에 맞춰 쓴 초안입니다. 답변 기한(10일), 서비스를 끝낼 때 알리는 기간(30일) 같은 약속이 들어 있으니 직접 읽고 지킬 수 있는 말로 고치세요. 널리 알리기 전에는 전문가 검토를 권합니다. 위치를 다루는 서비스는 위치기반서비스사업 신고가 필요한지도 확인하세요.
- **문의 메일**: 화면에 메일 주소를 보이고 싶으면 `config.js`에 `contact: '주소'`를 넣습니다. 비우면 앱 안의 문의하기만 보입니다.
- **일상 공유 용량**: 움짤 하나가 원본 0.2~0.5MB, 작은 칸용 0.05~0.08MB입니다(720x960, 3초, H.264). 무료 저장소 1GB면 2천 컷 안팎입니다. 한 번 본 파일은 휴대폰에 두고 다시 받지 않습니다. 모자라면 유료로 올리거나, 내려받기 요금이 없는 Cloudflare R2로 `daily`와 `memory` 버킷을 옮기는 방법이 있습니다.
- **지도와 날씨**: 움직이는 지도는 OpenFreeMap(오픈스트리트맵), 날씨는 Open-Meteo를 씁니다. Open-Meteo 무료는 비상업용이고 하루 1만 번까지입니다. 돈을 버는 서비스가 되면 유료로 바꾸세요.
- **캐릭터 만들기**: 얼굴, 몸, 관절을 알아보는 구글 도구(MediaPipe, 40MB쯤)를 휴대폰으로 한 번 내려받아 그 안에서만 돌립니다. 사진은 서버로 가지 않습니다. 머리, 몸통, 다리, 신발의 비율은 `js/toon.js`의 `SHAPE`에 있습니다.
- **그림**: 들어 있는 캐릭터, 소품, 디자인은 전부 이 앱을 위해 새로 그린 것입니다. 영화나 방송 캡처를 기본으로 넣는 건 저작권 문제가 있어 빼 두었습니다.
- **핀터레스트 사진**: 핀 이미지의 저작권은 만든 사람에게 있습니다. 그래서 출처가 초대장 맨 아래에 자동으로 남습니다. 핀터레스트 공식 API로는 전체 핀을 검색할 수 없어서(자기 보드만 가능), 앱에서는 링크를 붙여넣는 방식으로 가져옵니다. 핀터레스트가 링크 미리보기 방식을 바꾸면 `pics` 함수를 고쳐야 할 수 있습니다.
- **올린 표지 사진**: `covers` 버킷에 쌓이고 주소를 아는 사람은 볼 수 있습니다.
- 무료 플랜 프로젝트는 일주일 정도 안 쓰면 멈출 수 있습니다. 대시보드에서 다시 켭니다.

## 8. 아직 없는 것 (계약이나 심사가 필요)

통신사 PASS 본인인증, 노쇼 보증금 결제(PG), 오픈뱅킹 자동 입금 확인, 카카오 알림톡, 풋살장 예약 연동.


## 카카오맵 켜기 (가는 길 지도)

키가 없어도 오픈스트리트맵으로 동작합니다. 카카오맵으로 바꾸려면:

1. https://developers.kakao.com 에서 앱을 만들고, [카카오맵] > [사용 설정]의 상태를 ON으로 바꿉니다.
2. [앱] > [플랫폼 키] > [JavaScript 키] > [JavaScript SDK 도메인]에 `https://baekchungin.github.io` 를 등록합니다.
3. `gh-pages` 브랜치의 `config.js`에서 `kakaoJsKey: ''` 따옴표 안에 JavaScript 키를 넣고 저장합니다.

JavaScript 키는 웹 페이지에 공개되는 키라서 등록한 도메인에서만 동작합니다. REST API 키와 어드민 키는 넣지 마세요.
