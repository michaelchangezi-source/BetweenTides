import {applyCustomNightwear} from './body-customization-runtime.js';
import {enableCharacterSkinning,disposeSkinningResources} from './dual-quaternion-skinning.js';
import {applySunderlandSleepwear} from './sunderland-sleepwear.js';
import * as THREE from './vendor/three.module.js';

const BONE={pelvis:'Bip01_Pelvis',spine:'Bip01_Spine',spine1:'Bip01_Spine1',spine2:'Bip01_Spine2',leftThigh:'Bip01_L_Thigh',rightThigh:'Bip01_R_Thigh',leftCalf:'Bip01_L_Calf',rightCalf:'Bip01_R_Calf',leftArm:'Bip01_L_UpperArm',rightArm:'Bip01_R_UpperArm'};

function cottonTexture(base,accent,plaid=false){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
 const ctx=canvas.getContext('2d');ctx.fillStyle=base;ctx.fillRect(0,0,128,128);
 for(let i=0;i<128;i+=2){ctx.strokeStyle=i%4?accent:base;ctx.globalAlpha=i%4?.16:.24;ctx.lineWidth=.55;ctx.beginPath();ctx.moveTo(i,0);ctx.lineTo(i,128);ctx.stroke();ctx.beginPath();ctx.moveTo(0,i);ctx.lineTo(128,i);ctx.stroke();}
 if(plaid){ctx.globalAlpha=.14;ctx.fillStyle='#d7d0bd';for(let i=0;i<128;i+=32){ctx.fillRect(i,0,5,128);ctx.fillRect(0,i,128,5);}ctx.globalAlpha=.10;ctx.fillStyle='#1f3c46';for(let i=16;i<128;i+=32){ctx.fillRect(i,0,2,128);ctx.fillRect(0,i,128,2);}}
 ctx.globalAlpha=1;const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.repeat.set(3,5);texture.anisotropy=4;texture.userData.coupleOwned=true;return texture;
}

function cottonReliefTexture(){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=128;const ctx=canvas.getContext('2d');
 ctx.fillStyle='#a8a8a8';ctx.fillRect(0,0,128,128);
 for(let i=0;i<128;i+=2){ctx.strokeStyle=i%4?'#bcbcbc':'#8f8f8f';ctx.globalAlpha=.28;ctx.lineWidth=.55;ctx.beginPath();ctx.moveTo(i,0);ctx.lineTo(i,128);ctx.stroke();ctx.beginPath();ctx.moveTo(0,i);ctx.lineTo(128,i);ctx.stroke();}
 ctx.globalAlpha=.16;ctx.strokeStyle='#d8d8d8';for(let i=-128;i<128;i+=9){ctx.beginPath();ctx.moveTo(i,0);ctx.lineTo(i+128,128);ctx.stroke();}
 ctx.globalAlpha=1;const texture=new THREE.CanvasTexture(canvas);texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.repeat.set(9,13);texture.anisotropy=4;texture.userData.coupleOwned=true;return texture;
}

function findBody(actor){let source=null;actor.userData.model?.traverse(mesh=>{if(!source&&mesh.isSkinnedMesh&&/body/i.test(mesh.material?.name||''))source=mesh;});return source;}

function makeSkinWriter(actor,source){
 actor.updateMatrixWorld(true);source.skeleton.update();
 const boneIndex=new Map(source.skeleton.bones.map((bone,index)=>[bone.name,index])),boneMatrices=source.skeleton.boneMatrices,actorWorld=actor.matrixWorld.clone();
 return (point,influences)=>{
  const weighted=new THREE.Matrix4(),elements=weighted.elements;elements.fill(0);let total=0;
  for(const [name,weight] of influences){const index=boneIndex.get(name);if(index===undefined||weight<=0)continue;total+=weight;for(let n=0;n<16;n++)elements[n]+=boneMatrices[index*16+n]*weight;}
  if(total<=0)throw new Error('Nightwear rig bone unavailable');for(let n=0;n<16;n++)elements[n]/=total;
  const target=new THREE.Vector3(point[0],point[1],point[2]).applyMatrix4(actorWorld),inverse=weighted.invert();target.applyMatrix4(inverse);
  const indices=[0,0,0,0],weights=[0,0,0,0];let slot=0;for(const [name,weight] of influences){const index=boneIndex.get(name);if(index===undefined||weight<=0||slot===4)continue;indices[slot]=index;weights[slot]=weight/total;slot++;}return {target,indices,weights};
 };
}

