import {FAMILY_PALETTE} from './art-direction.js';
import * as THREE from './vendor/three.module.js';

export function removeRearPonytail(model){
 const eyes=['Bip01_REye','Bip01_LEye'].map(n=>model.getObjectByName(n));if(eyes.some(e=>!e))return;
 model.updateMatrixWorld(true);const eye=eyes[0].getWorldPosition(new THREE.Vector3()).add(eyes[1].getWorldPosition(new THREE.Vector3())).multiplyScalar(.5),side=eyes[1].getWorldPosition(new THREE.Vector3()).sub(eyes[0].getWorldPosition(new THREE.Vector3())).normalize(),forward=new THREE.Vector3().crossVectors(side,new THREE.Vector3(0,1,0)).normalize();let removed=0;
 model.traverse(mesh=>{if(!mesh.isSkinnedMesh||Array.isArray(mesh.material)||!/head/i.test(mesh.material?.name||''))return;const g=mesh.geometry,p=g.attributes.position,uv=g.attributes.uv,index=g.index?.array,image=mesh.material.map?.image;if(!index||!uv||!image)return;mesh.skeleton.update();const canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(image,0,0);const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data;
  const dark=(u,v)=>{const x=THREE.MathUtils.clamp(Math.floor(u*canvas.width),0,canvas.width-1),y=THREE.MathUtils.clamp(Math.floor(v*canvas.height),0,canvas.height-1),i=(y*canvas.width+x)*4;return Math.max(pixels[i],pixels[i+1],pixels[i+2])<110;};
  const parent=Array.from({length:p.count},(_,i)=>i),find=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;},join=(a,b)=>{a=find(a);b=find(b);if(a!==b)parent[b]=a;};for(let i=0;i<index.length;i+=3){join(index[i],index[i+1]);join(index[i+1],index[i+2]);}
  const stats=new Map();for(let i=0;i<p.count;i++){const id=find(i),s=stats.get(id)||{vertices:0,rear:0,hair:0},world=mesh.getVertexPosition(i,new THREE.Vector3()).applyMatrix4(mesh.matrixWorld);s.vertices++;if(world.y<eye.y-.095&&world.clone().sub(eye).dot(forward)<-.105)s.rear++;if(dark(uv.getX(i),uv.getY(i))&&dark(uv.getX(i),1-uv.getY(i)))s.hair++;stats.set(id,s);}
  const remove=new Set([...stats].filter(([,s])=>s.rear/s.vertices>.55&&s.hair/s.vertices>.85).map(([id])=>id)),kept=[];for(let i=0;i<index.length;i+=3){if(remove.has(find(index[i]))){removed++;continue;}kept.push(index[i],index[i+1],index[i+2]);}if(remove.size){const clean=g.clone();clean.setIndex(kept);clean.computeBoundingBox();clean.computeBoundingSphere();mesh.geometry=clean;mesh.userData.ownedGeometry=true;}
 });model.userData.removedRearHairTriangles=removed;
 // Removing the separate ponytail exposes its small attachment opening.
 // Seal only closed rear-head loops; keep eyes and the large neck opening.
 model.traverse(mesh=>{
  if(!mesh.isSkinnedMesh||Array.isArray(mesh.material)||!/head/i.test(mesh.material?.name||''))return;
  const g=mesh.geometry,p=g.attributes.position,index=g.index;if(!index)return;
  const weld=new Map(),ids=[],representatives=[];
  for(let i=0;i<p.count;i++){const key=[p.getX(i),p.getY(i),p.getZ(i)].map(v=>Math.round(v*1e5)).join(',');if(!weld.has(key)){weld.set(key,weld.size);representatives.push(i);}ids.push(weld.get(key));}
  const edges=new Map();
  for(let i=0;i<index.count;i+=3)for(let j=0;j<3;j++){const a=ids[index.getX(i+j)],b=ids[index.getX(i+(j+1)%3)];if(a===b)continue;const key=[a,b].sort((a,b)=>a-b).join(',');const e=edges.get(key)||{a,b,count:0};e.count++;edges.set(key,e);}
  const next=new Map();for(const e of edges.values())if(e.count===1)next.set(e.a,e.b);
  const seen=new Set(),faces=Array.from(index.array),patches=[];let sealed=0;
  for(const start of next.keys()){
   if(seen.has(start))continue;const loop=[];let current=start;
   while(next.has(current)&&!seen.has(current)){seen.add(current);loop.push(current);current=next.get(current);}
   if(current!==start||loop.length<3)continue;
   const box=new THREE.Box3(),centre=new THREE.Vector3();
   for(const id of loop){const v=mesh.getVertexPosition(representatives[id],new THREE.Vector3()).applyMatrix4(mesh.matrixWorld);box.expandByPoint(v);centre.add(v);}centre.multiplyScalar(1/loop.length);
   const size=box.getSize(new THREE.Vector3());
   if(Math.max(size.x,size.y,size.z)>.065||centre.clone().sub(eye).dot(forward)>-.10)continue;
   patches.push(loop.map(id=>representatives[id]));
   sealed++;
  }
  if(sealed){
   const read=(a,i,k)=>k===0?a.getX(i):k===1?a.getY(i):k===2?a.getZ(i):a.getW(i);const fixed=g.clone(),data={};for(const [name,a] of Object.entries(g.attributes)){data[name]=[];for(let i=0;i<a.count;i++)for(let k=0;k<a.itemSize;k++)data[name].push(read(a,i,k));}
   const image=mesh.material.map?.image,canvas=document.createElement('canvas');let pixels;
   if(image){canvas.width=image.width;canvas.height=image.height;const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(image,0,0);pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data;}
   for(const loop of patches){
    let uvId=loop[0],darkest=Infinity;const samples=[];
    for(const id of loop){const uv=new THREE.Vector2(g.attributes.uv.getX(id),g.attributes.uv.getY(id));mesh.material.map?.transformUv(uv);if(!pixels)continue;const x=THREE.MathUtils.clamp(Math.floor(uv.x*canvas.width),0,canvas.width-1),y=THREE.MathUtils.clamp(Math.floor(uv.y*canvas.height),0,canvas.height-1),at=(y*canvas.width+x)*4,luma=pixels[at]+pixels[at+1]+pixels[at+2];samples.push({id,luma});if(luma<darkest){darkest=luma;uvId=id;}}
    if(samples.length){samples.sort((a,b)=>a.luma-b.luma);uvId=samples[Math.floor(samples.length*.4)].id;}
    const centre=new THREE.Vector3();for(const id of loop)centre.add(new THREE.Vector3().fromBufferAttribute(p,id));centre.multiplyScalar(1/loop.length);
    const start=data.position.length/3;
    for(const id of loop)for(const [name,a] of Object.entries(g.attributes))for(let k=0;k<a.itemSize;k++)data[name].push(name==='uv'?read(a,uvId,k)+.08*(k===0?p.getX(id)-centre.x:p.getZ(id)-centre.z):read(a,id,k));
    for(let i=1;i<loop.length-1;i++)faces.push(start,start+i+1,start+i);
   }
   for(const [name,a] of Object.entries(g.attributes)){const Type=name==='skinIndex'?Uint16Array:Float32Array;fixed.setAttribute(name,new THREE.BufferAttribute(new Type(data[name]),a.itemSize));}
   fixed.setIndex(faces);fixed.computeBoundingBox();fixed.computeBoundingSphere();mesh.geometry=fixed;mesh.userData.ownedGeometry=true;mesh.userData.sealedRearHairLoops=sealed;
  }
 });
}

