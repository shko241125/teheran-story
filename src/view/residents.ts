import * as T from 'three'
import {clone} from 'three/addons/utils/SkeletonUtils.js'
import type {Game} from '../game'
import type {Walker} from '../traffic'
import {assignments,crowdBudget,streetLooks} from '../residents'
import {blendAngle,clamp,dist,ease} from '../math'
import {cache,contact,model} from './assets'
import {expressionAt} from '../field-talk'
import {fitMotion,restPitch} from './stance'
import type {District} from './environment'

const shared='mission/street-office'
const source=(look:string)=>(streetLooks as readonly string[]).includes(look)?'mission/street-'+look:look
const idle=['breathing_idle','standing_idle','neutral_idle','happy_idle','look_around_idle','bored_idle']
const walks=['standard_walk','happy_walk','swagger_walk','strut_walk']
const greeting=['head_nod_yes','acknowledging','thankful','laughing','shrugging','clapping','cheering']
export const residentClips=shared
export const modelFor=source

// Rebind the office worker's motion clips by name on each Mixamo rig.
// Older GLBs still use their own skeleton and embedded walk/idle pair.
class Resident {
 readonly root=new T.Group()
 private mixer:T.AnimationMixer
 private clips:Map<string,T.AnimationClip>
 private active?:T.AnimationAction
 private face?:number[]
 private near:T.Mesh[]=[]
 private far:T.Mesh[]=[]
 private shadow=contact(.86,.63,.57)
 private detailed?:boolean
 private elapsed=0
 private nextSample=0
 private serial=-1
 private event=-1
 private imported:boolean
 constructor(readonly look:string,scene:T.Group,district:District){
  const id=source(look),src=cache.get(id)!
  const skin=clone(src.scene)
  this.imported=id!==look
  const pitch=this.imported?restPitch(skin):0
  if(this.imported)skin.rotation.y=Math.PI
  this.root.add(skin,this.shadow);this.root.name='Resident_'+look
  this.shadow.position.y=.017
  this.mixer=new T.AnimationMixer(skin)
  const clips=this.imported?cache.get(shared)!.animations:src.animations
  this.clips=new Map(clips.map(clip=>[clip.name,this.imported?fitMotion(clip,pitch):clip]))
  skin.traverse(m=>{
   if(m instanceof T.Mesh){
    if(m.morphTargetDictionary?.Speech!==undefined)this.face=m.morphTargetInfluences
    m.frustumCulled=false;m.receiveShadow=true
    if(m.material.name.startsWith('AvenueDistant'))this.far.push(m)
    else this.near.push(m)
   }
  })
  this.root.visible=false
  scene.add(this.root)
  district.lighting.bind(skin)
 }
 private pose(name:string,rate=1,phase=0,once=false){
  if(!once&&this.active?.getClip().name===name){this.active.timeScale=rate;return}
  const next=this.mixer.clipAction(this.clips.get(name)!)
  next.timeScale=rate
  next.reset().setLoop(once?T.LoopOnce:T.LoopRepeat,once?1:Infinity)
  next.clampWhenFinished=once
  next.time=phase*next.getClip().duration
  next.play()
  if(this.active&&next!==this.active)next.crossFadeFrom(this.active,.24,false)
  this.active=next
 }
 private draw(dt:number,range:number,detail:boolean,changed=false){
  if(detail!==this.detailed){
   this.detailed=detail
   for(const m of this.near){m.visible=detail||!this.far.length;m.castShadow=detail}
   for(const m of this.far)m.visible=!detail
  }
  this.shadow.visible=range<31
  this.root.visible=true
  this.elapsed+=dt
  // Positions follow the simulation every frame, even between pose samples.
  this.nextSample-=dt
  if(!changed&&!detail&&this.nextSample>0)return
  // Spread bone updates across frames when a group enters at once.
  const interval=range>40?.125:.064
  this.nextSample=detail?0:changed?interval*((Math.abs(this.serial)*.618034)%1):interval+Math.max(-.02,this.nextSample)
  this.mixer.update(Math.min(.16,this.elapsed));this.elapsed=0
 }
 step(v:Walker,g:Game,dt:number,range:number,detail:boolean){
  const changed=this.serial!==v.serial
  if(changed){
   this.mixer.stopAllAction();this.active=undefined;this.serial=v.serial
   this.event=-1;this.elapsed=0
  }
  this.root.position.set(v.x,g.city.surface(v.x,v.z)+.009,v.z)
  this.root.rotation.y=v.yaw;this.root.scale.setScalar(v.scale)
  const moving=v.free&&v.pause<=0&&v.pace>.17
  const phase=(v.serial*.61803399)%1
  const reduced=g.state.settings.reduced
  const walk=v.journey?'standard_walk':v.speed>2?'jogging':walks[v.serial%walks.length]
  const stand=v.journey&&!reduced?'look_around_idle':reduced?'breathing_idle':idle[v.serial%idle.length]
  const speed=clamp(v.speed*v.pace/(v.scale*(v.speed>2?2.4:1.42)),.45,1.32)
  if(!this.imported)this.pose(moving?'Walk':'Idle',moving?speed:1,phase)
  else if(moving)this.pose(walk,speed,phase)
  else if(v.pair!==undefined&&!reduced){
   // Alternate the listener's response instead of synchronizing both actors.
   const beat=Math.floor((g.time+Math.floor(v.pair/2)*2.3)/3.9)
   if(beat!==this.event){
    this.event=beat
    if(beat%2===v.pair%2)this.pose(greeting[(beat+v.pair)%greeting.length],1,0,true)
    else this.pose('standing_idle',1,phase)
   }
   if(this.active?.clampWhenFinished&&this.active.time>this.active.getClip().duration-.27)this.pose('neutral_idle',1,phase)
  }else this.pose(stand,.93+phase*.12,phase)
  this.draw(dt,range,detail,changed)
 }
 mission(job:typeof assignments[number],g:Game,dt:number,range:number,detail:boolean){
  const {x,z}=job
  const first=!this.root.visible
  this.root.position.set(x,g.city.surface(x,z)+.009,z)
  const facing=Math.atan2(x-g.player.x,z-g.player.z)
  this.root.rotation.y=first?facing:blendAngle(this.root.rotation.y,facing,ease(4,dt))
  this.root.scale.setScalar(job.look==='station'?1:.955)
  const cue=g.fieldTalk.current,reduced=g.state.settings.reduced
  if(first){this.event=-1;this.mixer.stopAllAction();this.active=undefined}
  if(!reduced&&cue?.job===job&&cue.start!==this.event){
   this.event=cue.start
   this.pose(cue.gesture,1,0,true)
  }else if(!this.active||reduced||this.active.time>this.active.getClip().duration-.25){
   this.pose('breathing_idle')
  }
  if(this.face&&detail){
   const values=expressionAt(g.fieldTalk,job.look,g.time,reduced)
   for(let i=0;i<4;i++)this.face[i]+=(values[i]-this.face[i])*ease(i===3?44:24,dt)
  }
  this.draw(dt,range,detail,first)
 }
}

