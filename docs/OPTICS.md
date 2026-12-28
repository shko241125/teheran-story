# 1.21 · 눈에 맺힌 오후

[홍채 연구실](https://teheran-ro-blackout.steepcomet7.chatgpt.site/iris.html) · [화면 비교와 영상](https://teheran-ro-blackout.steepcomet7.chatgpt.site/updates.html#optics) · [한이솔](https://teheran-ro-blackout.steepcomet7.chatgpt.site/?episode=han-face) · [조수석](https://teheran-ro-blackout.steepcomet7.chatgpt.site/?episode=han-driver)

## 먼저 볼 곳

홍채 연구실에서 **정면**을 누르고 **광선 보기**를 켠다. 화면을 좌우로 드래그하면 주황색 선이 각막 표면에서 꺾여 민트색 선으로 이어진다. 동공 지름을 바꾸면 아래 단면의 가운데 틈과 위의 검은 원이 함께 달라진다. 손가락을 떼면 마지막 각도에서 멈춘다. 키보드로는 Tab으로 각 항목을 고른 뒤 화살표로 조절한다.

연구실은 게임의 홍채 계산을 그대로 실행하되 눈꺼풀을 가리고 더 밝게 표시한다. 관찰용 단면은 평행 광선 다섯 개를 수평면에 투영한다. 반사광 위치는 창문이 비치는 지점에만 영향을 준다. 운전석 각도는 차 안에서의 동공 크기를 적용한 관찰 예시다. 실제 차 안의 조명과 자세는 조수석 화면에서 확인한다.

## 무엇을 참고했나

Andrew DiZenzo의 [Anime Pilot](https://github.com/andrewtdiz/anime-pilot/tree/acd77b1dc71295ae664a1c0c40779b85bf34cda2)은 Clay Engine에서 TypeScript로 인물을 만들고 얼굴의 일부를 셰이더로 그린다. 공개된 [MIT License](https://github.com/andrewtdiz/anime-pilot/blob/acd77b1dc71295ae664a1c0c40779b85bf34cda2/LICENSE)를 확인했다. 인물, 측정값, 이미지와 소스 코드는 가져오지 않았다. 아래 링크는 검토한 버전에 고정했다.

| 살펴본 자료 | 한이솔에 적용한 원리 |
| --- | --- |
| [anime-character-in-code](https://github.com/andrewtdiz/anime-pilot/blob/acd77b1dc71295ae664a1c0c40779b85bf34cda2/.claude/skills/anime-character-in-code/SKILL.md)와 [측정·반복](https://github.com/andrewtdiz/anime-pilot/blob/acd77b1dc71295ae664a1c0c40779b85bf34cda2/.claude/skills/anime-character-in-code/references/iterate.md) | 제공된 한이솔의 안와와 귓바퀴 단면을 측정했다. 1.20과 1.21의 카메라, 애니메이션 시각과 조명을 맞춘 뒤 확대해 비교했다. |
| [얼굴](https://github.com/andrewtdiz/anime-pilot/blob/acd77b1dc71295ae664a1c0c40779b85bf34cda2/src/player/face.ts) | 눈 중심을 기준으로 밀리미터 좌표를 잡고 곡선까지의 거리를 색으로 바꾼다. 시선은 안구를 따라가고 눈물선은 눈꺼풀을 따라가도록 두 좌표계를 분리했다. |
| [표면과 조명](https://github.com/andrewtdiz/anime-pilot/blob/acd77b1dc71295ae664a1c0c40779b85bf34cda2/.claude/skills/anime-character-in-code/references/shading.md) | 머리카락의 결을 따라 반사광을 두 겹으로 나눴다. 옷은 재단선에서 떨어진 거리로 높이를 계산한다. 작은 무늬가 화면 한 픽셀에 들어가면 점차 약해진다. |

## 게임의 모델과 셰이더

기준 모델은 기존 `public/models/isol-han.glb`다. 몸, 얼굴의 바탕, 옷의 실루엣, 뼈대와 동작은 이 파일에서 온다. 새 안구와 귀는 게임이 실행될 때 만들어진다. 모델 파일만 별도로 열면 이전 눈과 귀가 보인다.

- [globe.ts](../src/view/globe.ts)와 [han-eyes.ts](../src/view/han-eyes.ts)에서 양쪽 안구를 40개 방위와 18개 위선으로 만들고 양 끝은 각각 한 정점으로 닫았다. 눈꺼풀 주변의 곡률이 잘 드러나도록 앞쪽에 위선을 촘촘히 놓았다. 정점 셰이더가 눈마다 중심을 고정하고 시선을 회전시키며 각막 중심을 최대 0.21 mm 들어 올린다.
- [eye-field.ts](../src/view/eye-field.ts)의 `hanTrace`는 각막을 반지름 8.35 mm의 광학 곡면으로 근사한다. 시선에서 표면으로 향하는 광선을 [GLSL refract](https://registry.khronos.org/OpenGL-Refpages/es3.0/html/refract.xhtml)에 넣고 한 번 꺾인 광선과 홍채 평면의 교점을 구한다. 홍채의 섬유, 주름, 동공과 테두리는 이 교점을 기준으로 그린다. 반사광은 표면에서 계산한다. 인체 계측이나 의료용 광학 모형에 쓰는 값은 아니다.
- 차에 앉으면 동공 지름이 4.78 mm에서 5.66 mm로 바뀐다. 현재는 운전 자세에 연결된 연출이다. 도시 전체의 조도를 실시간으로 측정하거나 명암 적응 시간을 계산하지 않는다.
- [han-ear.ts](../src/view/han-ear.ts)는 좌우가 다른 18개 단면을 보간해 귓바퀴와 안쪽 주름, 귀 앞의 돌출부를 만든다. 원래 귀 표면을 감싸고 머리뼈를 따라가며 피부의 미세 요철 데이터를 공유한다.
- [han-strands.ts](../src/view/han-strands.ts)와 [han-fabric.ts](../src/view/han-fabric.ts)는 자세 변형 전 좌표로 가르마와 묶은 머리의 결, 어깨와 등판의 절개선, 지퍼와 고리를 그린다. [fwidth](https://registry.khronos.org/OpenGL-Refpages/es3.0/html/fwidth.xhtml)와 화면 미분으로 픽셀에 들어가는 거리와 기울기를 구한다. 머리의 움직임과 어깨 접촉은 기존 물리 계산이 담당한다.
- [macro.ts](../src/view/macro.ts)는 별도의 WebGL 2 화면에서 같은 광선 계산을 실행한다. 도시, Three.js, 모델, 홍채 텍스처를 요청하지 않는다. 화면 크기나 입력이 바뀔 때만 다시 그린다.

## 검증과 비용

양쪽 눈은 한 번에 그린다. 안구가 1,920개에서 2,880개 삼각형으로 늘었다. 귀 양쪽은 2,952개 삼각형에 그리기 호출 한 번이 추가된다. 인물 한 명의 기본 삼각형 수는 57,516개에서 61,428개로 늘었다. 기존 모델과 피부 질감 파일은 그대로다. 이 숫자는 실제 기기의 초당 프레임 측정값이 아니다.

```sh
npm ci
npm test
npm run test:hair
npm run test:story
npm run build
npm run check:release
```

[안구 검사](../tests/han-eye.test.ts)는 양쪽을 연결하는 삼각형이나 열린 경계가 없는지 확인하고 정면에서 눈을 향해 광선을 쏜다. 눈을 뜨고 감았을 때 처음 만나는 물체가 각각 안구와 눈꺼풀인지 검사한다. [귀 검사](../tests/han-ear.test.ts)는 좌우에서 원래 귀가 드러나는지, 머리뼈와 함께 움직이는지, 거리의 조명 코드가 합쳐지는지 확인한다.

렌더링 검증은 ANGLE과 SwiftShader의 WebGL 2 환경에서 진행했다. 게임의 실제 입력 처리와 시뮬레이션을 실행하고 키보드와 세로 터치를 모의했다. 1.20 기준 커밋은 [702693e](https://github.com/shko241125/teheran-story/commit/702693e5e27d46d4a05e88b9a30394cfd50fa69a)이다. 9초 영상은 게임 차고에서 카메라를 옮기며 800 × 450으로 한 장씩 촬영해 초당 20장으로 인코딩했다.

아주 가까운 후방 시점에서 귓불 뒤 원래 메시의 각이 조금 보인다. 정수리 확대에서는 일부 결의 반복, 소매 안쪽에서는 조명에 따라 밝은 경계가 보일 수 있다. 다음 실기 검증은 휴대폰에서 고개를 돌릴 때 머릿결의 깜빡임과 조명 변화에 따른 동공 전환에 집중한다.
