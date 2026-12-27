import assert from 'node:assert/strict'
import test from 'node:test'
import {freshGame} from '../tools/driver'
import {neutral} from '../src/controls'
import {defaults,Save} from '../src/state'
import {fittingState,fittingView} from '../src/fitting'

test('Only explicit Isol fitting links select the alternate rig',()=>{
 for(const id of [null,'driver','rose','isol','fit','fit-street','morning','signal','gt'])assert.equal(fittingView(id),null)
 assert.equal(fittingView('fit-walk'),'walk')
 assert.equal(fittingView('fit-driver'),'driver')
 assert.equal(fittingView('fit-face'),'isol')
})

test('The fitting starts beside the GT at Samseong and supports both transfers',async()=>{
 const g=await freshGame(fittingState(defaults().settings))
 g.firstMotion()
 assert.equal(g.walking,true)
 assert.equal(g.state.kind,1)
 assert.equal(g.story,false)
 for(const walking of [false,true]){
  const f=neutral()
  f.tap.add('enter')
  g.tick(f)
  for(let i=0;i<180;i++)g.tick(neutral())
  assert.equal(g.walking,walking)
  assert.equal(g.move,null)
 }
})

test('Fitting settings persist without changing the main or GT slots',async()=>{
 const kv=new Map<string,string>()
 const before=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
 const storage={getItem:(k:string)=>kv.get(k)||null,setItem:(k:string,v:string)=>kv.set(k,v),removeItem:(k:string)=>kv.delete(k)}
 try{
  Object.defineProperty(globalThis,'localStorage',{value:storage,configurable:true})
  new Save().write({...defaults(),stage:4})
  new Save('gt').write({...defaults(),stage:8})
  const settings={...defaults().settings,reduced:true}
  new Save('fitting').write(fittingState(settings))
  assert.equal((await new Save('fitting').read()).settings.reduced,true)
  assert.equal((await new Save().read()).stage,4)
  assert.equal((await new Save('gt').read()).stage,8)
  assert.equal(kv.size,3)
 }finally{
  if(before)Object.defineProperty(globalThis,'localStorage',before)
  else Reflect.deleteProperty(globalThis,'localStorage')
 }
})