export class Residents {
 private byLook=new Map<string,Resident[]>()
 private workers=new Map<string,Resident>()
 private busy=new Set<string>()
 private retry=new Map<string,number>()
 private sphere=new T.Sphere(new T.Vector3(),1.46)
 private mobile=typeof matchMedia!=='undefined'&&matchMedia('(pointer: coarse)').matches
 private visible=new Set<Resident>()
 private used=new Set<Resident>()
 constructor(private parent:T.Group,private district:District){}
 private ready(look:string,g:Game){
  const id=source(look)
  if(cache.has(id))return true
  if(this.busy.has(id)||this.busy.size>=(this.mobile?2:4)||(this.retry.get(id)??0)>g.time)return false
  this.busy.add(id)
  void model(id).catch(()=>this.retry.set(id,g.time+35)).finally(()=>this.busy.delete(id))
  return false
 }
 update(g:Game,dt:number,frustum:T.Frustum){
  const budget=crowdBudget(this.mobile,this.district.quality)
  let allowance=budget.detail
  this.used.clear()
  for(const job of assignments){
   if(!g.story||g.state.stage<job.stage-1||g.state.stage>job.stage+1)continue
   const range=dist(g.player,job)
   if(range>95||!this.ready(job.look,g)||range>44)continue
   if(!this.workers.has(job.look))this.workers.set(job.look,new Resident(job.look,this.parent,this.district))
   const npc=this.workers.get(job.look)!
   const detail=range<budget.radius&&allowance>0
   if(detail)allowance--
   npc.mission(job,g,dt,range,detail)
   this.used.add(npc)
  }
  const near=g.people.people.filter(v=>Math.abs(v.x-g.player.x)<budget.visible&&dist(v,g.player)<budget.visible)
  near.sort((a,b)=>dist(a,g.player)-dist(b,g.player))
  for(const v of near){
   if(this.used.size>=budget.cap)break
   const d=dist(v,g.player)
   if((g.waiting||g.dawn.active)&&dist(v,g.passenger)<1.89)continue
   if(g.dawn.active&&(Math.abs(v.x+1179)<2.47&&Math.abs(v.z+23.39)<1.67||Math.abs(v.x+610)<2.98&&Math.abs(v.z+24.57)<1.86))continue
   if(g.ride.active&&Math.min(dist(v,g.ride.platform),dist(v,g.ride.platform.exit))<1.23)continue
   this.sphere.center.set(v.x,g.city.height(v.x,v.z)+1,v.z)
   const inView=frustum.intersectsSphere(this.sphere)
   if(!inView&&d>13)continue
   if(!this.ready(v.look,g)||!inView)continue
   if(!this.byLook.has(v.look))this.byLook.set(v.look,[])
   const pool=this.byLook.get(v.look)!
   let actor=pool.find(o=>o.root.userData.walker===v&&!this.used.has(o))
   if(!actor)actor=pool.find(o=>!this.used.has(o)&&!this.visible.has(o))
   if(!actor){
    if(pool.length>=2)continue
    actor=new Resident(v.look,this.parent,this.district)
    pool.push(actor)
   }
   const detail=d<budget.radius&&allowance>0
   if(detail)allowance--
   actor.root.userData.walker=v
   actor.step(v,g,dt,d,detail)
   this.used.add(actor)
  }
  for(const actor of this.visible)if(!this.used.has(actor))actor.root.visible=false
  const previous=this.visible;this.visible=this.used;this.used=previous
 }
}
