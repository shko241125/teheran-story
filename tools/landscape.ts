/** Deterministic set dressing on top of measured data. Does not invent
 * source records. Re-run after city.py. All footprints tested in metres. */
import {readFileSync,writeFileSync} from 'node:fs'
import {City,type PlaceKind,type Place,type WorldData} from '../src/city'
import {extent,rng,Spatial,along,lineLength} from '../src/math'
import {kit,center,yeoksam,chips,parks} from '../src/content'
const file='public/city/world.json'
const data:WorldData=JSON.parse(readFileSync(file,'utf8'))
delete data.places
const city=new City(data,JSON.parse(readFileSync('public/city/cits.json','utf8')))
const random=rng(83594)
const specs:Record<PlaceKind,[number,number,number]>={
 garden:[7.9,2.68,.65],tree:[1.75,1.75,1],rack:[4.74,1.79,1.2],bench:[2.22,.76,.96],
 rail:[3.82,.12,.9],bin:[1.04,.59,1.14],kiosk:[1.42,.42,2.68],art:[4.05,3.85,7.75],
 rill:[12.25,4.85,.52],cafe:[2.92,2.75,.95],hydrant:[.45,.31,.79],
 planter:[3.56,1.18,.68],boxes:[1.97,.94,1.38],pavilion:[9.84,5.26,4.85]
}
const round=(x:number,p=100)=>Math.round(x*p)/p
const reserved=[kit,center,yeoksam,...chips,...parks]
const trees=new Spatial<{x:number;z:number}>(9)
for(const [x,z] of data.trees)trees.put({x,z},x,z,x,z,8)
const stations=[...data.stairs,...data.buses]
const P=Math.PI*.5
function tryPlace(kind:PlaceKind,x:number,z:number,a=0,v=0,space=.52){
 const [w,d,h]=specs[kind]
 const cos=Math.cos(a),sin=Math.sin(a)
 if(extent(x,z)>296)return false
 const radius=Math.hypot(w,d)*.5
 if(reserved.some(q=>Math.hypot(q.x-x,q.z-z)<radius+(('side' in q)?9.2:'action' in q?5.7:3.25)))return false
 if(stations.some(([u,t])=>Math.hypot(u-x,t-z)<radius+4.72))return false
 if(kind==='tree'&&trees.at(x,z).some(t=>Math.hypot(t.x-x,t.z-z)<6.42))return false
 const edge=kind==='tree'?1.75:space
 const base=city.height(x,z)
 const steps=Math.ceil(w*.8),rows=Math.ceil(d*.8)
 for(let j=0;j<=steps;j++)for(let k=0;k<=rows;k++){
  const u=w*(j/steps-.5),r=d*(k/rows-.5)
  const px=x+cos*u-sin*r,pz=z+sin*u+cos*r
  if(city.onRoad(px,pz,kind==='rail'?.14:.43)||city.blocked(px,pz,edge))return false
  if(Math.abs(city.height(px,pz)-base)>(kind==='rail'?.19:kind==='rill'?.3:.29))return false
 }
 const variant=v||1+Math.floor(random()*6)
 const piece:Place={kind,x:round(x),z:round(z),a:round(a,10000),w,d,h:kind==='tree'?round(.78+random()*.42):h,variant}
 city.install(piece)
 if(kind==='tree')trees.put({x,z},x,z,x,z,8)
 return true
}
function row(kind:PlaceKind,x:number,z:number,n:number,step:number,angle:number=0,rot=angle,variant=0){
 for(let i=0;i<n;i++)tryPlace(kind,x+Math.cos(angle)*step*i,z+Math.sin(angle)*step*i,rot,variant)
}
// The event plazas receive original temporary art, seating and gardens.
// The installations are fictional and are not surveyed objects.
tryPlace('art',1368,-45,0,1)
tryPlace('art',1462,-37,0,2)
tryPlace('pavilion',1368,-93,-.04,1)
tryPlace('pavilion',1319,-55,-.04,2)
tryPlace('pavilion',1490,-63,-.04,3)
tryPlace('rill',1342,-65,-.01,1)
tryPlace('rill',1374,-56,P,1)
tryPlace('rill',1300,-63,-.04,1)
tryPlace('art',1370,33,0,3)
row('tree',1281,-46,7,10,0,0,1)
row('garden',1281,-49,7,10,0,0,1)
row('tree',1365,-29,4,9,0,0,1)
row('garden',1365,-32,4,9,0,0,1)
row('tree',1387,-111,9,9.8,P,P,3)
row('tree',1452,-109,9,9.6,P,P,1)
row('tree',1476,-30,8,10,0,0,1)
row('garden',1476,-33,8,10,0,0,3)
row('tree',1327,-78,4,10,0,0,3)
row('tree',1319,-125,5,10,P,P,1)
row('garden',1322,-125,5,10,P,P,1)
row('tree',1322,21,9,8.8,0,0,3)
row('garden',1322,24,9,8.8,0,0,3)
row('tree',1361,51,5,9.2,P*.55,P,1)
row('tree',1453,34,7,9.6,P,P,1)
row('tree',1465,25,6,9.8,0,0,3)
row('tree',1210,-39,8,9.2,0,0,1)
row('bench',1364,-34.7,4,8.2,0,Math.PI)
row('bench',1281,-42,8,8.6)
row('bench',1476,-35.7,6,9,0,Math.PI)
row('garden',1319,-74,5,10)
row('kiosk',1360,-53,2,10,0,P)
row('rack',1460,-26,3,5.5)
row('rack',1314,-35,3,5.5)
row('bench',1328,26.6,5,9)
for(const z of [-110,-90,-74,-41]){
 tryPlace('bench',1384,z,P)
 tryPlace('garden',1382,z,P)
 tryPlace('bench',1455,z,-P)
}
tryPlace('art',744,43,.84,2)
tryPlace('rill',744,51,.02,1)
row('garden',672,38,6,11.4,-.08)
row('tree',678,41,6,10,-.06,0,1)
row('garden',756,61,3,11.5)
row('tree',757,57,3,11.5)
row('bench',675,35.4,5,9.5,.0,Math.PI)
row('tree',771,27,4,9.2,P,0,1)
tryPlace('rack',694,29,0)
tryPlace('kiosk',709,33,Math.PI)
// Centre Field's garden between the two perpendicular edges.
tryPlace('art',-562,-59,.33,1)
tryPlace('art',-636,-34,0,3)
for(const origin of [-571,-558]){
 for(let z=-92;z<-68;z+=2){
  if(tryPlace('rill',origin,z,origin===-571?-.67:-.75,2))break
 }
}
row('tree',-578,-97,4,8.92)
row('garden',-578,-100,4,8.92)
row('tree',-544,-91,5,9,P,0,1)
row('garden',-548,-91,5,9,P)
row('tree',-583,-83,5,9,P,0,3)
row('garden',-586,-83,5,9,P)
row('garden',-634,-41,6,9.52,.01)
row('bench',-630,-38.2,6,9.52,.01)
row('tree',-633,-34,6,9.6,.01,0,1)
row('tree',-577,-36,4,9.6,.01,0,1)
row('bench',-577,-84,3,5.5)
row('bench',-551,-84,3,7.2,P,P)
tryPlace('pavilion',-534,-103,P,2)
tryPlace('art',-1113,32,0,2)
row('garden',-1161,34,5,9.5)
row('bench',-1156,31.7,5,8,0,Math.PI)
row('tree',-1161,38,6,9.5,0,0,1)
tryPlace('rill',-1132,31,0,1)

