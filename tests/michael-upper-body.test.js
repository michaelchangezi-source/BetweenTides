import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from '../vendor/three.module.js';
import {decodeActivityBody} from '../activity-body-codec.js';
import {fairMichaelUpperBody,relaxMichaelShoulders,fairMichaelRetainedNeck,michaelUpperTorsoWeights} from '../michael-upper-body.js';
import {createWristContour} from '../joint-surface.js';
test('Michael upper-body fairing pins the head seam, keeps limbs unchanged and bounds displacement',()=>{
 const bytes=readFileSync(new URL('../assets/body/activity-body.bin',import.meta.url)),data=decodeActivityBody(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)),source=data.vertices.map(([v])=>v),points=data.maleVertices.map(p=>new T.Vector3(...p).multiplyScalar(.104)),neighbours=source.map(()=>new Set()),pinned=new Set();
 for(let i=0;i<data.indices.length;i+=3){const [a,b,c]=data.indices.slice(i,i+3);neighbours[a].add(b).add(c);neighbours[b].add(a).add(c);neighbours[c].add(a).add(b);}
 for(let i=0;i<source.length;i++)if(source[i][1]>6)pinned.add(i);
 const result=fairMichaelUpperBody(points,source,neighbours,pinned,{neck:new T.Vector3(0,.692,.012),left:new T.Vector3(.194,.583,.0185),right:new T.Vector3(-.194,.583,.0185)});
 assert.ok(result.stats.vertices>500);assert.ok(result.stats.crownReductionMm>1);assert.ok(result.stats.maxOffsetMm<=70.00001);
 for(let i=0;i<points.length;i++){assert.ok(result.points[i].toArray().every(Number.isFinite));if(pinned.has(i)||!result.mask[i])assert.equal(result.points[i].distanceTo(points[i]),0);}
});
test('a pinched wrist is widened locally without touching fingers or the elbow',()=>{
 const positions={'L Hand':[0,0,0],'L Forearm':[0,0,-.3],'L Finger1':[.025,0,.06],'L Finger4':[-.025,0,.06],'R Hand':[1,0,0],'R Forearm':[1,0,-.3],'R Finger1':[1.025,0,.06],'R Finger4':[.975,0,.06]},contour=createWristContour(name=>new T.Vector3(...positions[name]),1.83),point=new T.Vector3(.006,0,-.01),finger=new T.Vector3(.006,0,.08),elbow=new T.Vector3(.006,0,-.2);
 contour.fit(point,[['L Forearm',1]]);contour.fit(finger,[['L Hand',1]]);contour.fit(elbow,[['L Forearm',1]]);assert.ok(point.x>.014);assert.ok(contour.info.maxCorrectionMm<=12.00001);assert.equal(finger.x,.006);assert.equal(elbow.x,.006);
});
test('Michael shoulder anchors lower once while the neck and head remain in place',()=>{
 const actor=new T.Group(),model=new T.Group(),neck=new T.Bone(),head=new T.Bone();neck.name='Bip01_Neck';head.name='Bip01_Head';neck.position.y=1.5;head.position.y=.14;neck.add(head);model.add(neck);actor.add(model);actor.userData.model=model;
 for(const side of ['L','R']){const clavicle=new T.Bone();clavicle.name='Bip01_'+side+'_Clavicle';clavicle.position.x=side==='L'?.1:-.1;neck.add(clavicle);}
 actor.updateMatrixWorld(true);const before=head.getWorldPosition(new T.Vector3()),shoulder=model.getObjectByName('Bip01_L_Clavicle'),original=shoulder.getWorldPosition(new T.Vector3()).y;relaxMichaelShoulders(actor);assert.ok(head.getWorldPosition(new T.Vector3()).distanceTo(before)<1e-9);assert.ok(Math.abs(shoulder.getWorldPosition(new T.Vector3()).y-original+.022)<1e-9);relaxMichaelShoulders(actor);assert.ok(Math.abs(shoulder.getWorldPosition(new T.Vector3()).y-original+.022)<1e-9);
});
test('retained head and jaw are protected from lower-neck fairing',()=>{
 const neck=new T.Vector3(0,1.5,0),plane=1.545,points=[new T.Vector3(.04,1.55,0),new T.Vector3(.04,1.59,0),new T.Vector3(.08,1.62,0)],clipped={surface:points.map(p=>({p:p.clone(),isSkin:true}))};
 const result=fairMichaelRetainedNeck(clipped,neck,plane,c=>{for(const v of c.surface)v.p.x+=.03;return {mask:[1,1,1],maxCorrectionMm:30};});assert.ok(clipped.surface[0].p.distanceTo(points[0])<=.0040001);assert.equal(clipped.surface[1].p.distanceTo(points[1]),0);assert.equal(clipped.surface[2].p.distanceTo(points[2]),0);assert.equal(result.mask[1],0);assert.equal(result.mask[2],0);
});
test('raising an arm cannot drag the central upper back while outer arm weights remain intact',()=>{
 const weights=[['Spine2',.2],['L Clavicle',.4],['L UpperArm',.4]],core=michaelUpperTorsoWeights([0,5,0],weights),outside=michaelUpperTorsoWeights([3,5,0],weights),neck=michaelUpperTorsoWeights([0,6.7,0],weights);assert.deepEqual(core,[['Spine2',1]]);assert.deepEqual(outside,weights);assert.deepEqual(neck,weights);
});
