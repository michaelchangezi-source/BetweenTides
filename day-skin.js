import * as THREE from './vendor/three.module.js';

// Match day clothing's exposed skin to the retained neck texture. Keep each
// actor's face, clothes, maps and skeleton intact; blend in bind space so the
// correction follows animation instead of creating moving colour boundaries.
function neckTone(actor){
 let head;actor.userData.model.traverse(m=>{if(!head&&m.isSkinnedMesh&&/head/i.test(m.material?.name||''))head=m;});
 if(!head?.material.map?.image)return null;
 const map=head.material.map,image=map.image,canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;
 const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(image,0,0);const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data,p=head.geometry.attributes.position,uv=head.geometry.attributes.uv,samples=[];
 for(let i=0;i<p.count;i++){
  if(p.getZ(i)<.62||p.getZ(i)>.73||Math.abs(p.getX(i))>.075||p.getY(i)>-.025)continue;
  const v=new THREE.Vector2(uv.getX(i),uv.getY(i));map.transformUv(v);const x=THREE.MathUtils.clamp(Math.floor(v.x*canvas.width),0,canvas.width-1),y=THREE.MathUtils.clamp(Math.floor(v.y*canvas.height),0,canvas.height-1),k=(y*canvas.width+x)*4,r=pixels[k],g=pixels[k+1],b=pixels[k+2];
  if(r>100&&g>r*.48&&b>g*.45)samples.push(new THREE.Color().setRGB(r/255,g/255,b/255,THREE.SRGBColorSpace).multiply(head.material.color));
 }
 if(!samples.length)return null;
 samples.sort((a,b)=>(a.r+a.g+a.b)-(b.r+b.g+b.b));const selected=samples.slice(Math.floor(samples.length*.45),Math.ceil(samples.length*.85)),color=new THREE.Color(0,0,0);for(const c of selected)color.add(c);color.multiplyScalar(1/selected.length);return {color,samples:samples.length};
}
export function applyDaySkin(actor,name){
 if(!['Karina','Sunderland'].includes(name))return;
 const tone=neckTone(actor);if(!tone)return;
 actor.userData.daySkin={revision:1,neckSamples:tone.samples,color:tone.color.getHexString()};
 actor.userData.model.traverse(mesh=>{
  if(!mesh.isSkinnedMesh||!/head|body/i.test(mesh.material?.name||''))return;
  const mat=mesh.material,head=/head/i.test(mat.name),previous=mat.onBeforeCompile,key=mat.customProgramCacheKey();
  mat.onBeforeCompile=(shader,renderer)=>{
   previous.call(mat,shader,renderer);shader.uniforms.daySkinTone={value:tone.color};
   shader.vertexShader='varying vec3 daySkinBind;\n'+shader.vertexShader;
   shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ndaySkinBind=position;');
   shader.fragmentShader='uniform vec3 daySkinTone;\nvarying vec3 daySkinBind;\n'+shader.fragmentShader;
   shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
float daySkinBlend=0.0;
#ifdef USE_MAP
float daySkinHue=smoothstep(0.36,0.55,sampledDiffuseColor.g/max(sampledDiffuseColor.r,0.001))*smoothstep(0.10,0.20,sampledDiffuseColor.r);
daySkinBlend=daySkinHue*${head?'(1.0-smoothstep(0.68,0.77,daySkinBind.z))':'1.0'};
${!head&&name==='Sunderland'?'daySkinBlend=lowerSurface?exposedLeg:daySkinBlend;':''}
float daySkinDetail=mix(1.0,clamp(dot(sampledDiffuseColor.rgb,vec3(0.333))/0.4,0.94,1.04),0.5);
diffuseColor.rgb=mix(diffuseColor.rgb,daySkinTone*daySkinDetail,daySkinBlend);
#endif`);
   shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',THREE.ShaderChunk.normal_fragment_maps);
   shader.fragmentShader=shader.fragmentShader.replaceAll('mapN.xy *= normalScale;','mapN.xy *= normalScale * mix(1.0,0.18,daySkinBlend);');
  };
  mat.customProgramCacheKey=()=>key+'-day-skin-2-'+name;mat.needsUpdate=true;
 });
}
