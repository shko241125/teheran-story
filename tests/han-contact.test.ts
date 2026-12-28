import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {Cushion,LockContact} from '../src/view/han-contact'
import {Guide,Mane} from '../src/view/han-guide'

// Give the two locks different lengths so corresponding nodes never
// coincide. The first node is the pinned root at the tie.
function slide(friction:number,gap=.003){
 const pair=[new Guide(0),new Guide(1)]
 for(const [i,g] of pair.entries())for(const [k,p] of g.nodes.entries()){
  p.set(i*gap,1.55-k*(i?.029:.037),.15)
  g.prev[k].copy(p)
  if(k)g.prev[k].z-=i?.0009:-.0009
 }
 const solver=new LockContact(2)
 solver.solve(pair,friction)
 let energy=0,translation=0
 for(const [i,g] of pair.entries()){
  assert.deepEqual(g.nodes[0].toArray(),[i*gap,1.55,.15])
  for(const [j,p] of g.nodes.entries()){
   assert.equal(p.x,g.prev[j].x,'projection added a normal velocity')
   energy+=p.distanceToSquared(g.prev[j])
   translation+=p.z-g.prev[j].z
  }
 }
 return {energy,translation,solver,pair}
}
test('contact separates overlapping cores without adding normal velocity and damps tangential slip',()=>{
 const free=slide(0),rough=slide(.42)
 assert(rough.solver.contacts>4)
 assert(rough.solver.slip>0)
 assert.equal(free.solver.slip,0)
 assert(rough.energy<free.energy&&rough.energy>0)
 assert(rough.pair[1].nodes[4].x-rough.pair[0].nodes[4].x>.003)
 assert(Math.abs(rough.translation)<1e-9)
 assert.equal(slide(.42,.08).solver.contacts,0)
 assert.equal(slide(.42,.08).energy,free.energy)
})
test('pad limits depth at the tilted seat surface in actor space and releases load on exit',()=>{
 const cushion=new Cushion(),mat=new T.Matrix4().makeTranslation(0,.02,.04)
 cushion.begin(mat,0,0)
 const near=cushion.depth(0,1.51,.33,.004)
 assert(near>.22&&near<.24)
 assert(cushion.depth(0,1.55,.33,.004)>near)
 assert.equal(cushion.depth(.23,1.51,.33,.004),.33)
 assert.equal(cushion.depth(0,1.51,.16,.004),.16)
 cushion.begin(mat,7,1/60)
 assert(cushion.pressure>0&&cushion.pressure<.1)
 for(let i=0;i<34;i++)cushion.begin(mat,7,1/60)
 assert(cushion.pressure>.98)
 for(let i=0;i<32;i++)cushion.begin(mat,-6,1/60)
 assert(cushion.pressure<-.47)
 cushion.begin(mat,undefined,1/60)
 assert(!cushion.active&&cushion.pressure===0)
})
test('vehicle translation cannot excite the hair, and pause preserves the solved pose',()=>{
 const lab=new Mane(),car=new T.Group(),pose=new T.Matrix4()
 const tick=(dt:number,drive=true)=>lab.update(pose,car.matrixWorld,car,dt,drive,false,drive?7:undefined)
 tick(0)
 for(let i=0;i<65;i++){car.position.x+=.23;car.updateMatrixWorld();tick(1/60)}
 assert(lab.contact.contacts>0)
 assert(lab.seat.active)
 const state=lab.guides.map(g=>g.nodes.map(n=>n.toArray()))
 tick(0)
 assert.deepEqual(lab.guides.map(g=>g.nodes.map(n=>n.toArray())),state)
 assert(lab.guides.every(g=>g.fibres.every(f=>f.displacement.length()<1e-9)))
 tick(1/60,false)
 assert.equal(lab.seat.active,false)
})
