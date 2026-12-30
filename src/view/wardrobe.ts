// The base layer is supplied for fitting clothes. It is a studio sample.
export const outfits=[
 ['han_isol','재킷 · 레깅스'],['han_isol_tee','반팔 · 레깅스'],
 ['han_isol_crop_jeans','크롭티 · 청바지'],['han_isol_tee_skirt','반팔 · 치마']
] as const
export const castList=[
 ['han_isol_base','한이솔 · 기본 이너'],['doha','윤도하'],['ian','이안'],['agent','요원'],['rival','라이벌'],
 ['npc_office_m','직장인 · 정장'],['npc_office_f','직장인 · 니트'],['npc_hoodie','후드 차림 행인'],
 ['npc_jogger','조깅하는 행인'],['npc_elder','노년의 행인'],['npc_padded','패딩 차림 행인']
] as const
const key='teheran-ro.outfit.1'
export const playable=(id:string)=>outfits.some(([k])=>id===k)
export function equipped(){
 try{
  const id=localStorage.getItem(key)
  if(id&&playable(id))return id
 }catch{/* Storage can be disabled. */}
 return 'han_isol'
}
export function equip(id:string){
 if(!playable(id))return false
 try{localStorage.setItem(key,id);return true}catch{return false}
}
