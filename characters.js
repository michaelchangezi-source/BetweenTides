import {prepareCustomBody} from './body-customization-runtime.js';
import {applyCarolineBodyToSunderland} from './sunderland-caroline-body.js';
import {configureCaroline} from './caroline-appearance.js';
import {loadPreviewFace,applyKarinaPreview,getPreviewProfile} from './karina-preview-profile.js';
import {applyDaySkin} from './day-skin.js';
import {applySunderlandWardrobe} from './sunderland-wardrobe.js';
import {attachSunderlandHead,configureSunderland} from './sunderland-appearance.js';
import {applyFamilyArtDirection} from './art-direction.js';
import * as THREE from './vendor/three.module.js';
import {GLTFLoader} from './vendor/GLTFLoader.js';
import {clone} from './vendor/SkeletonUtils.js';
import {MeshoptDecoder} from './vendor/meshopt_decoder.module.js';
import {tuneCloseupFace,polishFamilyMaterials,animatePresence,restorePresence} from './character-polish.js';
import {refineFamilyAppearance} from './character-refinement.js';
import {refineHeadSurface,applyNaturalWardrobe,addNaturalGlasses,removeRearPonytail} from './natural-character.js';
import {settleFootContacts,angleDifference} from './locomotion.js';
import {fitCervicalLength} from './cervical-fit.js';
import {calibrateHipLimits} from './hip-joint-limits.js';
import {enableCharacterSkinning} from './dual-quaternion-skinning.js';


