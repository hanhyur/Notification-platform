# 알림 운영 콘솔

운영자는 대시보드에서 발송 현황을 확인하고, 상태를 눌러 같은 기간의 알림 목록으로 이동할 수 있습니다. 알림을 열면 발송 시도와 운영자가 남긴 조치 기록이 보입니다. 이메일·문자·카카오톡 알림을 즉시 또는 예약으로 등록할 수 있습니다. 화면에 표시하는 시각과 예약 입력의 기준은 서울입니다.

## 로컬 실행

Node.js 22.18 이상과 npm을 사용합니다. 저장소 루트에서 다음 명령을 실행한 뒤 터미널에 표시되는 주소를 엽니다.

```sh
cd frontend
npm ci
npm run dev
```

기본 접속 주소는 `http://127.0.0.1:5173`입니다. Vite가 같은 주소의 `/api/v1` 요청을 `http://127.0.0.1:8080`으로 전달합니다. Spring 서버의 `local` 프로필을 실행하고, 서버의 `notification.auth.operators`에 등록한 계정으로 로그인하세요. 서버가 다른 주소에서 실행 중이면 Vite를 실행하는 터미널에 `API_PROXY_TARGET`을 지정합니다.

### 로컬 HTTPS

백엔드 인증서와 서버를 준비한 터미널에서 아래처럼 Vite를 실행할 수 있습니다. `TLS_DIR`과 `LOCAL_TLS_PASSWORD`는 인증서 생성 때 사용한 값입니다. 브라우저도 해당 공개 인증서를 신뢰해야 합니다. [로컬 HTTPS 준비 방법](../infra/https/README.md)

```sh
cd frontend
API_PROXY_TARGET=https://127.0.0.1:8443 \
LOCAL_TLS_CA="$TLS_DIR/localhost.pem" \
DEV_TLS_KEYSTORE="$TLS_DIR/localhost.p12" \
DEV_TLS_PASSWORD="$LOCAL_TLS_PASSWORD" npm run dev
```

브라우저가 세션 쿠키를 관리합니다. 로그인 응답이 도착하면 운영자 화면이 열리고, 앱은 변경 요청에 사용할 새 CSRF 토큰을 미리 요청합니다. 토큰 조회만 실패하면 목록은 계속 볼 수 있으며, 다음 등록·운영 조치·로그아웃에서 토큰을 다시 확보합니다. 인증서 비밀번호는 Vite 서버 프로세스에서만 읽습니다. [로그인 처리](src/api.ts) · [토큰 갱신과 쓰기 요청](src/shared/http/client.ts)

## 검색과 운영 조치

고객 ID는 등록한 문자열 그대로 검색합니다. 앞뒤 공백도 ID에 포함되고, 이모지와 같은 보조 평면 문자도 한 글자로 셉니다. 등록과 검색에 같은 100글자 한도를 적용하며 빈 검색창은 고객 조건을 생략합니다. [입력 규칙](src/shared/text-validation.ts)

- **재시도**는 서버가 해당 알림에 허용한 경우에 표시됩니다. 사유를 입력하면 서버가 새 발송 시도를 준비하고 누가 요청했는지 기록합니다.
- **결과 정리**는 공급자의 접수 여부가 불명확한 건에 사용합니다. 확인 결과와 근거를 남겨 중복 발송을 방지합니다.
- 등록·조치 응답을 받기 전에 연결이 끊기면 같은 화면에서 같은 입력으로 다시 제출하세요. 같은 요청 키로 이전 결과를 확인합니다. 다른 운영자가 먼저 처리했다면 화면이 최신 상태를 다시 조회합니다.

## 검사와 빌드

```sh
npm test
npm run build
npx playwright install chromium
npm run test:browser
```

단위 테스트는 세션·CSRF, 요청 키, 필터, 오류 응답을 검사합니다. 브라우저 회귀 테스트는 모의 API와 배포용 번들로 예약 재전송, 조치 충돌, 키보드 본문 이동, 화면 다운로드 실패 뒤 복구를 확인합니다. 이미 설치한 Chromium 계열 브라우저는 `PLAYWRIGHT_CHROMIUM_EXECUTABLE`로 실행 파일의 절대 경로를 지정할 수 있습니다. `npm run preview`는 빌드 결과를 로컬에서 엽니다. 운영 배포에서는 `dist/`를 제공하는 호스트가 같은 출처의 `/api/v1`을 Spring으로 전달해야 합니다.

## 화면 자산

로그인의 유리 봉투 일러스트는 내장 ImageGen으로 제작했습니다. [로그인 이미지](public/notification-studio.jpg)

<details>
<summary>이미지 생성 프롬프트</summary>

A vertical editorial 3D product illustration for a Korean notification operations console sign-in. Three-dimensional sculptural folded envelope objects moving diagonally in sequence. One large precision-milled translucent teal glass envelope prominently centered and offset right, two staggered, thinner frosted emerald glass message layers behind, a very small warm lime indicator dot inset on the top-right edge. Very dark midnight petrol green background, a subtle fine-line technical grid and fine softly lit paths on a matte plinth in the lower half, art-directed studio lighting making thick luminous glass edges visible, luxurious believable refraction and soft atmospheric grain. Upper 20 percent darker and relatively clear; subject in the middle; lower quarter dark for interface text overlay. Clean modern professional visual; no writing, no logos, no letters, no digits, no panels of UI, no watermark. Portrait 4:5 ratio.

</details>
