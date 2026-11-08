import * as THREE from './vendor/three.module.js';
import {ACTIVITY_PROP_SIZE,normalizeActivityProp} from './activity-prop-state.js';
import {beginPropDrag,movePropDrag} from './prop-pointer.js';
export function makeActivityProp(){
 const root=new THREE.Group();root.name='movable-rounded-prop';
 const material=new THREE.MeshStandardMaterial({color:'#ae8065',roughness:.88});
 const radius=ACTIVITY_PROP_SIZE.shaftWidth/2,capRadius=ACTIVITY_PROP_SIZE.width/2,half=ACTIVITY_PROP_SIZE.length/2;
 const shaftTop=half-capRadius,shaftBottom=-half;
 const shaft=new THREE.Mesh(new THREE.CapsuleGeometry(radius,shaftTop-shaftBottom-2*radius,8,24),material);shaft.position.y=(shaftTop+shaftBottom)/2;
 const cap=new THREE.Mesh(new THREE.SphereGeometry(capRadius,28,20),material);cap.position.y=shaftTop;
 root.add(shaft,cap);root.userData.dimensions=ACTIVITY_PROP_SIZE;root.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});return root;
}
export function createActivityProp({camera,getActor,getState,setState,isActive}){
 let mesh=null,gizmo=null,lastSkin=null,drag=null,mouseEnabled=true;
 const controls=document.createElement('details'),title=document.createElement('summary');controls.dataset.activityLockIndependent='true';title.textContent='圓頭小棍子 · 15 × 3.5 cm';controls.append(title);
 const hint=document.createElement('p');hint.textContent='直接點住道具拖動，操作同人物一樣。Ctrl＋拖動升降；Shift＋拖動旋轉。';controls.append(hint);
 const show=document.createElement('button'),reset=document.createElement('button'),status=document.createElement('span');show.type=reset.type='button';show.textContent='顯示道具';reset.textContent='放到 Michael 身旁';status.setAttribute('role','status');const lock=document.createElement('button');lock.type='button';lock.setAttribute('aria-label','道具 鎖定位置／動作');lock.onclick=()=>{if(!isActive())return;const state=current();state.locked=!state.locked;status.textContent=state.locked?'已鎖定，可隱藏或解鎖。':'已解鎖。';handlePointerUp({preventDefault(){},stopImmediatePropagation(){}});setState(state);update();};controls.append(show,reset,lock,status);
 function current(){return normalizeActivityProp(getState());}
 function place(state){const actor=getActor();if(!actor)return false;actor.updateWorldMatrix(true,false);const p=actor.parent.worldToLocal(actor.localToWorld(new THREE.Vector3(.43,.9,.32)));state.position={x:p.x,y:p.y,z:p.z};state.rotation={x:0,y:0,z:0};state.placed=true;return true;}
 show.onclick=()=>{if(!isActive()){status.textContent='請先進入自選活動。';return;}const state=current();if(!state.placed&&!place(state))return;state.visible=!state.visible;drag=null;setState(state);update();};
 reset.onclick=()=>{if(!isActive()||current().locked)return;const state=current();if(place(state)){state.visible=true;drag=null;mouseEnabled=true;setState(state);update();}};
 function makeGizmo(parent){
  const group=new THREE.Group();group.name='prop-mouse-handles';parent.add(group);
  const pick=new THREE.Mesh(new THREE.SphereGeometry(.055,12,8),new THREE.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false}));pick.name='prop-mouse-pick';group.add(pick);return group;
 }
 function update(){
  const actor=getActor(),state=current(),active=isActive();
  if(state.visible&&active&&actor){
   if(!mesh){mesh=makeActivityProp();actor.parent.add(mesh);gizmo=makeGizmo(actor.parent);}
   if(mesh.parent!==actor.parent){actor.parent.add(mesh);actor.parent.add(gizmo);}
   const skin=actor.getObjectByName('wash-continuous-body')?.material;
   if(skin&&lastSkin!==skin){lastSkin=skin;mesh.traverse(o=>{if(o.isMesh){o.material.color.copy(skin.color);o.material.roughness=skin.roughness;o.material.onBeforeCompile=skin.onBeforeCompile;o.material.customProgramCacheKey=()=>skin.customProgramCacheKey()+'-ordinary-prop';o.material.needsUpdate=true;}});}
   mesh.position.set(state.position.x,state.position.y,state.position.z);mesh.rotation.set(state.rotation.x,state.rotation.y,state.rotation.z);mesh.visible=true;mesh.updateWorldMatrix(true,true);
   gizmo.position.copy(mesh.position);gizmo.visible=mouseEnabled&&!state.locked;gizmo.updateWorldMatrix(true,true);
  }else{if(mesh)mesh.visible=false;if(gizmo)gizmo.visible=false;drag=null;}
  lock.textContent=state.locked?'已鎖定 · 解鎖位置／動作':'鎖定位置／動作';lock.setAttribute('aria-pressed',String(state.locked));reset.disabled=state.locked;
  show.textContent=state.visible?'隱藏道具':'顯示道具';show.setAttribute('aria-pressed',String(state.visible));

 }
 function consume(e){e.preventDefault();e.stopImmediatePropagation();}
 function handlePointerDown(e){
  if(!mouseEnabled||!isActive()||!mesh?.visible||e.button!==0||e.target.closest?.('button,nav,article,input,select,textarea,summary,details,section'))return false;
  const canvas=document.querySelector('canvas'),rect=canvas?.getBoundingClientRect();if(!rect||!camera)return false;
  const ray=new THREE.Raycaster();ray.params.Line.threshold=.012;camera.updateWorldMatrix(true,false);ray.setFromCamera(new THREE.Vector2((e.clientX-rect.left)/rect.width*2-1,1-(e.clientY-rect.top)/rect.height*2),camera);
  const hits=ray.intersectObjects([...mesh.children,...gizmo.children],true);if(!hits.length)return false;
  if(current().locked){consume(e);return true;}
  const selectedMode=e.shiftKey?'rotate':e.ctrlKey?'lift':'character';
  const d=beginPropDrag({camera,parent:mesh.parent,state:current(),mode:selectedMode,point:{x:e.clientX,y:e.clientY},rect});if(!d)return false;
  drag={...d,pointerId:e.pointerId,target:e.target};e.target.setPointerCapture?.(e.pointerId);status.textContent=selectedMode.startsWith('rotate')?'拖動中：旋轉道具':'拖動中：移動道具';consume(e);return true;
 }
 function handlePointerMove(e){if(!drag||drag.pointerId!==e.pointerId)return false;if(!isActive()||current().locked){drag=null;return false;}setState(normalizeActivityProp(movePropDrag(drag,{x:e.clientX,y:e.clientY})));update();consume(e);return true;}
 function handlePointerUp(e){if(!drag||e.pointerId!==undefined&&drag.pointerId!==e.pointerId)return false;const previous=drag;drag=null;previous.target.releasePointerCapture?.(previous.pointerId);status.textContent='已調整道具。';consume(e);return true;}
 function dispose(){drag=null;for(const group of [mesh,gizmo])if(group){const geometry=new Set(),materials=new Set();group.traverse(o=>{if(o.geometry)geometry.add(o.geometry);if(o.material)materials.add(o.material);});geometry.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());group.removeFromParent();}mesh=gizmo=lastSkin=null;}
 return {controls,update,dispose,handlePointerDown,handlePointerMove,handlePointerUp,get object(){return mesh;}};
}