function buildMesh(actor,source,name,vertices,indices,material){
 const write=makeSkinWriter(actor,source),positions=[],skinIndices=[],skinWeights=[],uvs=[],colors=[];
 for(const vertex of vertices){const result=write(vertex.point,vertex.bones),color=new THREE.Color(vertex.color||'#ffffff');positions.push(...result.target.toArray());skinIndices.push(...result.indices);skinWeights.push(...result.weights);uvs.push(...(vertex.uv||[0,0]));colors.push(color.r,color.g,color.b);}
 const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(skinIndices,4));geometry.setAttribute('skinWeight',new THREE.Float32BufferAttribute(skinWeights,4));geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geometry.setIndex(indices);geometry.computeVertexNormals();geometry.computeBoundingSphere();
 const mesh=new THREE.SkinnedMesh(geometry,material);mesh.name=name;mesh.castShadow=mesh.receiveShadow=true;mesh.frustumCulled=false;mesh.userData.ownedGeometry=true;mesh.position.copy(source.position);mesh.quaternion.copy(source.quaternion);mesh.scale.copy(source.scale);source.parent.add(mesh);mesh.bind(source.skeleton,source.bindMatrix);return mesh;
}

function shell(actor,source,name,rows,segments,material,fold=0){
 const vertices=[],indices=[];
 for(let row=0;row<rows.length;row++){const r=rows[row];for(let n=0;n<segments;n++){const angle=n/segments*Math.PI*2,side=Math.sin(angle),front=Math.cos(angle),wave=1+fold*r.fold*(.58*Math.sin(angle*3)+.28*Math.sin(angle*5+.7)+.14*Math.cos(angle*7)),seam=Math.abs(Math.abs(side)-1)<.045,hem=row===rows.length-1;vertices.push({point:[r.x*side*wave,r.y,r.z*front*(1+fold*r.fold*.28*Math.cos(angle*4))],bones:r.bones,uv:[n/segments*3,row/(rows.length-1)*5],color:seam||hem?r.trim:(r.color||'#ffffff')});}}
 for(let row=0;row<rows.length-1;row++)for(let n=0;n<segments;n++){const next=(n+1)%segments,a=row*segments+n,b=row*segments+next,c=(row+1)*segments+n,d=(row+1)*segments+next;indices.push(a,c,b,b,c,d);}
 const last=rows.at(-1),center=vertices.length,base=(rows.length-1)*segments;vertices.push({point:[0,last.y,0],bones:last.bones,uv:[.5,.5],color:last.trim});for(let n=0;n<segments;n++)indices.push(base+n,base+(n+1)%segments,center);return buildMesh(actor,source,name,vertices,indices,material);
}

