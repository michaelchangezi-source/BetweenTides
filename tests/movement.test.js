import test from 'node:test';
import assert from 'node:assert/strict';
import {RUN_SPEED,WALK_SPEED,advanceGroundPosition} from '../island-movement.js';
test('running increases to 8 metres per second while walking stays at 2.7',()=>{assert.equal(RUN_SPEED,8);assert.equal(WALK_SPEED,2.7);const walking={x:0,z:0},running={x:0,z:0};for(let i=0;i<10;i++){advanceGroundPosition(walking,1,0,.1,WALK_SPEED,()=>true);advanceGroundPosition(running,1,0,.1,RUN_SPEED,()=>true);}assert.ok(Math.abs(walking.x-2.7)<1e-8);assert.ok(Math.abs(running.x-8)<1e-8);});
test('fast running checks intermediate ground instead of jumping across an obstacle',()=>{const p={x:-1,z:0},walkable=(x,z)=>Math.hypot(x,z)>.4;advanceGroundPosition(p,3,0,.3,RUN_SPEED,walkable);assert.ok(p.x<-.39);assert.ok(walkable(p.x,p.z));});
test('diagonal movement slides along a blocked edge and stays inside the island',()=>{const p={x:.5,z:0};advanceGroundPosition(p,1,1,.5,RUN_SPEED,(x,z)=>x<1&&Math.hypot(x,z)<3);assert.ok(p.x<1);assert.ok(p.z>.5);assert.ok(Math.hypot(p.x,p.z)<3);});
