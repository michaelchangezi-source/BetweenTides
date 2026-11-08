import * as T from './vendor/three.module.js';

const glsl=`
vec4 homeQMul(vec4 a,vec4 b){return vec4(a.w*b.xyz+b.w*a.xyz+cross(a.xyz,b.xyz),a.w*b.w-dot(a.xyz,b.xyz));}
vec3 homeQRotate(vec3 p,vec4 q){return p+2.0*cross(q.xyz,cross(q.xyz,p)+q.w*p);}
vec4 homeMatrixQuaternion(mat3 m){
 float tr=m[0][0]+m[1][1]+m[2][2];vec4 q;float s;
 if(tr>0.0){s=sqrt(tr+1.0)*2.0;q=vec4((m[1][2]-m[2][1])/s,(m[2][0]-m[0][2])/s,(m[0][1]-m[1][0])/s,s*.25);}
 else if(m[0][0]>m[1][1]&&m[0][0]>m[2][2]){s=sqrt(1.0+m[0][0]-m[1][1]-m[2][2])*2.0;q=vec4(s*.25,(m[1][0]+m[0][1])/s,(m[2][0]+m[0][2])/s,(m[1][2]-m[2][1])/s);}
 else if(m[1][1]>m[2][2]){s=sqrt(1.0+m[1][1]-m[0][0]-m[2][2])*2.0;q=vec4((m[1][0]+m[0][1])/s,s*.25,(m[2][1]+m[1][2])/s,(m[2][0]-m[0][2])/s);}
 else{s=sqrt(1.0+m[2][2]-m[0][0]-m[1][1])*2.0;q=vec4((m[2][0]+m[0][2])/s,(m[2][1]+m[1][2])/s,s*.25,(m[0][1]-m[1][0])/s);}
 return normalize(q);
}
void homeDQPart(mat4 m,out vec4 q,out vec4 d,out vec3 s){
 s=vec3(length(m[0].xyz),length(m[1].xyz),length(m[2].xyz));if(dot(cross(m[0].xyz,m[1].xyz),m[2].xyz)<0.0)s.x=-s.x;
 q=homeMatrixQuaternion(mat3(m[0].xyz/s.x,m[1].xyz/s.y,m[2].xyz/s.z));d=.5*homeQMul(vec4(m[3].xyz,0.0),q);
}
void homeDQBlend(mat4 a,mat4 b,mat4 c,mat4 e,vec4 w,out vec4 q,out vec4 d,out vec3 s){
 vec4 qa,da,qb,db,qc,dc,qe,de;vec3 sa,sb,sc,se;
 homeDQPart(a,qa,da,sa);homeDQPart(b,qb,db,sb);homeDQPart(c,qc,dc,sc);homeDQPart(e,qe,de,se);
 float ab=dot(qa,qb)<0.0?-1.0:1.0,ac=dot(qa,qc)<0.0?-1.0:1.0,ae=dot(qa,qe)<0.0?-1.0:1.0;
 q=qa*w.x+qb*w.y*ab+qc*w.z*ac+qe*w.w*ae;d=da*w.x+db*w.y*ab+dc*w.z*ac+de*w.w*ae;
 float l=max(length(q),.000001);q/=l;d/=l;d-=q*dot(q,d);s=sa*w.x+sb*w.y+sc*w.z+se*w.w;
}
`;

