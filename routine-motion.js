import * as THREE from './vendor/three.module.js';
import {poseArm,poseLeg,rigBone,worldPosition,turnJointWorld,relaxHand} from './couple-pose-helper.js';
import {applyTorsoLean} from './independent-pose-controls.js';
export const ROUTINES=Object.freeze([['groove','柔韻舞'],['pole','鋼管舞・扶管步法'],['march','原地踏步'],['sideStep','左右踏步'],['turn','轉向舞步']]);
const clamp=THREE.MathUtils.clamp;
export function normalizeRoutines(raw,names=['Michael','Karina','Sunderland']){
 return Object.fromEntries(names.map(name=>{const r=raw?.[name]||{};return [name,{kind:ROUTINES.some(([k])=>k===r.kind)?r.kind:'groove',speed:clamp(Number.isFinite(r.speed)?r.speed:1,.5,2),time:clamp(Number.isFinite(r.time)?r.time:0,0,1e7),playing:r.playing===true}];}));
}
export function advanceRoutines(routines,dt){for(const r of Object.values(routines))if(r.playing&&Number.isFinite(dt)&&dt>0)r.time=(r.time+Math.min(.1,dt)*r.speed)%1e7;}
export function createRoutineRig(actor){
 const bones=[];actor.traverse(b=>{if(b.isBone)bones.push([b,b.position.clone(),b.quaternion.clone()]);});
 return {actor,bones,base:actor.position.clone(),yaw:actor.rotation.y};
}
function straightWrist(actor,side){
 const elbow=worldPosition(rigBone(actor,side+' Forearm')),hand=rigBone(actor,side+' Hand'),p=worldPosition(hand),finger=rigBone(actor,side+' Finger2');
 if(!finger)return;const desired=p.clone().sub(elbow).normalize(),actual=worldPosition(finger).sub(p).normalize();
 turnJointWorld(hand,new THREE.Quaternion().setFromUnitVectors(actual,desired));relaxHand(actor,side,{curl:.12});
}
// Compact, fully clothed dance practice: upright steps and a real supporting pole.
// Every frame starts from the same bind-length skeleton; only rotations are solved.
export function applyRoutinePose(rig,routine,pole){
 const {actor,bones,base,yaw}=rig;
 for(const [b,p,q]of bones){b.position.copy(p);b.quaternion.copy(q);}
 actor.position.copy(base);actor.rotation.set(0,yaw,0);actor.updateMatrixWorld(true);
 const kind=routine.kind,t=routine.time,phase=t*2.2,wave=Math.sin(phase),feet=['L','R'].map(side=>{const b=rigBone(actor,side+' Foot');return {side,b,point:worldPosition(b),q:b.getWorldQuaternion(new THREE.Quaternion())};});
 const rest=t===0&&!routine.playing;
 if(!rest){
  actor.position.x+=kind==='sideStep'?.10*wave:kind==='groove'?.045*wave:kind==='pole'?.025*wave:0;
  actor.position.y-=.025+(kind==='groove'?.014*(1-Math.cos(phase*2)):.008*(1-Math.cos(phase)));
  if(kind==='turn')actor.rotation.y+=.36*Math.sin(phase*.5);
 }
 actor.updateMatrixWorld(true);
 applyTorsoLean(actor,0,rest?0:2*Math.sin(phase*.5),rest?0:kind==='groove'?3.5*wave:1.5*wave);
 actor.updateMatrixWorld(true);
 const q=actor.getWorldQuaternion(new THREE.Quaternion()),forward=new THREE.Vector3(0,0,1).applyQuaternion(q),right=new THREE.Vector3(1,0,0).applyQuaternion(q),results=[];
 for(const [i,foot]of feet.entries()){
  const target=foot.point.clone(),step=rest?0:Math.max(0,Math.sin(phase+i*Math.PI));
  if(kind==='march'||kind==='sideStep'||kind==='turn'||kind==='pole')target.y+=step*(kind==='pole'?.035:.065);
  if(kind==='sideStep')target.x+=.065*Math.sin(phase+i*Math.PI);
  const hip=worldPosition(rigBone(actor,foot.side+' Thigh')),bend=hip.clone().addScaledVector(forward,.45);bend.y-=.25;
  const solved=poseLeg(actor,foot.side,target,1,bend,{minReach:.35,maxReach:.995,shoulder:2.3,elbow:2.5,hinge:true});
  foot.b.quaternion.copy(foot.b.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(foot.q));actor.updateMatrixWorld(true);results.push(solved);
 }
 let contact=null;
 for(const side of ['L','R']){
  const shoulder=worldPosition(rigBone(actor,side+' UpperArm')),sign=side==='L'?1:-1;
  const target=shoulder.clone().addScaledVector(right,sign*(.13+(kind==='groove'&&!rest?.05*wave:0))).addScaledVector(forward,.22);target.y-=.25+(rest?0:.04*Math.sin(phase+(side==='L'?0:Math.PI)));
  if(kind==='pole'&&side==='L'&&pole){target.copy(pole);target.y=shoulder.y+.08;target.addScaledVector(right,-.025);}
  const bend=shoulder.clone().addScaledVector(right,sign*.24).addScaledVector(forward,.18);bend.y-=.2;
  poseArm(actor,side,target,1,bend,{maxReach:.98,minReach:.3,shoulder:2.5,elbow:2.5,hinge:true});straightWrist(actor,side);actor.updateMatrixWorld(true);
  if(kind==='pole'&&side==='L'&&pole)contact={error:worldPosition(rigBone(actor,side+' Hand')).distanceTo(target),target:target.toArray()};
 }
 return {legs:results,poleContact:contact};
}
