import {supportMotionSettings} from './activity-playback.js';
import {supportedStance,supportedMotionOffsets,applyActivityPose,activityBaseSettings,trackActivityGaze} from './supported-activity-motion.js';
import {sceneActors,bedOffset,floorSlot} from './family-party.js';
import {applyFloorRest,applySupportedKneel,applySupportedKneeMotion,applySelfHands,beginWallSupport,finishWallSupport} from './activity-support.js';
import {applyLongSit,supportLongSitHands} from './long-sit.js';
import {applyHandGrip,longSitPoseOffsets,hasManualHeadPose,applyHeadNeckMotion,motionPhase,alignReachWrist,applySupportedLowering,REACH_DISTANCE,MOVEMENT_RANGE,isLocalMotion,applyLocalMotion,isWideCrouch} from './independent-pose-controls.js';
import {supportedShoulderContact} from './contact-safety.js';
import {fitRestCover} from './rest-body.js';
import * as THREE from './vendor/three.module.js';
import {facePartner,poseArm,poseLeg,relaxHand,rigBone,samplePelvisSurface,trackMutualGaze,turnJointWorld,worldPosition} from './couple-pose-helper.js';
const smooth=t=>{t=THREE.MathUtils.clamp(t,0,1);return t*t*(3-2*t);};
const delta=(x=0,y=0,z=0)=>new THREE.Quaternion().setFromEuler(new THREE.Euler(x,y,z));
function record(s,actor,label,result){if(result)(s.poseArms??=[]).push({actor:actor.userData.name,label,...result});return result;}
function recordLeg(s,actor,label,result){if(result)(s.poseLegs??=[]).push({actor:actor.userData.name,label,...result});return result;}
function placeOnMattress(s,actor,x,z,pitch){
 const surface=s.bedContact?.surfaceY??.6864,name=actor.userData.name;actor.position.set(x,s.restRootY?.[name]??0,z);actor.quaternion.setFromEuler(new THREE.Euler(pitch,Math.PI,0,'XYZ'));actor.updateMatrixWorld(true);
 if(!s.restRootY?.[name]){const hips=['L','R'].map(side=>worldPosition(rigBone(actor,side+' Thigh'))),centre=hips[0].clone().add(hips[1]).multiplyScalar(.5);actor.position.y+=surface+(actor===s.man?.145:.135)-centre.y;actor.updateMatrixWorld(true);(s.restRootY??={})[name]=actor.position.y;}
}
function mattressCentre(s){
 const bounds=s.bedContact?.bounds;
 return bounds?{x:(bounds.min[0]+bounds.max[0])*.5,z:(bounds.min[2]+bounds.max[2])*.5}:{x:1.95,z:3.96};
}
function lockPelvisContact(s,actor){const name=actor.userData.name;if(s.restContactLocked?.[name])return;const sample=samplePelvisSurface(actor),surface=s.bedContact?.surfaceY??.6864;if(sample){actor.position.y+=THREE.MathUtils.clamp(surface+.012-sample.point.y,-.12,.12);actor.updateMatrixWorld(true);s.restRootY[name]=actor.position.y;}(s.restContactLocked??={})[name]=true;}
function poseKneeling(s,actor,x,z,surface,upright){
 actor.position.set(x,0,z);actor.quaternion.setFromEuler(new THREE.Euler(upright?.12:1.38,Math.PI,0,'YXZ'));actor.updateMatrixWorld(true);
 for(const solved of applySupportedKneel(actor,{surfaceY:surface,upright,onArm:result=>record(s,actor,'bed hand support',result)}))recordLeg(s,actor,'kneeling support',solved);
}

