import * as T from './vendor/three.module.js';

export function makeIslandRetreat(scene){
 const root=new T.Group();root.name='island-private-retreat';root.visible=false;scene.add(root);
 const environment=new T.Group();environment.name='retreat-beach-environment';root.add(environment);
 const loader=new T.TextureLoader();
 const woodMap=loader.load('./assets/surfaces/wood-diffuse.jpg');woodMap.colorSpace=T.SRGBColorSpace;woodMap.wrapS=woodMap.wrapT=T.RepeatWrapping;woodMap.repeat.set(1,3);
 const woodNormal=loader.load('./assets/surfaces/wood-normal.jpg');woodNormal.wrapS=woodNormal.wrapT=T.RepeatWrapping;woodNormal.repeat.set(1,3);
 const wood=new T.MeshStandardMaterial({color:'#96836b',map:woodMap,normalMap:woodNormal,normalScale:new T.Vector2(.35,.35),roughness:.94});
 const bamboo=new T.MeshStandardMaterial({color:'#8a8660',roughness:.9});
 const rope=new T.MeshStandardMaterial({color:'#8f7852',roughness:1});
 const stone=new T.MeshStandardMaterial({color:'#78847d',roughness:.95});
 const fabricCanvas=document.createElement('canvas');fabricCanvas.width=fabricCanvas.height=128;const ctx=fabricCanvas.getContext('2d');ctx.fillStyle='#bbb18e';ctx.fillRect(0,0,128,128);for(let i=0;i<128;i+=2){ctx.strokeStyle=i%4?'#c0b696':'#9b9275';ctx.lineWidth=.5;ctx.beginPath();ctx.moveTo(i,0);ctx.lineTo(i,128);ctx.moveTo(0,i);ctx.lineTo(128,i);ctx.stroke();}const weave=new T.CanvasTexture(fabricCanvas);weave.colorSpace=T.SRGBColorSpace;weave.wrapS=weave.wrapT=T.RepeatWrapping;weave.repeat.set(5,5);
 const cloth=new T.MeshStandardMaterial({map:weave,color:'#b7b294',roughness:1,side:T.DoubleSide});
 const mesh=(name,geometry,material,x,y,z,parent=environment)=>{const o=new T.Mesh(geometry,material);o.name=name;o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);if(parent===environment)o.raycast=()=>{};return o;};
 const box=(name,w,h,d,x,y,z,parent=environment,material=wood)=>mesh(name,new T.BoxGeometry(w,h,d),material,x,y,z,parent);
 const pole=(name,a,b,r=.07,material=wood,parent=environment)=>{const v=new T.Vector3().subVectors(b,a),o=mesh(name,new T.CylinderGeometry(r*.85,r,v.length(),10),material,0,0,0,parent);o.position.copy(a).add(b).multiplyScalar(.5);o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());return o;};
 const V=(x,y,z)=>new T.Vector3(x,y,z);
 const sea=mesh('retreat-open-ocean',new T.PlaneGeometry(1200,1200),new T.MeshStandardMaterial({color:'#528e90',roughness:.35,metalness:.2}),0,-.23,0);sea.rotation.x=-Math.PI/2;sea.castShadow=false;
 const grainCanvas=document.createElement('canvas');grainCanvas.width=grainCanvas.height=128;const grainCtx=grainCanvas.getContext('2d'),grainData=grainCtx.createImageData(128,128);let seed=91;for(let i=0;i<grainData.data.length;i+=4){seed=(seed*1664525+1013904223)>>>0;const n=210+seed%35;grainData.data.set([n,n-8,n-25,255],i);}grainCtx.putImageData(grainData,0,0);const grain=new T.CanvasTexture(grainCanvas);grain.wrapS=grain.wrapT=T.RepeatWrapping;grain.repeat.set(30,30);grain.colorSpace=T.SRGBColorSpace;const sand=mesh('retreat-sandbank',new T.CircleGeometry(24,96),new T.MeshStandardMaterial({color:'#e5d3ab',map:grain,bumpMap:grain,bumpScale:.018,roughness:1}),0,-.035,0);sand.rotation.x=-Math.PI/2;
 for(let i=0;i<15;i++){const a=i*.42;const o=mesh('shore-stone-'+i,new T.DodecahedronGeometry(.45+(i%4)*.18),stone,Math.sin(a)*15,.15,Math.cos(a)*16);o.scale.set(1,.45,.75);o.rotation.y=a;}
 const leaves=new T.MeshStandardMaterial({color:'#405e42',roughness:1,side:T.DoubleSide});
 const frond=new T.BufferGeometry(),vertices=[],indices=[];for(let j=0;j<=10;j++){const t=j/10,w=.035+Math.sin(Math.PI*t)*.38;vertices.push(-w,Math.sin(Math.PI*t)*.55-t*.8,t*3.3,w,Math.sin(Math.PI*t)*.55-t*.8,t*3.3);if(j<10){const n=j*2;indices.push(n,n+2,n+1,n+1,n+2,n+3);}}frond.setAttribute('position',new T.Float32BufferAttribute(vertices,3));frond.setIndex(indices);frond.computeVertexNormals();
 for(const [i,x,z,h]of [[0,-7,4,5.8],[1,7,8,6.3],[2,-9,-7,5.4],[3,9,-4,6.6],[4,-3,12,6]]){pole('retreat-palm-trunk-'+i,V(x,0,z),V(x+.55,h,z),.17,wood);for(let j=0;j<8;j++){const leaf=mesh('retreat-palm-frond',frond,leaves,x+.55,h,z);leaf.rotation.y=j*Math.PI/4+i*.4;}}
 for(let i=0;i<20;i++){const a=i*.8,r=9+i%5;const grass=mesh('coastal-grass',new T.PlaneGeometry(.3,.6),leaves,Math.cos(a)*r,.25,Math.sin(a)*r);grass.rotation.y=a;}
 for(let i=0;i<6;i++){const a=i*.5;const foam=mesh('retreat-shore-foam',new T.TorusGeometry(24.3+i*.15,.025,3,100),new T.MeshBasicMaterial({color:'#d3e3d8',transparent:true,opacity:.24}),0,-.17,0);foam.rotation.x=-Math.PI/2;}
 // Resting space: recovered seat padding on a low driftwood frame, under sailcloth.
 const bed=new T.Group();bed.name='couple-bed';root.add(bed);
 for(let i=0;i<11;i++)box('driftwood-bed-slat',2.5,.12,.16,1.7,.35,2.8+i*.22,bed);
 for(const x of [.65,2.75])for(const z of [2.9,4.9])box('driftwood-bed-leg',.15,.35,.15,x,.17,z,bed);
 box('mattress',2.4,.16,2.2,1.7,.53,3.9,bed,cloth);box('headboard',2.4,.45,.10,1.7,.65,5.05,bed);
 const shelter=new T.Group();shelter.name='salvaged-sail-shelter';root.add(shelter);
 for(const x of [-.1,3.5])for(const z of [2.35,5.6])pole('shelter-driftwood-post',V(x,0,z),V(x,x<1?2.7:2.4,z),.07,wood,shelter);
 const roof=mesh('patched-sailcloth-roof',new T.PlaneGeometry(4.2,3.9,12,12),cloth.clone(),1.7,2.58,3.95,shelter);roof.userData.hideDuringCoupleActivity=true;roof.rotation.set(-Math.PI/2,0,-.08);const positions=roof.geometry.attributes.position;for(let i=0;i<positions.count;i++)positions.setZ(i,.08*Math.sin(positions.getX(i)*2.5)+.035*Math.cos(positions.getY(i)*4));roof.geometry.computeVertexNormals();
 for(const x of [-.1,3.5])pole('shelter-tension-rope',V(x,2.5,2.35),V(x+(x<1?-1:1),0,1.5),.012,rope,shelter);
 const lantern=new T.Group();lantern.name='island-lantern';lantern.position.set(3.3,.75,5.35);root.add(lantern);mesh('lantern-recovered-glass',new T.CylinderGeometry(.11,.13,.3,12),new T.MeshStandardMaterial({color:'#ffe0a2',emissive:'#ffba65',emissiveIntensity:.7,transparent:true,opacity:.8}),0,.15,0,lantern);mesh('lantern-metal-cap',new T.CylinderGeometry(.14,.14,.04,12),stone,0,.32,0,lantern);const lamp=new T.PointLight('#ffc781',2.8,12,2);lamp.name='island-lantern-light';lamp.position.y=.23;lantern.add(lamp);
 box('salvaged-supply-crate',.7,.45,.6,4,.23,4.7);mesh('water-bottle',new T.CylinderGeometry(.09,.09,.35,10),new T.MeshStandardMaterial({color:'#819e98',roughness:.4}),4,.65,4.7);
 // Washing space: bamboo screens, gravity-fed water, smooth drainage stones.
 const room=new T.Group();room.name='private-shower-enclosure';root.add(room);
 const drainage=mesh('shower-floor',new T.CylinderGeometry(1.5,1.45,.08,11),stone,-1.65,-.035,-1.7,room);drainage.scale.z=.85;
 for(let i=0;i<17;i++){const h=1.85+(i%3)*.07;pole('bamboo-back-screen',V(-2.85+i*.15,0,-2.95),V(-2.85+i*.15,h,-2.95),.055,bamboo,room);}
 for(let i=0;i<16;i++){const h=1.8+(i%4)*.05;pole('bamboo-side-screen',V(-2.95,0,-2.9+i*.15),V(-2.95,h,-2.9+i*.15),.055,bamboo,room);}
 for(const y of [.5,1.45]){pole('bamboo-screen-binding',V(-2.9,y,-2.95),V(-.3,y,-2.95),.018,rope,room);pole('bamboo-screen-binding',V(-2.95,y,-2.95),V(-2.95,y,-.5),.018,rope,room);}
 const curtain=box('opaque-closed-sliding-privacy-door',.025,2,2.2,-.4,1,-1.7,room,cloth);curtain.material=cloth.clone();
 for(let i=0;i<16;i++){const o=mesh('smooth-drainage-stone',new T.DodecahedronGeometry(.15,0),stone,-2.65+(i%4)*.57,.05,-2.55+Math.floor(i/4)*.5,room);o.scale.y=.3;}
 pole('shower-water-frame',V(-2.5,0,-2.6),V(-2.5,2.65,-2.6),.08,wood,room);pole('shower-water-frame',V(-1,0,-2.6),V(-1,2.65,-2.6),.08,wood,room);box('shower-water-shelf',1.8,.12,.65,-1.75,2.5,-2.6,room);
 mesh('recovered-gravity-water-bucket',new T.CylinderGeometry(.34,.28,.55,20),new T.MeshStandardMaterial({color:'#6f8a81',roughness:.65,metalness:.12}),-1.75,2.83,-2.6,room);
 const hose=new T.CatmullRomCurve3([V(-1.75,2.55,-2.6),V(-1.5,2.3,-2.4),V(-1.65,2.23,-1.7)]);mesh('recovered-shower-hose',new T.TubeGeometry(hose,16,.022,6,false),new T.MeshStandardMaterial({color:'#414e45',roughness:.7}),0,0,0,room);mesh('gravity-shower-head',new T.CylinderGeometry(.09,.09,.035,14),stone,-1.65,2.2,-1.7,room);
 root.userData.environment='荒島海邊 · 竹枝沖洗區／帆布休息棚';
 return root;
}



