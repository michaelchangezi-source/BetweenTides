import {footSurfaceHeights} from './foot-contact.js';
import * as THREE from './vendor/three.module.js';
import {rigBone,worldPosition,poseArm,poseLeg,turnJointWorld,relaxHand} from './couple-pose-helper.js';
import {applyLongSit} from './long-sit.js';
import {applyTorsoLean,motionPhase,applySupportedLowering} from './independent-pose-controls.js';
const sides=['L','R'],kneelFootFits=new WeakMap();
const frame=actor=>{const q=actor.getWorldQuaternion(new THREE.Quaternion());return {forward:new THREE.Vector3(0,0,1).applyQuaternion(q),right:new THREE.Vector3(1,0,0).applyQuaternion(q)};};
function moveWorld(actor,delta){const p=worldPosition(actor).add(delta);actor.position.copy(actor.parent?actor.parent.worldToLocal(p):p);actor.updateMatrixWorld(true);}
// Floor variants use the same joint solver as the bed variants, but the floor
// is the support plane. No scaling or bone translation is used to fake a pose.
export function applyFloorRest(actor,style){
 const floor=actor.parent.localToWorld(new THREE.Vector3()).y;
 if(style==='longSit'){applyLongSit(actor);return true;}
 if(style==='lotus'){applyLotusSit(actor);return true;}
 if(!['seated','lying','kneeling','kneelSit'].includes(style))return false;
 const {forward,right}=frame(actor);
 if(style==='seated'||style==='lying'){
  applyLongSit(actor);
  if(style==='lying'){
   const hip=worldPosition(rigBone(actor,'Pelvis'));
   turnJointWorld(actor,new THREE.Quaternion().setFromAxisAngle(right,-Math.PI*.46));
   moveWorld(actor,hip.sub(worldPosition(rigBone(actor,'Pelvis'))));
  }
  for(const side of sides){
   const hip=worldPosition(rigBone(actor,side+' Thigh'));
   const sign=side==='L'?1:-1;
   const target=hip.clone().addScaledVector(forward,style==='lying'?.54:.60).addScaledVector(right,sign*.07);target.y=floor+.085;
   const pole=hip.clone().addScaledVector(forward,.2).addScaledVector(right,sign*.06);pole.y=floor+(style==='seated'?.35:.5);
   poseLeg(actor,side,target,1,pole,{minReach:.3,maxReach:.97,shoulder:2.8,elbow:2.8});
  }
 }else{
  const upright=style==='kneelSit';
  turnJointWorld(actor,new THREE.Quaternion().setFromAxisAngle(right,upright?.10:1.10));
  applySupportedKneel(actor,{surfaceY:floor,upright});
 }
 actor.updateMatrixWorld(true);return true;
}
export function applySelfHands(actor,mode,time){
 if(!['wash','scrub'].includes(mode))return;
 const {right,forward}=frame(actor),chest=worldPosition(rigBone(actor,'Spine2'));
 if(mode==='wash'){
  const head=worldPosition(rigBone(actor,'Head'));
  for(const side of sides){const sign=side==='L'?1:-1;
   const target=head.clone().addScaledVector(right,sign*(.10+.008*Math.sin(time*3)));target.y+=.065;
   const pole=chest.clone().addScaledVector(right,sign*.30).addScaledVector(forward,.18);pole.y+=.1;
   poseArm(actor,side,target,1,pole,{maxReach:.96,shoulder:2.8,elbow:2.8});
  }
 }else{
  const wrist=chest.clone().addScaledVector(forward,.30);wrist.y-=.16;
  poseArm(actor,'L',wrist,1,chest.clone().addScaledVector(right,.30).add(new THREE.Vector3(0,-.3,0)),{maxReach:.90,shoulder:2.6,elbow:2.6});
  const target=worldPosition(rigBone(actor,'L Forearm')).lerp(worldPosition(rigBone(actor,'L Hand')),.55+.18*Math.sin(time*4));target.y+=.055;
  poseArm(actor,'R',target,1,chest.clone().addScaledVector(right,-.30).add(new THREE.Vector3(0,-.2,0)),{maxReach:.94,shoulder:2.6,elbow:2.6});
 }
}
// Two stationary feet and two stationary palms support a modest hip hinge.
// `point` and `normal` describe the real wall in world space (normal faces room).
export function beginWallSupport(actor,point,normal,settings,time){
 const {forward,right}=frame(actor);
 const feet=sides.map(side=>({side,p:worldPosition(rigBone(actor,side+' Foot')),q:rigBone(actor,side+' Foot').getWorldQuaternion(new THREE.Quaternion())}));
 const forwardMotion=settings.motion?.startsWith('forward'),vertical=['vertical','verticalFast','deep','ultra'].includes(settings.motion);
 const amplitude=forwardMotion?(settings.forwardAmplitude??1):(settings.verticalAmplitude??1);
 const speed=forwardMotion?(settings.forwardSpeed??1):(settings.speed??1);
 const wave=Math.sin(motionPhase(time,actor.userData.name,settings.motion?.endsWith('Fast'),speed));
 const bend=THREE.MathUtils.clamp(25+(forwardMotion?4*amplitude*wave:0),12,42);
 moveWorld(actor,forward.clone().negate().multiplyScalar(.08+(forwardMotion?.015*amplitude*wave:0)).add(new THREE.Vector3(0,-.055-(vertical?.018*amplitude*(1-wave):0),0)).addScaledVector(right,settings.motion==='lateral'?.025*Math.max(0,Math.min(2,(settings.joints?.lateralAmount??100)/100))*Math.sin(time*3.5*(settings.lateralSpeed??1)):0));
 applyTorsoLean(actor,bend,0,0);
 for(const foot of feet){const hip=worldPosition(rigBone(actor,foot.side+' Thigh')),pole=hip.clone().addScaledVector(forward,.5);pole.y-=.25;poseLeg(actor,foot.side,foot.p,1,pole,{maxReach:.995,minReach:.5,shoulder:2.8,elbow:2.8});const bone=rigBone(actor,foot.side+' Foot');bone.quaternion.copy(bone.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(foot.q));}
 const targets=sides.map(side=>{const sign=side==='L'?1:-1;const target=worldPosition(rigBone(actor,'Spine2')).addScaledVector(right,sign*.21);target.addScaledVector(normal,-target.clone().sub(point).dot(normal)+.026);target.y=point.y+1.24;return {side,target};});
 return {normal:normal.clone(),right,targets,feet,origin:worldPosition(actor)};
}
export function finishWallSupport(actor,support){
 if(!support)return;
 // User placement stays authoritative. Palms slide along the wall with a
 // lateral move; reach/facing limits release contact when moving away.
 const displacement=worldPosition(actor).sub(support.origin);
 displacement.addScaledVector(support.normal,-displacement.dot(support.normal));
 const facing=-frame(actor).forward.dot(support.normal);
 const facingWeight=THREE.MathUtils.smoothstep(facing,.25,.65);
 for(const {side,target:originalTarget} of support.targets){
  const target=originalTarget.clone().add(displacement);
  const sign=side==='L'?1:-1,shoulder=worldPosition(rigBone(actor,side+' UpperArm'));
  const pole=shoulder.clone().addScaledVector(support.right,sign*.18).addScaledVector(support.normal,.12);pole.y-=.22;
  const elbow=worldPosition(rigBone(actor,side+' Forearm')),wrist=worldPosition(rigBone(actor,side+' Hand'));
  const reach=shoulder.distanceTo(elbow)+elbow.distanceTo(wrist);
  const weight=facingWeight*(1-THREE.MathUtils.smoothstep(shoulder.distanceTo(target),reach*.98,reach*1.15));
  if(weight<.001)continue;
  poseArm(actor,side,target,weight,pole,{minReach:.25,maxReach:.985,shoulder:3,elbow:3,hinge:true});
  relaxHand(actor,side,{curl:0});
  const hand=rigBone(actor,side+' Hand'),origin=worldPosition(hand),finger=rigBone(actor,side+' Finger2');
  const along=worldPosition(finger).sub(origin).normalize(),up=new THREE.Vector3(0,1,0);
  turnJointWorld(hand,new THREE.Quaternion().slerp(new THREE.Quaternion().setFromUnitVectors(along,up),weight));
  const width=worldPosition(rigBone(actor,side+' Finger1')).sub(worldPosition(rigBone(actor,side+' Finger4')));width.y=0;width.normalize();
  // Index-to-little-finger direction differs on the two hands. With
  // fingers up, this makes the anatomical palm normal point into the wall.
  const desired=up.clone().cross(support.normal).normalize().multiplyScalar(sign);
  const angle=Math.atan2(up.dot(width.clone().cross(desired)),width.dot(desired));turnJointWorld(hand,new THREE.Quaternion().setFromAxisAngle(up,angle*weight));
 }
 actor.updateMatrixWorld(true);
}

