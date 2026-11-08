import * as T from './vendor/three.module.js';
import {rigBone,worldPosition,turnJointWorld} from './couple-pose-helper.js';
import {notePoseLimit} from './pose-limit-feedback.js';

// Calibrate against the neutral production rig, not against each preset.
// An input limit alone permits e.g. a seated hip plus another 70° of flexion.
export function calibrateHipLimits(actor){
 if(!actor||actor.userData.hipAnatomy)return actor;
 actor.updateMatrixWorld(true);const pelvis=rigBone(actor,'Pelvis');if(!pelvis)return actor;
 const inverse=pelvis.getWorldQuaternion(new T.Quaternion()).invert(),frame=actor.getWorldQuaternion(new T.Quaternion());
 actor.userData.hipAnatomy={down:new T.Vector3(0,-1,0).applyQuaternion(frame).applyQuaternion(inverse),forward:new T.Vector3(0,0,1).applyQuaternion(frame).applyQuaternion(inverse),right:new T.Vector3(1,0,0).applyQuaternion(frame).applyQuaternion(inverse),legs:Object.fromEntries(['L','R'].map(side=>{const hip=rigBone(actor,side+' Thigh'),knee=rigBone(actor,side+' Calf');return[side,{rotation:inverse.clone().multiply(hip.getWorldQuaternion(new T.Quaternion())),direction:worldPosition(knee).sub(worldPosition(hip)).normalize().applyQuaternion(inverse)}];}))};return actor;
}
export function hipAngles(actor,side){
 const axes=actor.userData.hipAnatomy,pelvis=rigBone(actor,'Pelvis'),hip=rigBone(actor,side+' Thigh'),knee=rigBone(actor,side+' Calf');if(!axes||!hip||!knee)return null;
 const q=pelvis.getWorldQuaternion(new T.Quaternion()),down=axes.down.clone().applyQuaternion(q),forward=axes.forward.clone().applyQuaternion(q),right=axes.right.clone().applyQuaternion(q),other=rigBone(actor,(side==='L'?'R':'L')+' Thigh'),outward=right.multiplyScalar(Math.sign(worldPosition(hip).sub(worldPosition(other)).dot(right))||1),direction=worldPosition(knee).sub(worldPosition(hip)).normalize(),d=direction.dot(down),f=direction.dot(forward),s=direction.dot(outward);
 return {hip,knee,down,forward,outward,direction,flexion:T.MathUtils.radToDeg(Math.atan2(f,d)),abduction:T.MathUtils.radToDeg(Math.atan2(s,Math.hypot(d,f)))};
}
export function hipsWithinLimits(actor,tolerance=.1){return ['L','R'].every(side=>{const a=hipAngles(actor,side);return !a||a.flexion>=-25-tolerance&&a.flexion<=120+tolerance&&a.abduction>=-25-tolerance&&a.abduction<=55+tolerance;});}
export function constrainHips(actor){
 let changed=false;
 for(const side of ['L','R']){const a=hipAngles(actor,side);if(!a)continue;const unwrapped=a.flexion<-132.5?a.flexion+360:a.flexion,flexion=T.MathUtils.degToRad(T.MathUtils.clamp(unwrapped,-25,120)),abduction=T.MathUtils.degToRad(T.MathUtils.clamp(a.abduction,-25,55)),target=a.down.multiplyScalar(Math.cos(flexion)*Math.cos(abduction)).addScaledVector(a.forward,Math.sin(flexion)*Math.cos(abduction)).addScaledVector(a.outward,Math.sin(abduction));if(a.direction.distanceTo(target)>.00001){turnJointWorld(a.hip,new T.Quaternion().setFromUnitVectors(a.direction,target));notePoseLimit(actor,(side==='L'?'左':'右')+'髖部（屈伸或外展）');changed=true;}}
 for(const side of ['L','R']){const reference=actor.userData.hipAnatomy?.legs?.[side];if(!reference)continue;const pelvis=rigBone(actor,'Pelvis'),hip=rigBone(actor,side+' Thigh'),parent=pelvis.getWorldQuaternion(new T.Quaternion()),current=parent.clone().invert().multiply(hip.getWorldQuaternion(new T.Quaternion())),delta=current.clone().multiply(reference.rotation.clone().invert()),projection=new T.Vector3(delta.x,delta.y,delta.z).dot(reference.direction),twist=new T.Quaternion(reference.direction.x*projection,reference.direction.y*projection,reference.direction.z*projection,delta.w).normalize();let angle=2*Math.atan2(new T.Vector3(twist.x,twist.y,twist.z).dot(reference.direction),twist.w);if(angle>Math.PI)angle-=2*Math.PI;if(angle<-Math.PI)angle+=2*Math.PI;const bounded=T.MathUtils.clamp(angle,-Math.PI/3,Math.PI/3);if(Math.abs(angle-bounded)>.00001){const swing=delta.multiply(twist.clone().invert()),desired=parent.multiply(swing.multiply(new T.Quaternion().setFromAxisAngle(reference.direction,bounded)).multiply(reference.rotation));hip.quaternion.copy(hip.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(desired));actor.updateMatrixWorld(true);notePoseLimit(actor,(side==='L'?'左':'右')+'髖部（旋轉範圍）');changed=true;}}
 actor.updateMatrixWorld(true);return changed;
}
