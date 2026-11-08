import * as T from './vendor/three.module.js';
export function makeIslandWashStation(k,groundHeight){
 const root=new T.Group();root.name='island-map-wash-station';root.position.set(-8,groundHeight(-8,5),5);const {v,pole,mesh,box}=k;
 const floor=mesh(root,'walkable-stone-drainage',new T.CylinderGeometry(1.45,1.5,.06,24),k.stone,0,.015,0);floor.scale.z=.9;
 for(let i=0;i<25;i++){const x=-1.3+i*.108,h=1.9+(i%4)*.035;pole(root,'washing-back-screen',v(x,0,-1.25),v(x,h,-1.25),.043);}
 for(let i=0;i<24;i++){const z=-1.25+i*.108,h=1.88+(i%3)*.04;pole(root,'washing-side-screen',v(-1.4,0,z),v(-1.4,h,z),.043);}
 for(const y of [.4,1.4]){k.cord(root,v(-1.4,y,-1.28),v(1.35,y,-1.28));k.cord(root,v(-1.43,y,-1.28),v(-1.43,y,1.3));}
 for(const x of [-.65,.65])pole(root,'gravity-water-post',v(x,0,-1.1),v(x,2.7,-1.1),.065);
 box(root,'water-frame-shelf',1.65,.1,.55,0,2.65,-1.1);mesh(root,'overhead-water-reservoir',new T.CylinderGeometry(.3,.27,.5,20),k.metal,0,2.95,-1.1);
 const hose=new T.CatmullRomCurve3([v(0,2.7,-1.1),v(0,2.45,-.6),v(0,2.3,0)]);mesh(root,'gravity-fed-hose',new T.TubeGeometry(hose,16,.018,6),k.metal);mesh(root,'wash-station-shower-head',new T.CylinderGeometry(.1,.1,.03,12),k.metal,0,2.3,0);
 const curtain=mesh(root,'wash-station-side-privacy-cloth',new T.PlaneGeometry(1.9,1.8,8,8),k.cloth,1.38,1.1,-.25);curtain.rotation.y=Math.PI/2;k.collision.add(curtain,{kind:'box',hx:.95,hz:.025},'浴區側簾');
 k.bucket(root,-1.9,0,.5);const stool=k.table(root,2.15,0,-.5,{width:.8,depth:.5,height:.65});box(stool,'folded-washing-towel',.45,.07,.3,0,.72,0,k.cloth);
 for(const x of [1.7,2.9])pole(root,'wash-drying-post',v(x,0,1),v(x,1.55,1),.04);k.cord(root,v(1.7,1.5,1),v(2.9,1.5,1));mesh(root,'wash-drying-towel',new T.PlaneGeometry(.55,.7),k.blueCloth,2.2,1.12,1);
 k.bake(root);return root;
}
