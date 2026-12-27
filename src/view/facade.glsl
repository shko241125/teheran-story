// vPanel = [material family, storey count, deterministic seed, ground level]
varying vec2 windowGrid;
varying vec3 vCityPosition;
varying vec3 vCityNormal;
varying vec4 vPanel;
uniform sampler2D frontage;
uniform float unlitEnd;
float randomCell(vec2 p){
 vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
 p3+=dot(p3,p3.yzx+33.);
 return fract((p3.x+p3.y)*p3.z);
}
float maskRange(float lo,float hi,float value,float grad){
 return smoothstep(lo-grad,lo+grad,value)*(1.-smoothstep(hi-grad,hi+grad,value));
}
// All depths use the same normalized room coordinates as the walls.
// Clip each item against the previous hit. A passing viewer sees the
// top and sides of a desk and the chair can occlude the back partition.
void fixture(vec3 eye,vec3 invRay,vec3 centre,vec3 extent,vec3 paint,inout float nearest,inout vec3 color){
 vec3 a=(centre-extent-eye)*invRay;
 vec3 b=(centre+extent-eye)*invRay;
 vec3 front=min(a,b),rear=max(a,b);
 float enter=max(max(front.x,front.y),front.z);
 float leave=min(min(rear.x,rear.y),rear.z);
 if(enter<leave&&enter>0.&&enter<nearest){
  nearest=enter;
  float key=enter==front.y?(invRay.y<0.?1.27:.39):enter==front.x?.67:.95;
  color=paint*key;
 }
}

// A single ellipsoid contributes a silhouette and normals to each
// ceramic display or clipped topiary. Use the unnormalised room ray so
// that the positive root can be compared directly to the other hits.
void oval(vec3 eye,vec3 dir,vec3 centre,vec3 radii,vec3 paint,inout float nearest,inout vec3 color){
 vec3 o=(eye-centre)/radii,d=dir/radii;
 float a=dot(d,d),b=dot(o,d),disc=b*b-a*(dot(o,o)-1.);
 if(disc>0.){
  float t=(-b-sqrt(disc))/a;
  if(t>0.&&t<nearest){
   nearest=t;
   vec3 n=o+t*d;
   color=paint*(.31+.99*max(dot(n,vec3(-.5,.72,-.48)),0.));
  }
 }
}

