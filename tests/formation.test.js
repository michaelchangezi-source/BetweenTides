import test from 'node:test';
import assert from 'node:assert/strict';
import {formationPoints,advanceFormation,findFormationSpot,HANDHOLD_SPACING as gap} from '../island-formation.js';
import {createGroundCollision} from '../island-collision.js';
test('two or three linked actors move together with stable separation in every direction',()=>{
 for(const slots of [[0,gap],[0,gap,-gap]]){const pose={x:0,z:0,yaw:0};for(let i=0;i<80;i++){advanceFormation(pose,slots,Math.sin(i*.1),Math.cos(i*.1),.1,8,()=>true);const points=formationPoints(pose,slots);for(let j=1;j<points.length;j++)assert.ok(Math.abs(Math.hypot(points[j].x-points[0].x,points[j].z-points[0].z)-gap)<1e-8);}assert.ok(Math.hypot(pose.x,pose.z)>1);}
});
test('the whole group stops before a thin wall even when only a companion would hit it',()=>{
 const slots=[0,gap,-gap],pose={x:0,z:0,yaw:0},canWalk=createGroundCollision([{kind:'box',x:gap,z:2,hx:.3,hz:.05}],()=>true);
 for(let i=0;i<30;i++){advanceFormation(pose,slots,0,1,.1,8,canWalk);assert.ok(formationPoints(pose,slots).every(p=>canWalk(p.x,p.z)));}assert.ok(pose.z<1.6);
});
test('safe assembly searches nearby instead of placing a participant inside a table',()=>{
 const canWalk=createGroundCollision([{kind:'box',x:0,z:0,hx:1,hz:1}],()=>true),pose=findFormationSpot(0,0,0,[0,gap,-gap],canWalk);assert.ok(pose);assert.ok(formationPoints(pose,[0,gap,-gap]).every(p=>canWalk(p.x,p.z)));
});
