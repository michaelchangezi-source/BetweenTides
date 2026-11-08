import * as THREE from './vendor/three.module.js';

// Refine clones, never mutate the cached scans or their animation skeletons.
export function refineFamilyAppearance(model,name){
 const older=name==='Simon'||name==='Christina';
 let headMesh=null;
 model.traverse(mesh=>{
  if(!mesh.isMesh)return;
  const mat=mesh.material;if(!mat)return;
  const head=/head/i.test(mat.name),hair=/opacity/i.test(mat.name);
  if(head&&mesh.isSkinnedMesh&&!headMesh)headMesh=mesh;
  if(mat.map){mat.map.anisotropy=8;mat.map.minFilter=THREE.LinearMipmapLinearFilter;mat.map.magFilter=THREE.LinearFilter;}
  if(head){
   mesh.geometry=mesh.geometry.clone();mesh.userData.ownedGeometry=true;
   if(older)matureFace(mesh.geometry,name);
   smoothSeams(mesh.geometry);
   
   mat.roughness=.86;mat.map=refineHeadMap(mat.map,name);
  }
  if(hair){mat.alphaTest=.3;mat.alphaToCoverage=true;mat.side=THREE.DoubleSide;mat.roughness=.94;if(older)mat.map=silverHairMap(mat.map,name);if(name==='Michael'||name==='Karina')mesh.visible=false;}
 });
 if(headMesh&&(name==='Michael'||name==='Karina'))addStableHairCap(model,headMesh,name);
 model.userData.appearanceRevision=name==='Michael'?'michael-natural-handsome-3':'family-age-2';
}

