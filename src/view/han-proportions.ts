import {balanceSleeve,fairArmhole,spaceRings} from './armhole'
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

// The waistband, jacket and leg panels share the same depth guides.
// Positive depths on both guides, measured in mm from the bind plane.
// Front: centre, lateral roll at 100 mm and paired upper rib contours.
const frontLine=profile([
 [840,86,0,0],[900,89,1,0],[940,91,6,0],[980,93,15,0],
 [1020,95,26,0],[1060,96,30,0],[1100,96,30,0],[1140,99,29,1],
 [1180,103,29,5],[1215,107,31,12],[1255,110,29,19],[1290,105,27,17],
 [1320,92,25,11],[1350,76,22,5],[1380,55,18,1],[1410,29,16,0]
])
// Back: centre, lateral roll, lumbar columns, scapula, pelvis.
const lateralBack=profile([
 [815,81,4,0,0,4],[855,90,5,0,0,6.5],[895,94,6,0,0,8.3],
 [935,94.8,7,.2,0,5],[975,93.5,8,.7,0,2.1],[1015,91.6,9.4,1.3,0,.4],
 [1060,89.5,10.5,2.2,0,0],[1100,88,11.5,3.6,0,0],[1140,87.3,11.8,4.85,0,0],
 [1180,87.6,11.9,3.8,0,0],[1220,89.2,12,2.3,1.6,0],[1260,91.5,12,1.5,5,0],
 [1300,94,11,1,9,0],[1340,96,9,.5,13.5,0],[1370,98,7,0,10,0],
 [1400,99,5,0,6,0],[1430,98,2,0,4,0]
])
const backLine=profile([
 [815,81,4,0,0,4],[855,90,5,0,0,6.5],[895,94,6,0,0,8.3],
 [935,94.8,7,.2,0,5],[975,93.5,8,.7,0,2.1],[1015,91.6,9.4,1.3,0,.4],
 // Carry the thoracic arc across the midline. The compressed jacket
 // follows one broad surface with only a trace of paired blade relief.
 [1060,92,10.5,2.2,0,0],[1100,93.4,11,2.4,0,0],[1140,95.8,11,2.4,0,0],
 [1180,99,11,1.9,0,0],[1220,102.5,11,1.3,.4,0],[1260,106,11,1,1,0],
 [1300,109,10,1,2,0],[1340,109,9,.5,2,0],[1370,106,8,0,1,0],
 [1400,101,6,0,0,0],[1430,98,2,0,0,0]
])
const bell=(x:number)=>Math.exp(-x*x)
function panelDepth(u:number,h:number,z:number){
 if(h<=815||h>=1430||u>=175)return z
 // Release the centre between the thighs and below the seat. End the
 // lateral fit before the inside of the sleeve, even on the raised arm.
 const lower=smooth(815,899,h)*smooth(942,885,h)*smooth(7,55,u)
 const pelvis=1-(1-lower)*(1-smooth(882,955,h))
 const radius=158+17*smooth(1240,1375,h)
 const side=smooth(radius,radius-39,u)
 const r=u*.01
 if(z<0){
  if(h>=1410)return z
  const [centre,roll,volume]=frontLine(h)
  const rib=volume*(bell((u-69)/51)+bell((u+69)/51))
  const depth=centre-roll*r*r-r*r*r*r*3+rib
  const cover=smooth(4,Math.max(30,depth-42),-z)
  return lerp(z,-depth,.89*pelvis*side*cover*smooth(1410,1350,h))
 }
 // Preserve the underarm circumference where the sleeve joins the
 // torso. Blend into the rounder back before reaching that seam.
 const [centre,roll,columns,blade,seat]=backLine(h)
 const [edge,drop,ridgeHeight,relief]=lateralBack(h)
 const blend=smooth(116,65,u)
 // The paired columns fan out towards the pelvis. Keep their
 // ridges broad and ease into the sacrum above the waistband.
 const span=33+10*smooth(1160,980,h)
 const ridge=lerp(ridgeHeight,columns,blend)*(bell((u-span)/21.8)+bell((u+span)/21.8))
 const tip=78+.16*(h-1310)
 const scapula=lerp(relief,blade,blend)*bell((u-tip)/39)
 const hip=seat*bell((u-70)/54)
 const target=lerp(edge,centre,blend)-lerp(drop,roll,blend)*r*r-2*r**4+ridge+scapula+hip
 const cover=smooth(1,Math.max(33,target-34-21*blend*smooth(1010,1150,h)*smooth(1360,1280,h)),z)
 return lerp(z,target,.92*pelvis*side*cover*smooth(1430,1370,h))
}

