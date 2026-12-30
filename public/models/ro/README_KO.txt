테헤란로 사각지대 - 3D 모델 모음
================================

들어 있는 것
------------
characters/  사람 11명 (GLB 15개)
  han_isol 한이솔(주인공, 재킷과 레깅스)   han_isol_tee 한이솔(반팔 티셔츠와 레깅스)
  han_isol_crop_jeans 한이솔(크롭티와 청바지)   han_isol_tee_skirt 한이솔(반팔 티셔츠와 치마)
  han_isol_base 한이솔(무늬 없는 민소매 이너와 속바지, 옷을 덧입히는 바탕)
  doha 윤도하(주인공)   ian, rival, agent 이야기 속 인물
  npc_office_m, npc_office_f, npc_hoodie, npc_jogger, npc_elder, npc_padded 행인
vehicles/    탈것 10대 (GLB)
  sedan 세단  taxi 택시  suv SUV  hatch 소형차  sport 스포츠카  van 승합차
  truck 트럭  bus 버스  patrol 순찰차  scooter 스쿠터
preview_people.jpg, preview_vehicles.jpg  전체 모습

iPhone과 iPad용(USDZ) 파일은 따로 묶은 teheran-ro_models_iphone.zip 에 있습니다.

여는 방법
---------
Windows      웹 브라우저에서 https://sandbox.babylonjs.com 을 열고 GLB 파일을 화면에 끌어 놓습니다. 동작과 표정도 재생할 수 있습니다.
             (예전에 쓰던 "3D 뷰어" 앱은 2026년 7월에 Microsoft Store에서 내려갔습니다. Microsoft가 권하는 대안이 이 페이지입니다.)
Android      같은 페이지를 휴대폰 브라우저로 열고 GLB 파일을 고릅니다.
iPhone/iPad  teheran-ro_models_iphone.zip 의 USDZ를 "파일" 앱에서 누르면 바로 보입니다.
Mac          USDZ는 스페이스 막대로 바로 보입니다. GLB는 Blender 등으로 엽니다.
Blender      파일 > 가져오기 > glTF 2.0 (.glb/.gltf)
Unity        glTFast 패키지(com.unity.cloud.gltfast)를 넣고 GLB를 Assets 폴더로 끌어 놓습니다.
Unreal       콘텐츠 브라우저로 GLB를 끌어 놓습니다(glTF 가져오기 기능).
Godot 4      GLB를 프로젝트 폴더에 넣으면 장면으로 열립니다(Godot 4.6에서 뼈, 가중치, 동작, 표정을 확인했습니다).
three.js     GLTFLoader 로 읽습니다.

규격
----
- 단위는 미터, 위쪽은 +Y, 정면은 +Z 입니다.
- 사람: 관절 52개(몸 22, 손가락 30), 동작 30가지, 표정 8가지와 눈 깜빡임.
  동작 이름: idle 서 있기, walk 걷기, run 달리기, sprint 전력 질주, drive 운전, ride 스쿠터 등.
  steer 는 시간이 아니라 운전대 각도에 따른 자세입니다(첫 장면이 오른쪽 끝, 마지막이 왼쪽 끝).
  표정은 head 메시의 shape key(morph target)입니다:
  smile 미소, open 입 벌림, up 눈썹 올림, knit 찡그림, press 입술 다묾, round 입술 오므림, sad 슬픔, pain 아픔, blink 깜빡임
- 탈것: 몸체와 바퀴가 따로 있어 바퀴를 굴릴 수 있습니다. 재질 이름이 paint 인 것의 색을 바꾸면 차 색이 바뀝니다.
- iPhone용 USDZ는 움직이지 않는 모습입니다.

게임과 다르게 보이는 점
-----------------------
- 게임은 눈동자의 굴절, 피부에 스미는 빛, 옷감의 결을 셰이더로 그때그때 그립니다. 이 파일에는 그림으로 옮길 수 있는 것만 담았습니다.
- 한이솔의 묶은 머리는 게임에서 가닥마다 움직이지만 여기서는 머리에 고정된 메시입니다.
- 얼굴 옆으로 내려온 잔머리도 게임에서는 바람에 움직이지만 여기서는 머리에 고정된 메시입니다. 헤어라인의 아주 가는 솜털은 게임이 셰이더로 그리는 것이라 없고, 머릿결은 그림과 노멀 맵으로 칠해 두었습니다.
- 게임은 이중 사원수로 관절을 이어 붙입니다. 대부분의 프로그램은 행렬 평균을 쓰므로 팔꿈치와 무릎을 깊이 굽히면 조금 얇아 보입니다.
- 한이솔의 가슴과 엉덩이가 살짝 늦게 따라오는 움직임은 게임에만 있습니다.

출처와 라이선스
---------------
- 등장인물은 모두 가상의 인물이며 실존 인물을 본뜨지 않았습니다. 한이솔은 25세 성인 설정입니다. 차량은 실제 상표나 차종이 아닌 자체 디자인입니다.
- 사람의 몸, 옷, 피부의 바탕: MakeHuman 기본 메시와 시스템 자산, CC0 1.0 (http://www.makehumancommunity.org)
- 한이솔 형태의 바탕: 이미지 생성 도구로 그린 가상 인물의 그림에서 TripoSG(MIT License, Copyright (c) VAST-AI-Research and contributors)로 만들었습니다 (https://github.com/VAST-AI-Research/TripoSG)
- 걷기, 달리기 등 동작: CMU Graphics Lab Motion Capture Database
  The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.
  이 동작 자료는 제품에 넣어 쓸 수 있지만, 동작 자료 자체를 되파는 것은 허용되지 않습니다.
- 탈것은 이 프로젝트에서 스크립트로 직접 만들었습니다.
- 이 파일들은 저장소의 tools/export_models.py 와 tools/export_usdz.py 로 다시 만들 수 있습니다.