// Fill gaps on both flanks, retaining free movement along the sidewalk
// (tree row, through path, furniture zone). Avoid the curb ramps at crossings.
for(const road of data.roads){
 if(road.c>3)continue
 const length=lineLength(road.xy)
 const major=road.c<2,avenue=road.c===0
 for(const sign of [-1,1]){
  const offset=road.w*.5
  for(let s=4.2+random()*5;s<length-3;s+=major?7.35:11+random()*8){
   const [x,z]=along(road.xy,s),[u,v]=along(road.xy,s+1)
   if(extent(x,z)>301)continue
   const turn=Math.atan2(v-z,u-x)
   const mx=-sign*Math.sin(turn),mz=sign*Math.cos(turn),a=turn+(sign<0?0:Math.PI)
   const place=(kind:PlaceKind,off:number,b=0,keep=.79)=>tryPlace(kind,x+mx*(offset+off)+b*Math.cos(turn),z+mz*(offset+off)+b*Math.sin(turn),a,0,keep)
   const grouping=avenue&&Math.abs(x-1420)<184
   if(major){
    if(!grouping&&random()>.12)place('tree',avenue?6.25:4.46)
    const p=random()
    if(p<.12)place('kiosk',3.06,.0,1.2)
    else if(p<.21)place('rack',7.42)
    else if(p<.39)place('bench',6.5)
    else if(p<.64)place('planter',2.02,1.46,.56)
    else if(p<.74)place('boxes',1.77)
    else if(p<.91)place('bin',2.49)
    else place('hydrant',1.12)
    if(avenue&&random()>.77)place('cafe',11.5,3.52,1.46)
    // Guard rail sections near busy approaches, with gaps to cross.
    if(avenue&&city.junctions.some(j=>Math.abs(j.x-x)<91&&Math.abs(j.x-x)>38)
       &&!data.cross.some(p=>Math.hypot(p[0]-x,p[1]-z)<24)
       &&!reserved.some(q=>Math.abs(q.x-x)<22)&&Math.abs(x-1480)>27){
     place('rail',.62,0,.29)
     if(random()>.32)place('rail',.62,4.14,.26)
    }
   }else{
    const aisle=Math.abs(z+100)<15&&x>-380&&x<-70
    if(random()>(aisle?.18:.69))place('tree',aisle?4.2:3.7)
    const p=random()
    if(p<.17)place('boxes',1.65)
    else if(p<.24)place('hydrant',1.25,0,.42)
    else if(p<.36)place('bench',2.68)
    else if(p<.43||aisle)place('planter',2.16)
    else if(p<.49)place('bin',1.95)
    if(random()>(aisle?.24:.85))place('cafe',5.25,3.5,1.3)
   }
  }
 }
}
const stats:Record<string,number>={}
for(const p of city.places)stats[p.kind]=(stats[p.kind]||0)+1
console.log(city.places.length,stats)
console.log('Art',city.places.filter(p=>['art','rill','pavilion'].includes(p.kind)).map(p=>[p.kind,p.x,p.z]))
data.places=city.places
writeFileSync(file,JSON.stringify(data))
