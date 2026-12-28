import * as T from 'three'
import {clamp,ease,lerp,smooth} from '../math'
import type {ActorView} from './assets'

// Each channel represents a region of the clothed surface, not an EMG
// measurement. The order is identical on the left and on the right.
const Cap=0,Flex=1,Extend=2,Grip=3,Hip=4,Quad=5,Ham=6,Calf=7,Shin=8
const count=9
export const channels=count*2
const drives=new WeakMap<T.SkinnedMesh,Float32Array>()

// Author a spindle with a small compensating taper near the tendons.
// Store at most two lobes per vertex. Both the CPU and all shader passes
// use the same radial direction even on duplicated UV seams.
export function bindMuscles(mesh:T.SkinnedMesh){
 const {geometry:g}=mesh,p=g.attributes.position
 const field=new T.BufferAttribute(new Float32Array(p.count*4),4)
 const axis=new T.BufferAttribute(new Int16Array(p.count*4),4,true)
 const values=new Float32Array(channels)
 const bell=(t:number)=>Math.exp(-t*t)
 function profile(t:number){
  return bell(t)-.16*(bell(1.5*(t-1.41))+bell(1.5*(t+1.41)))
 }
 for(let i=0;i<p.count;i++){
  const x=p.getX(i)*1000,h=p.getY(i)*1000,z=p.getZ(i)*1000
  const side=x<0?-1:1,u=Math.abs(x),base=x<0?0:count
  if(h<174||h>1410)continue
  let dx=0,dz=0,a=0,b=0,gainA=0,gainB=0,slopeA=0,slopeB=0
  function radial(cx:number,cz:number){
   const length=Math.max(1,Math.hypot(u-cx,z-cz))
   dx=(u-cx)/length;dz=(z-cz)/length
  }
  function lobe(second:boolean,slot:number,y:number,span:number,mm:number){
   const t=(h-y)/span
   // Limit expansion about the fitted resting section. The forearm
   // stays particularly firm while the finger flexors grip the rim.
   mm*=slot===Grip?.05:slot<=Extend?.085:slot===Hip?.42:.58
   const gain=mm*profile(t)*.001
   const slope=mm*(profile(t+.01)-profile(t-.01))/(.02*span)
   if(second){b=base+slot;gainB=gain;slopeB=slope}
   else{a=base+slot;gainA=gain;slopeA=slope}
  }
  if(h>880&&u>(h<940?182:146)){
   const edge=lerp(185,148,smooth(930,1160,h))
   const sleeve=smooth(edge,edge+26,u)*smooth(880,935,h)*smooth(1410,1350,h)
   if(!sleeve)continue
   radial(220+(1093-h)*.105,18-33*smooth(1093,855,h))
   if(h<1093){
    const grip=sleeve*smooth(1090,1052,h)
    lobe(false,Grip,1010+dx*12,56,grip*(1.68-.6*dz+.27*dx))
   }else{
    const belly=sleeve*smooth(1095,1148,h)*smooth(1330,1245,h)
    const anterior=smooth(.55,-.58,dz)
    lobe(false,Flex,1191,65,belly*anterior*smooth(1265,1226,h)*3.45)
    lobe(true,Extend,1227,74,belly*(1-anterior)*2.7)
    // Above the biceps belly, transition to the deltoid insertion.
    if(h>=1265){
     const outer=smooth(-.39,.68,dx)*smooth(1265,1310,h)
     lobe(false,Cap,1331,61,sleeve*outer*2.85)
    }
   }
  }else if(h<939&&u<183){
   radial(96,lerp(19,-11,smooth(354,489,h)))
   if(h<500){
    const shin=smooth(174,248,h)*smooth(484,421,h)
    lobe(false,Calf,365-14*dx,70,shin*smooth(-.52,.59,dz)*3.95)
    lobe(true,Shin,337,91,shin*smooth(.21,-.88,dz)*1.32)
   }else{
    const thigh=smooth(524,610,h)*smooth(9,56,u)
    const front=smooth(.48,-.58,dz)
    lobe(false,Quad,677+dx*41,99,thigh*front*smooth(861,751,h)*3.7)
    if(h<803)lobe(true,Ham,685,96,thigh*(1-front)*smooth(803,763,h)*2.87)
    else lobe(true,Hip,869,54,smooth(803,847,h)*smooth(939,892,h)*smooth(-.15,.8,dx)*1.85)
   }
  }
  field.setXYZW(i,a,b,gainA,gainB)
  axis.setXYZW(i,side*dx,dz,slopeA,slopeB)
 }
 g.setAttribute('muscleField',field)
 g.setAttribute('muscleAxis',axis)
 drives.set(mesh,values)
 return values
}

