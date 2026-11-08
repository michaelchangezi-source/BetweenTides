import {fitSunderlandClothes} from './sunderland-fit.js';
import * as THREE from './vendor/three.module.js';

export const SUNDERLAND_OUTFIT=Object.freeze({style:'coral-camisole-cream-shorts',top:'#bd625b',shorts:'#d9c6a2',trim:'#f0dec2',skin:'#d6bda5'});
const lowerBone=/Bip01_(?:Pelvis|[LR]_(?:Thigh|Calf|Foot|Toe))/;

function fitExposedCalves(mesh,geometry){
 const p=geometry.attributes.position,original=mesh.geometry.attributes.position,centres={};
 for(const side of ['L','R'])for(const label of ['Calf','Foot']){const i=mesh.skeleton.bones.findIndex(b=>b.name===`Bip01_${side}_${label}`);if(i>=0)centres[side+label]=new THREE.Vector3().setFromMatrixPosition(mesh.skeleton.boneInverses[i].clone().invert());}
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i);if(z<=-.935||z>=-.47||(z<-.885&&y<-.075))continue;
  const side=x>=0?'L':'R',knee=centres[side+'Calf'],ankle=centres[side+'Foot'];if(!knee||!ankle)continue;
  const t=THREE.MathUtils.clamp((knee.z-z)/(knee.z-ankle.z),0,1),centre=knee.clone().lerp(ankle,t),angle=Math.atan2((y-centre.y)/1.08,x-centre.x),below=THREE.MathUtils.clamp((t-.30)/.70,0,1);
  const rx=t<.30?THREE.MathUtils.lerp(.059,.066,t/.30):THREE.MathUtils.lerp(.066,.034,below),ry=t<.30?THREE.MathUtils.lerp(.062,.070,t/.30):THREE.MathUtils.lerp(.070,.039,below),blend=THREE.MathUtils.smoothstep(z,-.935,-.895)*(1-THREE.MathUtils.smoothstep(z,-.57,-.47));
  p.setXY(i,THREE.MathUtils.lerp(x,centre.x+Math.cos(angle)*rx,blend),THREE.MathUtils.lerp(y,centre.y+Math.sin(angle)*ry,blend));
 }
 p.needsUpdate=true;geometry.computeVertexNormals();geometry.deleteAttribute('tangent');
 const normals=geometry.attributes.normal,old=mesh.geometry.attributes.normal,buckets=new Map();
 for(let i=0;i<p.count;i++){if(p.getX(i)===original.getX(i)&&p.getY(i)===original.getY(i)){normals.setXYZ(i,old.getX(i),old.getY(i),old.getZ(i));continue;}const key=[p.getX(i),p.getY(i),p.getZ(i)].map(v=>Math.round(v*1e5)).join('_');(buckets.get(key)||buckets.set(key,[]).get(key)).push(i);}
 for(const ids of buckets.values()){const v=new THREE.Vector3();for(const id of ids)v.add(new THREE.Vector3().fromBufferAttribute(normals,id));v.normalize();for(const id of ids)normals.setXYZ(id,...v.toArray());}
 normals.needsUpdate=true;geometry.computeBoundingBox();geometry.computeBoundingSphere();
}

