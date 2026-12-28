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
 [975,15,-8],[1000,44,5],[1040,59,17],[1100,69,21],[1150,62,11],
 [1190,52,13],[1240,42,2],[1275,42,0],[1310,34,0],[1360,15,0],
 [1415,0,0],[1460,0,0]
])
// Offsets are specific to this mesh. Measure its sections with a tape
// around the full cross-section, including the depth hidden in front view.
const flank=profile([
 // height, extra half breadth at side seam, lateral rib depth, central back relief
 [907,0,0,0],[975,1,0,0],[1020,2,1,2],[1060,5,2,0],
 [1100,10,5,0],[1140,13,9,3],[1180,13,12,1.4],[1220,9,10,0],
 [1260,4,6,0],[1300,1,2,0],[1340,0,0,0],[1400,0,0,0]
])
// The old calf bulge followed the scanned pose instead of the tibia.
const leg=profile([
 // Height, Z offset, breadth/depth, lateral centre correction.
 [110,0,1,1,0],[135,-5,1,1,0],[165,-26,1,.94,0],[210,-46,1.025,.96,0],
 [260,-48,1.06,1.015,-.5],[315,-45,1.095,1.09,-1],
 [360,-39,1.075,1.1,-1.5],[390,-35,1.04,1.055,-3],
 [420,-31,1.008,.98,-4],[457,-22,1,.945,-6],
 [485,-12,1.04,.97,-6],[510,-6,1.04,.986,-4],
 [555,3,1.05,1,-1],[612,9,1.052,1.027,0],[680,5,1.045,1.029,0],
 [750,0,1.032,1.02,0],[805,0,1.023,1.014,0],[855,0,1,1,0]
])
// Height, original sleeve centre, lateral and depth offsets, then the
// two section scales. The biceps belly sits above a narrower elbow.
// The forearm is fullest near the elbow and tapers to the original cuff.
const arm=profile([
 [865,241,-14,0,0,1,1],[900,238,1,0,-7,1.055,.96],
 [935,231,14,1,-15,1.135,.993],[972,224,21,4,-18,1.185,1.045],
 [1016,217,20,8,-12,1.215,1.16],[1046,212,21,10,-8,1.165,1.15],
 [1093,206,24,12,-6,1.07,1.095],[1135,202,23,12,-8,1.16,1.11],
 [1185,194,22,13,-12,1.27,1.116],[1220,190,29,13,-17,1.20,1.052],
 [1260,188,36,11,-21,1.109,.984],[1300,188,38,8,-25,1.09,.966],
 [1350,188,48,5,-26,1.105,.985],[1390,185,47,2,-18,1.08,1],
 [1430,185,45,0,0,1,1]
])

// A continuous posterior surface in the dressed bind pose. The old centre
// line reversed twice above the waistband. Set depth and transverse roll
// independently, so the ribs can round off without a hollow at the sides.
// Height, midline, depth lost at 100 mm lateral, lumbar columns, scapula.
const backLine=profile([
 [948,96,9,0,0],[990,85,11,1,0],[1030,72,11,3,0],[1070,65,12,4,0],
 [1100,63.6,14,6.5,0],[1140,62,15,6.4,0],[1180,63,16,5.4,0],
 [1220,67,15,4.7,2],[1260,73,14,2.5,7],[1300,80,11,1.5,12],
 [1340,87,8,1,16],[1370,94,5,0,13],[1400,98,3,0,8],
 [1420,98,2,0,6],[1460,90,0,0,0]
])
const bell=(x:number)=>Math.exp(-x*x)
function backSurface(u:number,h:number,z:number){
 if(h<=950||h>=1430||u>=175||z<=-16)return z
 const [centre,roll,columns,blade]=backLine(h)
 const arch=u*.01
 const rib=centre-roll*arch*arch
 const ridge=columns*(bell((u-34)/24)+bell((u+34)/24))
 const tip=78+.16*(h-1310)
 const scapula=blade*bell((u-tip)/39)
 // Leave the neck and the separated sleeves outside the rib cage fit.
 const radius=lerp(144,175,smooth(1240,1375,h))
 const fade=smooth(950,1030,h)*smooth(1430,1370,h)*smooth(radius,radius-48,u)
 const cover=smooth(-16,Math.max(36,rib-10),z)
 // Keep the small original cloth ripples, with a bounded depth derivative.
 const target=rib+ridge+scapula
 return lerp(z,target,.87*fade*cover)
}

function fit(x:number,y:number,z:number,out:T.Vector3){
 const u=Math.abs(x),side=Math.sign(x)
 const [front,back]=trunk(y)
 const start=lerp(-70,-120,smooth(940,1030,y))
 // Fade the anterior correction before fitting the back independently.
 const nape=smooth(1100,1180,y)
 const depth=lerp(front,back*(1-nape),smooth(start,lerp(92,40,nape),z))
 let dx=0,dz=depth
 if(y<855){
  const [move,width,scale,offset]=leg(y)
  dx=((u-97)*(width-1)+offset)*smooth(0,24,u)
  dz+=move+(z+move)*(scale-1)
 }
 if(y>907&&y<1340){
  const [breadth,ribs,relief]=flank(y)
  // The hollow below the axilla was visible from both front and side.
  // Give the lateral ribs room, leaving the zip, strap and hair track fixed.
  dx+=breadth*smooth(18,121,u)
  dz+=(ribs*smooth(42,95,u)+relief)*smooth(-28,40,z)
 }
 if(y>850&&u>113){
  const [cx,cz,right,forward,width,scale]=arm(y)
  // Follow the gap between the sleeve and the jacket. At shoulder height
  // fade through the deltoid and leave the collar and back seam in place.
  const edge=lerp(181,143,smooth(917,1070,y))
  const blend=smooth(edge-5,edge+12,u)
  const shoulder=smooth(1180,1340,y)
  const sleeve=lerp(blend,smooth(118,187,u)*smooth(-157,-32,z),shoulder)
  // The rear left sleeve is deeper than the right by up to 12 mm.
  // Share the adjustment across the two arms and taper out before the cuff.
  const balance=side*smooth(923,1060,y)*smooth(1340,1190,y)
  const rear=side*4.1*smooth(1108,1220,y)*smooth(1350,1250,y)*smooth(-12,26,z-cz)
  dx=lerp(dx,right-1.6*balance+(u-cx)*(width-1+.015*balance),sleeve)
  dz=lerp(dz,forward+rear+(z-cz)*(scale-1),sleeve)
 }
 // Carry the lateral ribs into the waist instead of a straight extrusion.
 if(y>980&&y<1350){
  const sideSeam=smooth(45,123,u)*smooth(157,135,u)
  const waist=smooth(980,1102,y)*smooth(1210,1102,y)
  const upper=smooth(1195,1270,y)*smooth(1350,1270,y)*smooth(-65,20,z)
  dx+=sideSeam*(-5.6*waist+3.8*upper)
 }
 return out.set(x+side*dx,y,backSurface(u+dx,y,z+dz))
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