function tube(actor,source,name,points,radius,segments,material,color){
 const vertices=[],indices=[],up=new THREE.Vector3(0,1,0);
 for(let row=0;row<points.length;row++){const item=points[row],ringRadius=item.radius??radius,ringDepth=item.depth??ringRadius,p=new THREE.Vector3(...item.point),before=new THREE.Vector3(...points[Math.max(0,row-1)].point),after=new THREE.Vector3(...points[Math.min(points.length-1,row+1)].point),axis=after.sub(before).normalize();let side=new THREE.Vector3().crossVectors(axis,up);if(side.lengthSq()<.01)side.set(1,0,0);side.normalize();const other=new THREE.Vector3().crossVectors(axis,side).normalize();for(let n=0;n<segments;n++){const angle=n/segments*Math.PI*2,wave=1+(item.fold||0)*(.7*Math.sin(angle*3+.4)+.3*Math.cos(angle*5)),offset=side.clone().multiplyScalar(Math.cos(angle)*ringRadius*wave).addScaledVector(other,Math.sin(angle)*ringDepth*wave);vertices.push({point:p.clone().add(offset).toArray(),bones:item.bones,uv:[n/segments*2,row],color});}}
 for(let row=0;row<points.length-1;row++)for(let n=0;n<segments;n++){const next=(n+1)%segments,a=row*segments+n,b=row*segments+next,c=(row+1)*segments+n,d=(row+1)*segments+next;indices.push(a,b,c,b,d,c);}
 const top=vertices.length,last=points.at(-1),bottom=top+1,base=(points.length-1)*segments;vertices.push({point:points[0].point,bones:points[0].bones,uv:[.5,.5],color},{point:last.point,bones:last.bones,uv:[.5,.5],color});
 for(let n=0;n<segments;n++){const next=(n+1)%segments;indices.push(top,next,n,base+n,base+next,bottom);}return buildMesh(actor,source,name,vertices,indices,material);
}

function nightdressSkirt(actor,source,material){
 const rows=[
  {y:1.055,x:.145,z:.112,fold:.012,thigh:0},
  {y:1.030,x:.155,z:.125,fold:.020,thigh:0},
  {y:1.006,x:.175,z:.142,fold:.030,thigh:0},
  {y:.980,x:.190,z:.155,fold:.040,thigh:.04},
  {y:.945,x:.201,z:.163,fold:.048,thigh:.10},
  {y:.907,x:.212,z:.172,fold:.054,thigh:.18},
  {y:.867,x:.222,z:.180,fold:.058,thigh:.29},
  {y:.825,x:.225,z:.187,fold:.060,thigh:.42},
  {y:.797,x:.230,z:.193,fold:.052,thigh:.54}
 ];
 const segments=48,vertices=[],indices=[];
 for(let row=0;row<rows.length;row++){
  const r=rows[row],v=row/(rows.length-1);
  for(let n=0;n<segments;n++){
   const angle=n/segments*Math.PI*2,side=Math.sin(angle),front=Math.cos(angle);
   const channels=.62*Math.sin(angle*8+.22)+.27*Math.sin(angle*12-.55)+.11*Math.cos(angle*3+.4);
   const gathered=Math.sin(angle*12+.35)*(.006*(1-v)+.002);
   const radial=1+r.fold*channels,hem=row===rows.length-1?(.009*Math.sin(angle*5+.45)+.006*Math.sin(angle*9-.8)+.003*Math.cos(angle*2)) : 0;
   const waistWeight=THREE.MathUtils.clamp((r.y-.980)/.075,0,1)*.55;
   const thighWeight=r.thigh*(.18+.12*Math.abs(side)),leftWeight=thighWeight*(.5+.5*side),rightWeight=thighWeight-leftWeight;
   const shade=new THREE.Color('#e3e8e8').multiplyScalar(.94+.045*(channels*.5+.5));
   vertices.push({point:[r.x*side*radial,r.y+hem,r.z*front*(1+r.fold*.72*channels)+gathered],bones:[[BONE.pelvis,1-thighWeight-waistWeight],[BONE.spine,waistWeight],[BONE.leftThigh,leftWeight],[BONE.rightThigh,rightWeight]],uv:[n/segments*4,v*6],color:'#'+shade.getHexString()});
  }
 }
 for(let row=0;row<rows.length-1;row++)for(let n=0;n<segments;n++){const next=(n+1)%segments,a=row*segments+n,b=row*segments+next,c=(row+1)*segments+n,d=(row+1)*segments+next;indices.push(a,c,b,b,c,d);}
 const waistCentre=vertices.length;vertices.push({point:[0,rows[0].y,0],bones:[[BONE.pelvis,.45],[BONE.spine,.55]],uv:[.5,.5],color:'#e3e8e8'});for(let n=0;n<segments;n++)indices.push(n,(n+1)%segments,waistCentre);
 return buildMesh(actor,source,'Karina cotton nightdress skirt',vertices,indices,material);
}

