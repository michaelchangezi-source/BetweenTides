import {refineHeadSurface} from './natural-character.js';
import * as THREE from './vendor/three.module.js';
import {attachNativeHair,loadNativeHairDetail} from './karina-native-hair.js';
import {rigBone} from './couple-pose-helper.js';
import {normalizeSunderlandDesign} from './sunderland-design.js';

// Isolated review profile. Never stored under a game/save or Sunderland key.
export const PROFILE_KEY='karina-isolated-review-v3';
export const DEFAULT_PROFILE=Object.freeze({enabled:true,chest:'teardrop',fullness:2.25,hips:'original',hipFullness:1,bodyWidth:1.03,waist:.96,pelvisWidth:1.04,thigh:1.10,landmarkScale:1.4,landmarkLower:.035,face:true});
const bound=(v,lo,hi,fallback)=>Number.isFinite(Number(v))?THREE.MathUtils.clamp(Number(v),lo,hi):fallback;
export function normalizeProfile(p={}){return {...normalizeSunderlandDesign({...DEFAULT_PROFILE,...p}),enabled:p.enabled!==false,face:p.face!==false,bodyWidth:bound(p.bodyWidth,1,1.22,DEFAULT_PROFILE.bodyWidth),waist:bound(p.waist,.85,1.12,DEFAULT_PROFILE.waist),pelvisWidth:bound(p.pelvisWidth,1,1.3,DEFAULT_PROFILE.pelvisWidth),thigh:bound(p.thigh,1,1.35,DEFAULT_PROFILE.thigh),landmarkScale:bound(p.landmarkScale,.8,1.8,1.4),landmarkLower:bound(p.landmarkLower,0,.10,.035)};}
let profile=normalizeProfile(DEFAULT_PROFILE),headMap=null;
try{const saved=localStorage.getItem(PROFILE_KEY);if(saved)profile=normalizeProfile(JSON.parse(saved));}catch{}
export function getPreviewProfile(){return {...profile};}
export function setPreviewProfile(p){profile=normalizeProfile({...profile,...p});try{localStorage.setItem(PROFILE_KEY,JSON.stringify(profile));}catch{}return getPreviewProfile();}
export async function loadPreviewFace(){await loadNativeHairDetail();headMap=await new THREE.TextureLoader().loadAsync('./assets/characters/karina-preview/head-color.png');headMap.colorSpace=THREE.SRGBColorSpace;headMap.flipY=false;headMap.anisotropy=4;headMap.userData.cachedAsset=true;}

