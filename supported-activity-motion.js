import {footSurfaceHeights} from './foot-contact.js';
import {captureUpperBody,stabilizeUpperBody,swayWaist} from './hip-dominant-motion.js';
import {constrainHips} from './hip-joint-limits.js';
import {showPoseLimits} from './pose-limit-feedback.js';
import {captureActivitySupport,applyActivityJointLinkage} from './activity-joint-linkage.js';
import * as THREE from './vendor/three.module.js';
import {longSitPoseOffsets,motionPhase,MOVEMENT_RANGE,applyLocalMotion,applyPoseSliders,normalizePoseOffsets,applyTorsoLean} from './independent-pose-controls.js';
import {facePartner,rigBone,worldPosition,turnJointWorld,poseLeg} from './couple-pose-helper.js';
export const SUPPORTED_STANCES=Object.freeze(['longSit','lotus','seated','lying','kneeling','kneelSit']);
export const supportedStance=stance=>SUPPORTED_STANCES.includes(stance);
const groundForward=actor=>{const right=new THREE.Vector3(1,0,0).applyQuaternion(actor.getWorldQuaternion(new THREE.Quaternion()));right.y=0;if(right.lengthSq()<1e-8)right.set(1,0,0);return right.normalize().cross(new THREE.Vector3(0,1,0)).normalize();};
const axialMotion=settings=>/^(forward|vertical)(Fast)?$/.test(settings?.motion);
const wholeTranslation=settings=>(settings?.region??'whole')==='whole'&&axialMotion(settings);
// Build the support pose without consuming the selected directional motion.
// It is applied exactly once, after all support, hand and head solvers.
export const activityBaseSettings=settings=>axialMotion(settings)?{...settings,motion:'still'}:settings;
// Local ranges retain the supported pose. Whole-body translation is applied
// separately after the pose solve, rather than silently becoming torso flexion.
export function supportedMotionOffsets(name,settings={},time){
 if(axialMotion(settings))return {...settings.joints};
 const values=longSitPoseOffsets(name,settings,time);
 if(['lotus','kneeling','kneelSit'].includes(settings.stance)){
  const motion=settings.motion,cycle=motion==='deep'||motion==='ultra',preset={light:2,deep:4,ultra:6}[settings.knees]??0;
  const bend=cycle?(motion==='ultra'?6:4)*(settings.verticalAmplitude??1)*(1-Math.cos(motionPhase(time,name,false,settings.speed)))/2:preset;
  values.Spine2=(values.Spine2??0)+Math.min(12,bend);
 }
 return values;
}
// Apply after the supported pose/IK solve. Moving the actor root preserves
// the relationships between torso, pelvis, limbs and attached geometry.
export function applySupportedWholeMotion(actor,settings={},time){
 if(!wholeTranslation(settings))return;
 const vertical=settings.motion.startsWith('vertical');
 const amplitude=THREE.MathUtils.clamp((vertical?settings.verticalAmplitude:settings.forwardAmplitude)??1,0,2);
 const speed=(vertical?settings.speed:settings.forwardSpeed)??1;
 const phase=motionPhase(time,actor.userData.name,settings.motion.endsWith('Fast'),speed);
 const offset=vertical?new THREE.Vector3(0,MOVEMENT_RANGE.vertical*amplitude*(1-Math.cos(phase))/2,0):groundForward(actor).multiplyScalar(MOVEMENT_RANGE.forward*amplitude*Math.sin(phase));
 const point=actor.getWorldPosition(new THREE.Vector3()).add(offset);
 actor.position.copy(actor.parent?actor.parent.worldToLocal(point):point);
 actor.updateMatrixWorld(true);
}
export function applyActivityRegionMotion(actor,settings={},time){
 if(!axialMotion(settings))return;
 const region=settings.region??'whole';
 if(region==='whole'){applySupportedWholeMotion(actor,settings,time);return;}
 const vertical=settings.motion.startsWith('vertical'),amplitude=THREE.MathUtils.clamp((vertical?settings.verticalAmplitude:settings.forwardAmplitude)??1,0,2);
 const speed=(vertical?settings.speed:settings.forwardSpeed)??1;
 if(!amplitude)return;
 if(['upper','head'].includes(region)){applyLocalMotion(actor,settings.motion,region,time,speed,amplitude);return;}
 const phase=motionPhase(time,actor.userData.name,settings.motion.endsWith('Fast'),speed),wave=amplitude*Math.sin(phase);
 const axis=new THREE.Vector3(1,0,0).applyQuaternion(actor.getWorldQuaternion(new THREE.Quaternion()));
 if(region==='waist'){
  // A waist action articulates the lumbar/thoracic chain. Counter-transforming
  // every child cancelled its visible motion and concentrated the skin fold.
  applyTorsoLean(actor,THREE.MathUtils.radToDeg((vertical?.10:.18)*wave),0,0);
 }else if(region==='lower'||region==='hips'){
  // Keep the feet as support points. The leg mode is a coordinated rise /
  // weight shift, not a rigid leg swing or a foot-only translation.
  const pelvis=rigBone(actor,'Pelvis');if(!pelvis)return;
  const contacts=['L','R'].map(side=>({side,foot:rigBone(actor,side+' Foot'),target:worldPosition(rigBone(actor,side+' Foot')),pole:worldPosition(rigBone(actor,side+' Calf')),knee:rigBone(actor,side+' Calf'),calfRotation:rigBone(actor,side+' Calf').getWorldQuaternion(new THREE.Quaternion()),footRotation:rigBone(actor,side+' Foot').getWorldQuaternion(new THREE.Quaternion()),hip:worldPosition(rigBone(actor,side+' Thigh'))}));
  const cycle=amplitude*(1-Math.cos(phase))/2;
  let shift,kneeRotation;
  const kneeAnchored=['kneeling','kneelSit','lotus'].includes(settings.stance)&&!(settings.stance==='kneelSit'&&region==='hips'&&!vertical);
  if(kneeAnchored){
   // With fixed knees the hip centre travels on an arc, not along a line
   // that the support projection immediately maps back to the starting pose.
   const pivot=contacts[0].pole.clone().add(contacts[1].pole).multiplyScalar(.5),centre=contacts[0].hip.clone().add(contacts[1].hip).multiplyScalar(.5);
   const hinge=contacts[1].pole.clone().sub(contacts[0].pole);if(hinge.lengthSq()<1e-8)hinge.copy(axis);else hinge.normalize();if(hinge.dot(axis)<0)hinge.negate();
   const ray=centre.clone().sub(pivot),tangent=hinge.clone().cross(ray),forward=groundForward(actor);
   const sign=vertical?(Math.sign(tangent.y)||1):(Math.sign(tangent.dot(forward))||1);
   let angle=(region==='hips'?(settings.stance==='kneelSit'&&!vertical?.07:.22):.28)*(vertical?cycle:wave)*sign;
   const safeArc=a=>contacts.every(c=>{const movedHip=c.hip.clone().sub(pivot).applyAxisAngle(hinge,a).add(pivot),incoming=c.pole.clone().sub(movedHip),outgoing=c.target.clone().sub(c.pole);return THREE.MathUtils.radToDeg(incoming.angleTo(outgoing))<=150;});
   if(!safeArc(angle)){let low=0,high=1;for(let i=0;i<10;i++){const middle=(low+high)/2;if(safeArc(angle*middle))low=middle;else high=middle;}angle*=low;}
   kneeRotation=new THREE.Quaternion().setFromAxisAngle(hinge,angle);
   const pelvisRay=worldPosition(pelvis).sub(pivot);shift=pelvisRay.clone().applyQuaternion(kneeRotation).sub(pelvisRay);
  }else if(region==='hips'){
   shift=vertical?new THREE.Vector3(0,(settings.stance==='lying'?.12:settings.stance==='seated'?.065:-.065)*cycle,0):groundForward(actor).multiplyScalar((settings.stance==='kneelSit'?.025:.04)*wave).add(new THREE.Vector3(0,-(settings.stance==='kneelSit'?.004:settings.joints?.jointLinkage!==0?.025:.012)*amplitude*Math.sin(phase)**2,0));
  }else if(vertical){
   const rising=['seated','longSit'].includes(settings.stance);
   if(rising){
    const towardFeet=contacts[0].target.clone().add(contacts[1].target).sub(contacts[0].hip).sub(contacts[1].hip);towardFeet.y=0;
    if(towardFeet.lengthSq()>1e-8)towardFeet.normalize();
    shift=towardFeet.multiplyScalar(.10*cycle).add(new THREE.Vector3(0,.12*cycle,0));
   }else shift=new THREE.Vector3(0,-.10*cycle,0);
  }else shift=groundForward(actor).multiplyScalar(.10*wave).add(new THREE.Vector3(0,-.035*amplitude*Math.sin(phase)**2,0));
  for(const contact of contacts)contact.reach=contact.hip.distanceTo(contact.pole)+contact.pole.distanceTo(contact.target);
  // Bound the shift by actual leg length, retaining the existing knee plane.
  if(!kneeAnchored)for(let pass=0;pass<8;pass++)for(const contact of contacts){const ray=contact.hip.clone().add(shift).sub(contact.target),limit=contact.reach*.9999;if(ray.length()>limit)shift.add(ray.clone().setLength(limit).sub(ray));}
  const target=worldPosition(pelvis).add(shift);pelvis.position.copy(pelvis.parent.worldToLocal(target));actor.updateMatrixWorld(true);
  if(kneeRotation){
   turnJointWorld(pelvis,kneeRotation);
   // The knees lie on the pivot axis; counter-rotate the lower legs so the
   // programmed kneeling gesture also keeps its support in independent mode.
   for(const c of contacts){c.knee.quaternion.copy(c.knee.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(c.calfRotation));actor.updateMatrixWorld(true);c.foot.quaternion.copy(c.foot.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(c.footRotation));actor.updateMatrixWorld(true);}
  }
  if(!kneeAnchored&&settings.joints?.jointLinkage===0)for(const contact of contacts){
   const orientation=contact.foot.getWorldQuaternion(new THREE.Quaternion());
   poseLeg(actor,contact.side,contact.target,1,contact.pole,{minReach:.02,maxReach:.9999,shoulder:Math.PI,elbow:Math.PI,hinge:true});
   contact.foot.quaternion.copy(contact.foot.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(orientation));actor.updateMatrixWorld(true);
  }
  if(region==='lower'&&vertical&&['seated','longSit'].includes(settings.stance))turnJointWorld(rigBone(actor,'Spine1'),new THREE.Quaternion().setFromAxisAngle(axis,.22*cycle));
  // The translation already carries the pelvis and its thigh chain.
  // Do not counter-transform the children: that cancels the visible hip/leg linkage.
 }
 actor.updateMatrixWorld(true);
}
export function trackActivityGaze(actors){
 const heads=actors.map(actor=>worldPosition(rigBone(actor,'Head'))),result={};
 actors.forEach((actor,i)=>{const target=heads[i].clone().set(0,0,0);for(let j=0;j<heads.length;j++)if(i!==j)target.add(heads[j]);target.multiplyScalar(1/Math.max(1,heads.length-1));result[actor.userData.name]=facePartner(actor,target,{headOnly:true});});
 return result;
}

