import * as T from 'three'
import {type Pool,frame} from './mesh'
import type {Game} from '../game'
import type {Junction} from '../city'
import {crossingClock} from '../coda'
import {clamp} from '../math'

type Post={x:number;z:number;matrix:T.Matrix4;j:Junction;along:boolean}
type Film={x:number;z:number;t:number;open:boolean}
const dark=0x1e282d,black=0x0b1518,alloy=0x8d9494
const segments=['abcdef','bc','abdeg','abcdg','bcfg','acdfg','acdefg','abc','abcdefg','abcdfg']
const bars=[[0,0,28,6],[24,4,6,26],[24,34,6,26],[0,58,28,6],[-2,34,6,26],[-2,4,6,26],[0,29,28,6]]

/** One atlas shared by every pedestrian head. The core and the auxiliary
 * countdown occupy an L shape. Each phase has two gait poses. */
function faceTexture(){
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=1536
 const c=canvas.getContext('2d')!
 for(let slot=0;slot<64;slot++){
  c.save();c.translate((slot%8)*192,(slot>>3)*192)
  const wait=slot===1,go=slot>=2,step=!!(slot%2)
  const seconds=slot>>1
  c.fillStyle='#0a1015'
  c.fillRect(1,1,94,190);c.fillRect(95,97,96,94)
  const disc=(x:number,y:number,r:number)=>{
   c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()
  }
  for(const y of [48,144]){
   c.fillStyle='#323738';disc(48,y,44)
   c.fillStyle='#161d1f';disc(48,y,42)
  }
  // Stand upright in red, walk in two distinct green poses.
  c.fillStyle=c.strokeStyle=wait?'#ff381f':'#301d20'
  c.lineJoin=c.lineCap='round'
  c.shadowBlur=wait?6:0;c.shadowColor='#ff2317'
  disc(48,23,8)
  c.fillRect(40,34,16,21)
  function line(w:number,...xy:number[]){
   c.lineWidth=w;c.beginPath();c.moveTo(xy[0],xy[1])
   for(let i=2;i<xy.length;i+=2)c.lineTo(xy[i],xy[i+1])
   c.stroke()
  }
  for(const d of [-1,1]){
   line(6,48+8*d,36,48+13*d,39,48+13*d,53)
   line(7.4,48+4.6*d,53,48+4.6*d,74)
  }
  c.fillStyle=c.strokeStyle=go?'#4ffff0':'#102c27'
  c.shadowColor='#1eff88';c.shadowBlur=go?6:0
  disc(55,119,7.5)
  line(13,50,135,45,149)
  if(step){
   line(7,43,150,53,159,52,171)
   line(7,46,150,40,161,27,161)
   line(5,51,132,58,144,68,143)
   line(5,49,132,37,132,33,143)
  }else{
   line(7.3,45,150,59,158,63,172)
   line(7.3,45,150,39,162,27,171)
   line(5.6,51,134,60,144,69,140)
   line(5.6,49,133,35,134,28,146)
  }
  if(go&&seconds<31)for(let k=0;k<2;k++){
   const value=k?seconds%10:Math.floor(seconds/10)
   for(const [i,[x,y,w,h]] of bars.entries()){
    const on=segments[value].includes('abcdefg'[i])&&(k||value)
    c.fillStyle=on?'#4dffaf':'#182b25';c.shadowBlur=on?3:0
    c.fillRect(110+k*39+x,112+y,w,h)
   }
  }
  c.shadowBlur=0
  c.fillStyle='#14191250'
  for(let n=1;n<47;n++){
   const count=n<24?94:190
   c.fillRect(n*4,191-count,1,count)
   c.fillRect(1,n*4,count,1)
  }
  c.restore()
 }
 const tex=new T.CanvasTexture(canvas)
 tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
 return tex
}

