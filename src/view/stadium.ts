import {TAU,type XZ} from '../math'
import {bar,Draw,type P3,frame} from './mesh'

// OSM footprint rings and playing surfaces are shipped separately under
// ODbL in city/venues.json. Rake, seats, cladding and heights are artistic.
type Way='stadium'|'aperture'|'stands'|'track'|'pitch'|'baseball'|'ballfield'|'outfield'|'infield'|'dirt'|'gym'|'school'|'pool'|'practice'|'south'|'samseong'|'bongeun'|'cheongdam1'
export type Venues={rings:Record<Way,XZ[]>}
const flood=0xf6f5df,white=0xe8e7de,steel=0x839197

// Sample each ring along the same spoke. The outfield fence and the
// football track are very different shapes from their outer stands.
function spokes(poly:XZ[],x:number,z:number,n:number){
 const pts:XZ[]=[]
 for(let k=0;k<n;k++){
  const t=k*TAU/n,c=Math.cos(t),s=Math.sin(t)
  let r=Infinity
  for(let i=0;i<poly.length;i++){
   const [ax,az]=poly[i],[bx,bz]=poly[(i+1)%poly.length]
   const dx=bx-ax,dz=bz-az,det=dx*s-dz*c
   if(Math.abs(det)<1e-7)continue
   const d=((x-ax)*s-(z-az)*c)/det
   if(d<-.00001||d>1.00001)continue
   const len=(ax-x+d*dx)*c+(az-z+d*dz)*s
   if(len>0&&len<r)r=len
  }
  if(!Number.isFinite(r))throw Error('Jamsil surface does not surround its anchor')
  pts.push([x+c*r,z+s*r])
 }
 pts.push(pts[0])
 return pts
}
const tween=([x,z]:XZ,[u,v]:XZ,t:number,h:number):P3=>[x+(u-x)*t,h,z+(v-z)*t]
function bowl(d:Draw,r:Venues['rings'],ball:boolean){
 const n=72
 const [x,z]=ball?[2269.59,-72.96]:[2490,-425]
 const outer=spokes(ball?r.baseball:r.stadium,x,z,n)
 const inner=spokes(ball?r.ballfield:r.track,x,z,n)
 const halo=ball?null:spokes(r.aperture,x,z,n)
 const tier=ball?null:spokes(r.stands,x,z,n)
 const phase=(k:number)=>Math.cos(k*TAU/n+(ball?.85:1.322))
 const y=ball?1.86:2.6
 const rim=(k:number)=>{
  const q=phase(k)
  return y+(ball?(q<-.32?13.1:q<-.17?17.5:24.5):27.3-3.37*q*q)
 }
 const sample=(i:number,f:number,h:number)=>tween(inner[i],outer[i],f,h)
 const edge=(i:number,f:number,h:number):P3=>{
  if(!tier)return sample(i,f,h)
  return f<.42?tween(inner[i],tier[i],f/.42,h):tween(tier[i],outer[i],(f-.42)/.58,h)
 }
 const seat=ball?[0x377267,0x478276,0x3d6a81,0xa27f72,0xb97d5c,0x9d473e]:[0x306380,0x44779a,0x4c8bb0,0x3676a0,0x5e8fa4,0x345d82]
 for(let i=0;i<n;i++){
  const at=(k:number,f:number,h:number)=>sample(k,f,y+(rim(k)-y)*h)
  const band=(u:number,h:number,v:number,q:number,c:number)=>{
   d.quad(at(i+1,u,h),at(i,u,h),at(i,v,q),at(i+1,v,q),c)
  }
  band(.694,-.52,.705,.925,0x525e67)
  band(.71,-.52,.747,.36,0x737672)
  band(.747,.36,.881,.49,0xaba8a1)
  band(.881,.49,.886,.56,0x53595b)
  band(.886,.56,.939,.595,0xc6beb7)
  band(.939,.595,.949,.677,0x7e827e)
  band(.949,.677,.975,.756,0x999c95)
  band(.975,.756,.975,.85,0x535d62)
  band(.975,.85,1,1,0xc3c3b9)
  band(1,1,.923,1.02,0xcfd1c5)
  if(i%2===0){
   const p=at(i,.921,.01)
   d.pole(p[0],-2,p[2],rim(i),1.26,2.24,0xb9b5a6,6)
   if(!ball){
    bar(d,at(i,.83,-.14),at(i,.99,.845),1.76,0xc4c8c1)
   }
  }
  // Two terraces wrapped around the actual field, separated by a
  // pedestrian concourse and divided by radial access aisles.
  const row=(k:number,f:number,dh:number)=>edge(k,.018+.9*f,y+(rim(k)-y-.75)*f+dh)
  for(let j=0;j<6;j++){
   const f=j/6,q=(j+1)/6
   const col=i%9===0?0xc7c5ba:seat[j]
   d.quad(row(i+1,q,.59),row(i,q,.59),row(i,f+.019,.82),row(i+1,f+.019,.82),col)
   d.quad(row(i+1,f+.019,.82),row(i,f+.019,.82),row(i,f,.59),row(i+1,f,.59),j===3?0x2b4555:0xbcb9aa)
  }
  if(i%3===0)bar(d,row(i,0,.99),row(i,.975,.975),.337,white)
  const foul=ball&&phase(i)>.46
  if(halo||foul){
   const arch=(k:number,f:number,h:number):P3=>{
    const top=(ball?rim(k)+5:44-4.52*Math.cos(k*TAU*2/n+2.644))+h
    return halo?tween(halo[k],outer[k],f,top):sample(k,.596+f*.412,top)
   }
   const panel=(u:number,h:number,v:number,q:number,c:number)=>{
    d.quad(arch(i+1,u,h),arch(i,u,h),arch(i,v,q),arch(i+1,v,q),c)
   }
   panel(1.034,-9,1.041,-6,0x6b797d)
   panel(1.041,-6,.88,-2.1,0xa5acaa)
   panel(.88,-2.1,.68,.3,0xc2c7bf)
   panel(.68,.3,.235,1.9,i%9===0?0xb3bbc2:0xe1e0d6)
   panel(.235,1.9,0,1.96,i%4===0?0x9aabb3:0xcdcec4)
   panel(0,1.96,0,-.19,0x5e7481)
   if(i%2===0){
    bar(d,arch(i,.965,-3.5),arch(i,.274,1.83),.392,0x81919b)
    bar(d,arch(i,.274,1.83),arch(i,.01,2.01),.34,0x849498)
    bar(d,at(i,.945,.61),arch(i,.96,-3),1.188,0xd2cfc9,5)
   }
  }
 }
 if(ball){
  for(let i=0;i<6;i++){
   const k=(2+12*i)%n,[u,,v]=sample(k,.844,0)
   const a=Math.atan2(u-x,z-v),f=frame(u,0,v,a)
   d.pole(u,1,v,46,.96,.53,steel,7)
   f.box(d,0,47,0,13.67,6.77,.99,0x65737a)
   for(let j=0;j<3;j++)for(const s of [-1,1]){
    f.box(d,s*3.16,45.16+j*1.97,.53,5.84,1.58,.36,flood)
   }
  }
  // The scoreboard faces home plate from beyond centre field.
  const f=frame(2218.52,0,-3.5,.689)
  for(const s of [-1,1])f.box(d,s*12.1,11,0,1.77,18,1.97,steel)
  f.box(d,0,23,0,34,15.6,1.44,0x1e3340)
  f.box(d,0,23,.746,32.7,14,.44,0x246674)
  f.box(d,0,29.1,.984,32.6,1.43,.22,0x90c3c7)
  for(let i=0;i<5;i++)f.box(d,9,18.4+i*2,1.02,10.35,.83,.123,0xb4cb82)
  d.roof(r.ballfield,y+.136,0xa16e4b)
  d.roof(r.dirt,y+.228,0xb57049)
  d.roof(r.outfield,y+.396,0x367536)
  d.roof(r.infield,y+.506,0x488d49)
  d.pole(2285.5,y+.515,-91.45,.33,4.32,4.32,0xc48e66,16)
  for(let i=0;i<16;i++){
   const pt=(j:number):P3=>[2285.5+Math.sin(j*Math.PI/8)*4.32,y+.875,-91.45+Math.cos(j*Math.PI/8)*4.32]
   d.tri([2285.5,y+.875,-91.45],pt(i),pt(i+1),0xc48e66)
  }
  const plate:P3=[2298.4,y+.68,-106.16]
  for(const [u,v] of [[2202.5,-89.6],[2310,-8.2]]){
   bar(d,plate,[u,y+.61,v],.285,white)
   d.pole(u,y+.2,v,19,.32,.245,0xffc427,6)
  }
  for(const [u,v] of [[2298,-106],[2301,-82],[2276,-77],[2272,-102]])d.box(u,y+.69,v,1.22,.28,1.22,white,-.153)
 }else{
  d.roof(r.track,y+.25,0xa4503e)
  const line=(i:number,s:number)=>tween(inner[i],[x,z],s,y+.4)
  for(let j=0;j<7;j++)for(let i=0;i<n;i++){
   const a=.018+j*.02
   d.quad(line(i+1,a),line(i,a),line(i,a+.0043),line(i+1,a+.0043),0xe8ab8d)
  }
  football(d,2487.57,-423.89,y+.61,105,68,-1.32163)
 }
}


