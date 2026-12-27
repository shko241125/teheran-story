import * as T from 'three'
import {type Place,type PlaceKind} from '../city'
import {TAU,rng} from '../math'
import {Draw,type P3,lambert,Pool,bar,rgb} from './mesh'
import {contact} from './assets'
import type {District} from './environment'
import {directories} from './kiosks'

const metal=0x8a979e,silver=0xc7cdce,dark=0x27353c,black=0x151e27,timber=0xa36845
const pale=0xece9df,steel=0x556168,granite=0xafada9,stone=0x838784
function round(d:Draw,x:number,y:number,z:number,w:number,h:number,t:number,color:number,sides=10){
 d.pole(x,y,z,h,w,t,color,sides)
 for(let i=0;i<sides;i++){
  const s=i*TAU/sides,m=s+TAU/sides
  d.tri([x,y+h,z],[x+Math.sin(s)*t,y+h,z+Math.cos(s)*t],[x+Math.sin(m)*t,y+h,z+Math.cos(m)*t],color)
 }
}
function bench(d:Draw,q:Draw){
 // Bent strip supports and top rails follow the seat and rake of the back.
 for(const s of [-1,1]){
  const x=s*.803
  const feet:P3[]=[[x,.018,.267],[x,.32,.206],[x,.373,.138],[x,.373,-.189],[x,.312,-.236],[x,.018,-.285]]
  for(let i=1;i<feet.length;i++)bar(d,feet[i-1],feet[i],.058,steel)
  for(const z of [-.285,.267]){
   d.box(x,.022,z,.137,.09,.147,dark)
   round(q,x+s*.051,.065,z,.013,.007,.013,silver,6)
  }
  bar(d,[x,.335,-.24],[x,.905,-.352],.048,dark)
  const arm:P3[]=[[x,.476,.245],[x,.581,.238],[x,.631,.185],[x,.636,-.218],[x,.595,-.26]]
  for(let j=1;j<arm.length;j++)bar(q,arm[j-1],arm[j],.028,silver,7)
 }
 for(let i=-2;i<=2;i++)d.box(0,.438+i*i*.003,.125*i,2.22,.067,.111,i%2?0xb57b54:timber)
 for(let i=0;i<3;i++){
  const h=.565+i*.132,v=-.218-i*.026
  d.box(0,h,v,2.22,.112,.066,i%2?0xc68556:timber)
  for(const s of [-1,1]){
   const x=s*.803
   for(let k=0;k<8;k++){
    const edge=(j:number):P3=>[x+.012*Math.cos(j*TAU/8),h+.012*Math.sin(j*TAU/8),v+.035]
    q.tri([x,h,v+.039],edge(k),edge(k+1),silver)
   }
  }
 }
}
function sprig(d:Draw,x:number,y:number,z:number,a:number,h:number,s:number,w:number,i:number,c:number){
 const u=Math.cos(a),v=Math.sin(a)
 const lo=i%4*.25,hi=Math.floor(i/4)*.25
 const at=(r:number,b:number):P3=>[x+u*r*w-v*b*s,y+h*b,z+v*r*w+u*b*s]
 const p=at(0,0),t=at(0,1)
 t[1]+=.041
 d.quad(at(-.5,0),p,t,at(-.5,1),c,[lo,hi+.25,lo+.125,hi])
 d.quad(p,at(.5,0),at(.5,1),t,c,[lo+.125,hi+.25,lo+.25,hi])
}

