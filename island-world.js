import * as T from './vendor/three.module.js';
import {LOCATIONS} from './island-story.js';
export function makeWorld(scene){
 const root=new T.Group();scene.add(root);const colliders=[],markers={},buildings={};
 const mat=(color)=>new T.MeshStandardMaterial({color,roughness:.92});
 const sand=mat('#d9c698'),leaf=mat('#365e4c'),wood=mat('#73533a'),rock=mat('#737f78'),canvas=mat('#a59b79');leaf.side=T.DoubleSide;
 const grain=document.createElement('canvas');grain.width=grain.height=128;const gc=grain.getContext('2d'),pixels=gc.createImageData(128,128);let noiseSeed=71;for(let i=0;i<pixels.data.length;i+=4){noiseSeed=(noiseSeed*1664525+1013904223)>>>0;const shade=214+(noiseSeed%28);pixels.data.set([shade,shade-5,shade-18,255],i);}gc.putImageData(pixels,0,0);const sandTex=new T.CanvasTexture(grain);sandTex.wrapS=sandTex.wrapT=T.RepeatWrapping;sandTex.repeat.set(50,50);sandTex.colorSpace=T.SRGBColorSpace;sand.map=sandTex;
 const frondGeometry=new T.BufferGeometry(),frondVertices=[],frondIndices=[];for(let j=0;j<=9;j++){const t=j/9,w=.04+Math.sin(t*Math.PI)*.4,y=Math.sin(t*Math.PI)*.5-t*.75,z=t*3;frondVertices.push(-w,y,z,w,y,z);if(j<9){const k=j*2;frondIndices.push(k,k+2,k+1,k+1,k+2,k+3);}}frondGeometry.setAttribute('position',new T.Float32BufferAttribute(frondVertices,3));frondGeometry.setIndex(frondIndices);frondGeometry.computeVertexNormals();
 function mesh(g,m,x,y,z,parent=root){const o=new T.Mesh(g,m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;}
 function box(w,h,d,m,x,y,z,parent=root){return mesh(new T.BoxGeometry(w,h,d),m,x,y,z,parent);}
 function pole(a,b,r=.08,m=wood,parent=root){const v=b.clone().sub(a),o=mesh(new T.CylinderGeometry(r,r*1.1,v.length(),7),m,0,0,0,parent);o.position.copy(a).add(b).multiplyScalar(.5);o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());return o;}
 const ocean=mesh(new T.PlaneGeometry(1600,1600,1,1),new T.MeshStandardMaterial({color:'#4d9396',roughness:.3,metalness:.18}),0,-.2,0);ocean.rotation.x=-Math.PI/2;ocean.castShadow=false;
 const island=mesh(new T.CylinderGeometry(39,42,.5,100),sand,0,-.26,0);island.receiveShadow=true;island.scale.z=1.04;
 const inner=mesh(new T.CircleGeometry(27,80),mat('#828e5f'),-3,.005,-10);inner.rotation.x=-Math.PI/2;inner.scale.set(1,.8,1);
 // Seeded landscape, so paths and save coordinates remain stable.
 let seed=8421;const rng=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
 for(let i=0;i<45;i++){const x=(rng()-.5)*68,z=(rng()-.5)*65;if(Math.hypot(x,z)>34||Object.values(LOCATIONS).some(l=>Math.hypot(x-l.x,z-l.z)<4.4)||Math.abs(x)<3)continue;const h=3+rng()*3.5;
  const trunk=pole(new T.Vector3(x,0,z),new T.Vector3(x+.55,h,z+.2),.17);colliders.push({x,z,r:.45});
  for(let j=0;j<8;j++){const a=j*Math.PI*2/8,o=mesh(frondGeometry,leaf,x+.55,h,z+.2);o.rotation.y=a;o.rotation.x=(rng()-.5)*.15;}
 }
 for(let i=0;i<28;i++){const a=rng()*Math.PI*2,r=29+rng()*6,x=Math.sin(a)*r,z=Math.cos(a)*r;const o=mesh(new T.DodecahedronGeometry(.5+rng()*1.1,0),rock,x,.3,z);o.scale.y=.5;}
 for(let i=0;i<55;i++){const x=(rng()-.5)*55,z=(rng()-.5)*48-5;if(Math.hypot(x,z)>29||Object.values(LOCATIONS).some(l=>Math.hypot(x-l.x,z-l.z)<2.5))continue;for(let j=0;j<3;j++){const o=mesh(new T.PlaneGeometry(.13,.5+rng()*.3),leaf,x+j*.09,.28,z);o.rotation.y=rng()*6.28;o.rotation.z=(rng()-.5)*.5;}}
 // Foam ribbons and driftwood give the shore a readable edge from above.
 for(let i=0;i<46;i++){const a=i/46*Math.PI*2,r=39.6;const o=mesh(new T.PlaneGeometry(2.6,.14),new T.MeshBasicMaterial({color:'#c3dcd1',transparent:true,opacity:.45,depthWrite:false}),Math.sin(a)*r,-.17,Math.cos(a)*r*1.04);o.rotation.x=-Math.PI/2;o.rotation.z=-a;}
 const camp=new T.Group();root.add(camp);
 for(const x of [-2.4,2.4])pole(new T.Vector3(x,0,1),new T.Vector3(x,2.5,1),.07,wood,camp);
 const roof=mesh(new T.BoxGeometry(5.8,.06,4),canvas,0,2.3,1,camp);roof.rotation.z=.12;
 for(const x of [-2.7,2.7])pole(new T.Vector3(x,0,-1.4),new T.Vector3(x*.8,2.5,1),.025,wood,camp);
 for(const x of [-.8,.8])box(1.3,.12,2.1,mat('#b8aa85'),x,.07,.8,camp);
 buildings.shelter=box(5,.5,.1,wood,0,.6,-.9,camp);
 const fire=new T.Group();fire.position.set(4,0,5);root.add(fire);for(let i=0;i<9;i++){const a=i/9*Math.PI*2;mesh(new T.DodecahedronGeometry(.17),rock,Math.sin(a)*.65,.12,Math.cos(a)*.65,fire);}for(let i=0;i<3;i++){const o=box(.12,.12,1,wood,0,.14,0,fire);o.rotation.y=i*2;}
 const flame=mesh(new T.ConeGeometry(.22,.7,7),new T.MeshBasicMaterial({color:'#ffb96a',transparent:true,opacity:.9}),0,.48,0,fire);const firelight=new T.PointLight('#ffc285',3,12);firelight.position.y=1;fire.add(firelight);
 // Aircraft fragments tell the opening story without importing a new asset pack.
 const wreck=new T.Group();wreck.position.set(-17,0,12);wreck.rotation.y=-.6;root.add(wreck);const fuselage=mesh(new T.CylinderGeometry(1,1.1,6,18,1,true),mat('#d0d6cb'),0,1,0,wreck);fuselage.rotation.x=Math.PI/2;
 for(let i=0;i<6;i++)box(.28,.3,.03,mat('#41545a'),.75,1.3,-2.2+i*.8,wreck);
 const wing=box(7,.12,1.4,mat('#b8c2bd'),1,.4,1,wreck);wing.rotation.z=.12;box(.8,.5,.5,mat('#b76d4e'),-2,.25,3,wreck);
 const spring=mesh(new T.CircleGeometry(2.4,32),mat('#5f9b99'),13,.02,-15);spring.rotation.x=-Math.PI/2;for(let i=0;i<7;i++){const a=i*1.05;mesh(new T.DodecahedronGeometry(.65),rock,13+Math.sin(a)*2.3,.35,-15+Math.cos(a)*2.3);}
 const pool=mesh(new T.CircleGeometry(3.2,40),mat('#78b8ad'),21,.01,10);pool.rotation.x=-Math.PI/2;
 const cave=mesh(new T.SphereGeometry(3.8,12,8),rock,-24,1.2,-23);cave.scale.set(1,1,1.2);const mouth=mesh(new T.CircleGeometry(1.7,20),mat('#263b36'),-24,1.2,-18.9);mouth.rotation.y=0;
 const garden=box(3.2,.04,2.8,mat('#695139'),7,.03,-2);for(let j=0;j<3;j++)for(let k=0;k<4;k++){const plant=mesh(new T.ConeGeometry(.12,.4,4),leaf,6+j*.8,.2,-3+k*.65);}
 buildings.garden=box(3.5,.3,.1,wood,7,.3,-3.5);
 const ridge=mesh(new T.ConeGeometry(3.2,2,8),rock,6,.8,-31);ridge.scale.z=.6;
 const signal=new T.Group();signal.position.set(6,0,-28);root.add(signal);pole(new T.Vector3(0,0,0),new T.Vector3(0,3.8,0),.1,wood,signal);const flag=box(1,.6,.025,mat('#dbc994'),.5,3.5,0,signal);buildings.signal=flag;
 const collector=new T.Group();collector.position.set(-4,0,1);root.add(collector);mesh(new T.CylinderGeometry(.6,.45,.7,12),mat('#748d89'),0,.35,0,collector);const sheet=box(2.4,.04,1.8,canvas,0,1.4,0,collector);sheet.rotation.z=.2;buildings.collector=collector;
 const bench=new T.Group();bench.position.set(4,0,8);root.add(bench);box(2,.15,.55,wood,0,.55,0,bench);for(const x of [-.75,.75])box(.1,.55,.45,wood,x,.25,0,bench);buildings.bench=bench;
 buildings.lantern=mesh(new T.SphereGeometry(.15,10,8),new T.MeshBasicMaterial({color:'#f9cc82'}),-1,1.6,1);
 for(const [id,l] of Object.entries(LOCATIONS)){const marker=mesh(new T.TorusGeometry(.65,.025,5,36),new T.MeshBasicMaterial({color:'#ebd493',transparent:true,opacity:.65,depthTest:false}),l.x,.07,l.z);marker.rotation.x=-Math.PI/2;markers[id]=marker;}
 return {root,colliders,markers,buildings,update(time,state){flame.scale.y=.8+Math.sin(time*8)*.13;firelight.intensity=3+Math.sin(time*9)*.3;for(const [id,b]of Object.entries(buildings))b.visible=state.builds.includes(id)||(id==='shelter'&&state.chapter>0);for(const [id,m]of Object.entries(markers)){m.material.color.set(state.mode==='story'&&!state.completed&&id===state.target?'#fff1ad':'#d3dfcd');m.scale.setScalar(id===state.target?1+Math.sin(time*2)*.07:.75);}ocean.position.y=-.21+Math.sin(time*.35)*.035;}};
}
export function makePrivateRoot(scene){const root=new T.Group();root.visible=false;scene.add(root);const wood=new T.MeshStandardMaterial({color:'#76573e',roughness:1}),cloth=new T.MeshStandardMaterial({color:'#b5ad8c',roughness:1});
 const box=(name,w,h,d,x,y,z,parent=root,mat=wood)=>{const o=new T.Mesh(new T.BoxGeometry(w,h,d),mat);o.name=name;o.position.set(x,y,z);o.receiveShadow=true;parent.add(o);return o;};
 box('timber-platform',9,.1,11,0,-.08,1);const bed=new T.Group();bed.name='couple-bed';root.add(bed);box('bed-frame',2.4,.4,2.4,1.7,.2,3.9,bed);box('mattress',2.4,.16,2.2,1.7,.53,3.9,bed,cloth);box('headboard',2.4,.6,.12,1.7,.6,5.05,bed);
 const room=new T.Group();room.name='private-shower-enclosure';root.add(room);box('shower-floor',2.5,.08,2.3,-1.65,-.03,-1.7,room);const screen=box('bamboo-privacy-screen',.08,2.3,2.5,-2.9,1.15,-1.7,room);screen.userData.hideDuringCoupleActivity=true;box('opaque-closed-sliding-privacy-door',.08,2.3,2.2,-.4,1.15,-1.7,room);const barrel=box('gravity-water-tank',.7,.5,.6,-1.7,2.45,-1.7,room);barrel.userData.hideDuringCoupleActivity=true;
 return root;}
