import * as T from './vendor/three.module.js';
const samples=new WeakMap();
export function footSurfaceHeights(actor){
 actor.updateMatrixWorld(true);const result={L:Infinity,R:Infinity},point=new T.Vector3();
 actor.traverse(mesh=>{if(!mesh.isSkinnedMesh||!mesh.visible)return;const g=mesh.geometry;let entries=samples.get(g);if(!entries){entries={L:[],R:[]};const ids=g.attributes.skinIndex,weights=g.attributes.skinWeight,sides=mesh.skeleton.bones.map(b=>/^Bip01_L_(Foot|Toe)/.test(b.name)?'L':/^Bip01_R_(Foot|Toe)/.test(b.name)?'R':null);for(let i=0;i<g.attributes.position.count;i++){let left=0,right=0;for(let k=0;k<4;k++){const side=sides[ids.getComponent(i,k)],weight=weights.getComponent(i,k);if(side==='L')left+=weight;else if(side==='R')right+=weight;}if(left>.45)entries.L.push(i);if(right>.45)entries.R.push(i);}samples.set(g,entries);}if(!entries.L.length&&!entries.R.length)return;mesh.skeleton.update();for(const side of ['L','R'])for(const id of entries[side]){mesh.localToWorld(mesh.getVertexPosition(id,point));result[side]=Math.min(result[side],point.y);}});return result;
}
