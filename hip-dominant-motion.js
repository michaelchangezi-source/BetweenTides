import * as THREE from './vendor/three.module.js';
import {rigBone,worldPosition,turnJointWorld} from './couple-pose-helper.js';

export function captureUpperBody(actor){
 const start=rigBone(actor,'Spine'),middle=rigBone(actor,'Spine1'),end=rigBone(actor,'Spine2'),pelvis=rigBone(actor,'Pelvis');
 if(!start||!middle||!end||!pelvis)return null;
 actor.updateMatrixWorld(true);
 const a=worldPosition(start),b=worldPosition(middle),c=worldPosition(end);
 return {start,middle,end,pelvis,origin:worldPosition(pelvis),startPoint:a,chest:c,middlePoint:b,upperRotation:end.getWorldQuaternion(new THREE.Quaternion()),length1:a.distanceTo(b),length2:b.distanceTo(c),restReach:a.distanceTo(c)};
}
// These rigs attach the thighs to Spine. A lumbar correction must preserve
// their existing world transforms, instead of undoing the leg articulation.
function turnTorso(actor,joint,delta){
 joint.updateWorldMatrix(true,true);
 const anchors=joint===rigBone(actor,'Spine')?['L','R'].map(side=>{const bone=rigBone(actor,side+' Thigh');return [bone,bone.matrixWorld.clone()];}):[];
 turnJointWorld(joint,delta,.50);
 if(anchors.length){const inverse=joint.matrixWorld.clone().invert();for(const [bone,matrix]of anchors){matrix.premultiply(inverse).decompose(bone.position,bone.quaternion,bone.scale);bone.updateWorldMatrix(false,true);}}
}
export function stabilizeUpperBody(actor,reference){
 if(!reference)return;
 const {start,end,pelvis}=reference;
 actor.updateMatrixWorld(true);
 const pelvicShift=worldPosition(pelvis).sub(reference.origin),up=reference.chest.clone().sub(reference.startPoint).normalize(),alongBody=up.clone().multiplyScalar(pelvicShift.dot(up)),acrossBody=pelvicShift.clone().sub(alongBody);
 // Counterbalance the hip translation with a small lumbar swing. Keep the
 // existing spinal curve: a two-bone endpoint solve can flip the curve and
 // visibly move the waist farther than the hips, particularly in wide kneeling.
 const origin=worldPosition(start),from=worldPosition(end).sub(origin),to=reference.chest.clone().add(alongBody).addScaledVector(acrossBody,.12).sub(origin);
 if(from.lengthSq()>1e-8&&to.lengthSq()>1e-8)turnTorso(actor,start,new THREE.Quaternion().setFromUnitVectors(from.normalize(),to.normalize()));
 end.quaternion.copy(end.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(reference.upperRotation));actor.updateMatrixWorld(true);
 actor.userData.hipDominantMotion={pelvisShift:pelvicShift.length(),chestShift:worldPosition(end).distanceTo(reference.chest),chestTurn:reference.upperRotation.angleTo(end.getWorldQuaternion(new THREE.Quaternion()))};
}
// Waist sway is a lumbar arc with the hips held and the thorax nearly still.
// It is not a whole-trunk lean. Both spinal segment lengths are preserved.
export function swayWaist(actor,reference,offset){
 if(!reference||Math.abs(offset)<1e-10)return;
 const {start,middle,end,length1,length2}=reference,at=worldPosition(start),up=reference.chest.clone().sub(reference.startPoint).normalize();
 let right=new THREE.Vector3(1,0,0).applyQuaternion(actor.getWorldQuaternion(new THREE.Quaternion()));right.addScaledVector(up,-right.dot(up));if(right.lengthSq()<1e-8)return;right.normalize();
 const forward=right.clone().cross(up).normalize(),wantedMid=reference.middlePoint.clone().addScaledVector(forward,offset),midTarget=at.clone().add(wantedMid.sub(at).setLength(length1));
 const waistShift=midTarget.clone().sub(reference.middlePoint).dot(forward),desiredEnd=reference.chest.clone().addScaledVector(forward,waistShift*.08),relative=desiredEnd.clone().sub(midTarget),transverse=relative.clone().addScaledVector(up,-relative.dot(up));
 if(transverse.length()>=length2*.95)transverse.setLength(length2*.95);
 const endTarget=midTarget.clone().add(transverse).addScaledVector(up,Math.sqrt(Math.max(0,length2*length2-transverse.lengthSq())));
 const swing=(joint,child,point)=>{const origin=worldPosition(joint),from=worldPosition(child).sub(origin),to=point.clone().sub(origin);if(from.lengthSq()>1e-8&&to.lengthSq()>1e-8)turnTorso(actor,joint,new THREE.Quaternion().setFromUnitVectors(from.normalize(),to.normalize()));};
 swing(start,middle,midTarget);swing(middle,end,endTarget);
 end.quaternion.copy(end.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(reference.upperRotation));actor.updateMatrixWorld(true);
 actor.userData.waistDominantMotion={waistShift,chestShift:worldPosition(end).distanceTo(reference.chest)};
}

