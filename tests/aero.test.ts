import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {AirTest,foilAngle,foilLift,foilTravel} from '../src/aero'
import {Trial} from '../src/trial'
import {readRig} from '../tools/read-rig'
import {circuits} from '../src/view/bulbs'
import {defaults,Save} from '../src/state'

test('the wing travels continuously across the instrument thresholds',()=>{
 assert.equal(foilLift(46),0)
 assert.equal(foilLift(63),.5)
 assert.equal(foilLift(80),1)
 for(let i=1;i<2000;i++)assert(foilLift(i/10)>=foilLift((i-1)/10))
})

test('readings require three consecutive seconds, Seolleung, then POSCO and a fresh two seconds',()=>{
 const trial=new Trial(),a=trial.air
 for(let i=0;i<179;i++)a.read(80,0,1)
 assert(!a.open)
 a.read(79.98,0,1)
 assert.equal(a.ticks,0)
 for(let i=0;i<180;i++)a.read(80,0,1)
 assert(a.open)
 a.read(45,0,2)
 assert(!a.closed)
 a.read(46.001,0,3)
 assert(!a.closed)
 a.read(46,0,3)
 assert(a.closed)
 for(let i=0;i<150;i++)a.read(88,0,4)
 assert(!a.verified)
 for(let i=0;i<119;i++)a.read(80,0,5)
 assert(!a.verified)
 a.read(80,0,5)
 assert(a.verified)
 a.read(70,1,5)
 assert(!a.verified&&!a.open&&!a.closed)
 a.read(88,1,5)
 assert.equal(a.ticks,1)
 trial.reset()
 assert.deepEqual(trial.air,new AirTest())
})

test('the shipped active wing stays connected and both headlamp indicator circuits respond',async()=>{
 const {scene}=await readRig('sport')
 const wing=scene.getObjectByName('Aerofoil')!,body=scene.getObjectByName('Body')!
 assert(wing&&body)
 const front=[0,0],rear=[0,0]
 body.traverse(o=>{
  if(!(o instanceof T.Mesh))return
  const c=circuits(o.geometry,'Body',1)
  if(!c)return
  const pos=o.geometry.getAttribute('position')
  for(let i=0;i<c.count;i++){
   const zone=pos.getZ(i)<-1.7?front:rear
   if(c.getX(i)>0)zone[0]++
   if(c.getY(i)>0)zone[1]++
  }
 })
 assert(front.every(n=>n>0)&&rear.every(n=>n>0))
 const home=wing.position.y
 for(let i=0;i<=20;i++){
  wing.position.y=home+foilTravel*i/20
  wing.rotation.x=foilAngle*i/20
  const box=new T.Box3().setFromObject(wing,true)
  assert(box.min.y<.978&&box.max.y<1.221&&box.max.z<2.39)
 }
})

test('GT link uses a fifth local slot and preserves all earlier progress',async()=>{
 const memory=new Map<string,string>()
 const old=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
 try{
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
   getItem:(k:string)=>memory.get(k)??null,setItem:(k:string,v:string)=>memory.set(k,v)
  }})
  const slots=[new Save(),new Save(true),new Save('signal'),new Save('delivery'),new Save('gt')]
  slots.forEach((s,i)=>s.write({...defaults(),stage:i+1,badges:i===4?['aero']:[]}))
  assert.equal(memory.size,5)
  for(let i=0;i<5;i++){
   const p=await slots[i].read()
   assert.equal(p.stage,i+1)
   assert.equal(p.badges.includes('aero'),i===4)
  }
 }finally{
  if(old)Object.defineProperty(globalThis,'localStorage',old)
  else Reflect.deleteProperty(globalThis,'localStorage')
 }
})
