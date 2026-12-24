/** The saved broadcast log holds catalogue keys. Voices, links and other
 * user-controlled strings can never become markup in the field report. */
export const radio={
 blackout:['혜진','이솔아, 테헤란로 신호가 다 꺼졌어. 삼성역 5번 출구에 비상 모듈이 있어.'],
 locker:['이솔','노란 단말 찾았어. 내려서 모듈을 꺼낼게.'],
 reserve:['이솔','모듈에 14시 17분이 계속 떠. 차에 연결해 볼게.'],
 wave:['혜진','포스코까지 송신점 세 개야. 전부 맞추면 예비 인증을 하나 더 받을 수 있어.'],
 waiting:['217번 기사','역삼역입니다. 음향 신호가 꺼져서, 흰 지팡이를 든 분이 길을 못 건너고 계세요.'],
 signal:['혜진','교차로 앞에 세워 줘. 차 안에서 신호를 보내면 돼.'],
 order:['혜진','포스코 신호 들어왔어. 잠깐, 선릉에서 모듈 회수 명령이 또 왔어.'],
 loop:['이솔','회수 시각이 14시 17분이야. 정전 직전의 명령이 계속 반복되고 있어.'],
 sight:['혜진','무인 회수차가 뒷번호판을 읽어. 선릉 지나서 거리를 벌리거나 오른쪽 골목으로 빠져.'],
 pursuit:['이솔','뒤에 붙었어. 역삼에 도착하기 전엔 이 모듈 못 줘.'],
 cooling:['혜진','회수차 구동부가 과열됐어. 다시 속도를 내기 전에 거리를 벌려!'],
 second:['이솔','한 번 끊었어. 이번엔 왼쪽 골목으로 빠질게.'],
 blocked:['혜진','예비 인증이 먹혔어. 회수차가 멈춘 사이에 벗어나!'],
 branchSpeed:['혜진','추적 범위 벗어났어. 센터필드 앞에서 예비 전원을 켜면 역삼까지 닿아.'],
 branchCorner:['혜진','회수차가 골목에서 널 놓쳤어. 큰길로 나와 센터필드의 예비 전원을 켜 줘.'],
 restart:['이솔','전원 연결했어. 역삼역에서 시간을 바로잡으면 회수 명령도 멈출 거야.'],
 here:['217번 기사','5번 출구 쪽입니다. 저도 내려서 같이 기다리고 있어요.'],
 clock:['혜진','바늘이 초록색 안에 들어올 때 세 번. 그러면 시계가 다시 갈 거야.'],
 crossing:['217번 기사','지금 건너오셨어요. 이솔 기사님, 우리도 출발합니다.'],
 echo:['이솔','첫 무전은 정전보다 12초 빨랐어. 기사님이 이 길에서 제일 먼저 위험을 알아보신 거야.']
} as const
export type Dispatch=keyof typeof radio
const order:Dispatch[]=['blackout','locker','reserve','wave','signal','order','pursuit','branchSpeed','restart','clock','crossing']
export function atStage(stage:number,escape:string):Dispatch {
 return stage===7&&escape==='corner'?'branchCorner':order[stage]||'blackout'
}
export function restoreMessages(keys:unknown):Dispatch[]{
 return Array.isArray(keys)?[...new Set<Dispatch>(keys.filter(k=>typeof k==='string'&&Object.hasOwn(radio,k)))]:[]
}
export const epilogue='14시 16분 48초. 정전보다 12초 먼저, 217번 기사님은 역삼의 신호음이 같은 음절에서 세 번 떨렸다고 무전을 보냈다. 이솔은 다음 날 첫차를 타고 돌아왔다. 이번에는 손에 수리 가방 대신 따뜻한 커피 두 잔을 들었다.'
export const ending=(corner:boolean,perfect:boolean)=>{
 const route=corner?'이솔이 숨어들었던 골목의 가게들이 하나둘 셔터를 올린다.':'이솔이 달려온 대로를 따라 초록불이 역삼까지 이어진다.'
 const detail=perfect?'세 번의 신호가 단번에 맞물린다.':'14시 17분에 갇힌 시계가 다시 움직인다.'
 return detail+' '+route+' 무전이 울린다. “217번입니다. 방금 그분이 길을 건너 제 버스에 타셨어요.”'
}
