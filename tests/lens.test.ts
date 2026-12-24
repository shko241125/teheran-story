import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {bearing,composition,lookouts,lensPose,scaleFor,cameraPosition,startingPose} from '../src/lens'
import {city,freshGame} from '../tools/driver'
import {neutral} from '../src/controls'
import {chips} from '../src/content'
import {dist} from '../src/math'
import {copyState} from '../src/state'

const ratios=[3.8,13.54,5.55]
const framed=(i:number)=>({...bearing(cameraPosition(city,i),lookouts[i]),zoom:ratios[i]})
const open=()=>{const f=neutral();f.tap.add('use');return f}
test('photo guides coincide with the actual projection, including portrait and zoom',()=>{
 for(const [i,v] of lookouts.entries()){
  const cam=cameraPosition(city,i),aligned=framed(i)
  for(const aspect of [9/21,3/4,1,16/9,21/9]){
   for(const pose of [startingPose(cam,v),aligned,{...aligned,yaw:aligned.yaw+.025,pitch:aligned.pitch-.012}]){
    const t=new T.PerspectiveCamera(2*Math.atan(scaleFor(pose.zoom))*180/Math.PI,aspect,.91,1e5)
    t.position.set(cam.x,cam.y,cam.z)
    t.lookAt(cam.x+Math.cos(pose.yaw),cam.y+Math.tan(pose.pitch),cam.z+Math.sin(pose.yaw))
    t.updateMatrixWorld()
    const target=new T.Vector3(...v.focus).project(t)
    const sight=composition(cam,v,pose,aspect)
    assert.ok(Math.abs(sight.x-.5*target.x)<1e-9&&Math.abs(sight.y+.5*target.y)<1e-9)
   }
   const score=(extra={})=>composition(cam,v,{...aligned,...extra},aspect)
   assert.ok(score().ready)
   assert.equal(score({zoom:1}).guide,'조금 더 확대하세요')
   assert.equal(score({zoom:24}).guide,'조금 더 축소하세요')
   assert.equal(score({yaw:aligned.yaw+Math.PI}).visible,false)
   assert.ok(!composition(cam,v,startingPose(cam,v),aspect).ready)
   assert.ok(score({yaw:aligned.yaw+Math.PI*2}).ready)
  }
 }
})
test('all three terminals have solid street furniture, a walkable approach and a route from the curb',async()=>{
 const g=await freshGame({mode:'roam'})
 g.sideJob('survey')
 for(const [i,v] of lookouts.entries()){
  const nearest=city.places.filter(p=>p.kind==='kiosk'&&dist(v.terminal,p)<1.4)
  assert.equal(nearest.length,1)
  assert.equal(city.blocked(v.terminal.x,v.terminal.z),false)
  const spawn=g.spawnAt(v.terminal.x+2.5,3)
  g.teleport(spawn);g.walking=false
  assert.equal(g.nextLookout,i)
  assert.equal(g.canSurvey,false)
  assert.match(g.target!.name,/하차/)
  g.walking=true
  Object.assign(g.person,{x:spawn.x,z:spawn.z-1.9})
  g.updateRoute(true)
  assert.equal(g.target!.name,v.terminal.name)
  assert.ok(g.route.length>1)
  const [x,z]=g.route.at(-1)!
  assert.ok(dist({x,z},v.terminal)<1.8)
 }
})
test('reverse itinerary can be saved mid-job and resumed without duplicating photos or unpausing traffic',async()=>{
 let g=await freshGame({mode:'roam'})
 g.sideJob('survey')
 for(const [n,i] of [2,1,0].entries()){
  const t=lookouts[i].terminal
  const aim=framed(i)
  g.teleport(g.spawnAt(t.x+2.5,3))
  g.walking=true
  Object.assign(g.person,{x:t.x,z:t.z,yaw:0})
  g.updateRoute(true)
  assert.ok(g.canSurvey)
  assert.ok(!g.recordPhoto(i,aim,16/9))
  g.tick(open())
  assert.equal(g.viewfinder,i)
  const time=g.time,bus=g.traffic.all[0].x
  for(let j=0;j<12;j++)g.tick(open())
  assert.deepEqual([g.time,g.traffic.all[0].x],[time,bus])
  assert.ok(!g.recordPhoto((i+1)%3,aim,16/9))
  assert.ok(!g.recordPhoto(i,aim,0))
  assert.ok(!g.recordPhoto(i,{...aim,zoom:1.02},1))
  assert.ok(!g.recordPhoto(i,{...aim,pitch:NaN},1))
  assert.ok(g.recordPhoto(i,aim,i%2?9/16:21/9))
  assert.ok(!g.recordPhoto(i,aim,1))
  assert.equal(g.photoCount,n+1)
  assert.equal(g.viewfinder,-1)
  assert.equal(g.radio.includes('세 장을 시간'),n===2)
  assert.equal(g.state.activity,n===2?undefined:'survey')
  const save=copyState(JSON.parse(JSON.stringify(g.state)))
  assert.deepEqual(Object.keys(save.photos[i]!),['yaw','pitch','zoom'])
  g=await freshGame(save)
  assert.equal(g.photoCount,n+1)
  assert.equal(g.walking,true)
  assert.equal(g.challenge,n===2?'':'survey')
  assert.equal(g.state.badges.includes('skyline'),n===2)
 }
 assert.equal(g.nextLookout,-1)
 g.sideJob('survey')
 assert.equal(g.challenge,'')
 assert.equal(g.state.badges.filter(a=>a==='skyline').length,1)
})
test('collecting the seventh hidden chip on a photo walk preserves the open photo job',async()=>{
 const g=await freshGame({mode:'roam',collected:[0,1,2,3,4,5]})
 g.sideJob('survey')
 g.walking=true
 Object.assign(g.person,{x:chips[6].x,z:chips[6].z})
 g.tick(open())
 assert.equal(g.state.collected.length,7)
 assert.equal(g.challenge,'survey')
 assert.equal(g.state.activity,'survey')
})
test('old saves and invalid frame poses cannot inject a resource or index into the photo album',()=>{
 assert.deepEqual(copyState({version:1}).photos,[null,null,null])
 const bad={yaw:0,pitch:0,zoom:1}
 for(const f of [{...bad,yaw:NaN},{...bad,pitch:1},{...bad,zoom:25},{...bad,zoom:'3'},{},null])assert.equal(lensPose(f),null)
 const p=copyState({version:1,photos:[null,{...bad,url:'<script>'},-1,bad]})
 assert.deepEqual(p.photos,[null,bad,null])
})


