export const hanHair=/* glsl */ `
 // Hair fields in bind-space mm. The atlas shares skin and clothing;
 // restrict dark-pigment selection to the measured sweep over each temple.
 vec3 hairTangent=vec3(0.);
 float hairMask=0.,hairColour=0.,hairDetail=0.;
 {
   float scalpZ=restMM.z,scalpY=restMM.y;
   float hairline=scalpY+.47*scalpZ+.0017*ax*ax;
   float brown=1.-smoothstep(.087,.242,diffuseColor.g);
   float fringe=smoothstep(1596.,1607.,hairline)*smoothstep(1583.,1603.,scalpY);
   float back=smoothstep(43.,61.,scalpZ)*smoothstep(1504.,1563.,scalpY);
   float crown=smoothstep(1661.,1682.,scalpY);
   float cap=max(max(back,fringe)*brown,crown);
   float tail=smoothstep(1209.,1258.,scalpY)*(1.-smoothstep(1545.,1580.,scalpY))*
     smoothstep(65.,109.,scalpZ)*(1.-smoothstep(32.,61.,ax));
   hairMask=max(cap,tail*(1.-smoothstep(.175,.39,diffuseColor.g)));
   // Strands fan from the part, sweep across the temple and converge at
   // the tie. Behind the tie the curl follows a separate vertical contour.
   float partX=restMM.x-.66*sin(.096*scalpZ)-.38*sin(.32*scalpZ)-1.46;
   float bank=sqrt(partX*partX+25.);
   float along=mix(scalpZ+.36*bank,y,smoothstep(91.,137.,scalpZ));
   float radius=mix(67.,bank,smoothstep(4.,99.,scalpZ));
   float arc=atan(hairline-1607.,max(1.,radius))*75.;
   float wave=1.41*sin(.047*along+.21*arc)+.43*sin(.091*along-.47*arc+.7);
   float lockU=arc+wave+.71*sin(.37*arc-.024*restMM.x)+.039*restMM.x;
   // The tail tapers towards the knot. Use independent side and rear
   // coordinates to avoid stretching the image across the jacket seam.
   float tailU=restMM.x+.36*(scalpZ-109.)+12.*sin(.016*y+.34)+1.5*sin(.061*y+.13*restMM.x);
   tailU+=.87*sin(.075*scalpZ+.12*tailU);
   float pony=smoothstep(42.,76.,scalpZ)*(1.-smoothstep(1518.,1549.,scalpY));
   float comb=mix(lockU,tailU,pony);
   vec2 grad=vec2(dFdx(comb),dFdy(comb));
   float period=length(grad);
   if(hairMask>.001){
     vec3 across=a*grad.x+b*grad.y;
     float mag=dot(across,across);
     across*=inversesqrt(max(1e-20,mag));
     hairTangent=cross(normal,across);
     // A varying twist and width break up regularly spaced highlights.
     // Fade each scale before the projected frequency reaches Nyquist.
     float primary=sin(.60*comb+.68*sin(.52*comb)+.016*along);
     float veins=sin(.41*comb-.048*along)+.6*sin(.16*comb+.045*along);
     float group=sin(2.44*comb+1.12*veins+.08*along);
     float strand=sin(7.33*comb+.58*group+1.8*primary+.36*veins);
     float fine=sin(19.72*comb+1.31*group+.031*along+1.48*veins);
     primary*=1.-smoothstep(1.6,4.7,period);
     group*=1.-smoothstep(.53,1.43,period);
     strand*=1.-smoothstep(.16,.48,period);
     fine*=1.-smoothstep(.046,.17,period);
     hairColour=(.087*primary+.112*group+.212*strand+.23*fine)*(1.-.21*crown);
     hairDetail=(1.-smoothstep(1.2,3.9,period))*min(1.,mag*1e20);
     float reflectance=mix(clamp(.6+2.9*diffuseColor.g,.58,1.25),.81,crown*.89);
     float fringeTone=smoothstep(47.,71.,ax)*(1.-smoothstep(1.,54.,scalpZ));
     vec3 pigment=vec3(.081,.045,.031)*reflectance;
     float replacement=max(.31+.21*fringeTone,max(tail*.66,crown));
     vec3 albedo=mix(diffuseColor.rgb,pigment,replacement)*(1.+hairColour);
     float part=smoothstep(-68.,-54.,scalpZ)*(1.-smoothstep(-16.,12.,scalpZ))*crown;
     float root=abs(partX)+.42*strand+.25*group;
     albedo*=1.-.32*part*(1.-smoothstep(.8,8.,root));
     albedo=mix(albedo,vec3(.34,.193,.11),.55*part*(1.-smoothstep(.05,1.38,root))*hairDetail);
     diffuseColor.rgb=mix(diffuseColor.rgb,albedo,hairMask);
     normal=normalize(normal+across*hairMask*(.039*primary+.053*group+.076*strand+.054*fine));
     roughnessFactor=mix(roughnessFactor,.596-.058*hairColour,hairMask);
     skinMask*=1.-hairMask;
   }
 }
`

export const hairGloss=/* glsl */ `
 // A broad fibre highlight and a warmer displaced secondary lobe.
 // Weight by received light to keep the sheen subdued in shadow.
 #if NUM_DIR_LIGHTS > 0
 if(hairMask>.001){
   vec3 halfHair=directionalLights[0].direction+normalize(vViewPosition);
   halfHair*=inversesqrt(max(1e-8,dot(halfHair,halfHair)));
   float n=saturate(dot(normal,directionalLights[0].direction));
   float ridge=dot(hairTangent,halfHair)+.025*hairColour;
   float second=ridge+.17;
   vec3 glint=vec3(.049,.046,.046)*exp(-ridge*ridge*84.)
             +vec3(.029,.024,.022)*exp(-second*second*41.);
   vec3 light=min(directionalLights[0].color*.55,vec3(1.2))*smoothstep(.12,.63,n);
   vec3 sheen=glint*light*(.86+1.24*hairColour)*smoothstep(.001,.05,totalDiffuse.g);
   outgoingLight+=hairMask*(sheen*hairDetail-.36*totalSpecular);
 }
 #endif
`
