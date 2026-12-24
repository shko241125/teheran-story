import {clamp,smooth} from './math'

export const duration=24
export const curb=-1087.305 // Centre of the west zebra, from the surveyed W stop line.
export const boarding=-1108.72 // Temporary pickup to the east of the bin and tree.
export const rendezvous=(city:{center:(x:number)=>number})=>({x:curb+.05,z:city.center(curb)-17.61})
export const walkScale=.97
export const walkRate=.93
export const pace=1.44*walkRate*walkScale

export const lines=[
 [.33,2.92,'혜진','이솔아, 지금 몇 시야?'],
 [3.07,5.89,'이솔','두 시 십팔 분. 드디어 넘어갔어.'],
 [6.32,9.33,'민서','아, 들린다. 이번엔 끝까지 들려요.'],
 [10.07,13.79,'217번 기사','저 신호음이 세 번 끊기더니, 온 길이 멈췄어요.'],
 [14.11,17.84,'민서','내일도 올게요. 이 길이 깨어나는 소리도 담고 싶어요.'],
 [18.18,20.94,'217번 기사','이솔 기사님, 고생하셨습니다.'],
 [21.2,23.85,'217번 기사','이백십칠 번, 출발합니다.']
] as const

// Editorial cuts separate non-adjacent moments of the 35 m crossing.
// Local seconds drive footsteps and camera position within each shot.
export const cuts=[0,2.99,5.99,8.94,12.31,15.18,17.98,20.69,duration] as const
export function shot(time:number){
 const t=clamp(time,0,duration)
 let index=0
 while(index<cuts.length-2&&t>=cuts[index+1])index++
 const local=t-cuts[index],length=cuts[index+1]-cuts[index]
 const subtitle=lines.find(([a,b])=>t>=a&&t<b)
 return {t,index,local,length,u:local/length,subtitle}
}

export function passage(t:number,recording:boolean){
 const s=shot(t).subtitle
 if(!s||!recording)return s
 const [a,b,who]=s
 if(s===lines[2])return [a,b,who,'맞아요. 제가 들려 드린 그 소리예요.'] as const
 if(s===lines[3])return [a,b,who,'민서 씨 녹음 덕분에 끊긴 자리를 찾았군요.'] as const
 if(s===lines[4])return [a,b,who,'이솔 씨, 내일은 같이 녹음해요. 첫차가 올 때쯤.'] as const
 return s
}
export function departure(t:number){
 const s=Math.max(0,t-21.55)
 return {meters:.94*s*s,curb:1.38*(1-smooth(0,3.4,s)),doors:1-smooth(20.69,21.41,t),open:t>=20.69}
}

// Timings reference the original Sound recordings in /audio.
// All sources are decoded files. The score is independent from effects.
export const extras=['reprise','crosswalk','cane','shuttle'] as const
export type SceneClip=typeof extras[number]|'foot'|'air'|'latch'|'breaker'|'radio'
export type SceneCue=readonly [number,SceneClip,number,number?,number?]
export const cues:SceneCue[]=[
 [0,'reprise',.68],
 [.91,'breaker',.88],
 [2.8,'crosswalk',1.02],
 [5.96,'cane',1.62],
 [10.01,'radio',.36],
 [12.05,'cane',.76,0,3.02],
 [15.19,'air',.82],
 [18.72,'cane',1,2.97,1.09],
 [20.69,'air',.81],
 [21.23,'latch',1.1],
 [21.18,'shuttle',.49,4.34],
 ...[6.05,6.59,7.13,7.67,8.21,8.75,9.26,9.8,10.34,10.88,11.42,11.96,12.32,12.86,13.4,13.94,14.48,15.02,
      18.81,19.33,19.96,20.49].map((t,i):SceneCue=>[t,'foot',(.96-.13*(i%2))*(t<9?.59:t<15.1?.31:.68)])
]


export function crossingClock(t:number){
 if(t<1.03)return -1
 if(t<cuts[1]||t>=cuts[5])return 0
 // The crossing spans three separate instants of an ordinary walking cycle.
 const {index,local}=shot(t)
 return Math.ceil([0,30,27,16,6][index]-local)
}
