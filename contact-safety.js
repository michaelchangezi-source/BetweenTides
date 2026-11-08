import * as THREE from './vendor/three.module.js';
import {rigBone,worldPosition,poseArm,turnJointWorld,relaxHand} from './couple-pose-helper.js';
const V=()=>new THREE.Vector3();
export function pointSegmentDistance(p,a,b){const d=b.clone().sub(a),t=THREE.MathUtils.clamp(p.clone().sub(a).dot(d)/Math.max(d.lengthSq(),1e-12),0,1);return p.distanceTo(a.clone().addScaledVector(d,t));}
export function segmentClearance(a,b,obstacles,radius=.035){
 let minimum=Infinity;
 // Sampling is conservative for these short limb segments; reserve 12 mm
 // beyond the obstacle radius to cover the space between samples.
 for(let i=0;i<=16;i++){const p=a.clone().lerp(b,i/16);for(const o of obstacles)minimum=Math.min(minimum,pointSegmentDistance(p,o.a,o.b)-o.radius-radius-.012);}
 return minimum;
}
export function upperBodyObstacles(actor,{torso=true}={}){
 const neck=worldPosition(rigBone(actor,'Neck')),head=worldPosition(rigBone(actor,'Head'));
 const up=head.clone().sub(neck).normalize();
 const obstacles=[{name:'neck',a:neck,b:head,radius:.07},{name:'head',a:head.clone().addScaledVector(up,-.055),b:head.clone().addScaledVector(up,.14),radius:.10}];
 if(torso)obstacles.push({name:'torso',a:worldPosition(rigBone(actor,'Spine1')),b:worldPosition(rigBone(actor,'Spine2')),radius:.115});
 return obstacles;
}
export function supportedShoulderContact(s){
 const actor=s.man,receiver=s.wife,side='L',arm=rigBone(actor,'L UpperArm'),fore=rigBone(actor,'L Forearm'),hand=rigBone(actor,'L Hand'),finger=rigBone(actor,'L Finger2');
 const joints=[arm,fore,hand],rest=joints.map(j=>j.quaternion.clone());
 const shoulder=worldPosition(arm),forward=new THREE.Vector3(0,0,1).applyQuaternion(receiver.quaternion),up=new THREE.Vector3(0,1,0).applyQuaternion(receiver.quaternion),right=new THREE.Vector3(1,0,0).applyQuaternion(receiver.quaternion);
 const obstacles=[...upperBodyObstacles(receiver),...upperBodyObstacles(actor,{torso:false})];
 const far=worldPosition(rigBone(receiver,'L UpperArm'));
 // Use the outside of the shoulder, not the neck centre or an internal bone.
 const palmTarget=far.clone().addScaledVector(forward,.045).addScaledVector(up,.025);
 const fingerDirection=right.clone().addScaledVector(up,-.65).normalize(),length=worldPosition(hand).distanceTo(worldPosition(finger))*.8;
 const target=palmTarget.clone().addScaledVector(fingerDirection,-length).addScaledVector(forward,.025);
 let best=null;
 for(const x of [-.35,-.15,.05])for(const y of [-.12,.04,.20])for(const z of [-.32,-.12,.12,.32]){
  joints.forEach((j,i)=>j.quaternion.copy(rest[i]));actor.updateMatrixWorld(true);
  const pole=shoulder.clone().add(new THREE.Vector3(x,y,z));
  const result=poseArm(actor,side,target,1,pole,{maxReach:.96,minReach:.4,shoulder:1.8,elbow:1.9});
  const elbow=worldPosition(fore),wrist=worldPosition(hand);
  const clearance=Math.min(segmentClearance(shoulder.clone().lerp(elbow,.18),elbow,obstacles,.04),segmentClearance(elbow,wrist,obstacles));
  const bend=worldPosition(finger).sub(wrist).normalize().angleTo(wrist.clone().sub(elbow).normalize());
  const behind=Math.max(0,elbow.clone().sub(worldPosition(rigBone(receiver,'Neck'))).dot(forward)+.04);
  const mattress=Math.max(0,(s.bedContact.surfaceY+.035)-Math.min(elbow.y,wrist.y));
  const score=Math.max(0,-clearance)*3000+Math.max(0,result.flexion-95)*2+behind*12+mattress*2000+result.targetDistance*500+result.shoulderDelta*.8+result.elbowDelta*.4+bend*.2;
  if(!best||score<best.score)best={score,q:joints.map(j=>j.quaternion.clone()),clearance,result};
 }
 joints.forEach((j,i)=>j.quaternion.copy(best.q[i]));actor.updateMatrixWorld(true);
 const axis=worldPosition(finger).sub(worldPosition(hand)).normalize();
 turnJointWorld(hand,new THREE.Quaternion().setFromUnitVectors(axis,fingerDirection));
 const width=worldPosition(rigBone(actor,'L Finger1')).sub(worldPosition(rigBone(actor,'L Finger4'))),normal=fingerDirection.clone().cross(width).normalize(),desired=forward.clone().negate();
 const roll=Math.atan2(fingerDirection.dot(normal.clone().cross(desired)),normal.dot(desired));
 const foreAxis=worldPosition(hand).sub(worldPosition(fore)).normalize();
 turnJointWorld(fore,new THREE.Quaternion().setFromAxisAngle(foreAxis,THREE.MathUtils.clamp(roll,-1.3,1.3)));
 turnJointWorld(hand,new THREE.Quaternion().setFromUnitVectors(worldPosition(finger).sub(worldPosition(hand)).normalize(),fingerDirection));
 const after=fingerDirection.clone().cross(worldPosition(rigBone(actor,'L Finger1')).sub(worldPosition(rigBone(actor,'L Finger4')))).normalize();
 const residual=Math.atan2(fingerDirection.dot(after.clone().cross(desired)),after.dot(desired));turnJointWorld(hand,new THREE.Quaternion().setFromAxisAngle(fingerDirection,residual),.45);
 // Keep the palm within 25 degrees of the forearm after the contact roll.
 // A target-facing palm must never override the anatomical wrist limit.
 const foreDirection=worldPosition(hand).sub(worldPosition(fore)).normalize();
 const palmDirection=worldPosition(finger).sub(worldPosition(hand)).normalize();
 const wristAngle=foreDirection.angleTo(palmDirection),limit=THREE.MathUtils.degToRad(25);
 if(wristAngle>limit){const safe=foreDirection.clone().applyQuaternion(new THREE.Quaternion().slerpQuaternions(new THREE.Quaternion(),new THREE.Quaternion().setFromUnitVectors(foreDirection,palmDirection),limit/wristAngle));turnJointWorld(hand,new THREE.Quaternion().setFromUnitVectors(palmDirection,safe));}
 best.result.wristBendDegrees=THREE.MathUtils.radToDeg(foreDirection.angleTo(worldPosition(finger).sub(worldPosition(hand)).normalize()));
 relaxHand(actor,side,{curl:-.25});
 return {joints:joints.map(j=>j.quaternion.clone()),target,actual:worldPosition(hand),clearance:best.clearance,result:best.result};
}