test('all six vehicle views, the reward livery and saved rooftop frames use independent controls',async()=>{
 const {Menu}=await import('../src/ui/menu')
 const {collection}=await import('../src/ui/panels')
 const g=await freshGame({mode:'roam'})
 g.state.photos=[framed(0),framed(1),framed(2)]
 const menu=Object.assign(Object.create(Menu.prototype),{g,root:{innerHTML:''},page:'inspect'})
 for(let k=0;k<3;k++){
  menu.stage=k
  menu.act('gallery')
  for(const [j,angle] of ['front','side','door','rim','cab','hands'].entries()){
   assert.ok(menu.root.innerHTML.includes('data-act="angle-'+j+'"'))
   menu.act('angle-'+j)
   assert.ok(menu.galleryOpen&&menu.root.innerHTML.includes('-'+angle+'.webp'))
   assert.ok(!menu.camera)
  }
 }
 g.state.settings.crewVan=true
 menu.stage=2
 menu.act('gallery')
 for(const [j,angle] of ['front','side','back','roof','door','cab'].entries()){
  menu.act('angle-'+j)
  assert.ok(menu.galleryOpen&&menu.root.innerHTML.includes('/garage/crew-'+angle+'.webp'))
  assert.ok(!menu.camera)
 }
 for(let j=0;j<3;j++)assert.ok(collection(g).includes('data-act="photo-'+j+'"'))
})


test('all fourteen optional views point at their subjects independently of the three mission records',async()=>{
 const {azimuth,vistas,vistaPose,maxZoom}=await import('../src/lens')
 const {collection}=await import('../src/ui/panels')
 const g=await freshGame({mode:'roam'})
 g.state.photos=[framed(0),framed(1),null]
 assert.ok(!collection(g).includes('vista-'))
 g.state.photos[2]=framed(2)
 const original=JSON.stringify(g.state.photos)
 assert.equal(vistas.flat().length,14)
 for(const [i,group] of vistas.entries()){
  assert.ok(collection(g).includes('data-act="vista-'+i+'"'))
  const eye=cameraPosition(city,i)
  for(const v of group){
   const a=vistaPose(eye,v)
   assert.ok(a.zoom<=maxZoom&&a.zoom>=1)
   assert.ok(a.pitch> -1.042&&a.pitch<.524)
   assert.ok(azimuth(a.yaw)>=0&&azimuth(a.yaw)<360)
   const ctr=composition(eye,{...lookouts[i],focus:v.focus},a,9/20)
   assert.ok(ctr.centred&&Math.abs(ctr.angle)<1e-9)
  }
 }
 assert.equal(azimuth(Math.atan2(-.93367,.35813)),0)
 assert.equal(azimuth(Math.atan2(.35813,.93367)),90)
 assert.equal(JSON.stringify(g.state.photos),original)
})