function recolorKarinaUnderlayer(actor,owned){
 actor.userData.model.traverse(mesh=>{if(!mesh.isMesh||!/body/i.test(mesh.material?.name||''))return;const material=mesh.material,original=material.map,image=original?.image;if(!image)return;const canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;const context=canvas.getContext('2d',{willReadFrequently:true});context.drawImage(image,0,0);const pixels=context.getImageData(0,0,canvas.width,canvas.height),data=pixels.data;let changed=0;
  for(let p=0;p<data.length;p+=4){const r=data[p],g=data[p+1],b=data[p+2],index=p/4,u=index%canvas.width/canvas.width,v=Math.floor(index/canvas.width)/canvas.height,max=Math.max(r,g,b),min=Math.min(r,g,b),island=(u>.295&&u<.715&&(v<.292||v>.49))||(u>.043&&u<.080&&v>.29&&v<.49),purple=r>32&&r>g*1.7&&b>g*1.3&&b<r*.88,darkCloth=max<105&&max-min<28;if(island&&data[p+3]>240&&(purple||darkCloth)){const light=.55+(r+g+b)/765*.65;data[p]=78*light;data[p+1]=112*light;data[p+2]=126*light;changed++;}}
  context.putImageData(pixels,0,0);const map=new THREE.CanvasTexture(canvas);map.flipY=original.flipY;map.colorSpace=original.colorSpace;map.wrapS=original.wrapS;map.wrapT=original.wrapT;map.anisotropy=original.anisotropy;map.userData.coupleOwned=true;owned.push({material,original,map,roughness:material.roughness});material.map=map;material.roughness=1;material.needsUpdate=true;actor.userData.nightwear.garmentPixels+=changed;});
}

function maskMichaelSourceTrousers(actor,owned){
 actor.userData.model.traverse(mesh=>{
  if(!mesh.isSkinnedMesh||!/body/i.test(mesh.material?.name||''))return;const source=mesh.geometry,index=source.index?.array,pos=source.attributes.position,skinIndex=source.attributes.skinIndex,skinWeight=source.attributes.skinWeight;if(!index||!pos||!skinIndex||!skinWeight)return;
  const lowerNames=new Set([BONE.pelvis,BONE.leftThigh,BONE.rightThigh,BONE.leftCalf,BONE.rightCalf]),lowerBones=new Set();mesh.skeleton.bones.forEach((bone,i)=>{if(lowerNames.has(bone.name))lowerBones.add(i);});
  const influence=vertex=>{let total=0;for(let slot=0;slot<4;slot++){const bone=slot===0?skinIndex.getX(vertex):slot===1?skinIndex.getY(vertex):slot===2?skinIndex.getZ(vertex):skinIndex.getW(vertex),weight=slot===0?skinWeight.getX(vertex):slot===1?skinWeight.getY(vertex):slot===2?skinWeight.getZ(vertex):skinWeight.getW(vertex);if(lowerBones.has(bone))total+=weight;}return total;};
  const kept=[];let removed=0;for(let i=0;i<index.length;i+=3){const a=index[i],b=index[i+1],c=index[i+2],z=(pos.getZ(a)+pos.getZ(b)+pos.getZ(c))/3,weight=(influence(a)+influence(b)+influence(c))/3;if(z<.16&&z>-.99&&weight>.18)removed++;else kept.push(a,b,c);}
  if(!removed)return;const geometry=source.clone();geometry.setIndex(kept);geometry.computeBoundingBox();geometry.computeBoundingSphere();mesh.geometry=geometry;owned.push({mesh,source,geometry,removed});actor.userData.nightwear.maskedTriangles=(actor.userData.nightwear.maskedTriangles||0)+removed;
 });
}