const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const library={},motion={};
// Immutable visual assets are prepared once per family profile. Every actor
// still receives its own skeleton, animation mixer and mutable materials.
const visualTemplates=new Map();
const files={Michael:'male-adult-09',Karina:'female-adult-03',Simon:'male-adult-10',Christina:'female-adult-11'};
export async function loadCharacters(){
 await loadPreviewFace();
 library['preview-straight-hair']=await loader.loadAsync('./assets/characters/sunderland/straight-hair-source.glb');
 library['preview-party-head']=await loader.loadAsync('./assets/characters/sunderland/head-source.glb');
 await Promise.all([...new Set(Object.values(files))].map(async file=>library[file]=await loader.loadAsync('./assets/characters/'+file+'.glb')));
 await Promise.all(['m_idle','m_walk','m_run','m_talk','f_idle','f_walk','f_run','f_talk'].map(async file=>motion[file]=await loader.loadAsync('./assets/characters/'+file+'.glb')));
}
function createCharacterBase(name,{designHead=false,designHair=false,preview=true,bodyProfile=true,bodyProfileOverride=null}={}){
 if(name==='SunderlandCaroline')return applyCarolineBodyToSunderland(createCharacter('Sunderland',{bodyProfile:false}));
 if(name==='SunderlandEditor')return prepareCustomBody(createCharacter('Sunderland',{bodyProfile:false}),{daywear:false,profileOverride:bodyProfileOverride});
 if(name==='KarinaEditor')return prepareCustomBody(createCharacter('Karina',{bodyProfile:false}),{daywear:false,profileOverride:bodyProfileOverride});
 if(name==='Caroline'){
  const actor=createCharacter('Karina',{preview:false});if(!actor)return null;
  attachSunderlandHead(actor,createCharacter('Karina',{designHead:true,preview:false}),{completeHair:true});
  return configureCaroline(actor,createCharacter('Karina',{designHair:true,preview:false}));
 }
 if(name==='Sunderland'){
  const actor=createCharacter('Karina',{preview:false});if(!actor)return null;
  attachSunderlandHead(actor,createCharacter('Karina',{designHead:true,preview:false}));configureSunderland(actor);
  actor.name='Sunderland';actor.userData.name='Sunderland';applySunderlandWardrobe(actor);applyDaySkin(actor,'Sunderland');
  return bodyProfile?prepareCustomBody(actor):actor;
 }
 const cacheName=designHair?name+'-preview-hair':designHead?name+'-preview-head':name;
 const woman=name==='Karina'||name==='Christina',older=name==='Simon'||name==='Christina',data=library[designHair?'preview-straight-hair':designHead?'preview-party-head':files[name]];if(!data)return null;
 if(visualTemplates.has(cacheName)){
  const outer=clone(visualTemplates.get(cacheName)),model=outer.children[0];
  outer.traverse(o=>{if(o.isMesh)o.material=Array.isArray(o.material)?o.material.map(m=>m.clone()):o.material.clone();});
  applyNaturalWardrobe(model,name);applyFamilyArtDirection(model,name);
  const {mixer,actions}=characterMotion(model,woman);
  outer.userData={name,rigged:true,mixer,actions,model,height:woman?(older?1.66:1.72):(older?1.76:1.83),baseY:0,lastTime:0,locomotion:0};if(preview&&!designHead&&!designHair){if(name==='Karina'&&getPreviewProfile().enabled&&getPreviewProfile().face)attachSunderlandHead(outer,createCharacter('Karina',{designHead:true,preview:false}),{completeHair:true});applyKarinaPreview(outer,name==='Karina'&&getPreviewProfile().enabled&&getPreviewProfile().face?createCharacter('Karina',{designHair:true,preview:false}):null);}applyDaySkin(outer,name);return name==='Karina'&&preview&&!designHead&&!designHair&&bodyProfile?prepareCustomBody(outer):outer;
 }
 const outer=new THREE.Group(),model=clone(data.scene);outer.add(model);
 model.traverse(o=>{if(!o.isMesh)return;o.castShadow=true;o.receiveShadow=true;o.userData.sharedAsset=true;o.frustumCulled=false;o.material=o.material.clone();o.material.roughness=Math.max(.76,o.material.roughness??.8);o.material.metalness=0;if(/opacity/i.test(o.material.name)){o.material.alphaTest=.3;o.material.alphaToCoverage=true;o.material.side=THREE.DoubleSide;o.material.roughness=1;}o.material.color.set('#ffffff');});
 if(name==='Karina')styleKarina(model);
 if(name==='Christina')lightenChristinaSkin(model);
 refineFamilyAppearance(model,designHead?'PreviewAdult':name);if(name==='Michael')removeRearPonytail(model);refineHeadSurface(model);polishFamilyMaterials(model,name);applyNaturalWardrobe(model,name);applyFamilyArtDirection(model,name);
 const {mixer,actions}=characterMotion(model,woman);
 mixer.update(0);model.updateMatrixWorld(true);
 const bounds=new THREE.Box3().setFromObject(model),size=bounds.getSize(new THREE.Vector3());const height=woman?(older?1.66:1.72):(older?1.76:1.83),scale=height/size.y;
 model.scale.multiplyScalar(scale);model.position.y-=bounds.min.y*scale;model.position.x-=(bounds.min.x+bounds.max.x)*.5*scale;model.position.z-=(bounds.min.z+bounds.max.z)*.5*scale;
 if(name==='Michael')addNaturalGlasses(outer,model);
 outer.traverse(o=>{if(!o.isMesh)return;o.userData.sharedAsset=true;o.userData.ownedGeometry=false;for(const m of Array.isArray(o.material)?o.material:[o.material])for(const value of Object.values(m))if(value?.isTexture)value.userData.cachedAsset=true;});
 const template=clone(outer);template.traverse(o=>{if(o.isMesh)o.material=Array.isArray(o.material)?o.material.map(m=>m.clone()):o.material.clone();});visualTemplates.set(cacheName,template);
 outer.userData={name,rigged:true,mixer,actions,model,height,baseY:0,lastTime:0,locomotion:0};if(preview&&!designHead&&!designHair){if(name==='Karina'&&getPreviewProfile().enabled&&getPreviewProfile().face)attachSunderlandHead(outer,createCharacter('Karina',{designHead:true,preview:false}),{completeHair:true});applyKarinaPreview(outer,name==='Karina'&&getPreviewProfile().enabled&&getPreviewProfile().face?createCharacter('Karina',{designHair:true,preview:false}):null);}applyDaySkin(outer,name);return name==='Karina'&&preview&&!designHead&&!designHair&&bodyProfile?prepareCustomBody(outer):outer;
}

function characterMotion(model,woman){
 const mixer=new THREE.AnimationMixer(model),actions={};
 for(const [label,file] of [['Idle',(woman?'f':'m')+'_idle'],['Walk',(woman?'f':'m')+'_walk'],['Run',(woman?'f':'m')+'_run'],['Talk',(woman?'f':'m')+'_talk']]){
  const source=motion[file].animations[0],tracks=source.tracks.filter(t=>t.name.endsWith('.quaternion')&&!/Eye|Jaw|Lip|Tongue|Masseter|Caninus|Cheek|Nose|Mouth|Eyebrow/i.test(t.name)&&model.getObjectByName(t.name.split('.')[0])&&(label!=='Talk'||/Spine|Neck|Head|UpperArm|Forearm|Hand|Finger|Clavicle/i.test(t.name))).map(t=>t.clone());
  const rootTrack=source.tracks.find(t=>t.name==='Bip01.position'),rigRoot=model.getObjectByName('Bip01');
  if(rootTrack&&rigRoot&&label!=='Talk'){
   const vertical=rootTrack.clone(),values=vertical.values;let mean=0;for(let i=1;i<values.length;i+=3)mean+=values[i];mean/=values.length/3;
   for(let i=0;i<values.length;i+=3){values[i]=rigRoot.position.x;values[i+1]=rigRoot.position.y+(values[i+1]-mean);values[i+2]=rigRoot.position.z;}tracks.push(vertical);
  }
  const clip=new THREE.AnimationClip(label,source.duration,tracks);actions[label]=mixer.clipAction(clip);actions[label].play();actions[label].setEffectiveWeight(label==='Idle'?1:0);
 }
 actions.Walk.setEffectiveTimeScale(0);actions.Run.setEffectiveTimeScale(0);return {mixer,actions};
}

