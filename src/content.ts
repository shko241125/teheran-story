import type {Point} from './math'
export type Objective=Point & {name:string;action?:string}
export const CHAPTERS=['삼성','포스코','선릉','센터필드','역삼']
export const chapters=[
 {title:'멈춰 버린 오후',text:'삼성역 5번 출구 앞에 정차',act:0},
 {title:'마지막 전력',text:'차에서 내려 비상 모듈 회수',act:0},
 {title:'현장으로',text:'차량에 탑승',act:0},
 {title:'녹색 회랑',text:'신호 동기화 구간 통과',act:1},
 {title:'교차로를 깨워라',text:'차를 세우고 무선 신호 전송',act:1},
 {title:'회수 명령',text:'선릉역으로 이동',act:2},
 {title:'잘못된 표적',text:'회수차 추격에서 벗어나기',act:2},
 {title:'살아 있는 회선',text:'센터필드에서 예비 전원 연결',act:3},
 {title:'마지막 중계기',text:'역삼역 5번 출구의 단말 수리',act:4},
 {title:'위상 동기화',text:'초록색 구간에서 신호 맞추기',act:4},
 {title:'다시 흐르는 도시',text:'복구 완료',act:5}
]
export const kit:Objective={x:1340,z:-26,name:'삼성역 5번 출구',action:'모듈 회수'}
export const sync:Objective[]=[
 {x:1165,z:-14.03,name:'송신점 01'},
 {x:1004,z:-10.64,name:'송신점 02'},
 {x:889,z:-13.4,name:'송신점 03'}
]
export const posco:Objective={x:841,z:-11.7,name:'포스코사거리',action:'신호 전송'}
export const seolleung:Objective={x:97,z:-9.64,name:'선릉역'}
export const center:Objective={x:-584,z:-23,name:'센터필드',action:'전원 연결'}
export const yeoksam:Objective={x:-1109,z:-26,name:'역삼역 5번 출구',action:'단말 수리'}
// Free-drive markers stop beside a nearby exit, away from the median.
export const stationAccess:Objective[]=[
 {x:1353.5,z:-19.3,name:'삼성역'},
 {x:-31,z:-13.6,name:'선릉역'},
 {x:-1109,z:-13.6,name:'역삼역'}
]
export const alley:Objective[]=[
 {x:-88.35,z:-11.8,name:'테헤란로51길'},
 {x:-92.5,z:-101.48,name:'선릉로93길'},
 {x:-362.9,z:-100.17,name:'테헤란로43길'},
 {x:-361.2,z:-10.1,name:'테헤란로'}
]
import bays from './bays.json'
export const parks=bays.map(b=>({...b,yaw:-b.side*Math.PI/2}))
export const inBay=(x:number,z:number,margin=0)=>parks.some(p=>{
 const u=(x-p.x)*p.side,v=(z-p.z)*p.side
 return u>=-37-margin && u<=21+margin && v>=-4-margin && v<=Math.min(2.08,2.08+(u+23)*6.08/14,2.08+(13-u)*.76)+margin
})
export const chips=[
 {x:1227,z:-47,name:'무역센터의 오후',text:'삼성역 버스 정류장 뒤. 신호가 꺼진 뒤에도 버스 한 대가 승객을 기다리고 있었다.'},
 {x:721,z:30,name:'유리의 숲',text:'포스코의 두 빌딩 사이로 반사된 빛. 이솔이 처음으로 정전의 규모를 알아챈 곳이다.'},
 {x:458,z:-60,name:'빗나간 전파',text:'테헤란로69길. 빌딩의 유리 벽은 단말 신호를 골목 반대편으로 튕겨냈다.'},
 {x:114,z:-27,name:'노선의 교차점',text:'선릉역의 두 노선. 지상 통신이 끊겼을 때 지하 중계기는 아직 살아 있었다.'},
 {x:-341,z:-108,name:'두 번째 모퉁이',text:'선릉로93길. 회수차는 사람의 시선보다 늦게 모퉁이를 돈다.'},
 {x:-540,z:-51,name:'전력의 온도',text:'언주로의 수리 기사들은 접점이 식을 때까지 유리문을 열고 기다렸다.'},
 {x:-798,z:21,name:'가장 높은 길',text:'역삼으로 향하는 오르막. 이솔은 자신이 살린 초록불을 차창 너머로 한참 바라봤다.'}
]
export const run=[
 {x:-1031,z:9,name:'역삼 출발'},
 {x:-626,z:12,name:'센터필드'},
 {x:-111,z:6,name:'선릉 진입'},
 {x:252,z:9,name:'테헤란로63길'},
 {x:764,z:4,name:'포스코센터'},
 {x:1114,z:7,name:'무역센터'},
 {x:1417,z:4,name:'삼성 도착'}
]
export const broadcasts=[
 '혜진  /  오후 두 시 십칠 분, 테헤란로 전 구간 정전이야. 삼성역 5번 출구에 비상 모듈이 있어.',
 '이솔  /  단말이 보인다. 내려서 모듈을 꺼낼게.',
 '혜진  /  모듈 연결됐어. 차를 타고 포스코사거리로 와.',
 '이솔  /  세 곳의 송신점을 지나면 신호 주기가 맞을 거야.',
 '혜진  /  교차로 앞에서 멈춰 줘. 차 안에서 신호를 보낼 수 있어.',
 '혜진  /  신호가 돌아왔어. 그런데 선릉 쪽에서 무인 회수차가 모듈을 쫓고 있어.',
 '이솔  /  날 미등록 장비로 인식한 거야. 속도를 내거나 골목에서 시야를 끊어야 해.',
 '혜진  /  신호가 끊겼어. 센터필드 앞에서 예비 회선을 연결해 줘.',
 '이솔  /  이제 역삼역만 남았어. 마지막 단말은 직접 맞춰야 해.',
 '혜진  /  바늘이 초록색에 들어오면 세 번 맞춰 줘.',
 '이솔  /  신호가 다시 흐른다. 이제 길은 모두의 것이야.'
]
