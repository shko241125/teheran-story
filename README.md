# 테헤란로 블랙아웃

오후 2시 17분, 테헤란로의 신호가 멈췄다. 현장 복구 기사 한이솔이 되어 삼성역에서 비상 모듈을 회수하고, 회수차를 따돌리며 역삼역까지 전력을 잇는다.

## 플레이

스마트폰 또는 PC의 WebGL 2와 WebAssembly를 지원하는 최신 브라우저에서 실행한다. 키보드로는 아래와 같이 조작한다. 모바일에서는 왼쪽 스틱, 오른쪽 페달 또는 행동 버튼을 사용한다. 손가락으로 빈 곳을 밀면 시점이 돌아간다. 속도계를 누르면 경적이 울린다. 정차 목표에서 제동을 계속 누르면 일시 정지하고, 발을 떼었다가 다시 누르면 후진한다. 기기별 진행 상황은 현재 사이트의 브라우저 저장소에 남는다.

| 동작 | 키보드 |
| --- | --- |
| 가속, 조향, 제동, 후진, 도보 이동 | W A S D 또는 방향키 |
| 브레이크 유지, 핸드브레이크 | B, Space |
| 승하차, 단말 조작 | F, E |
| 달리기, 뒤보기 | Shift, X |
| 카메라 4종 순환, 좌우 둘러보기 | C, J와 L 또는 마우스로 드래그 |
| 경적, 소리 전환 | H, V |
| 지도, 일시정지 | M, P 또는 Esc |
| 추격 경로 전환, 위치 복귀 | Q, R |
| 스토리와 자유 주행 전환 | G |

운전석 시점은 기본 카메라에서 C를 세 번 누르거나 설정에서 바로 선택한다. 가속할 때 바뀌는 계기판과 센터 디스플레이의 경로, 번호판 판독을 시도하는 회수차를 거울로 확인할 수 있다. 모바일에서는 카메라 버튼을 사용한다.

첫 목표는 149m 앞에 있는 삼성역 5번 출구다. 노란 마커 옆에서 시속 7km 이하로 감속해 하차하고 단말에 걸어가 모듈을 회수한다. 차량으로 돌아와 포스코사거리로 향한다. 송신점 셋을 정확한 위치에서 시속 25~85km로 통과하면 추격에서 한 번 포착되어도 약 4초간 탈출 기회가 생긴다. 지나간 무전은 복구 본부에서 다시 읽을 수 있다. 골목에서는 연속된 두 모퉁이에서 시야를 끊고, 대로에서는 거리를 벌린다. 역삼역의 마지막 과제는 초록 구간에서 입력하는 타이밍 게임이다.

역삼역 5번 출구 쪽 횡단보도에서는 녹음가 민서를 만날 수 있다. 차에서 내린 뒤 민트색 파형을 찾아가 E로 녹음을 받으면 ‘같은 주파수’ 배지를 얻는다. 마지막 단말의 동기화 구간이 넓어지고 역삼역에서의 마지막 대화가 달라진다. 민서를 거치지 않고 직접 단말을 복구해도 된다.

엔딩은 약 24초다. Space로 일시 정지하거나 다시 재생하고 E 또는 Esc로 건너뛴다. 터치 화면에서는 오른쪽 위의 버튼을 누른다. 일시정지 메뉴의 배지 탭에서 엔딩을 다시 볼 수 있다. ‘움직임 줄이기’를 켜면 자동 재생이 생략된다.

자유 주행에서는 지도를 눌러 위치를 정하거나 차고에서 차량과 색상을 바꿀 수 있다. 동쪽 급송과 주차 의뢰, 기록 칩 수집에 도전할 수 있다. 주차칸 25m 안에서는 미니맵이 주차 보조 화면으로 바뀐다. 급송 최고 주행은 최대 5분, 초당 6개 좌표로 로컬에 보관한다. 설정에서 민트색 잔상을 숨길 수 있다. 기록 칩 7개와 전력 복구를 모두 완료하면 배지 탭에 후일담이 열린다. 모든 배지는 스토리를 다시 시작해도 유지된다.

