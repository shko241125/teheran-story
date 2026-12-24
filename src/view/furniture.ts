import * as T from 'three'
import {type Place,type PlaceKind} from '../city'
import {TAU,rng} from '../math'
import {Draw,type P3,lambert,Pool} from './mesh'
import {contact} from './assets'
import type {District} from './environment'

const metal=0x8a979e,silver=0xc7cdce,dark=0x27353c,black=0x151e27,timber=0xa36845
const pale=0xece9df,steel=0x556168,granite=0xafada9,stone=0x838784
const leaves=[0x4f743d,0x688d41,0x618644,0x4e7639,0x96b95d,0x90b550,0x3c6b3d]
const tmp=new T.Vector3()
function bar(d:Draw,p:P3,q:P3,r:number,color:number,n=4){
 const vec=new T.Vector3(q[0]-p[0],q[1]-p[1],q[2]-p[2]).normalize()
 const u=tmp.set(0,1,0)
 if(Math.abs(vec.y)>.92)u.set(0,0,1)
 u.cross(vec).normalize()
 const v=new T.Vector3().crossVectors(vec,u)
 const at=(b:P3,i:number):P3=>{
  const h=TAU*(i+.5)/n,s=Math.cos(h)*r,t=Math.sin(h)*r
  return [b[0]+u.x*s+v.x*t,b[1]+u.y*s+v.y*t,b[2]+u.z*s+v.z*t]
 }
 for(let j=0;j<n;j++)d.quad(at(p,j),at(p,j+1),at(q,j+1),at(q,j),color)
}
function round(d:Draw,x:number,y:number,z:number,w:number,h:number,t:number,color:number,sides=10){
 d.pole(x,y,z,h,w,t,color,sides)
 for(let i=0;i<sides;i++){
  const s=i*TAU/sides,m=s+TAU/sides
  d.tri([x,y+h,z],[x+Math.sin(s)*t,y+h,z+Math.cos(s)*t],[x+Math.sin(m)*t,y+h,z+Math.cos(m)*t],color)
 }
}
function bench(d:Draw,q:Draw){
 for(const s of [-1,1]){
  d.box(s*.806,.176,0,.128,.466,.61,steel)
  d.box(s*.806,.044,0,.158,.103,.7,steel)
  d.box(s*.805,.48,-.28,.081,.735,.073,dark)
  q.box(s*.815,.59,0,.052,.051,.582,silver)
  q.box(s*.815,.484,.27,.05,.201,.048,silver)
 }
 for(let i=-2;i<=2;i++)d.box(0,.43,.128*i,2.22,.074,.113,i%2?0xb87b4d:timber)
 for(let i=0;i<3;i++){
  d.box(0,.584+i*.132,-.245,2.22,.115,.067,i%2?0xc68556:timber)
  for(const s of [-1,1])q.box(s*.8,.587+i*.132,-.21,.024,.025,.012,silver)
 }
}
function garden(d:Draw,q:Draw,w:number,z:number,r:()=>number){
 d.box(0,.15,0,w-.08,.55,z-.09,stone)
 d.box(0,.4,0,w,.125,z,0xd4d2c9)
 d.box(0,.48,0,w-.27,.054,z-.24,0x423e2f)
 const rows=z>1.51?3:1,n=Math.round(w/.8)
 for(let i=1;i<n;i++)q.box((i/n-.5)*w,.16,0,.012,.388,z-.067,steel)
 for(let j=0;j<rows;j++)for(let i=0;i<n;i++){
  const x=(i+.5-n*.5)*(w-.41)/n,v=(j+.5-rows*.5)*(z-.51)/rows
  const h=.27+.34*r()+(rows>1&&j===1?.2:0)
  const c=leaves[~~(r()*5)],a=r()*TAU
  for(let k=0;k<6;k++){
   const m=a+TAU*k/6,t=m+TAU/6,l=.41+r()*.1
   const p=(b:number,y:number,f:number):P3=>[x+Math.cos(b)*f,.5+y,v+Math.sin(b)*f]
   d.quad(p(m,-.02,.4),p(m,h*.72,l),p(t,h*.72,l),p(t,-.02,.4),c)
   d.tri(p(m,h*.72,l),p(0,h,0),p(t,h*.72,l),leaves[~~(r()*6)])
  }
  // Individual contrasting leaf sprays and a few flower heads on approach.
  for(let k=0;k<8;k++){
   const a=r()*TAU,s=Math.sin(a),t=Math.cos(a)
   const px=x+s*.26,pz=v+t*.26,py=.5+h*(.71+.21*r())
   q.tri([px-t*.13,py,pz+s*.08],[px+.16*s,py+.12,pz+.16*t],[px+t*.13,py,pz-s*.08],leaves[~~(r()*7)])
   if(r()>.72)q.tri([px-.061,py+.063,pz],[px+.061,py+.075,pz+.02],[px,py+.14,pz-.04],r()>.51?0xf2c5ce:0xffede2)
  }
 }
}
function railing(d:Draw,q:Draw){
 for(const s of [-1,1]){
  d.box(s*1.79,.43,0,.105,1.06,.114,0x3f4d55)
  d.box(s*1.79,.806,0,.124,.048,.128,0xf5bd49)
  q.box(s*1.79,.95,0,.118,.056,.125,silver)
  q.box(s*1.79,.051,0,.23,.141,.19,steel)
 }
 d.box(0,.89,0,3.85,.079,.078,silver)
 d.box(0,.218,0,3.59,.055,.054,steel)
 d.box(0,.574,0,3.59,.049,.061,steel)
 for(let j=-7;j<=7;j++)q.box(j*.23,.4,0,.024,.38,.034,steel)
}

