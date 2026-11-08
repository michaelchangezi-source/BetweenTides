import {washBalance} from './wash-balance.js';
import {pointSegmentDistance,segmentClearance,upperBodyObstacles} from './contact-safety.js';
import * as THREE from './vendor/three.module.js';
import {rigBone,poseArm,poseLeg,turnJointWorld,relaxHand} from './couple-pose-helper.js';
const V=()=>new THREE.Vector3(),smooth=t=>THREE.MathUtils.smoothstep(t,0,1);
export const sharedLogicalTime=t=>t<16?t:t<22?15.999:t-6;
export function sharedTurn(t){return smooth(t-10)*(1-smooth(t-17));}
export function sharedApproach(t){return .34*smooth(t-10)*(1-smooth(t-16.6))+.34*smooth(t-18)*(1-smooth(t-21));}
function surfaceQuery(s,receiver){
 const actor=receiver.actor,body=actor.getObjectByName('wash-continuous-body');body.skeleton.update();
 if(!s.backQuery){
  const neck=actor.worldToLocal(rigBone(actor,'Neck').getWorldPosition(V())),points=[];
  for(let i=0;i<body.geometry.attributes.position.count;i++)points.push(actor.worldToLocal(body.localToWorld(body.getVertexPosition(i,V()))));
  const source=body.geometry.index,indices=[];
  for(let i=0;i<source.count;i+=3){const ids=[source.getX(i),source.getX(i+1),source.getX(i+2)];if(ids.some(id=>{const p=points[id];return p.y>neck.y-.55&&p.y<neck.y+.02&&Math.abs(p.x)<.35&&p.z<.3;}))indices.push(...ids);}
  const geometry=new THREE.BufferGeometry();for(const [name,a] of Object.entries(body.geometry.attributes))geometry.setAttribute(name,a);geometry.setIndex(indices);
  const query=new THREE.SkinnedMesh(geometry,body.material);query.bind(body.skeleton,body.bindMatrix);query.boundingSphere=new THREE.Sphere(V(),10);s.backQuery=query;
 }
 const query=s.backQuery;query.matrixWorld.copy(body.matrixWorld);query.bindMatrixInverse.copy(body.bindMatrixInverse);return {body,query};
}
function contactAt(receiver,surface,origin,direction){
 const actor=receiver.actor;origin=actor.localToWorld(origin);direction.transformDirection(actor.matrixWorld);
 const hit=new THREE.Raycaster(origin,direction,0,1.4).intersectObject(surface.query,false)[0];if(!hit)return null;
 const body=surface.body,a=body.localToWorld(body.getVertexPosition(hit.face.a,V())),b=body.localToWorld(body.getVertexPosition(hit.face.b,V())),c=body.localToWorld(body.getVertexPosition(hit.face.c,V()));
 const normal=b.sub(a).cross(c.sub(a)).normalize();if(normal.dot(direction)>0)normal.negate();return {point:hit.point,normal};
}
export function washHand(actor,side,hit,sponge,effects,weight,obstacles=[]){
 const arm=rigBone(actor,side+' UpperArm'),fore=rigBone(actor,side+' Forearm'),wrist=rigBone(actor,side+' Hand'),finger=rigBone(actor,side+' Finger2');
 const joints=[arm,fore,wrist],rest=joints.map(j=>j.quaternion.clone()),shoulder=arm.getWorldPosition(V()),contact=hit.point,normal=hit.normal,desired=normal.clone().negate();
 const index=rigBone(actor,side+' Finger1'),indexTip=rigBone(actor,side+' Finger11'),basisDirection=finger.getWorldPosition(V()).sub(wrist.getWorldPosition(V())).normalize(),basisWidth=index.getWorldPosition(V()).sub(rigBone(actor,side+' Finger4').getWorldPosition(V()));
 const curlAxis=new THREE.Vector3(0,0,side==='L'?1:-1).applyQuaternion(index.getWorldQuaternion(new THREE.Quaternion())),curlDirection=curlAxis.cross(indexTip.getWorldPosition(V()).sub(index.getWorldPosition(V()))).normalize();
 // This rig bends positive finger Z toward the dorsal side, not the palm.
 const sign=basisDirection.clone().cross(basisWidth).dot(curlDirection)>=0?-1:1;
 let handDirection=contact.clone().sub(shoulder);handDirection.addScaledVector(normal,-handDirection.dot(normal)).normalize();let foreAxis,ik;
 const length=wrist.getWorldPosition(V()).distanceTo(finger.getWorldPosition(V()))*.8;
 const right=new THREE.Vector3(side==='R'?-.22:.22,0,0).transformDirection(actor.matrixWorld);
 // Solve palm direction and elbow together. Sequentially changing the palm
 // target after IK oscillated between opposite directions on the upper back.
 const tangent=handDirection.clone(),across=normal.clone().cross(tangent).normalize();
 let best=null;
 const candidates=[];for(let angle=0;angle<12;angle++)for(const height of [-.32,-.20,-.08])for(const normalOffset of [-.08,.04,.16])candidates.push({angle,height,normalOffset});
 const cached=actor.userData.washArmCandidates?.[side];if(cached)candidates.sort((a,b)=>(a.angle===cached.angle&&a.height===cached.height&&a.normalOffset===cached.normalOffset?-1:0)-(b.angle===cached.angle&&b.height===cached.height&&b.normalOffset===cached.normalOffset?-1:0));
 for(const candidate of candidates){const {angle,height,normalOffset}=candidate;
  const candidateDirection=tangent.clone().multiplyScalar(Math.cos(angle*Math.PI/6)).addScaledVector(across,Math.sin(angle*Math.PI/6));
  const candidateTarget=contact.clone().addScaledVector(normal,sponge?.04:.018).addScaledVector(candidateDirection,-length);

   joints.forEach((j,i)=>j.quaternion.copy(rest[i]));actor.updateMatrixWorld(true);
   const pole=candidateTarget.clone().addScaledVector(right,.12);pole.y+=height;pole.addScaledVector(normal,normalOffset);
   const result=poseArm(actor,side,candidateTarget,1,pole,{maxReach:.96,shoulder:2.8,elbow:2.2,hinge:true});
   const e=fore.getWorldPosition(V()),axis=wrist.getWorldPosition(V()).sub(e).normalize();
   const elevation=Math.max(0,e.y-Math.min(shoulder.y-.12,contact.y+.13));
   const clearance=Math.min(segmentClearance(shoulder.clone().lerp(e,.2),e,obstacles,.04),segmentClearance(e,wrist.getWorldPosition(V()),obstacles));
   const score=Math.max(0,-clearance)*2500+elevation*40+result.targetDistance*100+axis.angleTo(candidateDirection)*30+Math.max(0,axis.angleTo(candidateDirection)-.52)*500;
   if(!best||score<best.score)best={score,clearance,ik:result,q:joints.map(j=>j.quaternion.clone()),direction:candidateDirection,candidate};
   if(cached&&candidate===candidates[0]&&clearance>=0&&result.targetDistance<.025&&axis.angleTo(candidateDirection)<.52)break;
 }
 (actor.userData.washArmCandidates??={})[side]=best.candidate;
 joints.forEach((j,i)=>j.quaternion.copy(best.q[i]));actor.updateMatrixWorld(true);ik=best.ik;handDirection.copy(best.direction);
 foreAxis=wrist.getWorldPosition(V()).sub(fore.getWorldPosition(V())).normalize();
 {
  const from=finger.getWorldPosition(V()).sub(wrist.getWorldPosition(V())).normalize();
  turnJointWorld(wrist,new THREE.Quaternion().setFromUnitVectors(from,handDirection));
  let width=rigBone(actor,side+' Finger1').getWorldPosition(V()).sub(rigBone(actor,side+' Finger4').getWorldPosition(V()));
  let palmNormal=handDirection.clone().cross(width).normalize().multiplyScalar(sign);
  const roll=Math.atan2(handDirection.dot(palmNormal.clone().cross(desired)),palmNormal.dot(desired));
  turnJointWorld(fore,new THREE.Quaternion().setFromAxisAngle(foreAxis,THREE.MathUtils.clamp(roll,-2.8,2.8)),2.8);
  const adjusted=finger.getWorldPosition(V()).sub(wrist.getWorldPosition(V())).normalize();turnJointWorld(wrist,new THREE.Quaternion().setFromUnitVectors(adjusted,handDirection));
  width=rigBone(actor,side+' Finger1').getWorldPosition(V()).sub(rigBone(actor,side+' Finger4').getWorldPosition(V()));palmNormal=handDirection.clone().cross(width).normalize().multiplyScalar(sign);
  const remaining=Math.atan2(handDirection.dot(palmNormal.clone().cross(desired)),palmNormal.dot(desired));turnJointWorld(wrist,new THREE.Quaternion().setFromAxisAngle(handDirection,remaining),.35);

 }
 joints.forEach((j,i)=>j.quaternion.slerpQuaternions(rest[i],j.quaternion.clone(),weight));relaxHand(actor,side,{curl:sponge?-.9:-4.2});actor.updateMatrixWorld(true);
 const wristForward=finger.getWorldPosition(V()).sub(wrist.getWorldPosition(V())).normalize(),foreForward=wrist.getWorldPosition(V()).sub(fore.getWorldPosition(V())).normalize();
 const finalBend=foreForward.angleTo(wristForward),wristLimit=THREE.MathUtils.degToRad(35);
 if(finalBend>wristLimit){const safe=foreForward.clone().applyQuaternion(new THREE.Quaternion().slerpQuaternions(new THREE.Quaternion(),new THREE.Quaternion().setFromUnitVectors(foreForward,wristForward),wristLimit/finalBend));turnJointWorld(wrist,new THREE.Quaternion().setFromUnitVectors(wristForward,safe));actor.updateMatrixWorld(true);}
 const elbow=fore.getWorldPosition(V()),hand=wrist.getWorldPosition(V()),axis=finger.getWorldPosition(V()).sub(hand).normalize(),width=rigBone(actor,side+' Finger1').getWorldPosition(V()).sub(rigBone(actor,side+' Finger4').getWorldPosition(V()));
 const palmNormal=axis.clone().cross(width).normalize().multiplyScalar(sign),palm=hand.clone().lerp(finger.getWorldPosition(V()),.8).addScaledVector(normal,sponge?-.028:-.018);
 if(sponge){sponge.visible=true;sponge.position.copy(effects.worldToLocal(palm));sponge.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),normal).premultiply(effects.getWorldQuaternion(new THREE.Quaternion()).invert());}
 return {side,clearance:best.clearance,palmSign:sign,washer:actor.userData.name,bendDegrees:THREE.MathUtils.radToDeg(axis.angleTo(hand.clone().sub(elbow).normalize())),upperArmDegrees:THREE.MathUtils.radToDeg(elbow.clone().sub(shoulder).angleTo(new THREE.Vector3(0,-1,0))),elbowAboveShoulder:elbow.y-shoulder.y,elbowAboveContact:elbow.y-contact.y,palmDot:palmNormal.dot(desired),contactDistance:palm.distanceTo(contact),targetDistance:ik.targetDistance,weight};
}
function palmSurface(actor,side,target,normal){
 const mesh=actor.getObjectByName('wash-continuous-body');mesh.skeleton.update();
 const wrist=rigBone(actor,side+' Hand').getWorldPosition(V()),finger=rigBone(actor,side+' Finger2').getWorldPosition(V()),axis=finger.clone().sub(wrist).normalize();
 const ids=mesh.geometry.attributes.skinIndex,weights=mesh.geometry.attributes.skinWeight;
 const key='palmCandidates'+side;
 if(!mesh.userData[key]){mesh.userData[key]=[];for(let i=0;i<ids.count;i++){let w=0;for(let j=0;j<4;j++)if(mesh.skeleton.bones[ids.getComponent(i,j)].name.endsWith('_'+side+'_Hand'))w+=weights.getComponent(i,j);if(w>.4)mesh.userData[key].push(i);}}
 let nearest=null,distance=Infinity;const samples=[];
 for(const i of mesh.userData[key]){const p=mesh.localToWorld(mesh.getVertexPosition(i,V())),along=p.clone().sub(wrist).dot(axis);if(along<.018||along>.085)continue;const radial=p.clone().sub(wrist).addScaledVector(axis,-along).length();if(radial<.035&&along>.03&&along<.075)samples.push(p);const d=p.distanceTo(target);if(d<distance){distance=d;nearest=p;}}
 if(samples.length){samples.sort((a,b)=>a.dot(normal)-b.dot(normal));const face=samples.slice(0,Math.max(1,Math.ceil(samples.length*.25)));nearest=face.reduce((sum,p)=>sum.add(p),V()).multiplyScalar(1/face.length);distance=nearest.distanceTo(target);}return nearest?{point:nearest,distance}:null;
}
function handPenetration(actor,side,receiver){
 const body=actor.getObjectByName('wash-continuous-body');body.skeleton.update();const ids=body.geometry.attributes.skinIndex,weights=body.geometry.attributes.skinWeight,key='contactHand'+side;
 if(!body.userData[key]){body.userData[key]=[];for(let i=0;i<ids.count;i++){let w=0;for(let j=0;j<4;j++)if(new RegExp('_'+side+'_(Hand|Finger)').test(body.skeleton.bones[ids.getComponent(i,j)].name))w+=weights.getComponent(i,j);if(w>.5)body.userData[key].push(i);}}
 const elbow=rigBone(receiver,'L Forearm').getWorldPosition(V()),wrist=rigBone(receiver,'L Hand').getWorldPosition(V()),knuckle=rigBone(receiver,'L Finger2').getWorldPosition(V());let penetration=0;
 for(const i of body.userData[key]){const p=body.localToWorld(body.getVertexPosition(i,V()));penetration=Math.max(penetration,.027-pointSegmentDistance(p,elbow,wrist),.028-pointSegmentDistance(p,wrist,knuckle));}
 return penetration;
}
export function updateSharedBodyWash(s){
 const t=s.time,washer=[s,s.partner].find(p=>p.actor.userData.name==='Michael'),receiver=[s,s.partner].find(p=>p.actor.userData.name!=='Michael');
 s.washingNames=[washer.actor.userData.name,receiver.actor.userData.name];s.sponge.visible=false;if(s.spongeLeft)s.spongeLeft.visible=false;
 s.washRegion=t<11?'轉身準備':t<12.5?'肩背':t<14?'上背':t<17?'後方雙手腰側':t<18?'轉身準備':'面對面雙手腰側';
 if(t<11||t>=17&&t<18)return;
 if(t<14){
  const a=receiver.actor,wrist=rigBone(a,'L Hand').getWorldPosition(V()),elbow=rigBone(a,'L Forearm').getWorldPosition(V());
  const out=new THREE.Vector3(1,0,0).applyQuaternion(a.quaternion);
  const toward=new THREE.Vector3(0,0,-1).applyQuaternion(a.quaternion);poseArm(a,'L',wrist.clone().addScaledVector(out,.10).addScaledVector(toward,.08).add(new THREE.Vector3(0,.38,0)),smooth((t-11)/.4),elbow.clone().addScaledVector(out,.10),{maxReach:.96,shoulder:1.1,elbow:1.8});
 }
 const surface=surfaceQuery(s,receiver),neck=receiver.actor.worldToLocal(rigBone(receiver.actor,'Neck').getWorldPosition(V()));
 const dual=t>=14,front=t>=18,weight=dual?(front?smooth((t-18)/.5)*(1-smooth((t-21.4)/.6)):smooth((t-14)/.5)*(1-smooth((t-16.4)/.6))):smooth((t-11)/.4);
 // Capture both soles before moving the root, then solve knees to the same
 // foot positions. This avoids sliding feet during the continuous wash loop.
 s.balance=null;
 if(!dual){
  const actor=washer.actor,elapsed=s.choice?.state.elapsed??Math.max(0,t-11),balance=washBalance(elapsed,weight);
  const feet=['L','R'].map(side=>({side,point:rigBone(actor,side+' Foot').getWorldPosition(V()),q:rigBone(actor,side+' Foot').getWorldQuaternion(new THREE.Quaternion()),knee:rigBone(actor,side+' Calf').getWorldPosition(V())}));
  const lateral=new THREE.Vector3(1,0,0).applyQuaternion(actor.quaternion),forward=new THREE.Vector3(0,0,1).applyQuaternion(actor.quaternion);
  actor.position.addScaledVector(lateral,balance.lateral);actor.position.y-=balance.lower;actor.updateMatrixWorld(true);
  let footError=0;
  for(const foot of feet){
   poseLeg(actor,foot.side,foot.point,1,foot.knee.clone().addScaledVector(forward,.12),{minReach:.5,maxReach:1,shoulder:.25,elbow:.35});
   const bone=rigBone(actor,foot.side+' Foot');bone.quaternion.copy(bone.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(foot.q));actor.updateMatrixWorld(true);
   footError=Math.max(footError,bone.getWorldPosition(V()).distanceTo(foot.point));
  }
  s.balance={...balance,footError};
 }
 const poses=[];
 for(const side of dual?['R','L']:['R']){
  let origin,direction;
  if(dual){const contactSide=(side==='R'?-1:1)*(front?-1:1),stroke=.018*Math.sin((t-(front?18:14))*Math.PI*1.5);origin=new THREE.Vector3(contactSide*.6,neck.y-.33,stroke);direction=new THREE.Vector3(-contactSide,0,0);}
  else{const drop=THREE.MathUtils.lerp(.17,.26,smooth((t-12.5)/.5));origin=new THREE.Vector3(-.055,neck.y-drop+.014*Math.sin(t*4),-.65);direction=new THREE.Vector3(0,0,1);}
  const hit=contactAt(receiver,surface,origin,direction);if(!hit){poses.push({side,surfaceHit:false});continue;}
  const sponge=side==='R'?s.sponge:s.spongeLeft;poses.push({...washHand(washer.actor,side,hit,sponge,s.effects,weight,[...upperBodyObstacles(receiver.actor),...upperBodyObstacles(washer.actor,{torso:false})]),surfaceHit:true});
 }
  if(!dual){
  const actor=receiver.actor,elbow=rigBone(actor,'L Forearm').getWorldPosition(V()),wrist=rigBone(actor,'L Hand').getWorldPosition(V());
  const centre=elbow.clone().lerp(wrist,.82),normal=new THREE.Vector3(1,0,.35).applyQuaternion(actor.quaternion).normalize();
  const body=actor.getObjectByName('wash-continuous-body');body.skeleton.update();body.boundingSphere=new THREE.Sphere(V(),10);
  if(!s.supportQuery){
   const ids=body.geometry.attributes.skinIndex,weights=body.geometry.attributes.skinWeight,selected=[];
   const eligible=i=>{let w=0;for(let j=0;j<4;j++)if(/_L_(Forearm|Hand)/.test(body.skeleton.bones[ids.getComponent(i,j)].name))w+=weights.getComponent(i,j);return w>.3;};
   const index=body.geometry.index;for(let i=0;i<index.count;i+=3){const triangle=[index.getX(i),index.getX(i+1),index.getX(i+2)];if(triangle.some(eligible))selected.push(...triangle);}
   const geometry=new THREE.BufferGeometry();for(const [name,attribute] of Object.entries(body.geometry.attributes))geometry.setAttribute(name,attribute);geometry.setIndex(selected);
   s.supportQuery=new THREE.SkinnedMesh(geometry,body.material);s.supportQuery.name='left-forearm-contact-surface';s.supportQuery.bind(body.skeleton,body.bindMatrix);s.supportQuery.boundingSphere=new THREE.Sphere(V(),10);
  }
  s.supportQuery.matrixWorld.copy(body.matrixWorld);s.supportQuery.bindMatrixInverse.copy(body.bindMatrixInverse);
  const hit=new THREE.Raycaster(centre.clone().addScaledVector(normal,.18),normal.clone().negate(),0,.30).intersectObject(s.supportQuery,false).find(h=>h.point.distanceTo(centre)<.065);
  if(hit){
   const contact={point:hit.point,normal};
   const obstacles=[...upperBodyObstacles(actor),...upperBodyObstacles(washer.actor,{torso:false})];
   const joints=['L UpperArm','L Forearm'].map(label=>rigBone(washer.actor,label));rigBone(washer.actor,'L Hand').traverse(j=>{if(j.isBone)joints.push(j);});const saved=joints.map(j=>j.quaternion.clone());
   let support=washHand(washer.actor,'L',contact,null,s.effects,weight,obstacles),surface=palmSurface(washer.actor,'L',hit.point,normal);
   // Correct against visible palm vertices, not the offset skeletal landmark.
   if(weight>.99&&surface&&surface.distance>.008){
    const corrected={point:contact.point.clone().add(contact.point.clone().sub(surface.point).clampLength(0,.035)),normal};
    joints.forEach((joint,i)=>joint.quaternion.copy(saved[i]));washer.actor.updateMatrixWorld(true);
    support=washHand(washer.actor,'L',corrected,null,s.effects,weight,obstacles);surface=palmSurface(washer.actor,'L',hit.point,normal);
   }
   let penetration=handPenetration(washer.actor,'L',actor),clearanceShift=0;
   for(let attempt=0;attempt<3&&penetration>.002;attempt++){
    clearanceShift+=penetration+.003;
    joints.forEach((joint,i)=>joint.quaternion.copy(saved[i]));washer.actor.updateMatrixWorld(true);
    support=washHand(washer.actor,'L',{point:contact.point.clone().addScaledVector(normal,clearanceShift),normal},null,s.effects,weight,obstacles);
    penetration=handPenetration(washer.actor,'L',actor);surface=palmSurface(washer.actor,'L',hit.point,normal);
   }
   support.handPenetration=penetration;support.visiblePalmDistance=surface?.distance??null;
   if(penetration>.002||!surface||surface.distance>.015){
    joints.forEach((joint,i)=>joint.quaternion.copy(saved[i]));
    washer.actor.updateMatrixWorld(true);
    poses.push({...support,role:'support-left-forearm',surfaceHit:false,contactReleased:true});
   }else{

   poses.push({...support,role:'support-left-forearm',surfaceHit:true,surfaceObject:hit.object.name,forearmSurfaceDistance:hit.point.distanceTo(centre)});
   }
  }else poses.push({side:'L',role:'support-left-forearm',surfaceHit:false});
 }
 s.handPoses=poses;s.handPose=poses[0];s.surfaceHit=poses.every(p=>p.surfaceHit);s.contactDistance=poses[0]?.contactDistance;
}


