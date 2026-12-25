# 테헤란로 블랙아웃 인물 표정

한이솔의 작업복·사복과 민서 모델은 턱, 윗입술, 좌우 입꼬리, 두 눈썹, 아래 눈꺼풀, 시선에 관절 8개를 사용한다. 모두 `Head`에 붙어 있어 걷거나 앉은 상태에서도 표정이 얼굴을 따라간다. 기존 `Blink`는 윗눈꺼풀을 닫는다.

## 표정 조절

`src/view/expression.ts`의 `createExpression(root)`를 복제된 스켈레톤마다 한 번 호출한다. 매 프레임 기존 `AnimationMixer.update` 이후, 월드 행렬을 계산하기 전에 표정을 적용한다. `src/view/dialogue.ts`가 이야기 진행과 대사의 시간에 맞춰 값을 공급한다.

```ts
const face = createExpression(actor.skin)
face.update(dtSeconds, { smile: .45, speech: .8, lookX: -.3 }, sceneSeconds)
```

| 입력 | 범위 | 움직임 |
| --- | --- | --- |
| `smile` | 0~1 | 양 입꼬리가 서로 조금 다른 높이로 올라가고 아래 눈꺼풀이 따라온다. |
| `speech` | 0~1 | 아래턱이 최대 5.9° 회전하고 윗입술과 입꼬리가 열리는 정도를 조절한다. |
| `brow` | −1~1 | 음수는 찡그림, 양수는 눈썹 올리기다. |
| `lookX`, `lookY` | −1~1 | 양수는 인물 기준 오른쪽과 위쪽이다. 홍채 중심의 이동량은 수평 1.36mm, 수직 0.63mm 이내다. |
| `squint` | 0~1 | 아래 눈꺼풀과 속눈썹을 함께 최대 1.45mm 올린다. |

생략한 항목은 지수 보간으로 중립 상태에 돌아간다. `reset()`은 기본 자세로 즉시 복원한다. 세 번째 인수는 초 단위 발화 시계다. 생략하면 경과 시간을 누적한다. 대사 강도와 시각으로 입을 벌리고 닫는 간격을 만들며, 음성에서 음소를 분석하는 기능은 없다. 관절이 없는 구형 모델에서는 `enabled`가 거짓이고 호출해도 모델이 바뀌지 않는다.

## 모델 제작

`tools/actors/actor_expression.py`는 입술 중앙을 따라 위아래 꼭짓점을 분리하고 입꼬리에서 다시 잇는다. 입술 뒤쪽에 치아 가장자리와 입 안쪽을 표현하는 세 줄의 면을 넣었다. 턱과 입술의 가중치를 공유해 발화할 때만 드러난다. `actor_portrait.py`는 눈 양끝을 고정하고 중심부의 홍채와 눈꺼풀에 가중치를 부여한다. 각 꼭짓점의 관절 영향은 네 개 이하이며 기존 재질과 텍스처를 공유한다. 게임에서는 Three.js의 GPU 스키닝을 그대로 사용한다.

기존 동작을 내보내는 테이블에서 표정 관절을 분리했다. 수정 전후 GLB의 기존 관절 역바인드 행렬, 26개 클립의 시간·보간·키 값 58,452개를 대조해 일치를 확인했다.

| 배포 모델 | 삼각형 | 관절 | 스킨을 가진 렌더링 단위 | Meshopt 압축 크기 |
| --- | ---: | ---: | ---: | ---: |
| `isol.glb` | 44,896 | 36 | 10 | 1,348,140 B |
| `isol-day.glb` | 42,826 | 38 | 9 | 1,385,224 B |
| `minseo.glb` | 42,233 | 35 | 10 | 1,205,656 B |

세 모델 모두 132삼각형과 약 11KB가 늘었다. 드로우콜 수는 그대로다. 표의 렌더링 단위는 각 모델의 전체 프리미티브 수로, 실제 프레임에서는 가려진 소품과 그림자 패스에 따라 달라진다.

## 검증과 재현

프로젝트 루트에서 다음 명령을 실행한다. 원본 파일은 배포 디렉터리와 분리된 작업 폴더에 생성한다.

```sh
for id in isol isol-day minseo
do
  blender -b --factory-startup --python-exit-code 1 -P tools/actors/make_actors.py -- --actor "$id" --out /tmp/teheran-actors --save --export
done
python3 tools/actors/check_actors.py /tmp/teheran-actors/isol.glb
node tools/actors/pack-cast.mjs /tmp/teheran-actors /tmp/teheran-packed isol,isol-day,minseo
node tools/check-cups.mjs /tmp/teheran-packed
EXPRESSION_STATS=1 node --import tsx tests/expression.test.ts
```

마지막 명령은 프로젝트의 `public/models`를 읽는다. 실제 스키닝된 꼭짓점의 이동 방향과 거리, 복제본 간 독립성, 15Hz와 120Hz의 보간 결과, 기존 눈 깜박임, 초기화, 구형 모델 호환성을 검사한다. 커피 잔을 전달하는 동안 양쪽 모델의 중심 오차 최댓값은 약 0.0003mm였다.

Node.js 24.22.3에서 세 모델을 함께 2,000프레임 예열한 뒤 2,000프레임씩 9회 측정했다. 프레임당 CPU 시간의 중앙값은 표정 제어만 0.00179ms, 전체 모델의 월드 행렬과 스켈레톤 행렬 갱신까지 0.01877ms였다. 이 수치에는 동작 믹서, 화면 렌더링, GPU 처리, 모바일 기기 측정은 포함되지 않는다.