function football(d:Draw,x:number,z:number,y:number,w:number,h:number,a:number){
 const f=frame(x,y,z,a)
 for(let i=0;i<10;i++){
  const u=w*(i/10-.5),v=u+w/10
  d.quad(f.pt(u,0,h*.5),f.pt(v,0,h*.5),f.pt(v,0,-h*.5),f.pt(u,0,-h*.5),i%2?0x3c8043:0x447b40)
 }
 const line=(u:number,v:number,b:number,e:number)=>bar(d,f.pt(u,.198,v),f.pt(b,.198,e),.224,white)
 line(0,-h*.5,0,h*.5)
 for(let i=0;i<21;i++){
  const t=i*TAU/21,q=(i+1)*TAU/21
  line(Math.cos(t)*9.15,Math.sin(t)*9.15,Math.cos(q)*9.15,Math.sin(q)*9.15)
 }
 for(const s of [-1,1]){
  const goal=w*.5*s
  line(-w*.5,s*h*.5,w*.5,s*h*.5)
  line(goal,-h*.5,goal,h*.5)
  for(const [depth,spread] of [[16.5,20.16],[5.5,9.16]]){
   const u=goal-depth*s
   line(u,-spread,u,spread)
   for(const k of [-1,1])line(u,k*spread,goal,k*spread)
  }
  for(const k of [-1,1])bar(d,f.pt(goal,0,k*3.66),f.pt(goal,2.44,k*3.66),.196,white)
  bar(d,f.pt(goal,2.44,-3.66),f.pt(goal,2.44,3.66),.196,white)
 }
}

