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
// A recessed room is evaluated only on the ground floor. q is measured
// in the local bay. Intersect a view ray with the back, side, ceiling and
// floor planes instead of sliding a flat photograph over the shop windows.
vec3 shopRoom(vec2 uv, vec3 viewRay,vec3 facade, float seed, float live){
 vec3 toEye=vec3(dot(viewRay,cross(vec3(0.,1.,0.),facade)),viewRay.y,-dot(viewRay,facade));
 vec2 bay=vec2(uv.x/3.,uv.y);
 float shop=randomCell(vec2(floor(bay.x)+321.,seed));
 vec3 origin=vec3(fract(bay),.0);
 vec3 dir=normalize(toEye/vec3(5.9,4.45,4.9));
 vec3 wall=step(vec3(.0),dir);
 vec3 times=(wall-origin)/(dir+vec3(.00002));
 float t=min(min(times.x,times.y),times.z);
 vec3 p=origin+dir*t;
 bool atBack=times.z<=t;
 bool atFloor=times.y<=t&&dir.y<.0;
 bool atCeil=times.y<=t&&dir.y>.0;
 float across=atBack?p.x:p.z;
 vec3 wood=mix(vec3(.105,.081,.063),vec3(.38,.21,.085),shop);
 vec3 stone=mix(vec3(.16,.22,.26),vec3(.47,.4,.3),shop);
 vec3 lamp=mix(vec3(.47,.55,.56),vec3(1.,.74,.45),shop);
 vec3 inside;
 if(atFloor){
  vec2 joints=abs(fract(p.xz*7.)-.5);
  inside=stone*(1.-.3*smoothstep(.479,.5,max(joints.x,joints.y)));
  inside+=lamp*.06*(.55+.45*live);
 }else if(atCeil){
  float tube=maskRange(.2,.81,fract(p.x*2.),.015)*maskRange(.36,.51,fract(p.z*3.),.045);
  inside=stone*.29+lamp*(live*1.72+.11)*tube;
 }else{
  // Shelves, a backlit recessed display and timber panelling.
  vec2 shelves=vec2(across*17.,p.y*8.);
  vec2 f=fract(shelves);
  float light=step(.62,randomCell(vec2(floor(shelves.x),floor(shelves.y)+seed)));
  float product=step(.17,f.x)*step(.21,f.y)*step(f.y,.81)*light;
  vec3 box=mix(vec3(.13,.089,.08),vec3(.59,.36,.16),randomCell(floor(shelves)+vec2(919.,seed)));
  vec3 display=mix(vec3(.037,.036,.033),box,product)+vec3(.21,.15,.09)*step(f.y,.12);
  float recessed=maskRange(.126,.872,across,.005)*maskRange(.214,.754,p.y,.007);
  inside=mix(wood*(.68+.22*step(.095,fract(across*30.))),display*(.92+live*.63),recessed);
  if(!atBack||shop<.4)inside=stone*(.51+.38*step(.1,fract(across*8.)))+recessed*lamp*(.06+.19*live);
  inside+=vec3(.47,.32,.2)*maskRange(.13,.79,across,.009)*maskRange(.8,.88,p.y,.016)*live;
 }
 // The sill in front of a second plane provides nearby parallax.
 float counterT=.46/max(.001,dir.z);
 vec2 counter=origin.xy+counterT*dir.xy;
 if(counterT<t&&counter.y<.38&&counter.x>.17&&counter.x<.81){
  inside=wood*(.5+.16*step(.2,fract(counter.x*27.)));
  inside+=vec3(.18)*step(.352,counter.y);
 }
 return inside*(.28+.34*(1.-p.z)+live*.27);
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
 return mix(skyline,texture2D(lanePanorama,samplePos).rgb,sideStreet);
}
void windowMaterial(inout vec3 base, inout vec3 glow){
 vec2 uv=windowGrid;
 float kind=vPanel.x,seed=vPanel.z,high=vCityPosition.y-vPanel.w;
 bool retail=kind>6.5&&kind<7.5;
 vec2 cell=floor(uv);
 vec2 p=fract(uv),dd=clamp(fwidth(uv)*.43,vec2(.001),vec2(.46));
 float r=randomCell(vec2(cell.x+seed,cell.y));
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
 if(kind>.5&&cityDistance<408.){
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
 float tone=randomCell(vec2(72.,seed));
 if(kind<.5){
  // roof gravel and mechanical parapets
  base*=.92+.05*r;
  return;
 }else if(kind<1.5){
  glassTint=mix(base,vec3(.38,.65,.8),.38);
  wall=base*.56;
  frame=mix(base*.13,vec3(.33,.44,.45),.29);
  halfMargin.x=.012+.019*tone;sill=.114+.146*tone;lintel=.964;
  bands=.25;
 }else if(kind<2.5){
  glassTint=mix(base,vec3(.49,.73,.81),.58);
  wall=mix(base,vec3(.6,.63,.61),.32);frame=wall*.84;
  halfMargin.x=.032+.06*tone;sill=.122+.162*tone;lintel=.904;
  floorPlate=.76;
  bands=.45;
 }else if(kind<3.5){
  glassTint=mix(base,vec3(.42,.69,.80),.49);
  wall=base*.27;
  frame=wall*.16;
  halfMargin.x=.012;sill=.044;lintel=.96;
  bands=.93;
  mullion=.58;
 }else if(kind<4.5){
  glassTint=vec3(.44,.62,.68);
  halfMargin.x=.134;sill=.253;lintel=.85;
  frame=vec3(.051,.071,.085);
  mullion=.84;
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
  halfMargin.x=.023+.04*tone;sill=.205+.14*tone;lintel=.917;
  wall=mix(base,vec3(.76,.71,.62),.28);
  frame=vec3(.05,.065,.08);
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
  halfMargin.x=.026;sill=.032;lintel=.934;
  glassTint=vec3(.44,.57,.66);
  wall*=.48;
  frame=mix(vec3(.028,.042,.055),vec3(.26,.24,.20),step(.67,tone));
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
  if(kind<3.5&&tone>.57){
   float rhythm=step(.902,fract(uv.x/3.+.04));
   wall=mix(wall,wall*.65,maskRange(.086,.112,p.y,dd.y));
   frame+=vec3(.27,.25,.215)*rhythm;
  }
 }
 vec3 dark=vec3(.014,.026,.042)*(.72+r*.6);
 float shade=maskRange(.12+.59*r,.99,p.y,dd.y)*step(.56,r);
 float blind= .13+.76*smoothstep(.0,.15,fract(uv.y*30.));
 vec3 room=dark+shade*mix(.077,.135,floorVar)*mix(.66,blind,1.-smoothstep(8.,47.,cityDistance));
 float live=step(unlitEnd,vCityPosition.x);
 float lamp=step(.78,r)*step(.19,floorVar)*maskRange(.75,.795,p.y+.06*ray.y,dd.y)*maskRange(.21,.85,p.x,dd.x);
 room+=mix(vec3(.16,.15,.12),vec3(.51,.39,.19),floorVar)*lamp*live;
 if(retail&&cityDistance<104.){
  vec3 hall=shopRoom(uv,ray,N,seed,live);
  room=mix(room,hall,1.-smoothstep(50.,103.,cityDistance));
 }
 vec3 reflectedGlass=sky*glassTint*(.45+.32*floorVar+.21*r)+dark*.72;
 if(kind>7.5){
  reflectedGlass*=kind>8.5?vec3(1.15,1.19,1.21):vec3(.91,1.23,1.27);
  reflectedGlass+=vec3(.026,.072,.082)*(.5+.5*smoothstep(.13,.36,p.y));
  reflectedGlass*=1.-.46*maskRange(.0,.182,p.y,dd.y);
 }
 vec3 paneColor=mix(room,reflectedGlass,(retail?.41:.70)+(retail?.44:.27)*fresnel);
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
