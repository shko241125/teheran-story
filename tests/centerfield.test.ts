import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {type WorldData,polygonCenter} from '../src/city'
import {type XZ,len} from '../src/math'
import {Draw,type V4} from '../src/view/mesh'
import {centerfield,centerfieldPlan,centerfieldCanopy,isCenterfield} from '../src/view/centerfield'

const data=JSON.parse(readFileSync('public/city/world.json','utf8')) as WorldData
const towers=data.buildings.filter(isCenterfield)
const area=(p:XZ[])=>p.reduce((sum,a,i)=>{
 const q=p[(i+1)%p.length]
 return sum+a[0]*q[1]-q[0]*a[1]
},0)*.5

test('Centerfield keeps both OSM anchors and folds each face into three glass planes',()=>{
 assert.deepEqual(towers.map(t=>t.name).sort(),['웨스트타워','이스트타워'])
 for(const b of towers){
  const plan=centerfieldPlan(b),p=plan.outline
  assert.equal(p.length,16)
  assert(len(polygonCenter(b.xy),polygonCenter(p))<.001)
  const coverage=area(p)/area(b.xy)
  assert(coverage>.95&&coverage<1.01)
  for(let j=0;j<p.length;j++){
   const a=p[j],q=p[(j+1)%p.length],r=p[(j+2)%p.length]
   assert(area([a,q,r])>.01,'each seam must change the reflection angle')
   assert(j%4===3?len(a,q)<.6:len(a,q)>15)
  }
 }
})

test('tower transition keeps the same silhouette and tile data with bounded geometry',()=>{
 for(const b of towers){
  const near=new Draw(true),far=new Draw(true),crown=new Draw(),street=new Draw(),close=new Draw()
  const tile:V4=[-550,-110,950,156.2],base=24.75
  const plan=centerfield(near,b,base,{crown,street,seed:91})
  centerfield(far,b,base,undefined,tile)
  // The distant version additionally includes the street-level podium.
  assert.deepEqual(far.p.slice(12*b.xy.length),near.p)
  assert.equal(far.extra.length,4*far.p.length/3)
  assert(far.extra.every((n,i)=>n===tile[i%4]))
  for(let i=0;i<2;i++)centerfieldCanopy(street,close,plan.x,base,plan.z,plan.theta-i*Math.PI/2)
  const full=(near.index.length+crown.index.length+street.index.length+close.index.length)/3
  const distant=far.index.length/3
  assert(full<2800&&distant<130)
  if(process.env.LANDMARK_STATS)console.info({id:b.id,full,distant})
  for(const d of [near,crown,street,close,far]){
   const g=d.make()
   const n=g.getAttribute('normal'),p=g.getAttribute('position')
   let top=-Infinity
   assert(p.array.every(Number.isFinite))
   for(let j=0;j<n.count;j++){
    assert(Math.hypot(n.getX(j),n.getY(j),n.getZ(j))>.99,'no collapsed triangles')
    top=Math.max(top,p.getY(j))
   }
   assert(top<=base+b.h+.001)
   if(d===near||d===crown||d===far)assert(Math.abs(top-base-b.h)<.001)
  }
 }
})

test('letters face the pedestrian approach and sit in front of their backing',()=>{
 const sign=new Draw(),trim=new Draw()
 centerfieldCanopy(trim,sign,0,0,0,0)
 const g=sign.make(),p=g.getAttribute('position'),n=g.getAttribute('normal')
 assert(n.count>100)
 for(let j=0;j<n.count;j++){
  assert(n.getZ(j)>.99)
  assert(p.getZ(j)>4.66&&p.getY(j)>5.33&&p.getY(j)<6.39)
 }
})