function taperNightdressLegShell(actor,mesh,geometry){
 const positions=geometry.attributes.position,original=mesh.geometry.attributes.position,changed=new Set(),centres={};
 for(const side of ['L','R'])for(const label of ['Calf','Foot']){const i=mesh.skeleton.bones.findIndex(b=>b.name===`Bip01_${side}_${label}`);if(i>=0)centres[side+label]=new THREE.Vector3().setFromMatrixPosition(mesh.skeleton.boneInverses[i].clone().invert());}
 // Fit the existing continuous leg surface to the calf-to-ankle centreline.
 // The shoe opening and every shoe vertex below it retain their source shape.
 for(let i=0;i<positions.count;i++){
  const x=positions.getX(i),y=positions.getY(i),z=positions.getZ(i);if(z<=-.935||z>=-.47||(z<-.885&&y<-.075))continue;
  const side=x>=0?'L':'R',knee=centres[side+'Calf'],ankle=centres[side+'Foot'];if(!knee||!ankle)continue;
  const t=THREE.MathUtils.clamp((knee.z-z)/(knee.z-ankle.z),0,1),centre=knee.clone().lerp(ankle,t),angle=Math.atan2((y-centre.y)/1.08,x-centre.x);
  const belowCalf=THREE.MathUtils.clamp((t-.30)/.70,0,1),rx=t<.30?THREE.MathUtils.lerp(.059,.066,t/.30):THREE.MathUtils.lerp(.066,.034,belowCalf),ry=t<.30?THREE.MathUtils.lerp(.062,.070,t/.30):THREE.MathUtils.lerp(.070,.039,belowCalf);
  const blend=THREE.MathUtils.smoothstep(z,-.935,-.895)*(1-THREE.MathUtils.smoothstep(z,-.57,-.47));
  positions.setXY(i,THREE.MathUtils.lerp(x,centre.x+Math.cos(angle)*rx,blend),THREE.MathUtils.lerp(y,centre.y+Math.sin(angle)*ry,blend));changed.add(i);
 }
 positions.needsUpdate=true;geometry.computeVertexNormals();const normals=geometry.attributes.normal,sourceNormals=mesh.geometry.attributes.normal,buckets=new Map();
 for(let i=0;i<positions.count;i++){if(!changed.has(i)){if(sourceNormals)normals.setXYZ(i,sourceNormals.getX(i),sourceNormals.getY(i),sourceNormals.getZ(i));continue;}const key=[positions.getX(i),positions.getY(i),positions.getZ(i)].map(v=>Math.round(v*1e5)).join('_');(buckets.get(key)||buckets.set(key,[]).get(key)).push(i);}
 for(const vertices of buckets.values()){const normal=new THREE.Vector3();for(const i of vertices)normal.add(new THREE.Vector3().fromBufferAttribute(normals,i));normal.normalize();for(const i of vertices)normals.setXYZ(i,normal.x,normal.y,normal.z);}normals.needsUpdate=true;geometry.computeBoundingBox();geometry.computeBoundingSphere();
 let shoeVertices=0,shoeChanges=0;for(let i=0;i<positions.count;i++)if(original.getZ(i)<=-.935||(original.getZ(i)<-.885&&original.getY(i)<-.075)){shoeVertices++;if(positions.getX(i)!==original.getX(i)||positions.getY(i)!==original.getY(i)||positions.getZ(i)!==original.getZ(i))shoeChanges++;}
 actor.userData.nightwear.legTaper={changedVertices:changed.size,shoeVertices,shoeChanges,shoeOpeningSourceZ:-.935};
}

