import * as T from 'three'
import {lerp,smooth} from '../math'

// Corrections to the measured sections of Han's fitted atlas, in mm.
// Smooth interpolation keeps the contour continuous across each section.
function profile(rows:number[][]){
 const keys=rows.map(r=>r[0]),values=rows.flatMap(r=>r.slice(1))
 const curve=new T.CubicInterpolant(Float64Array.from(keys),Float64Array.from(values),rows[0].length-1)
 return (h:number)=>curve.evaluate(h)
}

// Height, front and back offsets. -Z is forward. The original waist was
// almost 60 mm in front of its joint, with the pelvis shifted behind it.
// Rebalance both sides of the jacket and taper out under the ponytail.
const trunk=profile([
 [735,0,0],[800,-3,-4],[850,-11,-24],[910,-20,-30],[945,-10,-24],
 [975,15,-8],[1000,44,8],[1040,59,22],[1100,67,28],[1150,62,23],
 [1190,52,13],[1240,42,2],[1275,42,0],[1310,34,0],[1360,15,0],
 [1415,0,0],[1460,0,0]
])
// Height, centre shift along Z and section width and depth multipliers.
// The old calf bulge followed the scanned pose instead of the tibia.
const leg=profile([
 [110,0,1,1],[135,-5,1,1],[165,-26,1,.94],[210,-46,1,.94],
 [275,-47,1,1],[345,-38,.995,1.01],[410,-32,.97,.97],
 [470,-18,.97,.95],[506,-7,.99,.96],[550,3,1,.98],
 [620,10,1,1],[705,4,1,1],[770,0,1,1]
])
// Height, original sleeve centre, lateral and depth offsets, then the
// two section scales. The biceps belly sits above a narrower elbow.
// The forearm is fullest near the elbow and tapers to the original cuff.
const arm=profile([
 [865,241,-14,0,0,1,1],[900,238,1,0,-6,1.04,.94],
 [965,225,21,3,-20,1.14,1.02],[1025,215,20,8,-12,1.19,1.14],
 [1060,210,21,10,-7,1.12,1.1],[1093,206,24,11,-5,1.08,1.07],
 [1130,202,23,11,-8,1.15,1.09],[1190,194,22,11,-16,1.25,1.12],
 [1240,190,31,10,-23,1.21,1.06],[1300,188,38,6,-24,1.13,1.03],
 [1360,188,48,4,-25,1.13,1],[1390,185,47,2,-18,1.08,1],
 [1430,185,45,0,0,1,1]
])

function fit(x:number,y:number,z:number,out:T.Vector3){
 const u=Math.abs(x),side=Math.sign(x)
 const [front,back]=trunk(y)
 const start=lerp(-70,-120,smooth(940,1030,y))
 // The ponytail settles against the upper back. Leave the measured
 // contact surface in place while reshaping the front of the jacket.
 const nape=smooth(1100,1180,y)
 const depth=lerp(front,back*(1-nape),smooth(start,lerp(92,40,nape),z))
 let dx=0,dz=depth
 if(y<770){
  const [move,width,scale]=leg(y)
  dx=(u-97)*(width-1)
  dz+=move+(z+move)*(scale-1)
 }
 if(y>850&&u>113){
  const [cx,cz,right,forward,width,scale]=arm(y)
  // Follow the gap between the sleeve and the jacket. At shoulder height
  // fade through the deltoid and leave the collar and back seam in place.
  const edge=lerp(181,143,smooth(917,1070,y))
  const blend=smooth(edge-5,edge+12,u)
  const shoulder=smooth(1180,1340,y)
  const sleeve=lerp(blend,smooth(118,187,u)*smooth(-157,-32,z),shoulder)
  dx=lerp(dx,right+(u-cx)*(width-1),sleeve)
  dz=lerp(dz,forward+(z-cz)*(scale-1),sleeve)
 }
 return out.set(x+side*dx,y,z+dz)
}

export function fitProportions(g:T.BufferGeometry){
 const {position:p,normal:n}=g.attributes
 const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),d=new T.Vector3()
 const normal=new T.Vector3(),px=new T.Vector3(),py=new T.Vector3(),pz=new T.Vector3()
 const h=.15
 for(let i=0;i<p.count;i++){
  const x=p.getX(i)*1000,y=p.getY(i)*1000,z=p.getZ(i)*1000
  if(y<=110||y>=1430)continue
  fit(x,y,z,d)
  // The normal follows the inverse transpose of the local deformation,
  // preserving the original seams and normal detail across atlas islands.
  const dx=fit(x+h,y,z,a).sub(fit(x-h,y,z,px))
  const dy=fit(x,y+h,z,b).sub(fit(x,y-h,z,py))
  const dz=fit(x,y,z+h,c).sub(fit(x,y,z-h,pz))
  normal.crossVectors(dy,dz).multiplyScalar(n.getX(i))
   .addScaledVector(px.crossVectors(dz,dx),n.getY(i))
   .addScaledVector(py.crossVectors(dx,dy),n.getZ(i)).normalize()
  n.setXYZ(i,normal.x,normal.y,normal.z)
  p.setXYZ(i,d.x*.001,d.y*.001,d.z*.001)
 }
}
