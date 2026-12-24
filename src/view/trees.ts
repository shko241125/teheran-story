import * as T from 'three'
import type {Grove} from './canopy'
import type {City,WorldData} from '../city'
import {rng,extent,lineLength,along} from '../math'
import {Layers,Pool,texture,lambert,type V4} from './mesh'

// Decorative verge outside the collision boundary. It extends existing
// rows only where the source tree point layer has no nearby sample.
function approaches(city:City){
 const trees:WorldData['trees']=[],r=rng(42012)
 for(const road of city.data.roads.slice(0,6)){
  const length=lineLength(road.xy)
  for(let s=7;s<length-2;s+=10+r()*4){
   const [x,z]=along(road.xy,s)
   const d=extent(x,z)
   if(d<298||d>505)continue
   const [u,v]=along(road.xy,s+1)
   for(const sign of [-1,1]){
    const offset=sign*(road.w*.5+2.12)
    const a=x-(v-z)*offset,b=z+(u-x)*offset
    if(extent(a,b)<305||city.onRoad(a,b,1.39)||city.blocked(a,b,2.12,false))continue
    if(city.data.trees.some(([tx,tz])=>(a-tx)**2+(b-tz)**2<52))continue
    trees.push([a,b,r()<.65?3:2,.84+r()*.21])
   }
  }
 }
 return trees
}

export async function foliage(layers:Layers,city:City,wood:Grove){
 const tex=await Promise.all([texture('leaf0'),texture('leaf1')])
 const foliage=[new Pool(144,true),new Pool(144,true)],trunks=new Pool(104,true)
 const rand=rng(9407)
 const variants=[0xf7ffda,0xd5f7c5,0xfaffb0,0xe3ffc1,0xe7f6e1]
 for(const [x,z,kind,scale] of [...city.data.trees,...city.planted,...approaches(city)]){
  const type=kind===2?0:kind===3?1:rand()>.78?1:0
  const a=rand()*Math.PI
  const h=scale*(type?7.6:9.15)*(.91+rand()*.15)
  const w=h*(type?1.09:.88+rand()*.095)
  const median=Math.abs(city.center(x)-z)<1.7
  const y=city.height(x,z)+(median?.16:.08)
  const bin=foliage[type].at(x,z)
  const col=variants[kind?kind:Math.floor(rand()*variants.length)]
  const cut=type?.374:.293
  const low=h*(type?.247:.243)
  const high=h*1.06
  const start=Math.floor(rand()*3)
  for(let j=0;j<3;j++){
   const alpha=a+j*Math.PI/3
   const k=(start+j)%3
   const width=w*(type?1:1.04)
   const u=Math.cos(alpha)*width*.5,v=Math.sin(alpha)*width*.5
   const uv:V4=[(k+.012)/3,cut,(k+.988)/3,type?.884:.977]
   bin.wall([x-u,z-v],[x+u,z+v],y+low,y+high,col,uv,[x,z,0,0])
  }
  if(extent(x,z)>518)continue
  if(extent(x,z)<410)wood.plant(type,x,y,z,h,a,col)
  const trunk=trunks.at(x,z),j=trunk.extra.length
  trunk.pole(x,y-.12,z,low+.55,.188*scale,.124*scale,rand()>.5?0x675342:0x6a604e,7)
  for(let i=0;i<3;i++){
   const b=a+i*2.09,dx=Math.cos(b)*.38*scale,dz=Math.sin(b)*.38*scale
   const p=(t:number,s:number):[number,number,number]=>[x+t*dx-dz*s,y+low-.5+t*1.17,z+t*dz+dx*s]
   trunk.quad(p(0,-.24),p(0,.24),p(1.35,.1),p(1.35,-.1),0x645343)
  }
  for(let q=j;q<trunk.extra.length;q+=4){trunk.extra[q]=x;trunk.extra[q+1]=z}
  if(!median&&Math.abs(z)<38)rand() // Retain the sequence of orientations after moving guards into iron.ts.
 }
 for(let i=0;i<2;i++){
  const map=tex[i]
  map.wrapS=T.ClampToEdgeWrapping;map.anisotropy=2
  const m=lambert({map,side:T.DoubleSide,alphaTest:.42})
  // Keep a rounded canopy normal so the three baked views receive light
  // consistently. The source captures already include leaf-level occlusion.
  m.onBeforeCompile=shader=>{
   shader.vertexShader=shader.vertexShader.replace('#include <beginnormal_vertex>',`
    #include <beginnormal_vertex>
    objectNormal=normalize(vec3(.08,1.,.09));
   `)
   shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',`
    #include <normal_fragment_begin>
    if(!gl_FrontFacing) normal=-normal;
   `).replace('#include <color_fragment>',`
    #include <color_fragment>
    diffuseColor.rgb*=vec3(1.42,1.71,1.08);
    totalEmissiveRadiance+=diffuseColor.rgb*.35;
   `)
  }
  foliage[i].finish(layers,m,552,true)
  wood.far(m,layers)
 }
 const poles=lambert({side:T.DoubleSide})
 trunks.finish(layers,poles,288,true)
 wood.far(poles,layers)
}
