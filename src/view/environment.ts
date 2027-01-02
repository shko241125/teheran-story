import * as T from 'three'
import {Daylight} from './daylight'
import {clamp} from '../math'
import {texture,Layers} from './mesh'
import type {City} from '../city'
import {Architecture} from './buildings'
import {ironwork} from './iron'
import {ground} from './ground'
import {Streetscape} from './furniture'
import {UrbanLight} from './light'
import {Grove} from './canopy'
import {foliage} from './trees'
import type {Venues} from './stadium'
import {skyline,infill,treetops} from './horizon'
import {SUN_ONLY} from './occlusion'
import {HorizonCulling} from './visibility'

import {dawnSky,dawnSun,noonSun} from './sunrise'
export class District {
 readonly daylight=new Daylight()
 readonly lighting=new UrbanLight()
 readonly scene=new T.Scene()
 readonly camera=new T.PerspectiveCamera(58,1,.19,1350)
 readonly layers=new Layers(this.scene)
 readonly lit={value:10000}
 private aerial!:T.Object3D
 private readonly mapObjects:T.Object3D[]=[]
 private mapScene?:T.Scene
 private readonly mapTrim=new T.Group()
 private readonly mapSun=new T.DirectionalLight()
 private readonly mapSky=new T.HemisphereLight()
 private readonly visibility=new HorizonCulling()
 private readonly localTiles={value:new T.Vector3()}
 readonly clock={value:0}
 readonly wood=new Grove(this.clock)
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
  this.scene.fog=new T.FogExp2(0xbcd4e6,.00129)
  this.scene.add(this.sun,this.hemi,this.sun.target,this.sky)
  this.sun.castShadow=true
  const shadow=this.sun.shadow
  shadow.camera.layers.enable(SUN_ONLY)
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
 async build(bytes:ArrayBuffer,horizon:ArrayBuffer,canopies:ArrayBuffer,venues:Venues,decks:ArrayBuffer){
  const leaves=treetops(canopies),blocks=infill(this.city,this.localTiles)
  this.visibility.instances(leaves,0,true)
  this.visibility.surface(blocks,this.localTiles)
  this.aerial=leaves
  this.mapObjects.push(leaves)
  this.scene.add(leaves,blocks)
  this.scene.onBeforeRender=(_renderer,_scene,cam)=>{
   if(cam instanceof T.PerspectiveCamera)this.visibility.prepare(cam)
  }
  const distance=this.ranges(horizon,venues,decks)
  const streets=new Layers(this.scene),buildings=new Layers(this.scene)
  const pending=[ground(streets,this.city,bytes),ironwork(this.layers,this.city),this.atmosphere(),distance,this.lighting.prepare(),this.wood.prepare(this.layers),foliage(this.layers,this.city,this.wood)]
  this.architecture=new Architecture(this.city,buildings,this.lit)
  await Promise.all(pending)
  this.layers.items.push(...streets.items,...buildings.items)
  // At street scale, keep the roof equipment and projecting facade trim.
  for(const tile of buildings.items){
   if(tile.range>=438)this.mapObjects.push(tile.mesh)
   else if(tile.range===283)this.mapTrim.add(tile.mesh.clone())
  }
  for(const tile of streets.items)if(tile.range>200)this.mapObjects.push(tile.mesh)
  this.fixtures=new Streetscape(this)
  this.scene.traverse(o=>{
   if(o instanceof T.Mesh&&o.material instanceof T.ShaderMaterial&&o.material.uniforms.dawnHaze){
    o.material.uniforms.dawnHaze=this.lighting.dawn
    o.material.uniforms.linearPlate=this.daylight.linear
   }
  })
 }
 private async ranges(bytes:ArrayBuffer,venues:Venues,decks:ArrayBuffer){
  const field=await new T.TextureLoader().loadAsync('/city/skyfield.webp')
  field.flipY=false
  const horizon=skyline(bytes,field,this.visibility,venues,decks)
  this.mapObjects.push(horizon)
  this.scene.add(horizon)
 }
 // Share the existing terrain, skyline, foliage and building buffers. Map
 // visibility is independent of the street camera and its moving actors.
 drawMap(camera:T.PerspectiveCamera){
  if(!this.mapScene){
   const scene=this.mapScene=new T.Scene()
   scene.background=new T.Color(0xbdced9)
   scene.onBeforeRender=this.scene.onBeforeRender
   for(const item of this.mapObjects){
    const copy=item.clone()
    copy.visible=true
    scene.add(copy)
   }
   scene.add(this.mapSun,this.mapSky,this.mapTrim)
  }
  this.mapSun.position.copy(this.lighting.dawn.value?dawnSun:noonSun)
  this.mapSun.color.copy(this.sun.color)
  this.mapSun.intensity=this.sun.intensity
  this.mapSky.color.copy(this.hemi.color)
  this.mapSky.groundColor.copy(this.hemi.groundColor)
  this.mapSky.intensity=this.hemi.intensity
  this.mapTrim.visible=camera.position.y<830
  this.renderer.render(this.mapScene,camera)
 }
 async atmosphere(){
  const sky=await texture('sky')
  const skyMat=new T.MeshBasicMaterial({map:sky,fog:false,toneMapped:false,side:T.BackSide,depthWrite:false,color:new T.Color(.91,1.09,1.29)})
  sky.wrapS=T.RepeatWrapping
  dawnSky(skyMat,this.lighting,this.clock)
  const sphere=new T.Mesh(new T.SphereGeometry(1100,52,28),skyMat)
  sphere.rotation.y=-1.57;sphere.renderOrder=-10
  this.sky.add(sphere)
  const env=sky.clone()
  env.mapping=T.EquirectangularReflectionMapping
  this.scene.environment=env
  this.scene.environmentIntensity=.75
 }
 setMorning(early:boolean){
  if(early===!!this.lighting.dawn.value)return
  this.lighting.timeOfDay(early)
  if(early)void this.lighting.sunrise().catch(()=>{})
  this.sun.color.set(early?0xffba77:0xffeed3)
  this.sun.intensity=early?4.28:3.43
  this.hemi.color.set(early?0xd1d9ff:0xd0e3ff)
  this.hemi.groundColor.set(early?0xdaa28b:0xbdab92)
  this.hemi.intensity=early?1.02:1.46
  this.scene.environmentIntensity=early?.53:.75
  this.renderer.toneMappingExposure=early?.967:1.02
  if(this.scene.fog instanceof T.FogExp2){
   this.scene.fog.color.set(early?0xf5c0aa:0xbcd4e6)
   this.scene.fog.density=early?.001625:.00129
  }
  this.sun.shadow.normalBias=early?.033:.029
  this.sun.shadow.bias=early?-.000115:-.00009
 }
 detail(quality:number){
  this.quality=clamp(quality,0,2)
  this.layers.scale=[.64,.83,1][this.quality]
  this.pixelCap=[.85,1.15,1.6][this.quality]
  this.sun.shadow.mapSize.setScalar([1024,1536,2048][this.quality])
  this.sun.shadow.map?.dispose();this.sun.shadow.map=null;this.resize()
 }
 draw(x:number,z:number,rear?:()=>void,portrait?:()=>void,dt=0,protect=4){
  this.aerial.visible=this.camera.far>2000
  this.sky.position.copy(this.camera.position)
  this.localTiles.value.set(x,z,this.layers.scale)
  this.layers.show(x,z)
  this.wood.update(x,z,this.quality)
  this.fixtures.update()
  const t=this.sun.target.position
  const p=this.camera.getWorldDirection(new T.Vector3())
  const snap=(a:number)=>Math.round(a*2)/2
  t.set(snap(x+p.x*16),snap(this.city.height(x,z)),snap(z+p.z*16))
  this.sun.position.copy(t).addScaledVector(this.lighting.dawn.value?dawnSun:noonSun,200)
  rear?.()
  if(portrait){this.daylight.invalidate();portrait()}
  else this.daylight.render(this.renderer,this.scene,this.camera,this.quality,dt,protect,this.lighting.dawn.value)
 }
}
