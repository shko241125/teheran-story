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
   float tail=smoothstep(1481.,1493.,scalpY)*(1.-smoothstep(1545.,1580.,scalpY))*
     smoothstep(65.,109.,scalpZ)*(1.-smoothstep(32.,61.,ax));
   hairMask=max(cap,tail*(1.-smoothstep(.175,.39,diffuseColor.g)));
   // Strands fan from the part, sweep across the temple and converge at
   // the tie. Behind the tie the curl follows a separate vertical contour.
   float partX=restMM.x-.66*sin(.096*scalpZ)-.38*sin(.32*scalpZ)-1.46;
   // Use a rounded radial coordinate, with a low offset to keep the
   // contour moving over the brow. The two banks meet behind the part.
   float bank=sqrt(partX*partX+mix(13.,.32,smoothstep(36.,87.,scalpZ)));
   float along=mix(scalpZ+.69*bank,y,smoothstep(91.,137.,scalpZ));
   float radius=length(vec2(.91*bank,max(0.,60.-.68*scalpZ)));
   float rearZ=max(0.,scalpZ-71.);
   float arc=atan(hairline-1607.,radius)*78.+.31*rearZ*smoothstep(0.,22.,rearZ);
   float wave=.84*sin(.064*along+.17*arc)+.31*sin(.103*along-.34*arc+.7);
   float lockU=arc+wave+.48*sin(.28*arc-.041*restMM.x)+.018*restMM.x;
   // The tail tapers towards the knot. Use independent side and rear
   // coordinates to avoid stretching the image across the jacket seam.
   float tailU=restMM.x+.36*(scalpZ-109.)+12.*sin(.016*y+.34)+1.5*sin(.061*y+.13*restMM.x);
   tailU+=.87*sin(.075*scalpZ+.12*tailU);
   float pony=smoothstep(42.,76.,scalpZ)*(1.-smoothstep(1518.,1549.,scalpY));
   float comb=mix(lockU,tailU,pony);
   // Reuse the independent random alpha channel of the 256 px relief
   // tile. Each octave has its own length and mip footprint.
   // Derivatives live outside the mask so a mixed quad at the hairline
   // never reads undefined gradients.
   vec2 sweep=vec2(comb,along);
   // Short wisps drift across the broad sweep. Keep their derivatives
   // separate so grazing angles filter them at the correct scale.
   vec2 wisp=vec2(comb+.87*sin(.141*along+.22*comb)+.27*sin(.19*along-.64*comb),along-.12*comb);
   vec2 wx=dFdx(wisp),wy=dFdy(wisp);
   vec2 tx=dFdx(sweep),ty=dFdy(sweep);
   vec2 grad=vec2(tx.x,ty.x);
   float period=length(grad);
   if(hairMask>.001){
     vec3 across=a*grad.x+b*grad.y;
     float mag=dot(across,across);
     across*=inversesqrt(max(1e-20,mag));
     hairTangent=cross(normal,across);
     vec2 bundleRate=vec2(.29,.027)/256.;
     vec2 tuftRate=vec2(1.25,.082)/256.;
     vec2 strandRate=vec2(3.32,.142)/256.;
     vec2 fineRate=vec2(7.31,.27)/256.;
     float primary=textureGrad(uRelief,sweep*bundleRate,tx*bundleRate,ty*bundleRate).a*2.-1.;
     vec2 tufts=sweep+vec2(2.,177.);
     float group=textureGrad(uRelief,tufts*tuftRate,tx*tuftRate,ty*tuftRate).a*2.-1.;
     vec2 fibres=wisp+vec2(11.,-93.);
     float strand=textureGrad(uRelief,fibres*strandRate,wx*strandRate,wy*strandRate).a*2.-1.;
     float fine=textureGrad(uRelief,sweep*fineRate,tx*fineRate,ty*fineRate).a*2.-1.;
     hairColour=.109*primary+.152*group+.32*strand+.37*fine;
     hairDetail=(1.-smoothstep(1.2,3.9,period))*min(1.,mag*1e20);
     float reflectance=mix(clamp(.6+2.9*diffuseColor.g,.58,1.25),.81,crown*.89);
     float fringeTone=smoothstep(47.,71.,ax)*(1.-smoothstep(1.,54.,scalpZ));
     vec3 pigment=vec3(.081,.045,.031)*reflectance;
     float replacement=max(.31+.21*fringeTone,max(tail*.66,crown));
     vec3 albedo=mix(diffuseColor.rgb,pigment,replacement)*(1.+hairColour);
     float part=smoothstep(-68.,-54.,scalpZ)*(1.-smoothstep(-16.,12.,scalpZ))*crown;
     float root=abs(partX+.21*sin(.67*scalpZ))+.71*strand+.42*group+.34*primary+.32*fine;
     albedo*=1.-.32*part*(1.-smoothstep(.8,8.,root));
     albedo=mix(albedo,vec3(.34,.193,.11),.47*part*(1.-smoothstep(.03,1.51,root))*hairDetail);
     diffuseColor.rgb=mix(diffuseColor.rgb,albedo,hairMask);
     normal=normalize(normal+across*hairMask*(.043*primary+.069*group+.113*strand+.08*fine));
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
   vec3 sheen=glint*light*max(.12,.81+1.06*hairColour)*smoothstep(.001,.05,totalDiffuse.g);
   outgoingLight+=hairMask*(sheen*hairDetail-.36*totalSpecular);
 }
 #endif
`
