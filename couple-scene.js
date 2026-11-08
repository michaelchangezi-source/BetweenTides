import {activityLocked,anyActivityLocked} from './activity-edit-lock.js';
import {applyFacialPresence} from './character-polish.js';
import {resumeRestMotion} from './activity-playback.js';
import {createDancePractice} from './dance-practice.js';
import {createActivityProp} from './activity-prop.js';
import {familyGroup,sceneActors,bedOffset,floorSlot} from './family-party.js';
import {configureSunderland} from './sunderland-appearance.js';
import {disposeSkinningResources} from './dual-quaternion-skinning.js';
import {createActivityDock,activityGroup,activityActorTabs,organizeActorControls} from './activity-interface.js';
import {ACTIVITY_STANCES,ACTIVITY_MOTIONS,ACTIVITY_HANDS,ACTIVITY_KNEES,activityValues,stanceMotion} from './activity-options.js';
import {motionRegionControl,motionSpeedControl,poseSliders} from './independent-pose-controls.js';
import {breathControls,createIndependentActionAudio} from './independent-action-audio.js';
import {prepareRestBodies} from './rest-body.js';
import * as THREE from './vendor/three.module.js';
import {createCharacter} from './characters.js';
import {poseCouple,coupleRigDiagnostics} from './couple-actions.js';
import {rigBone,applyMichaelPOV,createRestDuvetGeometry,createSupportPillowGeometry,rememberFaceForward} from './couple-pose-helper.js';
import {applyNightwear} from './nightwear.js';
import {normalizeRestSnapshot} from './save-state.js';

// The upper cabin predates semantic wall groups. Select its room boundary
// meshes in cabin coordinates, never furniture/actors nested inside groups.
export function collectCoupleRoomOccluders(root){
 const objects=new Set(),bounds=new THREE.Box3();
 root.traverse(o=>{if(o.userData.hideDuringCoupleActivity)objects.add(o);});
 for(const o of root.children){
  if(o.name==='upper-dressing-mirror-frame')continue;
  if(['insulated-bedroom-partition','retracted-bedroom-privacy-door','upper-family-landscape','flush-room-sign-夫妻房'].includes(o.name)){objects.add(o);continue;}
  if(!o.isMesh||!o.geometry||o.userData.walkSurface)continue;
  o.geometry.computeBoundingBox();o.updateMatrix();bounds.copy(o.geometry.boundingBox).applyMatrix4(o.matrix);
  if(bounds.max.y<=0||bounds.max.z<2.65)continue;
  const side=bounds.min.x>2.45||bounds.max.x< -2.45;
  const partition=bounds.min.z>2.64&&bounds.max.z<3.06;
  const end=bounds.min.z>4.9&&bounds.max.z-bounds.min.z<.25;
  if(side||partition||end)objects.add(o);
 }
 return [...objects].map(o=>[o,o.visible]);
}
export function setCoupleRoomCutaway(snapshot,active){
 for(const [object,wasVisible] of snapshot)object.visible=active?false:wasVisible;
}

function makePanelDraggable(panel,handle){
 handle.style.cssText='cursor:grab;touch-action:none';
 let drag;
 let moved=false;
 function move(x,y){
  const rect=panel.getBoundingClientRect();
  moved=true;
  panel.style.position='fixed';
  panel.style.bottom='auto';
  panel.style.left=Math.max(0,Math.min(x,innerWidth-rect.width))+'px';
  panel.style.top=Math.max(0,Math.min(y,innerHeight-rect.height))+'px';
 }
 handle.onpointerdown=e=>{
  if(e.button!==0)return;
  const rect=panel.getBoundingClientRect();
  drag={id:e.pointerId,x:e.clientX-rect.left,y:e.clientY-rect.top};
  handle.setPointerCapture(e.pointerId);
 };
 handle.onpointermove=e=>{if(drag?.id===e.pointerId)move(e.clientX-drag.x,e.clientY-drag.y);};
 handle.onlostpointercapture=()=>{drag=null;};
 const clamp=()=>{
  if(!moved||!panel.getClientRects().length)return;
  const rect=panel.getBoundingClientRect();
  move(rect.left,rect.top);
 };
 addEventListener('resize',clamp);
 const observer=new ResizeObserver(clamp);
 observer.observe(panel);
 return ()=>{
  observer.disconnect();
  removeEventListener('resize',clamp);
 };
}

function addPanelCollapse(panel,toolbar,label){
 toolbar.classList.add('couple-panel-bar');
 const button=document.createElement('button');
 button.type='button';button.className='couple-panel-toggle';
 button.textContent='縮小';button.setAttribute('aria-label','縮小'+label);
 button.setAttribute('aria-expanded','true');
 let scroll=0;
 button.onclick=()=>{
  const previousScroll=panel.scrollTop;
  const collapsed=panel.classList.toggle('couple-panel-collapsed');
  if(collapsed)scroll=previousScroll;
  button.textContent=collapsed?'展開'+label:'縮小';
  button.setAttribute('aria-label',collapsed?'展開'+label:'縮小'+label);
  button.setAttribute('aria-expanded',String(!collapsed));
  if(!collapsed)panel.scrollTop=scroll;
 };
 toolbar.prepend(button);
}

function mountEveningToolbar(save){
 const panel=document.querySelector?.('#dialog article');

 const toolbar=document.createElement('div'),handle=document.createElement('button');
 const saveButton=document.createElement('button'),status=document.createElement('span');
 toolbar.style.cssText='position:sticky;top:-16px;z-index:1;background:#122d36;display:flex;flex-wrap:wrap;gap:4px;align-items:center';
 handle.type=saveButton.type='button';handle.textContent='拖曳移動面板';saveButton.textContent='儲存遊戲進度';
 status.setAttribute('role','status');
 saveButton.onclick=async()=>{
  saveButton.disabled=true;
  status.textContent='儲存中…';
  try{status.textContent=(await save?.())||'儲存失敗。';}
  catch{status.textContent='儲存失敗，請再試。';}
  finally{saveButton.disabled=false;}
 };
 const stopDragging=panel?makePanelDraggable(panel,handle):()=>{};
 toolbar.append(handle,status);panel?.prepend(toolbar);
 const saveDock=document.createElement('div');saveDock.dataset.activitySave='night';saveDock.style.cssText='position:fixed;left:12px;bottom:12px;z-index:180;background:#122d36;padding:8px;border-radius:8px;color:#eee8d6';saveDock.append(saveButton,status);document.body.append(saveDock);
 if(panel)addPanelCollapse(panel,toolbar,'晚安選單');
 return ()=>{
  stopDragging();
  toolbar.remove();saveDock.remove();
  panel?.classList.remove('couple-panel-collapsed');
  for(const property of ['position','left','top','bottom'])panel?.style.removeProperty(property);
 };
}

