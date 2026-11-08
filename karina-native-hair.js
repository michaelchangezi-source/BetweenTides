import * as T from './vendor/three.module.js';
import {rigBone} from './couple-pose-helper.js';
// Tuck the lower rear fold into the gathered root. It was a connected flap,
// not a disconnected island, and became visible when the neck tilted.
export function settleNapeFold(point,rear){
 const blend=T.MathUtils.smootherstep(-point.y,.085,.135)*rear;
 if(blend){point.x*=1-.9*blend;point.y=T.MathUtils.lerp(point.y,-.085,blend);point.z=T.MathUtils.lerp(point.z,-.130,blend);}
 return blend;
}
let tailMap;
export async function loadNativeHairDetail(){tailMap=await new T.TextureLoader().loadAsync('./assets/characters/karina-preview/hair-strands.png');tailMap.colorSpace=T.SRGBColorSpace;tailMap.flipY=false;tailMap.anisotropy=8;tailMap.userData.cachedAsset=true;}
export function attachNativeHair(actor,source,targetHead,eyeOrigin,{style='gathered'}={}){
 actor.updateMatrixWorld(true);source.updateMatrixWorld(true);
 const eye=n=>source.worldToLocal(rigBone(source,n).getWorldPosition(new T.Vector3())),origin=eye('LEye').add(eye('REye')).multiplyScalar(.5),skeleton=targetHead.skeleton;skeleton.update();
 const sources=[];source.traverse(m=>{if(m.isSkinnedMesh&&/head|opacity/i.test(m.material?.name||''))sources.push(m);});let triangles=0;
 for(const donor of sources){
  const old=donor.geometry,isCards=/opacity/i.test(donor.material.name);if(isCards)continue;const g=old.clone(),keep=[];
  if(!isCards){const map=donor.material.map,c=document.createElement('canvas');c.width=map.image.width;c.height=map.image.height;const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(map.image,0,0);const px=ctx.getImageData(0,0,c.width,c.height).data;
   const hair=i=>{const uv=new T.Vector2(old.attributes.uv.getX(i),old.attributes.uv.getY(i));map.transformUv(uv);const {x:u,y:v}=uv;if((u>.33&&u<.66&&v>.15&&v<.57)||(u<.19&&v>.58)||(u>.19&&u<.34&&v>.85))return false;const k=(Math.min(c.height-1,Math.max(0,Math.floor(v*c.height)))*c.width+Math.min(c.width-1,Math.max(0,Math.floor(u*c.width))))*4;return (px[k]+px[k+1]+px[k+2])/3<125;};
   for(let j=0;j<old.index.count;j+=3){const ids=[old.index.getX(j),old.index.getX(j+1),old.index.getX(j+2)];if(ids.filter(hair).length>=2)keep.push(...ids);}// Recover only small enclosed rejected islands. Pixel brightness must
   // not cut holes through specular highlights inside an otherwise sound scalp.
   const chosen=new Set();for(let k=0;k<keep.length;k+=3)chosen.add(keep.slice(k,k+3).join(','));
   const trianglesAll=[],edgeOwners=new Map(),canonical=[],weldIds=new Map(),pp=old.attributes.position;
   for(let i=0;i<pp.count;i++){const key=[pp.getX(i),pp.getY(i),pp.getZ(i)].map(v=>Math.round(v*1e5)).join(',');if(!weldIds.has(key))weldIds.set(key,weldIds.size);canonical[i]=weldIds.get(key);}
   for(let k=0;k<old.index.count;k+=3){const tri=[0,1,2].map(j=>old.index.getX(k+j)),id=trianglesAll.length;trianglesAll.push({tri,kept:chosen.has(tri.join(',')),adj:new Set(),open:false});for(let j=0;j<3;j++){const key=[canonical[tri[j]],canonical[tri[(j+1)%3]]].sort((a,b)=>a-b).join(',');const owners=edgeOwners.get(key)||[];owners.push(id);edgeOwners.set(key,owners);}}
   for(const owners of edgeOwners.values()){if(owners.length===1)trianglesAll[owners[0]].open=true;for(const a of owners)for(const b of owners)if(a!==b)trianglesAll[a].adj.add(b);}
   const seen=new Set();let recovered=0;
   for(let start=0;start<trianglesAll.length;start++){if(seen.has(start)||trianglesAll[start].kept)continue;const queue=[start],part=[],border=new Set();let open=false,protectedFace=false;
    while(queue.length){const i=queue.pop();if(seen.has(i))continue;seen.add(i);const t=trianglesAll[i];part.push(i);open||=t.open;for(const v of t.tri){const u=old.attributes.uv.getX(v),y=old.attributes.uv.getY(v);if((u>.33&&u<.66&&y>.17&&y<.57)||(u<.19&&y>.58)||(u>.19&&u<.34&&y>.85))protectedFace=true;}for(const j of t.adj)if(trianglesAll[j].kept)border.add(j);else if(!seen.has(j))queue.push(j);}
    if(part.length<=64&&!open&&!protectedFace&&border.size>=3)for(const i of part){keep.push(...trianglesAll[i].tri);recovered++;}
   }
   actor.userData.recoveredHairTriangles=(actor.userData.recoveredHairTriangles||0)+recovered;
   g.setIndex(keep);
  }
  triangles+=g.index.count/3;
  const material=new T.MeshPhysicalMaterial({map:donor.material.map,normalMap:null,normalScale:new T.Vector2(0,0),side:T.DoubleSide,roughness:.85,metalness:0,specularIntensity:.12,color:0xb3b3b3,envMapIntensity:.2,alphaTest:isCards?.35:0,alphaToCoverage:false});material.name='karina-native-hair-'+(isCards?'strands':'base');if(!isCards){material.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nfloat hairLuma=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));diffuseColor.rgb=max(mix(diffuseColor.rgb,vec3(hairLuma),.30)*.90,vec3(.0028,.0026,.0025));');};material.customProgramCacheKey=()=> 'native-hair-neutral-dark-2';}
  const mesh=new T.SkinnedMesh(g,material);mesh.name=isCards?'Karina-native-hair-strands':'Karina-native-hair-base';mesh.userData.ownedGeometry=true;mesh.position.copy(targetHead.position);mesh.quaternion.copy(targetHead.quaternion);mesh.scale.copy(targetHead.scale);targetHead.parent.add(mesh);mesh.bind(skeleton,targetHead.bindMatrix);mesh.frustumCulled=false;mesh.updateMatrixWorld(true);donor.skeleton.update();
  const toMesh=mesh.matrixWorld.clone().invert().multiply(actor.matrixWorld),usedVertices=new Set(g.index.array);let foldedVertices=0;
  for(let i=0;i<g.attributes.position.count;i++){const weighted=new T.Matrix4();weighted.elements.fill(0);for(let k=0;k<4;k++){const mapped=skeleton.bones.findIndex(b=>b.name==='Bip01_Head'),w=k===0?1:0;if(mapped<0)throw Error('Head bone missing for hair');g.attributes.skinIndex.setComponent(i,k,mapped);g.attributes.skinWeight.setComponent(i,k,w);for(let j=0;j<16;j++)weighted.elements[j]+=skeleton.boneMatrices[mapped*16+j]*w;}
   const skin=mesh.bindMatrixInverse.clone().multiply(weighted).multiply(mesh.bindMatrix),p=source.worldToLocal(donor.localToWorld(donor.getVertexPosition(i,new T.Vector3()))).sub(origin);p.x*=.94;p.z*=.96;
    const rear=1-T.MathUtils.smootherstep(p.z,-.045,.015);
    if(style==='bob'){
     const lower=T.MathUtils.smootherstep(-p.y,.05,.20);p.x*=1+.12*lower;
     const end=-.145-.018*Math.sin(p.x*45);if(p.y<end)p.y=end+(p.y-end)*.06;
     p.z+=.018*lower;
    }else{
   const gather=T.MathUtils.smootherstep(-p.y,.005,.135),blend=gather*rear;
   p.x*=1-.74*blend;p.z=T.MathUtils.lerp(p.z,-.115,blend*.88);
   if(p.y<-.12&&rear>.5)p.y=-.12+(p.y+.12)*.18;
   if(settleNapeFold(p,rear)>.01&&usedVertices.has(i))foldedVertices++;
    }
   p.add(eyeOrigin).applyMatrix4(toMesh).applyMatrix4(skin.invert());g.attributes.position.setXYZ(i,...p.toArray());
  }
  actor.userData.nativeNapeRepair={foldedVertices,retainedTriangles:g.index.count/3};
  g.deleteAttribute('tangent');g.computeVertexNormals();const weld=new Map(),np=g.attributes.position,nn=g.attributes.normal;for(const i of new Set(g.index.array)){const key=[np.getX(i),np.getY(i),np.getZ(i)].map(v=>Math.round(v*1e5)).join(',');const list=weld.get(key)||[];list.push(i);weld.set(key,list);}for(const list of weld.values()){const avg=new T.Vector3();for(const i of list)avg.add(new T.Vector3().fromBufferAttribute(nn,i));avg.normalize();for(const i of list)nn.setXYZ(i,avg.x,avg.y,avg.z);}  g.computeBoundingSphere();
 }
  if(style==='bob'){
   actor.traverse(m=>{if(m.isMesh&&/^Karina-native-hair/.test(m.name)){m.name='Caroline-layered-bob';m.material.color.set('#667785');m.material.roughness=.55;m.material.envMapIntensity=.4;}});
   source.userData.mixer.stopAllAction();source.userData.mixer.uncacheRoot(source.userData.model);actor.userData.hairStyle='caroline-side-part-bob-v1';actor.userData.hairTriangles=triangles;return;
  }
 // The gathered native surface ends at the nape; a closed textured tail
 // follows the same head joint and overlaps its attachment without open rims.
 const path=new T.CatmullRomCurve3([[0,-.09,-.135],[0,-.14,-.165],[.008,-.21,-.16],[.02,-.28,-.13],[.029,-.32,-.095]].map(v=>new T.Vector3(...v).add(eyeOrigin)));
 const rows=32,sides=24,frames=path.computeFrenetFrames(rows,false),vertices=[],uvs=[],indices=[];
 for(let i=0;i<=rows;i++){const t=i/rows,c=path.getPoint(t),radius=(.018*Math.pow(1-t,.65)+.00008)*(1+.12*Math.sin(t*Math.PI));for(let j=0;j<=sides;j++){const a=j/sides*Math.PI*2,n=frames.normals[i].clone().multiplyScalar(Math.cos(a)).addScaledVector(frames.binormals[i],Math.sin(a));vertices.push(...c.clone().addScaledVector(n,radius*(1+.13*Math.cos(a*5+t*1.2))).toArray());uvs.push(.20+.60*j/sides,.08+.72*t);if(i<rows&&j<sides){const k=i*(sides+1)+j;indices.push(k,k+sides+1,k+1,k+1,k+sides+1,k+sides+2);}}}
 for(const i of [0,rows]){const centre=vertices.length/3;vertices.push(...path.getPoint(i/rows).toArray());uvs.push(.5,i? .8:.08);for(let j=0;j<sides;j++){const a=i*(sides+1)+j;indices.push(centre,i?a:a+1,i?a+1:a);}}
 const tail=new T.BufferGeometry();tail.setAttribute('position',new T.Float32BufferAttribute(vertices,3));tail.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));tail.setIndex(indices);
 const headId=skeleton.bones.findIndex(b=>b.name==='Bip01_Head'),skin=new T.Matrix4().fromArray(skeleton.boneMatrices,headId*16),toBind=targetHead.bindMatrix.clone().invert().multiply(skin.clone().invert()).multiply(targetHead.bindMatrixInverse.clone().invert()).multiply(targetHead.matrixWorld.clone().invert()).multiply(actor.matrixWorld);
 tail.applyMatrix4(toBind);tail.computeVertexNormals();const weights=new Float32Array(tail.attributes.position.count*4),ids=new Uint16Array(weights.length);for(let i=0;i<weights.length;i+=4){ids[i]=headId;weights[i]=1;}tail.setAttribute('skinIndex',new T.Uint16BufferAttribute(ids,4));tail.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
 const tailMaterial=new T.MeshStandardMaterial({map:tailMap,color:0x777b81,roughness:.83,envMapIntensity:.25,side:T.DoubleSide});tailMaterial.name='karina-native-tail';
 const tailMesh=new T.SkinnedMesh(tail,tailMaterial);tailMesh.name='Karina-tied-tail';tailMesh.position.copy(targetHead.position);tailMesh.quaternion.copy(targetHead.quaternion);tailMesh.scale.copy(targetHead.scale);targetHead.parent.add(tailMesh);tailMesh.bind(skeleton,targetHead.bindMatrix);tailMesh.frustumCulled=false;tailMesh.userData.ownedGeometry=true;triangles+=indices.length/3;
 source.userData.mixer.stopAllAction();source.userData.mixer.uncacheRoot(source.userData.model);actor.userData.hairStyle='layered-native-straight-v6';actor.userData.hairTriangles=triangles;
}
