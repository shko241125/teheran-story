# 한이솔 · 세 번의 교신

[인물 보기](https://teheran-ro-blackout.steepcomet7.chatgpt.site/?episode=isol) · [같은 시점에서 비교](https://teheran-ro-blackout.steepcomet7.chatgpt.site/updates.html)

한이솔은 정전이 일어난 테헤란로를 따라 이동하는 현장 복구 기사다. 출구 번호를 되묻고, 반복되는 시각을 알아채고, 기사에게 신호가 돌아왔다고 알린다. 3·2·1 순서로 선택하면 삼성역에서 역삼역까지 세 대사를 시간순으로 볼 수 있다. 대사는 자막으로 제공한다. 발음에 따른 입 벌림과 입술 오므림은 한글 음절과 구두점의 순서에 맞춰 계산한다. 동작 줄이기 설정에서는 입과 시선의 시간 변화가 멈춘다.

## 얼굴 형상

기준면을 밀리미터로 직접 설계했다. 눈꺼풀, 속눈썹, 각막, 입술과 눈썹은 움직이는 별도 표면으로 만들었다. 볼의 좌우 높이, 눈꼬리, 자연스러운 피부색 변화와 눈썹 한쪽의 옅은 흉터가 이솔의 특징이다. 관자놀이 앞의 세 갈래 잔머리는 색이 다른 가는 곡선을 따라 움직인다. 현장복에서만 머리 관절을 따라가는 마이크와 무전 이어셋이 보인다. 소매, 몸통과 장갑의 작은 곡면에 쓰던 일부 삼각형을 얼굴 옆면과 장비에 재배분했다.

| 항목 | 참고한 값 | 모델에 적용한 방식 |
| --- | --- | --- |
| 아래턱과 관자놀이의 반폭 비 | 0.7751 | 기존 턱 반폭 51.1과 관자놀이 반폭 72에 비율을 곱한 값의 중간인 53.5 mm |
| 눈 양끝을 잇는 3차원 거리 | 26.56 mm | 기존 가로 반폭 14.82와 참고 거리의 절반을 평균해 14.05 mm |
| 눈꺼풀 사이 높이 | 성인 계측 연구의 첫 집단 평균 약 9.2 mm | 깜박임 시 덮이는 범위를 확인하고 기존 최대 열림 8.88 mm 유지 |

정면 투영과 3차원 거리는 다르다. 위의 평균은 조형 기준이며 특정 인물의 복원이나 인구 평균을 재현한다는 뜻은 없다.

- [MediaPipe canonical face model](https://github.com/google-ai-edge/mediapipe/blob/master/mediapipe/modules/face_geometry/data/canonical_face_model.obj) · Google · [Apache 2.0](https://github.com/google-ai-edge/mediapipe/blob/master/LICENSE). 468개 기준점 중 172와 234의 가로 위치 비, 33과 133 사이의 공간 거리 등을 확인했다. 선택적으로 원본 OBJ를 내려받아 아래 도구에 전달하면 파일 해시와 계산 결과를 확인할 수 있다. 게임 빌드에 외부 OBJ가 필요하지 않다.
- [CNX Anatomy 2013의 안면근 도판](https://commons.wikimedia.org/wiki/File:1106_Front_Views_of_the_Muscles_of_Facial_Expressions_numbered.jpg) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). 눈둘레와 광대, 입꼬리의 위치 관계를 보았다.
- [한국 성인 여성의 3D 사진 계측 연구](https://pmc.ncbi.nlm.nih.gov/articles/PMC7875215/) · CC BY-NC 4.0. 발표된 측정치로 눈꺼풀 크기만 대조했다. 연구 사진과 표, 원시 데이터는 사용하거나 배포하지 않는다.

게임과 모델에는 외부 사진, 얼굴 스캔, 다른 게임의 자산, 영화 속 배우나 캐릭터의 외형을 가져오지 않았다. 표면의 단면, 머리카락, 장비, 질감과 뼈대는 프로젝트 코드로 생성한다.

## 검증

| 모델 | 삼각형 전 → 후 | 드로 콜 | 관절 수 | 유지한 애니메이션 키 샘플 수 |
| --- | --- | --- | --- | --- |
| 현장복 | 44,910 → 44,693 | 10 | 36 | 11,115 |
| 일상복 | 42,792 → 43,543 | 9 | 38 | 30,142 |

기존 GLB와 새 GLB에서 역바인드 행렬, 채널 이름, 보간 방식, 키의 시각과 값을 비교했다. 걷기와 달리기의 접지 검사는 60 Hz에서 두 신발 밑창의 프레임 간 미끄러짐을 검사한다. 현장복에서 접지한 정점의 프레임별 미끄러짐 중앙값은 걷기 최대 0.22 mm, 달리기 최대 0.19 mm였다.

```sh
# 선택 사항. 외부 참조 파일을 따로 준비한 경우에만 실행한다.
python tools/actors/measure_face.py canonical_face_model.obj

# 프로젝트 루트에서 Blender 4.3과 npm 의존성을 사용한다.
mkdir -p build/actors
for id in isol isol-day; do
  blender -b --factory-startup --python-exit-code 1 -P tools/actors/make_actors.py -- --actor "$id" --out "$PWD/build/actors" --save --export
done
python tools/actors/check_actors.py build/actors/isol.glb build/actors/isol-day.glb
node tools/actors/pack-cast.mjs build/actors public/models isol,isol-day
EXPRESSION_COVERAGE=1 node --import tsx tests/expression.test.ts
node tools/check-cups.mjs
npm test
```
