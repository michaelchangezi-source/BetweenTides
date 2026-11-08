import * as T from './vendor/three.module.js';

export function terrainMaterial(assets){
 const mat=assets.pbr('coast_sand_02','#efe7d4');mat.normalScale.set(.55,.55);
 mat.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,{forestColor:{value:assets.maps.forest_floor.color},wetColor:{value:assets.maps.damp_beach_sand.color},rockColor:{value:assets.maps.coast_land_rocks_01.color}});
  shader.vertexShader='attribute vec3 natureBiome; varying vec3 vNatureBiome; varying vec2 vNatureGround;\n'+shader.vertexShader;
  shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvNatureBiome=natureBiome;vNatureGround=position.xz;');
  shader.fragmentShader='uniform sampler2D forestColor;uniform sampler2D wetColor;uniform sampler2D rockColor;varying vec3 vNatureBiome;varying vec2 vNatureGround;\n'+shader.fragmentShader;
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
vec3 forestSample=texture2D(forestColor,vNatureGround*.24).rgb;
vec3 wetSample=texture2D(wetColor,vNatureGround*.15).rgb;
vec3 rockSample=texture2D(rockColor,vNatureGround*.13).rgb;
diffuseColor.rgb=mix(diffuseColor.rgb,forestSample*.96,vNatureBiome.x*.92);
diffuseColor.rgb=mix(diffuseColor.rgb,rockSample, vNatureBiome.z*.9);
diffuseColor.rgb=mix(diffuseColor.rgb,wetSample*.86,vNatureBiome.y*.92);
float coastalLuma=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(coastalLuma),.55)*vec3(.72,.82,.88);`);
  shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.32,vNatureBiome.y*.65);');
 };mat.customProgramCacheKey=()=> 'between-tides-terrain-blend-030';return mat;
}
export function skyMaterial(assets){return new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{natureTime:assets.time,night:assets.night,weather:assets.weather,sunDirection:{value:new T.Vector3(-.63,.56,.38).normalize()}},vertexShader:`varying vec3 vDirection;void main(){vDirection=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,fragmentShader:`
uniform float natureTime;uniform float night;uniform float weather;uniform vec3 sunDirection;varying vec3 vDirection;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
void main(){vec3 d=normalize(vDirection);float h=max(d.y,0.0);vec3 day=mix(vec3(.69,.82,.82),vec3(.24,.51,.67),pow(h,.5));
float sun=max(dot(d,sunDirection),0.0);day+=vec3(1.0,.77,.48)*pow(sun,480.0)*1.7+vec3(.13,.1,.055)*pow(sun,12.0);
vec2 p=d.xz/(h+.22)*1.4+vec2(natureTime*.004,0);float cloud=noise(p)*.55+noise(p*2.03)*.27+noise(p*4.1)*.13;cloud=smoothstep(.52-weather*.12,.79,cloud)*(1.0-smoothstep(.01,.16,-d.y));day=mix(day,vec3(.91,.93,.9)*(1.0-weather*.4),cloud*.77);day=mix(day,vec3(.45,.53,.56),weather*.4);
vec3 dark=mix(vec3(.012,.024,.045),vec3(.001,.003,.012),pow(h,.5));float stars=step(.9983,hash(floor(d.xz/(h+.08)*600.0)))*smoothstep(.1,.45,h);dark+=vec3(stars*.5)+vec3(.45,.55,.66)*pow(max(dot(d,normalize(vec3(.4,.65,-.3))),0.0),1300.0);gl_FragColor=vec4(mix(day,dark,night),1.0);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`} );}
export function seaMaterial(assets,{pond=false}={}){
 const mat=assets.register(new T.MeshStandardMaterial({color:pond?'#658e76':'#2f8595',roughness:.19,metalness:0,transparent:pond,opacity:pond?.83:1}));
 mat.userData.nightNoEnvironment=true;mat.onBeforeCompile=shader=>{Object.assign(shader.uniforms,{natureTime:assets.time,natureNight:assets.night});
  shader.vertexShader='uniform float natureTime;varying vec3 vWaterPosition;\n'+shader.vertexShader;
  shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
transformed.y+=sin(position.x*.38+natureTime*.8)*${pond?'.012':'.045'}+sin(position.z*.61-natureTime*.65)*${pond?'.008':'.028'};
vWaterPosition=(modelMatrix*vec4(transformed,1.0)).xyz;`);
  shader.fragmentShader='uniform float natureTime;uniform float natureNight;varying vec3 vWaterPosition;\n'+shader.fragmentShader;
  shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
float radius=length(vWaterPosition.xz);float angle=atan(vWaterPosition.z,vWaterPosition.x);
float shore=43.5+2.8*sin(angle*3.0+.4)+1.7*sin(angle*5.0-.6)+.8*cos(angle*9.0);
float depth=smoothstep(shore-1.0,shore+18.0,radius);
vec3 water=mix(vec3(.11,.38,.36),vec3(.018,.09,.16),depth);
${pond?'water=vec3(.08,.18,.13);':''}
float band=abs(radius-shore+.5+sin(natureTime*.6+angle*8.0)*.36);
float foam=(1.0-smoothstep(.05,.45,band))*(.5+.5*sin(angle*53.0+natureTime*.4));
${pond?'foam=0.0;':''}
water=mix(water,vec3(.7,.82,.77),foam*.65);diffuseColor.rgb=water*mix(1.0,.33,natureNight);`);
  shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
normal=normalize(normal+vec3(sin(vWaterPosition.x*1.5+natureTime)*.08,cos(vWaterPosition.z*1.9-natureTime*.7)*.09,0.0));`);
 };mat.customProgramCacheKey=()=>pond?'between-tides-pond-030':'between-tides-sea-030';return mat;
}