복구 본부의 자유 주행에서 모의 추격을 시작하면 두 경로를 따로 연습할 수 있다. 선릉에서 훈련이 시작되며 제한 시간은 60초다. 대로에서는 회수차의 과열을 이용해 65m 이상 간격을 3초 유지한다. 골목에서는 모퉁이마다 2초씩 시야를 끊고 처음 숨은 뒤 22초 안에 한 번 더 성공한다. 충격 1회당 최종 기록에 3초가 더해진다. 경로별 최고 기록과 배지를 기기에 저장한다. 본편으로 돌아가면 기존 체크포인트에서 계속할 수 있다.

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
npx tsx tools/onramp.ts prompt all
npx tsx tools/transit.ts 420
npx tsx tools/chase.ts
npx tsx tools/pursuit-play.ts avenue,lift,pace,alley,cruise,stop,reserve 0,11,20
npx tsx tools/collector.ts 0
PILOT=1 npx tsx tools/collector.ts 2 13
npx tsx tools/lab.ts park
npx tsx tools/rush.ts 0,6 10
PILOT=1 npx tsx tools/rush.ts 0,6 10
PILOT=1 npx tsx tools/rush.ts 6,0,12,20 0
npx tsx tools/lab.ts traffic 66
npx tsx tools/lab.ts chaos 12
node tools/measure.mjs
node tools/bench.mjs
```

`test:story`는 입력값을 실시간으로 조정해 세 차종으로 대로와 골목을 각각 완주한다. 마우스 및 터치와 동일한 정규화 입력을 넘긴다. 차의 위치를 직접 바꾸지 않는다. `QA_DIR`에 이미 존재하는 출력 폴더를 지정하면 회차별 이동 경로와 결과 JSON을 저장할 수 있다. `bench.mjs`는 두 버전의 Rapier 기반 차량 제어 비용만 비교한다.

보행 경로는 건물과 길가 시설물을 포함한 도시 데이터를 완성한 후 `npx tsx tools/footgrid.ts`로 다시 계산한다. `tools/collector.ts`의 인자는 차종 번호(0~2)와 출발 지연 시간(초)이다. PILOT=1은 신호등과 앞차 간격에 따라 감속한다. `tools/chase.ts`는 출발 시간을 바꿔 추격 경로를 반복하고, `tools/transit.ts`는 순환버스의 정류장 오차와 문 열림, 차간 거리, 시설물 간섭을 기록한다.

운전대와 거울, 운전석 기준점 등은 `tools/vehicles/build_vehicles.py`에서 만든다. 배포용 패킹에는 `tools/vehicles/pack_vehicles.mjs`와 `tools/vehicles/traffic-detail.mjs`를 쓴다. `src/view/grip.ts`에서 어깨, 팔꿈치와 손목을 조향각에 맞춰 움직인다. 한글을 추가한 뒤에는 Python의 `fonttools[woff]`를 설치하고 `python tools/typeface.py`로 가변 서체의 글리프 목록을 갱신할 수 있다.

엔딩 장면과 자막은 `src/coda.ts`와 `src/view/crossing.ts`에 있다. `tools/actors/make_actors.py`에 `--actor minseo` 또는 `--actor taeseong`과 `--save --export --out 작업폴더`를 지정해 인물별로 생성한다. `node tools/actors/pack-cast.mjs 작업폴더 public/models`로 두 인물을 압축하면 관절, 애니메이션 표본, 재질, 텍스처 해상도와 면 수가 유지되는지 검사한다.

물리 모듈을 수정할 때는 Rust stable 및 wasm32-unknown-unknown 표적을 설치한 뒤 `npm run sim:build`를 실행한다. `tools/actors/`와 `tools/vehicles/`의 Blender 스크립트는 인물, 차량 및 저해상도 모델 제작용이다. 구체적인 회귀 검사 결과, 조건과 한계는 [검증 기록](docs/QA.md)에 정리했다. 도로와 높이 자료의 처리 방법은 `docs/`와 `tools/traffic/`에 있다. 배포 시 지도 표시와 저작권 고지 파일을 함께 유지한다.