vec3 officeRoom(vec2 uv,vec3 ray,vec3 normalWall,float seed,float live,float detail){
 // The glazing grid remains fixed while adjoining panes share one room.
 float row=floor(uv.y);
 float size=3.+floor(2.*randomCell(vec2(row,seed)));
 vec2 bay=vec2(uv.x/size,uv.y);
 float id=randomCell(floor(bay)+seed);
 // Long shared meeting tables, workstations and compact breakout rooms.
 // Room use is independent of lighting, so no restoration swaps furniture.
 float layoutKey=fract(id*7.83+.18);
 bool boardroom=layoutKey<.31;
 bool lounge=layoutKey>.69;
 float deep=boardroom?7.45:lounge?4.86:5.4+1.2*id;
 vec3 origin=vec3(fract(bay),0.);
 vec3 v=vec3(dot(ray,cross(vec3(0.,1.,0.),normalWall)),ray.y,max(.018,-dot(ray,normalWall)));
 vec3 dir=v/vec3(size*1.93,3.46,deep);
 vec3 invRay=(2.*step(vec3(0.),dir)-1.)/max(vec3(.00001),abs(dir));
 vec3 hit=(step(vec3(0.),dir)-origin)*invRay;
 float nearest=min(hit.x,min(hit.y,hit.z));
 vec3 p=clamp(origin+dir*nearest,0.,1.);
 float lampOn=live*step(.28,id);
 vec3 lamps=mix(vec3(.89,.96,1.),vec3(1.,.8,.57),smoothstep(.32,.8,id));
 vec3 oak=mix(vec3(.186,.091,.043),vec3(.42,.246,.119),id);
 vec3 plaster=mix(vec3(.23,.265,.281),vec3(.42,.387,.34),id);
 vec3 accent=mix(vec3(.034,.106,.119),vec3(.33,.111,.055),step(.5,fract(id*13.)));
 vec3 room;
 if(nearest==hit.y){
  vec2 tile=abs(fract(p.xz*vec2(8.,9.))-.5);
  float seam=smoothstep(.462,.489,max(tile.x,tile.y));
  if(dir.y>0.){
   // From the sidewalk the ceiling is often the only visible surface.
   // The lighting plan follows the furniture axes and stops at partitions.
   vec2 f=abs(fract(p.xz*(lounge?vec2(4.,3.):vec2(3.)))-.5);
   if(boardroom){
    vec2 inset=abs(p.xz-.5);
    float cove=max(inset.x*1.3,inset.y*1.12);
    float line=maskRange(.119,.15,inset.x,.01)*maskRange(.07,.91,p.z,.012);
    room=plaster*(.51-.31*step(.41,cove))+.16*oak;
    room+=lamps*lampOn*(1.66*line+.24*maskRange(.40,.434,cove,.01));
   }else if(lounge){
    float down=1.-smoothstep(.042,.119,length(f));
    room=oak*(.49+.31*smoothstep(.0,.19,fract(p.x*27.)));
    room+=lamps*lampOn*(2.31*down+.11*(1.-smoothstep(.03,.42,length(f))));
   }else{
    float panel=(1.-smoothstep(.29,.33,f.x))*(1.-smoothstep(.067,.093,f.y));
    room=plaster*(.53-.13*seam)+lamps*panel*(.115+1.65*lampOn);
    room+=lamps*lampOn*.14*exp(-8.*dot(f,f));
   }
  }else{
   float shade=smoothstep(.07,.43,length((p.xz-vec2(.44,.43))*vec2(1.,1.66)));
   room=mix(vec3(.107,.089,.077),accent*.64,lounge?1.-shade:0.)*(.93+.24*id-.16*seam)*mix(.48,1.,shade);
   room+=vec3(.101,.133,.148)*exp(-p.z*6.)*step(.08,fract(p.x*size));
  }
  room*=.59+.41*smoothstep(0.,.095,min(min(p.x,1.-p.x),1.-p.z));
 }else{
  float horizontal=nearest==hit.x?p.z:p.x;
  float skirting=maskRange(.052,.957,p.y,.008);
  float slat=step(.09,fract(horizontal*26.));
  room=mix(oak*(.61+.19*slat),plaster,skirting);
  if(nearest==hit.z){
   if(boardroom){
    room=oak*(.65+.18*slat);
    vec2 screen=abs((p.xy-vec2(.5,.53))/vec2(.24,.21));
    float edge=max(screen.x,screen.y);
    if(edge<1.){
     float pane=step(p.y,.65)*step(.17,fract(p.x*8.));
     room=vec3(.016,.022,.03)+(1.-step(.932,edge))*lampOn*(.36+pane*.41)*vec3(.168,.319,.477);
    }
   }else{
    float door=maskRange(.67,.87,p.x,.009)*step(p.y,.715);
    room=mix(lounge?accent:room,oak*(.55+.08*slat),door);
    vec2 art=abs((p.xy-vec2(.332,.536))/vec2(.185,.152));
    float frame=max(art.x,art.y);
    if(frame<1.)room=frame>.92?vec3(.057):mix(lounge?oak:accent,lamps*.54,step(.46+.036*sin(25.*p.x),p.y));
   }
  }else if(boardroom){
   vec2 board=abs((p.zy-vec2(.518,.504))/vec2(.293,.183));
   float edge=max(board.x,board.y);
   if(edge<1.)room=edge>.96?oak:vec3(.413,.493,.476);
  }else{
   float stack=maskRange(.4,.86,horizontal,.012)*step(p.y,.69);
   vec2 shelf=vec2(horizontal*38.,p.y*7.);
   vec3 book=mix(vec3(.051,.073,.094),oak,randomCell(floor(shelf)));
   room=mix(room,mix(oak,book,step(.085,fract(shelf.y))),stack);
  }
  room*=.43+.51*smoothstep(0.,.31,p.y);
  room+=lamps*lampOn*.073*p.y;
 }
 if(detail>.05){
  float x=.31+.23*id;
  vec3 graphite=vec3(.022,.028,.034);
  // At most six shape tests. Once the ray is already above the furniture
  // by the near edge of each layout, the ceiling alone will be visible.
  float clear=origin.y+dir.y*invRay.z*.144;
  if(dir.y<=0.||clear<.535){
   if(boardroom){
    fixture(origin,invRay,vec3(.5,.224,.50),vec3(.146,.013,.315),oak,nearest,room);
    fixture(origin,invRay,vec3(.5,.108,.50),vec3(.068,.108,.233),graphite,nearest,room);
    for(int k=0;k<2;k++){
     float side=.31+.38*float(k);
     fixture(origin,invRay,vec3(side,.21,.303),vec3(.023,.138,.055),accent,nearest,room);
     fixture(origin,invRay,vec3(side,.21,.612),vec3(.023,.138,.055),accent,nearest,room);
    }
   }else if(lounge){
    fixture(origin,invRay,vec3(.42,.081,.60),vec3(.237,.081,.083),accent,nearest,room);
    fixture(origin,invRay,vec3(.42,.19,.69),vec3(.237,.104,.033),accent*1.35,nearest,room);
    fixture(origin,invRay,vec3(.435,.109,.31),vec3(.155,.012,.072),oak,nearest,room);
    fixture(origin,invRay,vec3(.435,.048,.31),vec3(.072,.048,.043),graphite,nearest,room);
    fixture(origin,invRay,vec3(.82,.117,.233),vec3(.085,.117,.074),plaster,nearest,room);
    oval(origin,dir,vec3(.82,.343,.233),vec3(.072,.131,.082),vec3(.045,.138,.067),nearest,room);
   }else{
    fixture(origin,invRay,vec3(x,.229,.39),vec3(.21,.013,.084),oak,nearest,room);
    fixture(origin,invRay,vec3(x+.144,.111,.39),vec3(.043,.109,.074),plaster*.71,nearest,room);
    fixture(origin,invRay,vec3(x-.115,.142,.247),vec3(.051,.142,.029),graphite,nearest,room);
    fixture(origin,invRay,vec3(x,.286,.398),vec3(.011,.056,.013),graphite,nearest,room);
    fixture(origin,invRay,vec3(x,.368,.407),vec3(.086,.064,.009),graphite,nearest,room);
    fixture(origin,invRay,vec3(x,.368,.396),vec3(.079,.058,.002),vec3(.095,.158,.213)*(.22+lampOn),nearest,room);
   }
  }
 }
 float depth=clamp(nearest*dir.z,0.,1.);
 return room*(.89-.47*depth+.24*lampOn)*(.84+.16*detail);
}

