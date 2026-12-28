// The Detail mesh contains more than the hands. Keep all new shading
// inside the bare skin between the cuff and the fingertips. Coordinates
// are in bind-space mm, so the fine marks travel with the bent phalanges.
export const hands=/* glsl */ `
 #include <normal_fragment_maps>
 // The wristband shares the detail mesh. Narrow welt shading stays
 // attached to the rolled hem on both sides of a steering reversal.
 float cuffY=restMM.y;
 float seamWidth=max(.55,fwidth(cuffY));
 if(abs(restMM.x)>188.&&cuffY>832.&&cuffY<895.){
  float seamFade=1.-smoothstep(1.4,3.6,seamWidth);
  float thread=1.-smoothstep(.34,.7+seamWidth,abs(cuffY-883.));
  float piping=1.-smoothstep(.5,1.3+seamWidth,abs(cuffY-886.));
  diffuseColor.rgb*=1.+seamFade*(.08*thread-.14*piping);
  roughnessFactor+=.06*seamFade*piping;
 }
 float palmMask=smoothstep(180.,199.,abs(restMM.x))*(1.-smoothstep(819.,831.,restMM.y));
 float nail=palmMask*smoothstep(.13,.87,handUV.x);
 float fold=palmMask*(1.-handUV.y);
 float pad=(1.-smoothstep(736.,765.,restMM.y))*(1.-nail);
 vec2 palmUV=vec2(-restMM.z+.39*abs(restMM.x),restMM.y);
 vec2 du=dFdx(palmUV),dv=dFdy(palmUV);
 float pitchMM=length(abs(du)+abs(dv));
 float visiblePalm=palmMask*(1.-smoothstep(.58,2.14,pitchMM));
 vec4 skinGrain=texture2D(uRelief,palmUV/14.)*2.-1.;
 vec2 ridges=texture2D(uRelief,palmUV/vec2(41.,8.8)).xy*2.-1.;
 vec3 dpdx=dFdx(-vViewPosition),dpdy=dFdy(-vViewPosition);
 vec3 a=cross(normal,dpdx),b=cross(dpdy,normal);
 vec3 sx=b*du.x+a*dv.x,sy=b*du.y+a*dv.y;
 // Use the sculpted ring data to anchor the main grooves and the
 // cuticle. Take derivatives before branching to preserve quad coherence.
 vec2 foldSlope=vec2(dFdx(fold),dFdy(fold));
 vec2 plateSlope=vec2(dFdx(nail),dFdy(nail));
 vec2 slope=mix(skinGrain.xy*.116+ridges*vec2(.024,.08),ridges*vec2(.026,.006),nail)*visiblePalm;
 diffuseColor.rgb*=mix(vec3(1.),vec3(.962,.882,.842),palmMask);
 diffuseColor.rgb*=1.-vec3(.14,.20,.21)*fold;
 roughnessFactor=mix(roughnessFactor+.052*fold+.084*visiblePalm*skinGrain.w,
                     .31+.028*ridges.x,nail);
 if(visiblePalm>.001){
  float x=abs(restMM.x),h=restMM.y,z=restMM.z;
  // Measured joint centres. Pick the nearest crease and taper its
  // influence before the midpoint, keeping the shaft between folds clear.
  vec3 band=step(vec3(-38.8,-20.45,-2.7),vec3(z));
  float mid=740.1+dot(band,vec3(-2.7,2.,8.6));
  float end=721.2+dot(band,vec3(-3.3,3.7,11.3));
  float side=z+48.-dot(band,vec3(18.4,18.3,17.2));
  float thumb=(1.-smoothstep(229.,238.,x))*(1.-smoothstep(-52.,-44.,z))*smoothstep(756.,771.,h);
  float top=mix(765.+1.4*sin(.109*z),779.-.29*(x-220.),thumb);
  float distal=1.-step((end+mid)*.5,h);
  float base=step((mid+top)*.5,h);
  float center=mix(mix(mid,end,distal),top,base);
  float lateral=mix(side,x-220.,thumb);
  float slopeY=h-center+.13*lateral-.28*sin(lateral*.48)-.017*lateral*lateral+.21*sin(center+z*.21);
  float back=mix(smoothstep(240.,249.,x-4.*base+3.*distal),1.-smoothstep(-63.,-55.,z),thumb);
  float edgeFade=1.-smoothstep(4.,8.25,abs(lateral));
  float creaseBand=visiblePalm*(1.-nail)*back*edgeFade*(1.-smoothstep(4.9,7.1,abs(h-center)));
  float shoulder=1.-smoothstep(1.,7.1,abs(slopeY));
  // The skin over the high point grows tighter when the wheel is
  // gripped. Shallow interrupted arcs accompany the deeper fold.
  vec2 strain=restMM.x<0.?uGrip.xz:uGrip.yw;
  float squeeze=clamp(strain.x+.21*abs(strain.y),0.,1.);
  float pressure=handLoad*visiblePalm*(1.-nail);
  // Skin over the knuckles stretches across a closed fist. Move only
  // the shallow creases. Nail plates and the principal joint stay fixed.
  float tension=squeeze*(.61+.39*handLoad);
  float glide=(.41*tension+.19*strain.y)*(1.-distal*.53);
  float clearLine=1.-smoothstep(.24,1.10,pitchMM);
  float width=.27+.21*(1.-distal)+min(.36,pitchMM*.42);
  float t=slopeY+.17*sin(z*1.2+center*.41)+.08*skinGrain.z;
  vec3 arc=vec3(t,t-1.67-.085*lateral-glide,t+1.85-.052*lateral+.64*glide)/width;
  vec3 section=1.-smoothstep(vec3(.09),vec3(1.45),abs(arc));
  vec3 strength=vec3(.87,.49,.52)*(.87+.13*ridges.x)*creaseBand*clearLine*(1.-.23*base);
  float fine=dot(strength,section);
  slope.y+=dot(strength,arc*section)*(.205-.061*handLoad);
  // A higher, softer crest across the metacarpal tapering to a
  // narrow tendon towards the wrist. The four tendon paths converge.
  float fan=1.-.39*smoothstep(769.,823.,h);
  float lane=(z+18.)/fan-18.;
  vec3 path=step(vec3(-39.5,-20.5,-2.),vec3(lane));
  float offset=lane+49.-dot(path,vec3(19.,19.,18.));
  float tendon=(1.-smoothstep(0.,6.,abs(offset)))*smoothstep(762.,775.,h)
     *(1.-smoothstep(789.,823.,h))*smoothstep(242.,251.,x)*visiblePalm;
  slope.x-=(.027+.024*tension)*offset*tendon;
  slope.y+=.048*tension*slopeY*shoulder*creaseBand;
  float crest=shoulder*creaseBand;
  float skin=visiblePalm*(1.-nail);
  diffuseColor.rgb*=1.+skin*(.191*skinGrain.z+.041*skinGrain.w)+.046*tendon;
  diffuseColor.rgb*=1.+crest*vec3(.049,-.049,-.056)-fine*vec3(.178,.229,.234);
  diffuseColor.rgb*=1.+pressure*vec3(.051,.088,.081)*(.38+.62*creaseBand*shoulder);
  diffuseColor.rgb*=1.+tension*crest*vec3(.038,.066,.068)+.039*tension*tendon;
  roughnessFactor+=.051*fine-.055*pressure-(.043+.047*tension)*crest;
  // The plate and the nail bed share vertices. The measured base of
  // each plate places its pale half-moon inside the existing cuticle.
  float bed=mix(710.8+dot(band,vec3(-3.1,4.7,12.8)),770.2,thumb);
  float transverse=mix(side+dot(band,vec3(.8,.25,.4))-.95,x-213.,thumb);
  float moon=length(vec2(transverse*.25,(h-bed-.23)*.52));
  float pale=nail*(1.-smoothstep(.79,1.43,moon))*clearLine;
  float rim=4.*nail*(1.-nail);
  diffuseColor.rgb*=1.-rim*vec3(.021,.143,.156)+nail*vec3(.012,.044,.055);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.91,.713,.654),pale*.28);
  roughnessFactor+=.066*rim-.039*nail*clearLine;
  slope.x+=.009*transverse*nail*clearLine;
  vec2 indent=(.101*foldSlope-.074*plateSlope)*visiblePalm;
  vec3 relief=sx*slope.x+sy*slope.y+b*indent.x+a*indent.y;
  normal=normalize(normal+relief*inversesqrt(max(1e-20,max(dot(sx,sx),dot(sy,sy)))));
 }
`
