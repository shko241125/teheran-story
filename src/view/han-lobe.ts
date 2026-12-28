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
