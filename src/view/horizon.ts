import * as T from 'three'
import {bar,Draw,type P3,tileKey,tileCenter} from './mesh'
import {ribbons} from './decks'
import {stadiums,type Venues} from './stadium'
import {polygonCenter,type City} from '../city'
import type {HorizonCulling} from './visibility'
import {len,type XZ} from '../math'
import {financeOutline,financeTrim,tradeSteps,tradeTrim} from './landmarks'
import {centerfield,isCenterfield} from './centerfield'

// Keep the close-range camera's depth precision. Only the depth term
// changes after 880 m. The view vector, angular size and parallax come
// from the original coordinates, including in the rear-view mirrors.
const view=`
 varying vec3 vWorld;
 varying vec3 vSlope;
 varying float vRange;
 void projectHorizon(vec3 p,vec3 n){
  vWorld=p;vSlope=n;
  vec3 v=mat3(viewMatrix)*(p-cameraPosition);
  vRange=length(v);
  gl_Position=projectionMatrix*vec4(v,1.);
  // Survey mode has metres of clearance and uses its own long frustum.
  // Do not warp the depth of large, oblique triangles in the bird's-eye
  // view. For the close-up street camera, clip and compress as before.
  if(-v.z>880. && abs(projectionMatrix[3][2])<2000.*abs(projectionMatrix[2][2]+1.)){
   float d=-v.z-880.;
   float q=880.+400.*d/(400.+d);
   gl_Position.z=gl_Position.w*(-projectionMatrix[2][2]+projectionMatrix[3][2]/q);
  }
 }`
const air=`
 varying vec3 vWorld;
 varying vec3 vSlope;
 varying float vRange;
 uniform float dawnHaze;
 uniform float linearPlate;
 #define lightDir mix(vec3(.248,.831,.496),vec3(.98154,.19123,-.00358),dawnHaze)
 vec3 haze(vec3 rgb,float mask){
  vec2 ray=(vWorld.xz-cameraPosition.xz)/max(1.,vRange);
  vec3 mist=vec3(.738,.844,.937)+vec3(.096,.075,.049)*dot(ray,vec2(.36,.71));
  float cloud=clamp(.103+.107*log2(1.+vRange*.00145),.15,.71);
  cloud+=.147*smoothstep(7100.,22600.,vRange);
  cloud-=.067*smoothstep(130.,376.,vWorld.y);
  if(dawnHaze>.0){
   float facing=smoothstep(-.64,.96,ray.x);
   mist=mix(vec3(.552,.569,.695),vec3(1.,.709,.492),facing);
   rgb*=mix(vec3(.659,.712,.854),vec3(1.16,.852,.69),facing*.68);
   cloud+=.093+facing*.06;
  }
  vec3 plate=mix(rgb,mist,clamp(cloud+mask,.093,.94));
  // These distant tiles were painted in display space. Convert back to
  // scene light only for the HDR pass. Mirrors keep their direct path.
  if(linearPlate>.5){
   vec3 l=pow(max(plate,vec3(.0)),vec3(2.2));
   return l/max(vec3(.21),1.44-l*1.19);
  }
  return plate;
 }
 float hash(vec2 p){
  vec3 a=fract(p.xyx*vec3(.1031,.103,.0973));
  a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);
 }`