export function applySupportedKneeMotion(actor,settings,time){
 delete actor.userData.kneePresetSupportHeight;
 const stance=settings?.stance??'stand',cycling=['longSit','seated','lying'].includes(stance)&&['deep','ultra'].includes(settings?.motion),preset=settings?.knees??'none';
 if(!cycling&&preset==='none')return;
 const footBefore=Math.max(actor.parent?.getWorldPosition(new THREE.Vector3()).y??0,Math.min(...Object.values(footSurfaceHeights(actor))));actor.userData.kneePresetSupportHeight=footBefore;const preserveSupport=()=>{const after=Math.min(...Object.values(footSurfaceHeights(actor)));if(Number.isFinite(footBefore)&&Number.isFinite(after)&&after<footBefore-.0001)moveWorld(actor,new THREE.Vector3(0,footBefore-after,0));};
 const amplitude=THREE.MathUtils.clamp(settings.verticalAmplitude??1,0,2);if(cycling&&!amplitude&&preset==='none')return;
 const wave=(1-Math.cos(motionPhase(time,actor.userData.name,false,settings.speed??1)))/2;
 const amount=cycling&&amplitude?(settings.motion==='ultra'?.42:.26)*amplitude*wave:({light:.15,deep:.37,ultra:.52}[preset]??0);
 // Weight-bearing poses bend by lowering the hips over the existing feet.
 // Pulling the ankles toward a standing hip cannot shorten a vertical leg.
 if(stance==='stand'||stance==='wallSupport'||stance.startsWith('crouch')){
  applySupportedLowering(actor,{stance:'stand',motion:'still',baseLowering:({light:.07,deep:.18,ultra:.30}[preset]??0)},time);preserveSupport();return;
 }
 const {forward}=frame(actor);
 for(const side of sides){const ankle=rigBone(actor,side+' Foot'),hip=worldPosition(rigBone(actor,side+' Thigh')),target=worldPosition(ankle),q=ankle.getWorldQuaternion(new THREE.Quaternion());const y=target.y;target.lerp(hip,Math.min(.7,amount));target.y=y;const pole=hip.clone().addScaledVector(forward,.25);pole.y+=.4;poseLeg(actor,side,target,1,pole,{minReach:.25,maxReach:.995,shoulder:2.7,elbow:2.7});ankle.quaternion.copy(ankle.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(q));}
 actor.updateMatrixWorld(true);preserveSupport();
}

