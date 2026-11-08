import * as T from './vendor/three.module.js';
import {applyKarinaPreview} from './karina-preview-profile.js';
import {createWashAppearance} from './shower-appearance.js';
import {rigBone} from './couple-pose-helper.js';
import {readCaroline} from './caroline-profile.js';

// Discard dark, protruding donor hair around the temple and nape. The
// actual face (forward of the eye plane), eyes and mouth stay untouched.
function clearDonorHair(actor,mesh,g){
 const image=mesh.material.map?.image;if(!image)return 0;
 const c=document.createElement('canvas');c.width=image.width;c.height=image.height;
 const context=c.getContext('2d',{willReadFrequently:true});context.drawImage(image,0,0);const pixels=context.getImageData(0,0,c.width,c.height).data;
 actor.updateMatrixWorld(true);mesh.skeleton.update();
 const eye=actor.worldToLocal(rigBone(actor,'LEye').getWorldPosition(new T.Vector3())).add(actor.worldToLocal(rigBone(actor,'REye').getWorldPosition(new T.Vector3()))).multiplyScalar(.5);
 const uv=g.attributes.uv,cache=new Map(),sample=i=>{if(cache.has(i))return cache.get(i);const point=actor.worldToLocal(mesh.localToWorld(mesh.getVertexPosition(i,new T.Vector3()))),q=new T.Vector2(uv.getX(i),uv.getY(i));mesh.material.map.transformUv(q);const x=T.MathUtils.clamp(Math.floor(q.x*c.width),0,c.width-1),y=T.MathUtils.clamp(Math.floor(q.y*c.height),0,c.height-1),k=(y*c.width+x)*4;const item={point,dark:(pixels[k]*.2126+pixels[k+1]*.7152+pixels[k+2]*.0722)<85&&pixels[k]<115};cache.set(i,item);return item;};
 const keep=[];let removed=0;const protectedNeck=actor.worldToLocal(rigBone(actor,'Neck').getWorldPosition(new T.Vector3())).y+.10;
 for(let t=0;t<g.index.count;t+=3){const ids=[0,1,2].map(j=>g.index.getX(t+j)),samples=ids.map(sample),centre=samples.reduce((v,s)=>v.add(s.point),new T.Vector3()).multiplyScalar(1/3),side=Math.abs(centre.x-eye.x),below=eye.y-centre.y,behind=eye.z-centre.z;
  const sideHair=side>.056&&behind>.006&&below>-.09&&below<.22;
  const rearHair=behind>.045&&below>.07;
  const scalpHair=below<-.07&&behind>-.035;
  if(samples.every(s=>s.point.y>protectedNeck)&&samples.filter(s=>s.dark).length>=2&&(sideHair||rearHair||scalpHair))removed++;else keep.push(...ids);
 }
 g.setIndex(keep);return removed;
}
export function configureCaroline(actor,hairSource){
 const p=readCaroline();
 // Reuse the current women's skeleton, continuous body, neck join and weights.
 // The profile is passed explicitly: no Karina setting or story save is changed.
 applyKarinaPreview(actor,hairSource,{profile:{...p,enabled:true,face:true,landmarkScale:1,landmarkLower:0},hairStyle:'bob'});
 actor.userData.bodyTemplate='Karina';actor.userData.name='Caroline';actor.name='Caroline';
 actor.userData.carolineProfile={...p};
 actor.traverse(mesh=>{
  if(!mesh.isSkinnedMesh||!/head/i.test(mesh.material?.name||'')||/hair/i.test(mesh.material.name))return;
  const g=mesh.geometry.clone(),a=g.attributes.position;
  for(let i=0;i<a.count;i++){
   let x=a.getX(i),y=a.getY(i),z=a.getZ(i);const front=T.MathUtils.smootherstep(-y,.025,.085);
   const jaw=Math.exp(-(((z-.79)/.039)**2))*front,cheek=Math.exp(-(((z-.85)/.031)**2))*front;
   x*=1+(p.jaw-1)*jaw+(p.cheek-1)*cheek;
   const lips=Math.exp(-(((z-.81)/.016)**2))*Math.exp(-((x/.032)**2))*front;y-=.012*(p.lip-1)*lips;
   a.setXYZ(i,x,y,z);
  }
  // Preserve the donor's welded normals and the complete neck ring.
  // Recomputing normals here splits UV seams into long shaded neck facets.
  g.deleteAttribute('tangent');g.computeBoundingSphere();if(mesh.userData.ownedGeometry)mesh.geometry.dispose();mesh.geometry=g;mesh.userData.ownedGeometry=true;
 });
 const appearance=createWashAppearance(actor),body=actor.getObjectByName('wash-continuous-body');
 actor.traverse(mesh=>{if(mesh.isSkinnedMesh&&/head/i.test(mesh.material?.name||'')&&!/hair/i.test(mesh.material.name))actor.userData.carolineHairCleanup=(actor.userData.carolineHairCleanup||0)+clearDonorHair(actor,mesh,mesh.geometry);});
 // Retain the supplied activity mesh and its original surface material.
 // These are shared-source assets, not a newly authored body or anatomy.
 body.userData.ownedGeometry=true;actor.userData.carolineBody=body;actor.userData.carolineAppearance=appearance;
 // Measure the visible rest surface, including the replacement head/hair.
 actor.updateMatrixWorld(true);const bounds=new T.Box3();actor.traverse(m=>{if(!m.isSkinnedMesh||!m.visible)return;m.skeleton.update();for(const i of new Set(m.geometry.index.array))bounds.expandByPoint(m.localToWorld(m.getVertexPosition(i,new T.Vector3())));});
 const measured=bounds.max.y-bounds.min.y;actor.userData.model.position.y-=bounds.min.y;actor.scale.setScalar(p.height/measured);actor.userData.height=p.height;
 actor.userData.carolineRig={source:'wash-free-activity',bodyTemplate:'Karina',appearance:'original-activity-surface',boneNames:body.skeleton.bones.map(b=>b.name)};
 return actor;
}
