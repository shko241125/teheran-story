import {roadExpression} from './road-pack'
import {Quaternion,Vector3,type Object3D,type Vector4} from 'three'
import {clamp,ease,lerp,TAU} from '../math'

/** Targets in [0,1]. Emphasis, brow and gaze are signed, with positive values up
 * on the right, up and towards the actor's right, respectively. Unspecified targets relax to neutral. */
export interface ExpressionParams {
  smile?:number
  speech?:number
  aperture?:number
  rounding?:number
  brow?:number
  lookX?:number
  lookY?:number
  squint?:number
  emphasis?:number
  quiet?:boolean
  effort?:number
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

// Retreat inside the curved lid at the extremes. Both gestures and
// locomotion share these limits so their sum cannot uncover the iris.
const gazeOrigins=new WeakMap<Object3D,Vector3>()
function gazeOrigin(gaze:Object3D){
  let origin=gazeOrigins.get(gaze)
  if(!origin){origin=gaze.position.clone();gazeOrigins.set(gaze,origin)}
  return origin
}

function placeGaze(position:Vector3,rest:Vector3,x:number,y:number){
  position.set(rest.x+.00169*x,rest.y+.00068*y,rest.z+.00078*Math.abs(x)+.00022*Math.abs(y))
}

/** Bind once. A driver can already be looking left on the first walking frame. */
export function walkingGaze(gaze?:Object3D){
  if(!gaze)return
  const position=gaze.position,rest=gazeOrigin(gaze),saved=new Vector3()
  return {
    apply(dx:number,dy:number){
      saved.copy(position)
      const x=(saved.x-rest.x)/.00169+dx,y=(saved.y-rest.y)/.00068+dy
      placeGaze(position,rest,clamp(x,-1,1),clamp(y,-1,1))
    },
    restore(){position.copy(saved)}
  }
}

/** One controller per model instance. Call after AnimationMixer.update.
 * Only the eight unkeyed children of Head are changed. No geometry edits,
 * lookups, matrix traversals or object allocation in the update loop. */
export function createExpression(root:Object3D,activity?:Vector4):Expression {
  if(root.userData.roadModel)return roadExpression(root)
  const head=root.getObjectByName('Head')
  if(!head)return inactive
  const bones=names.map(name=>head.children.find(b=>b.name===name))
  if(bones.some(b=>!b))return inactive
  const controls=bones as Object3D[]
  const rest=controls.map((b,i)=>i===7?gazeOrigin(b):b.position.clone())
  const jaw=controls[0],jawRest=jaw.quaternion.clone(),turn=new Quaternion()
  let effort=0,press=0,lift=0
  let clock=0,smile=0,smileL=0,speech=0,brow=0,gazeX=0,gazeY=0,squint=0,emphasis=0

  function offset(index:number,x:number,y:number,z:number){
    const p=rest[index]
    controls[index].position.set(p.x+x*.001,p.y+y*.001,p.z+z*.001)
  }
  function reset(){
    activity?.set(0,0,0,0)
    effort=press=lift=0
    clock=smile=smileL=speech=brow=gazeX=gazeY=squint=emphasis=0
    jaw.quaternion.copy(jawRest)
    for(let i=1;i<controls.length;i++)controls[i].position.copy(rest[i])
  }
  function update(dtSeconds:number,p:ExpressionParams=neutral,absoluteTime?:number){
    const dt=Number.isFinite(dtSeconds)?Math.max(0,dtSeconds):0
    clock=absoluteTime!==undefined&&Number.isFinite(absoluteTime)?absoluteTime:clock+dt
    const soft=ease(10.5,dt),focus=ease(21,dt)
    // One corner starts the smile; the other catches up over the next
    // few frames. These envelopes decay independently of speech timing.
    smile=lerp(smile,bounded(p.smile),ease(13,dt))
    smileL=lerp(smileL,bounded(p.smile),ease(8.6,dt))
    emphasis=lerp(emphasis,bounded(p.emphasis,-1),ease(18,dt))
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
    // Rounded vowels narrow the mouth without erasing the cheek lift.
    const cheek=(smile+smileL)*.5
    const spread=3.68-.42*round
    offset(1,0,1.13*open+.22*cheek,-1.43*round)
    offset(2,spread*smile-1.47*round,4.47*smile-1.12*open,1.57*smile-.84*round)
    offset(3,-.95*(spread*smileL-1.47*round),4.11*smileL-1.03*open,1.57*smileL-.84*round)
    const raise=brow*(brow<0?2.1:3.4)
    offset(4,.65*brow,raise+.24*smile+.72*emphasis,-.36*brow)
    offset(5,-.65*brow,raise*.92-.72*emphasis,-.36*brow)
    const lid=Math.min(1,squint+.48*cheek)
    offset(6,0,1.38*lid,-.47*lid)
    if(activity){
      // Act on the mouth corners, malar pads and brows separately. The
      // closed lips stay in contact between syllables. Keep these cues on
      // the actor's clock rather than tying them to the display frame rate.
      if(p.quiet)effort=press=lift=0
      else{
        effort=lerp(effort,bounded(p.effort),ease(5.6,dt))
        const load=bounded(-brow*.68+effort*.45+.15*squint)
        press=lerp(press,load,ease(load>press?12:5,dt))
        lift=lerp(lift,cheek,ease(cheek>lift?9:4.6,dt))
      }
      const wave=p.quiet?0:Math.sin(1.59*clock+.31*Math.sin(.87*clock))
      const breath=wave*(1-speech)*(.81-.37*effort)
      const lead=p.quiet?0:Math.sin(2.13*clock+.6)*.11+.24*emphasis
      const tighten=press*(1-open)
      const lip=.31*breath-.43*tighten
      const curve=.73*lift+.1*breath
      for(let side=0;side<2;side++){
        const sign=1-side*2,corner=controls[side+2].position,arch=controls[side+4].position
        corner.x-=sign*.00058*tighten
        corner.y+=.001*(curve+lead*sign*(lift+.24)-.51*tighten)
        corner.z-=.00034*tighten
        arch.x-=sign*.00083*press
        arch.y+=.001*(.29*breath+lead*sign-.42*press)
      }
      controls[1].position.z-=.001*lip
      controls[6].position.y+=.0003*effort+.00019*lift
      activity.set(bounded(.71*smile+.29*lift),bounded(.71*smileL+.29*lift),
        bounded(lid+.31*effort),bounded(open))
    }
    placeGaze(controls[7].position,rest[7],gazeX,gazeY)
  }
  return {enabled:true,update,reset}
}