function trimCamisole(geometry,map){
 const p=geometry.attributes.position,uv=geometry.attributes.uv,index=geometry.index.array,parent=Array.from({length:p.count},(_,i)=>i),keys=new Map();
 const find=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;},join=(a,b)=>parent[find(a)]=find(b);
 for(let i=0;i<p.count;i++){const key=[p.getX(i),p.getY(i),p.getZ(i)].map(v=>Math.round(v*1e5)).join('_');if(keys.has(key))join(i,keys.get(key));else keys.set(key,i);}
 for(let t=0;t<index.length;t+=3){join(index[t],index[t+1]);join(index[t],index[t+2]);}
 const bounds=new Map();for(let i=0;i<p.count;i++){const id=find(i),b=bounds.get(id)||new THREE.Box3();b.expandByPoint(new THREE.Vector3().fromBufferAttribute(p,i));bounds.set(id,b);}
 const ties=new Set([...bounds].filter(([,b])=>Math.max(Math.abs(b.min.x),Math.abs(b.max.x))<.25&&b.max.z<.25&&b.min.z>-.1).map(([id])=>id));
 const canvas=document.createElement('canvas'),image=map.image;canvas.width=image.width;canvas.height=image.height;const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(image,0,0);const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data,col=new THREE.Color(),coord=new THREE.Vector2(),cloth=[];
 for(let i=0;i<p.count;i++){coord.fromBufferAttribute(uv,i);map.transformUv(coord);const x=THREE.MathUtils.clamp(Math.floor(coord.x*canvas.width),0,canvas.width-1),y=THREE.MathUtils.clamp(Math.floor(coord.y*canvas.height),0,canvas.height-1),k=(y*canvas.width+x)*4;col.setRGB(pixels[k]/255,pixels[k+1]/255,pixels[k+2]/255,THREE.SRGBColorSpace);cloth[i]=col.r>col.g*1.7&&col.b>col.g*1.05;}
 const data=Object.fromEntries(Object.entries(geometry.attributes).map(([name,a])=>[name,Array.from(a.array)])),next=[];let removed=0;
 function crossing(a,b){const t=(.055-p.getZ(a))/(p.getZ(b)-p.getZ(a)),id=data.position.length/3;for(const [name,attr] of Object.entries(geometry.attributes)){if(name==='skinIndex'||name==='skinWeight')continue;for(let k=0;k<attr.itemSize;k++)data[name].push(THREE.MathUtils.lerp(attr.getComponent(a,k),attr.getComponent(b,k),t));}const weights=new Map();for(const [v,amount] of [[a,1-t],[b,t]])for(let k=0;k<4;k++){const bone=geometry.attributes.skinIndex.getComponent(v,k),w=geometry.attributes.skinWeight.getComponent(v,k)*amount;weights.set(bone,(weights.get(bone)||0)+w);}const top=[...weights].sort((a,b)=>b[1]-a[1]).slice(0,4),sum=top.reduce((a,b)=>a+b[1],0);for(let k=0;k<4;k++){data.skinIndex.push(top[k]?.[0]||0);data.skinWeight.push((top[k]?.[1]||0)/sum);}return id;}
 for(let t=0;t<index.length;t+=3){const ids=[index[t],index[t+1],index[t+2]];if(ties.has(find(ids[0]))){removed++;continue;}
  const garment=ids.filter(i=>cloth[i]).length>=2&&ids.every(i=>Math.abs(p.getX(i))<.3);if(!garment||ids.every(i=>p.getZ(i)>=.055)){next.push(...ids);continue;}
  const clipped=[];for(let j=0;j<3;j++){const a=ids[j],b=ids[(j+1)%3],insideA=p.getZ(a)>=.055,insideB=p.getZ(b)>=.055;if(insideA)clipped.push(a);if(insideA!==insideB)clipped.push(crossing(a,b));}
  for(let j=1;j<clipped.length-1;j++)next.push(clipped[0],clipped[j],clipped[j+1]);removed++;
 }
 for(const [name,a] of Object.entries(geometry.attributes)){const Type=name==='skinIndex'?a.array.constructor:Float32Array;geometry.setAttribute(name,new THREE.BufferAttribute(new Type(data[name]),a.itemSize));}geometry.setIndex(next);geometry.computeBoundingSphere();return removed;
}