// Subdivide the render surface without replacing the facial rig or moving the
// mouth/eye boundaries. Attribute access supports interleaved GLTF buffers.
export function refineHeadSurface(model){
 model.traverse(mesh=>{
  if(!mesh.isSkinnedMesh||Array.isArray(mesh.material)||!/head/i.test(mesh.material?.name||'')||/hair_cap/i.test(mesh.name))return;
  const source=mesh.geometry,p=source.attributes.position,index=source.index?.array;if(!index||Object.values(source.morphAttributes).some(a=>a.length))return;
  const positions=[],physical=[],groups=new Map(),neighbors=[],edges=new Map();
  for(let i=0;i<p.count;i++){const v=new THREE.Vector3().fromBufferAttribute(p,i),key=[v.x,v.y,v.z].map(n=>Math.round(n*1e6)).join(':');let id=groups.get(key);if(id===undefined){id=positions.length;groups.set(key,id);positions.push(v);neighbors.push(new Set());}physical.push(id);}
  const key=(a,b)=>a<b?a+':'+b:b+':'+a;
  for(let i=0;i<index.length;i+=3){const v=[physical[index[i]],physical[index[i+1]],physical[index[i+2]]];for(let j=0;j<3;j++){const a=v[j],b=v[(j+1)%3],c=v[(j+2)%3];if(a===b)continue;neighbors[a].add(b);neighbors[b].add(a);const k=key(a,b),edge=edges.get(k)||{a,b,opposite:[]};edge.opposite.push(c);edges.set(k,edge);}}
  const pinned=new Set();for(const e of edges.values())if(e.opposite.length!==2){pinned.add(e.a);pinned.add(e.b);}const boundary=new Set(pinned);for(const id of boundary)for(const adjacent of neighbors[id])pinned.add(adjacent);
  const relaxed=positions.map((v,id)=>{if(pinned.has(id)||neighbors[id].size<3)return v.clone();const n=neighbors[id].size,beta=n===3?3/16:3/(8*n),q=v.clone().multiplyScalar(1-n*beta);for(const j of neighbors[id])q.addScaledVector(positions[j],beta);return v.clone().add(q.sub(v).multiplyScalar(.35).clampLength(0,.0006));});
  const attributes=Object.fromEntries(Object.entries(source.attributes).filter(([name])=>name!=='tangent'&&name!=='normal').map(([name,a])=>[name,{size:a.itemSize,data:[]}])) ,read=(a,i,j)=>j===0?a.getX(i):j===1?a.getY(i):j===2?a.getZ(i):a.getW(i);
  for(let i=0;i<p.count;i++)for(const [name,out]of Object.entries(attributes)){if(name==='position'){out.data.push(...relaxed[physical[i]].toArray());continue;}const a=source.attributes[name];for(let j=0;j<out.size;j++)out.data.push(read(a,i,j));}
  const split=new Map();
  function midpoint(a,b){const k=key(a,b);if(split.has(k))return split.get(k);const id=attributes.position.data.length/3;split.set(k,id);const pa=physical[a],pb=physical[b],e=edges.get(key(pa,pb));let point=positions[pa].clone().add(positions[pb]).multiplyScalar(.5);if(e?.opposite.length===2&&!pinned.has(pa)&&!pinned.has(pb)){const smooth=positions[pa].clone().add(positions[pb]).multiplyScalar(3/8).addScaledVector(positions[e.opposite[0]],1/8).addScaledVector(positions[e.opposite[1]],1/8);point.add(smooth.sub(point).multiplyScalar(.35).clampLength(0,.0006));}
   for(const [name,out]of Object.entries(attributes)){if(name==='position'){out.data.push(...point.toArray());continue;}if(name==='skinIndex'||name==='skinWeight')continue;const attr=source.attributes[name];for(let j=0;j<out.size;j++)out.data.push((read(attr,a,j)+read(attr,b,j))*.5);}
   const indices=source.attributes.skinIndex,weights=source.attributes.skinWeight,combined=new Map();for(const vertex of [a,b])for(let j=0;j<4;j++){const bone=read(indices,vertex,j);combined.set(bone,(combined.get(bone)||0)+read(weights,vertex,j)*.5);}const top=[...combined].sort((a,b)=>b[1]-a[1]).slice(0,4),total=top.reduce((n,p)=>n+p[1],0)||1;for(let j=0;j<4;j++){attributes.skinIndex.data.push(top[j]?.[0]||0);attributes.skinWeight.data.push((top[j]?.[1]||0)/total);}return id;
  }
  const triangles=[];for(let i=0;i<index.length;i+=3){const a=index[i],b=index[i+1],c=index[i+2],ab=midpoint(a,b),bc=midpoint(b,c),ca=midpoint(c,a);triangles.push(a,ab,ca,ab,b,bc,ca,bc,c,ab,bc,ca);}
  const result=new THREE.BufferGeometry();for(const [name,out]of Object.entries(attributes))result.setAttribute(name,new THREE.BufferAttribute(name==='skinIndex'?new Uint16Array(out.data):new Float32Array(out.data),out.size));result.setIndex(triangles);result.computeVertexNormals();const normals=result.attributes.normal,verts=result.attributes.position,buckets=new Map();for(let i=0;i<verts.count;i++){const key=[verts.getX(i),verts.getY(i),verts.getZ(i)].map(n=>Math.round(n*1e6)).join(':'),ids=buckets.get(key)||[];ids.push(i);buckets.set(key,ids);}for(const ids of buckets.values()){const normal=new THREE.Vector3();for(const i of ids)normal.add(new THREE.Vector3().fromBufferAttribute(normals,i));normal.normalize();for(const i of ids)normals.setXYZ(i,normal.x,normal.y,normal.z);}if(result.attributes.uv)result.computeTangents();result.computeBoundingBox();result.computeBoundingSphere();result.userData.naturalFace=true;mesh.geometry=result;mesh.userData.ownedGeometry=true;mesh.userData.faceRevision='natural-surface-1';
 });
}