function renderable<G extends T.BufferGeometry>(g:G,vertex:string,fragment:string,order:number,name:string,vertexColors=false){
 const mat=new T.ShaderMaterial({
  vertexColors,vertexShader:view+vertex,fragmentShader:air+fragment,
  uniforms:{dawnHaze:{value:0},linearPlate:{value:0}},
  toneMapped:false,fog:false
 })
 const mesh=new T.Mesh(g,mat)
 mesh.name=name
 mesh.renderOrder=order
 mesh.frustumCulled=false
 mesh.matrixAutoUpdate=false
 return mesh
}
function terrain(b:DataView,n:number,triangles:number,map:T.Texture){
 const pos=new Float32Array(n*3),normal=new Int8Array(n*3)
 for(let i=0,j=16;i<n;i++,j+=8){
  pos[i*3]=b.getInt16(j,true)
  pos[i*3+1]=b.getInt16(j+2,true)/4
  pos[i*3+2]=b.getInt16(j+4,true)
  const a=b.getInt8(j+6),c=b.getInt8(j+7)
  normal[i*3]=a
  normal[i*3+1]=Math.round(Math.sqrt(Math.max(0,127*127-a*a-c*c)))
  normal[i*3+2]=c
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.BufferAttribute(pos,3))
 g.setAttribute('normal',new T.BufferAttribute(normal,3,true))
 g.setIndex(new T.BufferAttribute(new Uint16Array(b.buffer,16+n*8,triangles*3),1))
 const surface=renderable(g,`
 void main(){projectHorizon(position,normal);}`,`
 uniform sampler2D district;
 float fbm(vec2 p){
  vec2 f=fract(p),k=floor(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(k),hash(k+vec2(1.,0.)),f.x),
             mix(hash(k+vec2(0.,1.)),hash(k+1.),f.x),f.y);
 }
 void main(){
  vec3 n=normalize(vSlope);
  float high=smoothstep(51.,136.,vWorld.y);
  float grove=fbm(vWorld.xz*.014)+fbm(vWorld.xz*.065)*.63;
  vec3 forest=mix(vec3(.133,.226,.227),vec3(.254,.378,.344),grove*.6);
  vec2 at=.5+vWorld.xz/vec2(12288.,8192.);
  float radius=max(abs(at.x-.5),abs(at.y-.5));
  vec3 roofs=texture2D(district,at).rgb;
  vec3 land=mix(roofs,vec3(.46,.545,.522),smoothstep(.42,.50,radius));
  land=mix(land,forest,clamp(high+grove*.17,0.,1.));
  float facing=max(0.,dot(n,lightDir));
  vec3 base=land*(.47+.635*facing);
  float canopy=fbm(vWorld.xz*.238);
  base+=.063*grove-.049+.048*(canopy-.45);
  float gap=abs(vWorld.z-clamp(-.004*vWorld.x,-6.,3.));
  float major=(1.-smoothstep(14.,27.,gap))*(1.-smoothstep(1700.,1820.,abs(vWorld.x)));
  float lane=1.-smoothstep(.04,.067,abs(fract((gap-1.26)/3.48+.5)-.5));
  base=mix(base,vec3(.372,.407,.436)+lane*.041,major);
  gl_FragColor=vec4(haze(base,.025-.049*high),1.);
 }`,-8,'Seoul • ridges')
 surface.material.uniforms.district={value:map}
 return surface
}

