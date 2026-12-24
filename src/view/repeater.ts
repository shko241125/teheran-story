import * as T from 'three'
import type {Game} from '../game'
import {laneOffset} from '../city'
import {mastOffset} from '../content'
import {channel,stations,width} from '../reply'
import {bar,Draw,frame,type Pool} from './mesh'
const steel=0x7e919b,cast=0x485460,white=0xf4f2df,black=0x131e24,mint=0x45f3d3,signal=0xffac41

/** Passive directional antenna heads across three westbound lanes.
 * Only a single lane can be active at once, so all four installations
 * share one sign and a single terrain-following approach marker. */
export class Repeaters{
 private display=document.createElement('canvas')
 private sign:T.Mesh
 private texture:T.CanvasTexture
 private gate:T.Group
 private cue=new T.MeshBasicMaterial({color:mint,transparent:true,opacity:.94,depthWrite:false,side:T.DoubleSide,toneMapped:false})
 private glass=this.cue.clone()
 private id=''
 private at=-1
 constructor(readonly g:Game,scene:T.Scene,hardware:Pool,details:Pool){
  const c=g.city
  for(const {x} of stations){
   const z=c.center(x)-mastOffset,y=c.height(x,z)
   const d=hardware.at(x,z),e=details.at(x,z),f=frame(x,y,z,-Math.PI/2)
   d.pole(x,y,z,.83,.265,.226,cast,10)
   d.pole(x,y+.8,z,6.82,.197,.134,steel,10)
   d.pole(x,y+7.62,z,.093,.16,.031,cast,10)
   f.box(d,0,1.1,0,.428,.29,.426,0xffcc22)
   for(const h of [6.16,6.35,7.37])f.box(d,0,h,0,.44,.117,.44,cast)
   // A short triangular brace carries the tapered arm back to the kerb.
   for(const v of [-.114,.114]){
    bar(d,f.pt(0,6.16,v),f.pt(-12.39,6.16,v),.097,steel)
    bar(d,f.pt(0,7.4,v),f.pt(-12.4,6.18,v),.078,steel)
    for(let k=0;k<12;k++){
     const u=1.025*k
     bar(e,f.pt(-u,k%2?6.16:7.4-u*.098,v),f.pt(-u-1.025,k%2?7.3-u*.098:6.16,v),.038,cast)
    }
   }
   for(let lane=1;lane<=3;lane++){
    const u=laneOffset(lane)-mastOffset
    for(const side of [-1,1]){
     const j=u+.93*side
     f.box(e,j,6.04,0,.072,.39,.37,cast)
     f.box(e,j,5.98,.221,.227,.119,.132,black)
     f.box(e,j,5.981,.288,.154,.047,.011,white)
    }
    f.box(d,u,5.69,0,2.78,.754,.258,cast)
    f.box(d,u,5.69,.146,2.69,.686,.096,black)
    f.box(d,u,6.056,.132,2.79,.072,.415,steel)
    for(const h of [5.56,5.81])f.box(e,u,h,-.147,2.66,.053,.03,steel)
    for(let j=0;j<10;j++)f.box(e,u-1.19+j*.064,5.954,.198,.032,.022,.015,0x748a89)
   }
  }
  this.display.width=512;this.display.height=128
  this.texture=new T.CanvasTexture(this.display)
  this.texture.anisotropy=4;this.texture.colorSpace=T.SRGBColorSpace
  this.sign=new T.Mesh(new T.PlaneGeometry(2.65,.66),new T.MeshBasicMaterial({map:this.texture,toneMapped:false}))
  this.sign.rotation.y=Math.PI/2
  this.sign.visible=false
  this.gate=new T.Group()
  this.glass.opacity=.12
  const body=new Draw(),soft=new Draw()
  for(const s of [-1,1]){
   const side=s*width
   body.box(0,.078,side,4,.025,.094,white)
   for(const dx of [-1.9,1.9])body.box(dx,.08,side*.8,.12,.036,width*.41,white)
   body.box(0,.71,side,.116,1.32,.11,white)
   body.box(0,1.554,side,.108,.14,.099,white)
   for(const x of [4,8,12,16]){
    const k=x*.056
    body.quad([x-.52,.07,s*(width-.32+k)],[x-.32,.07,s*(width-.44+k)],
     [x+.73,.07,s*(width+.11+k)],[x+.59,.07,s*(width+.24+k)],white)
   }
   soft.wall([-1.83,side],[1.83,side],.069,1.2,white)
  }
  body.box(0,.077,0,.228,.017,2*width,white)
  soft.wall([0,width],[0,-width],.068,.65,white)
  this.gate.add(body.mesh(this.cue),soft.mesh(this.glass))
  this.gate.visible=false
  scene.add(this.sign,this.gate)
 }
 update(){
  const g=this.g,p=g.receiver
  this.sign.visible=this.gate.visible=!!p&&!g.page
  if(!p||g.page)return
  const c=g.city,speed=channel(g.car.speed*3.6),key=p.index+'-'+speed
  if(key!==this.id){
   this.id=key
   const ctx=this.display.getContext('2d')!
   ctx.fillStyle='#09161a';ctx.fillRect(0,0,512,128)
   const col=speed?'#ffd052':'#70ffdf'
   ctx.fillStyle=ctx.strokeStyle=col
   ctx.lineWidth=13;ctx.lineJoin='round'
   for(const x of [61,451]){
    ctx.beginPath();ctx.moveTo(x,14);ctx.lineTo(x,103)
    ctx.moveTo(x-36,70);ctx.lineTo(x,106);ctx.lineTo(x+36,70);ctx.stroke()
   }
   ctx.textAlign='center';ctx.textBaseline='middle'
   ctx.font='900 69px THRKR,sans-serif'
   const msg=speed==='speed'?'감속':speed==='slow'?'가속':'반송 0'+(p.index+1)
   ctx.fillText(msg,256,46,290)
   ctx.font='700 37px THRKR,sans-serif'
   ctx.fillStyle='#ddfff8';ctx.fillText('30 – 78 km/h',256,104)
   for(let y=1;y<128;y+=4)for(let x=0;x<512;x+=4){
    ctx.fillStyle='#111c';ctx.fillRect(x,y,1,2)
   }
   this.texture.needsUpdate=true
   this.cue.color.setHex(speed?signal:mint)
   this.glass.color.copy(this.cue.color)
  }
  const index=p.index*4+p.lane
  if(index!==this.at){
   this.at=index
   this.sign.position.set(p.x+.206,c.height(p.x,c.center(p.x)-mastOffset)+5.69,p.z)
   this.gate.position.set(p.x,c.height(p.x,p.z),p.z)
   const {pitch,roll}=c.grade(p.x,p.z,0)
   this.gate.rotation.set(pitch,0,roll)
  }
  this.glass.opacity=g.state.settings.reduced?.13:.105+.058*Math.sin(g.time*5.75)
 }
}
