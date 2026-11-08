import * as THREE from './vendor/three.module.js';
import {disposeSkinningResources} from './dual-quaternion-skinning.js';
import {ROUTINES,normalizeRoutines,advanceRoutines,createRoutineRig,applyRoutinePose} from './routine-motion.js';
export function createDancePractice({camera,getRoot,getNames,getState,setState,onOpen,createActor}){
 let session=null;
 function open(selected='Michael'){
  if(session)return;
  const names=getNames(),root=getRoot();if(!root||!names.length)return;
  const actors=names.map(createActor);if(actors.some(a=>!a))return;
  onOpen?.();
  const stage=new THREE.Group();stage.name='family-dance-practice';stage.position.set(2000,0,2000);root.add(stage);
  const owned=[];function mesh(geometry,color,x,y,z){const material=new THREE.MeshStandardMaterial({color,roughness:.65});const m=new THREE.Mesh(geometry,material);m.position.set(x,y,z);stage.add(m);owned.push(m);return m;}
  const width=names.length*2.8+.5;mesh(new THREE.BoxGeometry(width,.12,3.9),'#827b65',0,-.06,0);
  const ambient=new THREE.HemisphereLight('#fff2d8','#6d756f',2.5);stage.add(ambient);
  const light=new THREE.PointLight('#ffe1b9',45,15);light.position.set(0,4,2);stage.add(light);
  const rigs=[],poles=[];
  actors.forEach((actor,i)=>{actor.position.set((i-(names.length-1)/2)*2.8,0,0);stage.add(actor);rigs.push(createRoutineRig(actor));const pole=mesh(new THREE.CylinderGeometry(.025,.025,2.5,20),'#b4bdc0',actor.position.x+.46,1.25,.12);poles.push(pole);mesh(new THREE.CylinderGeometry(.12,.12,.025,20),'#696f70',pole.position.x,.0125,.12);});
  stage.updateMatrixWorld(true);
  const overlay=document.createElement('section');overlay.id='dance-practice';overlay.style.cssText='position:fixed;inset:0;z-index:180;pointer-events:auto';
  const orbit=document.createElement('article');orbit.style.cssText='position:absolute;inset:0;background:transparent;touch-action:none';overlay.append(orbit);
  const panel=document.createElement('section');panel.style.cssText='position:absolute;right:12px;top:12px;width:300px;max-height:90vh;overflow:auto;max-width:calc(100vw - 24px);padding:16px;background:#17343cf5;color:#eee8d6;border:1px solid #b6ac84;border-radius:12px;font:14px sans-serif';overlay.append(panel);
  const title=document.createElement('h2');title.textContent='舞蹈及步法練習';title.style.fontSize='18px';panel.append(title);
  const hint=document.createElement('p');hint.textContent='拖動畫面轉鏡，滾輪縮放。每人可分開選擇動作、速度及暫停。';panel.append(hint);
  const actorSelect=document.createElement('select');actorSelect.setAttribute('aria-label','練習角色');for(const name of names)actorSelect.add(new Option(name,name));actorSelect.value=names.includes(selected)?selected:names[0];panel.append(actorSelect);
  const kind=document.createElement('select');kind.setAttribute('aria-label','自主動作');for(const [value,label]of ROUTINES)kind.add(new Option(label,value));panel.append(kind);
  const rateLabel=document.createElement('label');rateLabel.textContent='速度 ';const speed=document.createElement('input');speed.type='range';speed.min='.5';speed.max='2';speed.step='.05';speed.setAttribute('aria-label','自主動作速度');rateLabel.append(speed);panel.append(rateLabel);
  const status=document.createElement('p');status.setAttribute('role','status');panel.append(status);
  const routines=normalizeRoutines(getState(),names),savedCamera={p:camera.position.clone(),q:camera.quaternion.clone(),view:camera.view?.enabled?{...camera.view}:null};
  session={stage,actors,rigs,poles,owned,overlay,routines,savedCamera,selected:actorSelect.value,yaw:0,pitch:.20,distance:Math.max(5,names.length*2.7),focus:stage.localToWorld(new THREE.Vector3(0,.95,0)),lastStatus:'',drag:null};
  function sync(){const r=routines[actorSelect.value];kind.value=r.kind;speed.value=String(r.speed);session.selected=actorSelect.value;setState(structuredClone(routines));}
  function button(label,fn){const b=document.createElement('button');b.type='button';b.textContent=label;b.style.cssText='margin:4px;padding:8px';b.onclick=()=>{fn();sync();update(0);};panel.append(b);return b;}
  actorSelect.onchange=sync;kind.onchange=()=>{routines[actorSelect.value].kind=kind.value;routines[actorSelect.value].time=0;sync();update(0);};speed.oninput=()=>{routines[actorSelect.value].speed=Number(speed.value);sync();};
  button('開始',()=>{routines[actorSelect.value].playing=true;});button('暫停',()=>{routines[actorSelect.value].playing=false;});button('停止並重設',()=>{Object.assign(routines[actorSelect.value],{playing:false,time:0});});
  button('全部開始',()=>{for(const r of Object.values(routines))r.playing=true;});button('全部暫停',()=>{for(const r of Object.values(routines))r.playing=false;});
  const closeButton=document.createElement('button');closeButton.type='button';closeButton.textContent='返回自由場景';closeButton.style.cssText='display:block;margin-top:12px;padding:10px';closeButton.onclick=close;panel.append(closeButton);
  orbit.onpointerdown=e=>{session.drag={id:e.pointerId,x:e.clientX,y:e.clientY};orbit.setPointerCapture(e.pointerId);};
  orbit.onpointermove=e=>{const d=session?.drag;if(!d||d.id!==e.pointerId)return;session.yaw-=(e.clientX-d.x)*.007;session.pitch=THREE.MathUtils.clamp(session.pitch+(e.clientY-d.y)*.005,-.08,1.15);d.x=e.clientX;d.y=e.clientY;update(0);};
  orbit.onpointerup=orbit.onpointercancel=()=>{if(session)session.drag=null;};orbit.onwheel=e=>{e.preventDefault();session.distance=THREE.MathUtils.clamp(session.distance*Math.exp(e.deltaY*.001),2.3,14);update(0);};
  session.keyHandler=e=>{if(e.code==='Escape'){e.preventDefault();e.stopImmediatePropagation();close();}else if(!e.target.closest('input,select')){e.preventDefault();e.stopImmediatePropagation();}};
  window.addEventListener('keydown',session.keyHandler,true);
  const style=document.createElement('style');style.textContent='body.activity-practice-active #dialog,body.activity-practice-active #bathroom-progress,body.activity-practice-active .activity-docked{visibility:hidden!important;pointer-events:none!important}';overlay.append(style);
  document.body.append(overlay);document.body.classList.add('activity-practice-active');camera.clearViewOffset();session.status=status;sync();update(0);closeButton.focus();
 }
 function update(dt){
  const s=session;if(!s)return false;advanceRoutines(s.routines,dt);
  s.rigs.forEach((rig,i)=>{const r=s.routines[rig.actor.userData.name],pole=s.poles[i];pole.visible=r.kind==='pole';const point=pole.getWorldPosition(new THREE.Vector3());applyRoutinePose(rig,r,point);});
  camera.position.copy(s.focus).add(new THREE.Vector3(Math.sin(s.yaw)*Math.cos(s.pitch),Math.sin(s.pitch),Math.cos(s.yaw)*Math.cos(s.pitch)).multiplyScalar(s.distance));camera.lookAt(s.focus);
  const lines=Object.entries(s.routines).map(([n,r])=>n+'：'+ROUTINES.find(([k])=>k===r.kind)[1]+' · '+r.speed+'× · '+(r.playing?'播放中':r.time?'已暫停':'已停止')).join('\n');
  if(lines!==s.lastStatus){s.status.textContent=lines;s.status.style.whiteSpace='pre-line';s.lastStatus=lines;}
  setState(structuredClone(s.routines));return true;
 }
 function close(){
  const s=session;if(!s)return;setState(structuredClone(s.routines));session=null;
  window.removeEventListener('keydown',s.keyHandler,true);s.overlay.remove();document.body.classList.remove('activity-practice-active');
  for(const actor of s.actors){actor.userData.mixer?.stopAllAction();const skeletons=new Set(),materials=new Set();actor.traverse(o=>{if(o.isMesh){disposeSkinningResources(o);if(!o.userData.sharedAsset||o.userData.ownedGeometry)o.geometry.dispose();for(const m of Array.isArray(o.material)?o.material:[o.material])materials.add(m);if(o.skeleton)skeletons.add(o.skeleton);}});materials.forEach(m=>m.dispose());skeletons.forEach(v=>v.dispose());}
  for(const m of s.owned){m.geometry.dispose();m.material.dispose();}s.stage.removeFromParent();camera.position.copy(s.savedCamera.p);camera.quaternion.copy(s.savedCamera.q);
  const v=s.savedCamera.view;if(v)camera.setViewOffset(v.fullWidth,v.fullHeight,v.offsetX,v.offsetY,v.width,v.height);else camera.clearViewOffset();
 }
 return {open,update,close,get active(){return !!session;}};
}
