# 한이솔의 거리 보행

일반 도보 상태에서 한이솔의 발과 상체를 주변 환경에 맞춘다. 카메라를 돌리면 시선이 따라가고, 코너에서는 고개가 먼저 돌아간 뒤 몸이 안쪽으로 기운다. 가속할 때는 상체를 앞으로 숙이고, 멈출 때는 잠깐 뒤로 젖힌다. 눈 깜박임은 원래 이솔의 대기 동작에서 가져와 발걸음과 독립된 시간으로 재생한다.

## 구현 범위

- `src/view/locomotion.ts`는 이동이 끝난 뒤의 실제 수평 거리를 읽는다. 한 주기에 걷기 1.44m, 달리기 3.20m를 이동하는 원본 궤적은 `tools/actors/actor_motion.py`의 `trajectory`에 있다. 두 동작 모두 오른발 뒤꿈치 접촉을 기준으로 같은 시점을 재생한다. 벽에 막히면 누르고 있는 키와 무관하게 보폭이 멈춘다.
- 발목이 지면에 가까워지면 허벅지와 종아리의 길이를 고정한 채 무릎이 굽는 각도를 다시 계산한다. 양발 아래 지면 높이를 따로 읽고 내리막에서 다리 길이가 부족하면 골반을 최대 6.9cm 내린다. 신발 회전에는 24cm 구간의 연속 지형 경사를 쓴다. 보도와 차도의 단차 10.8cm는 발목 목표 높이에만 반영한다.
- `src/view/cast.ts`에서 믹서 실행 전 원래 관절 상태를 복원하고 실행 후 그 프레임의 보정을 적용한다. 줄어든 움직임 설정에서는 보폭 동기화만 유지한다. 차량 승하차, 운전, 복구 작업, 버스 탑승, 아침 에피소드에는 별도 동작이 우선한다. 입력과 충돌 판정, 캐릭터의 월드 좌표는 그대로 유지한다.

## 재현

프로젝트 루트에서 아래 명령으로 모델과 지형을 읽어 수치를 확인한다.

```sh
MOTION_STATS=1 node --import tsx tests/locomotion.test.ts
```

역삼역·센터필드 주변 3곳에서 양방향으로 각각 걷기 1.94m/s, 달리기 5.50m/s를 60Hz로 90프레임씩 재생했다. 총 1,080프레임 중 발바닥이 평평해지는 구간의 양발 표본 348개에서 지면 위 발목 목표 높이 10.5cm에 대한 최대 오차가 보정 전 14.21mm에서 보정 후 1.05mm로 줄었다. 이 수치는 배포용 `isol.glb`의 관절 좌표로 계산했다. 신발 표면의 모든 점이나 급격한 단차를 내려오는 순간까지 측정한 수치는 아니다.

별도 검사에서 15·30·60Hz 보폭, 정지 충돌, 걷기와 달리기의 위상, 방향각 경계 통과, 승차 전 관절 복원, 연석 위 신발 자세를 확인한다. 12초 동안 정지·걷기·달리기를 각각 재생하면 세 경우 모두 세 번 눈을 깜박인다.

## 공개 자료와 독자 제작

공개 발표와 엔진 문서에서 다룬 원리를 검토하고, 게임에서 직접 만든 리그와 애니메이션, 도시 지형에 맞게 TypeScript로 구현했다. 다른 게임의 영상 프레임, 모션 데이터, 소스 코드 또는 모델은 사용하지 않았다.

- [GDC 발표, Animation and Player Control in Uncharted](https://www.gdcvault.com/play/1012451/Animation-and-Player-Control-in)에서 캐릭터 조작과 부분 애니메이션을 결합하는 방법을 검토했다.
- [Guerrilla, Player Traversal Mechanics in the Vast World of Horizon Zero Dawn](https://www.guerrilla-games.com/read/player-traversal-mechanics-in-the-vast-world-of-horizon-zero-dawn)에서 환경과 캐릭터 동작을 연동하는 설계 문제를 참고했다.
- [Epic Games, Animation Sync Groups](https://dev.epicgames.com/documentation/unreal-engine/animation-sync-groups-in-unreal-engine)에서 재생 길이가 다른 보행 주기의 접지 시점을 일치시키는 원리를 확인했다.
- [Epic Games, Two Bone IK](https://dev.epicgames.com/documentation/unreal-engine/animation-blueprint-two-bone-ik-in-unreal-engine)에서 발목 목표와 무릎이 굽는 방향을 구분하는 방법을 검토했다.
