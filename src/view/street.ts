import * as T from 'three'
import {type Junction, stationNo} from '../city'
import {stairLength} from '../metro'
import type {Game} from '../game'
import {type XZ,clamp,len,rng,extent,dist} from '../math'
import {bar,frame,lambert,Layers,Draw,Pool,type P3,type V4} from './mesh'
import {mediaSquare} from './square'
import {roadWords,tactile} from './roadpaint'
import {Signs} from './signs'
import type {District} from './environment'
import {parks} from '../content'
import {Relay} from './relay'
import {Repeaters} from './repeater'
import {boundaries} from './limits'
import {WalkLights} from './walklights'
const metal=0x839099,dark=0x2a3a42,light=0xc5cccd,white=0xffffff
const streetNames=['테헤란로','영동대로','삼성로','선릉로','언주로','논현로','선릉로93길']
type Lamp={j:Junction;main:boolean;matrices:T.Matrix4[];x:number;z:number}
export class Street {
 signs=new Signs()
 city
 layers
 private solids=new Pool(120)
 private details=new Pool(92)
 private panels=new Pool(125)
 private glass=new Pool(91)
 private far=new Pool(172)
 private relays:Relay[]
 private repeaters:Repeaters
 private walk:WalkLights
 private lamps:Lamp[]=[]
 private lampsMesh:T.InstancedMesh
 private rd=rng(8932)
 constructor(readonly district:District,readonly game:Game){
  this.city=district.city;this.layers=district.layers
  mediaSquare(district)
  roadWords(this.city,this.layers)
  tactile(this.city,this.layers)
  boundaries(this.city,this.layers)
  this.stores()
  this.exits()
  this.bus()
  this.overhead()
  this.repeaters=new Repeaters(game,district.scene,this.solids,this.details)
  this.walk=new WalkLights(game,district.scene,this.solids,this.details)
  this.lights()
  this.relays=[0,1,2].map(i=>new Relay(this.district,this.game,this.signs,i))
  this.avenue()
  const solid=lambert({side:T.DoubleSide})
  this.solids.finish(this.layers,solid,183,true)
  this.details.finish(this.layers,solid,90,true)
  this.panels.finish(this.layers,this.signs.material,189)
  this.far.finish(this.layers,solid,319,true)
  this.glass.finish(this.layers,lambert({transparent:true,opacity:.42,depthWrite:false,side:T.DoubleSide}),108,false,false)
  const lights=this.lampsMesh=new T.InstancedMesh(new T.CircleGeometry(.178,14),new T.MeshBasicMaterial({color:0xffffff,toneMapped:false,side:T.DoubleSide}),this.lamps.length*3)
  lights.frustumCulled=false;lights.instanceMatrix.setUsage(T.DynamicDrawUsage)
  district.scene.add(lights)
 }
 update(film?:{x:number;z:number;open:boolean;t:number}){
  this.walk.update(film)
  this.repeaters.update()
  for(const r of this.relays)r.update(film?.t)
  const v=film||this.game.player,mesh=this.lampsMesh
  let k=0
  const color=new T.Color()
  for(const p of this.lamps){
   if(Math.hypot(p.x-v.x,p.z-v.z)>242)continue
   const state=film?(p.main===film.open?'go':'stop'):this.game.traffic.aspect(p.j,this.game.voltage,p.main)
   const flash=state==='dark'&&(this.game.time%1.45)<.52
   const current=state==='go'?2:state==='stop'?0:state==='amber'||flash?1:-1
   for(let i=0;i<3;i++){
    color.setHex(i===current?[0xff2512,0xffbf24,0x22ff98][i]:[0x3f1315,0x362a1c,0x0c302a][i])
    mesh.setMatrixAt(k,p.matrices[i]);mesh.setColorAt(k++,color)
   }
  }
  mesh.count=k;mesh.instanceMatrix.needsUpdate=true
  if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
 }
 private stores(){
  for(const q of this.district.architecture.fronts){
   const {x,y,z,angle,w,h,id,tall}=q
   if(extent(x,z)>332)continue
   const f=frame(x,y,z,angle),r=rng(id)
   const labels=this.panels.at(x,z),d=this.solids.at(x,z),near=this.details.at(x,z)
   const count=clamp(Math.floor(w/5.5),1,5)
   const a=tall?Math.min(10,w*.62):w*.94
   const rows=tall?1:count
   for(let j=0;j<rows;j++){
    const u=tall?0:(j-(rows-1)*.5)*a/rows
    const width=a/rows-.15,b=tall?1.44:clamp(width*.25,.75,1.24)
    const top=tall?Math.max(5.1,h-.25):Math.max(3.5,h-.01)
    f.box(d,u,top,.245,width+.14,b+.1,.37,dark)
    f.face(labels,u,top,.448,width,b,white,this.signs.uv(tall?40+~~(r()*15):~~(r()*40)))
    if(!tall&&r()>.43){
     const rise=h+1.74
     f.box(near,u,rise,.26,width*.78,.8,.36,light)
     f.face(labels,u,rise,.45,width*.75,.74,white,this.signs.uv(~~(r()*40)))
    }
   }
   if(!tall){
    const sign=frame(...f.pt(w*.42,0,1.04),angle+Math.PI/2)
    sign.box(near,0,4.22,0,1.24,1.64,.26,dark)
    sign.face(labels,0,4.22,.145,1.18,1.51,white,this.signs.uv(144+~~(r()*4)))
    const rev=frame(...f.pt(w*.42,0,1.04),angle-Math.PI/2)
    rev.face(labels,0,4.22,.145,1.18,1.51,white,this.signs.uv(144+~~(r()*4)))
   }else if(w>16 && (r()>.67||x>1220&&Math.abs(z)<90)){
    const w1=Math.min(22,w*.72),y1=11.5+w1*.19
    f.box(d,0,y1,.94,w1+.54,w1*.53+.55,.41,0x24303a)
    f.box(near,0,y1-.2,.49,w1-.4,w1*.46,.82,dark)
    const ad=(Math.floor(x/121)+Math.floor(Math.abs(z)/34)+4*(x<0?9:0)+(z>0?2:0))%4
    f.face(labels,0,y1,1.171,w1,w1*.53,white,this.signs.uv(110+ad))
   }
  }
 }
 private exits(){
  const nose=[0xd2d5ce,0x959fa1,0x6f8188,0x536773,0x44555d,0x394e59,0x31404c,0x2d3a45]
  for(const [x,z,nx,nz,num,name,w,style] of this.city.data.stairs){
   const y=this.city.height(x,z)+.124
   const a=Math.atan2(nx,-nz)
   const f=frame(x,y,z,a)
   const d=this.solids.at(x,z),det=this.details.at(x,z),p=this.panels.at(x,z),g=this.glass.at(x,z)
   const length=stairLength,cap=style!=='구형'
   f.box(d,0,.014,0,length,.08,w,0x253440)
   // The stairwell ends below street level. Close the far parapet so
   // the pavement beyond it doesn't read as a walk-through passage.
   f.box(d,length*.5-.08,.43,0,.16,.97,w-.16,0xa6a9a7)
   f.box(det,length*.5-.08,.916,0,.265,.087,w+.08,light)
   f.box(det,length*.5-.181,.444,0,.063,.82,w-.28,0x2d3a40)
   for(let i=0;i<15;i++){
    const u=-3.61+7.05*(1-Math.pow(.851,i))
    f.box(det,u,.06,0,.07-i*.003,.017,w-.28,nose[Math.min(i,nose.length-1)])
    if(i<2)f.box(det,u+.065,.06,0,.04,.014,w-.28,0xe9ab31)
   }
   for(const side of [-1,1]){
    const v=side*(w*.5-.056)
    f.box(d,0,.41,v,length,.91,.165,0xb8b6ae)
    f.box(det,0,.912,v,length,.102,.27,0xced4d5)
    f.box(det,0,1.065,v,length,.076,.096,light)
    for(let i=-1;i<=1;i++){
     f.box(d,i*length*.44,1.72,v,.144,3.59,.14,metal)
     if(cap&&i!==1)f.box(g,(i+.5)*length*.44,1.84,v,3.21,1.85,.07,0x7fadb2)
    }
    f.box(d,0,3.28,v,length+.52,.24,.21,dark)
    // Stainless handrail with a short level grip, amber end band and
    // two wall brackets. The sloping portion disappears into the stair.
    const b=v-side*.182
    const pipe=(u:number,h:number,end:number,top:number,r:number,col:number)=>
      bar(det,f.pt(u,h,b),f.pt(end,top,b),r,col,8)
    pipe(-3.98,.835,-3.98,.927,.026,metal)
    pipe(-3.98,.925,-3.895,.985,.026,light)
    pipe(-3.9,.984,-3.72,.984,.028,0xeebe42)
    pipe(-3.72,.984,-3.52,.984,.026,light)
    pipe(-3.53,.984,-1.65,.044,.026,light)
    for(const u of [-3.55,-2.32]){
     const h=.955-Math.max(0,u+3.53)*.5
     bar(det,f.pt(u,h-.102,v),f.pt(u,h-.102,b),.018,metal)
     pipe(u,h-.103,u,h,.018,metal)
    }
    if(cap){
     f.box(det,0,1.42,v,6.46,.067,.078,0xc9dbd9)
     f.box(det,0,1.36,v,6.46,.034,.079,0x1e876b)
    }
   }
   if(cap){
    f.box(g,0,3.34,0,length+.46,.103,w+.2,0x7eacbc)
    for(let j=-4;j<=4;j++)f.box(det,j*.93,3.31,0,.091,.131,w+.21,metal)
   }
   const station=(name==='삼성'?0:name==='선릉'?1:2)
   const key=60+station*10+Number(num)-1
   f.box(d,0,2.92,w*.5,5.7,1.22,.17,0x173644)
   f.face(p,0,2.92,w*.5+.097,5.62,1.16,white,this.signs.uv(key))
   const reverse=frame(...f.pt(-length*.45,0,0),a+Math.PI/2)
   reverse.box(d,0,2.83,0,w,.88,.19,dark)
   reverse.face(p,0,2.83,.11,w-.09,.81,white,this.signs.uv(key))
   const [tx,ty,tz]=f.pt(-length*.49,0,w*.53+.18)
   const marker=frame(tx,ty,tz,a)
   marker.box(d,0,2.31,0,.48,4.62,.38,0x182e38)
   marker.box(d,0,4.78,0,.72,.75,.64,0x183341)
   marker.box(det,0,3.95,0,.53,.21,.42,0x0b9953)
   // Reuse the roundels in the 340 x 74 station sign atlas. The dotted
   // warning strip and ribbed guide path are already laid by roadpaint.
   const [u,,,top]=this.signs.uv(key)
   const roundel=(cx:number):V4=>[u+(cx-32)/2048,top-67/2048,u+(cx+28)/2048,top-7/2048]
   for(let j=0;j<4;j++){
    const face=frame(tx,ty,tz,a+j*Math.PI/2)
    face.face(p,0,4.78,j%2?.365:.325,.612,.612,white,roundel(304))
   }
   const post=frame(tx,ty,tz,a+Math.PI/2)
   post.box(det,0,.119,0,.441,.291,.543,metal)
   post.box(det,0,1.48,.246,.352,.916,.034,0x314950)
   post.face(p,0,1.728,.267,.323,.323,white,roundel(38))
   post.box(det,0,1.388,.268,.043,.214,.015,0xf0f3eb)
   det.tri(post.pt(-.112,1.342,.278),post.pt(0,1.206,.278),post.pt(.112,1.342,.278),0xf0f3eb)
  }
 }
 private bus(){
  for(const [x,z,nx,nz,name] of this.city.data.buses){
   const y=this.city.height(x,z)+.197
   const a=Math.atan2(nx,-nz),f=frame(x,y,z,a)
   const d=this.solids.at(x,z),det=this.details.at(x,z),p=this.panels.at(x,z),g=this.glass.at(x,z)
   const small=this.city.closest(x,z)?.i!==0&&Math.abs(z)>55
   const w=small?4.85:7.45
   for(let j=-1;j<=1;j++){
    f.box(d,j*(w*.5-.24),1.32,-.81,.098,3.12,.112,metal)
    if(j!==1)f.box(g,(j+.5)*(w*.5-.24),1.27,-.81,w*.5-.26,2.39,.041,0x7eb3bb)
   }
   f.box(d,0,2.73,0,w,.26,2.36,dark)
   f.box(d,0,2.88,0,w+.05,.047,2.49,0x6ba5b8)
   f.box(det,0,2.73,1.186,w,.045,.028,0x29b3c8)
   f.box(d,0,.39,-.38,w*.51,.135,.51,0xb09369)
   for(const t of [-1,0,1])f.box(det,t*.95,.22,-.4,.12,.57,.37,metal)
   f.box(d,1.76,1.67,-.64,.97,1.32,.18,dark)
   f.face(p,1.76,1.67,-.53,.9,1.23,white,this.signs.uv(small?142:141))
   const index=name.includes('삼성역')?127:name.includes('포스코')?128:name.includes('선릉')?129:name.includes('역삼역')?131:133
   f.box(d,0,2.7,1.21,2.62,.84,.14,dark)
   f.face(p,0,2.7,1.299,2.55,.79,white,this.signs.uv(index))
   const flag=frame(...f.pt(-w*.53,0,.43),a+Math.PI/2)
   flag.box(d,0,1.44,0,.12,3.11,.12,metal)
   flag.box(d,0,2.17,0,1.05,1.68,.175,0x37639d)
   flag.face(p,0,2.17,.096,.99,1.48,white,this.signs.uv(small?142:141))
   flag.box(det,0,3.1,0,1.12,.2,.22,0x459a7b)
   // Independent advertising lightbox visible to oncoming traffic.
   const billboard=frame(...f.pt(w*.42,0,small?0:-.506),a-Math.PI/2)
   billboard.box(d,0,1.31,0,1.74,2.44,.191,dark)
   billboard.face(p,0,1.31,.102,1.61,2.31,white,this.signs.uv(small?142:141))
  }
 }
 private overhead(){
  for(const j of this.city.traffic.junctions){
   for(const a of j.approaches){
    const west=a.side==='E',axis=a.side==='E'||a.side==='W'
    const [b,c]=a.stop
    let x=(b[0]+c[0])/2,z=(b[1]+c[1])/2
    let ang=west?-Math.PI/2:a.side==='W'?Math.PI/2:a.side==='S'?0:Math.PI
    let width=len(b,c)
    const major=j.main&&axis
    if(major){
     width=15.5
     z=this.city.center(x)+(west?-8.66:8.66)
    }else{
     const rr=this.city.closest(x,z,2)
     if(!rr||rr.i===0)continue
     width=rr.road.w*.5-.45
     const s=(j.x-x)*rr.dx+(j.z-z)*rr.dz>0?1:-1
     x=rr.x-rr.dz*(width*.5+.43)*s;z=rr.z+rr.dx*(width*.5+.43)*s
     ang=Math.atan2(rr.dx*s,-rr.dz*s)
    }
    const y=this.city.height(x,z)
    const f=frame(x,y,z,ang)
    const d=this.far.at(x,z),p=this.panels.at(x,z),small=this.details.at(x,z)
    const mast=width*.5+1.15
    const [mx,my,mz]=f.pt(mast,0,0)
    const arterial=major&&[1421,1068,803,80,-509,-1065].some(x=>Math.abs(x-j.x)<4)
    d.pole(mx,my-.48,mz,arterial?9.67:7.62,.156,.093,0x62767b,8)
    d.pole(mx,my-.35,mz,1.28,.248,.234,0x586369,7)
    f.box(d,mast*.39,6.82,0,mast*1.25,.178,.18,dark)
    f.box(d,mast*.39,6.79,0,mast*1.25,.076,.212,metal)
    f.box(d,mast-.29,6.39,0,.73,.19,.24,dark)
    for(const offset of major?[-1.57,4.35]:[0]){
     const loc=f.pt(offset,6.04,0),s=frame(...loc,ang)
     s.box(d,0,0,0,1.767,.557,.32,0x171f23)
     s.box(d,0,.29,.12,1.8,.07,.44,0x1f272c)
     for(const sign of [-1,1])s.box(d,sign*.63,.54,0,.095,.57,.083,0x2a383b)
     const matrices=[]
     for(const u of [-.51,0,.51]){
      const m=new T.Matrix4().makeRotationY(-ang)
      const [a,b,c]=s.pt(u,0,.169)
      m.setPosition(a,b,c)
      matrices.push(m)
      s.box(small,u,.175,.28,.4,.064,.291,0x152027)
     }
     this.lamps.push({x,z,j,main:major||!j.main&&!axis,matrices})
    }
    if(arterial){
     f.box(d,mast*.46,8.76,-.21,mast*1.12,.109,.196,metal)
     const sign=west?(j.x>572?100:j.x>-232?101:102):j.x>620?104:j.x>-250?103:105
     const panelX=west?-.1:.35
     f.box(d,panelX,8.53,0,9.73,2.58,.245,0xdce1d8)
     f.face(p,panelX,8.53,.137,9.66,2.52,white,this.signs.uv(sign))
     for(let i=0;i<4;i++)f.box(d,panelX-3+i*2,8.56,-.21,.095,2.67,.18,0x7c8a85)
     f.box(d,6.38,8.19,0,1.43,1.74,.16,light)
     f.face(p,6.38,8.19,.091,1.4,1.71,white,this.signs.uv(140))
    }
    const nm=j.x>1210?121:j.x>540?122:j.x>-243?123:j.x>-740?124:125
    f.box(d,mast-1.52,4.64,0,2.95,.954,.15,0x314e65)
    f.face(p,mast-1.52,4.64,.092,2.88,.883,white,this.signs.uv(major?nm:120))
    for(let i=0;i<2;i++)f.box(small,mast,.45+i*.34,0,.456,.17,.44,i?0x292927:0xe9b137)
    // The signal poles are reproportioned to the game's lane width.
   }
  }
 }
 private lights(){
  const r=this.rd
  this.city.data.roads.slice(0,6).forEach((road,id)=>{
   for(let i=0;i<road.xy.length-1;i++){
    const [ax,az]=road.xy[i],[bx,bz]=road.xy[i+1],length=len([ax,az],[bx,bz])
    if(length<20)continue
    const dx=(bx-ax)/length,dz=(bz-az)/length
    for(const side of [-1,1])for(let s=16+(side===-1?1:5);s<length-4;s+=32+1.74*r()){
     const x=ax+dx*s-dz*side*(road.w*.5+1.26),z=az+dz*s+dx*side*(road.w*.5+1.26)
     if(extent(x,z)>465||this.city.onRoad(x,z,.6)||this.city.blocked(x,z,.25,false))continue
     if(this.city.junctions.some(j=>Math.hypot(x-j.x,z-j.z)<36))continue
     const y=this.city.height(x,z)+.11
     const a=Math.atan2(dx*side,-dz*side),f=frame(x,y,z,a)
     const d=this.far.at(x,z),n=this.details.at(x,z)
     d.pole(x,y-.56,z,10.94,.116,.071,0x61737a,7)
     d.pole(x,y-.19,z,1.29,.209,.164,0x424951,7)
     f.box(d,1.4,10.25,0,3.08,.118,.127,0x738184)
     f.box(d,2.88,10.211,0,1.49,.2,.45,0x6d7c81)
     f.box(n,2.88,10.11,0,1.4,.04,.39,0xe4f1e9)
     f.box(n,-.65,6.8,0,1.43,.11,.136,metal)
     f.box(n,-1.22,6.72,0,.65,.19,.32,metal)
     f.box(n,-1.22,6.61,0,.58,.05,.28,white)
     if(!id&&r()>.38){
      const t=frame(x,y,z,side<0?-Math.PI/2:Math.PI/2)
      const c=r()>.45?0x1d7394:0xeb7039
      for(const j of [-1,1]){
       t.box(n,j*.59,6.65,0,1.04,.049,.054,light)
       t.box(d,j*.6,5.1,0,.94,3.06,.044,c)
       t.box(d,j*.6,4.14,0,.93,.076,.069,0xf6ead8)
       t.box(d,j*.6,5.74,0,.15,1.04,.055,0xf9eedb)
      }
     }
    }
   }
  })
 }
 private avenue(){
  const c=this.city
  for(let x=-1420;x<1690;x+=6.9){
   for(const sign of [-1,1]){
    const z=c.center(x)+17.17*sign
    if(c.onRoad(x,z,.3)||c.blocked(x,z,.43))continue
    const y=c.height(x,z)+.11,d=this.details.at(x,z)
    if(this.rd()>.31){
     d.pole(x,y-.13,z,.93,.09,.081,0x444c4f)
     d.pole(x,y+.57,z,.12,.091,.091,0xc0ae5e)
     d.pole(x,y+.77,z,.04,.09,.059,0x969b9c)
    }
   }
  }
  for(const t of parks){
   const f=frame(t.x,c.height(t.x,t.z)+.018,t.z,0)
   const d=this.details.at(t.x,t.z),p=this.panels.at(t.x,t.z)
   for(const sign of [-1,1]){
    f.box(d,0,.013,sign*1.91,7,.02,.1,0xf7e5b1)
    f.box(d,sign*3.46,.013,0,.1,.02,3.91,0xf7e5b1)
   }
   const z=t.z>0?2.61:-2.61
   f.box(d,3.38,1.21,z,.093,2.64,.098,metal)
   f.box(d,3.38,2.42,z,.88,1.09,.14,0x2846ac)
   f.face(p,3.38,2.42,z+.086,.81,1.02,white,this.signs.uv(146))
  }
 }
}
