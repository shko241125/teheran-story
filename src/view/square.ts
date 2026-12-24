import * as T from 'three'
import {polygonCenter} from '../city'
import {type XZ,len} from '../math'
import {Draw,lambert,frame} from './mesh'
import type {District} from './environment'

/** A continuous, radiused LED ribbon on two sides of the arts centre.
 * The content is an original kinetic poster. The emergency clock gives
 * way to the motion artwork once the first relay is restored. */
export function mediaSquare(district:District){
 const hall=district.city.data.buildings.find(b=>b.id==='74056387')
 if(!hall)return
 const [cx,cz]=polygonCenter(hall.xy)
 const start=district.city.height(cx,cz)+10.9,h=19.7
 const outline:XZ[]=[[1326.4,-135.92],[1341.41,-136.43]]
 for(let j=1;j<=12;j++){
  const a=j*Math.PI/24
  outline.push([1341.41+7.46*Math.sin(a),-143.89+7.46*Math.cos(a)])
 }
 outline.push([1346.89,-196.25])
 const lengths=outline.map((p,i)=>i?len(p,outline[i-1]):0)
 const width=lengths.reduce((a,b)=>a+b)
 const d=new Draw(),mount=new Draw()
 let u=0
 for(let i=1;i<outline.length;i++){
  const a=outline[i-1],b=outline[i],w=lengths[i],s=(u+w)/width
  d.wall(a,b,start,start+h,0xffffff,[u/width,0,s,1])
  const f=frame((a[0]+b[0])*.5,start,(a[1]+b[1])*.5,Math.atan2(b[1]-a[1],b[0]-a[0]))
  for(const y of [-.42,h+.43])f.box(mount,0,y,-.91,w+.29,.85,2.23,0x576370)
  f.box(mount,0,h*.5,-1.31,w+.26,h,2.47,0x223039)
  const sections=Math.max(1,Math.round(w/3.14))
  for(let k=0;k<sections;k++)f.box(mount,w*(k/sections-.5),h*.52,-2.72,.19,h*1.09,.41,0x899190)
  u+=w
 }
 const canvas=document.createElement('canvas')
 canvas.width=1536;canvas.height=384
 const ctx=canvas.getContext('2d')!
 ctx.fillStyle='#f5fbff';ctx.textAlign='left';ctx.textBaseline='middle'
 ctx.font='860 92px Pretendard,sans-serif';ctx.fillText('삼성 광장',40,184,345)
 ctx.font='700 22px Pretendard,sans-serif';ctx.fillText('SAMSEONG     /     SEOUL',45,254)
 ctx.font='italic 800 202px Barlow,sans-serif';ctx.fillText('14:17',605,188,465)
 ctx.font='900 88px Pretendard,sans-serif';ctx.fillText('도시의 맥박',1043,186,401)
 ctx.font='740 26px Pretendard,sans-serif';ctx.fillText('THE  CITY  PULSE',1053,255)
 const glyphs=new T.CanvasTexture(canvas)
 glyphs.colorSpace=T.SRGBColorSpace;glyphs.anisotropy=4
 const mat=new T.MeshBasicMaterial({map:glyphs,side:T.DoubleSide,toneMapped:false})
 mat.onBeforeCompile=shader=>{
  shader.uniforms.cityTime=district.clock
  shader.uniforms.cityPower=district.lit
  shader.fragmentShader='uniform float cityTime; uniform float cityPower;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
   vec2 xy=vMapUv;
   float t=cityTime*.53;
   float activeLine=1.-smoothstep(1040.,1330.,cityPower);
   float letter=texture2D(map,xy).a;
   float digit=step(.34,xy.x)*(1.-step(.669,xy.x));
   letter*=mix(1.-step(.67,xy.x),1.-digit,activeLine);
   vec2 r=(xy-vec2(.482,.5))*vec2(4.07,1.);
   vec3 color=mix(vec3(.033,.078,.105),vec3(.013,.062,.19),activeLine);
   color+=vec3(.03,.07,.105)*(1.-xy.y);
   float core=.22+.036*sin(t*2.);
   for(int i=0;i<6;i++){
    float k=float(i);
    float a=dot(r,vec2(.95,.32))+.15*sin(t+k*.25);
    float b=dot(r,vec2(-.32,.95));
    float d=abs(length(vec2(a,b*(1.15+.39*sin(t*.7+k*.44))))-(core+k*.069));
    color+=mix(vec3(.99,.31,.054),vec3(.021,.61,.63),k/5.)*(1.-smoothstep(.007,.025,d))*activeLine;
   }
   float row=xy.y-.54-.015*sin(xy.x*51.+t);
   color+=vec3(.96,.24,.045)*(1.-smoothstep(.01,.022,abs(row)))*(1.-activeLine)*smoothstep(.64,.78,xy.x);
   diffuseColor=vec4(mix(color,vec3(.89,.99,.936),letter),1.);
  `)
 }
 district.layers.add(d.mesh(mat,false,false),cx,cz,605,77)
 district.layers.add(mount.mesh(lambert(),true),cx,cz,585,77)
}