// Transient staging, never a saved actor. The original Karina stays in her
// routine and is restored after this private scene, so returning cannot clone her.
export function createCoupleScene({camera,getState,getPlayer,getRoot,getActors,animate,captureView,restoreView,onPrepare,onReturn}){
 if(!document.getElementById('couple-evening-layout')){
  const style=document.createElement('style');style.id='couple-evening-layout';
  style.textContent=`body.couple-evening #dialog{background:transparent;backdrop-filter:none;justify-content:flex-end;align-items:center;padding:24px}body.couple-evening #dialog article{width:min(385px,34vw);max-height:88vh;padding:23px 25px;background:#122d36ed}body.couple-evening #portrait{display:none}body.couple-evening #quest,body.couple-evening #interaction,body.couple-evening #hud header,body.couple-evening #hud footer,body.couple-evening #minimap,body.couple-evening #compass{visibility:hidden}body.couple-evening #dialog p{font-size:14px;line-height:1.8}body.couple-evening #choices{margin-top:14px}body.couple-evening #choices button{padding:9px 12px;font-size:13px}@media(max-width:760px){body.couple-evening #dialog{align-items:flex-end;padding:12px}body.couple-evening #dialog article{width:100%;max-height:43vh;padding:16px 20px}body.couple-evening #dialog h2{margin:7px 0;font-size:17px}body.couple-evening #dialog p{font-size:12px}}`;
  style.textContent+=`
   body.couple-evening .couple-panel-collapsed,
   body.couple-evening #dialog article.couple-panel-collapsed{width:max-content!important;padding:4px!important}
   .couple-panel-collapsed>*:not(.couple-panel-bar),
   .couple-panel-collapsed>.couple-panel-bar>*:not(.couple-panel-toggle){display:none!important}
   body.couple-evening .couple-panel-collapsed .couple-panel-toggle{padding:6px 10px;margin:0;font-size:12px}
  `;
  document.head.append(style);
 }
 let session=null;
 const actionAudio=createIndependentActionAudio();
 const practice=createDancePractice({camera,getRoot,createActor:createCharacter,getNames:()=>session?sceneActors(session).map(a=>a.userData.name):[],getState:()=>session?.practice,setState:v=>{if(session)session.practice=v;},onOpen:()=>{actionAudio.close();orbitDrag=null;}});
 let orbitDrag=null;
 function orbitFocus(s){return s.action==='rest'?new THREE.Vector3(s.bedCentre.x,s.restStyle==='seated'?1.12:.95,s.bedCentre.z):new THREE.Vector3(.35,1.08,3.95);}
 function ensureOrbit(s){if(!s.orbit){const focus=orbitFocus(s),offset=camera.position.clone().sub(focus);s.orbit={focus,yaw:Math.atan2(offset.x,offset.z),pitch:Math.asin(offset.y/offset.length()),distance:offset.length()};}s.qaView=null;return s.orbit;}
 function applyOrbit(s){if(!s.orbit)return false;const o=s.orbit;camera.position.copy(o.focus).add(new THREE.Vector3(Math.sin(o.yaw)*Math.cos(o.pitch),Math.sin(o.pitch),Math.cos(o.yaw)*Math.cos(o.pitch)).multiplyScalar(o.distance));camera.lookAt(o.focus);return true;}
 function clampPlacement(offset,name,style){
  offset.x=THREE.MathUtils.clamp(offset.x,-100,100);offset.z=THREE.MathUtils.clamp(offset.z,-100,100);
 }
 const blockedTarget=e=>e.target.closest?.('button,nav,article,input,select,textarea,summary,details');
 addEventListener('keydown',e=>{
  if(practice.active||document.querySelector('[data-save-slots]'))return;
  const s=session,name=s?.restDragActor;
  if(!name||activityLocked(s,name)||s.action!=='rest'||s.restDragHead||s.restDragRotate||e.target.closest?.('input,select,textarea,[contenteditable]'))return;
  const step={ArrowLeft:[-.025,0],ArrowRight:[.025,0],ArrowUp:[0,-.025],ArrowDown:[0,.025]}[e.code];
  if(!step)return;
  const offset=(s.restOffsets??={})[name]??={x:0,z:0,yaw:0};
  offset.x+=step[0];offset.z+=step[1];
  const style=s.actorRest?.[name]??s.restStyle;
  clampPlacement(offset,name,style);
  s.restCoverFitted=null;s.shoulderSolution=null;
  e.preventDefault();e.stopImmediatePropagation();
 },true);
 addEventListener('pointerdown',e=>{
  if(!practice.active&&session?.activityPropTool?.handlePointerDown(e))return;
  if(practice.active||!session||orbitDrag||blockedTarget(e)||![0,2].includes(e.button))return;
  const cameraDrag=e.button===2||session.mouseCamera;
  ensureOrbit(session);
  orbitDrag={pointerId:e.pointerId,x:e.clientX,y:e.clientY,pan:e.shiftKey,actor:!cameraDrag&&session.action==='rest'&&!activityLocked(session,session.restDragActor)?session.restDragActor:null,head:session.restDragHead,rotate:session.restDragRotate};
  e.target.setPointerCapture?.(e.pointerId);e.preventDefault();e.stopImmediatePropagation();
 },true);
 addEventListener('contextmenu',e=>{if(session&&!blockedTarget(e))e.preventDefault();},true);
 addEventListener('pointermove',e=>{if(!practice.active&&session?.activityPropTool?.handlePointerMove(e))return;if(practice.active||!session||!orbitDrag||orbitDrag.pointerId!==e.pointerId)return;const o=ensureOrbit(session),dx=e.clientX-orbitDrag.x,dy=e.clientY-orbitDrag.y;
  if(orbitDrag.actor&&activityLocked(session,orbitDrag.actor)){orbitDrag=null;return;}
  if(orbitDrag.actor){
   const offset=(session.restOffsets??={})[orbitDrag.actor]??={x:0,z:0,yaw:0};
   if(orbitDrag.head){
    const head=(session.restHeads??={})[orbitDrag.actor]??={yaw:0,pitch:0};
    head.yaw=THREE.MathUtils.clamp(head.yaw+dx*.008,-.65,.65);
    head.pitch=THREE.MathUtils.clamp(head.pitch+dy*.008,-.45,.45);
   }else if(e.ctrlKey||orbitDrag.rotate==='lift')offset.y=THREE.MathUtils.clamp((offset.y??0)-dy*.002,-100,100);
   else if(orbitDrag.rotate==='roll')offset.roll=THREE.MathUtils.euclideanModulo((offset.roll??0)+dx*.012+Math.PI,2*Math.PI)-Math.PI;
   else if(orbitDrag.rotate==='headPivot')offset.headYaw=THREE.MathUtils.euclideanModulo((offset.headYaw??0)+dx*.012+Math.PI,2*Math.PI)-Math.PI;
   else if(orbitDrag.rotate||orbitDrag.pan)offset.yaw=THREE.MathUtils.euclideanModulo(offset.yaw+dx*.012+Math.PI,2*Math.PI)-Math.PI;
   else{
    // Drag relative to the view so depth remains controllable from side angles.
    const right=new THREE.Vector3(Math.cos(o.yaw),0,-Math.sin(o.yaw));
    const away=new THREE.Vector3(-Math.sin(o.yaw),0,-Math.cos(o.yaw));
    const distancePerPixel=2*o.distance*Math.tan(THREE.MathUtils.degToRad(camera.fov)/2)/Math.max(1,innerHeight);
    const movement=right.multiplyScalar(dx*distancePerPixel).addScaledVector(away,-dy*distancePerPixel);
    const localMovement=session.group.worldToLocal(movement).sub(session.group.worldToLocal(new THREE.Vector3()));
    const style=session.actorRest?.[orbitDrag.actor]??session.restStyle;
    const kneeling=style==='kneeling'||style==='kneelSit';
    if(kneeling){
     // Vertical drag follows the bed length even when viewed from the side.
     offset.x+=dx*distancePerPixel;
     offset.z+=dy*distancePerPixel;
    }else{
     offset.x+=localMovement.x;offset.z+=localMovement.z;
     clampPlacement(offset,orbitDrag.actor,style);
    }
   }
   orbitDrag.changed=true;session.shoulderSolution=null;
  }else if(orbitDrag.pan){const scale=o.distance*.0015;o.focus.addScaledVector(new THREE.Vector3(1,0,0).applyQuaternion(camera.quaternion),-dx*scale).addScaledVector(new THREE.Vector3(0,1,0).applyQuaternion(camera.quaternion),dy*scale);}
  else{o.yaw-=dx*.008;o.pitch=THREE.MathUtils.clamp(o.pitch+dy*.006,-.25,1.48);}
  orbitDrag.x=e.clientX;orbitDrag.y=e.clientY;applyOrbit(session);e.preventDefault();e.stopImmediatePropagation();},true);
 const releaseOrbit=e=>{if(session?.activityPropTool?.handlePointerUp(e))return;if(e.pointerId!==undefined&&e.pointerId!==orbitDrag?.pointerId)return;if(session&&orbitDrag?.changed)session.restCoverFitted=null;orbitDrag=null;};addEventListener('pointerup',releaseOrbit,true);addEventListener('pointercancel',releaseOrbit,true);addEventListener('lostpointercapture',releaseOrbit,true);addEventListener('blur',releaseOrbit);
 addEventListener('wheel',e=>{if(!session||blockedTarget(e))return;const o=ensureOrbit(session);o.distance=THREE.MathUtils.clamp(o.distance*Math.exp(e.deltaY*.001),.8,7);applyOrbit(session);e.preventDefault();e.stopImmediatePropagation();},{capture:true,passive:false});
 function resetView(){if(!session)return;session.orbit=null;session.qaView=null;orbitDrag=null;update(0,session.time);}

 const qaViews={
  front:{position:[1.70,3.08,3.00],target:[1.70,1.30,3.87]},
  rear:{position:[1.70,3.00,4.82],target:[1.70,1.30,3.82]},
  left:{position:[.36,2.88,3.72],target:[1.70,1.30,3.82]},
  right:{position:[3.04,2.88,3.72],target:[1.70,1.30,3.82]},
  top:{position:[1.70,3.62,3.72],target:[1.70,1.18,3.72]},
  threequarter:{position:[-.24,2.42,3.24],target:[1.70,1.34,3.98]}
  ,contactside:{position:[-1.36,1.28,3.82],target:[1.70,.93,3.96]}
 };
 function setQaView(name){if(session&&qaViews[name]){session.qaView=name;session.orbit=null;}return !!session;}
 function setQaPose(action,time){if(!session||!['conversation','hug','kiss','rest'].includes(action))return false;session.qaPose={action:action==='conversation'?null:action,time:Math.max(0,time||0)};session.pending=null;return true;}
 function applyQaView(s){const view=qaViews[s.qaView];if(!view)return false;const shift=s.action==='rest'?(s.bedCentre?.x??1.95)-1.70:0;camera.position.fromArray(view.position);camera.position.x+=shift;camera.lookAt(view.target[0]+shift,view.target[1],view.target[2]);return true;}
 const cancelHandlers=new Set();
 function rememberOwnedTextures(s){s.group.traverse(o=>{if(!o.isMesh)return;for(const material of Array.isArray(o.material)?o.material:[o.material])for(const value of Object.values(material||{}))if(value?.isTexture&&!value.userData.cachedAsset&&(value.userData.coupleOwned||value.userData.ownedTexture))s.ownedTextures.add(value);});}
 function end({recover=true}={}){
  actionAudio.close();
  const s=session;if(!s)return;practice.close();s.activityPropTool?.dispose();s.activityDock?.dispose();session=null;
  if(globalThis.__coupleQA?.owner===s)delete globalThis.__coupleQA;
  document.body.classList.remove('couple-evening');
  s.pending?.resolve(false);s.veil.remove();s.stopDraggingView?.();s.viewHint?.remove();s.removeToolbar?.();orbitDrag=null;
  if(s.player.parent){s.player.position.copy(s.playerPosition);s.player.quaternion.copy(s.playerQuaternion);s.player.visible=s.playerVisible;}
  for(const [actor,visible] of s.hidden)actor.visible=visible;
  for(const [o,v] of s.originalBedding||[])o.visible=v;
  for(const [o,v] of s.activityWindowTrim||[])o.visible=v;
  if(s.headboard)s.headboard.visible=s.headboardWasVisible;
  if(s.roomDoor)s.roomDoor.position.x=s.roomDoorOpenX;
  const skeletons=new Set();s.group.traverse(o=>{if(o.isSkinnedMesh&&o.skeleton)skeletons.add(o.skeleton);});
  rememberOwnedTextures(s);for(const body of s.restBodies||[])body.dispose();s.restBodies=null;for(const dispose of s.disposeNightwear||[])dispose();rememberOwnedTextures(s);
  s.group.removeFromParent();
  s.group.traverse(o=>{if(o.isMesh){disposeSkinningResources(o);if(!o.userData.sharedAsset||o.userData.ownedGeometry)o.geometry.dispose();for(const m of Array.isArray(o.material)?o.material:[o.material]){if(!m.map?.userData.cachedAsset&&(m.map?.userData.coupleOwned||m.map?.userData.ownedTexture))m.map.dispose();m.dispose();}}});
  for(const texture of s.ownedTextures)texture.dispose();
  for(const skeleton of skeletons)skeleton.dispose();
  restoreView(s.view);
  if(recover)onReturn?.();
 }
 function cancel(options){if(!session)return;end(options);for(const callback of [...cancelHandlers])callback();cancelHandlers.clear();}
 function begin({save,saveScene,snapshot,party='karina'}={}){
  cancel();const state=getState(),player=getPlayer(),root=getRoot();
  if(state.zone!=='inside'||state.cabinDeck!==2||!player||!root)return false;
  onPrepare?.();
  const selected=familyGroup(snapshot?.party??party),actors=selected.names.map(createCharacter),[man,wife]=actors;if(actors.some(a=>!a))return false;for(const actor of actors)if(actor.userData.name==='Sunderland')configureSunderland(actor,{fullness:state.sunderlandFullness??1.5});
  const group=new THREE.Group();group.name='private-couple-evening';root.add(group);group.add(...actors);
  const hidden=[...new Set([...getActors().filter(actor=>actor!==player&&!actors.includes(actor)),...root.children.filter(item=>item.userData.skipAO)])].map(actor=>[actor,actor.visible]);
  for(const [actor] of hidden)actor.visible=false;
  session={state,root,player,wife,group,hidden,actors,party:selected.id,view:captureView(),playerPosition:player.position.clone(),playerQuaternion:player.quaternion.clone(),playerVisible:player.visible,man,time:0,affection:0,action:null,actionTime:0,pending:null,phase:'conversation',qaView:null,ownedTextures:new Set()};
  session.activityWindowTrim=collectCoupleRoomOccluders(root);
  const restored=normalizeRestSnapshot(snapshot);
  if(restored){
   Object.assign(session,restored,{action:'rest',phase:'rest'});
   if(restored.orbit)session.orbit.focus=new THREE.Vector3().fromArray(restored.orbit.focus);
  }
  if(session.activePartner)session.wife=actors.find(a=>a.userData.name===session.activePartner)||wife;
  session.activityPropTool=createActivityProp({camera,getActor:()=>session?.man,getState:()=>session?.activityProp,setState:v=>{if(session)session.activityProp=v;},isActive:()=>session?.action==='rest'});
  globalThis.__coupleQA={owner:session,setView:setQaView,clearView:()=>{if(session)session.qaView=null;},setPose:setQaPose,setDuvetVisible:visible=>{if(!session)return false;session.qaHideDuvet=!visible;if(session.duvet)session.duvet.visible=!!visible;for(const mesh of session.restHiddenNightwear||[])mesh.visible=!visible;return true;},get views(){return Object.keys(qaViews);}};
  rememberOwnedTextures(session);
  session.disposeNightwear=actors.map(applyNightwear);actors.forEach(rememberFaceForward);
  session.restHiddenNightwear=[];group.traverse(o=>{if(o.isMesh&&/(nightdress skirt|pajama trouser)/i.test(o.name))session.restHiddenNightwear.push(o);});rememberOwnedTextures(session);
  document.body.classList.add('couple-evening');
  session.removeToolbar=mountEveningToolbar(async()=>{
   if(session?.action!=='rest')return '請先進入晚安自選動作，再儲存場景。';
   const previous=state.restSnapshot;
   const orbit=session.orbit&&{...session.orbit,focus:session.orbit.focus.toArray()};
   const snapshot=normalizeRestSnapshot({...session,version:1,bodyModuleVersion:1,orbit});
   state.restSnapshot=snapshot;
   const result=await saveScene?.('restSnapshot');
   if(result)return result;
   if(state.restSnapshot!==snapshot)return false;
   if(previous)state.restSnapshot=previous;
   else delete state.restSnapshot;
   return false;
  });
  // Both stand in the clear bedside aisle, outside the mattress x=.94 edge.
  player.visible=false;man.position.set(.35,0,3.55);man.rotation.set(0,0,0);
  wife.position.set(-.4,0,4.35);wife.rotation.set(0,Math.PI,0);man.position.x=-.4;if(actors[2]){actors[2].position.set(-1.15,0,4.35);actors[2].rotation.y=Math.PI;}
  const veil=document.createElement('div');veil.setAttribute('aria-hidden','true');veil.style.cssText='position:fixed;inset:0;background:#10262d;opacity:0;pointer-events:none;z-index:44;transition:none';document.body.append(veil);session.veil=veil;const viewHint=document.createElement('div');viewHint.style.cssText='position:fixed;bottom:10px;left:12px;color:#fff;background:#122d36dd;padding:8px;z-index:46;font:12px sans-serif';viewHint.append('拖曳：360° 旋轉 · Shift＋拖曳：移動視點 · 滾輪：縮放 ');const reset=document.createElement('button');reset.textContent='重設視角';reset.onclick=resetView;viewHint.append(reset);
  for(const [label,yaw,pitch] of [['鏡頭向左',.45,0],['鏡頭向右',-.45,0],['鏡頭向上',0,.18],['鏡頭向下',0,-.18]]){
   const button=document.createElement('button');
   button.type='button';button.textContent=label;
   button.onclick=()=>{
    if(!session)return;
    const orbit=ensureOrbit(session);
    orbit.yaw+=yaw;
    orbit.pitch=THREE.MathUtils.clamp(orbit.pitch+pitch,-.25,1.48);
    applyOrbit(session);
   };
   viewHint.append(button);
  }
  const posePanel=document.createElement('details'),poseTitle=document.createElement('summary');
  poseTitle.textContent='自選動作';posePanel.append(poseTitle);session.activityPanel=posePanel;
  const actorPanels=[];
  const mouseCamera=document.createElement('button');
  mouseCamera.type='button';mouseCamera.textContent='滑鼠鏡頭模式';
  mouseCamera.title='開啟後左鍵拖鏡；右鍵拖鏡隨時可用';
  mouseCamera.setAttribute('aria-pressed',String(!!session.mouseCamera));
  mouseCamera.onclick=()=>{
   if(!session)return;
   session.mouseCamera=!session.mouseCamera;
   mouseCamera.setAttribute('aria-pressed',String(session.mouseCamera));
  };
  viewHint.append(mouseCamera);
  const mutualGaze=document.createElement('button');
  mutualGaze.type='button';mutualGaze.textContent='保持對望';mutualGaze.hidden=true;
  mutualGaze.setAttribute('aria-pressed',String(!!session.keepMutualGaze));
  mutualGaze.onclick=()=>{
   if(session?.action!=='rest'||anyActivityLocked(session))return;
   session.keepMutualGaze=!session.keepMutualGaze;
   mutualGaze.setAttribute('aria-pressed',String(session.keepMutualGaze));
  };
  session.mutualGazeButton=mutualGaze;
  viewHint.append(mutualGaze);
  const povButton=document.createElement('button');
  povButton.type='button';povButton.textContent='Michael 第一身視角';
  povButton.setAttribute('aria-pressed',String(!!session.michaelPOV));
  povButton.onclick=()=>{
   if(session?.action!=='rest')return;
   session.michaelPOV=!session.michaelPOV;
   povButton.setAttribute('aria-pressed',String(session.michaelPOV));
  };
  session.povButton=povButton;
  viewHint.append(povButton);
  for(const name of selected.names){
   const sliders=poseSliders(name,(bone,value)=>{
   if(session?.action!=='rest'||activityLocked(session,name))return;
   const values=(session.restJointOffsets??={})[name]??={};
   values[bone]=value;
   if(bone.startsWith('neck')||['Spine','Spine2','Spine:side','backPitch','backRoll','backYaw','pelvisPitch','pelvisRoll','pelvisYaw','headYaw','headPitch','headForward','headRoll','headYawAmplitude'].includes(bone)){session.keepMutualGaze=false;(session.restHeads??={})[name]={yaw:0,pitch:0};session.mutualGazeButton?.setAttribute('aria-pressed','false');}
   session.restShoulder=false;
   session.restCoverFitted=null;
   },session.restJointOffsets?.[name]);
   (session.restJointPanels??={})[name]=sliders;
   const regionControl=motionRegionControl(name,region=>{
    if(session?.action!=='rest'||activityLocked(session,name))return;
    (session.restMotionRegions??={})[name]=region;
   });
   regionControl.select.value=session.restMotionRegions?.[name]??'whole';
   sliders.append(regionControl.label);
   for(const [key,title,options,setter] of [['actorRest','姿勢',ACTIVITY_STANCES,setActorRest],['restMotions','持續動作',ACTIVITY_MOTIONS,setActorRestMotion],['restHands','手部',ACTIVITY_HANDS,setActorRestHands],['actorKnees','屈膝程度',ACTIVITY_KNEES,setActorKnees]]){
    const label=document.createElement('label'),select=document.createElement('select');label.style.display='block';label.textContent=title+' ';select.style.maxWidth='100%';select.setAttribute('aria-label',name+' '+title);
    for(const [value,text] of options)select.add(new Option(key==='actorRest'&&value==='seated'?'床上半坐（上身倚枕）':text,value));
    select.value=session[key]?.[name]??(key==='actorRest'?(session.restStyle??'lying'):options[0][0]);
    select.onchange=()=>{setter(name,select.value);syncActivityMenus();};
    (session.activityMenus??=[]).push({name,key,select});label.append(select);sliders.append(label);
   }
   const supportHint=document.createElement('small');supportHint.textContent='撐牆時手掌張開；轉身或離牆太遠會自然放手。';sliders.append(supportHint);
   for(const [motion,label] of [['vertical','超低位寬蹲：自動上下'],['forward','超低位寬蹲：自動前後'],['still','停止自動移動']]){
    const button=document.createElement('button');button.type='button';button.textContent=label;
    button.onclick=()=>{
     if(session?.action!=='rest'||activityLocked(session,name))return;
     if(motion!=='still'){
      setActorRest(name,'crouchWideUltra');
      (session.restMotionRegions??={})[name]='whole';regionControl.select.value='whole';
     }
     setActorRestMotion(name,motion);
    };
    sliders.append(button);
   }

   for(const [key,direction,amplitude] of [['restMotionSpeeds','上下'],['restForwardSpeeds','前後'],['restLateralSpeeds','左右'],['restVerticalAmplitudes','上下',true],['restForwardAmplitudes','前後',true]]){
    const speed=motionSpeedControl(name,value=>{
     if(session?.action==='rest'&&!activityLocked(session,name))(session[key]??={})[name]=value;
    },session[key]?.[name],direction,amplitude);
    sliders.append(speed.label);
   }
   const actorPanel=document.createElement('section');const dance=document.createElement('button');dance.type='button';dance.textContent='舞蹈及步法練習';dance.setAttribute('aria-label',name+' 舞蹈及步法練習');dance.onclick=()=>practice.open(name);actorPanel.append(dance);const motionSupportHint=document.createElement('p');motionSupportHint.textContent='全身：包含雙腳平移。臀部：骨盆帶動腿部；跪坐前後以腳掌支撐，膝腿小幅配合。腰部：以腰背弧度為主，上身小幅平衡。手動調節會更新支點。';actorPanel.append(motionSupportHint);if(name==='Michael')actorPanel.append(session.activityPropTool.controls);actorPanel.append(breathControls(name,actionAudio,()=>session?.action==='rest'),sliders);posePanel.append(actorPanel);organizeActorControls(actorPanel,sliders,name);actorPanels.push({name,panel:actorPanel});
   const placement=activityGroup('位置與旋轉',true);for(const [caption,head,rotate] of [['移動位置',false,false],['轉動頭部',true,false],['旋轉身體',false,true],['以頭部為中心旋轉',false,'headPivot'],['沿身自轉',false,'roll'],['升降角色',false,'lift']]){const b=document.createElement('button');b.type='button';b.textContent=caption;b.setAttribute('aria-label',name+' '+caption);b.onclick=()=>setRestDragActor(name,head,rotate);placement.append(b);}const mirrorButton=document.createElement('button');mirrorButton.type='button';mirrorButton.textContent='撐牆・移到鏡前';mirrorButton.setAttribute('aria-label',name+' 撐牆・移到鏡前');mirrorButton.onclick=()=>{setActorRest(name,'wallSupport');session.restOffsets[name]={x:-1.12-floorSlot(session,sceneActors(session).find(a=>a.userData.name===name)),y:0,z:0,yaw:0};setRestDragActor(name);};placement.append(mirrorButton);actorPanel.append(placement);
  }
  session.selectActivityActor=activityActorTabs(posePanel,actorPanels,{getSession:()=>session,onLock:()=>{orbitDrag=null;}});
  const viewDragBar=document.createElement('div'),viewDragHandle=document.createElement('button');
  viewDragBar.style.cssText='position:sticky;top:0;z-index:1;background:#122d36';
  viewDragHandle.type='button';viewDragHandle.textContent='拖曳移動鏡頭面板';
  viewDragBar.append(viewDragHandle);
  const viewHelp=document.createElement('span');
  viewHelp.textContent=viewHint.firstChild.textContent;
  viewHint.replaceChild(viewHelp,viewHint.firstChild);
  session.viewHelp=viewHelp;
  viewHint.prepend(viewDragBar);
  addPanelCollapse(viewHint,viewDragBar,'鏡頭面板');
  viewHint.style.width='min(420px,calc(100vw - 24px))';
  viewHint.style.maxWidth='calc(100vw - 24px)';
  viewHint.style.maxHeight='calc(100vh - 20px)';
  viewHint.style.overflow='auto';
  session.stopDraggingView=makePanelDraggable(viewHint,viewDragHandle);
  const cameraControls=activityGroup('鏡頭與視角');for(const child of [...viewHint.children])if(child!==viewDragBar)cameraControls.append(child);viewHint.append(cameraControls);
  viewHint.append(posePanel);
  const backToMenu=document.createElement('button');backToMenu.type='button';backToMenu.textContent='返回晚安選單';backToMenu.onclick=()=>{posePanel.open=false;session?.activityDock?.update(false);};posePanel.append(backToMenu);
  session.activityDock=createActivityDock(viewHint,camera,{night:true});
  document.body.append(viewHint);session.viewHint=viewHint;session.rigRest=[];for(const actor of actors)actor.userData.model.traverse(joint=>{if(joint.isBone||joint.name==='Bip01')session.rigRest.push([joint,joint.quaternion.clone(),joint.position.clone()]);});
  if(session.restDragActor)setRestDragActor(session.restDragActor,session.restDragHead,session.restDragRotate);
  const clothCanvas=document.createElement('canvas');clothCanvas.width=clothCanvas.height=128;const ctx=clothCanvas.getContext('2d');ctx.fillStyle='#b9ad95';ctx.fillRect(0,0,128,128);for(let i=0;i<128;i+=2){ctx.strokeStyle=i%4?'#b8ac94':'#c3b8a2';ctx.lineWidth=.6;ctx.beginPath();ctx.moveTo(i,0);ctx.lineTo(i,128);ctx.stroke();ctx.beginPath();ctx.moveTo(0,i);ctx.lineTo(128,i);ctx.stroke();}const clothTexture=new THREE.CanvasTexture(clothCanvas);clothTexture.colorSpace=THREE.SRGBColorSpace;clothTexture.wrapS=clothTexture.wrapT=THREE.RepeatWrapping;clothTexture.repeat.set(6,6);clothTexture.userData.coupleOwned=true;
  // Replace only the loose bedding while the scene runs. The permanent bed is restored on every exit.
  const bed=root.getObjectByName('couple-bed'),mattress=bed?.getObjectByName('mattress'),mattressBounds=mattress?new THREE.Box3().setFromObject(mattress):null;
  session.headboard=bed?.getObjectByName('headboard');
  session.headboardWasVisible=session.headboard?.visible;
  session.bedContact=mattressBounds?{surfaceY:mattressBounds.max.y,headboardZ:mattressBounds.max.z,bounds:{min:mattressBounds.min.toArray(),max:mattressBounds.max.toArray()}}:null;
  session.bedCentre=mattressBounds?mattressBounds.getCenter(new THREE.Vector3()):new THREE.Vector3(1.95,.55,3.96);
  const bedWidth=mattressBounds?.getSize(new THREE.Vector3()).x??1.4728,sideOverhang=.12,footOverhang=.12;
  const footEdge=(mattressBounds?.min.z??2.9033)-footOverhang,waistEdge=session.bedCentre.z+.03,duvetLength=waistEdge-footEdge;
  const duvetY=(session.bedContact?.surfaceY??.6864)+.06,duvetZ=(footEdge+waistEdge)/2,frontClearance=.025;
  const mattressFront=(mattressBounds?.min.z??2.9033)-duvetZ,mattressTop=(session.bedContact?.surfaceY??.6864)-duvetY;
  const cloth=createRestDuvetGeometry({width:bedWidth+sideOverhang*2,length:duvetLength,mattressWidth:bedWidth,mattressFront,mattressTop,frontClearance});const fabric=new THREE.MeshStandardMaterial({map:clothTexture,color:'#b9b09d',side:THREE.DoubleSide,roughness:1});
  const duvet=new THREE.Mesh(cloth,fabric);duvet.name='shared-rest-duvet';duvet.visible=false;duvet.position.set(session.bedCentre.x,duvetY,duvetZ);group.add(duvet);session.duvet=duvet;
  session.duvetSpec={width:bedWidth+sideOverhang*2,length:duvetLength,mattressWidth:bedWidth,sideOverhang,footOverhang,footEdge,waistEdge,mattressFront:duvetZ+mattressFront,frontClearance,frontLimit:duvetZ+mattressFront-frontClearance};rememberOwnedTextures(session);
  session.originalBedding=bed?bed.children.filter(o=>o.position.y>.69&&o.position.y<.99).map(o=>[o,o.visible]):[];
  session.restBedding=[];
  for(const actor of actors){const x=session.bedCentre.x+bedOffset(session,actor);
   const geo=createSupportPillowGeometry(),angle=-.58,halfHeight=.08,halfDepth=.41;
   const extentY=halfHeight*Math.cos(angle)+halfDepth*Math.abs(Math.sin(angle)),extentZ=halfDepth*Math.cos(angle)+halfHeight*Math.abs(Math.sin(angle));
   const pillow=new THREE.Mesh(geo,fabric.clone());pillow.position.set(x,(session.bedContact?.surfaceY??.6864)+extentY+.008,(session.bedContact?.headboardZ??5.016)-extentZ-.008);pillow.rotation.x=angle;pillow.name='mattress-headboard-support-pillow';pillow.userData.actorName=actor.userData.name;pillow.visible=false;group.add(pillow);session.restBedding.push(pillow);
  }

  const door=root.getObjectByName('retracted-bedroom-privacy-door');
  if(door){
   session.roomDoor=door;
   session.roomDoorOpenX=door.position.x;
   door.position.x=0;
  }
  const light=new THREE.PointLight('#ffd1a0',3.2,4,2);light.position.set(-.25,2.1,4.12);group.add(light);
  update(0,0);return true;
 }
 function update(dt,time){
  const s=session;if(!s)return false;
  if(getState()!==s.state||getPlayer()!==s.player||getRoot()!==s.root||s.state.zone!=='inside'||s.state.cabinDeck!==2){cancel();return false;}
  if(practice.active){practice.update(dt);return true;}
  s.activityDock?.update(s.activityPanel.open);

  if(!s.restHold||s.action!=='rest')s.time+=dt;
  for(const [joint,rotation,position] of s.rigRest){joint.quaternion.copy(rotation);joint.position.copy(position);}
  for(const actor of sceneActors(s))animate(actor,0,time);
  if(s.qaPose){s.action=s.qaPose.action;s.actionTime=s.qaPose.time;}else if(!s.restHold||s.action!=='rest'||s.actionTime<3)s.actionTime+=dt;
  if(s.action==='rest'&&s.actionTime>=.65&&s.restAppearance==='body')prepareRestBodies(s);
  if(s.action){poseCouple(s,s.action,s.actionTime);if(s.pending&&s.actionTime>=s.duration){const resolve=s.pending.resolve;s.pending=null;if(s.action!=='rest'){s.action=null;s.phase='conversation';}resolve(true);}}
  else{poseCouple(s,'conversation',0);}
  for(const actor of sceneActors(s))applyFacialPresence(actor,time);
  for(const body of s.restBodies||[])body.update?.(dt);
  s.activityPropTool?.update();
  s.mutualGazeButton.hidden=s.action!=='rest'||s.actionTime<.65;
  s.povButton.hidden=s.mutualGazeButton.hidden;
  setCoupleRoomCutaway(s.activityWindowTrim,s.action==='rest');
  for(const [actor] of s.hidden)actor.visible=false;
  if(s.headboard)s.headboard.visible=s.headboardWasVisible&&s.mutualGazeButton.hidden;
  if(s.frameActivityPending){
   s.frameActivityPending=false;const bounds=new THREE.Box3();for(const actor of sceneActors(s))for(const bone of ['Head','L Foot','R Foot','L Hand','R Hand'])bounds.expandByPoint(rigBone(actor,bone).getWorldPosition(new THREE.Vector3()));
   const focus=bounds.getCenter(new THREE.Vector3()),size=bounds.getSize(new THREE.Vector3());focus.y+=.06;
   const aspect=Math.max(.5,(innerWidth-Math.min(340,innerWidth*.38))/innerHeight),tan=Math.tan(THREE.MathUtils.degToRad(camera.fov/2));
   s.orbit={focus,yaw:s.orbit?.yaw??-.85,pitch:.26,distance:Math.max(1.7,size.y/tan*.8,Math.hypot(size.x,size.z)/(aspect*tan)*.75)};
  }
  if(!s.povButton.hidden&&s.michaelPOV&&applyMichaelPOV(camera,s.man))return true;
  if(!applyOrbit(s)&&!applyQaView(s)){
   if(s.action==='rest'&&s.actionTime>=.65){
    if(sceneActors(s).some(actor=>s.actorRest?.[actor.userData.name]==='longSit')){
     const bounds=new THREE.Box3();for(const actor of sceneActors(s))for(const bone of ['Head','L Foot','R Foot'])bounds.expandByPoint(rigBone(actor,bone).getWorldPosition(new THREE.Vector3()));
     const focus=bounds.getCenter(new THREE.Vector3());camera.position.copy(focus).add(new THREE.Vector3(.15,2.65,-.1));camera.lookAt(focus);
    }else{const bed=s.bedCentre??new THREE.Vector3(1.95,0,3.96);camera.position.set(bed.x-2.25,3.10,bed.z-.60);camera.lookAt(bed.x,.85,bed.z);}
   }
   else{camera.position.set(-1.15,2.1,3.42);camera.lookAt(.35,1.08,3.95);}
  }
  return true;
 }
 function setRestAppearance(mode){if(!session||!['body','nightwear'].includes(mode))return false;session.restAppearance=mode;return true;}
 function setRestDuvetVisible(visible){
  const s=session;
  if(s?.action!=='rest')return false;
  s.restDuvetHidden=!visible;
  if(s.duvet)s.duvet.visible=visible;
  return true;
 }
 function syncActivityMenus(){for(const {name,key,select} of session?.activityMenus??[])select.value=session[key]?.[name]??(key==='actorRest'?(session.restStyle??'lying'):key==='restHands'?'idle':key==='actorKnees'?'none':'still');}
 function setActorRestMotion(name,motion){
  const s=session;
  if(s?.action!=='rest'||activityLocked(s,name)||!activityValues(ACTIVITY_MOTIONS).includes(motion))return;
  resumeRestMotion(s,name,motion);syncActivityMenus();
  s.restShoulder=false;
 }
 function setRestDragActor(name,head=false,rotate=false){
  if(session?.action!=='rest'||activityLocked(session,name))return;
  session.restDragActor=name;session.restDragHead=head;session.restDragRotate=rotate;
  session.shoulderSolution=null;
  orbitDrag=null;
  session.viewHelp.textContent=name?(head?'拖曳調整 '+name+' 頭部方向 ':rotate==='headPivot'?'水平拖曳，以 '+name+' 頭位為定點 ':rotate?'水平拖曳旋轉 '+name+' 360° ':'拖曳或方向鍵移動 '+name+' · Ctrl＋拖曳升降 · Shift＋拖曳轉身 '):'拖曳轉鏡 · Shift＋拖曳移動視點 ';
 }
 function setActorRestHands(name,action){
  const s=session;
  if(s?.action!=='rest'||activityLocked(s,name)||!sceneActors(s).some(actor=>actor.userData.name===name)||!activityValues(ACTIVITY_HANDS).includes(action))return false;
  (s.restHands??={})[name]=action;syncActivityMenus();
  s.restShoulder=false;
  s.shoulderSolution=null;
  return true;
 }
 function setActorKnees(name,amount){
  const s=session;
  if(s?.action!=='rest'||activityLocked(s,name)||!sceneActors(s).some(actor=>actor.userData.name===name)||!['none','light','deep','ultra'].includes(amount))return false;
  (s.actorKnees??={})[name]=amount;syncActivityMenus();
  s.restCoverFitted=null;
  return true;
 }
 function setActorRest(name,style){
  const s=session;
  if(s?.action!=='rest'||activityLocked(s,name)||!sceneActors(s).some(actor=>actor.userData.name===name)||!activityValues(ACTIVITY_STANCES).includes(style))return false;
  if(stanceMotion[style])resumeRestMotion(s,name,stanceMotion[style]);
  (s.actorRest??={})[name]=style;if(s.activityPanel?.open)s.frameActivityPending=true;
  if(['longSit','lotus','wallSupport','seated','lying'].includes(style)){s.restJointPanels?.[name]?.setPoseOffsets(s.restJointOffsets?.[name]??{});(s.restHeads??={})[name]={yaw:0,pitch:0};(s.restMotions??={})[name]='still';(s.restJointOffsets??={})[name]??={};(s.restOffsets??={})[name]={x:0,y:0,z:0,yaw:0};}
  s.restShoulder=false;
  syncActivityMenus();s.restRootY={};s.restContactLocked={};s.restCoverFitted=null;s.shoulderSolution=null;
  return true;
 }
 function setRestPartner(name){const s=session,actor=s&&sceneActors(s).find(a=>a.userData.name===name&&a!==s.man);if(!actor)return false;s.wife=actor;s.activePartner=name;s.shoulderSolution=null;s.restRootY={};s.restContactLocked={};return true;}
 function setRestChoice(choice,partner){
  if(partner&&!setRestPartner(partner))return false;
  const s=session;if(!s||anyActivityLocked(s)||!['lying','seated','shoulder','handsDown','hold','talk'].includes(choice))return false;
  if(choice==='hold'){s.restHold=true;return true;}
  if(choice==='shoulder'){for(const actor of [s.man,s.wife])setActorRest(actor.userData.name,'seated');s.restStyle='seated';}
  s.restTalk=choice==='talk';
  if(s.restTalk){s.restShoulder=false;s.restHold=true;s.restStyle??='seated';}
  if(choice==='handsDown')s.restHold=false;
  if(choice==='lying'||choice==='seated'){s.restStyle=choice;for(const actor of sceneActors(s))setActorRest(actor.userData.name,choice);s.actorRest=null;}
  else if(choice!=='talk'){s.restShoulder=choice==='shoulder';s.restStyle??=s.restAppearance==='body'?'lying':'seated';}
  syncActivityMenus();s.restRootY={};s.restContactLocked={};s.restCoverFitted=null;s.shoulderSolution=null;
  if(s.action==='rest')s.actionTime=.65;
  return true;
 }
 function playAction(action,partner){
  if(anyActivityLocked(session))return Promise.resolve(false);
  if(partner&&!setRestPartner(partner))return Promise.resolve(false);
  if(!session||!['hug','kiss','goodnightKiss','rest'].includes(action))return Promise.resolve(false);
  if(action==='goodnightKiss'&&session.restBodies){
   for(const body of session.restBodies)body.dispose();
   session.restBodies=null;
   session.disposeNightwear=sceneActors(session).map(applyNightwear);
   session.restCoverFitted=null;
  }
  const s=session;s.pending?.resolve(false);s.action=action;s.actionTime=0;s.duration=action==='rest'?2.8:action==='goodnightKiss'?3.6:5.1;s.phase=action;
  return new Promise(resolve=>{s.pending={resolve};});
 }
 function skip(){const s=session;if(!s?.pending)return;s.actionTime=s.duration;if(s.action==='rest'&&s.restAppearance==='body')prepareRestBodies(s);poseCouple(s,s.action,s.actionTime);const resolve=s.pending.resolve;s.pending=null;if(s.action!=='rest'){s.action=null;s.phase='conversation';}resolve(true);}
 function pose(choice){if(!session)return;session.phase=choice;if(choice==='rest'){session.action='rest';session.actionTime=3;}else if(choice==='conversation'){session.action=null;session.actionTime=0;}}
 return {begin,end,cancel,update,actionAudio,resetView,openActivityControls(name){if(session?.activityPanel){session.activityPanel.open=true;session.activityDock?.show();session.frameActivityPending=true;session.selectActivityActor?.(name);session.activityPanel.scrollIntoView({block:'nearest'});}},setRestAppearance,setRestChoice,setRestPartner,setRestDuvetVisible,setActorRest,setActorRestHands,setActorKnees,setActorRestMotion,setRestDragActor,playAction,play:playAction,skip,pose,onCancel:callback=>{cancelHandlers.add(callback);return()=>cancelHandlers.delete(callback);},get active(){return !!session;},getDiagnostics:()=>session?{active:true,party:session.party,participants:sceneActors(session).map(a=>a.userData.name),windowTrimHidden:session.activityWindowTrim?.every(([o])=>!o.visible),windowTrimCount:session.activityWindowTrim?.length,outsideActorsHidden:session.hidden.every(([o])=>!o.visible)&&!session.player.visible,outsideObjectsCount:session.hidden.length,phase:session.phase,action:session.action,actionTime:session.actionTime,doorClosed:session.roomDoor?.position.x===0,shoulderClearance:session.shoulderClearance,restTalk:!!session.restTalk,restHold:!!session.restHold,orbit:session.orbit?{yaw:session.orbit.yaw,pitch:session.orbit.pitch,distance:session.orbit.distance,focus:session.orbit.focus.toArray()}:null,restStyle:session.restStyle||'lying',restShoulder:session.restShoulder!==false,bedContact:session.bedContact,restAppearance:session.restAppearance||"nightwear",bodyModels:session.restBodies?.map(b=>b.info.appearanceVersion)||[],restCover:session.restCoverFitted,duvetVisible:session.duvet?.visible,duvetSpec:session.duvetSpec,duvetCoverage:session.duvetCoverage,duvetFootEnvelopes:session.duvetFootEnvelopes,duvetFootUnion:session.duvetFootUnion,spouses:coupleRigDiagnostics(session)}:{active:false}};
}



