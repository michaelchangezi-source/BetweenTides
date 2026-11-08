import * as THREE from './vendor/three.module.js';
import {normalizeSunderlandFullness} from './sunderland-profile.js';
const bases=new WeakMap();
const smooth=THREE.MathUtils.smootherstep;

// Measure the front garment envelope above the rib-cage plane. This is a
// comparative clothing-volume measure, not the entire torso's bounding box.
function envelope(positions,triangles){
 let volume=0;
 for(let t=0;t<triangles.length;t+=3){
  const a=triangles[t]*3,b=triangles[t+1]*3,c=triangles[t+2]*3;
  const area=Math.abs((positions[b]-positions[a])*(positions[c+2]-positions[a+2])-(positions[c]-positions[a])*(positions[b+2]-positions[a+2]))*.5;
  volume+=area*(Math.max(0,-positions[a+1]-.08)+Math.max(0,-positions[b+1]-.08)+Math.max(0,-positions[c+1]-.08))/3;
 }
 return volume;
}
export function fitSunderlandClothes(actor){
 const ratio=normalizeSunderlandFullness(actor.userData.sunderlandDesign?.fullness);
 let mesh;actor.userData.model.traverse(m=>{if(!mesh&&m.isSkinnedMesh&&/body/i.test(m.material?.name||''))mesh=m;});
 if(!mesh||!actor.userData.sunderlandWardrobe)return;
 const g=mesh.geometry,p=g.attributes.position;
 let base=bases.get(g);
 if(!base){
  const positions=p.array.slice(),normals=g.attributes.normal.array.slice(),triangles=[],mask=[];
  for(let i=0;i<p.count;i++)mask[i]=smooth(-p.getY(i),.055,.12)*smooth(p.getZ(i),.285,.35)*(1-smooth(p.getZ(i),.525,.605))*(1-smooth(Math.abs(p.getX(i)),.17,.24));
  for(let t=0;t<g.index.count;t+=3){const ids=[g.index.getX(t),g.index.getX(t+1),g.index.getX(t+2)];if(ids.every(i=>p.getY(i)<-.055&&Math.abs(p.getX(i))<.245&&p.getZ(i)>.28&&p.getZ(i)<.61))triangles.push(...ids);}
  base={positions,normals,mask,triangles,volume:envelope(positions,triangles)};bases.set(g,base);
 }
 if(!base.volume)throw Error('Missing Sunderland garment fit surface');
 const deform=gain=>{for(let i=0;i<p.count;i++){const k=i*3,x=base.positions[k],y=base.positions[k+1],z=base.positions[k+2],w=base.mask[i]*gain;p.setXYZ(i,x*(1+.10*w),y-Math.max(0,-y-.08)*.40*w,z+(z-.43)*.035*w);}return envelope(p.array,base.triangles)/base.volume;};
 let low=0,high=8;for(let i=0;i<32;i++){const mid=(low+high)/2;if(deform(mid)<ratio)low=mid;else high=mid;}const measured=deform((low+high)/2);
 g.computeVertexNormals();g.deleteAttribute('tangent');
 const n=g.attributes.normal,groups=new Map();let changed=0,maxShift=0;
 for(let i=0;i<p.count;i++){
  const k=i*3;if(!base.mask[i]){n.setXYZ(i,...base.normals.slice(k,k+3));continue;}
  changed++;maxShift=Math.max(maxShift,Math.hypot(p.getX(i)-base.positions[k],p.getY(i)-base.positions[k+1],p.getZ(i)-base.positions[k+2]));
  const key=[p.getX(i),p.getY(i),p.getZ(i)].map(v=>Math.round(v*1e5)).join(',');(groups.get(key)||groups.set(key,[]).get(key)).push(i);
 }
 for(const ids of groups.values()){const sum=new THREE.Vector3();for(const i of ids)sum.add(new THREE.Vector3().fromBufferAttribute(n,i));sum.normalize();for(const i of ids)n.setXYZ(i,...sum.toArray());}
 p.needsUpdate=n.needsUpdate=true;g.computeBoundingBox();g.computeBoundingSphere();
 actor.userData.sunderlandClothesFit={target:ratio,measuredRatio:measured,changedVertices:changed,maxShiftMm:maxShift*1000,measure:'front garment envelope relative to Karina',revision:1};
}
