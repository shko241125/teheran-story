import {TAU} from '../math'
import {bar,Draw,frame,rgb,type P3} from './mesh'

type Basis=ReturnType<typeof frame>
type Ring=[height:number,radius:number,color:number]
const plain:[number,number,number,number]=[0,0,0,0]

// Share vertices within the circular section. Each longitudinal run can be
// ended and restarted at the same radius to produce a hard shoulder.
function lathe(d:Draw,n:number,p:(x:number,y:number,z:number)=>P3,rings:Ring[]){
 let prev=-1
 for(const [h,r,c] of rings){
  const start=d.p.length/3
  for(let i=0;i<(r===0?1:n);i++){
   const a=i*TAU/n
   d.vertex(p(Math.sin(a)*r,h,Math.cos(a)*r),rgb(c),0,0,plain)
  }
  if(prev>=0)for(let i=0;i<n;i++){
   const j=(i+1)%n
   if(r===0)d.index.push(prev+i,prev+j,start)
   else d.index.push(prev+i,prev+j,start+j,prev+i,start+j,start+i)
  }
  prev=start
 }
}

export function bollard(d:Draw,x:number,y:number,z:number){
 const pt=(u:number,h:number,v:number):P3=>[x+u,y+h,z+v]
 // Rubber anchor, recessed foot, tapered steel shell, retroreflector
 // sleeve and a slightly crowned, sealed cap. Units are metres.
 lathe(d,12,pt,[[-.13,.121,0x242829],[.022,.121,0x31363a],[.045,.103,0x495257],[.045,.089,0x232c31]])
 lathe(d,12,pt,[[.045,.089,0x29343a],[.56,.083,0x536169]])
 lathe(d,12,pt,[[.56,.083,0xdfad3e],[.579,.085,0xffdb78],[.652,.085,0xffd04d],[.682,.083,0xda9b34]])
 lathe(d,12,pt,[[.682,.083,0x293136],[.753,.082,0x45525a],[.761,.087,0x78858a]])
 lathe(d,12,pt,[[.761,.087,0x6c787a],[.791,.078,0x96a1a2],[.807,.049,0x859295],[.812,0,0x879497]])
}

export function signalHood(d:Draw,f:Basis,u:number){
 // Leave the lower half of the lens open. The upper visor projects
 // farther at the crown to shade the signal from overhead sun.
 const at=(i:number,r:number,h:number):P3=>{
  const a=i*Math.PI/6
  return f.pt(u+Math.cos(a)*r,Math.sin(a)*r,h)
 }
 for(let i=0;i<12;i++){
  d.quad(at(i,.17,.173),at(i,.214,.173),at(i+1,.214,.173),at(i+1,.17,.173),0x354148)
  if(i<6){
   const tip=(j:number)=>at(j,.21,.238+.167*Math.sin(j*Math.PI/6))
   d.quad(at(i,.21,.173),at(i+1,.21,.173),tip(i+1),tip(i),0x172127)
  }
 }
}

export function streetLamp(d:Draw,n:Draw,f:Basis){
 const neck=[f.pt(0,9.75,0),f.pt(.36,10.066,0),f.pt(.95,10.21,0),f.pt(2.69,10.25,0)]
 for(let i=1;i<neck.length;i++)bar(d,neck[i-1],neck[i],.078,0x748489,6)
 const at=(x:number,y:number,z:number)=>f.pt(2.93+x*.744,10.22+y,z*.236)
 lathe(d,10,at,[[-.078,.91,0x445258],[-.056,1,0x899799],[.043,.91,0x879598],[.12,.54,0x768388],[.128,0,0x66757a]])
 // The double-sided shell uses a reversed local Z axis under the lens.
 lathe(n,10,(x,h,z)=>at(x,h,-z),[[-.078,.91,0x364349],[-.104,.8,0xaec5c8],[-.135,0,0xf8f6e3]])
 lathe(n,8,f.pt,[[9.72,.092,0x364349],[9.84,.093,0x727e82],[9.87,.069,0x506169]])
 lathe(d,8,f.pt,[[10.339,.081,0x4c595f],[10.375,.081,0x738186],[10.403,0,0x8b999e]])
 for(let i=-2;i<=2;i++)f.box(n,2.78+.077*i,10.351,0,.024,.038,.22,0x536569)
}
