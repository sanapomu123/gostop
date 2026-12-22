# 친구 고스톱

링크 하나로 친구와 치는 맞고(2인)·고스톱(3인). 가입도 데이터베이스도 없습니다.

## 실행

```bash
npm install
```

```bash
npm start
```

http://localhost:3000 을 열어 방을 만들고 초대 링크를 보냅니다.

## 배포

WebSocket을 지원하는 Node 호스팅이면 됩니다.

- **Render**: 이 폴더를 GitHub 저장소에 올리고 Render에서 New → Blueprint로 저장소를 고르면 `render.yaml`대로 배포됩니다.
- **Docker**: `docker build -t gostop . && docker run -p 3000:3000 gostop`

방은 서버 메모리에만 있습니다. 서버가 재시작하면 진행 중인 방이 사라지고, 인스턴스는 **한 개**만 띄워야 합니다.

## 꾸미기

관리자만 볼 수 있습니다. 사이트 주소 끝에 `#admin`을 붙여 열고 비밀번호(`ADMIN_PASSWORD`)로 로그인하면 그 탭에 **꾸미기** 버튼이 나타납니다.

꾸미기에서 문구, 색깔과 투명도, 레이아웃을 바꿉니다. 바꾼 것은 그 브라우저에만 저장됩니다.
**저장 → 모두에게 적용**을 누르면 사이트 전체에 적용됩니다.

| 환경 변수 | 뜻 |
| --- | --- |
| `SITE_PASSWORD` | 입장 비밀번호. 정하면 아는 사람만 방을 만들고 들어올 수 있음 |
| `ADMIN_PASSWORD` | 관리자 비밀번호. 없으면 켤 때마다 새로 만들어 로그에 표시 |
| `THEME_FILE` | 꾸미기 저장 위치 (기본 `public/theme.json`) |

디스크가 보존되지 않는 무료 호스팅은 재배포·재시작 때 이 파일이 처음 상태로 돌아갑니다.
**설정 복사**로 얻은 글을 `public/theme.json`에 넣어 저장소에 올리면 계속 유지됩니다.

## 화면 투명도

누구나 메뉴의 **투명도**에서 자기 화면을 0~90%까지 투명하게 할 수 있습니다. 각자의 브라우저에만 저장됩니다.

## 프로필

이름, 한마디, 아바타(32×32), 전적은 각자의 브라우저에 저장되고 방에 들어갈 때 함께 보냅니다.
전적은 각자의 브라우저가 세는 값이라 친구끼리 보는 용도입니다.

## 구조

| 파일 | 역할 |
| --- | --- |
| `public/shared/engine.js` | 규칙, 점수, 정산, 봇 |
| `public/shared/room.js` | 자리, 방장, 시간 제한, 재접속 |
| `server.js` | 정적 파일과 WebSocket |
| `public/app.js`, `cards.js`, `style.css` | 화면 |
| `public/theme.js`, `editor.js` | 꾸미기 설정과 편집기 |
| `public/profile.js`, `avatars.js`, `shared/profile.js` | 프로필, 그림판, 전적 |
| `public/hwatu.webp` | 화투 그림. `tools/make-sprite.py`가 `tools/hwatu-source.webp`에서 만듦 |

패는 서버가 섞고 나눕니다. 상대 손패와 더미 순서는 브라우저로 보내지 않습니다.
차례마다 60초이고, 시간이 지나거나 연결이 12초 넘게 끊기면 봇이 한 번 대신 칩니다.

`<html data-practice>`를 붙이면 서버 없이 봇과 치는 연습판이 됩니다.

## 테스트

```bash
npm test
```