// Shader palettes leave the scan's skin, UV layout and normal detail intact.
// Reapply after cloning a material: Three.js does not copy shader callbacks.
export function applyNaturalWardrobe(model,name){
 model.traverse(mesh=>{if(!mesh.isMesh||Array.isArray(mesh.material)||!/body/i.test(mesh.material?.name||''))return;const mat=mesh.material;if(!mat.map)return;
  const target=new THREE.Color(FAMILY_PALETTE[name]||'#555555');
  const color=`vec3(${target.r.toFixed(6)},${target.g.toFixed(6)},${target.b.toFixed(6)})`;
  let mask,detail;
  if(name==='Michael'){mask='((vMapUv.x > 0.31 && vMapUv.x < 0.69) || (vMapUv.y > 0.42 && vMapUv.y < 0.57))';detail='1.0';}
  else if(name==='Simon'){mask='(sampledDiffuseColor.r > sampledDiffuseColor.g * 3.0 && sampledDiffuseColor.r > sampledDiffuseColor.b * 2.7)';detail='clamp(dot(sampledDiffuseColor.rgb, vec3(0.33)) * 7.0, 0.45, 1.45)';}
  else if(name==='Karina'){mask='(sampledDiffuseColor.r > sampledDiffuseColor.g * 1.7 && sampledDiffuseColor.b > sampledDiffuseColor.g * 1.05)';detail='clamp(dot(sampledDiffuseColor.rgb, vec3(0.33)) * 6.0, 0.55, 1.3)';}
  else{mask='((vMapUv.x > 0.332 && vMapUv.x < 0.67) || (vMapUv.y > 0.40 && vMapUv.y < 0.61)) && (dot(sampledDiffuseColor.rgb, vec3(0.33)) < 0.14)';detail='clamp(dot(sampledDiffuseColor.rgb, vec3(0.33)) * 12.0, 0.45, 1.35)';}
  mat.onBeforeCompile=shader=>{
   // The tattoo is part of both embedded maps. Resample clean adjacent arm
   // skin in its UV island, fading the edge in colour and normal space.
   const inkMask=uv=>`(1.0 - smoothstep(0.82, 1.18, length((${uv} - vec2(0.290, 0.402)) / vec2(0.038, 0.049))))`;
   let mapChunk=THREE.ShaderChunk.map_fragment;
   if(name==='Karina')mapChunk=mapChunk.replace('diffuseColor *= sampledDiffuseColor;',`sampledDiffuseColor = mix(sampledDiffuseColor, texture2D(map, vMapUv - vec2(0.095, 0.0)), ${inkMask('vMapUv')});\n diffuseColor *= sampledDiffuseColor;`);
   shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`${mapChunk}\n#ifdef USE_MAP\nif (${mask}) { float weave = 0.986 + 0.014 * sin(vMapUv.x * 2400.0) * sin(vMapUv.y * 2400.0); diffuseColor.rgb = ${color} * ${detail} * weave; }\n#endif`);
   if(name==='Karina')shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',THREE.ShaderChunk.normal_fragment_maps.replaceAll('texture2D( normalMap, vNormalMapUv ).xyz',`mix(texture2D(normalMap, vNormalMapUv).xyz, texture2D(normalMap, vNormalMapUv - vec2(0.095, 0.0)).xyz, ${inkMask('vNormalMapUv')})`));
  };mat.customProgramCacheKey=()=>`natural-wardrobe-${name}-3`;mat.needsUpdate=true;
 });
}

