import * as THREE from './vendor/three.module.js';
export function beginPropDrag({camera,parent,state,mode='character',point,rect}){
 if(!['character','lift','rotate'].includes(mode))return null;
 parent.updateWorldMatrix(true,false);camera.updateWorldMatrix(true,false);
 const local=new THREE.Vector3(state.position.x,state.position.y,state.position.z),world=parent.localToWorld(local.clone()),parentQ=parent.getWorldQuaternion(new THREE.Quaternion()),localQ=new THREE.Quaternion().setFromEuler(new THREE.Euler(state.rotation.x,state.rotation.y,state.rotation.z));
 const forward=camera.getWorldDirection(new THREE.Vector3());forward.y=0;if(forward.lengthSq()<.001)forward.set(0,0,-1);forward.normalize();
 return {parent,state:structuredClone(state),mode,point,world,parentQ,worldQ:parentQ.clone().multiply(localQ),
  up:new THREE.Vector3(0,1,0).applyQuaternion(camera.quaternion),right:new THREE.Vector3(1,0,0).applyQuaternion(camera.quaternion),
  scale:2*camera.position.distanceTo(world)*Math.tan(THREE.MathUtils.degToRad(camera.fov/2))/rect.height,forward,side:forward.clone().cross(new THREE.Vector3(0,1,0)).normalize()};
}
export function movePropDrag(d,point){
 const state=structuredClone(d.state),dx=point.x-d.point.x,dy=point.y-d.point.y;
 if(d.mode==='rotate'){
  const q=d.worldQ.clone().premultiply(new THREE.Quaternion().setFromAxisAngle(d.up,dx*.012)).premultiply(new THREE.Quaternion().setFromAxisAngle(d.right,dy*.012));
  const e=new THREE.Euler().setFromQuaternion(d.parentQ.clone().invert().multiply(q),'XYZ');state.rotation={x:e.x,y:e.y,z:e.z};
 }else{
  const delta=d.mode==='lift'?new THREE.Vector3(0,-dy*d.scale,0):d.side.clone().multiplyScalar(dx*d.scale).addScaledVector(d.forward,-dy*d.scale);
  const p=d.parent.worldToLocal(d.world.clone().add(delta));state.position={x:p.x,y:p.y,z:p.z};
 }
 return state;
}
