import * as THREE from './vendor/three.module.js';
import {poseArm,poseLeg,rigBone,samplePelvisSurface,turnJointWorld,worldPosition} from './couple-pose-helper.js';

const clamp=THREE.MathUtils.clamp;
const smooth=t=>t*t*(3-2*t);
const OWNED='family-activity-prop';
const soleVertexCache=new WeakMap();

function markOwned(mesh){
 mesh.userData.familyActivityOwned=true;mesh.userData.ownedGeometry=true;mesh.castShadow=true;mesh.receiveShadow=true;return mesh;
}
function material(color,roughness=.78){return new THREE.MeshStandardMaterial({color,roughness,metalness:.02});}
function makeBook(){
 const group=new THREE.Group();group.name=OWNED+'-book';group.userData.familyActivityOwned=true;
 const cover=material('#6f4e3c',.7),paper=material('#efe4c6',.92),ink=material('#766d5d',.95);
 for(const side of [-1,1]){const page=markOwned(new THREE.Mesh(new THREE.BoxGeometry(.205,.012,.27),paper));page.position.set(side*.102,0,0);page.rotation.z=side*.18;group.add(page);}
 for(const side of [-1,1]){const lid=markOwned(new THREE.Mesh(new THREE.BoxGeometry(.218,.014,.286),cover));lid.position.set(side*.109,-.018,.005);lid.rotation.z=side*.22;group.add(lid);}
 const spine=markOwned(new THREE.Mesh(new THREE.BoxGeometry(.024,.035,.29),cover));spine.position.y=-.008;group.add(spine);
 for(let i=0;i<5;i++){const line=markOwned(new THREE.Mesh(new THREE.BoxGeometry(.07,.002,.006),ink));line.position.set((i%2?1:-1)*.105,.009,-.08+i*.04);group.add(line);}
 const turning=markOwned(new THREE.Mesh(new THREE.PlaneGeometry(.19,.25,5,5),paper));turning.name='turning-page';turning.position.set(.096,.014,0);turning.rotation.x=-Math.PI/2;turning.geometry.translate(-.095,0,0);group.add(turning);
 // A book that is actually being read sits above the lap on a steep angle.
 // The old shallow tilt read as a second table top from every high camera.
 group.scale.setScalar(.84);group.position.set(0,1.25,.32);group.rotation.x=-.78;return group;
}
function makeWateringCan(){
 const group=new THREE.Group();group.name=OWNED+'-watering-can';group.userData.familyActivityOwned=true;
 const green=material('#66806f',.55),dark=material('#3e5148',.62);
 const part=(geometry,mat,x,y,z)=>{const mesh=markOwned(new THREE.Mesh(geometry,mat));mesh.position.set(x,y,z);group.add(mesh);return mesh;};
 const pipe=(from,to,radius,mat)=>{const vector=to.clone().sub(from),mesh=part(new THREE.CylinderGeometry(radius,radius,vector.length(),12),mat,0,0,0);mesh.position.copy(from).add(to).multiplyScalar(.5);mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),vector.normalize());return mesh;};
 part(new THREE.CylinderGeometry(.115,.13,.22,20),green,0,0,0);
 part(new THREE.CylinderGeometry(.065,.065,.008,16),dark,0,.113,0);
 const tip=new THREE.Vector3(0,.045,.36);
 pipe(new THREE.Vector3(0,-.015,.09),tip,.026,green);
 const rose=part(new THREE.CylinderGeometry(.048,.036,.035,14),dark,tip.x,tip.y,tip.z);rose.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),new THREE.Vector3(0,-.38,1).normalize());
 // A bridge handle gives each hand a real, separate contact across the back.
 for(const x of [-.16,.16])pipe(new THREE.Vector3(x*.68,.05,-.04),new THREE.Vector3(x,.15,-.105),.014,dark);
 pipe(new THREE.Vector3(-.19,.15,-.105),new THREE.Vector3(.19,.15,-.105),.018,dark);
 const stream=part(new THREE.CylinderGeometry(.004,.006,1,7),new THREE.MeshStandardMaterial({color:'#a9d6d9',transparent:true,opacity:.6,roughness:.35}),0,0,0);stream.name='watering-stream';stream.castShadow=false;stream.visible=false;
 group.userData.nozzle=tip.toArray();group.position.set(0,1.05,.38);return group;
}
function disposeProp(prop){
 if(!prop)return;prop.removeFromParent();prop.traverse(o=>{if(!o.isMesh)return;o.geometry?.dispose();if(Array.isArray(o.material))o.material.forEach(m=>m.dispose());else o.material?.dispose();});
}
function delta(actor,label,euler,weight=1){
 const bone=rigBone(actor,label);if(!bone||weight<=0)return;
 const q=new THREE.Quaternion().setFromEuler(euler),weighted=new THREE.Quaternion().slerp(q,clamp(weight,0,1));bone.quaternion.multiply(weighted);
}
function blink(actor,amount){
 let found=0;actor.userData.model.traverse(o=>{if(!o.morphTargetDictionary||!o.morphTargetInfluences)return;for(const [name,index] of Object.entries(o.morphTargetDictionary)){if(/blink|eye.?close|eyes.?closed/i.test(name)){o.morphTargetInfluences[index]=amount;found++;}}});return found;
}
function localWorld(actor,x,y,z){return actor.localToWorld(new THREE.Vector3(x,y,z));}
function surfaceDetails(actor,activity){
 const contact=activity.contact||{},furniture=contact.objectName&&actor.parent?.getObjectByName(contact.objectName),surface=furniture&&(contact.surfaceName?furniture.getObjectByName(contact.surfaceName):null);
 const box=surface?new THREE.Box3().setFromObject(surface):null;
 let top=box?.max.y??contact.y??null,supportSurface=surface;
 // The visible quilt lies above the mattress. A resting actor sits on that
 // actual surface; solving against the hidden mattress buries hips and feet.
 if(activity.type==='sleep'&&furniture&&box){
  furniture.updateWorldMatrix(true,true);const ray=new THREE.Raycaster(new THREE.Vector3(contact.x+(activity.slotOffset||0),box.max.y+1,contact.z),new THREE.Vector3(0,-1,0));
  const hit=ray.intersectObjects(furniture.children,true).find(hit=>hit.point.y>=box.max.y-.01&&hit.point.y<box.max.y+.3&&!/pillow/i.test(hit.object.name));
  if(hit){top=hit.point.y;supportSurface=hit.object;}
 }
 const wp=surface?.userData.familySurface?.waterPoint,waterPoint=wp?surface.localToWorld(new THREE.Vector3(wp.x,wp.y,wp.z)):null;
 return {contact,furniture,surface,box,top,supportSurface,waterPoint};
}
function actorDirection(actor,x,y,z){return new THREE.Vector3(x,y,z).transformDirection(actor.matrixWorld);}
// This Biped rig's anatomical left lies on actor +X. Derive the sign from
// the attachment positions rather than treating screen-left as body-left.
function anatomicalSide(actor,side,region='UpperArm'){
 const a=rigBone(actor,'L '+region),b=rigBone(actor,'R '+region);if(!a||!b)return side==='L'?1:-1;
 const left=actor.worldToLocal(worldPosition(a)),right=actor.worldToLocal(worldPosition(b));
 const sign=Math.sign(left.x-right.x)||1;return side==='L'?sign:-sign;
}
function relaxActivityHand(actor,side,{curl=.2}={}){
 // Both source finger chains flex about local +Z; their spread along Z is
 // mirrored, but their flexion axis is not.
 for(let finger=1;finger<=4;finger++)for(const [suffix,amount] of [['',.075],['1',.115],['2',.075]]){
  const joint=rigBone(actor,side+' Finger'+finger+suffix);if(joint)joint.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),amount*curl));
 }
 actor.updateMatrixWorld(true);
}
function aimJointAt(joint,end,target,weight,maxRadians=2.7){
 if(!joint||!end||weight<=0)return;joint.updateWorldMatrix(true,true);const origin=worldPosition(joint),from=worldPosition(end).sub(origin),to=target.clone().sub(origin);if(from.lengthSq()<1e-8||to.lengthSq()<1e-8)return;
 const swing=new THREE.Quaternion().setFromUnitVectors(from.normalize(),to.normalize()),blended=new THREE.Quaternion().slerp(swing,clamp(weight,0,1));turnJointWorld(joint,blended,maxRadians);
}
function orientHand(actor,side,forwardWorld,planeNormalWorld,weight){
 const hand=rigBone(actor,side+' Hand'),forearm=rigBone(actor,side+' Forearm'),middle=rigBone(actor,side+' Finger2');
 if(!hand||!forearm||!middle||weight<=0)return;actor.updateMatrixWorld(true);
 const w=clamp(weight,0,1),desiredForward=forwardWorld.clone().normalize(),desiredPalm=planeNormalWorld.clone().normalize();
 // Source hand +Y is palmar on both sides. Finger cross-width has opposite
 // signs on the mirrored hands and was turning one palm inside out.
 const palm=()=>new THREE.Vector3(0,1,0).applyQuaternion(hand.getWorldQuaternion(new THREE.Quaternion()));
 const angleAround=(from,to,axis)=>{from=from.clone().addScaledVector(axis,-from.dot(axis));to=to.clone().addScaledVector(axis,-to.dot(axis));if(from.lengthSq()<1e-8||to.lengthSq()<1e-8)return 0;from.normalize();to.normalize();return Math.atan2(axis.dot(from.clone().cross(to)),clamp(from.dot(to),-1,1));};
 const foreAxis=worldPosition(hand).sub(worldPosition(forearm)).normalize(),pronation=clamp(angleAround(palm(),desiredPalm,foreAxis),-1.4,1.4);
 turnJointWorld(forearm,new THREE.Quaternion().setFromAxisAngle(foreAxis,pronation*w));actor.updateMatrixWorld(true);
 const finger=worldPosition(middle).sub(worldPosition(hand)).normalize(),swing=new THREE.Quaternion().setFromUnitVectors(finger,desiredForward);
 turnJointWorld(hand,new THREE.Quaternion().slerp(swing,w),.7);actor.updateMatrixWorld(true);
 const aligned=worldPosition(middle).sub(worldPosition(hand)).normalize(),residual=clamp(angleAround(palm(),desiredPalm,aligned),-.25,.25);
 turnJointWorld(hand,new THREE.Quaternion().setFromAxisAngle(aligned,residual*w));actor.updateMatrixWorld(true);
}
function supportFoot(actor,side,weight){
 const foot=rigBone(actor,side+' Foot'),toe=rigBone(actor,side+' Toe0');if(!foot||!toe||weight<=0)return;
 actor.updateMatrixWorld(true);const direction=worldPosition(toe).sub(worldPosition(foot));
 const forward=new THREE.Vector3(0,0,1).applyQuaternion(actor.getWorldQuaternion(new THREE.Quaternion()));forward.y=0;
 if(direction.lengthSq()<1e-8||forward.lengthSq()<1e-8)return;
 const correction=new THREE.Quaternion().setFromUnitVectors(direction.normalize(),forward.normalize()),blended=new THREE.Quaternion().slerp(correction,clamp(weight,0,1));
 turnJointWorld(foot,blended,1.18);
}
function soleLine(actor,side){
 actor.updateMatrixWorld(true);const foot=rigBone(actor,side+' Foot'),toeBone=rigBone(actor,side+' Toe0');if(!foot||!toeBone)return null;
 const footWorld=worldPosition(foot),toeWorld=worldPosition(toeBone),forward=toeWorld.clone().sub(footWorld);forward.y=0;if(forward.lengthSq()<1e-8)return null;forward.normalize();
 const point=new THREE.Vector3(),relative=new THREE.Vector3(),heel=new THREE.Vector3(),toe=new THREE.Vector3();let heelY=Infinity,toeY=Infinity,heelSamples=0,toeSamples=0;
 actor.userData.model.traverse(mesh=>{if(!mesh.isSkinnedMesh||!mesh.visible||!mesh.geometry?.attributes?.position)return;mesh.skeleton.update();const position=mesh.geometry.attributes.position,skinIndex=mesh.geometry.attributes.skinIndex,skinWeight=mesh.geometry.attributes.skinWeight;if(!skinIndex||!skinWeight)return;let cached=soleVertexCache.get(mesh);if(!cached){cached={L:[],R:[]};for(let i=0;i<position.count;i++)for(const candidateSide of ['L','R']){for(let j=0;j<4;j++){if(skinWeight.getComponent(i,j)<.15)continue;const name=mesh.skeleton.bones[skinIndex.getComponent(i,j)]?.name||'';if(name.includes(`_${candidateSide}_`)&&/(?:Foot|Toe)/i.test(name)){cached[candidateSide].push(i);break;}}}soleVertexCache.set(mesh,cached);}for(const i of cached[side]){
   point.fromBufferAttribute(position,i);mesh.applyBoneTransform(i,point);mesh.localToWorld(point);relative.copy(point).sub(footWorld);const along=relative.dot(forward),lateral=relative.clone().addScaledVector(forward,-along).length();if(lateral>.18)continue;
   if(along<.035&&along>-.23){heelSamples++;if(point.y<heelY){heelY=point.y;heel.copy(point);}}
   if(along>.075&&along<.36){toeSamples++;if(point.y<toeY){toeY=point.y;toe.copy(point);}}
  }});
 return Number.isFinite(heelY)&&Number.isFinite(toeY)?{heel,toe,heelSamples,toeSamples}:null;
}
function flattenSole(actor,side,weight){
 const line=soleLine(actor,side),foot=rigBone(actor,side+' Foot');if(!line||!foot||weight<=0)return;
 const forward=line.toe.clone().sub(line.heel),run=Math.hypot(forward.x,forward.z);if(run<.04)return;
 const rise=line.toe.y-line.heel.y,axis=actorDirection(actor,1,0,0).normalize(),angle=clamp(Math.atan2(rise,run),-.55,.55);
 turnJointWorld(foot,new THREE.Quaternion().setFromAxisAngle(axis,angle*clamp(weight,0,1)),.62);
}
function applySit(actor,weight,time,state){
 // Resolve the source rig in its own bone basis: thighs aim at an explicit
 // forward knee at calf-length above the floor, then calves aim almost
 // vertically at the sole target. This guarantees a visible supported thigh
 // instead of relying on a low IK pole and reach caps.
 actor.updateMatrixWorld(true);const forward=actorDirection(actor,0,0,1);forward.y=0;forward.normalize();
 for(const side of ['L','R']){
  const thigh=rigBone(actor,side+' Thigh'),calf=rigBone(actor,side+' Calf'),foot=rigBone(actor,side+' Foot');if(!thigh||!calf||!foot)continue;
  const hip=worldPosition(thigh),upperLength=hip.distanceTo(worldPosition(calf)),lowerLength=worldPosition(calf).distanceTo(worldPosition(foot)),soleY=.103;
  const kneeY=state.activity.bedEdge?hip.y-.025:soleY+lowerLength*.985,drop=clamp(hip.y-kneeY,-upperLength*.7,upperLength*.7),forwardReach=Math.sqrt(Math.max(.02,upperLength*upperLength-drop*drop));
  const knee=hip.clone().addScaledVector(forward,forwardReach);knee.y=kneeY;
  const targetFoot=knee.clone().addScaledVector(forward,lowerLength*.07);targetFoot.y=state.activity.bedEdge?Math.max(soleY,kneeY-lowerLength*.985):soleY;
  aimJointAt(thigh,calf,knee,weight);actor.updateMatrixWorld(true);aimJointAt(calf,foot,targetFoot,weight);actor.updateMatrixWorld(true);
 }
 supportFoot(actor,'L',weight);supportFoot(actor,'R',weight);flattenSole(actor,'L',weight);flattenSole(actor,'R',weight);
 delta(actor,'Spine',new THREE.Euler(.055,0,.018*Math.sin(time*.35)),weight);
 delta(actor,'Spine1',new THREE.Euler(.045,0,0),weight);
 if(state.activity.type==='reading'){
  const book=state.prop;
  for(const side of ['L','R']){
   const sign=anatomicalSide(actor,side),wrist=book?book.localToWorld(new THREE.Vector3(sign*.225,-.045,-.13)):localWorld(actor,sign*.19,1.12,.25);
   poseArm(actor,side,wrist,weight,localWorld(actor,sign*.32,.96,.08),{minReach:.38,shoulder:1.65,elbow:1.95,maxReach:.985});
   if(book){const origin=book.getWorldPosition(new THREE.Vector3()),along=book.localToWorld(new THREE.Vector3(0,0,1)).sub(origin).normalize(),normal=book.localToWorld(new THREE.Vector3(0,1,0)).sub(origin).normalize();orientHand(actor,side,along,normal,weight);}
   relaxActivityHand(actor,side,{curl:.28*weight});
  }
  // Clavicles are children of Neck in this source rig. Rotate Head alone so
  // looking down cannot move the already solved shoulders and wrists.
  const head=rigBone(actor,'Head'),lookAxis=actorDirection(actor,1,0,0).normalize();if(head)turnJointWorld(head,new THREE.Quaternion().setFromAxisAngle(lookAxis,.42*clamp(weight,0,1)),.45);
 }
}
function applyPlant(actor,weight,time,state){
 const can=state.prop,contact=state.activity.contact||{};if(!can)return;
 // Establish torso and gaze before the arm solve. Reconstruct the prop frame
 // every frame so wrist error cannot accumulate into a drifting can.
 const head=rigBone(actor,'Head');if(head)turnJointWorld(head,new THREE.Quaternion().setFromAxisAngle(actorDirection(actor,1,0,0),.20*weight),.22);
 actor.updateMatrixWorld(true);
 const soilY=state.surfaceY??contact.y??.24,pitch=(soilY>1?.10:.38)+.018*Math.sin(time*1.1);
 can.rotation.set(pitch,0,0);
 const nozzleLocal=new THREE.Vector3().fromArray(can.userData.nozzle).applyQuaternion(can.quaternion);
 const localContact=Number.isFinite(contact.x)?actor.worldToLocal(new THREE.Vector3(contact.x,soilY,contact.z)):new THREE.Vector3(0,soilY,.72);
 const bodyY=Math.max(1.02,soilY-actor.position.y+.075-nozzleLocal.y);
 can.position.set(clamp(localContact.x,-.10,.10),bodyY,localContact.z-.08-nozzleLocal.z);
 actor.updateMatrixWorld(true);
 for(const side of ['L','R']){
  const sign=anatomicalSide(actor,side),wrist=can.localToWorld(new THREE.Vector3(sign*.16,.165,-.17));
  poseArm(actor,side,wrist,weight,localWorld(actor,sign*.34,Math.min(1.24,bodyY+.08),.18),{minReach:.38,shoulder:1.65,elbow:1.95,maxReach:.985});
  orientHand(actor,side,actorDirection(actor,0,-.10,1),actorDirection(actor,0,-1,-.10),weight);
  relaxActivityHand(actor,side,{curl:3.8*weight});
 }
 actor.updateMatrixWorld(true);
 const stream=can.getObjectByName('watering-stream'),start=new THREE.Vector3().fromArray(can.userData.nozzle),end=can.worldToLocal(new THREE.Vector3(contact.x??actor.position.x,soilY+.004,contact.z??actor.position.z));
 if(stream){const length=start.distanceTo(end);stream.visible=weight>.8&&length>.02;stream.position.copy(start).add(end).multiplyScalar(.5);stream.scale.y=length;stream.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),end.sub(start).normalize());}
}
function applyStandingGesture(actor,weight,time,type){
 const cycle=Math.sin(time*1.15),poses={
  cook:[[-.2,1.02,.43+.025*cycle],[.18,1.08,.39-.025*cycle]],
  tidy:[[-.22,.94,.39+.02*cycle],[.2,1.04,.43-.02*cycle]],
  repair:[[-.21,1.01,.41+.018*cycle],[.19,.94,.37-.018*cycle]],
  tank:[[-.2,1.08,.44+.018*cycle],[.2,1.08,.41-.018*cycle]],
 },targets=poses[type]||poses.tidy;
 for(const [side,index] of [['L',0],['R',1]]){const sign=anatomicalSide(actor,side),target=targets[index];poseArm(actor,side,localWorld(actor,sign*Math.abs(target[0]),target[1],target[2]),weight,localWorld(actor,sign*.38,1.03,.23),{minReach:.54,shoulder:1.34,elbow:1.5,maxReach:.97});}
 const fingers=actorDirection(actor,0,-.16,1),handPlane=new THREE.Vector3(0,-1,0);orientHand(actor,'L',fingers,handPlane,weight);orientHand(actor,'R',fingers,handPlane,weight);relaxActivityHand(actor,'L',{curl:.16*weight});relaxActivityHand(actor,'R',{curl:.16*weight});
 delta(actor,'Spine',new THREE.Euler(.045,0,.025*cycle),weight);delta(actor,'Head',new THREE.Euler(.035,.04*Math.sin(time*.3),0),weight);
}
function applyCook(actor,weight,time,state){
 const hob=actor.parent?.getObjectByName('kitchen-hob');if(!hob){applyStandingGesture(actor,weight,time,'cook');return;}
 hob.updateWorldMatrix(true,false);const cycle=time*1.15;delta(actor,'Spine',new THREE.Euler(.07,0,0),weight);delta(actor,'Head',new THREE.Euler(.06,0,0),weight);actor.updateMatrixWorld(true);
 const tip=hob.localToWorld(new THREE.Vector3(.14+.045*Math.sin(cycle),1.40,.055*Math.cos(cycle))),wrist=tip.clone().add(new THREE.Vector3(.12,.12,0)),support=hob.localToWorld(new THREE.Vector3(.33,1.30,-.17));
 for(const [side,target] of [['L',support],['R',wrist]]){const sign=anatomicalSide(actor,side);poseArm(actor,side,target,weight,localWorld(actor,sign*.32,1.10,.22),{minReach:.30,maxReach:.985,shoulder:1.6,elbow:2.1});orientHand(actor,side,side==='R'?tip.clone().sub(target).normalize():actorDirection(actor,0,0,1),new THREE.Vector3(0,-1,0),weight);relaxActivityHand(actor,side,{curl:5.0*weight});}
 actor.updateMatrixWorld(true);const hand=rigBone(actor,'R Hand'),origin=hand?worldPosition(hand):wrist;
 if(state.prop){state.prop.position.copy(actor.worldToLocal(origin.clone()));state.prop.scale.y=origin.distanceTo(tip)/.19;const axis=origin.clone().sub(tip).normalize(),q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),axis);state.prop.quaternion.copy(actor.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(q));}
}
function applySleep(actor,weight,time,state){
 const breath=.5+.5*Math.sin(time*.85);
 const contact=state.activity.contact||{},surface=state.surfaceY??contact.y??.66,footZ=(contact.z??actor.position.z)-.72;
 for(const side of ['L','R']){const hip=worldPosition(rigBone(actor,side+' Thigh')),offset=hip.x-actor.position.x,target=new THREE.Vector3(hip.x,surface+.095,footZ);poseLeg(actor,side,target,weight,hip.clone().add(new THREE.Vector3(offset,.24,-.22)),{minReach:.55,maxReach:.96,shoulder:1.48,elbow:1.72});actor.updateMatrixWorld(true);const foot=rigBone(actor,side+' Foot'),toe=rigBone(actor,side+' Toe0');if(foot&&toe){const footPoint=worldPosition(foot),toeTarget=footPoint.clone().add(new THREE.Vector3(0,0,-.2));aimJointAt(foot,toe,toeTarget,weight,1.7);}}
 // Source spine +X runs along the torso: local Euler X twisted the back,
 // rather than flexing it. Keep the resting torso neutral and breathe gently.
 delta(actor,'Spine1',new THREE.Euler(0,0,.008*breath),weight);
 const head=rigBone(actor,'Head');if(head){const face=new THREE.Vector3(0,1,0).applyQuaternion(head.getWorldQuaternion(new THREE.Quaternion())),up=new THREE.Vector3(0,1,0);turnJointWorld(head,new THREE.Quaternion().slerp(new THREE.Quaternion().setFromUnitVectors(face.normalize(),up),weight),.65);}
 actor.updateMatrixWorld(true);const chest=worldPosition(rigBone(actor,'Spine1')||rigBone(actor,'Spine'));
 for(const side of ['L','R']){const shoulder=worldPosition(rigBone(actor,side+' UpperArm')),outward=Math.sign(shoulder.x-actor.position.x)||1,target=new THREE.Vector3(shoulder.x+outward*.07,surface+.035,chest.z-.19),pole=shoulder.clone().add(new THREE.Vector3(outward*.18,-.06,-.18));poseArm(actor,side,target,weight,pole,{minReach:.36,maxReach:.91,shoulder:1.8,elbow:2.0});actor.updateMatrixWorld(true);orientHand(actor,side,new THREE.Vector3(0,0,-1),new THREE.Vector3(0,-1,0),weight);}
 relaxActivityHand(actor,'L',{curl:.32*weight});relaxActivityHand(actor,'R',{curl:.32*weight});blink(actor,weight);
}
function resetBlink(actor){blink(actor,0);}
function sampleBodySupport(actor,region){
 const spec=region==='head'?{pattern:/Head$/,centre:'Head',radius:.25}:region==='pelvis'?{pattern:/Pelvis$/,centre:'Pelvis',radius:.25}:{pattern:/Spine[012]?$/,centre:'Spine1',radius:.32};
 actor.updateMatrixWorld(true);const bone=rigBone(actor,spec.centre);if(!bone)return null;
 const centre=worldPosition(bone),point=new THREE.Vector3(),best=new THREE.Vector3();let low=Infinity,samples=0;
 actor.userData.model.traverse(mesh=>{
  if(!mesh.isSkinnedMesh||!mesh.visible||/opacity/i.test(mesh.material?.name||''))return;
  const position=mesh.geometry.attributes.position,skinIndex=mesh.geometry.attributes.skinIndex,skinWeight=mesh.geometry.attributes.skinWeight;if(!skinIndex||!skinWeight)return;mesh.skeleton.update();
  for(let i=0;i<position.count;i++){let supportWeight=0;for(let j=0;j<4;j++)if(spec.pattern.test(mesh.skeleton.bones[skinIndex.getComponent(i,j)]?.name||''))supportWeight+=skinWeight.getComponent(i,j);if(supportWeight<.65)continue;
   point.fromBufferAttribute(position,i);mesh.applyBoneTransform(i,point);mesh.localToWorld(point);if(point.distanceTo(centre)>spec.radius)continue;samples++;if(point.y<low){low=point.y;best.copy(point);}
  }
 });
 return Number.isFinite(low)?{point:best,samples}:null;
}
function sampleRegion(actor,bonePattern,centreLabel,radius=.5){
 actor.updateMatrixWorld(true);const centreBone=rigBone(actor,centreLabel),centre=centreBone?worldPosition(centreBone):actor.position.clone(),point=new THREE.Vector3(),best=new THREE.Vector3();let bestY=Infinity,samples=0;
 actor.userData.model.traverse(mesh=>{if(!mesh.isSkinnedMesh||!mesh.visible||!mesh.geometry?.attributes?.position)return;mesh.skeleton.update();const position=mesh.geometry.attributes.position,skinIndex=mesh.geometry.attributes.skinIndex,skinWeight=mesh.geometry.attributes.skinWeight;if(!skinIndex||!skinWeight)return;for(let i=0;i<position.count;i++){let eligible=false;for(let j=0;j<4;j++){if(skinWeight.getComponent(i,j)<.12)continue;const bone=mesh.skeleton.bones[skinIndex.getComponent(i,j)];if(bonePattern.test(bone?.name||'')){eligible=true;break;}}if(!eligible)continue;point.fromBufferAttribute(position,i);mesh.applyBoneTransform(i,point);mesh.localToWorld(point);if(point.distanceTo(centre)>radius)continue;samples++;if(point.y<bestY){bestY=point.y;best.copy(point);}}});return Number.isFinite(bestY)?{point:best,samples}:null;
}
// A seat contacts the rear pelvis/garment panel, not whichever thigh vertex is
// lowest after the legs bend.  Keep this sample pelvis-dominant and behind the
// hip centre in actor space so calibration remains stable across knee poses.
function sampleSeatContact(actor){
 actor.updateMatrixWorld(true);const pelvis=rigBone(actor,'Pelvis');if(!pelvis)return null;
 const centre=worldPosition(pelvis),centreLocal=actor.worldToLocal(centre.clone()),point=new THREE.Vector3(),local=new THREE.Vector3(),best=new THREE.Vector3();let bestY=Infinity,samples=0;
 actor.userData.model.traverse(mesh=>{if(!mesh.isSkinnedMesh||!mesh.visible||!mesh.geometry?.attributes?.position)return;mesh.skeleton.update();const position=mesh.geometry.attributes.position,skinIndex=mesh.geometry.attributes.skinIndex,skinWeight=mesh.geometry.attributes.skinWeight;if(!skinIndex||!skinWeight)return;for(let i=0;i<position.count;i++){
   let pelvisWeight=0,thighWeight=0;for(let j=0;j<4;j++){const weight=skinWeight.getComponent(i,j),name=mesh.skeleton.bones[skinIndex.getComponent(i,j)]?.name||'';if(/Pelvis|Spine$/i.test(name))pelvisWeight+=weight;if(/[LR]_Thigh$/i.test(name))thighWeight+=weight;}
   if(pelvisWeight<.5||thighWeight>.5)continue;point.fromBufferAttribute(position,i);mesh.applyBoneTransform(i,point);mesh.localToWorld(point);local.copy(point);actor.worldToLocal(local);
   if(Math.abs(local.x-centreLocal.x)>.27||local.z>centreLocal.z+.055||local.z<centreLocal.z-.27||point.y<centre.y-.27||point.y>centre.y+.08)continue;
   samples++;if(point.y<bestY){bestY=point.y;best.copy(point);}
  }});
 return Number.isFinite(bestY)?{point:best,hipCentre:centre,samples}:null;
}

