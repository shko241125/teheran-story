import * as T from 'three'
import type {Game} from '../game'
import {clamp,wrap} from '../math'
import {CarView,mats} from './assets'
import {Draw,lambert} from './mesh'

// Reuse the service chassis, including the exact cab, wheels and suspension.
// The recovery fleet has its own vinyl, roof load and machine vision module.
function graphics(crew:boolean){
 const cv=document.createElement('canvas')
 cv.width=cv.height=1024
 const c=cv.getContext('2d')!
 c.fillStyle='#0d1d28';c.fillRect(0,0,1024,1024)
 c.textAlign='center';c.textBaseline='middle'
 const row=(s:string,y:number,h:number,n:number,bg:string,fg:string)=>{
  c.fillStyle=bg;c.fillRect(0,y,1024,h)
  c.fillStyle=fg;c.font='920 '+n+'px THRKR, sans-serif'
  c.fillText(s,512,y+h*.5,960)
 }
 row(crew?'31선  1418':'41선  1417',0,224,190,'#eff0e4','#0c1b26')
 c.fillStyle='#19397b';c.fillRect(0,0,64,224);c.fillStyle='white';c.font='750 32px THRKR,sans-serif';c.fillText('KR',32,172)
 row('I   E   U   M    /    R',230,116,93,'#13202b','#e3edee')
 row(crew?'전 력 회 수 반':'자 동 회 수 반',355,195,157,'#f05c23','#ffffff')
 row(crew?'C R E W    /    1 2':'T R A C K    /    0 7',562,135,105,'#19252c','#ffffff')
 row(crew?'현장지원  •  12':'시설관리  •  07',710,132,104,'#1a2835','#ffffff')
 const tex=new T.CanvasTexture(cv)
 tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;tex.flipY=false
 return tex
}
function livery(v:CarView,crew:boolean){
 const swaps:((on:boolean)=>void)[]=[]
 const palette=[[0x008c91,0xea5b22],[0x164545,0x16212a],[0x33e0d2,0xffc041],[0xdee6e5,0x35414b]].map(([a,b])=>[new T.Color(a),new T.Color(b)])
 let tape:T.Texture|undefined
 mats(v.visual,(mesh,m)=>{
  if(m.name==='Graphics'){
   const original=m.map
   tape??=graphics(crew)
   swaps.push(on=>{m.map=on?tape!:original;m.needsUpdate=true})
  }
  if(m.name!=='Trim')return
  const source=mesh.geometry.getAttribute('color')
  if(!source)return
  const col=new T.Uint16BufferAttribute(new Uint16Array(source.count*3),3,true)
  let changed=false
  for(let i=0;i<col.count;i++){
   col.setXYZ(i,source.getX(i),source.getY(i),source.getZ(i))
   for(const [a,b] of palette){
    if(Math.abs(col.getX(i)-a.r)+Math.abs(col.getY(i)-a.g)+Math.abs(col.getZ(i)-a.b)>.0003)continue
    col.setXYZ(i,b.r,b.g,b.b)
    changed=true;break
   }
  }
  if(changed){
   // Mesh geometries are shared by the glTF clones. Keep other vans intact.
   mesh.geometry=mesh.geometry.clone()
   swaps.push(on=>{mesh.geometry.setAttribute('color',on?col:source)})
  }
 })
 return (on:boolean)=>{for(const change of swaps)change(on)}
}
const dark=0x101a20,frame=0x273641,metal=0x718292,orange=0xf76324,black=0x080e15
export class Recovery extends CarView {
 private optics=new T.Group()
 private glow=new T.MeshBasicMaterial({color:0xff5328,toneMapped:false})
 private left=this.glow.clone()
 private right=this.glow.clone()
 private cursor=new T.Mesh(new T.BoxGeometry(.22,.047,.016),new T.MeshBasicMaterial({color:0xffefe2,toneMapped:false}))
 private rig=new T.Group()
 private useLivery:(on:boolean)=>void
 private enabled=false
 constructor(crew=false){
  super(2,crew?undefined:0x22313e)
  this.useLivery=livery(this,crew)
  this.root.add(this.rig)
  this.rig.visible=false
  const d=new Draw(),lens=new Draw()
  // Twin rails with two low aerials, an electronics box and quick clamps.
  for(const side of [-1,1]){
   d.box(side*.637,2.064,.24,.055,.046,2.88,frame)
   d.box(side*.637,2.087,.24,.038,.009,2.79,metal)
   for(const z of [-1.052,.25,1.556]){
    d.box(side*.637,2.004,z,.09,.098,.126,dark)
    d.box(side*.637,2.083,z,.08,.026,.093,dark)
   }
   const pin=side*.512
   d.pole(pin,2.022,.984,.072,.038,.025,metal,10)
   d.pole(pin,2.094,.984,.315,.011,.004,dark,7)
   d.box(pin,2.411,.984,.014,.012,.014,orange)
  }
  d.box(0,2.07,.71,1.126,.116,.92,frame)
  d.box(0,2.132,.71,1.08,.048,.858,dark)
  for(let j=0;j<13;j++)d.box(0,2.162,.349+.06*j,.916,.017,.021,metal)
  for(const z of [-.963,.088,1.492])d.box(0,2.114,z,1.43,.038,.072,dark)
  // Sensor rotates relative to the body, driven by the actual sight sensor.
  const gimbal=new Draw(),reader=new Draw()
  d.pole(0,2.017,-.428,.061,.176,.154,dark,20)
  d.pole(0,2.078,-.428,.024,.153,.147,metal,20)
  gimbal.box(0,.068,0,.33,.129,.299,dark)
  gimbal.box(0,.122,0,.305,.041,.292,frame)
  gimbal.box(0,.071,-.139,.271,.079,.048,black)
  for(let j=-1;j<=1;j++){
   gimbal.box(j*.083,.072,-.157,.065,.067,.021,metal)
   gimbal.box(j*.083,.072,-.164,.054,.054,.011,black)
   reader.box(j*.083,.072,-.172,.04,.04,.006,0xffffff)
  }
  this.optics.add(gimbal.mesh(lambert(),true),reader.mesh(this.glow))
  this.optics.position.set(0,2.102,-.428);this.rig.add(this.optics)
  for(const side of [-1,1]){
   // The strip behind the windscreen remains readable from a low seat.
   const pods=new Draw()
   const x=side*.475
   d.box(x,2.158,-.96,.394,.088,.16,black)
   d.box(x,2.205,-.96,.396,.016,.165,frame)
   d.box(x,.704,-2.446,.53,.093,.167,dark)
   d.box(side*.401,1.123,-1.802,.482,.076,.081,dark)
   d.box(side*.585,1.929,2.263,.49,.144,.101,black)
   for(let j=-2;j<=2;j++){
    const dx=side*j
    pods.box(x+dx*.073,2.157,-.966,.061,.056,.165,0xffffff)
    pods.box(side*.401+dx*.088,1.125,-1.847,.076,.038,.018,0xffffff)
    pods.box(x+dx*.097,.705,-2.532,.079,.046,.01,0xffffff)
    pods.box(side*.585+dx*.092,1.929,2.318,.082,.079,.021,0xffffff)
   }
   this.rig.add(pods.mesh(side<0?this.left:this.right))
   d.box(side*.34,.601,-2.507,.062,.317,.078,frame)
   d.box(side*.34,.555,-2.548,.054,.143,.019,metal)
  }
  d.box(0,.809,-2.49,.982,.123,.116,frame)
  d.box(0,.809,-2.554,.928,.078,.022,black)
  for(let i=-9;i<=9;i++)lens.box(.047*i,.808,-2.568,.039,.042,.011,0xffffff)
  this.cursor.position.set(0,.808,-2.579)
  this.rig.add(d.mesh(lambert(),true),lens.mesh(this.glow),this.cursor)
  if(!crew)this.kit(true)
 }
 kit(enabled:boolean){
  if(enabled===this.enabled)return
  this.rig.visible=this.enabled=enabled
  this.useLivery(enabled)
  this.paintIndex=-1
  for(const {material} of this.paintSlots)material.color.setHex(enabled?0x22313e:0xe8edea)
 }
 color(index:number){if(!this.enabled)super.color(index)}
 private lampsOn(now:number,moving:boolean,signal:number,scan:number){
  this.optics.rotation.y=scan
  const glow=moving?.5+.5*Math.sin(now*Math.PI*3.4):.56
  this.glow.color.setHex(signal)
  this.left.color.setHex(signal).multiplyScalar(.17+.83*glow)
  this.right.color.setHex(signal).multiplyScalar(1-.83*glow)
  this.cursor.position.x=moving?Math.sin(now*6.25)*.331:0
 }
 outfit(g:Game,time=g.time){
  this.kit(g.state.settings.crewVan&&g.state.badges.includes('pair'))
  if(!this.enabled)return
  const moving=!g.state.settings.reduced
  const active=g.indicators.signal===2
  this.lampsOn(time,moving,active?0xffa12a:0x5ef9cd,moving?Math.sin(time*1.7)*.42:0)
 }
 follow(g:Game,dt:number){
  const q=g.chase,p=g.service
  this.root.visible=!!p
  if(!p)return
  this.park(g.city,p)
  const scan=q.active?clamp(wrap(q.sensorYaw-q.yaw),-.81,.81):0,moving=!g.state.settings.reduced
  const signal=!q.active?g.escort.status==='lost'?0xffb229:0x5bffd5:
   q.authorization>0||q.acknowledge>0||q.cooling>0&&!q.alert?0x55ffd9:!q.inSight?0xffb229:q.alert>0?0xff212d:0xff5015
  this.lampsOn(g.time,moving,signal,scan)
  for(let i=0;i<this.wheels.length;i++){
   const wheel=this.wheels[i];wheel.rotation.x-=dt*p.speed/.36
   if(i<2)wheel.rotation.y=clamp(-scan,-.34,.34)
   const cal=wheel.getObjectByName('caliper_'+['FL','FR','RL','RR'][i])
   if(cal)cal.rotation.x=-wheel.rotation.x
  }
  for(const brake of this.brakes)brake.emissiveIntensity=(q.active?q.wait>0:g.escort.braking)||p.speed<1?3.6:.6
 }
}
