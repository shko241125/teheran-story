import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {freshGame} from '../tools/driver'
import {readRig} from '../tools/read-rig'
import {neutral} from '../src/controls'
import {CARS} from '../src/drive'
import {offset} from '../src/math'
import {ActorView,type CarView} from '../src/view/assets'
import {Boarding,doorPull} from '../src/view/boarding'
import {Locomotion} from '../src/view/locomotion'

async function setup(kind:number,id='isol'){
 const g=await freshGame({stage:10,mode:'roam',kind})
 g.teleport(g.spawnAt(1111,2,true))
 const [actor,car]=await Promise.all([readRig(id,undefined,false),readRig(CARS[kind].id,undefined,false)])
 const p=Object.create(ActorView.prototype) as ActorView
 p.skin=actor.scene;p.root=new T.Group();p.root.add(p.skin)
 p.shadow=new T.Mesh()
 p.mixer=new T.AnimationMixer(p.skin)
 p.actions=new Map(actor.animations.map(a=>[a.name,p.mixer.clipAction(a)]))
 const hero={kind,root:car.scene,door:car.scene.getObjectByName('door_L'),rightDoor:car.scene.getObjectByName('door_R')} as CarView
 const move=new Boarding(),walk=new Locomotion()
 const bone=(key:string)=>p.skin.getObjectByName(key)!.getWorldPosition(new T.Vector3())
 const pose=()=>{
  const s=g.car.snap
  hero.root.position.set(s[0],s[1]+(g.city.onRoad(s[0],s[2])?0:.108),s[2])
  hero.root.quaternion.set(s[3],s[4],s[5],s[6])
  hero.door!.rotation.y=g.doorSide<0?-1.0821*g.door:0
  hero.rightDoor!.rotation.y=g.doorSide>0?1.0821*g.door:0
 }
 pose()
 p.setDriver(hero)
 const seat=['Hips','Head','HandL','HandR','FootL','FootR'].map(name=>({name,point:bone(name)}))
 const draw=()=>{
  move.restore();walk.restore()
  pose();p.root.removeFromParent()
  const approach=move.sample(p,g,hero)
  if(approach)walk.prepare(p,approach)
  else{
   walk.release()
   const name=g.move!.enter?'Enter':'Exit'
   p.play(name,0,g.move!.enter?.09:0)
   const a=p.actions.get(name)!
   a.time=(g.move!.enter?move.phase:1-move.phase)*a.getClip().duration
  }
  p.mixer.update(1/60)
  if(approach)walk.apply(g.city)
  else move.apply(g,hero)
  return approach
 }
 return {g,hero,p,move,walk,bone,seat,draw}
}

for(const id of ['isol','isol-fit','isol-han'])test(id+' both doors connect all three authored driving poses without a jump in head, wrists or boots',async()=>{
 for(let kind=0;kind<3;kind++)for(const side of [-1,1]){
  const {g,hero,p,move,bone,seat,draw}=await setup(kind,id)
  g.marker={...offset(g.car,12*side,0),name:'도보 목적지'}
  const f=neutral()
  for(const enter of [false,true]){
   f.tap.add('enter');g.tick(f);f.tap.clear()
   assert.equal(g.move?.enter,enter)
   assert.equal(g.doorSide,side)
   let frames=0,seated=0,seatError=0,pullError=0,plantError=0,plant=0,pull=0,peak=0
   let last:T.Vector3|undefined
   while(g.move&&frames<80){
    const street=draw()
    const s=move.phase
    const hip=bone('Hips')
    if(last)peak=Math.max(peak,hip.distanceTo(last))
    last=hip
    if(s>.969){
     seated++
     for(const {name,point} of seat)seatError=Math.max(seatError,bone(name).distanceTo(point))
    }
    if(!street&&s>=.21&&s<=.4){
     const boot=bone(side===-1?'FootL':'FootR')
     plantError=Math.max(plantError,Math.abs(boot.y-g.city.surface(boot.x,boot.z)-.105))
     plant++
    }
    if(!street&&s>=.36&&s<=.524){
     const reach=doorPull(hero,side,new T.Vector3())!
     const fingers=bone(side===-1?'DigitsL':'DigitsR')
     pullError=Math.max(pullError,reach.distanceTo(fingers))
     pull++
    }
    for(const k of ['Arm','Forearm','Thigh','Calf','Hand','Foot'])for(const side of ['L','R']){
     const q=p.skin.getObjectByName(k+side)!.quaternion
     assert(Math.abs(q.length()-1)<1e-5)
    }
    g.tick(f);frames++
   }
   if(process.env.BOARDING_STATS)console.log({kind,side,enter,frames,seatError,pullError,plantError,peak})
   assert.equal(frames,71)
   assert(plant>5&&pull>5&&seated>0)
   assert(seatError<.003&&plantError<.001&&pullError<.001&&peak<.08)
   move.restore()
   if(!enter){
    p.root.position.set(g.person.x,g.city.surface(g.person.x,g.person.z)+.014,g.person.z)
    p.root.rotation.set(0,g.person.yaw,0)
    p.play('Idle',1,0);p.mixer.update(1/60)
   }
  }
  assert(!g.walking&&!g.move)
 }
})

