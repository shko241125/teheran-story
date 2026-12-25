import {clamp,lerp,smooth} from '../math'

/** Korean subtitle articulation. Read the three indices of each precomposed
 * Hangul block. Spacing and punctuation reserve time for closures and breaths.
 * The timings follow text, not recorded speech. */
interface Vowel {at:number;end:number;close:boolean;final:boolean;height:number;purse:number;lead:number}
const lines=new Map<string,Vowel[]>()
const heights=[.99,.73,.9,.68,.85,.57,.77,.6,.54,.86,.71,.57,.49,.43,.7,.61,.44,.39,.32,.47,.39]
function parse(text:string){
 const result:Vowel[]=[]
 let at=0
 for(const ch of text){
  const k=ch.charCodeAt(0)-0xac00
  if(k<0||k>=11172){
   at+=ch===' '?.21:',.?!…'.includes(ch)?.87:.18
   continue
  }
  const vowel=Math.floor(k/28)%21,initial=Math.floor(k/588),tail=k%28
  const close=initial===6||initial===7||initial===8||initial===17
  const final=[10,11,16,17,18,26].includes(tail)
  const lead=[9,10,11,14,15,16].includes(vowel)?.96:0
  const purse=[8,12,13,17].includes(vowel)?.97:lead?.31:.052
  const end=at+1+(tail?.18:0)
  result.push({at,end,close,final,height:heights[vowel],purse,lead})
  at=end
 }
 if(lines.size>=128)lines.clear()
 lines.set(text,result)
 return result
}
export function pronounce(text:string,elapsed:number,window:number){
 const line=lines.get(text)??parse(text)
 const t=elapsed/Math.max(.01,window)*(line.at(-1)?.end??0)
 const k=line.findIndex(s=>s.at<=t&&s.end>t)
 if(k<0)return {aperture:0,rounding:0}
 const s=line[k],next=line[k+1]
 const u=clamp((t-s.at)/(s.end-s.at),0,1)
 const land=s.final||!next||next.at>s.end||next.close
 const opening=s.close?smooth(.14,.53,u):.42+.58*smooth(0,.37,u)
 const settling=land?1-smooth(.57,.9,u):1-.58*smooth(.6,1,u)
 const height=lerp(s.height,next&&!land?next.height:s.height,smooth(.71,1,u))
 const rounded=lerp(s.lead||s.purse,s.purse,smooth(.15,.62,u))
 return {aperture:height*opening*settling,rounding:rounded}
}
