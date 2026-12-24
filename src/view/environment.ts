import * as T from 'three'
import {clamp,rng} from '../math'
import {texture,Layers} from './mesh'
import type {City} from '../city'
import {Architecture} from './buildings'
import {ground,Markings} from './ground'
import {Streetscape} from './furniture'
import {UrbanLight} from './light'
import {foliage} from './trees'

const sunVector=new T.Vector3(.5,1.675,1.).normalize()
export class District {
 readonly lighting=new UrbanLight()
 readonly scene=new T.Scene()
 readonly camera=new T.PerspectiveCamera(58,1,.19,1350)
 readonly layers=new Layers(this.scene)
 readonly lit={value:10000}
 readonly clock={value:0}
 readonly sun=new T.DirectionalLight(0xffeed3,3.43)
 readonly hemi=new T.HemisphereLight(0xd0e3ff,0xbdab92,1.46)
 readonly renderer:T.WebGLRenderer
 readonly sky=new T.Group()
 fixtures!:Streetscape
 architecture!:Architecture
 quality=2
 pixelCap=1.45
 constructor(public canvas:HTMLCanvasElement,readonly city:City){
  const renderer=this.renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance',stencil:false})
  renderer.outputColorSpace=T.SRGBColorSpace
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.02
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  this.scene.background=new T.Color(0xc6dfef)
  this.scene.fog=new T.FogExp2(0xc1d9ea,.00232)
  this.scene.add(this.sun,this.hemi,this.sun.target,this.sky)
  this.sun.castShadow=true
  const shadow=this.sun.shadow
  shadow.mapSize.set(2048,2048)
  shadow.camera.near=.5;shadow.camera.far=322
  const reach=49
  shadow.camera.left=-reach;shadow.camera.right=reach;shadow.camera.bottom=-reach;shadow.camera.top=reach
  shadow.camera.updateProjectionMatrix();shadow.normalBias=.029;shadow.bias=-.00009;shadow.radius=1.28
  shadow.intensity=.96
  this.resize()
 }
 resize(){
  const width=innerWidth,height=innerHeight
  this.renderer.setPixelRatio(Math.min(this.pixelCap,window.devicePixelRatio||1,Math.sqrt(3650000/(width*height))))
  this.renderer.setSize(width,height,false)
  this.camera.aspect=width/height;this.camera.updateProjectionMatrix()
 }
 async build(bytes:ArrayBuffer){
  const pending=[ground(this.layers,this.city,bytes),this.atmosphere(),this.lighting.prepare(),foliage(this.layers,this.city)]
  this.architecture=new Architecture(this.city,this.layers,this.lit)
  new Markings(this.city,this.layers)
  this.fixtures=new Streetscape(this)
  await Promise.all(pending)
 }
 async atmosphere(){
  const sky=await texture('sky')
  const skyMat=new T.MeshBasicMaterial({map:sky,fog:false,toneMapped:false,side:T.BackSide,depthWrite:false,color:new T.Color(.91,1.09,1.29)})
  const sphere=new T.Mesh(new T.SphereGeometry(1100,52,28),skyMat)
  sphere.rotation.y=-1.57;sphere.renderOrder=-10
  this.sky.add(sphere)
  const env=sky.clone()
  env.mapping=T.EquirectangularReflectionMapping
  this.scene.environment=env
  this.scene.environmentIntensity=.75
  const r=rng(1846)
  for(let row=0;row<3;row++){
   const p:number[]=[],ix:number[]=[]
   for(let i=0;i<=252;i++){
    const t=i*Math.PI/126,w=925-row*118
    const h=72+12*Math.sin(9*t+.59)+18*Math.sin(18*t+row*.68)+11*Math.sin(26*t+row)-row*16+r()*5
    p.push(w*Math.cos(t),h,w*Math.sin(t),w*Math.cos(t),-150,w*Math.sin(t))
    if(i>0){const j=i*2;ix.push(j-2,j-1,j,j+1,j,j-1)}
   }
   const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setIndex(ix)
   const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({color:[0xcaddeb,0xbdd3e1,0xaec7d6][row],side:T.DoubleSide,fog:false,toneMapped:false}))
   mesh.renderOrder=-8+row;this.sky.add(mesh)
  }
 }
 detail(quality:number){
  this.quality=clamp(quality,0,2)
  this.layers.scale=[.64,.83,1][this.quality]
  this.pixelCap=[.85,1.15,1.6][this.quality]
  this.sun.shadow.mapSize.setScalar([1024,1536,2048][this.quality])
  this.sun.shadow.map?.dispose();this.sun.shadow.map=null;this.resize()
 }
 draw(x:number,z:number,rear?:()=>void){
  this.sky.position.copy(this.camera.position)
  this.layers.show(x,z)
  this.fixtures.update()
  const t=this.sun.target.position
  const p=this.camera.getWorldDirection(new T.Vector3())
  const snap=(a:number)=>Math.round(a*2)/2
  t.set(snap(x+p.x*16),snap(this.city.height(x,z)),snap(z+p.z*16))
  this.sun.position.copy(t).addScaledVector(sunVector,200)
  rear?.()
  this.renderer.render(this.scene,this.camera)
 }
}
