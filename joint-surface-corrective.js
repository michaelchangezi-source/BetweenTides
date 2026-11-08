import * as T from './vendor/three.module.js';
import {rigBone} from './couple-pose-helper.js';
import {skinTransformAt} from './dual-quaternion-skinning.js';

// Corrections live AFTER skinning. Never inverse-bake a moving pose into the
// bind surface: nearly singular blend matrices amplify the next frame's motion.
export function createJointSurfaceCorrective(actor,mesh,source,{upperBody=false}={}){
 const g=mesh.geometry,count=g.attributes.position.count,offset=g.attributes.homePoseCorrection,normalOffset=g.attributes.homePoseNormal;if(!offset)return null;
 const keyToGroup=new Map(),members=[],points=[],canonical=new Uint32Array(count);
 for(let i=0;i<count;i++){const p=source[i]?.[0],key=p?p.map(v=>Math.round(v*1e5)).join('/'):'extra'+i;let id=keyToGroup.get(key);if(id===undefined){id=members.length;keyToGroup.set(key,id);members.push([]);points.push(p||[0,20,0]);}members[id].push(i);canonical[i]=id;}
 const neighbours=members.map(()=>new Set()),faces=[];
 for(let t=0;t<g.index.count;t+=3){const tri=[0,1,2].map(k=>canonical[g.index.getX(t+k)]);faces.push(tri);for(let k=0;k<3;k++){const a=tri[k],b=tri[(k+1)%3];if(a!==b){neighbours[a].add(b);neighbours[b].add(a);}}}
 const pelvis=rigBone(actor,'Pelvis'),relative=(bone,hip)=>hip?pelvis.getWorldQuaternion(new T.Quaternion()).invert().multiply(bone.getWorldQuaternion(new T.Quaternion())):bone.quaternion.clone();
 const regions=[{bones:['L Thigh','R Thigh'].map(n=>rigBone(actor,n)),hip:true,limit:.025,mask:([x,y])=>T.MathUtils.smootherstep(y,-2.4,-1.1)*(1-T.MathUtils.smootherstep(y,.7,1.8))*(1-T.MathUtils.smootherstep(Math.abs(x),2.0,2.7))}];
 if(upperBody)regions.push({bones:['L UpperArm','R UpperArm','L Clavicle','R Clavicle'].map(n=>rigBone(actor,n)),limit:.025,mask:([x,y])=>T.MathUtils.smootherstep(y,3.6,4.45)*(1-T.MathUtils.smootherstep(y,5.9,6.35))*(1-T.MathUtils.smootherstep(Math.abs(x),2,2.8))});
 for(const [bone,position,radius,limit]of [['Calf',[1.581,-3.695,.320],.90,.014],['Forearm',[3.129,3.493,.132],.80,.012],['Hand',[4.312,2.452,1.757],.48,.006],['Foot',[2.196,-7.448,-.009],.58,.008]])for(const side of ['L','R']){
  const p=new T.Vector3(position[0]*(side==='L'?1:-1),position[1],position[2]);regions.push({bones:[rigBone(actor,side+' '+bone)],limit,mask:v=>1-T.MathUtils.smootherstep(p.distanceTo(new T.Vector3(...v)),radius*.25,radius)});
 }
 actor.updateMatrixWorld(true);regions.forEach(r=>{r.rest=r.bones.map(b=>relative(b,r.hip));r.mask=Float32Array.from(points,r.mask);});
 const active=points.map((_,i)=>i).filter(i=>regions.some(r=>r.mask[i]>.001)),activeSet=new Set(active),support=new Set(active);
 for(const i of active)for(const j of neighbours[i])support.add(j);
 const activeFaces=faces.filter(tri=>tri.some(i=>activeSet.has(i)));for(const tri of activeFaces)for(const i of tri)support.add(i);
 const weighted=neighbours.map((set,i)=>[...set].map(j=>{const a=points[i],b=points[j],distance=Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);return [j,1/Math.max(.02,distance)];}));
 const starts=new Uint32Array(members.length+1),adjacent=[],coefficients=[];for(let i=0;i<members.length;i++){starts[i]=adjacent.length;const total=weighted[i].reduce((sum,entry)=>sum+entry[1],0)||1;for(const [j,w]of weighted[i]){adjacent.push(j*3);coefficients.push(w/total);}}starts[members.length]=adjacent.length;const neighbourIndex=Uint32Array.from(adjacent),neighbourWeight=Float64Array.from(coefficients);
 const length=members.length*3,base=new Float64Array(length),bufferA=new Float64Array(length),bufferB=new Float64Array(length),normals=new Float64Array(length),memberBase=new Float64Array(count*3),weights=new Float32Array(members.length),limits=new Float32Array(members.length),v=new T.Vector3(),n=new T.Vector3();
 const track=['Spine','Spine1','Spine2',...regions.flatMap(r=>r.bones.map(b=>b.name.replace('Bip01_','').replaceAll('_',' ')))].map(label=>rigBone(actor,label));
 let previous=null,elapsed=1,enabled=true,wasActive=false,generation=0;const visits=new Uint32Array(members.length),needed=[],deformed=[];
 const stats={mode:'bounded-post-skin',vertices:active.reduce((s,i)=>s+members[i].length,0),weldedVertices:count-members.length,updates:0,maxOffsetMm:0,lastMs:0};
 const clear=()=>{offset.array.fill(0);normalOffset.array.fill(0);offset.needsUpdate=normalOffset.needsUpdate=true;};
 function update(dt){
  elapsed+=Math.max(0,dt);if(elapsed<1/30)return;elapsed=0;if(!enabled){if(wasActive)clear();wasActive=false;return;}
  actor.updateMatrixWorld(true);mesh.skeleton.update();const pose=track.map(b=>b.quaternion.clone());if(previous&&pose.every((q,i)=>q.angleTo(previous[i])<.0008))return;previous=pose;const began=performance.now();
  const strength=regions.map(r=>T.MathUtils.smootherstep(Math.max(...r.bones.map((b,i)=>r.rest[i].angleTo(relative(b,r.hip)))),r.hip?.35:.40,r.hip?1.15:1.35));
  let any=false;deformed.length=0;for(const i of active){let amount=0,limit=0;regions.forEach((r,j)=>{const w=r.mask[i]*strength[j];if(w>amount){amount=w;limit=r.limit;}});weights[i]=amount;limits[i]=limit;if(amount>0)deformed.push(i);if(amount>.001)any=true;}
  clear();if(!any){wasActive=false;stats.maxOffsetMm=0;return;}wasActive=true;
  needed.length=0;generation++;for(const i of deformed){if(visits[i]!==generation){visits[i]=generation;needed.push(i);}for(const j of neighbours[i])if(visits[j]!==generation){visits[j]=generation;needed.push(j);}}
  for(const i of needed){let x=0,y=0,z=0;for(const id of members[i]){mesh.getVertexPosition(id,v);memberBase.set(v.toArray(),id*3);x+=v.x;y+=v.y;z+=v.z;}const k=i*3,total=members[i].length;base[k]=bufferA[k]=bufferB[k]=x/total;base[k+1]=bufferA[k+1]=bufferB[k+1]=y/total;base[k+2]=bufferA[k+2]=bufferB[k+2]=z/total;}
  let fair=bufferA,next=bufferB;
  const pass=gain=>{for(const i of deformed){const k=i*3,amount=weights[i]*gain;if(!amount)continue;let x=0,y=0,z=0;const end=starts[i+1];if(starts[i]===end)continue;for(let edge=starts[i];edge<end;edge++){const at=neighbourIndex[edge],w=neighbourWeight[edge];x+=fair[at]*w;y+=fair[at+1]*w;z+=fair[at+2]*w;}next[k]=fair[k]+(x-fair[k])*amount;next[k+1]=fair[k+1]+(y-fair[k+1])*amount;next[k+2]=fair[k+2]+(z-fair[k+2])*amount;}const swap=fair;fair=next;next=swap;};
  for(let passIndex=0;passIndex<8;passIndex++){pass(.48);pass(-.50);}for(let passIndex=0;passIndex<5;passIndex++)pass(.22);
  stats.maxOffsetMm=0;const worldScale=mesh.matrixWorld.getMaxScaleOnAxis();
  for(const i of deformed){const k=i*3;v.set(fair[k]-base[k],fair[k+1]-base[k+1],fair[k+2]-base[k+2]).clampLength(0,limits[i]*weights[i]);fair[k]=base[k]+v.x;fair[k+1]=base[k+1]+v.y;fair[k+2]=base[k+2]+v.z;for(const id of members[i]){const at=id*3;v.set(fair[k]-memberBase[at],fair[k+1]-memberBase[at+1],fair[k+2]-memberBase[at+2]).clampLength(0,limits[i]*weights[i]);offset.setXYZ(id,v.x,v.y,v.z);stats.maxOffsetMm=Math.max(stats.maxOffsetMm,v.length()*worldScale*1000);}normals[k]=normals[k+1]=normals[k+2]=0;}
  for(const[a,b,c]of activeFaces){if(!weights[a]&&!weights[b]&&!weights[c])continue;const aa=a*3,bb=b*3,cc=c*3,x1=fair[bb]-fair[aa],y1=fair[bb+1]-fair[aa+1],z1=fair[bb+2]-fair[aa+2],x2=fair[cc]-fair[aa],y2=fair[cc+1]-fair[aa+1],z2=fair[cc+2]-fair[aa+2],nx=y1*z2-z1*y2,ny=z1*x2-x1*z2,nz=x1*y2-y1*x2;for(const i of[a,b,c]){const k=i*3;normals[k]+=nx;normals[k+1]+=ny;normals[k+2]+=nz;}}
  const bind=new T.Matrix3().setFromMatrix4(mesh.bindMatrix),inverse=new T.Matrix3().setFromMatrix4(mesh.bindMatrixInverse);
  for(const i of deformed){const k=i*3;n.set(normals[k],normals[k+1],normals[k+2]);if(n.lengthSq()<1e-15)continue;n.normalize();for(const id of members[i]){const transform=skinTransformAt(mesh,id);v.fromBufferAttribute(g.attributes.normal,id).applyMatrix3(bind).multiply(transform.scale).applyQuaternion(transform.q).applyMatrix3(inverse);const magnitude=v.length();v.multiplyScalar(-1).addScaledVector(n,magnitude).multiplyScalar(weights[i]);normalOffset.setXYZ(id,v.x,v.y,v.z);}}
  offset.needsUpdate=normalOffset.needsUpdate=true;stats.lastMs=performance.now()-began;stats.updates++;
 }
 return {update,stats,setEnabled(value){enabled=!!value;previous=null;elapsed=1;if(!enabled){clear();wasActive=false;}}};
}
