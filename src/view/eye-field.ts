/** Shared by the skinned actor and the standalone WebGL instrument.
 * The optical frame looks out of the eye along +Z. All lengths are mm.
 * The refracting surface and the opaque pigment have different curvatures. */
export const eyeField=/* glsl */ `
float hanDisc(float d,float aa){
 return 1.-smoothstep(-aa,aa,d);
}
float hanHash(float i){
 vec3 p=fract(vec3(i)*vec3(.2137,.1431,.0973));
 p+=dot(p,p.yzx+17.23);
 return fract((p.x+p.y)*p.z);
}
// Wrap the last cell back to zero so the radial ridges have no seam.
float hanWheel(float turn,float count){
 float cell=fract(turn)*count;
 float t=fract(cell);
 return mix(hanHash(floor(cell)),hanHash(mod(floor(cell)+1.,count)),t*t*(3.-2.*t));
}
float hanPane(vec2 p,vec2 span,float aa){
 vec2 d=abs(p)-span+.064;
 float sd=length(max(d,0.))+min(max(d.x,d.y),0.)-.064;
 return hanDisc(sd,aa);
}
vec2 hanTrace(vec2 surfaceXY,vec3 viewer){
 // Trace one optical path into a recessed plane. Fade the spherical cap
 // into the sclera before its tangent, where the ray would be unstable.
 float rho=length(surfaceXY);
 float cap=sqrt(max(1.,8.35*8.35-rho*rho));
 vec3 n=normalize(vec3(surfaceXY,cap));
 vec3 ray=refract(-viewer,n,1./1.376);
 float distanceMM=max(0.,cap-5.88);
 return surfaceXY+ray.xy*(distanceMM/max(.28,-ray.z));
}
struct HanOptics{
 vec3 pigment;
 vec3 reflection;
 float white;
 float rim;
};
// Distances to the actual animated rim, positive inside the opening.
// The inner row of the upper lid extends 0.4 mm below its lash line.
vec2 hanAperture(vec2 p,vec2 margins,float side){
 float x=side*p.x/14.2;
 float arc=pow(max(0.,1.-x*x),.76);
 float y=p.y+1.54-1.33*x;
 return vec2((4.93+margins.x)*arc-.40-y,y+(2.84-.95*margins.y)*arc);
}
// Surface coordinates are in the gaze frame. The two aperture edges and
// tear film live in the head frame, so only the pigment follows the iris.
HanOptics hanOptics(vec2 surfaceXY,vec3 viewer,vec2 socketXY,vec2 opening,float rimPixel,
                    float side,float pupil,float key,float pixelMM){
 float aa=clamp(pixelMM*.53,.018,1.6);
 float closeUp=1.-smoothstep(.45,1.85,pixelMM);
 float arcX=side*socketXY.x/14.2;
 float overhang=1.-smoothstep(-.15,4.7,opening.x);
 float duct=smoothstep(7.2,14.,abs(socketXY.x));
 float inner=smoothstep(.54,.95,-arcX);

 vec2 pigmentXY=hanTrace(surfaceXY,viewer);
 float r=length(pigmentXY);
 float limbus=hanDisc(r-5.72,max(.105,aa));
 float iris=hanDisc(r-5.19,max(.14,aa));
 float inside=hanDisc(r-pupil,max(aa,.062));
 float shade=1.-smoothstep(-3.9,3.9,socketXY.y);
 float edge=1.-smoothstep(.08,1.4,abs(r-5.25));
 vec3 brown=mix(vec3(.033,.015,.011),vec3(.116,.047,.021),shade);
 if(iris>.0&&inside<1.&&closeUp>0.){
  float angle=atan(pigmentXY.y,pigmentXY.x+.00001)*.159154943+.19*side;
  float range=clamp((r-pupil)/(5.45-pupil),0.,1.);
  float sector=hanWheel(angle,21.);
  float rays=angle+.009*(sector-.5)*sin(6.28*range);
  float split=hanWheel(rays+range*.008,69.);
  float fibre=hanWheel(rays-range*.003,157.);
  float fine=1.-smoothstep(.042,.162,pixelMM);
  float band=exp(-pow(abs(range-.31-.17*(sector-.5))/.107,2.));
  float relief=.9+.36*(sector-.5)+.58*(split-.5)+.53*fine*(fibre-.5);
  // Branching folds resolve only in the macro view.
  float micro=1.-smoothstep(.018,.078,pixelMM);
  if(micro>0.){
   float grain=hanWheel(rays+.004*split+.0015*sin(range*15.+sector*2.),384.);
   float thread=hanWheel(rays+.001*fibre-.003*range,727.);
   float folds=hanWheel(angle+.0015*grain,33.);
   float rings=cos(74.*range+sector*2.4+1.6*folds)*smoothstep(.53,.78,range);
   float border=.36+.24*(sector-.5)+.16*(folds-.5)+.066*(fibre-.5);
   float pit=(range-border+.075)/(.018+.127*folds);
   float ridge=(range-border-.066)/.036;
   float crypt=exp(-pit*pit)*smoothstep(.52,.93,split+.28*(grain-.5));
   relief+=micro*(.69*(grain-.5)+.33*(thread-.5)+.14*rings+.32*exp(-ridge*ridge)-.71*crypt);
   brown*=mix(vec3(1.),vec3(.84,.66,.59),micro*(1.-smoothstep(.06,.39,range)));
  }
  brown*=mix(1.,max(.14,relief),closeUp);
  brown+=vec3(.046,.023,.006)*band*closeUp*(.18+.82*split);
 }
 brown*=1.-.39*edge;
 vec3 ink=mix(vec3(.012,.008,.009),brown,iris);
 ink=mix(ink,vec3(.006,.0038,.0055),inside);
 // Two off-axis vessels taper away before the limbus.
 float scatter=smoothstep(5.75,12.4,r)*(1.-smoothstep(.09,.4,pixelMM));
 float veinY=socketXY.y+.82+side*.32*sin(socketXY.x*1.13)+.15*sin(2.9*socketXY.x);
 float vessels=(hanDisc(abs(veinY)-.048,aa)+.53*hanDisc(abs(veinY+1.26+.103*socketXY.x)-.034,aa))*scatter;
 vec3 shell=mix(vec3(.547,.506,.484),vec3(.364,.208,.181),.55*duct+.34*inner);
 shell*=vec3(1.,1.-.125*vessels,1.-.116*vessels);
 HanOptics field;
 field.white=1.-limbus;
 field.pigment=mix(shell,ink,limbus)*(1.-.32*overhang-.21*duct);
 // A broad studio window and a second, warmer return on the clear cap.
 vec2 g=surfaceXY-viewer.xy*4.7-vec2(key,1.38);
 float pane=hanPane(g,vec2(.47,.246),aa+.121);
 pane*=.48+.52*smoothstep(.022,.086+aa,abs(g.x+.19));
 float glint=exp(-dot(g,g*vec2(1.5,3.6)));
 vec2 fill=surfaceXY-viewer.xy*3.85+vec2(key,1.82);
 float reflected=exp(-dot(fill,fill*vec2(.94,6.2)));
 // The contact band widens near the inner canthus. Integrate its
 // narrow centre over the footprint normal to the curved edge.
 float gap=opening.x+opening.y;
 float width=.092+.079*inner+.031*(1.-smoothstep(1.,4.,gap));
 float filtered=sqrt(width*width+.22*rimPixel*rimPixel);
 float film=(opening.y-.199-.068*inner)/filtered;
 float catchment=.24+.76*exp(-pow(abs(socketXY.x-viewer.x*6.+2.2)*.15,2.));
 float wet=exp(-film*film)*width/filtered*catchment*(1.-.49*duct);
 float rimShade=1.-smoothstep(-.06,.76+aa,opening.y);
 field.pigment=mix(field.pigment,vec3(.394,.167,.127),.21*rimShade*field.white);
 field.reflection=vec3(.93,1.,1.1)*((.56*pane+.25*glint)*(1.-.73*overhang)+.325*wet)
                 +vec3(.096,.070,.041)*reflected*limbus;
 field.reflection*=closeUp*smoothstep(.07,.92,gap)*smoothstep(-.15,.36,opening.x);
 field.rim=(1.-.37*overhang)*(1.-.27*duct)*(1.-.18*rimShade);
 return field;
}
`
