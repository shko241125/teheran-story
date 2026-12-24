import * as T from 'three'
import {CARS} from '../drive'
import {type TrafficCar} from '../traffic'
import {trafficShade} from './occlusion'
import {cache,mats} from './assets'
import {Draw} from './mesh'
import {clamp} from '../math'
import vert from './fleet.glsl?raw'
import frag from './fleet-frag.glsl?raw'

function surface(w:number,h:number,draw:(c:CanvasRenderingContext2D)=>void){
 const canvas=document.createElement('canvas')
 canvas.width=w;canvas.height=h;draw(canvas.getContext('2d')!)
 const m=new T.CanvasTexture(canvas)
 m.colorSpace=T.SRGBColorSpace;m.anisotropy=4;m.flipY=false
 return m
}
function labels(){
 const plate=surface(2048,1024,c=>{
  c.textAlign='center';c.textBaseline='middle'
  const syllables=['빛','별','숲','해','봄','결','섬','솔']
  for(let n=0;n<512;n++){
   const x=n%16*128,y=Math.floor(n/16)*32,cab=n>=480
   c.fillStyle='#131d2a';c.fillRect(x,y,128,32)
   c.fillStyle=cab?'#ffd64c':'#ecf2ee';c.fillRect(x+3,y+3,122,26)
   c.fillStyle=cab?'#c58e2d':'#25528f';c.fillRect(x+3,y+3,6,26)
   c.fillStyle='#13202e';c.font='860 21px THRKR, sans-serif'
   const unit=11+n*13%77,digits=String((n*179+3165)%10000).padStart(4,'0')
   c.fillText(unit+(cab?'달':syllables[n%8])+' '+digits,x+67,y+16.5,109)
  }
 })
 const stripe=surface(512,98,c=>{
  c.fillStyle='#1b2730';c.fillRect(0,73,512,12)
  c.fillStyle='#f2ecdb';c.fillRect(0,86,512,5)
  c.fillStyle='#192939';c.font='910 44px THRKR, sans-serif'
  c.fillText('마루택시',54,58,170)
  c.font='820 28px THRKR, sans-serif';c.fillText('M A R U',277,40,136)
  c.font='760 15px THRKR, sans-serif';c.fillText('S E O U L    T A X I',277,60)
  for(let i=0;i<8;i++){
   c.fillRect(432+i*9,35+9*(i%2),9,9)
   c.fillRect(432+i*9,53+9*(i%2),9,9)
  }
 })
 const taxi=surface(768,128,c=>{
  c.fillStyle='#f8ffcb';c.fillRect(0,0,512,128)
  c.fillStyle='#133439';c.textAlign='center';c.font='940 111px THRKR, sans-serif'
  c.fillText('T A X I',256,105,430)
  c.fillStyle='#112725';c.fillRect(512,0,256,128)
  c.fillStyle='#8cffbc';c.font='920 105px THRKR, sans-serif';c.fillText('빈차',640,101,207)
 })
 taxi.flipY=true
 return {plate,stripe,taxi}
}

const panels=[
 new T.Vector4(-.806,.264,1.248,.206),new T.Vector4(-.976,.235,1.337,.174),new T.Vector4(-1.169,-.31,1.201,.246)]
const pivots=[
 new T.Vector4(.753,.325,-1.22,1.34),new T.Vector4(.8,.35,-1.45,1.43),new T.Vector4(.83,.36,-1.595,1.525)]
