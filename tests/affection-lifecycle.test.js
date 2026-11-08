import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three.module.js';
import {createPoseFrameGuard} from '../island-pose-frame.js';
import {createIslandAffection} from '../island-affection.js';
import {facePartner,rememberFaceForward,rigBone,worldPosition} from '../couple-pose-helper.js';
function actor(name,scale=1){
 const a=new T.Group(),model=new T.Group();a.add(model);a.userData={name,model};model.scale.setScalar(scale);
 function bone(label,parent,x=0,y=0,z=0){const b=new T.Bone();b.name='Bip01_'+label.replaceAll(' ','_');b.position.set(x,y,z);parent.add(b);return b;}
 const pelvis=bone('Pelvis',model,0,.92),spine=bone('Spine1',pelvis,0,.19),spine2=bone('Spine2',spine,0,.20),neck=bone('Neck',spine2,0,.17),head=bone('Head',neck,0,.12,.01);bone('MUpperLip',head,0,.04,.105);bone('MBottomLip',head,0,.028,.105);
 for(const side of ['L','R']){const s=side==='L'?1:-1,clavicle=bone(side+' Clavicle',neck,s*.05,-.03),upper=bone(side+' UpperArm',clavicle,s*.17),fore=bone(side+' Forearm',upper,s*.06,-.29,.025),hand=bone(side+' Hand',fore,s*.03,-.27,.015);
  for(let i=0;i<5;i++){const f=bone(side+' Finger'+i,hand,(i-2)*.009,-.035,.005),f1=bone(side+' Finger'+i+'1',f,0,-.025),f2=bone(side+' Finger'+i+'2',f1,0,-.015);}
  const thigh=bone(side+' Thigh',pelvis,s*.11,-.04),calf=bone(side+' Calf',thigh,0,-.43),foot=bone(side+' Foot',calf,0,-.43);bone(side+' Toe0',foot,0,0,.12);
 }
 // Real post-skin buffers must be cleared on cancellation as well as bones.
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([0,0,0],3));g.setAttribute('homePoseCorrection',new T.Float32BufferAttribute([.1,.2,.3],3));g.setAttribute('homePoseNormal',new T.Float32BufferAttribute([.2,.1,.3],3));const mesh=new T.SkinnedMesh(g,new T.MeshBasicMaterial());a.add(mesh);a.updateMatrixWorld(true);rememberFaceForward(a);return a;
}
function setup(){const actors=[actor('Michael'),actor('Karina',.94),actor('Sunderland',.96)],guard=createPoseFrameGuard();actors.forEach(a=>guard.capture(a));const animate=a=>{guard.restore(a);guard.capture(a);};const controller=createIslandAffection({getPlayer:()=>actors[0],getActors:()=>actors,canWalk:()=>true,groundHeight:()=>0,animate,resetPose:a=>guard.reset(a),onChange(){}});actors[2].position.set(8,0,8);return {actors,guard,animate,controller};}
test('neck gaze changes clavicle translations and restoring the animation frame removes them exactly',()=>{
 const a=actor('Michael'),guard=createPoseFrameGuard();guard.capture(a);facePartner(a,new T.Vector3(.6,1.35,1),{headOnly:true});assert.ok(guard.measure(a).translation>.001);guard.reset(a);const result=guard.measure(a);assert.equal(result.translation,0);assert.equal(result.scale,0);assert.ok(result.rotation<1e-7);a.traverse(o=>{if(o.isSkinnedMesh)for(const name of ['homePoseCorrection','homePoseNormal'])assert.ok(o.geometry.attributes[name].array.every(v=>v===0));});
});
test('hundreds of hug, kiss and hold frames preserve limb lengths and cancel restores every local transform',()=>{
 const {actors,guard,animate,controller}=setup();let time=0;
 for(const kind of ['hug','kiss','hold']){assert.equal(controller.start(kind,['Karina']),true);const lengths=actors.slice(0,2).map(a=>['L','R'].map(side=>[worldPosition(rigBone(a,side+' UpperArm')).distanceTo(worldPosition(rigBone(a,side+' Forearm'))),worldPosition(rigBone(a,side+' Forearm')).distanceTo(worldPosition(rigBone(a,side+' Hand')))]));
  for(let i=0;i<300;i++){time+=1/60;animate(actors[0]);controller.update(1/60,time);for(let j=0;j<2;j++){const a=actors[j];assert.ok(guard.measure(a).finite);assert.ok(guard.measure(a).scale<1e-9);for(const [k,side]of ['L','R'].entries()){assert.ok(Math.abs(worldPosition(rigBone(a,side+' UpperArm')).distanceTo(worldPosition(rigBone(a,side+' Forearm')))-lengths[j][k][0])<1e-8);assert.ok(Math.abs(worldPosition(rigBone(a,side+' Forearm')).distanceTo(worldPosition(rigBone(a,side+' Hand')))-lengths[j][k][1])<1e-8);}}}
  if(kind==='kiss')assert.ok(controller.diagnostics().pose.mouthDistance<.035,'mouth distance '+JSON.stringify(controller.diagnostics().pose.mouths));
  controller.cancel();assert.equal(controller.active,false);for(const a of actors.slice(0,2)){const m=guard.measure(a);assert.equal(m.translation,0,kind);assert.equal(m.scale,0,kind);assert.ok(m.rotation<1e-7,kind);}
 }
});
test('repeating actions and cancellation does not accumulate shoulder offsets or finger curl',()=>{
 const {actors,guard,animate,controller}=setup();let time=0;for(let cycle=0;cycle<30;cycle++){assert.ok(controller.start(['hug','kiss','hold'][cycle%3],cycle%3===2?['Karina','Sunderland']:['Karina']));for(let i=0;i<20;i++){time+=.05;animate(actors[0]);controller.update(.05,time);}controller.cancel();for(const a of actors){const m=guard.measure(a);assert.equal(m.translation,0);assert.ok(m.rotation<1e-7);assert.equal(m.scale,0);}}
});
test('hand holding respects shoulder and elbow limits after blending finishes',()=>{
 const {actors,animate,controller}=setup();assert.ok(controller.start('hold',['Karina','Sunderland']));for(let i=0;i<60;i++){animate(actors[0]);controller.update(.05,i*.05);}for(const contact of controller.diagnostics().contacts)for(const arm of contact.arms){assert.ok(arm.shoulderDelta<=.85001);assert.ok(arm.elbowDelta<=1.75001);assert.ok(arm.flexion<150);assert.ok(arm.targetDistance<.07);}controller.cancel();
});
test('both partners reach a bounded lip contact and cancel clears surface deformation',()=>{
 for(const name of ['Karina','Sunderland']){const {actors,animate,controller}=setup();assert.ok(controller.start('kiss',[name]));for(let i=0;i<90;i++){animate(actors[0]);controller.update(.04,i*.04);}const pose=controller.diagnostics().pose;assert.ok(pose.mouthDistance<.04,`${name}: ${pose.mouthDistance}`);assert.ok(pose.neckShifts.every(v=>v<=.020001));controller.cancel();for(const restored of controller.cleanupDiagnostics().restored){assert.equal(restored.translation,0);assert.equal(restored.rotation,0);assert.equal(restored.scale,0);assert.equal(restored.correctionsZero,true);}}
});
test('an unavailable partner cannot partially move or pose any actor',()=>{
 const {actors,guard,controller}=setup(),positions=actors.map(a=>a.position.clone());assert.equal(controller.start('hug',['Missing']),false);actors.forEach((a,i)=>{assert.equal(a.position.distanceTo(positions[i]),0);assert.equal(guard.measure(a).translation,0);assert.equal(guard.measure(a).rotation,0);});
});
