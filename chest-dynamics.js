import * as THREE from './vendor/three.module.js';
import {rigBone} from './couple-pose-helper.js';

// A small inertial response around the approved rest surface. It adds no
// static gravity sag, changes no volume setting, and never moves attachments.
export class DampedChestInertia {
 constructor(fullness=1){
  const size=THREE.MathUtils.clamp(fullness,1,3);
  this.omega=2*Math.PI*3.25/Math.pow(size,.12);this.damping=.76;
  this.limitY=.010*Math.pow(size,.12);this.limitZ=.0075*Math.pow(size,.12);
  this.previous=null;this.velocity=new THREE.Vector3();this.acceleration=new THREE.Vector3();
  this.offset=new THREE.Vector3();this.speed=new THREE.Vector3();this.local=new THREE.Vector3();
 }
 reset(position){this.previous=position?.clone()??null;this.velocity.set(0,0,0);this.acceleration.set(0,0,0);this.offset.set(0,0,0);this.speed.set(0,0,0);this.local.set(0,0,0);return this.local;}
 step(position,dt,basis=new THREE.Quaternion()){
  if(!position.toArray().every(Number.isFinite)||!Number.isFinite(dt))return this.reset();
  if(!this.previous||dt<=0||dt>.12||position.distanceTo(this.previous)>.15)return this.reset(position);
  const raw=position.clone().sub(this.previous).divideScalar(dt);this.previous.copy(position);
  const old=this.velocity.clone();this.velocity.lerp(raw,1-Math.exp(-2*Math.PI*18*dt));
  const acceleration=this.velocity.clone().sub(old).divideScalar(dt).clampLength(0,8);
  this.acceleration.lerp(acceleration,1-Math.exp(-2*Math.PI*10*dt));
  const steps=Math.ceil(dt*180),h=dt/steps,k=this.omega*this.omega,c=2*this.damping*this.omega;
  for(let i=0;i<steps;i++){
   this.speed.addScaledVector(this.acceleration,-.55*h).addScaledVector(this.offset,-k*h).multiplyScalar(1/(1+c*h));
   this.offset.addScaledVector(this.speed,h);
  }
  // Work in the moving torso frame. Medial/lateral displacement is locked,
  // keeping the central gap stable while the vertical/depth response settles.
  const inverse=basis.clone().invert();this.local.copy(this.offset).applyQuaternion(inverse);this.local.x=0;
  const radial=Math.hypot(this.local.y/this.limitY,this.local.z/this.limitZ);
  if(radial>1){this.local.multiplyScalar(1/radial);const direction=this.local.clone().normalize().applyQuaternion(basis);const outward=this.speed.dot(direction);if(outward>0)this.speed.addScaledVector(direction,-outward);}
  this.offset.copy(this.local).applyQuaternion(basis);
  const localSpeed=this.speed.clone().applyQuaternion(inverse);localSpeed.x=0;this.speed.copy(localSpeed).applyQuaternion(basis);
  if(this.offset.lengthSq()<1e-14&&this.speed.lengthSq()<1e-12&&this.acceleration.lengthSq()<1e-10){this.offset.set(0,0,0);this.speed.set(0,0,0);this.local.set(0,0,0);}
  return this.local;
 }
}

const smooth=THREE.MathUtils.smootherstep;
export function chestMotionMask([x,y,z]){
 const u=Math.abs(x),radius=Math.hypot((u-.83)/1.08,(y-3.48)/1.16);
 return (1-smooth(radius,.52,1))*smooth(z,1.18,1.73)*smooth(u,.12,.42);
}