export function animateCharacter(g,speed,time){
 const u=g.userData;if(!u.actions||!u.mixer)return;const previous=u.lastTime,dt=previous?Math.min(.06,Math.max(0,time-previous)):1/60;u.lastTime=time;
 const pivotSpeed=dt>0?Math.min(.28,Math.abs(angleDifference(g.rotation.y,u.motionYaw??g.rotation.y))/dt*.055):0;u.motionYaw=g.rotation.y;
 restorePresence(g);const target=THREE.MathUtils.clamp(Math.max(Number.isFinite(speed)?speed:0,u.familyActivityState?0:pivotSpeed/2.8),0,2.5),blend=1-Math.exp(-dt*(target>(u.locomotion||0)?9:15));u.locomotion=THREE.MathUtils.lerp(u.locomotion||0,target,blend);
 const metresPerSecond=u.locomotion*2.8,idle=1-THREE.MathUtils.smoothstep(metresPerSecond,.07,.38),run=THREE.MathUtils.smoothstep(metresPerSecond,1.5,2.15),walk=Math.max(0,1-idle-run),total=idle+walk+run||1;
 u.actions.Idle.setEffectiveWeight(idle/total);u.actions.Walk.setEffectiveWeight(walk/total);u.actions.Run.setEffectiveWeight(run/total);
 // A shared normalised stride phase aligns separate walk/run clips even
 // though their durations differ. It is advanced once, never by both actions.
 const strideSpeed={Michael:1.0495,Karina:1.2054,Sunderland:1.2054,Caroline:1.2054,Simon:1.0051,Christina:1.1652}[u.name]||1.1;
 const walkStride=strideSpeed*u.actions.Walk.getClip().duration,runStride={Michael:1.4222,Karina:1.4121,Sunderland:1.4121,Caroline:1.4121,Simon:1.3621,Christina:1.3649}[u.name]||1.4;
 const cadence=THREE.MathUtils.lerp(metresPerSecond/walkStride,metresPerSecond/runStride,run);
 u.gaitPhase=((u.gaitPhase||0)+dt*cadence)%1;u.runPhaseOffset=(u.name==='Karina'||u.name==='Sunderland'||u.name==='Caroline'||u.name==='Christina')?1/60:.125;
 u.actions.Walk.time=u.gaitPhase*u.actions.Walk.getClip().duration;u.actions.Run.time=((u.gaitPhase+u.runPhaseOffset)%1)*u.actions.Run.getClip().duration;
 u.talkBlend=THREE.MathUtils.damp(u.talkBlend||0,u.talking&&metresPerSecond<.1?.62:0,7,dt);u.actions.Talk.setEffectiveWeight(u.talkBlend);
 u.mixer.update(dt);animatePresence(g,dt,time,idle);settleFootContacts(g,dt,metresPerSecond,run);
}


