# 한이솔의 얼굴과 몸짓 · 1.15.0

이전 버전의 제작 기록이다. 새 얼굴과 전신은 [1.16.0 제작 기록](FORM.md)에 정리했다.

[게임 화면 비교](https://teheran-ro-blackout.steepcomet7.chatgpt.site/updates.html#record15) · [운동복과 현장복](https://teheran-ro-blackout.steepcomet7.chatgpt.site/?episode=rose) · [선율 GT 조수석](https://teheran-ro-blackout.steepcomet7.chatgpt.site/?episode=driver) · [우리만의 신호](https://teheran-ro-blackout.steepcomet7.chatgpt.site/?episode=signal)

## 창가와 거리의 표정

한이솔의 턱과 볼의 윤곽을 좁히고 눈썹, 눈매와 입술의 대비를 낮췄다. 이마와 콧등은 번들거림을 줄이고 볼에는 옅은 홍조를 남겼다. 차 안에서는 창에서 돌아오는 빛을 얼굴과 귀, 머리카락에 더한다. 밝기는 얼굴 방향과 턱 아래의 가림 정도에 따라 달라진다. 실제 피부의 두께와 차창의 투과율을 측정한 값은 아니다. 같은 모델을 프레임 안에서 여러 번 사용해도 운전석의 조명 값은 다른 인물에게 전달되지 않는다.

운전대를 돌리면 이솔의 눈이 먼저 움직이고 목과 머리가 뒤따른다. 직진 중에는 가끔 계기판을 내려다본다. 설정의 움직임 줄이기는 고개를 따라 돌리는 동작과 머리카락의 추가 흔들림을 멈춘다.

## 두 복장과 머리카락

글로 전달받은 외모와 의상 묘사를 바탕으로 긴 베이지 애시 브라운 머리, 반쯤 연 분홍색 집업과 흰색 상의, 차콜색 레깅스, 흰 양말과 운동화를 직접 만들었다. 아침 외전은 운동복을 사용하며, 본편과 운전석에서는 이솔의 현장복과 통신 장비를 유지했다. 차고에서 T로 복장을 바꿔도 보던 각도와 동작이 유지된다. 수리 동작에 해당하는 운동복 동작은 인사다.

- **형상**　안쪽 면이 가닥 사이의 틈을 덮는다. 그 위에 끝으로 갈수록 가늘어지는 긴 머리채 25개와 가는 가닥 29개를 겹쳤다. 귀 주변 머리와 이마 잔털은 별도로 만들었다. 표면의 세밀한 결은 2,048 × 192 이미지와 방향에 따른 반사광으로 표현했다.
- **움직임**　모델의 삼각형 연결 관계로 가닥을 나눈다. 머리 관절에 붙은 기준점의 가속과 속도에서 힘을 구해 각 가닥의 감쇠 스프링을 최대 1/120초 간격으로 계산한다. 뿌리는 고정하고 끝에 가까워질수록 휘어지는 양을 늘린다. 아주 가는 결까지 모두 시뮬레이션하지는 않는다.
- **탑승**　차 안에서는 차량에 대한 머리의 상대 운동만 사용한다. 가방이 사라지는 자세에서는 등 쪽으로 모으고 시트 방향으로의 움직임을 줄인다. 머리카락끼리 또는 옷과의 모든 충돌을 계산하지 않으므로 극단적인 자세에서 일부 가닥이 겹칠 수 있다. 일시 정지와 긴 프레임, 순간 이동에서는 이전 관성을 버린다.
- **렌더링**　[Three.js BufferGeometry](https://threejs.org/docs/pages/BufferGeometry.html)와 [BufferAttribute](https://threejs.org/docs/pages/BufferAttribute.html)를 사용했다. 원본 모델은 유지하고 인물별로 분리한 위치와 법선을 갱신한다. 화면과 그림자에 같은 변형을 사용한다.

## 검증

`npm test`의 `tests/hair.test.ts`는 같은 동작을 30, 60, 120 Hz로 계산한 뒤 흔들림과 수렴을 비교한다. 배포용 GLB에서 걷기와 달리기, 방향 전환, 뿌리 고정, 탑승 중 차체 이동과 정지를 확인한다. `tests/attention.test.ts`는 운전 자세의 눈 관절이 앞바퀴와 같은 방향으로 움직이는지 검사한다.

두 모델에서 각각 111개의 가이드가 생성됐다. 60 Hz로 각 90프레임을 재생했을 때, 추가 변형으로 생긴 정점의 최대 이동량은 걷기 8.4 mm, 달리기 21.2 mm, 좌우로 고개 돌리기 8.1 mm였다. 캐릭터의 이동 거리와 기존 골격 애니메이션은 이 수치에서 제외했다. 같은 프레임에서 가장 높은 정수리 정점은 움직이지 않았다. 설정과 재현 방법은 `HAIR_STATS=1 node --import tsx tests/hair.test.ts`로 확인할 수 있다.

이전 버전과 비교해 두 모델의 애니메이션 키 샘플 41,257개와 바인드 행렬이 일치했고 그리기 호출 수는 같았다. 두 GLB의 합계는 16,316바이트 줄었다.

| 한이솔 | 삼각형 수 | 그리기 호출 | 관절 수 | 배포 크기 |
|---|---:|---:|---:|---:|
| 현장복 | 54,876 | 10 | 36 | 2,279,176 B |
| 운동복 | 51,124 | 9 | 38 | 2,277,144 B |

## 1.14.0　소리를 따라가는 눈빛

[게임 화면과 표정 비교](https://teheran-ro-blackout.steepcomet7.chatgpt.site/updates.html#record14) · [시선 움직이기](https://teheran-ro-blackout.steepcomet7.chatgpt.site/?episode=isol) · [우리만의 신호](https://teheran-ro-blackout.steepcomet7.chatgpt.site/?episode=signal)

## 두 장면에서 달라진 점

**우리만의 신호**에서 이솔은 차례가 오면 녹음기를 보고 플레이어가 고른 소리 쪽으로 눈을 돌린다. 고개가 따라갈수록 눈동자는 중앙으로 돌아온다. 화면의 힌트가 켜지기 전에는 다음 정답을 쳐다보지 않는다. 답을 고르거나 민서에게 이야기할 때 이솔 쪽 카메라만 조금 더 가까워진다.

**표정 보기**에서 화면을 가볍게 누르거나 Shift와 방향키를 함께 누른다. 화면 중앙과 Home은 교신으로 복귀한다. 7 CSS 픽셀 미만의 손떨림은 허용하고, 드래그나 두 손가락 확대가 시작되면 시선 이동을 취소한다. 움직임 줄이기를 켜면 새 고개 동작을 멈춘다. 사용자가 선택한 눈동자 방향은 유지한다. 마지막 확대 구간에서는 촬영 거리를 59 cm 이상 유지하고 화각만 줄인다.

## 형상과 빛

- 기존 캐릭터 한이솔의 얼굴을 유지하면서 눈꼬리, 볼, 턱의 곡률과 입술 색을 조정했다. 얼굴과 목이 만나던 두 개의 표면을 쇄골에서 귀까지 이어지는 한 표면으로 교체했다. 아래턱 앞부분은 말할 때 턱 관절을 따르고 목 옆과 뒤는 목과 가슴의 영향을 더 받는다.
- 그림자 계산을 거친 광원마다 빛이 비스듬히 닿는 부위의 붉은 확산광과 귀 가장자리, 콧방울, 입술의 역광을 구분했다. 피부 두께는 부위별 근사값이다. 피부 속의 광자 경로를 추적하거나 실제 인물의 피부를 측정한 값은 아니다. 멀리 있는 얼굴에서는 픽셀당 면적에 맞춰 요철을 줄인다.
- 머리카락 결을 그린 이미지가 1,024 × 128에서 2,048 × 192로 커졌다. 이마의 가는 뿌리 126개, 정수리의 잔머리 42개, 이마 양옆의 머리채 세 갈래와 가는 끝부분은 별도 형상이다. 나머지 결은 표면 이미지와 방향별 반사광으로 표현한다.
- 모델과 표면 이미지는 직접 제작했다. 외부 인물 사진, 얼굴 스캔, 다른 게임의 소스와 리소스는 빌드에 포함하지 않았다. 눈과 목의 협응은 [심야선의 공개 연출 기록](https://github.com/shko241125/teheran-road/blob/9c35378a0fa49feb2dc1444d7c2c6f8a96ffdda8/docs/GAZE.md)을 참고했다. 이 프로젝트에서는 표정 관절과 별도로 목과 머리에 임계 감쇠를 적용하고, 매 프레임 애니메이션을 갱신하기 전에 추가 회전을 되돌린다.
- 빛의 확산은 [GPU Gems 16장](https://developer.nvidia.com/gpugems/gpugems/part-iii-materials/chapter-16-real-time-approximations-subsurface-scattering), 손가락별 입력은 [MDN의 setPointerCapture](https://developer.mozilla.org/en-US/docs/Web/API/Element/setPointerCapture)를 참고했다. 기존 얼굴 계측 자료는 아래에 정리했다.

| 모델 | 삼각형 수 1.13 → 1.14 | 그리기 호출 | 관절 | 배포 크기 |
| --- | ---: | ---: | ---: | ---: |
| 현장복 | 53,588 → 54,476 | 10 | 36 | 2,249,500 B |
| 일상복 | 53,962 → 54,850 | 9 | 38 | 2,323,136 B |

두 의상 모두 55,000개 미만의 삼각형으로 구성했다. 기존 관절 기준 행렬과 애니메이션 표본 41,257개를 이전 원본과 대조했다. `tests/attention.test.ts`는 의상별 18개 시선·발화 조합에서 목의 연결과 삼각형 방향을 점검한다. `tests/studio.test.ts`는 화면 비율 11종과 탭, 드래그, 확대, 취소를 검사한다. 추가로 `EXPRESSION_COVERAGE=1 node --import tsx tests/expression.test.ts`로 시선 양 끝에서 눈을 감을 때 홍채가 가려지는지 검사한다.

## 1.13.0의 교신과 피부

[표정 보기](https://teheran-ro-blackout.steepcomet7.chatgpt.site/?episode=isol) · [여섯 시점 전후 비교](https://teheran-ro-blackout.steepcomet7.chatgpt.site/updates.html#record13)

세 역의 교신을 재생하면 이솔이 상대를 확인하고 대답할 때 눈, 고개, 어깨가 움직인다. 대사는 한국어 자막으로 표시한다. 눈을 감는 순간과 입술의 움직임을 보려면 설정에서 동작 줄이기를 끈다.

## 조형과 재질

- 머리와 얼굴은 밀리미터 단위로 직접 설계했다. 입술의 붉은 부분은 중앙에서 위쪽 약 5.5 mm, 아래쪽 약 9 mm다. 입술산, 인중, 콧방울, 볼과 눈 밑의 곡면을 촘촘히 나누고 움직이는 눈꺼풀 바깥 가장자리의 표면 방향을 얼굴과 맞췄다.
- 홍채의 어두운 가장자리는 약 11.4 mm, 동공은 약 4.7 mm 지름으로 설계했다. 흰자의 모세혈관과 눈꺼풀 그림자는 질감에 포함되며, 반사광은 스킨 변형과 카메라 방향을 반영한다. 검은 눈동자 안의 난반사와 동공 크기는 근사값이다.
- 피부와 홍채의 공용 이미지가 512 × 1024에서 1024 × 1536으로 늘었다. 색소 변화, 주근깨, 입술의 갈라진 주름을 그렸다. 게임은 한 변 16 mm의 작은 표면을 절차적으로 만들어 콧등과 볼의 요철, 입술 광택을 달리한다. 멀리서는 밉맵이 요철을 평균한다. 빛이 피부 내부를 통과하는 효과는 색을 가감하는 근사다.
- 얼굴 사진·스캔은 관찰 및 치수 대조에만 사용했다. 배포용 GLB에는 직접 제작한 형상과 텍스처를 담았다. 블렌더나 다른 GLB 뷰어에서는 게임 전용 눈 반사와 피부의 미세 요철, 대사에 맞춘 움직임이 다르게 보일 수 있다.

| 모델 | 삼각형 수 1.12 → 1.13 | 드로 콜 | 관절 | 전송 파일 크기 |
| --- | ---: | ---: | ---: | ---: |
| 현장복 | 44,335 → 53,588 | 10 | 36 | 2,014,404 B |
| 일상복 | 44,785 → 53,962 | 9 | 38 | 2,088,060 B |

두 모델의 표정과 귀, 목, 머리카락을 위해 삼각형 상한을 55,000개로 올렸다. 관절의 기준 자세와 원본 애니메이션 키 표본 41,257개는 이전과 같다. 실제 표정과 몸짓은 재생할 때 클립 위에 더한다. 저사양 기기에서의 성능과 모든 각도에서의 피부색 연결은 추가 확인이 필요하다.

## 사진과 스캔에서 관찰한 점

- [USC ICT · Digital Emily](https://vgl.ict.usc.edu/Research/DigitalEmily/)의 조명별 촬영 사진과 고해상도 표면, 표정 배열에서 확산광과 반사광이 다르게 변하는 부위를 확인했다.
- [Lee Perry-Smith · Infinite-Realities](https://github.com/keijiro/InfiniteScan)의 [three.js 배포본](https://github.com/mrdoob/three.js/tree/dev/examples/models/gltf/LeePerrySmith)에서 정점 9,279개인 머리와 색·법선 지도를 열어 보았다. 1024 × 1024 색 지도의 두 볼 표본에서 가로 이웃 픽셀 간 녹색 채널 차이의 표준편차는 약 1.8~2.5, 입술 표본은 약 4.0이었다. JPEG의 영향을 받는 상대값이다. 입술의 가느다란 주름과 볼에 서로 다른 세기로 질감을 줬다.
- [Micky Zlimen · Eye macro](https://commons.wikimedia.org/wiki/File:Eye_macro.jpg) · CC BY-SA 2.0. 눈꺼풀 아래 음영, 속눈썹의 다발, 눈물선에 맺히는 반사광을 관찰했다.
- [Artec Group Inc., Artec Eva Head scan](https://www.artec3d.com/3d-models/head) · 현재 웹페이지 CC BY 4.0, 실제 OBJ 패키지의 license.txt CC BY 3.0 Unported. 원본 128,256개 정점, 256,516개 삼각형을 직접 읽어 정면과 비스듬한 방향의 깊이로 검사했다. 아래 눈확에서 볼로 이행하는 부분은 짧은 선으로 꺾이지 않고 폭넓은 완만한 단면이다. 정면 투영의 좌우 표본에서 상하 26단위에 걸친 깊이차는 약 4단위다. 자세와 개인차가 있어 비율의 방향만 참고한다.
- [hojusaram, Korean woman, 서울, 2007](https://commons.wikimedia.org/wiki/File:Korean_woman.jpg) · CC BY-SA 2.0. 실제 미소 사진에서 올라간 볼과 아래 눈꺼풀, 좁아진 눈, 가르마의 따뜻한 두피색과 굵기가 다른 모발 묶음을 확인했다.
- [Bobbyphotographer, A human male brown eye](https://commons.wikimedia.org/wiki/File:A_human_male_brown_eye.jpg) · CC0 1.0. 원본 4,080 × 3,060 사진을 확대해 눈꺼풀의 그늘이 홍채와 흰자 위로 이어지고 홍채 바깥쪽이 흐리게 섞이는 부분, 속눈썹에 가려져 끊기는 반사광, 불규칙한 눈물선의 하이라이트를 보았다.
- [Kwon 외, Annals of Dermatology 2021](https://pmc.ncbi.nlm.nih.gov/articles/PMC7875215/) · 20~39세 한국 여성 집단의 3차원 사진 계측 평균. 눈 양 끝 거리 26.26 mm, 눈꺼풀 사이 높이 9.16 mm, 동공 중심 거리 61.28 mm, 콧방울 너비 39.59 mm, 입 너비 44.45 mm, 인중 너비 12.73 mm, 윗입술과 아랫입술의 붉은 부분 높이 6.91 mm와 9.58 mm, 높이 비 약 0.72. 측정점 간 거리를 정면 사진의 픽셀 거리와 동일하게 취급하지 않는다.
- [Flament 외, 2015](https://pmc.ncbi.nlm.nih.gov/articles/PMC4337418/) · 여성 2,585명의 볼을 편광 촬영했다. 가시적 모공 검출 임계값 0.25 mm는 모든 모공의 크기를 뜻하지 않는다. 별도로 큰 모공을 호소한 하위 집단의 18~29세 중국과 일본 표본에서는 평균 면적 0.06, 0.14 mm²가 보고됐다. 원형으로 가정하면 지름은 약 0.28, 0.42 mm다. 주근깨와 분리해 낮은 대비와 불규칙한 국소 요철로 묘사한다.
- [Comparative evaluation of Asian and white ocular topography](https://pubmed.ncbi.nlm.nih.gov/25325762/)의 두 표본 평균 수평 가시 홍채 지름은 11.26, 11.10 mm다. [Reproducibility and normal values of static pupil diameters](https://pubmed.ncbi.nlm.nih.gov/28885673/)는 밝은 조건에서 동공 지름 평균 4.03 mm를 보고했다. 서로 다른 연구의 표본 평균이며, 설정에 맞게 조정한다.

### 한이솔의 귀와 목, 묶은 머리

성인 한국인의 3차원 CT 계측 결과를 기준으로 귓바퀴의 비율을 확인했다. 높이 약 60 mm, 폭 약 29 mm를 목표로 정하고, 귓바퀴 둘레를 32점으로 나눠 이륜과 이갑개, 귓불로 이어지는 단면을 직접 만들었다. 대이륜과 갈라지는 두 갈래, 이주를 따로 빚었다. 목은 흉쇄유돌근을 따라 쇄골 부근에서 귀 뒤로 이어지도록 단면을 조정했다. 묶은 머리에서는 모근마다 시작 높이와 기울기를 달리하고, 정수리와 묶음 방향의 색과 광택 변화는 절차적으로 생성한 섬유 무늬로 표현했다.

- Cho 외, [Anthropometry of the External Ear in Korean Adults](https://pmc.ncbi.nlm.nih.gov/articles/PMC12148551/#T2), *Journal of Korean Medical Science* 40, e107 (2025), [DOI](https://doi.org/10.3346/jkms.2025.40.e107). 연구 참여자 631명 중 20대 여성 집단의 오른쪽 귀 평균 높이 60.9 mm와 폭 26.4 mm를 크기 비교에 참고했다. 논문은 CC BY-NC 4.0이다.
- Didier Descouens, [PavillonOreilleDroite.jpg](https://commons.wikimedia.org/wiki/File:PavillonOreilleDroite.jpg), CC BY-SA 3.0. 바깥쪽 연골이 안쪽으로 말리는 형상과 대이륜의 갈림을 관찰했다.
- [Gray385.png](https://commons.wikimedia.org/wiki/File:Gray385.png), *Gray's Anatomy*, 퍼블릭 도메인. 목을 가로지르는 흉쇄유돌근의 위치와 각도를 확인했다.
- Nicki Varkevisser, [Ponytail black hair.jpg](https://commons.wikimedia.org/wiki/File:Ponytail_black_hair.jpg), CC BY 2.0. 머리끈으로 모이는 잔머리와 큰 머리 다발에 나타나는 반사 방향을 관찰했다.

각 라이선스는 원자료에 해당한다. 게임과 모델링 코드에 원본 사진, 도판, 논문의 표나 스캔 데이터를 포함하지 않았다.

## 표정과 이동

- [눈 깜빡임의 생리학](https://pmc.ncbi.nlm.nih.gov/articles/PMC11133197/)과 [눈과 머리의 협응](https://pmc.ncbi.nlm.nih.gov/articles/PMC4461827/)을 참고했다. 약 63 ms에 걸쳐 닫고 40 ms 정도 머물렀다가 138 ms에 걸쳐 연다. 교신할 때 시선이 먼저 움직이고 고개가 따라가면 눈은 시선을 보정한다. 보행에서는 깜빡이는 간격이 반복마다 달라진다.
- [다음 소리를 준비하는 입술 움직임](https://pubmed.ncbi.nlm.nih.gov/7069059/)을 참고했다. 입이 열린 상태에서 앞뒤 24 ms의 발음을 섞고 최대 52 ms 뒤의 모음에 맞춰 입술을 오므린다. 입을 닫는 자음과 쉼표에서는 현재 발음의 닫힘을 우선한다. 좌우 입꼬리도 약간의 시차를 두고 움직인다.
- `npm test`로 교신과 보행, [스틱 조작](MOBILE.md)을 검사한다. `EXPRESSION_COVERAGE=1 node --import tsx tests/expression.test.ts`로 양쪽 시선 한계에서도 깜빡일 때 눈꺼풀이 홍채를 덮는지 확인한다. 배포 전 `npm run test:story`로 본편 여섯 경로를 시뮬레이션한다.
