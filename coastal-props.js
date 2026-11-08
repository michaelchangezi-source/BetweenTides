import * as T from './vendor/three.module.js';
import {mergeGeometries} from './vendor/BufferGeometryUtils.js';
import {createSceneryCollision} from './scenery-collision.js';
import {seededRandom} from './island-terrain.js';

export function coastalKit(assets){
 const collision=createSceneryCollision();
 const wood=assets.pbr('salvaged_wood','#a4977b'),darkWood=assets.pbr('salvaged_wood','#716550');
 const metal=assets.register(new T.MeshStandardMaterial({color:'#526761',roughness:.76,metalness:.3}));
 const ropeMat=assets.register(new T.MeshStandardMaterial({color:'#9a8964',roughness:1}));
 const stone=assets.pbr('coast_land_rocks_01','#b8b7a7');
 const clothCanvas=document.createElement('canvas');clothCanvas.width=clothCanvas.height=256;const ctx=clothCanvas.getContext('2d');ctx.fillStyle='#b5ad8d';ctx.fillRect(0,0,256,256);
 const rng=seededRandom(580);for(let i=0;i<256;i+=2){ctx.strokeStyle=i%4?'#c1b89a':'#9e977e';ctx.lineWidth=.45;ctx.beginPath();ctx.moveTo(i,0);ctx.lineTo(i,256);ctx.moveTo(0,i);ctx.lineTo(256,i);ctx.stroke();}for(let i=0;i<3000;i++){ctx.fillStyle='rgba(69,62,41,.035)';ctx.fillRect(rng()*256,rng()*256,2+rng()*5,1);}
 const clothMap=new T.CanvasTexture(clothCanvas);clothMap.colorSpace=T.SRGBColorSpace;clothMap.wrapS=clothMap.wrapT=T.RepeatWrapping;clothMap.repeat.set(3,3);
 const cloth=assets.register(new T.MeshStandardMaterial({color:'#d9cfb0',map:clothMap,bumpMap:clothMap,bumpScale:.006,roughness:1,side:T.DoubleSide}));
 const blueCloth=cloth.clone();blueCloth.color.set('#879b99');assets.register(blueCloth);
 const shadeCanvas=document.createElement('canvas');shadeCanvas.width=shadeCanvas.height=64;const shadeCtx=shadeCanvas.getContext('2d'),gradient=shadeCtx.createRadialGradient(32,32,2,32,32,31);gradient.addColorStop(0,'rgba(20,22,16,.3)');gradient.addColorStop(.5,'rgba(20,22,16,.15)');gradient.addColorStop(1,'rgba(20,22,16,0)');shadeCtx.fillStyle=gradient;shadeCtx.fillRect(0,0,64,64);const shadeMaterial=new T.MeshBasicMaterial({map:new T.CanvasTexture(shadeCanvas),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});
 function groundShade(parent,x,y,z,width,depth){const o=mesh(parent,'soft-ground-contact',new T.PlaneGeometry(width,depth),shadeMaterial,x,y+.012,z);o.rotation.x=-Math.PI/2;o.castShadow=false;return o;}
 function mesh(parent,name,g,m,x=0,y=0,z=0){const o=new T.Mesh(g,m);o.name=name;o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);if(name==='shelter-recovered-fabric-panel'){g.computeBoundingBox();collision.add(o,{kind:'box',hx:(g.boundingBox.max.x-g.boundingBox.min.x)/2,hz:.025},name);}return o;}
 const box=(p,n,w,h,d,x,y,z,m=wood)=>mesh(p,n,new T.BoxGeometry(w,h,d),m,x,y,z);
 function pole(p,n,a,b,r=.05,m=wood){const v=b.clone().sub(a),o=mesh(p,n,new T.CylinderGeometry(r*.86,r,v.length(),9),m);o.position.copy(a).add(b).multiplyScalar(.5);o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());if(/washed-up-driftwood|stacked-drying-firewood|post|screen|windbreak|side-wall|storm-brace|trellis|signal-mast|cooking-tripod|fishing-net-rack/.test(n)&&Math.min(a.y,b.y)<.3)collision.add(p,{kind:'segment',ax:a.x,az:a.z,bx:b.x,bz:b.z,r},n);return o;}
 const v=(x,y,z)=>new T.Vector3(x,y,z);
 function cord(p,a,b,r=.013){return pole(p,'lashed-rope',a,b,r,ropeMat);}
 function knot(p,x,y,z){const o=mesh(p,'rope-binding',new T.TorusGeometry(.065,.013,5,12),ropeMat,x,y,z);o.rotation.x=Math.PI/2;return o;}
 function crate(p,x,y,z,{scale=1,open=false}={}){
  const g=new T.Group();g.name='salvaged-slatted-crate';g.position.set(x,y,z);g.scale.setScalar(scale);p.add(g);collision.add(g,{kind:'box',hx:.37,hz:.33},'物資箱');groundShade(g,0,0,0,1,.9);
  for(let i=0;i<4;i++){const h=.07+i*.12;for(const side of [-1,1]){box(g,'crate-side-plank',.72,.105,.045,0,h,side*.30);box(g,'crate-end-plank',.045,.105,.56,side*.34,h,0);}}
  for(const x of [-.28,.28])for(const z of [-.25,.25])box(g,'crate-corner',.055,.52,.055,x,.25,z,darkWood);
  for(let i=0;i<5;i++){box(g,'crate-base',.13,.04,.58,-.28+i*.14,.015,0);if(!open)box(g,'crate-lid',.13,.04,.63,-.28+i*.14,.5,0);}
  if(open){for(let i=0;i<3;i++)mesh(g,'salvaged-tin',new T.CylinderGeometry(.075,.075,.16,10),metal,-.18+i*.16,.12,0);}return g;
 }
 function bucket(p,x,y,z,scale=1){const g=new T.Group();g.name='recovered-water-container';g.position.set(x,y,z);g.scale.setScalar(scale);p.add(g);collision.add(g,{r:.23},'水桶');mesh(g,'bucket-wall',new T.CylinderGeometry(.22,.18,.38,20,1,true),metal,0,.2,0);const bottom=mesh(g,'bucket-bottom',new T.CircleGeometry(.18,20),metal,0,.012,0);bottom.rotation.x=-Math.PI/2;const lip=mesh(g,'bucket-rim',new T.TorusGeometry(.22,.012,5,24),metal,0,.39,0);lip.rotation.x=Math.PI/2;const handle=mesh(g,'bucket-handle',new T.TorusGeometry(.25,.009,5,20,Math.PI),metal,0,.38,0);return g;}
 function lantern(p,x,y,z){const g=new T.Group();g.name='recovered-camp-lantern';g.position.set(x,y,z);p.add(g);mesh(g,'lantern-glass',new T.CylinderGeometry(.075,.075,.19,12),new T.MeshStandardMaterial({color:'#ffe5b5',emissive:'#ffbc66',emissiveIntensity:.7,transparent:true,opacity:.7}),0,.12,0);for(const h of [.015,.225])mesh(g,'lantern-cap',new T.CylinderGeometry(.095,.095,.025,12),metal,0,h,0);for(const a of [0,Math.PI/2,Math.PI,Math.PI*1.5])pole(g,'lantern-guard',v(Math.sin(a)*.083,.02,Math.cos(a)*.083),v(Math.sin(a)*.083,.23,Math.cos(a)*.083),.006,metal);return g;}
 function table(p,x,y,z,{width=1.5,depth=.65,height=.8}={}){const g=new T.Group();g.name='lashed-driftwood-workbench';g.position.set(x,y,z);p.add(g);collision.add(g,{kind:'box',hx:width/2+.02,hz:depth/2+.02},'工作枱／長凳');for(let i=0;i<5;i++)box(g,'worktop-board',width,.065,depth/5-.01,0,height,-depth*.4+i*depth/5);for(const xx of [-width*.4,width*.4])for(const zz of [-depth*.34,depth*.34]){pole(g,'workbench-leg',v(xx,0,zz),v(xx*.93,height,zz),.045);knot(g,xx,height-.05,zz);}pole(g,'workbench-cross-brace',v(-width*.4,.2,-depth*.34),v(width*.4,height-.1,-depth*.34),.03);return g;}
 function bed(p,x,y,z,{height=.34}={}){const g=new T.Group();g.name='survivor-single-bed';g.position.set(x,y,z);p.add(g);collision.add(g,{kind:'box',hx:.5,hz:1.1},'單人床');for(let i=0;i<10;i++)box(g,'bed-frame-slat',1,.08,.16,0,height-.09,-.91+i*.2);for(const xx of [-.4,.4])for(const zz of [-.85,.85])pole(g,'bed-short-leg',v(xx,0,zz),v(xx,height-.04,zz),.045);box(g,'single-rest-mattress',.94,.1,2,0,height,0,cloth);box(g,'bed-pillow',.65,.09,.34,0,height+.1,-.75,blueCloth);box(g,'folded-bed-blanket',.85,.05,.6,0,height+.08,.62,cloth);return g;}
 function sail(p,name,width,depth,x,y,z){const geometry=new T.PlaneGeometry(width,depth,18,14);geometry.rotateX(-Math.PI/2);const position=geometry.attributes.position;for(let i=0;i<position.count;i++){const xx=position.getX(i),zz=position.getZ(i);position.setY(i,-.38*Math.abs(xx)/(width*.5)+.065*Math.sin(xx*2+zz*.8));}geometry.computeVertexNormals();return mesh(p,name,geometry,cloth.clone(),x,y,z);}
 function bake(group){
  collision.freeze(group);
  group.updateMatrixWorld(true);const inverse=group.matrixWorld.clone().invert(),batches=new Map(),remove=[];
  group.traverse(o=>{for(let a=o.parent;a&&a!==group;a=a.parent)if(a.userData.dynamic)return;if(!o.isMesh||Array.isArray(o.material)||o.userData.dynamic||o.userData.hideDuringCoupleActivity||o.material.transparent)return;const key=o.material.uuid+'-'+o.castShadow;let entry=batches.get(key);if(!entry){entry={material:o.material,shadow:o.castShadow,geometries:[]};batches.set(key,entry);}const g=o.geometry.clone().applyMatrix4(inverse.clone().multiply(o.matrixWorld));for(const key of Object.keys(g.attributes))if(!['position','normal','uv'].includes(key))g.deleteAttribute(key);entry.geometries.push(g.index?g.toNonIndexed():g);remove.push(o);});
  for(const o of remove)o.removeFromParent();for(const batch of batches.values()){const geometry=mergeGeometries(batch.geometries,false);if(!geometry)continue;const mesh=new T.Mesh(geometry,batch.material);mesh.name='static-camp-details';mesh.castShadow=batch.shadow;mesh.receiveShadow=true;group.add(mesh);for(const g of batch.geometries)g.dispose();}
 }
 return {wood,darkWood,metal,ropeMat,stone,cloth,blueCloth,mesh,box,pole,cord,knot,crate,bucket,lantern,table,sail,bake,v,groundShade,collision,bed};
}

