import * as T from 'three'
import {clamp,dist} from '../math'
import type {Game} from '../game'
import {CARS} from '../drive'
import {signalAhead} from '../advice'
import type {Atlas} from '../ui/map'
import {type Ctx,acid,aqua,coral,milk,label,disk,path,round,linear,lengthLabel} from '../ui/paint'
import type {District} from './environment'
import type {CarView} from './assets'
import {cockpitActive} from './pilot'

class Display {
 readonly texture:T.CanvasTexture
 readonly c:Ctx
 readonly mesh:T.Mesh
 constructor(w:number,h:number,metresX:number,metresY:number){
  const cv=document.createElement('canvas')
  cv.width=w;cv.height=h
  this.c=cv.getContext('2d',{alpha:false})!
  const map=this.texture=new T.CanvasTexture(cv)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=2
  this.mesh=new T.Mesh(new T.PlaneGeometry(metresX,metresY),new T.MeshBasicMaterial({map,toneMapped:false}))
 }
}

// Dashboard screens are separate four-vertex primitives in the GLBs.
// Reuse the live canvas textures at each car's actual display planes.
function mountDisplays(v:CarView,cluster:Display,map:Display){
 v.visual.traverse(node=>{
  if(!(node instanceof T.Mesh)||!node.material.name?.startsWith('display'))return
  const g=node.geometry as T.BufferGeometry
  if(g.getAttribute('position').count!==4)return
  g.computeBoundingBox()
  const b=g.boundingBox!,w=b.max.x-b.min.x
  const panel=w>.30?cluster:map
  const h=Math.hypot(b.max.y-b.min.y,b.max.z-b.min.z)
  const {width,height}=(panel.mesh.geometry as T.PlaneGeometry).parameters
  panel.mesh.scale.set(w/width,h/height,1)
  b.getCenter(panel.mesh.position)
  panel.mesh.rotation.x=-Math.atan2(b.max.z-b.min.z,b.max.y-b.min.y)
  panel.mesh.translateZ(.001)
 })
}

