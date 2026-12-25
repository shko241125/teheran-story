import * as T from 'three'
import {type City,type Building,polygonCenter,rect} from '../city'
import {type XZ,clamp,extent,len,rng} from '../math'
import {Draw,Pool,Layers,lambert,frame,type V4,tileCenter,tileKey} from './mesh'
import {financeOutline,financeTrim,tradeSteps,tradeTrim} from './landmarks'
import {steelFront,steelTower} from './steel'
import {centerfield,centerfieldCanopy,isCenterfield} from './centerfield'
import facadeSource from './facade.glsl?raw'
const cladding=[0xb8c4c7,0xc6c1b3,0xb9ac99,0x8e999e,0xd7d5c9,0xaaa9a9,0xd2cabe,0x83888f,0xe2e1db,0x8e8684]
const glass=[0x5496ae,0x7497ad,0x729696,0x77acb2,0x367a8d,0x536e84,0x97afb5,0x607c92,0x557685,0x90afbb]
const brick=[0xa25e46,0x935642,0x815246,0xb68469,0x8b6653]
const special:Record<string,[number,number]>={
 '74056379':[1,0x5798b4], '74056390':[2,0x9f9385], '837196098':[8,0x729fa5],'74056387':[8,0x699bae],
 '117823787':[3,0x53768d],'466291216':[9,0x89a0ab], '840263996':[9,0x93adb9],
 '836753661':[9,0x9bbdc8], '836753662':[9,0x9bbdc8],'85032873':[8,0x347c9b],
 '1078788202':[3,0x588796],'85032870':[3,0x869995], '562011101':[2,0xb9bbb8],
 '74013224':[6,0xb2a489], '74056384':[3,0x6897a4]
}
function reflection(){
 // A compact, original panorama of neighbouring office blocks used in
 // windows. Reflections shift with view angle and mullion orientation.
 const canvas=document.createElement('canvas')
 canvas.width=2048;canvas.height=768
 const ctx=canvas.getContext('2d')!
 const r=rng(824)
 const sky=ctx.createLinearGradient(0,0,0,650)
 sky.addColorStop(0,'#478fdc');sky.addColorStop(.52,'#96c9ef');sky.addColorStop(.79,'#e5edf3');sky.addColorStop(1,'#839198')
 ctx.fillStyle=sky;ctx.fillRect(0,0,2048,768)
 for(let row=0;row<2;row++){
  for(let x=-20;x<2048;){
   const width=36+r()*99,y=122+182*r()+row*148
   ctx.fillStyle=['#7a949e','#657f8b','#405f71','#7893a0','#658291','#90a9b2'][Math.floor(6*r())]
   ctx.fillRect(x,y,width,768)
   for(let j=y+2;j<705;j+=7){
    ctx.fillStyle=r()>.53?'#36505da8':'#dfeae268';ctx.fillRect(x+1,j,width-1,4)
   }
   for(let i=x;i<x+width;i+=5){
    ctx.fillStyle=r()>.72?'#b4cecd85':'#41556065';ctx.fillRect(i,y,1.6,678-y)
   }
   ctx.fillStyle='#10233070';ctx.fillRect(x,y,width*.26,768)
   x+=width+4+r()*38
  }
 }
 const base=ctx.createLinearGradient(0,512,0,768)
 base.addColorStop(0,'#40556500');base.addColorStop(.45,'#273841ee');base.addColorStop(1,'#8d9496')
 ctx.fillStyle=base;ctx.fillRect(0,512,2048,260)
 const tex=new T.CanvasTexture(canvas)
 tex.colorSpace=T.SRGBColorSpace;tex.wrapS=T.RepeatWrapping;return tex
}
export function glassMaterial(lit:{value:number}){
 const m=lambert()
 const panorama=reflection()
 m.onBeforeCompile=shader=>{
  shader.uniforms.frontage={value:panorama};shader.uniforms.unlitEnd=lit
  shader.vertexShader=`
   attribute vec4 detail;
   varying vec2 windowGrid;
   varying vec3 vCityPosition;
   varying vec3 vCityNormal;
   varying vec4 vPanel;\n`+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   vCityPosition=position;vCityNormal=normal;
   vPanel=detail;windowGrid=uv;
  `)
  shader.fragmentShader=facadeSource+'\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   windowMaterial(diffuseColor.rgb,totalEmissiveRadiance);
  `).replace('#include <fog_fragment>',`
   #ifdef USE_FOG
   float range=length(cameraPosition-vCityPosition);
   float veil=.50*(1.-exp(-.0000036*range*range));
   gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,veil);
   #endif
  `)
 }
 return m
}
export interface Front {
 x:number;z:number;y:number;angle:number;w:number;h:number;id:number;c:number;tall:boolean;kind:number
}
function deck(d:Draw,poly:XZ[],base:number,top:number,color:number,kind:number,count:number,panels:number,seed:number){
 if(top<=base)return
 const opt:V4=[kind,count,seed,base]
 for(let i=0;i<poly.length;i++){
  const p=poly[i],q=poly[(i+1)%poly.length]
  const width=len(p,q)
  if(width<.045)continue
  const n=Math.max(1,Math.round(width/panels))
  d.wall(q,p,base,top,color,[0,0,n,count],opt)
 }
}
function scaled(poly:XZ[],x:number,z:number,s:number):XZ[]{return poly.map(([a,b])=>[x+(a-x)*s,z+(b-z)*s])}
function boxOutline(x:number,z:number,w:number,d:number,theta=0){return rect(x,z,-Math.sin(theta),Math.cos(theta),w,d)}
function roundEnvelope(poly:XZ[],r:number,n=5):XZ[]{
 const out:XZ[]=[]
 for(let i=0;i<poly.length;i++){
  const x=poly[i][0],z=poly[i][1]
  const side=(offset:number):XZ=>{
   const p=poly[(i+offset+poly.length)%poly.length]
   const scale=Math.min(.41,r/Math.max(.01,len(p,poly[i])))
   return [(p[0]-x)*scale,(p[1]-z)*scale]
  }
  const a=side(-1),b=side(1)
  for(let j=0;j<=n;j++){
   const t=j/n,s=1-t
   out.push([x+a[0]*s*s+b[0]*t*t,z+a[1]*s*s+b[1]*t*t])
  }
 }
 return out
}
function envelopeBand(draw:Draw,poly:XZ[],y:number,h:number,w:number,col:number){
 for(let i=0;i<poly.length;i++){
  const a=poly[i],b=poly[(i+1)%poly.length],u=(a[0]+b[0])*.5,v=(a[1]+b[1])*.5
  const ang=Math.atan2(a[1]-b[1],a[0]-b[0])
  const f=frame(u,y,v,ang)
  f.box(draw,0,0,w*.24,len(a,b)+w*.08,h,w,col,undefined,true)
 }
}
function tallEntry(d:Draw,q:Draw,o:Draw,x:number,z:number,y:number,a:number,w:number,high:number,modern=false){
 const t=frame(x,y,z,a)
 const c=modern?0x907564:0xb1bcc1
 const s=modern?0x604936:0x34434c
 const n=Math.ceil(w/4.1)
 t.box(d,0,high,.72,w,.7,1.35,c)
 t.box(d,0,high-.27,1.36,w-.23,.11,.043,0x363937)
 t.box(d,0,5.6,1.65,w*.73,.35,3.87,s)
 t.box(o,0,5.89,2.22,w*.76,.36,4.54,0x48626e)
 t.box(d,0,5.78,4.48,w*.76,.21,.18,c)
 for(let k=0;k<=n;k++){
  const u=w*(k/n-.5)
  t.box(d,u,high*.5-.65,.36,.29,high+1.33,.61,c)
  if(k<n)t.box(q,u+w/n*.5,high*.5-.65,.24,.081,high+1.33,.16,0xc8cdcd)
  t.box(q,u*.735,5.73,2.54,.086,.19,3.89,c)
 }
 for(const v of [1.77,3.92,6.65,8.9]){
  if(v>high-.5)continue
  t.box(q,0,v,.31,w,.11,.13,s)
 }
 for(const side of [-1,1]){
  t.box(d,side*2.43,1.51,.64,.218,3.97,.24,c)
  t.box(q,side*1.33,1.42,.56,.082,2.98,.19,c)
  t.box(q,side*.122,1.19,.78,.061,1.14,.144,c)
 }
 t.box(q,0,3.02,.66,5.02,.15,.26,c)
}
export class Architecture {
 private readonly crowns=new Pool(220)
 readonly fronts:Front[]=[]
 private foreground=new Pool(144)
 private detail=new Pool(112)
 private sky=new Pool(220,true)
 private blocks=new Pool(160,true)
 constructor(private city:City,layers:Layers,lit:{value:number}){
  const groups=new Map<number,Building[]>()
  for(const b of city.data.buildings){
   const [x,z]=polygonCenter(b.xy)
   const k=tileKey(x,z,160)
   if(!groups.has(k))groups.set(k,[])
   groups.get(k)!.push(b)
  }
  const windows=glassMaterial(lit),stone=lambert()
  for(const [k,buildings] of groups){
   for(const b of buildings)this.build(b)
   // Flush each completed tile independently to cap scratch buffer use.
   const block=this.blocks.bins.get(k)
   if(block?.p.length)layers.add(block.mesh(windows,false),...tileCenter(k),438,145)
   this.blocks.bins.delete(k)
  }
  this.sky.finish(layers,windows,950,false)
  this.crowns.finish(layers,stone,950,false)
  this.foreground.finish(layers,stone,283,true)
  this.detail.finish(layers,stone,128,true)
 }
 private build(b:Building){
  let poly=b.xy
  const [x,z]=polygonCenter(poly)
  const id=+b.id,random=rng(id),pick=(arr:number[])=>arr[~~(random()*arr.length)]
  const distance=extent(x,z),detailed=distance<380
  const ground=poly.map(([a,v])=>this.city.height(a,v))
  const steel=steelTower(b)
  const low=Math.min(...ground)-.54,base=this.city.height(x,z)
  const h=steel?.height??b.h,levels=steel?.levels??b.l,top=base+h
  const isHigh=h>53
  const d=(isHigh?this.sky:this.blocks).at(x,z)
  let family=isHigh?pick([1,1,1,2,2,3,3,6]):levels>=7?pick([1,2,3,4,6,6]):pick([2,4,4,5,6])
  if(b.k==='apartments')family=4
  let color=pick(family===1||family===3?glass:family===5?brick:cladding)
  if(special[b.id])[family,color]=special[b.id]
  const pitch=family===8||family===9?1.52:family===1||family===3?1.36+.67*random():family===4||family===5?2.9+1.6*random():1.95+.84*random()
  const seed=Math.floor(random()*427)
  const proud=family===8||family===9
  const lobby=proud?base+Math.min(11.36,h*.40):levels>1?Math.min(top-1,Math.max(base+(isHigh?5.6:3.8),Math.max(...ground)+1.8)):top
  const tower=!!special[b.id]
  const curb=0x8b8c8a
  const beams=family===8?0x829caa:family===9?0xc3bda8:pick([0xd8d7ce,0xbfc4c6,0x9ca9ae,0x6b7b86,0xc7c6bf])
  deck(d,poly,low,lobby,family===5?0x8d776a:0x8395a0,7,1,1.96,seed)
  if(b.id==='74056379'){
   // Stepped, asymmetrically set-back trade tower.
   let y=lobby
   for(const step of tradeSteps){
    deck(d,step.outline,y,base+step.top,color,family,step.levels,1.4,seed)
    d.roof(step.outline,base+step.top,curb)
    y=base+step.top
   }
   tradeTrim(this.crowns.at(x,z),base)
   d.roof(poly,lobby,0xb5bdc4)
   return
  }else if(b.id==='74056390'){
   deck(d,poly,lobby,base+17,color,2,3,2.18,seed)
   d.roof(poly,base+17,curb)
   poly=boxOutline(1223,-100,73.4,34.3,-.035)
   deck(d,poly,base+17,top,color,6,28,2.95,seed)
  }else if(b.id==='117823787'){
   const tower=financeOutline
   deck(d,poly,lobby,base+18,0x7e8894,2,3,2.05,seed)
   d.roof(poly,base+18,curb);poly=tower
   deck(d,poly,base+18,top-7,color,3,40,1.74,seed)
   deck(d,poly,top-7,top,0x8d9cab,1,2,1.2,seed)
   // GFC corner cores and the ribs along the broad faces.
   financeTrim(this.crowns.at(x,z),base,h)
  }else if(b.id==='837196098'){
   // A softly curved glass skin wraps the clipped north-east corner.
   const out=roundEnvelope([[1266.9,-154.5],[1296.7,-155.8],[1306.8,-148.5],[1309.6,-98.7],[1287.4,-98.1],[1269.1,-107.26]],4.23,6)
   const mid=this.foreground.at(x,z)
   deck(d,out,lobby,top-3.71,color,8,35,1.455,seed)
   deck(d,out,top-3.71,top,0x668b94,9,1,1.32,seed)
   for(const level of [lobby,base+98,top-4]){
    envelopeBand(mid,out,level,.32,.43,0xbec6c8)
    envelopeBand(mid,out,level+.75,.156,.42,0xa8b8bb)
   }
   for(const i of [2,10,14,21,27,33]){
    const [u,v]=out[i]
    mid.pole(u,base+10,v,h-10,.17,.17,0xb7cace,7)
   }
   tallEntry(mid,this.detail.at(x,z),mid,1297.6,-98.42,base,-.033,18.5,11.27)
   tallEntry(mid,this.detail.at(x,z),mid,1308.31,-124.1,base,-1.628,34.85,11.17)
   poly=out
  }else if(b.id==='85032873'){
   const mid=this.foreground.at(x,z)
   const out=roundEnvelope(poly,1.78,2)
   deck(d,out,lobby,top-5.15,color,8,28,1.31,seed)
   deck(d,out,top-5.15,top,0x78adc5,9,2,1.32,seed)
   for(let j=0;j<=28;j+=2){
    const y=lobby+(top-5.15-lobby)*j/28
    // Thin aluminium belts follow the real wedge instead of a cylinder.
    for(let i=0;i<14;i++){
     const a=poly[i],b=poly[i+1],w=len(a,b)
     const s=frame((a[0]+b[0])*.5,y,(a[1]+b[1])*.5,Math.atan2(a[1]-b[1],a[0]-b[0]))
     s.box(mid,0,.078,.15,w+.2,.135,.315,0xb1c1cc,undefined,true)
    }
   }
   envelopeBand(mid,out,top,.51,.75,0x84acbc)
   tallEntry(mid,this.detail.at(x,z),mid,1355.7,54.75,base,-2.494,12.85,11.18)
   poly=out
  }else if(b.id==='74056387'){
   deck(d,poly,lobby,top,color,8,3,1.56,seed)
   const mid=this.foreground.at(x,z)
   envelopeBand(mid,poly,top,.86,1.74,0xc2ced3)
   tallEntry(mid,this.detail.at(x,z),mid,1346.78,-161.74,base,-1.61,33.61,6.31)
  }else if(steel){
   const other=steel.east
   deck(d,poly,lobby,top,other?0x668fac:0x92acba,other?8:9,levels-2,1.47,seed)
   const mid=this.foreground.at(x,z)
   steelFront(mid,this.detail.at(x,z),base,h,other)
   // White steel framing on groups of office floors.
   for(let i=0;i<poly.length;i++){
    const a=poly[i],b=poly[(i+1)%poly.length],w=len(a,b)
    if(w<20)continue
    const s=frame((a[0]+b[0])*.5,base,(a[1]+b[1])*.5,Math.atan2(a[1]-b[1],a[0]-b[0]))
    const n=Math.ceil(w/7.7)
    for(let j=0;j<=n;j++){
     const u=w*(j/n-.5)
     s.box(mid,u,h*.5+.22,.236,.456,h-.56,.65,0x8a9ca5,undefined,true)
     s.box(mid,u,h*.5+.2,.566,.31,h-.52,.09,0xced0ce,undefined,true)
    }
    for(let k=0;k<levels-1;k+=4){
     const v=lobby-base+(top-lobby)*k/(levels-2)
     s.box(mid,0,v,.17,w,.5,.456,0xb4c2c7,undefined,true)
    }
   }
   if(!other){
    // Suspended lobby bridge between the two wing footprints.
    const atrium=boxOutline(731.46,98.41,7.47,53,.006)
    deck(d,atrium,base+10,base+30.6,0x547f8f,8,4,1.58,seed)
    d.roof(atrium,base+30.6,0x87959c)
    for(let i=0;i<=4;i++)mid.box(731.3,base+10+i*5.15,98.4,7.8,.21,53.8,0xc8caca)
    for(let i=-2;i<=2;i++)mid.box(731.5+i*1.55,base+20.3,71.4,.22,20.6,.31,0xbaaca1)
    tallEntry(mid,this.detail.at(x,z),mid,693,47.94,base,Math.PI-.092,52.21,11.22)
   }else tallEntry(mid,this.detail.at(x,z),mid,759.85,68.59,base,Math.PI-.029,36.15,11.15)
  }else if(isCenterfield(b)){
   const mid=this.foreground.at(x,z),small=this.detail.at(x,z)
   const plan=centerfield(d,b,base,{crown:this.crowns.at(x,z),street:mid,seed})
   const origin=frame(x,base,z,plan.theta)
   // Keep the canopies centred on the mapped faces. The ground falls
   // almost two metres towards the eastern entrance of the west tower.
   for(const side of [0,1]){
    const [u,,v]=origin.pt(side*plan.w/2,0,(1-side)*plan.depth/2)
    const y=this.city.height(u,v),angle=plan.theta-side*Math.PI/2
    tallEntry(mid,small,mid,u,v,y,angle,side?37.96:46.66,lobby-y,true)
    centerfieldCanopy(mid,small,u,y,v,angle)
   }
   return
  }else{
   deck(d,poly,lobby,top,color,family,Math.max(1,levels-1),pitch,seed)
  }
  d.roof(poly,top,0x949c9e)
  if(!detailed||h<5)return
  const near=this.foreground.at(x,z),small=this.detail.at(x,z)
  // Overhang, service enclosure and roof equipment.
  const run=poly.reduce((a,v,k)=>a+len(v,poly[(k+1)%poly.length]),0)
  if(levels>=3){
   const cw=clamp(run*.075,1.55,14.3),ch=isHigh?3.6:2.25
   near.box(x,top+ch*.5,z,cw,ch,cw*.65,curb)
   near.box(x,top+ch,z,cw+.38,.32,cw*.65+.36,beams)
   if(random()<.28)near.pole(x-.7,top+ch,z+.08,4+random()*6,.088,.035,0x656e74)
   if(tower){
    const o=scaled(poly,x,z,.915)
    deck(d,o,top,top+3.8,0x8d9eac,3,1,1.9,seed)
    d.roof(o,top+3.8,curb)
   }
  }
  let frontScore=-Infinity,front:Front|undefined
  const strata=family===6||family===2
  for(let k=0;k<poly.length;k++){
   const a=poly[(k+1)%poly.length],q=poly[k],w=len(a,q)
   if(w<3)continue
   const u=(a[0]+q[0])*.5,v=(a[1]+q[1])*.5,dx=(q[0]-a[0])/w,dz=(q[1]-a[1])/w,ang=Math.atan2(dz,dx)
   const f=frame(u,base,v,ang),l=lobby-base
   if(detailed&&w>5.5){
    f.box(near,0,h+.03,0,w+.12,.48,.39,beams)
    f.box(near,0,l-.14,.16,w,.31,.62,beams)
    if(tower||isHigh){
     f.box(near,0,h-.81,.11,w,.23,.34,beams)
     if((tower||strata)&&family!==8&&!['466291216','840263996'].includes(b.id)){
      const n=Math.ceil(w/(tower?3.1:5.9))
      for(let j=0;j<=n;j++){
       const pos=w*(j/n-.5)
       f.box(near,pos,(l+h)/2,.13,.18+(strata?.28:.02),h-l,.38,beams,undefined,true)
      }
     }
     if(!proud&&levels>=13&&random()<.64){
      const y=l+(h-l)*Math.floor(levels*.49)/(levels-1)
      f.box(near,0,y,.24,w,.55,.57,beams)
     }
    }
    if(!isHigh&&random()<.55)f.box(small,w*.5-.11,h*.5,.11,.103,h+.5,.129,0x919493,undefined,true)
   }
   const c=this.city.closest(u-dz*3,v+dx*3,3)
   if(!c)continue
   const facing=(-(c.x-u)*dz+(c.z-v)*dx)/(Math.hypot(c.x-u,c.z-v)||1)
   const score=facing*18+Math.min(w,24)*.62-c.d*.39-c.road.c*.92
   if(score>frontScore&&w>5.3&&facing>.38){
    frontScore=score
    front={x:u,z:v,angle:ang,y:this.city.height(u,v)+.15,w,h:l+base-this.city.height(u,v),id,c:color,tall:isHigh,kind:family}
   }
  }
  if(!front||proud)return
  this.fronts.push(front)
  const f=frame(front.x,front.y,front.z,front.angle)
  const w=front.w,lh=front.h
  const portico=tower||isHigh
  const awning=Math.min(w*.79,portico?16:7.6)
  const canopy=portico?Math.min(lh-.84,4.62):Math.min(3.05,lh-.5)
  const clr=portico?0x96a5a8:pick([0x395c62,0x4a4f56,0xbd7040,0x84494b,0x3d525d])
  f.box(near,0,canopy,.85,awning,.21,portico?3.15:1.92,clr)
  f.box(small,0,canopy+.11,1,awning+.13,.045,portico?2.95:1.79,0xa6b5b6)
  for(const sign of [-1,1]){
   f.box(small,sign*1.32,1.32,.13,.098,2.64,.22,0xb3bfbb)
   f.box(small,sign*.08,1.11,.17,.06,.66,.074,0xe2ded1)
   if(portico){
    const [px,py,pz]=f.pt(sign*(awning*.5-.55),-1.8,2.22)
    small.pole(px,py,pz,canopy+1.75,.16,.16,0xadb7bc)
   }
  }
  f.box(small,0,2.69,.13,2.82,.125,.21,0xcadedf)
  f.box(small,0,.012,.38,3.6,.095,.82,0x9a9d9b)
  if(w>11){
   const n=Math.round(w/5)
   for(let i=0;i<=n;i++)f.box(small,w*(i/n-.5),lh*.5-1,.09,.32,lh+2,.35,beams,undefined,true)
  }
 }
}
