// A common rest-space projection gives the short hairs the same grain
// on the scalp and on the returning edge of the pinna. The root band
// curves away from the neck, breaking into sparse tapered tips.
export const nape=/* glsl */ `
 {
  float down=-behind.y-8.;
  float along=behind.z-.54*(behind.x-70.);
  float fan=along-.87*down+.012*down*down;
  float aa=max(.03,fwidth(fan));
  float border=down-.32*max(0.,along-38.);
  float band=smoothstep(29.,38.,along)*(1.-smoothstep(47.,62.,along))
            *smoothstep(29.,37.,behind.z)*smoothstep(48.,64.,behind.x)
            *smoothstep(-6.,-.3,down)*(1.-smoothstep(7.,16.,border));
  if(band>.001){
   vec2 strands=vec2(fan+.36*sin(.41*down+.23*fan)+.13*sin(.81*fan-.44*down),
                     fan+.4*sin(.51*down-.53*fan)+.23*down)*vec2(1.35,2.23);
   vec2 seed=fract(sin(floor(strands)*42.73)*812.31);
   vec2 reach=1.-smoothstep(vec2(1.),5.+9.*seed,vec2(border));
   vec2 width=.082*reach;
   vec2 dist=abs(fract(strands)-.19-.62*seed);
   vec2 fibre=1.-smoothstep(width-aa,width+aa,dist);
   float root=1.-smoothstep(-1.,6.,border);
   float rootShade=.37*root+dot(reach*fibre,vec2(.38,.21))*(1.-smoothstep(.14,.59,aa));
   diffuseColor.rgb*=1.-band*rootShade;
  }
 }
`

// The original atlas projects a thin strip of the lobe onto the neck.
// The soft contact shadow follows the bone in bind-space millimetres.
export const hanLobe=`
 vec3 hollow=(vec3(ax,restMM.yz)-vec3(58.,1555.,24.))/vec3(19.,19.,20.);
 hollow.z-=.32*hollow.y;
 float contact=1.-smoothstep(.31,1.,dot(hollow,hollow));
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.229,.113,.076),contact);
 roughnessFactor=mix(roughnessFactor,.86,contact);
 // The captured lobe folds back through the side of the jaw. Broaden
 // the skin response over that strip to diffuse the hard scan shadow.
 vec3 under=(vec3(ax,restMM.yz)-vec3(59.,1549.,13.))/vec3(10.,6.,12.);
 float turn=1.-smoothstep(.23,1.,dot(under,under));
 skinMask=max(skinMask,.88*turn);
 vec3 behind=vec3(ax,restMM.y-1574.,restMM.z);
${nape}
`

// The scan has two discontinuous UV islands at the back of the neck.
// Resolve the overlapping lining and skin by radius, then carry short
// hairs across both islands in the same rest-space chart.
export const hanNape=/* glsl */ `
 {
  float h=restMM.y,z=restMM.z;
  float patchWeight=napeArea*smoothstep(1.,27.,z);
  // Explicit derivatives outside the branch for reliable mobile mip levels.
  float comb=around+.005*restMM.x*(h-1518.);
  vec2 sweep=vec2(comb,h);
  vec2 du=dFdx(sweep),dv=dFdy(sweep);
  if(patchWeight>.001){
   float radius=length(vec2(ax,z-32.));
   float rim=radius-52.-.13*(h-1482.);
   float lining=max((1.-smoothstep(1474.,1481.,h))*smoothstep(44.,63.,z),
                    smoothstep(-1.,2.,rim)*(1.-smoothstep(1486.,1492.,h)));
   float edge=smoothstep(1481.,1498.,h);
   float weight=patchWeight*mix(1.,smoothstep(30.,57.,z),edge);
   // A narrow return on the rolled rim, fading out below a pixel.
   float thread=(1.-smoothstep(.21,.4+collarAA,abs(binding+2.)))*closeDetail;
   vec3 trim=knit*(1.+.12*thread+.056*scatterPatch.a*closeDetail);
   float contactShade=.28*smoothstep(-12.,.8,rim)*(1.-edge);
   vec3 skin=vec3(.461,.266,.185)*(1.-contactShade+.11*tissueNoise+.16*pore.z*closeDetail+.05*scatterPatch.a);
   // Sweep towards the tie. A coarse tuft changes the root contour and
   // finer fibres taper off independently in the shadow below.
   float rise=h-1516.+.57*(z-65.)+1.4*sin(.39*comb)+1.7*sin(.179*comb+.41);
   float cover=smoothstep(-13.,10.,rise);
   float fade=1.-smoothstep(.53,1.8,length(vec2(du.x,dv.x)));
   if(fade>0.&&rise>-30.){
    vec2 uv=sweep+vec2(.83*sin(.147*h+.19*comb)+.34*sin(.28*h-.38*comb),0.);
    vec2 rate=vec2(3.2,.114)/256.;
    float grain=textureGrad(uRelief,uv*rate,du*rate,dv*rate).a*2.-1.;
    vec2 fine=vec2(5.9,.23)/256.;
    vec2 wisp=sweep+vec2(.73*sin(.24*h+.45*comb)+.19*h,0.);
    float stray=textureGrad(uRelief,wisp*fine,du*fine,dv*fine).a*2.-1.;
    cover=mix(cover,smoothstep(-13.,10.,rise+8.7*grain+7.4*stray),fade);
    hairColour=mix(hairColour,.41*grain+.39*stray,weight*fade);
   }
   vec3 root=vec3(.051,.029,.022)*(1.+hairColour);
   vec3 colour=mix(skin*(1.-.46*smoothstep(-19.,4.,rise)),root,cover);
   diffuseColor.rgb=mix(diffuseColor.rgb,mix(colour,trim,lining),weight);
   roughnessFactor=mix(roughnessFactor,mix(.651,.79,lining),weight);
   hairMask=mix(hairMask,cover*(1.-lining),weight);
   skinMask=mix(skinMask,(1.-cover)*(1.-lining),weight);
  }
 }
`