// One continuous stone shell, from the shadowed plinth over the coping
// to the recessed soil. Keep the surveyed footprint at the widest ring.
function planter(d:Draw,q:Draw,w:number,z:number,n:number){
 const ring=(inset:number,h:number,r:number)=>{
  const row:P3[]=[]
  for(let i=0;i<4;i++){
   const x=(i<2?1:-1)*(w*.5-inset-r),v=(i===0||i===3?1:-1)*(z*.5-inset-r)
   for(let k=0;k<=2;k++){
    const a=(2*i+k)*TAU/8
    row.push([x+Math.sin(a)*r,h,v+Math.cos(a)*r])
   }
  }
  return row
 }
 let previous=ring(.073,-.11,.083)
 const step=(inset:number,h:number,r:number,c:number)=>{
  const next=ring(inset,h,r)
  for(let i=0;i<12;i++){
   const j=(i+1)%12
   d.quad(previous[i],previous[j],next[j],next[i],c)
  }
  previous=next
 }
 step(.073,.052,.083,0x3f484b)
 step(.035,.064,.096,0x525d5f)
 step(.035,.343,.096,0x8d918e)
 step(.03,.39,.103,0x4d5556)
 step(0,.399,.125,0x717674)
 step(0,.463,.125,0xbebcb5)
 step(.018,.481,.109,0xd0ccc1)
 step(.113,.481,.069,0xbab7ae)
 step(.13,.463,.055,0x87867d)
 step(.13,.432,.055,0x524435)
 // A central triangle fan avoids coincident surfaces under the leaves.
 for(let k=0;k<12;k++)d.tri(previous[k],previous[(k+1)%12],[0,.432,0],0x403427)
 for(let i=1;i<n;i++){
  const x=(i/n-.5)*w
  for(const s of [-1,1]){
   const v=s*(z*.5-.034)
   q.quad([x-.005,.064,v],[x+.005,.064,v],[x+.005,.343,v],[x-.005,.343,v],0x5a5e5c)
   const a=s*(z*.5-.11),b=s*(z*.5-.023)
   q.quad([x-.004,.482,a],[x+.004,.482,a],[x+.004,.482,b],[x-.004,.482,b],0x85847c)
  }
 }
 // Small pieces of mulch and gravel at both edges. A fixed distribution
 // avoids consuming random values used for the rest of the streetscape.
 for(let i=0;i<n*7;i++){
  const x=(i*.618034%1-.5)*(w-.51),v=(i%2?1:-1)*(z*.5-.185-.104*(i*.41421%1))
  const c=[0x615042,0x2b241d,0x836e52,0x49372a][i%4]
  const tip:P3=[x+.019,.45+.008*Math.cos(i),v]
  const a:P3=[x-.031,.433,v-.021],b:P3=[x+.047,.433,v+.003],p:P3=[x-.01,.433,v+.029]
  q.tri(a,p,tip,c);q.tri(p,b,tip,c);q.tri(b,a,tip,c)
 }
}