function sideGlyph(){
 const g=new T.BufferGeometry()
 const vertices:number[]=[]
 const bar=(x0:number,y0:number,x1:number,y1:number,width:number)=>{
  const d=Math.hypot(y1-y0,x1-x0),dx=(y1-y0)/d*width*.5,dy=(x0-x1)/d*width*.5
  vertices.push(x0+dx,y0+dy,0,x1+dx,y1+dy,0,x1-dx,y1-dy,0,
   x1-dx,y1-dy,0,x0-dx,y0-dy,0,x0+dx,y0+dy,0)
 }
 bar(-10,-8,0,10,2.55);bar(0,10,10,-8,2.55)
 bar(-11,-8,11,-8,2.55);bar(0,-1,0,4.35,2.38);bar(0,-5.39,0,-3.05,2.38)
 g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
 return new T.Mesh(g,new T.MeshBasicMaterial({color:0xffb820,side:T.DoubleSide,fog:false,toneMapped:false}))
}
const accent=['#ffbb32','#ff414b','#60f6d9']
function instruments(c:Ctx,g:Game){
 const car=g.car,speed=car.kmh,kind=g.state.kind
 const crew=kind===2&&g.state.settings.crewVan
 const col=crew?'#ff7f32':accent[kind],reverse=car.speed<-.24
 c.fillStyle=linear(c,0,0,0,160,'#0b1728','#06101e','#0d1c2c')
 c.fillRect(0,0,640,160)
 const ratio=clamp(speed/[167,223,137][kind],0,1)
 const gear=reverse?'R':'D'
 const power=clamp(Math.abs(car.snap[15]),0,1)
 const brake=car.snap[27]>0
 for(const side of [0,1]){
  const fill=side&&brake?aqua:col
  const x=side?514:126
  for(let i=0;i<41;i++){
   const a=-Math.PI*1.04+i*(Math.PI*1.08)/40
   const radius=i%5===0?94:99
   const lit=i/41<(side?(brake?.74:power):ratio)
   const start=i%5===0?81:91
   path(c,[x+Math.cos(a)*start,99+Math.sin(a)*start,x+Math.cos(a)*radius,99+Math.sin(a)*radius],undefined,lit?fill:'#64839b',4,false)
  }
  disk(c,x,99,105,undefined,'#39516d',2,Math.PI,Math.PI*2)
 }
 label(c,''+speed,126,75,81,milk,900,'center',152,true)
 label(c,'km/h',126,131,25,'#b9cce4',700,'center')
 label(c,gear,515,67,64,reverse?coral:milk,900,'center')
 label(c,brake?'BRAKE':g.boost>0?'BOOST':'READY',515,116,21,brake?coral:aqua,850,'center')
 for(let i=0;i<14;i++){
  const x=236+i*12
  c.fillStyle=ratio>i/14?col:'#233854'
  c.fillRect(x,12,9,7)
 }
 label(c,g.car.spec?.label??['ONSAE  EV','SEONYUL  GT',crew?'CREW  12':'IEUM  V'][kind],320,42,25,'#c4daed',750,'center',168)
 for(const i of [0,1]){
  const s=i?1:-1,x=320+s*288
  if(g.indicators.phase(g.time,s)){
   path(c,[x+s*23,45,x+s*4,25,x+s*4,37,x-s*18,37,x-s*18,53,x+s*4,53,x+s*4,65],aqua)
  }
  if(g.blind&(i+1)){
   path(c,[x-15,134,x,107,x+15,134],undefined,'#ffab34',3.7)
   label(c,'!',x,124,15,'#ffca58',900,'center')
  }
 }
 const light=signalAhead(g)
 if(light&&light.meters<=110){
  const tint=light.state==='stop'?coral:light.state==='go'?aqua:'#ffb531'
  for(let i=0;i<3;i++){
   const active=i===0?light.state==='stop':i===2?light.state==='go':light.state==='amber'||light.state==='dark'&&g.time%1.45<.52
   disk(c,283+37*i,81,13,active?tint:'#294056')
  }
  label(c,light.state==='dark'?'점멸':Math.ceil(light.meters)+' m',320,124,35,tint,850,'center',157)
 }else label(c,g.area,320,108,27,aqua,800,'center',147)
}
function navigation(c:Ctx,g:Game,map:Atlas){
 const car=g.car,t=g.target,k=g.state.kind
 const col=g.chase.active?coral:g.story?acid:aqua
 const x=176,y=170,scale=1.58-clamp(car.kmh/260,0,.61)
 c.fillStyle='#132730';c.fillRect(0,0,512,256)
 c.save()
 c.translate(x,y);c.rotate(car.yaw);c.scale(scale,scale);c.translate(-car.x,-car.z)
 map.drawSheet(c)
 if(g.route.length>1){
  c.lineJoin='round';c.lineCap='round'
  c.beginPath()
  c.moveTo(car.x,car.z)
  for(const [a,b] of g.route)c.lineTo(a,b)
  c.strokeStyle='#162c33';c.lineWidth=16/scale;c.stroke()
  c.strokeStyle=g.receiver?aqua:acid;c.lineWidth=9/scale;c.stroke()
 }
 if(t){
  const a=t.x,b=t.z,r=12/scale
  path(c,[a-r,b,a,b-r,a+r,b,a,b+r],g.receiver?aqua:acid,'#08101c',4/scale)
 }
 if(g.escort.visible)disk(c,g.escort.x,g.escort.z,10/scale,aqua,'#c1f7ef',4/scale)
 if(g.chase.active)disk(c,g.chase.x,g.chase.z,10/scale,coral,'#ffded3',4/scale)
 c.restore()
 path(c,[x,y-21,x+18,y+17,x,y+10,x-18,y+17],milk,'#122735',5)
 round(c,10,10,146,43,8,'#05111eed')
 label(c,g.area,83,33,26,milk,800,'center',120)
 c.fillStyle='#08101d';c.fillRect(350,0,162,256)
 c.fillStyle=k===2&&g.state.settings.crewVan?'#ff8032':accent[k];c.fillRect(348,0,4,256)
 const a=g.approach,dir=a?.turn==='left'?-1:a?.turn==='right'?1:0
 c.save()
 c.translate(431,66)
 if(dir)c.scale(dir,1)
 if(a?.past){
  path(c,[-30,36,-30,-3,-20,-21,4,-27,23,-16,29,0,29,21],undefined,col,12,false)
  path(c,[4,15,53,15,29,41],col)
 }else if(dir){
  path(c,[-23,39,-23,-10,28,-10],undefined,col,15,false)
  path(c,[6,-38,43,-10,6,18],col)
 }else{
  path(c,[0,-39,30,-4,8,-4,8,38,-8,38,-8,-4,-30,-4],col)
 }
 c.restore()
 label(c,t?lengthLabel(dist(car,t)):'테헤란로',431,140,34,col,900,'center',142)
 label(c,t?t.name.split(' ·')[0]:g.taskName,431,191,24,milk,800,'center',141)
 label(c,g.chase.active?'추적 경보':g.story?'복구 경로':'서울 강남구',431,231,18,'#a2bed0',600,'center',143)
}

