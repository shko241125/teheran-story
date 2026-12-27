import * as T from 'three'
import type {UrbanLight} from './light'

// Local metre frame at 06:17 KST near the summer solstice. See
// tools/bake-light.py --dawn for the matching low-angle building shadows.
export const dawnSun=new T.Vector3(.981537,.191232,-.003585).normalize()
export const noonSun=new T.Vector3(.5,1.675,1.).normalize()

/** A low source disk, forward scattering and high clouds. Preserve the
 * normal midday sky when leaving the episode, without a shader recompile. */
export function dawnSky(m:T.MeshBasicMaterial,lighting:UrbanLight,clock:{value:number}){
 m.onBeforeCompile=s=>{
  s.uniforms.skyFirstLight=lighting.dawn
  s.uniforms.skyClock=clock
  s.uniforms.eastSun={value:dawnSun}
  s.vertexShader='varying vec3 skydir;\n'+s.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    skydir=mat3(modelMatrix)*position;
  `)
  s.fragmentShader=`
    uniform vec3 eastSun;
    uniform float skyFirstLight;
    uniform float skyClock;
    varying vec3 skydir;
  `+s.fragmentShader.replace('#include <map_fragment>',`
    // The horizon and the bright solar aureole stay in place. Higher
    // cloud layers move slightly faster and have a second, finer drift.
    vec3 heading=normalize(skydir);
    float altitude=smoothstep(.01,.54,heading.y);
    float fixedSun=1.-smoothstep(.06,.29,length(vMapUv-vec2(.603,.771)));
    float drift=skyClock*.00048;
    vec2 curl=vec2(sin(heading.x*8.+skyClock*.012),cos(heading.z*10.+skyClock*.016));
    vec2 clouds=vMapUv+vec2(drift,0.)+curl*.0022*altitude;
    vec3 daylight=texture2D(map,clouds).rgb;
    vec3 vapour=texture2D(map,vMapUv+vec2(drift*.63,.009*altitude)).rgb;
    diffuseColor.rgb*=mix(texture2D(map,vMapUv).rgb,mix(daylight,vapour,.135),altitude*(1.-fixedSun));
    if(skyFirstLight>.0){
     vec3 dir=normalize(skydir);
     float height=max(0.,dir.y);
     float up=smoothstep(.005,.56,height);
     float facing=smoothstep(-.94,.95,dir.x);
     vec3 top=mix(vec3(.235,.415,.641),vec3(.061,.147,.343),height);
     vec3 band=mix(vec3(.643,.603,.695),vec3(1.0,.593,.339),facing);
     vec3 sky=mix(band,top,up);
     float cloud=smoothstep(.115,.828,diffuseColor.r)*smoothstep(.0,.15,dir.y);
     sky=mix(sky,vec3(.953,.722,.592)+diffuseColor.rgb*.137,cloud*.62);
     float r=length(dir-eastSun);
     float halo=.2/(1.+14.*r*r)+.63/(1.+128.*r*r);
     float limb=1.-smoothstep(.0035,.0065,r);
     float flare=.83*exp(-r*31.)+limb*1.24;
     sky+=vec3(1.,.653,.242)*halo+vec3(1.,.878,.68)*flare;
     diffuseColor.rgb=mix(diffuseColor.rgb,sky,skyFirstLight);
    }
  `)
 }
}
