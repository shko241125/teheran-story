import assert from 'node:assert/strict'
import test from 'node:test'
import {dispatch,takesIsol} from '../src/view/dispatch'

test('three spoken lines articulate, settle and replay from the same cue',()=>{
 assert.deepEqual(takesIsol.map(t=>t.place),['역삼역','선릉역','삼성역'])
 for(const [i,take] of takesIsol.entries()){
  const cues=Array.from({length:Math.ceil(take.length*60)},(_,j)=>dispatch(i,j/60,false,-2.68))
  assert(cues.some(c=>(c.aperture??0)>.6))
  assert(cues.some(c=>(c.rounding??0)>.53))
  assert(cues.every(c=>Object.values(c).every(Number.isFinite)))
  assert.equal(dispatch(i,take.length+.1,false,0).speech,0)
  assert.deepEqual(cues[0],dispatch(i,0,false,-2.68))
 }
 assert(dispatch(1,.3,false,0).squint>dispatch(2,.3,false,0).squint)
 assert(dispatch(0,2,false,0).smile>dispatch(0,0,false,0).smile)
})
test('reduced motion holds the expression still and the full body poses rest the mouth',()=>{
 for(const i of [-1,0,1,2]){
  const fixed=dispatch(i,.15,true,.4)
  assert.equal(fixed.speech,0)
  assert.deepEqual(fixed,dispatch(i,1.5,true,.4))
 }
 const resting=dispatch(-1,.5,false,.1)
 assert.equal(resting.lookX,0)
 assert.equal(resting.speech,0)
 assert.equal(resting.aperture,undefined)
})
