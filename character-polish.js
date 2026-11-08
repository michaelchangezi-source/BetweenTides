import * as THREE from './vendor/three.module.js';

// The scan, proportions, clothing identity and skin weights remain intact.
// Per-surface response replaces the uniformly dry material treatment.
export function polishFamilyMaterials(model,name){
 const clothRoughness=new THREE.DataTexture(new Uint8Array(64*64*4),64,64);for(let y=0;y<64;y++)for(let x=0;x<64;x++){const i=(y*64+x)*4,v=202+((x+y)%2)*13;clothRoughness.image.data.set([v,v,v,255],i);}clothRoughness.wrapS=clothRoughness.wrapT=THREE.RepeatWrapping;clothRoughness.repeat.set(20,20);clothRoughness.needsUpdate=true;clothRoughness.userData.ownedTexture=true;
 model.traverse(mesh=>{if(!mesh.isMesh)return;const source=Array.isArray(mesh.material)?mesh.material:[mesh.material];const converted=source.map(mat=>{if(!mat)return mat;const label=(mat.name||'')+' '+mesh.name;if(/hair_cap/.test(label)){mat.roughness=.82;mat.envMapIntensity=.3;return mat;}if(/opacity/i.test(mat.name||''))return mat;
 const physical=new THREE.MeshPhysicalMaterial();THREE.MeshStandardMaterial.prototype.copy.call(physical,mat);physical.name=mat.name;physical.metalness=0;
 if(/head|skin|arm|hand/i.test(label)&&!/cloth|trouser|shirt|dress/i.test(label)){physical.roughness=.88;physical.normalScale.set(.22,.22);physical.clearcoat=.025;physical.clearcoatRoughness=.62;physical.envMapIntensity=.5;}
 else{physical.roughness=.94;physical.normalScale.set(.28,.28);physical.roughnessMap=clothRoughness;physical.sheen=.12;physical.sheenRoughness=.85;physical.sheenColor.set(name==='Karina'?'#9b5263':'#8d938e');}
 if(/eye/i.test(label)){physical.roughness=.22;physical.clearcoat=.65;physical.clearcoatRoughness=.15;}
 mat.dispose();return physical;});mesh.material=Array.isArray(mesh.material)?converted:converted[0];});
 model.userData.materialRevision='home-family-surface-20261103';
}

// Rest and action controllers own their poses. Ambient micro-motion runs only
// after the animation mixer and is overwritten by those controllers as needed.
export function restorePresence(actor){
 const mouth=actor.userData.mouthBreathRestore;if(mouth){mouth.bone.quaternion.copy(mouth.quaternion);delete actor.userData.mouthBreathRestore;}
 for(const b of actor.userData.presenceFacial||[])b.bone.position.copy(b.position);
 for(const b of actor.userData.smileBones||[])b.bone.position.copy(b.position);
 for(const b of actor.userData.presenceBody||[])b.bone.quaternion.copy(b.quaternion);
 for(const b of actor.userData.presenceEyes||[])b.bone.quaternion.copy(b.quaternion);
 actor.userData.presenceBody=[];
}
export function animatePresence(actor,dt,time,amount){
 const u=actor.userData;if(u.isZombie||!u.model)return;
 u.presenceBones ||= {neck:u.model.getObjectByName('Bip01_Neck'),spine:u.model.getObjectByName('Bip01_Spine2')};
 applyFacialPresence(actor,time);
 const offset={Michael:.3,Karina:1.7,Simon:3.1,Christina:4.6,Sunderland:2.83}[u.name]||0;
 if(u.familyActivityState||amount<.02)return;
 const breath=Math.sin(time*1.55+offset)*.004*amount,n=u.presenceBones.neck,s=u.presenceBones.spine;
 u.presenceBody=[];
 if(s){u.presenceBody.push({bone:s,quaternion:s.quaternion.clone()});s.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),breath));}
 if(n){u.presenceBody.push({bone:n,quaternion:n.quaternion.clone()});n.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),Math.sin(time*.38+offset)*.018*amount));}
}

