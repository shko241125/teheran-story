import {Quaternion,Vector3,type Object3D} from 'three'
import {clamp,ease,lerp,TAU} from '../math'

/** Targets in [0,1]. Brow and gaze are signed, with positive values up
 * and towards the actor's right. Unspecified targets relax to neutral. */
export interface ExpressionParams {
  smile?:number
  speech?:number
  aperture?:number
  rounding?:number
  brow?:number
  lookX?:number
  lookY?:number
  squint?:number
}

export interface Expression {
  readonly enabled:boolean
  update(dtSeconds:number,params?:ExpressionParams,absoluteTime?:number):void
  reset():void
}

const names=['FaceJaw','FaceLip','FaceSmileR','FaceSmileL','FaceBrowR','FaceBrowL','FaceLids','FaceGaze']
const neutral:ExpressionParams={}
const axis=new Vector3(1,0,0)
const bounded=(v=0,low=0)=>Number.isFinite(v)?clamp(v,low,1):0
const inactive:Expression={enabled:false,update(){},reset(){}}

/** One controller per model instance. Call after AnimationMixer.update.
 * Only the eight unkeyed children of Head are changed. No geometry edits,
 * lookups, matrix traversals or object allocation in the update loop. */
export function createExpression(root:Object3D):Expression {
  const head=root.getObjectByName('Head')
  if(!head)return inactive
  const bones=names.map(name=>head.children.find(b=>b.name===name))
  if(bones.some(b=>!b))return inactive
  const controls=bones as Object3D[]
  const rest=controls.map(b=>b.position.clone())
  const jaw=controls[0],jawRest=jaw.quaternion.clone(),turn=new Quaternion()
  let clock=0,smile=0,speech=0,brow=0,gazeX=0,gazeY=0,squint=0

  function offset(index:number,x:number,y:number,z:number){
    const p=rest[index]
    controls[index].position.set(p.x+x*.001,p.y+y*.001,p.z+z*.001)
  }
  function reset(){
    clock=smile=speech=brow=gazeX=gazeY=squint=0
    jaw.quaternion.copy(jawRest)
    for(let i=1;i<controls.length;i++)controls[i].position.copy(rest[i])
  }
  function update(dtSeconds:number,p:ExpressionParams=neutral,absoluteTime?:number){
    const dt=Number.isFinite(dtSeconds)?Math.max(0,dtSeconds):0
    clock=absoluteTime!==undefined&&Number.isFinite(absoluteTime)?absoluteTime:clock+dt
    const soft=ease(10.5,dt),focus=ease(21,dt)
    smile=lerp(smile,bounded(p.smile),soft)
    speech=lerp(speech,bounded(p.speech),ease(28,dt))
    brow=lerp(brow,bounded(p.brow,-1),soft)
    gazeX=lerp(gazeX,bounded(p.lookX,-1),focus)
    gazeY=lerp(gazeY,bounded(p.lookY,-1),focus)
    squint=lerp(squint,bounded(p.squint),soft)

    // Directed lines supply a timed opening and lip rounding. Untimed
    // lines continue to use the same clock-based syllable rhythm.
    let open=0,round=0
    if(speech>.0001){
      if(p.aperture!==undefined){
        open=speech*bounded(p.aperture)
        round=open*bounded(p.rounding??.5)
      }else{
        const t=clock*TAU
        const beat=.44+.43*Math.sin(4.13*t+.52*Math.sin(1.51*t))+.16*Math.sin(7.81*t+.29)
        open=speech*bounded(beat)*(.83+.17*Math.cos(1.24*t))
        round=open*(.5+.5*Math.sin(2.42*t))
      }
    }
    turn.setFromAxisAngle(axis,-.103*open)
    jaw.quaternion.copy(jawRest).multiply(turn)
    offset(1,0,1.13*open+.22*smile,-1.43*round)
    const width=3.68*smile-1.47*round
    const lift=4.47*smile-1.12*open
    const back=1.57*smile-.84*round
    offset(2,width,lift,back)
    offset(3,-width*.95,lift*.92,back)
    const raise=brow*(brow<0?2.1:3.4)
    offset(4,.65*brow,raise+.24*smile,-.36*brow)
    offset(5,-.65*brow,raise*.92,-.36*brow)
    const lid=Math.min(1,squint+.48*smile)
    offset(6,0,1.38*lid,-.47*lid)
    // Retreat inside the curved lid at the extremes. A planar sideways
    // shift lets a sliver of sclera poke through a closed, smiling eye.
    offset(7,1.69*gazeX,.68*gazeY,.78*Math.abs(gazeX)+.22*Math.abs(gazeY))
  }
  return {enabled:true,update,reset}
}
