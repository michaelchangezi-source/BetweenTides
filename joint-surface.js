import * as THREE from './vendor/three.module.js';
// Smooth only the retained lower-neck skin, before joining the torso to it.
// Weld UV duplicates for fairing so the outline stays closed at every seam.
export function fairRetainedNeck(clipped,neck,plane){
 const vertices=clipped.surface,g=clipped.geometry,canonical=[],points=[],members=[],keys=new Map();
 for(const [i,v] of vertices.entries()){const key=v.p.toArray().map(x=>Math.round(x*1e6)).join(',');let id=keys.get(key);if(id===undefined){id=points.length;keys.set(key,id);points.push(v.p.clone());members.push([]);}canonical[i]=id;members[id].push(i);}
 const neighbours=points.map(()=>new Set());for(let i=0;i<g.index.count;i+=3)for(let k=0;k<3;k++){const a=canonical[g.index.getX(i+k)],b=canonical[g.index.getX(i+(k+1)%3)];if(a!==b){neighbours[a].add(b);neighbours[b].add(a);}}
 const mask=points.map((p,i)=>{
  if(!members[i].some(j=>vertices[j].isSkin))return 0;
  const lower=1-THREE.MathUtils.smoothstep(p.y,plane+.025,plane+.075);
  const rear=(1-THREE.MathUtils.smoothstep(p.z-neck.z,-.01,.035))*(1-THREE.MathUtils.smoothstep(p.y,plane+.055,plane+.13));
  return Math.max(lower,rear)*(1-THREE.MathUtils.smoothstep(Math.hypot(p.x-neck.x,p.z-neck.z),.095,.135));
 });
 let smooth=points.map(p=>p.clone());
 for(let pass=0;pass<14;pass++)for(const gain of [.48,-.49])smooth=smooth.map((p,i)=>{if(!mask[i]||!neighbours[i].size)return p;const mean=new THREE.Vector3();for(const j of neighbours[i])mean.add(smooth[j]);return p.clone().lerp(mean.multiplyScalar(1/neighbours[i].size),gain*mask[i]);});
 // Round broad lower-neck corners as well as UV-triangle ripples.
 // The upper jaw fades to zero influence and the existing 12 mm bound remains.
 for(let pass=0;pass<6;pass++)smooth=smooth.map((p,i)=>{if(!mask[i]||!neighbours[i].size)return p;const mean=new THREE.Vector3();for(const j of neighbours[i])mean.add(smooth[j]);return p.clone().lerp(mean.multiplyScalar(1/neighbours[i].size),.22*mask[i]);});
 let maximum=0;for(const [i,p] of smooth.entries()){const delta=p.clone().sub(points[i]);if(delta.length()>.012)delta.setLength(.012);maximum=Math.max(maximum,delta.length());for(const j of members[i])vertices[j].p.copy(points[i]).add(delta);}
 const normals=points.map(()=>new THREE.Vector3());for(let i=0;i<g.index.count;i+=3){const ids=[0,1,2].map(k=>g.index.getX(i+k)),[a,b,c]=ids.map(j=>vertices[j].p);const n=b.clone().sub(a).cross(c.clone().sub(a));for(const j of ids)normals[canonical[j]].add(n);}
 return {mask:vertices.map((v,i)=>mask[canonical[i]]),normals:vertices.map((v,i)=>normals[canonical[i]].clone().normalize()),maxCorrectionMm:maximum*1000};
}

// Preserve a gentle oval at the wrist rather than a sudden waist between the
// forearm and palm. The change tapers out before the fingers and elbow.
export function createWristContour(local,height){
 const profiles=['L','R'].map(side=>{const wrist=local(side+' Hand'),axis=wrist.clone().sub(local(side+' Forearm')).normalize(),span=local(side+' Finger1').sub(local(side+' Finger4')),width=span.clone().addScaledVector(axis,-span.dot(axis)).normalize(),depth=axis.clone().cross(width).normalize();return {side,wrist,axis,width,depth,halfWidth:Math.max(span.length()*.48,height*.013),halfDepth:height*.0098};});
 const info={vertices:0,maxCorrectionMm:0};
 return {info,fit(point,weights){
  for(const p of profiles){if(weights.reduce((n,[label,w])=>n+((label===p.side+' Hand'||label===p.side+' Forearm')?w:0),0)<.5)continue;
   const delta=point.clone().sub(p.wrist),along=delta.dot(p.axis);if(along<-.07||along>.025)continue;
   const x=delta.dot(p.width),z=delta.dot(p.depth),r=Math.hypot(x/p.halfWidth,z/p.halfDepth);if(r<.15||r>=1)continue;
   const blend=(1-THREE.MathUtils.smoothstep(Math.abs(along+.008),.010,.062))*(1-THREE.MathUtils.smoothstep(along,.005,.025));
   const scale=1+(1/r-1)*blend*.9;const correction=p.width.clone().multiplyScalar(x*(scale-1)).addScaledVector(p.depth,z*(scale-1));correction.clampLength(0,.012);point.add(correction);info.vertices++;info.maxCorrectionMm=Math.max(info.maxCorrectionMm,correction.length()*1000);
  }
 }};
}
