import {kit,center,yeoksam,seolleung} from './content'

// One identity per route, assigned when the world is created. No distance
// rank or camera position participates in appearance selection.
export const streetLooks=['office','market','elder','leather','coat','cafe','host','pack','station','utility','rider'] as const
export type Look=typeof streetLooks[number]
export const commuters=[
 'office','leather','npc_jogger','market','coat','npc_office_f','pack','cafe','ian','host','npc_office_m','elder',
 'doha','leather','office','npc_hoodie','market','npc_elder','pack','host','npc_padded','coat','rival','cafe','agent'
]
export const plazas=[
 {x:1349.2,z:-27.7,first:'office',second:'coat'},
 {x:1212,z:-25.6,first:'market',second:'leather'},
 {x:842,z:-24.7,first:'elder',second:'host'},
 {x:-31,z:-21.9,first:'pack',second:'cafe'},
 {x:-590,z:-24,first:'coat',second:'office'},
 {x:-1116,z:-26,first:'cafe',second:'leather'}
] as const

export const assignments=[
 {post:kit,stage:1,x:kit.x-1.46,z:kit.z+1.66,look:'station',arrival:'acknowledging',success:'salute'},
 {post:seolleung,stage:5,x:seolleung.x+5,z:-21.6,look:'rider',arrival:'pointing_forward',success:'waving'},
 {post:center,stage:7,x:center.x+1.75,z:center.z+.38,look:'utility',arrival:'two_hand_wave',success:'thumbs_up'},
 {post:yeoksam,stage:8,x:yeoksam.x-1.25,z:yeoksam.z-.61,look:'host',arrival:'formal_bow',success:'thankful'}
] as const

// Clothes can change between roles, but never cast the same face twice
// within sight of a meeting point when the city is populated.
const sharedFaces:Record<string,string>={cafe:'office',host:'market',coat:'elder',pack:'leather',station:'leather'}
export function face(look:string){return sharedFaces[look]??look}

export function crowdBudget(mobile:boolean,quality:number){
 if(quality===0)return {cap:7,detail:1,radius:7,visible:58}
 return mobile?{cap:10,detail:2,radius:10,visible:72}:{cap:17,detail:4,radius:17,visible:98}
}