export class WalkLights{
 private posts:Post[]=[]
 private mesh:T.InstancedMesh
 private slots:T.InstancedBufferAttribute
 constructor(private game:Game,scene:T.Scene,solids:Pool,details:Pool){
  const c=game.city
  // Keep the public pole locations that lie outside lane and obstacle
  // buffers. The furniture and lens design are original game geometry.
  const points=c.data.signals.map(([x,z])=>({x,z,side:0}))
  // Fill gaps in the survey at usable curbs. Face inward and bind
  // directly to the same head as the simulated pedestrian.
  for(const road of game.people.crossings)for(const side of [-1,1]){
   const z=road.z+side*17.43
   for(const off of [2.58,-2.58,3.15,-3.15]){
    const x=road.x+off
    if(c.onRoad(x,z,.52)||c.blocked(x,z,.52)||road.lanes.some(u=>Math.abs(u-x)<.58))continue
    const old=points.find(p=>Math.hypot(x-p.x,z-p.z)<1.15&&!c.onRoad(p.x,p.z,.52)&&!c.blocked(p.x,p.z,.52))
    if(old)old.side=side
    else points.push({x,z,side})
    break
   }
  }
  for(const {x,z,side} of points){
   if(c.onRoad(x,z,.52)||c.blocked(x,z,.52))continue
   const r=c.closest(x,z)
   const a=side?(side>0?Math.PI:0):r?Math.atan2(x-r.x,r.z-z):z>0?Math.PI:0
   const j=c.junctions.reduce((p,q)=>Math.hypot(x-q.x,z-q.z)<Math.hypot(x-p.x,z-p.z)?q:p)
   const along=Math.abs(Math.sin(a))>.71
   const h=c.surface(x,z),f=frame(x,h,z,a)
   const d=solids.at(x,z),n=details.at(x,z)
   d.pole(x,h-.17,z,3.34,.076,.055,alloy,9)
   d.pole(x,h-.13,z,.46,.136,.097,dark,9)
   d.pole(x,h+.25,z,.061,.111,.103,alloy,9)
   f.box(d,0,2.683,.071,.39,.777,.214,dark)
   f.box(d,.36,2.498,.065,.366,.39,.231,dark)
   for(const level of [2.69,3.066]){
    f.box(d,0,level,.226,.403,.035,.236,black)
    for(const side of [-1,1]){
     f.box(n,side*.185,level-.058,.223,.025,.144,.175,black)
     f.box(n,side*.143,level-.306,.186,.021,.021,.012,alloy)
    }
   }
   f.box(d,.36,2.686,.203,.37,.03,.212,black)
   f.box(n,0,2.214,-.012,.19,.098,.168,alloy)
   f.box(d,0,1.13,.078,.201,.328,.155,0xe9ac19)
   f.box(n,0,1.142,.158,.159,.236,.012,0x253746)
   f.box(n,0,1.091,.169,.084,.074,.031,0xffc33d)
   for(let i=0;i<4;i++)f.box(n,0,1.15+i*.022,.17,.116,.009,.019,black)
   const location=f.pt(.18,2.683,.19)
   const matrix=new T.Matrix4().makeRotationY(-a).setPosition(...location)
   this.posts.push({x,z,j,along,matrix})
  }
  const geo=new T.PlaneGeometry(.72,.72)
  const mat=new T.MeshBasicMaterial({map:faceTexture(),alphaTest:.5,toneMapped:false})
  this.slots=new T.InstancedBufferAttribute(new Float32Array(this.posts.length),1)
  this.slots.setUsage(T.DynamicDrawUsage)
  geo.setAttribute('stateID',this.slots)
  mat.onBeforeCompile=shader=>{
   shader.vertexShader='attribute float stateID;\n'+shader.vertexShader
    .replace('#include <uv_vertex>',`#include <uv_vertex>
     vMapUv=(vMapUv*.99+vec2(.005)+vec2(mod(stateID,8.),7.-floor(stateID/8.)))*.125;`)
  }
  this.mesh=new T.InstancedMesh(geo,mat,this.posts.length)
  this.mesh.frustumCulled=false
  this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  scene.add(this.mesh)
 }
 update(film?:Film){
  const g=this.game,p=film||g.player
  const step=g.state.settings.reduced?0:Math.floor((film?.t??g.time)*3.1)%2
  let i=0
  for(const q of this.posts){
   if(Math.hypot(q.x-p.x,q.z-p.z)>112)continue
   const n=film?(q.along?film.open?31:0:crossingClock(film.t)):g.traffic.pedestrian(q.j,g.voltage,q.along)
   this.slots.setX(i,n<0?0:n===0?1:clamp(n,1,31)*2+step)
   this.mesh.setMatrixAt(i++,q.matrix)
  }
  this.mesh.count=i;this.mesh.visible=i!==0
  this.mesh.instanceMatrix.needsUpdate=true;this.slots.needsUpdate=true
 }
}
