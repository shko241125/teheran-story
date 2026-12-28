# 1.23 · 바람결과 눈빛

[표정과 확대 보기](https://teheran-ro-blackout.steepcomet7.chatgpt.site/?episode=han-face) · [촬영 영상과 전후 비교](https://teheran-ro-blackout.steepcomet7.chatgpt.site/updates.html#fibre) · [도보](https://teheran-ro-blackout.steepcomet7.chatgpt.site/?episode=han-walk) · [운전석](https://teheran-ro-blackout.steepcomet7.chatgpt.site/?episode=han-drive)

한이솔의 기본 모델을 선택하고 표정 화면에서 **눈가 확대** 또는 **K**를 누른다. 눈가, 턱선, 묶은 머리, 기본 구도를 차례로 볼 수 있다. 화면을 드래그해 다른 각도에서 확인하거나 두 손가락으로 크기를 조절한다. **그늘** 또는 **I**로 조명이 달라질 때 반사광의 위치도 비교할 수 있다. 기존 모델로 전환하면 전용 확대 버튼을 숨긴다.

## 참고한 제작 방법

[aimrdy/dotta-experiments](https://github.com/aimrdy/dotta-experiments/tree/723a16424dc9f146b3f53aeacc255a2e074b400f)는 Three.js와 WebGPU, TSL을 이용해 3D 물체를 픽셀 아트로 표현하는 프로젝트다. [MIT 라이선스](https://github.com/aimrdy/dotta-experiments/blob/723a16424dc9f146b3f53aeacc255a2e074b400f/LICENSE), Copyright (c) 2026 aimrdy. 아래 경로는 해당 커밋의 [skills/dotta-experiments](https://github.com/aimrdy/dotta-experiments/tree/723a16424dc9f146b3f53aeacc255a2e074b400f/skills/dotta-experiments)를 기준으로 한다.

| 확인한 경로 | 관찰한 방법 | 한이솔에 적용한 부분 |
| --- | --- | --- |
| `SKILL.md`, `references/engine.md` | 가까이에서 여러 각도로 회전하며 부분별 재질과 윤곽을 확인한다. | 눈가·턱선·묶은 머리에 맞춘 카메라 중심을 추가했다. 휴대폰에서는 가로폭을 기준으로 시야각을 조정한다. |
| `references/motion.md`, `assets/starter/src/flat/katana/index.js` | 하나의 움직이는 중심선을 따라 길이와 굵기가 다른 실들을 배치한다. | 기존 머리 물리의 70개 가이드를 사용한다. 재킷과의 충돌 보정 및 머리뼈 움직임을 공유한다. |
| `assets/starter/src/flat/katana/model.js` | 재질별로 도형을 합치고 정점 속성으로 세부 부위와 굽힘 정도를 구분한다. | 새 가닥을 하나의 스키닝 메시로 합쳤다. 정점마다 굵기·색조·투명도를 전달한다. |
| `assets/starter/src/flat/katana/look.js`, `references/engine.md` | 거리장에 `fwidth`를 적용해 작은 선의 끊김을 줄인다. | 실제 모발이 화면의 한 픽셀 안에서 차지하는 비율로 투명도를 정한다. 눈물막에서는 눈꺼풀 곡선과의 거리 변화율로 반사광을 필터링한다. |
| `scripts/motion.mjs`, `scripts/finish.mjs` | 프레임 처리 시간과 화면 속 이동량을 분리해서 검사하고 결과물을 갱신한다. | 16개 고정 시점의 끝점 이동과 뿌리 고정을 검사한다. 전후 이미지는 1.22와 1.23에서 같은 카메라와 같은 시간으로 렌더링했다. 영상은 0.05초 단위로 확인할 수 있다. |

기존 게임은 WebGL 2용 재질, 그림자와 후처리를 사용한다. 이 버전에서도 같은 그래픽 경로를 유지했다. 원작의 계단식 색상, 픽셀 격자, 외곽선은 인물 피부의 미세한 곡면을 가리므로 사용하지 않았다. 참고 저장소의 코드·모델·텍스처·소리와 실행 파일을 가져오지 않았다. 인물은 기존 사용자 제공 모델에서 파생했다.

## 모발과 눈꺼풀

[han-filaments.ts](../src/view/han-filaments.ts)는 인덱스 순서가 바뀐 GLB에서도 각 가이드의 두 가장자리를 UV로 짝짓는다. 앞 구간의 가로축을 다음 접선에 수직인 평면으로 투영해서 머릿결이 진행 방향을 따라 이어지게 한다. 시작점과 끝점 좌표에서 난수 시드를 정하므로 카메라를 바꾸거나 다시 열어도 모양이 달라지지 않는다.

- 뿌리에서 이어지는 234가닥과 묶은 머리 아래에서 갈라지는 84가닥을 추가했다. 각 가닥은 길이·굵기·퍼지는 각도가 달라진다. 개별 모발마다 독립적인 물리 계산을 하지는 않는다.
- 한 명당 18,410개 정점과 17,774개 삼각형이 늘어난다. 가까운 거리에서 추가 렌더링 호출은 1회다. 화면에서 가늘어질수록 반사광과 불투명도를 줄이고, 멀리서는 그리기 범위를 0으로 설정한다. 모발의 그림자는 기존 묶음에서 계산한다.
- [eye-field.ts](../src/view/eye-field.ts)의 위·아래 경계는 [Blender 제작 치수](../tools/actors/han_eyes.py)와 움직이는 눈꺼풀의 뼈를 따른다. 눈을 감으면 위아래 틈과 함께 반사광도 사라진다. 눈물의 유체 운동은 시뮬레이션하지 않는다.

달리기 장면에서는 머리가 옆으로 흔들리자 어깨에 어두운 얼룩이 드러났다. 원본에 머리색이 옷까지 투영되어 있었고, 어두운 색을 모발로 분류하던 처리도 이 부분을 강조했다. [complexion.ts](../src/view/complexion.ts)는 묶은 머리의 두 뼈가 미치는 영향을 정점에서 계산한다. 목 아래 재킷에서 영향이 작은 부분의 색을 천의 색으로 보정한 다음 머리카락 재질을 적용한다. 원본이 연결된 목깃과 머리 뿌리까지 분리한 것은 아니다.

## 말할 때 드러난 턱 아래의 접힘

1.22 모델에서 `FaceJaw`의 영향이 턱 밑에서 급격하게 떨어졌다. 입을 크게 벌리고 아래쪽에서 촬영하자 짧고 밝은 선이 생겼다. [han-form.ts](../src/view/han-form.ts)는 정점 깊이에 따라 턱·목·머리뼈의 영향을 다시 분배한다. 입술과 미소를 제어하는 뼈의 가중치는 유지한다. 귓불은 [han-ear.ts](../src/view/han-ear.ts)의 단면 일부를 뒷면에 배정해 매끈하게 감쌌다.

| 같은 910개 삼각형의 표면 방향 검사 | 1.22 | 1.23 |
| --- | ---: | ---: |
| 턱을 절반 열었을 때 방향이 뒤집힌 삼각형 | 0 | 0 |
| 턱을 최대로 열었을 때 방향이 뒤집힌 삼각형 | 4 | 0 |

판정은 각 삼각형의 초기 법선과 변형 후 법선의 내적이 0 이하인 경우다. 회전은 `FaceJaw`의 로컬 X축에서 최대 −0.103 rad까지 적용했다. 이전 버전은 [86c20e2](https://github.com/shko241125/teheran-story/commit/86c20e28cd24e98fe42db31219204464775f7eae)다.

## 재현과 한계

```sh
npm ci
node --import tsx --test tests/han-fibres.test.ts tests/han-ear.test.ts tests/studio.test.ts
npm test
npm run test:hair
node --import tsx tools/bench-filaments.mjs
npm run test:story
npm run build
npm run check:release
```

[검사 코드](../tests/han-fibres.test.ts)는 60 Hz의 머리 회전 중 가닥의 화면상 위치, 정지 상태로 돌아올 때의 잔류 변형, 발화 단계별 삼각형 방향을 검사한다. [옷과의 충돌 검사](../tools/check-hair.mjs)는 머리의 본체, 기존 묶음과 새 가닥의 중심을 각각 실제 재킷 삼각형에 투영한다. 검사 대상은 샘플링한 자세이며 픽셀 단위로 확장하는 모발의 폭까지 검사하지 않는다.

[CPU 측정](../tools/bench-filaments.mjs)은 160회 준비 운동 후 가닥 갱신을 끄고 켜는 순서를 교대하며 각 조건에서 90회씩 12세트를 실행한다. 첫 실행의 세트별 중앙값은 기존 묶음만 갱신했을 때 0.75 ms, 세부 모발까지 갱신했을 때 1.30 ms였다. 프로세스 CPU 시간이며 GPU 업로드, 그리기와 화면 출력을 포함하지 않는다. 같은 장비에서도 부하에 따라 달라진다.

영상은 게임의 WebGL 2 렌더러를 ANGLE과 SwiftShader에서 실행해 고정 시간 간격으로 촬영한 704 × 396 무음 영상이다. 20 fps는 인코딩 속도다. 실제 기기의 FPS, 발열과 배터리 소모는 측정하지 않았다. 아주 가까운 거리에서는 원본의 뭉친 머리 중심부와 귀 뒤의 모발 경계가 남아 있다.