export function makeLivedCamp(assets,groundHeight){
 const k=coastalKit(assets),root=new T.Group(),buildings={},colliders=[],roofs=[];root.name='lived-in-survivor-camp';
 const {mesh,box,pole,cord,knot,crate,bucket,lantern,table,sail,v}=k;
 k.groundShade(root,0,0,1.3,7.3,6.3);
 const roof=sail(root,'patched-main-camp-sail',6.3,5.5,0,2.95,1.3);roof.userData.dynamic=true;roofs.push(roof);
 for(const x of [-2.9,2.9])for(const z of [-1.25,3.85]){const top=2.95-.38*Math.abs(x)/3.15;pole(root,'uneven-shelter-post',v(x,0,z),v(x+.05,top,z),.075);knot(root,x,top-.06,z);cord(root,v(x,top,z),v(x+Math.sign(x)*1.2,.02,z+(z>0?1.0:-.9)));}
 pole(root,'shelter-ridge-beam',v(0,2.98,-1.5),v(0,2.98,4.1),.06);
 // Low windbreak, rolled bedding, personal storage, and a clear central aisle.
 for(let i=0;i<64;i++)pole(root,'woven-windbreak',v(-2.8+i*.09,0,-1.4),v(-2.8+i*.09,1.0+(i%4)*.035,-1.4),.035,k.darkWood);
 for(const x of [-1.9,0,1.9])k.bed(root,x,0,.75);
 crate(root,-2.1,0,2.65,{scale:.85,open:true});crate(root,2.05,0,-.45,{scale:.9});lantern(root,1.7,.55,-.35);
 const personal=table(root,-3.85,groundHeight(-3.85,.3),.3,{width:1.35,height:.7});bucket(personal,.35,.73,.1,.7);box(personal,'folded-map',.42,.008,.3,-.25,.74,0,k.cloth);mesh(personal,'map-weight-stone',new T.IcosahedronGeometry(.055,1),k.stone,-.2,.78,.05);crate(root,-3.8,groundHeight(-3.8,-.8),-.8,{open:true});
 const storage=new T.Group();storage.position.set(4.9,groundHeight(4.9,1),1);root.add(storage);crate(storage,-.45,0,0,{open:true});crate(storage,.35,0,.1);crate(storage,.3,.52,.1,{scale:.82});bucket(storage,-.7,0,.8);colliders.push({x:4.9,z:1,r:.8},{x:-3.8,z:-.8,r:.5});
 const line=new T.Group();line.position.set(-4.6,groundHeight(-4.6,3.4),3.4);root.add(line);for(const x of [-1.05,1.05])pole(line,'drying-line-post',v(x,0,0),v(x,1.75,0),.04);cord(line,v(-1.05,1.72,0),v(1.05,1.72,0),.008);
 for(let i=0;i<3;i++){const cloth=mesh(line,'drying-recovered-cloth',new T.PlaneGeometry(.42,.65,5,8),i===1?k.blueCloth:k.cloth,-.7+i*.65,1.36,0);const a=cloth.geometry.attributes.position;for(let j=0;j<a.count;j++)a.setZ(j,.035*Math.sin(a.getX(j)*35));cloth.geometry.computeVertexNormals();}
 for(const y of [.25,.55,.85])cord(root,v(-2.85,y,-1.44),v(2.9,y,-1.44),.012);
 for(const [x,z,w,d]of [[-1.4,.5,1.05,.8],[1.2,2.3,.7,.95]]){const patch=sail(root,'stitched-roof-repair',w,d,x,3.0-.38*Math.abs(x)/3.15,z);patch.material=k.blueCloth.clone();patch.userData.dynamic=true;roofs.push(patch);}
 for(let i=0;i<20;i++)pole(root,'shelter-short-side-wall',v(-2.9,0,-1.2+i*.09),v(-2.9,1.1,-1.2+i*.09),.035);
 const hanging=mesh(root,'shelter-recovered-fabric-panel',new T.PlaneGeometry(1.7,1.4,8,8),k.blueCloth,-2.92,1.45,.85);hanging.rotation.y=Math.PI/2;
 for(let j=0;j<8;j++)cord(root,v(3.7+j*.15,.5,2),v(3.7+j*.15,1.5,2),.005);
 for(let j=0;j<7;j++)cord(root,v(3.7,.5+j*.15,2),v(4.75,.5+j*.15,2),.005);
 pole(root,'fishing-net-rack',v(3.6,0,2),v(3.6,1.65,2),.035);pole(root,'fishing-net-rack',v(4.8,0,2),v(4.8,1.65,2),.035);cord(root,v(3.6,1.58,2),v(4.8,1.58,2));
 for(let i=0;i<3;i++)pole(root,'leaning-fishing-rod',v(-3.1-i*.15,.05,-.4),v(-2.9-i*.07,2.15,-1.35),.012);
 for(const x of [-2.9,2.9])for(const z of [-1.25,3.85])colliders.push({x,z,r:.13});
 const work=table(root,5.5,groundHeight(5.5,-1.2),-1.2,{width:1.6,height:.78});box(work,'tool-roll',.55,.055,.3,-.3,.84,0,k.cloth);pole(work,'salvaged-hand-tool',v(.2,.85,-.2),v(.55,.85,.15),.025,k.metal);crate(work,0,.02,0,{scale:.7});
 k.collision.add(root,{kind:'segment',ax:3.6,az:2,bx:4.8,bz:2,r:.035},'漁網架');
 // Upgraded side lashing is a visible craft reward.
 const reinforcement=new T.Group();reinforcement.userData.dynamic=true;root.add(reinforcement);for(const side of [-1,1])pole(reinforcement,'storm-brace',v(side*2.85,.1,-1.3),v(side*2.85,1.8,3.8),.05,k.darkWood);buildings.shelter=reinforcement;
 k.bake(root);
 return {root,roof,roofs,buildings,colliders,kit:k};
}

