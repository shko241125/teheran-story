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
 float fw=clamp(length(fwidth(restMM))*.45,.08,6.5);
 float seamFade=1.-smoothstep(1.7,5.8,fw);
 float fineFade=1.-smoothstep(.59,1.85,fw);
 float tube=smoothstep(158.,177.,u)*smoothstep(1218.,1270.,h)*(1.-smoothstep(1344.,1383.,h));

 // Raglan shoulders, contoured side panels and low back yoke.
 float narrowing=1.-smoothstep(1103.,1328.,h);
 float shoulder=smoothstep(1302.,1468.,h);
 float panel=u-(132.-53.*narrowing-79.*shoulder+16.*(1.-smoothstep(1004.,1130.,h)));
 float torso=1.-smoothstep(144.,166.,u);
 float yoke=h-(1319.+.0032*u*u);
 float rail=u-193.-.12*(1280.-h)-5.8*sin((h-964.)*.015);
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
 float panelShade=max(side,.83*outer);
 // A mottled patch of the source atlas near the armholes is nearly
 // neutral. Pull it toward the surrounding pink while retaining shading.
 float fray=(1.-shirt)*max(smoothstep(-.132,-.038,diffuseColor.g-diffuseColor.r),
                           underarm*smoothstep(-.194,-.073,diffuseColor.g-diffuseColor.r));
 vec3 base=mix(diffuseColor.rgb,vec3(.761,.521,.576)*mix(1.,.35+.77*diffuseColor.r,underarm),fray*.77);
 vec3 knit=base*mix(vec3(1.04,.91,.942),vec3(1.),shirt);
 knit*=1.-panelShade*vec3(.159,.287,.187)-vec3(.065,.146,.098)*highBack;
 knit*=1.+.045*ribs-.339*seam+.219*thread-.047*welt-.16*placket;
 knit=mix(knit,vec3(.685,.414,.431),tape*.39);
 knit=mix(knit,vec3(.793,.643,.638)*(.89+.18*tooth),enamel);
 float satin=max(stop,slider-inset);
 knit*=1.-.51*inset;
 float spec=.62+.34*sin(centre*.9+.51)*fineFade;
 knit=mix(knit,vec3(.974,.848,.806)*spec,satin);
 knit=mix(knit,vec3(.94,.934,.864),max(max(accent,.64*strap),.46*piping)*.89*seamFade);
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
 vec3 slopeMM=(a*dFdx(liftMM)+b*dFdy(liftMM))*.001;
 float denom=dot(dx,a);
 float reliefMM=max(abs(denom),3.6*length(slopeMM));
 normal=normalize(normal-cloth*seamFade*sign(denom)*slopeMM/max(1e-12,reliefMM));
}
`
