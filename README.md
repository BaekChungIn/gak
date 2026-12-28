# GAK

오늘 한잔 각? 직접 꾸미는 초대장 앱. 사진을 오려 붙이고 글자, 스티커, 낙서를 얹어 앨범 커버 같은 표지를 만듭니다. Supabase 위에서 돌아가는 모바일 웹앱(PWA)이고, 빌드 과정이 없어서 파일을 올리면 바로 돌아갑니다.

## 폴더

| 폴더 | 내용 |
| --- | --- |
| `public/` | 앱 본체. `config.js` 한 곳만 채우면 실제 모드로 바뀝니다 |
| `supabase/migrations/` | DB 전체. 번호 순서대로 실행 |
| `supabase/functions/pics/` | 핀터레스트 링크와 사진 검색에서 사진 가져오기 |
| `supabase/functions/push/` | 웹 푸시 보내기 (선택) |
| `api/`, `lib/` | 카톡 미리보기 카드 (Vercel) |
| `netlify/` | 카톡 미리보기 카드 (Netlify) |
| `docs/setup.md` | 켜는 순서 |

## 그냥 한번 열어보기

`config.js`를 비워 두면 데모 모드입니다. 가짜 모임이 채워져 있고 바꾼 내용은 그 브라우저에만 저장됩니다.

```
npx serve public
```

## 실제로 켜기

1. Supabase 새 프로젝트에 `supabase/migrations`의 SQL을 번호 순서대로 실행
2. `supabase/functions/pics`를 Edge Function으로 배포 (핀터레스트 링크, 사진 검색)
3. `public/config.js`에 프로젝트 URL과 Publishable key 넣기
4. Vercel이나 Netlify에 올리기

자세한 순서는 `docs/setup.md`에 있습니다.

## 디자인 기준

`css/app.css` 맨 위에 색과 크기가 모여 있습니다.

- 글씨체: 아이폰과 맥에서는 기기에 들어 있는 애플 글씨체(SF, 산돌고딕 네오)를 그대로 씁니다. 다른 기기에서는 가장 닮은 Pretendard를 받아 옵니다. 애플 글씨체 파일은 웹에 올릴 수 없어서 저장소에 넣지 않았습니다.
- 크기: 34 큰 제목, 22 묶음 제목, 17 본문, 15 설명, 13 작은 글씨. 제목만 굵게, 나머지는 보통 굵기.
- 색: 흰 바탕과 검정, 연한 회색 두 단계(`--sub`, `--ter`), 강조는 분홍 하나(`--tint`). 초대장 화면에서는 같은 이름들이 표지에서 뽑은 색으로 바뀝니다.
- 조각: `.nv` 맨 위 줄, `.tl` 그림 타일, `.grp`와 `.gr` 묶음 줄, `.gb1`과 `.gbt` 유리 단추, `#dock` 아래 막대.

## 표지 코드 지도

| 파일 | 하는 일 |
| --- | --- |
| `js/studio.js` | 꾸미기 화면 (끌기, 두 손가락 확대·회전, 되돌리기, 도구들) |
| `js/page.js`, `js/screens/dress.js` | 초대장 전체 배경, 위쪽 이름, 상세 글 모양과 그걸 고르는 서랍 |
| `js/profile.js` | 프로필 사진, 캐릭터, 이름 |
| `js/pics.js` | 사진 고르기: 내 사진, 핀터레스트 링크, 사진 검색 |
| `js/cut.js` | 사진 오리기. 기기 안에서만 계산하고 사진을 밖으로 보내지 않습니다 |
| `js/art/designs.js` | 처음 고르는 디자인. 여기에 하나 추가하면 목록에 바로 뜹니다 |
| `js/art/craft.js` | 소품, 낙서, 종이 조각 |
| `js/art/board.js` | 표지 한 장을 그리는 코드 |
