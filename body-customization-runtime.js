import * as T from './vendor/three.module.js';
import {createWashAppearance} from './shower-appearance.js';
import {SHOWER_BODY} from './shower-body-data.js';
import {readBodyProfile,normalizeBodyProfile} from './body-customization-profile.js';

export function prepareCustomBody(actor,{daywear=true,profileOverride=null}={}){
 const name=actor.userData.name;if(!['Karina','Sunderland'].includes(name))return actor;
 const p=profileOverride?normalizeBodyProfile(name,profileOverride):readBodyProfile(name);
 actor.userData.activityCanonicalHeight=actor.userData.height;
 actor.userData.karinaPreview={...p,enabled:true,face:actor.userData.karinaPreview?.face??false};
 actor.userData.bodyTemplate='Karina';actor.userData.customBodyProfile={...p};
 if(name==='Sunderland'){actor.userData.originalSunderlandDesign=actor.userData.sunderlandDesign;delete actor.userData.sunderlandDesign;}
 const appearance=createWashAppearance(actor),body=actor.getObjectByName('wash-continuous-body');
 actor.userData.carolineAppearance=appearance;actor.userData.carolineBody=body;
 body.userData.ownedGeometry=true;
 actor.updateMatrixWorld(true);const bounds=new T.Box3();
 actor.traverse(m=>{if(!m.isSkinnedMesh||!m.visible)return;m.skeleton.update();for(const i of new Set(m.geometry.index.array))bounds.expandByPoint(m.localToWorld(m.getVertexPosition(i,new T.Vector3())));});
 actor.userData.model.position.y-=bounds.min.y;actor.scale.setScalar(p.height/(bounds.max.y-bounds.min.y));actor.userData.height=p.height;
 actor.userData.bodyCustomization={version:1,name,profile:{...p},source:'shared-wash-and-rest-body',daywear};
 if(daywear){
  // The day outfit is carried by the exact activity surface and skin weights.
  // It therefore follows every saved body shape without garment intersections.
  const g=body.geometry,coords=new Float32Array(g.attributes.position.count*3);
  for(let i=0;i<g.attributes.position.count;i++)coords.set(SHOWER_BODY.vertices[i]?.[0]||[0,7,0],i*3);
  g.setAttribute('customBodyCoord',new T.BufferAttribute(coords,3));
  const mat=body.material,before=mat.onBeforeCompile;
  const top=new T.Color(name==='Sunderland'?'#bd625b':'#ad715b'),bottom=new T.Color(name==='Sunderland'?'#d9c6a2':'#354754'),trim=new T.Color('#e4d7bc');
  mat.onBeforeCompile=(shader,renderer)=>{
   before.call(mat,shader,renderer);shader.uniforms.bodyTop={value:top};shader.uniforms.bodyBottom={value:bottom};shader.uniforms.bodyTrim={value:trim};
   shader.vertexShader='attribute vec3 customBodyCoord;varying vec3 customCoord;\n'+shader.vertexShader;
   shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncustomCoord=customBodyCoord;');
   shader.fragmentShader='varying vec3 customCoord;uniform vec3 bodyTop;uniform vec3 bodyBottom;uniform vec3 bodyTrim;\n'+shader.fragmentShader;
   shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
float h=customCoord.y,u=abs(customCoord.x);
float torso=(1.0-smoothstep(1.68,1.75,u))*smoothstep(1.40,1.43,h)*(1.0-smoothstep(4.56,4.60,h));
float strap=0.0;
float topCoverage=max(torso,strap);
float hem=${name==='Sunderland'?'-1.55':'-5.7'};
float shorts=smoothstep(hem-.025,hem+.025,h)*(1.0-smoothstep(1.38,1.42,h))*(1.0-smoothstep(2.45,2.50,u));
float weave=.985+.015*sin(customCoord.x*590.0)*sin(h*670.0);
vec3 topColor=bodyTop*weave;
float edge=(1.0-smoothstep(.015,.045,abs(h-1.42)))+(1.0-smoothstep(.018,.045,abs(h-4.58)));
topColor=mix(topColor,bodyTrim,clamp(edge,0.0,1.0)*.55);
diffuseColor.rgb=mix(diffuseColor.rgb,topColor,topCoverage);
diffuseColor.rgb=mix(diffuseColor.rgb,bodyBottom*weave,shorts);
`);
  };
  mat.customProgramCacheKey=()=> 'last-home-custom-body-daywear-v3-'+name;mat.needsUpdate=true;
  body.name=name+'-day-continuous-body';mat.name=name+'-custom-day-body';
 }
 actor.userData.customBodyApplied=true;return actor;
}

// Karina's opaque sleep outfit follows the same customized surface, rather
// than fitting a fixed-size garment over a resized body.
export function applyCustomNightwear(actor){
 const appearance=createWashAppearance(actor),body=actor.getObjectByName('wash-continuous-body'),g=body.geometry,original=body.material,cloth=original.clone();
 const coords=new Float32Array(g.attributes.position.count*3);for(let i=0;i<g.attributes.position.count;i++)coords.set(SHOWER_BODY.vertices[i]?.[0]||[0,7,0],i*3);g.setAttribute('customSleepCoord',new T.BufferAttribute(coords,3));
 cloth.onBeforeCompile=(shader,renderer)=>{
  original.onBeforeCompile(shader,renderer);shader.vertexShader='attribute vec3 customSleepCoord;varying vec3 nightCoord;\n'+shader.vertexShader;shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nnightCoord=customSleepCoord;');shader.fragmentShader='varying vec3 nightCoord;\n'+shader.fragmentShader;
  shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
float h=nightCoord.y,u=abs(nightCoord.x);
float dress=smoothstep(-1.62,-1.58,h)*(1.0-smoothstep(4.56,4.60,h))*(1.0-smoothstep(1.86,1.90,u));
float straps=smoothstep(.66,.70,u)*(1.0-smoothstep(1.32,1.36,u))*smoothstep(4.53,4.56,h)*(1.0-smoothstep(5.28,5.31,h));
float coverage=max(dress,straps),weave=.985+.015*sin(h*620.0)*sin(nightCoord.x*670.0);
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.24,.36,.41)*weave,coverage);
`);
 };cloth.customProgramCacheKey=()=> 'custom-karina-cotton-nightwear-v1';body.material=cloth;
 actor.userData.nightwear={style:'opaque-cotton-strap-nightdress',coverage:'ordinary-neckline-upper-thigh-hem-with-short-lining',geometry:true,customBodyProfile:{...actor.userData.customBodyProfile}};
 let disposed=false;const dispose=()=>{if(disposed)return;disposed=true;body.material=original;cloth.dispose();appearance.dispose();delete actor.userData.nightwear;delete actor.userData.disposeNightwear;};dispose.setVisible=value=>{if(!disposed)body.material=value?cloth:original;};actor.userData.disposeNightwear=dispose;return dispose;
}
