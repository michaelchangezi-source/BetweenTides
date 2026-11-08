import {makeIslandWashStation} from './island-wash-station.js';
import * as T from './vendor/three.module.js';
import {LOCATIONS} from './island-story.js';
import {createIslandNature} from './island-nature.js';
import {makeLivedCamp,makeCookingArea} from './coastal-props.js';
import {seaMaterial} from './nature-shaders.js';
import {springWaterLevel} from './island-terrain.js';

export function makeWorld(scene,assets){
 const nature=createIslandNature(assets,{clearings:Object.values(LOCATIONS).map(l=>({...l,r:3.1}))}),root=nature.root;scene.add(root);
 const camp=makeLivedCamp(assets,nature.groundHeight);root.add(camp.root);const k=camp.kit,{mesh,box,pole,cord,crate,bucket,table,v}=k;
 const buildings={...camp.buildings},markers={},colliders=[...nature.colliders,...camp.colliders],h=nature.groundHeight;
 root.add(makeIslandWashStation(k,h));const cooking=makeCookingArea(k,h);root.add(cooking.root);k.collision.add(cooking.root,{r:.97},'營火與炊架');
 function group(name,x,z){const g=new T.Group();g.name=name;g.position.set(x,h(x,z),z);root.add(g);return g;}
 function boulder(p,x,y,z,sx,sy,sz,yaw=0){const r=assets.rocks[0],o=mesh(p,'weathered-island-rock',r.geometry,r.material,x,y,z);o.scale.set(sx/r.width,sy/r.height,sz/r.width);o.rotation.y=yaw;if(y<2)k.collision.add(o,{kind:'box',hx:r.width/2,hz:r.width/2},'岩石');return o;}
 const wreck=group('torn-aircraft-and-salvage',-17,12);wreck.rotation.y=-.6;k.collision.add(wreck,{kind:'box',hx:1.25,hz:3.4},'失事機艙');
 const aluminium=assets.register(new T.MeshStandardMaterial({color:'#b9c4bc',roughness:.68,metalness:.5,side:T.DoubleSide}));
 const shell=mesh(wreck,'torn-fuselage-shell',new T.CylinderGeometry(1.05,1.15,6.3,24,1,true,0,Math.PI*1.47),aluminium,0,1.05,0);shell.rotation.x=Math.PI/2;shell.rotation.z=.2;
 for(let i=0;i<8;i++){const rib=mesh(wreck,'exposed-cabin-rib',new T.TorusGeometry(1.03,.025,6,28,Math.PI*1.5),k.metal,0,1.05,-2.9+i*.82);rib.rotation.z=-.2;}
 box(wreck,'cabin-floor',1.7,.08,5.7,0,.65,0,k.darkWood);
 for(let i=0;i<4;i++)for(const x of [-.56,.56]){box(wreck,'abandoned-seat-cushion',.49,.15,.5,x,.9,-2+i*1.1,k.blueCloth);const back=box(wreck,'aircraft-seat-back',.5,.65,.13,x,1.22,-1.76+i*1.1,k.blueCloth);back.rotation.x=-.16;}
 for(let i=0;i<6;i++){const window=mesh(wreck,'oval-cabin-window',new T.CircleGeometry(.16,16),k.metal,-1.02,1.39,-2.3+i*.8);window.rotation.y=-Math.PI/2;window.scale.y=1.3;}
 const wing=box(wreck,'buckled-aircraft-wing',7,.075,1.7,2.4,.3,1.8,aluminium);wing.rotation.set(.06,.12,-.11);k.collision.add(wing,{kind:'box',hx:3.5,hz:.85},'殘翼');
 for(let i=0;i<7;i++)box(wreck,'wing-panel-seam',.015,.012,1.6,-.5+i*.9,.4,1.8,k.metal);
 const tail=box(wreck,'broken-tail-fin',.1,2,1.5,-.3,1.35,-4.15,aluminium);tail.rotation.x=-.22;tail.rotation.z=.25;k.collision.add(tail,{kind:'box',hx:.2,hz:.8},'飛機尾翼');
 crate(wreck,-2.1,0,1.7,{open:true});box(wreck,'abandoned-suitcase',.65,.3,.48,-1.8,.15,-2.4,k.blueCloth);bucket(wreck,1.7,0,-2.9,.8);k.bake(wreck);
 const spring=group('freshwater-spring-basin',13,-15),water=new T.Mesh(new T.CircleGeometry(2.1,48),seaMaterial(assets,{pond:true}));water.geometry.rotateX(-Math.PI/2);water.position.set(13,springWaterLevel(),-15);water.name='spring-water-surface';root.add(water);
 for(let i=1;i<11;i++){const a=i/11*Math.PI*2;boulder(spring,Math.sin(a)*2.6,-.1,Math.cos(a)*2.6,.7,.45,.8,a);}
 bucket(spring,2.7,0,.2);pole(spring,'spring-dipping-platform',v(1.5,.02,-.5),v(2.7,.02,-.5),.09);k.bake(spring);
 const garden=group('cultivated-raised-beds',7,-2);buildings.garden=garden;
 for(const x of [-.9,.9]){const bed=new T.Group();bed.position.x=x;garden.add(bed);k.collision.add(bed,{kind:'box',hx:.85,hz:1.5},'種植床');box(garden,'mulched-growing-bed',1.5,.12,2.8,x,.06,0,assets.pbr('forest_floor','#9a8f74',2));for(const xx of [x-.8,x+.8])box(garden,'raised-bed-timber',.09,.28,3,xx,.14,0);for(const z of [-1.45,1.45])box(garden,'raised-bed-end',1.7,.28,.09,x,.14,z);
  for(let j=0;j<3;j++)for(let i=0;i<4;i++){const px=x-.48+j*.47,pz=-1+i*.65;pole(garden,'vegetable-stem',v(px,.1,pz),v(px,.45,pz),.012);for(let l=0;l<4;l++){const leaf=mesh(garden,'young-vegetable-leaf',new T.SphereGeometry(.11,7,5),assets.palmLeaf,px+Math.sin(l*1.57)*.09,.28+(l%2)*.07,pz+Math.cos(l*1.57)*.09);leaf.scale.set(1,.17,1.8);leaf.rotation.z=.3;}}
 }
 for(const x of [-1.9,1.9])pole(garden,'garden-trellis-post',v(x,0,-1.6),v(x,1.3,-1.6),.035);for(const y of [.5,.9,1.2])cord(garden,v(-1.9,y,-1.6),v(1.9,y,-1.6),.008);bucket(garden,2.3,0,.6);crate(garden,-2.4,0,.6,{scale:.65,open:true});k.bake(garden);
 const cave=group('natural-shelter-rock-arch',-24,-23);for(const [x,z,sx,sy,sz]of [[-2,0,3.2,4.2,4],[2.2,.1,3.5,4,4],[0,-1.4,6,3.3,3.6]])boulder(cave,x,-.5,z,sx,sy,sz,x*.4);
 boulder(cave,0,2.5,1,5.8,1.7,3.8,.3);box(cave,'cave-dry-bedding',1.1,.06,1.8,0,.03,.5,k.cloth);crate(cave,-1.3,0,1.9,{scale:.6});k.bake(cave);
 const collector=group('rainwater-catchment',-5,-2.9);buildings.collector=collector;
 for(const x of [-1,1])for(const z of [-.8,.8])pole(collector,'catchment-post',v(x,0,z),v(x,1.6-x*.2,z),.045);
 const catchment=k.sail(collector,'rain-catching-sail',2.4,2,0,1.7,0);catchment.rotation.z=-.16;
 pole(collector,'split-bamboo-gutter',v(.95,1.2,-1),v(.95,1.1,1.2),.06);bucket(collector,.95,0,1.3,1.9);bucket(collector,-.8,0,1.1,1.2);k.bake(collector);
 const ridge=group('ridge-signal-station',6,-28);for(let i=0;i<5;i++)boulder(ridge,-2+i,0,-2,.9,.5,1,i);pole(ridge,'lashed-signal-mast',v(0,0,0),v(0,4.6,0),.09);for(const a of [0,2.1,4.2])cord(ridge,v(0,3.8,0),v(Math.sin(a)*2.4,.03,Math.cos(a)*2.4));
 const flag=mesh(ridge,'salvaged-distress-flag',new T.PlaneGeometry(1.6,.85,8,6),k.cloth,.8,4,0);buildings.signal=flag;
 const lookout=group('sunset-driftwood-seat',26,-17);table(lookout,0,0,0,{width:1.8,depth:.45,height:.45});k.bake(lookout);
 const bench=group('camp-driftwood-bench',4,8);table(bench,0,0,0,{width:2,depth:.5,height:.5});k.bake(bench);buildings.bench=bench;
 buildings.lantern=k.lantern(root,-1,1.4,1);
 for(const [id,l]of Object.entries(LOCATIONS)){const marker=mesh(root,'location-'+id,new T.TorusGeometry(.65,.02,5,36),new T.MeshBasicMaterial({color:'#ebd493',transparent:true,opacity:.48,depthTest:false}),l.x,h(l.x,l.z)+.07,l.z);marker.rotation.x=-Math.PI/2;marker.castShadow=false;markers[id]=marker;}
 for(let i=0;i<10;i++){const x=2+i*.25,z=2.3+i*.3;const board=box(root,'worn-camp-footboard',.68,.035,.18,x,h(x,z)+.022,z);board.rotation.y=-.5;}
 for(const [x,z,a]of [[-8,15,.5],[15,22,1.2],[-26,9,-.5]])pole(root,'washed-up-driftwood',v(x,h(x,z)+.13,z),v(x+Math.cos(a)*3.2,h(x,z)+.18,z+Math.sin(a)*3.2),.13,k.darkWood);
 k.collision.freeze(root);colliders.push(...k.collision.colliders);
 return {root,colliders,markers,buildings,nature,groundMesh:nature.ground,groundHeight:h,update(time,state,player){cooking.update(time);for(const [id,b]of Object.entries(buildings))b.visible=state.builds.includes(id)||(id==='shelter'&&state.chapter>0);for(const [id,m]of Object.entries(markers)){m.material.color.set(state.mode==='story'&&!state.completed&&id===state.target?'#fff1ad':'#d3dfcd');m.scale.setScalar(id===state.target?1+Math.sin(time*2)*.07:.75);}const cut=player&&Math.abs(player.position.x)<3.3&&player.position.z>-1.6&&player.position.z<4.5;for(const roof of camp.roofs){roof.material.transparent=!!cut;roof.material.opacity=cut?.16:1;roof.material.depthWrite=!cut;}flag.rotation.y=Math.sin(time*.7)*.12;}};
}
