# 한이솔 · 네 장의 이미지를 이용한 Blender 피팅

[삼성역에서 걷기](https://teheran-ro-blackout.steepcomet7.chatgpt.site/?episode=fit-walk) · [운전석 옆에서 보기](https://teheran-ro-blackout.steepcomet7.chatgpt.site/?episode=fit-driver) · [얼굴 비교](https://teheran-ro-blackout.steepcomet7.chatgpt.site/?episode=fit-face)

이 버전은 한이솔을 위해 만든 정면·후면 전신, 정면 초상, 옆모습 이미지 네 장과 [기존 인체 모델](FORM.md)을 이용해 Blender에서 조형한 시험 모델이다. Meshy와 ChatAvatar에서 생성한 자산은 포함하지 않는다. 웹에서 조작할 수 있는 인물은 하나의 스켈레톤에 연결된 3D 메시다.

## 게임에서 확인하기

- **도보**에서 삼성역 보도를 따라 이동한다. PC는 W 또는 방향키, 터치는 왼쪽 원을 쓴다. 선율 GT 옆에서 F 또는 오른쪽 탑승 버튼을 누른다. 운전 중 C로 시점을 바꾸고, 멈춘 뒤 F로 내린다.
- **운전석 옆에서 보기**는 캐릭터의 얼굴과 움직임을 볼 수 있는 차고의 조수석 시점이다. 주행 중 운전석 1인칭 시점은 운전자가 보는 도로를 보여 준다.
- **얼굴 비교**에서 T 또는 모델 전환 버튼을 누르면 같은 각도에서 1.16 운동복 모델과 번갈아 볼 수 있다. 첫 전환 때만 기존 모델을 내려받는다.
- 세 링크는 별도 저장 슬롯 `isol-fitting`을 쓴다. 비교를 위해 링크를 다시 열면 같은 위치에서 시작하고 그래픽·조작 설정만 이어진다. 본편은 기존 모델과 저장 슬롯을 계속 사용한다.

## 조형과 한계

| 원본 | 반영한 내용 |
| --- | --- |
| `01_body/front.png`, `01_body/back.png` | 양쪽 팔과 배경을 제외하고 몸통 7개 높이에서 앞뒤 폭을 평균냈다. 두 이미지의 신장과 게임의 골격을 기준으로 재킷과 허리 폭을 조절했다. |
| `02_face/portrait.png` | 눈·코·입과 턱의 높이를 피부 UV에 맞추고 초상의 색을 섞었다. 눈동자, 눈꺼풀, 입 안은 독립적으로 움직인다. |
| `02_face/profile-check.png` | 옆모습 11개 높이의 윤곽을 읽어 코부터 턱까지 앞뒤 깊이를 제한적으로 보정했다. 이 사진도 피팅에 사용했으므로 독립 평가용 사진으로 쓸 수 없다. |

얼굴과 몸은 원래 애니메이션에 맞는 비율을 유지한다. 원근과 조명 차이가 있는 합성 이미지에서 얻은 근사치로 실제 인체의 3D 스캔 정밀도를 보장하지 않는다. 낮게 묶은 머리는 뒤통수에서 목덜미로 굽도록 만들었다. 묶음 내부의 부피와 바깥쪽 가닥을 분리하고, 셔츠와 허리띠가 교차하던 부분은 표면을 한 겹으로 정리했다.

Blender 파일의 `Reference plates` 컬렉션을 켜면 정투상에서 원본을 겹쳐 볼 수 있다. `Isol` 메시의 `Fitting.Head`와 `Fitting.Body`는 수정 영역을 선택하기 위한 vertex group이다. 전용 가이드와 원본 PNG는 게임에 내보내지 않는다. 게임용 GLB에는 피부, 머리, 의상 텍스처 3개와 38개 관절, 9개 동작이 있다. 48,043개 삼각형과 7개 primitive로 구성했다.

## 다시 만들기

Blender 4.3.2에서 확인했다. 게임 저장소 루트에서 의존성을 설치한 후, 별도로 전달한 이미지 묶음의 압축을 풀어 `01_body`와 `02_face`가 들어 있는 폴더를 첫 번째 인수로 준다. 공개 저장소에는 원본 네 장을 넣지 않았다. 같은 출력 폴더에서 다시 실행하면 기존 결과 파일을 덮어쓰므로 직접 수정한 Blender 파일은 따로 보관한다.

```bash
blender -b --factory-startup -t 2 --python-exit-code 1 \
  -P tools/actors/fit_isol.py -- /path/to/Isol-Image-to-3D /tmp/isol-fitting
python3 -B tools/actors/check_actors.py /tmp/isol-fitting/isol-fit.glb
node tools/actors/pack-cast.mjs /tmp/isol-fitting public/models isol-fit
npm test
npm run test:story
npm run build
npm run check:release
```

원본 GLB와 편집용 `.blend`는 출력 폴더에 저장된다. 배포용 파일만 `public/models/isol-fit.glb`에 넣는다. 원본 애니메이션의 관절과 동작 이름을 보존한 채 [EXT_meshopt_compression](https://github.com/KhronosGroup/glTF/tree/main/extensions/2.0/Vendor/EXT_meshopt_compression)으로 압축한다.

## 외부 모델로 교체할 때

[Meshy](https://docs.meshy.ai/en/api/v2/multi-image-to-3d) 전신과 [ChatAvatar](https://hyper3d.ai/workspace/chatavatar) 얼굴을 받으면 원본을 보관하고 편집 복사본에서 눈 중심, 턱 아래, 쇄골, 어깨, 발바닥을 맞춘다. 머리 중복을 제거하고 목의 경계와 법선, 피부색을 연결한 뒤 표정과 눈 깜박임을 기존 게임 컨트롤에 대응시켜야 한다. 공개 전에 게임 내 이용과 추출 가능한 GLB 원본의 재배포 권리를 각각 확인한다. [Hyper3D 이용 약관 제5조](https://hyper3d.ai/legal/terms)를 함께 확인한다.
