/** The saved broadcast log holds catalogue keys. Voices, links and other
 * user-controlled strings can never become markup in the field report. */
export const radio={
 blackout:['혜진','이솔아, 테헤란로 신호가 다 꺼졌어. 삼성역 5번 출구에 비상 모듈이 있어.'],
 locker:['이솔','노란 단말 찾았어. 내려서 모듈을 꺼낼게.'],
 reserve:['이솔','모듈에 14시 17분이 계속 떠. 차에 연결해 볼게.'],
 wave:['혜진','포스코까지 송신점 세 개야. 전부 맞추면 예비 인증을 하나 더 받을 수 있어.'],
 waiting:['217번 기사','역삼역입니다. 5번 출구 앞에서 흰 지팡이를 든 분이 음향 신호를 기다리고 계세요.'],
 signal:['혜진','교차로 앞에 세워 줘. 차 안에서 신호를 보내면 돼.'],
 order:['혜진','포스코 신호 들어왔어. 잠깐, 선릉에서 모듈 회수 명령이 또 왔어.'],
 loop:['이솔','회수 시각이 14시 17분이야. 정전 직전의 명령이 계속 반복되고 있어.'],
 sight:['혜진','무인 회수차가 뒷번호판을 읽어. 선릉 지나서 거리를 벌리거나 오른쪽 골목으로 빠져.'],
 listen:['혜진','시속 60쯤으로 달려. 번호판을 절반쯤 읽었을 때 명령을 복사하면 발신인한테 돌려보낼 수 있어.'],
 copy:['이솔','명령 잡았어. 반송 중계기 지날 때까지 14초.'],
 branchReply:['혜진','반송 성공. 07호가 지원 모드로 바뀌었어. 72미터 안에 두고 센터필드까지 같이 와 줄래?'],
 pursuit:['이솔','뒤에 붙었어. 역삼에 도착하기 전엔 이 모듈 못 줘.'],
 cooling:['혜진','회수차 구동부가 과열됐어. 다시 속도를 내기 전에 거리를 벌려!'],
 second:['이솔','한 번 끊었어. 이번엔 왼쪽 골목으로 빠질게.'],
 blocked:['혜진','예비 인증이 먹혔어. 회수차가 멈춘 사이에 벗어나!'],
 branchSpeed:['혜진','추적 범위 벗어났어. 센터필드 앞에서 예비 전원을 켜면 역삼까지 닿아.'],
 branchCorner:['혜진','회수차가 골목에서 널 놓쳤어. 큰길로 나와 센터필드의 예비 전원을 켜 줘.'],
 weak:['혜진','07호가 뒤처졌어. 속도를 조금 낮춰 줘.'],
 solo:['혜진','07호와 연결이 끊겼어. 괜찮아, 혼자서도 예비 전원을 켤 수 있어.'],
 pair:['이솔','07호, 충전 시작. 조금 전까지만 해도 도망치기 바빴는데. 역삼에서 만나자.'],
 restart:['이솔','전원 연결했어. 역삼역에서 시간을 바로잡으면 회수 명령도 멈출 거야.'],
 here:['217번 기사','저는 건너편에 있습니다. 민서 씨가 신호가 끊긴 순간을 녹음해 두셨대요.'],
 sample:['민서','신호가 끊기기 직전에 녹음했어요. 여기, 세 번 떨리는 소리 들리세요?'],
 clock:['혜진','바늘이 초록색 안에 들어올 때 세 번. 그러면 시계가 다시 갈 거야.'],
 crossing:['217번 기사','민서 씨 타셨습니다. 이솔 기사님, 저희도 출발합니다.'],
 echo:['이솔','민서 씨 녹음하고 첫 무전, 시간이 같아. 정전 열두 초 전에 이미 신호가 끊긴 거야.']
} as const
export type Dispatch=keyof typeof radio
const order:Dispatch[]=['blackout','locker','reserve','wave','signal','order','pursuit','branchSpeed','restart','clock','crossing']
export function atStage(stage:number,escape:string):Dispatch {
 return stage===7&&escape==='reply'?'branchReply':stage===7&&escape==='corner'?'branchCorner':order[stage]||'blackout'
}
export function restoreMessages(keys:unknown):Dispatch[]{
 return Array.isArray(keys)?[...new Set<Dispatch>(keys.filter(k=>typeof k==='string'&&Object.hasOwn(radio,k)))]:[]
}
export const epilogue='14시 16분 48초. “217번입니다. 역삼역 음향 신호가 세 번 끊겼습니다.” 무전을 보낸 태성의 목소리 뒤로 민서가 보낸 녹음이 이어졌다. 이솔은 다음 날 첫차를 타고 역삼역으로 돌아왔다. 수리 가방은 두고 왔다. 양손엔 따뜻한 커피가 한 잔씩 들려 있었다.'
export const ending=(corner:boolean,perfect:boolean,reply=false)=>{
 const route=reply?'선릉역 회수반에 오래된 명령 한 통이 돌아온다. 수신 시각 옆에 14시 18분이 새로 찍힌다.':corner?'이솔이 숨어들었던 골목의 가게들이 하나둘 셔터를 올린다.':'이솔이 달려온 대로를 따라 초록불이 역삼까지 이어진다.'
 const detail=perfect?'세 번의 신호가 단번에 맞물린다.':'14시 17분에 갇힌 시계가 다시 움직인다.'
 return detail+' '+route+' 민서의 녹음기에 신호음이 또렷이 담긴다. 그 뒤로 217번의 문이 닫히는 소리도.'
}
