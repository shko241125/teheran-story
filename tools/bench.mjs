/**
 * Comparison of two integrations, not two programming languages.
 * Both run Rapier's Wasm rigid-body solver. One calls its official JS package
 * to configure and sample each wheel, the other keeps the controller and
 * telemetry in our Rust module. Use a flat mesh for a repeatable straight
 * line and braking run. No scene, traffic or rendering is timed here.
 */
import R from '@dimforge/rapier3d-compat'
import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
import {cpus} from 'node:os'
const n=81,h=1/60,mass=1570,radius=.325,rest=.205,loaded=rest-9.81/(40*4)
const repeats=100,ticks=540
const drive=(t)=>t<82?[0,0]:t<341?[1,0]:t<394?[.13,0]:[0,1]
const commands=Array.from({length:ticks},(_,i)=>drive(i))
const gasFlat=new Float32Array(32)
const bytes=await readFile('public/drive.wasm')
const {instance}=await WebAssembly.instantiate(bytes)
const api=instance.exports
const flat=api.reserve(n*n)
new Float32Array(api.memory.buffer,flat,n*n).fill(0)
api.ground(n,n,-1200,-1200,30)
let snap
function rustInit(){
 const p=api.place(0,0,0,0,0,0,0,0)
 snap=new Float32Array(api.memory.buffer,p,32)
}
function rustTick(g,b){
 const ptr=api.drive(g,0,b,0,1,0,0)
 if(snap.buffer!==api.memory.buffer)snap=new Float32Array(api.memory.buffer,ptr,32)
 return snap
}