// Instanced distant blocks. A UV repeats once per real or estimated
// storey. Derivatives fade out windows narrower than two pixels.
function blocks(placement:number[],mass:number[],tint:number[]){
 const g=new T.InstancedBufferGeometry()
 const unit=new T.BoxGeometry(1,1,1).translate(0,.5,0)
 g.setIndex(unit.index)
 for(const key of ['position','normal','uv'])g.setAttribute(key,unit.getAttribute(key))
 g.setAttribute('placement',new T.InstancedBufferAttribute(new Float32Array(placement),4))
 g.setAttribute('volume',new T.InstancedBufferAttribute(new Float32Array(mass),4))
 g.setAttribute('paint',new T.InstancedBufferAttribute(new Uint8Array(tint),4,true))
 g.instanceCount=placement.length/4
 return renderable(g,`
 attribute vec4 placement,volume,paint;
 varying vec4 vTint;
 varying vec2 vGrid;
 varying vec4 vFacade;
 varying float seed;
 void main(){
  float a=placement.w;
  mat2 rot=mat2(cos(a),sin(a),-sin(a),cos(a));
  vec3 p=position*volume.xyz;
  p.xz=rot*p.xz;
  vec3 n=normal;n.xz=rot*n.xz;
  vTint=paint;
  float width=dot(abs(normal.zx),volume.xz);
  float columns=max(1.,floor(.5+width/(paint.a>.5?3.16:2.75)));
  vGrid=uv*vec2(columns,volume.w);
  vFacade=vec4(uv,width,volume.w);
  seed=fract(.29*placement.x+.369*placement.z+.178*placement.w);
  projectHorizon(placement.xyz+p,n);
 }`,`
 varying vec4 vTint;
 varying vec2 vGrid;
 varying vec4 vFacade;
 varying float seed;
 void main(){
  float light=max(0.,dot(vSlope,lightDir));
  vec3 tone=vTint.rgb*(vec3(.615,.679,.745)+light*vec3(.68,.632,.582));
  vec2 f=fract(vGrid),pw=fwidth(vGrid);
  vec2 edge=abs(vFacade.xy-.5);
  float windows=1.-smoothstep(.29,.82,max(pw.x,pw.y));
  if(abs(vSlope.y)>.5){
   float rim=smoothstep(.459,.49,max(edge.x,edge.y));
   float cell=hash(floor(vFacade.xy*13.)+seed);
   tone=mix(tone,vec3(.428,.492,.49),.573);
   tone+=rim*.143+.045*cell;
   if(vFacade.w<.2)tone*=1.15;
  }else if(vFacade.w<.2){
   float vents=step(.5,fract(vFacade.x*11.));
   tone*=.815+.17*vents;
  }else{
   // Apartment stacks have recessed balconies grouped around a solid
   // service core. Office bays have a wider, darker strip of glazing.
   float side=smoothstep(.019,.114+pw.x*.481,f.x);
   float horizontal=smoothstep(.029,.081+pw.y*.365,f.y);
   float balcony=side*horizontal*(1.-smoothstep(.71,.798+pw.y*.43,f.y));
   float stripe=abs(fract(vGrid.x*.25+seed*.3)-.5);
   float closed=hash(floor(vGrid)+seed*84.94);
   if(vTint.a>.5){
    float core=smoothstep(.337,.383,stripe);
    float seam=1.-smoothstep(.014,.025+pw.y*.45,abs(f.y-.83));
    float pipe=smoothstep(.452,.495,edge.x);
    float stack=(1.-core)*(.776+.224*step(.18,closed));
    float wing=smoothstep(15.,22.,vFacade.z);
    float lightwell=step(seed,.45)*smoothstep(.461,.48,stripe);
    tone*=.947-.078*wing+.047*core-.12*pipe-.081*lightwell;
    tone*=1.+windows*(.09-.45*stack*balcony*(.3+.7*wing)+.051*seam-.127*core);
    float warm=step(0.58,seed)*step(.395,stripe);
    tone*=mix(vec3(1.),vec3(1.,.928,.854),warm);
   }else{
    float spine=smoothstep(.412,.474,edge.x);
    float belt=smoothstep(.403,.478,abs(fract(vGrid.y*.166667)-.5));
    float glint=dot(reflect(normalize(vWorld-cameraPosition),vSlope),lightDir);
    tone*=.966+windows*(.082-.316*balcony+.122*closed*balcony+.08*belt);
    tone+=vec3(.108,.097,.082)*spine*step(.361,seed);
    tone+=vec3(.218,.193,.176)*pow(max(0.,glint),23.);
    tone+=vec3(.014,.031,.058)*vFacade.y;
   }
   tone*=.75+.25*smoothstep(.0,.45,vFacade.y);
  }
  tone*=.784+.216*smoothstep(0.,54.,vWorld.y);
  gl_FragColor=vec4(haze(tone,.002),1.);
 }`,-6,'Seoul • blocks')
}
function aerialDeck(bytes:ArrayBuffer){
 const mesh=renderable(ribbons(bytes),`
 attribute vec4 lane;
 varying vec4 vLane;
 varying vec2 vRoad;
 varying vec3 vPier;
 void main(){
  vRoad=uv;
  vLane=lane;
  vPier=sqrt(color);
  projectHorizon(position,normal);
 }`,`
 varying vec4 vLane;
 varying vec2 vRoad;
 varying vec3 vPier;
 float paint(float dist,float size){
  float blur=clamp(.54*fwidth(dist),.041,.83);
  return (1.-smoothstep(max(0.,size-blur),size+blur,abs(dist)))*min(1.,size/blur);
 }
 void main(){
  vec3 c=vPier*(.658+.45*max(0.,dot(vSlope,lightDir)));
  if(vLane.x>.1){
   float t=vRoad.x;
   float u=abs(vRoad.y);
   float side=vLane.x*.5;
   float lanes=max(1.,vLane.y);
   float spacing=max(1.,vLane.x/lanes);
   c=vLane.z<.5?vec3(.383,.41,.434):vec3(.285,.326,.367);
   float line=paint(side-u-.38,.18);
   float segment=smoothstep(2.3,2.64,abs(mod(t,11.)-5.5));
   float lane=paint((fract((u-side)/spacing+.5)-.5)*spacing,.105);
   float axis=vLane.w>.5?0.:paint(u,.19);
   float seam=step(1.1,lanes)*lane*segment;
   if(vLane.z>2.5){
    c=vec3(.334,.317,.297)+paint(u-.72,.123)*.32;
   }else{
    c=mix(c,vec3(.876,.868,.787),clamp(line+seam,0.,1.));
    c=mix(c,vec3(.976,.757,.247),axis);
   }
  }
  gl_FragColor=vec4(haze(c,-.024),1.);
 }`,-5,'Seoul • connections',true)
 mesh.material.side=T.DoubleSide
 return mesh
}


