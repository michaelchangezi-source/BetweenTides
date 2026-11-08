import * as THREE from './vendor/three.module.js';

function lowerRim(g){
 const p=g.attributes.position,ids=[],points=[],representatives=[],weld=new Map(),edges=new Map();
 for(let i=0;i<p.count;i++){const v=new THREE.Vector3().fromBufferAttribute(p,i),key=v.toArray().map(n=>Math.round(n*1e5)).join(',');if(!weld.has(key)){weld.set(key,points.length);points.push(v);representatives.push(i);}ids[i]=weld.get(key);}
 const idx=g.index.array;for(let t=0;t<idx.length;t+=3)for(let k=0;k<3;k++){const a=ids[idx[t+k]],b=ids[idx[t+(k+1)%3]],key=[a,b].sort((a,b)=>a-b).join(',');edges.set(key,(edges.get(key)||0)+1);}
 const links=new Map();for(const [key,n]of edges)if(n===1){const [a,b]=key.split(',').map(Number);(links.get(a)||links.set(a,new Set()).get(a)).add(b);(links.get(b)||links.set(b,new Set()).get(b)).add(a);}
 const seen=new Set(),loops=[];for(const first of links.keys()){if(seen.has(first))continue;const queue=[first],list=[];seen.add(first);while(queue.length){const i=queue.pop();list.push(i);for(const j of links.get(i))if(!seen.has(j)){seen.add(j);queue.push(j);}}const zs=list.map(i=>points[i].z);if(list.length>=20&&Math.min(...zs)>.5&&Math.max(...zs)<.76)loops.push(list);}
 loops.sort((a,b)=>b.length-a.length);return (loops[0]||[]).map(i=>({id:representatives[i],point:points[i]}));
}
// The donor's face is retained. Its open lower-neck edge must use the original
// head's exact positions AND skin weights so animation cannot reopen the join.
export function joinDayNeck(geometry,target){
 const sourceRim=lowerRim(geometry),targetRim=lowerRim(target);if(sourceRim.length<20||targetRim.length<20)throw Error('Missing day neck rim');
 const pairs=sourceRim.map(v=>({from:v,to:targetRim.reduce((best,t)=>t.point.distanceToSquared(v.point)<best.point.distanceToSquared(v.point)?t:best)}));
 const maxCorrection=Math.max(...pairs.map(p=>p.from.point.distanceTo(p.to.point)));if(maxCorrection>.025)throw Error('Day neck join exceeds local correction');
 const p=geometry.attributes.position,n=geometry.attributes.normal,si=geometry.attributes.skinIndex,sw=geometry.attributes.skinWeight,checks=[];
 for(let i=0;i<p.count;i++){
  const v=new THREE.Vector3().fromBufferAttribute(p,i);if(v.z>.75)continue;
  const pair=pairs.reduce((best,t)=>t.from.point.distanceToSquared(v)<best.from.point.distanceToSquared(v)?t:best),distance=v.distanceTo(pair.from.point),blend=1-THREE.MathUtils.smoothstep(distance,0,.045);if(blend<=0)continue;
  p.setXYZ(i,...v.addScaledVector(pair.to.point.clone().sub(pair.from.point),blend).toArray());
  const normal=new THREE.Vector3().fromBufferAttribute(n,i).lerp(new THREE.Vector3().fromBufferAttribute(target.attributes.normal,pair.to.id),blend).normalize();n.setXYZ(i,...normal.toArray());
  const weights=new Map();for(const [g,id,amount]of [[geometry,i,1-blend],[target,pair.to.id,blend]])for(let k=0;k<4;k++){const bone=g.attributes.skinIndex.getComponent(id,k),weight=g.attributes.skinWeight.getComponent(id,k)*amount;weights.set(bone,(weights.get(bone)||0)+weight);}
  const top=[...weights].sort((a,b)=>b[1]-a[1]).slice(0,4),sum=top.reduce((v,p)=>v+p[1],0);for(let k=0;k<4;k++){si.setComponent(i,k,top[k]?.[0]||0);sw.setComponent(i,k,(top[k]?.[1]||0)/sum);}
  if(distance<1e-5)checks.push({id:i,position:pair.to.point.toArray(),weights:top});
 }
 p.needsUpdate=n.needsUpdate=si.needsUpdate=sw.needsUpdate=true;geometry.computeBoundingBox();geometry.computeBoundingSphere();
 return {rimVertices:sourceRim.length,maxCorrectionMm:maxCorrection*1000,checks};
}