function rack(d:Draw,q:Draw){
 // Slots and three simplified upright step-through commuter cycles.
 d.box(0,.075,0,4.74,.184,.42,steel)
 for(let i=0;i<6;i++){
  const x=(i-2.5)*.78
  d.box(x,.39,-.016,.116,.7,.234,metal)
  d.box(x,.73,0,.165,.111,.32,0x62bfa0)
  if(i===1||i===3||i===4)continue
  const color=i===2?0x4ab699:0xf2f0e6
  for(const side of [-1,1]){
   const z=side*.489,y=.336
   const circular=(t:number):P3=>[x,y+.303*Math.sin(t),z+.303*Math.cos(t)]
   for(let j=0;j<12;j++){
    const a=circular(j*TAU/12),b=circular((j+1)*TAU/12)
    bar(d,a,b,.043,black)
    if(j%2===0)bar(q,a,[x,y,z],.007,metal)
   }
   bar(d,[x,y,z],[x,.352,0],.031,color)
   bar(d,[x,y,z],[x,.79,z*.64],.032,0x86bc98)
   bar(d,[x,.343,.06],[x,.79,z*.64],.035,color)
  }
  d.box(x,.795,.31,.157,.086,.296,dark)
  d.box(x,.903,-.319,.49,.052,.059,black)
  d.box(x,.843,-.31,.052,.151,.052,metal)
  q.box(x,.734,-.563,.369,.193,.272,0x617878)
  q.box(x,.845,-.563,.377,.035,.279,metal)
  q.box(x,.334,.59,.093,.208,.061,0xdd6652)
 }
}
function kiosks(k:PlaceKind,d:Draw,q:Draw){
 switch(k){
  case 'kiosk':{
   d.box(0,.072,0,1.55,.21,.537,steel)
   d.box(0,1.42,0,1.34,2.63,.36,dark)
   d.box(0,2.738,0,1.4,.064,.413,0x58ceb7)
   d.box(0,1.697,0,1.09,1.722,.376,0x478191)
   d.box(0,2.276,0,1.09,.44,.382,0x267394)
   q.box(-.46,.52,0,.12,.11,.379,0xfaac43)
   break
  }
  case 'bin':{
   d.box(0,.515,0,1.035,1.03,.53,0x434d52)
   d.box(0,.055,0,1.045,.129,.542,dark)
   for(const s of [-1,1]){
    d.box(s*.253,1.036,0,.495,.1,.569,s>0?0x51ab98:metal)
    d.box(s*.253,.871,0,.358,.165,.544,black)
    q.box(s*.25,.52,0,.207,.182,.538,s>0?0x63bca5:pale)
   }
   break
  }
  case 'hydrant':{
   const red=0xc23f32
   d.pole(0,-.12,0,.79,.104,.095,red)
   round(d,0,.656,0,.134,.102,.087,red,8)
   d.pole(0,.045,0,.097,.164,.155,steel)
   d.pole(0,.52,0,.084,.114,.114,pale)
   d.box(0,.41,0,.42,.136,.163,red)
   for(const s of [-1,1])q.box(s*.21,.405,0,.065,.172,.178,metal)
   round(q,0,.75,0,.057,.064,.057,metal,6)
   break
  }
  case 'boxes':{
   d.box(0,.13,0,2.05,.39,1.05,stone)
   d.box(0,.834,0,1.91,1.116,.91,0x798686)
   d.box(0,1.376,0,1.98,.115,.962,0x536160)
   for(const s of [-1,1]){
    q.box(s*.462,.83,0,.896,.99,.933,0x8b9593)
    q.box(s*.104,.77,0,.063,.18,.968,0x344346)
    for(let i=0;i<5;i++)q.box(s*.48,.488+i*.056,0,.498,.019,.94,0x485555)
   }
   q.box(.62,1.135,0,.281,.107,.957,0xdab458)
  }
 }
}
function cafe(d:Draw,q:Draw){
 // Fabric canopy, exposed ribs, weighted umbrella stand and two seats.
 const at=(s:number,h:number,r:number):P3=>[Math.cos(s)*r,h,Math.sin(s)*r]
 for(let i=0;i<10;i++){
  const a=i*TAU/10,b=(i+1)*TAU/10
  const color=i%2?0x275753:0x3f7167
  d.tri(at(a,2.13,1.34),[0,2.63,0],at(b,2.13,1.34),color)
  d.quad(at(a,2.03,1.34),at(a,2.13,1.34),at(b,2.13,1.34),at(b,2.03,1.34),color)
  bar(q,at(a,2.115,1.34),[0,2.57,0],.018,silver)
 }
 d.pole(0,-.05,0,2.75,.036,.02,metal)
 round(d,0,.724,0,.49,.071,.49,0xad7544,10)
 d.box(0,.044,0,.47,.11,.47,dark)
 for(const s of [-1,1]){
  d.box(s*.881,.462,0,.476,.086,.423,timber)
  d.box(s*1.074,.705,0,.074,.48,.439,timber)
  for(const t of [-1,1])q.box(s*.868,.2,t*.173,.398,.476,.043,steel)
 }
}