export function faceActivityGroup(actors){
 const points=actors.map(a=>worldPosition(a)),facing=[];
 actors.forEach((actor,i)=>{const target=new THREE.Vector3();for(let j=0;j<points.length;j++)if(j!==i)target.add(points[j]);target.multiplyScalar(1/Math.max(1,points.length-1));const d=target.sub(points[i]);d.y=0;d.normalize();if(actor.parent)d.applyQuaternion(actor.parent.getWorldQuaternion(new THREE.Quaternion()).invert());actor.rotation.y=Math.atan2(d.x,d.z);actor.updateMatrixWorld(true);facing.push(new THREE.Vector3(0,0,1).applyQuaternion(actor.quaternion).dot(d));});return facing;
}

function linkedManualPose(actor,settings,direct,reference){
 if(!reference){applyPoseSliders(actor,direct,{normalized:true});constrainHips(actor);return;}
 const fitSkin=Object.entries(direct).some(([key,value])=>value&&/^(?:[LR] (?:Thigh|Calf|Foot|Toe0)|lowerLean|pelvis|Spine)/.test(key)),surfaceBefore=fitSkin?Math.min(...Object.values(footSurfaceHeights(actor))):Infinity;
 const parents={...direct},children={};
 for(const key of Object.keys(parents))if(/^[LR] (Calf|Foot|Toe0):/.test(key)){children[key]=parents[key];delete parents[key];}
 applyPoseSliders(actor,parents,{normalized:true});
 constrainHips(actor);
 for(const c of reference.legs){
  // Adjust in the knee's hinge plane. Restoring a full world quaternion here
  // counter-twisted the knee when the player rotated or opened the hip.
  const incoming=worldPosition(c.knee).sub(worldPosition(c.hip)).normalize(),outgoing=worldPosition(c.foot).sub(worldPosition(c.knee)).normalize(),hinge=incoming.clone().cross(outgoing);
  if(hinge.lengthSq()<1e-8)hinge.set(1,0,0).applyQuaternion(actor.getWorldQuaternion(new THREE.Quaternion())).addScaledVector(incoming,-hinge.dot(incoming));
  if(hinge.lengthSq()<1e-8)continue;hinge.normalize();
  const desired=c.footPoint.clone().sub(c.kneePoint).normalize();desired.addScaledVector(hinge,-desired.dot(hinge));if(desired.lengthSq()<1e-8)continue;desired.normalize();
  const angle=incoming.angleTo(outgoing),signed=Math.atan2(hinge.dot(incoming.clone().cross(desired)),incoming.dot(desired)),bounded=THREE.MathUtils.clamp(signed,THREE.MathUtils.degToRad(2),THREE.MathUtils.degToRad(150));
  turnJointWorld(c.knee,new THREE.Quaternion().setFromAxisAngle(hinge,bounded-angle));
  // The foot keeps its local ankle articulation and follows the lower leg.
  // The player's explicit knee/ankle/toe controls are then applied last.
 }
 applyPoseSliders(actor,children,{normalized:true});
 const knees=['kneeling','kneelSit','lotus'].includes(settings.stance),points=(c,current)=>{const foot=current?worldPosition(c.foot):c.footPoint,toe=current?worldPosition(c.toe):c.toePoint,heel=foot.clone().addScaledVector(toe.clone().sub(foot),-.5);return [...(knees?[current?worldPosition(c.knee):c.kneePoint]:[]),foot,toe,heel];};
 const before=Math.min(...reference.legs.flatMap(c=>points(c,false)).map(p=>p.y)),after=Math.min(...reference.legs.flatMap(c=>points(c,true)).map(p=>p.y));
 let shift=before-after;if(Number.isFinite(surfaceBefore)){const surfaceAfter=Math.min(...Object.values(footSurfaceHeights(actor)));if(Number.isFinite(surfaceAfter))shift=Math.max(shift,surfaceBefore-surfaceAfter);}
 if(['lotus','seated','lying','longSit'].includes(settings.stance))shift=Math.max(0,shift);
 if(Math.abs(shift)>.00001){const target=worldPosition(actor).add(new THREE.Vector3(0,shift,0));actor.position.copy(actor.parent?actor.parent.worldToLocal(target):target);actor.updateMatrixWorld(true);}
}