export function createChestDynamics(actor,body,{vertices,posed}){
 if((actor.userData.bodyTemplate??actor.userData.name)!=='Karina')return null;
 const torso=rigBone(actor,'Spine2');if(!torso)return null;
 actor.updateMatrixWorld(true);body.skeleton.update();
 const g=body.geometry,count=g.attributes.position.count,mask=vertices.map(([p])=>chestMotionMask(p));
 const actorToMesh=body.matrixWorld.clone().invert().multiply(actor.matrixWorld);
 const initialBone=torso.getWorldQuaternion(new THREE.Quaternion());
 const basisCorrection=initialBone.clone().invert().multiply(actor.getWorldQuaternion(new THREE.Quaternion()));
 const probeIndices=[-1,1].map(side=>{let best=-1,score=Infinity;for(let i=0;i<vertices.length;i++){const [x,y,z]=vertices[i][0],d=(x-side*.83)**2+(y-3.48)**2+(z-2.0)**2;if(Math.sign(x)===side&&mask[i]>.6&&d<score){score=d;best=i;}}return best;});
 const probeLocal=probeIndices.map(i=>torso.worldToLocal(actor.localToWorld(posed[i].clone())));
 const springs=probeLocal.map(()=>new DampedChestInertia(actor.userData.karinaPreview?.fullness??actor.userData.sunderlandDesign?.fullness??actor.userData.previewDesign?.fullness??1));
 const inverseSkin=[],normalTransforms=[];
 for(let i=0;i<vertices.length;i++){
  if(!mask[i])continue;
  const skin=new THREE.Matrix4();skin.elements.fill(0);
  for(let slot=0;slot<4;slot++){const id=g.attributes.skinIndex.getComponent(i,slot),w=g.attributes.skinWeight.getComponent(i,slot);for(let n=0;n<16;n++)skin.elements[n]+=body.skeleton.boneMatrices[id*16+n]*w;}
  const transform=body.bindMatrixInverse.clone().multiply(skin).multiply(body.bindMatrix);
  inverseSkin[i]=new THREE.Matrix3().setFromMatrix4(transform.clone().invert().multiply(actorToMesh));
  normalTransforms[i]=new THREE.Matrix3().setFromMatrix4(transform).transpose().multiply(new THREE.Matrix3().getNormalMatrix(actorToMesh));
 }
 const fitted=new THREE.BufferGeometry(),base=new Float32Array(count*3);
 for(let i=0;i<count;i++){const p=i<posed.length?posed[i]:actor.worldToLocal(body.localToWorld(body.getVertexPosition(i,new THREE.Vector3())));base.set(p.toArray(),i*3);}
 fitted.setIndex(g.index.clone());fitted.setAttribute('position',new THREE.BufferAttribute(base.slice(),3));fitted.computeVertexNormals();const fittedNormals=fitted.attributes.normal.array.slice();
 const morphs=[],normals=[];
 for(const side of [-1,1])for(const axis of ['y','z']){
  const delta=new Float32Array(count*3),normal=new Float32Array(count*3);fitted.attributes.position.array.set(base);
  for(let i=0;i<vertices.length;i++)if(mask[i]&&Math.sign(vertices[i][0][0])===side){
   const offset=new THREE.Vector3();offset[axis]=.01*mask[i];
   fitted.attributes.position.setXYZ(i,base[i*3]+offset.x,base[i*3+1]+offset.y,base[i*3+2]+offset.z);
   delta.set(offset.applyMatrix3(inverseSkin[i]).toArray(),i*3);
  }
  fitted.computeVertexNormals();
  for(let i=0;i<vertices.length;i++)if(normalTransforms[i]){
   const n=new THREE.Vector3().fromBufferAttribute(fitted.attributes.normal,i).applyMatrix3(normalTransforms[i]).normalize();
   const original=new THREE.Vector3().fromArray(fittedNormals,i*3).applyMatrix3(normalTransforms[i]).normalize();
   normal.set(n.sub(original).toArray(),i*3);
  }
  const p=new THREE.BufferAttribute(delta,3);p.name='chest-inertia-'+side+'-'+axis;morphs.push(p);normals.push(new THREE.BufferAttribute(normal,3));
 }
 fitted.dispose();g.morphTargetsRelative=true;g.morphAttributes.position=morphs;g.morphAttributes.normal=normals;body.updateMorphTargets();body.material.needsUpdate=true;
 const diagnostics={enabled:true,mode:'damped-inertia',maxVerticalMm:springs[0].limitY*1000,maxDepthMm:springs[0].limitZ*1000,displacementMm:[[0,0],[0,0]],updates:0};
 return {diagnostics,update(dt){
  actor.updateMatrixWorld(true);const basis=torso.getWorldQuaternion(new THREE.Quaternion()).multiply(basisCorrection);
  for(let i=0;i<2;i++){
   const point=torso.localToWorld(probeLocal[i].clone()),p=springs[i].step(point,dt,basis);
   body.morphTargetInfluences[i*2]=p.y/.01;body.morphTargetInfluences[i*2+1]=p.z/.01;
   diagnostics.displacementMm[i][0]=p.y*1000;diagnostics.displacementMm[i][1]=p.z*1000;
  }
  diagnostics.updates++;
 }};
}
