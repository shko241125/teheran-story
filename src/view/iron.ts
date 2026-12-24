import * as T from 'three'
import type {City} from '../city'
import {TAU,along,extent,lineLength,rng} from '../math'
import {Pool,lambert,texture,type Layers,type P3,type V4} from './mesh'

// UV rectangles are padded against neighbouring mipmaps. Source artwork
// and OpenGL tangent space normals are generated together by tools/iron.mjs.
const plateUV:V4[]=[
 [4,4,508,508],[515,3,1021,509],[2,518,510,800],
 [2,803,252,1021],[277,803,497,1021],[518,518,1018,1018]
].map(([x,y,u,v])=>[x/1024,1-v/1024,u/1024,1-y/1024])
export async function ironwork(layers:Layers,city:City){
 const [map,normalMap]=await Promise.all([texture('iron'),texture('iron-n',true)])
 const pool=new Pool(123),random=rng(17387)
 const mat=lambert({map,normalMap,alphaTest:.415,normalScale:new T.Vector2(.89,.89),polygonOffset:true,polygonOffsetFactor:-1.1,polygonOffsetUnits:-1.5})
 mat.onBeforeCompile=s=>{
  s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   diffuseColor.rgb*=1.08;
  `)
 }
 const place=(k:number,x:number,z:number,a:number,w:number,d:number,walk=false,c=0xffffff)=>{
  const t=Math.cos(a),s=Math.sin(a)
  const corner=(u:number,v:number):P3=>{
   const p=x+u*w*t-v*d*s,q=z+u*w*s+v*d*t
   return [p,city.height(p,q)+(walk?.12:k===5?.006:.015),q]
  }
  pool.at(x,z).quad(corner(-.5,.5),corner(.5,.5),corner(.5,-.5),corner(-.5,-.5),c,plateUV[k])
 }
 for(const [x,z] of [...city.data.trees,...city.planted]){
  if(extent(x,z)>327||city.onRoad(x,z,.72))continue
  const t=city.closest(x,z)
  if(!t||t.d>t.road.w*.5+5.1)continue
  const w=Math.min(1.53,(t.d-t.road.w*.5)*1.9)
  place(0,x,z,Math.atan2(t.dz,t.dx),w,w,true,random()>.38?0xffffff:0xdbded5)
 }
 const cross=(x:number,z:number,r:number)=>city.traffic.junctions.some(j=>Math.hypot(j.x-x,j.z-z)<(j.main?28:12)+r)
 for(const [i,road] of city.data.roads.entries()){
  if(road.c>3)continue
  const w=road.w*.5,l=lineLength(road.xy)
  const spacing=!i?15:road.c===1?18:28
  for(let n=0,s=i?8+random()*11:240;s<l-2;s+=spacing,n++){
   const [x,z]=along(road.xy,s),[u,v]=along(road.xy,s+1)
   if(extent(x,z)>351||i&&Math.abs(z-city.center(x))<24||cross(x,z,3))continue
   const dx=u-x,dz=v-z,a=Math.atan2(dz,dx)
   const hit=city.closest(x,z,road.c-1)
   if(hit&&hit.d<hit.road.w*.5+2)continue
   for(const sign of [-1,1]){
    const side=w*sign,off=(distance:number)=>[x-dz*distance,z+dx*distance] as const
    const [gx,gz]=off(side+sign*.69)
    if(city.onRoad(gx,gz,.47))continue
    if(road.c<3||random()>.46)place(2,...off(side-sign*.272),a,.866,.472)
    const [bx,bz]=off(side+sign*1.02)
    if(city.blocked(bx,bz,.49,false))continue
    if((n+sign)%6===0)place(3,bx,bz,a,.841,.747,true)
    else if(n%4===0&&random()>.59)place(4,gx,gz,a,.42,.42,true)
   }
   if(n%2===0||road.c>1){
    const shift=w*(.29+random()*.51)*(random()<.5?1:-1)
    place(1,x-dz*shift,z+dx*shift,random()*TAU,.788,.788)
   }
   if(random()>.58){
    const shift=(random()-.5)*w*1.13,length=Math.min(w*.7,1.21+random()*2.74)
    place(5,x+dx*1.6-dz*shift,z+dz*1.6+dx*shift,a+random()*TAU,length,length,false,0xdddfe3)
   }
  }
 }
 pool.finish(layers,mat,64)
}