export function createFamilyActivityPerformer(){
 const states=new WeakMap(),reservations=new Map();
 function begin(actor,activity,clock){
  if(activity.type==='plant'&&!activity.contact){
   const contacts=actor.parent?.children.find(child=>child.userData.familyActivityContacts)?.userData.familyActivityContacts;
   if(contacts?.plant)activity={...activity,contact:contacts.plant};
  }
  const key=activity.anchorKey||activity.id;
  if(key&&reservations.has(key)&&reservations.get(key)!==actor)return false;
  if(key)reservations.set(key,actor);
  const entry={x:actor.position.x,y:actor.position.y,z:actor.position.z,quaternion:actor.quaternion.clone()};
  const surface=surfaceDetails(actor,activity);
  if(activity.type==='plant'&&surface.waterPoint){const point=surface.waterPoint;activity={...activity,contact:{...activity.contact,x:point.x,y:point.y,z:point.z}};surface.contact=activity.contact;surface.top=point.y;}
  const state={activity,key,entry,phase:'settling',phaseTime:0,clock,prop:null,ending:false,surfaceY:surface.top,surface,calibrated:false};
  if(activity.type==='reading')state.prop=makeBook();
  if(activity.type==='cook'){const spoon=new THREE.Group();spoon.name=OWNED+'-cooking-spoon';const wood=material('#ae8560');const handle=markOwned(new THREE.Mesh(new THREE.CylinderGeometry(.006,.006,.18,8),wood));handle.position.y=-.09;spoon.add(handle);const bowl=markOwned(new THREE.Mesh(new THREE.SphereGeometry(.022,12,8),wood));bowl.scale.set(1,.4,1.4);bowl.position.y=-.19;spoon.add(bowl);state.prop=spoon;}
  if(activity.type==='plant')state.prop=makeWateringCan();
  if(state.prop)actor.add(state.prop);
  state.target=makeTarget(actor,activity,state.surfaceY);
  if(activity.type==='sleep'&&surface.box){const box=surface.box,side=entry.x<(box.min.x+box.max.x)/2?-1:1,edgeX=side<0?box.min.x+.16:box.max.x-.16,yaw=side*Math.PI/2;state.bedSit={...state,activity:{...activity,type:'sitting',bedEdge:true},target:{x:edgeX,y:0,z:activity.contact.z-.12,quaternion:new THREE.Quaternion().setFromEuler(new THREE.Euler(0,yaw,0))}};}
  states.set(actor,state);publish(actor,state,0);return true;
 }
 function requestEnd(actor,options){
  const state=states.get(actor);if(!state)return true;
  if(!state.ending||(state.exitBlocked&&options)){
   state.exitPoseWeight=state.ending?(state.exitPoseWeight??1)*(1-smooth(clamp(state.phaseTime/state.exitDuration,0,1))):1;
   state.bedExitSittingOnly=!!state.bedSit&&state.phase==='settling'&&state.phaseTime<1.5;state.bedExitSitWeight=state.bedExitSittingOnly?smooth(clamp(state.phaseTime/1.5,0,1)):1;
   state.exitDuration=(state.activity.type==='sleep'?(state.bedExitSittingOnly?1.5:3.4):(state.activity.type==='reading'||state.activity.type==='sitting'?1.65:1.25))*state.exitPoseWeight;
   state.exitDuration=Math.max(.35,state.exitDuration);
   state.ending=true;state.phase='standing';state.phaseTime=0;state.exitBlocked=false;
   state.exit={x:actor.position.x,y:actor.position.y,z:actor.position.z,quaternion:actor.quaternion.clone()};
   state.exitGoal=options?.landing?{...state.entry,x:options.landing[0],z:options.landing[1]}:state.entry;
   state.exitCanStep=options?.canStep;
  }
  return false;
 }
 function makeTarget(actor,a,resolvedSurface){
  const c=a.contact||{},groundSource=actor.parent?.children.find(child=>child.userData.groundSupportHeight)||actor.parent,groundY=(x,z)=>groundSource?.userData.groundSupportHeight?.(x,z)??0;
  if(a.type==='sleep'||a.type==='sleeping'||a.type==='bed'){
   const side=a.slotOffset||0,target={x:c.x+side,y:0,z:c.z-.79,quaternion:new THREE.Quaternion().setFromEuler(new THREE.Euler(1.56,Math.PI,0,'XYZ'))};
   const savedPosition=actor.position.clone(),savedQuaternion=actor.quaternion.clone();actor.position.set(target.x,0,target.z);actor.quaternion.copy(target.quaternion);actor.updateMatrixWorld(true);
   const left=rigBone(actor,'L Thigh'),right=rigBone(actor,'R Thigh');if(left&&right){const centre=worldPosition(left).add(worldPosition(right)).multiplyScalar(.5);target.y=(resolvedSurface??c.y??.66)+.14-centre.y;}
   actor.position.copy(savedPosition);actor.quaternion.copy(savedQuaternion);actor.updateMatrixWorld(true);return target;
  }
  if(a.type==='reading'||a.type==='sitting'){
   const yaw=c.yaw??a.yaw??0,forward=new THREE.Vector3(Math.sin(yaw),0,Math.cos(yaw));
   // Move the hips just in front of the back cushion.  Contact height is solved
   // from the posed skin below instead of a character-specific root offset.
   return {x:c.x+forward.x*.17,y:0,z:c.z+forward.z*.17,quaternion:new THREE.Quaternion().setFromEuler(new THREE.Euler(0,yaw,0))};
  }
  if(a.type==='plant'&&Number.isFinite(c.x)&&Number.isFinite(c.z)){
   const dx=c.x-a.x,dz=c.z-a.z,distance=Math.hypot(dx,dz),step=clamp(distance-.80,-.24,.85),scale=distance>1e-6?step/distance:0;
   return {x:a.x+dx*scale,y:groundY(a.x+dx*scale,a.z+dz*scale),z:a.z+dz*scale,quaternion:new THREE.Quaternion().setFromEuler(new THREE.Euler(0,c.yaw??a.yaw??0,0))};
  }
  return {x:a.x,y:groundY(a.x,a.z),z:a.z,quaternion:new THREE.Quaternion().setFromEuler(new THREE.Euler(0,a.yaw||0,0))};
 }
 function calibrateTarget(actor,state){
  const type=state.activity.type;if(!['reading','sitting','sleep'].includes(type)||!Number.isFinite(state.surfaceY))return;
  const savedPosition=actor.position.clone(),savedQuaternion=actor.quaternion.clone(),rig=[];
  actor.userData.model.traverse(item=>{if(item.isBone)rig.push([item,item.position.clone(),item.quaternion.clone()]);});
  actor.position.set(state.target.x,state.target.y,state.target.z);actor.quaternion.copy(state.target.quaternion);actor.updateMatrixWorld(true);applyPose(actor,state,1,state.clock);
  if(type==='reading'||type==='sitting'){
   const pelvis=sampleSeatContact(actor);if(pelvis){const correction=state.surfaceY-.008-pelvis.point.y;state.target.y+=correction;state.calibration={sample:pelvis.point.toArray(),samples:pelvis.samples,correction,targetY:state.target.y};}
  }else{
   // Solve two actual rear-body support points. Distance-to-box returns zero
   // anywhere inside the pillow and cannot establish contact with its top.
   const pillowBoxes=(state.activity.contact?.pillows||[]).map(name=>state.surface.furniture?.getObjectByName(name)).filter(Boolean).map(item=>new THREE.Box3().setFromObject(item));
   const pillow=pillowBoxes.sort((a,b)=>Math.abs(a.getCenter(new THREE.Vector3()).x-state.target.x)-Math.abs(b.getCenter(new THREE.Vector3()).x-state.target.x))[0];
   let pitch=1.56;
   for(let pass=0;pass<4;pass++){
    for(const [item,position,quaternion] of rig){item.position.copy(position);item.quaternion.copy(quaternion);}
    state.target.quaternion.setFromEuler(new THREE.Euler(pitch,Math.PI,0,'XYZ'));actor.position.set(state.target.x,state.target.y,state.target.z);actor.quaternion.copy(state.target.quaternion);actor.updateMatrixWorld(true);applyPose(actor,state,1,state.clock);
    const pelvis=sampleBodySupport(actor,'pelvis'),head=sampleBodySupport(actor,'head');if(!pelvis)break;
    const correction=state.surfaceY+.006-pelvis.point.y;state.target.y+=correction;
    const headGap=head&&pillow?head.point.y+correction-pillow.max.y:null;
    state.calibration={pelvis:pelvis.point.toArray(),head:head?.point.toArray()||null,pillowTop:pillow?.max.y??null,pitch,correction,headGap,targetY:state.target.y};
    if(headGap===null||Math.abs(headGap)<.006)break;
    const span=Math.max(.3,head.point.z-pelvis.point.z);pitch=clamp(pitch+Math.atan2(headGap,span),.85,1.56);
   }
  }
  for(const [item,position,quaternion] of rig){item.position.copy(position);item.quaternion.copy(quaternion);}resetBlink(actor);actor.position.copy(savedPosition);actor.quaternion.copy(savedQuaternion);actor.updateMatrixWorld(true);
 }
 function applyPose(actor,state,weight,clock){
  const type=state.activity.type;
  if(type==='reading'||type==='sitting')applySit(actor,weight,clock,state);
  else if(type==='plant')applyPlant(actor,weight,clock,state);
  else if(type==='sleep')applySleep(actor,weight,clock,state);
  else if(type==='cook')applyCook(actor,weight,clock,state);
  else applyStandingGesture(actor,weight,clock,type);
  if(state.prop?.name.endsWith('book')){const page=state.prop.getObjectByName('turning-page');if(page)page.rotation.z=.1+.18*Math.max(0,Math.sin(clock*.34));}
  actor.updateMatrixWorld(true);
 }
 function update(actor,dt,clock){
  const state=states.get(actor);if(!state)return {active:false,done:true};
  // begin() can run while the actor still carries the previous walk frame.
  // Calibrate on the first active update, after family-life has reset the mixer
  // to its stable idle frame, so the sampled contact patch is reproducible.
  if(!state.calibrated){calibrateTarget(actor,state);if(state.bedSit)calibrateTarget(actor,state.bedSit);state.calibrated=true;}
  state.phaseTime+=dt;const target=state.target,duration=state.activity.type==='sleep'?3.4:(state.activity.type==='reading'||state.activity.type==='sitting'?1.65:1.25);
  if(state.bedSit&&(state.phase==='settling'||state.phase==='standing')){
   const edge=state.bedSit.target,ending=state.phase==='standing',progress=state.phaseTime;
   let from,to,w,sitWeight,sleepWeight;
   if(!ending){if(progress<1.5){from=state.entry;to=edge;w=smooth(clamp(progress/1.5,0,1));sitWeight=w;sleepWeight=0;state.bedPhase='sit-at-edge';}else{from=edge;to=target;w=smooth(clamp((progress-1.5)/1.9,0,1));sitWeight=1-w;sleepWeight=w;state.bedPhase='lift-legs-and-recline';}}
   else if(state.bedExitSittingOnly){from=state.exit;to=state.exitGoal||state.entry;w=smooth(clamp(progress/state.exitDuration,0,1));sitWeight=state.bedExitSitWeight*(1-w);sleepWeight=0;state.bedPhase='stand-from-edge';}
   else if(progress<1.9){from=state.exit;to=edge;w=smooth(clamp(progress/1.9,0,1));sitWeight=w;sleepWeight=1-w;state.bedPhase='sit-up-and-lower-legs';}
   else{from=edge;to=state.exitGoal||state.entry;w=smooth(clamp((progress-1.9)/1.5,0,1));sitWeight=1-w;sleepWeight=0;state.bedPhase='stand-from-edge';}
   const nx=THREE.MathUtils.lerp(from.x,to.x,w),nz=THREE.MathUtils.lerp(from.z,to.z,w);
   if(ending&&sleepWeight===0&&state.exitCanStep&&!state.exitCanStep([actor.position.x,actor.position.z],[nx,nz])){state.phaseTime-=dt;state.exitBlocked=true;applySit(actor,sitWeight,clock,state.bedSit);publish(actor,state,0);return {active:true,done:false,phase:state.phase,blocked:true};}
   state.exitBlocked=false;actor.position.set(nx,THREE.MathUtils.lerp(from.y,to.y,w),nz);actor.quaternion.slerpQuaternions(from.quaternion,to.quaternion,w);
   if(sitWeight>0)applySit(actor,sitWeight,clock,state.bedSit);if(sleepWeight>0)applySleep(actor,sleepWeight,clock,state);
   if(!ending&&progress>=duration){state.phase='dwelling';state.phaseTime=0;state.bedPhase='lying';}else if(ending&&progress>=state.exitDuration){finish(actor,state);return {active:false,done:true};}
   publish(actor,state,clamp(progress/(ending?state.exitDuration:duration),0,1));return {active:true,done:false,phase:state.phase};
  }
  if(state.phase==='settling'){
   const t=smooth(clamp(state.phaseTime/duration,0,1));
   actor.position.set(THREE.MathUtils.lerp(state.entry.x,target.x,t),THREE.MathUtils.lerp(state.entry.y,target.y,t),THREE.MathUtils.lerp(state.entry.z,target.z,t));
   actor.quaternion.slerpQuaternions(state.entry.quaternion,target.quaternion,t);applyPose(actor,state,t,clock);
   if(t>=1){state.phase='dwelling';state.phaseTime=0;}
  }else if(state.phase==='dwelling'){
   actor.position.set(target.x,target.y+(state.activity.type==='sleep'?Math.sin(clock*.85)*.003:0),target.z);actor.quaternion.copy(target.quaternion);applyPose(actor,state,1,clock);
  }else if(state.phase==='standing'){
   const t=smooth(clamp(state.phaseTime/state.exitDuration,0,1)),inv=(1-t)*(state.exitPoseWeight??1),goal=state.exitGoal||state.entry;
   const x=THREE.MathUtils.lerp(state.exit.x,goal.x,t),z=THREE.MathUtils.lerp(state.exit.z,goal.z,t);
   if(state.exitCanStep&&!state.exitCanStep([actor.position.x,actor.position.z],[x,z])){
    state.phaseTime-=dt;state.exitBlocked=true;applyPose(actor,state,(state.exitPoseWeight??1)*(1-smooth(clamp(state.phaseTime/state.exitDuration,0,1))),clock);publish(actor,state,state.phaseTime/state.exitDuration);
    return {active:true,done:false,phase:state.phase,blocked:true};
   }
   state.exitBlocked=false;
   actor.position.set(x,THREE.MathUtils.lerp(state.exit.y,goal.y,t),z);
   actor.quaternion.slerpQuaternions(state.exit.quaternion,state.entry.quaternion,t);applyPose(actor,state,inv,clock);
   if(t>=1){finish(actor,state);return {active:false,done:true};}
  }
  publish(actor,state,state.phase==='dwelling'?1:clamp(state.phaseTime/duration,0,1));return {active:true,done:false,phase:state.phase};
 }
 function finish(actor,state=states.get(actor)){
  if(!state)return;disposeProp(state.prop);if(state.key&&reservations.get(state.key)===actor)reservations.delete(state.key);
  const landing=state.exitGoal||state.entry;
  actor.position.set(landing.x,landing.y,landing.z);actor.quaternion.copy(state.entry.quaternion);resetBlink(actor);states.delete(actor);
  actor.userData.familyActivityState=null;
 }
 function suspend(actors,{immediate=false}={}){for(const actor of actors||[]){const state=states.get(actor);if(!state)continue;if(immediate)finish(actor,state);else requestEnd(actor);}}
 function publish(actor,state,blend){
  const a=state.activity;actor.userData.familyActivityState={type:a.type,phase:state.phase,anchor:a.anchorKey||a.id,approach:[a.x,a.z],contact:a.contact?[a.contact.x,a.contact.y??0,a.contact.z]:null,props:state.prop?[state.prop.name]:[],blend:Number(blend.toFixed(3)),reserved:state.key||null,exitBlocked:!!state.exitBlocked};
 }
 function diagnostics(actor){
  const state=states.get(actor),result={active:!!state};if(!state)return result;
  actor.updateMatrixWorld(true);const point=label=>{const bone=rigBone(actor,label);return bone?worldPosition(bone).toArray():null;};
  const bonePoints={head:point('Head'),spine:point('Spine'),pelvis:point('Pelvis'),leftThigh:point('L Thigh'),rightThigh:point('R Thigh'),leftCalf:point('L Calf'),rightCalf:point('R Calf'),leftFoot:point('L Foot'),rightFoot:point('R Foot'),leftToe:point('L Toe0'),rightToe:point('R Toe0'),leftHand:point('L Hand'),rightHand:point('R Hand')};
  const angle=(a,b,c)=>{if(!a||!b||!c)return null;const A=new THREE.Vector3().fromArray(a).sub(new THREE.Vector3().fromArray(b)),C=new THREE.Vector3().fromArray(c).sub(new THREE.Vector3().fromArray(b));return THREE.MathUtils.radToDeg(A.angleTo(C));};
  const jointAngles={leftElbow:angle(point('L UpperArm'),point('L Forearm'),point('L Hand')),rightElbow:angle(point('R UpperArm'),point('R Forearm'),point('R Hand')),leftKnee:angle(point('L Thigh'),point('L Calf'),point('L Foot')),rightKnee:angle(point('R Thigh'),point('R Calf'),point('R Foot'))};
  let prop=null;if(state.prop){const box=new THREE.Box3().setFromObject(state.prop),left=bonePoints.leftHand&&new THREE.Vector3().fromArray(bonePoints.leftHand),right=bonePoints.rightHand&&new THREE.Vector3().fromArray(bonePoints.rightHand);prop={name:state.prop.name,box:{min:box.min.toArray(),max:box.max.toArray()},leftHandDistance:left?box.distanceToPoint(left):null,rightHandDistance:right?box.distanceToPoint(right):null};}
  const contact=state.activity.contact||{},furniture=contact.objectName&&actor.parent?.getObjectByName(contact.objectName),surface=furniture&&(contact.surfaceName?furniture.getObjectByName(contact.surfaceName):null),surfaceBox=surface?new THREE.Box3().setFromObject(surface):null,pelvisSurface=state.activity.type==='sleep'?sampleBodySupport(actor,'pelvis'):state.activity.type==='reading'||state.activity.type==='sitting'?sampleSeatContact(actor):samplePelvisSurface(actor);
  result.bedPhase=state.bedPhase||null;result.type=state.activity.type;result.phase=state.phase;result.anchor=state.key||state.activity.id;result.reserved=state.key?reservations.get(state.key)===actor:false;result.actorPosition=actor.position.toArray();result.target=[state.target.x,state.target.y,state.target.z];result.calibration=state.calibration||null;result.bones=bonePoints;result.jointAngles=jointAngles;result.prop=prop;result.surface=surfaceBox?{objectName:contact.objectName,surfaceName:contact.surfaceName,min:surfaceBox.min.toArray(),max:surfaceBox.max.toArray(),supportY:state.surfaceY,supportType:state.surface.supportSurface!==state.surface.surface?'visible-bedding':'mattress-or-seat',pelvisSkin:pelvisSurface?.point.toArray()||null,contactGap:pelvisSurface?pelvisSurface.point.y-state.surfaceY:null}:null;
  if(state.activity.type==='sleep'&&surfaceBox){
   const back=sampleBodySupport(actor,'back'),head=sampleBodySupport(actor,'head'),leftFoot=sampleRegion(actor,/(?:L_(?:Foot|Toe))$/i,'L Foot',.32),rightFoot=sampleRegion(actor,/(?:R_(?:Foot|Toe))$/i,'R Foot',.32),pillows=(contact.pillows||[]).map(name=>furniture?.getObjectByName(name)).filter(Boolean).map(item=>new THREE.Box3().setFromObject(item));
   const region=item=>item?{point:item.point.toArray(),samples:item.samples,gap:item.point.y-state.surfaceY,insideBedXZ:item.point.x>=surfaceBox.min.x&&item.point.x<=surfaceBox.max.x&&item.point.z>=surfaceBox.min.z&&item.point.z<=surfaceBox.max.z}:null;
   const headRegion=region(head);if(headRegion&&pillows.length){const pillow=pillows.sort((a,b)=>Math.abs(a.getCenter(new THREE.Vector3()).x-head.point.x)-Math.abs(b.getCenter(new THREE.Vector3()).x-head.point.x))[0];headRegion.pillowSurfaceGap=head.point.y-pillow.max.y;headRegion.overPillowXZ=head.point.x>=pillow.min.x&&head.point.x<=pillow.max.x&&head.point.z>=pillow.min.z&&head.point.z<=pillow.max.z;}
   result.sleepContact={pelvis:pelvisSurface?{point:pelvisSurface.point.toArray(),samples:pelvisSurface.samples,gap:pelvisSurface.point.y-state.surfaceY}:null,back:region(back),head:headRegion,leftFoot:region(leftFoot),rightFoot:region(rightFoot),pillowBoxes:pillows.map(box=>({min:box.min.toArray(),max:box.max.toArray()}))};
  }
  if((state.activity.type==='reading'||state.activity.type==='sitting')&&surfaceBox){
   const leftFoot=sampleRegion(actor,/(?:L_(?:Foot|Toe|Calf))$/i,'L Foot',.48),rightFoot=sampleRegion(actor,/(?:R_(?:Foot|Toe|Calf))$/i,'R Foot',.48),region=item=>item?{point:item.point.toArray(),samples:item.samples,floorGap:item.point.y}:null;
   result.sitContact={pelvisGap:pelvisSurface?pelvisSurface.point.y-surfaceBox.max.y:null,leftFoot:region(leftFoot),rightFoot:region(rightFoot)};
  }
  return result;
 }
 return {begin,update,requestEnd,suspend,diagnostics,isActive:actor=>states.has(actor),disposeActor:finish};
}
