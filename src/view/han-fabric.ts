export const hanJacket=/* glsl */ `
// Bind-space tailoring in millimetres. A fitted jacket shares its source
// atlas with skin and hair, so only alter the rose fabric below the neck.
{
 float h=restMM.y;
 float z=restMM.z;
 float u=ax;
 float cuff=smoothstep(168.,192.,u);
 float edge=smoothstep(997.-138.*cuff,1007.-138.*cuff,h)*(1.-smoothstep(1425.,1450.,h));
 // Preserve the ponytail where it hangs over the back yoke and keep
 // all neck and wrist skin outside the finish.
 float rose=smoothstep(.16,.36,diffuseColor.r)*smoothstep(-.099,-.008,diffuseColor.b-diffuseColor.g);
 float underarm=smoothstep(89.,112.,u)*smoothstep(1213.,1240.,h)*(1.-smoothstep(1333.,1367.,h));
 float cloth=edge*max(rose,underarm)*(1.-neck);
 float rear=smoothstep(-79.,5.,z-111.*smoothstep(1260.,1490.,h));
 // Clamp the width at disjoint surfaces so a single quad at a
 // silhouette cannot spread a zipper across the garment.
 vec3 fabricDx=dFdx(restMM),fabricDy=dFdy(restMM);
 float fw=clamp(length(abs(fabricDx)+abs(fabricDy))*.45,.08,6.5);
 float seamFade=1.-smoothstep(1.7,5.8,fw);
 float fineFade=1.-smoothstep(.59,1.85,fw);
 float tube=smoothstep(158.,177.,u)*smoothstep(1218.,1270.,h)*(1.-smoothstep(1344.,1383.,h));

 // Raglan shoulders, contoured side panels and low back yoke.
 float narrowing=1.-smoothstep(1103.,1328.,h);
 float shoulder=smoothstep(1302.,1468.,h);
 float panel=u-(128.-39.*narrowing-71.*shoulder+17.*(1.-smoothstep(995.,1134.,h)));
 float torso=1.-smoothstep(144.,166.,u);
 // The seam follows the lower angle of each shoulder blade.
 float yoke=h-(1291.+.0021*u*u+12.*smoothstep(50.,124.,u));
 vec4 drape=restMM.x<0.?uDrape[0]:uDrape[1];
 float reach=drape.x,raise=drape.y,twist=drape.z,closeArm=drape.w;
 float spine=rear*(1.-smoothstep(2.,33.,u))*smoothstep(1025.,1130.,h)*(1.-smoothstep(1370.,1440.,h));
 float bladeU=u-80.-.17*(h-1320.)-6.*reach;
 float scapular=.18*rear*clothLobe(bladeU/49.)*clothLobe((h-1320.-6.*raise)/66.);
 float backPanel=rear*torso*smoothstep(1006.,1039.,h)*(1.-smoothstep(1404.,1436.,h));
 // Follow the outside of the sleeve, clear of its compressing inner pad.
 // Keep the seam parallel to each shaft, with a continuous transition
 // at the elbow. A curved longitudinal stripe can read as a bowed arm.
 float lineAxis=219.8-mix(.084,.117,smoothstep(1040.,1140.,h))*(h-1093.);
 float rail=u-lineAxis-11.5*smoothstep(850.,970.,h);
 float reflec=1.-smoothstep(1.-fw,1.8+fw,abs(rail-6.45));
 float shoulderArc=h-1359.+(u-180.)*.7;
 float hem=h-1017.+.00024*u*u;
 float sleeve=cuff*(1.-smoothstep(1282.,1355.,h));
 float yokeMask=rear*torso*(1.-smoothstep(-5.,0.,panel));
 float side=(1.-smoothstep(148.,185.,u))*smoothstep(-1.-fw,2.+fw,panel);
 float outer=sleeve*smoothstep(-1.-fw,2.+fw,rail);
 float highBack=yokeMask*smoothstep(-1.-fw,1.+fw,yoke);
 float keyline=min(min(abs(panel)+40.*(1.-torso),abs(yoke)+30.*(1.-yokeMask)),
                   min(abs(rail)+50.*(1.-sleeve),abs(hem)+50.*(1.-torso)));
 float seam=(1.-smoothstep(.53-fw,1.02+fw,keyline))*seamFade;
 float trim=(1.-smoothstep(.6-fw,1.2+fw,abs(keyline-2.45)))*seamFade;
 float welt=(1.-smoothstep(1.4-fw,3.9+fw,keyline))*seamFade;
 // Bonded reflective strips on the lower back and upper arms.
 float accent=rear*torso*(1.-smoothstep(1.04-fw,2.18+fw,abs(hem-36.)))*(1.-smoothstep(20.,23.,u));
 float angled=abs(shoulderArc+28.);
 float strap=tube*(1.-smoothstep(4.-fw,5.5+fw,angled))*smoothstep(178.,204.,u);
 float piping=sleeve*reflec*(1.-smoothstep(1191.,1201.,h));
 piping*=.52*smoothstep(34.,81.,abs(h-1093.));

 // Centre zip opens into the vest. Stagger individual teeth in close-up.
 float collarSplit=max(0.,h-1306.);
 float centre=restMM.x+2.6;
 float zipX=abs(centre)-collarSplit*(.19+.00086*collarSplit);
 float slit=(1.-rear)*(1.-smoothstep(1410.,1427.,h));
 float tape=slit*(1.-smoothstep(4.1-fw,6.2+fw,abs(zipX)));
 float placket=slit*(1.-smoothstep(.74-fw,1.59+fw,abs(abs(zipX)-5.9)))*seamFade;
 float enamel=tape*(1.-smoothstep(1.15-fw,2.28+fw,abs(zipX)))*seamFade;
 float tooth=cos(h*2.52+1.55*sign(centre))*(1.-smoothstep(.28,.97,fw));
 // Rounded metal pull, a recessed slot and a collar at the top stop.
 vec2 loopD=max(vec2(abs(centre+.04*(h-1296.))-2.1,abs(h-1296.)-7.4),vec2(0.));
 float slider=slit*seamFade*(1.-smoothstep(1.6-fw,2.45+fw,length(loopD)));
 float stop=slit*seamFade*(1.-smoothstep(-fw,1.+fw,max(abs(centre)-5.,abs(h-1307.)-3.1)));
 float inset=slider*(1.-smoothstep(-fw,.74+fw,max(abs(centre-.23)-1.4,abs(h-1293.)-4.2)));

 // The fine ribs dissolve before crossing the sampling limit.
 float shirt=slit*(1.-smoothstep(-6.,-3.15,zipX));
 float ribPhase=(u+.28*z)*6.1+.33*h;
 float innerPhase=centre*2.65;
 float yarn=sin(ribPhase)*(1.-smoothstep(1.,3.,fwidth(ribPhase)));
 float ribs=mix(yarn,sin(innerPhase)*(1.-smoothstep(1.,3.,fwidth(innerPhase))),shirt);
 float stitch=sin(h*1.93+.78*u)*(1.-smoothstep(.41,1.07,fw));
 float thread=trim*(.82+.18*stitch);
 // Use the same knit across the inside of the hinge. Strong contrast
 // between the two panels otherwise reads as a cut in the elbow.
 float inseam=clothLobe((h-1093.)/81.)*sleeve*(1.-smoothstep(-11.,22.,z));
 float panelShade=max(side,.72*outer)*(1.-.82*inseam);
 seam*=1.-.92*inseam;
 thread*=1.-.92*inseam;
 // A mottled patch of the source atlas near the armholes is nearly
 // neutral. Pull it toward the surrounding pink while retaining shading.
 float fray=(1.-shirt)*max(smoothstep(-.132,-.038,diffuseColor.g-diffuseColor.r),
                           underarm*smoothstep(-.194,-.073,diffuseColor.g-diffuseColor.r));
 vec3 base=mix(diffuseColor.rgb,vec3(.761,.521,.576)*mix(1.,.35+.77*diffuseColor.r,underarm),fray*.77);
 // Reduce the photographed underarm shadow. The bent sleeve still
 // receives directional lighting and the real shadow of the upper arm.
 float hollow=length((vec3(u,h,z)-vec3(138.,1267.,-26.))/vec3(50.,63.,78.));
 base=mix(base,max(base,vec3(.653,.401,.474)),.64*(1.-smoothstep(.05,1.28,hollow)));
 // Remove the old atlas crease crossing the rear axillary fold.
 float hollowBack=length((vec3(u,h,z)-vec3(143.,1300.,59.))/vec3(42.,63.,75.));
 base=mix(base,max(base,vec3(.586,.363,.424)),.84*(1.-smoothstep(.21,1.36,hollowBack)));
 // Suppress the photographed gathers under the ribs and beside
 // the waistband. Retain the trim and the exposed white base layer.
 float stretch=smoothstep(998.,1040.,h)*(1.-smoothstep(1320.,1416.,h));
 float armFit=smoothstep(153.,185.,u)*smoothstep(913.,977.,h);
 float jersey=max(armFit,stretch)*(1.-shirt);
 base=mix(base,vec3(.778,.520,.575),jersey*.75);
 vec3 knit=base*mix(vec3(1.04,.91,.942),vec3(1.),shirt);
 knit*=1.-panelShade*vec3(.116,.216,.146)-vec3(.038,.076,.048)*highBack;
 // Broad knitted panels follow the lumbar columns and the curve
 // of the obliques. They remain in material space during a turn.
 float span=33.+10.*(1.-smoothstep(980.,1160.,h));
 float column=clothLobe((u-span)/41.)*clothLobe((h-1130.)/181.);
 float gusset=clothLobe((panel-25.)/51.)*clothLobe((h-1136.)/189.);
 knit*=1.-.043*spine+.052*scapular+backPanel*(.041*column-.029)-.071*gusset;
 // Light falloff on the medial sleeve is strongest close to the ribs.
 float medial=1.-smoothstep(157.,202.,u+.12*(h-1260.));
 knit*=1.-armFit*(.055+.06*medial)*clothLobe((h-1220.)/165.);
 knit*=1.+.045*ribs-.339*seam+.219*thread-.047*welt-.16*placket;
 knit=mix(knit,vec3(.685,.414,.431),tape*.39);
 knit=mix(knit,vec3(.793,.643,.638)*(.89+.18*tooth),enamel);
 float satin=max(stop,slider-inset);
 knit*=1.-.51*inset;
 float spec=.62+.34*sin(centre*.9+.51)*fineFade;
 knit=mix(knit,vec3(.974,.848,.806)*spec,satin);
 knit=mix(knit,vec3(.94,.934,.864),max(max(accent,.64*strap),.46*piping)*.89*seamFade);
 // Diffuse occlusion at fabric contact fades with the bend. Keep the
 // outer elbow and the resting arm clear of a painted crease.
 float compression=clothBend*inseam*clothLobe((h-1093.)/49.);
 knit*=1.-vec3(.21,.28,.25)*compression;
 diffuseColor.rgb=mix(diffuseColor.rgb,knit,cloth);
 roughnessFactor=mix(roughnessFactor,.729-.084*panelShade-.089*thread-.25*satin-.195*enamel+.034*ribs,cloth);

 // Recover a small relief gradient in view space, following the deformed
 // jacket on the arms as well as the body. Suppress derivatives at edges.
 // Differentiate the unfiltered profile only. Derivatives of fwidth()
 // terms are undefined, so apply pixel footprint and fabric masks last.
 float liftMM=.47*(1.-smoothstep(1.4,3.9,keyline))-.33*(1.-smoothstep(.53,1.02,keyline))
             +.19*(1.-smoothstep(.6,1.2,abs(keyline-2.45)))
             +slit*(.51*(1.-smoothstep(4.1,6.2,abs(zipX)))+.53*(1.-smoothstep(1.15,2.28,abs(zipX)))
                    +1.1*(1.-smoothstep(1.6,2.45,length(loopD))));

 // The jacket gathers on the inside of each elbow and the low side
 // panels. Distances below are in rest mm so hems never swim with motion.
 liftMM*=1.-.85*inseam;
 liftMM+=backPanel*(1.24*column+1.35*scapular)-.59*spine;
 vec2 tucks=vec2(0.);
 // Cloth gathers behind a retracted shoulder. The front is compressed
 // on reaching instead. The two sides settle at different times.
 if(h>1025. && h<1425. && u>16.){
   float gate=smoothstep(16.,62.,u)*(1.-smoothstep(153.,208.,u));
   float load=rear*max(-reach,0.)+(1.-rear)*max(reach,0.);
   float rim=clothLobe((u-141.-.21*(h-1270.))/39.);
   float pitHold=gate*rim*(.046+.43*load+.12*max(closeArm,0.))*
     smoothstep(1140.,1250.,h)*(1.-smoothstep(1320.,1410.,h));
   // The solver supplies signed fabric lift and slip along the spine
   // in mm. Compression bunches the fabric above a contact patch.
   float shear=clamp(seamMotion.y,-2.,2.);
   float squeeze=smoothstep(.03,.19,-seamMotion.x);
   float hinge=h-1271.+1.8*shear+.37*(u-136.)+.19*z+6.*twist-9.*raise;
   hinge+=.0031*(z-12.)*(z-12.);
   // The centre of the gusset flattens against the moving arm.
   // Shorten the valley there and keep two broad, separate walls.
   float pitCentre=clothLobe((z-9.)/44.)*clothLobe((u-148.)/28.);
   pitHold*=1.-.64*pitCentre;
   tucks+=pressFold(hinge+.0019*bladeU*bladeU,11.4)*pitHold;
   tucks+=pressFold(hinge-16.-.15*bladeU,7.6)*pitHold*.21;
   float fan=h-1247.+2.3*shear-.56*(u-86.)-16.*reach+10.*twist;
   float wrap=.38*gate*backPanel*smoothstep(1080.,1160.,h);
   tucks+=pressFold(fan,13.)*wrap*(.17+.44*max(0.,-reach));
   tucks+=pressFold(fan+27.+.24*bladeU,8.4)*wrap*(.13+.21*abs(twist));
   float waistRoll=h-1084.+.4*(u-74.)-8.*reach+shear;
   float low=.21*gate*backPanel*(.15+.15*abs(reach)+.24*squeeze);
   tucks+=pressFold(waistRoll,10.5)*low;
   tucks+=pressFold(waistRoll-27.-.21*bladeU,7.8)*low*.56;
   liftMM*=1.-.85*inseam;
 liftMM+=backPanel*gate*.64*seamMotion.x;
 }
 if(h>856. && h<1310.){
   float asymmetric=sign(restMM.x);
   if(u>155.){
     // The real hinge is at (220,1093,18) mm after fitting the
     // sleeves. Only the concave face shortens when taking the wheel.
     float across=u-220.;
     float depth=z-18.;
     float inside=1.-smoothstep(-23.,10.,depth+.14*across);
     vec2 strain=restMM.x<0.?uGrip.xz:uGrip.yw;
     float bunch=strain.x+.38*abs(strain.y);
     float elbow=h-1091.+.22*across+.0027*across*across+.52*asymmetric;
     elbow+=strain.y*(.053*across-.038*depth);
     // As the crease closes, transfer the shorter fold into the
     // medial edge. Do not cast a ring around the triceps or elbow tip.
     float stress=(.032+.29*clothBend+.046*bunch)*smoothstep(164.,187.,u);
     float softEdge=1.-smoothstep(12.,35.,abs(across+4.));
     float gathered=stress*inside*(.54+.46*softEdge);
     tucks+=pressFold(elbow,9.6-1.1*clothBend)*gathered;
     tucks+=pressFold(elbow-15.-.21*across,5.7)*gathered*.17*softEdge;
     // Low folds just above the close-cut wristband.
     float wrist=h-905.-.38*(u-231.)+.47*(z-25.);
     float bias=(u-231.)*.46-(z-25.)*.38;
     float seamTurn=strain.y*bias;
     wrist+=.48*seamTurn-2.4*strain.x;
     tucks+=pressFold(wrist,4.)*(.34+.46*bunch)*(1.-smoothstep(26.,70.,abs(z-6.)));
     tucks+=pressFold(wrist-15.+.51*(u-231.),5.1)*(.23+.57*bunch);
     // Short diagonal returns emerge first on the loaded side of the cuff.
     float twistFold=h-944.+.51*(z-31.)-.37*(u-221.)+.64*seamTurn;
     float loaded=smoothstep(-28.,19.,bias+17.*strain.y);
     tucks+=pressFold(twistFold,7.7)*bunch*(.34+.45*loaded);
     tucks+=pressFold(twistFold-19.+.76*bias,5.6)*bunch*(.71-.56*loaded);
   }else if(h>1010.){
     float waist=hem-41.-.16*(u-87.)+.00148*(z+25.)*(z+25.)-4.*asymmetric;
     float hold=.31*smoothstep(12.,71.,u)*(1.-smoothstep(131.,155.,u))*smoothstep(1010.,1028.,h);
     float flank=1.-smoothstep(51.,120.,abs(z+35.));
     float bias=(u-94.)*.41+.21*z;
     // Short ripples from the side panels, opposite diagonals at the
     // lower back. Keep the zip tape flat and the shoulders free.
     tucks+=pressFold(waist-.13*z,6.6)*hold*(.39+.32*flank);
     tucks+=pressFold(waist+17.-.56*bias,5.3)*hold*.46*(1.-smoothstep(-12.,37.,z));
     tucks+=pressFold(waist-31.-.88*bias,9.4)*hold*.52*flank;
     tucks+=pressFold(waist-57.+.59*z-.31*u,9.8)*hold*.36*flank;
     tucks+=pressFold(h-1241.+bias*.8-.38*z,8.6)*hold*.55*flank;
   }
 }
 // Correct the small baked-in pinch at the join with the sleeve.
 // Reconstruct a local rotation from the bind and view surface frames
 // so this normal follows both the driving and running poses.
 vec3 foldPoint=(vec3(u,h,z)-vec3(132.,1303.,-58.))/vec3(38.,55.,70.);
 float armCove=1.-smoothstep(.32,1.59,dot(foldPoint,foldPoint));
 if(armCove>0.) {
    vec3 srcN=cross(fabricDx,fabricDy), dstN=cross(dx,dy);
    vec3 srcU=fabricDx*inversesqrt(max(1e-12,dot(fabricDx,fabricDx)));
    vec3 dstU=dx*inversesqrt(max(1e-18,dot(dx,dx)));
    srcN*=inversesqrt(max(1e-16,dot(srcN,srcN)));
    dstN*=inversesqrt(max(1e-26,dot(dstN,dstN)));
    vec3 target=normalize(vec3(sign(restMM.x)*(.83+.18*foldPoint.x),.31+.12*foldPoint.y,-1.));
    vec3 smoothed=dot(target,srcU)*dstU+dot(target,srcN)*dstN+dot(target,cross(srcN,srcU))*cross(dstN,dstU);
    normal=normalize(mix(normal,smoothed,armCove*.91));
 }
 // Below the jacket, the dark knit, ankle cuff and shoe share the same
 // atlas. Exclude wrists, fingers and the exposed undershirt at the waist.
 float reliefMask=cloth;
 if (h<980. && u<190.) {
   float dark=1.-smoothstep(.129,.256,diffuseColor.r);
   float leg=dark*smoothstep(179.,195.,h)*(1.-smoothstep(957.,976.,h));
   float lowerLift=0.;
   if(h>172.) {
     // The outer seam follows thigh, knee, calf and ankle in bind pose.
     float legFront=1.-smoothstep(11.,55.,z);
     float knee=smoothstep(372.,500.,h)*(1.-smoothstep(515.,712.,h));
     float taper=smoothstep(184.,353.,h);
     float panelX=115.+23.*taper-15.*knee+3.*smoothstep(642.,785.,h)
                  -14.*smoothstep(784.,937.,h)-8.*legFront;
     float contour=u-panelX;
     float band=h-913.-.00105*u*u;
     float outside=smoothstep(-2.-fw,1.+fw,contour)*(1.-smoothstep(-2.,3.,band));
     float pocket=h-726.-.46*z;
     float join=min(abs(band),min(abs(contour)+max(0.,band),abs(pocket)+max(0.,-contour)));
     float channel=1.-smoothstep(.67-fw,1.54+fw,join);
     float twin=1.-smoothstep(.34-fw,.94+fw,abs(join-2.7));
     // A compression crease with two softer neighbours across the back
     // of the knee. The front stays smooth over the kneecap.
     float bend=h-508.+.008*(u-99.)*(u-99.);
     float backKnee=smoothstep(25.,60.,z)*(1.-smoothstep(17.,43.,abs(bend)));
     float creaseK=sin(bend*.34+.66*sin(.13*bend)+.017*restMM.x)*backKnee;
     creaseK*=.45+.55*clothBend;
     // Off-axis gathering behind the knee and a short return crease.
     tucks+=pressFold(bend-.26*(u-99.)+3.,6.1)*backKnee*(.43+.57*clothBend);
     tucks+=pressFold(bend+15.+.28*(u-99.),4.8)*backKnee*(.23+.44*clothBend);
     float vents=max(0.,cos(.89*z)*cos(.93*h))*outside*(1.-smoothstep(.52,1.58,fw));
     float shin=h-280.+.54*(z-93.);
     float calfTag=(1.-smoothstep(.9-fw,2.1+fw,abs(shin)))*(1.-smoothstep(16.,20.,abs(z-79.)))
                  *smoothstep(118.,126.,u);
     float marker=(1.-smoothstep(1.-fw,2.3+fw,abs(pocket+6.)))
                  *smoothstep(6.,10.,contour)*(1.-smoothstep(19.,25.,abs(z+7.)));
     vec3 compression=diffuseColor.rgb;
     compression*=1.+outside*vec3(.32,.27,.36)-.175*smoothstep(-2.,1.,band)-.26*vents;
     compression*=1.+.046*creaseK+seamFade*(.27*twin-.41*channel);
     compression+=vec3(.23,.167,.176)*max(marker,calfTag)*seamFade;
     diffuseColor.rgb=mix(diffuseColor.rgb,compression,leg);
     roughnessFactor=mix(roughnessFactor,.728-.093*outside+.056*vents-.19*marker*seamFade,leg);
     lowerLift+=.29*creaseK+.45*(1.-smoothstep(1.18,4.,join))-.27*(1.-smoothstep(.4,1.1,join));
   }
   float sock=0.,shoe=0.;
   if(h<199.) {
     // The heel and the toe are slightly offset along the foot axis.
     float localX=u-(101.-.047*z);
     float top=h-111.-.33*max(0.,24.-z)-26.*(1.-smoothstep(-14.,11.,z));
     sock=smoothstep(-2.,6.,top)*(1.-smoothstep(176.,193.,h))*(1.-dark);
     shoe=(1.-smoothstep(-2.,6.,top))*(1.-smoothstep(151.,170.,h));
     vec2 cuffAxis=vec2(localX,z-36.-.34*(h-118.));
     float ribsAngle=atan(cuffAxis.y,cuffAxis.x+.001);
     float rib=cos(36.*ribsAngle);
     float roll=1.-smoothstep(1.1-fw,2.2+fw,abs(h-167.));
     diffuseColor.rgb*=1.+sock*(.089*rib*fineFade-.14*roll*seamFade);
     float sole=h-22.-.055*max(0.,-z-116.);
     float mudguard=h-44.-.24*abs(z+122.);
     float heel=z-22.+.6*(63.-h)-.004*localX*localX;
     float heelCap=min(heel,85.-h-.008*localX*localX);
     float guard=min(-mudguard,-130.-z+.012*localX*localX);
     float trainer=max(heelCap,guard);
     float shell=smoothstep(-1.-fw,1.+fw,trainer);
     float rubber=1.-smoothstep(2.-fw,4.+fw,sole);
     float weltD=min(abs(sole-5.),abs(trainer)+max(0.,4.-sole));
     float cord=1.-smoothstep(.6-fw,1.42+fw,weltD);
     float lug=sin(z*.52+abs(localX)*.27)*(1.-smoothstep(1.,3.2,fw));
     // Wrap a light suede counter around the heel and toe. A second
     // overlay slopes up toward the laces, with matte mesh between.
     float ramp=z+46.-.56*(h-52.);
     float laceWall=smoothstep(14.,27.,abs(localX))*(1.-smoothstep(95.,115.,h));
     float trace=laceWall*(1.-smoothstep(8.-fw,10.+fw,abs(ramp)));
     float tab=smoothstep(68.,75.,z)*(1.-smoothstep(5.-fw,7.+fw,abs(localX)))
              *smoothstep(44.,51.,h)*(1.-smoothstep(78.,84.,h));
     vec3 leather=mix(diffuseColor.rgb,vec3(.405,.423,.462),max(shell,trace)*.68);
     leather=mix(leather,vec3(.773,.495,.54),tab*.88);
     leather=mix(leather,vec3(.216,.208,.206)*(.88+.15*lug),rubber*.79);
     leather*=1.-.235*cord*seamFade;
     diffuseColor.rgb=mix(diffuseColor.rgb,leather,shoe);
     roughnessFactor=mix(roughnessFactor,.69+.13*sock-.13*shell+.08*rubber,max(shoe,sock));
     lowerLift+=.14*rib*smoothstep(-2.,6.,top)*(1.-smoothstep(168.,177.,h))
               -.51*(1.-smoothstep(.5,2.,weltD));
   }
   reliefMask=max(leg,max(shoe,sock));
   liftMM=lowerLift;
 }
 // Filter the narrow creases first. At a distance retain only the
 // silhouette change from the skinned mesh. Differentiate before masking.
 float tuckFade=1.-smoothstep(2.1,6.2,fw);
 tucks*=.52;
 float valley=min(1.47,tucks.y)*reliefMask*tuckFade;
 diffuseColor.rgb*=1.-vec3(.16,.204,.191)*valley;
 // Reuse the same pore tile as tiny flecks in the knit. Add a little
 // longitudinal sheen on raised fabric, less at the foot of each fold.
 float twill=cloth*fineFade;
 diffuseColor.rgb*=1.+twill*(.054*pore.a+.079*pore.b);
 roughnessFactor+=.038*valley+(.038*pore.a-.032*max(0.,tucks.x))*twill;
 liftMM+=tucks.x;
 vec3 slopeMM=(a*dFdx(liftMM)+b*dFdy(liftMM))*.001;
 float denom=dot(dx,a);
 float reliefMM=max(abs(denom),3.6*length(slopeMM));
 normal=normalize(normal-reliefMask*seamFade*sign(denom)*slopeMM/max(1e-12,reliefMM));
}
`