function subdivideKarinaBust(source){
 const geometry=source,index=geometry.index?.array;if(!index)return geometry;
 const pos=geometry.attributes.position,split=new Set(),key=(a,b)=>a<b?a+'_'+b:b+'_'+a;
 for(let i=0;i<index.length;i+=3){
  const a=index[i],b=index[i+1],c=index[i+2],x=(pos.getX(a)+pos.getX(b)+pos.getX(c))/3,y=(pos.getY(a)+pos.getY(b)+pos.getY(c))/3,z=(pos.getZ(a)+pos.getZ(b)+pos.getZ(c))/3;
  if(Math.abs(x)<.235&&y<.035&&z>.18&&z<.56){split.add(key(a,b));split.add(key(b,c));split.add(key(c,a));}
 }
 if(!split.size)return geometry;
 const read=(attribute,i,j)=>j===0?attribute.getX(i):j===1?attribute.getY(i):j===2?attribute.getZ(i):attribute.getW(i),data={};
 for(const [name,attribute] of Object.entries(geometry.attributes)){data[name]=[];for(let i=0;i<attribute.count;i++)for(let j=0;j<attribute.itemSize;j++)data[name].push(read(attribute,i,j));}
 const midpoint=new Map(),skinIndex=geometry.attributes.skinIndex,skinWeight=geometry.attributes.skinWeight;
 function mid(a,b){
  const edge=key(a,b);if(midpoint.has(edge))return midpoint.get(edge);
  const vertex=pos.count+midpoint.size;midpoint.set(edge,vertex);
  for(const [name,attribute] of Object.entries(geometry.attributes)){
   if(name==='skinIndex'||name==='skinWeight')continue;
   for(let j=0;j<attribute.itemSize;j++)data[name].push((read(attribute,a,j)+read(attribute,b,j))*.5);
  }
  const weights=new Map();
  for(const v of [a,b])for(let j=0;j<4;j++){const bone=read(skinIndex,v,j),weight=read(skinWeight,v,j)*.5;weights.set(bone,(weights.get(bone)||0)+weight);}
  const top=[...weights].sort((p,q)=>q[1]-p[1]).slice(0,4),total=top.reduce((sum,p)=>sum+p[1],0)||1;
  for(let j=0;j<4;j++){data.skinIndex.push(top[j]?.[0]||0);data.skinWeight.push((top[j]?.[1]||0)/total);}
  return vertex;
 }
 const next=[];
 for(let i=0;i<index.length;i+=3){
  const a=index[i],b=index[i+1],c=index[i+2],ab=split.has(key(a,b)),bc=split.has(key(b,c)),ca=split.has(key(c,a)),count=ab+bc+ca;
  if(!count){next.push(a,b,c);continue;}
  const mab=ab?mid(a,b):-1,mbc=bc?mid(b,c):-1,mca=ca?mid(c,a):-1;
  if(count===3)next.push(a,mab,mca,mab,b,mbc,mca,mbc,c,mab,mbc,mca);
  else if(count===1){if(ab)next.push(a,mab,c,mab,b,c);else if(bc)next.push(b,mbc,a,mbc,c,a);else next.push(c,mca,b,mca,a,b);}
  else if(ab&&bc)next.push(b,mbc,mab,a,mab,c,mab,mbc,c);
  else if(bc&&ca)next.push(c,mca,mbc,b,mbc,a,mbc,mca,a);
  else next.push(a,mab,mca,c,mca,b,mca,mab,b);
 }
 const refined=new THREE.BufferGeometry();
 const badPosition=data.position.findIndex(v=>!Number.isFinite(v)),badIndex=next.findIndex(v=>!Number.isInteger(v)),vertices=pos.count+midpoint.size;
 const badLength=Object.entries(geometry.attributes).find(([name,attribute])=>data[name].length!==vertices*attribute.itemSize);
 if(badPosition>=0||badIndex>=0||badLength)throw new Error(`Karina subdivision invalid position=${badPosition} index=${badIndex} length=${badLength?.[0]||'ok'} ${badLength?data[badLength[0]].length+'/'+vertices*badLength[1].itemSize:''}`);
 for(const [name,attribute] of Object.entries(geometry.attributes)){const ArrayType=name==='skinIndex'?attribute.array.constructor:Float32Array;refined.setAttribute(name,new THREE.BufferAttribute(new ArrayType(data[name]),attribute.itemSize,false));}
 refined.setIndex(next);return refined;
}

function averageKarinaNormals(geometry){
 const pos=geometry.attributes.position,norm=geometry.attributes.normal,groups=new Map();
 for(let i=0;i<pos.count;i++){const key=[pos.getX(i),pos.getY(i),pos.getZ(i)].map(v=>Math.round(v*1e5)).join('_'),entry=groups.get(key)||[];entry.push(i);groups.set(key,entry);}
 for(const vertices of groups.values()){
  if(vertices.length<2)continue;let x=0,y=0,z=0;for(const i of vertices){x+=norm.getX(i);y+=norm.getY(i);z+=norm.getZ(i);}const length=Math.hypot(x,y,z)||1;
  for(const i of vertices)norm.setXYZ(i,x/length,y/length,z/length);
 }
 norm.needsUpdate=true;
}

