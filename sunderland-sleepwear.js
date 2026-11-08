import * as THREE from './vendor/three.module.js';
import {createWashAppearance} from './shower-appearance.js';
import {SHOWER_BODY} from './shower-body-data.js';

// An opaque bra and briefs, carried by the same skin weights as the body.
// Surface-space garment boundaries cannot slide or open when the rig bends.
export function applySunderlandSleepwear(actor){
 const appearance=createWashAppearance(actor),body=actor.getObjectByName('wash-continuous-body'),g=body.geometry;
 // Reuse the shower activity surface verbatim. Clothing changes only shading,
 // never silhouette, posed positions, normals, skin weights or landmark placement.
 const coords=new Float32Array(g.attributes.position.count*3);
 for(let i=0;i<g.attributes.position.count;i++)coords.set(SHOWER_BODY.vertices[i]?.[0]||[0,7,0],i*3);
 g.setAttribute('sleepBodyCoord',new THREE.BufferAttribute(coords,3));
 actor.userData.reviewBodyTemplate='wash-free-activity';
 const original=body.material,material=new THREE.MeshStandardMaterial({color:original.color,roughness:.9,metalness:0,side:THREE.DoubleSide});
 material.onBeforeCompile=shader=>{
  shader.vertexShader='attribute vec3 sleepBodyCoord;varying vec3 sleepCoord;\n'+shader.vertexShader;
  shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nsleepCoord=sleepBodyCoord;');
  shader.fragmentShader='varying vec3 sleepCoord;\n'+shader.fragmentShader;
  shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
float u=abs(sleepCoord.x),h=sleepCoord.y,z=sleepCoord.z;
float cup=1.0-length(vec2((u-0.80)/1.04,(h-3.40)/0.83));
cup=min(cup,(z-(0.42+0.50*smoothstep(3.25,4.23,h)))*2.0);
float band=min(min(h-2.92,3.20-h),1.72-u);
float bra=max(cup,band);
float legEdge=-0.82+1.16*pow(clamp(u/1.75,0.0,1.0),1.6);
float brief=min(1.10-h,h-legEdge);
brief=min(brief,1.9-u);
float edge=max(bra,brief),fabric=smoothstep(-0.012,0.012,edge);
float piping=1.0-smoothstep(0.016,0.045,abs(edge));
float weave=0.985+0.015*sin(h*620.0)*sin(sleepCoord.x*720.0);
vec3 cloth=mix(vec3(0.30,0.083,0.11)*weave,vec3(0.72,0.43,0.37),piping*0.8);
diffuseColor.rgb=mix(diffuseColor.rgb,cloth,fabric);
`);
 };
 material.customProgramCacheKey=()=> 'sunderland-strapless-soft-apex-6';body.material=material;body.userData.sleepwear=true;
 // The clothing is the visible surface; keep the supported static fit while
 // the actor's normal skeleton handles walking and resting poses.
 body.morphTargetInfluences?.fill(0);
 actor.userData.nightwear={style:'rose-bra-and-briefs',coverage:'opaque-strapless-bra-and-briefs',straps:0,fullness:actor.userData.karinaPreview?.fullness??actor.userData.sunderlandDesign?.fullness??1.15,geometry:true};
 let disposed=false;const dispose=()=>{if(disposed)return;disposed=true;body.material=original;material.dispose();appearance.dispose();delete actor.userData.nightwear;delete actor.userData.disposeNightwear;delete actor.userData.sleepwearCupFit;};
 dispose.setVisible=visible=>{if(!disposed)body.material=visible?material:original;};return dispose;
}
