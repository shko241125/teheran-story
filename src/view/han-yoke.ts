import * as T from 'three'
import {smooth} from '../math'

// Authoring selection on shapeHan's fitted atlas, before meshopt packing.
// A min-cut on welded triangle neighbours isolated the long tail. Store
// [first face,count] spans and oriented seam loops, like a vertex group.
// Never apply this selection to a different topology.
const spans=[
 [45529,194],[45727,34],[45776,1],[45797,41],[45839,10],[45854,6],[45868,10],[45879,1],
 [45917,66],[47167,68],[47239,1],[47241,3],[47246,25],[47309,1],[47312,1],[47346,17],
 [47367,11],[47394,1],[47396,6],[47403,65],[48732,168],[48940,2],[49501,3],[49722,6],
 [49826,198],[50025,2],[50028,13],[50043,141],[50190,110],[50324,31],[50357,5],[50592,1],
 [50634,16],[50657,12],[50702,1],[50735,5],[50745,1],[50801,4],[50831,3],[50839,1],
 [50849,1],[50857,1],[50860,52],[50921,259],[51250,240],[51492,230],[51779,227],[52010,1],
 [52014,26],[52043,98],[52192,2],[52204,5],[52211,3],[52381,4],[52394,69],[52563,8],
 [52604,9],[52615,38],[52657,4],[52674,64],[52739,9],[52749,4],[52754,59],[52818,50],
 [52892,3],[52900,11],[52926,18],[52950,10],[52965,1],[52973,2],[52977,1],[52979,5],
 [52991,2],[53330,1],[53348,2],
]
const seams=[
 [20780,24691,24696,24704,24711,24595,24592,24578,24576,24571,25132,25121,24251,24252,23260,23259,23281,20805,20804,20806,20807,20782],
 [20842,20843,22445,22447,22448,22453,23636,21612,21609,21605,21607,23643,22467,21603,21598,21597,23565,23567,23573,23605,23579,23580,21741,21737,21736,21724,21721,21719,25866,25865,21661,21714,21657,21658,21711,21707,21628,21626,21629,21630,21631,21632,20941,20940,20933,20927,20922,20917,20905,20907,21016,21017,21023,23764,22770,20883,20871,20870,20856],
 [23836,25498,25490],
]
const made=new WeakMap<T.BufferGeometry,T.BufferGeometry>()
export function releaseYoke(source:T.BufferGeometry){
 if(source.userData.freeTail)return source
 const hit=made.get(source)
 if(hit)return hit
 if(source.index?.count!==53396*3||source.attributes.position.count!==34376)
  throw Error('Re-select Han tie and yoke seams on the new atlas')
 const g=source.clone()
 const {position:p,normal:n,skinIndex:j,skinWeight:w}=g.attributes
 const indices:number[]=[],faces=source.index.array
 let a=0
 for(const [start,count] of [...spans,[faces.length/3,0]]){
  for(;a<3*start;a++)indices.push(faces[a])
  a+=3*count
 }
 // Close the underside of the knot in XZ and the concave nape in XY.
 // Reuse the boundary vertices including their weights. No open cut.
 for(const [k,seam] of seams.entries()){
  const points=seam.map(i=>new T.Vector2(p.getX(i),k?p.getY(i):p.getZ(i)))
  if(seam.length===3){indices.push(...seam);continue}
  for(const [u,v,r] of T.ShapeUtils.triangulateShape(points,[]))indices.push(seam[u],seam[v],seam[r])
 }
 g.setIndex(indices)
 // Remove residual Tail / TailTip influence from both sides of UV seams.
 // The tie belongs to Head. Blend the stand collar from Chest into Neck.
 for(let i=0;i<p.count;i++){
  const y=p.getY(i),z=p.getZ(i),x=Math.abs(p.getX(i))
  if(y<1.18||z<.01)continue
  for(let k=0;k<4;k++){
   const bone=j.getComponent(i,k)
   if(bone===5||bone===6)j.setComponent(i,k,y>1.494?4:y>1.46?3:2)
  }
  if(y<1.395||y>1.519||z<.067||x>.066)continue
  const neck=smooth(1.434,1.487,y),head=smooth(1.478,1.518,y)
  j.setXYZW(i,2,3,4,0)
  w.setXYZW(i,1-neck,neck*(1-head),neck*head,0)
  const patch=smooth(.064,.035,x)*smooth(.068,.09,z)*smooth(1.396,1.424,y)*smooth(1.51,1.49,y)
  const depth=.101-.014*smooth(1.433,1.487,y)
  p.setZ(i,z+(depth-z)*patch*.86)
  const normal=new T.Vector3().fromBufferAttribute(n,i).lerp(new T.Vector3(0,.24,1),patch).normalize()
  n.setXYZ(i,normal.x,normal.y,normal.z)
 }
 g.userData={...source.userData,freeTail:true}
 made.set(source,g)
 return g
}
