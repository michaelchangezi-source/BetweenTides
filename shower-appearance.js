import {fairMichaelUpperBody,fairMichaelRetainedNeck,relaxMichaelShoulders,michaelUpperTorsoWeights} from './michael-upper-body.js';
import {tuneCloseupFace} from './character-polish.js';
import {enableDualQuaternionSkinning,setSkinningReview,disposeSkinningResources,restoreSkinningForGeometry} from './dual-quaternion-skinning.js';
import {createJointSurfaceCorrective} from './joint-surface-corrective.js';
import {previewBodyOffset} from './karina-preview-profile.js';
import {sunderlandShapeOffset} from './sunderland-design.js';
import * as THREE from './vendor/three.module.js';
import {rigBone} from './couple-pose-helper.js';
import {createChestDynamics} from './chest-dynamics.js';
import {karinaChestOffset} from './karina-body-profile.js';
import {anatomyLandmarks} from './shower-anatomy.js';
import {SHOWER_BODY} from './shower-body-data.js';
import {fairRetainedNeck,createWristContour} from './joint-surface.js';

const component=(a,i,k)=>k===0?a.getX(i):k===1?a.getY(i):k===2?a.getZ(i):a.getW(i);
const nameOf=label=>label.startsWith('Bip01_')?label:'Bip01_'+label.replaceAll(' ','_');
const topWeights=entries=>{const sum=new Map();for(const [id,w] of entries)sum.set(id,(sum.get(id)||0)+w);const top=[...sum].filter(([,w])=>w>1e-7).sort((a,b)=>b[1]-a[1]).slice(0,4),total=top.reduce((n,[,w])=>n+w,0);return top.map(([id,w])=>[id,w/total]);};

export function softenWaistWeights(source,initial,neighbours,boneNames){
 const pelvis=boneNames.indexOf('Bip01_Pelvis');
 const mask=source.map(v=>THREE.MathUtils.smootherstep(v[1],.35,1.05)*(1-THREE.MathUtils.smootherstep(v[1],2.45,3.15))*(1-THREE.MathUtils.smoothstep(Math.abs(v[0]),1.8,2.4))*(1-THREE.MathUtils.smoothstep(v[2],.9,1.4)));
 const trim=(entries,i)=>topWeights(entries.flatMap(([id,w])=>/_[LR]_Thigh$/.test(boneNames[id])&&pelvis>=0?[[id,w*(1-mask[i])],[pelvis,w*mask[i]]]:[[id,w]]));
 let weights=initial.map((w,i)=>mask[i]?new Map(trim([...w],i)):w);
 for(let pass=0;pass<12;pass++)weights=weights.map((w,i)=>{
  const amount=.5*mask[i];if(!amount||!neighbours[i].size)return w;
  const mixed=new Map([...w].map(([id,v])=>[id,v*(1-amount)]));
  for(const j of neighbours[i])for(const [id,v] of weights[j])mixed.set(id,(mixed.get(id)||0)+v*amount/neighbours[i].size);
  return new Map(trim([...mixed],i));
 });
 let vertices=0,maxChange=0;for(let i=0;i<weights.length;i++)if(mask[i]){vertices++;for(const [id,w]of weights[i])maxChange=Math.max(maxChange,Math.abs(w-(initial[i].get(id)||0)));}
 return {weights,mask,stats:{vertices,maxChange}};
}

export function fairMichaelBackSurface(points,source,neighbours){
 const mask=source.map(v=>THREE.MathUtils.smootherstep(v[1],1.1,1.9)*(1-THREE.MathUtils.smootherstep(v[1],4.7,5.5))*(1-THREE.MathUtils.smootherstep(Math.abs(v[0]),1.3,2.0))*(1-THREE.MathUtils.smootherstep(v[2],-.2,.25)));
 let fair=points.map(p=>p.clone());
 const pass=gain=>{fair=fair.map((p,i)=>{if(!mask[i]||!neighbours[i].size)return p;const mean=new THREE.Vector3();for(const j of neighbours[i])mean.add(fair[j]);return p.clone().lerp(mean.multiplyScalar(1/neighbours[i].size),gain*mask[i]);});};
 for(let i=0;i<18;i++){pass(.45);pass(-.46);}for(let i=0;i<16;i++)pass(.32);
 let maxOffsetMm=0,vertices=0;
 fair=fair.map((p,i)=>{if(!mask[i])return points[i];const delta=p.clone().sub(points[i]).clampLength(0,.012);maxOffsetMm=Math.max(maxOffsetMm,delta.length()*1000);vertices++;return points[i].clone().add(delta);});
 return {points:fair,mask,stats:{vertices,maxOffsetMm}};
}

// Clip at a real neck cross-section. Keep every original facial vertex above
// that plane; intersected triangles get interpolated UVs and skin weights.
export function clipNeck(mesh,actor,plane,neck){
 const g=mesh.geometry,inv=actor.matrixWorld.clone().invert(),cache=new Map(),vertices=[],indices=[],lookup=new Map();
 function original(i){if(cache.has(i))return cache.get(i);const attrs={};for(const [name,a] of Object.entries(g.attributes))if(!['skinIndex','skinWeight','tangent'].includes(name))attrs[name]=Array.from({length:a.itemSize},(_,k)=>component(a,i,k));const weights=Array.from({length:4},(_,k)=>[component(g.attributes.skinIndex,i,k),component(g.attributes.skinWeight,i,k)]);const v={key:'v'+i,p:mesh.getVertexPosition(i,new THREE.Vector3()).applyMatrix4(mesh.matrixWorld).applyMatrix4(inv),attrs,weights,edge:false};cache.set(i,v);return v;}
 function edge(a,b){const t=(plane-a.p.y)/(b.p.y-a.p.y),attrs={};for(const name of Object.keys(a.attrs))attrs[name]=a.attrs[name].map((v,i)=>THREE.MathUtils.lerp(v,b.attrs[name][i],t));return {key:[a.key,b.key].sort().join('/'),p:a.p.clone().lerp(b.p,t),attrs,weights:topWeights([...a.weights.map(([id,w])=>[id,w*(1-t)]),...b.weights.map(([id,w])=>[id,w*t])]),edge:true};}
 function add(v){if(lookup.has(v.key))return lookup.get(v.key);const id=vertices.length;vertices.push(v);lookup.set(v.key,id);return id;}
 for(let i=0;i<g.index.count;i+=3){const input=[0,1,2].map(k=>original(g.index.getX(i+k))),poly=plane===null?[...input]:[];for(let j=0;plane!==null&&j<3;j++){const a=input[j],b=input[(j+1)%3],ina=a.p.y>=plane,inb=b.p.y>=plane;if(ina)poly.push(a);if(ina!==inb)poly.push(edge(a,b));}for(let j=1;j<poly.length-1;j++)indices.push(add(poly[0]),add(poly[j]),add(poly[j+1]));}
 const out=new THREE.BufferGeometry();for(const [name,a] of Object.entries(g.attributes)){if(['skinIndex','skinWeight','tangent'].includes(name))continue;out.setAttribute(name,new THREE.Float32BufferAttribute(vertices.flatMap(v=>v.attrs[name]),a.itemSize));}
 const ids=[],weights=[];for(const v of vertices){const w=topWeights(v.weights);for(let k=0;k<4;k++){ids.push(w[k]?.[0]||0);weights.push(w[k]?.[1]||0);}}out.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(ids,4));out.setAttribute('skinWeight',new THREE.Float32BufferAttribute(weights,4));out.setIndex(indices);out.computeBoundingSphere();
 // Rebind cut vertices from the posed intersection. Interpolating bind-space
 // positions and bone weights independently can move the two sides apart.
 const toSkinSpace=mesh.bindMatrixInverse.clone().invert().multiply(mesh.matrixWorld.clone().invert()).multiply(actor.matrixWorld);
 const fromBindSpace=mesh.bindMatrix.clone().invert();
 const position=out.attributes.position;
 for(const [index,vertex] of vertices.entries()){
  if(!vertex.edge)continue;
  const weighted=new THREE.Matrix4();
  weighted.elements.fill(0);
  for(let slot=0;slot<4;slot++){
   const weight=out.attributes.skinWeight.getComponent(index,slot);
   const boneIndex=out.attributes.skinIndex.getComponent(index,slot);
   for(let k=0;k<16;k++)weighted.elements[k]+=mesh.skeleton.boneMatrices[boneIndex*16+k]*weight;
  }
  const point=vertex.p.clone().applyMatrix4(toSkinSpace).applyMatrix4(weighted.invert()).applyMatrix4(fromBindSpace);
  position.setXYZ(index,point.x,point.y,point.z);
 }
 out.computeBoundingSphere();
 const adjacency=new Map(),weld=new Map(),canonical=new Map();for(let i=0;i<vertices.length;i++){const key=vertices[i].p.toArray().map(v=>Math.round(v*100000)).join(',');if(!weld.has(key))weld.set(key,i);canonical.set(i,weld.get(key));}
 const boundaryEdges=new Map();for(let t=0;t<indices.length;t+=3)for(let k=0;k<3;k++){const a=canonical.get(indices[t+k]),b=canonical.get(indices[t+(k+1)%3]);if(a!==undefined&&b!==undefined&&a!==b){const key=[a,b].sort((a,b)=>a-b).join(',');boundaryEdges.set(key,(boundaryEdges.get(key)||0)+1);}}
 for(const [key,count] of boundaryEdges){if(count!==1)continue;const [a,b]=key.split(',').map(Number);if(!adjacency.has(a))adjacency.set(a,new Set());if(!adjacency.has(b))adjacency.set(b,new Set());adjacency.get(a).add(b);adjacency.get(b).add(a);}

 const components=[],seen=new Set();for(const id of adjacency.keys()){if(seen.has(id))continue;const stack=[id],part=[];while(stack.length){const v=stack.pop();if(seen.has(v))continue;seen.add(v);part.push(v);stack.push(...adjacency.get(v));}components.push(part);}
 out.userData.loops=components.map(ids=>({count:ids.length,centre:ids.reduce((p,i)=>p.add(vertices[i].p),new THREE.Vector3()).multiplyScalar(1/ids.length).toArray()}));
 let pixelData=null,texWidth=0,texHeight=0;const tex=mesh.material.previewSourceMap??mesh.material.map;if(tex?.image){const canvas=document.createElement('canvas');texWidth=canvas.width=tex.image.width;texHeight=canvas.height=tex.image.height;const ctx=canvas.getContext('2d');ctx.drawImage(tex.image,0,0);pixelData=ctx.getImageData(0,0,texWidth,texHeight).data;}
 const skinScore=ids=>{if(!pixelData)return 0;let sum=0;for(const id of ids){const uv=new THREE.Vector2(...vertices[id].attrs.uv);tex.transformUv(uv);const x=THREE.MathUtils.clamp(Math.floor(uv.x*texWidth),0,texWidth-1),y=THREE.MathUtils.clamp(Math.floor(uv.y*texHeight),0,texHeight-1),i=(y*texWidth+x)*4,r=pixelData[i],g=pixelData[i+1],b=pixelData[i+2];if(r>65&&r>g*1.05&&r>b*1.12)sum++;}return sum/ids.length;};
 for(let i=0;i<vertices.length;i++)vertices[i].isSkin=skinScore([i])>.5;
 return {geometry:out,surface:vertices,boundaries:components.map(ids=>{const order=[],visited=new Set();let current=ids[0];while(current!==undefined&&!visited.has(current)){order.push(current);visited.add(current);current=[...adjacency.get(current)].find(i=>!visited.has(i));}return order.map(index=>({...vertices[index],index}));}),ring:(components.filter(ids=>ids.length>=6&&ids.reduce((n,i)=>n+vertices[i].p.y,0)/ids.length<neck.y+.10).sort((a,b)=>{const centre=ids=>ids.reduce((p,i)=>p.add(vertices[i].p),new THREE.Vector3()).multiplyScalar(1/ids.length);return (skinScore(b)-skinScore(a))*10+centre(a).distanceToSquared(neck)-centre(b).distanceToSquared(neck);})[0]||[]).map(index=>({...vertices[index],index}))};
}