export function addNaturalGlasses(outer,model){
 const left=model.getObjectByName('Bip01_LEye'),right=model.getObjectByName('Bip01_REye'),head=model.getObjectByName('Bip01_Head');if(!left||!right||!head)return;
 outer.updateMatrixWorld(true);const a=outer.worldToLocal(right.getWorldPosition(new THREE.Vector3())),b=outer.worldToLocal(left.getWorldPosition(new THREE.Vector3())),mid=a.clone().add(b).multiplyScalar(.5),axis=b.clone().sub(a),distance=axis.length();axis.normalize();const up=new THREE.Vector3(0,1,0),forward=new THREE.Vector3().crossVectors(axis,up).normalize();up.crossVectors(forward,axis).normalize();
 const frame=new THREE.Group();frame.name='Michael_fitted_glasses';frame.userData.fit={eyeDistance:distance,lensWidth:.044,lensHeight:.025};frame.position.copy(mid).addScaledVector(forward,.030).addScaledVector(up,.001);frame.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(axis,up,forward));outer.add(frame);
 const metal=new THREE.MeshStandardMaterial({color:'#465158',metalness:.68,roughness:.36});
 function wire(points,radius=.00055,closed=false){const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)),closed,'centripetal'),mesh=new THREE.Mesh(new THREE.TubeGeometry(curve,closed?56:24,radius,6,closed),metal);mesh.castShadow=true;frame.add(mesh);return mesh;}
 for(const side of [-1,1]){const center=side*distance/2,w=.044,h=.025,r=.0065,points=[];for(const [cx,cy,start]of [[w/2-r,h/2-r,0],[-w/2+r,h/2-r,Math.PI/2],[-w/2+r,-h/2+r,Math.PI],[w/2-r,-h/2+r,Math.PI*1.5]])for(let i=0;i<=5;i++){const angle=start+i*Math.PI/10,x=cx+Math.cos(angle)*r,y=cy+Math.sin(angle)*r;points.push([center+x,y,-Math.pow((center+x)/.07,2)*.003]);}wire(points,.00055,true);const edge=side*(distance/2+w/2);wire([[edge,0,-.002],[edge+side*.008,-.001,-.012],[edge+side*.012,-.004,-.057],[edge+side*.009,-.009,-.085]],.0007);}
 const inner=Math.max(.006,distance/2-.022);wire([[-inner,.003,0],[-inner*.5,.006,.007],[0,.007,.011],[inner*.5,.006,.007],[inner,.003,0]],.0006);outer.updateMatrixWorld(true);head.attach(frame);
}
