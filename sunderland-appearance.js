// Group indexed triangles by welded position, including duplicated UV seams.
function triangleIslands(position, indices, precision=1e5){
 const canonical=new Map(),vertexKeys=new Map(),owners=new Map();
 for(const i of new Set(indices)){
  const key=[position.getX(i),position.getY(i),position.getZ(i)].map(v=>Math.round(v*precision)).join(',');
  if(!canonical.has(key))canonical.set(key,canonical.size);
  vertexKeys.set(i,canonical.get(key));
 }
 for(let t=0;t<indices.length/3;t++)for(let k=0;k<3;k++){
  const key=vertexKeys.get(indices[t*3+k]),list=owners.get(key)||[];
  list.push(t);owners.set(key,list);
 }
 const seen=new Set(),parts=[];
 for(let start=0;start<indices.length/3;start++){
  if(seen.has(start))continue;
  const queue=[start],part=[];seen.add(start);
  while(queue.length){const t=queue.pop();part.push(t);
   for(let k=0;k<3;k++)for(const next of owners.get(vertexKeys.get(indices[t*3+k])))if(!seen.has(next)){seen.add(next);queue.push(next);}
  }
  parts.push(part);
 }
 return parts.sort((a,b)=>b.length-a.length);
}

import {normalizeSunderlandDesign,readSunderlandMaster} from './sunderland-design.js';
import {SUNDERLAND_FULLNESS} from './sunderland-profile.js';
import {fitSunderlandClothes} from './sunderland-fit.js';
import {joinDayNeck} from './day-neck.js';
import * as THREE from './vendor/three.module.js';
import {rigBone} from './couple-pose-helper.js';
const designedHead=await new THREE.TextureLoader().loadAsync('./assets/characters/sunderland/head-albedo-adult-v2.png');designedHead.flipY=false;designedHead.colorSpace=THREE.SRGBColorSpace;designedHead.anisotropy=8;designedHead.userData.cachedAsset=true;
const bodyMaps=new WeakMap();
function matchBodySkin(actor){actor.traverse(mesh=>{if(!mesh.isMesh||!/body/i.test(mesh.material?.name||'')||!mesh.material.map)return;const original=mesh.material.map;if(original.userData.sunderlandSkin)return;let map=bodyMaps.get(original);if(!map){const c=document.createElement('canvas'),im=original.image;c.width=im.width;c.height=im.height;const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(im,0,0);const pixels=ctx.getImageData(0,0,c.width,c.height),d=pixels.data;for(let i=0;i<d.length;i+=4){const r=d[i],g=d[i+1],b=d[i+2],skin=r>65&&r>g*1.08&&g>b*1.06;if(!skin)continue;const shade=Math.max(.25,Math.min(1.04,(r+g+b)/430));d[i]=235*shade;d[i+1]=210*shade;d[i+2]=185*shade;}ctx.putImageData(pixels,0,0);map=original.clone();map.image=c;map.userData={...map.userData,sunderlandSkin:true,cachedAsset:true};map.needsUpdate=true;bodyMaps.set(original,map);}mesh.material.map=map;mesh.material.needsUpdate=true;});}
export function configureSunderland(actor,{neck=0,fullness=SUNDERLAND_FULLNESS,design=null,useMaster=true}={}){
 if(actor.userData.customBodyApplied&&design===null)return actor; // Saved body editor profile is authoritative for game actors.
 const selected=normalizeSunderlandDesign(design??(useMaster?readSunderlandMaster():null)??{fullness});
 actor.userData.sunderlandDesign={...selected,neck,preserveKarinaShape:false};actor.userData.bodyTemplate='Karina';matchBodySkin(actor);fitSunderlandClothes(actor);actor.updateMatrixWorld(true);
 const head=rigBone(actor,'Head'),point=head.getWorldPosition(new THREE.Vector3());point.y-=THREE.MathUtils.clamp(neck,0,20)/1000;head.position.copy(head.parent.worldToLocal(point));actor.updateMatrixWorld(true);
}
function atlasSampler(map){const c=document.createElement('canvas');c.width=map.image.width;c.height=map.image.height;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(map.image,0,0);const data=x.getImageData(0,0,c.width,c.height).data;return coords=>{const uv=new THREE.Vector2(...coords);map.transformUv(uv);const px=THREE.MathUtils.clamp(Math.floor(uv.x*c.width),0,c.width-1),py=THREE.MathUtils.clamp(Math.floor(uv.y*c.height),0,c.height-1),i=(py*c.width+px)*4;return {u:uv.x,v:uv.y,r:data[i],g:data[i+1],b:data[i+2]};};}
// Transfer only the head/hair. The original Karina skeleton and body source stay intact.
export function attachSunderlandHead(actor,source,{completeHair=false}={}){
 actor.updateMatrixWorld(true);source.updateMatrixWorld(true);let targetHead;actor.traverse(o=>{if(o.isSkinnedMesh&&/head/i.test(o.material?.name??''))targetHead??=o;});
 const skeleton=targetHead.skeleton;skeleton.update();const targetPoint=actor.worldToLocal(rigBone(actor,'Head').getWorldPosition(new THREE.Vector3())),sourcePoint=source.worldToLocal(rigBone(source,'Head').getWorldPosition(new THREE.Vector3()));
 const originals=[],donors=[];actor.traverse(o=>{if(o.isSkinnedMesh&&/head|opacity|hair_cap/i.test(o.material?.name??''))originals.push(o);});source.traverse(o=>{if(o.isSkinnedMesh&&/head/i.test(o.material?.name??''))donors.push(o);});
 // Facial offsets must be expressed in the head frame, not the body's frame.
 const headBone=rigBone(actor,'Head'),inverseHead=headBone.getWorldQuaternion(new THREE.Quaternion()).invert();
 const sourceWorld=label=>rigBone(source,label).getWorldPosition(new THREE.Vector3());
 const faceSide=sourceWorld('LEye').sub(sourceWorld('REye')).normalize();
 const eyeMid=sourceWorld('LEye').add(sourceWorld('REye')).multiplyScalar(.5);
 const faceUp=eyeMid.sub(sourceWorld('MUpperLip'));faceUp.addScaledVector(faceSide,-faceUp.dot(faceSide)).normalize();
 actor.userData.customFaceAxes={up:faceUp.applyQuaternion(inverseHead),side:faceSide.applyQuaternion(inverseHead)};
 let hairTriangles=0,faceTriangles=0;
 for(const donor of donors){
  donor.skeleton.update();const g=donor.geometry.clone(),old=donor.geometry,p=g.attributes.position,n=g.attributes.normal;
  const mesh=new THREE.SkinnedMesh(g,donor.material.clone());mesh.name='preview-'+donor.name;mesh.position.copy(targetHead.position);mesh.quaternion.copy(targetHead.quaternion);mesh.scale.copy(targetHead.scale);targetHead.parent.add(mesh);mesh.bind(skeleton,targetHead.bindMatrix);mesh.frustumCulled=false;mesh.castShadow=true;mesh.receiveShadow=true;mesh.updateMatrixWorld(true);
  const toMesh=mesh.matrixWorld.clone().invert().multiply(actor.matrixWorld),targetNormal=new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld).invert();
  const remap=donor.skeleton.bones.map(b=>skeleton.bones.findIndex(v=>v.name===b.name));
  for(let i=0;i<p.count;i++){
   const weighted=new THREE.Matrix4(),sourceWeighted=new THREE.Matrix4();weighted.elements.fill(0);sourceWeighted.elements.fill(0);
   for(let k=0;k<4;k++){const id=old.attributes.skinIndex.getComponent(i,k),w=old.attributes.skinWeight.getComponent(i,k),mapped=remap[id];if(mapped<0&&w>0)throw Error('Head bone missing: '+donor.skeleton.bones[id].name);g.attributes.skinIndex.setComponent(i,k,Math.max(0,mapped));for(let j=0;j<16;j++){weighted.elements[j]+=skeleton.boneMatrices[Math.max(0,mapped)*16+j]*w;sourceWeighted.elements[j]+=donor.skeleton.boneMatrices[id*16+j]*w;}}
   const skin=mesh.bindMatrixInverse.clone().multiply(weighted).multiply(mesh.bindMatrix),point=source.worldToLocal(donor.localToWorld(donor.getVertexPosition(i,new THREE.Vector3()))).sub(sourcePoint).add(targetPoint).applyMatrix4(toMesh).applyMatrix4(skin.clone().invert());p.setXYZ(i,...point.toArray());
   const sourceSkin=donor.bindMatrixInverse.clone().multiply(sourceWeighted).multiply(donor.bindMatrix),normal=new THREE.Vector3().fromBufferAttribute(old.attributes.normal,i).applyMatrix3(new THREE.Matrix3().setFromMatrix4(sourceSkin)).applyNormalMatrix(new THREE.Matrix3().getNormalMatrix(donor.matrixWorld)).applyMatrix3(targetNormal).applyMatrix3(new THREE.Matrix3().setFromMatrix4(skin).invert()).normalize();n.setXYZ(i,...normal.toArray());
  }
  actor.userData.dayNeck=joinDayNeck(g,targetHead.geometry);
  g.deleteAttribute('tangent');g.computeBoundingBox();g.computeBoundingSphere();mesh.material.color.set('#ffffff');
  {
   const sample=atlasSampler(donor.material.map),hair=[],face=[];
   // The original atlas has one continuous face/ear/neck island. Cutting it
   // by a rectangular UV threshold removed the temples and ears with the hair.
   const skinIsland=[[.36,.16],[.44,.10],[.60,.10],[.67,.15],[.69,.22],[.70,.33],[.76,.35],[.81,.38],[.82,.44],[.78,.47],[.96,.51],[1,.51],[1,.62],[.91,.65],[.84,.69],[.74,.75],[.63,.79],[.55,.81],[.50,.84],[.43,.81],[.37,.78],[.28,.74],[.19,.68],[.08,.64],[0,.63],[0,.51],[.12,.51],[.19,.47],[.20,.41],[.22,.32],[.24,.26],[.28,.24],[.30,.19]];
   const insideSkin=(u,v)=>{let inside=false;for(let a=0,b=skinIsland.length-1;a<skinIsland.length;b=a++){const [x,y]=skinIsland[a],[xx,yy]=skinIsland[b];if((y>v)!==(yy>v)&&u<(xx-x)*(v-y)/(yy-y)+x)inside=!inside;}return inside;};
   for(let t=0;t<old.index.count;t+=3){const ids=[old.index.getX(t),old.index.getX(t+1),old.index.getX(t+2)];let votes=0,accessory=0;
    for(const i of ids){const c=sample([old.attributes.uv.getX(i),old.attributes.uv.getY(i)]),central=c.u>.32&&c.u<.68&&c.v>.18&&c.v<.83;
     const island=c.v<.2||(c.v>.83&&!(c.u>.19&&c.u<.36))||((c.u<.32||c.u>.68)&&c.v<.53);
     const mouthIsland=c.u<.22&&c.v>.61;
     if(completeHair?(!central&&island&&!mouthIsland):(!central&&island&&c.r<c.g*1.27&&c.g>c.b*1.12))votes++;
     if(c.r<c.g*.77&&c.b>c.r*1.3)accessory++;
    }
    if(accessory>=2)continue;
    if(completeHair){
     const uv=ids.map(i=>[old.attributes.uv.getX(i),old.attributes.uv.getY(i)]),u=uv.reduce((n,p)=>n+p[0],0)/3,v=uv.reduce((n,p)=>n+p[1],0)/3;
     const eye=Math.hypot((u-.264)/.09,(v-.93)/.10)<1,mouth=u<.19&&v>.62;
     const centre=ids.reduce((v,i)=>v.add(new THREE.Vector3().fromBufferAttribute(p,i)),new THREE.Vector3()).multiplyScalar(1/3);
     // The skin UV polygon also encloses disconnected donor hair slivers.
     // These sit outside the new scalp and look like triangular holes.
     const donorScalp=centre.z>.945||(centre.z>.855&&centre.y>-.065&&Math.abs(centre.x)>.06);
     (!donorScalp&&(insideSkin(u,v)||eye||mouth)?face:hair).push(...ids);
    }else (votes>=1?hair:face).push(...ids);
   }
   if(completeHair){
    const parts=triangleIslands(p,face),kept=[],removed=[];
    for(const part of parts){
     const ids=part.flatMap(t=>face.slice(t*3,t*3+3));
     const feature=ids.some(i=>{const u=old.attributes.uv.getX(i),v=old.attributes.uv.getY(i);return Math.hypot((u-.264)/.09,(v-.93)/.10)<1||(u<.19&&v>.62);});
     if(part.length<48&&!feature)removed.push(...ids);else kept.push(...ids);
    }
    actor.userData.faceIslandCleanup={sizes:parts.map(x=>x.length),removedTriangles:removed.length/3};
    face.splice(0,face.length,...kept);hair.push(...removed);
   }
   // Re-register the generated lip albedo to the donor's actual lip UV seam.
   // The atlas mouth was 0.006 UV lower and taller than the neutral mesh.
   const uv=g.attributes.uv;
   for(let i=0;i<uv.count;i++){
    const u=old.attributes.uv.getX(i),v=old.attributes.uv.getY(i);
    const mask=(1-THREE.MathUtils.smoothstep(Math.abs(u-.5),.059,.096))*(1-THREE.MathUtils.smoothstep(Math.abs(v-.40625),.028,.055));
    if(mask>0)uv.setXY(i,u+(u-.5)*.14*mask,v+(.0062+(v-.40625)*.24)*mask);
   }
   uv.needsUpdate=true;
   g.setIndex(face);faceTriangles+=face.length/3;mesh.material.previewSourceMap=donor.material.map;mesh.material.map=designedHead;mesh.material.color.setRGB(1.12,1.18,1.23);mesh.material.normalScale?.set(.12,.12);mesh.material.roughness=.78;mesh.material.clearcoat=.015;
   const hairGeometry=g.clone();hairGeometry.setIndex(hair);hairTriangles+=hair.length/3;
   const hairMaterial=donor.material.clone();hairMaterial.name='preview-hair-shell';hairMaterial.previewSourceMap=donor.material.map;hairMaterial.map=designedHead;hairMaterial.color.set('#ffffff');hairMaterial.roughness=.78;hairMaterial.normalScale?.set(.32,.32);hairMaterial.side=THREE.DoubleSide;
   const hairMesh=new THREE.SkinnedMesh(hairGeometry,hairMaterial);hairMesh.name='preview-complete-blonde-hair';hairMesh.position.copy(mesh.position);hairMesh.quaternion.copy(mesh.quaternion);hairMesh.scale.copy(mesh.scale);mesh.parent.add(hairMesh);hairMesh.bind(skeleton,headMeshBind(targetHead));hairMesh.frustumCulled=false;hairMesh.castShadow=true;hairMesh.receiveShadow=true;hairMesh.userData.ownedGeometry=true;
  }
 }
 for(const mesh of originals)mesh.removeFromParent();source.userData.mixer.stopAllAction();source.userData.mixer.uncacheRoot(source.userData.model);actor.userData.customHeadSource={asset:'female-party-01',hairTriangles,faceTriangles,bodySkeleton:'original Karina'};
}
function headMeshBind(mesh){return mesh.bindMatrix;}