export function applyLotusSit(actor){
 const armRest=sides.flatMap(side=>['UpperArm','Forearm','Hand'].map(label=>{const bone=rigBone(actor,side+' '+label);return [bone,bone.quaternion.clone()];}));
 const {forward,right}=frame(actor),rest=sides.map(side=>['Thigh','Calf','Foot'].map(label=>rigBone(actor,side+' '+label).quaternion.clone()));
 applyLongSit(actor);
 for(const [bone,q] of armRest)bone.quaternion.copy(q);
 for(const [i,side] of sides.entries())for(const [j,label] of ['Thigh','Calf','Foot'].entries())rigBone(actor,side+' '+label).quaternion.copy(rest[i][j]);
 actor.updateMatrixWorld(true);
 const centre=worldPosition(rigBone(actor,'L Thigh')).add(worldPosition(rigBone(actor,'R Thigh'))).multiplyScalar(.5);
 for(const [i,side] of sides.entries()){
  const sign=side==='L'?1:-1;
  // Hip rotation opens the knee sideways; the lower leg folds back across
  // the lap. The two insteps have separate heights, not coincident ankles.
  const target=centre.clone().addScaledVector(right,-sign*.14).addScaledVector(forward,.19);target.y=centre.y+.09+i*.035;
  const pole=centre.clone().addScaledVector(right,sign*.55).addScaledVector(forward,.23);pole.y=centre.y-.06;
  poseLeg(actor,side,target,1,pole,{minReach:.29,maxReach:.97,shoulder:3,elbow:3,hinge:true});
  const ankle=rigBone(actor,side+' Foot');ankle.quaternion.copy(rest[i][2]);actor.updateMatrixWorld(true);
  const toes=worldPosition(rigBone(actor,side+' Toe0')).sub(worldPosition(ankle)).normalize();
  const desired=right.clone().multiplyScalar(-sign).addScaledVector(forward,.18).normalize();
  // Preserve tibia-to-foot alignment; never rotate an ankle 90 degrees
  // just to make the toes match a screen-space direction.
  turnJointWorld(ankle,new THREE.Quaternion().setFromUnitVectors(toes,desired),.30);
 }
 actor.updateMatrixWorld(true);
}

