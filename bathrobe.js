import {createWashAppearance} from './shower-appearance.js';
import * as THREE from './vendor/three.module.js';
import {rigBone} from './couple-pose-helper.js';

const PALETTE={Michael:['#c6c8b4','#798c80'],Karina:['#adbfc1','#6a898d'],Sunderland:['#c6b99e','#8b7b63'],Simon:['#a9b5a0','#657d68'],Christina:['#d2b9ad','#a18179']};
const boneName=label=>'Bip01_'+label.replaceAll(' ','_');

// Garments bind to the actor's existing skeleton; source geometry is restored
// by identity, so cancellation never leaves a character in a changed outfit.
export function createBathrobe(actor,{shower=false}={}){
 if(shower)return createWashAppearance(actor);
 let source;actor.userData.model.traverse(o=>{if(!source&&o.isSkinnedMesh&&/body/i.test(o.material?.name||''))source=o;});
 if(!source)throw new Error('Bathrobe body mesh unavailable: '+actor.userData.name);
 actor.updateMatrixWorld(true);source.skeleton.update();
 const inverseActor=actor.matrixWorld.clone().invert(),actorWorld=actor.matrixWorld.clone();
 const local=label=>rigBone(actor,label).getWorldPosition(new THREE.Vector3()).applyMatrix4(inverseActor);
 const neck=local('Neck'),pelvis=local('Pelvis'),left=local('L UpperArm'),right=local('R UpperArm');
 const height=actor.userData.height||1.75,scale=height/1.8,width=Math.max(.16,Math.abs(left.x-right.x)*.48),waist=pelvis.y+.10*scale;
 const meshes=[],materials=[],restores=[],textures=[];let disposed=false;
 const [color,trim]=PALETTE[actor.userData.name]||PALETTE.Michael;
 const canvas=document.createElement('canvas');canvas.width=canvas.height=64;const ctx=canvas.getContext('2d');ctx.fillStyle='#dddddd';ctx.fillRect(0,0,64,64);
 for(let y=0;y<64;y+=3)for(let x=0;x<64;x+=3){ctx.fillStyle=(x+y)%2?'#c7c7c7':'#f0f0f0';ctx.fillRect(x,y,1,2);}
 const relief=new THREE.CanvasTexture(canvas);relief.wrapS=relief.wrapT=THREE.RepeatWrapping;relief.repeat.set(3,4);textures.push(relief);
 const cloth=new THREE.MeshStandardMaterial({color,roughness:.98,bumpMap:relief,bumpScale:.002,side:THREE.DoubleSide});
 const edging=new THREE.MeshStandardMaterial({color:new THREE.Color(color).lerp(new THREE.Color(trim),.48),roughness:1,side:THREE.DoubleSide});
 const skin=new THREE.MeshStandardMaterial({color:actor.userData.name==='Christina'?'#d9b5a0':'#b99478',roughness:.9});materials.push(cloth,edging,skin);
 const boneIds=new Map(source.skeleton.bones.map((b,i)=>[b.name,i]));
 function build(name,vertices,indices,material){
  const positions=[],skinIndices=[],skinWeights=[],uv=[];
  for(const [i,v] of vertices.entries()){
   const weighted=new THREE.Matrix4();weighted.elements.fill(0);const ids=[],weights=[];
   for(const [label,w] of v.bones){const id=boneIds.get(boneName(label));if(id===undefined)throw new Error('Missing bathrobe bone '+label);ids.push(id);weights.push(w);for(let n=0;n<16;n++)weighted.elements[n]+=source.skeleton.boneMatrices[id*16+n]*w;}
   const p=new THREE.Vector3(...v.p).applyMatrix4(actorWorld).applyMatrix4(weighted.invert());positions.push(...p.toArray());while(ids.length<4){ids.push(0);weights.push(0);}skinIndices.push(...ids);skinWeights.push(...weights);uv.push(...(v.uv||[i%16/16,Math.floor(i/16)/8]));
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(skinIndices,4));g.setAttribute('skinWeight',new THREE.Float32BufferAttribute(skinWeights,4));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();
  const mesh=new THREE.SkinnedMesh(g,material);mesh.name='bathrobe-'+name;mesh.position.copy(source.position);mesh.quaternion.copy(source.quaternion);mesh.scale.copy(source.scale);mesh.frustumCulled=false;mesh.castShadow=mesh.receiveShadow=true;mesh.userData.ownedGeometry=true;source.parent.add(mesh);mesh.bind(source.skeleton,source.bindMatrix);meshes.push(mesh);return mesh;
 }
 function rings(name,rows,material=cloth){const vertices=[],indices=[],segments=48;for(const [r,row] of rows.entries())for(let i=0;i<segments;i++){const a=i/segments*Math.PI*2,wave=1+Math.sin(a*9+.3)*.035;vertices.push({p:[row.x*Math.sin(a)*wave,row.y,(row.cz||0)+row.z*Math.cos(a)*wave],bones:row.bones,uv:[i/segments*3,r/rows.length*4]});}for(let r=0;r<rows.length-1;r++)for(let i=0;i<segments;i++){const a=r*segments+i,b=r*segments+(i+1)%segments,c=a+segments,d=b+segments;indices.push(a,c,b,b,c,d);}return build(name,vertices,indices,material);}
 function ellipsoid(name,centre,radii,bones,material){const g=new THREE.SphereGeometry(1,20,12),vertices=[];for(let i=0;i<g.attributes.position.count;i++){const v=new THREE.Vector3().fromBufferAttribute(g.attributes.position,i).multiply(radii).add(centre);vertices.push({p:v.toArray(),bones});}const mesh=build(name,vertices,Array.from(g.index.array),material);g.dispose();return mesh;}
 function tube(name,points,radii,bones,material=cloth){const vertices=[],indices=[],segments=16;for(let r=0;r<points.length;r++){const p=points[r],direction=points[Math.min(r+1,points.length-1)].clone().sub(points[Math.max(0,r-1)]).normalize(),axis=new THREE.Vector3(0,0,1).cross(direction).normalize(),other=direction.clone().cross(axis).normalize();for(let i=0;i<segments;i++){const a=i/segments*Math.PI*2,v=p.clone().addScaledVector(axis,Math.cos(a)*radii[r]).addScaledVector(other,Math.sin(a)*radii[r]);vertices.push({p:v.toArray(),bones:bones[r]});}}for(let r=0;r<points.length-1;r++)for(let i=0;i<segments;i++){const a=r*segments+i,b=r*segments+(i+1)%segments;indices.push(a,b,a+segments,b,b+segments,a+segments);}return build(name,vertices,indices,material);}
 // Fit the torso to the character's own skinned surface, preserving shoulders,
 // chest and waist rather than covering all four bodies with a cylinder.
 const originalBody=source.geometry, bodyIndex=originalBody.index;
 const sample=[],torsoSample=[], pv=new THREE.Vector3();
 for(let i=0;i<originalBody.attributes.position.count;i++){
  source.getVertexPosition(i,pv);pv.applyMatrix4(source.matrixWorld).applyMatrix4(inverseActor);
  sample.push(pv.clone());let torsoWeight=0;for(let k=0;k<4;k++){const id=originalBody.attributes.skinIndex.getComponent(i,k);if(/Spine|Pelvis/.test(source.skeleton.bones[id]?.name||''))torsoWeight+=originalBody.attributes.skinWeight.getComponent(i,k);}torsoSample.push(torsoWeight>.5);
 }
 const torsoIndices=[];
 const belongs=i=>{let w=0;for(let k=0;k<4;k++){const id=originalBody.attributes.skinIndex.getComponent(i,k);if(/Spine|Clavicle|UpperArm|Forearm/.test(source.skeleton.bones[id]?.name||''))w+=originalBody.attributes.skinWeight.getComponent(i,k);}return w>.45&&sample[i].y>waist-.055*scale&&sample[i].y<neck.y+.015*scale;};
 for(let i=0;i<bodyIndex.count;i+=3){const tri=[bodyIndex.getX(i),bodyIndex.getX(i+1),bodyIndex.getX(i+2)];if(tri.every(belongs))torsoIndices.push(...tri);}
 const topGeometry=originalBody.clone();topGeometry.clearGroups();topGeometry.setIndex(torsoIndices);
 const normals=topGeometry.attributes.normal, positions=topGeometry.attributes.position;
 const sourceScale=source.getWorldScale(new THREE.Vector3()).x||1;
 for(let i=0;i<positions.count;i++){positions.setXYZ(i,positions.getX(i)+normals.getX(i)*.012/sourceScale,positions.getY(i)+normals.getY(i)*.012/sourceScale,positions.getZ(i)+normals.getZ(i)*.012/sourceScale);}
 const top=new THREE.SkinnedMesh(topGeometry,cloth);top.name='bathrobe-fitted-bodice';top.position.copy(source.position);top.quaternion.copy(source.quaternion);top.scale.copy(source.scale);top.frustumCulled=false;top.castShadow=true;source.parent.add(top);top.bind(source.skeleton,source.bindMatrix);meshes.push(top);
 function profile(y){const pts=sample.filter((v,i)=>torsoSample[i]&&Math.abs(v.y-y)<.035*scale&&Math.abs(v.x)<width*.90);const front=pts.length?Math.max(...pts.map(v=>v.z)):.1*scale,back=pts.length?Math.min(...pts.map(v=>v.z)):-.1*scale;return {x:Math.max(.12*scale,...pts.map(v=>Math.abs(v.x)))+.012*scale,z:(front-back)/2+.014*scale,cz:(front+back)/2};}

 function frontAt(x,y){let front=-Infinity;for(let j=0;j<bodyIndex.count;j+=3){if(![0,1,2].every(k=>torsoSample[bodyIndex.getX(j+k)]))continue;const a=sample[bodyIndex.getX(j)],b=sample[bodyIndex.getX(j+1)],c=sample[bodyIndex.getX(j+2)];const den=(b.y-c.y)*(a.x-c.x)+(c.x-b.x)*(a.y-c.y);if(Math.abs(den)<1e-10)continue;const u=((b.y-c.y)*(x-c.x)+(c.x-b.x)*(y-c.y))/den,v=((c.y-a.y)*(x-c.x)+(a.x-c.x)*(y-c.y))/den,w=1-u-v;if(u>=0&&v>=0&&w>=0)front=Math.max(front,u*a.z+v*b.z+w*c.z);}const p=profile(y);return (Number.isFinite(front)?front:p.cz+p.z)+.025*scale;}

 const fit=profile(waist),hipWidth=Math.min(width*.92,fit.x*1.15),depth=fit.z;
 rings('wrap-skirt',[
  {y:waist+.025*scale,x:fit.x,z:depth,cz:fit.cz,bones:[['Pelvis',.35],['Spine',.65]]},
  {y:waist-.06*scale,x:fit.x*1.03,z:depth*1.03,cz:fit.cz,bones:[['Pelvis',.7],['Spine',.3]]},
  {y:pelvis.y-.08*scale,x:hipWidth,z:depth*1.07,cz:fit.cz,bones:[['Pelvis',1]]},
  {y:pelvis.y-.23*scale,x:hipWidth*1.04,z:depth*1.08,cz:fit.cz,bones:[['Pelvis',.8],['L Thigh',.1],['R Thigh',.1]]},
  {y:.52*scale,x:hipWidth*1.1,z:depth*1.12,cz:fit.cz,bones:[['Pelvis',.6],['L Thigh',.2],['R Thigh',.2]]},
  {y:.40*scale,x:hipWidth*1.13,z:depth*1.13,cz:fit.cz,bones:[['Pelvis',.4],['L Thigh',.3],['R Thigh',.3]]}
 ]);
 rings('belt',[{y:waist+.025*scale,x:fit.x+.009*scale,z:depth+.007*scale,cz:fit.cz,bones:[['Pelvis',.35],['Spine',.65]]},{y:waist-.022*scale,x:fit.x+.009*scale,z:depth+.007*scale,cz:fit.cz,bones:[['Pelvis',.35],['Spine',.65]]}],edging);
 for(const sign of [-1,1]){
  const vertices=[],indices=[];
  for(let i=0;i<13;i++){const t=i/12,y=neck.y-.015*scale-t*(neck.y-waist),x=sign*(.066*(1-t)+.105*Math.sin(t*Math.PI)-.035*t)*scale,z=frontAt(x,y);
   for(const e of [-1,1])vertices.push({p:[x+e*.023*scale,y,z],bones:t<.45?[['Spine2',1]]:t<.8?[['Spine1',1]]:[['Spine',1]]});if(i){const a=(i-1)*2;indices.push(a,a+2,a+1,a+1,a+2,a+3);}}
  build('soft-lapel-'+sign,vertices,indices,edging);
  const tail=[];for(let i=0;i<4;i++)for(const e of [-1,1])tail.push({p:[sign*(.015+i*.012)+e*.016*scale,waist-i*.055*scale,fit.cz+depth+.02+Math.sin(i)*.012],bones:[['Pelvis',1]]});build('flat-belt-tail-'+sign,tail,[0,2,1,1,2,3,2,4,3,3,4,5,4,6,5,5,6,7],edging);
 }
 ellipsoid('belt-knot',new THREE.Vector3(0,waist,fit.cz+depth+.025),new THREE.Vector3(.028,.022,.018).multiplyScalar(scale),[['Pelvis',.35],['Spine',.65]],edging);
 for(const side of ['L','R']){
  const shoulder=local(side+' UpperArm'),elbow=local(side+' Forearm'),wrist=local(side+' Hand');
  tube(side+'-sleeve',[shoulder.clone().lerp(elbow,.2),shoulder.clone().lerp(elbow,.5),elbow,elbow.clone().lerp(wrist,.96)],[.061,.069,.060,.047].map(v=>v*scale),[[[side+' UpperArm',1]],[[side+' UpperArm',1]],[[side+' UpperArm',.5],[side+' Forearm',.5]],[[side+' Forearm',1]]]);
  tube(side+'-cuff',[elbow.clone().lerp(wrist,.88),wrist],[.051*scale,.051*scale],[[[side+' Forearm',1]],[[side+' Forearm',1]]],edging);
  const foot=local(side+' Foot'),calf=local(side+' Calf');
  tube(side+'-ankle',[foot.clone().setY(.075*scale),foot.clone().lerp(calf,.55)],[.045*scale,.06*scale],[[[side+' Foot',1]],[[side+' Calf',1]]],skin);
  const g=new THREE.SphereGeometry(1,16,10),v=[],idx=Array.from(g.index.array);for(let i=0;i<g.attributes.position.count;i++){const p=new THREE.Vector3().fromBufferAttribute(g.attributes.position,i);v.push({p:[foot.x+p.x*.075*scale,.065*scale+p.y*.045*scale,foot.z+.055*scale+p.z*.14*scale],bones:[[side+' Foot',1]]});}build(side+'-slipper',v,idx,edging);g.dispose();
 }
// Restore the original body surface on completion or cancellation.
 actor.userData.model.traverse(mesh=>{
  if(!mesh.isSkinnedMesh||meshes.includes(mesh)||!/body/i.test(mesh.material?.name||''))return;
  const original=mesh.geometry,index=original.index,weight=original.attributes.skinWeight,bone=original.attributes.skinIndex;if(!index)return;
  const keep=[],point=new THREE.Vector3(),cache=new Map();
  const visible=i=>{if(cache.has(i))return cache.get(i);mesh.getVertexPosition(i,point);point.applyMatrix4(mesh.matrixWorld).applyMatrix4(inverseActor);let hand=0;for(let k=0;k<4;k++){const id=bone.getComponent(i,k);if(/Hand|Finger/.test(mesh.skeleton.bones[id]?.name||''))hand+=weight.getComponent(i,k);}const value=point.y>=neck.y+.012*scale||hand>.45;cache.set(i,value);return value;};
  for(let i=0;i<index.count;i+=3){const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2);if(visible(a)&&visible(b)&&visible(c))keep.push(a,b,c);}
  const geometry=original.clone();geometry.setIndex(keep);

  mesh.geometry=geometry;restores.push({mesh,original,geometry});
 });
 const info={name:actor.userData.name,color,height,meshCount:meshes.length,style:'fitted-bodice-soft-wrap-robe'};actor.userData.bathrobe=info;
 return {info,neckHeight:neck.y,dispose(){if(disposed)return;disposed=true;for(const {mesh,original,geometry} of restores){mesh.geometry=original;geometry.dispose();}for(const m of meshes){m.removeFromParent();m.geometry.dispose();}materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());delete actor.userData.bathrobe;}};
}




