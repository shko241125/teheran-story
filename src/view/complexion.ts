import {hanJacket} from './han-fabric'
import {hanHair,hairGloss} from './han-strands'
import {hanLobe} from './han-lobe'
import * as T from 'three'

/** One 16 mm patch. RG holds signed slopes, B holds the height and A
 * breaks up the specular lobe. Mip levels average slopes towards zero. */
let patch:T.DataTexture|undefined
export function relief(){
 if(patch)return patch
 const count=256*256,pixels=new Uint8Array(4*count)
 const height=new Float32Array(count)
 const at=(x:number,y:number)=>(y&255)*256+(x&255)
 let state=83413
 const random=()=>((state=Math.imul(state,1664525)+1013904223|0)>>>0)/4294967296
 for(let i=0;i<count;i++)height[i]=.123*(random()-.5)
 for(let i=0;i<704;i++){
  const x=random()*256,y=random()*256,w=1.2+random()*1.41,h=w*(.91+random()*.51)
  const strength=.19+.56*random()
  for(let v=Math.floor(y)-6;v<=y+6;v++)for(let u=Math.floor(x)-6;u<=x+6;u++){
   const r=((u-x)/w)**2+((v-y)/h)**2
   height[at(u,v)]+=strength*(.71*r-1)*Math.exp(-r)
  }
 }
 const byte=(v:number)=>Math.round(Math.min(255,Math.max(0,127.5+v*127.5)))
 for(let i=0;i<count;i++){
  const x=i%256,y=i>>8
  pixels[i*4]=byte(height[at(x-1,y)]-height[at(x+1,y)])
  pixels[i*4+1]=byte(height[at(x,y-1)]-height[at(x,y+1)])
  pixels[i*4+2]=byte(height[i])
  pixels[i*4+3]=byte(random()*2-1)
 }
 patch=new T.DataTexture(pixels,256,256,T.RGBAFormat)
 patch.name='Isol · skin relief'
 patch.wrapS=patch.wrapT=T.RepeatWrapping
 patch.magFilter=T.LinearFilter
 patch.generateMipmaps=true
 patch.minFilter=T.LinearMipmapLinearFilter
 patch.needsUpdate=true
 return patch
}

