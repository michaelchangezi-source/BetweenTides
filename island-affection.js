import * as T from './vendor/three.module.js';
import {rememberFaceForward} from './couple-pose-helper.js';
import {HANDHOLD_SPACING,findFormationSpot,formationPoints,advanceFormation} from './island-formation.js';
import {measureAffectionBody,poseLinkedHands,poseEmbrace} from './island-affection-pose.js';
import {closestWalkable} from './navigation.js';
export function createIslandAffection({getPlayer,getActors,canWalk,groundHeight,animate,resetPose,onChange}){
 let session=null,lastCleanup=null;const bodyMeasures=new WeakMap();
 const level=points=>{const heights=points.map(p=>groundHeight(p.x,p.z));return Math.max(...heights)-Math.min(...heights)<.16;};
 const includes=actor=>!!session?.members.includes(actor);
 function cancel(){if(!session)return;const old=session;session=null;
  const restored=[];for(const a of old.members){restored.push({name:a.userData.name,...resetPose(a)});a.position.y=groundHeight(a.position.x,a.position.z);a.userData.npcActivity=old.activities.get(a);a.updateMatrixWorld(true);}
  // Separate contact poses into standing space before normal character collision resumes.
  for(let i=1;i<old.members.length;i++){const actor=old.members[i],safe=(x,z)=>canWalk(x,z)&&getActors().every(other=>other===actor||Math.hypot(x-other.position.x,z-other.position.z)>.73);if(!safe(actor.position.x,actor.position.z)){const point=closestWalkable(actor.position.x,actor.position.z,safe,{maxRadius:5,step:.1});if(point)actor.position.set(point[0],groundHeight(...point),point[1]);}}
  lastCleanup={names:old.members.map(a=>a.userData.name),restored,cleared:true};onChange(null);
 }
 function start(kind,names){cancel();if(!['hold','hug','kiss'].includes(kind)||!Array.isArray(names))return false;const player=getPlayer(),unique=[...new Set(names)],partners=unique.map(n=>getActors().find(a=>a!==player&&a.userData.name===n));if(!partners.length||partners.some(a=>!a)||partners.length>2||kind!=='hold'&&partners.length!==1)return false;
  const members=[player,...partners];for(const a of members)resetPose(a);
  const outsiders=getActors().filter(a=>!members.includes(a)),walk=(x,z)=>canWalk(x,z,kind==='hold'?.36:.68)&&outsiders.every(a=>Math.hypot(x-a.position.x,z-a.position.z)>.8),slots=members.map((_,i)=>i===0?0:(i===1?HANDHOLD_SPACING:-HANDHOLD_SPACING));
  const measurements=members.map(a=>{if(!bodyMeasures.has(a))bodyMeasures.set(a,measureAffectionBody(a));return bodyMeasures.get(a);});
  const gap=kind==='hold'?0:Math.max(.43,measurements[0].chest+measurements[1].chest+.025);
  const contactSlots=kind==='hold'?slots:[-gap/2,gap/2],pose=findFormationSpot(player.position.x,player.position.z,player.rotation.y,contactSlots,walk,level);if(!pose)return false;
  const points=formationPoints(pose,contactSlots);if(!points.every(p=>walk(p.x,p.z)))return false;
  const activities=new Map(members.map(a=>[a,a.userData.npcActivity]));session={kind,members,slots,pose,walk,measurements,gap,activities,time:0,elapsed:0,speed:0,contacts:[],poseQuality:null};
  if(kind==='hold')placeFormation();else members.forEach((a,i)=>{a.position.set(points[i].x,groundHeight(points[i].x,points[i].z),points[i].z);a.rotation.y=pose.yaw+Math.PI/2+(i?Math.PI:0);});
  for(const a of members){rememberFaceForward(a);a.userData.npcActivity={phase:'together',status:kind==='hold'?'牽手同行':kind==='kiss'?'親吻':'擁抱'};}onChange({kind,names:members.map(a=>a.userData.name)});return true;
 }
 function placeFormation(){const points=formationPoints(session.pose,session.slots);session.members.forEach((a,i)=>{a.position.set(points[i].x,groundHeight(points[i].x,points[i].z),points[i].z);a.rotation.y=session.pose.yaw;});}
 function move(dx,dz,dt,speed){if(!session||session.kind!=='hold')return 0;session.speed=advanceFormation(session.pose,session.slots,dx,dz,dt,speed,session.walk,level);placeFormation();return session.speed;}
 function update(dt,time){if(!session)return;session.time=time;session.elapsed+=dt;const blend=T.MathUtils.smootherstep(session.elapsed,0,1.2);for(const a of session.members.slice(1))animate(a,session.kind==='hold'?session.speed/2.8:0,time);
  for(const a of session.members)a.position.y=groundHeight(a.position.x,a.position.z);session.contacts=[];
  if(session.kind==='hold'){session.contacts.push(poseLinkedHands(session.members[0],'L',session.members[1],'R',blend));if(session.members[2])session.contacts.push(poseLinkedHands(session.members[0],'R',session.members[2],'L',blend));session.speed=0;}
  else session.poseQuality=poseEmbrace(session.members[0],session.members[1],session.kind,blend,session.measurements);
  for(const a of session.members)a.updateMatrixWorld(true);
 }
 return {start,cancel,update,move,includes,canLead(x,z){return !session||session.kind!=='hold'||canWalk(x,z,HANDHOLD_SPACING+.38)&&session.walk(x,z);},get active(){return !!session;},diagnostics(){return session?{kind:session.kind,names:session.members.map(a=>a.userData.name),gap:session.gap,handGaps:session.contacts.map(c=>c.wristGap),contacts:session.contacts,pose:session.poseQuality}:null;},cleanupDiagnostics:()=>lastCleanup};
}
