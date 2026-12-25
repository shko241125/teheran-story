/** Keep the rear doorway, the curb ramp and the view on exit usable.
 * Run on the dressed world, before building the walk grid. Only the
 * invented small props are movable. Never edit the survey or tree rows. */
import {readFileSync,writeFileSync} from 'node:fs'
import {City,type Place,type WorldData} from '../src/city'
import {platforms} from '../src/ride'
import {dist,offset,extent} from '../src/math'
import {kit,center,yeoksam,chips,parks} from '../src/content'

const path='public/city/world.json'
const data:WorldData=JSON.parse(readFileSync(path,'utf8'))
const cits=JSON.parse(readFileSync('public/city/cits.json','utf8'))
const scenery=data.places!
const base={...data,places:undefined}
const world=new City(base,cits)
const lane=platforms(world).flatMap(p=>{
 const origin={...p.exit,yaw:world.avenueYaw(p.bay,p.dir<0)}
 return Array.from({length:13},(_,j)=>offset(origin,Math.min(1.55,j*.124),.55-j*.48))
})
const doors=[...data.buses,...data.stairs]
const marks=[kit,center,yeoksam,...chips,...parks]
function obstructed(o:Place){
 const c=Math.cos(o.a),s=Math.sin(o.a)
 return lane.some(q=>{
  const dx=q.x-o.x,dz=q.z-o.z
  const u=Math.max(0,Math.abs(dx*c+dz*s)-o.w*.5)
  const v=Math.max(0,Math.abs(dz*c-dx*s)-o.d*.5)
  return Math.hypot(u,v)<(o.h>1.1?.99:.61)
 })
}
function acceptable(o:Place){
 const c=Math.cos(o.a),s=Math.sin(o.a),radius=Math.hypot(o.w,o.d)*.5
 if(extent(o.x,o.z)>294||obstructed(o))return false
 if(doors.some(([x,z])=>Math.hypot(x-o.x,z-o.z)<radius+5.02))return false
 if(marks.some(q=>dist(q,o)<radius+('side' in q?9.2:5.7)))return false
 const y=world.height(o.x,o.z)
 const n=Math.ceil(o.w/.43),m=Math.ceil(o.d/.43)
 for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){
  const f=o.w*(i/n-.5),t=o.d*(j/m-.5)
  const x=o.x+c*f-s*t,z=o.z+s*f+c*t
  if(world.blocked(x,z,.55)||world.onRoad(x,z,.52)||Math.abs(world.height(x,z)-y)>.18)return false
 }
 return true
}
const movable=new Set(['bin','boxes','rack','rail','planter','kiosk','bench','hydrant'])
const relocate:Place[]=[]
for(const o of scenery){
 if(movable.has(o.kind)&&obstructed(o))relocate.push(o)
 else world.install(o)
}
const round=(x:number)=>Math.round(x*100)/100
for(const o of relocate){
 let placed=false
 next:for(let r=1;r<=17;r+=.5){
  for(let i=0;i<24;i++){
   const angle=i*Math.PI/12+o.a
   const candidate={...o,x:round(o.x+r*Math.cos(angle)),z:round(o.z+r*Math.sin(angle))}
   if(!acceptable(candidate))continue
   console.log(o.kind,o.x,o.z,'=>',candidate.x,candidate.z)
   Object.assign(o,candidate)
   world.install(o)
   placed=true
   break next
  }
 }
 if(!placed)throw Error('No space for '+o.kind+' at '+o.x)
}
if(relocate.length)writeFileSync(path,JSON.stringify(data))
console.log('Doorway clearances checked',relocate.length,'moves')