// The source alpha-card hairstyles contain wide empty strips which expose the
// scalp from gameplay's high three-quarter camera.  A conforming, head-skinned
// inner cap supplies continuous coverage while retaining the source head mesh
// and its facial skin weights.  The damaged cards are hidden above rather than
// edited into rectangular opaque sheets.
function addStableHairCap(model,headMesh,name){
 const skeleton=headMesh.skeleton;
 const headIndex=Math.max(0,skeleton.bones.findIndex(b=>/head/i.test(b.name)));
 const geometry=name==='Michael'?denseHeadSurface(headMesh.geometry,headIndex,2):headMesh.geometry.clone(),position=geometry.attributes.position,normal=geometry.attributes.normal,index=geometry.index?.array;if(!index)return;
 const female=name==='Karina',kept=[],used=new Set();
 const hairline=(x,y)=>{
  const front=THREE.MathUtils.smoothstep(-y,.015,.125);
  const side=THREE.MathUtils.smoothstep(Math.abs(x),.055,.105);
  const centreSweep=.009*front*Math.exp(-1*((x+.018)/.034)**2);
  return female?.795+.12*front:.815+.073*front+.040*front*side+centreSweep;
 };
 const edgeColors=female?null:new Float32Array(position.count*4);
 for(let i=0;i<index.length;i+=3){
  const a=index[i],b=index[i+1],c=index[i+2],x=(position.getX(a)+position.getX(b)+position.getX(c))/3,y=(position.getY(a)+position.getY(b)+position.getY(c))/3,z=(position.getZ(a)+position.getZ(b)+position.getZ(c))/3;
  if(z<hairline(x,y)-(female?0:.025)||(female&&Math.abs(x)>.095&&z<.92))continue;kept.push(a,b,c);used.add(a);used.add(b);used.add(c);
 }
 for(const i of used){
  const x=position.getX(i),y=position.getY(i),z=position.getZ(i),front=THREE.MathUtils.smoothstep(-y,.015,.125),crown=THREE.MathUtils.smoothstep(z,.875,.97),side=THREE.MathUtils.smoothstep(Math.abs(x),.05,.105);
  const partLift=female?0:(1-side)*crown*(.0018+.0032*THREE.MathUtils.smoothstep(x,-.045,.035));
  const frontLift=female?0:front*crown*(1-side)*.0015;
  const edge=female?1:THREE.MathUtils.smoothstep(z-hairline(x,y),0,.028);
  const push=((female?.0038:.0016)+partLift+frontLift)*edge;
  if(edgeColors)edgeColors.set([1,1,1,edge],i*4);
  position.setXYZ(i,x+normal.getX(i)*push,y+normal.getY(i)*push,z+normal.getZ(i)*push);
 }
 if(edgeColors)geometry.setAttribute('color',new THREE.BufferAttribute(edgeColors,4));
 geometry.setIndex(kept);position.needsUpdate=true;geometry.computeVertexNormals();smoothSeams(geometry);geometry.computeBoundingBox();geometry.computeBoundingSphere();geometry.userData.ownedGeometry=true;
 const material=new THREE.MeshStandardMaterial({color:'#ffffff',map:headMesh.material.map,vertexColors:!female,transparent:!female,depthWrite:female,alphaTest:female?0:.01,roughness:.62,metalness:0,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
 material.name=`${name.toLowerCase()}_stable_hair_cap`;material.userData.ownedMaterial=true;
 const compact=new THREE.BufferGeometry(),vertexIds=[...used],remap=new Map(vertexIds.map((id,i)=>[id,i]));
 for(const [key,attribute] of Object.entries(geometry.attributes)){const source=attribute.isInterleavedBufferAttribute?attribute.data.array:attribute.array,stride=attribute.isInterleavedBufferAttribute?attribute.data.stride:attribute.itemSize,offset=attribute.isInterleavedBufferAttribute?attribute.offset:0,data=new source.constructor(vertexIds.length*attribute.itemSize);for(let i=0;i<vertexIds.length;i++)for(let j=0;j<attribute.itemSize;j++)data[i*attribute.itemSize+j]=source[vertexIds[i]*stride+offset+j];compact.setAttribute(key,new THREE.BufferAttribute(data,attribute.itemSize,attribute.normalized));}
 compact.setIndex(kept.map(id=>remap.get(id)));compact.computeBoundingBox();compact.computeBoundingSphere();compact.userData.ownedGeometry=true;geometry.dispose();
 const cap=new THREE.SkinnedMesh(compact,material);cap.name=`${name}_stable_hair_cap`;cap.castShadow=female;cap.receiveShadow=true;cap.frustumCulled=false;cap.bind(skeleton,headMesh.bindMatrix.clone());
 cap.position.copy(headMesh.position);cap.quaternion.copy(headMesh.quaternion);cap.scale.copy(headMesh.scale);headMesh.parent.add(cap);model.userData.stableHairCapName=cap.name;
}
function denseHeadSurface(source,headIndex,passes){
 const p=source.attributes.position,n=source.attributes.normal,uv=source.attributes.uv,index=source.index?.array;if(!index)return source.clone();
 const read=i=>({p:new THREE.Vector3(p.getX(i),p.getY(i),p.getZ(i)),n:new THREE.Vector3(n.getX(i),n.getY(i),n.getZ(i)),uv:new THREE.Vector2(uv?.getX(i)||0,uv?.getY(i)||0)});
 let triangles=[];for(let i=0;i<index.length;i+=3)triangles.push([read(index[i]),read(index[i+1]),read(index[i+2])]);
 const mid=(a,b)=>({p:a.p.clone().add(b.p).multiplyScalar(.5),n:a.n.clone().add(b.n).normalize(),uv:a.uv.clone().add(b.uv).multiplyScalar(.5)});
 for(let pass=0;pass<passes;pass++){
  const next=[];for(const [a,b,c] of triangles){const ab=mid(a,b),bc=mid(b,c),ca=mid(c,a);next.push([a,ab,ca],[ab,b,bc],[ca,bc,c],[ab,bc,ca]);}triangles=next;
 }
 const positions=[],normals=[],uvs=[];for(const triangle of triangles)for(const v of triangle){positions.push(v.p.x,v.p.y,v.p.z);normals.push(v.n.x,v.n.y,v.n.z);uvs.push(v.uv.x,v.uv.y);}
 const geometry=new THREE.BufferGeometry(),count=positions.length/3,skinIndex=new Uint16Array(count*4),skinWeight=new Float32Array(count*4),indices=new Uint32Array(count);
 for(let i=0;i<count;i++){skinIndex[i*4]=headIndex;skinWeight[i*4]=1;indices[i]=i;}
 geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));geometry.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(skinIndex,4));geometry.setAttribute('skinWeight',new THREE.Float32BufferAttribute(skinWeight,4));geometry.setIndex(new THREE.BufferAttribute(indices,1));return geometry;
}
function smoothSeams(g){
 const p=g.attributes.position,n=g.attributes.normal,buckets=new Map();
 for(let i=0;i<p.count;i++){const key=[p.getX(i),p.getY(i),p.getZ(i)].map(v=>Math.round(v*100000)).join(':');if(!buckets.has(key))buckets.set(key,[]);buckets.get(key).push(i);}
 for(const ids of buckets.values()){if(ids.length<2)continue;const v=new THREE.Vector3();for(const i of ids)v.add(new THREE.Vector3(n.getX(i),n.getY(i),n.getZ(i)));v.normalize();for(const i of ids)n.setXYZ(i,v.x,v.y,v.z);}n.needsUpdate=true;
}
function matureFace(g,name){
 const p=g.attributes.position;
 for(let i=0;i<p.count;i++){
  let x=p.getX(i),y=p.getY(i),z=p.getZ(i);
  const front=THREE.MathUtils.smoothstep(-y,.018,.065),side=Math.abs(x);
  const cheek=Math.exp(-(((z-.845)/.047)**2))*Math.exp(-(((side-.058)/.035)**2))*front;
  y+=cheek*(name==='Simon'?.0055:.0045);z-=cheek*.008;
  const jowl=Math.exp(-(((z-.79)/.026)**2))*Math.exp(-(((side-.069)/.022)**2))*front;
  x*=1+jowl*.055;z-=jowl*.006;p.setXYZ(i,x,y,z);
 }
 p.needsUpdate=true;g.computeBoundingBox();g.computeBoundingSphere();
}
function canvasFor(map){const c=document.createElement('canvas');c.width=c.height=2048;const ctx=c.getContext('2d',{willReadFrequently:true});ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.drawImage(map.image,0,0,c.width,c.height);return[c,ctx];}
function texture(c,original){const t=new THREE.CanvasTexture(c);t.flipY=false;t.colorSpace=original.colorSpace;t.wrapS=original.wrapS;t.wrapT=original.wrapT;t.anisotropy=8;t.userData.ownedTexture=true;return t;}
function silverPixels(ctx,name,hairOnly=false){
 const w=ctx.canvas.width,h=ctx.canvas.height,p=ctx.getImageData(0,0,w,h),d=p.data;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=(y*w+x)*4,r=d[i],g=d[i+1],b=d[i+2],u=x/w,v=y/h;
  const region=hairOnly||((u<.37||u>.63||v<.20)&&v<.54)||(name==='Christina'&&v>.78&&u>.36);
  if(!region||r>112||g>105||b>100||Math.max(r,g,b)-Math.min(r,g,b)>48)continue;
  const temple=Math.max(0,Math.min(1,(Math.abs(u-.5)-.12)*5));
  const strand=.5+.5*Math.sin(u*960+Math.sin(v*25)*7);
  const amount=Math.min(.98,(name==='Simon'?.93:.67)+temple*.12+(strand>.78?.08:0)),lum=r*.3+g*.52+b*.18,target=(name==='Simon'?78:42)+lum*1.8;
  d[i]=THREE.MathUtils.lerp(r,target*1.04,amount);d[i+1]=THREE.MathUtils.lerp(g,target*1.025,amount);d[i+2]=THREE.MathUtils.lerp(b,target,amount);
 }
 ctx.putImageData(p,0,0);
}
function silverHairMap(map,name){if(!map?.image)return map;const[c,ctx]=canvasFor(map);silverPixels(ctx,name,true);return texture(c,map);}
function refineHeadMap(map,name){
 if(!map?.image)return map;
 const[c,ctx]=canvasFor(map),old=name==='Simon'||name==='Christina';
 if(name==='Michael')refineMichaelFace(ctx);
 if(old){silverPixels(ctx,name);ctx.save();ctx.scale(2,2);const female=name==='Christina',paths=[];
 const add=(points,a=.18,w=1)=>paths.push({points,a,w});
 if(female){
  add([[410,183],[453,178],[504,181],[551,178],[594,184]],.14,.8);
  add([[418,202],[460,197],[505,199],[548,197],[588,202]],.18,.8);
  add([[426,220],[464,216],[505,218],[544,215],[580,221]],.12,.7);
 }else{
  add([[403,178],[452,171],[505,174],[554,170],[606,178]],.18,.85);
  add([[410,199],[456,193],[505,196],[551,191],[598,199]],.2,.8);
  add([[420,220],[463,215],[505,218],[549,213],[590,221]],.14,.7);
 }
 for(const side of [-1,1]){
  const m=x=>512+side*(x-512),e=female?405:399,ey=293;
  add([[m(e),ey-7],[m(e-15),ey-12],[m(e-25),ey-13]],.23,.8);
  add([[m(e),ey+1],[m(e-17),ey+5],[m(e-29),ey+7]],.27,.85);
  add([[m(e+2),ey+9],[m(e-10),ey+18],[m(e-23),ey+22]],.19,.7);
  add([[m(411),309],[m(433),318],[m(459),317]],.21,.85);
  add([[m(412),315],[m(435),325],[m(457),324]],.17,.6);
  add([[m(408),322],[m(429),332],[m(446),332]],.1,.55);
  add([[m(470),362],[m(454),382],[m(448),405],[m(453),female?426:432]],.2,1.1);
  add([[m(465),432],[m(457),445],[m(460),456]],.15,.75);
  add([[m(446),404],[m(438),419],[m(440),434]],.13,.65);
  add([[m(408),389],[m(401),408],[m(404),427]],.09,.65);
 }
 for(const{points,a,w}of paths){
  const draw=(dy,color,width)=>{ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]+dy):ctx.moveTo(p[0],p[1]+dy));ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineCap='round';ctx.lineJoin='round';ctx.stroke();};
  ctx.filter='blur(.65px)';draw(0,`rgba(91,61,50,${a*.355})`,w);draw(1.1,`rgba(255,229,204,${a*.35})`,w*.7);ctx.filter='none';
 }
 for(const x of [437,587]){
  ctx.save();ctx.translate(x,319);ctx.scale(1,.38);
  const gr=ctx.createRadialGradient(0,0,0,0,0,36);gr.addColorStop(0,`rgba(109,78,64,${female?.13:.23})`);gr.addColorStop(1,'rgba(109,78,64,0)');ctx.fillStyle=gr;ctx.fillRect(-38,-38,76,76);ctx.restore();
  if(!female){ctx.beginPath();ctx.moveTo(x-23,316);ctx.quadraticCurveTo(x,329,x+22,318);ctx.strokeStyle='rgba(122,89,72,.15)';ctx.lineWidth=1.6;ctx.filter='blur(1.2px)';ctx.stroke();ctx.filter='none';}
 }
 ctx.restore();
 }
 return texture(c,map);
}