function landmarks(d:Draw){
 return renderable(d.make(),`
 varying vec3 vShade;
 void main(){
  vShade=sqrt(color);
  projectHorizon(position,normal);
 }`,`
 varying vec3 vShade;
 void main(){
  vec3 n=normalize(vSlope);
  float l=max(0.,dot(n,lightDir));
  vec3 sun=vec3(1.,.97,.91);
  vec3 f=vShade*(vec3(.67,.715,.79)+.56*l*sun);
  float r=dot(reflect(normalize(vWorld-cameraPosition),n),lightDir);
  f+=.25*sun*pow(max(0.,r),32.);
  float mask=-.027;
  if(vWorld.x>4500.){
   float height=vWorld.y+4.25;
   float high=clamp(height/555.,0.,1.);
   vec2 radial=normalize(vWorld.xz-vec2(4830.,862.));
   float phi=atan(radial.y,radial.x);
   // Integrate out the floor and mullion patterns at subpixel size.
   float rib=phi*15.278875;
   float flute=abs(fract(rib)-.5);
   float row=height*.223;
   float level=abs(fract(row)-.5);
   vec3 viewDir=normalize(cameraPosition-vWorld);
   vec3 glazing=normalize(mix(n,vec3(radial.x,n.y,radial.y),.52));
   float angle=abs(dot(glazing,viewDir));
   float ribs=mix(1.-smoothstep(.013,.078,flute),.086,smoothstep(.116,.65,fwidth(rib)));
   float floors=mix(1.-smoothstep(.016,.139,level),.15,smoothstep(.103,.48,fwidth(row)));
   vec3 ray=reflect(-viewDir,glazing);
   float sky=clamp(.56+ray.y*1.69+ray.z*.29,0.,1.);
   float highlight=pow(max(.0,dot(ray,normalize(vec3(.52,.18,.88)))),31.);
   float cap=smoothstep(.861,.914,high);
   f*=.754+.256*high;
   f+=vec3(.052,.061,.073)*(1.-high)+vec3(.106*ribs+.123*(1.-angle));
   f+=vec3(.165,.203,.221)*sky+vec3(.249,.237,.19)*highlight;
   f=mix(f,vec3(.664,.813,.855),cap*.213);
   f*=1.-.148*floors;
   mask=-.14;
  }else if(vWorld.x<0.){
   mask=-.191;
   f*=vec3(.75,.77,.79);
  }
  gl_FragColor=vec4(haze(f,mask),1.);
 }`,-5,'Seoul • crowns',true)
}