test('a running approach from the front or rear goes around the bumper before sitting',async()=>{
 for(const side of [-1,1])for(const end of [-1,1]){
  const {g,p,hero,move,walk,draw}=await setup(1)
  const start=offset(g.car,.27*side,3.55*end)
  g.walking=true;g.footSpeed=5.5
  Object.assign(g.person,start,{yaw:g.car.yaw+1})
  p.root.removeFromParent()
  p.root.position.set(start.x,g.city.surface(start.x,start.z)+.014,start.z)
  p.root.rotation.y=g.person.yaw
  walk.prepare(p,g);p.mixer.update(1/60);walk.apply(g.city)
  const f=neutral()
  f.tap.add('enter');g.tick(f);f.tap.clear()
  assert(g.move?.enter)
  assert.equal(g.doorSide,side)
  let steps=0,changes=0,last=walk.step.phase
  while(g.move){
   if(draw()){
    const local=hero.root.worldToLocal(p.root.position.clone())
    assert(Math.abs(local.x)>CARS[1].w*.5+.18||Math.abs(local.z)>CARS[1].l*.5+.17)
    if(last!==walk.step.phase)changes++
    last=walk.step.phase
    steps++
   }
   g.tick(f)
  }
  move.restore()
  assert(steps>12&&changes>=steps-2)
  assert(!g.walking)
 }
})

test('the six hand targets sit within finger width of the packed door surfaces',async()=>{
 // Check the target against the actual compressed triangles as well as
 // the skeleton. A joint lies inside a gloved finger, not on its skin.
 const tri=new T.Triangle(),out=new T.Vector3()
 for(let kind=0;kind<3;kind++){
  const car=await readRig(CARS[kind].id)
  for(const side of [-1,1]){
   const panel=car.scene.getObjectByName(side<0?'door_L':'door_R')!
   panel.rotation.y=side*1.0821
   const anchor=doorPull({door:panel,rightDoor:panel,kind} as CarView,side,new T.Vector3())!
   panel.updateWorldMatrix(true,true)
   let gap=Infinity
   panel.traverse(mesh=>{
    if(!(mesh instanceof T.Mesh))return
    const g=mesh.geometry,index=g.index,points=g.getAttribute('position')
    const vertex=(n:number,v:T.Vector3)=>v.fromBufferAttribute(points,index?index.getX(n):n).applyMatrix4(mesh.matrixWorld)
    for(let i=0;i<(index?.count??points.count);i+=3){
     vertex(i,tri.a);vertex(i+1,tri.b);vertex(i+2,tri.c)
     gap=Math.min(gap,tri.closestPointToPoint(anchor,out).distanceTo(anchor))
    }
   })
   if(process.env.BOARDING_STATS)console.log({kind,side,gap})
   assert(gap<.015)
  }
 }
})
