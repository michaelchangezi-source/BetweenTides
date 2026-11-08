import * as THREE from './vendor/three.module.js';

const clamp=THREE.MathUtils.clamp;
export const worldPosition=object=>object.getWorldPosition(new THREE.Vector3());
export function rigBone(actor,label){return actor.userData.model.getObjectByName('Bip01_'+label.replaceAll(' ','_'));}

function worldSwing(joint,from,to){
 if(!joint||from.lengthSq()<1e-8||to.lengthSq()<1e-8)return;
 const delta=new THREE.Quaternion().setFromUnitVectors(from.normalize(),to.normalize());
 const parentWorld=joint.parent.getWorldQuaternion(new THREE.Quaternion());
 joint.quaternion.premultiply(parentWorld.clone().invert().multiply(delta).multiply(parentWorld));
}
function limitedFrom(base,candidate,maxRadians){
 const angle=base.angleTo(candidate);if(angle<=maxRadians)return candidate;
 return base.clone().slerp(candidate,maxRadians/Math.max(angle,1e-6));
}
function aimSegment(joint,end,target,base,maxRadians){
 const origin=worldPosition(joint),from=worldPosition(end).sub(origin),to=target.clone().sub(origin);
 worldSwing(joint,from,to);joint.quaternion.copy(limitedFrom(base,joint.quaternion.clone(),maxRadians));
}