// Loft a square with rounded corners into a slender split crown.
function jamsil(d:Draw,x:number,z:number,y:number,a:number){
 const num=48,c=Math.cos(a),s=Math.sin(a)
 const profile=(j:number,h:number,scale=1):P3=>{
  const half=num/2,side=j>=half?1:0
  const step=j/half-side
  const split=Math.min(1,Math.max(0,(h-481)/74))
  const cut=split**.81*.445
  const t=Math.PI*side+cut+step*(Math.PI-2*cut)
  const u=Math.cos(t),v=Math.sin(t),k=Math.min(1,h/555)
  const r=scale*(39.65-6.47*k-17.18*k*k)
  const ease=1-.46*(1-k)**2
  const px=r*Math.sign(u)*Math.pow(Math.abs(u),ease),pz=r*Math.sign(v)*Math.pow(Math.abs(v),ease)
  return [x+c*px-s*pz,y+h,z+s*px+c*pz]
 }
 const levels=[-8,53,110,165,216,262,305,344,379,407,432,451,465,478,481,489,498,508,518,526,535,541,548,555]
 for(let i=0;i<num;i++){
  const groove=i%(num/2)
  const seam=groove===0||groove===num/2-1
  const silver=i%12===11||i%12===0
  // At pi, each side of the crown owns a separate edge.
  const end=i+1===num/2?i+.999999:i+1
  for(let j=1;j<levels.length;j++){
   const h=levels[j-1],top=levels[j]
   const color=h>=481?0x94b5c7:seam?0x365774:silver?0x94b2be:0x5283a1
   d.quad(profile(end,h),profile(i,h),profile(i,top),profile(end,top),color)
   if(h>=481){
    d.quad(profile(i,h,.949),profile(end,h,.949),profile(end,top,.949),profile(i,top,.949),0x617886)
    if(seam){
     const corner=groove===0?i:end
     bar(d,profile(corner,h),profile(corner,top),.816,0xd3dcdb,5)
    }
    if(i%2===0&&h>=489&&h<541){
     bar(d,profile(i,h,1.015),profile(i+1,top,1.015),.22,0xd1dddf)
    }
    if(top===555)bar(d,profile(i,top),profile(end,top),.423,0xcedbde,5)
   }
   if(h===344||h===465||h===216||h===489){
    d.quad(profile(end,h,1.012),profile(i,h,1.012),profile(i,h+3.3,1.012),profile(end,h+3.3,1.012),0x395469)
   }
   if(i%6===0&&!seam)bar(d,profile(i,h,1.006),profile(i,top,1.006),.248,0xb5c4c6)
  }
 }
 // The 541 m crossing is set down between the tips, with a handrail
 // on each side and a narrow steel web beneath it.
 d.box(x,y+540.7,z,2.7,.72,15,0x60788c,a)
 for(const dir of [-1,1]){
  const pt=(u:number,h:number,v:number):P3=>[x+c*u-s*v,y+h,z+s*u+c*v]
  bar(d,pt(dir*1.27,542.28,-7.4),pt(dir*1.27,542.28,7.4),.136,0xbecbcd)
  for(let i=-3;i<=3;i++)bar(d,pt(dir*1.28,540.42,i*2.24),pt(dir*1.28,542.26,i*2.24),.12,0x94a6b0)
  for(let k=0;k<2;k++){
   const p=profile(dir>0?4+k*11:28+k*11,554,.904)
   d.pole(p[0],p[1]-.87,p[2],2.37,.15,.07,0x9fa8af)
  }
 }
}

// OSM 238866254 next to the observation tower is an open lattice.
function aerial(d:Draw,x:number,z:number,y:number,h:number,a:number){
 const leg=(i:number,bay:number):P3=>{
  const t=i*Math.PI/2+Math.PI/4+a
  const r=1.43+10.1*(1-bay/7)**1.41
  return [x+r*Math.cos(t),y+bay*(h-3)/7,z+r*Math.sin(t)]
 }
 for(let i=0;i<4;i++){
  for(let j=0;j<7;j++){
   const post=leg(i,j),next=leg(i,j+1)
   bar(d,post,next,.573-j*.033,0x816d65)
   bar(d,post,leg(i+1,j+1),.283,0xb7bcb4)
   bar(d,next,leg(i+1,j),.263,0x8c6760)
   bar(d,leg(i+1,j),post,.318,0x715960)
  }
 }
 d.box(x,y+h-3,z,5,1.3,5,0x777478,a)
 d.pole(x,y+h-3,z,3,.62,.47,0x8f4449)
}
function namsan(d:Draw,x:number,z:number,y:number){
 const col=0xe7e1d5,red=0xc13028,steel=0x6d7c82
 d.pole(x,y-20,z,124,7.85,4.94,col,24)
 d.pole(x,y+41,z,2,7.8,10,steel,20)
 d.pole(x,y+43,z,2,10,10,0xabac9c,20)
 d.pole(x,y+45,z,1.2,10.24,10.24,col,20)
 d.pole(x,y+96,z,10,7,15,col,24)
 d.pole(x,y+106,z,20,15,15,0x355976,32)
 for(const h of [105,112,119,125]){
  d.pole(x,y+h-.6,z,.68,15.53,15.53,0x22384f,24)
  d.pole(x,y+h,z,1.25,15.89,15.89,col,24)
 }
 for(let j=0;j<32;j++){
  const t=j*Math.PI/16
  const u=Math.sin(t),v=Math.cos(t)
  d.box(x+u*15,y+116,z+v*15,.56,20,.56,0xb9c7c5,t)
  if(j%4===1){
   const near=x+u*9.7,far=z+v*9.7
   d.pole(near,y+44,far,4,.372,.237,col)
   d.box(near,y+48,far,2.24,2.24,1.82,0xb2b7b8,-t)
  }
 }
 d.pole(x,y+126,z,3,13.9,13.9,steel,24)
 d.pole(x,y+129,z,4,13,7,col,24)
 for(let i=0;i<9;i++){
  const h=133+i*11.55,r=4.8-.31*i
  d.pole(x,y+h,z,11.58,r,r-.31,i%2?col:red,12)
  if(i%2===0){
   d.pole(x,y+h,z,.862,r+1,r+1,steel,12)
   for(let j=0;j<4;j++){
    const t=j*Math.PI*.5
    d.box(x+Math.sin(t)*r,y+h+5,z+Math.cos(t)*r,.65,8,.64,0xb74337)
   }
  }
 }
 d.pole(x,y+234,z,3,.58,.33,red)
 // Low visitor centre terraces and aerials around the foot of the mast.
 for(let i=0;i<3;i++)d.box(x-8,y+1+i*3.8,z+5,56-i*5,4.3,42-i*4,0xab9c8c,.45)
 for(let i=0;i<6;i++){
  const t=.24*i
  d.pole(x+Math.sin(t)*26,y-3,z+Math.cos(t)*22,16,.35,.35,steel)
 }
}

