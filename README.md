# 테헤란로 블랙아웃

오후 2시 17분, 테헤란로의 신호가 멈췄다. 현장 복구 기사 한이솔이 되어 삼성역에서 비상 모듈을 회수하고, 회수차를 따돌리며 역삼역까지 전력을 잇는다.

## 플레이

스마트폰 또는 PC의 WebGL 2와 WebAssembly를 지원하는 최신 브라우저에서 실행한다. 키보드로는 아래와 같이 조작한다. 모바일에서는 왼쪽 스틱, 오른쪽 페달 또는 행동 버튼을 사용한다. 손가락으로 빈 곳을 밀면 시점이 돌아간다. 기기별 진행 상황은 현재 사이트의 브라우저 저장소에 남는다.

| 동작 | 키보드 |
| --- | --- |
| 가속, 조향, 제동, 후진, 도보 이동 | W A S D 또는 방향키 |
| 브레이크 유지, 핸드브레이크 | B, Space |
| 승하차, 단말 조작 | F, E |
| 달리기, 뒤보기 | Shift, X |
| 카메라, 좌우 둘러보기 | C, J와 L 또는 마우스로 드래그 |
| 경적, 소리 전환 | H, V |
| 지도, 일시정지 | M, P 또는 Esc |
| 추격 경로 전환, 위치 복귀 | Q, R |
| 스토리와 자유 주행 전환 | G |

첫 목표는 삼성역 5번 출구다. 노란 마커 옆에서 시속 7km 이하로 감속해 하차하고 단말에 걸어가 모듈을 회수한다. 차량으로 돌아와 포스코사거리로 향한다. 골목에서는 연속된 두 모퉁이에서 시야를 끊고, 대로에서는 거리를 벌린다. 역삼역의 마지막 과제는 초록 구간에서 입력하는 타이밍 게임이다.

자유 주행에서는 지도를 눌러 위치를 정하거나 차고에서 차량과 색상을 바꿀 수 있다. 동쪽 급송과 주차 의뢰, 기록 칩 수집에 도전할 수 있다. 모든 배지는 스토리를 다시 시작해도 유지된다.

## 실행과 배포

Node.js 24와 npm을 기준으로 검증했다. 도시, 모델, 음향 및 빌드된 물리 모듈이 프로젝트에 들어 있어 일반적인 실행에는 추가 제작 도구가 필요하지 않다.

```sh
npm ci
npm run dev
npm test
npm run build
npm run check:release
```

정적 웹 서버의 루트에 `dist/`의 내용을 배포한다. ES 모듈, 오디오, 지도, 3D 모델을 함께 읽으므로 로컬 파일을 직접 여는 대신 HTTP로 제공한다. `.wasm`의 표준 콘텐츠 형식은 `application/wasm`이다. 데스크톱과 모바일의 저장 기록은 각 브라우저와 주소별로 독립적이다. 계정이나 외부 지도 API 키는 필요 없다.

## 개발 구조

- `src/game.ts`에서 스토리 단계, 승하차, 배지, 자유 주행과 체크포인트를 관리한다.
- `sim/src/lib.rs`에서 차량 네 바퀴의 접지, 제동, 미끄러짐, 연속 충돌을 계산한다. `src/drive.ts`가 32개 실수로 된 결과를 읽는다.
- `src/city.ts`, `src/navigation.ts`, `src/traffic.ts`, `src/pursuit.ts`가 위치, 경로, 교통 흐름, 시야와 추격을 계산한다.
- `src/view/`는 Three.js 장면과 드로우 거리를 관리하고, `src/ui/`는 캔버스 HUD와 메뉴를 그린다.
- `src/state.ts`는 localStorage 및 IndexedDB에 기록한다. 기록이 손상되면 잘못된 필드를 기본값으로 돌린다.
- `public/credits.html`, `public/city/FORMAT.txt`, `public/THIRD-PARTY-NOTICES.txt`에서 지도·자료·소프트웨어별 출처와 이용 조건을 볼 수 있다.

## 재현용 검사

```sh
npm run test:story
npx tsx tools/check-city.ts
npx tsx tools/lab.ts inspect
npx tsx tools/lab.ts park
npx tsx tools/lab.ts sprint
npx tsx tools/lab.ts traffic 66
npx tsx tools/lab.ts chaos 12
node tools/measure.mjs
node tools/bench.mjs
```

`test:story`는 입력값을 실시간으로 조정해 세 차종으로 대로와 골목을 각각 완주한다. 마우스 및 터치와 동일한 정규화 입력을 넘긴다. 차의 위치를 직접 바꾸지 않는다. `QA_DIR`에 이미 존재하는 출력 폴더를 지정하면 회차별 이동 경로와 결과 JSON을 저장할 수 있다. `bench.mjs`는 두 버전의 Rapier 기반 차량 제어 비용만 비교한다.

물리 모듈을 수정할 때는 Rust stable 및 wasm32-unknown-unknown 표적을 설치한 뒤 `npm run sim:build`를 실행한다. `tools/actors/`와 `tools/vehicles/`의 Blender 스크립트는 인물, 차량 및 저해상도 모델 제작용이다. 도로와 높이 자료의 처리 방법은 `docs/`와 `tools/traffic/`에 있다. 배포 시 지도 표시와 저작권 고지 파일을 함께 유지한다.