function poseBodyRest(s,t){
 const bed=mattressCentre(s),surface=s.bedContact?.surfaceY??.6864,styleOf=actor=>s.actorRest?.[actor.userData.name]??s.restStyle??'lying';
 const isSeated=actor=>styleOf(actor)==='seated';
 const settingsOf=actor=>{const n=actor.userData.name;return {stance:styleOf(actor),knees:s.actorKnees?.[n],joints:s.restJointOffsets?.[n],motion:s.restMotions?.[n],region:s.restMotionRegions?.[n],speed:s.restMotionSpeeds?.[n],forwardSpeed:s.restForwardSpeeds?.[n],lateralSpeed:s.restLateralSpeeds?.[n],verticalAmplitude:s.restVerticalAmplitudes?.[n],forwardAmplitude:s.restForwardAmplitudes?.[n]};};
 s.wallSupports=new Map();
 s.group.userData.resting=true;s.poseArms=[];s.poseLegs=[];s.poseContacts=null;
 for(const [joint,q,p] of s.rigRest){joint.quaternion.copy(q);joint.position.copy(p);}
 for(const actor of sceneActors(s)){const x=bed.x+bedOffset(s,actor);
  if(styleOf(actor)==='wallSupport'){
   actor.position.set(floorSlot(s,actor),0,3.27);actor.rotation.set(0,Math.PI,0);actor.updateMatrixWorld(true);
   const finalX=actor.position.x+(s.restOffsets?.[actor.userData.name]?.x||0);
   const surfaceZ=Math.abs(finalX+1.12)<.305?2.883:2.83;
   const point=actor.parent.localToWorld(new THREE.Vector3(actor.position.x,0,surfaceZ));
   const normal=new THREE.Vector3(0,0,1).transformDirection(actor.parent.matrixWorld);
   s.wallSupports.set(actor,beginWallSupport(actor,point,normal,activityBaseSettings(settingsOf(actor)),s.time));continue;
  }
  if(styleOf(actor)==='stand'){
   actor.position.set(floorSlot(s,actor),0,3.7);actor.rotation.set(0,Math.PI,0);actor.updateMatrixWorld(true);
   const settings=settingsOf(actor);applySupportedLowering(actor,activityBaseSettings(settings),s.time);continue;
  }
  if(['kneeling','kneelSit'].includes(styleOf(actor))){poseKneeling(s,actor,x,bed.z-.25,surface,styleOf(actor)==='kneelSit');continue;}
  const style=styleOf(actor);
  if(['longSit','lotus'].includes(style)){
   actor.position.set(floorSlot(s,actor),0,4.75);actor.rotation.set(0,Math.PI,0);
   if(style==='lotus')applyFloorRest(actor,'lotus');else{const seated=applyLongSit(actor);for(const leg of seated.legs)recordLeg(s,actor,'floor long sitting',leg);}continue;
  }
  if(style.startsWith('crouch')){
   actor.position.set(x,surface,bed.z-.45);
   actor.rotation.set(0,Math.PI,0);
   applySupportedLowering(actor,supportMotionSettings(activityBaseSettings(settingsOf(actor))),s.time);
   continue;
  }
  const seated=isSeated(actor);
  placeOnMattress(s,actor,x,bed.z-(seated?.42:.95)-(actor===s.man&&s.restShoulder===true?.18:0),seated?.60:1.43);
  const placeSeatedLegs=(recordContact)=>{for(const side of ['L','R']){
   const hip=worldPosition(rigBone(actor,side+' Thigh')),outward=side==='L'?-1:1;
   const open=actor!==s.man;
   const foot=rigBone(actor,side+' Foot');
   const pitch=delta(.60);
   const flatFoot=pitch.invert().multiply(foot.getWorldQuaternion(new THREE.Quaternion()));
   if(open)flatFoot.premultiply(delta(0,outward*.20,0));
   const target=new THREE.Vector3(hip.x+outward*(open?.12:.025),surface+.085,bed.z-(open?.57:.78));
   const knee=worldPosition(rigBone(actor,side+' Calf'));
   const maxReach=.96*(hip.distanceTo(knee)+knee.distanceTo(worldPosition(foot)));
   const depth=Math.sqrt(Math.max(0,maxReach**2-(target.x-hip.x)**2-(target.y-hip.y)**2));
   target.z=Math.max(target.z,hip.z-depth);
   const pole=hip.clone().add(new THREE.Vector3(outward*(open?.30:.07),.36,-.30));
   const solved=poseLeg(actor,side,target,1,pole,{minReach:.48,maxReach:.96,shoulder:2,elbow:2.1});
   if(recordContact)recordLeg(s,actor,'seated supported leg',solved);
   foot.quaternion.copy(foot.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(flatFoot));
   actor.updateMatrixWorld(true);
  }};
  if(seated&&!s.restContactLocked?.[actor.userData.name]){
   const legs=['L','R'].flatMap(side=>['Thigh','Calf','Foot'].map(label=>rigBone(actor,side+' '+label)));
   const rotations=legs.map(bone=>bone.quaternion.clone());
   placeSeatedLegs(false);
   lockPelvisContact(s,actor);
   legs.forEach((bone,i)=>bone.quaternion.copy(rotations[i]));
   actor.updateMatrixWorld(true);
  }else lockPelvisContact(s,actor);
  if(seated)placeSeatedLegs(true);


 }
 for(const actor of sceneActors(s)){
  const name=actor.userData.name,offset=s.restOffsets?.[name],motion=s.restMotions?.[name];
  applySupportedKneeMotion(actor,settingsOf(actor),s.time);
  const speed=motion?.startsWith('forward')?s.restForwardSpeeds?.[name]:s.restMotionSpeeds?.[name];
  const wave=Math.sin(motionPhase(s.time,name,motion?.endsWith('Fast'),speed));
  if(offset){
   actor.position.x+=offset.x;
   actor.position.y+=offset.y??0;
   actor.position.z+=offset.z;
   actor.updateMatrixWorld(true);
   if(offset.yaw)actor.quaternion.premultiply(delta(0,offset.yaw,0));
   if(offset.roll)actor.quaternion.multiply(delta(0,offset.roll,0));
   if(offset.headYaw){
    const head=rigBone(actor,'Head');
    const anchor=actor.parent.worldToLocal(worldPosition(head));
    actor.quaternion.premultiply(delta(0,offset.headYaw,0));
    actor.updateMatrixWorld(true);
    actor.position.add(anchor.sub(actor.parent.worldToLocal(worldPosition(head))));
   }
  }
  actor.updateMatrixWorld(true);
 }
 const a=worldPosition(rigBone(s.man,'Head')),b=worldPosition(rigBone(s.wife,'Head'));s.partnerGaze={};
 if(!s.keepMutualGaze)for(const actor of sceneActors(s)){
  const target=actor===s.man?b:a;
  const name=actor.userData.name,head=s.restHeads?.[name];
  if(hasManualHeadPose(s.restJointOffsets?.[name]))continue;
  if(head){
   rigBone(actor,'Head').quaternion.multiply(delta(head.pitch,head.yaw,0));
   actor.updateMatrixWorld(true);
  }else if(styleOf(actor)==='kneeling'){
   const headPosition=worldPosition(rigBone(actor,'Head'));
   facePartner(actor,new THREE.Vector3(headPosition.x,surface,headPosition.z-.10));
  }else s.partnerGaze[name]=facePartner(actor,target);
 }
 for(const actor of sceneActors(s)){
  if(styleOf(actor)==='wallSupport')continue;
  applySelfHands(actor,s.restHands?.[actor.userData.name],s.time);
  const reach=REACH_DISTANCE[s.restHands?.[actor.userData.name]];
  if(!reach)continue;
  const forward=new THREE.Vector3(0,0,1).applyQuaternion(actor.quaternion);
  for(const side of ['L','R']){
   const shoulder=worldPosition(rigBone(actor,side+' UpperArm'));
   const wrist=shoulder.clone().addScaledVector(forward,reach);
   wrist.y=Math.max(surface+.07,wrist.y);
   const frame=actor.getWorldQuaternion(new THREE.Quaternion());
   const outward=new THREE.Vector3(1,0,0).applyQuaternion(frame);
   const sign=Math.sign(shoulder.clone().sub(worldPosition(rigBone(actor,'Spine2'))).dot(outward));
   const pole=shoulder.clone().add(new THREE.Vector3(sign*.22,-.23,.10).applyQuaternion(frame));
   record(s,actor,'forward reach',poseArm(actor,side,wrist,1,pole,{maxReach:.91,shoulder:2.3,elbow:2,hinge:true}));
   alignReachWrist(actor,side);
  }
 }
 // Keep the authored idle arm bend. Pulling an unreachable wrist down to
 // a fixed bed plane produced the hooked elbow and flattened shoulder.
 for(const actor of sceneActors(s))for(const side of ['L','R'])relaxHand(actor,side,{curl:-.12});
 if(s.restShoulder===true&&[s.man,s.wife].every(actor=>!['kneeling','kneelSit','longSit','lotus','wallSupport','stand'].includes(styleOf(actor))&&!styleOf(actor).startsWith('crouch'))){
 if(!s.shoulderSolution)s.shoulderSolution=supportedShoulderContact(s);
 const contact=s.shoulderSolution;
 if(contact.clearance>=0&&contact.result.targetDistance<.045){
 for(const [i,label] of ['L UpperArm','L Forearm','L Hand'].entries())rigBone(s.man,label).quaternion.copy(contact.joints[i]);
 s.man.updateMatrixWorld(true);
 s.poseContacts={shoulder:{label:'supported shoulder with neck clearance',target:contact.target,actual:worldPosition(rigBone(s.man,'L Hand'))}};
 s.shoulderClearance=contact.clearance;
 record(s,s.man,'supported shoulder',contact.result);
 }else s.shoulderClearance=contact.clearance;

 }
 const seatedOffsets=actor=>supportedMotionOffsets(actor.userData.name,settingsOf(actor),s.time);
 for(const actor of sceneActors(s)){
  const name=actor.userData.name;
  if(styleOf(actor)==='wallSupport')finishWallSupport(actor,s.wallSupports.get(actor));
  applyActivityPose(actor,{...settingsOf(actor),joints:supportedStance(styleOf(actor))?seatedOffsets(actor):s.restJointOffsets?.[name]},s.time);
  if(['longSit','lotus'].includes(styleOf(actor)))supportLongSitHands(actor,s.restJointOffsets?.[name],s.restHands?.[name],styleOf(actor)==='lotus');
  const motion=s.restMotions?.[name];
  const speed=motion?.startsWith('forward')?s.restForwardSpeeds?.[name]:s.restMotionSpeeds?.[name];

 }
 if(s.keepMutualGaze){
  s.partnerGaze=trackActivityGaze(sceneActors(s));
 }
 for(const actor of sceneActors(s))applyHandGrip(actor,s.restJointOffsets?.[actor.userData.name],s.time);
 for(const actor of sceneActors(s))applyHeadNeckMotion(actor,supportedStance(styleOf(actor))?seatedOffsets(actor):s.restJointOffsets?.[actor.userData.name],s.time,s.restMotions?.[actor.userData.name]==='headForwardWide');

 if(s.duvet){s.duvet.visible=!s.restDuvetHidden;if(s.duvet.visible)fitRestCover(s);}for(const [o] of s.originalBedding||[])o.visible=false;
 for(let i=0;i<(s.restBedding||[]).length;i++){
  const pillow=s.restBedding[i];pillow.userData.restBase??={p:pillow.position.clone(),q:pillow.quaternion.clone(),scale:pillow.scale.clone()};pillow.visible=true;if(isSeated(sceneActors(s).find(a=>a.userData.name===pillow.userData.actorName)||s.man)){
   const actor=sceneActors(s).find(a=>a.userData.name===pillow.userData.actorName)||s.man,back=new THREE.Vector3(0,0,-1).applyQuaternion(actor.quaternion);
   const pelvis=worldPosition(rigBone(actor,'Pelvis')),neck=worldPosition(rigBone(actor,'Neck'));
   pillow.position.copy(pelvis).lerp(neck,.55).addScaledVector(back,.16);
   pillow.quaternion.copy(actor.quaternion).multiply(delta(-Math.PI/2,0,0));pillow.scale.set(1,1,1);
   pillow.updateMatrixWorld(true);continue;
  }pillow.rotation.set(0,0,0);pillow.scale.set(1,.7,.52);pillow.position.set(bed.x+(i===0?(s.restShoulder===true?-.17:-.29):.29),surface+.065,(s.bedContact?.headboardZ??5.016)-.34);
 }
 s.veil.style.opacity=t<1.3?String(1-smooth((t-.65)/.65)):'0';return 1;
}
function poseRest(s,t){
 if(t<.65){poseCouple(s,'conversation',0);s.veil.style.opacity=String(smooth(t/.65));return 0;}
 return poseBodyRest(s,t);
}
function poseGoodnightKiss(male,female,t){
 const weight=smooth(t/1.45)*(1-smooth((t-2.2)/1.35));
 const mouth=actor=>worldPosition(rigBone(actor,'MUpperLip')).lerp(worldPosition(rigBone(actor,'MBottomLip')),.5);
 for(const [actor,sign] of [[male,1],[female,-1]]){
  actor.position.set(.35,0,3.95-sign*.4);
  actor.rotation.set(0,sign===1?0:Math.PI,0);
  actor.updateMatrixWorld(true);
  turnJointWorld(rigBone(actor,'Spine2'),delta(.10*weight*sign,0,0),.10);
  // Opposing local head tilts give the noses clearance as the faces approach.
  turnJointWorld(rigBone(actor,'Head'),delta(0,0,.24*weight),.24);
 }
 const a=mouth(male),b=mouth(female);
 const height=b.y-a.y;
 turnJointWorld(rigBone(male,'Head'),delta(-THREE.MathUtils.clamp(height*3,-.22,.22)*weight,0,0),.22);
 turnJointWorld(rigBone(female,'Head'),delta(-THREE.MathUtils.clamp(height*3,-.22,.22)*weight,0,0),.22);
 const left=mouth(male),right=mouth(female);
 const step=THREE.MathUtils.clamp((right.z-left.z-.012)/2,0,.29)*weight;
 male.position.z+=step;female.position.z-=step;
 const lateral=THREE.MathUtils.clamp((right.x-left.x)/2,-.035,.035)*weight;
 male.position.x+=lateral;female.position.x-=lateral;
 male.updateMatrixWorld(true);female.updateMatrixWorld(true);
 return weight;
}
export function poseCouple(s,action,t){
 const male=s.man,female=s.wife;if(action==='rest')return poseRest(s,t);s.partnerGaze=null;s.group.userData.resting=false;s.poseContacts=null;s.poseArms=[];for(const mesh of s.restHiddenNightwear||[])mesh.visible=true;for(const o of s.restBedding||[])o.visible=false;for(const [o,v] of s.originalBedding||[])o.visible=v;if(s.duvet)s.duvet.visible=false;s.veil.style.opacity='0';
 for(const actor of sceneActors(s))if(actor!==male&&actor!==female){actor.position.set(-1.0,0,4.75);actor.rotation.set(0,Math.PI,0);actor.updateMatrixWorld(true);}
 if(action==='goodnightKiss')return poseGoodnightKiss(male,female,t);
 const approach=smooth(t/1.3),release=smooth((t-3.5)/1.4),affection=approach*(1-release),kiss=action==='kiss',gap=.8-affection*(kiss?.52:.34);male.position.set(.35,0,3.95-gap/2);female.position.set(.35,0,3.95+gap/2);male.rotation.set(0,0,0);female.rotation.set(0,Math.PI,0);male.updateMatrixWorld(true);female.updateMatrixWorld(true);
 for(const [actor,partner,sign] of [[male,female,1],[female,male,-1]]){const lean=(kiss?.055:.025)*affection;turnJointWorld(rigBone(actor,'Spine'),delta(lean*sign,0,0),.08);turnJointWorld(rigBone(actor,'Head'),delta((actor===male?.13:.10)*affection*sign,0,(actor===male?-.05:.05)*affection),.20);actor.updateMatrixWorld(true);const actorForward=new THREE.Vector3(0,0,1).applyQuaternion(actor.getWorldQuaternion(new THREE.Quaternion())),partnerBack=new THREE.Vector3(0,0,-1).applyQuaternion(partner.getWorldQuaternion(new THREE.Quaternion()));for(const side of ['L','R']){const shoulder=worldPosition(rigBone(actor,side+' UpperArm')),lateral=Math.sign(shoulder.x-actor.position.x)||1;const target=worldPosition(rigBone(partner,side==='L'?'R UpperArm':'L UpperArm')).addScaledVector(partnerBack,.035).add(new THREE.Vector3(lateral*.018,-.08,0)),pole=shoulder.clone().add(new THREE.Vector3(lateral*.22,-.16,0)).addScaledVector(actorForward,.08);record(s,actor,(kiss?'forehead kiss':'hug')+' '+side,poseArm(actor,side,target,affection*.78,pole,{maxReach:.80,shoulder:1.12,elbow:1.92}));relaxHand(actor,side,{bend:.012*affection,fan:.018*affection,curl:.40*affection});}}
 if(action==='conversation')for(const side of ['L','R']){const shoulder=worldPosition(rigBone(female,side+' UpperArm')),wrist=worldPosition(rigBone(female,side+' Hand')),lateral=Math.sign(shoulder.x-female.position.x)||1,target=wrist.clone().add(new THREE.Vector3(lateral*.055,0,.008)),pole=worldPosition(rigBone(female,side+' Forearm')).add(new THREE.Vector3(lateral*.05,0,.015));record(s,female,'relaxed hand clear of skirt '+side,poseArm(female,side,target,1,pole,{maxReach:.98,shoulder:.42,elbow:.75}));relaxHand(female,side,{curl:.24,fan:.008});}
 return affection;
}
export function coupleRigDiagnostics(s){const contacts=s.poseContacts?Object.fromEntries(Object.entries(s.poseContacts).map(([key,value])=>[key,{label:value.label,target:value.target.toArray(),actual:value.actual.toArray(),distance:value.actual.distanceTo(value.target)}])):null,surface=s.bedContact?.surfaceY??null;return sceneActors(s).map(actor=>{const pelvis=samplePelvisSurface(actor),supportSurfaceY=s.actorRest?.[actor.userData.name]==='longSit'?actor.parent.localToWorld(new THREE.Vector3()).y:surface;return {name:actor.userData.name,position:actor.position.toArray(),head:worldPosition(rigBone(actor,'Head')).toArray(),shoulders:['L','R'].map(side=>worldPosition(rigBone(actor,side+' UpperArm')).toArray()),elbows:['L','R'].map(side=>worldPosition(rigBone(actor,side+' Forearm')).toArray()),hands:['L','R'].map(side=>worldPosition(rigBone(actor,side+' Hand')).toArray()),hips:['L','R'].map(side=>worldPosition(rigBone(actor,side+' Thigh')).toArray()),knees:['L','R'].map(side=>worldPosition(rigBone(actor,side+' Calf')).toArray()),feet:['L','R'].map(side=>worldPosition(rigBone(actor,side+' Foot')).toArray()),pelvisSurface:pelvis?{point:pelvis.point.toArray(),hipCentre:pelvis.hipCentre.toArray(),samples:pelvis.samples,mattressSurfaceY:surface,supportSurfaceY,gap:supportSurfaceY===null?null:pelvis.point.y-supportSurfaceY}:null,fingerTips:['L','R'].map(side=>[1,2,3,4].map(finger=>worldPosition(rigBone(actor,side+' Finger'+finger+'2')).toArray())),resting:!!s.group.userData.resting,contacts,armQuality:(s.poseArms||[]).filter(item=>item.actor===actor.userData.name),legQuality:(s.poseLegs||[]).filter(item=>item.actor===actor.userData.name)};});}