function skeletonParts(skeleton){
 if(skeleton._homeDQCache?.version===skeleton._homeDQVersion)return skeleton._homeDQCache.parts;
 const parts=skeleton.bones.map((_,i)=>{const m=new T.Matrix4().fromArray(skeleton.boneMatrices,i*16),position=new T.Vector3(),q=new T.Quaternion(),scale=new T.Vector3();m.decompose(position,q,scale);const d=new T.Quaternion(position.x,position.y,position.z,0).multiply(q);return{q,d:new T.Vector4(d.x,d.y,d.z,d.w).multiplyScalar(.5),scale};});
 skeleton._homeDQCache={version:skeleton._homeDQVersion,parts};return parts;
}
function blended(mesh,index){
 const profiles=mesh.geometry.userData.homeDQProfiles;
 if(profiles){let cache=mesh._homeDQBlendCache;if(cache?.geometry!==mesh.geometry)cache=mesh._homeDQBlendCache={geometry:mesh.geometry,values:new Array(profiles.count)};const id=profiles.ids[index],entry=cache.values[id];if(entry?.version===mesh.skeleton._homeDQVersion)return entry;const result=blendRaw(mesh,index,entry);result.version=mesh.skeleton._homeDQVersion;cache.values[id]=result;return result;}
 return blendRaw(mesh,index);
}
function blendRaw(mesh,index,result){
 const parts=skeletonParts(mesh.skeleton),ids=mesh.geometry.attributes.skinIndex,weights=mesh.geometry.attributes.skinWeight,anchor=parts[ids.getX(index)].q;
 let rx=0,ry=0,rz=0,rw=0,dx=0,dy=0,dz=0,dw=0,sx=0,sy=0,sz=0;
 for(let k=0;k<4;k++){const weight=weights.getComponent(index,k);if(!weight)continue;const p=parts[ids.getComponent(index,k)],q=p.q,d=p.d,w=weight*(anchor.x*q.x+anchor.y*q.y+anchor.z*q.z+anchor.w*q.w<0?-1:1);rx+=q.x*w;ry+=q.y*w;rz+=q.z*w;rw+=q.w*w;dx+=d.x*w;dy+=d.y*w;dz+=d.z*w;dw+=d.w*w;sx+=p.scale.x*weight;sy+=p.scale.y*weight;sz+=p.scale.z*weight;}
 const inverse=1/(Math.hypot(rx,ry,rz,rw)||1);rx*=inverse;ry*=inverse;rz*=inverse;rw*=inverse;dx*=inverse;dy*=inverse;dz*=inverse;dw*=inverse;const dot=rx*dx+ry*dy+rz*dz+rw*dw;dx-=rx*dot;dy-=ry*dot;dz-=rz*dot;dw-=rw*dot;
 result??={q:new T.Quaternion(),translation:new T.Vector3(),scale:new T.Vector3()};result.q.set(rx,ry,rz,rw);result.scale.set(sx,sy,sz);result.translation.set(2*(-dw*rx+dx*rw-dy*rz+dz*ry),2*(-dw*ry+dx*rz+dy*rw-dz*rx),2*(-dw*rz-dx*ry+dy*rx+dz*rw));return result;
}
export const skinTransformAt=(mesh,index)=>blended(mesh,index);
function applyDQ(index,target){
 if(!this.userData.homeDQEnabled)T.SkinnedMesh.prototype.applyBoneTransform.call(this,index,target);
 else{const {q,translation,scale}=blended(this,index);target.applyMatrix4(this.bindMatrix).multiply(scale).applyQuaternion(q).add(translation).applyMatrix4(this.bindMatrixInverse);}
 const correction=this.geometry.attributes.homePoseCorrection;if(correction){target.x+=correction.getX(index);target.y+=correction.getY(index);target.z+=correction.getZ(index);}return target;
}
export function skinNormalAt(mesh,index,target=new T.Vector3()){
 target.fromBufferAttribute(mesh.geometry.attributes.normal,index);const {q,scale}=blended(mesh,index);return target.applyMatrix3(new T.Matrix3().setFromMatrix4(mesh.bindMatrix)).multiply(scale).applyQuaternion(q).applyMatrix3(new T.Matrix3().setFromMatrix4(mesh.bindMatrixInverse));
}
function hookMaterial(material,uniform){
 if(material.userData.homeDQHook===material.onBeforeCompile)return;
 const previous=material.onBeforeCompile,key=material.customProgramCacheKey();
 material.onBeforeCompile=(shader,renderer)=>{
  previous.call(material,shader,renderer);shader.uniforms.homeDQEnabled=uniform;if(shader.vertexShader.includes('vec4 homeQMul('))return;shader.vertexShader='uniform float homeDQEnabled;attribute vec3 homePoseCorrection;attribute vec3 homePoseNormal;\n'+glsl+shader.vertexShader;
  shader.vertexShader=shader.vertexShader.replace('#include <skinbase_vertex>',`#include <skinbase_vertex>
   #ifdef USE_SKINNING
   vec4 homeReal,homeDual;vec3 homeScale;homeDQBlend(boneMatX,boneMatY,boneMatZ,boneMatW,skinWeight,homeReal,homeDual,homeScale);
   #endif`);
  shader.vertexShader=shader.vertexShader.replace('#include <skinning_vertex>',`
   #ifdef USE_SKINNING
   if(homeDQEnabled>.5){vec3 point=(bindMatrix*vec4(transformed,1.0)).xyz;vec3 translation=2.0*homeQMul(homeDual,vec4(-homeReal.xyz,homeReal.w)).xyz;transformed=(bindMatrixInverse*vec4(homeQRotate(point*homeScale,homeReal)+translation,1.0)).xyz;}
   else{
    ${T.ShaderChunk.skinning_vertex}
   }
   #endif
   transformed+=homePoseCorrection;`);
  shader.vertexShader=shader.vertexShader.replace('#include <skinnormal_vertex>',`
   #ifdef USE_SKINNING
   if(homeDQEnabled>.5){objectNormal=mat3(bindMatrixInverse)*homeQRotate((mat3(bindMatrix)*objectNormal)*homeScale,homeReal);
    #ifdef USE_TANGENT
    objectTangent=mat3(bindMatrixInverse)*homeQRotate((mat3(bindMatrix)*objectTangent)*homeScale,homeReal);
    #endif
   }else{
    ${T.ShaderChunk.skinnormal_vertex}
   }
   #endif
   objectNormal+=homePoseNormal;`);
 };
 material.userData.homeDQHook=material.onBeforeCompile;material.customProgramCacheKey=()=>key+'-home-dqs-v1';material.needsUpdate=true;
}

