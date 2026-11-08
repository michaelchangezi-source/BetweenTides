import * as THREE from './vendor/three.module.js';
import {hipsWithinLimits} from './hip-joint-limits.js';
import {notePoseLimit} from './pose-limit-feedback.js';
import {rigBone,worldPosition,turnJointWorld,poseLeg,poseArm} from './couple-pose-helper.js';

const sides=['L','R'];
const orientation=bone=>bone.getWorldQuaternion(new THREE.Quaternion());
function translatePelvis(actor,offset){
 const pelvis=rigBone(actor,'Pelvis'),target=worldPosition(pelvis).add(offset);
 pelvis.position.copy(pelvis.parent.worldToLocal(target));actor.updateMatrixWorld(true);
}
function setWorldOrientation(bone,q){bone.quaternion.copy(bone.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(q));bone.updateWorldMatrix(false,true);}
export function captureActivitySupport(actor,settings={}){
 if(settings.joints?.jointLinkage===0){delete actor.userData.activityLinkage;return null;}
 actor.updateMatrixWorld(true);
 const kneeSupport=['kneeling','kneelSit','lotus'].includes(settings.stance);
 const legs=sides.map(side=>{
  const hip=rigBone(actor,side+' Thigh'),knee=rigBone(actor,side+' Calf'),foot=rigBone(actor,side+' Foot');
  if(!hip||!knee||!foot)return null;
  const hipPoint=worldPosition(hip),kneePoint=worldPosition(knee),footPoint=worldPosition(foot);
  return {side,hip,knee,foot,toe:rigBone(actor,side+' Toe0'),toePoint:worldPosition(rigBone(actor,side+' Toe0')),kneePoint,footPoint,hipPoint,footRotation:orientation(foot),hipRotation:orientation(hip),calfRotation:orientation(knee),thighLength:hipPoint.distanceTo(kneePoint),calfLength:kneePoint.distanceTo(footPoint)};
 }).filter(Boolean);
 const hands=(settings.stance==='wallSupport'||settings.stance==='kneeling'&&(!settings.hands||settings.hands==='idle'))?sides.map(side=>{
  const shoulder=rigBone(actor,side+' UpperArm'),elbow=rigBone(actor,side+' Forearm'),hand=rigBone(actor,side+' Hand');
  return shoulder&&elbow&&hand?{side,shoulder,elbow,hand,target:worldPosition(hand),rotation:orientation(hand)}:null;
 }).filter(Boolean):[];
 const lowerPose=['Pelvis','Spine','L Thigh','R Thigh','L Calf','R Calf','L Foot','R Foot'].map(label=>{const bone=rigBone(actor,label);return bone?{bone,position:bone.position.clone(),quaternion:bone.quaternion.clone()}:null;}).filter(Boolean);
 return {legs,hands,kneeSupport,lowerPose,origin:worldPosition(actor),pelvis:worldPosition(rigBone(actor,'Pelvis'))};
}
// A pair of thigh-length spheres gives the closest feasible pelvis position
// with both knees stationary. The lower legs keep their support orientation.
function solveKneeSupport(actor,support,rootShift){
 const legs=support.legs;if(legs.length!==2)return;
 let pelvis=worldPosition(rigBone(actor,'Pelvis'));
 const needsProjection=legs.some(c=>Math.abs(worldPosition(c.hip).distanceTo(c.kneePoint.clone().add(rootShift))-c.thighLength)>.00001);
 if(needsProjection){
 const centres=legs.map(c=>c.kneePoint.clone().add(rootShift).sub(worldPosition(c.hip).sub(pelvis)));
 const axis=centres[1].clone().sub(centres[0]),distance=axis.length(),r0=legs[0].thighLength,r1=legs[1].thighLength;
 let target;
 if(distance<.0005&&Math.abs(r0-r1)<.0005){
  // Parallel thighs produce coincident support spheres. Subtracting these
  // nearly identical equations manufactured a tiny circle and erased motion.
  const centre=centres[0].clone().add(centres[1]).multiplyScalar(.5),radial=pelvis.clone().sub(centre);
  if(radial.lengthSq()<1e-8)radial.copy(support.pelvis).add(rootShift).sub(centre);
  target=centre.addScaledVector(radial.normalize(),(r0+r1)/2);
 }else{
  if(distance>r0+r1||distance<Math.abs(r0-r1))return;
  axis.divideScalar(distance);
  const along=(r0*r0-r1*r1+distance*distance)/(2*distance),centre=centres[0].clone().addScaledVector(axis,along),radius=Math.sqrt(Math.max(0,r0*r0-along*along));
  const radial=pelvis.clone().sub(centre);radial.addScaledVector(axis,-radial.dot(axis));
  if(radial.lengthSq()<1e-8){radial.copy(support.pelvis).add(rootShift).sub(centre);radial.addScaledVector(axis,-radial.dot(axis));}
  if(radial.lengthSq()<1e-8)radial.set(0,1,0).addScaledVector(axis,-axis.y);
  target=centre.clone().addScaledVector(radial.normalize(),radius);
 }
 translatePelvis(actor,target.sub(pelvis));
 }
 for(const c of legs){
  const hip=worldPosition(c.hip),from=worldPosition(c.knee).sub(hip),to=c.kneePoint.clone().add(rootShift).sub(hip);
  if(from.lengthSq()>1e-8&&to.lengthSq()>1e-8)turnJointWorld(c.hip,new THREE.Quaternion().setFromUnitVectors(from.normalize(),to.normalize()));
  setWorldOrientation(c.knee,c.calfRotation);setWorldOrientation(c.foot,c.footRotation);
 }
}
function solveFootSupport(actor,settings,support,rootShift){
 const upright=settings.stance==='wallSupport'||settings.stance==='stand'||settings.stance?.startsWith('crouch');
 // Make room by lowering the pelvis before reducing a horizontal weight shift.
 // This keeps a visible rearward hip move instead of stretching straight legs.
 if(upright){
  let lowering=0;
  for(const c of support.legs){const hip=worldPosition(c.hip),target=c.footPoint.clone().add(rootShift),ray=hip.sub(target),reach=(c.thighLength+c.calfLength)*.975,horizontal=ray.x*ray.x+ray.z*ray.z;if(ray.y>0&&horizontal<reach*reach)lowering=Math.max(lowering,ray.y-Math.sqrt(reach*reach-horizontal));}
  if(lowering>0)translatePelvis(actor,new THREE.Vector3(0,-Math.min(.20,lowering),0));
 }
 // Project into the reachable annulus of both chains, with a minimum knee bend.
 for(let pass=0;pass<12;pass++)for(const c of support.legs){
  const target=c.footPoint.clone().add(rootShift),ray=worldPosition(c.hip).sub(target),distance=ray.length(),total=c.thighLength+c.calfLength,min=Math.max(Math.abs(c.thighLength-c.calfLength)+.018,total*.28),max=total*.998;
  const bounded=THREE.MathUtils.clamp(distance,min,max);
  if(distance>1e-8&&Math.abs(bounded-distance)>1e-6)translatePelvis(actor,ray.multiplyScalar(bounded/distance-1));
 }
 for(const c of support.legs){
  const values=settings.joints??{},manualAnkle=!!(values[c.side+' Foot:flex']||values[c.side+' Foot:side']);
  const rotation=manualAnkle?orientation(c.foot):c.footRotation;
  const manualLeg=!!(values[c.side+' Thigh']||values[c.side+' Thigh:side']||values[c.side+' Thigh:twist']||values[c.side+' Calf:flex']||values.lowerLean);
  const pole=manualLeg?worldPosition(c.knee):c.kneePoint.clone().add(rootShift),hip=worldPosition(c.hip),target=c.footPoint.clone().add(rootShift);
  // Start from the supported anatomical frame, not an accumulated IK twist.
  setWorldOrientation(c.hip,c.hipRotation);setWorldOrientation(c.knee,c.calfRotation);
  // Keep the existing knee plane, including the player's direction adjustment.
  const legAxis=target.clone().sub(hip).normalize(),bend=pole.clone().sub(hip);bend.addScaledVector(legAxis,-bend.dot(legAxis));
  if(bend.lengthSq()<1e-6){bend.copy(c.kneePoint).add(rootShift).sub(hip);bend.addScaledVector(legAxis,-bend.dot(legAxis));pole.copy(hip).add(bend);}
  poseLeg(actor,c.side,target,1,pole,{minReach:.28,maxReach:.998,shoulder:Math.PI,elbow:Math.PI,hinge:false});
  setWorldOrientation(c.foot,rotation);
 }
}
export function applyActivityJointLinkage(actor,settings={},support){
 if(!support)return;
 const whole=(settings.region??'whole')==='whole'&&/^(forward|vertical)(Fast)?$/.test(settings.motion);
 // Whole-body automatic motion explicitly includes the feet. Only the manual
 // pelvis edit is constrained in this case; local hip motion keeps its anchors.
 const rootShift=whole?worldPosition(actor).sub(support.origin):new THREE.Vector3();
 const requested=support.lowerPose.map(({bone})=>({position:bone.position.clone(),quaternion:bone.quaternion.clone()}));
 const solveLower=()=>{if(support.kneeSupport)solveKneeSupport(actor,support,rootShift);else solveFootSupport(actor,settings,support,rootShift);};
 const safeKnees=()=>hipsWithinLimits(actor)&&support.legs.every(c=>{const hip=worldPosition(c.hip),knee=worldPosition(c.knee),foot=worldPosition(c.foot),angle=THREE.MathUtils.radToDeg(knee.clone().sub(hip).angleTo(foot.sub(knee)));return Number.isFinite(angle)&&angle<=150;});
 const blendLower=t=>{support.lowerPose.forEach(({bone,position,quaternion},i)=>{bone.position.lerpVectors(position,requested[i].position,t);bone.quaternion.slerpQuaternions(quaternion,requested[i].quaternion,t);});actor.updateMatrixWorld(true);solveLower();};
 let motionFraction=1;solveLower();
 if(!safeKnees()){
  // In a crossed-leg pose a large pelvic turn can over-close a knee even
  // though both support targets are reachable. Limit the requested pose.
  blendLower(0);
  if(safeKnees()){let low=0,high=1;for(let i=0;i<10;i++){const middle=(low+high)/2;blendLower(middle);if(safeKnees())low=middle;else high=middle;}motionFraction=low;blendLower(low);}
  else{support.kneeSupport=false;blendLower(0);motionFraction=0;}
 }
 const released=[];
 if(motionFraction<.995)notePoseLimit(actor,'腿部支撐／可達範圍');
 for(const c of support.hands){
  const target=c.target.clone().add(rootShift),shoulder=worldPosition(c.shoulder),elbow=worldPosition(c.elbow),wrist=worldPosition(c.hand),reach=shoulder.distanceTo(elbow)+elbow.distanceTo(wrist);
  if(shoulder.distanceTo(target)>reach*.998){released.push(c.side);continue;}
  const manualWrist=!!(settings.joints?.[c.side+' Hand:flex']||settings.joints?.[c.side+' Hand:side']),rotation=manualWrist?orientation(c.hand):c.rotation;
  poseArm(actor,c.side,target,1,elbow,{minReach:.28,maxReach:.998,shoulder:Math.PI,elbow:Math.PI,hinge:false});setWorldOrientation(c.hand,rotation);
 }
 actor.updateMatrixWorld(true);
 actor.userData.activityLinkage={enabled:true,motionFraction,support:support.kneeSupport?'knees':'feet',releasedHands:released,legs:support.legs.map(c=>({side:c.side,error:worldPosition(support.kneeSupport?c.knee:c.foot).distanceTo((support.kneeSupport?c.kneePoint:c.footPoint).clone().add(rootShift))})),hands:support.hands.map(c=>({side:c.side,error:worldPosition(c.hand).distanceTo(c.target.clone().add(rootShift))}))};
}