const gathers=/* glsl */ `
// A compact rounded profile avoids long tails on neighbouring panels.
float clothLobe(float t){
 float g=max(0.,1.-t*t);
 return g*g;
}
`
const pressed=/* glsl */ `
// Signed relief and valley occlusion. The two unequal shoulders give
// the fabric a rolled edge instead of a repeated sinusoidal ripple.
vec2 pressFold(float mm,float width){
 float t=mm/width;
 float trough=clothLobe(t);
 float roll=clothLobe(.65*(t-1.35))+.36*clothLobe(.88*(t+1.15));
 return vec2(width*(.163*roll-.133*trough),trough);
}
`
// Install only on the skinned Han atlas, after all previous material hooks.
export function tailorHan(shader:{vertexShader:string,fragmentShader:string}){
 const vary='varying vec2 seamMotion;\nvarying float clothBend;\n'
 shader.vertexShader='attribute vec2 clothSlip;\n'+vary+gathers+shader.vertexShader.replace('#include <skinning_vertex>',`
   seamMotion=clothSlip*.001;
   clothBend=0.;
   #ifdef USE_SKINNING
    // A weighted blend of two bone rotations shortens the longitudinal
    // axis near a bent joint. A single rigid transform preserves it.
    vec3 warp=skinMatrix[1].xyz;
    clothBend=smoothstep(.013,.164,1.-dot(warp,warp));
    // Skin the broad roll itself. The narrower folded edges are resolved
    // in the fragment shader, below the spacing of the scanned vertices.
    vec3 restP=position*1000.;
    float sideP=abs(restP.x);
    float rollMM=0.;
    if(sideP>181. && restP.y>866. && restP.y<=1010.){
     vec2 strain=restP.x<0.?uGrip.xz:uGrip.yw;
     float bias=(sideP-231.)*.46-(restP.z-25.)*.38;
     float turn=strain.y*bias;
     float gather=restP.y-944.+.51*(restP.z-31.)-.37*(sideP-221.)+.64*turn;
     float fade=smoothstep(866.,888.,restP.y)*(1.-smoothstep(988.,1010.,restP.y));
     rollMM=.078*fade*(strain.x+.38*abs(strain.y))*
       (1.56*clothLobe((gather+14.)/18.)-.85*clothLobe(gather/13.)+.87*clothLobe((gather-16.)/18.));
    }else if(restP.y>439. && restP.y<574.){
     float behind=smoothstep(18.,57.,restP.z);
     rollMM=.3*clothBend*behind*clothLobe((restP.y-518.+.22*(sideP-99.))/25.);
    }
    transformed+=normal*(rollMM*.001);
   #endif
   #include <skinning_vertex>`)
 shader.fragmentShader='uniform vec4 uDrape[2];\n'+vary+gathers+pressed+shader.fragmentShader
}