const tint=new T.Color()
type Decals=ReturnType<typeof labels>
const attr=(cap:number)=>new T.InstancedBufferAttribute(new Float32Array(cap*4),4).setUsage(T.DynamicDrawUsage)
class ModelGroup{
 readonly mesh:T.InstancedMesh
 private readonly shade:T.InstancedMesh
 private ride:T.InstancedBufferAttribute
 private option:T.InstancedBufferAttribute
 count=0
 constructor(private kind:number,private limit:number,scene:T.Object3D,maps:Decals){
  const src=cache.get('traffic')!.scene.getObjectByName(CARS[kind].id) as T.Mesh
  const geo=src.geometry.clone()
  geo.setAttribute('partID',geo.getAttribute('uv1'))
  geo.deleteAttribute('uv1')
  this.ride=attr(limit);this.option=attr(limit)
  geo.setAttribute('ride',this.ride);geo.setAttribute('option',this.option)
  let details:T.Texture|null=null
  mats(cache.get(CARS[kind].id)!.scene,(_,mat)=>{
   if(mat.name==='Graphics')details=mat.map
  })
  const mat=new T.MeshStandardMaterial({vertexColors:true,name:'Traffic',roughness:.37,metalness:.27,envMapIntensity:1.08})
  mat.customProgramCacheKey=()=>'traffic-v1'
  mat.onBeforeCompile=s=>{
   Object.assign(s.uniforms,{
    wheelCenters:{value:pivots[kind]},panelEdges:{value:panels[kind]},atlasScale:{value:kind===2?2:1},
    carDetails:{value:details},cityTags:{value:maps.plate},taxiMarks:{value:maps.stripe}
   })
   s.vertexShader=s.vertexShader.replace('#include <color_pars_vertex>','#include <color_pars_vertex>\n'+vert)
    .replace('#include <color_vertex>','applyTraffic();')
    .replace('#include <beginnormal_vertex>','mat3 wheelTransform=spin();vec3 objectNormal=wheelTransform*normal;')
    .replace('#include <begin_vertex>',`vec3 hub=pivot();
     vec3 transformed=partID.y<.5?position:(wheelTransform*(position-hub)+hub);`)
   s.fragmentShader=frag+s.fragmentShader
    .replace('#include <color_fragment>','#include <color_fragment>\nfleetGraphics(diffuseColor.rgb);')
    .replace('#include <roughnessmap_fragment>','float roughnessFactor=fleetInfo.y;')
    .replace('#include <metalnessmap_fragment>','float metalnessFactor=fleetInfo.z;')
    .replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=fleetGlow;')
  }
  const mesh=this.mesh=new T.InstancedMesh(geo,mat,limit)
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.setColorAt(0,tint)
  mesh.instanceColor!.setUsage(T.DynamicDrawUsage)
  mesh.castShadow=true;mesh.receiveShadow=true
  this.shade=trafficShade(kind,mesh)
  mesh.frustumCulled=false;mesh.count=0;scene.add(mesh,this.shade)
 }
 add(m:T.Matrix4,v:TrafficCar,n:number,cab:boolean,time:number){
  if(this.count===this.limit)return false
  const i=this.count++
  const age=v.direction*v.coord/CARS[this.kind].r
  const intent=(v.intent||0)-v.yield
  const shift=Math.abs(intent)>.08?Math.sign(intent)*v.direction:0
  const flash=(time*1.55+v.phase)%1<.51?shift:0
  const turn=shift*clamp(Math.abs(intent)*.12,0,.234)
  const tag=cab?480+n%32:n%480
  this.mesh.setColorAt(i,tint.setHex(cab?0xff8832:v.tint))
  this.mesh.setMatrixAt(i,m)
  this.ride.setXYZW(i,Math.cos(age),-Math.sin(age),v.stop?1:0,flash)
  this.option.setXYZW(i,tag,+cab,-turn,v.phase)
  return true
 }
 flush(){
  this.shade.count=this.mesh.count=this.count
  this.shade.visible=this.mesh.visible=this.count>0
  if(this.count){
   this.mesh.instanceMatrix.needsUpdate=true;this.mesh.instanceColor!.needsUpdate=true
   this.ride.needsUpdate=true;this.option.needsUpdate=true
  }
  this.count=0
 }
}


function signbox(){
 const base=new Draw()
 base.box(0,1.396,.027,.504,.068,.26,0x1f252c)
 base.box(0,1.43,.027,.565,.033,.235,0x1a272e)
 base.box(0,1.458,.027,.55,.039,.214,0x394656)
 const bottom=1.467,top=1.587
 const front=-.076,back=.13
 base.quad([-.274,bottom,back],[.274,bottom,back],[.213,top,back],[-.213,top,back],0xedbd42)
 base.quad([.274,bottom,front],[-.274,bottom,front],[-.213,top,front],[.213,top,front],0xedbd42)
 base.box(0,1.59,.027,.425,.014,.202,0xeaeed9)
 const faces=new Draw()
 faces.wall([-.211,back+.0015],[.211,back+.0015],bottom+.005,top-.005,0xffffff,[.004,.005,.662,.995])
 faces.wall([.211,front-.0015],[-.211,front-.0015],bottom+.005,top-.005,0xffffff,[.004,.005,.662,.995])
 for(const s of [-1,1]){
  const a=.027+s*.104,b=.027-s*.104
  faces.quad([s*.274,bottom,a],[s*.274,bottom,b],[s*.213,top,b],[s*.213,top,a],0xffffff,[.674,.02,.993,.98])
 }
 return {base:base.make(),faces:faces.make()}
}
export function isCab(v:TrafficCar){
 return v.kind===1&&(v.tint===0xff8522||v.tint===0xd54a21||v.tint===0xa9c1be)
}
let sharedDecals:Decals|undefined
export class CityCars{
 readonly groups:ModelGroup[]
 private cabs:T.InstancedMesh[]=[]
 private total=0
 private index=new WeakMap<TrafficCar,number>()
 constructor(scene:T.Object3D,all:TrafficCar[]){
  const atlas=sharedDecals??=labels()
  this.groups=CARS.map((_,i)=>new ModelGroup(i,32,scene,atlas))
  const g=signbox()
  const foot=new T.InstancedMesh(g.base,new T.MeshStandardMaterial({vertexColors:true,roughness:.47}),24)
  const top=new T.InstancedMesh(g.faces,new T.MeshBasicMaterial({map:atlas.taxi,toneMapped:false}),24)
  this.cabs=[foot,top]
  for(const v of this.cabs){v.frustumCulled=false;v.count=0;scene.add(v)}
  let normal=0,cab=0
  for(const v of all)this.index.set(v,isCab(v)?cab++:normal++)
 }
 insert(m:T.Matrix4,v:TrafficCar,distanceSq:number,maximum:number,t:number){
  const cab=isCab(v)
  if(cab&&this.total<24&&distanceSq<124*124){
   for(const mesh of this.cabs)mesh.setMatrixAt(this.total,m)
   this.total++
  }
  if(distanceSq>maximum*maximum)return false
  return this.groups[v.kind].add(m,v,this.index.get(v)||0,cab,t)
 }
 flush(){
  for(const g of this.groups)g.flush()
  for(const mesh of this.cabs){
   mesh.count=this.total;mesh.visible=this.total>0
   if(this.total)mesh.instanceMatrix.needsUpdate=true
  }
  this.total=0
 }
}
