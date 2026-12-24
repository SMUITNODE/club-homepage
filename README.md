# 동아리 홈페이지

선문대학교 개발 학술 동아리 홈페이지의 디자인 시안입니다. 동아리 이름은 아직 정하지 않아 `[동아리 이름]`으로 비워 두었습니다.

| 파일 | 내용 |
|---|---|
| `frontend/index.html` | 소개. 스크롤에 따라 바뀌는 3D 장면 (Three.js) |
| `frontend/activity.html` | 활동. 개발 블로그, 세미나 영상, 사진. 지금 내용은 모두 예시 |
| `frontend/recruit.html` | 1기 지원 폼. 공개 사이트에서는 제출을 막아 두었고, 개발용에서도 아직 저장되지 않음 |
| `frontend/tokens.css` | 색, 글자, 간격 등 디자인 토큰 |
| `frontend/tokens-preview.html` | 디자인 토큰 미리보기 |

## 실행

빌드 과정이 없습니다. 저장소 폴더에서 서버를 켜고 http://localhost:4173 을 엽니다.

```
python -m http.server 4173 --directory frontend
```

글꼴(Pretendard)과 Three.js는 CDN에서 받으므로 인터넷 연결이 필요합니다.

## 배포

`main`에 올리면 `frontend/` 폴더만 https://sunmoonunivdev.github.io/club-homepage/ 에 배포됩니다. 백엔드는 정해지면 `backend/`에 추가합니다. 비밀번호와 키는 `.env`에 두고 저장소에 올리지 않습니다.

## 남은 일

- 동아리 이름과 로고
- 모집 기간, 지원 자격, 결과 안내일
- 실제 서비스 화면과 활동 기록으로 예시 바꾸기
- 지원서 접수 서버 (불합격자 정보는 결과 발표 30일 뒤 삭제)
