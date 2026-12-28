# 1.24 · 걸음과 머릿결

[머리카락을 가까이에서 보기](https://teheran-ro-blackout.steepcomet7.chatgpt.site/?episode=han-hair) · [같은 자세로 비교하기](https://teheran-ro-blackout.steepcomet7.chatgpt.site/updates.html#groom) · [삼성역 도보](https://teheran-ro-blackout.steepcomet7.chatgpt.site/?episode=han-walk) · [운전석](https://teheran-ro-blackout.steepcomet7.chatgpt.site/?episode=han-drive) · [조수석](https://teheran-ro-blackout.steepcomet7.chatgpt.site/?episode=han-driver)

첫 링크에서는 이솔의 뒤쪽에서 시작한다. 화면을 끌어 옆으로 돌린 뒤 걷기, 달리기, 대기를 순서대로 누르면 머리끈에 가까운 부분과 끝의 시차가 보인다. 동작 줄이기를 켜 두면 정지 자세에서 시작한다. 이 화면은 기존 미리보기 저장 칸을 사용한다.

## 중심부를 분리한 과정

원본의 묶은 머리가 재킷과 연결돼 있었다. 달릴 때 어깨에 삼각형 조각이 따라 올라오는 이유였다. 1.23의 가는 모발은 이 덩어리 표면을 따라 움직였다.

1. **경계 찾기** — 모델 좌표를 mm로 환산해 10 mm 높이마다 뒤에서 광선을 보냈다. UV 경계에서 갈라진 위치를 0.01 mm 단위로 모으고 변을 공유하는 삼각형을 연결했다. 머리 안쪽과 옷 안쪽의 확실한 표본을 고정한 뒤 짧은 경계를 찾는 [SciPy maximum_flow](https://docs.scipy.org/doc/scipy/reference/generated/scipy.sparse.csgraph.maximum_flow.html)를 사용했다.
2. **옷 수선** — 첫 절단은 2,687면이었다. 색상, 법선, 삼각형 앞뒷면을 따로 그려 보니 안쪽 천이 겉으로 나와 있었다. 접힌 안감까지 2,804면을 제외하고 경계 세 곳을 78면으로 닫았다. [선택한 면과 봉합선](../src/view/han-yoke.ts)을 빌드할 때 적용한다. 몸통은 53,396면에서 50,670면으로 바뀌었다. 원본 GLB와 애니메이션은 유지한다.
3. **목깃과 귓바퀴** — 목깃의 가중치를 Chest, Neck, Head로 옮기고 새 경계에는 바인드 자세의 위치로 천과 가장자리를 그렸다. [귀](../src/view/han-ear.ts) 뒤를 다섯 줄의 고리로 감싸고, [귓불과 머리 경계](../src/view/han-lobe.ts)는 머리와 귀에 같은 좌표를 투영했다.
4. **새 모발** — 기존 긴 리본 38개를 제외했다. [모발 묶음](../src/view/han-groom.ts)은 24개다. 묶음마다 21개 단면을 9각 타원으로 이어 하나의 불투명 메시로 그린다. 단면의 축을 다음 접선에 투영해 급한 방향 변화에서도 결이 뒤집히지 않게 했다. 별도 투명 메시 한 번에 384가닥을 그리며, 앞머리와 관자놀이에는 기존 짧은 묶음 32개와 잔머리 82가닥이 남는다.

원본이 바뀌면 [표면 보정](../src/view/han-form.ts) 직후의 면 순서와 경계를 새로 확인해야 한다. [테스트](../tests/han-groom.test.ts)는 UV 섬 양쪽에서 같은 위치의 변이 반대 방향으로 닫히는지도 확인한다.

## 움직임과 제약

[물리 계산](../src/view/han-guide.ts)은 묶음마다 11개 점을 둔다. 머리끈에 붙은 점은 Head를 따르고 나머지는 Chest 좌표계에서 이전 이동량과 뿌리 가속도로 다음 위치를 예측한다. 한 계산 간격은 최대 1/120초다. 매 단계에 길이, 휘어짐, 옷 표면과의 간격을 네 번 보정한다. 달릴 때 머리가 아래로 움직이면 머리끝이 지그재그로 꺾이던 첫 구현을 보고 이웃한 세 점의 곡률을 복원했다.

가는 모발마다 끝의 변위와 속도, 복원력, 감쇠가 있다. 움직이지 않으면 잦아든다. 운전 중에는 차의 등속 이동을 분리한다. 멀리서 한 픽셀보다 훨씬 가늘어지는 모발은 스프링 상태만 유지하고 정점 갱신을 생략한다. 두꺼운 묶음과 머리끈은 계속 그린다.

## 읽고 적용한 자료

아래 링크는 검토한 버전으로 고정했다. 각 저장소의 라이선스는 MIT다. 기법을 참고해 프로젝트에 맞게 직접 구현했다. 별도 런타임, 외부 모발 모델, 원본 셰이더나 에이전트 스크립트는 가져오지 않았다.

| 참고 프로젝트 | 적용하거나 검토한 부분 |
| --- | --- |
| [TressFX](https://github.com/GPUOpen-Effects/TressFX/blob/ba0bdacdfb964e38522fda812bf23169bc5fa603/src/Shaders/TressFXSimulation.hlsl) | 중심 가이드와 이를 따라가는 가닥, 끝에서 넓어지는 간격 |
| [frostbitten-hair-webgpu](https://github.com/Scthe/frostbitten-hair-webgpu/blob/4478dd129525ff7db92978178b55f760716cbd72/src/passes/simulation/shaderImpl/constraints.wgsl.ts) | 이전 위치를 쓰는 Verlet 적분과 국소 곡률 보정. WebGL2 기기에서도 동작하도록 CPU에서 계산 |
| [three-vrm](https://github.com/pixiv/three-vrm/blob/d381848d37a6342b9e4b0c1dc94a91e0d0b95648/packages/three-vrm-springbone/src/VRMSpringBoneJoint.ts) | 움직이는 기준 좌표계와 충돌 후 길이 재보정. 목깃은 실제 재킷 단면으로 근사 |
| [PositionBasedDynamics](https://github.com/InteractiveComputerGraphics/PositionBasedDynamics/blob/f8bf0670f95d94cd3231fedc3777c193dc369e02/PositionBasedDynamics/XPBD.cpp) | 길이와 휨을 분리했다. 현재 방식은 PBD로, 누적 승수를 쓰는 XPBD는 비교 대상으로 남겼다 |
| [Three.js r188](https://github.com/mrdoob/three.js/blob/ef8cc6431ec0caea30aa9326dcf5d55d83f77391/src/extras/core/Curve.js#L338) | 곡선을 따라 단면 축을 전달하고 정점 배열을 재사용 |
| [threejs-hair-shader](https://github.com/creategamecharacters/threejs-hair-shader/blob/f0d6cf0d4d309c55b9c5d11370e0a04d04ad05d3/src/hair-shader.js#L535) | 불투명 중심과 반투명 잔머리 분리, 접선에 따른 광택과 색 변화 |
| [MeshLine](https://github.com/pmndrs/meshline/blob/4df8778398e086628076267c67552c079d39be85/src/MeshLineMaterial.ts#L32) | 화면 투영 폭과 거리를 고려해 가닥 끝을 가늘게 표시 |
| [threejs-skills](https://github.com/CloudAI-X/threejs-skills/tree/9dd1234d3a3bbc23be6d0d46bce63c2962b940c6/skills) | geometry, performance 항목의 버퍼 배치와 렌더 호출 수 점검 |
| [shader-skills](https://github.com/gokayfem/shader-skills/blob/6b5b79a60355a65126fede68501b22306bfc43be/skills/shader-art-coding/SKILL.md) | 움직이는 경계와 방향 전환을 연속 프레임으로 확인 |
| [blender-skills](https://github.com/arjun988/blender-skills/blob/a681018a9acf664e9e0d3a23f4581aa7e774fae0/.claude/skills/character-artist/SKILL.md) | 인물 외곽선과 관절 주변의 면 흐름을 여러 각도에서 점검 |
| [dotta-experiments](https://github.com/aimrdy/dotta-experiments/blob/723a16424dc9f146b3f53aeacc255a2e074b400f/skills/dotta-experiments/SKILL.md) | 같은 자세와 시점에서 두 결과를 비교하고 영상에서 한 장씩 이동 |

기존 도구 중 Three.js, meshoptimizer, glTF Transform을 그대로 활용했다. 생성형 3D 도구는 기존 인물의 표정, 관절과 저장 호환성을 유지하는 국소 수정에 적합한지 검토했다. 외부 서비스에 모델을 전송하지 않았다.

## 재현 및 한계

```sh
npm test
npm run test:hair
npm run test:story
node --import tsx tools/bench-filaments.mjs
npm run build
npm run check:release
```

[충돌 검사](../tools/check-hair.mjs)는 애니메이션 9개에 일반 자세와 고개를 크게 돌린 자세 55개씩을 적용한다. 매 자세에서 모발 단면의 정점 5,040개, 가닥 중심 8,064개, 단면 사이 중점 4,800개를 재킷과 목깃 삼각형 2,873개에 투영한다. 초기에는 달리며 고개를 돌리는 순간 중점 한 곳이 0.07 mm 안쪽으로 들어갔다. 목깃 여유를 조정해 최종 표본 990자세에서 관통을 발견하지 못했다.

가닥은 길이 전체를 개별 탄성 막대로 풀지 않는다. 가이드가 큰 움직임을 만들고 각 가닥은 끝의 추가 움직임을 계산한다. 가닥 사이의 마찰과 자기 충돌, 좌석 쿠션과의 접촉은 계산하지 않는다. 귀 바로 뒤의 짧은 솜털은 피부에 고정한 셰이더 표현이다. 영상은 게임 엔진의 스튜디오 장면을 20 fps로 캡처해 인코딩했다. 재생 속도는 기기의 렌더링 성능을 나타내지 않는다.

[교대 측정](../tools/bench-filaments.mjs)은 같은 고개 회전으로 각 조건을 160회 예열한 뒤 90프레임씩 12회 측정했다. 이 작업 환경에서 프로세스 CPU 시간의 세트별 중앙값은 1.23 원본 1.78 ms, 새 모델 근접 4.96 ms, 8 m 거리 2.03 ms였다. 테스트와 소프트웨어 렌더링이 함께 실행된 수치다. GPU 업로드와 그리기는 제외했다. 실제 휴대전화 성능은 별도로 측정해야 한다.

키보드와 390 × 844 터치 입력은 ANGLE과 SwiftShader에서 게임을 실행해 확인했다. 도보, 승차, 가속과 운전석 전환을 양쪽에서 확인하고 키보드로 조향, 제동, 하차를 더 확인했다. 기존 미리보기 저장 키를 유지했다. 스토리는 차량 3종과 우회 여부를 조합한 여섯 경로에서 모두 10단계 엔딩에 도달했다.
