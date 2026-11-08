import * as THREE from './vendor/three.module.js';

// One restrained palette shared by family clothing, coach paint and textiles.
export const HOME_PALETTE=Object.freeze({pine:'#496d68',cream:'#e5d8bd',oak:'#b49a73',clay:'#ad715b',ochre:'#b39961',ink:'#394b48'});
export const FAMILY_PALETTE=Object.freeze({Michael:HOME_PALETTE.pine,Karina:HOME_PALETTE.clay,Simon:'#586f80',Christina:HOME_PALETTE.ochre});

// Retain facial identity/UVs/alpha and anatomy. Reduce scan contrast rather
// than adding toon bands to realistic geometry. Call after wardrobe on clones.
export function applyFamilyArtDirection(model,name){
 model.traverse(mesh=>{
  if(!mesh.isMesh)return;
  for(const mat of Array.isArray(mesh.material)?mesh.material:[mesh.material]){
   if(!mat||!mat.map||!/head|body/i.test(mat.name)||/opacity|hair_cap/i.test(mat.name+' '+mesh.name))continue;
   const previous=mat.onBeforeCompile,previousKey=mat.customProgramCacheKey();
   mat.onBeforeCompile=shader=>{
    previous.call(mat,shader);
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
     float homeLuma=dot(diffuseColor.rgb,vec3(0.2126,0.7152,0.0722));
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(homeLuma),0.08);
     diffuseColor.rgb=diffuseColor.rgb*0.94+vec3(0.012,0.010,0.007);
     ${name==='Michael'&&/body/i.test(mat.name)?`// Neutral denim islands: retain seams but reduce photographic mottling.
     float homeChroma=max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b))-min(diffuseColor.r,min(diffuseColor.g,diffuseColor.b));
     float homeDenim=(1.0-smoothstep(0.035,0.085,homeChroma))*(1.0-smoothstep(0.28,0.40,homeLuma));
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.115,0.135,0.128)*(0.82+homeLuma*1.1),homeDenim*0.72);`:''}`);
   };
   mat.customProgramCacheKey=()=>previousKey+'-home-art-2-'+name;mat.needsUpdate=true;
  }
 });
}

export function homeWeaveTexture(){
 const canvas=document.createElement('canvas');canvas.width=256;canvas.height=512;
 const ctx=canvas.getContext('2d');ctx.fillStyle=HOME_PALETTE.cream;ctx.fillRect(0,0,256,512);
 for(const [y,h,color] of [[20,16,HOME_PALETTE.pine],[44,6,HOME_PALETTE.ochre],[68,3,HOME_PALETTE.clay],[440,3,HOME_PALETTE.clay],[462,6,HOME_PALETTE.ochre],[480,16,HOME_PALETTE.pine]]){ctx.fillStyle=color;ctx.fillRect(0,y,256,h);}
 ctx.fillStyle=HOME_PALETTE.pine;ctx.fillRect(10,0,4,512);ctx.fillRect(242,0,4,512);
 ctx.globalAlpha=.055;for(let y=0;y<512;y+=3){ctx.fillStyle=y%2?'#ffffff':'#394b48';ctx.fillRect(0,y,256,1);}ctx.globalAlpha=1;
 const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=8;return map;
}

export function homeLandscapeMaterial(){
 const c=document.createElement('canvas');c.width=512;c.height=384;const p=c.getContext('2d');
 p.fillStyle=HOME_PALETTE.cream;p.fillRect(0,0,512,384);
 p.fillStyle=HOME_PALETTE.ochre;p.beginPath();p.arc(370,105,42,0,Math.PI*2);p.fill();
 p.fillStyle='#98aa95';p.beginPath();p.moveTo(0,220);p.bezierCurveTo(140,110,190,290,340,195);p.bezierCurveTo(420,145,470,180,512,185);p.lineTo(512,384);p.lineTo(0,384);p.fill();
 p.fillStyle=HOME_PALETTE.pine;p.beginPath();p.moveTo(0,275);p.bezierCurveTo(110,200,230,260,330,275);p.bezierCurveTo(410,280,450,210,512,240);p.lineTo(512,384);p.lineTo(0,384);p.fill();
 p.strokeStyle=HOME_PALETTE.cream;p.lineWidth=7;p.beginPath();p.moveTo(230,384);p.bezierCurveTo(370,320,270,300,330,275);p.stroke();
 const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;return new THREE.MeshStandardMaterial({map,roughness:1,metalness:0});
}