// Shared by the floor and mattress: choose a real knee/ankle triangle first.
// A pole is a bend direction, not a guaranteed knee position on the surface.
export function applySupportedKneel(actor,{surfaceY,upright,onArm}){
 actor.updateMatrixWorld(true);
 const q=actor.getWorldQuaternion(new THREE.Quaternion()),right=new THREE.Vector3(1,0,0).applyQuaternion(q);right.y=0;right.normalize();
 const forward=right.clone().cross(new THREE.Vector3(0,1,0)).normalize(),legs=[];
 const kneeClearance=.095;
 for(const side of sides){
  const hip=rigBone(actor,side+' Thigh'),knee=rigBone(actor,side+' Calf'),foot=rigBone(actor,side+' Foot'),h=worldPosition(hip),k=worldPosition(knee),a=worldPosition(foot);
  const upper=h.distanceTo(k),lower=k.distanceTo(a),ahead=upper*(upright?.65:.20),drop=Math.sqrt(Math.max(0,upper*upper-ahead*ahead));
  const toe=rigBone(actor,side+' Toe0'),footLength=toe?worldPosition(toe).distanceTo(a):.10;
  legs.push({side,hip,knee,foot,restHip:hip.quaternion.clone(),restKnee:knee.quaternion.clone(),restFoot:foot.quaternion.clone(),upper,lower,ahead,drop,ankleHeight:surfaceY+Math.max(.085,footLength+.03)});
 }
 // Reuse the deterministic neutral support fit across animation frames.
 // Geometry, scale, world orientation and every lower-chain input invalidate it.
 const geometryIds=[];actor.traverse(m=>{if(m.isSkinnedMesh&&m.visible)geometryIds.push(m.geometry.id);});const signature=[upright,...actor.getWorldQuaternion(new THREE.Quaternion()).toArray(),...actor.getWorldScale(new THREE.Vector3()).toArray(),...['Pelvis','Spine','Spine1','Spine2',...sides.flatMap(side=>['Thigh','Calf','Foot','Toe0'].map(label=>side+' '+label))].flatMap(label=>{const b=rigBone(actor,label);return [...b.position.toArray(),...b.quaternion.toArray(),...b.scale.toArray()];})].map(n=>typeof n==='number'?Math.round(n*1e6):n).join('/')+';'+geometryIds.join('/');let fits=kneelFootFits.get(actor);if(!fits){fits=new Map();kneelFootFits.set(actor,fits);}const cached=fits.get(signature);if(cached)legs.forEach((c,i)=>c.ankleHeight=surfaceY+cached[i]);
 const raise=Math.max(...legs.map(c=>surfaceY+kneeClearance+c.drop-worldPosition(c.hip).y));moveWorld(actor,new THREE.Vector3(0,raise,0));
 const results=[];
 const solveLeg=c=>{c.hip.quaternion.copy(c.restHip);c.knee.quaternion.copy(c.restKnee);c.foot.quaternion.copy(c.restFoot);actor.updateMatrixWorld(true);const hip=worldPosition(c.hip),knee=hip.clone().addScaledVector(forward,c.ahead);knee.y-=c.drop;const dy=c.ankleHeight-knee.y,back=Math.sqrt(Math.max(0,c.lower*c.lower-dy*dy)),ankle=knee.clone().addScaledVector(forward,-back);ankle.y=c.ankleHeight;const solved=poseLeg(actor,c.side,ankle,1,knee,{minReach:.28,maxReach:.998,shoulder:Math.PI,elbow:Math.PI,hinge:false});c.foot.quaternion.copy(c.restFoot);actor.updateMatrixWorld(true);const toe=rigBone(actor,c.side+' Toe0'),ray=worldPosition(toe).sub(worldPosition(c.foot)).normalize(),target=ray.clone();target.y=0;if(target.lengthSq()<.0001)target.copy(forward).negate();target.normalize();turnJointWorld(c.foot,new THREE.Quaternion().setFromUnitVectors(ray,target),Math.PI/6);actor.updateMatrixWorld(true);return solved;};
 for(const c of legs){
  results.push(solveLeg(c));
  if(!upright){
   const shoulder=worldPosition(rigBone(actor,c.side+' UpperArm')),palm=shoulder.clone().addScaledVector(forward,.10);palm.y=surfaceY+.065;
   const sign=c.side==='L'?1:-1,pole=shoulder.clone().lerp(palm,.5).addScaledVector(right,sign*.12);
   const arm=poseArm(actor,c.side,palm,1,pole,{minReach:.28,maxReach:.998,shoulder:Math.PI,elbow:Math.PI,hinge:false});onArm?.(arm);
  }
 }
 // Fit the actual skin envelope, not just ankle/toe pivots. A neutral ankle
 // on a folded shin otherwise points the toe skin through the support plane.
 if(!cached)for(let pass=0;pass<3;pass++){const heights=footSurfaceHeights(actor);let changed=false;for(const c of legs){if(!Number.isFinite(heights[c.side]))continue;const delta=surfaceY+.012-heights[c.side];if(Math.abs(delta)<.001)continue;c.ankleHeight=THREE.MathUtils.clamp(c.ankleHeight+delta,surfaceY+.065,surfaceY+.24);results[legs.indexOf(c)]=solveLeg(c);changed=true;}if(!changed)break;}
 if(!cached){const heights=footSurfaceHeights(actor);if(sides.every(side=>Number.isFinite(heights[side])&&heights[side]>=surfaceY-.002&&heights[side]<=surfaceY+.03)){if(fits.size>=16)fits.delete(fits.keys().next().value);fits.set(signature,legs.map(c=>c.ankleHeight-surfaceY));}}
 actor.updateMatrixWorld(true);return results;
}