// Cyclic distance from a foot event. Stance is shorter during running.
function pulse(phase:number,centre:number,width:number){
 const d=phase-centre
 return Math.exp(-(((d-Math.round(d))/width)**2))
}
const limb=new T.Vector3()
class Side {
 private arm:T.Object3D
 private elbow:T.Object3D
 private hand:T.Object3D
 private knee:T.Object3D
 private ankle:T.Object3D
 constructor(root:T.Object3D,private side:number){
  const joint=(part:string)=>root.getObjectByName(part+(side?'R':'L'))!
  this.arm=joint('Arm');this.elbow=joint('Forearm');this.hand=joint('Hand')
  this.knee=joint('Calf');this.ankle=joint('Foot')
 }
 sample(out:Float32Array,phase:number,pace:number,run:number,brake:number,drive:boolean,load:T.Vector4){
  const j=this.side,k=j*count
  const flex=this.elbow.position.angleTo(limb.copy(this.hand.position).applyQuaternion(this.elbow.quaternion))
  const raised=Math.abs(limb.copy(this.elbow.position).normalize().applyQuaternion(this.arm.quaternion).z)
  const bend=this.knee.position.angleTo(limb.copy(this.ankle.position).applyQuaternion(this.knee.quaternion))
  const curl=smooth(.25,1.68,flex)
  const p=(phase+(j?0:.5))%1
  const catchFoot=pulse(p,lerp(.115,.054,run),lerp(.138,.099,run))
  const pushOff=pulse(p,lerp(.384,.169,run),lerp(.123,.091,run))
  const swing=pulse(p,.88,.116)
  const pull=drive?load.getComponent(j):0
  const push=drive?load.getComponent(1-j):0
  const roll=drive?Math.abs(load.getComponent(j+2)):0
  out[k+Cap]=pace*(.19+.82*raised)+(drive?.24+.33*push+.31*roll:0)
  out[k+Flex]=pace*curl*(.46+.69*raised)+(drive?.14*curl+.78*pull+.18*roll:0)
  out[k+Extend]=pace*(1-.62*curl)*(.26+.68*raised)+.72*push
  out[k+Grip]=pace*(.12+.21*curl)+(drive?.19+.57*pull+.32*push+.34*roll:0)
  out[k+Hip]=pace*catchFoot
  out[k+Quad]=catchFoot*(pace+.48*brake)+brake*.55*smooth(.15,.87,bend)
  out[k+Ham]=pace*(.75*swing+.32*smooth(.29,1.7,bend))
  out[k+Calf]=pace*pushOff
  out[k+Shin]=pace*(.67*swing+.55*catchFoot)
 }
}

export class Effort {
 private readonly sides:Side[]
 private readonly target=new Float32Array(channels)
 private readonly level=new Float32Array(channels)
 private previous=''
 private phase=0
 get activation(){return this.level}
 private constructor(private actor:ActorView,readonly values:Float32Array){
  this.sides=[new Side(actor.skin,0),new Side(actor.skin,1)]
 }
 static attach(actor:ActorView){
  const mesh=actor.skin.getObjectByName('Han_Isol_1') as T.SkinnedMesh
  const values=drives.get(mesh)
  if(values&&actor.actions)return new Effort(actor,values)
 }
 update(dt:number,enabled=true,brake=0){
  const p=this.actor,drive=p.current==='Drive'
  const walking=p.current==='Walk'||p.current==='Run'
  const clip=p.actions.get(p.current)
  // The last supporting foot still bears weight during the fade to Idle.
  if(walking&&clip)this.phase=clip.time/clip.getClip().duration
  const sprint=p.actions.get('Run')
  const run=walking&&sprint?.isScheduled()?sprint.getEffectiveWeight():0
  const pace=walking?lerp(.49,1,run):0
  const reset=!this.previous||dt>.2||drive!==(this.previous==='Drive')
  if(reset||dt>0){
   for(const side of this.sides)side.sample(this.target,this.phase,pace,run,brake,drive,p.gripLoad)
   for(let i=0;i<channels;i++){
    const goal=clamp(this.target[i],0,1),prev=this.level[i]
    const value=lerp(prev,goal,reset?1:ease(goal>prev?34:16,dt))
    this.level[i]=value<.0001?0:value
   }
   this.previous=p.current
  }
  if(enabled)this.values.set(this.level)
  else this.values.fill(0)
 }
}