function artwork(d:Draw,q:Draw,v:number){
 d.box(0,.054,0,4.11,.72,3.86,0x575f63)
 d.box(0,.506,0,3.75,.21,3.52,granite)
 for(let i=-3;i<=3;i++)q.box(i*.52,.208,0,.018,.34,3.88,dark)
 const finishes=[0xc8cfce,0xdea770,0xe66437,0x489a97]
 const point=(angle:number,line:number):P3=>{
  const offset=line*TAU/3
  if(v===1){
   const r=1.3+.62*Math.cos(3*angle+offset)
   return [Math.sin(angle+offset)*r,3.82+3.02*Math.sin(2*angle+offset),Math.cos(angle+offset)*r]
  }
  if(v===2)return [1.21*Math.cos(angle+offset*.24)+.62*Math.sin(offset),3.3+2.71*Math.sin(angle),1.11*Math.cos(angle)*Math.sin(offset)+.5*Math.cos(offset)]
  return [1.88*Math.sin(angle),2.57+1.6*Math.sin(angle*.5+offset),1.89*Math.cos(angle)]
 }
 for(let k=0;k<3;k++)for(let i=0;i<64;i++){
  const a=point(i*TAU/64,k),b=point((i+1)*TAU/64,k)
  bar(d,a,b,v===3?.367:.198,finishes[(k+v-1)%4],8)
 }
 if(v===3)d.pole(0,.49,0,2.27,.19,.13,dark)
 else for(let k=0;k<3;k++)d.pole(Math.cos(k*2.094)*.77,.59,Math.sin(k*2.094)*.77,1.21,.134,.082,steel)
 q.box(.0,.38,1.96,.72,.273,.040,0xb9975c)
}
function plaza(d:Draw,q:Draw,k:PlaceKind){
 if(k==='rill'){
  d.box(0,-.067,0,12.25,.866,4.85,stone)
  d.box(0,.385,0,12.34,.128,4.96,granite)
  d.box(0,.464,0,11.77,.056,4.32,0x436874)
  for(let i=-5;i<=5;i++){
   q.box(i,.287,0,.023,.273,4.867,steel)
   q.box(i,.49,0,.043,.023,4.32,0x88b1b2)
  }
  for(const s of [-1,1])d.box(0,.51,s*2.33,12.25,.14,.35,granite)
  return
 }
 d.box(0,1.817,0,9.84,4.07,5.26,0x274958)
 d.box(0,.07,0,10.21,.33,5.72,granite)
 d.box(0,3.8,0,11.49,.322,6.72,0x3f4e57)
 d.box(0,4.14,0,11.28,.39,6.57,pale)
 d.box(0,4.464,0,10.97,.182,6.25,steel)
 for(let j=-6;j<=6;j++){
  d.box(j*.82,1.926,0,.113,3.64,5.416,silver)
  q.box(j*.82,3.6,0,.19,.144,6.512,silver)
 }
 for(let j=-3;j<=3;j++)d.box(0,1.92,j*.857,10.01,3.61,.13,silver)
 for(const s of [-1,1]){
  d.box(0,3.02,s*2.642,9.89,.112,.118,metal)
  d.box(0,2.807,s*2.67,4.15,.78,.147,dark)
  q.box(s*.089,1.45,0,.059,.721,5.509,silver)
 }
}

