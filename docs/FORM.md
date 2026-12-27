# 한이솔의 새 얼굴과 체형 · 1.16.0

[같은 구도의 전후 비교](https://teheran-ro-blackout.steepcomet7.chatgpt.site/updates.html#record) · [운동복으로 달리기](https://teheran-ro-blackout.steepcomet7.chatgpt.site/?episode=rose) · [조수석에서 보기](https://teheran-ro-blackout.steepcomet7.chatgpt.site/?episode=driver) · [우리만의 신호](https://teheran-ro-blackout.steepcomet7.chatgpt.site/?episode=signal)

성인 복구 기사 한이솔의 얼굴부터 옷을 입은 전신까지 곡면을 새로 설계했다. 볼의 가장 높은 부분을 눈 아래로 옮기고, 턱 끝을 올려 옆에서 보이는 목과 턱 밑의 경계를 바꿨다. 앞머리는 눈썹 위에서 가볍게 갈라진다. 재킷의 어깨 경사, 소매와 허리선, 골반에서 무릎을 지나 발목까지 이어지는 선은 두 복장에 공통으로 적용했다.

## 자료를 고른 기준

- [Sketchfab 검색 API](https://sketchfab.com/developers/data-api/v3)에서 다운로드 가능한 항목을 대상으로 `kpop`, `Korean woman`, `idol female`, `k-pop dancer`, `Korean female scan`, `kpop girl`, `kpop idol`의 첫 결과 페이지를 조사했다. 중복을 빼면 59건이다. 여기에 검색어와 무관한 소품, 기존 작품의 등장인물도 섞여 있다. [Ace-Jane의 K-Pop Idol Hair](https://sketchfab.com/3d-models/none-1f6248e220ce4073ba227f3224e511b5)의 미리보기에서 앞머리가 나뉘는 모양을 살폈고 [Aaron.M..Sutton의 Korean Woman Base](https://sketchfab.com/3d-models/none-41972d9151b441dd907cfa492c4c43c6)의 모델 정보도 확인했다. 두 항목의 표기는 CC Attribution이다. 여기서 형상이나 이미지를 가져와 배포하지 않았다.
- [MakeHuman hm08](https://github.com/makehumancommunity/makehuman/tree/master/makehuman/data)에서 `base.obj`와 네 개의 체형 변형 파일을 받았다. 원본 머리말에 2020년 9월 [CC0](https://creativecommons.org/publicdomain/zero/1.0/) 공개가 명시되어 있다. Data Collection AB, Joel Palmius, Jonas Hauquier, Manuel Bastioni의 기여를 기록한다. 이 자료는 합성 인체다.
- [Google MediaPipe 표준 얼굴](https://github.com/google-ai-edge/mediapipe/blob/master/mediapipe/modules/face_geometry/data/canonical_face_model.obj)의 468개 점에서 눈, 광대, 턱, 코, 입 주변의 여섯 거리를 계산했다. [공식 좌표계 설명](https://github.com/google-ai-edge/mediapipe/blob/master/docs/solutions/face_mesh.md#canonical-face-model)에 따라 cm를 mm로 환산했다. [Apache 2.0](https://github.com/google-ai-edge/mediapipe/blob/master/LICENSE)이 적용된다.
- [Kwon 외, 2021, Annals of Dermatology, 표 1](https://pmc.ncbi.nlm.nih.gov/articles/PMC7875215/)에서 한국 성인 여성 20~39세 집단의 눈 가로 길이 26.26 ± 1.58 mm, 세로 길이 9.16 ± 1.18 mm, 동공 간 거리 61.28 ± 2.99 mm를 확인했다. 눈꺼풀과 시선의 기준을 정할 때 참고했다. 속눈썹과 눈꼬리까지 그리는 패치의 폭은 눈이 드러난 부분의 길이와 구별한다.

직업별로 검증된 아이돌 계측 자료는 확보하지 못했다. 가르마, 눈매, 턱의 곡률과 운동복의 비례는 이솔을 위한 디자인 선택이다. 특정인 사진이나 스캔을 모델에 입히지 않았다. 59건은 조사한 검색 결과 수이며 실제 계산에 사용한 3D 입력은 아래 여섯 파일이다.

## 3D 자료에서 게임 모델까지

1. `tools/actors/sample_form.py`에서 MakeHuman의 아시아계 성인 여성 변형을 적용하고, 세 가지 근육량과 체중 조합을 0.32, 0.47, 0.21로 섞었다. 이 수치는 조형용 혼합 가중치다. 옷과 뼈 등 보조 그룹을 제외하고 몸체의 높이를 1,710 mm 기준으로 정규화했다. 수평면과 메시의 모서리를 교차시켜 몸의 단면 35개와 얼굴 앞쪽의 반폭 13개를 구했다.
2. `tools/actors/form.json`에 원본 파일의 SHA-256과 치수를 기록했다. `han_form.py`에서 팔다리의 중심을 기존 조작용 관절에 맞추고, 단면 사이의 폭과 두께를 보간했다. 상체 윗부분과 팔은 움직일 때의 여유를 고려해 별도로 설계했다. 골반은 양쪽 다리의 안쪽 솔기를 열어 연결했다. 옷 주름과 두께가 붙은 최종 모델의 폭은 입력 단면과 다르다.
3. `han_portrait.py`에서 목 아래부터 정수리까지 하나의 표면을 만들었다. 턱 폭에는 표준 얼굴의 광대 대비 턱 비율과 MakeHuman의 앞쪽 단면을 함께 사용했다. 입술과 코 주변은 정점 간격을 줄였다. `complexion.py`에서 얼굴 색 지도를 새로 생성했다. 짧은 앞머리 26다발은 두피 곡면에서 출발하고, `src/view/hair.ts`가 걸음과 회전의 가속도에 맞춰 끝을 흔든다. 각 다발 안의 잔머리는 텍스처로 표현한다.
4. 몸과 얼굴을 새로 만들면서 기존 뼈대와 표정 제어점, 손과 신발, 소품, 긴 머리의 기본 구조, 저장 데이터와 모션 클립은 유지했다. 완성된 두 의상의 메시를 게임에서 교체한다. 별도의 인체 베이스를 런타임에 불러오지 않는다.

## 게임 파일에서 측정한 폭

기본 자세에서 수평 절단면과 삼각형이 만나는 지점의 좌우 간격이다. 단위는 mm다. 목과 얼굴에는 머리카락과 귀를 제외했고, 어깨와 허리, 골반, 무릎에는 운동복을 포함했다. 캐릭터를 비교하는 수치로 인체의 표준 치수와는 다르다.

| 단면 | 바닥에서 높이 | 1.15.0 | 1.16.0 |
|---|---:|---:|---:|
| 눈높이 | 1,583 | 144.0 | 135.5 |
| 광대 부근 | 1,567 | 140.1 | 132.7 |
| 아래턱 | 1,505 | 91.5 | 77.5 |
| 목 | 1,460 | 88.0 | 71.6 |
| 어깨 외곽 | 1,360 | 451.3 | 415.3 |
| 허리 | 1,110 | 271.8 | 232.3 |
| 골반 | 920 | 362.2 | 349.7 |
| 한쪽 무릎 | 500 | 120.5 | 103.2 |

## 재현 방법

저장소에 있는 `form.json`으로 곧바로 모델을 만들 수 있다. 측정부터 재현하려면 아래 원본들을 한 폴더에 놓는다. 별도 원본 묶음의 `references` 폴더도 같은 구성이다. 파일명은 그대로 유지한다.

- [3dobjs](https://github.com/makehumancommunity/makehuman/tree/master/makehuman/data/3dobjs)에서 `base.obj`
- [macrodetails](https://github.com/makehumancommunity/makehuman/tree/master/makehuman/data/targets/macrodetails)에서 `asian-female-young.target`, `universal-female-young-averagemuscle-averageweight.target`, `universal-female-young-averagemuscle-minweight.target`, `universal-female-young-maxmuscle-averageweight.target`
- [MediaPipe](https://github.com/google-ai-edge/mediapipe/blob/master/mediapipe/modules/face_geometry/data/canonical_face_model.obj)에서 `canonical_face_model.obj`

저장소 루트에서 Python과 NumPy, Blender 4.3.2, Node.js와 `npm ci`로 설치한 의존성을 사용한다. `--check`를 빼면 측정 파일을 다시 쓴다. 다음 명령의 첫 줄은 원본 자료가 있을 때만 실행한다.

```bash
python -B tools/actors/sample_form.py /path/to/references --check
mkdir -p /tmp/isol-export
for id in isol isol-day
do
  blender -b --factory-startup --python-exit-code 1 -P tools/actors/make_actors.py -- --actor "$id" --out /tmp/isol-export --save --export
done
python -B tools/actors/check_actors.py /tmp/isol-export/isol*.glb
node tools/actors/pack-cast.mjs /tmp/isol-export public/models isol,isol-day
node --import tsx --test tests/form.test.ts tests/expression.test.ts tests/hair.test.ts
```

## 표정과 움직임 검증

- 배포용 두 파일은 합쳐서 4,456,692바이트다. 1.15.0보다 99,628바이트 줄었다. 현장복은 삼각형 54,857개, 운동복은 52,025개다. 소품을 포함한 그리기 호출 수는 각각 10회와 9회로 유지했다.
- Blender 원본을 다시 열어 세 가지 텍스처와 현장복 9개, 운동복 11개 동작을 확인했다. 이전 버전의 관절 연결 행렬과 애니메이션 샘플 41,257개를 대조했다. 컵을 넘기는 8프레임 동안 두 손에 연결된 컵 중심의 최대 오차는 0.001 mm 미만이었다.
- 두 복장 모두 움직임을 계산하는 머리카락 다발은 137개다. 60 Hz에서 90프레임씩 재생한 결과, 달리는 동안 전체 다발에서 측정한 최대 변위는 21.1 mm였다. 눈썹 위 짧은 앞머리 구간의 최대 변위는 걸을 때 0.08 mm, 달릴 때 0.40 mm, 고개를 돌릴 때 0.09 mm였다. 뿌리 고정, 좌석 전환, 눈을 감을 때 홍채 가림도 검사했다.
- 제작 기록의 얼굴과 전신은 게임용 모델과 조명에 고정 카메라를 붙여 렌더링했다. 거리 장면은 ‘우리만의 신호’의 첫 입력 시점을 고정했다. 장비나 화면 크기에 따라 실제 구도와 부드러움은 다를 수 있다.
