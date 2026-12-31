# ITNODE 홈페이지

선문대학교 IT 개발 학술 동아리 ITNODE(잇노드)의 홈페이지입니다.

| 파일 | 내용 |
|---|---|
| `frontend/index.html` | 소개. 활동, 서비스를 만드는 과정, 모집을 3D 모형과 함께 보여 준다 |
| `frontend/activity.html` | 활동. 개발 블로그, 세미나 영상, 사진. 지금 내용은 모두 예시 |
| `frontend/recruit.html` | 모집 안내. 포지션과 모집 단계 |
| `frontend/apply.html` | 1기 지원 폼. 공개 사이트에서는 제출을 막아 두었고, 개발용에서는 이 컴퓨터의 테스트 데이터베이스에 저장 |
| `frontend/site.css` | 네 페이지가 함께 쓰는 색, 글자, 머리말, 버튼 |
| `frontend/models.js` | 3D 모형 (Three.js). `data-model`이 붙은 자리에 그린다. 조각이 떨어져 놓이고 떠오르는 움직임은 `play()`에 있다 |
| `frontend/img/logo.svg`, `favicon.svg` | 로고와 브라우저 탭 아이콘 |
| `frontend/img/mascot-*.svg` | 마스코트. 접수 완료 화면과 활동 페이지의 빈자리에 쓴다 |
| `frontend/img/og.png` | 주소를 공유할 때 나오는 그림 |
| `frontend/img/m-*.webp` | 3D가 켜지기 전이나 안 되는 기기에서 보이는 그림. 모형을 바꾸면 다시 뽑는다 |
| `frontend/tokens.css`, `tokens-preview.html` | 예전 초록 디자인의 토큰. 지금 페이지에서는 쓰지 않는다 |

## 실행

빌드 과정이 없습니다. 저장소 폴더에서 서버를 켜고 http://localhost:4173 을 엽니다.

```
python -m http.server 4173 --directory frontend
```

글꼴(Pretendard)과 Three.js는 CDN에서 받으므로 인터넷 연결이 필요합니다.

## 배포

`main`에 올리면 `frontend/` 폴더만 https://sunmoonunivdev.github.io/club-homepage/ 에 배포됩니다. 비밀번호와 키는 `.env`에 두고 저장소에 올리지 않습니다.

## 백엔드

지원서 접수는 수퍼베이스로 하고 코드는 `backend/supabase/`에 있습니다. Docker를 켜고 실행합니다.

```
npx supabase@3.8.0 start --workdir backend
node --test backend/supabase/functions/apply/validate.test.ts
```

프로젝트에 올릴 때는 로그인과 `link`를 한 뒤 아래를 실행합니다. `main`에 올려도 백엔드는 자동으로 배포되지 않습니다.

```
npx supabase@3.8.0 db push --workdir backend --remote
npx supabase@3.8.0 functions deploy apply --workdir backend --remote --use-api
```

지원자마다 `applications`의 `status`를 `접수` → `면접` → `합격` 또는 `불합격`으로 바꿔 관리합니다. `recruitments`의 `announced_at`에 결과 발표 시각을 넣으면 불합격자 정보가 30일 뒤 지워집니다.

모집을 열려면 `recruitments` 테이블에 기수와 기간을 넣고, `frontend/apply.html`의 공개용 `API` 주소를 채웁니다.

## 남은 일

- 모집 기간, 서류 결과일, 면접 날짜와 방식, 최종 결과 안내일, OT 날짜
- 날짜가 정해지면 `recruit.html`과 `apply.html`의 "추후 안내"를 바꾸기
- 실제 서비스 화면과 활동 기록으로 예시 바꾸기
- 공개 접수 전: 봇 차단, 활동이 끝난 합격자 정보 삭제 방법
