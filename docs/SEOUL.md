# 테헤란로 블랙아웃에서 본 서울

삼성·선릉·역삼역 사이를 걷고 달리는 공간과 세 옥상에서 바라볼 수 있는 배경의 정밀도는 다르다. 사거리와 출입구, 도로 길이, 건물 외곽은 게임에 맞게 수정했다. 경계까지의 차량 제동 안내에는 현재 차종의 길이와 제동력, 경사와 가속 상태를 반영한다. 전광판의 안내 대상은 한이솔이 운전하는 복구팀 차량이다. 교통 시뮬레이션은 경계 바깥까지 이어진다.

## 자료와 제작 범위

- [OpenStreetMap 서울 추출본](https://download.bbbike.org/osm/bbbike/Seoul/)의 도로·건물·하천·식생을 서울시 자료와 같은 좌표로 옮겼다. 20m 간격의 주행 지형에 건물 4,136동과 도로망을 배치했다. 복구 구역 안에 중심점이 든 건물은 1,617동이다. [출처 문서](../public/credits.html)에 원자료 링크, 높이를 정한 방법별 집계와 이용 조건이 있다.
- [서울시 경사도 자료](https://data.seoul.go.kr/dataList/OA-22241/F/1/datasetView.do)의 표고점 45,870개, 등고선 8,570개에서 926,547개 표본을 만들었다. 가까운 14개를 거리 역수 기반으로 보간하고 먼 지역에 [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/)의 Skadi 두 장을 혼합했다. 표고를 36m 간격의 1,661×1,661 격자에서 먼저 계산하고 도로 경계에서 높이를 맞춘 뒤 삼각형 57,288개로 단순화했다. 가장자리에는 수평선의 각진 단차를 줄이는 보정이 있다. Global GMTED2010 and SRTM terrain data courtesy of the U.S. Geological Survey.
- 원경 구조물 14,875개 중 6,675개는 OSM 높이를 적용했다. 1,871개는 층수 환산, 6,327개는 외곽 크기와 용도에서 추정했다. 나머지 두 탑은 별도 높이를 적용했다. 전망대, 계단형 외벽, 첨탑, 잠실 경기장과 교량의 형상은 직접 만든 게임용 모형이다. 원자료에서 구조물이 둘로 나뉜 경우가 있다.
- 옥상에서만 그리는 지표면에는 서울시 가로수 좌표 66,112개에서 묶은 수관 22,514개를 사용했다. 공원과 남산 능선, 자료가 빈 길의 조경은 연출이다. 경기장과 운동장 안에는 나무를 추가하지 않는다. 주행 중에는 가까운 나무를 3D 모형으로, 먼 나무를 사전에 여러 각도에서 그려 둔 수관으로 표시한다.
- 탄천과 잠실의 도로·철도 329개 구간 중 74개에 교량 표시가 있다. 경기장과 교량 등 18개 외곽선 및 그 도형을 만든 OSM 객체 번호는 [venues.json](../public/city/venues.json)에 있다. 수치의 순서와 단위는 [가공 데이터 명세](../public/city/FORMAT.txt)를 참조한다. 길 찾기나 안전 판단용 자료로 사용하기에 적합하지 않다.

## 원경 재생성

일반 빌드는 이미 생성한 자료를 쓴다. 도시를 직접 수정할 때는 원자료를 별도 폴더에 두고 프로젝트 루트에서 작업한다. 다음 순서는 기존의 `public/city/world.json`을 기준으로 원경을 재생성한다. `CITY_DATA`는 원자료와 중간 결과 폴더다. 가공한 지도 데이터에는 ODbL 1.0을 적용했다. 서울시 TOPIS의 `cits.json` 및 3D 모형과 글꼴에는 각각의 조건이 적용된다.

검사 환경은 Python 3.13, GDAL 3.10, NumPy 2.2, SciPy 1.15, PyProj 3.7, Shapely 2.2, PyShp 3.2, PyOsmium 4.4, lxml 5.4, Pillow 11.1과 Requests 2.32다.

```sh
export CITY_DATA="$HOME/teheran-data"
python3 -c "from tools.collect import collect; [collect(k) for k in ('Seoul', 22241, 23040)]"
python3 tools/ranges.py
python3 tools/horizon.py
python3 tools/skyfield.py
python3 tools/river.py
python3 tools/woodland.py
python3 tools/venues.py
python3 tools/shade.py
npx tsx --test tests/horizon.test.ts tests/limits.test.ts tests/lens.test.ts
```

원천 자료는 갱신된다. 다른 판본을 쓰면 OSM 객체의 분할이나 폐합이 달라질 수 있다. `tools/venues.py`는 지붕 외곽이 닫히는지, `tools/river.py`는 서로 맞지 않는 하천 경계가 그림 안에서 끊어지는지 검사한다. 해당 장소의 실제 외곽과 도로 접속을 확인한 뒤 통계와 검사 기준도 함께 수정한다.

### 이 빌드에 사용한 입력의 SHA-256

```
4fbe3c7e061b5974e7403ec116855304ed8ae321eebcc0d12c31ca8fb7be30bf  22241.zip
a24e0f9d26d1d8a8b2f2cc0eb617f8266bc074b4842ae6c9618f2786636ee31c  23040.xlsx
5a1e93a989113ca3b5284712fa28af07003860d0e34c9d5ac35f71286bf0c33a  Seoul.osm.pbf
50823f56c5b9574cd61d52ea1122a1377b922eb4ea568aff6da93b4e57dc59c8  N37E126.hgt.gz
ef253d549196ce2239cb8c8c85f912b7f660855dc2cdf969dd174d2689b44a11  N37E127.hgt.gz
```

## 성능과 표현

`src/view/visibility.ts`는 카메라 절두체와 교차하는 지형 묶음의 인덱스와 건물 인스턴스만 골라 그린다. 거울 시점이 끝나면 본 시점으로 가시 범위를 다시 계산한다. `tools/canopy.mjs`는 Poly Haven의 CC0 가로수 두 모형을 줄여 줄기와 잎을 만들고 잔가지를 별도로 그린다. `tools/iron.mjs`의 절차적 주철 재질은 표면 색과 법선을 서로 맞춰 만든다. 가로수 보호판, 교통시설, 전광판, 차량 및 등장인물에는 실존 업체의 광고와 로고를 복사하지 않았다.

사진첩은 촬영 지점과 구도만 기기에 기록한다. 사진을 열면 현재 게임의 3D 장면을 다시 그리므로 그래픽 옵션, 화면비 또는 도시 업데이트에 따라 모양이 바뀔 수 있다. 촬영 시점의 장면을 보관하려면 PNG로 내려받는다.