function poseTwoBone(actor,side,firstLabel,secondLabel,endLabel,target,weight,pole,limits={}){
 const upper=rigBone(actor,side+' '+firstLabel),fore=rigBone(actor,side+' '+secondLabel),hand=rigBone(actor,side+' '+endLabel);
 if(!upper||!fore||!hand)return null;
 actor.updateMatrixWorld(true);
 const upperBase=upper.quaternion.clone(),foreBase=fore.quaternion.clone();
 const shoulder=worldPosition(upper),initialElbow=worldPosition(fore),initialWrist=worldPosition(hand);
 const upperLength=shoulder.distanceTo(initialElbow),foreLength=initialElbow.distanceTo(initialWrist),total=upperLength+foreLength;
 const ray=target.clone().sub(shoulder),rawDistance=ray.length(),axis=ray.normalize();
 const minReach=Math.max(Math.abs(upperLength-foreLength)+.018,total*(limits.minReach??.34));
 const maxReach=total*(limits.maxReach??.86),distance=clamp(rawDistance,minReach,maxReach);
 const effectiveTarget=shoulder.clone().addScaledVector(axis,distance);
 const along=(upperLength*upperLength-foreLength*foreLength+distance*distance)/(2*distance);
 const height=Math.sqrt(Math.max(0,upperLength*upperLength-along*along));
 let bend=pole.clone().sub(shoulder);bend.addScaledVector(axis,-bend.dot(axis));
 if(bend.lengthSq()<1e-7){bend.copy(initialElbow).sub(shoulder);bend.addScaledVector(axis,-bend.dot(axis));}
 bend.normalize();
 const elbowTarget=shoulder.clone().addScaledVector(axis,along).addScaledVector(bend,height);
 if(limits.hinge){
  const sourceUpper=initialElbow.clone().sub(shoulder).normalize(),sourceFore=initialWrist.clone().sub(initialElbow).normalize();
  const solvedUpper=elbowTarget.clone().sub(shoulder).normalize(),solvedFore=effectiveTarget.clone().sub(elbowTarget).normalize();
  const sourceNormal=sourceUpper.clone().cross(sourceFore).normalize(),solvedNormal=solvedUpper.clone().cross(solvedFore).normalize();
  if(sourceNormal.lengthSq()>.5&&solvedNormal.lengthSq()>.5){
   const basis=(u,n)=>new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(u,n.clone().cross(u).normalize(),n));
   const rotation=basis(solvedUpper,solvedNormal).multiply(basis(sourceUpper,sourceNormal).invert());
   turnJointWorld(upper,rotation,limits.shoulder??1.62);
  }else aimSegment(upper,fore,elbowTarget,upperBase,limits.shoulder??1.62);
 }else aimSegment(upper,fore,elbowTarget,upperBase,limits.shoulder??1.62);
 actor.updateMatrixWorld(true);
 aimSegment(fore,hand,effectiveTarget,foreBase,limits.elbow??1.88);actor.updateMatrixWorld(true);
 const upperSolved=upper.quaternion.clone(),foreSolved=fore.quaternion.clone();
 upper.quaternion.slerpQuaternions(upperBase,upperSolved,clamp(weight,0,1));
 fore.quaternion.slerpQuaternions(foreBase,foreSolved,clamp(weight,0,1));actor.updateMatrixWorld(true);
 const elbow=worldPosition(fore),wrist=worldPosition(hand),upperVector=elbow.clone().sub(shoulder),foreVector=wrist.clone().sub(elbow);
 return {side,target:target.toArray(),actual:wrist.toArray(),targetDistance:wrist.distanceTo(target),upperLength,foreLength,
  solvedUpperLength:shoulder.distanceTo(elbow),solvedForeLength:elbow.distanceTo(wrist),
  shoulderDelta:upperBase.angleTo(upper.quaternion),elbowDelta:foreBase.angleTo(fore.quaternion),
  flexion:THREE.MathUtils.radToDeg(upperVector.angleTo(foreVector))};
}
export function poseArm(actor,side,target,weight,pole,limits={}){return poseTwoBone(actor,side,'UpperArm','Forearm','Hand',target,weight,pole,limits);}
export function poseLeg(actor,side,target,weight,pole,limits={}){return poseTwoBone(actor,side,'Thigh','Calf','Foot',target,weight,pole,limits);}
export function turnJointWorld(joint,delta,maxRadians=Infinity){
 if(!joint)return;const base=joint.quaternion.clone(),parentWorld=joint.parent.getWorldQuaternion(new THREE.Quaternion());
 joint.quaternion.premultiply(parentWorld.clone().invert().multiply(delta).multiply(parentWorld));
 joint.quaternion.copy(limitedFrom(base,joint.quaternion.clone(),maxRadians));joint.updateWorldMatrix(false,true);
}
// Calibrate face direction while upright, then distribute the look over the
// upper torso, neck and head. The bone's own +Z is not the model's face axis.
export function rememberFaceForward(actor){
 const head=rigBone(actor,'Head');if(!head)return;
 actor.updateMatrixWorld(true);
 actor.userData.coupleFaceForward=new THREE.Vector3(0,0,1).applyQuaternion(actor.getWorldQuaternion(new THREE.Quaternion())).applyQuaternion(head.getWorldQuaternion(new THREE.Quaternion()).invert());
}
export function applyMichaelPOV(camera,actor){
 const head=rigBone(actor,'Head'),face=actor.userData.coupleFaceForward;
 if(!head||!face)return false;
 const forward=face.clone().applyQuaternion(head.getWorldQuaternion(new THREE.Quaternion())).normalize();
 camera.position.copy(worldPosition(head)).addScaledVector(forward,.16);
 camera.lookAt(camera.position.clone().add(forward));
 return true;
}
export function moveNeckIndependently(neck,change){
 neck.updateWorldMatrix(true,true);
 // Both arm chains hang off the neck in the character rigs.
 const shoulders=neck.children.filter(bone=>bone.isBone&&bone.name.endsWith('_Clavicle'));
 const shoulderWorld=shoulders.map(bone=>bone.matrixWorld.clone());
 change();
 neck.updateWorldMatrix(true,false);
 const inverseNeck=neck.matrixWorld.clone().invert();
 for(const [index,shoulder] of shoulders.entries()){
  shoulderWorld[index].premultiply(inverseNeck).decompose(shoulder.position,shoulder.quaternion,new THREE.Vector3());
  shoulder.updateWorldMatrix(false,true);
 }
}
export function facePartner(actor,target,{headOnly=false}={}){
 const head=rigBone(actor,'Head'),local=actor.userData.coupleFaceForward;if(!head||!local)return null;
 if(worldPosition(head).distanceToSquared(target)<.0025)return null;
 const limits=headOnly?[['Neck',.26],['Head',.65]]:[['Spine2',.12],['Neck',.26],['Head',.65]],turns=[];
 for(const [label,limit] of limits){actor.updateMatrixWorld(true);const forward=local.clone().applyQuaternion(head.getWorldQuaternion(new THREE.Quaternion())).normalize(),desired=target.clone().sub(worldPosition(head)).normalize(),angle=forward.angleTo(desired),amount=Math.min(limit,angle),rotation=new THREE.Quaternion().setFromUnitVectors(forward,desired);const applied=new THREE.Quaternion().slerpQuaternions(new THREE.Quaternion(),rotation,amount/Math.max(angle,1e-6));const joint=rigBone(actor,label);
  if(label==='Neck'&&joint)moveNeckIndependently(joint,()=>turnJointWorld(joint,applied,limit));
  else turnJointWorld(joint,applied,limit);
  turns.push({joint:label,radians:amount});}
 actor.updateMatrixWorld(true);const forward=local.clone().applyQuaternion(head.getWorldQuaternion(new THREE.Quaternion())).normalize(),origin=worldPosition(head),desired=target.clone().sub(origin).normalize();
 return {origin:origin.toArray(),target:target.toArray(),forward:forward.toArray(),dot:forward.dot(desired),angleDegrees:THREE.MathUtils.radToDeg(forward.angleTo(desired)),turns};
}
export function trackMutualGaze(first,second){
 const a=rigBone(first,'Head'),b=rigBone(second,'Head');
 if(!a||!b)return null;
 const firstTarget=worldPosition(b),secondTarget=worldPosition(a);
 return [facePartner(first,firstTarget,{headOnly:true}),facePartner(second,secondTarget,{headOnly:true})];
}
export function relaxHand(actor,side,{bend=0,fan=0,curl=.42}={}){
 const sign=side==='L'?1:-1,hand=rigBone(actor,side+' Hand');if(hand)hand.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(bend,0,sign*fan)));
 const turn=(label,z,y=0)=>{const joint=rigBone(actor,side+' '+label);if(joint)joint.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0,y,z)));};
 turn('Finger0',sign*.07*curl,sign*.045*curl);turn('Finger01',sign*.10*curl);turn('Finger02',sign*.07*curl);
 for(let finger=1;finger<=4;finger++){const taper=1-Math.abs(finger-2.5)*.06,splay=(2.5-finger)*.028;turn('Finger'+finger,sign*.075*curl*taper,splay);turn('Finger'+finger+'1',sign*.115*curl*taper);turn('Finger'+finger+'2',sign*.075*curl*taper);}
 actor.updateMatrixWorld(true);
}
export function samplePelvisSurface(actor){
 actor.updateMatrixWorld(true);const left=worldPosition(rigBone(actor,'L Thigh')),right=worldPosition(rigBone(actor,'R Thigh')),centre=left.add(right).multiplyScalar(.5),point=new THREE.Vector3(),best=new THREE.Vector3();let bestY=Infinity,samples=0;
 actor.userData.model.traverse(mesh=>{if(!mesh.isSkinnedMesh||!mesh.visible||!mesh.geometry?.attributes?.position)return;mesh.skeleton.update();const position=mesh.geometry.attributes.position,skinIndex=mesh.geometry.attributes.skinIndex,skinWeight=mesh.geometry.attributes.skinWeight;for(let i=0;i<position.count;i++){if(skinIndex&&skinWeight){let eligible=false;for(let j=0;j<4;j++){const weight=skinWeight.getComponent(i,j);if(weight<.16)continue;const bone=mesh.skeleton.bones[skinIndex.getComponent(i,j)];if(/(?:Pelvis|Spine|[LR]_Thigh)$/i.test(bone?.name||'')){eligible=true;break;}}if(!eligible)continue;}point.fromBufferAttribute(position,i);mesh.applyBoneTransform(i,point);mesh.localToWorld(point);if(Math.abs(point.x-centre.x)>.29||Math.abs(point.z-centre.z)>.24||point.y<centre.y-.24||point.y>centre.y+.18)continue;samples++;if(point.y<bestY){bestY=point.y;best.copy(point);}}});
 return Number.isFinite(bestY)?{point:best.clone(),hipCentre:centre,samples}:null;
}
export function fitDuvetOverFeet(duvet,actors,margin=.04){
 const position=duvet.geometry.attributes.position,stored=duvet.geometry.userData.restDuvetBasePositions;
 if(stored?.length===position.array.length)position.array.set(stored);else duvet.geometry.userData.restDuvetBasePositions=position.array.slice();
 position.needsUpdate=true;duvet.updateWorldMatrix(true,false);const envelopes=[];
 for(const actor of actors){
  actor.updateMatrixWorld(true);
  for(const side of ['L','R']){
   const footCentre=worldPosition(rigBone(actor,side+' Foot')),min=new THREE.Vector3(Infinity,Infinity,Infinity),max=new THREE.Vector3(-Infinity,-Infinity,-Infinity),point=new THREE.Vector3();let samples=0;
   actor.userData.model.traverse(mesh=>{
    if(!mesh.isSkinnedMesh||!mesh.visible||!mesh.geometry?.attributes?.position)return;
    mesh.skeleton.update();const position=mesh.geometry.attributes.position,skinIndex=mesh.geometry.attributes.skinIndex,skinWeight=mesh.geometry.attributes.skinWeight;
    for(let i=0;i<position.count;i++){
     let eligible=false;for(let j=0;j<4;j++){if((skinWeight?.getComponent(i,j)??0)<.12)continue;const bone=mesh.skeleton.bones[skinIndex.getComponent(i,j)],name=bone?.name||'';if(name.includes(`_${side}_`)&&/(?:Foot|Toe|Calf)$/i.test(name)){eligible=true;break;}}
     if(!eligible)continue;point.fromBufferAttribute(position,i);mesh.applyBoneTransform(i,point);mesh.localToWorld(point);
     if(Math.abs(point.x-footCentre.x)>.23||point.y>footCentre.y+.22||point.y<footCentre.y-.16||Math.abs(point.z-footCentre.z)>.34)continue;
     min.min(point);max.max(point);samples++;
    }
   });
   if(samples)envelopes.push({actor:actor.userData.name,side,min,max,samples});
  }
 }
 if(!envelopes.length)return {feet:[],union:null};
 const unionMin=new THREE.Vector3(Infinity,Infinity,Infinity),unionMax=new THREE.Vector3(-Infinity,-Infinity,-Infinity);
 for(const box of envelopes){unionMin.min(box.min);unionMax.max(box.max);}
 duvet.geometry.computeBoundingBox();const baseBounds=duvet.geometry.boundingBox,parameters=duvet.geometry.parameters||{};
 const cellX=(baseBounds.max.x-baseBounds.min.x)/(parameters.widthSegments||48),cellZ=(baseBounds.max.z-baseBounds.min.z)/(parameters.heightSegments||40),gridPad=Math.hypot(cellX,cellZ);
 const minX=unionMin.x-gridPad,maxX=unionMax.x+gridPad,minZ=unionMin.z-gridPad,maxZ=unionMax.z+gridPad,transition=gridPad*3.25;
 const centreX=(minX+maxX)*.5,centreZ=(minZ+maxZ)*.5,halfX=Math.max((maxX-minX)*.5,.001),halfZ=Math.max((maxZ-minZ)*.5,.001);
 const world=new THREE.Vector3(),target=new THREE.Vector3();
 for(let i=0;i<position.count;i++){
  world.fromBufferAttribute(position,i);duvet.localToWorld(world);let raised=position.getY(i);
  const dx=Math.max(minX-world.x,0,world.x-maxX),dz=Math.max(minZ-world.z,0,world.z-maxZ),distance=Math.hypot(dx,dz);if(distance>transition)continue;
  const influence=1-THREE.MathUtils.smoothstep(distance,0,transition),nx=(world.x-centreX)/halfX,nz=(world.z-centreZ)/halfZ;
  const dome=.018*Math.max(0,1-nx*nx)*Math.max(0,1-nz*nz);
  target.set(world.x,unionMax.y+margin+dome,world.z);duvet.worldToLocal(target);raised=Math.max(raised,THREE.MathUtils.lerp(position.getY(i),target.y,influence));
  position.setY(i,raised);
 }
 position.needsUpdate=true;duvet.geometry.computeVertexNormals();duvet.geometry.computeBoundingBox();duvet.geometry.computeBoundingSphere();
 return {feet:envelopes.map(box=>({actor:box.actor,side:box.side,min:box.min.toArray(),max:box.max.toArray(),samples:box.samples})),union:{min:unionMin.toArray(),max:unionMax.toArray(),paddedMin:[minX,unionMin.y,minZ],paddedMax:[maxX,unionMax.y,maxZ],margin,gridPad,transition}};
}
export function createSupportPillowGeometry(width=.56,height=.16,depth=.82){
 const shape=new THREE.Shape(),x=-width/2,y=-height/2,r=Math.min(.065,width*.14,height*.42);shape.moveTo(x+r,y);shape.lineTo(x+width-r,y);shape.quadraticCurveTo(x+width,y,x+width,y+r);shape.lineTo(x+width,y+height-r);shape.quadraticCurveTo(x+width,y+height,x+width-r,y+height);shape.lineTo(x+r,y+height);shape.quadraticCurveTo(x,y+height,x,y+height-r);shape.lineTo(x,y+r);shape.quadraticCurveTo(x,y,x+r,y);
 const geometry=new THREE.ExtrudeGeometry(shape,{depth,steps:8,curveSegments:6,bevelEnabled:true,bevelSegments:3,bevelSize:.018,bevelThickness:.018});geometry.translate(0,0,-depth/2);const position=geometry.attributes.position;for(let i=0;i<position.count;i++){const px=position.getX(i),py=position.getY(i),pz=position.getZ(i),centre=(1-Math.min(1,(px/(width*.5))**2))*(1-Math.min(1,(pz/(depth*.5))**2));position.setY(i,py-Math.sign(py)*height*.045*centre);}position.needsUpdate=true;geometry.computeVertexNormals();geometry.computeBoundingBox();geometry.computeBoundingSphere();return geometry;
}
export function createRestDuvetGeometry({width=1.71,length=1.21,mattressWidth=1.47,sideDrop=.28,footDrop=.30,mattressFront=null,mattressTop=null,frontClearance=.025}={}){
 const geometry=new THREE.PlaneGeometry(width,length,48,40);geometry.rotateX(-Math.PI/2);
 const halfWidth=width/2,halfLength=length/2,mattressHalf=mattressWidth/2;
 const points=geometry.attributes.position;
 for(let i=0;i<points.count;i++){
  const x=points.getX(i),z=points.getZ(i),towardWaist=THREE.MathUtils.smoothstep(z,-halfLength*.96,halfLength*.96);
  const his=Math.exp(-Math.pow((x-.23)/.25,2)),hers=Math.exp(-Math.pow((x+.23)/.23,2));
  const silhouettes=(.140+.035*towardWaist)*(his+hers*.92),centerSeam=.020*Math.exp(-Math.pow(x/.11,2));
  // The feet sit in the lower third. Compact folds clear the shoes, then the
  // foot edge drops below them instead of continuing as a horizontal shelf.
  const toeCentre=-length*.12,toeFold=.145*Math.exp(-Math.pow((z-toeCentre)/(length*.125),2))*(Math.exp(-Math.pow((x-.23)/.16,2))+.94*Math.exp(-Math.pow((x+.23)/.16,2)));
  const folds=.010*Math.sin(z*17+x*6)+.006*Math.sin(x*31-z*8);
  const sideHang=sideDrop*Math.pow(THREE.MathUtils.smoothstep(Math.abs(x),mattressHalf-.025,halfWidth),1.35);
  const footDrapeSpan=Math.min(.23,length*.22),footDrape=1-THREE.MathUtils.smoothstep(z,-halfLength,-halfLength+footDrapeSpan);
  const footHang=footDrop*Math.pow(footDrape,1.35);
  const edgeHang=Math.max(sideHang,footHang);
  const upperEdge=THREE.MathUtils.smoothstep(z,halfLength*.72,halfLength),scallop=.055*upperEdge*(Math.exp(-Math.pow((x-.23)/.26,2))+Math.exp(-Math.pow((x+.23)/.26,2)));
  const waistRoll=.032*upperEdge,localY=silhouettes+toeFold-centerSeam+folds+waistRoll-edgeHang;
  let localZ=z+scallop;
  if(footDrape>0&&Number.isFinite(mattressFront)&&Number.isFinite(mattressTop)){
   const frontLimit=mattressFront-frontClearance,curve=1-THREE.MathUtils.smoothstep(localY,mattressTop,mattressTop+.045);
   if(localZ>frontLimit&&curve>0)localZ=THREE.MathUtils.lerp(localZ,frontLimit,curve);
   if(localY<=mattressTop)localZ=Math.min(localZ,frontLimit);
  }
  points.setZ(i,localZ);points.setY(i,localY);
 }
 points.needsUpdate=true;geometry.computeVertexNormals();geometry.computeBoundingBox();geometry.computeBoundingSphere();return geometry;
}
