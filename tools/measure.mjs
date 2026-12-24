import {readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const bytes=await readFile('public/drive.wasm')
const {instance}=await WebAssembly.instantiate(bytes)
const api=instance.exports
const n=81
const flat=api.reserve(n*n)
new Float32Array(api.memory.buffer,flat,n*n).fill(0)
api.ground(n,n,-1200,-1200,30)
const state=p=>new Float32Array(api.memory.buffer,p,32)
const drive=(g,s,b=0,h=0)=>state(api.drive(g,s,b,h,1,0,0))
const place=(k,yaw=0,v=0,x=0,z=0)=>state(api.place(k,x,0,z,yaw,0,0,v))
const round=n=>Math.round(n*100)/100
for(let k=0;k<3;k++){
 let f=place(k)
 for(let i=0;i<120;i++)f=drive(0,0)
 console.log('rest',k,[...f].map(round).join(' '))
 let t60=0,t90=0
 for(let i=1;i<=60*18;i++){
  f=drive(1,0)
  if(!t60 && f[11]*3.6>=60)t60=i/60
  if(!t90 && f[11]*3.6>=90)t90=i/60
  if(i%180===0 && k==0)console.log('speed',i/60,[...f].slice(0,16).map(round).join(' '))
 }
 console.log('car',k,'t60 t90 vmax18 drift',[t60,t90,f[11]*3.6,f[0]].map(round))
 f=place(k,Math.PI/2,60/3.6)
 let t=0
 while(t<360 && f[11]>.1){f=drive(0,0,1);t++}
 console.log('braking from 60',round(t/60),round(-f[0]),round(f[11]),round(f[1]))
 f=place(k,0,5)
 let pts=[]
 for(let i=0;i<500;i++){
  f=drive(f[11]<5.0?.34:0,1)
  pts.push(f[0])
 }
 console.log('turn diameter at 18',round(Math.max(...pts)-Math.min(...pts)),[...f].slice(0,16).map(round).join(' '))
 f=place(k,0,26)
 for(let i=0;i<500;i++)f=drive(.8,Math.sin(i/70))
 console.log('slalom',round(f[11]*3.6),round(f[24]),round(f[30]))
 assert.ok([...f].every(Number.isFinite))
}
const ptr=api.reserve(6);new Float32Array(api.memory.buffer,ptr,6).set([-30,-55,30,-55,-1,3])
api.scenery()
let f=place(0,0,34),hit=0,minZ=0
for(let i=0;i<240;i++){
 f=drive(i<105?1:0,0);hit=Math.max(hit,f[14]);minZ=Math.min(minZ,f[2])
}
console.log('wall',round(minZ),round(hit),[...f].map(round).join(' '))