// The posterior depth field becomes almost tangent to the side seam.
// Fit the lateral span in the complementary direction here. Each row
// gives height, half breadth, sagittal centre, and transverse curvature.
// Keep the edge clear of the forearm in the atlas rest pose.
const lateralLine=profile([
 [810,178,0,.0036],[850,177,-2,.0037],[890,173,-4,.0038],
 [930,165,-4,.0039],[970,155.5,-1,.0039],[1010,147.2,2,.0039],
 [1050,140.6,4,.0041],[1090,136.5,5,.0043],[1120,135.3,5,.0044],
 [1155,135.6,4,.0044],[1190,138.5,2,.00435],[1220,141.6,0,.0042],
 [1250,143,0,.0041],[1270,145,0,.0040]
])
function flankWidth(u:number,h:number,z:number){
 if(h<=810||h>=1270||u<=84)return u
 const edge=lerp(196,154,smooth(905,1070,h))
 if(u>=edge)return u
 const [width,centre,curve]=lateralLine(h)
 const d=z-centre
 const t=smooth(810,891,h)*smooth(1270,1210,h)*smooth(84,119,u)*smooth(edge,edge-10,u)
 const weight=t*smooth(81,48,Math.abs(d))
 return lerp(u,width-d*d*(curve+.00000051*d*d),.89*weight)
}

// Centre the sleeve around the hinge, with distinct transverse and
// sagittal radii. Keep a little of the scan's asymmetry and taper back
// to the untouched cuff. The fit never crosses the medial rib surface.
const hinge=profile([
 [965,230,1,34,33],[1010,226,6.5,37,36.5],[1040,224,10,38.5,37],
 [1065,222,14,37.8,35.9],[1081,221,16,36.9,34.5],[1096,219.8,17,36.4,34.3],
 [1116,217.4,15.5,36.6,35],[1160,212,12,39,38.5],[1195,207,8,41,41.5],[1235,202,5,42,42]
])