function matchKarinaSourceTrousers(actor,owned,materials){
 actor.userData.model.traverse(mesh=>{
  if(!mesh.isSkinnedMesh||!/body/i.test(mesh.material?.name||''))return;const source=mesh.geometry,index=source.index?.array,pos=source.attributes.position,skinIndex=source.attributes.skinIndex,skinWeight=source.attributes.skinWeight;if(!index||!pos||!skinIndex||!skinWeight)return;
  const lowerNames=new Set([BONE.pelvis,BONE.leftThigh,BONE.rightThigh,BONE.leftCalf,BONE.rightCalf,'Bip01_L_Foot','Bip01_R_Foot']),lowerBones=new Set();mesh.skeleton.bones.forEach((bone,i)=>{if(lowerNames.has(bone.name))lowerBones.add(i);});
  const influence=vertex=>{let total=0;for(let slot=0;slot<4;slot++){const bone=slot===0?skinIndex.getX(vertex):slot===1?skinIndex.getY(vertex):slot===2?skinIndex.getZ(vertex):skinIndex.getW(vertex),weight=slot===0?skinWeight.getX(vertex):slot===1?skinWeight.getY(vertex):slot===2?skinWeight.getZ(vertex):skinWeight.getW(vertex);if(lowerBones.has(bone))total+=weight;}return total;};
  const upper=[],lining=[],legs=[];for(let i=0;i<index.length;i+=3){const a=index[i],b=index[i+1],c=index[i+2],z=(pos.getZ(a)+pos.getZ(b)+pos.getZ(c))/3,y=(pos.getY(a)+pos.getY(b)+pos.getY(c))/3,weight=(influence(a)+influence(b)+influence(c))/3;if(z<.085&&z>-.935&&weight>.52&&(z>-.905||y>-.075))(z>-.095?lining:legs).push(a,b,c);else upper.push(a,b,c);}
  if(!legs.length)return;const geometry=source.clone();taperNightdressLegShell(actor,mesh,geometry);geometry.setIndex([...upper,...lining,...legs]);geometry.clearGroups();geometry.addGroup(0,upper.length,0);geometry.addGroup(upper.length,lining.length,1);geometry.addGroup(upper.length+lining.length,legs.length,2);const base=mesh.material,cloth=new THREE.MeshStandardMaterial({color:'#547f90',roughness:1,metalness:0,side:THREE.DoubleSide}),skin=new THREE.MeshStandardMaterial({color:'#b58e70',roughness:.91,metalness:0,side:THREE.DoubleSide});materials.add(cloth);materials.add(skin);mesh.geometry=geometry;mesh.material=[base,cloth,skin];owned.push({mesh,source,geometry,base,triangles:(lining.length+legs.length)/3});actor.userData.nightwear.matchedTriangles=(actor.userData.nightwear.matchedTriangles||0)+(lining.length+legs.length)/3;actor.userData.nightwear.lining='opaque source-mesh short lining';actor.userData.nightwear.legSurface='continuous rigged leg shell with tapered calf and ankle';
 });
}

