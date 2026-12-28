// Warm all rigs and interleave batches. This measures process CPU time,
// not device FPS, GPU time, or the draw cost of additional triangles.
import {PerspectiveCamera} from 'three'
import {readRig} from './read-rig.ts'
import {HairMotion} from '../src/view/hair.ts'
import {shapeHan} from '../src/view/han-form.ts'
import {releaseYoke} from '../src/view/han-yoke.ts'
import {clone} from 'three/addons/utils/SkeletonUtils.js'

const {scene:source}=await readRig('isol-han')
const camera=new PerspectiveCamera(60,16/9,.05,100)
camera.position.set(0,1.4,8)
const rigs=['original','close','compact','far'].map(mode=>{
 const free=mode!=='original'
 const scene=clone(source),head=scene.getObjectByName('Head')
 const body=scene.getObjectByName('Han_Isol_1'),hair=scene.getObjectByName('Han_Isol_4')
 body.geometry=shapeHan(body.geometry)
 if(free)body.geometry=releaseYoke(body.geometry)
 scene.updateMatrixWorld(true)
 const motion=new HairMotion(hair,head,scene,false,true)
 if(motion.groom)motion.groom.compact=mode==='compact'
 if(Boolean(motion.groom)!==free)throw Error('mismatched hair rig')
 return frame=>{
  head.rotation.y=.3*Math.sin(Math.PI*frame/23)
  motion.update(1/60,false,false,mode==='far'?camera:undefined,720)
 }
})
for(const run of rigs)for(let i=0;i<160;i++)run(i)
const timings=rigs.map(()=>[])
for(let trial=0;trial<12;trial++)for(let k=0;k<rigs.length;k++){
 const side=(trial+k)%rigs.length
 const start=process.cpuUsage()
 for(let f=0;f<90;f++)rigs[side](f)
 const delta=process.cpuUsage(start)
 timings[side].push((delta.user+delta.system)/90000)
}
const [original,groom,compact,far]=timings.map(list=>{
 list.sort((a,b)=>a-b)
 return (list[5]+list[6])/2
})
console.log('Median CPU ms/update',{original,groom,compact,far})
