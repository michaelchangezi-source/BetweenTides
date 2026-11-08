import test from 'node:test';
import assert from 'node:assert/strict';
import {terrainHeight,shoreRadius,terrainBiome,seededRandom,SEA_LEVEL} from '../island-terrain.js';
import {LOCATIONS} from '../island-story.js';
test('irregular coastline surrounds the full existing playable area',()=>{const radii=[];for(let i=0;i<360;i++){const r=shoreRadius(i*Math.PI/180);assert.ok(r>36);radii.push(r);}assert.ok(Math.max(...radii)-Math.min(...radii)>7);for(const l of Object.values(LOCATIONS))assert.ok(Math.hypot(l.x,l.z)<shoreRadius(Math.atan2(l.z,l.x)));});
test('terrain is elevated inland, submerged offshore, and preserves activity platforms',()=>{assert.ok(terrainHeight(5,-28)>4);assert.ok(terrainHeight(55,0)<SEA_LEVEL);assert.equal(terrainHeight(0,2),0);for(const [x,z]of [[-3,-3],[3.5,5.6],[-1.65,-1.7]])assert.equal(terrainHeight(x,z,{retreat:true}),0);});
test('ground-following samples are finite and locally continuous over the whole playable area',()=>{for(let x=-35;x<=35;x+=2)for(let z=-35;z<=35;z+=2){if(Math.hypot(x,z)>35.5)continue;const h=terrainHeight(x,z);assert.ok(Number.isFinite(h));assert.ok(Math.abs(h-terrainHeight(x+.1,z))<.13);assert.ok(Math.abs(h-terrainHeight(x,z+.1))<.13);const b=terrainBiome(x,z);for(const value of Object.values(b))assert.ok(value>=0&&value<=1);}});
test('scenery placement is reproducible for saved positions and collision paths',()=>{const a=seededRandom(42),b=seededRandom(42);assert.deepEqual(Array.from({length:30},a),Array.from({length:30},b));});
