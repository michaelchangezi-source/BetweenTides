import * as THREE from './vendor/three.module.js';
import {rigBone,worldPosition,poseLeg,poseArm,samplePelvisSurface,turnJointWorld} from './couple-pose-helper.js';

// Long sitting: upright torso, pelvis supported by the floor, legs extended.
// The caller restores the rig each frame before applying this pose.
export function applyLongSit(actor){
 actor.updateMatrixWorld(true);
 const floor=actor.parent?actor.parent.localToWorld(new THREE.Vector3()).y:0;
 const rotation=actor.getWorldQuaternion(new THREE.Quaternion());
 const forward=new THREE.Vector3(0,0,1).applyQuaternion(rotation),right=new THREE.Vector3(1,0,0).applyQuaternion(rotation);
 const feet=['L','R'].map(side=>({side,bone:rigBone(actor,side+' Foot'),rotation:rigBone(actor,side+' Foot').getWorldQuaternion(new THREE.Quaternion())}));
 const hips=()=>['L','R'].map(side=>worldPosition(rigBone(actor,side+' Thigh')));
 const moveHeight=height=>{const current=hips().reduce((sum,p)=>sum+p.y,0)/2,point=worldPosition(actor);point.y+=height-current;actor.position.copy(actor.parent?actor.parent.worldToLocal(point):point);actor.updateMatrixWorld(true);};
 const solve=()=>{
  const results=[];
  for(const {side,bone,rotation:standingFoot} of feet){
   const hip=worldPosition(rigBone(actor,side+' Thigh')),knee=worldPosition(rigBone(actor,side+' Calf')),ankle=worldPosition(bone);
   const length=hip.distanceTo(knee)+knee.distanceTo(ankle),height=floor+.075;
   const depth=Math.sqrt(Math.max(.01,(length*.995)**2-(height-hip.y)**2));
   const target=hip.clone().addScaledVector(forward,depth);target.y=height;
   results.push(poseLeg(actor,side,target,1,hip.clone().addScaledVector(forward,.4).add(new THREE.Vector3(0,.4,0)),{minReach:.2,maxReach:.999,shoulder:2.5,elbow:2.8}));
   const uprightFoot=new THREE.Quaternion().setFromAxisAngle(right,-Math.PI/2).multiply(standingFoot);
   bone.quaternion.copy(bone.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(uprightFoot));actor.updateMatrixWorld(true);
  }
  return results;
 };
 const shape=actor.getObjectByName('wash-continuous-body')?.geometry.uuid??actor.userData.model.uuid;
 const cached=actor.userData.longSitSupport;
 moveHeight(floor+(cached?.shape===shape?cached.height:.14));
 let legs=solve();
 if(cached?.shape!==shape){
  const surface=samplePelvisSurface(actor);
  if(surface){const height=hips().reduce((sum,p)=>sum+p.y,0)/2;const corrected=height+floor+.008-surface.point.y;moveHeight(corrected);actor.userData.longSitSupport={shape,height:corrected-floor};legs=solve();}
 }
 supportLongSitHands(actor);
 actor.updateMatrixWorld(true);
 return {floor,legs};
}

// Re-solve resting hands after torso flexion. The wrist and finger plane stay
// above the thighs instead of inheriting the torso bend through the arms.
export function supportLongSitHands(actor,values={},mode='idle',kneeRest=false){
 if(mode&&mode!=='idle')return;
 const rotation=actor.getWorldQuaternion(new THREE.Quaternion());
 const right=new THREE.Vector3(1,0,0).applyQuaternion(rotation);
 for(const side of ['L','R']){
  if(Object.entries(values??{}).some(([key,value])=>value&&key.startsWith(side+' ')&&/UpperArm|Forearm|Hand|Clavicle/.test(key)))continue;
  const hip=worldPosition(rigBone(actor,side+' Thigh')),knee=worldPosition(rigBone(actor,side+' Calf'));
  const target=hip.clone().lerp(knee,kneeRest?.65:.48).add(new THREE.Vector3(0,(kneeRest?.20:.13)+.065*THREE.MathUtils.clamp(Math.max(values?.gripAmplitude??0,values?.gripHold??0)/100,0,1),0));
  const sign=hip.clone().sub(worldPosition(rigBone(actor,'Pelvis'))).dot(right)>=0?1:-1;
  const shoulder=worldPosition(rigBone(actor,side+' UpperArm'));
  const pole=shoulder.clone().lerp(target,.55).addScaledVector(right,sign*.12);
  pole.y=kneeRest?pole.y-.05:target.y+.015;
  poseArm(actor,side,target,1,pole,{maxReach:.98,shoulder:2.6,elbow:2.8,hinge:true});
  const hand=rigBone(actor,side+' Hand'),middle=rigBone(actor,side+' Finger2');
  const index=rigBone(actor,side+' Finger1'),pinky=rigBone(actor,side+' Finger4');
  if(!hand||!middle||!index||!pinky)continue;
  {
   const forearm=rigBone(actor,side+' Forearm');
   const along=worldPosition(hand).sub(worldPosition(forearm)).normalize();
   const fingers=worldPosition(middle).sub(worldPosition(hand)).normalize();
   turnJointWorld(hand,new THREE.Quaternion().setFromUnitVectors(fingers,along));
   // Roll mainly through the forearm, keeping the wrist straight.
   const width=worldPosition(index).sub(worldPosition(pinky)).normalize();
   const normal=along.clone().cross(width).multiplyScalar(side==='L'?1:-1).normalize();
   const down=new THREE.Vector3(0,-1,0).addScaledVector(along,along.y).normalize();
   if(down.lengthSq()>.01){const angle=THREE.MathUtils.clamp(Math.atan2(along.dot(normal.clone().cross(down)),normal.dot(down)),-.45,.45);turnJointWorld(forearm,new THREE.Quaternion().setFromAxisAngle(along,angle*.75));turnJointWorld(hand,new THREE.Quaternion().setFromAxisAngle(along,angle*.25));}
  }
 }
 actor.updateMatrixWorld(true);
}