export function createWashAppearance(actor){if(actor.userData.name==='Michael')relaxMichaelShoulders(actor);
 const review=actor.userData.karinaPreview,design=review||actor.userData.sunderlandDesign;
 actor.updateMatrixWorld(true);
 const all=[];actor.userData.model.traverse(o=>{if(o.isSkinnedMesh)all.push(o);});
 const linearized=all.filter(mesh=>mesh.geometry.userData.homeDQBind);for(const mesh of linearized)setSkinningReview(mesh,false);
 const bodySource=all.find(o=>/body/i.test(o.material?.name||'')),head=all.find(o=>/head/i.test(o.material?.name||''));
 if(!bodySource||!head)throw new Error('Missing body/head surface for '+actor.userData.name);
 bodySource.skeleton.update();head.skeleton.update();
 const actorInverse=actor.matrixWorld.clone().invert(),world=actor.matrixWorld.clone(),local=label=>rigBone(actor,label).getWorldPosition(new THREE.Vector3()).applyMatrix4(actorInverse),neck=local('Neck'),height=(actor.userData.activityCanonicalHeight??actor.userData.height)||1.75;
 const michael=actor.userData.name==='Michael';
 const plane=neck.y+(michael?.045:.04),originalHead=head.geometry,clipped=clipNeck(head,actor,plane,neck);
 if(clipped.ring.length<6){clipped.geometry.dispose();throw new Error('No usable neck boundary for '+actor.userData.name);}
 // The original lower neck includes jaw/head influences. Reassign the
 // cervical join to Neck, fading back to the original face weights above it.
 // Preserve its fitted rest surface and normals while changing the binding.
 const cervicalId=head.skeleton.bones.findIndex(b=>b.name===nameOf('Neck'));
 const skinMatrix=weights=>{const m=new THREE.Matrix4();m.elements.fill(0);for(const [id,w] of weights)for(let k=0;k<16;k++)m.elements[k]+=head.skeleton.boneMatrices[id*16+k]*w;return head.bindMatrixInverse.clone().multiply(m).multiply(head.bindMatrix);};
 const actorToHead=head.matrixWorld.clone().invert().multiply(actor.matrixWorld);
 const maleNeckRoundMm=0;const neckFairing=michael?fairMichaelRetainedNeck(clipped,neck,plane,fairRetainedNeck,local('Head').y):fairRetainedNeck(clipped,neck,plane);
 for(const [i,v] of clipped.surface.entries()){
  const distance=Math.min(...clipped.ring.map(e=>v.p.distanceTo(e.p)));
  const amount=1-THREE.MathUtils.smoothstep(distance,michael?.003:.008,michael?.018:.065);
  if((!amount&&!neckFairing.mask[i])||cervicalId<0||(actor.userData.sunderlandDesign&&!v.isSkin))continue;
  const oldSkin=skinMatrix(v.weights),weights=topWeights([...v.weights.map(([id,w])=>[id,w*(1-amount)]),[cervicalId,amount]]),newSkin=skinMatrix(weights);
  const p=v.p.clone().applyMatrix4(actorToHead).applyMatrix4(newSkin.clone().invert());
  const n=new THREE.Vector3(...v.attrs.normal).applyMatrix3(new THREE.Matrix3().setFromMatrix4(oldSkin)).applyMatrix3(new THREE.Matrix3().setFromMatrix4(newSkin).invert()).normalize();
  if(neckFairing.mask[i]){const fitted=neckFairing.normals[i].clone().applyNormalMatrix(new THREE.Matrix3().getNormalMatrix(newSkin.clone().invert().multiply(actorToHead)));n.lerp(fitted,neckFairing.mask[i]).normalize();}
  clipped.geometry.attributes.position.setXYZ(i,...p.toArray());clipped.geometry.attributes.normal.setXYZ(i,...n.toArray());v.attrs.normal=n.toArray();
  v.weights.splice(0,v.weights.length,...weights);
  for(let k=0;k<4;k++){clipped.geometry.attributes.skinIndex.setComponent(i,k,weights[k]?.[0]??0);clipped.geometry.attributes.skinWeight.setComponent(i,k,weights[k]?.[1]??0);}
 }
 // Ring records share weight arrays, but carry their own attribute object.
 for(const v of clipped.ring)v.attrs.normal=clipped.surface[v.index].attrs.normal;
 clipped.geometry.computeBoundingSphere();
 head.geometry=clipped.geometry;const overlays=[];for(const mesh of all.filter(o=>/opacity/i.test(o.material?.name||''))){mesh.skeleton.update();const original=mesh.geometry,cut=clipNeck(mesh,actor,plane,neck);mesh.geometry=cut.geometry;overlays.push([mesh,original,cut.geometry]);}
 const centre=clipped.ring.reduce((sum,v)=>sum.add(v.p),new THREE.Vector3()).multiplyScalar(1/clipped.ring.length);
 // Close the underside of hair cut by the shower neck plane. The skin neck
 // loop and the outer hair loop are separate open surfaces in the source.
 const hairCaps=[];
 const radial=v=>Math.hypot(v.p.x-centre.x,v.p.z-centre.z);
 const neckRadius=clipped.ring.reduce((n,v)=>n+radial(v),0)/clipped.ring.length;
 for(const boundary of clipped.boundaries){
  if(boundary.length<20||boundary.some(v=>Math.abs(v.p.y-plane)>.00001))continue;
  if(boundary.reduce((n,v)=>n+radial(v),0)/boundary.length<neckRadius*1.2)continue;
  // Hair is a thin shell, not a solid dark plate across the nape.
  // Close only its rim with a narrow inset strip, leaving the neck unobscured.
  const capGeometry=new THREE.BufferGeometry(),capPositions=[],capIds=[],capWeights=[],faces=[];
  const bindCentre=boundary.reduce((sum,v)=>sum.add(new THREE.Vector3().fromBufferAttribute(clipped.geometry.attributes.position,v.index)),new THREE.Vector3()).multiplyScalar(1/boundary.length);
  for(const v of boundary){
   const outer=new THREE.Vector3().fromBufferAttribute(clipped.geometry.attributes.position,v.index);
   for(const inset of [0,actor.userData.sunderlandDesign?.22:.08]){
    capPositions.push(...outer.clone().lerp(bindCentre,inset).toArray());
    for(let slot=0;slot<4;slot++){
     capIds.push(clipped.geometry.attributes.skinIndex.getComponent(v.index,slot));
     capWeights.push(clipped.geometry.attributes.skinWeight.getComponent(v.index,slot));
    }
   }
  }
  for(let i=0;i<boundary.length;i++){const a=i*2,b=((i+1)%boundary.length)*2;faces.push(a,b,a+1,b,b+1,a+1);}
  capGeometry.setAttribute('position',new THREE.Float32BufferAttribute(capPositions,3));
  capGeometry.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(capIds,4));
  capGeometry.setAttribute('skinWeight',new THREE.Float32BufferAttribute(capWeights,4));
  capGeometry.setIndex(faces);capGeometry.computeVertexNormals();
  const capMaterial=new THREE.MeshStandardMaterial({color:actor.userData.sunderlandDesign?'#83633c':'#30241f',roughness:1,side:THREE.DoubleSide});
  const cap=new THREE.SkinnedMesh(capGeometry,capMaterial);cap.name='wash-hair-underside';cap.position.copy(head.position);cap.quaternion.copy(head.quaternion);cap.scale.copy(head.scale);cap.frustumCulled=false;head.parent.add(cap);cap.bind(head.skeleton,head.bindMatrix);hairCaps.push(cap);
 }
 function posedHeadNormal(v){const skin=new THREE.Matrix4();skin.elements.fill(0);for(const [id,w] of v.weights)for(let k=0;k<16;k++)skin.elements[k]+=head.skeleton.boneMatrices[id*16+k]*w;const transform=head.bindMatrixInverse.clone().multiply(skin).multiply(head.bindMatrix);return new THREE.Vector3(...v.attrs.normal).applyMatrix3(new THREE.Matrix3().setFromMatrix4(transform)).applyNormalMatrix(new THREE.Matrix3().getNormalMatrix(head.matrixWorld)).transformDirection(actorInverse);}
 const ring=clipped.ring.map(v=>({...v,angle:Math.atan2(v.p.x-centre.x,v.p.z-centre.z)})).sort((a,b)=>a.angle-b.angle);
 function rim(angle){let a=ring.at(-1),b=ring[0],aa=a.angle,bb=b.angle+Math.PI*2;if(angle<ring[0].angle)angle+=Math.PI*2;for(let i=0;i<ring.length-1;i++)if(angle>=ring[i].angle&&angle<=ring[i+1].angle){a=ring[i];b=ring[i+1];aa=a.angle;bb=b.angle;break;}const t=THREE.MathUtils.clamp((angle-aa)/(bb-aa||1),0,1);return {p:a.p.clone().lerp(b.p,t),uv:a.attrs.uv.map((v,i)=>THREE.MathUtils.lerp(v,b.attrs.uv[i],t)),actorNormal:posedHeadNormal(a).lerp(posedHeadNormal(b),t).normalize(),normal:new THREE.Vector3(...a.attrs.normal).lerp(new THREE.Vector3(...b.attrs.normal),t).normalize(),weights:topWeights([...a.weights.map(([id,w])=>[head.skeleton.bones[id].name,w*(1-t)]),...b.weights.map(([id,w])=>[head.skeleton.bones[id].name,w*t])])};}

 // Sample the retained neck's texture rather than inventing a body skin colour.
 let sampleSkin=()=>skinColor.clone();const skinColor=new THREE.Color('#ae8065'),image=head.material.map?.image;
 if(image){const c=document.createElement('canvas');c.width=image.width;c.height=image.height;const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(image,0,0);const px=ctx.getImageData(0,0,c.width,c.height).data;sampleSkin=coords=>{const uv=new THREE.Vector2(...coords);head.material.map.transformUv(uv);const x=THREE.MathUtils.clamp(Math.floor(uv.x*c.width),0,c.width-1),y=THREE.MathUtils.clamp(Math.floor(uv.y*c.height),0,c.height-1),i=(y*c.width+x)*4;return new THREE.Color().setRGB(px[i]/255,px[i+1]/255,px[i+2]/255,THREE.SRGBColorSpace).multiply(head.material.color);};const samples=[];let r=0,g=0,b=0,n=0;for(const v of ring){const uv=new THREE.Vector2(...v.attrs.uv);head.material.map.transformUv(uv);const x=THREE.MathUtils.clamp(Math.floor(uv.x*c.width),0,c.width-1),y=THREE.MathUtils.clamp(Math.floor(uv.y*c.height),0,c.height-1),i=(y*c.width+x)*4;if(px[i]<35||px[i]<px[i+2])continue;samples.push([px[i],px[i+1],px[i+2]]);}samples.sort((a,b)=>(a[0]+a[1]+a[2])-(b[0]+b[1]+b[2]));for(const sample of samples.slice(Math.floor(samples.length*.5),Math.ceil(samples.length*.9))){r+=sample[0];g+=sample[1];b+=sample[2];n++;}if(n)skinColor.setRGB(r/n/255,g/n/255,b/n/255,THREE.SRGBColorSpace).multiply(head.material.color);}
 // Fade baked clothing-edge shadows into the body tone across the retained neck.
 const originalHeadMaterial=head.material,joinedHeadMaterial=review?new THREE.MeshPhysicalMaterial({map:originalHeadMaterial.map,normalMap:originalHeadMaterial.normalMap,normalScale:new THREE.Vector2(.12,.12),color:0xffffff,roughness:.72,clearcoat:.012,clearcoatRoughness:.68,envMapIntensity:.62,side:originalHeadMaterial.side}):originalHeadMaterial.clone();joinedHeadMaterial.name=originalHeadMaterial.name;
 const joinBlend=clipped.surface.map(v=>{if(michael&&v.isSkin&&v.p.y<neck.y+.105)return 1-THREE.MathUtils.smootherstep(v.p.y,plane+.015,neck.y+.105);if(review)return 1-THREE.MathUtils.smootherstep(v.p.y,plane+.005,plane+.055);if(actor.userData.sunderlandDesign&&!v.isSkin)return 0;let distance=Infinity;for(const e of ring)distance=Math.min(distance,v.p.distanceTo(e.p));if(distance>.045)return 0;const c=sampleSkin(v.attrs.uv);if(distance>.003&&(c.r<c.g*1.03||c.r<c.b*1.07))return 0;return 1-THREE.MathUtils.smoothstep(distance,.004,.045);});
 clipped.geometry.setAttribute('washJoinBlend',new THREE.Float32BufferAttribute(joinBlend,1));
 joinedHeadMaterial.onBeforeCompile=(shader,renderer)=>{if(!review)originalHeadMaterial.onBeforeCompile(shader,renderer);const joinColor=skinColor.clone();shader.uniforms.washJoinColor={value:joinColor};shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute float washJoinBlend;varying float vWashJoinBlend;').replace('#include <begin_vertex>','#include <begin_vertex>\nvWashJoinBlend=washJoinBlend;');shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform vec3 washJoinColor;varying float vWashJoinBlend;').replace('#include <roughnessmap_fragment>','diffuseColor.rgb=mix(diffuseColor.rgb,washJoinColor,vWashJoinBlend);\n#include <roughnessmap_fragment>');shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',THREE.ShaderChunk.normal_fragment_maps.replace('mapN.xy *= normalScale;', 'mapN.xy *= normalScale * (1.0 - vWashJoinBlend);'));;shader.fragmentShader=shader.fragmentShader.replaceAll('mapN.xy *= normalScale * mix(1.0,0.18,daySkinBlend);','mapN.xy *= normalScale * mix(1.0,0.18,daySkinBlend) * (1.0-vWashJoinBlend);');if(review)shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
#ifdef USE_MAP
float foreheadHair=(1.0-smoothstep(.235,.265,vMapUv.y))*(1.0-smoothstep(.045,.10,dot(sampledDiffuseColor.rgb,vec3(.2126,.7152,.0722))));
diffuseColor.rgb*=mix(1.0,.48,foreheadHair);roughnessFactor=mix(roughnessFactor,.95,foreheadHair);
#endif`);};joinedHeadMaterial.customProgramCacheKey=()=>originalHeadMaterial.customProgramCacheKey()+'-continuous-neck-tone-normal-9';head.material=joinedHeadMaterial;
 const material=new THREE.MeshPhysicalMaterial({color:skinColor,roughness:.88,clearcoat:.025,clearcoatRoughness:.62,envMapIntensity:.5,side:THREE.DoubleSide});
 material.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nfloat homeLuma=dot(diffuseColor.rgb,vec3(0.2126,0.7152,0.0722));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(homeLuma),0.08);diffuseColor.rgb=diffuseColor.rgb*0.94+vec3(0.012,0.010,0.007);');};material.customProgramCacheKey=()=> 'wash-skin-home-palette-1';if(actor.userData.sunderlandDesign){material.onBeforeCompile=()=>{};material.customProgramCacheKey=()=> 'preview-unified-skin-1';material.roughness=joinedHeadMaterial.roughness;material.clearcoat=0;}if(review){material.onBeforeCompile=()=>{};material.customProgramCacheKey=()=> 'karina-review-unified-skin-2';material.roughness=.78;material.envMapIntensity=.50;}const frames={},factor=height/17.6,offset=(actor.userData.cervicalFit?.originalNeckY??neck.y)-5.89*factor;
 function frame(label,start,end,toStart,toEnd){const origin=new THREE.Vector3(...start),direction=new THREE.Vector3(...end).sub(origin),to=toEnd.clone().sub(toStart);frames[label]={origin,axis:direction.clone().normalize(),toStart,rotation:new THREE.Quaternion().setFromUnitVectors(direction.clone().normalize(),to.clone().normalize()),scale:to.length()/direction.length()};}
 frame('Neck',[0,5.89,.068],[0,6.975,.161],neck,local('Head'));
 for(const side of ['L','R']){const sign=side==='L'?1:-1;frame(side+' UpperArm',[1.677*sign,5.246,.146],[3.129*sign,3.493,.132],local(side+' UpperArm'),local(side+' Forearm'));frame(side+' Forearm',[3.129*sign,3.493,.132],[4.312*sign,2.452,1.757],local(side+' Forearm'),local(side+' Hand'));}
 for(const [label,[a,b]] of Object.entries(SHOWER_BODY.frames)){if(['Pelvis','Spine','Spine1','Spine2'].includes(label))continue;if(!rigBone(actor,label))continue;let end;if(['Pelvis','Spine','Spine1','Spine2'].includes(label))end=local({Pelvis:'Spine',Spine:'Spine1',Spine1:'Spine2',Spine2:'Neck'}[label]);else if(label==='Neck')end=local('Head');else if(label.endsWith('UpperArm'))end=local(label[0]+' Forearm');else if(label.endsWith('Forearm'))end=local(label[0]+' Hand');else if(label.endsWith('Clavicle'))end=local(label[0]+' UpperArm');else if(label.endsWith('Thigh'))end=local(label[0]+' Calf');else if(label.endsWith('Calf'))end=local(label[0]+' Foot');else if(label.endsWith('Foot'))end=local(label[0]+' Toe0');else if(label.endsWith('Hand'))end=local(label[0]+' Finger2');else{const m=label.match(/^(L|R) Finger([0-4])([12]?)$/);if(!m)continue;end=m[3]==='2'?local(label).add(local(label).sub(local(m[1]+' Finger'+m[2]+'1')).multiplyScalar(.7)):local(m[1]+' Finger'+m[2]+(m[3]===''?'1':'2'));}frame(label,a,b,local(label),end);if(label.endsWith('Foot'))frames[label].scale=factor;}
 // A bone direction alone leaves palm roll undefined. Align each hand,
 // finger and forearm with the palm's lateral axis as well as its length.
 const basis=(axis,width)=>{const y=axis.clone().normalize(),x=width.clone().addScaledVector(y,-width.dot(y)).normalize(),z=x.clone().cross(y).normalize();return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,z));};
 for(const side of ['L','R']){
  const sourceWidth=new THREE.Vector3(...SHOWER_BODY.frames[side+' Finger1'][0]).sub(new THREE.Vector3(...SHOWER_BODY.frames[side+' Finger4'][0]));
  const targetWidth=local(side+' Finger1').sub(local(side+' Finger4'));
  for(const [label,f] of Object.entries(frames))if(label.startsWith(side+' ')&&/Hand|Finger|Forearm/.test(label)){
   const targetAxis=f.axis.clone().applyQuaternion(f.rotation);
   f.rotation.copy(basis(targetAxis,targetWidth).multiply(basis(f.axis,sourceWidth).invert()));
  }
 }
 const shoulderY=(local('L UpperArm').y+local('R UpperArm').y)/2,shoulderDrop=shoulderY-(offset+SHOWER_BODY.frames['L UpperArm'][0][1]*factor);
 const male=['Michael','Simon'].includes(actor.userData.name),coords=male?SHOWER_BODY.maleVertices:actor.userData.name==='Christina'?SHOWER_BODY.baseVertices:null;
 const anatomyPoints=anatomyLandmarks(SHOWER_BODY,coords,actor.userData.bodyTemplate??actor.userData.name,actor.userData.sunderlandDesign?.04:0);
 const anatomyDistance=v=>Math.min(...anatomyPoints.map(p=>p.distanceTo(v)));
 const boneIds=new Map(bodySource.skeleton.bones.map((b,i)=>[b.name,i]));
 const edgeCounts=new Map();for(let t=0;t<SHOWER_BODY.indices.length;t+=3)for(let k=0;k<3;k++){const a=SHOWER_BODY.indices[t+k],b=SHOWER_BODY.indices[t+(k+1)%3],key=[a,b].sort((a,b)=>a-b).join(',');edgeCounts.set(key,(edgeCounts.get(key)||0)+1);}const neckBoundary=new Set();for(const [key,count] of edgeCounts)if(count===1)for(const id of key.split(',').map(Number)){const v=SHOWER_BODY.vertices[id][0];if(v[1]>5.8&&Math.abs(v[0])<1.5)neckBoundary.add(id);}const sourceRing=[...neckBoundary].map(id=>{const p=SHOWER_BODY.vertices[id][0];return {angle:Math.atan2(p[0],p[2]-.2),y:p[1]};}).sort((a,b)=>a.angle-b.angle);
 function sourceHeight(angle){let a=sourceRing.at(-1),b=sourceRing[0],aa=a.angle,bb=b.angle+Math.PI*2;if(angle<b.angle)angle+=Math.PI*2;for(let i=0;i<sourceRing.length-1;i++)if(angle>=sourceRing[i].angle&&angle<=sourceRing[i+1].angle){a=sourceRing[i];b=sourceRing[i+1];aa=a.angle;bb=b.angle;break;}return THREE.MathUtils.lerp(a.y,b.y,(angle-aa)/(bb-aa||1));}
 function mapSource(v,sourceWeights){const p=new THREE.Vector3();for(const [label,w] of sourceWeights){const f=frames[label];let input=v.clone();if(male&&SHOWER_BODY.maleFrames[label]){const [a,b]=SHOWER_BODY.maleFrames[label].map(p=>new THREE.Vector3(...p)),[c,d]=SHOWER_BODY.frames[label].map(p=>new THREE.Vector3(...p)),axis=b.clone().sub(a).normalize(),to=d.clone().sub(c),delta=input.sub(a),along=delta.dot(axis);input=delta.addScaledVector(axis,along*(to.length()/a.distanceTo(b)-1)).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(axis,to.normalize())).add(c);}let q;if(f){const delta=input.clone().sub(f.origin),along=delta.dot(f.axis);q=delta.multiplyScalar(factor).addScaledVector(f.axis,along*(f.scale-factor)).applyQuaternion(f.rotation).add(f.toStart);}else{q=new THREE.Vector3(neck.x+input.x*factor,input.y*factor+offset+shoulderDrop*THREE.MathUtils.smoothstep(input.y,3.2,5.25),neck.z+(input.z-.068)*factor);if((actor.userData.bodyTemplate??actor.userData.name)==='Karina'){const reference=THREE.MathUtils.smoothstep(input.z,.1,.7)*(1-THREE.MathUtils.smoothstep(input.y,4.5,5.2));q.lerp(new THREE.Vector3(input.x*factor,input.y*factor+offset,(input.z-.068)*factor),reference);}}p.addScaledVector(q,w);}return p;}
 const mappedNeck=[...neckBoundary].map(i=>{const [base,w]=SHOWER_BODY.vertices[i];return {angle:Math.atan2(base[0],base[2]-.2),p:mapSource(new THREE.Vector3(...(coords?.[i]||base)),w)};}).sort((a,b)=>a.angle-b.angle);
 function originalRim(angle){let a=mappedNeck.at(-1),b=mappedNeck[0],aa=a.angle,bb=b.angle+Math.PI*2;if(angle<b.angle)angle+=Math.PI*2;for(let i=0;i<mappedNeck.length-1;i++)if(angle>=mappedNeck[i].angle&&angle<=mappedNeck[i+1].angle){a=mappedNeck[i];b=mappedNeck[i+1];aa=a.angle;bb=b.angle;break;}return a.p.clone().lerp(b.p,(angle-aa)/(bb-aa||1));}
 const positions=[],skinIds=[],skinWeights=[],colors=[],posed=[];
 const wristContour=createWristContour(local,height);
 for(let i=0;i<SHOWER_BODY.vertices.length;i++){
  const [base,rawWeights]=SHOWER_BODY.vertices[i],v=new THREE.Vector3(...(coords?.[i]||base)),p=new THREE.Vector3();
  let sourceWeights=rawWeights;
  if((actor.userData.bodyTemplate??actor.userData.name)==='Karina'){const back=(1-THREE.MathUtils.smoothstep(v.z,.05,.45))*(1-THREE.MathUtils.smoothstep(Math.abs(v.x),1.5,2.25))*THREE.MathUtils.smoothstep(v.y,3.5,4.4)*(1-THREE.MathUtils.smoothstep(v.y,5.7,6.1));if(back>0)sourceWeights=topWeights(rawWeights.flatMap(([name,w])=>/UpperArm|Clavicle/.test(name)?[[name,w*(1-back)],['Spine2',w*back]]:[[name,w]]));}

  // Neck skin must follow the cervical/spine chain, not the resting arms.
  const neckCore=THREE.MathUtils.smoothstep(base[1],4.8,5.5)*(1-THREE.MathUtils.smoothstep(Math.abs(base[0]),.65,1.25));
  if(neckCore>0)sourceWeights=topWeights(sourceWeights.flatMap(([label,w])=>/Clavicle|UpperArm/.test(label)?[[label,w*(1-neckCore)],['Spine2',w*neckCore]]:[[label,w]]));
  p.copy(mapSource(v,sourceWeights));wristContour.fit(p,sourceWeights);
  if(michael){
   const belowNeck=neck.y-p.y;
   const vertical=THREE.MathUtils.smoothstep(belowNeck,.08,.19)*(1-THREE.MathUtils.smoothstep(belowNeck,.32,.46));
   const front=THREE.MathUtils.smoothstep(p.z-neck.z,.025,.13);
   const chestWidth=1-THREE.MathUtils.smoothstep(Math.abs(p.x-neck.x),.145,.23);
   p.z-=.027*vertical*front*chestWidth;
  }
  // Preserve the mapped rest shape while decoupling the inner torso from
  // upper-arm rotations. The source weights dragged chest vertices into a hook.
  const trunk=1-THREE.MathUtils.smoothstep(Math.abs(base[0]),1.0,1.65);
  const animationWeights=trunk>0?topWeights(sourceWeights.flatMap(([label,w])=>/UpperArm/.test(label)?[[label,w*(1-trunk)],['Spine2',w*trunk]]:[[label,w]])):sourceWeights;
  // Keep the upper hip with the pelvis while the lower transition follows
  // the thigh. The bind positions below preserve the fitted neutral shape.
  const dorsal=michael?(1-THREE.MathUtils.smoothstep(v.z,-.2,.25))*(1-THREE.MathUtils.smoothstep(Math.abs(v.x),1.3,2.0)):0;
  const hipBlend=michael?(.65+.35*dorsal)*THREE.MathUtils.smoothstep(v.y,.70,1.65):review?.75*THREE.MathUtils.smootherstep(v.y,.1,1.45):0;
  let fittedWeights=hipBlend>0?topWeights(animationWeights.flatMap(([label,weight])=>
   label==='L Thigh'||label==='R Thigh'
    ?[[label,weight*(1-hipBlend)],['Pelvis',weight*hipBlend]]
    :[[label,weight]]
  )):animationWeights;
  // The cervical skin must share one coherent chest-to-neck transition.
  // Retargeted source clavicle/head influences otherwise pull the same ring
  // in opposite directions when looking down or up, folding it inside out.
  const cervical=THREE.MathUtils.smootherstep(base[1],4.8,5.5)*(1-THREE.MathUtils.smootherstep(Math.abs(base[0]),.65,1.25));
  if(cervical>0){const followNeck=THREE.MathUtils.smootherstep(p.y,neck.y-.09,neck.y+.025);fittedWeights=topWeights([...fittedWeights.map(([label,w])=>[label,w*(1-cervical)]),['Spine2',cervical*(1-followNeck)],['Neck',cervical*followNeck]]);}
  if(michael)fittedWeights=topWeights(michaelUpperTorsoWeights(base,fittedWeights));
  let weights=fittedWeights.map(([label,w])=>[nameOf(label),w]);
  if(design&&!design.preserveKarinaShape) {
   // Breast tissue follows the upper rib cage; pelvis/lower-spine influences
   // across its underside created the stacked ridges when the torso moved.
   const chest=THREE.MathUtils.smootherstep(base[2],1.18,1.70)*THREE.MathUtils.smootherstep(base[1],2.35,2.95)*(1-THREE.MathUtils.smootherstep(base[1],4.05,4.65))*(1-THREE.MathUtils.smootherstep(Math.abs(base[0]),1.50,1.95));
   if(chest>0)weights=topWeights([...weights.map(([name,w])=>[name,w*(1-chest)]),[nameOf('Spine2'),chest]]);
  }
  const neckAngle=Math.atan2(base[0],base[2]-.2);
  const blendStart=5.10;
  const blendEnd=Math.max(blendStart+.1,sourceHeight(neckAngle));
  const heightBlend=THREE.MathUtils.smoothstep(base[1],blendStart,blendEnd);
  const sideBlend=1-THREE.MathUtils.smoothstep(Math.abs(base[0]),.85,1.35);
  const blend=neckBoundary.has(i)?1:heightBlend*sideBlend;
  if(blend>0){const edge=rim(neckAngle),target=edge.p.clone();
   // Give the bridge a finite span. Two coincident rims fold over
   // each other when head and torso weights diverge during flexion.
   target.y-=michael?.019:.018;
   // Extend the retained neck's tangent across the bridge. A fixed inward
   // shrink made a visible collar notch even when the vertices met exactly.
   const radial=new THREE.Vector3(edge.p.x-centre.x,0,edge.p.z-centre.z).normalize();
   const radialNormal=edge.actorNormal.dot(radial);
   // A shaded posterior normal is not a reliable surface tangent: its
   // extrapolation created a pointed ridge at the lower bridge ring.
   const rear=1-THREE.MathUtils.smoothstep(Math.cos(neckAngle),-.6,.05);
   const slope=(Math.abs(radialNormal)>.2?THREE.MathUtils.clamp(-edge.actorNormal.y/radialNormal,-.65,.65):0)*(1-.85*rear);
   target.addScaledVector(radial,slope*(target.y-edge.p.y));
   p.addScaledVector(target.sub(originalRim(neckAngle)),blend);weights=topWeights([...weights.map(([id,w])=>[id,w*(1-blend)]),...edge.weights.map(([id,w])=>[id,w*blend])]);}
  const matrix=new THREE.Matrix4();matrix.elements.fill(0);const ids=[],ws=[];
  for(const [name,w] of weights){const id=boneIds.get(name);if(id===undefined)throw new Error('Missing body bone '+name);ids.push(id);ws.push(w);for(let n=0;n<16;n++)matrix.elements[n]+=bodySource.skeleton.boneMatrices[id*16+n]*w;}
  posed.push(p.clone());p.applyMatrix4(world).applyMatrix4(matrix.invert());positions.push(...p.toArray());for(let k=0;k<4;k++){skinIds.push(ids[k]||0);skinWeights.push(ws[k]||0);}const grain=1+.012*Math.sin(v.x*87+v.y*119+v.z*43);const r=anatomyDistance(v)/(review?.landmarkScale??1),areola=(1-(actor.userData.sunderlandDesign?THREE.MathUtils.smootherstep(r,.075,.195):THREE.MathUtils.smoothstep(r,.09,.16)))*.75,nipple=1-THREE.MathUtils.smoothstep(r,.025,.06);colors.push(grain*(1-areola*.24-nipple*.06),grain*(1-areola*.42-nipple*.08),grain*(1-areola*.38-nipple*.07));
 }

 // Relax the retargeted shoulder surface, with the exact neck rim pinned.
 const neighbours=Array.from({length:posed.length},()=>new Set());
 for(let i=0;i<SHOWER_BODY.indices.length;i+=3){const tri=SHOWER_BODY.indices.slice(i,i+3);for(let k=0;k<3;k++){neighbours[tri[k]].add(tri[(k+1)%3]);neighbours[tri[k]].add(tri[(k+2)%3]);}}
 const relax=SHOWER_BODY.vertices.map(([v],i)=>neckBoundary.has(i)?0:THREE.MathUtils.smoothstep(v[1],3.5,4.1)*(1-THREE.MathUtils.smoothstep(v[1],5.8,6.4))*(1-THREE.MathUtils.smoothstep(Math.abs(v[0]),2,2.8))*.5*((actor.userData.bodyTemplate??actor.userData.name)==='Karina'&&v[2]>.7?THREE.MathUtils.smoothstep(v[1],4.35,4.85):1));
 let relaxed=posed;
 for(let pass=0;pass<8;pass++)relaxed=relaxed.map((v,i)=>{if(!relax[i]||!neighbours[i].size)return v;const mean=new THREE.Vector3();for(const j of neighbours[i])mean.add(relaxed[j]);return v.clone().lerp(mean.multiplyScalar(1/neighbours[i].size),relax[i]);});
 // Local volume-preserving relaxation at the retargeted elbow joins.
 // The previous shoulder-only pass left an abrupt crease at each forearm.
 const elbowRelax=SHOWER_BODY.vertices.map(([v])=>{const d=Math.hypot(Math.abs(v[0])-3.129,v[1]-3.493,v[2]-.132);return 1-THREE.MathUtils.smoothstep(d,.28,.72);});
 for(let pass=0;pass<3;pass++)for(const gain of [.45,-.47])relaxed=relaxed.map((v,i)=>{if(!elbowRelax[i]||!neighbours[i].size)return v;const mean=new THREE.Vector3();for(const j of neighbours[i])mean.add(relaxed[j]);return v.clone().lerp(mean.multiplyScalar(1/neighbours[i].size),gain*elbowRelax[i]);});
 // Smooth the neck root as a surface, with the exact head seam pinned.
 const neckRelax=SHOWER_BODY.vertices.map(([v],i)=>neckBoundary.has(i)?0:THREE.MathUtils.smoothstep(v[1],4.7,5.25)*(1-THREE.MathUtils.smoothstep(v[1],6.25,6.65))*(1-THREE.MathUtils.smoothstep(Math.abs(v[0]),.8,1.6)));
 for(let pass=0;pass<8;pass++)for(const gain of [.48,-.50])relaxed=relaxed.map((v,i)=>{if(!neckRelax[i]||!neighbours[i].size)return v;const mean=new THREE.Vector3();for(const j of neighbours[i])mean.add(relaxed[j]);return v.clone().lerp(mean.multiplyScalar(1/neighbours[i].size),gain*neckRelax[i]);});
 // Fair the broad cervical silhouette as well as the small triangle ripples.
 // The retained head rim remains pinned; a low gain avoids a narrowed collar.
 for(let pass=0;pass<6;pass++)relaxed=relaxed.map((v,i)=>{if(!neckRelax[i]||!neighbours[i].size)return v;const mean=new THREE.Vector3();for(const j of neighbours[i])mean.add(relaxed[j]);return v.clone().lerp(mean.multiplyScalar(1/neighbours[i].size),.24*neckRelax[i]);});
 // Keep the nape within the neck-to-upper-back envelope. Retargeting the
 // source shoulder mound can otherwise leave a hump behind the cervical chain.
 let napeReduction=0;
 const napeTop=rim(Math.PI).p;
 for(let i=0;i<relaxed.length;i++){
  if(neckBoundary.has(i))continue;
  const p=relaxed[i],t=THREE.MathUtils.clamp((p.y-(neck.y-.14))/(plane-.018-(neck.y-.14)),0,1);
  const width=1-THREE.MathUtils.smoothstep(Math.abs(p.x-neck.x),.045,.12);
  const amount=THREE.MathUtils.smoothstep(t,0,.45)*width;
  const back=THREE.MathUtils.lerp(neck.z-.075,napeTop.z,t);
  if(amount&&p.y<plane-.018&&p.z<back){const change=(back-p.z)*amount;napeReduction=Math.max(napeReduction,change);p.z+=change;}
 }
 // Diffuse neck skin weights on the surface, preserving the exact seam.
 // Rebind below to retain the fitted rest shape after changing influences.
 let neckWeights=posed.map((_,i)=>new Map(Array.from({length:4},(_,k)=>[skinIds[i*4+k],skinWeights[i*4+k]]).filter(([,w])=>w>0)));
 for(let pass=0;pass<6;pass++)neckWeights=neckWeights.map((weights,i)=>{
  const amount=neckRelax[i]*.55;if(!amount||!neighbours[i].size)return weights;
  const mixed=new Map([...weights].map(([id,w])=>[id,w*(1-amount)]));
  for(const j of neighbours[i])for(const [id,w] of neckWeights[j])mixed.set(id,(mixed.get(id)||0)+w*amount/neighbours[i].size);
  return new Map(topWeights([...mixed]));
 });
 for(let i=0;i<posed.length;i++)if(neckRelax[i]){
  const weights=[...neckWeights[i]];for(let k=0;k<4;k++){skinIds[i*4+k]=weights[k]?.[0]??0;skinWeights[i*4+k]=weights[k]?.[1]??0;}
 }
 // Remove the retargeting crease along Michael's lumbar surface; keep the
 // neck, arms, front torso and pelvis outside this bounded local correction.
 const backFairing=michael?fairMichaelBackSurface(relaxed,SHOWER_BODY.maleVertices,neighbours):null;
 if(backFairing)relaxed=backFairing.points;
 const upperBodyFairing=michael?fairMichaelUpperBody(relaxed,SHOWER_BODY.vertices.map(([v])=>v),neighbours,neckBoundary,{neck,left:local('L UpperArm'),right:local('R UpperArm')}):null;
 if(upperBodyFairing)relaxed=upperBodyFairing.points;
 for(let i=0;i<relaxed.length;i++){if(!relax[i]&&!elbowRelax[i]&&!neckRelax[i]&&!backFairing?.mask[i]&&!upperBodyFairing?.mask[i])continue;const matrix=new THREE.Matrix4();matrix.elements.fill(0);for(let k=0;k<4;k++){const id=skinIds[i*4+k],w=skinWeights[i*4+k];for(let j=0;j<16;j++)matrix.elements[j]+=bodySource.skeleton.boneMatrices[id*16+j]*w;}const p=relaxed[i].clone().applyMatrix4(world).applyMatrix4(matrix.invert());positions.splice(i*3,3,...p.toArray());posed[i]=relaxed[i];}

 if((actor.userData.bodyTemplate??actor.userData.name)==='Karina')for(let i=0;i<posed.length;i++){const delta=new THREE.Vector3(...karinaChestOffset(SHOWER_BODY.vertices[i][0],factor,design?.fullness??1,!!design&&!design.preserveKarinaShape,design?.chest));if(delta.lengthSq()===0)continue;posed[i].add(delta);const matrix=new THREE.Matrix4();matrix.elements.fill(0);for(let k=0;k<4;k++){const id=skinIds[i*4+k],w=skinWeights[i*4+k];for(let j=0;j<16;j++)matrix.elements[j]+=bodySource.skeleton.boneMatrices[id*16+j]*w;}const p=posed[i].clone().applyMatrix4(world).applyMatrix4(matrix.invert());positions.splice(i*3,3,...p.toArray());}
 // Move the small landmark patch with its colour and surface relief together.
 // A 5 mm lowering is feathered across the surrounding skin, equally on both sides.
 if(design){
  const chestMask=SHOWER_BODY.vertices.map(([v])=>(1-THREE.MathUtils.smootherstep(Math.abs(v[0]),1.6,2.0))*THREE.MathUtils.smootherstep(v[1],2.0,2.55)*(1-THREE.MathUtils.smootherstep(v[1],4.2,4.8))*THREE.MathUtils.smootherstep(v[2],.9,1.6));
  let fair=posed;
  for(let pass=0;pass<(design.preserveKarinaShape?24:18);pass++)for(const gain of [.5,-.52])fair=fair.map((v,i)=>{if(!chestMask[i]||!neighbours[i].size)return v;const mean=new THREE.Vector3();for(const j of neighbours[i])mean.add(fair[j]);return v.clone().lerp(mean.multiplyScalar(1/neighbours[i].size),gain*chestMask[i]);});
  // Fair the inherited broad polygon creases as well as the small ripples.
  // The attachment is feathered, so no isolated inflated patch is left behind.
  for(let i=0;i<posed.length;i++){
   if(!chestMask[i])continue;
   const r=anatomyDistance(new THREE.Vector3(...SHOWER_BODY.vertices[i][0]));
   posed[i].copy(fair[i]);posed[i].y-=(review?review.landmarkLower*factor:.005)*(1-THREE.MathUtils.smootherstep(r,.08,.40));
   const matrix=new THREE.Matrix4();matrix.elements.fill(0);for(let k=0;k<4;k++){const id=skinIds[i*4+k],w=skinWeights[i*4+k];for(let j=0;j<16;j++)matrix.elements[j]+=bodySource.skeleton.boneMatrices[id*16+j]*w;}
   const p=posed[i].clone().applyMatrix4(world).applyMatrix4(matrix.invert());positions.splice(i*3,3,...p.toArray());
  }
 }
 for(let i=0;i<posed.length;i++){const v=new THREE.Vector3(...(coords?.[i]||SHOWER_BODY.vertices[i][0])),r=anatomyDistance(v);if(r>=.06)continue;const p=posed[i].clone();p.z+=.0015*(1-THREE.MathUtils.smoothstep(r,.015,.06));if(design)posed[i].copy(p);const matrix=new THREE.Matrix4();matrix.elements.fill(0);for(let k=0;k<4;k++){const id=skinIds[i*4+k],w=skinWeights[i*4+k];for(let j=0;j<16;j++)matrix.elements[j]+=bodySource.skeleton.boneMatrices[id*16+j]*w;}p.applyMatrix4(world).applyMatrix4(matrix.invert());positions.splice(i*3,3,...p.toArray());}
 if(design){
  for(let i=0;i<posed.length;i++){
   const delta=new THREE.Vector3(...sunderlandShapeOffset(SHOWER_BODY.vertices[i][0],factor,design));if(review)delta.add(new THREE.Vector3(...previewBodyOffset(SHOWER_BODY.vertices[i][0],factor,review)));if(!delta.lengthSq())continue;
   posed[i].add(delta);const matrix=new THREE.Matrix4();matrix.elements.fill(0);
   for(let k=0;k<4;k++){const id=skinIds[i*4+k],w=skinWeights[i*4+k];for(let j=0;j<16;j++)matrix.elements[j]+=bodySource.skeleton.boneMatrices[id*16+j]*w;}
   const p=posed[i].clone().applyMatrix4(world).applyMatrix4(matrix.invert());positions.splice(i*3,3,...p.toArray());
  }
 }
 // Fair abrupt source curvature across the torso attachment using the
 // connected render surface, preserving the fitted silhouette and skin rig.
 if(review){
  const mask=SHOWER_BODY.vertices.map(([v])=>THREE.MathUtils.smootherstep(v[1],2.05,2.65)*(1-THREE.MathUtils.smootherstep(v[1],4.35,4.85))*THREE.MathUtils.smootherstep(v[2],.75,1.30)*(1-THREE.MathUtils.smootherstep(Math.abs(v[0]),1.75,2.25)));
  let fair=posed.map(p=>p.clone());
  const pass=gain=>{fair=fair.map((p,i)=>{if(!mask[i]||!neighbours[i].size)return p;const mean=new THREE.Vector3();for(const j of neighbours[i])mean.add(fair[j]);return p.clone().lerp(mean.multiplyScalar(1/neighbours[i].size),gain*mask[i]);});};
  for(let i=0;i<12;i++){pass(.45);pass(-.46);}for(let i=0;i<6;i++)pass(.18);
  for(let i=0;i<posed.length;i++)if(mask[i]){posed[i].copy(fair[i]);const matrix=new THREE.Matrix4();matrix.elements.fill(0);for(let k=0;k<4;k++){const id=skinIds[i*4+k],w=skinWeights[i*4+k];for(let j=0;j<16;j++)matrix.elements[j]+=bodySource.skeleton.boneMatrices[id*16+j]*w;}const p=posed[i].clone().applyMatrix4(world).applyMatrix4(matrix.invert());positions.splice(i*3,3,...p.toArray());}
 }
 // Candidate-only fairing across the complete pelvis/thigh transition.
 // Preserve volume with paired positive/negative passes, then remove only
 // broad inherited ridges. Neck, knees, hands and anatomical landmarks stay pinned.
 if(review){
  const mask=SHOWER_BODY.vertices.map(([v])=>THREE.MathUtils.smootherstep(v[1],-3.45,-2.45)*(1-THREE.MathUtils.smootherstep(v[1],.9,2.0))*(1-THREE.MathUtils.smootherstep(Math.abs(v[0]),2.1,2.7)));
  let fair=posed.map(p=>p.clone());
  const relaxSurface=gain=>{fair=fair.map((p,i)=>{if(!mask[i]||!neighbours[i].size)return p;const mean=new THREE.Vector3();for(const j of neighbours[i])mean.add(fair[j]);return p.clone().lerp(mean.multiplyScalar(1/neighbours[i].size),gain*mask[i]);});};
  for(let pass=0;pass<20;pass++){relaxSurface(.5);relaxSurface(-.52);}
  for(let pass=0;pass<10;pass++)relaxSurface(.22);
  for(let i=0;i<posed.length;i++)if(mask[i]){
   posed[i].copy(fair[i]);const matrix=new THREE.Matrix4();matrix.elements.fill(0);
   for(let k=0;k<4;k++){const id=skinIds[i*4+k],w=skinWeights[i*4+k];for(let j=0;j<16;j++)matrix.elements[j]+=bodySource.skeleton.boneMatrices[id*16+j]*w;}
   const point=posed[i].clone().applyMatrix4(world).applyMatrix4(matrix.invert());positions.splice(i*3,3,...point.toArray());
  }
 }
 // Blend hip influences across the connected surface, then rebind the same
 // fitted neutral positions. This removes sharp weight changes during sitting.
 const hipWeightRepair={vertices:0,maxChange:0};
 if(review){
  const mask=SHOWER_BODY.vertices.map(([v])=>THREE.MathUtils.smootherstep(v[1],-2.0,-.9)*(1-THREE.MathUtils.smootherstep(v[1],.8,1.65)));
  let weights=posed.map((_,i)=>new Map(Array.from({length:4},(_,k)=>[skinIds[i*4+k],skinWeights[i*4+k]]).filter(([,w])=>w>0)));
  const before=weights;
  for(let pass=0;pass<16;pass++)weights=weights.map((w,i)=>{
   const amount=mask[i]*.45;if(!amount||!neighbours[i].size)return w;
   const next=new Map([...w].map(([id,v])=>[id,v*(1-amount)]));
   for(const j of neighbours[i])for(const [id,v]of weights[j])next.set(id,(next.get(id)||0)+v*amount/neighbours[i].size);
   return new Map(topWeights([...next]));
  });
  for(let i=0;i<posed.length;i++)if(mask[i]){
   const entries=[...weights[i]],matrix=new THREE.Matrix4();matrix.elements.fill(0);hipWeightRepair.vertices++;
   for(const [id,w]of entries)hipWeightRepair.maxChange=Math.max(hipWeightRepair.maxChange,Math.abs(w-(before[i].get(id)||0)));
   for(let k=0;k<4;k++){const id=entries[k]?.[0]??0,w=entries[k]?.[1]??0;skinIds[i*4+k]=id;skinWeights[i*4+k]=w;for(let j=0;j<16;j++)matrix.elements[j]+=bodySource.skeleton.boneMatrices[id*16+j]*w;}
   const point=posed[i].clone().applyMatrix4(world).applyMatrix4(matrix.invert());positions.splice(i*3,3,...point.toArray());
  }
 }
 // Smooth only the lumbar influence transition. Rebind the fitted neutral
 // surface exactly; neither its silhouette nor its anatomical detail is sculpted.
 const waistWeightRepair=softenWaistWeights(coords||SHOWER_BODY.vertices.map(([v])=>v),posed.map((_,i)=>new Map(Array.from({length:4},(_,k)=>[skinIds[i*4+k],skinWeights[i*4+k]]).filter(([,w])=>w>0))),neighbours,bodySource.skeleton.bones.map(b=>b.name));
 for(let i=0;i<posed.length;i++)if(waistWeightRepair.mask[i]){
  const entries=[...waistWeightRepair.weights[i]],matrix=new THREE.Matrix4();matrix.elements.fill(0);
  for(let k=0;k<4;k++){const id=entries[k]?.[0]??0,w=entries[k]?.[1]??0;skinIds[i*4+k]=id;skinWeights[i*4+k]=w;for(let j=0;j<16;j++)matrix.elements[j]+=bodySource.skeleton.boneMatrices[id*16+j]*w;}
  const point=posed[i].clone().applyMatrix4(world).applyMatrix4(matrix.invert());positions.splice(i*3,3,...point.toArray());
 }
 const indices=[...SHOWER_BODY.indices];
 const bottom=[...neckBoundary].map(id=>({id,angle:Math.atan2(posed[id].x-centre.x,posed[id].z-centre.z)})).sort((a,b)=>a.angle-b.angle);
 const uniqueRing=ring.filter((v,i)=>!ring.slice(0,i).some(a=>a.p.distanceToSquared(v.p)<1e-10));
 const top=[];
 for(const v of uniqueRing){
  const id=positions.length/3,matrix=new THREE.Matrix4();matrix.elements.fill(0);
  const weights=topWeights(v.weights.map(([i,w])=>[boneIds.get(head.skeleton.bones[i].name),w]));
  for(const [i,w] of weights)for(let k=0;k<16;k++)matrix.elements[k]+=bodySource.skeleton.boneMatrices[i*16+k]*w;
  const p=v.p.clone().applyMatrix4(world).applyMatrix4(matrix.invert());positions.push(...p.toArray());
  for(let k=0;k<4;k++){skinIds.push(weights[k]?.[0]||0);skinWeights.push(weights[k]?.[1]||0);}colors.push(1,1,1);top.push({id,angle:v.angle,headId:v.index});
 }
 // Stitch both complete loops, retaining every original head boundary vertex.
 let bi=0,ti=0;while(bi<bottom.length||ti<top.length){const b=bottom[bi%bottom.length],t=top[ti%top.length],bn=bottom[(bi+1)%bottom.length],tn=top[(ti+1)%top.length];const ba=bi+1<bottom.length?bn.angle:bn.angle+Math.PI*2,ta=ti+1<top.length?tn.angle:tn.angle+Math.PI*2;if(bi<bottom.length&&(ti>=top.length||ba<ta)){indices.push(b.id,bn.id,t.id);bi++;}else{indices.push(b.id,tn.id,t.id);ti++;}}
 const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(skinIds,4));geometry.setAttribute('skinWeight',new THREE.Float32BufferAttribute(skinWeights,4));geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geometry.setIndex(indices);geometry.computeVertexNormals();geometry.computeBoundingSphere();material.vertexColors=true;
 const body=new THREE.SkinnedMesh(geometry,material);body.name='wash-continuous-body';body.position.copy(bodySource.position);body.quaternion.copy(bodySource.quaternion);body.scale.copy(bodySource.scale);body.frustumCulled=false;body.castShadow=body.receiveShadow=true;bodySource.parent.add(body);body.bind(bodySource.skeleton,bodySource.bindMatrix);
 let chestFit=null;
 if((actor.userData.bodyTemplate??actor.userData.name)==='Karina'){
  actor.updateMatrixWorld(true);body.skeleton.update();
  const sample=mesh=>{let depth=0;for(let i=0;i<mesh.geometry.attributes.position.count;i++){const p=mesh.getVertexPosition(i,new THREE.Vector3()).applyMatrix4(mesh.matrixWorld).applyMatrix4(actorInverse);if(p.y>neck.y-.36&&p.y<neck.y-.10&&Math.abs(p.x-neck.x)<.16)depth=Math.max(depth,p.z);}return depth;};
  const original=sample(bodySource),current=sample(body),gain=1;chestFit={originalDepth:original,generatedDepth:current,gain};

 }
 // Compute cervical normals on the fitted surface, then undo each vertex's
 // skin transform. Normals computed on the inverse-posed bind mesh create
 // false ridges where shoulder and neck weights differ.
 const fittedGeometry=new THREE.BufferGeometry();
 fittedGeometry.setAttribute('position',new THREE.Float32BufferAttribute([...posed.flatMap(v=>v.toArray()),...uniqueRing.flatMap(v=>v.p.toArray())],3));
 fittedGeometry.setIndex(indices);fittedGeometry.computeVertexNormals();
 if(design){
  let normals=posed.map((_,i)=>new THREE.Vector3().fromBufferAttribute(fittedGeometry.attributes.normal,i));
  const mask=SHOWER_BODY.vertices.map(([v])=>THREE.MathUtils.smootherstep(v[2],1.0,1.6)*THREE.MathUtils.smootherstep(v[1],2.1,2.8)*(1-THREE.MathUtils.smootherstep(v[1],4.2,4.9))*(1-THREE.MathUtils.smootherstep(Math.abs(v[0]),1.6,2.1)));
  for(let pass=0;pass<8;pass++)normals=normals.map((n,i)=>{if(!mask[i]||!neighbours[i].size)return n;const mean=new THREE.Vector3();for(const j of neighbours[i])mean.add(normals[j]);return n.clone().lerp(mean.normalize(),.38*mask[i]).normalize();});
  for(let i=0;i<normals.length;i++)if(mask[i])fittedGeometry.attributes.normal.setXYZ(i,...normals[i].toArray());
 }

 const actorToMesh=new THREE.Matrix3().getNormalMatrix(body.matrixWorld.clone().invert().multiply(actor.matrixWorld));
 for(let i=0;i<posed.length;i++)if(neckRelax[i]>0||design||michael){
  const skin=new THREE.Matrix4();skin.elements.fill(0);
  for(let k=0;k<4;k++)for(let j=0;j<16;j++)skin.elements[j]+=body.skeleton.boneMatrices[skinIds[i*4+k]*16+j]*skinWeights[i*4+k];
  const inverseNormal=new THREE.Matrix3().setFromMatrix4(body.bindMatrixInverse.clone().multiply(skin).multiply(body.bindMatrix)).invert();
  const n=new THREE.Vector3().fromBufferAttribute(fittedGeometry.attributes.normal,i).applyMatrix3(actorToMesh).applyMatrix3(inverseNormal).normalize();
  const original=new THREE.Vector3().fromBufferAttribute(geometry.attributes.normal,i);
  original.lerp(n,design||michael?1:neckRelax[i]).normalize();geometry.attributes.normal.setXYZ(i,...original.toArray());
 }
 fittedGeometry.dispose();
 const normalAttr=geometry.attributes.normal,colorAttr=geometry.attributes.color;const matchColor=(id,uv,blend)=>{const c=skinColor.clone(),target=new THREE.Vector3(c.r/Math.max(skinColor.r,.001),c.g/Math.max(skinColor.g,.001),c.b/Math.max(skinColor.b,.001)),base=new THREE.Vector3().fromBufferAttribute(colorAttr,id).lerp(target,blend);colorAttr.setXYZ(id,...base.toArray());};
 for(const v of top){const n=new THREE.Vector3().fromBufferAttribute(clipped.geometry.attributes.normal,v.headId);normalAttr.setXYZ(v.id,...n.toArray());matchColor(v.id,[clipped.geometry.attributes.uv.getX(v.headId),clipped.geometry.attributes.uv.getY(v.headId)],1);}
 for(const id of neckBoundary){const v=SHOWER_BODY.vertices[id][0],n=rim(Math.atan2(v[0],v[2]-.2)).normal;normalAttr.setXYZ(id,...n.toArray());matchColor(id,rim(Math.atan2(v[0],v[2]-.2)).uv,.75);}
 for(let i=0;i<SHOWER_BODY.vertices.length;i++){const v=SHOWER_BODY.vertices[i][0];if(Math.abs(v[0])>=1.25)continue;const angle=Math.atan2(v[0],v[2]-.2),blend=THREE.MathUtils.smoothstep(THREE.MathUtils.clamp((v[1]-5.35)/(sourceHeight(angle)-5.35),0,1),0,1);if(blend>0){const edge=rim(angle);matchColor(i,edge.uv,blend*.85);const n=new THREE.Vector3().fromBufferAttribute(normalAttr,i).lerp(edge.normal,blend*blend).normalize();normalAttr.setXYZ(i,...n.toArray());}}
 normalAttr.needsUpdate=true;colorAttr.needsUpdate=true;
 const hidden=all.filter(o=>/body/i.test(o.material?.name||'')).map(o=>[o,o.visible]);for(const [o] of hidden)o.visible=false;
 const dynamics=createChestDynamics(actor,body,{vertices:SHOWER_BODY.vertices,posed});
 enableDualQuaternionSkinning(body);enableDualQuaternionSkinning(head);for(const [mesh]of overlays)enableDualQuaternionSkinning(mesh);for(const cap of hairCaps)enableDualQuaternionSkinning(cap);
 tuneCloseupFace(actor);
 const hipCorrective=null;
 const surfaceCorrective=createJointSurfaceCorrective(actor,body,SHOWER_BODY.vertices,{upperBody:michael});
 const info={waistWeightRepair:waistWeightRepair.stats,backFairing:backFairing?.stats,upperBodyFairing:upperBodyFairing?{...upperBodyFairing.stats,neckRoundMm:maleNeckRoundMm}:null,hipCorrective:hipCorrective?.stats,surfaceCorrection:surfaceCorrective?.stats,skinning:"dual-quaternion",hipWeightRepair,previewProfile:review?{...review}:null,neckFairingMm:neckFairing.maxCorrectionMm,wristContour:wristContour.info,landmarkProfile:actor.userData.sunderlandDesign?'lower-soft-areola-r16':'original',secondaryMotion:dynamics?.diagnostics??null,name:actor.userData.name,style:'wash-shoulders-and-arms',anatomy:'continuous-mesh',appearanceVersion:review?'karina-review-1':'surface-landmarks-2',napeReduction,neckInfluences:[...new Set(ring.flatMap(v=>v.weights.filter(([,w])=>w>.01).map(([id])=>head.skeleton.bones[id].name)))],hairUndersideCaps:hairCaps.length,chestFit,neckBoundaryVertices:ring.length,ringBounds:{loops:clipped.geometry.userData.loops,min:ring.reduce((p,v)=>p.min(v.p),new THREE.Vector3(Infinity,Infinity,Infinity)).toArray(),max:ring.reduce((p,v)=>p.max(v.p),new THREE.Vector3(-Infinity,-Infinity,-Infinity)).toArray()},measureBoundary(){actor.updateMatrixWorld(true);body.skeleton.update();head.skeleton.update();const upper=top.map(v=>head.localToWorld(head.getVertexPosition(v.headId,new THREE.Vector3()))),lower=bottom.map(v=>body.localToWorld(body.getVertexPosition(v.id,new THREE.Vector3())));return {top:upper.reduce((b,v)=>b.expandByPoint(v),new THREE.Box3()),bottom:lower.reduce((b,v)=>b.expandByPoint(v),new THREE.Box3()),maxGap:Math.max(...lower.map(v=>Math.min(...upper.map((a,i)=>new THREE.Line3(a,upper[(i+1)%upper.length]).closestPointToPoint(v,true,new THREE.Vector3()).distanceTo(v))))) };},measureSeam(){actor.updateMatrixWorld(true);body.skeleton.update();head.skeleton.update();return top.map(v=>{const a=body.localToWorld(body.getVertexPosition(v.id,new THREE.Vector3())),b=head.localToWorld(head.getVertexPosition(v.headId,new THREE.Vector3()));return a.distanceTo(b);}).sort((a,b)=>b-a).slice(0,5);}};actor.userData.bathrobe=info;let disposed=false;
 return {info,setSurfaceCorrection:enabled=>surfaceCorrective?.setEnabled(enabled),update(dt){if(!disposed){dynamics?.update(dt);surfaceCorrective?.update(dt);}},neckHeight:neck.y,dispose(){if(disposed)return;disposed=true;for(const cap of hairCaps){disposeSkinningResources(cap);cap.removeFromParent();cap.geometry.dispose();cap.material.dispose();}head.geometry=originalHead;head.material=originalHeadMaterial;for(const mesh of linearized)setSkinningReview(mesh,true);restoreSkinningForGeometry(head);joinedHeadMaterial.dispose();clipped.geometry.dispose();for(const [mesh,original,cut] of overlays){mesh.geometry=original;restoreSkinningForGeometry(mesh);cut.dispose();}for(const [o,visible] of hidden)o.visible=visible;disposeSkinningResources(body);body.removeFromParent();geometry.dispose();material.dispose();delete actor.userData.bathrobe;}};
}