// Keep one continuous rigged surface. Garment edges follow bind-space seams,
// so sleeves, hands and moving legs cannot accidentally inherit the shorts.
// Geometry and material are actor-owned; Karina's cached source is untouched.
export function applySunderlandWardrobe(actor){
 if(actor.userData.name!=='Sunderland'||actor.userData.sunderlandWardrobe)return;
 let source;actor.userData.model.traverse(o=>{if(!source&&o.isSkinnedMesh&&/body/i.test(o.material?.name||''))source=o;});if(!source)return;
 const geometry=source.geometry.clone();fitExposedCalves(source,geometry);const trimmedTriangles=trimCamisole(geometry,source.material.map);
 const p=geometry.attributes.position,si=geometry.attributes.skinIndex,sw=geometry.attributes.skinWeight,lower=new Float32Array(p.count);
 for(let i=0;i<p.count;i++)for(let k=0;k<4;k++)if(lowerBone.test(source.skeleton.bones[si.getComponent(i,k)]?.name||''))lower[i]+=sw.getComponent(i,k);
 geometry.setAttribute('wardrobeLower',new THREE.Float32BufferAttribute(lower,1));source.geometry=geometry;source.userData.ownedGeometry=true;source.userData.sharedAsset=false;
 const material=source.material;material.color.set('#ffffff');material.roughness=.96;material.metalness=0;
 const rgb=hex=>{const c=new THREE.Color(hex);return `vec3(${c.r.toFixed(7)},${c.g.toFixed(7)},${c.b.toFixed(7)})`;};
 material.onBeforeCompile=shader=>{
  shader.vertexShader='attribute float wardrobeLower;\nvarying vec3 outfitBind;\nvarying float outfitLower;\n'+shader.vertexShader;
  shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\noutfitBind=position;outfitLower=wardrobeLower;');
  shader.fragmentShader='varying vec3 outfitBind;\nvarying float outfitLower;\n'+shader.fragmentShader;
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',THREE.ShaderChunk.map_fragment+`
#ifdef USE_MAP
float exposedLeg=0.0;
bool topFabric=sampledDiffuseColor.r>sampledDiffuseColor.g*1.7 && sampledDiffuseColor.b>sampledDiffuseColor.g*1.05 && outfitBind.z>0.04;
bool lowerSurface=!topFabric && outfitLower>0.52 && outfitBind.z<0.095 && outfitBind.z>-0.935 && (outfitBind.z>-0.905 || outfitBind.y>-0.075);
if(lowerSurface){
 float hem=smoothstep(-0.180,-0.177,outfitBind.z);
 float weave=0.99+0.01*sin(vMapUv.x*1800.0)*sin(vMapUv.y*1800.0);
 vec3 cloth=${rgb(SUNDERLAND_OUTFIT.shorts)}*weave;
 float seam=(1.0-smoothstep(0.002,0.007,abs(outfitBind.z+0.178))) + (1.0-smoothstep(0.008,0.014,abs(outfitBind.z-0.075)));
 cloth=mix(cloth,${rgb(SUNDERLAND_OUTFIT.trim)},clamp(seam,0.0,1.0)*0.65);
 diffuseColor.rgb=mix(${rgb(SUNDERLAND_OUTFIT.skin)},cloth,hem);
 exposedLeg=1.0-hem;
}else if(topFabric){
 float detail=clamp(dot(sampledDiffuseColor.rgb,vec3(0.33))*6.0,0.7,1.12);
 diffuseColor.rgb=${rgb(SUNDERLAND_OUTFIT.top)}*detail;
}
#endif
`);
  shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',THREE.ShaderChunk.normal_fragment_maps.replace('mapN.xy *= normalScale;','mapN.xy *= normalScale;\n#ifdef USE_MAP\nmapN=mix(mapN,vec3(0.0,0.0,1.0),exposedLeg);\n#endif'));
 };
 material.customProgramCacheKey=()=> 'sunderland-camisole-shorts-r18';material.needsUpdate=true;
 actor.userData.sunderlandWardrobe={...SUNDERLAND_OUTFIT,mesh:source.name,trimmedTriangles,continuous:true,nightwear:false};fitSunderlandClothes(actor);
}