// Chart coordinates are fixed to the face as the lids and lips move.
// Blender's UV origin is bottom-left, glTF samples from top-left.
// Extend Three's direct light evaluation *after* shadow attenuation. Keep
// radiance in linear space and use one pass for both studio and street.
// The material-specific prefix runs once, including derivative operations.
function direct(prefix:string,body:string){
 const chunk=T.ShaderChunk.lights_fragment_begin
 return prefix+'\n'+chunk.replace(/RE_Direct\( directLight,[^;]+;/g,call=>call+'\n{\n'+body+'\n}\n')
}

const cartilage=`
 float pinna=smoothstep(59.,70.,abs(restMM.x))*(1.-smoothstep(21.,39.,abs(restMM.z)))
              *smoothstep(1530.,1540.,restMM.y)*(1.-smoothstep(1597.,1608.,restMM.y));
 float thin=pinna*(.34+.66*smoothstep(5.,26.,abs(restMM.y-1569.)));
 float exposed=pinna;
`
// Project relief down the length of the fingers before skinning. Narrow
// creases share the skin's mip chain and fade below a pixel in wide shots.
const hands=`
 #include <normal_fragment_maps>
 float palmMask=smoothstep(180.,199.,abs(restMM.x))*(1.-smoothstep(819.,831.,restMM.y));
 float nail=palmMask*smoothstep(.13,.87,handUV.x);
 float fold=palmMask*(1.-handUV.y);
 float pad=(1.-smoothstep(736.,765.,restMM.y))*(1.-nail);
 vec2 palmUV=vec2(-restMM.z+.39*abs(restMM.x),restMM.y);
 vec2 du=dFdx(palmUV),dv=dFdy(palmUV);
 float visiblePalm=palmMask*(1.-smoothstep(.58,2.14,length(fwidth(palmUV))));
 vec4 skinGrain=texture2D(uRelief,palmUV/14.)*2.-1.;
 vec2 ridges=texture2D(uRelief,palmUV/vec2(41.,8.8)).xy*2.-1.;
 // Raised nail plates have a broad reflection, fine longitudinal
 // striations and a soft transition at the cuticle.
 vec2 slope=mix(skinGrain.xy*.116+ridges*vec2(.024,.08),ridges*vec2(.026,.006),nail)*visiblePalm;
 vec3 dpdx=dFdx(-vViewPosition),dpdy=dFdy(-vViewPosition);
 vec3 a=cross(normal,dpdx),b=cross(dpdy,normal);
 vec3 sx=b*du.x+a*dv.x,sy=b*du.y+a*dv.y;
 normal=normalize(normal+(sx*slope.x+sy*slope.y)*inversesqrt(max(1e-20,max(dot(sx,sx),dot(sy,sy)))));
 diffuseColor.rgb*=1.+visiblePalm*(1.-nail)*(.205*skinGrain.z+.054*skinGrain.w);
 diffuseColor.rgb*=mix(vec3(1.),vec3(.962,.882,.842),palmMask);
 diffuseColor.rgb*=1.-vec3(.16,.23,.24)*fold;
 roughnessFactor=mix(roughnessFactor+.052*fold+.084*visiblePalm*skinGrain.w,
                     .33+.028*ridges.x,nail);
`
const faceDepth=`
 float nostrilWing=(1.-smoothstep(1.,8.,abs(abs(x)-10.5)))*(1.-smoothstep(2.,10.,abs(y-26.)));
 float thin=(.54*nostrilWing+.33*lipBand+.09*malar)*onFace;
 float exposed=.64+.36*onFace;
`
// Red diffuses farther through the dermis than blue. Approximate short
// paths at the light terminator, then a longer backlit path through the
// ear rim, nose and lips. Thickness is an art-directed anatomical mask.
const dermis=`
 float d=dot(geometryNormal,directLight.direction);
 float edge=max(0.,1.-abs(d)*1.86);
 float back=saturate(-d)*(.42+.58*saturate(dot(-directLight.direction,geometryViewDir)));
 vec3 returnLight=vec3(.105,.043,.022)*edge*edge*exposed
                 +vec3(.44,.105,.038)*thin*back;
 reflectedLight.directDiffuse+=directLight.color*material.diffuseColor*returnLight*RECIPROCAL_PI;
`

// Longitudinal glints follow the V direction of each combed lock. The
// cross derivative eliminates changes in U even on mirrored strips.
const fibres=direct(`
 vec3 along=dFdx(vMapUv.x)*dFdy(-vViewPosition)-dFdy(vMapUv.x)*dFdx(-vViewPosition);
 float magnitude=dot(along,along);
 vec3 fibreT=along*inversesqrt(max(magnitude,1.e-26));
 float strength=smoothstep(0.,1.e-24,magnitude)*(.37+.63*saturate(diffuseColor.r*37.));
`,`
 vec3 sum=geometryViewDir+directLight.direction;
 vec3 halfDir=sum*inversesqrt(max(dot(sum,sum),1.e-6));
 float projected=dot(halfDir,fibreT);
 float strand=exp2(-68.*projected*projected);
 float satin=exp2(-12.*projected*projected);
 float incident=saturate(dot(directLight.direction,geometryNormal));
 reflectedLight.directSpecular+=directLight.color*strength*incident*
    (vec3(.023,.022,.023)*strand+vec3(.011,.006,.004)*satin);
`)

// Keep the longitudinal coordinate continuous through animated twists.
// The fibre bands fade before they become narrower than one pixel.
const combed=`
 vec2 across=vec2(loomUV.x,1.-loomUV.y);
 float phase=across.x*5.3+.11*sin(13.*across.y+across.x*4.);
 float thread=sin(6.283185*phase);
 float visibility=1.-smoothstep(.19,.64,fwidth(phase));
 float part=sin(11.*across.x+sin(9.7*across.y));
 float weight=1.-smoothstep(.26,1.3,fwidth(across.x));
 diffuseColor.rgb*=.91+.18*part*weight+.25*thread*visibility;
 roughnessFactor=clamp(.54-.062*part*weight-.078*thread*visibility,.39,.72);
`

// Three channel diffusion profile. Match the two skin materials at their
// join, using millimetres in bind space rather than projected screen size.
const tissue=`
 float dermalX=abs(restMM.x);
 float dermalY=restMM.y-1526.;
 float outerEye=smoothstep(-11.,-1.,-restMM.z-44.)*
   (1.-smoothstep(.63,1.,length(vec2(dermalX-29.,dermalY-63.)/vec2(23.,13.))));
 float orbital=outerEye*smoothstep(.035,.19,diffuseColor.g);
 float softCheek=(1.-smoothstep(.22,1.,length(vec2(dermalX-35.,dermalY-40.)/vec2(31.,23.))))*
     smoothstep(22.,49.,-restMM.z);
 float lobe=1.-smoothstep(1.,8.,length(vec2(dermalX-10.,dermalY-25.)));
 float lowerLip=1.-smoothstep(.56,1.,length(vec2(dermalX,dermalY)/vec2(22.,8.)));
 float softEar=smoothstep(58.,69.,dermalX)*(1.-smoothstep(17.,36.,abs(restMM.z)))*
    smoothstep(1528.,1548.,restMM.y)*(1.-smoothstep(1597.,1612.,restMM.y));
 float flesh=max(max(orbital,softCheek),softEar);
 float membrane=max(max(softEar*.82,orbital*.52),max(lobe*.62,lowerLip*.41)*smoothstep(27.,47.,-restMM.z));
 // Reduce white clipping in front light without making shadowed skin grey.
 diffuseColor.rgb*=1.-flesh*vec3(.039,.073,.082);
 roughnessFactor=mix(roughnessFactor,.613,orbital);
`

// Offset the RGB cosine response at the light terminator. Remove a small
// share at the peak so the wrap does not brighten a face head-on. In
// backlight use exponential absorption through thinner skin and cartilage.
const diffuseSkin=`
 float nd=dot(geometryNormal,directLight.direction);
 vec3 widthRGB=vec3(.43,.226,.146);
 vec3 soft=saturate((nd+widthRGB)/(1.+widthRGB));
 float attenuation=1.-.63*smoothstep(-.01,1.,nd);
 vec3 distributed=(soft-max(nd,0.))*attenuation*max(flesh,exposed)*.66;
 float thickness=mix(4.8,.58,membrane);
 float behind=smoothstep(.0,.69,-nd);
 float forward=.21+.79*pow(saturate(dot(-directLight.direction,geometryViewDir)),3.);
 vec3 passThrough=exp(-thickness*vec3(.54,1.71,2.89))*membrane*behind*forward*1.43;
 vec3 padLight=vec3(.17,.052,.022)*thin*behind;
 reflectedLight.directDiffuse+=directLight.color*material.diffuseColor*
   (distributed+passThrough+padLight)*RECIPROCAL_PI;
`
const socketLight=`
 float shadeAroundLids=1.-smoothstep(.028,.57,totalDiffuse.g);
 float softReturn=(.034+.238*uCabin)*(.35+.65*shadeAroundLids);
 outgoingLight+=diffuseColor.rgb*vec3(.982,1.009,1.05)*softReturn*orbital;
 outgoingLight+=totalSpecular*.13*orbital;
 // Cut reflected light from the teeth under closed lips.
 outgoingLight*=1.-oral*tooth*(1.-smoothstep(.015,.15,uAct.w))*.89;
`
const skin=`
 #include <normal_fragment_maps>
 vec2 faceMM=(vMapUv-vec2(.5,1.))*vec2(200.,-300.)-vec2(0.,113.);
 float x=faceMM.x, y=faceMM.y;
 float radius=abs(x)/22.3;
 float seam=.49*cos(.29*x)+1.04*pow(abs(x)/21.,3.)+.018*x;
 float h=y-seam;
 float lipBand=1.-smoothstep(.76,1.05,radius*radius+abs(h)/(h<0.?8.65:6.5));
 float tzone=1.-smoothstep(5.,22.,abs(x));
 float nose=tzone*smoothstep(14.,26.,y)*(1.-smoothstep(29.,65.,y));
 float malar=1.-smoothstep(.15,1.,length((vec2(abs(x),y)-vec2(33.,36.))/vec2(30.,19.)));
 float onFace=1.-smoothstep(55.,68.,abs(x));
 // Side planes need their own projection. At the ear the frontal chart
 // compresses to a line, which otherwise streaks the skin near the nape.
 float throat=1.-smoothstep(1478.,1504.,restMM.y);
 float temple=smoothstep(-56.+22.*throat,-17.+30.*throat,restMM.z);
 vec2 chart=vec2(mix(x,sign(x)*(86.+restMM.z*.81),temple),mix(y,restMM.y-1528.,throat));
 float closeDetail=1.-smoothstep(.68,2.72,length(fwidth(chart)));
 float dryZone=max(nose,1.-smoothstep(0.,24.,81.-y));
 vec2 q=chart/16.;
 vec4 micro=texture2D(uRelief,q)*2.-1.;
 vec4 ridges=texture2D(uRelief,mat2(.77,.64,-.64,.77)*q*.356)*2.-1.;
 vec2 wrinkle=texture2D(uRelief,vec2(q.x+.31*q.y*radius,q.y*.24)).xy*2.-1.;
 vec2 slope=micro.xy*(.098+.078*malar-.037*dryZone)+ridges.xy*.029;
 slope=mix(slope,vec2(wrinkle.x*.23,wrinkle.y*.044),lipBand)*onFace*closeDetail;
 // Cotangent directions from the deformed face, safe at grazing angles.
 vec3 dpdx=dFdx(-vViewPosition), dpdy=dFdy(-vViewPosition);
 vec2 du=dFdx(chart),dv=dFdy(chart);
 vec3 b=cross(dpdy,normal),a=cross(normal,dpdx);
 vec3 sx=b*du.x+a*dv.x, sy=b*du.y+a*dv.y;
 normal=normalize(normal+(sx*slope.x+sy*slope.y)*inversesqrt(max(1e-20,max(dot(sx,sx),dot(sy,sy)))));
 diffuseColor.rgb*=1.+onFace*(.121*min(0.,micro.z)+.021*ridges.z);
 vec3 templeHue=vec3(.636,.326,.249)*(.98+.088*micro.z+.066*ridges.z);
 diffuseColor.rgb=mix(diffuseColor.rgb,templeHue,throat*.88);
 diffuseColor.rgb=mix(diffuseColor.rgb,templeHue,temple*.91);
 float rootShadow=smoothstep(1581.,1613.,restMM.y)*temple;
 float nape=smoothstep(-32.,6.,restMM.z)*(1.-smoothstep(1518.,1557.,restMM.y-restMM.z*.42));
 float earContact=length((restMM.yz-vec2(1569.,-3.))/vec2(32.,16.));
 diffuseColor.rgb*=(1.-.33*rootShadow)*(1.-.29*nape)
                   *(1.-.49*(1.-smoothstep(.52,1.49,earContact))*temple);
 roughnessFactor=clamp(.579+.04*dryZone-.012*tzone-.165*lipBand+.055*micro.w-.061*micro.z,.34,.72);
`

// The moving chart is the iris plane. Estimate a spherical highlight from
// the viewing direction in head space, shared by both eyes. An overhead
// softbox and its weaker return are occluded by the actual upper eyelid.
const wet=`
 vec2 irisMM=((vMapUv-vec2(.5,1.))*vec2(200.,-300.)-vec2(0.,26.))/3.68;
 vec2 viewSlide=vec2(dot(normalize(vViewPosition),eyeAxisX),dot(normalize(vViewPosition),eyeAxisY));
 vec2 center=vec2(-1.81,2.15)+viewSlide*3.18;
 vec2 offset=irisMM-center;
 float glint=exp(-dot(offset,offset*vec2(5.7,8.9)));
 vec2 back=irisMM+.84*center;
 float bounce=exp(-dot(back,back*vec2(7.9,28.)));
 float fresnel=pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.);
 float footprint=length(fwidth(irisMM));
 float blinkAA=1.-smoothstep(.72,3.24,footprint);
 // Broad window glint under the upper lid survives a smaller projection.
 float windowGlint=exp(-dot(offset,offset*vec2(.91,3.8)));
 outgoingLight+=vec3(.23,.25,.285)*windowGlint*blinkAA*(.9+uCabin);
 outgoingLight+=diffuseColor.rgb*(.079+uCabin*.14);
 outgoingLight+=vec3(1.38,1.51,1.6)*(glint+.17*bounce)*blinkAA;
 outgoingLight+=vec3(.016,.022,.028)*fresnel;
`
const scatter=`
 // Suppress broad white GGX
 // along the closed lip margin while retaining moist highlights below.
 float closure=lipBand*(1.-smoothstep(.13,1.2,abs(h)));
 outgoingLight-=totalSpecular*(.245+.58*closure+.099*dryZone);
 // Skylight returned from the windows, reduced in direct sunshine and
 // below the jaw. Use anatomical masks, never the screen position.
 float skylight=.42+.58*saturate(dot(normal,normalize(vec3(.28,.54,.8))));
 float visibility=1.-smoothstep(.028,.52,totalDiffuse.g);
 float bounce=skylight*(.074+.246*uCabin)*(.36+.64*visibility);
 outgoingLight+=diffuseColor.rgb*bounce*vec3(.989,1.013,1.06)*(1.-.48*nape);
 outgoingLight+=diffuseColor.rgb*vec3(.044,.019,.014)*malar*visibility;

`

// Ear cartilage, lashes and mouth share the existing vertex-colour
// material. Tag the inside of the mouth before skinning so the mask follows
// jaw motion. Suppress bright reflections from the studio behind the head.
const cavity=`
 float tooth=smoothstep(.2,.38,diffuseColor.g);
 vec3 inside=totalDiffuse*mix(vec3(.45,.26,.21),vec3(.57,.48,.42),tooth);
 outgoingLight=mix(outgoingLight,inside,oral);
 outgoingLight-=totalSpecular*(1.-oral)*.39;

 vec2 sideUV=mix(restMM.xy,restMM.zy,pinna)/16.;
 vec4 detail=texture2D(uRelief,sideUV)*2.-1.;
 outgoingLight*=1.+(.21*detail.z+.041*detail.w)*pinna;
 outgoingLight*=mix(vec3(1.),vec3(.81,.656,.62),pinna);
 outgoingLight+=diffuseColor.rgb*(.026+.172*uCabin)*pinna;

`
// The supplied portrait shares a projected atlas with the entire outfit.
// Pin the relief and thickness masks to millimetres in the rest mesh.
const hanSurface=`
 #include <normal_fragment_maps>
 float ax=abs(restMM.x);
 float y=restMM.y-1526.;
 float face=smoothstep(-6.,28.,-restMM.z)*smoothstep(-49.,-26.,y)
           *(1.-smoothstep(99.,133.,y))*(1.-smoothstep(55.,75.,ax));
 float neck=smoothstep(1418.,1455.,restMM.y)*(1.-smoothstep(-46.,-18.,y))
           *(1.-smoothstep(35.,56.,ax))*(1.-smoothstep(16.,54.,restMM.z));
 float eye=1.-smoothstep(.62,1.,length(vec2(ax-29.4,y-64.)/vec2(15.,5.8)));
 float lips=1.-smoothstep(.61,1.,length(vec2(ax,y)/vec2(22.,8.)));
 float cheek=1.-smoothstep(.1,1.,length(vec2(ax-35.,y-39.)/vec2(28.,21.)));
 float skinMask=max(face*(1.-eye),neck);
 // The two sternomastoid ridges separate toward the ears. A speaking
 // pose tensions the floor of the mouth and rounds the throat below it.
 float neckY=restMM.y-1470.;
 float ridgeD=(ax-25.-.38*neckY)/9.5;
 float floorD=(neckY-11.+2.2*uAct.w)/9.3;
 float cords=exp(-ridgeD*ridgeD)*smoothstep(-36.,-9.,neckY)*(1.-smoothstep(15.,60.,neckY));
 float throat=exp(-floorD*floorD)*(1.-smoothstep(6.,24.,ax));
 float jawZone=smoothstep(-65.,-48.,restMM.z)*(1.-smoothstep(1.,26.,restMM.z))*skinMask;
 diffuseColor.rgb*=1.-jawZone*(.065*cords+.087*throat);
 vec2 chart=vec2(restMM.x+sign(restMM.x)*max(restMM.z+41.,0.)*.53,y);
 vec4 pore=texture2D(uRelief,chart/16.)*2.-1.;
 // The freed yoke has no source UVs across its new seam. Project
 // continuous rose jersey here, fading out on intact shoulder fabric.
 float rearCloth=smoothstep(1184.,1237.,restMM.y)*smoothstep(44.,67.,restMM.z)
                 *(1.-smoothstep(49.,75.,ax))*(1.-smoothstep(1486.,1498.,restMM.y));
 float binding=restMM.y-1484.+.0046*ax*ax;
 float collarAA=clamp(fwidth(binding),.22,3.);
 float welt=1.-smoothstep(.3,.79+collarAA,abs(binding+3.2));
 float roll=exp(-.126*binding*binding);
 vec3 knit=vec3(.563,.36,.459)*(1.+.026*pore.b+.105*roll-.115*welt);
 knit*=1.-.18*smoothstep(1476.,1495.,restMM.y);
 vec3 neckline=mix(knit,vec3(.502,.294,.206),smoothstep(4.,7.,binding));
 diffuseColor.rgb=mix(diffuseColor.rgb,neckline,rearCloth);
 roughnessFactor=mix(roughnessFactor,.79,rearCloth);
 // On the inside fold of the rolled collar use the continuous outer
 // normal. The atlas is two-sided and Three flips the lining at grazing angles.
 if(!gl_FrontFacing&&rearCloth>.54&&restMM.y>1400.)normal=-normal;
 float footprint=length(fwidth(chart));
 float closeDetail=1.-smoothstep(.45,1.8,footprint);
 // Expression-driven folds. The centre of the nasolabial groove moves
 // outwards as the cheek rises. Broaden the lobes below a pixel.
 float pull=mix(uAct.y,uAct.x,step(0.,restMM.x));
 float smileArc=clamp((23.-y)/34.,0.,1.);
 float distanceMM=ax-12.2-12.9*smileArc*(1.73-.73*smileArc)-1.15*pull;
 float spreadMM=1.36+.54*footprint;
 float arcD=distanceMM/spreadMM;
 float groove=exp(-arcD*arcD)*smoothstep(-11.,-.5,y)*(1.-smoothstep(13.,23.,y));
 float eyeD=(y-50.7-.016*(ax-30.)*(ax-30.)+1.3*uAct.z)/(.74+.59*footprint);
 float crescent=exp(-eyeD*eyeD)*smoothstep(20.,30.,ax)*(1.-smoothstep(38.,45.,ax));
 float squeeze=(.12+.88*pull)*groove;
 float lift=(.17+.58*uAct.z+.25*pull)*crescent;
 float crease=(squeeze+.67*lift)*skinMask*closeDetail;
 // Local blood colour and gloss remain stable when looking around.
 // Reuse the tile with a second frequency and a rotated grain direction.
 vec2 mottlingUV=vec2(.8*chart.x+.6*y,.8*y-.6*chart.x);
 vec4 scatterPatch=texture2D(uRelief,mottlingUV/54.)*2.-1.;
 // Vary the amount of red at different skin depths. Use a broad chart
 // on the cheeks and finer variation on the nose and sides of the jaw.
 vec2 flushed=(vec2(ax,y)-vec2(37.,39.))/vec2(21.,13.);
 flushed.y-=.32*flushed.x;
 vec2 wing=(vec2(ax,y)-vec2(9.,22.))/vec2(7.,6.);
 float warmth=exp(-dot(flushed,flushed))+.46*exp(-dot(wing,wing));
 float blush=(.12*pull+.035*uAct.w)*cheek+.204*warmth;
 float tissueNoise=texture2D(uRelief,(mottlingUV+.32*chart)/173.).z*2.-1.;
 float vermilion=lips*smoothstep(.013,.148,diffuseColor.r-diffuseColor.g);
 float furrow=texture2D(uRelief,vec2(chart.x+.033*chart.x*y+scatterPatch.y*.45,y*.245)/18.).z*2.-1.;
 diffuseColor.rgb*=1.+skinMask*(vec3(.04,.138,.184)*tissueNoise*(.33+.67*cheek)
                      +vermilion*vec3(.23,.27,.19)*furrow*closeDetail);
 diffuseColor.rgb*=1.+vec3(.026,-.027,.002)*skinMask*vermilion;
 float tint=cheek*(.044*scatterPatch.w+.074*scatterPatch.z)*closeDetail;
 diffuseColor.rgb*=1.+skinMask*(vec3(.23,-.37,-.32)*blush+vec3(.38,.88,1.)*tint);
 diffuseColor.rgb*=1.-vec3(.115,.186,.201)*crease;
 vec2 reliefSlope=(pore.rg*(.15+.081*cheek)+.053*scatterPatch.xy)*skinMask*closeDetail;
 reliefSlope+=jawZone*vec2(.166*sign(restMM.x)*ridgeD*cords,
   (.058+.162*uAct.w)*floorD*throat-.045*ridgeD*cords);
 reliefSlope+=.113*vec2(squeeze*arcD*sign(restMM.x),lift*eyeD)*skinMask*closeDetail;
 vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
 vec3 a=cross(dy,normal),b=cross(normal,dx);
 vec3 sx=a*dFdx(chart.x)+b*dFdy(chart.x),sy=a*dFdx(chart.y)+b*dFdy(chart.y);
 float scale=inversesqrt(max(1e-20,max(dot(sx,sx),dot(sy,sy))));
 normal=normalize(normal+(sx*reliefSlope.x+sy*reliefSlope.y)*scale);
 float noseSheen=1.-smoothstep(.36,1.,length(vec2(ax,y-30.)/vec2(12.,22.)));
 roughnessFactor=mix(roughnessFactor,.617-.15*lips-.116*noseSheen+.081*pore.w+.036*crease,skinMask);
 roughnessFactor=mix(roughnessFactor,.552,face*eye);
 roughnessFactor+=skinMask*(.062*vermilion*furrow*closeDetail-.054*warmth+.046*tissueNoise);
 diffuseColor.rgb*=1.+skinMask*(.191*min(0.,pore.z)+.014*cheek);
${hanHair}
${hanLobe}
 // Keep a projected sliver of the jacket off the side of the neck.
 float collar=smoothstep(1447.,1457.,restMM.y)*(1.-smoothstep(1478.,1506.,restMM.y));
 float spillNeck=collar*smoothstep(9.,22.,restMM.z)*(1.-smoothstep(42.,52.,ax));
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.492,.285,.194),spillNeck*(1.-rearCloth)*smoothstep(.26,.47,diffuseColor.g));
${hanJacket}
`
const hanDepth=cartilage+`
 exposed=max(exposed,skinMask);
 thin+=face*(.28*lips+.12*cheek+.39*(1.-smoothstep(1.,8.,length(vec2(ax-10.,y-25.)))));
`
const hanBounce=`
${hairGloss}
 // A very soft, light-dependent grazing return on fine facial hair.
 float angleFade=1.-saturate(dot(normal,normalize(vViewPosition)));
 float velvet=angleFade*angleFade*skinMask*(1.-lips)*(1.-.83*noseSheen);
 vec3 scatterLight=min(vec3(.84),totalDiffuse*.72+vec3(.03));
 outgoingLight+=vec3(.202,.132,.091)*velvet*scatterLight*(1.+pore.w*.39*closeDetail);
 outgoingLight+=skinMask*warmth*vec3(.019,.004,.003)*scatterLight;
 float hanShade=1.-smoothstep(.028,.57,totalDiffuse.g);
 float bounce=(.034+.238*uCabin)*(.35+.65*hanShade);
 outgoingLight+=diffuseColor.rgb*vec3(.982,1.009,1.05)*bounce*(.23+.77*max(exposed,eye*face));
 outgoingLight-=totalSpecular*skinMask*(.26+.34*lips*(1.-smoothstep(0.,1.8,abs(y))));
`

const applied=new WeakSet<T.MeshStandardMaterial>()
export function finishPortrait(mat:T.MeshStandardMaterial,windowLight={value:0},activity?:T.Vector4){
 const wetEye=mat.name==='Isol_Cornea'
 const locks=mat.name==='Han_Locks'
 const hair=mat.name==='Isol_Hair'
 const palms=mat.name==='Han_Detail'
 const shared=mat.name==='Isol_Skin'||palms
 const han=mat.name==='Han_Atlas'
 if(applied.has(mat)||(!shared&&!locks&&(!mat.map||(!han&&!hair&&!wetEye&&mat.name!=='Isol_Portrait'))))return
 applied.add(mat)
 const hook=mat.onBeforeCompile.bind(mat)
 const key=mat.customProgramCacheKey()+(locks?'|HanFibre':palms?'|HanHands':han?'|HanAtlas':hair?'|IsolHair':shared?'|IsolInterior':wetEye?'|IsolCornea':'|IsolSkin')
 mat.customProgramCacheKey=()=>key
 mat.onBeforeCompile=(shader,renderer)=>{
  hook(shader,renderer)
  shader.uniforms.uCabin=windowLight
  shader.fragmentShader='uniform float uCabin;\n'+shader.fragmentShader
  if(han||palms){
   shader.uniforms.uAct={value:activity??new T.Vector4(0,0,0,0)}
   shader.fragmentShader='uniform vec4 uAct;\n'+shader.fragmentShader
  }
  if(locks){
   const varying='varying vec2 loomUV;\n'
   shader.vertexShader=varying+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n loomUV=uv;')
   shader.fragmentShader=varying+shader.fragmentShader.replace('#include <normal_fragment_maps>',combed)
    .replace('#include <lights_fragment_begin>',fibres.replaceAll('vMapUv','loomUV'))
    .replace('#include <opaque_fragment>','outgoingLight-=.37*totalSpecular; outgoingLight+=uCabin*diffuseColor.rgb*.12;\n#include <opaque_fragment>')
   return
  }
  if(hair){
   mat.map!.anisotropy=Math.min(renderer.capabilities.getMaxAnisotropy(),4)
   shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_begin>',fibres)
     .replace('#include <opaque_fragment>','outgoingLight-=.51*totalSpecular; outgoingLight+=uCabin*diffuseColor.rgb*.135;\n#include <opaque_fragment>')
   return
  }
  if(!wetEye){
   const depth=palms?cartilage+'\n thin+=palmMask*(.09+.52*pad); exposed+=palmMask*.59;':han?hanDepth:shared?cartilage:faceDepth
   if(palms){
    const uv='varying vec2 handUV;\n'
    shader.vertexShader=uv+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n handUV=uv;')
    shader.fragmentShader=uv+shader.fragmentShader.replace('#include <normal_fragment_maps>',hands+tissue)
   }
   shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_begin>',direct(depth,han||palms?diffuseSkin:dermis))
   const rest='varying vec3 restMM;\n'
   shader.uniforms.uRelief={value:relief()}
   shader.vertexShader=rest+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n restMM=position*1000.;')
   shader.fragmentShader=rest+'uniform sampler2D uRelief;\n'+shader.fragmentShader
  }
  if(han){
   mat.map!.anisotropy=Math.min(renderer.capabilities.getMaxAnisotropy(),4)
   shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',hanSurface+tissue)
    .replace('#include <opaque_fragment>',hanBounce+'\n#include <opaque_fragment>')
   return
  }
  if(shared){
   const varying='varying float oral;\n'
   shader.vertexShader=varying+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    oral=float(abs(position.x)<.024&&abs(position.y-1.526)<.007&&position.z<-.05);
   `)
   shader.fragmentShader=varying+shader.fragmentShader
  }else if(wetEye){
   const axes='varying vec3 eyeAxisX; varying vec3 eyeAxisY;\n'
   shader.vertexShader=axes+shader.vertexShader.replace('#include <skinnormal_vertex>',`
     #include <skinnormal_vertex>
     eyeAxisX=normalize(normalMatrix*mat3(skinMatrix)*vec3(1.,0.,0.));
     eyeAxisY=normalize(normalMatrix*mat3(skinMatrix)*vec3(0.,1.,0.));
   `)
   shader.fragmentShader=axes+shader.fragmentShader
  }else{
   shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',skin)
  }
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',(palms?cavity+socketLight+'\n outgoingLight+=.59*totalSpecular*nail;\n':shared?cavity:wetEye?wet:scatter)+'\n#include <opaque_fragment>')
 }
}
