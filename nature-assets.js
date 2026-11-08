import * as T from './vendor/three.module.js';
import {GLTFLoader} from './vendor/GLTFLoader.js';
import {RGBELoader} from './vendor/addons/loaders/RGBELoader.js';
import {mergeGeometries} from './vendor/BufferGeometryUtils.js';
import {seededRandom} from './island-terrain.js';
import {coastalRockLOD} from './nature-geometry.js';

export function palmFrondGeometry(){
 const vertices=[],uv=[],colors=[],indices=[];
 const point=(t)=>new T.Vector3(0,Math.sin(t*Math.PI)*.75-t*t*1.35,t*3.8);
 function blade(a,b,width,t){
  const start=vertices.length/3;
  for(let j=0;j<=3;j++){const k=j/3,p=a.clone().lerp(b,k);p.y+=Math.sin(k*Math.PI)*.08;const w=width*Math.sin(Math.PI*k)*.5+.003;
   vertices.push(p.x-w,p.y,p.z,p.x+w,p.y,p.z);uv.push(0,k,1,k);const c=new T.Color().setRGB(.67+t*.2,.8+t*.1,.55+t*.12);colors.push(c.r,c.g,c.b,c.r,c.g,c.b);
   if(j<3){const n=start+j*2;indices.push(n,n+2,n+1,n+1,n+2,n+3);}
  }
 }
 for(let i=1;i<19;i++){const t=i/20,a=point(t),length=.98*Math.sin(t*Math.PI)**.4+.12;for(const side of [-1,1]){const b=a.clone().add(new T.Vector3(side*length,-.10-length*.22,.15+length*.35));blade(a,b,.12*(1-t*.45),t);}}
 const leaves=new T.BufferGeometry();leaves.setAttribute('position',new T.Float32BufferAttribute(vertices,3));leaves.setAttribute('uv',new T.Float32BufferAttribute(uv,2));leaves.setAttribute('color',new T.Float32BufferAttribute(colors,3));leaves.setIndex(indices);leaves.computeVertexNormals();
 const curve=new T.CatmullRomCurve3(Array.from({length:14},(_,i)=>point(i/13))),stem=new T.TubeGeometry(curve,14,.014,4,false);
 const n=stem.attributes.position.count;stem.setAttribute('color',new T.Float32BufferAttribute(Array.from({length:n},()=>[.55,.65,.3]).flat(),3));
 return mergeGeometries([leaves,stem],false);
}
export function palmTrunkGeometry(bend=.4){
 const geometry=new T.CylinderGeometry(.095,.19,1,10,24),p=geometry.attributes.position;
 for(let i=0;i<p.count;i++){const t=p.getY(i)+.5,rings=1+.055*Math.sin(t*150);p.setXYZ(i,p.getX(i)*rings+bend*t*t,p.getY(i)+.5,p.getZ(i)*rings+.1*Math.sin(t*2));}
 p.needsUpdate=true;geometry.computeVertexNormals();return geometry;
}
function variants(scene){
 scene.updateMatrixWorld(true);const out=[];
 scene.traverse(o=>{if(!o.isMesh)return;const geometry=o.geometry.clone().applyMatrix4(o.matrixWorld);geometry.computeBoundingBox();const box=geometry.boundingBox,center=box.getCenter(new T.Vector3());geometry.translate(-center.x,-box.min.y,-center.z);const size=box.getSize(new T.Vector3());
  if(size.y<.001)return;out.push({geometry,material:o.material.clone(),height:size.y,width:Math.max(size.x,size.z)});
 });return out;
}
function grassPatch(grass){
 const random=seededRandom(2203),geometries=[];
 for(let i=0;i<10;i++){const item=grass[i%grass.length],g=item.geometry.clone();for(const name of Object.keys(g.attributes))if(!['position','normal','uv'].includes(name))g.deleteAttribute(name);const h=.22+random()*.27,scale=h/item.height,m=new T.Matrix4().compose(new T.Vector3((random()-.5)*.4,0,(random()-.5)*.4),new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),random()*Math.PI*2),new T.Vector3(scale,scale,scale));g.applyMatrix4(m);geometries.push(g.toNonIndexed());}
 const geometry=mergeGeometries(geometries,false);for(const g of geometries)g.dispose();return geometry;
}
export async function loadNatureAssets(renderer,scene){
 const textureLoader=new T.TextureLoader(),gltf=new GLTFLoader(),materials=[],time={value:0},night={value:0},weather={value:0};
 const maps={};
 await Promise.all(['coast_sand_02','damp_beach_sand','forest_floor','coast_land_rocks_01'].map(async name=>{
  const [color,normal,roughness]=await Promise.all(['color','normal','roughness'].map(kind=>textureLoader.loadAsync(`./assets/nature/${name}-${kind}.jpg`)));
  color.colorSpace=T.SRGBColorSpace;for(const tex of [color,normal,roughness]){tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());}maps[name]={color,normal,roughness};
 }));
 const woodTextures=await Promise.all(['diffuse','normal','roughness'].map(kind=>textureLoader.loadAsync(`./assets/surfaces/wood-${kind}.jpg`)));woodTextures[0].colorSpace=T.SRGBColorSpace;for(const tex of woodTextures){tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());}maps.salvaged_wood={color:woodTextures[0],normal:woodTextures[1],roughness:woodTextures[2]};
 const models=await Promise.all(['fern_02','grass_bermuda_01','rock_07'].map(name=>gltf.loadAsync(`./assets/nature/${name}/${name}.gltf`)));
 const fern=variants(models[0].scene),grass=variants(models[1].scene),rocks=variants(models[2].scene);
 const [fernAlpha,grassAlpha]=await Promise.all(['fern_02','grass_bermuda_01'].map(name=>textureLoader.loadAsync(`./assets/nature/${name}-alpha.png`)));fernAlpha.flipY=false;grassAlpha.flipY=false;
 function register(mat){materials.push(mat);mat.envMapIntensity=.5;return mat;}
 function wind(mat,{frond=false}={}){
  mat=register(mat);mat.onBeforeCompile=shader=>{shader.uniforms.natureTime=time;shader.vertexShader='uniform float natureTime;\n'+shader.vertexShader;
   shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
float windPhase=0.0;
#ifdef USE_INSTANCING
windPhase=instanceMatrix[3].x*.31+instanceMatrix[3].z*.23;
#endif
float windWeight=${frond?'clamp(length(position.xz)*.25,0.0,1.0)':'clamp(position.y*1.6,0.0,1.0)'};
transformed.x+=sin(natureTime*.72+windPhase+position.y*1.7)*windWeight*${frond?'.075':'.035'};
transformed.z+=cos(natureTime*.58+windPhase)*windWeight*.025;`);
   if(frond)shader.fragmentShader=shader.fragmentShader.replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\nif(length(vViewPosition)<9.0) discard;');
  };mat.customProgramCacheKey=()=>frond?'island-palm-leaflets-030':'island-photo-foliage-030';return mat;
 }
 function pbr(name,color='#ffffff',repeat=1){const data=maps[name],map=data.color.clone(),normal=data.normal.clone(),rough=data.roughness.clone();for(const tex of [map,normal,rough]){tex.repeat.set(repeat,repeat);tex.needsUpdate=true;}const material=register(new T.MeshStandardMaterial({color,map,normalMap:normal,roughnessMap:rough,roughness:1,normalScale:new T.Vector2(.65,.65)}));if(name==='salvaged_wood'){material.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\nfloat driftGrey=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(driftGrey)*vec3(1.08,1.05,.96),.78);');};material.customProgramCacheKey=()=> 'weathered-driftwood-030';}return material;}
 for(const item of fern){item.material.alphaMap=fernAlpha;item.material.normalScale.set(.3,.3);item.material.roughness=.9;item.material.metalness=0;item.material.side=T.DoubleSide;item.material.alphaTest=.45;item.material.transparent=false;wind(item.material);}
 const grassMaterial=grass[0].material.clone();grassMaterial.side=T.DoubleSide;grassMaterial.roughness=.95;grassMaterial.metalness=0;grassMaterial.alphaTest=.5;grassMaterial.transparent=false;wind(grassMaterial);
 grassMaterial.alphaMap=grassAlpha;grassMaterial.normalScale.set(.3,.3);
 for(const r of rocks){r.material.roughness=.92;r.material.metalness=0;register(r.material);}
 for(const r of rocks)r.coastalGeometry=coastalRockLOD(r.geometry);
 const palmLeaf=wind(new T.MeshStandardMaterial({color:'#6c9454',roughness:.82,side:T.DoubleSide,vertexColors:true}),{frond:true});
 const barkCanvas=document.createElement('canvas');barkCanvas.width=128;barkCanvas.height=256;const ctx=barkCanvas.getContext('2d');ctx.fillStyle='#827b64';ctx.fillRect(0,0,128,256);const rng=seededRandom(82);for(let i=0;i<1800;i++){const y=rng()*256;ctx.strokeStyle=`rgba(${60+rng()*70},${54+rng()*65},${39+rng()*50},.35)`;ctx.beginPath();ctx.moveTo(rng()*128,y);ctx.lineTo(128,y+2);ctx.stroke();}const bark=new T.CanvasTexture(barkCanvas);bark.colorSpace=T.SRGBColorSpace;bark.wrapS=bark.wrapT=T.RepeatWrapping;bark.repeat.set(1,3);
 const trunk=register(new T.MeshStandardMaterial({map:bark,bumpMap:bark,bumpScale:.045,color:'#b4ac8c',roughness:.95}));
 try{const hdr=await new RGBELoader().loadAsync('./assets/lighting/venice_sunset_1k.hdr');const pmrem=new T.PMREMGenerator(renderer);const result=pmrem.fromEquirectangular(hdr);scene.environment=result.texture;hdr.dispose();pmrem.dispose();}catch(error){console.warn('自然環境反射未載入，保留日光照明。',error.message);}
 const daylightEnvironment=scene.environment;
 return {maps,fern,rocks,grassGeometry:grassPatch(grass),grassMaterial,palmLeaf,trunk,palmFrond:palmFrondGeometry(),palmTrunks:[-.38,.18,.5].map(palmTrunkGeometry),pbr,register,time,night,weather,
  update(t){time.value=t;},setNight(value){night.value=value?1:0;scene.environment=value?null:daylightEnvironment;for(const m of materials)m.envMapIntensity=value?(m.userData.nightNoEnvironment?0:.09):.5;},setWeather(value){weather.value=value==='微雨'?.5:value==='風暴將至'?.8:0;}};
}