function styleMichaelSourceTrousers(actor,owned,materials,textures){
 const map=cottonTexture('#273b43','#89999b',true);textures.add(map);
 actor.userData.model.traverse(mesh=>{
  if(!mesh.isSkinnedMesh||!/body/i.test(mesh.material?.name||''))return;const source=mesh.geometry,index=source.index?.array,pos=source.attributes.position,skinIndex=source.attributes.skinIndex,skinWeight=source.attributes.skinWeight;if(!index||!pos||!skinIndex||!skinWeight)return;
  const lowerNames=new Set([BONE.pelvis,BONE.leftThigh,BONE.rightThigh,BONE.leftCalf,BONE.rightCalf]),lowerBones=new Set();mesh.skeleton.bones.forEach((bone,i)=>{if(lowerNames.has(bone.name))lowerBones.add(i);});
  const influence=vertex=>{let total=0;for(let slot=0;slot<4;slot++){const bone=slot===0?skinIndex.getX(vertex):slot===1?skinIndex.getY(vertex):slot===2?skinIndex.getZ(vertex):skinIndex.getW(vertex),weight=slot===0?skinWeight.getX(vertex):slot===1?skinWeight.getY(vertex):slot===2?skinWeight.getZ(vertex):skinWeight.getW(vertex);if(lowerBones.has(bone))total+=weight;}return total;};
  const upper=[],trousers=[];for(let i=0;i<index.length;i+=3){const a=index[i],b=index[i+1],c=index[i+2],z=(pos.getZ(a)+pos.getZ(b)+pos.getZ(c))/3,weight=(influence(a)+influence(b)+influence(c))/3;(z<.16&&z>-.99&&weight>.18?trousers:upper).push(a,b,c);}
  if(!trousers.length)return;const geometry=source.clone();geometry.setIndex([...upper,...trousers]);geometry.clearGroups();geometry.addGroup(0,upper.length,0);geometry.addGroup(upper.length,trousers.length,1);const base=mesh.material,cloth=new THREE.MeshStandardMaterial({map,color:'#607882',roughness:1,metalness:0,side:THREE.DoubleSide});materials.add(cloth);mesh.geometry=geometry;mesh.material=[base,cloth];owned.push({mesh,source,geometry,base,triangles:trousers.length/3});actor.userData.nightwear.styledTriangles=(actor.userData.nightwear.styledTriangles||0)+trousers.length/3;
 });
}

function recolorMichaelUnderlayer(actor,owned){
 actor.userData.model.traverse(mesh=>{if(!mesh.isMesh||!/body/i.test(mesh.material?.name||''))return;const material=mesh.material,original=material.map,image=original?.image;if(!image)return;const canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;const context=canvas.getContext('2d',{willReadFrequently:true});context.drawImage(image,0,0);const pixels=context.getImageData(0,0,canvas.width,canvas.height),data=pixels.data;let changed=0;
  for(let p=0;p<data.length;p+=4){const r=data[p],g=data[p+1],b=data[p+2],max=Math.max(r,g,b),min=Math.min(r,g,b);if(data[p+3]>240&&max<145&&max-min<30){const light=.44+max/190;data[p]=54*light;data[p+1]=76*light;data[p+2]=84*light;changed++;}}
  context.putImageData(pixels,0,0);const map=new THREE.CanvasTexture(canvas);map.flipY=original.flipY;map.colorSpace=original.colorSpace;map.wrapS=original.wrapS;map.wrapT=original.wrapT;map.anisotropy=original.anisotropy;map.userData.coupleOwned=true;owned.push({material,original,map,roughness:material.roughness});material.map=map;material.roughness=1;material.needsUpdate=true;actor.userData.nightwear.garmentPixels+=changed;});
}

function dressKarina(actor,source,meshes,materials,textures){
 const map=cottonTexture('#6f919e','#b7cbd1'),relief=cottonReliefTexture();textures.add(map);textures.add(relief);const material=new THREE.MeshStandardMaterial({map,bumpMap:relief,bumpScale:.006,roughnessMap:relief,color:'#89aab5',roughness:.94,metalness:0,side:THREE.DoubleSide,vertexColors:true});materials.add(material);
 meshes.push(nightdressSkirt(actor,source,material));
}