await R.init()
const world=new R.World({x:0,y:-9.81,z:0})
world.timestep=h
world.integrationParameters.maxCcdSubsteps=2
const verts=[],tri=[]
for(let j=0;j<n;j++)for(let i=0;i<n;i++){
 const k=j*n+i
 verts.push(i*30-1200,0,j*30-1200)
 if(i+1<n&&j+1<n)tri.push(k,k+n,k+1,k+1,k+n,k+n+1)
}
world.createCollider(R.ColliderDesc.trimesh(new Float32Array(verts),new Uint32Array(tri)).setFriction(.65))
let body,car,pedal,load
function jsInit(){
 if(car){world.removeVehicleController(car);world.removeRigidBody(body)}
 body=world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(0,.54,0).setLinearDamping(.006).setAngularDamping(.55).setCcdEnabled(true).setCanSleep(false))
 world.createCollider(R.ColliderDesc.roundCuboid(.885-.118,.54-.206,2.04-.135,.095).setMass(mass).setFriction(.24).setRestitution(.1),body)
 car=world.createVehicleController(body)
 car.indexUpAxis=1;car.setIndexForwardAxis=2
 let i=0
 for(const z of [-1.22,1.34])for(const x of [-.753,.753]){
  car.addWheel({x,y:radius+loaded-.54,z},{x:0,y:-1,z:0},{x:1,y:0,z:0},rest,radius)
  car.setWheelMaxSuspensionTravel(i,.17)
  car.setWheelSuspensionStiffness(i,40)
  car.setWheelSuspensionCompression(i,4.9)
  car.setWheelSuspensionRelaxation(i,5.8)
  car.setWheelMaxSuspensionForce(i,mass*8.7)
  i++
 }
 pedal=0;load=0
}
function jsTick(g,b){
 const q=body.rotation(),v=body.linvel()
 const fwd=-(2*(q.x*q.z+q.w*q.y)*v.x+2*(q.y*q.z-q.w*q.x)*v.y+(1-2*(q.x*q.x+q.y*q.y))*v.z)
 const abs=Math.abs(fwd)
 if(b>.02){g=0;pedal=0}
 pedal+=(g-pedal)*(Math.abs(g)<Math.abs(pedal)?.36:.145)
 const force=pedal*4.9*Math.max(-.22,1-Math.pow(Math.max(0,fwd/40),2))
 const idle=g<.02&&b<.02
 const drag=b*9.4+(idle?.56+abs*.019:0)+(idle&&abs<.62?4:0)
 const eng=pedal>.018&&!idle?mass*force*.25:0
 for(let i=0;i<4;i++){
  const rear=i>=2
  car.setWheelSteering(i,0)
  car.setWheelEngineForce(i,eng)
  car.setWheelBrake(i,mass*h*drag*(rear?.19:.31))
  car.setWheelFrictionSlip(i,rear?1.28:1.19)
  car.setWheelSideFrictionStiffness(i,rear?1.1:1.04)
 }
 const ang=body.angvel()
 if(abs>2)ang.y*=1-.013*Math.min(1,abs/11)
 body.setAngvel(ang,true)
 car.updateVehicle(h,R.QueryFilterFlags.EXCLUDE_DYNAMIC)
 world.step()
 const w=body.linvel(),s=body.translation(),r=body.rotation(),a=body.angvel()
 if((b>.18||idle)&&w.x*w.x+w.y*w.y+w.z*w.z<.19&&abs<.45){w.x=0;w.z=0;body.setLinvel(w,false);a.y=0;body.setAngvel(a,false)}
 load+=(Math.abs(pedal)-load)*.11
 const out=gasFlat
 out[0]=s.x;out[1]=s.y-.54;out[2]=s.z
 out[3]=r.x;out[4]=r.y;out[5]=r.z;out[6]=r.w
 out[7]=Math.atan2(2*(r.x*r.z+r.w*r.y),1-2*(r.x*r.x+r.y*r.y))
 out[8]=w.x;out[9]=w.y;out[10]=w.z;out[11]=-w.z;out[12]=w.x;out[13]=0
 out[14]=Math.hypot(w.x-v.x,w.z-v.z);out[15]=load
 out[24]=0
 for(let i=0;i<4;i++){
  out[16+i]=-car.wheelRotation(i)
  if(car.wheelIsInContact(i)){out[24]++;out[20+i]=loaded-car.wheelSuspensionLength(i)}
 }
 out[25]=car.wheelSteering(0);out[26]=car.wheelSteering(1)
 out[27]=b;out[28]=1;out[29]=a.y;out[30]=1-2*(r.x*r.x+r.z*r.z);out[31]=h
 return out
}
function run(init,tick){
 init()
 let at60=0,sum=0,out
 const t0=performance.now()
 for(let i=0;i<ticks;i++){
  const [g,b]=commands[i]
  out=tick(g,b)
  if(out[11]>60/3.6&&!at60)at60=i-81
  sum+=out[2]+out[16]+out[11]+out[24]
 }
 const dt=(performance.now()-t0)*1000/ticks
 return {us:dt,at60,metres:-out[2],speed:out[11],wheels:out[24],sum}
}
const list=[{fn:rustTick,init:rustInit,name:'Rust/Wasm',times:[]},{fn:jsTick,init:jsInit,name:'JS bindings',times:[]}]
for(let i=0;i<repeats+12;i++){
 for(const k of (i%2?[0,1]:[1,0])){
  const info=list[k]
  const v=run(info.init,info.fn)
  if(i===0)console.log(info.name,'first test',v)
  if(i>=12)info.times.push(v.us)
  info.last=v
 }
}
const results={cpu:cpus()[0].model,runtime:process.version,rapierJS:R.version(),rapierRust:'0.36.1',ticks,repeats,warmup:12,perStepMicroseconds:{}}
for(const item of list){
 item.times.sort((a,b)=>a-b)
 const at=p=>Math.round(item.times[Math.floor(repeats*p)]*100)/100
 const {metres,at60,wheels}=item.last
 results.perStepMicroseconds[item.name]={p10:at(.1),median:at(.5),p95:at(.95),metres,at60,wheels}
 assert.equal(wheels,4)
}
console.log(results)
assert.ok(Math.abs(list[0].last.metres-list[1].last.metres)<1)
assert.ok(Math.abs(list[0].last.at60-list[1].last.at60)<3)
if(process.env.QA_DIR)await writeFile(process.env.QA_DIR+'/bench.json',JSON.stringify(results,null,2))
world.free()
