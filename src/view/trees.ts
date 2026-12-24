import * as T from 'three'
import type {City} from '../city'
import {rng,extent} from '../math'
import {Layers,Pool,texture,lambert,type V4} from './mesh'

export async function foliage(layers:Layers,city:City){
 const tex=await Promise.all([texture('leaf0'),texture('leaf1')])
 const foliage=[new Pool(144),new Pool(144)],trunks=new Pool(104),garden=new Pool(104)
 const rand=rng(9407)
 const variants=[0xf7ffda,0xd5f7c5,0xfaffb0,0xe3ffc1,0xe7f6e1]
 for(const [x,z,kind,scale] of [...city.data.trees,...city.planted]){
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
   bin.wall([x-u,z-v],[x+u,z+v],y+low,y+high,col,uv)
  }
  if(extent(x,z)>410)continue
  const trunk=trunks.at(x,z)
  trunk.pole(x,y-.12,z,low+.55,.188*scale,.124*scale,rand()>.5?0x675342:0x6a604e,7)
  for(let i=0;i<3;i++){
   const b=a+i*2.09,dx=Math.cos(b)*.38*scale,dz=Math.sin(b)*.38*scale
   const p=(t:number,s:number):[number,number,number]=>[x+t*dx-dz*s,y+low-.5+t*1.17,z+t*dz+dx*s]
   trunk.quad(p(0,-.24),p(0,.24),p(1.35,.1),p(1.35,-.1),0x645343)
  }
  if(!median&&Math.abs(z)<38){
   const d=garden.at(x,z)
   d.box(x,y-.02,z,1.47,.105,1.44,0x494943)
   for(const s of [-1,1])d.box(x+.67*s,y+.03,z,.114,.12,1.43,0xa4a19b)
   if(rand()>.28)for(let j=-2;j<=2;j++)d.box(x+j*.24,y+.07,z,.084,.032,1.28,0x7b7972)
  }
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
  foliage[i].finish(layers,m,410,true)
 }
 trunks.finish(layers,lambert({side:T.DoubleSide}),245,true)
 garden.finish(layers,lambert(),102)
}