// Rebind once in the neutral pose. Animation never inverts a nearly singular
// posed skin matrix or bakes the current pose back into the bind surface.
export function enableDualQuaternionSkinning(mesh){
 if(!mesh?.isSkinnedMesh)return;
 const skeleton=mesh.skeleton;if(!skeleton._homeDQWrapped){const update=skeleton.update;skeleton._homeDQVersion=0;skeleton.update=function(){update.call(this);this._homeDQVersion++;};skeleton._homeDQWrapped=true;}
 mesh.updateWorldMatrix(true,false);mesh.updateMatrixWorld(true);skeleton.update();const g=mesh.geometry,p=g.attributes.position,n=g.attributes.normal;
 // BufferGeometry.clone shares userData. Bind arrays belong to this geometry;
 // adding caches must never contaminate the reusable character template.
 g.userData={...g.userData};
 if(!g.userData.homeDQProfiles){const map=new Map(),ids=new Uint32Array(p.count),si=g.attributes.skinIndex,sw=g.attributes.skinWeight;for(let i=0;i<p.count;i++){const key=Array.from({length:4},(_,k)=>si.getComponent(i,k)+':'+sw.getComponent(i,k)).join('/');if(!map.has(key))map.set(key,map.size);ids[i]=map.get(key);}g.userData.homeDQProfiles={ids,count:map.size};}
 if(!g.attributes.homePoseCorrection){g.setAttribute('homePoseCorrection',new T.Float32BufferAttribute(new Float32Array(p.count*3),3));g.setAttribute('homePoseNormal',new T.Float32BufferAttribute(new Float32Array(p.count*3),3));}
 if(!g.userData.homeDQBind){
  const linear=p.array.slice(),linearNormals=n?.array.slice(),linearMorphs=Object.fromEntries(Object.entries(g.morphAttributes).map(([key,attrs])=>[key,attrs.map(a=>a.array.slice())])),target=new T.Vector3(),normal=new T.Vector3(),ids=g.attributes.skinIndex,weights=g.attributes.skinWeight,reference=new Map(),fromOutput=mesh.bindMatrixInverse.clone().invert(),toInput=mesh.bindMatrix.clone().invert();
  for(let i=0;i<p.count;i++){
   target.fromBufferAttribute(p,i);T.SkinnedMesh.prototype.applyBoneTransform.call(mesh,i,target);if(i%101===0)reference.set(i,target.clone());const {q,translation,scale}=blended(mesh,i);
   target.applyMatrix4(fromOutput).sub(translation).applyQuaternion(q.clone().conjugate()).divide(scale).applyMatrix4(toInput);p.setXYZ(i,target.x,target.y,target.z);
   if(n){const oldSkin=new T.Matrix4();oldSkin.elements.fill(0);for(let k=0;k<4;k++){const id=ids.getComponent(i,k),weight=weights.getComponent(i,k);for(let j=0;j<16;j++)oldSkin.elements[j]+=skeleton.boneMatrices[id*16+j]*weight;}oldSkin.premultiply(mesh.bindMatrixInverse).multiply(mesh.bindMatrix);const dqSkin=new T.Matrix4().compose(translation,q,scale).premultiply(mesh.bindMatrixInverse).multiply(mesh.bindMatrix),conversion=new T.Matrix3().setFromMatrix4(dqSkin).invert().multiply(new T.Matrix3().setFromMatrix4(oldSkin));normal.fromBufferAttribute(n,i).applyMatrix3(conversion).normalize();n.setXYZ(i,normal.x,normal.y,normal.z);for(const attrs of Object.values(g.morphAttributes))for(const attr of attrs){const delta=new T.Vector3().fromBufferAttribute(attr,i).applyMatrix3(conversion);attr.setXYZ(i,delta.x,delta.y,delta.z);}}
  }
  g.userData.homeDQBind={linear,linearNormals,dual:p.array.slice(),dualNormals:n?.array.slice(),linearMorphs,dualMorphs:Object.fromEntries(Object.entries(g.morphAttributes).map(([key,attrs])=>[key,attrs.map(a=>a.array.slice())]))};p.needsUpdate=true;if(n)n.needsUpdate=true;for(const attrs of Object.values(g.morphAttributes))for(const attr of attrs)attr.needsUpdate=true;g.computeBoundingSphere();
  mesh.userData.homeDQEnabled=true;let error=0;const bounds=new T.Box3();for(const [id,point]of reference){const after=applyDQ.call(mesh,id,new T.Vector3().fromBufferAttribute(p,id));error=Math.max(error,after.distanceTo(point));bounds.expandByPoint(after);}mesh.userData.homeDQInit={error,min:bounds.min.toArray(),max:bounds.max.toArray()};if(error>.0001)throw Error('Skin neutral fit changed by '+error+' m');
 }
 mesh.userData.homeDQEnabled=true;mesh.userData.homeDQUniform??={value:1};mesh.userData.homeDQUniform.value=1;mesh.applyBoneTransform=applyDQ;
 for(const mat of Array.isArray(mesh.material)?mesh.material:[mesh.material])hookMaterial(mat,mesh.userData.homeDQUniform);
 if(!mesh.userData.homeDQShadows){const source=Array.isArray(mesh.material)?mesh.material[0]:mesh.material,common={map:source.map,alphaMap:source.alphaMap,alphaTest:source.alphaTest,side:source.side},depth=new T.MeshDepthMaterial({...common,depthPacking:T.RGBADepthPacking}),distance=new T.MeshDistanceMaterial(common);hookMaterial(depth,mesh.userData.homeDQUniform);hookMaterial(distance,mesh.userData.homeDQUniform);mesh.userData.homeDQShadows={depth,distance,previousDepth:mesh.customDepthMaterial,previousDistance:mesh.customDistanceMaterial};mesh.customDepthMaterial=depth;mesh.customDistanceMaterial=distance;}
}
export function enableCharacterSkinning(actor){
 if(!['Michael','Karina','Sunderland'].includes(actor?.userData?.name))return actor;
 actor.updateMatrixWorld(true);actor.traverse(mesh=>{if(!mesh.isSkinnedMesh||!mesh.visible)return;if(!mesh.geometry.userData.homeDQBind){mesh.geometry=mesh.geometry.clone();mesh.userData.ownedGeometry=true;mesh.userData.sharedAsset=false;}enableDualQuaternionSkinning(mesh);});return actor;
}
export function disposeSkinningResources(mesh){const resources=mesh?.userData?.homeDQShadows;if(!resources)return;resources.depth.dispose();resources.distance.dispose();mesh.customDepthMaterial=resources.previousDepth;mesh.customDistanceMaterial=resources.previousDistance;delete mesh.userData.homeDQShadows;}
export function restoreSkinningForGeometry(mesh){if(mesh.geometry.userData.homeDQBind){setSkinningReview(mesh,true);enableDualQuaternionSkinning(mesh);}else{mesh.applyBoneTransform=T.SkinnedMesh.prototype.applyBoneTransform;mesh.userData.homeDQEnabled=false;if(mesh.userData.homeDQUniform)mesh.userData.homeDQUniform.value=0;disposeSkinningResources(mesh);}}

// Local QA comparison only; gameplay uses the volume-preserving path.
export function setSkinningReview(mesh,dual){
 const data=mesh.geometry.userData.homeDQBind;if(!data)throw Error('Missing neutral skin reference');const g=mesh.geometry;g.attributes.position.array.set(dual?data.dual:data.linear);g.attributes.position.needsUpdate=true;if(g.attributes.normal){g.attributes.normal.array.set(dual?data.dualNormals:data.linearNormals);g.attributes.normal.needsUpdate=true;}const morphs=dual?data.dualMorphs:data.linearMorphs;for(const [key,attrs]of Object.entries(g.morphAttributes))attrs.forEach((attr,i)=>{attr.array.set(morphs[key][i]);attr.needsUpdate=true;});for(const name of ['homePoseCorrection','homePoseNormal'])if(g.attributes[name]){g.attributes[name].array.fill(0);g.attributes[name].needsUpdate=true;}mesh.userData.homeDQEnabled=dual;mesh.userData.homeDQUniform??={value:dual?1:0};mesh.userData.homeDQUniform.value=dual?1:0;mesh.applyBoneTransform=applyDQ;
}


