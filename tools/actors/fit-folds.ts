// Offline fitting on the original Han atlas. Run with npm run fit:folds.
// Use actual CPU skinning to sample the tangent of each vertex's trajectory
// with respect to upper arm weight. The same scalar is shared across poses.
import * as T from 'three'
import {writeFile} from 'node:fs/promises'
import {strict as assert} from 'node:assert'
import {readRig} from '../read-rig'
import {ActorView,type CarView} from '../../src/view/assets'
import {alignHan,centreJoints} from '../../src/view/han-alignment'
import {shapeHan} from '../../src/view/han-form'
import {releaseYoke} from '../../src/view/han-yoke'
import {DriverGrip} from '../../src/view/grip'
import {fitForearms} from '../../src/view/forearm'
import {STEERING_LIMIT} from '../../src/drive'

const {scene,animations}=await readRig('isol-han')
const body=scene.getObjectByName('Han_Isol_1') as T.SkinnedMesh
body.geometry=centreJoints(releaseYoke(shapeHan(body.geometry)))
fitForearms(scene,true) // Regeneration must be independent of the previous map.
const actor=Object.create(ActorView.prototype) as ActorView
const root=new T.Group()
root.add(scene)
Object.assign(actor,{root,skin:scene,shadow:new T.Mesh(),gripLoad:new T.Vector4(),mixer:new T.AnimationMixer(scene)})
actor.actions=new Map(animations.map(c=>{
 alignHan(c)
 return [c.name,actor.mixer.clipAction(c)]
}))
const grip=new DriverGrip(actor)
const mesh=body.getObjectByName('Han_Jacket') as T.SkinnedMesh
const {position:p,skinIndex:ids,skinWeight:w}=mesh.geometry.attributes
const idx=mesh.geometry.index!.array
assert.equal(p.count,34376)
const rest=Array.from({length:p.count},(_,i)=>new T.Vector3().fromBufferAttribute(p,i).multiplyScalar(1000))
const keys=new Map<string,number>()
const nodes:{indices:number[],base:number,lo:number,hi:number}[]=[]
const slot=new Int32Array(p.count).fill(-1)
const faces:{a:number,b:number,c:number,inv:number,mass:number}[]=[]
const edges=new Map<number,{a:number,b:number,inv:number}>()
const temp=new T.Vector3(),side=temp.clone()
function node(i:number){
 if(slot[i]>=0)return slot[i]
 const v=rest[i],x=Math.abs(v.x),h=v.y
 const key=v.toArray().map(x=>Math.round(x*100)).join('/')
 const shared=keys.get(key)
 if(shared!==undefined){
  nodes[shared].indices.push(i)
  return slot[i]=shared
 }
 const a=w.getX(i)
 const arm=/^Arm[LR]$/.test(mesh.skeleton.bones[ids.getX(i)].name)
 const pit=x>104&&x<205&&h>1195&&h<1360&&(h>1251||x<162)
 const elbow=x>170&&h>1031&&h<1159
 const limit=arm&&a>.0002&&a<.9997?(pit?.21:elbow?.24:0):0
 const j=nodes.length
 nodes.push({indices:[i],base:a,lo:Math.min(0,Math.max(.0002-a,-limit)),hi:Math.max(0,Math.min(.9998-a,limit))})
 keys.set(key,j)
 return slot[i]=j
}
for(let i=0;i<idx.length;i+=3){
 const [u,v,z]=[idx[i],idx[i+1],idx[i+2]]
 const centre=temp.copy(rest[u]).add(rest[v]).add(rest[z]).multiplyScalar(1/3)
 if(Math.abs(centre.x)<85||centre.y<997||centre.y>1395)continue
 const area=temp.subVectors(rest[v],rest[u]).cross(side.subVectors(rest[z],rest[u])).length()
 if(area<.4)continue
 const a=node(u),b=node(v),c=node(z)
 if(a===b||b===c||a===c)continue
 if([a,b,c].every(j=>!nodes[j].lo&&!nodes[j].hi))continue
 faces.push({a,b,c,inv:1/area,mass:Math.min(1,area/6)})
 for(let [j,k] of [[a,b],[b,c],[c,a]]){
  if(j>k)[j,k]=[k,j]
  const length=rest[nodes[j].indices[0]].distanceTo(rest[nodes[k].indices[0]])
  edges.set(j*p.count+k,{a:j,b:k,inv:1/Math.max(.8,length)})
 }
}
const links=[...edges.values()]
const n=nodes.length
const vectors=()=>Array.from({length:n},()=>new T.Vector3())
const frames:{origin:T.Vector3[],tangent:T.Vector3[]}[]=[]
const delta=new Float64Array(n),gradient=delta.slice(),first=delta.slice(),second=delta.slice()
function record(dt:number){
 grip.support!()
 grip.effort!.update(dt)
 grip.shell!.update(dt)
 root.updateMatrixWorld(true)
 const origin=vectors(),tangent=vectors()
 for(let j=0;j<n;j++){
  const {indices:[i],base,lo,hi}=nodes[j]
  const y=w.getY(i),z=w.getZ(i),t=w.getW(i)
  function set(change:number){
   const scale=1-change/(1-base)
   w.setXYZW(i,base+change,y*scale,z*scale,t*scale)
  }
  if(delta[j])set(delta[j])
  mesh.getVertexPosition(i,origin[j]).multiplyScalar(1000)
  if(!lo&&!hi)continue
  const h=base+delta[j]<.5?.001:-.001
  set(delta[j]+h)
  mesh.getVertexPosition(i,tangent[j]).multiplyScalar(1000).sub(origin[j]).divideScalar(h)
  origin[j].addScaledVector(tangent[j],-delta[j])
  w.setXYZW(i,base,y,z,t)
 }
 frames.push({origin,tangent})
}
function sample(){
 frames.length=0
 for(const name of ['Walk','Run']){
  const count=name==='Run'?17:4
  const dt=actor.actions.get(name)!.getClip().duration/count
  actor.play(name,1,0)
  for(let k=0;k<count;k++){
   actor.mixer.setTime((k+.35)*dt)
   record(k?dt:.25)
  }
 }
 // Exercise deep bends at different pitches without scaling either bone.
 for(const degrees of [88,129]){
  const dt=actor.actions.get('Run')!.getClip().duration/5
  for(let i=0;i<5;i++){
   actor.mixer.setTime((i+.35)*dt)
   for(const side of ['L','R']){
    const joint=scene.getObjectByName('Forearm'+side)!
    const hand=scene.getObjectByName('Hand'+side)!
    const from=joint.position.clone().normalize()
    const to=hand.position.clone().normalize().applyQuaternion(joint.quaternion)
    const axis=new T.Vector3().crossVectors(from,to).normalize()
    const change=T.MathUtils.degToRad(degrees)-from.angleTo(to)
    joint.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(axis,change))
   }
   record(i?dt:.25)
  }
 }
 const steering=new T.Group(),axis=new T.Vector3(0,-Math.sin(Math.PI/9),-Math.cos(Math.PI/9))
 root.add(steering)
 steering.position.set(0,1.272,-.515)
 const car={root,steering,angle:0} as CarView
 actor.play('Drive',1,0)
 for(let k=0;k<12;k++){
  grip.restore()
  actor.mixer.setTime(.25)
  car.angle=STEERING_LIMIT*Math.sin(k*Math.PI/6)
  steering.quaternion.setFromAxisAngle(axis,car.angle)
  grip.pose(car,1/60,false)
  record(1/60)
 }
 root.remove(steering)
}
sample()
console.log('Samples',n,faces.length,links.length,frames.length)

