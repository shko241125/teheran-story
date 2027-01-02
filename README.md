# 테헤란로 블랙아웃

오후 2시 17분, 테헤란로의 신호가 멈췄다. 현장 복구 기사 한이솔이 되어 삼성역에서 비상 모듈을 회수하고, 회수차를 따돌리며 역삼역까지 전력을 잇는다.

[웹에서 플레이](https://teheran-ro-blackout.steepcomet7.chatgpt.site/) · [우리만의 신호](https://teheran-ro-blackout.steepcomet7.chatgpt.site/?episode=signal) · [첫차 바로 타기](https://teheran-ro-blackout.steepcomet7.chatgpt.site/?episode=morning) · [게임 화면과 제작 기록](https://teheran-ro-blackout.steepcomet7.chatgpt.site/updates.html)

## 1.47.0　테헤란로 항공뷰

[3D 항공뷰 바로 열기](https://teheran-ro-blackout.steepcomet7.chatgpt.site/?view=aerial) · [지도와 지형 출처](https://teheran-ro-blackout.steepcomet7.chatgpt.site/credits.html#geo)

지도에서 **항공뷰**를 누르면 게임 속 건물과 도로를 위에서 볼 수 있습니다. **전체**로 세 역을 한눈에 보거나 역 이름을 눌러 역 주변으로 이동하세요. **수직 보기**와 **사선 보기**를 전환해 골목과 건물의 높이를 확인할 수 있습니다.

- 화면을 끌어 이동하고 두 손가락이나 휠로 확대·축소합니다. 길을 누르면 민트색으로 예상 주행 경로가 표시됩니다. **안내 시작**을 누르면 자유 주행으로 전환됩니다.
- 키보드에서 `M`으로 지도를 열고 `C`로 항공뷰와 평면 지도를 전환합니다. 방향키로 이동하고 `+`와 `-`로 확대·축소합니다. `Q`와 `E`는 회전, `T`는 시점 변경, `Home`은 전체 보기입니다.
- 게임 내 지형과 도시 모델을 다시 사용합니다. 카메라가 정지하면 3D 장면을 다시 그리지 않습니다. 옥상 촬영 미션의 카메라와 촬영 기록은 그대로 유지됩니다.

## 1.46.4　휴대폰에서 메뉴와 관찰실 보기

세로 화면에서는 차고의 차량 사진 옆에 성능과 교체 버튼을 배치했습니다. 지도는 오른쪽에 확대와 축소, 내 위치, 전체 구역 버튼을 따로 두었습니다. 지도 아래에서 목적지와 안내 시작 버튼을 확인할 수 있습니다. 도움말에서는 동작별로 터치 조작을 읽을 수 있습니다.

인물 관찰실은 자세와 의상 버튼 아래에 남은 공간에 맞춰 3D 화면을 다시 그립니다. 차고에서 표정 보기를 누르면 표정 버튼과 무전 대사 사이에 얼굴이 들어오도록 카메라가 조정됩니다.

## 1.46.3　화면에 맞춘 선율 GT와 모바일 설정

가로·세로·정사각형 시작 화면을 게임 모델로 다시 촬영했습니다. 이솔의 얼굴과 선율 GT가 함께 보이도록 카메라와 차의 위치를 조절했습니다. `python3 tools/check-opening.py`는 빌드 후 얼굴과 차체가 사진 경계 밖으로 잘리는지도 검사합니다.

모바일 설정에서는 세로로 한 열, 여유 있는 가로 화면에서는 두 열로 조작 항목을 배치합니다. **설명 보기**로 각 기능에 대한 안내를 펼칠 수 있습니다. 브라우저가 지원하면 **전체 화면** 버튼이 나타납니다. 공간이 부족하면 설정 목록을 위아래로 밀어 나머지 항목을 볼 수 있습니다.

## 1.46.2　시작 화면 구도

PC에서는 제목을 차량 지붕 위로 올리고, 가로로 긴 화면에서는 차 왼편에 배치했습니다. 휴대폰에서는 화면 비율과 카메라·홈 표시줄 여백에 맞춰 제목 크기와 사진 구도를 조절합니다. 로딩 표시도 차량 아래에 따로 배치했습니다.

`npm run build` 후 Python Playwright와 Chromium이 설치된 환경에서 `python3 tools/check-opening.py`를 실행하면 여러 화면 크기에서 기본 여백과 노치 여백을 각각 검사합니다. 이미지를 교체할 때는 `regions`의 얼굴과 차체 좌표도 새 구도에 맞게 갱신하세요.

## 1.46.1　시작 화면

현재 게임의 `han_isol.glb`와 `sport.glb`를 테헤란로에 배치해 [가로](public/arrival.webp), [정사각형](public/arrival-square.webp), [세로](public/arrival-vertical.webp) 화면을 각각 렌더링했습니다. 브라우저는 화면 비율에 맞는 이미지 한 장을 선택합니다.

## 1.46.0　양손 조향과 스쿠터 제동

[차량별 좌우 조향 비교](https://teheran-ro-blackout.steepcomet7.chatgpt.site/updates.html#grip) · [스쿠터 손 관찰](https://teheran-ro-blackout.steepcomet7.chatgpt.site/character.html?vehicle=scooter#grip)

- 인물 관찰실의 손목과 손에서 양팔을 누르면 손을 가까이 볼 수 있습니다. 왼손 보기와 오른손 보기로 전환하고 좌회전, 우회전, 연속 조향을 선택하세요.
- 스쿠터는 관찰실의 제동 버튼 또는 B 키로 양쪽 레버를 잡고 놓습니다. 시승 중에는 B 키나 터치 제동 버튼을 누르는 동안 레버를 당깁니다.
- 차량 9종은 운전대 좌표계에서 손을 고정하고 실제 림 단면, 스포크와 패들 위치에 맞춰 피부를 보정합니다. 스쿠터는 원본의 금속 레버를 좌우로 나누고 검지와 중지를 레버의 회전 궤적에 맞춥니다. 기존 저장 형식과 GLB는 유지합니다.
- `node --import tsx --test tests/test-drive.test.ts`로 경사로에서 조향 반전, 양손 관절 길이, 레버 이동과 복귀, 제동에서 후진으로 넘어가는 동작을 확인할 수 있습니다.

## 1.45.0　차량 시승장

[시승장](https://teheran-ro-blackout.steepcomet7.chatgpt.site/fleet.html) · [시내버스](https://teheran-ro-blackout.steepcomet7.chatgpt.site/?vehicle=bus) · [스쿠터](https://teheran-ro-blackout.steepcomet7.chatgpt.site/?vehicle=scooter)

- 시승장에서 차량을 선택하면 삼성역에서 운전석 시점으로 시작합니다. 일시 정지 → 차고에서 차량을 다시 선택할 수 있습니다. 시승은 본편 세 차종과 저장 공간을 분리하며, 링크를 열 때마다 출발 위치를 초기화합니다.
- `/?vehicle=종류`와 `/character.html?vehicle=종류#grip`에서 같은 모델과 조향 보정을 사용합니다. 종류는 `hatch`, `sport`, `van`, `sedan`, `taxi`, `patrol`, `suv`, `truck`, `bus`, `scooter`입니다.
- 업로드한 차량 원본은 기존 `public/models/ro`와 바이트 단위로 일치합니다. `npm run models:traffic`으로 스쿠터를 제외한 도로 차량 9종의 원거리 메시를 재생성합니다. 차고 사진 24장은 게임의 차량과 인물을 렌더링해 교체했습니다. GLB의 차축 위치와 차체 크기를 시승용 시뮬레이션에 적용했습니다. 스쿠터는 앞뒤 두 바퀴를 표시하고 물리 계산에는 좌우로 좁게 배치한 네 접지점을 사용합니다.
- `node --import tsx --test tests/test-drive.test.ts`는 경사진 차체에서 양손의 위치, 팔 길이와 손가락 방향을 점검하고 원거리 메시 크기와 삼각형 수를 검증합니다.

[실제 운전 화면](https://teheran-ro-blackout.steepcomet7.chatgpt.site/updates.html#fleet) · 운전대는 기울어진 고리, 스쿠터 손잡이는 양쪽으로 기울어진 원통으로 근사합니다. 손가락 관절을 먼저 조정하고 스키닝 직후 손 표면이 파고드는 부분을 vertex shader에서 보정합니다. 운전대의 스포크나 브레이크 레버 전체에 대한 정밀 접촉 계산은 포함하지 않습니다.

## 1.44.0　인물 11명과 한이솔의 의상

[인물 관찰실](https://teheran-ro-blackout.steepcomet7.chatgpt.site/character.html#body) · [윤도하](https://teheran-ro-blackout.steepcomet7.chatgpt.site/character.html?actor=doha#face) · [삼성역 모듈 회수](https://teheran-ro-blackout.steepcomet7.chatgpt.site/?episode=ss05)

인물과 의상 목록에서 한이솔의 재킷, 반팔과 레깅스, 크롭티와 청바지, 반팔과 치마를 선택하고 **게임에 적용**을 누르세요. 같은 브라우저에서 다음에 게임을 열 때 적용합니다. 이너와 다른 인물 10명은 관찰 전용입니다. 진행 기록, 재킷 색상, 의상 선택은 각각 따로 저장합니다.

- 제공된 [모델 모음 안내](public/models/ro/README_KO.txt)의 인물 GLB 15개를 그대로 보관합니다. 차량 파일은 유지했습니다. 역할별 외형은 `src/residents.ts`에서 지정합니다. 여러 역할이 같은 인물 모델을 사용합니다.
- `npm run dev`와 `npm run build`는 `tsx tools/gcd.mjs cast`를 실행합니다. 최초 실행 때 고정된 해시로 확인한 OpenGame GCD 동작 원본을 내려받습니다. 인사와 지시 등 14개 동작을 이식하고, 원거리용 인물 10명과 함께 게임 전용 `avenue.glb`에 저장합니다. 이 파일과 GCD 원본은 Git에 포함하지 않습니다.
- 인물마다 가까이에서는 원본 재질과 얼굴 표정을, 멀리에서는 같은 뼈에 연결한 단일 메시를 사용합니다. 커피잔과 지팡이는 새 손의 좌표로 옮기고, 자전거와 버스 승차 동작은 별도 장면에서만 불러옵니다.
- `node --import tsx --test tests/uploaded-cast.test.ts`로 관절 순서와 스키닝 가중치, 의상 저장, 소품 위치와 핸들 접촉을 확인합니다. Godot 검증 명령은 아래에 있습니다.

## 1.43.0　재킷과 움직임

[재킷 비교](https://teheran-ro-blackout.steepcomet7.chatgpt.site/character.html#jacket) · [운전석에서 제동](https://teheran-ro-blackout.steepcomet7.chatgpt.site/character.html#seat) · [삼성역 도보](https://teheran-ro-blackout.steepcomet7.chatgpt.site/?episode=han-walk)

인물 관찰실에서 **전신 → 재킷**으로 들어가 걷기, 달리기, 질주, 급정지를 선택하세요. 일시 정지한 채 로즈 기본핏과 네이비 밀착핏을 바꾸면 같은 순간의 옷자락과 어깨, 소매를 비교할 수 있습니다. 운전석에서는 가속과 제동도 선택할 수 있습니다. 마지막 선택은 같은 브라우저에서 다음에 게임을 열 때 적용되며 기존 진행 기록과 별도로 저장됩니다.

- 원본 `han_isol.glb`의 골격, 스키닝과 동작을 유지합니다. 연결된 삼각형을 기준으로 재킷과 다른 옷을 구분하고 옷깃, 지퍼, 손목과 허리 밴드는 고정합니다. 어깨와 팔꿈치 각도로 소매와 옆선의 주름을 조절합니다.
- 상체의 가속도에 따라 세 방향의 변형을 계산합니다. 네이비는 복원력과 감쇠가 크고 운전석에서는 앞으로 움직일 수 있는 범위가 작아집니다. 두 재킷의 동작은 같은 자세에서 계산하며 메시 한 벌만 그립니다. 게임에서 동작 줄이기를 켜면 추가 변형이 멈춥니다.
- [신체 움직임 분석](https://ntsapp.dev/bust-motion/)의 동작과 의상별 비교 방식을 참고했습니다. 사이트의 코드, 계산 결과와 모델은 포함하지 않았습니다. [이용 조건](https://ntsapp.dev/bust-motion/LICENSE.txt)

### 동작 검증

`node --import tsx --test tests/activewear.test.ts`로 의상 변형 범위, 30/60 Hz 차이, 멈춘 프레임과 차량 승하차를 검사합니다. 선택 사항인 아래 명령은 Godot 4.7.2에서 원본 GLB를 읽어 골격과 상체 기준점의 이동을 측정합니다. 웹 게임 실행과 빌드에는 Godot이 필요하지 않습니다.

```bash
godot --headless --script tools/actors/measure-motion.gd -- public/models/ro/han_isol.glb
```

## 1.42.0　신호를 기다리는 사람들

[역삼역 횡단보도](https://teheran-ro-blackout.steepcomet7.chatgpt.site/?episode=crosswalk) · [정비반과 대화](https://teheran-ro-blackout.steepcomet7.chatgpt.site/?episode=ss05) · [복구 기사 만나기](https://teheran-ro-blackout.steepcomet7.chatgpt.site/?episode=center-team) · [역삼역 단말 앞](https://teheran-ro-blackout.steepcomet7.chatgpt.site/?episode=yeoksam-team)

횡단보도 체험에서 잠시 기다리면 양쪽에서 신호를 살피던 두 사람이 서로 다른 쪽으로 건넙니다. 자유 주행에서 걸어서 횡단보도 근처까지 가면 화면 왼쪽 위에 보행 신호와 남은 시간이 표시됩니다. 체험 링크는 본편 저장에 영향을 주지 않습니다.

- 테헤란로 주도로의 교차로 9곳과 횡단보도 15곳에서 정지선과 실제 노면 표시를 기준으로 25개 경로를 구성했습니다. 신호가 꺼져 있거나 차가 통과 중이면 기다립니다. 출발하면 횡단에 27초를 배정하고, 진입 직후에 뒤늦게 합류하는 보행자는 다음 신호를 기다립니다.
- 보도에서는 앞사람과의 거리와 이동 방향에 따라 속도를 줄이거나 옆으로 비켜 갑니다. 근처 인물만 비교하고, 시야 밖에서도 이미 횡단을 시작한 사람은 건너편까지 이동합니다.
- 삼성역 태욱, 선릉역 서연, 센터필드 수진, 역삼역 지윤이 현장 상황에 맞춰 말하고 움직입니다. 이솔의 대답을 기다려도 되고 바로 임무를 시작해도 됩니다. 대사는 자막으로 제공하며 발화 리듬에 따라 턱과 입가를 움직입니다.
- OpenGame GCD 공통 동작을 18종에서 25종으로 늘렸습니다. 근거리 임무 인물 네 명에 자체 제작한 입 모양, 미소, 눈썹, 눈꺼풀 변형을 적용했습니다. 터치 기기는 기본 10명 중 최대 2명, 낮음 설정은 7명 중 최대 1명만 상세 모델을 씁니다. 동작 줄이기 설정에서는 표정과 대화 동작을 생략합니다.

[횡단보도 게임 화면](public/log/crosswalk-go.png) · [터치 조작과 대화](public/log/crosswalk-talk.png) · [프리셋 출처와 이용 조건](public/THIRD-PARTY-NOTICES.txt)

`npm run check:crossings`로 교차로마다 일반 차량과 버스를 함께 시뮬레이션해 보행 신호, 차량과의 간격, 각 경로의 횡단 완료를 검사합니다.

## 1.41.0　테헤란로의 사람들

[삼성역 보행로](https://teheran-ro-blackout.steepcomet7.chatgpt.site/?episode=street) · [삼성역 정비반](https://teheran-ro-blackout.steepcomet7.chatgpt.site/?episode=ss05) · [센터필드 전원 연결](https://teheran-ro-blackout.steepcomet7.chatgpt.site/?episode=center-team) · [역삼역 단말 수리](https://teheran-ro-blackout.steepcomet7.chatgpt.site/?episode=yeoksam-team)

여섯 곳에서 두 사람이 서로 마주 보고 번갈아 고개를 끄덕이거나 인사합니다. 출근길 보행자와 달리는 배낭 차림의 행인은 카메라를 돌려도 같은 얼굴과 옷을 유지합니다. 삼성역 정비반, 선릉역 유도원, 센터필드 복구 기사, 역삼역 안내원이 도착과 임무 진척에 맞춰 반응합니다. 단말 앞에서 E 또는 화면의 손 모양 버튼을 누르세요. 체험 링크는 본편 진행 상황을 덮어쓰지 않습니다.

OpenGame GCD의 실사 분류에서 한국식 이름을 가진 가상 인물 6명과 의상용 프리셋 6개를 골랐습니다. 카탈로그에는 국적 정보가 없습니다. 거리와 현장 근무용 외형 11종을 만들고 공통 동작 18종을 체형에 맞춰 재생합니다. 기존 인물과 차량의 원본 파일은 유지합니다. [제작에 사용한 프리셋과 이용 조건](public/THIRD-PARTY-NOTICES.txt)

터치 기기의 기본 설정에서는 새 군중 시스템이 최대 10명, 그중 최대 2명에게 근거리 품질을 배정합니다. 낮음 설정은 각각 7명과 1명입니다. 멀리 있는 인물은 정점 색상을 쓴 경량 메시로 바꾸고 관절 갱신 시점을 분산합니다. 기존 모델은 자체 메시와 동작을 사용합니다.

[삼성역 거리 게임 화면](public/log/avenue-walk.png) · [모바일 세로 화면](public/log/avenue-touch.png)

## 1.40.0　삼성역 현장 정비사

[삼성역 5번 출구에서 시작](https://teheran-ro-blackout.steepcomet7.chatgpt.site/?episode=ss05) · [OpenGame 캐릭터 원본](https://opengame.io/gcd/marek-jankowski) · [라이선스](https://github.com/opengamehq/game-character-database/blob/main/LICENSE.md)

비상 단말 옆에서 정비사가 손을 흔듭니다. 이솔이 단말 근처에서 E 또는 터치 조작으로 모듈을 회수하면 정비사가 엄지를 듭니다. 체험 링크는 본편 저장과 분리되며 링크를 열 때마다 단말 앞에서 시작합니다. 본편에서는 삼성역 첫 임무 중 현장에 접근할 때만 로드합니다.

[PC 게임 화면](public/log/ss05-guide.png) · [모바일 화면 시뮬레이션](public/log/ss05-touch.png)

### OpenGame MCP 사용법

Node.js 24에서 아래처럼 공식 MCP 서버를 호출합니다. 공개 검색에는 API 키가 필요 없습니다.

```sh
npm run gcd -- list_types
npm run gcd -- search_characters '{"query":"engineer","style":["photoreal"],"limit":5}'
npm run gcd -- get_character '{"id":"marek-jankowski","include_image":false}'
npm run gcd -- list_animations '{"group":"Emotes & social"}'
```

`npm run dev`와 `npm run build`는 먼저 `npm run gcd -- game`을 실행합니다. 첫 실행에는 네트워크가 필요합니다. 서버에서 받은 모델의 SHA-256을 확인한 뒤 로컬 캐시를 재사용합니다. 168개 동작 중 정비사용 3개와 거리 인물용 25개를 각각 추려 텍스처와 메시를 압축합니다. `tools/gcd-sources.json`에는 추가 프리셋의 식별자와 검증용 해시만 저장합니다. 빌드 후 `npm run check:street`로 모델마다 관절 이름, 지면 접촉, 서 있는 자세와 동작을 검사합니다. 원본과 게임용 변환본은 Git에서 제외합니다. 게임에 포함해 배포할 수 있으며 별도의 파일 공유와 에셋 팩 배포는 금지됩니다.

## 1.39.0　제공된 GLB 모델 적용

[원본 안내](public/models/ro/README_KO.txt)에 수록된 인물 11종과 탈것 10종을 그대로 보관합니다. 한이솔의 기본 모델은 관찰실과 도보, 운전에서 같은 `han_isol.glb`를 사용합니다. 기존 체형 보정은 적용하지 않습니다. `src/view/road-pack.ts`에서 파일을 불러올 때 축과 관절 이름을 맞추고 내장 동작, 표정, 조향 자세를 연결합니다.

- 도하, 이안, 요원, 라이벌과 행인 6종이 거리의 보행자로 등장합니다. 조작 차량 3종, 주변 차량 5종, 버스 외관을 교체했습니다. 원거리 교통에는 기존 경량 모델을 씁니다.
- 전용 소품과 동작이 필요한 커피 장면과 별도 의상, 버스 내부, 기존 이야기 전용 배역은 유지합니다. 교체할 스쿠터가 없어 해당 파일은 자료로만 포함했습니다.
- 묶은 머리는 파일에 포함된 고정 메시입니다. 차체에 통합된 문과 스포일러는 따로 움직이지 않습니다. 이전 버전의 기록 이미지와 테스트용 모델은 보존합니다.

## 1.38.0　등과 어깨, 깊게 굽힌 팔

[등과 어깨 관찰](https://teheran-ro-blackout.steepcomet7.chatgpt.site/character.html#back) · [양팔 135° 굽힘](https://teheran-ro-blackout.steepcomet7.chatgpt.site/character.html#flex-135) · [전후 비교와 실제 게임 화면](https://teheran-ro-blackout.steepcomet7.chatgpt.site/updates.html#line)

목깃 바로 아래에서 튀어나오던 경계를 다듬고 어깨 사이부터 허리 위까지 등판을 둥글게 채웠습니다. 서 있을 때는 양팔을 곧게 내립니다. 팔을 깊게 굽히면 안쪽에 접히는 원단이 관절을 따라 움직여 소매 사이로 배경이 비치는 현상을 줄입니다.

## 1.37.0　사선에서 본 팔꿈치와 양팔의 정렬

[관찰실에서 135°로 보기](https://teheran-ro-blackout.steepcomet7.chatgpt.site/character.html#flex-135) · [전후 8쌍과 게임 장면 8개](https://teheran-ro-blackout.steepcomet7.chatgpt.site/updates.html#arc) · [단면 측정](docs/FLEX.md)

소매 중앙과 양옆을 따로 조정하고 팔을 내렸을 때 팔꿈치가 바깥쪽으로 벌어지는 각도를 줄였습니다. 관찰실의 같은 시점에서 양팔을 비교하고 거리에서 달릴 때와 운전대를 양쪽 끝까지 돌릴 때의 모습을 확인할 수 있습니다.

## 1.36.0　팔꿈치 안쪽과 소매의 윤곽

[135° 자세에서 관찰](https://teheran-ro-blackout.steepcomet7.chatgpt.site/character.html#flex-135) · [같은 각도에서 8쌍 비교](https://teheran-ro-blackout.steepcomet7.chatgpt.site/updates.html#bend) · [단면과 면적 측정 기록](docs/FLEX.md)

깊이 굽힌 팔꿈치에서 원단이 안쪽으로 파이는 정도를 줄였습니다. 팔을 내릴 때 어깨와 팔꿈치의 각도를 바꾸고 양팔의 소매 중심을 뼈에 더 가깝게 맞췄습니다. 기존 관찰실 주소 `#flex`는 90°에서 열립니다.

## 1.35.0　달릴 때의 겨드랑이와 깊이 굽힌 팔꿈치

[팔꿈치 6단계 관찰](https://teheran-ro-blackout.steepcomet7.chatgpt.site/character.html#flex) · [같은 시점에서 비교한 14쌍과 영상](https://teheran-ro-blackout.steepcomet7.chatgpt.site/updates.html#flex) · [자료와 검증 기록](docs/FLEX.md)

관찰실이 90° 굽힘에서 열립니다. 팔 안쪽이 깊게 파이던 곳과 어깨 뒤의 돌출을 줄이고 손가락마다 굽힘을 달리했습니다. 서 있을 때 팔꿈치를 덜 굽히고 양쪽 소매의 중심을 팔뼈에 맞췄습니다. 43개 자세를 기준으로 소매가 어깨와 팔꿈치의 움직임을 따라가는 비율을 다시 계산했습니다. 질주할 때 한 점으로 몰리던 겨드랑이 주름을 분산하고 등에서 골반으로 내려오는 선을 다듬었습니다. 인물 관찰실에서 양팔을 45°부터 135°까지 굽히고 화면을 돌려 보세요. 135°에서 남은 가는 접힘도 비교 화면에 표시했습니다.

## 1.34.0　팔의 탄력과 등에서 골반까지의 곡선

[동일 자세 8쌍 비교](https://teheran-ro-blackout.steepcomet7.chatgpt.site/updates.html#firm) · [걷기와 달리기, 조향 영상](https://teheran-ro-blackout.steepcomet7.chatgpt.site/log/firm-motion.mp4) · [측정 방법과 남은 문제](docs/FIRM.md)

팔을 흔들거나 운전대를 돌릴 때 위팔이 몸통을 따라 늘어나는 현상을 줄였습니다. 아래팔은 손을 따라 돌아가면서도 굵기를 유지합니다. 등과 골반 사이에서 한쪽 옆구리만 움푹 들어가던 부분을 채웠습니다. [인물 관찰실](https://teheran-ro-blackout.steepcomet7.chatgpt.site/character.html#back)에서 등을 비스듬히 돌려 양쪽 윤곽을 확인할 수 있습니다.

## 1.33.0　운동복과 팔의 움직임

[같은 자세로 비교](https://teheran-ro-blackout.steepcomet7.chatgpt.site/updates.html#contour) · [인물 관찰실](https://teheran-ro-blackout.steepcomet7.chatgpt.site/character.html#sprint) · [6초 동작 영상](https://teheran-ro-blackout.steepcomet7.chatgpt.site/log/contour-motion.mp4) · [측정과 한계](docs/CONTOUR.md)

겨드랑이 앞뒤가 팔의 방향을 따라 접히고 팔꿈치를 굽힐 때는 안쪽만 짧게 주름집니다. 가슴에서 복부, 등에서 골반까지 이어지는 선을 다듬었습니다. 레깅스와 재킷은 몸에 밀착하고, 소매의 관절 부위는 굽힘에 맞춰 모양이 달라집니다.

## 1.32.0　허리선과 달리는 팔

[교정 전후 비교](https://teheran-ro-blackout.steepcomet7.chatgpt.site/updates.html#drape) · [옆에서 달리기 0.5배속](https://teheran-ro-blackout.steepcomet7.chatgpt.site/character.html#sprint) · [6초 동작 영상](https://teheran-ro-blackout.steepcomet7.chatgpt.site/log/drape-motion.mp4) · [측정 방법과 한계](docs/DRAPE.md)

허리 위의 깊은 굴곡을 채우고 위팔과 아래팔의 중앙이 뼈를 따라 움직이도록 고쳤습니다. 별도 재킷 메시가 피부 접촉면 위에서 밀리고 접힙니다. 옆에서 달리기를 멈춘 뒤 **+ 피부**와 **+ 옷감**을 바꿔 보세요.

## 1.31.0　등과 어깨

[등·어깨 관찰실](https://teheran-ro-blackout.steepcomet7.chatgpt.site/character.html#back) · [같은 자세에서 전후 비교](https://teheran-ro-blackout.steepcomet7.chatgpt.site/updates.html#back) · [6초 동작 영상](https://teheran-ro-blackout.steepcomet7.chatgpt.site/log/back-motion.mp4) · [구현과 검증](docs/BACK.md)

서 있을 때 허리 위로 튀어나오던 등판과 어깨 아래를 잇는 곡면을 다시 만들었습니다. 관찰실의 **전신 → 등·어깨**에서 달리기를 멈추고 **기본 → 견갑골 → + 피부 → + 옷감**을 차례로 눌러 보세요. **손목과 손 → 양팔 → 연속**에서도 조향 중에 같은 단계별 비교를 할 수 있습니다.

## 1.30.0　옆선과 근육 반응

[같은 자세로 비교하기](https://teheran-ro-blackout.steepcomet7.chatgpt.site/updates.html#muscle) · [전신](https://teheran-ro-blackout.steepcomet7.chatgpt.site/character.html#body) · [양팔과 운전대](https://teheran-ro-blackout.steepcomet7.chatgpt.site/character.html#grip) · [연구 출처와 측정법](docs/MUSCLE.md)

이솔의 겨드랑이에서 허리까지 이어지는 선, 양쪽 소매의 두께, 허벅지에서 발목까지의 굴곡을 조정했습니다. 인물 관찰실에서 **전신 → 달리기** 또는 **손목과 손 → 양팔 → 연속**을 선택한 뒤 일시 정지하세요. **근육 반응**을 껐다 켜면 같은 자세에서 옷 아래로 드러나는 근육의 차이를 볼 수 있습니다.

## 1.29.0　전신 비율과 급정지

[관절 전후 비교와 영상](https://teheran-ro-blackout.steepcomet7.chatgpt.site/updates.html#stride) · [전신 보기](https://teheran-ro-blackout.steepcomet7.chatgpt.site/character.html#body) · [삼성역에서 달리기](https://teheran-ro-blackout.steepcomet7.chatgpt.site/?episode=han-walk) · [구현과 측정 방법](docs/STRIDE.md)

가슴과 골반의 돌출을 줄이고 소매와 다리의 윤곽을 뼈대에 맞췄습니다. 팔꿈치와 무릎이 눌리는 현상을 줄이기 위해 한이솔의 몸과 옷에 Dual Quaternion Skinning을 적용했습니다. 인물 관찰실의 **전신 → 급정지**에서 걷거나 달리다가 멈출 때 골반과 발의 움직임을 살펴보세요.

## 1.28.0　전신 균형과 손목

[자세 전후 비교](https://teheran-ro-blackout.steepcomet7.chatgpt.site/updates.html#balance) · [조향 전후 비교](https://teheran-ro-blackout.steepcomet7.chatgpt.site/updates.html#wrist) · [손목과 손](https://teheran-ro-blackout.steepcomet7.chatgpt.site/character.html#grip) · [전신](https://teheran-ro-blackout.steepcomet7.chatgpt.site/character.html#body) · [측정 방법과 결과](docs/WRIST.md)

목과 머리의 기울기를 동작별로 보정하고 팔꿈치와 무릎을 중심으로 옷이 접히게 했습니다. 손목에 집중되던 회전을 아래팔 전체에 나눴습니다. 인물 관찰실의 **연속**으로 조향할 때의 손가락과 소매를, **급전환**으로 걷기와 전력 질주 사이의 움직임을 확인할 수 있습니다.

## 1.27.0　어깨부터 손끝까지

[달리기 전후 비교](https://teheran-ro-blackout.steepcomet7.chatgpt.site/updates.html#reach) · [양팔 살펴보기](https://teheran-ro-blackout.steepcomet7.chatgpt.site/character.html#grip) · [운전석](https://teheran-ro-blackout.steepcomet7.chatgpt.site/?episode=han-drive) · [구현과 검증 기록](docs/REACH.md)

전력 질주할 때 재킷 어깨 끝이 솟던 현상을 수정했습니다. 조향할 때는 어깨가 앞뒤로 움직이고 팔꿈치가 부드럽게 접힙니다. 인물 관찰실에서 **손목과 손**을 열고 좌우로 조향한 뒤 **양팔**을 누르면 같은 순간의 팔 전체를 볼 수 있습니다.

## 1.26.0　운전대를 잡는 손

[양손 살펴보기](https://teheran-ro-blackout.steepcomet7.chatgpt.site/character.html#grip) · [조향 전후 비교](https://teheran-ro-blackout.steepcomet7.chatgpt.site/updates.html#pose) · [구현과 검증 기록](docs/POSE.md)

손가락이 운전대에 닿는 위치를 따라 팔꿈치와 손목을 함께 조절합니다. 인물 관찰실에서 좌회전이나 우회전을 고르고 일시 정지한 뒤 **왼손 보기**를 누르면 같은 순간을 반대쪽에서 확인할 수 있습니다. 첫 화면은 이솔과 선율 GT를 가로와 세로로 각각 촬영했습니다.

## 1.25.0　인물 관찰실

[인물 관찰실 열기](https://teheran-ro-blackout.steepcomet7.chatgpt.site/character.html) · [같은 구도에서 전후 비교](https://teheran-ro-blackout.steepcomet7.chatgpt.site/updates.html#contact) · [설계와 검증](docs/CONTACT.md)

게임 시작 화면, 현장 보고, 차고에서 관찰실로 이동할 수 있습니다. 이솔의 표정과 시선, 걷기와 달리기, 머리카락과 목덜미, 운전 자세와 손가락을 여섯 시점에서 살펴보세요. 모발 묶음 사이의 충돌과 마찰을 계산하고, 가속할 때는 머리받침을 따라 휘어지게 했습니다.

## 1.24.0　걸음과 머릿결

[묶은 머리 직접 움직여 보기](https://teheran-ro-blackout.steepcomet7.chatgpt.site/?episode=han-hair) · [8초 영상과 일곱 장면 비교](https://teheran-ro-blackout.steepcomet7.chatgpt.site/updates.html#groom) · [설계, 참고 자료와 검증](docs/GROOM.md)

뒤쪽에서 **걷기 → 달리기 → 대기**를 눌러 보세요. 한이솔의 목깃에 붙어 있던 머리카락을 분리해 24개 묶음으로 만들고 384가닥의 잔머리에 서로 다른 탄성을 주었습니다. 귀 뒤와 목깃도 새로 다듬었습니다.

## 1.23.0　바람결과 눈빛

[눈가·턱선·머리 가까이 보기](https://teheran-ro-blackout.steepcomet7.chatgpt.site/?episode=han-face) · [8초 영상과 전후 비교](https://teheran-ro-blackout.steepcomet7.chatgpt.site/updates.html#fibre) · [참고 자료와 구현 기록](docs/FIBRE.md)

표정 화면에서 **눈가 확대** 또는 **K**를 눌러 구도를 바꿔 보세요. 70개 머리 묶음을 따라 움직이는 가는 모발 318가닥을 덧붙였습니다. 눈을 감을 때 반사광을 줄이고 입을 크게 벌릴 때 턱 아래 피부가 접히던 문제를 고쳤습니다.

## 1.22.0　빛을 따라 변하는 눈

[한이솔 만나기](https://teheran-ro-blackout.steepcomet7.chatgpt.site/?episode=han-face) · [전후 비교와 영상](https://teheran-ro-blackout.steepcomet7.chatgpt.site/updates.html#adapt) · [홍채 연구실](https://teheran-ro-blackout.steepcomet7.chatgpt.site/iris.html) · [구현과 검증](docs/ADAPT.md)

표정 화면에서 **그늘**을 누르거나 키보드의 **I**로 햇빛과 그늘을 바꿔 보세요. 조명이 바뀌면 동공이 서서히 적응합니다. 턱과 볼의 곡선을 다시 잡고 귓불과 정수리, 소매와 운동복의 주름을 다듬었습니다.

`npm run build`는 한이솔의 원본 GLB에서 새 곡면을 계산해 배포용 모델에 저장합니다. 개발 서버에서는 같은 계산을 처음 한 번 수행합니다.

## 1.21.0　눈에 맺힌 오후

[홍채 연구실](https://teheran-ro-blackout.steepcomet7.chatgpt.site/iris.html) · [영상과 전후 비교](https://teheran-ro-blackout.steepcomet7.chatgpt.site/updates.html#optics) · [한이솔 만나기](https://teheran-ro-blackout.steepcomet7.chatgpt.site/?episode=han-face) · [구현 기록](docs/OPTICS.md)

한이솔의 안구와 귓바퀴를 단면에서 생성합니다. 각막에 비치는 창문은 시선에 따라 움직이고 차 안에서는 동공이 조금 커집니다. 머리의 가르마와 묶은 머리, 재킷의 절개선과 지퍼도 같은 인물의 동작을 따라갑니다.

## 1.20.0　이솔의 작은 표정

[영상과 전후 비교](https://teheran-ro-blackout.steepcomet7.chatgpt.site/updates.html#pulse) · [손 보기](https://teheran-ro-blackout.steepcomet7.chatgpt.site/?episode=han-grip) · [표정 보기](https://teheran-ro-blackout.steepcomet7.chatgpt.site/?episode=han-face) · [참고 자료와 검증](docs/PULSE.md)

차고에서 운전대를 돌리며 손가락 관절과 손톱을 가까이 볼 수 있습니다. 미소에 맞춰 이솔의 볼과 눈가가 움직이고, 고개를 돌리거나 앉을 때 묶은 머리가 재킷 표면을 따라 움직입니다. 기존 조작과 저장 형식을 유지했습니다.

## 1.19.0　핸들을 돌리는 순간

[조향 영상과 전후 비교](https://teheran-ro-blackout.steepcomet7.chatgpt.site/updates.html#turn) · [운전석](https://teheran-ro-blackout.steepcomet7.chatgpt.site/?episode=han-drive) · [표정](https://teheran-ro-blackout.steepcomet7.chatgpt.site/?episode=han-face) · [도보](https://teheran-ro-blackout.steepcomet7.chatgpt.site/?episode=han-walk)

운전대를 돌릴 때 양손에 힘이 실리는 시점을 나눴습니다. 눈 밑의 피부색과 움직임을 볼에 맞추고 귀 옆 잔머리도 고개를 따라 움직이게 했습니다. 유리창 뒤에는 회의실과 서점, 작은 전시실을 더했습니다. [제작 과정과 측정 범위](docs/TURN.md)를 확인할 수 있습니다.

## 1.18.0　유리 너머의 오후

[창문 두 각도 비교](https://teheran-ro-blackout.steepcomet7.chatgpt.site/updates.html#daylight) · [도보](https://teheran-ro-blackout.steepcomet7.chatgpt.site/?episode=han-walk) · [운전석](https://teheran-ro-blackout.steepcomet7.chatgpt.site/?episode=han-drive) · [운전자의 옆얼굴](https://teheran-ro-blackout.steepcomet7.chatgpt.site/?episode=han-driver) · [눈과 표정](https://teheran-ro-blackout.steepcomet7.chatgpt.site/?episode=han-face)

선릉역 주변 유리창에 비친 거리와 창틀 뒤 사무실이 시점에 따라 달라집니다. 골목엔 가로등과 벤치, 차 안에는 운전대를 감싼 이솔의 손가락을 새로 만들었습니다. [광원과 인물 제작 기록](docs/DAYLIGHT.md)에서 지원 기기와 검증 범위를 확인할 수 있습니다.

## 1.17.0　이솔의 출근길

[삼성역에서 걷기](https://teheran-ro-blackout.steepcomet7.chatgpt.site/?episode=han-walk) · [운전석에서 출발](https://teheran-ro-blackout.steepcomet7.chatgpt.site/?episode=han-drive) · [조수석에서 보기](https://teheran-ro-blackout.steepcomet7.chatgpt.site/?episode=han-driver) · [표정 보기](https://teheran-ro-blackout.steepcomet7.chatgpt.site/?episode=han-face) · [전후 비교](https://teheran-ro-blackout.steepcomet7.chatgpt.site/updates.html#han)

제공된 전신 모델을 기본 한이솔로 적용했습니다. 본편과 첫차 이야기에서 같은 얼굴로 걷고, 잔을 건네고, 운전할 수 있습니다. [제작 과정과 출처](docs/HAN.md)에 Blender 빌드와 검증 방법을 기록했습니다.

[1.16 한이솔 Blender 시험 모델과 제작 방법](docs/FITTING.md) · [삼성역 도보](https://teheran-ro-blackout.steepcomet7.chatgpt.site/?episode=fit-walk) · [운전석 옆에서 보기](https://teheran-ro-blackout.steepcomet7.chatgpt.site/?episode=fit-driver) · [얼굴 비교](https://teheran-ro-blackout.steepcomet7.chatgpt.site/?episode=fit-face)

## 1.16.0　새로 빚은 이솔

[얼굴과 전신 비교](https://teheran-ro-blackout.steepcomet7.chatgpt.site/updates.html#record) · [운동복](https://teheran-ro-blackout.steepcomet7.chatgpt.site/?episode=rose) · [조수석](https://teheran-ro-blackout.steepcomet7.chatgpt.site/?episode=driver) · [자료와 제작 방법](docs/FORM.md)

공개 3D 자료에서 몸통과 다리, 턱의 단면을 새로 쟀다. 한이솔의 얼굴과 목을 하나의 곡면으로 만들고 같은 체형에 운동복과 현장복을 맞췄다. 앞머리는 고개를 돌리거나 달릴 때 뒷머리보다 작게 흔들린다. 두 복장의 턱선과 운동복의 어깨, 허리, 골반, 무릎 너비는 배포용 파일을 직접 잘라 검증한다.

## 1.15.0　이솔의 아침

[운동복과 현장복](https://teheran-ro-blackout.steepcomet7.chatgpt.site/?episode=rose) · [선율 GT 조수석](https://teheran-ro-blackout.steepcomet7.chatgpt.site/?episode=driver) · [얼굴과 머리카락 전후 비교](https://teheran-ro-blackout.steepcomet7.chatgpt.site/updates.html#record15) · [제작과 검증](docs/PORTRAIT.md)

차고에서 한이솔을 선택하고 운동복 버튼이나 T로 옷을 바꾼다. 걷기나 달리기를 선택하고 뒤로 돌려 보면 머리끝이 걸음과 고개 움직임을 조금 늦게 따라간다. Q로 동작을 바꾸고 C로 표정을 살핀다. 조수석에서는 좌우 조향 버튼과 방향키로 이솔의 시선과 손을 함께 확인할 수 있다. 이 두 보기 화면은 본편의 복장, 진행도와 차량 선택을 바꾸지 않는다.

## 1.14.0　소리를 따라가는 눈빛

[신호 맞히기](https://teheran-ro-blackout.steepcomet7.chatgpt.site/?episode=signal) · [이솔의 시선 움직이기](https://teheran-ro-blackout.steepcomet7.chatgpt.site/?episode=isol) · [게임 화면과 인물 전후 비교 7장](https://teheran-ro-blackout.steepcomet7.chatgpt.site/updates.html#record14) · [조형과 렌더링 기록](docs/PORTRAIT.md)

민서가 들려주는 날갯짓, 셔터, 자전거 벨을 듣고 순서대로 누른다. 이솔은 플레이어가 누른 버튼을 쳐다보고 대답할 때 다시 민서를 본다. 표정 보기에서 화면을 누르거나 Shift와 방향키를 함께 누르면 시선을 옮긴다. 가운데를 누르거나 Home으로 교신에 돌아온다. 드래그는 회전, 휠과 두 손가락은 확대와 축소에 쓴다.

## 1.13.0　교신 중의 표정과 한 손 조향

[이솔의 교신 세 장면](https://teheran-ro-blackout.steepcomet7.chatgpt.site/?episode=isol) · [얼굴 전후 비교](https://teheran-ro-blackout.steepcomet7.chatgpt.site/updates.html#record13) · [스틱 시승](https://teheran-ro-blackout.steepcomet7.chatgpt.site/?episode=gt) · [사진과 스캔 조사](docs/PORTRAIT.md) · [터치 안내](docs/MOBILE.md)

이어셋 아래 귓바퀴부터 목과 턱의 경계, 눈물선, 입술 주름, 얼굴에 드리운 잔머리까지 다시 만들었다. 교신을 들을 때는 눈이 먼저 돌고 고개와 어깨가 뒤따른다. 말이 잠시 끊기는 시점에 눈을 깜빡인다. 동작 줄이기를 켜면 교신 화면에 선택한 표정을 유지한다.

## 1.12.0　선율 GT와 온새 EV의 곡선

[전후 비교 7장](https://teheran-ro-blackout.steepcomet7.chatgpt.site/updates.html) · [선율 GT](https://teheran-ro-blackout.steepcomet7.chatgpt.site/?episode=gt) · [온새 EV](https://teheran-ro-blackout.steepcomet7.chatgpt.site/?episode=ev) · [한이솔](https://teheran-ro-blackout.steepcomet7.chatgpt.site/?episode=isol) · [모델 치수와 검증](docs/CURVES.md)

선율 GT의 보닛과 유리 지붕, 온새 EV의 앞머리와 해치가 둥글게 이어진다. 한이솔은 눈 밑부터 턱까지의 윤곽과 머리카락, 어깨와 소매가 부드러워졌다. 차고에서 방향키나 화면 끌기로 돌려 보고, 휠이나 두 손가락으로 확대한다. 이솔을 운전석에 앉히면 ← ↑ → 키로 앞바퀴를 왼쪽, 정면, 오른쪽으로 돌릴 수 있다.

## 1.11.0　한이솔 · 세 번의 교신

[한이솔 3D 보기](https://teheran-ro-blackout.steepcomet7.chatgpt.site/?episode=isol) · [얼굴과 작업복 전후 비교](https://teheran-ro-blackout.steepcomet7.chatgpt.site/updates.html) · [계측과 모델 제작](docs/ISOL.md)

화면을 끌어 시점을 돌리고 1·2·3으로 세 역의 교신을 다시 본다. 한글 자막을 따라 입 모양과 시선이 움직인다. C로 전신과 얼굴을 오가고 Q로 동작을 바꾼다. 터치 화면에서는 표정이나 동작을 직접 고른다. E 또는 복구 본부를 누르면 기존 본편 기록에서 이어갈 수 있다.

## 1.10.0　선율 GT · 바람의 기록

[3D 차고와 시험 주행](https://teheran-ro-blackout.steepcomet7.chatgpt.site/?episode=gt) · [차체 변경 전후 비교](https://teheran-ro-blackout.steepcomet7.chatgpt.site/updates.html) · [제작 과정과 출처](docs/GT.md)

선율 GT의 차고에서 드래그로 차를 돌리고 Q로 스포일러를 펼쳐 본다. E나 시험 주행을 누르면 역삼에서 삼성까지 동쪽 급송이 시작된다. 첫 게이트를 지난 후 80 km/h 이상을 연속 3초 유지하고, 선릉 진입 게이트를 통과한 뒤 46 km/h 이하로 줄인다. 포스코센터를 지나 다시 80 km/h 이상을 2초 유지하고 삼성에 도착하면 배지를 받는다. 충격이 생기면 계측만 다시 시작한다. 직접 링크의 도장과 기록은 본편과 별도로 이 기기에 남는다.

## 1.9.0　세 번째 잔

[커피 배달 시작](https://teheran-ro-blackout.steepcomet7.chatgpt.site/?episode=delivery) · [모델과 거리 비교](https://teheran-ro-blackout.steepcomet7.chatgpt.site/updates.html)

민서와 헤어진 다음 날, 이솔은 첫차 기사 태성에게 커피를 배달한다. 자유 주행 메뉴나 ‘우리만의 신호’의 마지막 장면에서도 시작할 수 있다. 바로 가기 링크로 열면 본편과 별개로 이 기기에 저장한다.

- 삼성역에서 가속해 포스코센터, 선릉역, 센터필드 앞의 표시 차로에서 권장 속도를 맞춘다. Q로 완충 모드를 전환한다. 정해진 시간은 없다. 도장을 놓쳐도 배달할 수 있다.
- 역삼역 오른쪽 차로에서 정차한 뒤 F로 내린다. Q로 걷기를 돕거나 직접 걸어가 E로 건넨다. 1·2·3 중 하나로 내일의 약속을 정한다. C로 사진을 남기고 Q로 다시 도전한다. 터치에서는 화면의 같은 동작을 누른다.
- 도장 세 개와 거품 90% 이상을 지키고 충돌 없이 도착하면 추가 배지를 받는다. 점수는 거품 700점과 도장 300점을 합산한다.
- [얼굴](docs/EXPRESSION.md) · [승하차](docs/BOARDING.md) · [서스펜션](docs/VEHICLE-DYNAMICS.md) · [포스코센터](docs/LANDMARKS.md) · [검증](docs/QA.md)

## 1.8.0　우리만의 신호

첫차 편의 소리 엽서를 완성한 뒤 C를 누르면 민서가 쪽지를 건넨다. 이후 자유 주행에서도 다시 만날 수 있다. [미션 바로가기](https://teheran-ro-blackout.steepcomet7.chatgpt.site/?episode=signal)는 본편과 첫차의 두 잔과 별개로 이 기기에 진행을 저장한다.

- E나 화면의 듣기 버튼으로 시작한다. 날갯짓, 셔터, 자전거 벨을 들은 순서대로 숫자 1·2·3 또는 화면의 그림을 누른다. 소리를 끄고도 플레이할 수 있다.
- 세 개, 네 개, 다섯 개로 길어진다. 입력 시간 제한은 없다. 틀려도 앞서 맞힌 부분은 유지된다. Q로 다시 들으면 느려지고, 한 구절에서 두 차례 틀리거나 다시 들으면 다음 정답을 표시한다.
- 마지막에 약속을 고르고 배지를 받는다. 중간에 틀리거나 다시 듣지 않으면 ‘한 번에 들었어요’도 획득한다. 답장 셋은 배지 메뉴에 모인다. C는 기념사진 저장, Q는 새 문제, F는 돌아가기다.
- 차고에서 이솔의 표정 보기와 차량의 휠 보기를 선택해 각도를 바꿔 보자. 설정의 움직임 줄이기는 역삼역 대화를 두 사람의 고정 구도로 바꾼다.

[얼굴과 표정](docs/EXPRESSION.md) · [보행과 회전](docs/LOCOMOTION.md) · [타이어와 디스크](docs/REFERENCES-KO.md) · [역사 출입구와 보행 공간](docs/METRO.md)

## 1.7.0　첫차의 두 잔

본편을 완료한 다음 엔딩이나 자유 주행 목록에서 시작한다. 위 첫차 링크로 바로 들어갈 때는 본편 진행 상황과 별개로 브라우저에 저장한다. 녹음은 게임용 음원을 조합하며 마이크를 사용하지 않는다.

1. 선릉역에서 217번 첫차에 오른다. 창가에 새와 빵집, 자전거가 나타나면 금색 구간에서 녹음 버튼이나 E를 누른다. 시점은 C로 맞추고 Q로 정속과 빠른 이동을 바꾼다. 놓친 소리는 종점에서 파형의 강조 구간을 짚어 복원한다.
2. 역삼역에서 잔빛커피로 걸어간다. 직접 걷거나 Q로 자동 보행한다. 두 잔을 든 다음 빨리 방향을 바꾸면 안정도가 떨어진다. 민서 앞에서 E로 커피를 전한다.
3. Q로 순서를 바꾸고 E로 12초 엽서를 듣는다. 재생 중 C로 편집에 돌아간다. 재생을 마친 뒤 F로 낮에 복귀할 수 있다. 배지 메뉴에 소리 순서에 따른 민서의 답장 여섯 종류가 모인다.

[보행 애니메이션과 측정](docs/LOCOMOTION.md) · [센터필드의 건축](docs/LANDMARKS.md) · [차량과 거리의 참고 자료](docs/REFERENCES-KO.md) · [플레이 검증](docs/QA.md)

## 플레이

스마트폰 또는 PC의 WebGL 2와 WebAssembly를 지원하는 최신 브라우저에서 실행한다. 키보드로는 아래와 같이 조작한다. 모바일 [원형 스틱](docs/MOBILE.md)은 왼쪽 원 안에서 방향과 속도를 함께 조절하고 오른쪽에 제동과 행동 버튼을 둔다. 설정의 터치 조작에서 기존 페달을 선택할 수 있다. 손가락으로 빈 곳을 밀면 시점이 돌아간다. 속도계를 누르면 경적이 울린다. 정차 목표에서 스틱을 아래로 유지하면 차가 멈춘다. 손을 뗀 뒤 다시 아래로 밀면 후진한다. 오른쪽 제동 버튼은 후진 없이 정차한다. 기기별 진행 상황은 현재 사이트의 브라우저 저장소에 남는다.

| 동작 | 키보드 |
| --- | --- |
| 가속, 조향, 제동, 후진, 도보 이동 | W A S D 또는 방향키 |
| 브레이크 유지, 핸드브레이크 | B, Space |
| 승하차, 단말 조작 | F, E |
| 달리기, 뒤보기 | Shift, X |
| 카메라 4종 순환, 좌우 둘러보기 | C, J와 L 또는 마우스로 드래그 |
| 경적, 소리 전환 | H, V |
| 왼쪽·오른쪽 방향지시등, 비상등 | 쉼표, 마침표, 빗금 |
| 지도, 일시정지 | M, P 또는 Esc |
| 추격 경로 전환, 위치 복귀 | Q, R |
| 217번 대기·하차벨, 빠르게, 차내 카메라, 탑승 종료 | E, Q, C, R |
| 스토리와 자유 주행 전환 | G |
| 옥상 카메라 조준과 확대 | 방향키 또는 WASD, 휠 또는 +와 − |
| 촬영, 처음 구도, 자유 촬영 추천 구도 | E 또는 Space, C, Q |

운전석 시점은 기본 카메라에서 C를 세 번 누르거나 설정에서 바로 선택한다. 가속할 때 바뀌는 계기판과 센터 디스플레이의 경로, 번호판 판독을 시도하는 회수차를 거울로 확인할 수 있다. 모바일에서는 카메라 버튼을 사용한다. 옆 차가 가까이 오면 속도계와 운전석 바깥 거울에 주황색 표시가 들어온다. 큰 조향이나 안내된 회전에 맞춰 깜빡이가 켜진다. 직접 켜고 끄려면 설정에서 ‘수동 방향지시등’을 켠다. 모바일에는 좌우 깜빡이와 비상등 버튼이 생긴다. 차로 변경과 제동은 직접 한다.

첫 목표는 149m 앞에 있는 삼성역 5번 출구다. 노란 마커 옆에서 시속 7km 이하로 감속해 하차하고 단말에 걸어가 모듈을 회수한다. 차량으로 돌아와 포스코사거리로 향한다. 송신점 셋을 정확한 위치에서 시속 25~85km로 통과하면 추격에서 한 번 포착되어도 약 4초간 탈출 기회가 생긴다. 지나간 무전은 복구 본부에서 다시 읽을 수 있다. 골목에서는 연속된 두 모퉁이에서 시야를 끊고, 대로에서는 거리를 벌린다. 역삼역의 마지막 과제는 초록 구간에서 입력하는 타이밍 게임이다.

역삼역 5번 출구 쪽 횡단보도에서는 녹음가 민서를 만날 수 있다. 차에서 내린 뒤 민트색 파형을 찾아가 E로 녹음을 받으면 ‘같은 주파수’ 배지를 얻는다. 마지막 단말의 동기화 구간이 넓어지고 역삼역에서의 마지막 대화가 달라진다. 민서를 거치지 않고 직접 단말을 복구해도 된다.

엔딩은 약 24초다. Space로 일시 정지하거나 다시 재생하고 E 또는 Esc로 건너뛴다. 터치 화면에서는 오른쪽 위의 버튼을 누른다. 일시정지 메뉴의 배지 탭에서 엔딩을 다시 볼 수 있다. ‘움직임 줄이기’를 켜면 자동 재생이 생략된다.

자유 주행에서는 지도를 눌러 위치를 정하거나 차고에서 차량과 색상을 바꿀 수 있다. 동쪽 급송과 주차 의뢰, 기록 칩 수집에 도전할 수 있다. 주차칸 25m 안에서는 미니맵이 주차 보조 화면으로 바뀐다. 급송 최고 주행은 최대 5분, 초당 6개 좌표로 로컬에 보관한다. 설정에서 민트색 잔상을 숨길 수 있다. 기록 칩 7개와 전력 복구를 모두 완료하면 배지 탭에 후일담이 열린다. 모든 배지는 스토리를 다시 시작해도 유지된다.

복구 본부의 자유 주행에서 모의 추격을 시작하면 세 경로를 따로 연습할 수 있다. 선릉에서 훈련이 시작되며 제한 시간은 60초다. 대로에서는 회수차의 과열을 이용해 65m 이상 간격을 3초 유지한다. 골목에서는 모퉁이마다 2초씩 시야를 끊고 처음 숨은 뒤 22초 안에 한 번 더 성공한다. 충격 1회당 최종 기록에 3초가 더해진다. 경로별 최고 기록과 배지를 기기에 저장한다. 본편으로 돌아가면 기존 체크포인트에서 계속할 수 있다.

### 명령 반송과 07호 동행

1. 선릉에 접근할 때 Q를 눌러 ‘명령 반송’을 선택한다. 터치 화면에선 왼쪽 위 경로를 누른다. 시속 60km 정도로 달리며 07호의 판독률을 지켜본다. 판독 중 한 번만 복사할 수 있다.
2. 판독률이 절반을 넘으면 E 또는 화면의 복사 버튼을 누른다. 14초 안에 민트색 차로를 시속 30~78km로 통과한다. 중계기를 놓치면 남은 시간 안에 다음 지점에 도전하거나 대로 또는 골목으로 빠져나간다.
3. 스토리에서 명령을 돌려보내면 07호가 뒤따라온다. 차간 거리를 72m 안으로 유지한다. 6초 동안 이 범위를 벗어나면 단독 임무로 전환된다. 복구하기 전까지 R 또는 임무 메뉴의 ‘07호 동행 재시작’으로 반송 지점에서 다시 시작할 수 있다.
4. 센터필드에 차를 세우고 07호가 도착하면 걸어서 전원을 연결한다. 배지 ‘두 대의 전원’과 이음 V의 특수 사양 ‘회수반 12호’가 열린다. 모의 추격에서는 반송 기록을 따로 잰다. 후속 동행은 본편에서만 할 수 있다.

차고에서 ‘3D로 보기’를 연다. F로 한이솔을 태우거나 내리고 C로 외관과 실내를 오간다. 이솔이 타고 있으면 조수석에서 운전석을 볼 수 있다. 왼쪽·오른쪽 방향키로 운전대와 앞바퀴를 돌리고 위쪽 방향키로 정렬한다. 터치로는 ‘이솔 탑승’과 화살표를 누른다.

### 217번 버스 타기

1. 자유 주행에서 ‘217번 버스’를 열고 노선표에 있는 정류장을 누른다. 도보로 접근하면 앞문 승강장에서 E로 탈 수 있다. 서울시 정류소 자료를 바탕으로 만든 양방향 노선이다. 한쪽에 8개 정류장이 있고 종점에서는 내리기만 한다.
2. 승강장에서 기다리면 차도에 다니는 217번이 도착해 문을 연다. 이솔이 승차 카드를 찍고 창가에 앉는다. 대기 중 E는 취소, Q는 시간 배율을 전환한다.
3. C로 창가, 차내, 앞자리, 버스 뒤 시점을 바꾼다. 화면을 밀거나 방향키로 둘러본다. 앉은 뒤 Q를 누르면 교통이 빨리 흐른다. 정류장이 가까워지면 원래 속도로 돌아온다.
4. 화면 왼쪽 위에 내릴 정류장이 보이면 E 또는 하차벨을 누른다. 종점에서는 자동으로 내린다. R로 중단하면 최근 정류장으로 돌아간다. 노란 표시에 있는 차량까지 걸어가 F로 운전을 이어갈 수 있다.
5. 처음 내리면 ‘창가 자리’ 배지를 받는다. 양방향에서 두 곳씩 다른 정류장에 내리면 ‘첫차부터 종점까지’가 열린다. 탑승 중 저장하면 차량 위치와 하차 예약, 승하차 동작의 진행 시점이 함께 남는다.

### 세 장의 서울

복구 본부의 ‘자유 주행’에서 ‘세 장의 서울’을 선택한다. 삼성·선릉·역삼 중 아직 기록이 없는 가까운 역으로 안내한다. 차에서 내린 뒤 보도 단말 앞에서 E를 누른다. 옥상 화면에서 노란 점이 가리키는 건물을 중앙에 맞추고 초점 표시가 노랗게 바뀔 때까지 확대한 다음 셔터를 누른다. 터치에서는 화면을 끌어 방향을 정하고 두 손가락이나 +와 − 버튼으로 배율을 조절한다. 촬영 중에는 도로 시뮬레이션이 멈춘다. Esc 또는 닫기 버튼으로 나오면 기존 보행 위치에서 이어진다.

배지 탭의 사진첩은 각 장면의 방향과 줌을 이 브라우저에 저장한다. 사진 파일을 남기려면 ‘사진 저장’을 누른다. 세 건물을 모두 기록하고 나면 세 옥상에서 자유 촬영도 열린다. Q 또는 ‘다음 추천 구도’로 위치별 전망을 넘기고 원하는 방향과 배율로 맞춘 뒤 셔터로 PNG를 내려받는다. 파일은 브라우저의 다운로드 설정에 따라 저장된다. 자유 촬영은 임무 기록을 덮어쓰지 않는다.

잠실과 남산은 옥상에서 보이는 배경이다. 주행과 보행은 테헤란로 삼성역에서 역삼역까지, 양옆 약 300m의 복구 구역에서 가능하다. 회차 안내판과 주황색 경계 표시는 복구팀에 적용한다. 일반 차량은 경계를 넘어 운행한다.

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

### 구현을 마칠 때마다 지키는 배포 절차

1. 새 기능과 저장 호환성을 키보드와 터치로 점검하고 위 테스트와 빌드 검사를 통과한다.
2. 최신 원격 커밋과 작업 트리를 대조한다. 비밀 정보나 관련 없는 파일은 제외하고 해당 변경만 커밋한 뒤 `shko241125/teheran-story`의 `main`에 일반 push한다. 원격 변경이 앞서면 내용을 먼저 확인하고 통합 후 다시 검증한다. 강제 push는 사용하지 않는다.
3. 같은 커밋의 빌드로 기존 공개 Sites를 갱신한다. GitHub의 커밋과 사이트의 배포 버전, 공개 주소에서 내려받은 파일이 일치하는지 확인한다. 완료한 단계와 막힌 단계는 구분해 기록한다.

## 개발 구조

- `src/game.ts`에서 스토리 단계, 승하차, 배지, 자유 주행과 체크포인트를 관리한다.
- `sim/src/lib.rs`에서 차량 네 바퀴의 접지, 제동, 미끄러짐, 연속 충돌을 계산한다. `src/drive.ts`가 32개 실수로 된 결과를 읽는다.
- `src/city.ts`, `src/navigation.ts`, `src/traffic.ts`, `src/pursuit.ts`, `src/reply.ts`, `src/escort.ts`가 위치, 경로, 교통 흐름, 시야와 추격을 계산한다.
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
npx tsx tools/rider.ts all 0,10 1 0
npx tsx tools/rider.ts 1,4,9,12 10 1 0 wait,enter,travel,trip,request,alight
LATE=1 npx tsx tools/rider.ts all 10 1 8
npx tsx tools/rider.ts rejoin
npx tsx tools/chase.ts
npx tsx tools/reply-driver.ts copy,retry 0,3,6,11,20 16.75,18 .55
npx tsx tools/convoy.ts careful 0,3,6,11,20
npx tsx tools/relay-story.ts direct,walk,convoy
npx tsx tools/pursuit-play.ts avenue,lift,pace,alley,cruise,stop,reserve 0,11,20
npx tsx tools/lookout.ts 0 0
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

`test:story`는 입력값을 실시간으로 조정해 세 차종으로 대로와 골목을 각각 완주한다. 마우스 및 터치와 동일한 정규화 입력을 넘긴다. 차의 위치를 직접 바꾸지 않는다. `QA_DIR`에 이미 존재하는 출력 폴더를 지정하면 회차별 이동 경로와 결과 JSON을 저장할 수 있다. `relay-story.ts`는 세 차종으로 반송, 07호와의 공동 복구, 민서의 녹음, 최종 동기화까지 진행한다. walk와 convoy는 도중에 저장하고 새 WASM 인스턴스로 불러와 진행한다. `bench.mjs`는 두 버전의 Rapier 기반 차량 제어 비용만 비교한다.

길가 시설물을 배치한 뒤 `npx tsx tools/doorways.ts`로 217번 뒷문 근처의 통로를 확보한다. 보행 경로는 그 후 `npx tsx tools/footgrid.ts`로 다시 계산한다. `tools/collector.ts`의 인자는 차종 번호(0~2)와 출발 지연 시간(초)이다. PILOT=1은 신호등과 앞차 간격에 따라 감속한다. `tools/chase.ts`는 출발 시간을 바꿔 추격 경로를 반복하고, `tools/transit.ts`는 순환버스의 정류장 오차와 문 열림, 차간 거리, 시설물 간섭을 기록한다.

217번의 운행용 고해상도와 저해상도, 승객용 버전은 `tools/vehicles/build_bus.py`로 만든다. 승객용만 다시 만들려면 `--cabin-only`를 붙인다. `tools/vehicles/pack_bus.mjs`로 압축하고 모형의 표시 노드와 유리, 독립되는 문과 바퀴를 다시 확인한다. `tools/actors/check_actors.py`는 이솔의 발바닥과 착석 동작의 양 끝을 수치로 비교한다.

운전대와 거울, 운전석 기준점 등은 `tools/vehicles/build_vehicles.py`에서 만든다. 배포용 패킹에는 `tools/vehicles/pack_vehicles.mjs`와 `tools/vehicles/traffic-detail.mjs`를 쓴다. `src/view/grip.ts`에서 어깨, 팔꿈치와 손목을 조향각에 맞춰 움직인다. 블렌더 출력 폴더에 `npx tsx tools/vehicles/belt.ts 출력폴더/seatbelt.json`으로 안전벨트 좌표를 쓴 다음 `studio.py`의 `--driver`에 이솔의 원본 GLB를 넘기면 갤러리의 탑승 장면을 다시 렌더링할 수 있다. 패킹한 뒤 `python tools/vehicles/audit_geometry.py 출력폴더 public/models`로 형상과 방향을 검사한다. 한글을 추가한 뒤에는 Python의 `fonttools[woff]`를 설치하고 `python tools/typeface.py`로 가변 서체의 글리프 목록을 갱신할 수 있다.

엔딩 장면과 자막은 `src/coda.ts`와 `src/view/crossing.ts`에 있다. `tools/actors/make_actors.py`에 `--actor minseo` 또는 `--actor taeseong`과 `--save --export --out 작업폴더`를 지정해 인물별로 생성한다. `node tools/actors/pack-cast.mjs 작업폴더 public/models`로 두 인물을 압축하면 관절, 애니메이션 표본, 재질, 텍스처 해상도와 면 수가 유지되는지 검사한다.

도시 배경의 원자료, 가공 순서와 생략된 부분은 [서울 원경과 조경](docs/SEOUL.md)에 있다. `node tools/iron.mjs`로 주철 보호판·맨홀·빗물받이 재질을 재생성한다. `node tools/vehicles/shadow.mjs`는 원본 모델의 각 움직이는 부분에서 별도의 그림자용 메시를 만든다.

물리 모듈을 수정할 때는 Rust stable 및 wasm32-unknown-unknown 표적을 설치한 뒤 `npm run sim:build`를 실행한다. `tools/actors/`와 `tools/vehicles/`의 Blender 스크립트는 인물, 차량 및 저해상도 모델 제작용이다. 구체적인 회귀 검사 결과, 조건과 한계는 [검증 기록](docs/QA.md)에 정리했다. 도로와 높이 자료의 처리 방법은 `docs/`와 `tools/traffic/`에 있다. 배포 시 지도 표시와 저작권 고지 파일을 함께 유지한다.
