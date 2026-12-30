import * as T from 'three'
import {clone} from 'three/addons/utils/SkeletonUtils.js'
import type {Game} from '../game'
import {kit,guidePost} from '../content'
import {blendAngle,clamp,dist,ease} from '../math'
import {contact,model} from './assets'
import {residentClips} from './residents'
import type {District} from './environment'

export const guideModel='agent'

// The mechanic reacts to the story, never controls its progression. This also
// keeps the original terminal usable while streaming or if the asset fails.
export class GuideCues{
 private greeted=false
 private pending=false
 next(stage:number,walking:boolean,range:number,reduced:boolean){
  if(stage>2||range>24){
   this.greeted=this.pending=false
   return
  }
  if(stage<2)this.pending=true
  if(reduced){this.greeted=true;this.pending=false;return}
  if(stage===2&&this.pending){
   this.pending=false
   return 'thumbs_up'
  }
  if(stage===1&&walking&&range<13&&!this.greeted){
   this.greeted=true
   return 'waving'
  }
 }
}

export class FieldGuide {
 private group=new T.Group()
 private cues=new GuideCues()
 private mixer?:T.AnimationMixer
 private playing?:T.AnimationAction
 private actions=new Map<string,T.AnimationAction>()
 private loading=false
 private retryAt=0
 constructor(parent:T.Group,private district:District){
  this.group.visible=false
  this.group.name='SS05_FieldGuide'
  parent.add(this.group)
 }
 private async load(g:Game){
  this.loading=true
  try{
   const [src,library]=await Promise.all([model(guideModel),model(residentClips)])
   const body=clone(src.scene)
   const mixer=new T.AnimationMixer(body)
   this.actions.set('breathing_idle',mixer.clipAction(src.animations.find(c=>c.name==='Idle')!))
   for(const name of ['waving','thumbs_up'])this.actions.set(name,mixer.clipAction(library.animations.find(c=>c.name===name)!))
   for(const name of ['breathing_idle','waving','thumbs_up']){
    if(!this.actions.has(name))throw Error('Missing guide clip '+name)
   }
   body.traverse(o=>{if(o instanceof T.Mesh){o.receiveShadow=o.castShadow=true;o.frustumCulled=false}})
   const {x,z}=guidePost
   this.group.position.set(x,g.city.surface(x,z)+.009,z)
   this.group.rotation.y=Math.PI-.35
   this.group.add(body,contact(.9,.68,.62))
   this.district.lighting.bind(body)
   this.mixer=mixer
   this.play('breathing_idle')
   mixer.update(0)
  }catch(err){
   console.warn('Samseong guide unavailable',err)
   this.retryAt=g.time+30
  }finally{this.loading=false}
 }
 private play(name:string){
  const action=this.actions.get(name)!
  if(action===this.playing)return
  if(name!=='breathing_idle'){
   action.setLoop(T.LoopOnce,1)
   action.clampWhenFinished=true
  }
  action.reset().play()
  if(this.playing)action.crossFadeFrom(this.playing,.22,false)
  this.playing=action
 }
 update(g:Game,dt:number){
  const range=g.story&&g.state.stage<=2?dist(g.player,kit):Infinity
  if(!this.mixer){
   if(range<65&&!this.loading&&g.time>=this.retryAt)void this.load(g)
   return
  }
  const reduced=g.state.settings.reduced
  const cue=this.cues.next(g.state.stage,g.walking,range,reduced)
  this.group.visible=range<34
  if(!this.group.visible)return
  const delta=Math.min(dt,.1)
  const angle=Math.atan2(g.player.x-guidePost.x,g.player.z-guidePost.z)
  this.group.rotation.y=blendAngle(this.group.rotation.y,Math.PI+clamp(angle,-1.48,1.48),ease(5,delta))
  if(cue)this.play(cue)
  else if(reduced||this.playing!.time>=this.playing!.getClip().duration-.23)this.play('breathing_idle')
  this.mixer.update(delta)
 }
}