// Differentiate triangle area and edge lengths in each pose. Penalize
// near-collapse before reaching a crease. Edge springs resist shear even
// on faces that maintain area. All distances here are millimetres.
const point=vectors(),force=vectors()
const ab=new T.Vector3(),ac=ab.clone(),normal=ab.clone(),g=ab.clone()
function iteration(step:number){
 gradient.fill(0)
 for(const {origin,tangent} of frames){
  for(let i=0;i<n;i++){
   point[i].copy(origin[i]).addScaledVector(tangent[i],delta[i])
   force[i].setScalar(0)
  }
  for(const {a,b,c,inv,mass} of faces){
   ab.subVectors(point[b],point[a])
   ac.subVectors(point[c],point[a])
   normal.crossVectors(ab,ac)
   const len=Math.max(1e-8,normal.length()),r=len*inv
   // Late barrier for local folds, after the broad shape has settled.
   const barrier=T.MathUtils.clamp((step-100)*.02,0,1)
   const slope=.1*(r-1)+6*Math.min(0,r-.59)+1.6*Math.max(0,r-1.57)
      +3*Math.max(0,r-1.67)+14*Math.min(0,r-.47)
      +19*Math.max(0,r-1.8)+30*Math.min(0,r-.37)
      +barrier*(390*Math.min(0,r-.36)+(rest[nodes[a].indices[0]].y>1190?90:0)*Math.max(0,r-1.86))
   normal.multiplyScalar(mass*inv*slope/len)
   g.crossVectors(ac,normal)
   force[b].add(g);force[a].sub(g)
   g.crossVectors(normal,ab)
   force[c].add(g);force[a].sub(g)
  }
  for(const {a,b,inv} of links){
   g.subVectors(point[b],point[a])
   const len=Math.max(.01,g.length()),r=len*inv
   const slope=.48*(r-1)+2*Math.min(0,r-.64)+1.2*Math.max(0,r-1.46)
   g.multiplyScalar(inv*slope/len)
   force[a].sub(g);force[b].add(g)
  }
  for(let i=0;i<n;i++)gradient[i]+=force[i].dot(tangent[i])
 }
 // A small neighbourhood prior keeps isolated controls from kinking.
 for(const {a,b} of links){
  const pull=frames.length*2*(delta[a]-delta[b])
  gradient[a]+=pull;gradient[b]-=pull
 }
 for(let i=0;i<n;i++){
  const {lo,hi}=nodes[i]
  if(!lo&&!hi)continue
  const g=gradient[i]/frames.length+9*delta[i]
  first[i]=.9*first[i]+.1*g
  second[i]=.99*second[i]+.01*g*g
  const rate=.007*(1-step/206)**2+.00004
  delta[i]=T.MathUtils.clamp(delta[i]-rate*first[i]/(Math.sqrt(second[i])+1e-7),lo,hi)
 }
}
for(let step=0;step<206;step++){
 // Refresh the DQ linearization once the large displacements settle.
 if(step===97)sample()
 iteration(step)
}
const result:number[]=[]
for(let i=0;i<p.count;i++){
 if(slot[i]<0)continue
 const d=Math.round(delta[slot[i]]*10000)
 if(d)result.push(i,d)
}
assert(delta.every(Number.isFinite)&&result.length>0)
console.log('Fitted vertices',result.length/2)
await writeFile('src/view/sleeve-fit.json',JSON.stringify(result)+'\n')
