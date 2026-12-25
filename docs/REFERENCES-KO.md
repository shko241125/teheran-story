# 테헤란로 블랙아웃의 차량과 거리 참고 자료

2026년 12월 25일에 확인했다. 이번 작업에서 게임에 반영한 부분은 직접 만든 세 차량의 도장과 차고 조명 반사, 지하철 출입구 26곳의 보행 시설이다. 아래 실차 사진과 서울 거리 사진, 제3자의 3D 모델과 셰이더 코드는 게임에 포함하지 않았다. 배포 중인 지리 데이터는 [제작 기록](SEOUL.md)과 [출처 및 이용 조건](../public/credits.html)에 정리돼 있다.

## 차량의 비례와 표면

차량 크기는 [주행 설정](../src/drive.ts)의 길이 × 너비 × 높이다. 단위는 mm다. 실차 수치는 운전석 시점, 출입문과 창 면적이 해당 차급에서 자연스러운지 판단하는 기준으로 썼다.

| 차량 | 게임 크기 | 비교한 양산차와 자료 | 관찰할 지점 |
| --- | --- | --- | --- |
| 온새 EV | 4,080 × 1,770 × 1,500 | [기아 EV3 제원](https://www.kia.com/nmc/en/showroom/ev3/specification.html) 4,300 × 1,850 × 1,560 | 짧은 차체에서 휠 아치와 문 하단의 밝은 선이 끊기는 위치, 밝은 도장과 검은 테두리의 경계 |
| 선율 GT | 4,780 × 1,880 × 1,430 | [현대 아이오닉 6 2023년형 설명서 2-9](https://www.hyundai.com/content/dam/hyundai/au/en/owning/manuals/vehicle-manuals/ioniq-6/2023/IONIQ%206%202023%20Owner%20Manual.pdf#page=73) 4,855 × 1,880 × 1,495 | [후측면 사진](https://dmassets.hyundai.com/is/content/hyundaiautoever/ioniq6-202311pdf#page=1)에서 펜더를 감싸는 파란 반사광, 짙은 유리와 후면 날개 사이의 명암 |
| 이음 V | 5,050 × 1,950 × 2,020 | [현대 스타리아 발표 자료](https://www.hyundai.com/content/hyundai/worldwide/en/newsroom/detail/0000000538.html) 5,253 × 1,997 × 1,990 | [측창과 실내 사진](https://www.hyundai.com/content/dam/hyundai/ww/en/images/footer/downloads/mpv/e-brochure/staria_e-brochure.pdf#page=12)에서 유리 하단의 높이와 좌석의 관계, 밝은 차체와 어두운 실내의 대비 |

### 이번에 바뀐 도장

1. 금속 입자를 섞은 도료는 관찰 방향에 따라 명암이 달라진다. [BYK의 다각도 측색 자료](https://media.byk-instruments.com/shop/Misc/Whitepaper/White_Paper_Multi_angle_Color_Measurement_EN_20221019.pdf#page=2)와 [Maxon의 자동차 도장 설명](https://help.maxon.net/r3d/houdini/en-us/Content/html/Car%2BPaint.html)을 참고했다. [차량 셰이더](../src/view/autofinish.ts)는 표면 법선과 카메라 방향으로 변화를 근사한다. 노랑과 파랑의 측면은 짙어지고 저채도 흰색은 변화 폭을 줄였다. 근접 입자 무늬는 차체와 문에 고정돼 있고 한 픽셀보다 작아질 때 흐려진다.
2. [Khronos의 도장 시료 설명](https://github.com/KhronosGroup/glTF-Sample-Assets/blob/main/Models/ClearCoatCarPaint/README.md)처럼 밑색에서 넓게 퍼지는 빛과 투명층의 좁은 반사를 분리했다. [Three.js 물리 재질](https://threejs.org/docs/pages/MeshPhysicalMaterial.html)의 투명층 강도는 0.92, 거칠기는 0.071이다. 밑색 거칠기는 GT 0.25, 나머지 두 차는 0.30이다. 게임 조명에서 조정한 값이며 제조사 측정값은 없다.
3. [차고](../src/view/studio.ts)의 반지름 7.7m, 높이 4.02m 조명과 반사 광선이 만나는 위치를 계산해 보닛에 가는 빛이 흐르도록 했다. [도심 조명](../src/view/light.ts)이 적용될 때는 이 계산을 셰이더에서 제외한다. 도로에선 기존 대로·교차로·골목의 반사 이미지가 보인다. 차량을 묶어 그리는 일반 교통의 재질은 그대로다.

### 재현과 검증

차고에서 선율 GT를 선택한 다음 앞바퀴와 운전석이 함께 보이는 각도로 돌린다. 확대해 문을 열면 작은 점은 문과 함께 움직이고 밝은 띠는 곡면을 따라 이동해야 한다. 차량 색상을 바꿨다가 기본 도장으로 복귀한다. 주행으로 전환해도 차고의 흰 원형 조명이 남아 있으면 안 된다.

소프트웨어 WebGL 2 환경인 ANGLE SwiftShader에서 1,024 × 585로 세 차의 도로 후방, 차고 앞·뒤, GT 측면 확대를 변경 전후 각각 열 장씩 비교했다. 모든 프레임에서 GL 오류는 0이었다. 차고 앞쪽 시점에서 그리기 호출 수와 삼각형 수가 유지됐다. GT 앞쪽 시점에서 RGB가 한 채널이라도 바뀐 픽셀은 106,293개였다. 입자와 조명 계산은 픽셀당 연산을 늘린다. 이 검사는 실기기 프레임 속도를 측정하지 않는다.

| 차고 앞쪽 시점 | 그리기 호출 | 삼각형 |
| --- | ---: | ---: |
| 온새 EV | 79 | 183,330 |
| 선율 GT | 79 | 182,386 |
| 이음 V | 83 | 192,822 |

추가로 1,120 × 632 화면에서 운전자를 태우고 차종마다 도장 일곱 가지를 바꾸면서 문을 열고 닫았다. 21가지 조합에서 GL 오류가 없었고, 기본 도장을 다시 선택했을 때 세 차량 모두 원래 색상값으로 돌아왔다.

## 1.8의 타이어와 제동 장치

[미쉐린의 옆면 표기 안내](https://www.michelin.co.uk/auto/advice/tyre-basics/tyre-markings-explained)에서 단면 너비·편평비·구조·휠 지름의 배열을 확인했다. 온새 EV에는 `215/45 R18`, 선율 GT에는 `255/35 R20`, 이음 V에는 `245/50 R19`를 새겼다. 모형의 비례에 맞춘 장식용 표기다. 물리 계산에는 [기존 차종 설정](../src/drive.ts)의 반지름을 사용한다.

- [콘티넨탈의 트레드 단면과 사진](https://www.continental-tires.com/about-us/stories/tire-treads/)을 보고 네 줄의 배수 홈과 가장자리 블록, 좁은 절개선을 구분했다. [Adobe의 도심형 타이어 렌더링](https://www.adobe.com/products/substance3d/magazine/the-rubber-hits-the-road-on-substance-3d-assets.html)과 [휠 및 디스크 재질 예시](https://www.adobe.com/products/substance3d/magazine/automotive-materials-exterior-2.html)는 관찰용으로만 사용했다.
- [브렘보의 타공·슬롯 디스크 비교](https://www.brembo.com/en/news-archive/5-differences-perforated-and-slotted-discs-brembo-brakes)와 [Wheel Pros의 알루미늄 휠 제작 설명](https://helpcenter.wheelpros.com/hc/en-us/articles/43565405632909-How-are-wheels-made)을 참고했다. 기존 22개 타공 사이를 비켜 가는 11개 슬롯, 금속 가공 결, 림 끝의 가는 홈을 빛의 세기로 표현했다. 캘리퍼는 조향을 따라가며 휠 회전과 분리돼 있다.
- [차량 전용 재질](../src/view/fastwheel.ts)이 기존 글꼴과 직접 그린 선을 2,048 × 256 한 채널 텍스처에 담는다. 고무 표면과 금속은 기존 메시를 사용하고 3~11m 구간에서 세부 무늬를 서서히 줄인다. [Three.js의 텍스처 필터](https://threejs.org/docs/pages/Texture.html)와 [GPU Gems의 밉맵 설명](https://developer.nvidia.com/gpugems/gpugems2/part-iii-high-quality-rendering/chapter-28-mipmap-level-measurement)을 참고해 축소 단계와 비스듬한 시점에 쓰는 필터를 적용했다. 세 차량이 공유하는 텍스처의 이론상 크기는 밉맵 포함 약 683KiB다.

[회귀 검사](../tests/fastwheel.test.ts)는 배포 모형의 바퀴 12개에서 타이어의 폭, 반지름, 디스크와 림이 재질 적용 범위에 드는지 검사한다. 차체와 휠의 금속 재질이 분리되는지, 도심 조명이 한 번만 적용되는지도 확인한다.

ANGLE SwiftShader에서 1,080 × 648로 차종마다 차고 전경과 검사용 근접 카메라 세 방향을 변경 전후 비교했다. 12개 시점 모두 그리기 호출 수와 삼각형 수가 같았고 텍스처는 한 장 늘었다. 선율 GT 앞바퀴 측면은 76회, 177,816개다. 656 × 392 차고 장면에서 준비 프레임 네 장을 제외하고 같은 장면에 기존 재질과 변경한 재질을 번갈아 적용했다. 렌더링 시작부터 한 픽셀을 읽을 때까지 각 8회 측정한 중앙값은 521ms와 571ms였다. 다른 작업과 CPU를 공유하는 소프트웨어 렌더러라서 실기기에서의 지연이나 GPU 비용은 별도 측정이 필요하다.

## 건물의 외곽과 입면

다음은 실제 장소와 비교해 볼 제작 순서다. 명칭은 지점 식별에만 쓰고 건물에 붙일 간판과 그래픽은 직접 제작한다.

| 구간 | 근거와 형상 | 모델에서 먼저 확인할 부분 |
| --- | --- | --- |
| 삼성역 무역센터 | [WTC Seoul 트레이드타워 개요](https://wtcseoul.com/office/office01.php)는 지상 54층으로 안내한다. [삼성역 사거리 기록 사진](https://data.si.re.kr/photo/05a04901dc6000)에는 글라스타워와 호텔도 함께 나온다. | [기존 모형](../src/view/landmarks.ts)의 여섯 단에 배정된 층수 합계는 53이다. 실제 층수와 창 열 개수를 구분해 저층부와 옥상 설비층을 대조하고, 근경과 원경의 윤곽이 이어지는지 확인한다. |
| 삼성역과 선릉역 사이 포스코사거리 | [한국건축가협회 작품 설명](https://kia.or.kr/data/works.php?code=works&idx=14566&page=77&ptype=view)에 높이가 다른 동·서 두 탑과 낮은 유리 아트리움, 지하 보행로로 내려가는 공간이 기록돼 있다. [2019년 12월 테헤란로 사진](https://data.si.re.kr/photo/06a07513db60000)에서 주변 건물과 비교할 수 있다. | 두 동 사이의 빈 공간을 남긴 뒤 저층부에 유리와 철골을 나눠 그린다. 보행 높이에서 기둥 너머로 내부가 보이는지 확인한다. |
| 선릉역에서 역삼역 방향 센터필드 | [설계사 JMA의 사진과 설명](https://www.jma.co.jp/en/works/center-field/)에 따르면 두 탑의 입면은 세 부분으로 나뉘며 수직 돌출재가 빛을 받는다. 남쪽은 테헤란로를 향한 광장, 북쪽은 정원이다. | [건물 생성기](../src/view/buildings.ts)에선 앞뒤 지면 높이와 보행 공간을 먼저 대조한다. 가까운 면에만 돌출재를 배치하고 원경에는 세로 명암을 남겨 작은 화면에서 줄무늬가 번쩍이지 않는지 살핀다. |

## 도로와 보행 시점

### 출입구를 걸어서 확인한 결과

선릉역 9번 출구로 접근할 때 기존 장식 판이 [점자블록 무늬](../src/view/roadpaint.ts)를 가렸다. [서울시가 소개한 점자블록 사진과 설명](https://mediahub.seoul.go.kr/archives/2009641)을 보고 판을 걷어 냈다. 보행 방향을 따라가는 줄무늬와 계단 앞에서 멈추도록 알리는 가로 점무늬가 이어진다.

[역삼역 8번 출입구 사진](https://commons.wikimedia.org/wiki/File:Seoul-metro-221-Yeoksam-station-entrance-8-20181121-150716.jpg)에서 본 원형 노선 번호와 출구 번호, 계단 손잡이를 참고했다. 사진은 LERK가 2018년 11월 21일 촬영한 Wikimedia Commons의 `Seoul-metro-221-Yeoksam-station-entrance-8-20181121-150716.jpg`이며 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)으로 공개돼 있다. [편의시설 세부기준 제8항](https://law.go.kr/flDownload.do?bylClsCd=110201&flSeq=117790707#page=6)의 양쪽 손잡이와 수평 구간을 참고해 [게임 출입구](../src/view/street.ts)에 금속 난간과 노란 끝 표시를 넣었다. 출구 기둥의 네 면은 게임에서 만든 역 표지의 숫자 영역을 함께 쓴다. 실제 지하로 내려가는 공간은 없으며 계단의 깊이는 디딤판 간격과 명암으로 표현했다.

ANGLE SwiftShader에서 선릉역 9번 출구 세 시점과 삼성역 7번·역삼역 8번·선릉역 4번 출구를 같은 카메라 위치로 전후 비교했다. 1,120 × 632 화면 열두 장에서 GL 오류가 없었다. 여섯 시점 모두 그리기 호출 수가 같았고 프레임당 삼각형 수는 0.30~0.77% 늘었다. 이 과정에서 발견한 역삼역 8번 앞 신호등 가림과 선릉역 4번 출구의 벽면 겹침은 [1.8 출입구 보정](METRO.md)에서 해결했다.

### 장소별 사진 대조

| 위치와 촬영자 | 사진에서 확인한 단서 | 게임과 비교할 장면 |
| --- | --- | --- |
| [삼성동 테헤란로, S h y numis, 2020년 1월](https://commons.wikimedia.org/wiki/File:Teheran-ro_01.jpg) | 대로 중앙의 낮은 녹지, 차로 가장자리의 파란 선, 연속된 가로등과 버스정류장 유리 | 차 뒤에서 바라볼 때 차선과 화단의 선이 도로 경사에 맞게 이어지는지 본다. |
| [선릉로와 테헤란로, kallerna, 2022년 11월](https://commons.wikimedia.org/wiki/File:Seolleung-ro.jpg) | 넓은 사거리, 횡단보도 앞의 정지선, 모퉁이마다 다른 색과 폭의 건물 | [선릉역 9번 출구 주변 기록](https://data.si.re.kr/photo/06a07502db22000)과 함께 출입구에서 건물까지 걸으며 가로수와 신호등의 가림을 점검한다. |
| [역삼역, Gini Hong, 2022년 1월](https://commons.wikimedia.org/wiki/File:Yeoksam_Station_2022_January.jpg) | 저녁의 출입구와 투명 캐노피, 낮은 화단, 건물 입구의 긴 수평 조명 | 출구 상부 구조와 가로 시설물의 비례를 맞춘다. 색은 낮 사진을 기준으로 한다. |
| [역삼동 빌딩에서 본 강남, kallerna, 2022년 12월](https://commons.wikimedia.org/wiki/File:Gangnam_from_Yeoksam_1.jpg) | 낮은 벽돌 건물과 녹색 옥상, 냉각 장비 위로 보이는 고층 건물 | [역삼역 사거리 기록](https://data.si.re.kr/photo/05A06401Dc6000)과 대조해 골목 저층부가 대로변 건물과 구분되는지 옥상에서 본다. |

위 네 Wikimedia Commons 사진의 조건은 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)이다. 사진을 배포할 경우 저작자·원본·라이선스와 변경 사항을 밝히고 개작한 사진에는 동일조건을 적용한다. 별도로 [Striker9498의 삼성역 5번 출구 방향 사진](https://commons.wikimedia.org/wiki/File:20260817_삼성역_5번_출구.jpg)은 CC0이며 지하 연결 통로 사진이다. 사진 안의 인물, 광고와 상표는 별도로 검토해야 한다.

[서울연구데이터서비스의 경관기록사진 정책](https://data.si.re.kr/node/65064)은 개별 사진에 공공누리 제1유형과 CC BY 4.0이 함께 표시된 경우에 출처를 명시해 변형과 상업 이용을 허용한다. 출처에는 해당 사업연도를 적는다. 이 문서에서는 서울연구원의 상세 페이지를 장소 대조용으로 연결했다.

## 공간 자료를 추가할 때의 기준

1. [현재 높이 분포](../public/credits.html)를 보면 이동 범위 안의 1,617동 중 612동은 용도와 면적, 입지로 추정했고 103동은 층수를 환산했다. 먼저 [국토교통부 GIS건물통합정보](https://www.data.go.kr/data/15123970/openapi.do)의 건물별 도형과 [건축HUB 표제부](https://www.data.go.kr/data/15134735/openapi.do)를 대조할 대상이다. 포털 표기는 각각 공공누리 제1유형과 이용허락범위 제한 없음이다. 필지에 여러 동이 있으면 도형의 겹침, 주소, 면적을 함께 보고 매칭이 불확실한 건물은 기존 추정 표시를 유지한다.
2. [서울 S-Map 사용 안내](https://smap.seoul.go.kr/point/guide/guide.html)의 연도별 3D 건물과 영상지도는 시점 차이를 확인하는 데 쓸 수 있다. 지도 서비스의 메시와 타일을 재배포할 권리는 확인되지 않았다. 공개 데이터로는 [Overture Buildings](https://docs.overturemaps.org/schema/v1.18.0/reference/buildings/building/)에 선택적 높이와 지상층 수가 있다. [OSM을 우선 통합](https://docs.overturemaps.org/guides/buildings/)하므로 같은 원본을 중복 집계하지 않고, [ODbL과 원천별 표기 조건](https://docs.overturemaps.org/attribution/)을 확인한다. 이 구간의 추가 수록률은 아직 측정하지 않았다.
3. 이미 적용한 신호등 OA-15546과 자치구 횡단보도 OA-22906을 [서울시 교통안전시설물 횡단보도 OA-15554](https://data.seoul.go.kr/dataList/OA-15554/S/1/datasetView.do), [음향신호기 OA-15543](https://data.seoul.go.kr/dataList/OA-15543/S/1/datasetView.do)와 대조할 수 있다. 두 후보 자료 모두 이용허락범위 제한 없음으로 안내한다. EPSG:5186 좌표는 [위치 변환 함수](../tools/ingest.py)의 `loc(e,n)`에 동·북 순으로 넣는다. [차로 중심선과 정지선](../tools/traffic/README.md)에 맞춰 보행 진입점과 신호기 방향을 대조하고 중복 시설은 제거한다.