export function skyline(bytes:ArrayBuffer,map:T.Texture,cull?:HorizonCulling,venues?:Venues,decks?:ArrayBuffer){
 const b=new DataView(bytes)
 if(b.byteLength<16||b.getUint32(0)!==0x54484831)throw Error('invalid Seoul terrain')
 const n=b.getUint32(4,true),triangles=b.getUint32(8,true),count=b.getUint32(12,true)
 const start=16+n*8+triangles*6
 if(n>65535||b.byteLength!==start+count*16)throw Error('truncated Seoul terrain')
 const group=new T.Group()
 const elevation=terrain(b,n,triangles,map)
 cull?.surface(elevation)
 group.add(elevation)
 const placement:number[]=[],mass:number[]=[],tint:number[]=[]
 const d=new Draw()
 let streetBlocks=-1
 if(venues)stadiums(d,venues)
 const p=new Int16Array(bytes,start)
 const block=(x:number,y:number,z:number,a:number,w:number,h:number,length:number,l:number,shade:number,apartment:boolean)=>{
  placement.push(x,y,z,a)
  mass.push(w,h,length,l)
  tint.push(shade>>16,(shade>>8)&255,shade&255,apartment?255:0)
 }
 for(let i=0;i<count;i++){
  const k=i*8,x=p[k],z=p[k+1],y=p[k+2]/4,h=p[k+3]/4,w=p[k+4]/4,length=p[k+5]/4,a=p[k+6]*.0001
  const type=p[k+7]&15,levels=(p[k+7]>>>8)&255,low=!!(p[k+7]&128)
  if(low&&streetBlocks<0)streetBlocks=placement.length/4
  // The original outline of the circular gym has its own roof and drum.
  if(venues&&x===2556&&z===35)continue
  if(type===3){jamsil(d,x,z,y,a);continue}
  if(type===4){namsan(d,x,z,y);continue}
  if(type===5){aerial(d,x,z,y,h,a);continue}
  const apartment=type===1
  const palette=apartment?[0xd0cec1,0xc9c3b5,0xcad0d0,0xb9bfc4,0xc6bfb8]:[0x5b818f,0x677d8e,0x7a9aab,0xa7b6bd,0xa2aead,0x688394]
  const seed=Math.abs(x*17+z*239)
  const col=palette[seed%palette.length]
  const l=levels||Math.round(h/(apartment?3:3.9))
  const rise=!low&&h>32&&seed%4?Math.min(h*.094,6):0
  block(x,y-5,z,a,w*.944,h+5-rise,length*.94,l,col,apartment)
  if(rise>0){
   if(apartment&&w>33){
    const stacks=w>59?3:2
    for(let j=0;j<stacks;j++){
     const span=((j+.5)/stacks-.5)*w*.94
     const offset=(seed%3-1)*length*.11
     block(x+span*Math.cos(a)-offset*Math.sin(a),y+h-rise-.26,z+span*Math.sin(a)+offset*Math.cos(a),a,
      w/stacks*.616,rise+.26,length*.59,0,0x94a09d,false)
    }
   }else block(x,y+h-rise-.26,z,a,w*(.43+.042*(seed%8)),rise+.26,length*.65,0,0x899998,false)
  }
  if(type===2){
   for(const s of [-1,1]){
    const q=s*length*.468
    block(x-q*Math.sin(a),y-2,z+q*Math.cos(a),a,w*.56,h+2,length*.14,l,0x92adba,false)
   }
  }
 }
 const district=blocks(placement,mass,tint),all=placement.length/4
 // The final run of instances is hidden from road level. It is visible
 // under the skyline only when looking down from a rooftop.
 if(cull)cull.instances(district,streetBlocks<0?all:streetBlocks)
 else district.onBeforeRender=(_renderer,_scene,camera)=>{
  const survey=(camera as T.PerspectiveCamera).far>2000
  district.geometry.instanceCount=survey||streetBlocks<0?all:streetBlocks
 }
 const features=landmarks(d)
 cull?.surface(features)
 group.add(district,features)
 if(decks){
  const roads=aerialDeck(decks)
  cull?.surface(roads,undefined,true)
  group.add(roads)
 }
 return group
}

