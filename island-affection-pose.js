import * as T from './vendor/three.module.js';
import {rigBone,worldPosition,poseArm,poseLeg,relaxHand,facePartner,turnJointWorld,moveNeckIndependently} from './couple-pose-helper.js';
import {alignReachWrist} from './independent-pose-controls.js';
const Y=new T.Vector3(0,1,0),forward=a=>new T.Vector3(0,0,1).applyAxisAngle(Y,a.rotation.y),right=a=>new T.Vector3(1,0,0).applyAxisAngle(Y,a.rotation.y);
export function mouthPoint(actor){
 const upper=rigBone(actor,'MUpperLip'),lower=rigBone(actor,'MBottomLip');if(upper&&lower)return worldPosition(upper).lerp(worldPosition(lower),.5);
 return worldPosition(rigBone(actor,'Head')).addScaledVector(forward(actor),.095).add(new T.Vector3(0,.055,0));
}
export function measureAffectionBody(actor){
 actor.updateMatrixWorld(true);const inverse=actor.matrixWorld.clone().invert(),left=worldPosition(rigBone(actor,'L UpperArm')).applyMatrix4(inverse),r=worldPosition(rigBone(actor,'R UpperArm')).applyMatrix4(inverse),shoulder=(left.y+r.y)/2,half=Math.abs(left.x-r.x)/2,body=actor.getObjectByName('wash-continuous-body');let chest=.12;
 if(body){body.skeleton.update();const p=new T.Vector3();for(let i=0;i<body.geometry.attributes.position.count;i+=3){body.getVertexPosition(i,p).applyMatrix4(body.matrixWorld).applyMatrix4(inverse);if(p.y>shoulder-.30&&p.y<shoulder-.065&&Math.abs(p.x)<half*.88)chest=Math.max(chest,p.z);}}
 const mouth=mouthPoint(actor).applyMatrix4(inverse),spine=worldPosition(rigBone(actor,'Spine1')).applyMatrix4(inverse);
 return {chest:Math.min(.45,chest),mouthDepth:mouth.z,mouthHeight:mouth.y,leanLever:Math.max(.25,mouth.y-spine.y)};
}
function neutralWrist(actor,side,amount,curl=.4){alignReachWrist(actor,side);relaxHand(actor,side,{curl:curl*amount});}
function blendGaze(actor,target,amount){
 const affected=['Neck','Head','L Clavicle','R Clavicle'].map(n=>rigBone(actor,n)).filter(Boolean),before=affected.map(b=>({p:b.position.clone(),q:b.quaternion.clone()}));facePartner(actor,target,{headOnly:true});affected.forEach((b,i)=>{b.position.lerpVectors(before[i].p,b.position.clone(),amount);b.quaternion.slerpQuaternions(before[i].q,b.quaternion.clone(),amount);});actor.updateMatrixWorld(true);
}
export function poseLinkedHands(first,firstSide,second,secondSide,blend){
 const a=worldPosition(rigBone(first,firstSide+' UpperArm')),b=worldPosition(rigBone(second,secondSide+' UpperArm')),target=a.clone().lerp(b,.5),f=forward(first);
 const entries=[[first,firstSide,a,1],[second,secondSide,b,-1]];let floor=-Infinity;
 for(const [actor,side,s]of entries){const e=worldPosition(rigBone(actor,side+' Forearm')),w=worldPosition(rigBone(actor,side+' Hand')),length=s.distanceTo(e)+e.distanceTo(w),horizontal=Math.hypot(s.x-target.x,s.z-target.z);floor=Math.max(floor,s.y-Math.sqrt(Math.max(.01,(length*.95)**2-horizontal**2)));}
 target.y=Math.max((a.y+b.y)/2-.49,floor+.008);target.addScaledVector(f,.015);
 const quality=[];for(const [actor,side,s,sign]of entries){const toward=s.clone().sub(target);toward.y=0;toward.normalize();const wrist=target.clone().addScaledVector(toward,.025).addScaledVector(f,sign*.007),pole=s.clone().addScaledVector(right(actor),side==='L'?.09:-.09).addScaledVector(forward(actor),.045).add(new T.Vector3(0,-.32,0));
  quality.push(poseArm(actor,side,wrist,blend,pole,{hinge:true,maxReach:.97,minReach:.5,shoulder:.85,elbow:1.75}));neutralWrist(actor,side,blend,.48);
 }
 return {wristGap:worldPosition(rigBone(first,firstSide+' Hand')).distanceTo(worldPosition(rigBone(second,secondSide+' Hand'))),arms:quality};
}
function softenTallStance(actor,amount){
 if(amount<.001)return;actor.updateMatrixWorld(true);const feet=['L','R'].map(side=>({side,bone:rigBone(actor,side+' Foot'),point:worldPosition(rigBone(actor,side+' Foot')),rotation:rigBone(actor,side+' Foot').getWorldQuaternion(new T.Quaternion())}));actor.position.y-=amount;actor.updateMatrixWorld(true);
 for(const foot of feet){const hip=worldPosition(rigBone(actor,foot.side+' Thigh')),pole=hip.clone().addScaledVector(forward(actor),.35);poseLeg(actor,foot.side,foot.point,1,pole,{hinge:true,minReach:.65,maxReach:.997,shoulder:.55,elbow:.9});foot.bone.quaternion.copy(foot.bone.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(foot.rotation));actor.updateMatrixWorld(true);}
}
export function poseEmbrace(first,second,kind,blend,measurements){
 const kiss=kind==='kiss',actors=[first,second];
 if(kiss){const mouths=actors.map(mouthPoint),difference=mouths[0].y-mouths[1].y;softenTallStance(difference>0?first:second,Math.min(.075,Math.max(0,Math.abs(difference)-.03))*.9*blend);
  const gap=Math.hypot(first.position.x-second.position.x,first.position.z-second.position.z),lever=measurements[0].leanLever+measurements[1].leanLever,lean=T.MathUtils.clamp((gap-measurements[0].mouthDepth-measurements[1].mouthDepth)/lever*1.25+.02,.035,.28)*blend;
  for(const actor of actors){turnJointWorld(rigBone(actor,'Spine1'),new T.Quaternion().setFromAxisAngle(right(actor),lean*.45),.14);turnJointWorld(rigBone(actor,'Spine2'),new T.Quaternion().setFromAxisAngle(right(actor),lean*.55),.16);actor.updateMatrixWorld(true);}
 }
 const faceTargets=actors.map(mouthPoint);for(let i=0;i<2;i++){const direction=forward(actors[i]).multiplyScalar(.5);direction.y=T.MathUtils.clamp(faceTargets[1-i].y-faceTargets[i].y,-.08,.08);blendGaze(actors[i],worldPosition(rigBone(actors[i],'Head')).add(direction),blend);}
 // Resolve the real model's remaining forward gap with a small torso bend.
 // Asset proportions differ from the procedural regression fixture.
 if(kiss){for(let iteration=0;iteration<2;iteration++){const mouths=actors.map(mouthPoint);for(let i=0;i<2;i++){const error=mouths[1-i].clone().sub(mouths[i]),extra=T.MathUtils.clamp(error.dot(forward(actors[i]))*.5/measurements[i].leanLever,0,.055)*blend;turnJointWorld(rigBone(actors[i],'Spine1'),new T.Quaternion().setFromAxisAngle(right(actors[i]),extra*.45),.025);turnJointWorld(rigBone(actors[i],'Spine2'),new T.Quaternion().setFromAxisAngle(right(actors[i]),extra*.55),.031);actors[i].updateMatrixWorld(true);}}}
 // Bounded cervical protraction closes the measured lip gap without scaling
 // the head or dragging either shoulder chain. The frame guard restores it.
 const neckShifts=[];if(kiss){const mouths=actors.map(mouthPoint),error=mouths[1].clone().sub(mouths[0]);for(let i=0;i<2;i++){const shift=error.clone().multiplyScalar(i?-.5:.5).clampLength(0,.02).multiplyScalar(blend),neck=rigBone(actors[i],'Neck'),target=worldPosition(neck).add(shift);moveNeckIndependently(neck,()=>neck.position.copy(neck.parent.worldToLocal(target)));actors[i].updateMatrixWorld(true);neckShifts.push(shift.length());}}
 const arms=[];for(let i=0;i<2;i++){const actor=actors[i],partner=actors[1-i],near=actor.position.clone().sub(partner.position);near.y=0;near.normalize();for(const side of ['L','R']){const otherSide=side==='L'?'R':'L',shoulder=worldPosition(rigBone(actor,side+' UpperArm')),target=worldPosition(rigBone(partner,otherSide+' UpperArm')).addScaledVector(near,.075),high=(i===0)===(side==='L');target.y-=kiss?.20:(high?.11:.21);
   const pole=shoulder.clone().addScaledVector(right(actor),side==='L'?.22:-.22).addScaledVector(forward(actor),.15).add(new T.Vector3(0,-.20,0));arms.push(poseArm(actor,side,target,blend,pole,{hinge:true,minReach:.4,maxReach:.94,shoulder:1.2,elbow:1.85}));neutralWrist(actor,side,blend,.26);
  }}
 return {mouthDistance:mouthPoint(first).distanceTo(mouthPoint(second)),mouths:actors.map(a=>mouthPoint(a).toArray()),neckShifts,arms};
}