function refineMichaelFace(ctx){
 ctx.save();ctx.scale(2,2);
 // Keep the scan's pores and mature facial structure.  These low-opacity
 // passes only calm uneven baked shadows and give the brows a cleaner shape.
 for(const [x,y,rx,ry,color] of [[512,365,112,116,'rgba(222,164,126,.045)'],[446,326,48,26,'rgba(230,174,137,.055)'],[578,326,48,26,'rgba(230,174,137,.055)']]){
  ctx.save();ctx.translate(x,y);ctx.scale(1,ry/rx);const g=ctx.createRadialGradient(0,0,0,0,0,rx);g.addColorStop(0,color);g.addColorStop(1,'rgba(222,164,126,0)');ctx.fillStyle=g;ctx.fillRect(-rx,-rx,rx*2,rx*2);ctx.restore();
 }
 const brow=(side)=>{const m=x=>512+side*(x-512);ctx.beginPath();ctx.moveTo(m(468),281);ctx.quadraticCurveTo(m(440),270,m(409),281);ctx.quadraticCurveTo(m(437),277,m(464),287);ctx.strokeStyle='rgba(48,31,24,.42)';ctx.lineWidth=2.15;ctx.lineCap='round';ctx.filter='blur(.35px)';ctx.stroke();ctx.filter='none';};
 brow(-1);brow(1);
 const softenEye=(side)=>{const m=x=>512+side*(x-512);ctx.beginPath();ctx.moveTo(m(408),309);ctx.quadraticCurveTo(m(418),315,m(427),316);ctx.moveTo(m(452),316);ctx.quadraticCurveTo(m(460),314,m(466),309);ctx.strokeStyle='rgba(207,151,116,.23)';ctx.lineWidth=1.8;ctx.lineCap='round';ctx.filter='blur(.55px)';ctx.stroke();ctx.filter='none';};
 softenEye(-1);softenEye(1);
 ctx.restore();
}