function gym(d:Draw,poly:XZ[],x:number,z:number,y:number,height:number){
 // Drum with an overhanging metal dome and roof lantern.
 const n=36,shape=spokes(poly,x,z,n)
 for(let i=0;i<n;i++){
  const at=(j:number,f:number,h:number)=>tween([x,z],shape[j],f,y+height*h)
  const wall=(a:number,h:number,b:number,q:number,col:number)=>{
   d.quad(at(i+1,a,h),at(i,a,h),at(i,b,q),at(i+1,b,q),col)
  }
  wall(.84,-.12,.894,.28,0x93948d)
  wall(.894,.28,.925,.615,i%2?0x697d86:0x435464)
  wall(.925,.615,1.028,.599,0x5c6367)
  wall(1.028,.599,1.021,.732,0x83929d)
  wall(1.021,.732,.778,.862,i%6?0xc1c5be:0x99a3a3)
  wall(.778,.862,.28,.954,0xc6cbc7)
  wall(.28,.954,.27,1,0x779099)
  d.tri(at(i+1,.27,1),at(i,.27,1),[x,y+height,z],white)
  if(i%2===0)bar(d,at(i,.9,0),at(i,.995,.726),1.46,0xc3bda7)
 }
}

function bridge(d:Draw,p:XZ[],x:number,z:number,h:number,w:number,l:number,a:number){
 d.roof(p,h,0x8b9092)
 const f=frame(x,h,z,a)
 f.box(d,0,-1.17,0,l,2.23,w*.96,0x657076)
 f.box(d,0,.056,0,l,.123,w*.93,0x565e63)
 for(const s of [-1,1]){
  f.box(d,0,.516,s*w*.486,l,1,.734,0xc9c8bb)
  f.box(d,0,.16,s*.212,l,.14,.174,0xe1b946)
  for(let i=-3;i<=3;i++){
   const u=l*i*.135
   f.box(d,u,-9.61,s*w*.268,3.75,16,4.11,0x8f8f8b)
   f.box(d,u,-3.02,s*w*.218,4.65,2.13,w*.483,0x8f8d85)
   const t=f.pt(u,.12,s*w*.468)
   d.pole(t[0],t[1],t[2],9.27,.137,.106,steel,5)
   f.box(d,u,9.37,s*(w*.468-1.6),.323,.324,3.61,steel)
  }
 }
}
export function stadiums(d:Draw,{rings:r}:Venues){
 bowl(d,r,false)
 bowl(d,r,true)
 gym(d,r.gym,2767.43,-358.53,.18,35)
 gym(d,r.school,2556.38,34.93,-2.17,29.35)
 // No team names, commercial signage or copied textures.
 d.roof(r.pool,20.34,0xb3b8b8)
 d.box(2711,8.48,-175,162,21.5,77,0xa8afac,.24)
 for(let j=-4;j<=4;j++){
  const f=frame(2711,20,-175,.24)
  f.box(d,16.35*j,0,0,6.01,1.66,66,0x668191)
 }
 d.box(2383.45,3.057,-614.725,163,3,86,0xa46a57,-.558)
 d.roof(r.practice,4.81,0x418655)
 football(d,2383.45,-614.725,5,100,63,-.558)
 d.roof(r.south,1.31,0x4a8558)
 football(d,2194.895,171.98,1.67,103,67,.18675)
 bridge(d,r.samseong,1960.73,28.15,2.84,34.6,260.42,.16607)
 bridge(d,r.bongeun,2104.95,-543.57,2.45,25.85,252.95,.24712)
 bridge(d,r.cheongdam1,2162.05,-830.9,3.16,24,391.41,.48298)
}
