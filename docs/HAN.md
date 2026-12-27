# 한이솔 1.17 · 제공된 전신 모델 적용

[삼성역에서 도보로 시작](https://teheran-ro-blackout.steepcomet7.chatgpt.site/?episode=han-walk) · [GT 운전석에서 출발](https://teheran-ro-blackout.steepcomet7.chatgpt.site/?episode=han-drive) · [운전자의 옆얼굴](https://teheran-ro-blackout.steepcomet7.chatgpt.site/?episode=han-driver) · [교신 표정](https://teheran-ro-blackout.steepcomet7.chatgpt.site/?episode=han-face) · [전후 비교](https://teheran-ro-blackout.steepcomet7.chatgpt.site/updates.html#han)

> 이 문서는 1.17 제작 당시의 기록입니다. 지금 배포하는 모델의 눈과 손 구조 및 검증 수치는 [1.18 제작 기록](DAYLIGHT.md)에 있습니다.

## 어디서 볼 수 있나요

본편, 자유 주행, 첫차 이야기, 버스와 엔딩에서 같은 전신 모델을 사용한다. 차고의 한이솔 화면에서 T나 모델 전환 버튼을 누르면 이전 아침 운동복 모델과 비교할 수 있다. 이전 버전 제작 기록의 `fit-walk`, `fit-driver`, `fit-face` 링크는 1.16 시험 모델을 유지한다.

- 도보에서는 WASD나 왼쪽 원으로 이동한다. 선율 GT 옆에서 F나 탑승 버튼을 누른다. 차를 멈춘 후 같은 버튼으로 내린다.
- `han-drive`는 1인칭 주행으로 시작한다. C 또는 시점 버튼으로 다른 카메라로 바꾼다. `han-driver`는 조수석 쪽에서 얼굴과 착석 자세를 보는 차고 화면이다.
- 네 장면은 링크를 다시 열 때마다 같은 장소에서 시작한다. 시험 설정은 `thr:blackout:1:isol-fitting`에 기록하며 본편과 GT 기록은 유지한다. 본편을 이어서 하려면 [기본 주소](https://teheran-ro-blackout.steepcomet7.chatgpt.site/)를 연다.

## 원본과 배포본

프로젝트 소유자가 제공한 `han_isol.glb`의 메타데이터에는 `TripoSG geometry, projected textures`로 표기되어 있다. 원본에 별도 라이선스 문구가 없어 다른 프로젝트의 이용 권한은 원권리자에게 확인해야 한다. 원본 파일은 저장소에 넣지 않았다. 게임은 원본에서 만든 `public/models/isol-han.glb`를 읽는다.

| 항목 | 제공된 파일 | 게임 파일 |
|---|---:|---:|
| 파일 크기 | 6,492,720 B | 2,618,896 B |
| 삼각형 | 112,000 | 52,974 |
| 관절 | 22 | 38 |
| 내장 동작 | 3 | 9 |
| 기본 색상 지도 | 3072 × 3072 | 3072 × 3072 |

기존 전신의 색상과 표면을 살리기 위해 얼굴과 손가락에 더 많은 삼각형을 남겼다. 각 텍스처 경계에서 조명이 갈라지지 않도록 같은 위치의 정점에 법선을 공유했다. 원본의 팔 각도를 낮추고 손목과 발바닥을 게임 골격에 맞췄다. 기존 게임의 Idle, Walk, Run, Enter, Exit, Drive, Ride, Settle, Repair 동작을 새로 구웠다. 첫차 이야기의 잔 두 개와 추가 동작은 해당 장면에서만 이전 파일로부터 불러와 연결한다.

원본은 눈과 입이 한 표면에 그려져 있다. 입술 경계를 38개 지점에서 나누고 입 안과 앞니를 만들었다. 눈꺼풀은 눈 주변의 표면을 따라 따로 만들었다. 눈동자 방향은 눈 주변 정점을 조금씩 움직여 표현하므로 독립된 안구가 회전하는 구조보다 시선 범위가 좁다. 귀와 옷깃 경계에는 원본의 색상 번짐이 일부 남는다.

게임은 얼굴의 위치를 기준으로 조명과 피부의 작은 요철을 계산한다. 조명은 얇은 피부를 통과하는 빛을 근사한다. 머리 뭉치는 두 관절에 연결하고, 묶은 머리의 30가닥과 관자놀이 양쪽 9가닥씩을 얇은 띠로 덧붙였다. 이 48개 묶음은 가속과 회전에 따라 각각 움직인다. 움직임 줄이기 설정은 추가 흔들림을 멈춘다. Blender와 일반 GLB 뷰어에는 게임에서 실시간으로 계산하는 피부 효과, 추가 머리 움직임과 교신 표정이 적용되지 않는다.

## 같은 파일로 다시 빌드하기

Blender 4.3.2, Python 3와 NumPy, Node.js 및 프로젝트의 npm 의존성을 사용했다. 원본의 SHA-256은 `5ed28f04ac3807b9eab07919cfa66b780fe158021ba9e24b789bf8033d33001b`다. 얼굴 기준점과 관절 보정이 이 형상에 맞춰져 있으므로 다른 파일을 입력하면 변환을 중단한다.

```sh
npm ci
blender -b --factory-startup --python-exit-code 1 -P tools/actors/han_isol.py -- /path/to/han_isol.glb /tmp/han-game
python3 -B tools/actors/check_actors.py /tmp/han-game/isol-han.glb
node tools/actors/pack-cast.mjs /tmp/han-game public/models isol-han
npm test
npm run test:story
npm run build
npm run check:release
```

편집용 `isol-han.blend`와 일반 뷰어용 `isol-han.glb`는 출력 디렉터리에 생긴다. 배포 파일은 [EXT_meshopt_compression](https://github.com/KhronosGroup/glTF/tree/main/extensions/2.0/Vendor/EXT_meshopt_compression)을 사용한다. 패킹 과정에서 각 동작의 샘플과 관절, 텍스처 크기를 다시 읽어 확인한다.

## 검증 기준

- Blender 파일을 다시 열어 모델의 유효성, 내장 색상 지도와 9개 동작을 확인했다. 60 Hz로 검사한 발바닥의 바닥 침투는 0.00 mm였다. 지면 접촉 구간의 정점 이동 중앙값 중 최댓값은 걷기 1.14 mm, 달리기 1.40 mm였다.
- `tests/han.test.ts`에서 걷기, 달리기, 고개 돌리기의 뿌리 고정과 끝부분 움직임을 검사한다. 잔을 들고 건네는 네 동작에서 손에 붙인 소품이 원래 궤적을 따라가는지도 비교한다.
- `tests/expression.test.ts`는 여덟 얼굴 제어점의 실제 정점 움직임을 검사한다. `tests/boarding.test.ts`는 세 차종 양쪽 문에서 승하차와 착석 전환을 검사한다.
- 게임 화면은 Three.js와 WebAssembly를 실행한 WebGL 2 소프트웨어 렌더러에서 캡처했다. 모바일 검사는 터치 이벤트를 재현한 390 × 844 화면을 사용한다. 실기기 GPU의 초당 프레임 수는 별도 측정이 필요하다.
