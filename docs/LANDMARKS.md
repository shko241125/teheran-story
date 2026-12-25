# 센터필드 · 선릉역과 역삼역 사이

테헤란로 231의 두 타워는 센터필드 예비 전원 단말을 찾을 때 보이는 지표다. 도로에서 가까운 웨스트타워 뒤로 이스트타워가 한 블록 안쪽에 보인다. 대로를 따라 이동하면 한쪽 면 안에서도 하늘과 이웃 건물의 반사가 세 갈래로 바뀐다.

## 확인한 자료

- [센터필드 공식 소개와 갤러리](https://www.centerfield.co.kr/about)와 [조선호텔앤리조트 소개](https://app.josunhotel.com/office/centerfield.do)에서 건물 위치와 오피스·호텔·상업시설 구성을 확인했다.
- [디에이건축의 프로젝트 설명](https://www.dagroup.co.kr/eng/works/design.php?code=design&idx=922&page=1&ptype=view)은 각 입면을 세 부분으로 나누고 수직 루버로 폭포의 물줄기를 표현한 이유를 설명한다. [SMPMC 임대 안내서 3쪽의 전경](https://www.smpmc.co.kr/files/notice/ec10f63d51141d1bb818d659b7de5d86.pdf#page=3)과 [외관 보도 사진](https://www.fnnews.com/news/202511271545008853)에서 두 동의 배치, 수직선 간격과 옥상 가장자리의 비례를 비교했다.
- [OpenStreetMap 이스트타워](https://www.openstreetmap.org/way/836753661)와 [웨스트타워](https://www.openstreetmap.org/way/836753662)의 기존 게임 지도 외곽선을 썼다. 데이터베이스의 저작자는 © OpenStreetMap contributors이며 사용 조건은 [ODbL 1.0](https://www.openstreetmap.org/copyright)이다. [서울시 경사도 자료](https://data.seoul.go.kr/dataList/OA-22241/F/1/datasetView.do)를 반영한 게임 지형과 지도 가공 절차는 [서울 제작 기록](SEOUL.md)에서 확인할 수 있다.

공개 사진은 형태와 색감의 참고 자료로만 사용했다. 각 면의 기울기와 루버의 단면, 옥상 냉각 설비, 현관의 영문 글자와 캐노피는 게임용으로 직접 설계했다. 타워 높이 159m와 지상층 수 35·36층은 게임 지도에 기록된 값이다. 현관 위치는 실제 출입 안내용으로 쓸 수 없다.

## 구현 및 비용

`src/view/centerfield.ts`는 각 건물의 북측 변과 중심점을 기준으로 모서리를 좁게 잘라 16개 면을 만든다. 입면이 꺾이는 곳에는 한 쌍의 굵은 세로 부재를 넣었다. 루버는 보이는 세 면만 만들고, 옥상과 로비 테두리의 이음새는 정점을 맞춰 내부 면을 생략했다. 가까이에서만 보이는 입구 글자는 별도 글꼴이나 텍스처 없이 사각형으로 그린다. `src/view/buildings.ts`의 기존 타일에 합쳐 그린다.

`src/view/horizon.ts`의 원경 모델도 같은 외곽선과 꼭대기 높이를 쓴다. 멀리서는 개별 루버와 옥상 환기팬을 생략하고 셰이더의 창틀 무늬로 수직선을 표현한다. 두 동을 가까이에서 모두 그리는 경우와 원경에서는 세부 수준이 달라진다.

| 삼각형 수 | 이스트타워 | 웨스트타워 | 합계 |
| --- | ---: | ---: | ---: |
| 변경 전 근경 전체, `aad6910` | 3,380 | 3,770 | 7,150 |
| 변경 후 근경 전체 | 3,512 | 3,539 | 7,051 |
| 변경 후 원경 전체 | 120 | 123 | 243 |

근경은 `Architecture.build`에 각 건물을 따로 넣어 유리·옥상·구조물·현관 타일의 인덱스 수를 합산하고 3으로 나눴다. 원경은 `infill`에 들어가는 두 동의 전용 메시를 셌다. 기존 원경에는 단순한 외벽과 평지붕만 있었고, 새 원경에서 추가한 면은 전환 시 윤곽을 유지하는 데 쓴다.

## 회귀 검사

```sh
LANDMARK_STATS=1 node --import tsx tests/centerfield.test.ts
node --import tsx tests/horizon.test.ts
```

전용 시험은 건물 중심과 면적, 입면 각도, 근경·원경 정점 일치, 각 타일의 표시 거리, 실루엣 높이, 삼각형 법선과 현관 글자 방향을 확인한다. 전용 시험이 출력하는 근경 수치는 공통 로비와 현관 구조물을 제외한 전용 모델만 집계한다. 두 동의 원경은 각각 130개 미만의 삼각형으로 제한한다.

게임의 실제 건물 셰이더와 지형을 ANGLE·SwiftShader 환경에서 1,280×816으로 렌더링했다. 웨스트타워 현관, 테헤란로에서 올려다본 거리, 두 동 전경, 옥상 설비까지 네 시점의 화면과 GL 오류 0건을 확인했다. 카메라를 직접 배치한 렌더링 검사이며 모바일 기기의 프레임 속도는 이 검사로 측정하지 않았다.

## 포스코센터 두 동과 연결부 · 1.9

[포스코 사사 73쪽](https://www.posco.co.kr/homepage/docs/eng6/jsp/dn/company/posco/Photo_History_of_POSCO.pdf#page=73), [서울신문](https://www.seoul.co.kr/news/Seoul_In/seoul_metro/2005/02/05/20050205054002), [한국건축가협회](https://kia.or.kr/data/works.php?code=works&idx=14566&page=77&ptype=view), [간삼건축](https://www.gansam.com/eng/works/work.php?idx=2309&ptype=view), [서울연구데이터서비스 사진](https://data.si.re.kr/photo/06A07601Dc60000)에서 동서 배치와 층수, 유리 연결부와 철골 기둥의 간격을 살펴봤다. 사진이나 도면은 프로젝트에 넣지 않았다.

- © OpenStreetMap contributors (ODbL). [동관](https://www.openstreetmap.org/way/840263996)은 원래 데이터의 136m를 유지하고 [서관](https://www.openstreetmap.org/way/466291216)은 원래 135.6m에 20/30을 곱해 표시 높이만 90.4m로 추정했다. 원본 GIS와 충돌 경계는 보존했다.
- src/view/steel.ts에서 차양과 금속 리브, 저층 유리 연결부를 주변 타일에 합쳤다. 같은 지상 카메라 1016×572에서 그리기 호출 422회 유지, 삼각형 658,979개에서 663,219개로 증가. 좌표를 고정한 전후 화면은 /updates.html에 있다.