export function makeCookingArea(kit,groundHeight){
 const {mesh,box,pole,cord,bucket,table,v}=kit,root=new T.Group();root.name='cooking-and-firewood-area';root.position.set(4,groundHeight(4,5),5);
 for(let i=0;i<12;i++){const a=i/12*Math.PI*2;const rock=mesh(root,'fire-ring-stone',new T.IcosahedronGeometry(.2+(i%3)*.015,2),kit.stone,Math.sin(a)*.72,.12,Math.cos(a)*.72);rock.scale.y=.65;}
 for(let i=0;i<5;i++){const log=pole(root,'charred-firewood',v(-.4,.12,0),v(.4,.12,0),.07,kit.darkWood);log.rotation.y=i*Math.PI/3;}
 for(const x of [-.75,.75])pole(root,'cooking-tripod',v(x,0,-.45),v(0,1.25,-.25),.035);cord(root,v(0,1.2,-.25),v(0,.65,-.25),.008);mesh(root,'salvaged-cooking-pot',new T.CylinderGeometry(.22,.18,.25,18),kit.metal,0,.57,-.25);const rim=mesh(root,'pot-rim',new T.TorusGeometry(.22,.012,5,20),kit.metal,0,.7,-.25);rim.rotation.x=Math.PI/2;
 const bench=table(root,2,0,0,{width:1.6,height:.75});box(bench,'wooden-cutting-board',.55,.025,.36,-.23,.8,0,kit.darkWood);bucket(bench,.5,.78,.05,.6);box(bench,'wrapped-rations',.3,.12,.2,-.45,.88,.12,kit.cloth);
 for(let i=0;i<7;i++)pole(root,'stacked-drying-firewood',v(1.7,.1+(i%2)*.12,1+i*.04),v(2.5,.1+(i%2)*.12,1+i*.04),.06,kit.darkWood);
 const flame=mesh(root,'small-living-flame',new T.SphereGeometry(.18,10,10),new T.MeshBasicMaterial({color:'#eeb578',transparent:true,opacity:.65}),0,.3,0);flame.scale.set(.7,1.8,.7);flame.userData.dynamic=true;const light=new T.PointLight('#f6bc80',1.2,8);light.position.y=.65;root.add(light);
 const smoke=mesh(root,'thin-camp-smoke',new T.SphereGeometry(.12,8,8),new T.MeshBasicMaterial({color:'#c8c5b6',transparent:true,opacity:.07,depthWrite:false}),.03,1.6,0);smoke.userData.dynamic=true;smoke.scale.set(1,4,1);
 kit.bake(root);return {root,update(time){flame.scale.y=1.6+Math.sin(time*5)*.2;light.intensity=.9+Math.sin(time*6)*.15;smoke.position.x=.03+Math.sin(time*.4)*.12;smoke.position.y=1.6+Math.sin(time*.25)*.15;}};
}