// Manual articulation establishes the pose/targets. Automatic motion is then
// solved relative to that pose, never relative to the original preset bones.
export function applyActivityPose(actor,settings={},time){
 actor.userData.poseLimits=[];
 if(['deep','ultra'].includes(settings.motion)&&['kneeling','kneelSit','lotus'].includes(settings.stance))settings={...settings,motion:'vertical',region:'lower',verticalAmplitude:(settings.verticalAmplitude??1)*(settings.motion==='ultra'?1:.7)};
 const joints=normalizePoseOffsets(settings.joints??{}),drivers={},direct={...joints};
 for(const key of ['pelvisForward','pelvisLift','pelvisSide']){if(joints[key])drivers[key]=joints[key];delete direct[key];}
 const canonical={...settings,motion:'still',region:'whole',joints:{jointLinkage:joints.jointLinkage}};
 constrainHips(actor);
 applyActivityJointLinkage(actor,canonical,captureActivitySupport(actor,canonical));
 linkedManualPose(actor,settings,direct,captureActivitySupport(actor,canonical));
 const support=captureActivitySupport(actor,settings);
 if(support&&settings.stance==='kneelSit'&&settings.region==='hips'&&settings.motion?.startsWith('forward'))support.kneeSupport=false;
 applyPoseSliders(actor,drivers,{normalized:true});
 const hipDominant=settings.region==='hips'&&/^forward(Fast)?$/.test(settings.motion);
 const upper=hipDominant?captureUpperBody(actor):null;
 if(axialMotion(settings)&&settings.region==='waist'&&settings.motion.startsWith('forward')){
  const amplitude=THREE.MathUtils.clamp(settings.forwardAmplitude??1,0,2),phase=motionPhase(time,actor.userData.name,settings.motion.endsWith('Fast'),settings.forwardSpeed??1);
  swayWaist(actor,captureUpperBody(actor),.018*amplitude*Math.sin(phase));
 }else if(axialMotion(settings)&&['waist','upper'].includes(settings.region)){
  const vertical=settings.motion.startsWith('vertical'),amplitude=THREE.MathUtils.clamp((vertical?settings.verticalAmplitude:settings.forwardAmplitude)??1,0,2),speed=(vertical?settings.speed:settings.forwardSpeed)??1;
  const wave=amplitude*Math.sin(motionPhase(time,actor.userData.name,settings.motion.endsWith('Fast'),speed)),key=settings.region==='waist'?'Spine':'Spine2';
  const requested=THREE.MathUtils.radToDeg((settings.region==='waist'?(vertical?.10:.18):(vertical?.045:.10))*wave),manual=['Spine','Spine2','backPitch','pelvisPitch'].reduce((n,k)=>n+(joints[k]??0),0);
  const angle=THREE.MathUtils.clamp(manual+requested,-35,65)-manual;
  applyPoseSliders(actor,{[key]:angle},{normalized:true});
 }else applyActivityRegionMotion(actor,settings,time);
 const driven=Object.keys(drivers).length>0,local=axialMotion(settings)&&['hips','lower','waist','upper'].includes(settings.region),legs=driven||local&&['hips','lower'].includes(settings.region),hands=driven||local;
 if(support)applyActivityJointLinkage(actor,settings,{...support,legs:legs?support.legs:[],hands:hands?support.hands:[]});
 if(upper)stabilizeUpperBody(actor,upper);
 // The final joint/linkage pass can change the sole after the knee preset.
 // Keep its original support plane through that pass as well.
 if(settings.knees&&settings.knees!=='none'&&Number.isFinite(actor.userData.kneePresetSupportHeight)){
  const after=Math.min(...Object.values(footSurfaceHeights(actor))),lift=actor.userData.kneePresetSupportHeight-after;
  if(Number.isFinite(lift)&&lift>.0001){const point=worldPosition(actor).add(new THREE.Vector3(0,lift,0));actor.position.copy(actor.parent?actor.parent.worldToLocal(point):point);actor.updateMatrixWorld(true);}
 }
 showPoseLimits(actor);
}
