import test from 'node:test'
import assert from 'node:assert/strict'
import {freshGame} from '../tools/driver'
import {neutral} from '../src/controls'
import {copyState,defaults} from '../src/state'
import {flankMask,LEFT,RIGHT} from '../src/motoring'
import {circuits} from '../src/view/bulbs'
import {readRig} from '../tools/read-rig'
import {CARS} from '../src/drive'
import * as T from 'three'

test('the blind spot accounts for approach rates, long buses and the direction of travel',()=>{
 const hero={x:0,z:0,kind:0,speed:16,yaw:Math.PI/2}
 assert.equal(flankMask(hero,{...hero,x:1,z:-3.5}),RIGHT)
 assert.equal(flankMask(hero,{...hero,x:-4,z:3.5}),LEFT)
 assert.equal(flankMask(hero,{...hero,x:10,z:3.5}),0)
 assert.equal(flankMask(hero,{...hero,x:10,z:3.5,kind:3}),LEFT)
 assert.equal(flankMask(hero,{...hero,x:17,z:-3.5,speed:25}),RIGHT)
 assert.equal(flankMask(hero,{...hero,x:17,z:-3.5,speed:15}),0)
 assert.equal(flankMask(hero,{...hero,x:-14,z:3.5,speed:4}),LEFT)
 assert.equal(flankMask(hero,{...hero,z:-6.9}),0)
 assert.equal(flankMask(hero,{...hero,x:3,z:.4}),0)
 assert.equal(flankMask(hero,{...hero,z:3.5,yaw:-Math.PI/2}),0)
 const east={...hero,yaw:-Math.PI/2}
 assert.equal(flankMask(east,{...east,z:3.5}),RIGHT)
 assert.equal(flankMask(east,{...east,z:-3.5}),LEFT)
})

test('indicators blink together on hazard, clear on reset and leave the steering untouched',async()=>{
 const g=await freshGame(),f=neutral(),lights=g.indicators
 f.tap.add('leftLamp');g.tick(f)
 assert(lights.phase(g.time,-1)>0)
 assert.equal(lights.phase(g.time,1),0)
 assert.equal(lights.phase(g.time+.47,-1),0)
 assert.equal(lights.phase(g.time+.98,-1),1)
 assert.equal(g.car.snap[13],0)
 f.tap.clear();f.tap.add('hazard');g.tick(f)
 assert.equal(lights.phase(g.time,-1),lights.phase(g.time,1))
 assert.equal(lights.signal,2)
 g.tick(f);assert.equal(lights.signal,0)
 g.teleport(g.spawnAt(1460),12)
 f.tap.clear();f.turn=1
 for(let i=0;i<20;i++)g.tick(f)
 assert.equal(lights.signal,1)
 assert.equal(lights.manual,false)
 g.teleport(g.spawnAt(1460),12)
 assert.equal(lights.signal,0)
 g.state.settings.signals=true
 for(let i=0;i<20;i++)g.tick(f)
 assert.equal(lights.signal,0)
 assert.equal(copyState(g.state).settings.signals,true)
 assert.equal(copyState({version:1,settings:{signals:42}}).settings.signals,false)
 assert.equal(defaults().settings.signals,false)
})

test('all three Blender rigs have paired front, rear and door indicators, and distinct reverse lenses',async()=>{
 for(const kind of [0,1,2]){
  const asset=await readRig(CARS[kind].id)
  const counts={front:[0,0],rear:[0,0],wing:[0,0],white:[0,0],roof:[0,0]}
  asset.scene.traverse(m=>{
   if(!(m instanceof T.Mesh))return
   const part=m.parent!.name,geom=m.geometry
   const attr=circuits(geom,part,kind),p=geom.getAttribute('position')
   if(!attr)return
   for(let i=0;i<attr.count;i++){
    if(!attr.getX(i)&&!attr.getY(i)&&!attr.getZ(i)&&!attr.getW(i))continue
    const s=p.getX(i)<0?0:1
    if(attr.getZ(i)>0){assert(Math.abs(p.getX(i))>.27&&p.getZ(i)>1.8);counts.white[s]++}
    else if(attr.getW(i)>0){assert.equal(kind,2);counts.roof[s]++}
    else{
     assert.equal(attr.getComponent(i,1-s),0)
     if(part==='Body'){
      assert(Math.abs(p.getZ(i))>1.7)
      counts[p.getZ(i)>0?'rear':'front'][s]++
     }else{
      assert.equal(part,s?'door_R':'door_L')
      counts.wing[s]++
     }
    }
   }
  })
  for(const [name,[l,r]] of Object.entries(counts)){
   assert.equal(l,r,name)
   assert(name==='roof'&&kind!==2?l===0:l>0,name)
  }
 }
})
