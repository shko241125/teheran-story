import {test} from 'node:test'
import assert from 'node:assert/strict'
import {freshGame} from '../tools/driver'
import {convoyDriver,attempt} from '../tools/convoy'
import {neutral} from '../src/controls'
import {copyState,defaults,type Progress} from '../src/state'
import {dist} from '../src/math'
import {readConvoy,tolerance} from '../src/escort'
import {garage,summary} from '../src/ui/panels'

const atLink:Partial<Progress>={stage:7,choice:'reply',routeWin:'reply',rejoin:{index:1,lane:3}}
test('a save restores both cars, time outside radio range and garage access rules',async()=>{
 const g=await freshGame(atLink)
 assert(g.escort.linked)
 assert.equal(g.escort.x,-169)
 for(let i=0;i<250;i++)g.tick(convoyDriver(g,'careful'))
 g.escort.separation=1.12
 g.save()
 const p=await freshGame(copyState(JSON.parse(JSON.stringify(g.state))))
 assert.equal(dist(p.escort,g.escort),0)
 assert.equal(p.escort.separation,1.12)
 assert.ok(dist(p.car,g.car)<.001)
 assert(!p.change(1))
 assert(p.garageLocked&&garage(p).includes('동행'))
 assert(summary(p).includes('07호 동행 재시작'))
 p.mode(false)
 assert(!p.escort.visible&&p.change(1))
 p.save()
 const back=await freshGame(copyState(p.state))
 assert(!back.escort.linked)
 back.mode(true)
 assert(back.escort.linked&&back.garageLocked)
 assert.equal(back.escort.x,-169);assert.equal(back.car.x,-188)
 assert.equal(back.state.kind,1)
 assert.equal(back.escort.separation,0)
})
test('a link survives partial separation, expires after the grace period, and is retryable until repair',async()=>{
 const g=await freshGame(atLink),v=g.escort
 const p={...g.spawnAt(-76,3),separation:0}
 v.begin(g,p,0)
 const dt=1/60
 for(let i=0;i<90;i++)v.step(g,dt)
 assert(v.linked&&v.separation>1.4)
 v.x=-166
 for(let i=0;i<60;i++)v.step(g,dt)
 assert(v.linked&&!v.separation)
 v.begin(g,p,0,tolerance-.03)
 v.step(g,dt);assert(v.linked)
 v.step(g,dt);assert.equal(v.status,'lost')
 g.save();assert(!g.state.convoy)
 const r=await freshGame(copyState(g.state))
 assert(!r.escort.linked&&r.state.rejoin)
 r.reset()
 assert(r.escort.linked)
 r.setStage(8)
 assert(!r.state.badges.includes('pair'))
 assert(!r.state.rejoin)
 r.reset();assert(!r.escort.linked)
})
test('save data cannot select a convoy in another chapter or equip a locked livery',async()=>{
 const g=await freshGame(atLink)
 const van=g.escort.snapshot()!
 assert(readConvoy(van))
 const settings={...defaults().settings,crewVan:true}
 const state={...defaults(),...atLink,convoy:van,settings}
 assert(!copyState(state).settings.crewVan)
 assert(copyState({...state,badges:['pair']}).settings.crewVan)
 for(const bad of [{stage:6},{stage:8},{routeWin:'speed'},{mode:'roam'}])assert(!copyState({...state,...bad}).convoy)
 for(const obj of [{index:4,lane:2},{index:0,lane:0},{index:0,lane:3.6},{index:null,lane:3}]){
  assert(!copyState({...state,rejoin:obj}).rejoin)
 }
 for(const bad of [{yaw:0},{x:-620},{x:80},{z:8},{separation:6},{separation:NaN}])assert(!readConvoy({...van,...bad}))
 const overlap=await freshGame(copyState({...state,car:{...van}}))
 assert(!overlap.escort.visible)
 const r=await freshGame(atLink)
 r.state.stage=7
 r.setStage(8);r.tick(neutral())
 assert(!r.state.badges.includes('pair'))
})
test('a returning civilian waits for the player van, then both service vehicles can finish without contact',async()=>{
 const outcome=await attempt(2,3,'careful')
 assert.equal(outcome.result,'pair')
 assert.equal(outcome.impacts+outcome.overlap+outcome.contacts,0)
})