// A constant sleeve radius can still orbit a straight bone. Section
// offsets measured against the bind axes, in mm, from cuff to shoulder.
// Translate each ring as a unit. Leave the elbow crease and cuff fixed.
// Height, L/R lateral offsets, L/R posterior offsets.
const shaft=profile([
 [878,0,0,0,0],[898,1.6,-3.45,-1.65,-2.35],[916,4.58,-1.51,-5.37,-4.61],[930,6.24,-.25,-6.51,-5.32],
 [960,8.42,2.46,-5.02,-4.01],[984,5.78,2.5,-1.96,-2.21],
 [1010,2.55,1.25,-.26,-.31],[1030,.88,.5,.29,.23],[1045,0,0,0,0],[1130,0,0,0,0],
 [1160,1.2,.86,2.4,2.1],[1185,2.1,1.4,4.9,4],
 [1212,7.35,4.38,11.1,7.1],[1235,12.25,7.05,9.45,8.15],
 [1260,12.5,7.35,3.8,5.2],[1280,9.8,7.2,2.3,3.1],
 [1310,5,4.5,1,2],[1350,0,0,0,0]
])
function centreSleeve(point:T.Vector3){
 const h=point.y,u=Math.abs(point.x)
 // The posterior cap sat 80-90 mm behind the shoulder pivot and
 // formed a separate ledge on the backswing. Blend the scapula into
 // the deltoid over the full depth, tapering below the collar.
 if(h>1290&&u>37){
  const rear=smooth(78,186,u)*smooth(1290,1394,h)*smooth(1450,1410,h)
  const cover=smooth(-33,69,point.z)
  const acromion=smooth(1298,1370,h)*smooth(1440,1401,h)*smooth(125,215,u)
  const blade=smooth(37,100,u)*smooth(162,106,u)*smooth(1330,1414,h)*smooth(1452,1420,h)
  point.z-=rear*(7+14*cover)+14*blade*smooth(31,81,point.z)
  point.x-=Math.sign(point.x)*acromion*(4.5+1.85*cover)
 }
 if(h<=878||h>=1350||u<142||(h>=1045&&h<=1130))return point
 const edge=h<1045?lerp(191,170,smooth(925,1025,h)):150+18*smooth(1180,1220,h)
 if(u<edge)return point
 const blend=smooth(edge,edge+(h<1160?10:28),u)
 const [l,r,zl,zr]=shaft(h)
 point.x+=blend*(point.x<0?-l:r)
 point.z+=blend*(point.x<0?zl:zr)
 // The distal forearm narrows in depth as well as breadth. Taper
 // around the radius-ulna axis and meet the original cuff smoothly.
 const taper=blend*smooth(879,921,h)*smooth(1015,928,h)
 const axis=-17+.1395*(h-842)
 point.z-=.108*taper*(point.z-axis)
 return point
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
  const sideSeam=smooth(32,110,u)*smooth(156,135,u)
  // Ease into the waistband across the full lower ribcage. The
  // lateral silhouette and posterior depth need separate control.
  const waist=smooth(995,1106,y)*smooth(1250,1118,y)
  const upper=smooth(1195,1270,y)*smooth(1350,1270,y)*smooth(-65,20,z)
  dx+=sideSeam*(4.5*waist+4.5*upper)
 }
 // Reduce the flare where the jacket meets the waistband. Keep
 // the sleeve entirely outside this correction.
 const band=smooth(850,915,y)*smooth(1030,942,y)*smooth(182,159,u)
 dz-=6.7*band*smooth(-17,74,z)
 dx-=3.2*band*smooth(66,154,u)
 // Centre the upper sleeve on the shoulder-elbow axis. Its back edge
 // used to curve away from the straight humerus above the triceps.
 const triceps=smooth(1115,1255,y)*smooth(1400,1290,y)*smooth(143,178,u)
 dz-=triceps*(6+smooth(5,65,z)*4)
 // The atlas included a fold of the back on the inner triceps.
 // Taper that ridge before it can swing out with the humerus.
 const ridge=bell((u-157)/24)*bell((y-1247)/78)
 dz-=22*ridge*smooth(4,64,z)
 // Round the triceps into the shoulder cap, above the biceps belly.
 dz+=4.5*triceps*smooth(-7,-44,z)
 const lateral=u+dx,depthZ=z+dz
 if(y>965&&y<1235&&lateral>lerp(183,154,smooth(968,1050,y))){
  const [cx,cz,rx,rz]=hinge(y)
  const radius=Math.hypot((lateral-cx)/rx,(depthZ-cz)/rz)
  const part=smooth(151,166,lateral)*smooth(965,1023,y)*smooth(1235,1180,y)
  const scale=lerp(1,1/Math.max(.72,radius),.78*part)
  return centreSleeve(out.set(side*(cx+scale*(lateral-cx)),y,cz+scale*(depthZ-cz)))
 }
 const sagittal=panelDepth(lateral,y,depthZ)
 return centreSleeve(out.set(side*flankWidth(lateral,y,sagittal),y,sagittal))
}

export function fitProportions(g:T.BufferGeometry){
 const {position:p,normal:n}=g.attributes
 const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),d=new T.Vector3()
 const normal=new T.Vector3(),px=new T.Vector3(),py=new T.Vector3(),pz=new T.Vector3()
 const h=.15
 for(let i=0;i<p.count;i++){
  const x=p.getX(i)*1000,y=p.getY(i)*1000,z=p.getZ(i)*1000
  // Include the entire posterior shoulder falloff. Cutting the fit at
  // 1430 left a ledge between the last fitted row and the collar.
  if(y<=110||y>=1452)continue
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
 fairArmhole(g)
 balanceSleeve(g)
 spaceRings(g)
}