// Activity pose solvers restore the full rig; apply expression after them.
export function applyFacialPresence(actor,time){
 const u=actor.userData;if(u.isZombie||!u.model)return;
 if(!u.presenceFacial){u.presenceFacial=[];u.model.traverse(b=>{if(b.isBone&&/EyeBlinkTop|EyeBlinkBottom/.test(b.name))u.presenceFacial.push({bone:b,position:b.position.clone(),top:/Top/.test(b.name)});});}
 const offset={Michael:.3,Karina:1.7,Simon:3.1,Christina:4.6,Sunderland:2.83}[u.name]||0;
 const preview=!!u.customFaceAxes,head=u.model.getObjectByName('Bip01_Head');
 if(!head)return;
 if(!u.presenceFaceAxes){const inverse=head.getWorldQuaternion(new THREE.Quaternion()).invert(),frame=actor.getWorldQuaternion(new THREE.Quaternion());u.presenceFaceAxes={up:new THREE.Vector3(0,1,0).applyQuaternion(frame).applyQuaternion(inverse),side:new THREE.Vector3(1,0,0).applyQuaternion(frame).applyQuaternion(inverse)};}
 const axes=u.customFaceAxes??u.presenceFaceAxes;
 const headRotation=head?.getWorldQuaternion(new THREE.Quaternion());
 const faceUp=axes.up.clone().applyQuaternion(headRotation);
 const faceSide=axes.side.clone().applyQuaternion(headRotation);
 u.presenceEyes??=['LEye','REye'].map(label=>{const bone=u.model.getObjectByName('Bip01_'+label);return bone?{bone,quaternion:bone.quaternion.clone()}:null;}).filter(Boolean);
 // Small, conjugate gaze shifts; the two eyes always track together.
 const gazeYaw=.012*Math.sin(Math.floor((time+offset)*.7)*2.399+offset),gazePitch=.006*Math.sin(time*.63+offset);
 const gaze=new THREE.Quaternion().setFromAxisAngle(faceUp,gazeYaw).multiply(new THREE.Quaternion().setFromAxisAngle(faceSide,gazePitch));
 for(const eye of u.presenceEyes){eye.bone.quaternion.copy(eye.quaternion);const parent=eye.bone.parent.getWorldQuaternion(new THREE.Quaternion());eye.bone.quaternion.premultiply(parent.clone().invert().multiply(gaze).multiply(parent));}
 // Translate eyelid bones in world vertical, then solve in each parent frame.
 // Positions are restored before every mixer tick, so blink never accumulates.
 actor.updateMatrixWorld(true);const cycleIndex=Math.floor((time+offset)/5.3),cycle=(time+offset)%5.3;
 const start=.45+.65*(.5+.5*Math.sin(cycleIndex*2.399+offset)),duration=.19;
 const pulse=(t)=>t>=0&&t<duration?Math.sin(Math.PI*t/duration)**2:0;
 const blink=pulse(cycle-start)+(cycleIndex%4===2?pulse(cycle-start-.29):0);
 for(const f of u.presenceFacial){f.bone.position.copy(f.position);f.bone.updateWorldMatrix(true,false);const point=f.bone.getWorldPosition(new THREE.Vector3());point.addScaledVector(faceUp,(f.top?-.0035:.0014)*blink);f.bone.position.copy(f.bone.parent.worldToLocal(point));}
 if(['Michael','Karina','Sunderland'].includes(u.name)){
  u.smileBones??=['LMouthCorner','RMouthCorner','LCaninus','RCaninus','LCheek','RCheek'].map(label=>{const bone=u.model.getObjectByName('Bip01_'+label);return bone?{bone,label,position:bone.position.clone()}:null;}).filter(Boolean);
  const rotation=actor.getWorldQuaternion(new THREE.Quaternion());
  for(const f of u.smileBones){
   f.bone.position.copy(f.position);f.bone.updateWorldMatrix(true,false);
   const corner=f.label.includes('MouthCorner'),cheek=f.label.includes('Cheek');
   const expression=.35+.18*Math.sin(time*.43+offset)+.08*Math.sin(time*.71+offset*2);
   const lift=(corner?.0014:cheek?.0006:.0002)*expression;
   const outward=(f.label.startsWith('L')?1:-1)*(corner?.00025:cheek?.0001:0)*expression;
   const displacement=faceUp.clone().multiplyScalar(lift).addScaledVector(faceSide,outward);
   const point=f.bone.getWorldPosition(new THREE.Vector3()).add(displacement);
   f.bone.position.copy(f.bone.parent.worldToLocal(point));
  }
 }
 actor.updateMatrixWorld(true);
}

// Apply after head attachment: cloned donor materials lose shader callbacks.
export function tuneCloseupFace(actor){
 if(!['Michael','Karina','Sunderland'].includes(actor?.userData.name))return actor;
 actor.traverse(mesh=>{if(!mesh.isSkinnedMesh)return;
  for(const mat of Array.isArray(mesh.material)?mesh.material:[mesh.material]){
   if(!mat||!/head/i.test(mat.name)||/hair|opacity/i.test(mat.name)||mat._closeupFaceHook===mat.onBeforeCompile)continue;
   mat.roughness=.72;mat.metalness=0;mat.normalScale?.set(.26,.26);mat.envMapIntensity=.42;
   if(mat.isMeshPhysicalMaterial){mat.clearcoat=.012;mat.clearcoatRoughness=.68;mat.sheen=0;}
   const previous=mat.onBeforeCompile,cache=mat.customProgramCacheKey();
   mat.onBeforeCompile=(shader,renderer)=>{
    previous.call(mat,shader,renderer);
    if(shader.vertexShader.includes('varying vec3 closeupFaceBind;'))return;
    shader.vertexShader='varying vec3 closeupFaceBind;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncloseupFaceBind=position;');
    shader.fragmentShader='varying vec3 closeupFaceBind;\n'+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
     // Restrained microvariation breaks a uniform wax highlight, without changing identity.
     float faceGrain=sin(closeupFaceBind.x*1841.0)*sin(closeupFaceBind.y*1733.0)*sin(closeupFaceBind.z*1669.0);
     roughnessFactor=clamp(roughnessFactor+faceGrain*0.018,0.45,0.88);
    `);
   };
   mat._closeupFaceHook=mat.onBeforeCompile;mat.customProgramCacheKey=()=>cache+'-closeup-face-2';mat.userData.closeupFaceRevision=2;mat.needsUpdate=true;
  }
 });return actor;
}