// All three mirrors crop one wide rear view with a horizon shared across
// the panels. Mirror the lens horizontally so lane changes read correctly.
function surface(w:number,h:number,u:number,v:number,span:number,height:number,roundness:number){
 const verts=[0,0,0],uv=[1-u,v],ix:number[]=[]
 const ring=48
 const shape=(x:number)=>Math.sign(x)*Math.pow(Math.abs(x),roundness)
 for(let i=0;i<ring;i++){
  const a=i*Math.PI*2/ring
  const x=shape(Math.cos(a)),y=shape(Math.sin(a))
  verts.push(x*w/2,y*h/2,0);uv.push(1-u-x*span*.5,v+y*height*.5)
  ix.push(0,i+1,(i+1)%ring+1)
 }
 const geom=new T.BufferGeometry()
 geom.setAttribute('position',new T.Float32BufferAttribute(verts,3))
 geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geom.setIndex(ix)
 return geom
}
const back=new T.Quaternion().setFromEuler(new T.Euler(-.049,Math.PI,0,'YXZ'))
const vp=new T.Matrix4()
const limit=new T.Frustum()
const cut=new T.Sphere()
const relative=new T.Vector3()
export class Dashboard {
 private cluster=new Display(640,160,.321,.081)
 private map=new Display(512,256,.287,.147)
 private group=new T.Group()
 private panel=-Infinity
 private route=-Infinity
 private mirror=-Infinity
 private fbo=new T.WebGLRenderTarget(512,144,{depthBuffer:true,stencilBuffer:false,colorSpace:T.SRGBColorSpace})
 private material=new T.MeshBasicMaterial({map:this.fbo.texture,fog:false})
 private camera=new T.PerspectiveCamera(34,512/144,.28,323)
 private front=new T.Mesh(surface(.219,.056,.5,.561,.57,.543,.16),this.material)
 private sides=[0,1].map(()=>new T.Mesh(undefined,this.material))
 private warning=[sideGlyph(),sideGlyph()]
 private wing=[false,true].map(van=>[-1,1].map(s=>surface(van?.173:.158,van?.181:.086,.5+s*.294,.46,van?.226:.324,van?.837:.633,.58)))
 private volume=new T.Frustum()
 private current?:CarView
 private refresh=false
 private skipped=true
 constructor(private district:District,private atlas:Atlas){
  this.warning.forEach((led,i)=>this.sides[i].add(led))
  this.group.add(this.cluster.mesh,this.map.mesh,this.front,...this.sides)
 }
 private attach(v:CarView,g:Game){
  v.root.add(this.group)
  this.current=v
  const {y,z}=v.driverOrigin
  mountDisplays(v,this.cluster,this.map)
  this.front.position.set(0,y+1.201,z-.323)
  this.sides.forEach((o,i)=>{
   o.position.set((i?1:-1)*(g.vehicle.w*.5+.061),y+.93,z-.341)
   o.rotation.y=i?-.226:.226
   o.geometry=this.wing[v.kind===2?1:0][i]
   const led=this.warning[i]
   led.scale.setScalar(v.kind===2?.00157:.00124)
   led.position.set(i?.042:-.042,v.kind===2?.048:.014,.004)
  })
 }
 // Update the flat panels independently of the 60 Hz physics step.
 prepare(g:Game,v:CarView,reset:boolean){
  if(!this.group.visible||this.current!==v)reset=true
  this.group.visible=cockpitActive(g)&&!v.scooter
  this.refresh=false
  if(!this.group.visible)return
  if(this.current!==v)this.attach(v,g)
  const cam=this.district.camera
  cam.updateMatrixWorld()
  limit.setFromProjectionMatrix(vp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
  const q=this.camera.quaternion.fromArray(g.car.snap,3)
  const pos=this.camera.position.fromArray(g.car.snap)
  if(!g.city.onRoad(g.car.x,g.car.z))pos.y+=.108
  const visible=(o:T.Mesh,r:number)=>{
   cut.center.copy(o.position).applyQuaternion(q).add(pos)
   cut.radius=r
   return limit.intersectsSphere(cut)
  }
  const t=g.time
  this.warning[0].visible=!!(g.blind&1)
  this.warning[1].visible=!!(g.blind&2)
  if((reset||t-this.panel>=.063)&&visible(this.cluster.mesh,.17)){
   instruments(this.cluster.c,g)
   this.cluster.texture.needsUpdate=true;this.panel=t
  }
  if((reset||t-this.route>=.117)&&visible(this.map.mesh,.17)){
   navigation(this.map.c,g,this.atlas)
   this.map.texture.needsUpdate=true;this.route=t
  }
  // A narrow phone may see a couple of pixels of the mirror's housing.
  // Skip the extra scene pass until the glass actually enters the frame.
  const pane=visible(this.front,.086)||this.sides.some(o=>visible(o,.092))
  this.front.visible=pane
  for(const wing of this.sides)wing.visible=pane
  if(!pane){
   this.skipped=true;return
  }
  const interval=[.183,.117,.083][this.district.quality]
  if(!reset&&!this.skipped&&t-this.mirror<interval)return
  this.mirror=t;this.skipped=false
  pos.add(relative.set(0,Math.min(1.49,g.vehicle.h*.89),g.vehicle.seat[2]-.21).applyQuaternion(q))
  q.multiply(back)
  this.camera.updateMatrixWorld()
  this.volume.setFromProjectionMatrix(vp.multiplyMatrices(this.camera.projectionMatrix,this.camera.matrixWorldInverse))
  this.refresh=true
  return this.volume
 }
 render=()=>{
  if(!this.refresh||!this.current)return
  const {renderer,scene}=this.district
  const target=renderer.getRenderTarget(),update=renderer.shadowMap.autoUpdate,car=this.current.root
  const show=car.visible
  try{
   car.visible=false
   renderer.shadowMap.autoUpdate=false
   renderer.setRenderTarget(this.fbo)
   renderer.render(scene,this.camera)
  }finally{
   renderer.setRenderTarget(target)
   renderer.shadowMap.autoUpdate=update
   car.visible=show
  }
 }
}

/** A parked vehicle in the garage has its own instrument state. Keep
 * the live road camera, actual speed and navigation on the road vehicle. */
export class ExhibitPanels {
 private cluster=new Display(640,160,.321,.081)
 private center=new Display(512,256,.287,.147)
 private key=''
 show(v:CarView,g:Game){
  const k=v.kind,model=CARS[k],crew=k===2&&g.state.settings.crewVan
  const key=model.id+(crew?'12':'')
  if(this.key===key)return
  this.key=key
  v.root.add(this.cluster.mesh,this.center.mesh)
  mountDisplays(v,this.cluster,this.center)
  const c=this.cluster.c,b=this.center.c,col=crew?'#ff8131':accent[k]
  const trim=crew?'CREW   /   12':['ONSAE   /   EV','SEONYUL   /   GT','IEUM   /   V'][k]
  c.fillStyle=linear(c,0,0,0,160,'#0a1c32','#05101d','#0a1c32')
  c.fillRect(0,0,640,160)
  for(const p of [118,522]){
   for(let j=0;j<=40;j++){
    const a=-3.38+j*.091
    const l=j%5?90:79,u=Math.cos(a),w=Math.sin(a)
    path(c,[p+l*u,103+l*w,p+99*u,103+99*w],undefined,j<5?col:'#7189a2',5,false)
   }
  }
  label(c,'0',118,74,86,milk,900,'center',140,true)
  label(c,'km/h',118,128,24,'#a0b4cc',760,'center')
  label(c,'P',522,74,71,col,870,'center')
  label(c,'PARK',522,128,24,'#c8dbe9',740,'center')
  label(c,trim,320,52,28,milk,790,'center',184)
  label(c,'대기',320,105,31,aqua,800,'center',166)
  this.cluster.texture.needsUpdate=true
  b.fillStyle=linear(b,0,0,512,256,'#142d47','#06111e','#152c42')
  b.fillRect(0,0,512,256)
  b.fillStyle=col;b.fillRect(24,31,6,58)
  label(b,trim,52,58,35,milk,770,'left',311)
  label(b,'P',460,58,32,aqua,790,'right')
  // Simple diagnostic trace and the three zones served by the team.
  for(let i=0;i<47;i++){
   const h=5+14*(1+Math.cos(.49*i))*(.5+.5*Math.cos(.18*i))
   b.fillStyle=i%2?col:col+'b0';b.fillRect(25+10*i,140-h,5,h*2)
  }
  const labels=crew?['판독기','지원 모드','연결됨']:['삼성','선릉','역삼']
  for(let i=0;i<3;i++){
   round(b,23+i*160,189,145,45,8,'#263b52')
   label(b,labels[i],95+i*160,212,26,crew&&i===2?aqua:milk,760,'center',129)
  }
  this.center.texture.needsUpdate=true
 }
}
