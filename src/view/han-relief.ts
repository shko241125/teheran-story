import {smooth} from '../math'

const bell=(x:number)=>Math.exp(-x*x)

// Millimetres, positive towards the viewer. Restrict the change to exposed
// skin. The globe, moving eyelid borders, tear ducts and mouth stay pinned.
export function facialDepth(x:number,y:number,z:number){
 if(y<=1480||y>=1640||z>=-17||Math.abs(x)>=68)return 0
 const u=Math.abs(x)
 const orbit=smooth(11.1,19.2,Math.hypot(.53*(u-29),y-1590))
 const mouth=smooth(12,21,Math.hypot(.49*u,y-1526))
 const front=smooth(-17,-49,z)*smooth(68,54,u)*smooth(1480,1497,y)*smooth(1640,1622,y)
 const mid=y-1567-.34*(u-35)
 const mound=2.26*bell((u-36)/19)*bell(mid/15)
 const temple=-1.02*bell((u-56)/12)*bell((y-1591)/21)
 const hollow=-1.41*bell((u-46)/14)*bell((y-1532-.28*(u-39))/20)
 const arch=1.32*bell((u-30)/21)*bell((y-1611+.011*(u-33)**2)/9.2)
 const bridge=1.09*bell(u/7.3)*bell((y-1575)/22)
 const orbitWall=-.81*bell((u-14)/6.6)*bell((y-1575)/13)
 const chin=1.14*bell(u/19)*bell((y-1497)/9)
 return front*orbit*mouth*(mound+temple+hollow+arch+bridge+orbitWall+chin)
}

// Apply after tessellation so UV duplicates and edge midpoints follow
// one continuous surface. Under z' = z - depth the inverse-transpose
// normal is proportional to ((1-dz)*nx+dx*nz, (1-dz)*ny+dy*nz, nz).
export function sculptPlanes(points:number[],normals:number[]){
 const f=facialDepth,e=.1
 for(let i=0;i<points.length;i+=3){
  const x=points[i]*1000,y=points[i+1]*1000,z=points[i+2]*1000
  const depth=f(x,y,z)
  if(depth===0)continue
  const dx=(f(x+e,y,z)-f(x-e,y,z))/(2*e)
  const dy=(f(x,y+e,z)-f(x,y-e,z))/(2*e)
  const dz=(f(x,y,z+e)-f(x,y,z-e))/(2*e)
  const nz=normals[i+2],nx=(1-dz)*normals[i]+dx*nz,ny=(1-dz)*normals[i+1]+dy*nz
  const length=Math.hypot(nx,ny,nz)
  normals[i]=nx/length;normals[i+1]=ny/length;normals[i+2]=nz/length
  points[i+2]-=depth*.001
 }
}

// The separate eyelid strips and face atlas use the same rest-space
// distances. Evaluate derivatives in uniform control flow on both surfaces.
export const eyelidSkin=/* glsl */ `
{
 vec2 localMM=vec2(abs(restMM.x)-28.9,restMM.y-1589.9);
 vec2 dxMM=dFdx(localMM),dyMM=dFdy(localMM);
 vec3 dxVS=dFdx(-vViewPosition),dyVS=dFdy(-vViewPosition);
 float pixelMM=max(.02,.71*length(vec2(length(dxMM),length(dyMM))));
 float socketWeight=(1.-smoothstep(.73,1.,length(localMM/vec2(24.,18.))))
   *smoothstep(31.,50.,-restMM.z)*smoothstep(.013,.102,diffuseColor.g);
 if(socketWeight>.001){
  float t=localMM.x/14.2;
  float arc=pow(max(0.,1.-t*t),.76);
  float centre=localMM.y+1.54-1.33*t;
  float top=centre-4.93*arc,below=-centre-2.84*arc;
  float sideFade=1.-smoothstep(.72,1.24,abs(t));
  float fine=1.-smoothstep(.25,.98,pixelMM);
  // Anisotropic grain follows the lower orbicularis. Vary its phase
  // across the face to keep the two sides from mirroring each other.
  vec2 frequency=vec2(.032,.133);
  vec2 fieldUV=(localMM+vec2(sign(restMM.x)*7.2,.015*localMM.x*localMM.x))*frequency;
  vec4 grain=textureGrad(uRelief,fieldUV,dxMM*frequency,dyMM*frequency)*2.-1.;
  float recess=(top-3.9-.62*arc+.34*uAct.z+.18*grain.z)/(.68+.39*pixelMM);
  float rim=(below-.51)/(.41+.39*pixelMM);
  float roll=(below-2.25+.45*uAct.z)/2.06;
  float trough=(below-5.45+.89*uAct.z-.45*t+.34*grain.z)/(1.62+.34*pixelMM);
  float upperCrease=exp(-recess*recess);
  float rollShade=exp(-trough*trough);
  float ridge=exp(-roll*roll);
  float water=exp(-rim*rim)*sideFade;
  float corner=exp(-dot((localMM+vec2(13.,2.24))/vec2(3.4,2.1),
                         (localMM+vec2(13.,2.24))/vec2(3.4,2.1)));
  float detail=socketWeight*sideFade;
  float strain=clamp(.62+.27*uAct.z+.11*abs(t),.45,1.);
  float outer=smoothstep(.26,1.27,t);
  float tiny=(localMM.y+.21*localMM.x-1.76-.61*grain.z)/(.28+.65*pixelMM);
  float line=exp(-tiny*tiny)*outer*strain;
  diffuseColor.rgb*=1.-detail*(vec3(.097,.153,.16)*upperCrease+
    vec3(.063,.088,.079)*rollShade*strain-vec3(.042,.033,.024)*ridge);
  diffuseColor.rgb*=1.+socketWeight*(vec3(.065,-.085,-.076)*(corner+water*.77)
    +vec3(.11,.14,.155)*grain.z*fine-vec3(.092,.124,.133)*line*fine);
  float response=.099*roll*ridge-.125*trough*rollShade*strain+.163*recess*upperCrease;
  vec2 bump=socketWeight*(sideFade*vec2(-t*.25*response,response)+grain.xy*vec2(.031,.073)*fine);
  vec3 a=cross(dyVS,normal),b=cross(normal,dxVS);
  vec3 sx=a*dxMM.x+b*dyMM.x,sy=a*dxMM.y+b*dyMM.y;
  normal=normalize(normal+(sx*bump.x+sy*bump.y)*inversesqrt(max(1e-19,max(dot(sx,sx),dot(sy,sy)))));
  roughnessFactor=mix(roughnessFactor,.589-.23*water-.066*ridge+.04*grain.w*fine,socketWeight);
 }
}
`
