// Isolate CPU updates from rendered FPS. Use paired batches in alternating
// order to reduce bias while the JS engine warms up. This uses no WebGL.
import {readRig} from './read-rig.ts'
import {HairMotion} from '../src/view/hair.ts'
import {shapeHan} from '../src/view/han-form.ts'

const {scene}=await readRig('isol-han')
const head=scene.getObjectByName('Head')
const body=scene.getObjectByName('Han_Isol_1')
const hair=scene.getObjectByName('Han_Isol_4')
body.geometry=shapeHan(body.geometry)
scene.updateMatrixWorld(true)
const motion=new HairMotion(hair,head,scene,false,true)
const detail=motion.filaments
const update=detail.update.bind(detail)
console.log('Strands',detail.starts.length-1,'triangles',detail.mesh.geometry.index.count/3)
function advance(frame){
 head.rotation.y=.3*Math.sin(3.14*frame/23)
 motion.update(1/60,false,false)
}
for(let i=0;i<160;i++)advance(i)
const timings=[[],[]]
for(let trial=0;trial<12;trial++)for(let k=0;k<2;k++){
 const enabled=(trial+k)%2
 detail.update=enabled?update:()=>{}
 const start=process.cpuUsage()
 for(let f=0;f<90;f++)advance(f)
 const delta=process.cpuUsage(start)
 timings[enabled].push((delta.user+delta.system)/90000)
}
const [guides,complete]=timings.map(list=>{
 list.sort((a,b)=>a-b)
 return (list[5]+list[6])/2
})
console.log('Median CPU ms/update',{guides,complete,difference:complete-guides})
