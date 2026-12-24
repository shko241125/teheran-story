import {readFileSync} from 'node:fs'
import {City} from '../src/city'
import {Drive} from '../src/drive'
import {Navigation} from '../src/navigation'
import {clamp,wrap,lineLength} from '../src/math'
let start=performance.now()
const read=(path:string)=>JSON.parse(readFileSync(path,'utf8'))
const city=new City(read('public/city/world.json'),read('public/city/cits.json'))
const nav=new Navigation(city)
console.log('City',performance.now()-start,city.wallBuffer.length/6,nav.coverage)
for(const [x,z,u,v] of [[1320,-15,-1112,-22],[10,-4,-320,-101],[-95,-97,-361,-100]]){
 const path=nav.route({x,z},{x:u,z:v})
 console.log('route',lineLength(path).toFixed(1),path.slice(0,14))
}
start=performance.now()
const {instance}=await WebAssembly.instantiate(readFileSync('public/drive.wasm'))
const car=new Drive(city,instance)
console.log('Wasm init',performance.now()-start)
for(let kind=0;kind<3;kind++){
 car.place(kind,{x:1320,z:city.lane(1320),yaw:city.avenueYaw(1320)})
 const stats=[];let hit=0,worst=0,tilt=1
 for(let i=0;i<9600&&car.x>-1140;i++){
  const x=car.x,z=car.z
  const look=Math.max(8,car.speed*.84)
  const turn=clamp(wrap(car.yaw-Math.atan2(look,z-city.lane(x-look)))*4,-1,1)
  const t=performance.now()
  const s=car.step(car.speed>25?.2:1,turn)
  stats.push((performance.now()-t)*1000)
  worst=Math.max(worst,Math.abs(city.lane(car.x)-car.z))
  hit=Math.max(hit,s[14]);tilt=Math.min(tilt,s[30])
 }
 stats.sort((a,b)=>a-b)
 console.log('car',kind,'goal',car.x,car.z,'sec',stats.length/60,'worst error',worst,'impact',hit,'up',tilt,'p50 p95 µs',stats[stats.length>>1],stats[~~(stats.length*.95)])
}
for(const [x,z] of [[1320,-15],[1240,-24],[1240,-20],[1140,-25],[870,-22],[600,-20],[105,-16],[-550,-23],[-1120,-23],[-1140,-24]]){
 console.log('point',x,z,'h',city.height(x,z).toFixed(2),'blocked',city.blocked(x,z,1.2),'road',city.closest(x,z)?.road.name,city.onRoad(x,z))
}