function styleKarina(model){
 model.traverse(mesh=>{
  if(!mesh.isSkinnedMesh||!/body/i.test(mesh.material?.name||''))return;
  mesh.geometry=subdivideKarinaBust(subdivideKarinaBust(mesh.geometry.clone()));mesh.userData.sharedAsset=true;mesh.userData.ownedGeometry=true;
  const pos=mesh.geometry.attributes.position;
  for(let i=0;i<pos.count;i++){
   let x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
   const chestFront=THREE.MathUtils.smoothstep(-y,.045,.13);
   const lowerBlend=THREE.MathUtils.smoothstep(z,.30,.365),upperBlend=1-THREE.MathUtils.smoothstep(z,.535,.585);
   const sideBlend=1-THREE.MathUtils.smoothstep(Math.abs(x),.165,.225),bustBlend=chestFront*lowerBlend*upperBlend*sideBlend;
   if(bustBlend>.002){
    const verticalRadius=z<.43?.105:.13,dz=(z-.43)/verticalRadius;
    const vertical=Math.sqrt(Math.max(0,1-dz*dz));
    const lobeDistance=(Math.abs(x)-.071)/.132;
    const horizontal=Math.sqrt(Math.max(0,1-lobeDistance*lobeDistance));
    const cleavage=1-.16*Math.exp(-((x/.035)**2));
    const targetY=-.105-.08*vertical*horizontal*cleavage;
    y=THREE.MathUtils.lerp(y,targetY,bustBlend);
   }
   const waist=Math.exp(-(((z-.14)/.23)**2))*THREE.MathUtils.smoothstep(.32-Math.abs(x),.015,.15);
   if(waist>.002){x*=1-.09*waist;if(y<0)y+=.012*waist*THREE.MathUtils.smoothstep(-y,.02,.15);}
   const hip=Math.exp(-(((z+.085)/.12)**2))*THREE.MathUtils.smoothstep(.36-Math.abs(x),.01,.18);
   if(hip>.002)x*=1+.035*hip;
   pos.setXYZ(i,x,y,z);
  }
  pos.needsUpdate=true;mesh.geometry.computeVertexNormals();averageKarinaNormals(mesh.geometry);mesh.geometry.deleteAttribute('tangent');if(mesh.geometry.index&&mesh.geometry.attributes.uv)mesh.geometry.computeTangents();mesh.geometry.computeBoundingBox();mesh.geometry.computeBoundingSphere();
  editTexture(mesh.material,(pixels,width,height)=>{
   for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const i=(y*width+x)*4,r=pixels.data[i],g=pixels.data[i+1],b=pixels.data[i+2];
    const purple=r>55&&b>45&&r>g*1.2&&b>g*1.05;
    if(purple){
     pixels.data[i]=Math.min(220,r*.86+12);pixels.data[i+1]=g*.48;pixels.data[i+2]=b*.5+4;
    }
   }
  });
 });
}

function lightenChristinaSkin(model){
 model.traverse(mesh=>{
  if(!mesh.isMesh||!/(body|head)/i.test(mesh.material?.name||''))return;
  editTexture(mesh.material,pixels=>{
   for(let i=0;i<pixels.data.length;i+=4){
    const r=pixels.data[i],g=pixels.data[i+1],b=pixels.data[i+2],sum=r+g+b,max=Math.max(r,g,b),min=Math.min(r,g,b);
    const skin=pixels.data[i+3]>80&&sum>285&&r>g*1.025&&r>b*1.16&&max-min>16;
    if(!skin)continue;
    pixels.data[i]=THREE.MathUtils.lerp(r,250,.34);pixels.data[i+1]=THREE.MathUtils.lerp(g,218,.34);pixels.data[i+2]=THREE.MathUtils.lerp(b,202,.34);
   }
  });
 });
}

function editTexture(material,edit){
 const original=material.map,image=original?.image;if(!image)return;
 const canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;
 const context=canvas.getContext('2d',{willReadFrequently:true});context.drawImage(image,0,0);
 const pixels=context.getImageData(0,0,canvas.width,canvas.height);edit(pixels,canvas.width,canvas.height);context.putImageData(pixels,0,0);
 const texture=new THREE.CanvasTexture(canvas);texture.flipY=false;texture.colorSpace=original.colorSpace;texture.wrapS=original.wrapS;texture.wrapT=original.wrapT;texture.magFilter=original.magFilter;texture.minFilter=original.minFilter;texture.anisotropy=original.anisotropy;texture.userData.ownedTexture=true;
 material.map=texture;material.needsUpdate=true;
}


let creationDepth=0;
export function createCharacter(name,options){creationDepth++;try{let actor=createCharacterBase(name,options);if(creationDepth===1){if(options?.neckSurface!==false)actor=fitCervicalLength(actor);calibrateHipLimits(actor);enableCharacterSkinning(actor);}return tuneCloseupFace(actor);}finally{creationDepth--;}}


