import * as T from './vendor/three.module.js';
import {terrainHeight,terrainBiome,shoreRadius,seededRandom,SEA_LEVEL} from './island-terrain.js';
import {terrainMaterial,skyMaterial,seaMaterial} from './nature-shaders.js';

export function terrainGeometry({retreat=false,segments=160}={}){
 const geometry=new T.PlaneGeometry(120,120,segments,segments);geometry.rotateX(-Math.PI/2);
 const p=geometry.attributes.position,biomes=new Float32Array(p.count*3);
 for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i),b=terrainBiome(x,z,{retreat});p.setY(i,terrainHeight(x,z,{retreat}));biomes.set([b.forest,b.wet,b.rock],i*3);geometry.attributes.uv.setXY(i,x*.16,z*.16);}
 geometry.setAttribute('natureBiome',new T.BufferAttribute(biomes,3));geometry.computeVertexNormals();return geometry;
}
export function createIslandNature(assets,{retreat=false,clearings=[],seed=8421}={}){
 const root=new T.Group();root.name=retreat?'retreat-natural-coast':'island-natural-landscape';
 const random=seededRandom(seed),colliders=[],lod=[],dummy=new T.Object3D();
 const ground=new T.Mesh(terrainGeometry({retreat}),terrainMaterial(assets));ground.name='continuous-island-terrain';ground.receiveShadow=true;root.add(ground);if(retreat)ground.raycast=()=>{};
 const sky=new T.Mesh(new T.SphereGeometry(650,40,24),skyMaterial(assets));sky.name='coastal-atmosphere';sky.renderOrder=-10;sky.raycast=()=>{};root.add(sky);
 const waterGeometry=new T.PlaneGeometry(1200,1200,144,144);waterGeometry.rotateX(-Math.PI/2);const sea=new T.Mesh(waterGeometry,seaMaterial(assets));sea.position.y=SEA_LEVEL;sea.name='moving-coastal-water';sea.raycast=()=>{};root.add(sea);
 const height=(x,z)=>terrainHeight(x,z,{retreat});
 const clear=(x,z,extra=0)=>clearings.some(c=>Math.hypot(x-c.x,z-c.z)<c.r+extra)||Math.hypot(x,z-1.5)<(retreat?9:7.3)+extra;
 function instances(name,geometry,material,transforms,{shadow=true,quality=false}={}){
  if(!transforms.length)return null;const mesh=new T.InstancedMesh(geometry,material,transforms.length);mesh.name=name;mesh.castShadow=shadow;mesh.receiveShadow=true;mesh.raycast=()=>{};
  transforms.forEach((t,i)=>{dummy.position.set(t.x,height(t.x,t.z)+(t.y||0),t.z);dummy.rotation.set(t.rx||0,t.yaw||0,t.rz||0);const s=t.scale||1;dummy.scale.set(t.sx||s,t.sy||s,t.sz||s);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);if(t.color)mesh.setColorAt(i,new T.Color(t.color));});
  mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;mesh.computeBoundingSphere();root.add(mesh);if(quality)lod.push({mesh,count:transforms.length});return mesh;
 }
 const palms=[];
 for(let attempt=0;attempt<1800&&palms.length<(retreat?56:72);attempt++){
  const x=(random()-.5)*75,z=(random()-.5)*75,r=Math.hypot(x,z),edge=shoreRadius(Math.atan2(z,x));
  if(r>edge-7||clear(x,z,1)||height(x,z)<0||palms.some(p=>Math.hypot(x-p.x,z-p.z)<3.6))continue;
  palms.push({x,z,height:5.4+random()*3.2,yaw:random()*Math.PI*2,bend:Math.floor(random()*3)});colliders.push({x,z,r:.42});
 }
 for(let variant=0;variant<3;variant++){const list=palms.filter(p=>p.bend===variant).map(p=>({x:p.x,z:p.z,yaw:p.yaw,sx:1,sy:p.height,sz:1}));instances('curved-palm-trunks-'+variant,assets.palmTrunks[variant],assets.trunk,list);}
 const crowns=[];
 for(const p of palms){const bend=[-.38,.18,.5][p.bend],cx=p.x+Math.cos(p.yaw)*bend+Math.sin(p.yaw)*.091,cz=p.z-Math.sin(p.yaw)*bend+Math.cos(p.yaw)*.091;for(let j=0;j<10;j++)crowns.push({x:cx,z:cz,y:height(p.x,p.z)-height(cx,cz)+p.height,yaw:p.yaw+j*Math.PI/5,rx:(random()-.5)*.3,scale:.8+random()*.3});}
 instances('palm-leaflets',assets.palmFrond,assets.palmLeaf,crowns);
 const fernPoints=[],grassPoints=[];
 for(let i=0;i<1800;i++){
  const x=(random()-.5)*76,z=(random()-.5)*76,r=Math.hypot(x,z),b=terrainBiome(x,z,{retreat});if(r>shoreRadius(Math.atan2(z,x))-6||height(x,z)<.01||clear(x,z,-.6))continue;
  if(fernPoints.length<110&&b.forest>.22&&random()<.44)fernPoints.push({x,z,yaw:random()*6.28,scale:.6+random()*.85});
  if(grassPoints.length<430&&random()<.75)grassPoints.push({x,z,yaw:random()*6.28,scale:.7+random()*.9,color:random()>.6?'#c1c49b':'#b6c3a0'});
 }
 assets.fern.forEach((item,i)=>instances('photographic-ferns-'+i,item.geometry,item.material,fernPoints.filter((_,j)=>j%assets.fern.length===i).map(p=>({...p,scale:p.scale*.85/item.height})),{quality:true}));
 instances('photographic-grass-clumps',assets.grassGeometry,assets.grassMaterial,grassPoints,{shadow:false,quality:true});
 const rock=assets.rocks[0],rocks=[];
 for(let i=0;i<46;i++){
  const a=i/46*Math.PI*2+(random()-.5)*.13,r=shoreRadius(a)-2-random()*5,x=Math.cos(a)*r,z=Math.sin(a)*r;if(clear(x,z,1))continue;
  const size=.65+random()*1.4;rocks.push({x,z,y:-.12,yaw:random()*6.28,sx:size/rock.width,sy:(.6+random()*.9)/rock.height,sz:size*(.8+random()*.6)/rock.width});
 }
 instances('scanned-coastal-boulders',rock.coastalGeometry,rock.material,rocks);for(const r of rocks)colliders.push({kind:'box',x:r.x,z:r.z,hx:r.sx*rock.width/2,hz:r.sz*rock.width/2,yaw:r.yaw,label:'海岸岩石'});
 const pebbles=[];for(let i=0;i<90;i++){const a=random()*Math.PI*2,r=shoreRadius(a)-3-random()*5,x=Math.cos(a)*r,z=Math.sin(a)*r;if(clear(x,z))continue;pebbles.push({x,z,y:-.025,yaw:random()*6.28,sx:(.08+random()*.18)/rock.width,sy:(.04+random()*.08)/rock.height,sz:(.12+random()*.2)/rock.width});}
 const pebbleGeometry=new T.IcosahedronGeometry(1,1);instances('tide-scattered-pebbles',pebbleGeometry,rock.material,pebbles.map(p=>({...p,sx:p.sx*rock.width*.5,sy:p.sy*rock.height*.5,sz:p.sz*rock.width*.5})),{shadow:false,quality:true});
 // Distant islets have irregular, weathered silhouettes rather than a blank horizon.
 for(const [x,z,sx,sy,sz]of [[-170,-190,70,25,45],[160,-240,90,33,55],[-260,110,120,35,80]]){const island=new T.Mesh(rock.coastalGeometry,rock.material);island.position.set(x,-12,z);island.scale.set(sx/rock.width,sy/rock.height,sz/rock.width);island.rotation.y=random()*6.28;island.raycast=()=>{};island.name='distant-islet';root.add(island);}
 return {root,ground,colliders,groundHeight:height,palms:palms.length,stats:{palms:palms.length,ferns:fernPoints.length,grass:grassPoints.length,rocks:rocks.length},setQuality(quality){const fraction=quality==='compatible'?.55:quality==='standard'?.78:1;for(const item of lod)item.mesh.count=Math.max(1,Math.floor(item.count*fraction));}};
}