export function applyKarinaPreview(actor,hairSource,options={}){
 const profile=options.profile??getPreviewProfile();
 if((!options.profile&&actor.userData.name!=='Karina')||!profile.enabled)return;
 actor.userData.karinaPreview={...profile};
 let headSource=null;
 actor.userData.model.traverse(mesh=>{
  if(!mesh.isSkinnedMesh||!mesh.material)return;
  if(profile.face&&headMap&&/head/i.test(mesh.material.name)){
   headSource??=mesh;
   const geometry=mesh.geometry.clone(),position=geometry.attributes.position;
   for(let i=0;i<position.count;i++){
    let x=position.getX(i),y=position.getY(i),z=position.getZ(i);const front=THREE.MathUtils.smootherstep(-y,.025,.09);
    const jaw=Math.exp(-(((z-.79)/.037)**2))*THREE.MathUtils.smootherstep(Math.abs(x),.035,.075)*front;
    const cheek=Math.exp(-(((z-.85)/.035)**2))*Math.exp(-(((Math.abs(x)-.055)/.027)**2))*front;
    x*=1-.12*jaw+.025*cheek;z-=.003*jaw;
    const lips=Math.exp(-(((z-.81)/.018)**2))*Math.exp(-((x/.034)**2))*front;y-=.0025*lips;
    position.setXYZ(i,x,y,z);
   }
   geometry.computeVertexNormals();const normal=geometry.attributes.normal,buckets=new Map();for(let i=0;i<position.count;i++){const key=[position.getX(i),position.getY(i),position.getZ(i)].map(n=>Math.round(n*1e5)).join(',');const ids=buckets.get(key)||[];ids.push(i);buckets.set(key,ids);}for(const ids of buckets.values()){const n=new THREE.Vector3();for(const i of ids)n.add(new THREE.Vector3().fromBufferAttribute(normal,i));n.normalize();for(const i of ids)normal.setXYZ(i,n.x,n.y,n.z);} geometry.computeBoundingSphere();geometry.deleteAttribute('tangent');mesh.geometry=geometry;mesh.userData.ownedGeometry=true;
   const mat=mesh.material;mat.map=headMap;mat.color.set('#ffffff');mat.normalScale?.set(.12,.12);mat.roughness=.67;mat.envMapIntensity=.62;
   // The source shares one atlas for eyes and skin: use UV classification,
   // not a nonexistent material named "eye".
   const before=mat.onBeforeCompile,key=mat.customProgramCacheKey();
   mat.onBeforeCompile=(shader,renderer)=>{before.call(mat,shader,renderer);shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    #ifdef USE_MAP
    float irisRegion=(1.0-smoothstep(0.065,0.078,length(vMapUv-vec2(0.264,0.93))));
    roughnessFactor=mix(roughnessFactor,0.23,irisRegion);
    #endif`);};
   mat.customProgramCacheKey=()=>key+'-karina-review-face-2';mat.needsUpdate=true;
  }
  if(profile.face&&/preview-hair-shell/i.test(mesh.material.name))mesh.visible=false;
  if(!options.profile&&profile.face&&/hair_cap/i.test(mesh.material.name)){mesh.material.map=headMap;mesh.material.color.set('#ffffff');mesh.material.roughness=.6;}
  if(profile.face&&/opacity/i.test(mesh.material.name)){
   mesh.visible=false;mesh.material.color.set('#50433b');mesh.material.alphaTest=.32;mesh.material.roughness=.7;mesh.castShadow=true;
  }
 });
 if(profile.face&&headSource&&hairSource){actor.updateMatrixWorld(true);const origin=actor.worldToLocal(rigBone(actor,'LEye').getWorldPosition(new THREE.Vector3())).add(actor.worldToLocal(rigBone(actor,'REye').getWorldPosition(new THREE.Vector3()))).multiplyScalar(.5);attachNativeHair(actor,hairSource,headSource,origin,{style:options.hairStyle});actor.userData.reviewHair={revision:9,napeRepair:actor.userData.nativeNapeRepair,recoveredTriangles:actor.userData.recoveredHairTriangles,style:options.hairStyle==='bob'?'caroline-side-part-bob':'native-side-part-low-gather',triangles:actor.userData.hairTriangles};}
}

// Smooth changes around the torso and each thigh axis. The neck, wrists,
// knees and feet have zero displacement, preserving their shared seams/IK.
export function previewBodyOffset([x,y,z],factor,p){
 const smooth=THREE.MathUtils.smootherstep,side=Math.sign(x),u=Math.abs(x);
 const torso=smooth(y,-1.9,-.5)*(1-smooth(y,3.7,4.8))*(1-smooth(u,1.8,2.5));
 const waist=Math.exp(-(((y-1.9)/.95)**2))*torso;
 const pelvis=Math.exp(-(((y+.2)/1.45)**2))*smooth(y,-3.6,-2.3)*(1-smooth(y,1.2,2.4))*(1-smooth(u,2,2.6));
 const width=(p.bodyWidth-1)*torso+(p.waist-1)*waist+(p.pelvisWidth-1)*pelvis;
 const thigh=smooth(y,-3.7,-2.9)*(1-smooth(y,-.2,.6))*(1-smooth(u,2.6,3.0));
 const axis=1.10365+THREE.MathUtils.clamp((.48615-y)/4.180975,0,1)*.4775;
 let dx=x*width+side*(u-axis)*(p.thigh-1)*thigh;
 let dz=(z-.15)*((p.bodyWidth-1)*.65*torso+(p.waist-1)*.45*waist+(p.pelvisWidth-1)*.4*pelvis)+(z-.25)*(p.thigh-1)*thigh;
 // Keep the existing source mesh. Broaden the attachment gently while
 // reducing its tubular projection; all fields fade before arms and neck.
 const chest=smooth(y,2.05,2.65)*(1-smooth(y,4.35,4.95))*smooth(z,.85,1.55)*(1-smooth(u,1.65,2.15));
 dx+=side*(u-.83)*.05*chest;
 const dy=-.06*chest;
 dz-=Math.max(0,z-1.2)*.12*chest;
 // Ease the posterior hip bulge without shrinking the thigh joint.
 const rear=pelvis*(1-smooth(z,-.55,.05));
 dz+=Math.max(0,-z-.35)*.08*rear;
 return [dx*factor,dy*factor,dz*factor];
}
