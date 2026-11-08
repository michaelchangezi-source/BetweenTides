import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three.module.js';
import {makeWorld} from '../island-world.js';
import {LOCATIONS} from '../island-story.js';
import {walkableShore} from '../island-terrain.js';
import {createGroundCollision,recoverGroundPosition,safeGroundPoint} from '../island-collision.js';
import {advanceGroundPosition} from '../island-movement.js';
import {findWalkablePath,segmentWalkable} from '../navigation.js';
// Geometry and transforms are real; canvas painting is irrelevant to collision QA.
globalThis.document={createElement:()=>({width:1,height:1,getContext:()=>({fillRect(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},createRadialGradient:()=>({addColorStop(){}})})})};
const rockGeometry=new T.BoxGeometry(1,1,1),material=new T.MeshStandardMaterial(),maps=Object.fromEntries(['coast_sand_02','damp_beach_sand','forest_floor','coast_land_rocks_01'].map(n=>[n,{color:new T.Texture()}]));
const assets={maps,time:{value:0},night:{value:0},weather:{value:0},pbr:()=>new T.MeshStandardMaterial(),register:m=>m,rocks:[{geometry:rockGeometry,coastalGeometry:rockGeometry,material,width:1,height:1}],fern:[],grassGeometry:new T.PlaneGeometry(.1,.4),grassMaterial:material,palmTrunks:[rockGeometry,rockGeometry,rockGeometry],trunk:material,palmFrond:rockGeometry,palmLeaf:material};
const world=makeWorld(new T.Scene(),assets),state={builds:['shelter','collector','garden','signal','bench','lantern'],chapter:7,mode:'free'};
world.update(0,state);const canWalk=createGroundCollision(world.colliders,walkableShore);
test('all workbenches, crates, fire, walls and coastal rocks retain collision after mesh batching',()=>{
 for(const [x,z]of [[5.5,-1.2],[-3.85,.3],[6,5],[4,5],[4.9,1],[0,-1.4],[-2.9,.2]])assert.equal(canWalk(x,z),false,`${x},${z}`);
 assert.ok(world.colliders.some(c=>c.label==='海岸岩石'));
});
test('an old NPC save inside the reported workbench recovers nearby and can walk away',()=>{
 const p={x:6.1143785,z:-1.187699};assert.equal(canWalk(p.x,p.z),false);assert.equal(recoverGroundPosition(p,canWalk),true);assert.ok(canWalk(p.x,p.z));assert.ok(Math.hypot(p.x-6.1143785,p.z+1.187699)<3);
 const target=safeGroundPoint(0,6,canWalk),path=findWalkablePath([p.x,p.z],target,canWalk,{grid:.4,margin:7,maxNodes:10000});assert.ok(path.length);let previous=[p.x,p.z];for(const next of path){assert.ok(segmentWalkable(previous,next,canWalk,.03));previous=next;}
});
test('every fast travel and independent routine destination has safe reachable interaction space',()=>{
 const start=safeGroundPoint(0,6,canWalk);
 for(const [id,l]of Object.entries(LOCATIONS)){const safe=safeGroundPoint(l.x,l.z,canWalk);assert.ok(safe,id);assert.ok(canWalk(...safe),id);assert.ok(Math.hypot(safe[0]-l.x,safe[1]-l.z)<3,id);const path=findWalkablePath(start,safe,canWalk,{grid:.4,margin:9,maxNodes:16000});assert.ok(path.length,id);}
});
test('fast running stops outside a table footprint instead of entering the furniture',()=>{
 const tableWalk=createGroundCollision(world.colliders.filter(c=>c.label==='工作枱／長凳'&&Math.abs(c.x-5.5)<.01&&Math.abs(c.z+1.2)<.01),()=>true);
 const p={x:5.5,z:-3.5};for(let i=0;i<20;i++){advanceGroundPosition(p,0,1,.1,8,tableWalk);assert.ok(tableWalk(p.x,p.z));}assert.ok(p.z< -1.8);
});
test('unfinished optional buildings do not leave invisible barriers',()=>{
 assert.equal(canWalk(4,8),false);world.update(0,{...state,builds:[]});assert.equal(canWalk(4,8),true);world.update(0,state);
});
test('the main island has an accessible wash station and exactly three separate beds',()=>{
 let beds=0;world.root.traverse(o=>{if(o.name==='survivor-single-bed')beds++;});assert.equal(beds,3);assert.ok(world.root.getObjectByName('island-map-wash-station'));assert.ok(LOCATIONS.wash);const point=safeGroundPoint(LOCATIONS.wash.x,LOCATIONS.wash.z,canWalk);assert.ok(canWalk(...point));
});
