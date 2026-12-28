import assert from 'node:assert/strict'
import test from 'node:test'
import {facialDepth,sculptPlanes} from '../src/view/han-relief'

test('Relief changes the cheek and brow without disturbing a blink or lip closure',()=>{
 for(const side of [-1,1]){
  for(const [u,h] of [[15,1589],[29,1594],[42,1590],[17,1528],[0,1523],[34,1479]])
   assert(facialDepth(side*u,h,-68)===0)
  assert(facialDepth(side*36,1567,-57)>2)
  assert(facialDepth(side*30,1611,-61)>1)
  assert(facialDepth(side*45,1535,-58)<-1)
  assert(facialDepth(side*36,1567,60)===0)
 }
 const p=[.047,1.565,-.064,-.047,1.565,-.064],n=[0,0,-1,0,0,-1]
 sculptPlanes(p,n)
 assert(p[2]<-.065&&p[2]===p[5])
 assert(Math.abs(Math.hypot(...n.slice(0,3))-1)<1e-7)
 assert(n[0]>.01&&n[0]===-n[3])
})
