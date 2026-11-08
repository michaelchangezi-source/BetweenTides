import * as THREE from './vendor/three.module.js';
import {poseLeg,turnJointWorld} from './couple-pose-helper.js';

export const angleDifference=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
// Brake before reversing direction. Translation resumes as the hips face the
// requested path, instead of dragging the old gait sideways through a turn.
export function turnForTravel(actor,dx,dz,dt){
 if(Math.hypot(dx,dz)<1e-6)return 0;
 const desired=Math.atan2(dx,dz),error=angleDifference(desired,actor.rotation.y);
 actor.rotation.y+=THREE.MathUtils.clamp(error*(1-Math.exp(-dt*11)),-dt*6,dt*6);
 const remaining=Math.abs(angleDifference(desired,actor.rotation.y));return remaining>.65?0:Math.cos(remaining)**3;
}

export function settleFootContacts(actor,dt,speed,runWeight){
 const u=actor.userData,model=u.model;
 if(!model||dt<=0||u.isZombie)return;
 actor.updateMatrixWorld(true);
 const root=actor.getWorldPosition(new THREE.Vector3()),yaw=actor.rotation.y;
 const state=u.footContacts||{root:root.clone(),yaw,feet:{},time:0};u.footContacts=state;state.time+=dt;
 const displacement=root.distanceTo(state.root),turn=angleDifference(yaw,state.yaw),teleported=displacement>.4||Math.abs(root.y-state.root.y)>.08;
 const moving=(displacement>1e-5||Math.abs(turn)>.001)&&speed>.09&&!u.familyActivityState&&!teleported;
 const forward=new THREE.Vector3(Math.sin(yaw),0,Math.cos(yaw));
 u.footContactDiagnostics={locked:0,maxCorrection:0,beforeError:0,afterError:0};
 for(const side of ['L','R']){
  const foot=model.getObjectByName('Bip01_'+side+'_Foot'),calf=model.getObjectByName('Bip01_'+side+'_Calf');if(!foot||!calf)continue;
  const point=foot.getWorldPosition(new THREE.Vector3()),local=actor.worldToLocal(point.clone());
  const f=state.feet[side]||{lastZ:local.z,restY:local.y,anchor:null};state.feet[side]=f;
  const backwards=(local.z-f.lastZ)/dt<-.045,grounded=1-THREE.MathUtils.smoothstep(local.y,f.restY+.012,f.restY+.065);
  const stance=moving&&grounded>.15&&backwards;
  if(!stance||Math.abs(turn)>.3||f.anchor&&state.time-f.at>.23)f.anchor=null;
  if(stance&&!f.anchor){f.anchor=point.clone();f.at=state.time;}
  if(f.anchor){
   const correction=f.anchor.clone().sub(point);correction.y=0;
   if(correction.length()>.16){f.anchor=null;}else{
    correction.clampLength(0,.065);const target=point.clone().add(correction),pole=calf.getWorldPosition(new THREE.Vector3()).addScaledVector(forward,.3);
    const weight=grounded*THREE.MathUtils.smoothstep(state.time-f.at,0,.035)*(1-runWeight*.25);
    const before=point.distanceTo(target);poseLeg(actor,side,target,weight,pole,{minReach:.1,maxReach:.997,shoulder:.65,elbow:1.1});
    u.footContactDiagnostics.beforeError+=before;u.footContactDiagnostics.afterError+=foot.getWorldPosition(new THREE.Vector3()).distanceTo(target);
    u.footContactDiagnostics.locked++;u.footContactDiagnostics.maxCorrection=Math.max(u.footContactDiagnostics.maxCorrection,correction.length());
   }
  }
  f.lastZ=local.z;
 }
 // A small upper-body bank follows curved travel; source arm/leg animation
 // remains independent, and the next mixer evaluation restores this offset.
 if(moving&&!u.familyActivityState){const spine=model.getObjectByName('Bip01_Spine2');turnJointWorld(spine,new THREE.Quaternion().setFromAxisAngle(forward,THREE.MathUtils.clamp(-turn/Math.max(dt,.001)*speed*.009,-.065,.065)),.065);}
 state.root.copy(root);state.yaw=yaw;
}