// The street mesh drops conservative, square tiles after a few hundred
// metres. Fill the same tile at exactly that cut with single-deck solids
// derived from the existing footprints. One batch covers the full strip.
export function infill(city:City,focus:{value:T.Vector3}){
 const d=new Draw(true)
 const options:[number,number,number,number]=[0,0,0,0]
 for(const b of city.data.buildings){
  const p=b.xy,[x,z]=polygonCenter(p)
  const high=b.h>53,s=high?220:160
  const t=tileCenter(tileKey(x,z,s),s)
  options[0]=t[0];options[1]=t[1]
  options[2]=high?950:438
  options[3]=high?s*.71:145
  const y=city.height(x,z),roof=y+b.h
  const light=[0xaeb6b8,0x92a6ad,0x94a6aa,0xbab6ac,0xb2b3ab,0x9faeb7]
  const dark=[0x517688,0x6b8b98,0x688697,0x81a7ad,0x8d9a9f,0x757f84]
  const shade=(high?dark:light)[Math.abs(+b.id)%6]
  if(isCenterfield(b)){
   centerfield(d,b,y,undefined,options)
   continue
  }
  if(b.id==='74056379'||b.id==='117823787'){
   // Negative horizontal UVs flag the glazed faces. A negative vertical
   // interval marks the opaque trim and keeps the window pattern off it.
   let bottom=y-6
   const deck=(outline:XZ[],top:number,count:number,col:number)=>{
    for(let i=0;i<outline.length;i++){
     const a=outline[i],q=outline[(i+1)%outline.length]
     d.wall(q,a,bottom,top,col,[-1,0,-1-Math.max(1,Math.round(len(a,q)/1.62)),count],options)
    }
    d.roof(outline,top,0x8da3ac,options)
    bottom=top
   }
   if(b.id==='74056379'){
    for(const step of tradeSteps)deck(step.outline,y+step.top,step.levels,0x427e9f)
    const j=d.uv.length
    tradeTrim(d,y,options)
    for(let k=j+1;k<d.uv.length;k+=2)d.uv[k]-=2
   }else{
    deck(p,y+18,4,0x657e8b)
    deck(financeOutline,roof-7,40,0x416785)
    deck(financeOutline,roof,2,0x7596aa)
    const j=d.uv.length
    financeTrim(d,y,b.h,options)
    for(let k=j+1;k<d.uv.length;k+=2)d.uv[k]-=2
   }
   continue
  }
  for(let i=0;i<p.length;i++){
   const a=p[i],q=p[(i+1)%p.length]
   d.wall(q,a,y-6,roof,shade,[0,0,Math.max(1,Math.round(Math.hypot(q[0]-a[0],q[1]-a[1])*.325)),Math.max(1,b.l+1)],options)
  }
  d.roof(p,roof,0x98a0a2,options)
 }
 const mesh=renderable(d.make(),`
 attribute vec4 detail;
 uniform vec3 localTiles;
 varying vec3 tint;
 varying vec2 grid;
 void main(){
  if(distance(detail.xy,localTiles.xy)-detail.w<detail.z*localTiles.z){
   gl_Position=vec4(2.,2.,2.,1.);
   return;
  }
  tint=sqrt(color);grid=uv;
  projectHorizon(position,normal);
 }`,`
 varying vec3 tint;
 varying vec2 grid;
 void main(){
  float lit=max(0.,dot(vSlope,lightDir));
  vec3 wall=tint*(vec3(.568,.639,.71)+lit*vec3(.692,.664,.617));
  vec2 f=fract(grid),w=fwidth(grid);
  float up=abs(vSlope.y),mask=.0;
  float windows=(1.-smoothstep(.264,.86,max(w.x,w.y)))*(1.-up);
  float pane=(1.-smoothstep(.615,.745+w.y*.4,f.y))*smoothstep(.018,.067+w.x*.5,f.x);
  if(grid.x<-.5){
   // Aluminium mullions, spandrels and a reflection that changes with
   // the viewing direction on both landmark towers.
   float spec=dot(reflect(normalize(vWorld-cameraPosition),vSlope),lightDir);
   float shade=hash(floor(grid*.5));
   float spandrel=smoothstep(.65,.81,f.y);
   float joint=1.-smoothstep(.014,.053+w.x*.58,abs(f.x-.5));
   float frame=1.-smoothstep(.012,.039+w.y*.45,abs(f.y-.74));
   wall+=vec3(.039,.074,.093)*smoothstep(40.,199.,vWorld.y);
   wall*=.854+.16*shade+.222*spandrel;
   wall+=vec3(.164,.152,.142)*max(frame,joint)*windows;
   wall+=vec3(.22,.212,.20)*pow(max(0.,spec),16.);
   mask=-.082;
  }else if(grid.y>-.01){
   float corner=smoothstep(.36,.48,abs(fract(grid.x*.25)-.5));
   float closed=hash(floor(grid)+tint.x*41.);
   wall*=.961+windows*(.11-(.35-.193*closed)*pane+.087*corner);
  }
  wall*=.65+.35*smoothstep(0.,73.,vWorld.y);
  gl_FragColor=vec4(haze(wall,mask),1.);
 }`,-4,'Seoul • infill',true)
 mesh.material.uniforms.localTiles=focus
 return mesh
}