function garden(d:Draw,q:Draw,foliage:Draw,w:number,z:number,r:()=>number){
 const rows=z>1.51?3:1,n=Math.round(w/.68)
 planter(d,q,w,z,n)
 // The densely shaded core is useful at distance. A separate cutout
 // layer follows the outside shoots and flowers at street level.
 const m=7
 for(let j=0;j<rows;j++)for(let i=0;i<n;i++){
  const x=(i+.5-n*.5)*(w-.34)/n,v=(j+.5-rows*.5)*(z-.5)/rows
  const h=.23+.15*r()+(rows>1&&j===1?.17:0)
  const a=r()*TAU,kick=.45+.11*r()
  const c=[0x284225,0x2b411c,0x38572b,0x475629][Math.floor(r()*4)]
  const p=(b:number,up:number,f:number):P3=>[x+Math.cos(b)*f,.485+up,v+Math.sin(b)*f]
  // Weld the leaf mass to produce a soft crown and shade the base.
  // Its lowest ring enters the soil, leaving no floating cutout cards.
  const peak=d.p.length/3
  d.vertex(p(0,h*1.13,0),rgb(c),0,0,[0,0,0,0])
  for(let k=0;k<m;k++){
   const b=a+TAU*k/m,t=Math.cos(b*3+i)
   const l=peak+1+k*3,o=peak+1+(k+1)%m*3
   d.vertex(p(b,-.066,.242),rgb(0x1e2a16),0,0,[0,0,0,0])
   d.vertex(p(b,h*(.39+.09*t),kick*.697),rgb(0x304825),0,0,[0,0,0,0])
   d.vertex(p(b,h*(.87-.1*t),kick*.46),rgb(c),0,0,[0,0,0,0])
   d.index.push(l,l+1,o+1,l,o+1,o,l+1,l+2,o+2,l+1,o+2,o+1,l+2,peak,o+2)
  }
  for(let k=0;k<28;k++){
   const a=k*2.4+r()*.3,rad=Math.sqrt(r())
   const edge=rad>.58
   const xx=x+Math.sin(a)*rad*.25,zz=v+Math.cos(a)*rad*.25
   const col=[0xbcbc98,0xa6b8ac,0xb5c9b4,0x8fae91,0xcaccae][Math.floor(r()*5)]
   // A lower fringe breaks up the smooth proxy along the edge of the bed.
   // Stagger the shoots around the full circle, retaining upright flowers.
   const fringe=edge&&k%6!==0&&k%2===1
   const height=h*(fringe?.48:edge?.97:1.23)+.14*r(),base=.447+h*(fringe?.04:.35)
   const reach=rad*(fringe?.261:.373)
   sprig(foliage,xx,base,zz,-a,height,reach,.41+r()*.27,Math.floor(r()*16),col)
   if(k%6===0&&r()>.52){
    const px=xx+Math.sin(a)*reach*.84,pz=zz+Math.cos(a)*reach*.84,py=base+height*.85+.039
    const hue=i%3===2?0xe3a394:0xeae7cb
    for(let f=0;f<4;f++){
     const angle=f*1.57,b=Math.cos(angle)*.038,e=Math.sin(angle)*.038
     q.tri([px,py,pz],[px+b-e*.62,py+.024,pz+e+b*.62],[px+b+e*.62,py+.031,pz+e-b*.62],hue)
    }
   }
  }
 }
}
function green(map:T.Texture){
 const mat=lambert({map,alphaTest:.29,side:T.DoubleSide})
 mat.onBeforeCompile=shader=>{
  shader.vertexShader=shader.vertexShader.replace('#include <beginnormal_vertex>',`
   #include <beginnormal_vertex>
   objectNormal=normalize(vec3(objectNormal.x*.43,1.,objectNormal.z*.43));
  `)
  shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',`
   #include <normal_fragment_begin>
   if(!gl_FrontFacing)normal=-normal;
  `).replace('#include <color_fragment>',`
   #include <color_fragment>
   diffuseColor.rgb*=vec3(.83,.68,.78);
   totalEmissiveRadiance+=diffuseColor.rgb*.11;
  `)
 }
 return mat
}
function railing(d:Draw,q:Draw){
 for(const s of [-1,1]){
  d.box(s*1.79,.43,0,.105,1.06,.114,0x3f4d55)
  d.box(s*1.79,.806,0,.124,.048,.128,0xf5bd49)
  q.box(s*1.79,.95,0,.118,.056,.125,silver)
  q.box(s*1.79,.051,0,.23,.141,.19,steel)
 }
 d.box(0,.89,0,3.85,.079,.078,silver)
 d.box(0,.218,0,3.59,.055,.054,steel)
 d.box(0,.574,0,3.59,.049,.061,steel)
 for(let j=-7;j<=7;j++)q.box(j*.23,.4,0,.024,.38,.034,steel)
}

function rack(d:Draw,q:Draw){
 // Slots and three simplified upright step-through commuter cycles.
 d.box(0,.075,0,4.74,.184,.42,steel)
 for(let i=0;i<6;i++){
  const x=(i-2.5)*.78
  d.box(x,.39,-.016,.116,.7,.234,metal)
  d.box(x,.73,0,.165,.111,.32,0x62bfa0)
  if(i===1||i===3||i===4)continue
  const color=i===2?0x4ab699:0xf2f0e6
  for(const side of [-1,1]){
   const z=side*.489,y=.336
   const circular=(t:number):P3=>[x,y+.303*Math.sin(t),z+.303*Math.cos(t)]
   for(let j=0;j<12;j++){
    const a=circular(j*TAU/12),b=circular((j+1)*TAU/12)
    bar(d,a,b,.043,black)
    if(j%2===0)bar(q,a,[x,y,z],.007,metal)
   }
   bar(d,[x,y,z],[x,.352,0],.031,color)
   bar(d,[x,y,z],[x,.79,z*.64],.032,0x86bc98)
   bar(d,[x,.343,.06],[x,.79,z*.64],.035,color)
  }
  d.box(x,.795,.31,.157,.086,.296,dark)
  d.box(x,.903,-.319,.49,.052,.059,black)
  d.box(x,.843,-.31,.052,.151,.052,metal)
  q.box(x,.734,-.563,.369,.193,.272,0x617878)
  q.box(x,.845,-.563,.377,.035,.279,metal)
  q.box(x,.334,.59,.093,.208,.061,0xdd6652)
 }
}
function kiosks(k:PlaceKind,d:Draw,q:Draw){
 switch(k){
  case 'kiosk':{
   d.box(0,.072,0,1.55,.21,.537,steel)
   d.box(0,1.42,0,1.34,2.63,.36,dark)
   d.box(0,2.738,0,1.4,.064,.413,0x58ceb7)
   d.box(0,1.697,0,1.129,1.768,.384,0x0b1822)
   d.box(0,2.69,0,1.376,.04,.405,black)
   q.box(0,.786,0,1.127,.035,.408,metal)
   q.box(0,.476,0,1.104,.494,.37,0x2f4248)
   q.box(.34,.568,0,.227,.123,.395,black)
   q.box(.34,.57,0,.168,.025,.397,0x56dcb4)
   q.box(-.436,.562,0,.132,.127,.401,black)
   q.box(-.436,.56,0,.094,.094,.41,0xff9a39)
   for(const s of [-1,1]){
    q.box(s*.63,1.448,0,.032,2.424,.371,0x455761)
    q.box(s*.522,2.632,0,.043,.035,.385,0x101b24)
   }
   for(let j=0;j<6;j++)q.box(-.09,.507+j*.023,0,.26,.012,.383,black)
   for(let j=0;j<3;j++)q.box(.175,.309+j*.046,0,.467,.02,.377,j===0?0x659495:metal)
   break
  }
  case 'bin':{
   d.box(0,.515,0,1.035,1.03,.53,0x434d52)
   d.box(0,.055,0,1.045,.129,.542,dark)
   for(const s of [-1,1]){
    d.box(s*.253,1.036,0,.495,.1,.569,s>0?0x51ab98:metal)
    d.box(s*.253,.871,0,.358,.165,.544,black)
    q.box(s*.25,.52,0,.207,.182,.538,s>0?0x63bca5:pale)
   }
   break
  }
  case 'hydrant':{
   const red=0xc23f32
   d.pole(0,-.12,0,.79,.104,.095,red)
   round(d,0,.656,0,.134,.102,.087,red,8)
   d.pole(0,.045,0,.097,.164,.155,steel)
   d.pole(0,.52,0,.084,.114,.114,pale)
   d.box(0,.41,0,.42,.136,.163,red)
   for(const s of [-1,1])q.box(s*.21,.405,0,.065,.172,.178,metal)
   round(q,0,.75,0,.057,.064,.057,metal,6)
   break
  }
  case 'boxes':{
   d.box(0,.13,0,2.05,.39,1.05,stone)
   d.box(0,.834,0,1.91,1.116,.91,0x798686)
   d.box(0,1.376,0,1.98,.115,.962,0x536160)
   for(const s of [-1,1]){
    q.box(s*.462,.83,0,.896,.99,.933,0x8b9593)
    q.box(s*.104,.77,0,.063,.18,.968,0x344346)
    for(let i=0;i<5;i++)q.box(s*.48,.488+i*.056,0,.498,.019,.94,0x485555)
   }
   q.box(.62,1.135,0,.281,.107,.957,0xdab458)
  }
 }
}
function cafe(d:Draw,q:Draw){
 // Tensioned panels sag between the ribs. The upper air vent, seams,
 // stretchers and slotted table surface resolve within walking distance.
 const at=(s:number,h:number,r:number):P3=>[Math.cos(s)*r,h,Math.sin(s)*r]
 for(let i=0;i<10;i++){
  const a=i*TAU/10,b=(i+1)*TAU/10,m=(a+b)/2
  const color=i%2?0x2d5b58:0x447368
  const peak:P3=[0,2.63,0]
  const l=at(a,2.14,1.34),r=at(b,2.14,1.34),tip=at(m,2.068,1.242)
  d.tri(l,peak,tip,color);d.tri(tip,peak,r,color)
  d.quad(at(a,2.073,1.34),l,tip,at(m,1.964,1.242),color)
  d.quad(at(m,1.964,1.242),tip,r,at(b,2.073,1.34),color)
  q.tri(at(a,2.537,.372),[0,2.697,0],at(b,2.537,.372),0x346859)
  bar(q,l,[0,2.605,0],.013,silver)
  bar(q,at(a,2.38,.608),[0,2.026,0],.011,steel)
 }
 d.pole(0,-.05,0,2.74,.036,.02,metal)
 round(d,0,-.04,0,.268,.113,.195,dark,10)
 round(d,0,.733,0,.47,.066,.49,0xac764c,16)
 round(q,0,.8,0,.073,.017,.057,steel)
 round(q,0,2.664,0,.049,.067,.027,dark)
 for(let i=-5;i<=4;i++){
  const v=(i+.5)*.102,x=Math.sqrt(.483**2-v*v)
  q.quad([-x,.801,v+.003],[x,.801,v+.003],[x,.801,v-.003],[-x,.801,v-.003],0x533c25)
 }
 for(const s of [-1,1]){
  // An open chair frame with splayed feet and a swept backrest.
  for(const t of [-1,1]){
   const leg=(x:number,y:number):P3=>[x*s,y,t*.174]
   bar(d,leg(.675,-.033),leg(.711,.449),.025,steel)
   bar(d,leg(1.104,-.033),leg(1.05,.449),.025,steel)
   bar(d,leg(1.05,.449),leg(1.144,.924),.025,steel)
   bar(q,leg(.711,.412),leg(1.058,.412),.029,steel)
  }
  for(let j=-1;j<=1;j++){
   d.box(s*(.88+j*.147),.462,0,.134,.046,.423,j?0xb77a4d:timber)
   d.box(s*(1.076+j*.022),.791+j*.103,0,.047,.09,.433,j?timber:0xb77a4d)
  }
 }
}

function artwork(d:Draw,q:Draw,v:number){
 d.box(0,.054,0,4.11,.72,3.86,0x575f63)
 d.box(0,.506,0,3.75,.21,3.52,granite)
 for(let i=-3;i<=3;i++)q.box(i*.52,.208,0,.018,.34,3.88,dark)
 const finishes=[0xc8cfce,0xdea770,0xe66437,0x489a97]
 const point=(angle:number,line:number):P3=>{
  const offset=line*TAU/3
  if(v===1){
   const r=1.3+.62*Math.cos(3*angle+offset)
   return [Math.sin(angle+offset)*r,3.82+3.02*Math.sin(2*angle+offset),Math.cos(angle+offset)*r]
  }
  if(v===2)return [1.21*Math.cos(angle+offset*.24)+.62*Math.sin(offset),3.3+2.71*Math.sin(angle),1.11*Math.cos(angle)*Math.sin(offset)+.5*Math.cos(offset)]
  return [1.88*Math.sin(angle),2.57+1.6*Math.sin(angle*.5+offset),1.89*Math.cos(angle)]
 }
 for(let k=0;k<3;k++)for(let i=0;i<64;i++){
  const a=point(i*TAU/64,k),b=point((i+1)*TAU/64,k)
  bar(d,a,b,v===3?.367:.198,finishes[(k+v-1)%4],8)
 }
 if(v===3)d.pole(0,.49,0,2.27,.19,.13,dark)
 else for(let k=0;k<3;k++)d.pole(Math.cos(k*2.094)*.77,.59,Math.sin(k*2.094)*.77,1.21,.134,.082,steel)
 q.box(.0,.38,1.96,.72,.273,.040,0xb9975c)
}
function plaza(d:Draw,q:Draw,k:PlaceKind){
 if(k==='rill'){
  d.box(0,-.067,0,12.25,.866,4.85,stone)
  d.box(0,.385,0,12.34,.128,4.96,granite)
  d.box(0,.464,0,11.77,.056,4.32,0x436874)
  for(let i=-5;i<=5;i++){
   q.box(i,.287,0,.023,.273,4.867,steel)
   q.box(i,.49,0,.043,.023,4.32,0x88b1b2)
  }
  for(const s of [-1,1])d.box(0,.51,s*2.33,12.25,.14,.35,granite)
  return
 }
 d.box(0,1.817,0,9.84,4.07,5.26,0x274958)
 d.box(0,.07,0,10.21,.33,5.72,granite)
 d.box(0,3.8,0,11.49,.322,6.72,0x3f4e57)
 d.box(0,4.14,0,11.28,.39,6.57,pale)
 d.box(0,4.464,0,10.97,.182,6.25,steel)
 for(let j=-6;j<=6;j++){
  d.box(j*.82,1.926,0,.113,3.64,5.416,silver)
  q.box(j*.82,3.6,0,.19,.144,6.512,silver)
 }
 for(let j=-3;j<=3;j++)d.box(0,1.92,j*.857,10.01,3.61,.13,silver)
 for(const s of [-1,1]){
  d.box(0,3.02,s*2.642,9.89,.112,.118,metal)
  d.box(0,2.807,s*2.67,4.15,.78,.147,dark)
  q.box(s*.089,1.45,0,.059,.721,5.509,silver)
 }
}

type Slot={matrix:T.Matrix4;spot:{x:number;z:number};ball:T.Sphere;shade:T.Color}
type Batch={entries:Slot[];medium:T.InstancedMesh;near?:T.InstancedMesh;bushes?:T.InstancedMesh;range:number;close?:number}

function buildPool(scene:T.Scene,draw:Draw,capacity:number,mat:T.MeshLambertMaterial,cast=false){
 const mesh=new T.InstancedMesh(draw.make(),mat,Math.max(1,capacity))
 mesh.count=0;mesh.frustumCulled=false;mesh.castShadow=cast;mesh.receiveShadow=true
 mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
 mesh.setColorAt(0,new T.Color())
 mesh.instanceColor?.setUsage(T.DynamicDrawUsage)
 scene.add(mesh)
 return mesh
}

function medianPlanting(district:District,mat:T.MeshLambertMaterial,green:T.MeshLambertMaterial){
 const {city,scene}=district,r=rng(18088)
 const beds:Slot[][]=[[],[],[]]
 for(const [a,b] of city.data.refuges){
  const n=Math.round((b-a-10)/4.38),len=(b-a-10)/n
  for(let i=0;i<n;i++){
   const x=a+5+(i+.5)*len,z=city.center(x),y=city.height(x,z)
   const slope=(city.height(x+1,z)-city.height(x-1,z))*.5
   const tilt=(city.height(x,z+1)-city.height(x,z-1))*.5
   const t=(city.center(x+1)-city.center(x-1))*.5,scale=len/4.38
   const h=.74+r()*.49
   const matrix=new T.Matrix4().set(
    scale,0,-t,x,
    (slope+tilt*t)*scale,h,tilt,y+.116,
    t*scale,0,1,z, 0,0,0,1)
   const ball=new T.Sphere(new T.Vector3(x,y+.44,z),2.67)
   const shade=new T.Color(.78+r()*.38,.81+r()*.25,.77+r()*.21)
   beds[i%8<2?2:r()>.46?0:1].push({matrix,spot:{x,z},ball,shade})
  }
 }
 return beds.map((entries,v)=>{
  const core=new Draw(),leaves=new Draw(),petals=new Draw()
  for(let k=0;k<5;k++){
   const x=(k-2)*.878+(r()-.5)*.083,z=(r()-.5)*.17
   const rad=.258+r()*.126
   const high=.147+r()*.094+(v===0?.09:0)
   const a=r()*TAU
   const at=(i:number,d:number,h:number):P3=>[x+Math.cos(a+i*TAU/7)*d,h,z+Math.sin(a+i*TAU/7)*d*.906]
   const top=at(0,.016,high+.035)
   const col=[0x365922,0x475f1f,0x49612d][v]
   for(let i=0;i<7;i++){
    const p=at(i,rad,high*.328),q=at(i+1,rad,high*.328)
    core.quad(at(i,.243,-.037),p,q,at(i+1,.243,-.037),i%3===0?0x2b431b:0x24361a)
    core.tri(p,top,q,col)
   }
   for(let j=0;j<30;j++){
    const edge=j>=17,a=2.39996*j+r()*.46,s=edge?.95:Math.sqrt(r())
    const dx=Math.sin(a),dz=Math.cos(a),p=x+s*dx*.31,q=z+s*dz*.294
    const b=edge?-.057:high*(.43-.19*s),h=high+(edge?.063:.115)+r()*.15
    const tint=(edge?[0x8e9a70,0x849c76,0xa1a96c,0x96aa8e,0xa9b191]:
     [0xa2bc90,0xdddc93,0xadc5a3,0xc2d5a5,0x98b27f])[Math.floor(r()*5)]
    sprig(leaves,p,b,q,-a,h,edge?.277:s*.298,.419+r()*.313,Math.floor(r()*16),tint)
    if(v===2&&!edge&&j%3===0){
     const hue=k%2?0xfbb849:0xffe38a
     const xx=p+dx*s*.262,zz=q+dz*s*.262
     for(let k=0;k<5;k++){
      const t=a+TAU*k/5,u=Math.cos(t)*.036,w=Math.sin(t)*.036
      petals.tri([xx,b+h-.009,zz],[xx+u-w*.8,b+h+.018,zz+w+u*.8],[xx+u+w*.8,b+h+.012,zz+w-u*.8],hue)
     }
    }
   }
  }
  const medium=buildPool(scene,core,entries.length,mat,true)
  const near=petals.p.length?buildPool(scene,petals,entries.length,mat):undefined
  const bushes=buildPool(scene,leaves,entries.length,green)
  return {entries,medium,near,bushes,range:176,close:47.4}
 })
}


/** One visible instance stream per shape, with a separate stream of close
 * details. A kiosk in Gangnam does not force a kiosk 2 km away to render. */
export class Streetscape {
 private batches:Batch[]=[]
 private frustum=new T.Frustum()
 private matrix=new T.Matrix4()
 constructor(private district:District){
  const {city,scene}=district
  groundContacts(district)
  directories(district)
  water(district)
  const groups=new Map<string,Place[]>()
  for(const p of city.places){
   if(p.kind==='tree')continue
   const id=p.kind+(p.kind==='art'?p.variant:'')
   if(!groups.has(id))groups.set(id,[])
   groups.get(id)!.push(p)
  }
  const material=lambert({side:T.DoubleSide}),sprays=green(district.wood.sprays)
  this.batches.push(...medianPlanting(district,material,sprays))
  const rand=rng(19325)
  for(const list of groups.values()){
   const {kind,w,d:depth,h,variant}=list[0]
   const d=new Draw(),q=new Draw(),splashes=new Draw()
   switch(kind){
    case 'bench':bench(d,q);break
    case 'rail':railing(d,q);break
    case 'planter':case 'garden':garden(d,q,splashes,w,depth,rand);break
    case 'rack':rack(d,q);break
    case 'cafe':cafe(d,q);break
    case 'art':artwork(d,q,variant);break
    case 'pavilion':case 'rill':plaza(d,q,kind);break
    default:kiosks(kind,d,q)
   }
   const cap=list.length
   const build=(draw:Draw,cast:boolean,mat=material)=>buildPool(scene,draw,cap,mat,cast)
   const medium=build(d,true),near=q.p.length?build(q,false):undefined
   const bushes=splashes.p.length?build(splashes,false,sprays):undefined
   const entries=list.map(spot=>{
    const {x,z,a}=spot
    const cs=Math.cos(a),sn=Math.sin(a),y=city.height(x,z)+.106
    const slope=(dx:number,dz:number)=>(city.height(x+dx,z+dz)-city.height(x-dx,z-dz))*.5
    const flat=kind==='rill'||kind==='art'||kind==='pavilion'
    const mat=new T.Matrix4().set(
     cs,0,-sn,x,
     flat?0:slope(cs,sn),1,flat?0:slope(-sn,cs),y,
     sn,0,cs,z,0,0,0,1
    )
    const ball=new T.Sphere(new T.Vector3(x,y+h*.5,z),Math.max(2.6,Math.hypot(w,depth,h)*.62+.72))
    const shade=new T.Color().setRGB(.84+rand()*.26,.85+rand()*.25,.86+rand()*.21)
    return {matrix:mat,spot,ball,shade}
   })
   const range=kind==='art'||kind==='pavilion'?354:kind==='garden'||kind==='rill'?207:kind==='rail'||kind==='kiosk'||kind==='cafe'?157:kind==='hydrant'?78:124
   this.batches.push({entries,medium,near,bushes,range})
  }
 }
 update(){
  const {camera,quality}=this.district
  camera.updateMatrixWorld()
  this.frustum.setFromProjectionMatrix(this.matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  const factor=[.66,.83,1][quality]
  const finish=(m:T.InstancedMesh,count:number)=>{
   m.count=count;m.visible=count>0
   if(!count)return
   m.instanceMatrix.clearUpdateRanges()
   m.instanceMatrix.addUpdateRange(0,count*16)
   m.instanceMatrix.needsUpdate=true
   if(m.instanceColor){
    m.instanceColor.clearUpdateRanges()
    m.instanceColor.addUpdateRange(0,count*3)
    m.instanceColor.needsUpdate=true
   }
  }
  for(const {entries,medium,near,bushes,range,close=36.7} of this.batches){
   let i=0,j=0
   const cutoff=(range*factor)**2,detail=(close*factor)**2
   for(const k of entries){
    const dist=(camera.position.x-k.spot.x)**2+(camera.position.z-k.spot.z)**2
    if(dist>cutoff||(dist>196&&!this.frustum.intersectsSphere(k.ball)))continue
    medium.setMatrixAt(i,k.matrix);medium.setColorAt(i++,k.shade)
    if((near||bushes)&&dist<detail){
     if(bushes){bushes.setMatrixAt(j,k.matrix);bushes.setColorAt(j,k.shade)}
     if(near){near.setMatrixAt(j,k.matrix);near.setColorAt(j,k.shade)}
     j++
    }
   }
   finish(medium,i)
   if(near)finish(near,j)
   if(bushes)finish(bushes,j)
  }
 }
}

// Contact darkening is independent of the direct shadow. This keeps
// planters and seating grounded even under a high-rise's broad shadow.
function groundContacts(view:District){
 const pool=new Pool(126),city=view.city
 const stamp=(x:number,z:number,w:number,h:number,a:number)=>{
  const cs=Math.cos(a),sn=Math.sin(a)
  const p=(i:number,j:number):P3=>{
   const u=x+i*cs*w-j*sn*h,v=z+i*sn*w+j*cs*h
   return [u,city.height(u,v)+.116,v]
  }
  pool.at(x,z).quad(p(-.5,.5),p(.5,.5),p(.5,-.5),p(-.5,-.5))
 }
 for(const p of city.places){
  if(p.kind==='tree'||p.kind==='rail')continue
  // A broad pooled shadow alone leaves the contact under each support
  // undefined. Use the existing atlas and batches for the four foot pads.
  if(p.kind==='bench'||p.kind==='cafe'){
   const cs=Math.cos(p.a),sn=Math.sin(p.a)
   for(const x of [-1,1])for(const z of [-1,1]){
    const u=x*(p.kind==='bench'?.803:.887),v=z*(p.kind==='bench'?.275:.174)
    stamp(p.x+cs*u-sn*v,p.z+sn*u+cs*v,.607,.326,p.a)
   }
  }
  stamp(p.x,p.z,p.w*1.62+.54,p.d*1.64+.58,p.a)
 }
 for(const [x,z] of [...city.data.trees,...city.planted]){
  if(Math.abs(city.center(x)-z)>2.7)stamp(x,z,2.55,2.55,0)
 }
 for(const [x,z,nx,nz,,,w] of city.data.stairs)stamp(x,z,11.1,w*1.39,Math.atan2(nx,-nz))
 for(const [x,z,nx,nz] of city.data.buses)stamp(x,z,9.9,3.42,Math.atan2(nx,-nz))
 const proxy=contact(1,1,.49)
 pool.finish(view.layers,proxy.material,80,false,false);proxy.geometry.dispose()
}

function water(view:District){
 const pool=new Pool(152)
 for(const {kind,x,z,w,d,a} of view.city.places){
  if(kind!=='rill')continue
  const cs=Math.cos(a),sn=Math.sin(a)
  const p=(i:number,j:number):P3=>[x+i*cs*(w-.49)-j*sn*(d-.62),view.city.height(x,z)+.612,z+i*sn*(w-.49)+j*cs*(d-.62)]
  pool.at(x,z).quad(p(-.5,.5),p(.5,.5),p(.5,-.5),p(-.5,-.5),0x588292)
 }
 const m=lambert({side:T.DoubleSide})
 m.onBeforeCompile=shader=>{
  shader.uniforms.cityTime=view.clock
  shader.vertexShader='varying vec3 poolPos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n poolPos=position;')
  shader.fragmentShader='varying vec3 poolPos; uniform float cityTime;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 p=poolPos.xz;
   float t=cityTime;
   float ripple=sin(p.x*13.+t*2.3+sin(p.y*2.5+t*.85))+sin(p.y*12.-p.x*3.-t*1.35);
   ripple+=sin(dot(p,vec2(-9.,13.))+t*2.);
   vec3 v=normalize(cameraPosition-poolPos);
   float facing=1.-abs(v.y);
   float gleam=smoothstep(2.14,2.91,ripple);
   diffuseColor.rgb+=vec3(.035,.058,.068)*ripple+vec3(.075,.186,.279)*facing;
   totalEmissiveRadiance.rgb+=vec3(.051,.125,.187)*(facing+.25)+vec3(.625,.737,.747)*gleam;
  `)
 }
 pool.finish(view.layers,m,126,false,true)
}
