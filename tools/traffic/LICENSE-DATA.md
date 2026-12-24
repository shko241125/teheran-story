# 테헤란로 도로망과 교차로 데이터 이용 조건

원자료는 [서울특별시 T Data 서울교통빅데이터플랫폼](https://t-data.seoul.go.kr/)에서 공개하는 자료입니다. 2026년 12월 25일 한국 시각에 아래 여섯 상세 페이지의 저작권 정책을 각각 확인했습니다. 모두 **저작자 표시(CC BY)** 조건입니다. 상세 페이지가 버전을 지정하지 않아 별도 버전 표기를 붙이지 않았습니다.

[서울시 데이터 이용정책](https://t-data.seoul.go.kr/userguide/trafficpolicy.do)은 CC BY에 따라 출처, 저작자와 자료명을 표시하면 복제, 배포, 전송 및 개작을 허용합니다. 공개 배포 시 아래 제공기관, 자료명, 원문 링크와 가공 내역을 유지하세요. 동일한 원문 링크와 권리 정보가 `public/city/cits.json`의 `sources`, `policy`, `changes`에도 들어 있습니다.

| 제공기관 및 부서 | 원자료 | 자료 ID | 파일 ID |
| --- | --- | ---: | ---: |
| 서울특별시 교통정보시스템(TOPIS) 미래첨단교통과 | [서울시 노드 정보](https://t-data.seoul.go.kr/dataprovide/trafficdataviewfile.do?data_id=6) | 6 | 10199 |
| 서울특별시 교통정보시스템(TOPIS) 미래첨단교통과 | [서울시 표준링크 정보](https://t-data.seoul.go.kr/dataprovide/trafficdataviewfile.do?data_id=7) | 7 | 10200 |
| 서울특별시 미래첨단교통과 | [교차로 MAP 정보](https://t-data.seoul.go.kr/dataprovide/trafficdataviewfile.do?data_id=10144) | 10144 | 11346 |
| 서울특별시 미래첨단교통과 | [Map 차로 정보](https://t-data.seoul.go.kr/dataprovide/trafficdataviewfile.do?data_id=10145) | 10145 | 11347 |
| 서울특별시 미래첨단교통과 | [신호연결 MAP 정보](https://t-data.seoul.go.kr/dataprovide/trafficdataviewfile.do?data_id=10146) | 10146 | 11348 |
| 서울특별시 미래첨단교통과 | [노드 Map 정보 서비스](https://t-data.seoul.go.kr/dataprovide/trafficdataviewfile.do?data_id=10147) | 10147 | 11349 |

## 가공 범위

삼성역부터 역삼역까지 양방향 표준링크와 주변 교차로를 발췌했습니다. WGS84 좌표를 지역 좌표로 변환하고 차로 중심선과 연결 방향을 복원했습니다. 한 위치를 공유하는 교차로를 묶고, 연결의 정합성을 표시하고, 차로 중심의 첫 점에서 정지선을 추정했습니다. 계산 및 추정 결과는 게임 제작팀의 가공물입니다.

이 문서는 위 여섯 교통 자료와 그 가공 내역에 적용됩니다. 서울특별시와 TOPIS의 게임 보증 또는 공인을 뜻하지 않습니다. 신호, 제한속도, 정지선은 현실의 교통 안내에 사용하기에 부적합합니다.