type Slot={matrix:T.Matrix4;spot:Place;ball:T.Sphere;shade:T.Color}
type Batch={entries:Slot[];medium:T.InstancedMesh;near?:T.InstancedMesh;range:number}
/** One visible instance stream per shape, with a separate stream of close
 * details. A kiosk in Gangnam does not force a kiosk 2 km away to render. */
export class Streetscape {
 private batches:Batch[]=[]
 private frustum=new T.Frustum()
 private matrix=new T.Matrix4()
 constructor(private district:District){
  const {city,scene}=district
  groundContacts(district)
  water(district)
  const groups=new Map<string,Place[]>()
  for(const p of city.places){
   if(p.kind==='tree')continue
   const id=p.kind+(p.kind==='art'?p.variant:'')
   if(!groups.has(id))groups.set(id,[])
   groups.get(id)!.push(p)
  }
  const material=lambert({side:T.DoubleSide})
  const rand=rng(19325)
  for(const list of groups.values()){
   const {kind,w,d:depth,h,variant}=list[0]
   const d=new Draw(),q=new Draw()
   switch(kind){
    case 'bench':bench(d,q);break
    case 'rail':railing(d,q);break
    case 'planter':case 'garden':garden(d,q,w,depth,rand);break
    case 'rack':rack(d,q);break
    case 'cafe':cafe(d,q);break
    case 'art':artwork(d,q,variant);break
    case 'pavilion':case 'rill':plaza(d,q,kind);break
    default:kiosks(kind,d,q)
   }
   const cap=list.length
   const build=(draw:Draw,cast:boolean)=>{
    const mesh=new T.InstancedMesh(draw.make(),material,cap)
    mesh.count=0;mesh.frustumCulled=false;mesh.castShadow=cast;mesh.receiveShadow=true
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.setColorAt(0,new T.Color())
    mesh.instanceColor?.setUsage(T.DynamicDrawUsage)
    scene.add(mesh)
    return mesh
   }
   const medium=build(d,true),near=q.p.length?build(q,false):undefined
   const entries=list.map(spot=>{
    const {x,z,a}=spot
    const cs=Math.cos(a),sn=Math.sin(a),y=city.height(x,z)+.106
    const slope=(dx:number,dz:number)=>(city.height(x+dx,z+dz)-city.height(x-dx,z-dz))*.5
    const flat=kind==='rill'||kind==='art'||kind==='pavilion'
    const mat=new T.Matrix4().set(
     cs,0,-sn,x,
     flat?0:slope(cs,sn),1,flat?0:slope(-sn,cs),y,
     sn,0,cs,z,0,0,0,1
    )
    const ball=new T.Sphere(new T.Vector3(x,y+h*.5,z),Math.max(2.6,Math.hypot(w,depth,h)*.62+.72))
    const shade=new T.Color().setRGB(.84+rand()*.26,.85+rand()*.25,.86+rand()*.21)
    return {matrix:mat,spot,ball,shade}
   })
   const range=kind==='art'||kind==='pavilion'?354:kind==='garden'||kind==='rill'?207:kind==='rail'||kind==='kiosk'||kind==='cafe'?157:kind==='hydrant'?78:124
   this.batches.push({entries,medium,near,range})
  }
 }
 update(){
  const {camera,quality}=this.district
  camera.updateMatrixWorld()
  this.frustum.setFromProjectionMatrix(this.matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  const factor=[.66,.83,1][quality]
  const finish=(m:T.InstancedMesh,count:number)=>{
   m.count=count;m.visible=count>0
   if(!count)return
   m.instanceMatrix.clearUpdateRanges()
   m.instanceMatrix.addUpdateRange(0,count*16)
   m.instanceMatrix.needsUpdate=true
   if(m.instanceColor){
    m.instanceColor.clearUpdateRanges()
    m.instanceColor.addUpdateRange(0,count*3)
    m.instanceColor.needsUpdate=true
   }
  }
  for(const {entries,medium,near,range} of this.batches){
   let i=0,j=0
   const cutoff=(range*factor)**2,detail=(36.7*factor)**2
   for(const k of entries){
    const dist=(camera.position.x-k.spot.x)**2+(camera.position.z-k.spot.z)**2
    if(dist>cutoff||(dist>196&&!this.frustum.intersectsSphere(k.ball)))continue
    medium.setMatrixAt(i,k.matrix);medium.setColorAt(i++,k.shade)
    if(near&&dist<detail){
     near.setMatrixAt(j,k.matrix);near.setColorAt(j++,k.shade)
    }
   }
   finish(medium,i)
   if(near)finish(near,j)
  }
 }
}

// Contact darkening is independent of the direct shadow. This keeps
// planters and seating grounded even under a high-rise's broad shadow.
function groundContacts(view:District){
 const pool=new Pool(126),city=view.city
 const stamp=(x:number,z:number,w:number,h:number,a:number)=>{
  const cs=Math.cos(a),sn=Math.sin(a)
  const p=(i:number,j:number):P3=>{
   const u=x+i*cs*w-j*sn*h,v=z+i*sn*w+j*cs*h
   return [u,city.height(u,v)+.116,v]
  }
  pool.at(x,z).quad(p(-.5,.5),p(.5,.5),p(.5,-.5),p(-.5,-.5))
 }
 for(const p of city.places){
  if(p.kind==='tree'||p.kind==='rail')continue
  stamp(p.x,p.z,p.w*1.62+.54,p.d*1.64+.58,p.a)
 }
 for(const [x,z] of [...city.data.trees,...city.planted]){
  if(Math.abs(city.center(x)-z)>2.7)stamp(x,z,2.55,2.55,0)
 }
 for(const [x,z,nx,nz,,,w] of city.data.stairs)stamp(x,z,11.1,w*1.39,Math.atan2(nx,-nz))
 for(const [x,z,nx,nz] of city.data.buses)stamp(x,z,9.9,3.42,Math.atan2(nx,-nz))
 const proxy=contact(1,1,.49)
 pool.finish(view.layers,proxy.material,80,false,false);proxy.geometry.dispose()
}

function water(view:District){
 const pool=new Pool(152)
 for(const {kind,x,z,w,d,a} of view.city.places){
  if(kind!=='rill')continue
  const cs=Math.cos(a),sn=Math.sin(a)
  const p=(i:number,j:number):P3=>[x+i*cs*(w-.49)-j*sn*(d-.62),view.city.height(x,z)+.612,z+i*sn*(w-.49)+j*cs*(d-.62)]
  pool.at(x,z).quad(p(-.5,.5),p(.5,.5),p(.5,-.5),p(-.5,-.5),0x588292)
 }
 const m=lambert({side:T.DoubleSide})
 m.onBeforeCompile=shader=>{
  shader.uniforms.cityTime=view.clock
  shader.vertexShader='varying vec3 poolPos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n poolPos=position;')
  shader.fragmentShader='varying vec3 poolPos; uniform float cityTime;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 p=poolPos.xz;
   float t=cityTime;
   float ripple=sin(p.x*13.+t*2.3+sin(p.y*2.5+t*.85))+sin(p.y*12.-p.x*3.-t*1.35);
   ripple+=sin(dot(p,vec2(-9.,13.))+t*2.);
   vec3 v=normalize(cameraPosition-poolPos);
   float facing=1.-abs(v.y);
   float gleam=smoothstep(2.14,2.91,ripple);
   diffuseColor.rgb+=vec3(.035,.058,.068)*ripple+vec3(.075,.186,.279)*facing;
   totalEmissiveRadiance.rgb+=vec3(.051,.125,.187)*(facing+.25)+vec3(.625,.737,.747)*gleam;
  `)
 }
 pool.finish(view.layers,m,126,false,true)
}