// The retail floor uses a larger bay. q is measured
// in the local bay. Intersect a view ray with the back, side, ceiling and
// floor planes instead of sliding a flat photograph over the shop windows.
vec3 shopRoom(vec2 uv, vec3 viewRay,vec3 facade, float seed, float live){
 vec3 toEye=vec3(dot(viewRay,cross(vec3(0.,1.,0.),facade)),viewRay.y,-dot(viewRay,facade));
 vec2 bay=vec2(uv.x/3.,uv.y);
 float shop=randomCell(vec2(floor(bay.x)+321.,seed));
 vec3 origin=vec3(fract(bay),.0);
 bool books=shop<.32;
 bool exhibition=shop>.667;
 vec3 dir=toEye/vec3(5.9,4.45,books?6.46:exhibition?5.53:4.9);
 vec3 wall=step(vec3(.0),dir);
 // Share this reciprocal between the room and the fixtures. In particular
 // a level or axial view must not turn a zero component into a negative hit.
 vec3 invRay=(2.*wall-1.)/max(vec3(.00001),abs(dir));
 vec3 times=(wall-origin)*invRay;
 float t=min(min(times.x,times.y),times.z);
 vec3 p=origin+dir*t;
 bool atBack=times.z<=t;
 bool atFloor=times.y<=t&&dir.y<.0;
 bool atCeil=times.y<=t&&dir.y>.0;
 float across=atBack?p.x:p.z;
 vec3 wood=mix(vec3(.105,.081,.063),vec3(.38,.21,.085),shop);
 vec3 stone=mix(vec3(.16,.22,.26),vec3(.47,.4,.3),shop);
 vec3 lamp=mix(vec3(.94,.959,1.),vec3(1.,.693,.412),exhibition?.17:books?.51:.95);
 vec3 slate=vec3(.032,.045,.051);
 vec3 clay=vec3(.466,.131,.064);
 vec3 inside;
 if(atFloor){
  vec2 joints=abs(fract(p.xz*7.)-.5);
  inside=stone*(1.-.3*smoothstep(.479,.5,max(joints.x,joints.y)));
  inside+=lamp*.06*(.55+.45*live);
 }else if(atCeil){
  float tube=books?maskRange(.06,.95,p.z,.01)*maskRange(.34,.41,fract(p.x*3.),.02)
                  :maskRange(.17,.83,fract(p.x*2.),.015)*maskRange(.36,.51,fract(p.z*3.),.045);
  inside=(exhibition?stone*.48:wood*.32)+lamp*(live*1.72+.11)*tube;
 }else{
  float recessed=maskRange(.113,.887,across,.005)*maskRange(.119,.781,p.y,.007);
  if(books){
   // Floor-to-ceiling books with staggered spines on slatted timber.
   vec2 shelves=vec2(across*57.,p.y*9.);
   vec2 f=fract(shelves);
   float col=randomCell(floor(shelves)+seed);
   vec3 spine=mix(vec3(.075,.132,.212),vec3(.613,.288,.095),col);
   if(col>.736)spine=vec3(.69,.58,.411);
   float cover=step(.08,f.x)*step(.11,f.y)*step(f.y,.96-.281*col);
   vec3 display=mix(slate,spine,cover)+wood*step(f.y,.11);
   inside=mix(wood*.59,display*(.69+.49*live),recessed);
  }else if(exhibition){
   // A triptych with offset sun discs and multiple silhouettes. These
   // stay fixed on the rear wall when the display plinths move in parallax.
   vec2 art=vec2((across-.113)*3.875,1.78*p.y-.46);
   vec2 local=vec2(fract(art.x),art.y);
   float canvas=maskRange(.076,.924,local.x,.015)*maskRange(.11,.886,local.y,.018);
   if(!atBack)canvas*=step(1.,art.x)*step(art.x,2.);
   float high=.383+.106*sin(8.*across+seed);
   float sun=step(length((local-vec2(.45,.603))*vec2(1.,1.32)),.135);
   vec3 printColor=mix(vec3(.639,.546,.411),clay,sun);
   if(local.y<high)printColor=mix(vec3(.032,.131,.141),vec3(.191,.272,.261),local.y);
   inside=mix(stone*.635,printColor,canvas*recessed);
  }else if(atBack){
   // Café stock wall and illuminated till.
   vec2 shelves=vec2(across*17.,p.y*8.);
   vec2 f=fract(shelves);
   float col=randomCell(floor(shelves)+vec2(918.,seed));
   float product=step(.18,f.x)*step(.21,f.y)*step(f.y,.83)*step(.32,col);
   vec3 box=mix(vec3(.189,.108,.048),vec3(.614,.502,.312),col);
   inside=mix(wood*.75,(mix(slate,box,product)+wood*step(f.y,.12))*(.98+live*.47),recessed);
  }else{
   inside=wood*(.61+.37*step(.095,fract(across*26.)))+recessed*lamp*(.041+.1*live);
  }
  inside+=lamp*(.27*live)*maskRange(.128,.872,across,.009)*maskRange(.811,.854,p.y,.016);
 }
 // Five solid forms per display, sharing the room's nearest-hit distance.
 if(books){
  fixture(origin,invRay,vec3(.32,.098,.222),vec3(.175,.098,.087),wood,t,inside);
  fixture(origin,invRay,vec3(.32,.22,.222),vec3(.116,.026,.064),clay,t,inside);
  fixture(origin,invRay,vec3(.609,.142,.466),vec3(.266,.142,.091),wood,t,inside);
  fixture(origin,invRay,vec3(.604,.317,.468),vec3(.219,.034,.072),stone*1.15,t,inside);
  fixture(origin,invRay,vec3(.472,.624,.628),vec3(.309,.014,.045),lamp*(.23+.97*live),t,inside);
 }else if(exhibition){
  fixture(origin,invRay,vec3(.253,.131,.297),vec3(.086,.131,.105),stone*1.17,t,inside);
  oval(origin,dir,vec3(.253,.338,.297),vec3(.064,.082,.067),clay,t,inside);
  fixture(origin,invRay,vec3(.69,.089,.449),vec3(.119,.089,.106),slate,t,inside);
  oval(origin,dir,vec3(.678,.283,.447),vec3(.067,.109,.079),stone*1.37,t,inside);
  fixture(origin,invRay,vec3(.678,.399,.447),vec3(.024,.026,.025),stone*1.17,t,inside);
 }else{
  fixture(origin,invRay,vec3(.51,.126,.415),vec3(.293,.126,.093),wood*.69,t,inside);
  fixture(origin,invRay,vec3(.51,.259,.415),vec3(.306,.012,.105),stone*1.36,t,inside);
  fixture(origin,invRay,vec3(.68,.307,.394),vec3(.041,.038,.027),slate,t,inside);
  fixture(origin,invRay,vec3(.318,.679,.63),vec3(.136,.084,.012),lamp*(.263+.62*live),t,inside);
  fixture(origin,invRay,vec3(.623,.679,.63),vec3(.136,.084,.012),wood*(.54+.59*live),t,inside);
 }
 return inside*(.31+.34*(1.-clamp(t*dir.z,0.,1.))+live*.293);
}
vec3 neighbourhood(vec3 reflection, vec3 world, float floorVar,float r){
 vec3 v=reflection;
 // Each window sits very slightly out of plane.
 v.y+=(r-.5)*.008+(floorVar-.5)*.012+clamp((world.y-12.)*.0024,-.018,.24);
 float sideStreet=smoothstep(32.,92.,abs(world.z));
 float junc=min(min(abs(world.x-1421.),abs(world.x+1065.)),abs(world.x-80.));
 v.xz+=vec2(.092,-.123)*sin(dot(world.xz,vec2(.016,.008)));
 v=normalize(v);
 vec2 samplePos=vec2(atan(v.z,v.x)*.15915494+.5,asin(clamp(v.y,-1.,1.))*.31830989+.5);
 // Bound textures are captured from the game, never remote map imagery.
 vec3 skyline=mix(texture2D(junctionPanorama,samplePos).rgb,texture2D(streetPanorama,samplePos).rgb,smoothstep(45.,215.,junc));
 return localProbe(mix(skyline,texture2D(lanePanorama,samplePos).rgb,sideStreet),world,v);
}
void windowMaterial(inout vec3 base, inout vec3 glow){
 vec2 uv=windowGrid;
 // The building seed is integral on the CPU. Quantise after perspective
 // interpolation because even tiny fractional errors move the room hash.
 float kind=floor(vPanel.x+.5),seed=floor(vPanel.z+.5),high=vCityPosition.y-vPanel.w;
 bool retail=kind>6.5&&kind<7.5;
 vec2 cell=floor(uv);
 vec2 p=fract(uv),dd=clamp(fwidth(uv)*.43,vec2(.001),vec2(.46));
 float r=randomCell(vec2(cell.x+seed,cell.y));
 if(kind<.5){
  base*=.92+.05*r;
  return;
 }
 float tone=randomCell(vec2(72.,seed));
 // One palette and pier cadence per building, separate from the tenants.
 float style=fract(tone*5.28+.32);
 float bronze=step(.679,style);
 vec3 metal=mix(vec3(.224,.276,.305),vec3(.337,.208,.111),bronze);
 if(kind<6.5&&vPanel.y>12.5&&mod(cell.y+floor(6.*style),13.)==12.){
  // Plant storeys have louvres instead of glass. Filter blades at distance.
  float blade=smoothstep(.18,.74,fract(18.*p.y));
  float relief=mix(.68,.23+.85*blade,1.-smoothstep(.004,.032,dd.y));
  float reveal=maskRange(.044,.956,p.x,dd.x)*maskRange(.096,.913,p.y,dd.y);
  base=mix(base*.68,metal*relief*.52,reveal);
  return;
 }
 float floorVar=randomCell(vec2(seed,cell.y+3.));
 float cityDistance=length(cameraPosition-vCityPosition);
 float visible=1.-smoothstep(230.,590.,cityDistance);
 vec3 N=normalize(vCityNormal);
 vec3 ray=normalize(vCityPosition-cameraPosition);
 vec3 reflected=reflect(ray,N);
 float fresnel=1.-clamp(dot(-ray,N),0.,1.);
 fresnel=fresnel*fresnel;
 float phi=atan(reflected.x,reflected.z)*.159155;
 vec2 sampleUV=vec2(phi+dot(vCityPosition.xz,vec2(.0019,-.0016))+.0013*r+seed*.011,
               clamp(.33+reflected.y*.48+high*.0012+.001*floorVar,.011,.985));
 vec3 skyline=texture2D(frontage,sampleUV).rgb;
 float cloud=smoothstep(.1,.65,reflected.y);
 vec3 ambient=mix(vec3(.13,.20,.27),vec3(.52,.70,.85),smoothstep(.0,.31,reflected.y));
 vec3 sky=mix(skyline,ambient,.095+.18*cloud);
 if(cityDistance<408.){
  vec3 citySky=neighbourhood(reflected,vCityPosition,floorVar,r);
  float nearby=(1.-smoothstep(116.,408.,cityDistance));
  sky=mix(sky,citySky*vec3(1.06,1.12,1.19),nearby*.86);
 }
 if(firstLight>.0){
  float east=max(0.,dot(reflected,vec3(.98154,.19123,-.00358)));
  float level=1.-smoothstep(.05,.73,abs(reflected.y));
  sky*=mix(vec3(.608,.721,.892),vec3(1.36,.89,.58),east*level);
  sky+=vec3(1.16,.57,.23)*pow(east,20.)*.324*level;
 }
 vec3 wall=base;
 vec3 frame=wall*.54;
 vec3 glassTint=vec3(.40,.69,.78);
 vec2 halfMargin=vec2(.028,.04);
 float sill=.16,lintel=.95;
 float mullion=.0;
 float floorPlate=1.;
 float bands=0.;
 float mullionColor=.9;
 float spacing=2.+floor(3.*tone);
 bool pier=mod(cell.x,spacing)<.5;
 if(kind<1.5){
  glassTint=mix(base,vec3(.38,.65,.8),.38);
  wall=mix(base*.41,metal,.16+.37*style);
  frame=mix(base*.13,metal,.51);
  halfMargin.x=pier?.051+.041*style:.014;
  sill=.112+.11*tone;
  lintel=.961;
  bands=.19+.48*bronze;
  if(style<.31)glassTint*=vec3(1.189,1.,.978);
 }else if(kind<2.5){
  glassTint=mix(base,vec3(.49,.73,.81),.58);
  wall=mix(base,vec3(.6,.63,.61),.32);frame=wall*.84;
  halfMargin.x=pier?.118:.046;
  sill=.122+.162*tone;lintel=.904;
  frame=mix(metal,wall,.42);
  floorPlate=.76;
  bands=.45;
 }else if(kind<3.5){
  glassTint=mix(base,vec3(.42,.69,.80),.49);
  wall=mix(base*.27,metal,.28*style);
  frame=pier?metal*.53:wall*.21;
  halfMargin.x=pier?.029:.012;
  sill=style<.57?.044:.166;lintel=.96;
  bands=.93;
  mullion=style<.57?.58:.13;
 }else if(kind<4.5){
  glassTint=vec3(.44,.62,.68);
  halfMargin.x=.134;sill=.253;lintel=.85;
  frame=vec3(.051,.071,.085);
  mullion=.84;
  // Stacked bays alternate pale granite with inset vertical panels.
  if(pier)wall=mix(base,metal,.48);
 }else if(kind<5.5){
  // Low-rise brickwork, with a staggered running bond.
  halfMargin.x=.177;sill=.275;lintel=.826;
  vec2 brick=uv*vec2(10.,30.);
  brick.x+=.5*mod(floor(brick.y),2.);
  vec2 mortar=smoothstep(vec2(.017),vec2(.055,.095),fract(brick));
  wall*=.84+.26*randomCell(floor(brick));
  wall=mix(wall,mix(wall*1.44+.056,wall,mortar.x*mortar.y),1.-smoothstep(12.,31.,cityDistance));
  frame=vec3(.172,.156,.138);
  mullion=1.;
 }else if(kind<6.5){
  halfMargin.x=pier?.102:.026;sill=.205+.14*tone;lintel=.917;
  wall=mix(base,vec3(.76,.71,.62),.28);
  frame=mix(vec3(.05,.065,.08),metal,.36*bronze);
  mullion=.68;bands=.5;
 }else if(kind>8.5){
  // Brushed aluminium and pale blue spandrels.
  halfMargin.x=.024;sill=.124;lintel=.976;
  glassTint=mix(base,vec3(.49,.74,.83),.37);
  wall=vec3(.24,.32,.35);frame=vec3(.45,.456,.457);bands=.17;
  wall*=.44+.69*smoothstep(.043,.12,p.y);
 }else if(kind>7.5){
  // Fine-jointed structural silicone glazing.
  halfMargin.x=.008;sill=.032;lintel=.979;
  glassTint=mix(base,vec3(.27,.69,.79),.34);
  wall=vec3(.059,.154,.172);frame=vec3(.027,.056,.063);bands=.14;
 }else{
  // Double-storey retail and office entrances
  halfMargin.x=mod(cell.x,3.)==0.?.051:.018;
  sill=.032;lintel=.899+.049*tone;
  glassTint=vec3(.44,.57,.66);
  wall=mix(wall*.35,metal,.56);
  frame=mix(vec3(.028,.042,.055),metal,step(.497,tone));
  bands=.38;
 }
 vec2 inset=min(p,1.-p);
 float bay=maskRange(halfMargin.x,1.-halfMargin.x,p.x,dd.x);
 float floors=maskRange(sill,lintel,p.y,dd.y);
 float opening=bay*floors;
 float pane=maskRange(halfMargin.x+.016,1.-halfMargin.x-.016,p.x,dd.x)*maskRange(sill+.017,lintel-.018,p.y,dd.y);
 float dividers=maskRange(.483,.517,p.x,dd.x)*mullion;
 float transom=maskRange(.738,.765,p.y,dd.y)*bands;
 float slab=maskRange(.011,.032,p.y,dd.y);
 float corners=1.-.13*(1.-smoothstep(.01,.18,inset.x));
 wall*=1.-.23*slab*floorPlate;
 wall*=mix(.90,1.05,floorVar);
 wall*=mix(1.,.73,maskRange(lintel,.986,p.y,dd.y)*bay*.86);
 wall*=1.-.14*maskRange(.06,.084,p.y,dd.y)*bands;
 wall*=corners;
 // Recess and fine panel seams. Keep the pitch in facade coordinates.
 if(kind<6.5){
  float panel=maskRange(.488,.501,p.x,dd.x);
  float bevel=maskRange(sill-.016,sill+.012,p.y,dd.y)*bay;
  wall*=1.-(.17*panel+.18*maskRange(.043,.06,p.y,dd.y))*visible;
  wall+=bevel*(.035+.073*tone);
  frame*=.75+.27*step(.49,p.x);
  if((kind==1.||kind==3.)&&pier){
   // Projecting metal jamb with a shaded return and narrow lit bevel.
   float flank=maskRange(.0,.78*halfMargin.x,inset.x,dd.x);
   wall=mix(wall,metal*(.79+.47*step(.5,p.x)),flank);
   frame+=metal*.39;
  }else if((kind==2.||kind==4.||kind==6.)&&cityDistance<148.){
   // Joint depth falls away with projected brick size to avoid moiré.
   float groove=maskRange(.45,.477,fract(3.*uv.y),dd.y*3.);
   float shadeBand=smoothstep(.0,.061,abs(p.x-halfMargin.x));
   wall*=1.-(.26*groove+.24*(1.-shadeBand))*(1.-smoothstep(.012,.095,dd.y));
  }
 }
 vec3 dark=vec3(.014,.026,.042)*(.72+r*.6);
 float shade=maskRange(.12+.59*r,.99,p.y,dd.y)*step(.56,r);
 float blind= .13+.76*smoothstep(.0,.15,fract(uv.y*30.));
 vec3 room=dark+shade*mix(.077,.135,floorVar)*mix(.66,blind,1.-smoothstep(8.,47.,cityDistance));
 float live=step(unlitEnd,vCityPosition.x);
 float lamp=step(.78,r)*step(.19,floorVar)*maskRange(.75,.795,p.y+.06*ray.y,dd.y)*maskRange(.21,.85,p.x,dd.x);
 room+=mix(vec3(.16,.15,.12),vec3(.51,.39,.19),floorVar)*lamp*live;
 if(retail&&cityDistance<103.&&pane>.005&&fresnel<.862){
  vec3 hall=shopRoom(uv,ray,N,seed,live);
  room=mix(room,hall,1.-smoothstep(50.,103.,cityDistance));
 }
 float nearRoom=1.-smoothstep(54.,137.,cityDistance);
 if(!retail&&pane>.005&&nearRoom>.001&&fresnel<.81){
  vec3 work=officeRoom(uv,ray,N,seed,live,1.-smoothstep(51.,98.,cityDistance));
  float shadeDrop=(.04+.67*fract(r*13.67+floorVar))*step(.714,r);
  float fabric=smoothstep(1.-shadeDrop-dd.y,1.-shadeDrop+dd.y,p.y);
  work=mix(work,vec3(.147,.152,.145)*(.64+.31*blind),fabric*.92);
  room=mix(room,work,nearRoom);
 }
 vec3 reflectedGlass=sky*glassTint*(.45+.32*floorVar+.21*r)+dark*.72;
 if(kind>7.5){
  reflectedGlass*=kind>8.5?vec3(1.15,1.19,1.21):vec3(.91,1.23,1.27);
  reflectedGlass+=vec3(.026,.072,.082)*(.5+.5*smoothstep(.13,.36,p.y));
  reflectedGlass*=1.-.46*maskRange(.0,.182,p.y,dd.y);
 }
 float coating=retail?.335:mix(.70,.412+.084*r,nearRoom);
 float reflectance=mix(coating,.976,clamp(fresnel*1.16,0.,1.));
 vec3 paneColor=mix(room,reflectedGlass,reflectance);
 float occlusion=mix(retail?.79:.62,1.,smoothstep(-.1,13.,high));
 paneColor*=occlusion;
 paneColor*=mix(1.,.63+.37*smoothstep(sill,sill+.12,p.y),visible);
 float rib=step(.043,inset.x)*step(.94,p.x);
 float line=max(dividers,transom);
 float face=clamp(pane*(1.-line),0.,1.);
 vec3 surface=mix(wall,frame*(mullionColor+.18*rib),opening);
 float farTint=kind<3.5||kind>7.5?.74:.5;
 surface=mix(mix(wall,paneColor,farTint),surface,visible);
 face*=visible;
 vec3 glazing=paneColor*(.365+.148*fresnel);
 float glint=pow(max(0.,dot(reflected,normalize(vec3(.39,.82,.415)))),170.)*.6;
 vec3 shine=vec3(glint);
 if(firstLight>.0){
  float east=max(0.,dot(reflected,vec3(.98154,.19123,-.00358)));
  shine=vec3(.996,.593,.183)*(.75*pow(east,156.)+1.07*pow(east,1481.));
 }
 glow+=(paneColor*.65+shine)*face;
 base=mix(surface*mix(.57,1.,occlusion),glazing,face);
}