// Far crowns are tiny from a rooftop. A clustered screen-facing canopy
// per group supplies an uneven silhouette and shade without draw calls
// per tree. Hidden at road level, where the full 3D tree system takes over.
export function treetops(bytes:ArrayBuffer){
 const b=new DataView(bytes)
 if(b.byteLength<8||b.getUint32(0)!==0x54484631)throw Error('invalid forest map')
 const n=b.getUint32(4,true)
 if(b.byteLength!==8+n*8)throw Error('truncated forest map')
 const stems=new Float32Array(n*3),dims=new Uint8Array(n*3)
 for(let i=0,j=8;i<n;i++,j+=8){
  stems[i*3]=b.getInt16(j,true);stems[i*3+2]=b.getInt16(j+2,true)
  stems[i*3+1]=b.getInt16(j+4,true)/4
  const code=b.getUint8(j+7)
  dims[i*3]=b.getUint8(j+6);dims[i*3+1]=code&31;dims[i*3+2]=code>>5
 }
 const g=new T.InstancedBufferGeometry(),plane=new T.PlaneGeometry()
 g.setAttribute('position',plane.getAttribute('position'));g.setIndex(plane.index)
 g.setAttribute('base',new T.InstancedBufferAttribute(stems,3))
 g.setAttribute('crown',new T.InstancedBufferAttribute(dims,3))
 g.instanceCount=n
 return renderable(g,`
 attribute vec3 base,crown;
 varying vec2 vUv;
 varying vec3 hue;
 varying float seed;
 void main(){
  vUv=position.xy*2.;
  seed=fract(dot(base.xz,vec2(.7137,.1797)));
  vec3 right=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);
  vec3 up=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
  float broad=crown.x*.25,high=crown.y*.5;
  vec3 p=base+vec3(0.,high*.473,0.);
  p+=right*position.x*broad+up*position.y*max(high*1.18,broad*.708);
  hue=crown.z<.5?vec3(.259,.426,.245):
   (crown.z<1.5?vec3(.201,.342,.181):
   (crown.z<2.5?vec3(.352,.488,.202):
   (crown.z<3.5?vec3(.208,.435,.213):
   (crown.z<4.5?vec3(.224,.375,.21):vec3(.165,.302,.211)))));
  projectHorizon(p,up);
 }`,`
 varying vec2 vUv;
 varying vec3 hue;
 varying float seed;
 void main(){
  float patchy=hash(floor(vUv*6.)+seed*321.);
  float w=dot(vUv,vUv);
  if(w>.625+.383*patchy)discard;
  float lum=.84+.308*vUv.y+.153*seed-.171*w+.246*(patchy-.5);
  vec3 leaves=hue*lum;
  gl_FragColor=vec4(haze(leaves,.0),1.);
 }`,-4,'Seoul • woodland')
}
