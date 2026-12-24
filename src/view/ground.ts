import * as T from 'three'
import type {City} from '../city'
import {parks} from '../content'
import {laneOffset} from '../city'
import {type XZ, clamp, lerp, rng, extent} from '../math'
import {type P3,Pool,Draw, Layers, lambert, texture} from './mesh'

export async function ground(layers:Layers,city:City,bytes:ArrayBuffer){
 const [street,lane,tile,stone,sNor,aNor,tNor]=await Promise.all([
  texture('street'),texture('lane'),texture('tile'),texture('stone'),
  texture('street-n',true),texture('lane-n',true),texture('tile-n',true)
 ])
 const surface=(map:T.Texture,factor:number,normal?:T.Texture,bump=.22)=>{
  const mat=new T.MeshLambertMaterial({map,color: new T.Color(factor,factor,factor),normalMap:normal||null,normalScale:new T.Vector2(bump,bump)})
  return mat
 }
 const road=surface(street,1.46,sNor,.34)
 road.onBeforeCompile=shader=>{
  shader.vertexShader='attribute float offsetZ; varying float roadAcross; varying vec3 groundAt;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n groundAt=position;roadAcross=offsetZ;')
  shader.fragmentShader='varying float roadAcross; varying vec3 groundAt;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   // On the boulevard, lanes are polished by two wheel paths. Variation is
   // anchored to world position so the pattern stays continuous across tiles.
   float u = abs(roadAcross);
   float ribbon = 1.0-smoothstep(15.9,17.2,u);
   float phase = (u-1.26) / 3.48;
   float rut = abs(abs(fract(phase)-.5)-.235);
   float tirePath = 1.0-smoothstep(.016,.18,rut);
   float dust = .94+.18*texture2D(map,groundAt.xz*.018).r*12.0;
   diffuseColor.rgb *= vec3(.925,.971,1.04) * dust * (1.0 - .20*tirePath*ribbon);
   diffuseColor.rgb *= 1.0 - .23*smoothstep(15.35,16.44,u)*ribbon;
   diffuseColor.rgb += vec3(.007,.009,.011);
  `)
 }
 const paving=surface(tile,2.54,tNor,.38),alley=surface(lane,1.0,aNor,.29)
 const grass=surface(stone,1.7);grass.color.setRGB(1.03,2.98,1.07)
 const curb=new T.MeshLambertMaterial({color:0xb3b4ad,side:T.DoubleSide})
 const mats=[paving,road,alley,grass,curb]
 const scales=[4.3,8.3,5.4,5.5,1]
 const view=new DataView(bytes)
 if(view.getUint32(0)!==0x54485231)throw new Error('지형 데이터 버전 오류')
 let ptr=8
 const count=view.getUint32(4,true)
 for(let i=0;i<count;i++){
  const x=view.getInt16(ptr,true),z=view.getInt16(ptr+2,true),m=view.getUint16(ptr+4,true)
  const nv=view.getUint16(ptr+6,true),ni=view.getUint32(ptr+8,true)
  ptr+=12
  const p=new Float32Array(nv*3),uv=new Float32Array(nv*2),offset=new Float32Array(nv)
  const data=new Int16Array(bytes,ptr,nv*3)
  ptr+=data.byteLength
  for(let k=0;k<nv;k++){
   const u=x+data[3*k]*.01,v=z+data[3*k+1]*.01
   p[k*3]=u;p[k*3+1]=data[3*k+2]*.002;p[k*3+2]=v
   uv[k*2]=u/scales[m];uv[k*2+1]=-v/scales[m]
   if(m===1)offset[k]=v-city.center(u)
  }
  const indices=new Uint16Array(bytes,ptr,ni)
  ptr+=indices.byteLength
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.BufferAttribute(p,3))
  geo.setAttribute('uv',new T.BufferAttribute(uv,2))
  if(m===1)geo.setAttribute('offsetZ',new T.BufferAttribute(offset,1))
  geo.setIndex(new T.BufferAttribute(indices,1));geo.computeVertexNormals()
  const obj=new T.Mesh(geo,mats[m])
  obj.receiveShadow=true;obj.matrixAutoUpdate=false
  layers.add(obj,x+80,z+80,m===4?111:565,115)
 }
 const backing=new T.Mesh(new T.PlaneGeometry(6500,4200),new T.MeshLambertMaterial({color:0x868e7f}))
 backing.rotation.x=-Math.PI/2;backing.position.y=-9;layers.scene.add(backing)
}
const paint=0xf1eee0,amber=0xffbe32,blue=0x3997d0
export class Markings {
 private lines=new Pool(176)
 private near=new Pool(96)
 private concrete=new Pool(140)
 private rng=rng(2389)
 constructor(private city:City,private layers:Layers){
  this.boulevard()
  this.sideRoads()
  this.crossings()
  this.medians()
  const mat=lambert({side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1.35,polygonOffsetUnits:-2})
  mat.onBeforeCompile=shader=>{
   shader.vertexShader='varying vec2 pos2;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n pos2=position.xz;')
   shader.fragmentShader='varying vec2 pos2;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec2 cell = floor(pos2*18.);
    float noise = fract(52.982*fract(dot(cell,vec2(.06711,.00584))));
    diffuseColor.rgb *= mix(1.,.72+noise*.38,1.-smoothstep(8.,40.,length(cameraPosition.xz-pos2)));
   `)
  }
  this.lines.finish(layers,mat,300);this.near.finish(layers,mat,110)
  this.concrete.finish(layers,lambert(),248,true)
 }
 point(x:number,z:number,dy=.012):P3{return [x,this.city.height(x,z)+dy,z]}
 stripe(x:number,z:number,dx:number,dz:number,l:number,w:number,col:number,close=false,dy=.012){
  const ux=dx*l/2,uz=dz*l/2,vx=-dz*w/2,vz=dx*w/2
  const d=(close?this.near:this.lines).at(x,z)
  d.quad(this.point(x-ux+vx,z-uz+vz,dy),this.point(x+ux+vx,z+uz+vz,dy),this.point(x+ux-vx,z+uz-vz,dy),this.point(x-ux-vx,z-uz-vz,dy),col)
 }
 arrow(x:number,z:number,dx:number,dz:number,branch=0){
  const draw=this.lines.at(x,z)
  const at=(u:number,v:number)=>this.point(x+dx*u-dz*v,z+dz*u+dx*v,.016)
  this.stripe(x-dx*.48,z-dz*.48,dx,dz,3.35,.205,paint)
  draw.tri(at(1.06,.59),at(2.55,0),at(1.06,-.59),paint)
  if(branch){
   draw.quad(at(-.95,0),at(-.4,branch*.6),at(-.12,branch*.6),at(-.6,0),paint)
   draw.tri(at(-.75,branch*.42),at(-.18,branch*1.30),at(.27,branch*.42),paint)
  }
 }
 zebra(x:number,z:number,dx:number,dz:number,width:number,w=4.8){
  const n=Math.floor((width-.52)/.94)
  for(let i=0;i<n;i++){
   const s=(i-(n-1)*.5)*.94
   this.stripe(x-dz*s,z+dx*s,dx,dz,w,.47,paint)
  }
 }
 private boulevard(){
  const city=this.city
  const cuts=city.junctions.map(j=>{
   const ends=j.approaches.filter(a=>a.side==='E'||a.side==='W').map(a=>(a.stop[0][0]+a.stop[1][0])*.5)
   return [Math.min(...ends),Math.max(...ends)] as XZ
  })
  const trim=(x:number,l:number)=>cuts.some(([a,b])=>x>=a-l&&x<=b+l)
  for(let x=-1570;x<1860;x+=5){
   const z=city.center(x),s=(city.center(x+2)-city.center(x-2))*.25
   for(const side of [-1,1]){
    if(!trim(x,2.5)){
     for(const y of [1.02,1.23])this.stripe(x,z+side*y,1,s,5.01,.113,amber)
     const bay=parks.some(p=>side===p.side&&(x-p.x)*p.side>=-35&&(x-p.x)*p.side<=19)
     this.stripe(x,z+side*15.99,1,s,bay?2.35:5.01,.12,bay?paint:amber)
     if(x%10===0){
      for(let i=1;i<=3;i++)this.stripe(x,z+side*(1.26+i*3.48),1,s,4.65,.145,paint)
      this.stripe(x,z+side*(11.95),1,s,4.65,.11,blue)
     }
     if(x%15===0){
      this.stripe(x,z+side*1.31,1,s,.19,.14,0xffb535,true,.024)
      this.stripe(x,z+side*16.1,1,s,.86,.46,0x333d42,true,.017)
      for(let i=0;i<7;i++)this.stripe(x-.32+i*.103,z+side*16.1,1,s,.039,.4,0x858584,true,.021)
     }
    }
   }
  }
  for(const [a,b] of cuts){
   const half=(b-a)*.5
   for(const west of [false,true]){
    const sign=west?-1:1,x=west?b:a,z=city.center(x)
    this.stripe(x,z+sign*8.53,1,0,.47,14.63,paint)
    if(half>11)this.zebra(x+sign*5.4,city.center(x+sign*5.4),1,0,32.2,5.4)
    else if(west)this.zebra((a+b)*.5,city.center((a+b)*.5),1,0,32.2,5.15)
    for(let k=0;k<4;k++){
     const pos=x-sign*17
     this.arrow(pos,city.center(pos)+sign*laneOffset(k),sign,0,k===0?-1:k===3?1:0)
     if(half>13){
      for(let l=1;l<4;l++){
       const h=x-sign*(4.9+(l-1)*8)
       if(k<3)this.stripe(h,city.center(h)+sign*(1.26+(k+1)*3.48),1,0,7.91,.15,paint)
      }
     }
    }
    if(half>13){
     for(let h=a+11;h<b-10;h+=4.5)
      this.stripe(h,city.center(h)+sign*8.22,1,0,1.32,.13,0xe3dbbd)
    }
   }
  }
  // Utility covers and the fine seams along the gutter.
  for(let x=-1400;x<1720;x+=27+19*this.rng()){
   if(trim(x,5))continue
   const z=city.center(x)+(this.rng()>.5?-1:1)*(5+10*this.rng())
   const draw=this.near.at(x,z)
   for(let i=0;i<12;i++){
    const a=i*Math.PI/6,b=a+Math.PI/6
    draw.tri(this.point(x,z,.016),this.point(x+Math.sin(a)*.36,z+Math.cos(a)*.36,.016),this.point(x+Math.sin(b)*.36,z+Math.cos(b)*.36,.016),0x404546)
   }
   for(let j=-3;j<=3;j++)this.stripe(x,z+j*.074,1,0,Math.sqrt(.074-j*j*.0055)*2,.018,0x737473,true,.021)
  }
 }
 private sideRoads(){
  const city=this.city
  city.data.roads.forEach((road,i)=>{
   if(!i||road.c>=4)return
   const w=road.w/2
   for(let j=1;j<road.xy.length;j++){
    const [a,b]=road.xy[j-1],[c,d]=road.xy[j]
    const l=Math.hypot(c-a,d-b)
    if(l<2.2)continue
    const dx=(c-a)/l,dz=(d-b)/l
    for(let s=0;s<l;s+=5){
     const step=Math.min(l-s,5),x=a+(s+step/2)*dx,z=b+(s+step/2)*dz
     if(extent(x,z)>410||Math.abs(z-city.center(x))<23)continue
     if(road.c<3&&city.traffic.junctions.some(q=>Math.hypot(x-q.x,z-q.z)<(q.main?32:11)))continue
     if(road.c<=2){
      for(const off of road.c===1?[-.14,.14]:[0])this.stripe(x-dz*off,z+dx*off,dx,dz,step+.01,.12,amber)
      if(s%10===0)for(let k=1;k<road.lanes;k++)for(const sign of [-1,1]){
       const u=w*k/road.lanes*sign
       this.stripe(x-dz*u,z+dx*u,dx,dz,step*.85,.13,paint)
      }
     }
     if(road.w>=5.7 && s>1 && s<l-4)for(const sign of [-1,1]){
      const u=(w-.34)*sign
      this.stripe(x-dz*u,z+dx*u,dx,dz,step+.01,.1,road.c===1?paint:amber)
     }
    }
   }
  })
 }
 private crossings(){
  for(const [x,z,angle,w] of this.city.data.cross)if(Math.abs(z-this.city.center(x))>18)this.zebra(x,z,Math.cos(angle),Math.sin(angle),w,Math.min(4,w*.41))
  for(const j of this.city.traffic.junctions)for(const a of j.approaches){
   if(j.main&&(a.side==='W'||a.side==='E'))continue
   const [p,q]=a.stop,x=(p[0]+q[0])/2,z=(p[1]+q[1])/2
   const closest=this.city.closest(x,z,2)
   if(!closest||closest.i===0)continue
   const {w}=closest.road,dir=(j.x-x)*closest.dx+(j.z-z)*closest.dz>0?1:-1
   const dx=closest.dx*dir,dz=closest.dz*dir
   const u=closest.x,v=closest.z
   this.stripe(u-dz*w*.24,v+dx*w*.24,dx,dz,.42,w*.467,paint)
   if(Math.hypot(j.x-x,j.z-z)>11)this.zebra(u+dx*4.3,v+dz*4.3,dx,dz,w,3.65)
   if(w>9)this.arrow(u-dx*11-dz*w*.25,v-dz*11+dx*w*.25,dx,dz)
  }
 }
 private medians(){
  for(const [a,b] of this.city.data.refuges){
   for(let u=a;u<b;u+=3.1){
    const w=Math.min(b-u,3.1),x=u+w*.5,z=this.city.center(x),angle=Math.atan((this.city.center(x+1)-this.city.center(x-1))/2)
    const y=this.city.height(x,z)
    const draw=this.concrete.at(x,z)
    draw.box(x,y-.031,z,w+.03,.328,1.65,0xb3b2ac,angle)
    if(x-a>4&&b-x>4){
     draw.box(x,y+.112,z,w+.04,.16,1.24,0x617647,angle)
    }else if(x-a<1.7||b-x<1.7){
     for(const r of [-.5,.5]){
      draw.box(x,y+.34,z+r,.12,.64,.12,0xf28029)
      draw.box(x,y+.52,z+r,.125,.068,.125,0xe8e8d9)
     }
    }
   }
  }
 }
}