function pajamasMichael(actor,source,meshes,materials,textures){
 const trouserMap=cottonTexture('#354e59','#9ba9a8',true);textures.add(trouserMap);const trousers=new THREE.MeshStandardMaterial({map:trouserMap,color:'#58717a',roughness:1,metalness:0,side:THREE.DoubleSide,vertexColors:true});materials.add(trousers);
 meshes.push(shell(actor,source,'pajama trouser waistband',[{y:.985,x:.215,z:.153,bones:[[BONE.pelvis,1]],fold:.03,trim:'#c7d0ce'},{y:.89,x:.22,z:.158,bones:[[BONE.pelvis,1]],fold:.05,trim:'#889b9e'},{y:.79,x:.214,z:.16,bones:[[BONE.pelvis,1]],fold:.08,trim:'#889b9e'},{y:.69,x:.198,z:.154,bones:[[BONE.pelvis,1]],fold:.06,trim:'#889b9e'}],24,trousers,.025));
 for(const side of [-1,1]){const thigh=side<0?BONE.rightThigh:BONE.leftThigh,calf=side<0?BONE.rightCalf:BONE.leftCalf;meshes.push(tube(actor,source,side<0?'loose pajama left trouser leg':'loose pajama right trouser leg',[{point:[side*.108,.84,0],radius:.087,depth:.112,fold:.035,bones:[[BONE.pelvis,.22],[thigh,.78]]},{point:[side*.108,.72,.003],radius:.086,depth:.111,fold:.04,bones:[[thigh,1]]},{point:[side*.108,.58,.006],radius:.084,depth:.108,fold:.045,bones:[[thigh,.86],[calf,.14]]},{point:[side*.108,.45,.008],radius:.082,depth:.105,fold:.048,bones:[[thigh,.56],[calf,.44]]},{point:[side*.108,.32,.011],radius:.080,depth:.101,fold:.045,bones:[[thigh,.22],[calf,.78]]},{point:[side*.108,.18,.016],radius:.077,depth:.095,fold:.04,bones:[[calf,1]]},{point:[side*.108,.105,.02],radius:.075,depth:.090,fold:.03,bones:[[calf,1]]},{point:[side*.108,.050,.024],radius:.073,depth:.084,fold:.018,bones:[[calf,1]]}],.08,24,trousers,'#eef1ef'));}
}

export function applyNightwear(actor){
 if(!actor?.userData?.model)return()=>{};actor.userData.disposeNightwear?.();
 if(actor.userData.name==='Karina'&&actor.userData.customBodyApplied)return applyCustomNightwear(actor);
 if(actor.userData.name==='Sunderland'){const dispose=applySunderlandSleepwear(actor);actor.userData.disposeNightwear=dispose;enableCharacterSkinning(actor);return dispose;}
 const source=findBody(actor);if(!source)return()=>{};
 const meshes=[],materials=new Set(),textures=new Set(),underlayers=[],masked=[],matched=[],name=actor.userData.name;actor.userData.nightwear={style:name==='Michael'?'cotton-tshirt-source-cut-pajama-trousers':'opaque-cotton-strap-nightdress',coverage:name==='Michael'?'ordinary-pajamas':'ordinary-neckline-upper-thigh-hem-with-short-lining',garmentPixels:0,geometry:true};
 if(name==='Michael'){styleMichaelSourceTrousers(actor,matched,materials,textures);}else{dressKarina(actor,source,meshes,materials,textures);recolorKarinaUnderlayer(actor,underlayers);matchKarinaSourceTrousers(actor,matched,materials);}
 let disposed=false;const dispose=()=>{if(disposed)return;disposed=true;for(const item of underlayers){item.material.map=item.original;item.material.roughness=item.roughness;item.material.needsUpdate=true;item.map.dispose();}for(const item of matched){item.mesh.geometry=item.source;item.mesh.material=item.base;item.geometry.dispose();}for(const item of masked){item.mesh.geometry=item.source;item.geometry.dispose();}for(const mesh of meshes){disposeSkinningResources(mesh);mesh.removeFromParent();mesh.geometry.dispose();}for(const material of materials)material.dispose();for(const texture of textures)texture.dispose();delete actor.userData.nightwear;delete actor.userData.disposeNightwear;};actor.userData.disposeNightwear=dispose;enableCharacterSkinning(actor);return dispose;
}
