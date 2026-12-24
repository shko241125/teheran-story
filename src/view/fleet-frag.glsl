varying vec4 fleetInfo;
varying vec3 fleetGlow;
varying vec2 fleetUv;
varying vec3 factory;
varying vec3 localBody;
uniform vec4 panelEdges; // door cuts and sill
uniform vec4 wheelCenters;
uniform sampler2D carDetails;
uniform sampler2D cityTags;
uniform sampler2D taxiMarks;
void fleetGraphics(inout vec3 base){
 float z=localBody.z, h=localBody.y;
 vec3 dif=abs(z-panelEdges.xyz);
 float groove=min(min(dif.x,dif.y),dif.z);
 float width=max(.002,min(.026,fwidth(z)*.76));
 if(fleetInfo.w>.5){
  if(fleetInfo.w<1.5)base=texture2D(cityTags,fleetUv).rgb;
  else base=texture2D(carDetails,fleetUv).rgb;
 }
 if(factory.y>.5&&fleetInfo.x>.5&&fleetInfo.x<1.5&&abs(localBody.x)>.72){
  // Reverse the passenger side so the Hangul reads from the street.
  bool front=localBody.z<panelEdges.y;
  float signX=sign(localBody.x);
  float u=front?.25-signX*(localBody.z+.362)/2.24:.75-signX*(localBody.z-.682)/1.704;
  vec2 uv=vec2(u,.5-(localBody.y-.543)/.415);
  if((front?u>.0&&u<.5:u>.5&&u<1.)&&uv.y>.0&&uv.y<1.){
   vec4 sticker=texture2D(taxiMarks,uv);
   base=mix(base,sticker.rgb,sticker.a);
  }
  if(z>-.945&&z<1.102&&uv.y>.74&&uv.y<.95)base=uv.y<.87?vec3(.016,.023,.034):vec3(.794,.85,.86);
 }
 // Match the seams baked into the detailed Blender rig. Separating
 // glazing and pillar response keeps the silhouette at street distances.
 if(abs(localBody.x)>.605&&h>panelEdges.w){
  float skirt=abs(h-panelEdges.w-.018);
  float between=smoothstep(panelEdges.x-.04,panelEdges.x+.05,z)*(1.-smoothstep(panelEdges.z-.33,panelEdges.z-.18,z));
  float stroke=min(groove,skirt+(1.-between)*.1);
  float inside=1.-smoothstep(.002,.0065+width,stroke);
  base*=1.-inside*clamp(.006/width,.12,.84);
 }
}
