import * as T from './vendor/three.module.js';
import {moveNeckIndependently} from './couple-pose-helper.js';

// Shorten the visible cervical span while retaining both shoulder anchors.
// Neck also parents the clavicles, so its children cannot be moved blindly.
export function fitCervicalLength(actor){
 if(!['Michael','Karina','Sunderland'].includes(actor?.userData?.name))return actor;
 const neck=actor.userData.model.getObjectByName('Bip01_Neck'),head=actor.userData.model.getObjectByName('Bip01_Head');if(!neck||!head||actor.userData.cervicalFit)return actor;
 actor.updateMatrixWorld(true);const original=neck.getWorldPosition(new T.Vector3()),originalNeckY=actor.worldToLocal(original.clone()).y,shortening=.020,target=original.clone().add(new T.Vector3(0,-shortening,0).applyQuaternion(actor.getWorldQuaternion(new T.Quaternion())));
 moveNeckIndependently(neck,()=>neck.position.copy(neck.parent.worldToLocal(target)));actor.updateMatrixWorld(true);
 const height=actor.userData.height??1.72,heightScale=height/(height-shortening);actor.scale.multiplyScalar(heightScale);actor.updateMatrixWorld(true);
 actor.userData.cervicalFit={revision:2,shorteningMm:shortening*1000,originalNeckY,shoulderAnchorsPreserved:true,heightScale};return actor;
}
