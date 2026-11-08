import {turnForTravel} from './locomotion.js';
import {activityLocked,anyActivityLocked} from './activity-edit-lock.js';
import {applyFacialPresence} from './character-polish.js';
import {createActivityConversation} from './activity-conversation.js';
import {supportMotionSettings} from './activity-playback.js';
import {createDancePractice} from './dance-practice.js';
import {createActivityProp} from './activity-prop.js';
import {supportedStance,supportedMotionOffsets,applyActivityPose,activityBaseSettings,trackActivityGaze,faceActivityGroup} from './supported-activity-motion.js';
import {FAMILY_ADULTS,washParticipants,washingPair,partyForActors} from './family-party.js';
import {createActivityDock,activityGroup,activityActorTabs,organizeActorControls} from './activity-interface.js';
import {ACTIVITY_STANCES,ACTIVITY_MOTIONS,ACTIVITY_HANDS,ACTIVITY_KNEES,stanceMotion} from './activity-options.js';
import {applySupportedKneeMotion,applyFloorRest,applySelfHands,beginWallSupport,finishWallSupport} from './activity-support.js';
import {supportLongSitHands} from './long-sit.js';
import {applyHandGrip,longSitPoseOffsets,applyHeadNeckMotion,applySupportedLowering,poseSliders,alignReachWrist,REACH_DISTANCE,applyLocalMotion,isLocalMotion,motionRegionControl,motionSpeedControl} from './independent-pose-controls.js';
import {breathControls,createIndependentActionAudio} from './independent-action-audio.js';
import {changeWashPosition} from './wash-position.js';
import {upperBodyObstacles} from './contact-safety.js';
import {applyMichaelPOV,facePartner,rememberFaceForward,trackMutualGaze} from './couple-pose-helper.js';
import {updateSharedBodyWash,washHand} from './paired-wash-motion.js';
import {createWashChoice,WASH_CHOICES} from './bathroom-choice.js';
import * as THREE from './vendor/three.module.js';
import {createFamilyActivityPerformer} from './family-activities.js';
import {createBathrobe} from './bathrobe.js';
import {rigBone,poseArm,turnJointWorld,relaxHand} from './couple-pose-helper.js';

const smooth=t=>{t=THREE.MathUtils.clamp(t,0,1);return t*t*(3-2*t);};
export function createBathroomLife({getRoot,getPlayer,camera,animate,setBusy,onFinish,sound,getApproachPath,getApproachBlocker,onSaveSnapshot,allowBackground=false,appearanceFactory=createBathrobe,createActor=()=>null}){
 let session=null;let drag=null;let failureMessage='';const performer=createFamilyActivityPerformer();
 const style=document.createElement('style');style.textContent='body.bathroom-active #free-life-hud,body.bathroom-active #exploration-toolbar,body.bathroom-active #household-toggle,body.bathroom-active #hud,body.bathroom-active #interaction,body.bathroom-active #minimap,body.bathroom-active #quest,body.bathroom-active .orbit-toolbar{visibility:hidden}';document.head.append(style);
 const panel=document.createElement('section');panel.id='bathroom-progress';panel.hidden=true;
 panel.style.cssText='position:fixed;bottom:20px;right:20px;width:300px;z-index:80;background:#17343ced;color:#eee8d6;padding:12px 16px;box-sizing:border-box;max-width:calc(100vw - 32px);border:1px solid #b6ac84;border-radius:12px;min-width:260px;text-align:center;font:15px sans-serif';
 const label=document.createElement('p'),button=document.createElement('button');button.textContent='提早結束（Esc）';const viewButton=document.createElement('button');viewButton.textContent='近看 / 返回';const hint=document.createElement('small');hint.textContent='近看時：拖曳旋轉 360° · 滾輪縮放';hint.style.cssText='display:block;margin-top:10px;opacity:.8';panel.append(label,viewButton,button,hint);viewButton.onclick=()=>{if(session){session.observing=!session.observing;setBusy(session.observing||session.actor===getPlayer()||session.partner?.actor===getPlayer());document.body.classList.toggle('bathroom-active',session.observing);}};document.body.append(panel);button.onclick=()=>end(false);
 const activityDock=createActivityDock(panel,camera);
 const choiceBox=document.createElement('div');choiceBox.hidden=true;choiceBox.style.cssText='margin:10px 0;max-height:55vh;overflow:auto';
 const choiceTitle=document.createElement('p');choiceTitle.textContent='選擇下一個動作';choiceBox.append(choiceTitle);
 const povButton=document.createElement('button');
 povButton.type='button';povButton.textContent='Michael 第一身視角';
 povButton.onclick=()=>{if(session?.partner){session.michaelPOV=!session.michaelPOV;view(session);}};
 choiceBox.append(povButton,createActivityConversation(()=>washParticipants(session).map(p=>p.actor.userData.name)));
 const saveButton=document.createElement('button'),saveStatus=document.createElement('span');
 saveButton.type='button';saveButton.textContent='儲存遊戲進度';saveStatus.setAttribute('role','status');
 saveButton.onclick=async()=>{
  const s=session;
  if(!s?.partner||s.time<7||s.time>=16||s.savingSnapshot)return;
  const {time,independent,positionOffsets,closeYaw,closePitch,closeDistance,keepMutualGaze,mouseCamera,michaelPOV}=s;
  s.savingSnapshot=true;saveButton.disabled=true;saveStatus.textContent='儲存中…';
  try{
   const saved=await onSaveSnapshot?.({version:1,party:s.party,lead:s.actor.userData.name,time,animationTime:s.lastAnimationTime,
    independent,positionOffsets,closeYaw,closePitch,closeDistance,keepMutualGaze,mouseCamera,michaelPOV,choice:s.choice.state,activityLocks:s.activityLocks,activityProp:s.activityProp,practice:s.practice,activeWashPartner:s.activeWashPartner});
   if(session===s)saveStatus.textContent=saved||'儲存失敗。';
  }catch{
   if(session===s)saveStatus.textContent='儲存失敗，請再試。';
  }finally{s.savingSnapshot=false;}
 };
 const saveToolbar=document.createElement('div');
 saveToolbar.hidden=true;
 saveToolbar.dataset.activitySave='shower';saveToolbar.style.cssText='position:fixed;left:12px;bottom:12px;z-index:180;max-width:calc(100vw - 24px);background:#122d36;padding:8px;border-radius:10px;color:#eee8d6';
 if(onSaveSnapshot){
  saveToolbar.append(saveButton,saveStatus);
  document.body.append(saveToolbar);
 }
 const washPresets=activityGroup('共同行動與沖洗流程');choiceBox.append(washPresets);
 const pairChoice=document.createElement('select');pairChoice.setAttribute('aria-label','清洗互動對象');pairChoice.onchange=()=>{if(!session)return;session.activeWashPartner=pairChoice.value;session.washPairContext?.backQuery?.geometry.dispose();session.washPairContext?.supportQuery?.geometry.dispose();session.washPairContext=null;captureChoicePose(session);};washPresets.append(pairChoice);
 const choiceButtons=[];
 for(const [id,text] of [...Object.entries(WASH_CHOICES),['continue','持續進行'],['stop','停止動作'],['auto','自動流程'],['finish','抹乾並結束']]){
  const b=document.createElement('button');b.textContent=text;b.type='button';b.dataset.washAction=id;b.style.cssText='padding:8px;margin:3px;min-height:40px';b.onclick=()=>selectWashAction(id);washPresets.append(b);choiceButtons.push([id,b]);
 }
 const independentPanel=document.createElement('fieldset');
 const independentTitle=document.createElement('legend');
 independentTitle.textContent='獨立動作';
 independentPanel.append(independentTitle);
 const mutualGaze=document.createElement('button');
 mutualGaze.type='button';mutualGaze.textContent='保持對望';
 mutualGaze.onclick=()=>{if(session?.partner&&!anyActivityLocked(session))session.keepMutualGaze=!session.keepMutualGaze;};
 independentPanel.append(mutualGaze);
 const mouseCamera=document.createElement('button');
 mouseCamera.type='button';mouseCamera.textContent='滑鼠鏡頭模式';
 mouseCamera.title='開啟後左鍵拖鏡；右鍵拖鏡隨時可用';
 mouseCamera.onclick=()=>{
  if(!session?.partner)return;
  session.mouseCamera=!session.mouseCamera;
  mouseCamera.setAttribute('aria-pressed',String(session.mouseCamera));
 };
 independentPanel.append(mouseCamera);
 const independentControls=[];
 const jointPanels=new Map();
 const speedControls=[];
 const actionAudio=createIndependentActionAudio();
 const practice=createDancePractice({camera,getRoot,createActor,getNames:()=>washParticipants(session).map(p=>p.actor.userData.name),getState:()=>session?.practice,setState:v=>{if(session)session.practice=v;},onOpen:()=>{actionAudio.close();drag=null;}});
 const propTool=createActivityProp({camera,getActor:()=>washParticipants(session).find(p=>p.actor.userData.name==='Michael')?.actor,getState:()=>session?.activityProp,setState:v=>{if(session)session.activityProp=v;},isActive:()=>!!session?.partner&&session.time>=7&&session.time<16});
 const actorPanels=[];
 const columns=document.createElement('div');
 columns.style.cssText='display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px';
 independentPanel.append(columns);
 for(const name of FAMILY_ADULTS){
  const column=document.createElement('section'),heading=document.createElement('strong');
  heading.textContent=name;column.append(heading);columns.append(column);actorPanels.push({name,panel:column});
  const jointPanel=poseSliders(name,(bone,value)=>{
   const s=session;
   if(!s?.partner||s.time<7||s.time>=16||(activityLocked(s,name)||(anyActivityLocked(s)&&!s.independent)))return;
   s.choice.select('stop',s.time);
   s.choiceBlend=null;
   const settings=(s.independent??={})[name]??={};
   (settings.joints??={})[bone]=value;
   if(bone.startsWith('neck')||['Spine','Spine2','Spine:side','backPitch','backRoll','backYaw','pelvisPitch','pelvisRoll','pelvisYaw','headYaw','headPitch','headForward','headRoll','headYawAmplitude'].includes(bone)){s.keepMutualGaze=false;const offset=(s.positionOffsets??={})[name]??={x:0,z:0,yaw:0};offset.headYaw=0;offset.headPitch=0;}
   update(0,(s.lastAnimationTime??0)-(s.animationOffset??0));
  });
  jointPanels.set(name,jointPanel);
  const dance=document.createElement('button');dance.type='button';dance.textContent='舞蹈及步法練習';dance.setAttribute('aria-label',name+' 舞蹈及步法練習');dance.onclick=()=>{if(session?.partner&&session.time>=7&&session.time<16)practice.open(name);};column.append(dance);const supportHint=document.createElement('p');supportHint.textContent='全身：包含雙腳平移。臀部：骨盆帶動腿部；跪坐前後以腳掌支撐，膝腿小幅配合。腰部：以腰背弧度為主，上身小幅平衡。手動調節會更新支點。';column.append(supportHint);
  if(name==='Michael')column.append(propTool.controls);
  column.append(breathControls(name,actionAudio,()=>!!session?.partner),jointPanel);
  for(const [key,title,options] of [
   ['motion','持續動作',ACTIVITY_MOTIONS],
   ['stance','姿勢',ACTIVITY_STANCES],
   ['hands','手部',ACTIVITY_HANDS],
   ['knees','屈膝程度',ACTIVITY_KNEES]
  ]){
   const field=document.createElement('label');
   field.textContent=title+' ';
   field.style.display='block';
   const select=document.createElement('select');
   select.style.maxWidth='100%';select.setAttribute('aria-label',name+' '+title);
   for(const [value,text] of options)select.add(new Option(text,value));
   select.onchange=()=>{
    const s=session;
    if(!s?.partner||s.time<7||s.time>=16||(activityLocked(s,name)||(anyActivityLocked(s)&&!s.independent)))return;
    s.choice.select('stop',s.time);
    s.choiceBlend=null;
    const settings=(s.independent??={})[name]??={};
    settings[key]=select.value;
    if(key==='stance'&&stanceMotion[select.value])settings.motion=stanceMotion[select.value];
    if(key==='stance'&&['longSit','lotus','wallSupport'].includes(select.value)){settings.motion='still';settings.region??='whole';settings.joints??={};jointPanel.setPoseOffsets(settings.joints);}
    update(0,(s.lastAnimationTime??0)-(s.animationOffset??0));
   };
   field.append(select);
   column.append(field);
   independentControls.push({name,key,select});
  }
  const squatMotion=document.createElement('div');
  for(const [motion,label] of [['vertical','超低位寬蹲：自動上下'],['forward','超低位寬蹲：自動前後'],['still','停止自動移動']]){
   const button=document.createElement('button');button.type='button';button.textContent=label;
   button.onclick=()=>{
    const s=session;if(!s?.partner||s.time<7||s.time>=16||(activityLocked(s,name)||(anyActivityLocked(s)&&!s.independent)))return;
    s.choice.select('stop',s.time);s.choiceBlend=null;
    const settings=(s.independent??={})[name]??={};
    if(motion!=='still'){settings.stance='crouchWideUltra';settings.region='whole';}
    settings.motion=motion;
    update(0,(s.lastAnimationTime??0)-(s.animationOffset??0));
   };
   squatMotion.append(button);
  }
  column.append(squatMotion);
  const region=motionRegionControl(name,value=>{
   const s=session;
   if(!s?.partner||s.time<7||s.time>=16||(activityLocked(s,name)||(anyActivityLocked(s)&&!s.independent)))return;
   s.choice.select('stop',s.time);
   s.choiceBlend=null;
   const settings=(s.independent??={})[name]??={};
   settings.region=value;
  });
  jointPanel.append(region.label);
  independentControls.push({name,key:'region',select:region.select});
  for(const [key,direction,amplitude] of [['speed','上下'],['forwardSpeed','前後'],['lateralSpeed','左右'],['verticalAmplitude','上下',true],['forwardAmplitude','前後',true]]){
   const control=motionSpeedControl(name,value=>{
    const s=session;
    if(!s?.partner||s.time<7||s.time>=16||(activityLocked(s,name)||(anyActivityLocked(s)&&!s.independent)))return;
    const settings=(s.independent??={})[name]??={};
    settings[key]=value;
   },1,direction,amplitude);
   speedControls.push({name,key,control});
   jointPanel.append(control.label);
  }
  organizeActorControls(column,jointPanel,name);
 }
 const selectActorTab=activityActorTabs(columns,actorPanels,{getSession:()=>session,onLock:()=>{drag=null;selectActorTab.refreshLocks();},isBlocked:s=>anyActivityLocked(s)&&!s?.independent});
 choiceBox.prepend(independentPanel);
 function applyIndependentPose(participant,settings,time){
  const actor=participant.actor;
  // Idle clips animate Bip01 (an Object3D, not a Bone) as well as joints.
  // A stable manual-activity base prevents unrelated chest/foot drift.
  if(!participant.independentRigRest){participant.independentRigRest=[];actor.userData.model.traverse(o=>{if(o.isBone||o.name==='Bip01')participant.independentRigRest.push([o,o.quaternion.clone(),o.position.clone()]);});}
  for(const [o,q,p] of participant.independentRigRest){o.quaternion.copy(q);o.position.copy(p);}
  actor.updateMatrixWorld(true);
  // Restore a stable upright root before composing a floor pose each frame.
  actor.rotation.set(0,(participant.baseYaw??(session.pairYaw+(participant===session?0:Math.PI)))+(session.positionOffsets?.[actor.userData.name]?.yaw??0),0);actor.updateMatrixWorld(true);
  participant.wallSupport=null;
  if(settings?.stance==='wallSupport'){
   const third=participant===session.extras?.[0];
   const point=session.room.localToWorld(new THREE.Vector3(third?-1.20:-2.5025,0,third?-.9875:participant===session?-2.10:-1.32));
   const normal=new THREE.Vector3(third?0:1,0,third?-1:0).transformDirection(session.room.matrixWorld);
   actor.position.copy(actor.parent.worldToLocal(point.clone().addScaledVector(normal,.44)));
   const offset=session.positionOffsets?.[actor.userData.name];
   if(offset){actor.position.x+=offset.x??0;actor.position.z+=offset.z??0;actor.position.y+=offset.y??0;}
   actor.rotation.set(0,(third?0:-Math.PI/2)+(offset?.yaw??0),0);actor.updateMatrixWorld(true);
   participant.wallSupport=beginWallSupport(actor,point,normal,activityBaseSettings(settings),time);
  }else if(!applyFloorRest(actor,settings?.stance)){
   applySupportedLowering(actor,supportMotionSettings(activityBaseSettings(settings)),time);
  }
  applySupportedKneeMotion(actor,settings,time);
  if(settings?.stance!=='wallSupport')applySelfHands(actor,settings?.hands,time);
  const reach=REACH_DISTANCE[settings?.hands];
  if(reach&&settings?.stance!=='wallSupport'){
   actor.updateMatrixWorld(true);
   const local=(x,y,z)=>actor.localToWorld(new THREE.Vector3(x,y,z));
   const height=actor.worldToLocal(rigBone(actor,'Spine2').getWorldPosition(new THREE.Vector3())).y-.15;
   if(reach){
    for(const [side,sign] of [['L',1],['R',-1]]){
     poseArm(actor,side,local(sign*.23,height,reach),1,local(sign*.38,height-.22,.15),{maxReach:.85,hinge:true});
     alignReachWrist(actor,side);
    }
   }
  }

  if(settings?.stance==='wallSupport')finishWallSupport(actor,participant.wallSupport);
  applyActivityPose(actor,{...settings,joints:supportedStance(settings?.stance)?supportedMotionOffsets(actor.userData.name,settings,time):settings?.joints},time);

  if(['longSit','lotus'].includes(settings?.stance))supportLongSitHands(actor,settings.joints,settings.hands,settings.stance==='lotus');
 }
 const positionToggle=document.createElement('button');positionToggle.textContent='調整站位';positionToggle.type='button';choiceBox.append(positionToggle);
 const positionBox=document.createElement('div');positionBox.hidden=true;choiceBox.append(positionBox);
 const positionActor=document.createElement('select');positionActor.setAttribute('aria-label','調整站位角色');for(const name of FAMILY_ADULTS){const o=document.createElement('option');o.value=name;o.textContent=name;positionActor.append(o);}positionBox.append(positionActor);selectActorTab.onSelect=name=>{positionActor.value=name;};let positionMode='move';for(const [mode,text] of [['move','移動角色'],['rotate','旋轉角色'],['head','調整頭部'],['headPivot','以頭位旋轉'],['roll','沿身自轉'],['lift','升降角色']]){const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=()=>{positionMode=mode;positionStatus.textContent=mode==='move'?'拖動角色：左右移動、前後移動':'拖動角色：水平拖曳旋轉 360°';};positionBox.append(b);}const moveHelp=document.createElement('p');moveHelp.textContent='選擇移動或旋轉，再拖動角色。移動模式亦可用方向鍵。Shift＋拖曳亦可旋轉；空白處可轉鏡頭。';moveHelp.style.fontSize='12px';positionBox.append(moveHelp);
 const positionStatus=document.createElement('p');positionStatus.style.fontSize='12px';positionBox.append(positionStatus);
 positionToggle.onclick=()=>{positionBox.hidden=!positionBox.hidden;positionToggle.ariaExpanded=String(!positionBox.hidden);};
 for(const [id,text] of [['reset','重設站位']]){const b=document.createElement('button');b.type='button';b.textContent=text;b.style.cssText='padding:8px;margin:3px';b.onclick=()=>adjustPosition(positionActor.value,id);positionBox.append(b);}
 function adjustPosition(name,command){
  const s=session;if(!s?.partner||s.time<7||s.time>=16||(activityLocked(s,name)||(anyActivityLocked(s)&&!s.independent)))return false;
  const actor=washParticipants(s).map(p=>p.actor).find(a=>a.userData.name===name);if(!actor)return false;
  s.positionOffsets??={};const old=s.positionOffsets[name]||{x:0,z:0,yaw:0},next=typeof command==='object'?{x:THREE.MathUtils.clamp(command.x,-100,100),z:THREE.MathUtils.clamp(command.z,-100,100),y:THREE.MathUtils.clamp(command.y??0,-100,100),headYaw:command.headYaw??0,headPitch:command.headPitch??0,pivotYaw:command.pivotYaw??0,roll:command.roll??0,yaw:Math.atan2(Math.sin(command.yaw),Math.cos(command.yaw))}:command==='reset'?changeWashPosition(old,command):{...old,...changeWashPosition(old,command)};
  s.choiceBlend=null;s.positionOffsets[name]=next;actor.rotation.y+=next.yaw-old.yaw;update(0,(s.lastAnimationTime??0)-(s.animationOffset??0));positionStatus.textContent=name+'：左右 '+Math.round(next.x*100)+' cm，前後 '+Math.round(next.z*100)+' cm，旋轉 '+Math.round(next.yaw*180/Math.PI)+'°';return true;
 }
 panel.append(choiceBox);panel.style.maxHeight='calc(100vh - 40px)';panel.style.overflowY='auto';
 function captureChoicePose(s){const poses=[];for(const a of washParticipants(s).map(p=>p.actor))a.traverse(o=>{if(o===a||o.isBone)poses.push([o,o.position.clone(),o.quaternion.clone()]);});s.choiceBlend={poses,time:0};}
 function selectWashAction(id){const s=session;if(!s?.partner||anyActivityLocked(s)||!s.choice.select(id,s.time))return false;s.independent=null;captureChoicePose(s);return true;}
 function blendChoice(s,dt){if(!s.choiceBlend)return;const b=s.choiceBlend;b.time+=dt;const weight=smooth(b.time/.65);for(const [o,p,q] of b.poses){o.position.lerpVectors(p,o.position.clone(),weight);o.quaternion.slerpQuaternions(q,o.quaternion.clone(),weight);}for(const p of washParticipants(s))p.actor.updateMatrixWorld(true);if(weight<1){s.sponge.visible=false;s.spongeLeft.visible=false;}else s.choiceBlend=null;}
 addEventListener('keydown',e=>{if(e.code!=='Escape'&&e.target?.closest?.('input,select,textarea,[contenteditable]'))return;if(practice.active)return;if(document.querySelector('[data-save-slots]'))return;if(session?.automatic&&session.actor===getPlayer()&&['Escape','KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)){end(false);return;}if(!session||!session.observing)return;
  const direction={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'forward',ArrowDown:'back'}[e.code];
  if(direction&&!positionBox.hidden&&positionMode==='move'&&!e.target.closest?.('input,select,textarea,[contenteditable]')){
   adjustPosition(positionActor.value,direction);
   e.preventDefault();e.stopImmediatePropagation();return;
  }
  if(e.code==='Escape'){e.preventDefault();e.stopImmediatePropagation();end(false);}else if(['KeyE','KeyJ','KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)){e.preventDefault();e.stopImmediatePropagation();}},true);
 // Capture scene drags before click navigation; the panel remains clickable.
 function pointerRay(e){const canvas=document.querySelector('canvas'),rect=canvas.getBoundingClientRect(),ray=new THREE.Raycaster();ray.setFromCamera(new THREE.Vector2((e.clientX-rect.left)/rect.width*2-1,1-(e.clientY-rect.top)/rect.height*2),camera);return ray;}
 addEventListener('pointerdown',e=>{
  if(!practice.active&&propTool.handlePointerDown(e))return;
  if(practice.active||!session?.observing||![0,2].includes(e.button)||e.target.closest('button,section,nav,select,input,summary,label'))return;
  if(e.button===0&&!session.mouseCamera&&!positionBox.hidden&&session.partner&&session.time>=7&&session.time<16){
   const candidates=[];for(const actor of washParticipants(session).map(p=>p.actor))actor.traverse(o=>{if(o.isSkinnedMesh&&o.visible){o.skeleton.update();o.boundingSphere=new THREE.Sphere(new THREE.Vector3(),10);candidates.push(o);}});
   const hit=pointerRay(e).intersectObjects(candidates,false)[0];
   if(hit){let actor=hit.object;while(actor&&!washParticipants(session).some(p=>p.actor===actor))actor=actor.parent;
    if(actor&&activityLocked(session,actor.userData.name)){e.preventDefault();e.stopImmediatePropagation();return;}
    if(actor){positionActor.value=actor.userData.name;const plane=new THREE.Plane(new THREE.Vector3(0,1,0),-hit.point.y),point=pointerRay(e).ray.intersectPlane(plane,new THREE.Vector3());
     const forward=camera.getWorldDirection(new THREE.Vector3());forward.y=0;forward.normalize();const right=forward.clone().cross(new THREE.Vector3(0,1,0)).normalize();const scale=camera.position.distanceTo(hit.point)*2*Math.tan(THREE.MathUtils.degToRad(camera.fov)/2)/innerHeight;drag={kind:'position',actor,plane,point,x:e.clientX,y:e.clientY,forward,right,scale,start:{...(session.positionOffsets?.[actor.userData.name]||{x:0,z:0,yaw:0})},mode:e.shiftKey?'rotate':positionMode};e.preventDefault();e.stopImmediatePropagation();return;
    }
   }
  }
  drag={x:e.clientX,y:e.clientY};view(session);e.preventDefault();e.stopImmediatePropagation();
 },true);
 addEventListener('pointermove',e=>{
  if(!practice.active&&propTool.handlePointerMove(e))return;
  if(!drag||!session?.observing)return;
  if(drag.kind==='position'&&activityLocked(session,drag.actor.userData.name)){drag=null;return;}
  if(drag.kind==='position'){
   const next={...drag.start},dx=e.clientX-drag.x,dy=e.clientY-drag.y;
   if(drag.mode==='rotate')next.yaw+=dx*.008;
   else if(drag.mode==='head'){next.headYaw=THREE.MathUtils.clamp((next.headYaw??0)+dx*.008,-.65,.65);next.headPitch=THREE.MathUtils.clamp((next.headPitch??0)+dy*.008,-.45,.45);}
   else if(drag.mode==='headPivot')next.pivotYaw=(next.pivotYaw??0)+dx*.012;
   else if(drag.mode==='roll')next.roll=Math.atan2(Math.sin((drag.start.roll??0)+dx*.012),Math.cos((drag.start.roll??0)+dx*.012));
   else if(drag.mode==='lift')next.y=(next.y??0)-dy*drag.scale;
   else{const delta=drag.right.clone().multiplyScalar((e.clientX-drag.x)*drag.scale).addScaledVector(drag.forward,(drag.y-e.clientY)*drag.scale);const parent=drag.actor.parent,local=parent.worldToLocal(delta.clone()).sub(parent.worldToLocal(new THREE.Vector3()));next.x+=local.x;next.z+=local.z;}
   adjustPosition(drag.actor.userData.name,next);e.preventDefault();e.stopImmediatePropagation();return;
  }
  session.closeYaw=(session.closeYaw??.107)-(e.clientX-drag.x)*.009;session.closePitch=THREE.MathUtils.clamp((session.closePitch??.035)+(e.clientY-drag.y)*.007,-.65,.85);session.yaw-=(e.clientX-drag.x)*.009;session.pitch=THREE.MathUtils.clamp(session.pitch+(e.clientY-drag.y)*.007,-.12,1.2);drag={x:e.clientX,y:e.clientY};view(session);e.preventDefault();e.stopImmediatePropagation();
 },true);
 addEventListener('pointerup',e=>{if(propTool.handlePointerUp(e))return;if(drag){drag=null;e.preventDefault();e.stopImmediatePropagation();}},true);
 addEventListener('pointercancel',e=>{propTool.handlePointerUp(e);drag=null;},true);
 addEventListener('blur',()=>{drag=null;});
 addEventListener('contextmenu',e=>{if(session?.observing&&e.target.matches('canvas'))e.preventDefault();},true);
 addEventListener('wheel',e=>{if(!session?.observing||e.target.closest('section'))return;session.closeDistance=THREE.MathUtils.clamp((session.closeDistance??1.12)*Math.exp(e.deltaY*.001),.6,2.8);view(session);session.distance=THREE.MathUtils.clamp(session.distance*Math.exp(e.deltaY*.001),1.6,7);e.preventDefault();e.stopImmediatePropagation();},{capture:true,passive:false});
 function view(s){for(const o of s.viewOccluders||[])o.visible=true;s.viewOccluders=[];if(!s.observing)return;const mic=s.actor.userData.name==='Michael'?s.actor:s.partner?.actor;povButton.setAttribute('aria-pressed',String(!!s.michaelPOV));if(s.michaelPOV&&mic&&s.time>=7&&s.time<16&&applyMichaelPOV(camera,mic)){hint.textContent='Michael 第一身視角';return;}const privateShower=s.kind==='shower'&&s.time>=3&&s.time<24.7;if(privateShower&&s.showerAppearance){const n=s.showerAppearance.neckHeight+(s.focusOffset??0);const focus=s.actor.localToWorld(new THREE.Vector3(0,n+.02,0));const pairOffset=s.partner?washParticipants(s).reduce((sum,p)=>sum.add(p.actor.getWorldPosition(new THREE.Vector3())),new THREE.Vector3()).multiplyScalar(1/washParticipants(s).length).sub(s.actor.getWorldPosition(new THREE.Vector3())):new THREE.Vector3();focus.add(pairOffset);const d=s.closeDistance??1.12,yaw=s.closeYaw??.107,pitch=s.closePitch??.035;camera.position.copy(s.actor.localToWorld(new THREE.Vector3(Math.sin(yaw)*Math.cos(pitch)*d,n+.02+Math.sin(pitch)*d,Math.cos(yaw)*Math.cos(pitch)*d))).add(pairOffset);camera.lookAt(focus);const ray=new THREE.Raycaster(camera.position,focus.clone().sub(camera.position).normalize(),0,camera.position.distanceTo(focus));for(const [o,original,cutaway] of s.cutaway)o.material=ray.intersectObject(o,false).length?cutaway:original;s.door.material=ray.intersectObject(s.door,false).length?s.glass:s.originalMaterial;const signature=camera.position.toArray().concat(focus.toArray()).map(n=>n.toFixed(3)).join(',');if(signature===s.occlusionSignature){for(const o of s.cachedOccluders||[])o.visible=false;s.viewOccluders=[...(s.cachedOccluders||[])];hint.textContent='拖曳旋轉 360° · 上下拖曳調角度 · 滾輪縮放';return;}s.occlusionSignature=signature;for(const offset of Array.from({length:9},(_,i)=>Array.from({length:13},(_,j)=>[(i-4)*.1,(j-8)*.1])).flat()){const point=s.actor.localToWorld(new THREE.Vector3(offset[0],n+offset[1],0)),distance=camera.position.distanceTo(point);const sight=new THREE.Raycaster(camera.position,point.sub(camera.position).normalize(),0,distance-.12);for(const hit of sight.intersectObjects(s.occlusionCandidates||(s.occlusionCandidates=(()=>{const items=[];getRoot().traverse(o=>{if(o.isMesh&&!o.isSkinnedMesh)items.push(o);});return items;})()),false)){const o=hit.object;if(!o.visible||o.material?.transparent&&o.material.opacity<.2)continue;let own=false;for(let parent=o;parent;parent=parent.parent)if(washParticipants(s).some(p=>p.actor===parent)||parent===s.effects)own=true;if(!own){o.visible=false;s.viewOccluders.push(o);}}}s.cachedOccluders=[...s.viewOccluders];hint.textContent='拖曳旋轉 360° · 上下拖曳調角度 · 滾輪縮放';return;}if(privateShower){const side=-1;camera.position.set(s.centre.x-side*3.6,1.9,s.centre.z+.55);camera.lookAt(s.centre.x-side*.64,1.25,s.centre.z);hint.textContent='浴室使用中 · 關門沖洗，完成後返回車廂';return;}hint.textContent='近看時：拖曳旋轉 360° · 滾輪縮放';const focus=s.actor.position.clone();focus.y+=1.05;const d=s.distance;camera.position.set(focus.x+Math.sin(s.yaw)*Math.cos(s.pitch)*d,focus.y+Math.sin(s.pitch)*d,focus.z+Math.cos(s.yaw)*Math.cos(s.pitch)*d);camera.lookAt(focus);}
 function end(completed){const s=session;if(!s)return;practice.close();s.washPairContext?.backQuery?.geometry.dispose();s.washPairContext?.supportQuery?.geometry.dispose();activityDock.update(false);actionAudio.close();propTool.dispose();for(const [joint,q,p] of s.proceduralBase||[]){joint.quaternion.copy(q);joint.position.copy(p);}session=null;drag=null;s.backQuery?.geometry.dispose();s.supportQuery?.geometry.dispose();for(const o of s.viewOccluders||[])o.visible=true;for(const [o,visible] of s.hiddenParts)o.visible=visible;for(const [o,m,c] of s.cutaway){o.material=m;c.dispose();}for(const p of washParticipants(s)){performer.disposeActor(p.actor);p.robe?.dispose();p.showerAppearance?.dispose();p.actor.position.copy(p.position);p.actor.quaternion.copy(p.quaternion);p.actor.visible=p.visible;animate(p.actor,0,0);}for(const [o,pos] of s.doorParts)o.position.copy(pos);s.door.material=s.originalMaterial;s.door.visible=s.doorVisible;s.glass.dispose();s.effects.removeFromParent();s.effects.traverse(o=>{o.geometry?.dispose();if(o.material)o.material.dispose();});camera.position.copy(s.viewPosition);camera.quaternion.copy(s.viewQuaternion);panel.hidden=true;saveToolbar.hidden=true;document.body.classList.remove('bathroom-active');sound?.('water-stop');if(s.observing||s.actor===getPlayer()||s.partner?.actor===getPlayer())setBusy(false);onFinish(completed,s.kind,s.actor,s.partner?.actor,(s.extras||[]).map(p=>p.actor));}
 function start(kind,selectedActor=getPlayer(),{automatic=false,partner=null,extras=[],snapshot=null}={}){
  failureMessage='';if(session){failureMessage=session.actor.userData.name+' 正使用浴室，請等佢完成。';return false;}const root=getRoot(),actor=selectedActor,room=root.getObjectByName(kind==='shower'?'private-shower-enclosure':'private-wc-enclosure');if(!room){failureMessage='請先到巴士下層浴室。';return false;}
  const companions=[partner,...extras].filter(Boolean),actors=[actor,...companions];
  if(companions.length&&(kind!=='shower'||actors.length>3||new Set(actors).size!==actors.length||!actors.some(a=>a.userData.name==='Michael')||actors.some(a=>!FAMILY_ADULTS.includes(a.userData.name)||a.parent!==actor.parent||!a.visible))){failureMessage='所選角色需要一齊喺下層車廂。';return false;}
  root.updateMatrixWorld(true);const side=kind==='shower'?-1:1,door=room.getObjectByName('opaque-closed-sliding-privacy-door');const doorParts=room.children.filter(o=>o===door||/door-flush-label|privacy-door-handle/.test(o.name));
  const centre=room.localToWorld(new THREE.Vector3(kind==='shower'?-1.65:1.9,0,-1.7));root.worldToLocal(centre);
  const approachPoint=new THREE.Vector3(kind==='shower'?-.50:centre.x-side*1.11,actor.position.y,-1.7);
  const entryPath=[[approachPoint.x,approachPoint.z]];
  const approach=!snapshot&&getApproachPath?getApproachPath(actor,approachPoint,companions):entryPath;if(!approach||(!approach.length&&actor.position.distanceTo(approachPoint)>.15)||(approach.length&&Math.hypot(approach.at(-1)[0]-approachPoint.x,approach.at(-1)[1]-approachPoint.z)>.15)){const blocker=getApproachBlocker?.(actor,approachPoint);failureMessage=blocker?blocker+' 企近浴室入口。請先讓開入口，或揀佢先用。':'去浴室嘅路暫時受阻，請等家人行過再試。';return false;}
  const companionPaths=companions.map(p=>!snapshot&&getApproachPath?getApproachPath(p,approachPoint,actors.filter(a=>a!==p)):entryPath);
  for(let i=0;i<companions.length;i++){const path=companionPaths[i],p=companions[i];if(!path||(!path.length&&p.position.distanceTo(approachPoint)>.15)||(path.length&&Math.hypot(path.at(-1)[0]-approachPoint.x,path.at(-1)[1]-approachPoint.z)>.15)){failureMessage=p.userData.name+' 去浴室嘅路暫時受阻。';return false;}}
  const effects=new THREE.Group();effects.name='bathroom-running-water';root.add(effects);
  const privacy=new THREE.Mesh(new THREE.BoxGeometry(.07,1.40,1.44),new THREE.MeshStandardMaterial({color:'#748e81',roughness:.7}));privacy.position.set(centre.x-side*.64,.70,-1.7);effects.add(privacy);
  const towel=new THREE.Mesh(new THREE.PlaneGeometry(1,1,32,4),new THREE.MeshStandardMaterial({color:'#e2dac7',roughness:1,side:THREE.DoubleSide}));towel.name='bath-towel';effects.add(towel);towel.visible=false;
  const drops=[];for(let i=0;i<22;i++){const o=new THREE.Mesh(new THREE.CylinderGeometry(.003,.003,.12,4),new THREE.MeshBasicMaterial({color:'#b9dedf',transparent:true,opacity:.55,depthWrite:false}));effects.add(o);drops.push(o);}
  const mist=[];for(let i=0;i<5;i++){const o=new THREE.Mesh(new THREE.SphereGeometry(1,10,7),new THREE.MeshBasicMaterial({color:'#d4e0db',transparent:true,opacity:.08,depthWrite:false}));effects.add(o);mist.push(o);}
  const glass=door.material.clone();glass.transparent=true;glass.opacity=.62;glass.depthWrite=false;glass.color.set('#a6b9ae');
  const cutaway=[];room.traverse(o=>{if(o.isMesh&&o!==door&&o.geometry?.type==='BoxGeometry'){const size=o.geometry.parameters;if(size.height>2||size.width>1&&size.depth>1){const old=o.material,c=old.clone();c.transparent=true;c.opacity=0;c.depthWrite=false;o.material=c;cutaway.push([o,old,c]);}}});
  const hiddenParts=doorParts.filter(o=>o!==door).map(o=>[o,o.visible]);if(kind==='shower')getRoot().traverse(o=>{if(o.userData.hideDuringCoupleActivity&&!hiddenParts.some(([part])=>part===o))hiddenParts.push([o,o.visible]);});for(const [o] of hiddenParts)o.visible=false;
  session={party:partyForActors(actors),entry:approachPoint.clone(),extras:[],hiddenParts,automatic,observing:!automatic,yaw:side<0?Math.PI/2:-Math.PI/2,pitch:.25,distance:3.2,cutaway,kind,actor,room,door,doorParts:doorParts.map(o=>[o,o.position.clone()]),centre,position:actor.position.clone(),quaternion:actor.quaternion.clone(),visible:actor.visible,viewPosition:camera.position.clone(),viewQuaternion:camera.quaternion.clone(),originalMaterial:door.material,doorVisible:door.visible,glass,effects,drops,mist,privacy,towel,robe:null,showerAppearance:null,approach:approach.map(p=>[...p]),returnPath:[[actor.position.x,actor.position.z],...approach.map(p=>[...p])].reverse(),time:0,seated:false,flushed:false,water:false,phase:approach.length?'approach':'enter'};
  if(partner){
   const slots=actors.length===3?[[-2.10,-2.05],[-1.28,-2.05],[-1.66,-1.22]]:[[-2.05,-2.02],[-1.60,-1.25]];
   const insideFor=i=>root.worldToLocal(room.localToWorld(new THREE.Vector3(slots[i][0],0,slots[i][1])));
   session.inside=insideFor(0);session.choice=createWashChoice();session.sharedWash=true;
   for(const a of actors)rememberFaceForward(a);
   const records=companions.map((a,i)=>{const towel2=towel.clone();towel2.geometry=towel.geometry.clone();towel2.material=towel.material.clone();towel2.name='partner-bath-towel-'+i;effects.add(towel2);const path=companionPaths[i];return {sharedWash:true,actor:a,position:a.position.clone(),quaternion:a.quaternion.clone(),visible:a.visible,observing:false,approach:path.map(p=>[...p]),returnPath:[[a.position.x,a.position.z],...path.map(p=>[...p])].reverse(),inside:insideFor(i+1),robe:null,showerAppearance:null,effects,towel:towel2,time:0,entered:!!snapshot};});
   session.partner=records[0];session.extras=records.slice(1);
   session.closeDistance=actors.length===3?2.65:1.9;session.closeYaw=Math.PI/2;session.focusOffset=-.25;
   session.pairYaw=Math.atan2(session.partner.inside.x-session.inside.x,session.partner.inside.z-session.inside.z);
   if(actors.length===3)for(const p of washParticipants(session))p.baseYaw=0;
   const sponge=new THREE.Mesh(new THREE.SphereGeometry(1,12,8),new THREE.MeshStandardMaterial({color:'#cdbb8a',roughness:1}));sponge.name='shared-wash-sponge';sponge.scale.set(.034,.012,.043);sponge.visible=false;effects.add(sponge);session.sponge=sponge;const spongeLeft=sponge.clone();spongeLeft.geometry=sponge.geometry.clone();spongeLeft.material=sponge.material.clone();spongeLeft.name='shared-wash-sponge-left';effects.add(spongeLeft);session.spongeLeft=spongeLeft;

  }
  if(snapshot&&session.partner){
   const {choice,animationTime,version,lead,...settings}=snapshot;
   Object.assign(session,settings,{choice:createWashChoice(choice),resumeAnimationTime:animationTime,approach:[],snapYaw:true});
   for(const p of washParticipants(session).slice(1)){p.approach=[];p.entered=true;}
  }
  pairChoice.replaceChildren();for(const p of washParticipants(session).filter(p=>p.actor.userData.name!=='Michael'))pairChoice.add(new Option(p.actor.userData.name,p.actor.userData.name));pairChoice.hidden=actors.length<3;pairChoice.value=session.activeWashPartner||pairChoice.options[0]?.value;session.activeWashPartner=pairChoice.value;
  selectActorTab.setAvailable(actors.map(a=>a.userData.name));
  for(const option of positionActor.options)option.hidden=!actors.some(a=>a.userData.name===option.value);positionActor.value=actor.userData.name;
  saveStatus.textContent='';
  saveToolbar.hidden=true;
  for(const [name,joints] of jointPanels)joints.setPoseOffsets(session.independent?.[name]?.joints);
  for(const {name,key,control} of speedControls)control.setValue(session.independent?.[name]?.[key]??1);
  panel.style.width=partner?'580px':'300px';choiceBox.hidden=!partner;setBusy(!automatic||actor===getPlayer());panel.hidden=false;if(!automatic)document.body.classList.add('bathroom-active');return true;
 }
 function followPath(s,path,dt,time){
  while(path.length&&Math.hypot(path[0][0]-s.actor.position.x,path[0][1]-s.actor.position.z)<.035)path.shift();
  if(!path.length)return false;
  const [x,z]=path[0],dx=x-s.actor.position.x,dz=z-s.actor.position.z,d=Math.hypot(dx,dz),speed=['Simon','Christina'].includes(s.actor.userData.name)?.82:1.05,step=Math.min(d,dt*speed*turnForTravel(s.actor,dx,dz,dt));
  s.actor.position.x+=dx/d*step;s.actor.position.z+=dz/d*step;animate(s.actor,step/Math.max(.001,dt)/2.8,time);
  view(s);return true;
 }
 function gesture(s,kind,time){
  const scale=(s.actor.userData.height||1.8)/1.8,phase=s.time,neck=s.actor.worldToLocal(rigBone(s.actor,'Neck').getWorldPosition(new THREE.Vector3()));
  for(const [i,hand] of ['L','R'].entries()){
   const side=hand==='L'?1:-1;let x=side*.13,y=1.13,z=.23;
   if(kind==='change'){y=1.20+.22*Math.sin(phase*1.8+i*.8);x=side*.17;}
   if(kind==='belt'){y=1.02+Math.sin(phase*2+i)*.025;x=side*(.055+.04*Math.sin(phase*1.5));z=.20;}
   if(kind==='dry'){y=(neck.y+.025+Math.sin(phase*3)*.008)/scale;x=side*.145;z=(neck.z+.075)/scale;}
   if(kind==='wash'){y=1.61+Math.sin(phase*2+i)*.018;x=side*.115;z=.17;}
   const target=s.actor.localToWorld(new THREE.Vector3(x*scale,y*scale,z*scale)),pole=s.actor.localToWorld(new THREE.Vector3(side*.45*scale,1.2*scale,.12));
   poseArm(s.actor,hand,target,kind==='wash'||kind==='dry'?1:.88,pole,{maxReach:.94,shoulder:2.2,elbow:2.3});
   if(kind==='wash'||kind==='dry'){
    const wrist=rigBone(s.actor,hand+' Hand'),finger=rigBone(s.actor,hand+' Finger2');
    const from=finger.getWorldPosition(new THREE.Vector3()).sub(wrist.getWorldPosition(new THREE.Vector3())).normalize();
    const toward=(kind==='dry'?new THREE.Vector3(-side*.08,.15,-1):new THREE.Vector3(-side*.12,.97,-.04)).normalize().applyQuaternion(s.actor.getWorldQuaternion(new THREE.Quaternion()));
    turnJointWorld(wrist,new THREE.Quaternion().setFromUnitVectors(from,toward));relaxHand(s.actor,hand,{curl:kind==='dry'?.35:.15});
   }
  }
  s.actor.updateMatrixWorld(true);
  if(kind==='dry'){
   const grip=side=>rigBone(s.actor,side+' Finger2').getWorldPosition(new THREE.Vector3());
   const y=neck.y+.025+Math.sin(phase*3)*.008;
   const points=[grip('L'),...[[.065,y,neck.z-.025],[0,y,neck.z-.062],[-.065,y,neck.z-.025]].map(v=>s.actor.localToWorld(new THREE.Vector3(...v))),grip('R')];
   const curve=new THREE.CatmullRomCurve3(points),positions=s.towel.geometry.attributes.position;
   s.towel.position.set(0,0,0);s.towel.quaternion.identity();
   for(let row=0;row<5;row++)for(let col=0;col<33;col++){
    const u=col/32,v=row/4,edge=Math.sin(Math.PI*u),p=curve.getPoint(u),tangent=curve.getTangent(u);
    // Gather the cloth at the grips, with shallow folds across its width.
    // All offsets vanish at the ends so the towel stays held by both hands.
    p.y+=(.5-v)*(.025+.045*Math.pow(edge,.6))-.009*edge*edge;
    const normal=new THREE.Vector3(-tangent.z,0,tangent.x).normalize();
    p.addScaledVector(normal,edge*(.003*Math.sin(u*Math.PI*8+v*2)+.002*Math.cos(v*Math.PI*2)));
    positions.setXYZ(row*33+col,...s.effects.worldToLocal(p).toArray());
   }
   positions.needsUpdate=true;s.towel.geometry.computeVertexNormals();s.towel.geometry.computeBoundingSphere();
  }
 }
 function mutualWash(s,time){
  const pair=washingPair(s);
  for(const p of washParticipants(s))if(!pair.includes(p))applySelfHands(p.actor,'scrub',time);
  if(washParticipants(s).length===3){
   const [washer,receiver]=pair,direction=receiver.actor.position.clone().sub(washer.actor.position);direction.y=0;const yaw=Math.atan2(direction.x,direction.z);
   if(s.time>=10){washer.actor.position.addScaledVector(direction,.24*smooth(s.time-10));washer.actor.rotation.y=yaw;receiver.actor.rotation.y=yaw;}
   else{washer.actor.rotation.y=yaw;receiver.actor.rotation.y=yaw+Math.PI;}
   washer.actor.updateMatrixWorld(true);receiver.actor.updateMatrixWorld(true);
  }
  if(s.time>=10){
   if(washParticipants(s).length===2){updateSharedBodyWash(s);return;}
   const ctx=s.washPairContext??={};Object.assign(ctx,{actor:pair[0].actor,partner:pair[1],time:s.time,choice:s.choice,effects:s.effects,sponge:s.sponge,spongeLeft:s.spongeLeft});
   updateSharedBodyWash(ctx);for(const key of ['washingNames','washRegion','handPose','handPoses','contactDistance','surfaceHit','balance'])s[key]=ctx[key];return;
  }
  s.handPoses=null;s.washRegion="手臂";if(s.spongeLeft)s.spongeLeft.visible=false;
  const participants=pair,turn=Math.floor((s.time-7)/3)%2,washer=participants[turn],receiver=participants[1-turn];
  // The main update has already evaluated each actor's idle animation once.
  // Do not layer solo head-washing and belt IK over the paired arm pose.
  const receiverNeck=receiver.actor.worldToLocal(rigBone(receiver.actor,'Neck').getWorldPosition(new THREE.Vector3()));
  poseArm(receiver.actor,'L',receiver.actor.localToWorld(new THREE.Vector3(.12,receiverNeck.y-.23,.32)),1,receiver.actor.localToWorld(new THREE.Vector3(.4,1.1,.15)),{maxReach:.93,shoulder:2.2,elbow:2.4});
  const receivingWrist=rigBone(receiver.actor,'L Hand'),receivingFinger=rigBone(receiver.actor,'L Finger2'),receivingElbow=rigBone(receiver.actor,'L Forearm');
  const receivingAxis=receivingWrist.getWorldPosition(new THREE.Vector3()).sub(receivingElbow.getWorldPosition(new THREE.Vector3())).normalize();
  const receivingFrom=receivingFinger.getWorldPosition(new THREE.Vector3()).sub(receivingWrist.getWorldPosition(new THREE.Vector3())).normalize();
  turnJointWorld(receivingWrist,new THREE.Quaternion().setFromUnitVectors(receivingFrom,receivingAxis),1.5);
  receiver.actor.updateMatrixWorld(true);washer.actor.updateMatrixWorld(true);
  const upper=rigBone(receiver.actor,'L Forearm').getWorldPosition(new THREE.Vector3()),elbow=rigBone(receiver.actor,'L Hand').getWorldPosition(new THREE.Vector3());
  const toward=washer.actor.getWorldPosition(new THREE.Vector3()).sub(receiver.actor.getWorldPosition(new THREE.Vector3())).normalize();
  const direction=elbow.clone().sub(upper).normalize();
  const surfaceNormal=new THREE.Vector3(0,.85,0).addScaledVector(toward,.5);
  surfaceNormal.addScaledVector(direction,-surfaceNormal.dot(direction)).normalize();
  let contact=upper.clone().lerp(elbow,.48+.08*Math.sin(s.time*4)).addScaledVector(surfaceNormal,.055);
  const receiverBody=receiver.actor.getObjectByName('wash-continuous-body');
  if(receiverBody){
   receiverBody.skeleton.update();receiverBody.boundingSphere=new THREE.Sphere(new THREE.Vector3(),10);
   const origin=contact.clone().addScaledVector(surfaceNormal,.20),ray=new THREE.Raycaster(origin,surfaceNormal.clone().negate(),0,.35);
   const hit=ray.intersectObject(receiverBody,false)[0];
   if(hit){const a=receiverBody.localToWorld(receiverBody.getVertexPosition(hit.face.a,new THREE.Vector3())),b=receiverBody.localToWorld(receiverBody.getVertexPosition(hit.face.b,new THREE.Vector3())),c=receiverBody.localToWorld(receiverBody.getVertexPosition(hit.face.c,new THREE.Vector3()));const n=b.sub(a).cross(c.sub(a)).normalize();if(n.dot(surfaceNormal)<0)n.negate();surfaceNormal.copy(n);contact=hit.point;}
  }
  s.handPose=washHand(washer.actor,'R',{point:contact,normal:surfaceNormal},s.sponge,s.effects,1,[...upperBodyObstacles(receiver.actor),...upperBodyObstacles(washer.actor,{torso:false})]);
  s.handPose.receiverBendDegrees=THREE.MathUtils.radToDeg(receivingFinger.getWorldPosition(new THREE.Vector3()).sub(receivingWrist.getWorldPosition(new THREE.Vector3())).normalize().angleTo(receivingAxis));
  s.contactDistance=s.handPose.contactDistance;
  s.washingNames=[washer.actor.userData.name,receiver.actor.userData.name];
 }
 function updateShowerActor(s,t,time){
 const running=t>=7&&t<16;
    const washing=t>=7&&t<20;
    if(!washing&&s.showerAppearance){s.showerAppearance.dispose();s.showerAppearance=null;}
    const wearingRobe=t>=4.5&&t<7||t>=20&&t<24.7;
    if(wearingRobe&&!s.robe){s.robe=appearanceFactory(s.actor);}
    if(!wearingRobe&&s.robe){s.robe.dispose();s.robe=null;}
    s.phase=t<5?'change-before':t<7?'robe-before':t<16?'shower':t<20?'dry':t<23?'robe-after':'change-after';
    const changing=s.phase==='change-before'||s.phase==='change-after';
    // Changes stay behind the door; washing uses a shoulder-and-hands shot.
    if(s.door)s.door.material=s.originalMaterial;
    s.actor.visible=s.visible;
    if(washing&&!s.showerAppearance)s.showerAppearance=appearanceFactory(s.actor,{shower:true});
    for(const [o,original,cutaway] of s.cutaway||[])o.material=washing&&s.observing?cutaway:original;
    if(washing&&s.observing&&s.door){s.door.material=s.glass;s.glass.opacity=0;}
    if(!(running&&s.sharedWash))gesture(s,changing?'change':s.phase==='dry'?'dry':running?'wash':'belt',time);
 }
 function update(dt,time){
  selectActorTab.refreshLocks();
  if(practice.active){practice.update(dt);if(session)session.animationOffset=(session.lastAnimationTime??time)-time;return true;}
  activityDock.update(!!session?.partner&&session.observing&&!panel.hidden);
  if(session?.resumeAnimationTime!==undefined){
   session.animationOffset=session.resumeAnimationTime-time;
   delete session.resumeAnimationTime;
  }
  time+=session?.animationOffset??0;
  if(session)session.lastAnimationTime=time;
  const s=session;if(!s)return false;if(s.kind==='toilet'){s.privacy.visible=!s.observing;s.door.visible=s.observing?false:s.doorVisible;}for(const [joint,q,p] of s.proceduralBase||[]){joint.quaternion.copy(q);joint.position.copy(p);}if(document.hidden&&!allowBackground)return s.observing;
  if(s.approach.length){s.phase='approach';label.textContent=s.actor.userData.name+' 正行去浴室…';if(followPath(s,s.approach,dt,time))return s.observing;}
  for(const p of washParticipants(s).slice(1)){
   if(s.time>=3&&!p.entered){
    label.textContent=p.actor.userData.name+' 正入浴室…';animate(s.actor,0,time);
    for(const [o,pos] of s.doorParts){o.position.copy(pos);o.position.z+=1.42;}
    if(p.approach.length&&followPath(p,p.approach,dt,time)){view(s);return s.observing;}
    p.entryTime=(p.entryTime||0)+dt;p.actor.position.lerpVectors(s.entry,p.inside,smooth(p.entryTime/1.5));p.actor.rotation.y=-Math.PI/2;animate(p.actor,.38,time);
    if(p.entryTime>=1.5)p.entered=true;view(s);return s.observing;
   }
   if(s.time>=26&&!p.returned){
    p.exitTime=(p.exitTime||0)+dt;label.textContent=p.actor.userData.name+' 先返回車廂…';
    for(const [o,pos] of s.doorParts){o.position.copy(pos);o.position.z+=1.42;}
    if(p.exitTime<1.5){p.actor.position.lerpVectors(p.inside,s.entry,smooth(p.exitTime/1.5));p.actor.rotation.y=Math.atan2(s.entry.x-p.inside.x,s.entry.z-p.inside.z);animate(p.actor,.38,time);}
    else if(!followPath(p,p.returnPath,dt,time)){p.returned=true;animate(p.actor,0,time);}
    animate(s.actor,0,time);view(s);return s.observing;
   }
  }
  const total=s.kind==='shower'?30:15;
  if(s.time>=total){s.phase='return';label.textContent='整理好，返回原位…';if(followPath(s,s.returnPath,dt,time))return s.observing;end(true);return true;}
  if(s.choice){const revision=s.choice.state.revision;s.time=s.choice.tick(s.time,dt);if(s.choice.state.revision!==revision)captureChoicePose(s);}else s.time+=dt;const t=s.time,side=s.kind==='shower'?-1:1,exitStart=total-4,standDuration=s.kind==='toilet'?1.65:0,exitDoorAt=exitStart+standDuration;
  const entry=s.entry,inside=s.inside||new THREE.Vector3(s.centre.x+(s.kind==='shower'?-.22:0),0,s.kind==='shower'?-2.1:-1.42);
  const doorOpen=s.partner&&t>=3&&t<5?1-smooth((t-4.3)/.7):t<3?smooth(t/.7)*(1-smooth((t-2.3)/.7)):t>exitDoorAt?smooth((t-exitDoorAt)/.6)*(1-smooth((t-total+.7)/.7)):0;
  for(const [o,pos] of s.doorParts){o.position.copy(pos);o.position.z+=doorOpen*1.42;}
  animate(s.actor,(t>=1&&t<2.3||t>exitDoorAt+.4)?.38:0,time);
  if(t<1){s.actor.position.copy(entry);turnForTravel(s.actor,inside.x-entry.x,inside.z-entry.z,dt);}
  else if(t<3){s.actor.position.lerpVectors(entry,inside,smooth((t-1)/1.3));s.actor.rotation.y=Math.atan2(inside.x-entry.x,inside.z-entry.z);}
  else if(t<exitStart){
   s.phase=s.kind;s.actor.position.copy(inside);if(s.partner&&!s.extras.length&&s.actor.userData.name==='Michael'&&t>=10&&t<17)s.actor.position.lerp(s.partner.inside,.50*smooth(t-10)*(1-smooth(t-16)));const desiredYaw=s.baseYaw!==undefined?s.baseYaw+(s.positionOffsets?.[s.actor.userData.name]?.yaw||0):s.partner?s.pairYaw+(s.actor.userData.name!=='Michael'?Math.PI*smooth(t-10):0)+(t>=7&&t<16?s.positionOffsets?.[s.actor.userData.name]?.yaw||0:0):s.kind==='shower'&&(t<7||t>=16)?Math.PI/2:Math.PI;s.actor.rotation.y+=Math.atan2(Math.sin(desiredYaw-s.actor.rotation.y),Math.cos(desiredYaw-s.actor.rotation.y))*(s.snapYaw?1:Math.min(1,dt*4));
   if(s.kind==='toilet'){
    if(!s.seated){const seat=s.room.getObjectByName('wc-seat');seat.updateWorldMatrix(true,false);const box=new THREE.Box3().setFromObject(seat),c=box.getCenter(new THREE.Vector3());performer.begin(s.actor,{id:'private-wc',type:'sitting',x:inside.x,z:inside.z,yaw:0,contact:{objectName:s.room.name,surfaceName:'wc-seat',x:c.x,y:box.max.y,z:c.z-.17,yaw:0}},time);s.seated=true;}
    performer.update(s.actor,dt,time);
    if(t>exitStart-1.5&&!s.flushed){s.flushed=true;sound?.('flush');}
   }else{
    const running=t>=7&&t<16;
    if(running&&!s.water){s.water=true;sound?.('water-start');}else if(!running&&s.water){s.water=false;sound?.('water-stop');}
    updateShowerActor(s,t,time);

   }
  }else{
   s.phase='exit';s.actor.visible=s.visible;s.door.material=s.originalMaterial;if(s.water){sound?.('water-stop');s.water=false;}
   if(s.seated){if(!s.standing){performer.requestEnd(s.actor);s.standing=true;}const result=performer.update(s.actor,dt,time);if(!result.active)s.seated=false;}
   else{const walking=t-exitDoorAt-.4;if(walking<1.1)s.actor.position.lerpVectors(inside,entry,smooth(walking/1.1));else s.actor.position.copy(entry);s.actor.rotation.y=-side*Math.PI/2;}
  }
  for(const p of washParticipants(s).slice(1))if(!p.returned){
   p.time=t+.65;
   if(t>=3&&t<26){p.actor.position.copy(p.inside);if(!s.extras.length&&p.actor.userData.name==='Michael'&&t>=10&&t<17)p.actor.position.lerp(s.inside,.50*smooth(t-10)*(1-smooth(t-16)));const yaw=(p.baseYaw??(s.pairYaw+Math.PI+(p.actor.userData.name!=='Michael'?Math.PI*smooth(t-10):0)))+(t>=7&&t<16?s.positionOffsets?.[p.actor.userData.name]?.yaw||0:0);p.actor.rotation.y+=Math.atan2(Math.sin(yaw-p.actor.rotation.y),Math.cos(yaw-p.actor.rotation.y))*(s.snapYaw?1:Math.min(1,dt*4));animate(p.actor,0,time);updateShowerActor(p,t,time);}
   p.towel.visible=t>=16&&t<20;
  }
  if(s.partner){
   if(t>=7&&t<16)for(const actor of washParticipants(s).map(p=>p.actor)){const offset=s.positionOffsets?.[actor.userData.name];if(offset){actor.position.x+=offset.x;actor.position.z+=offset.z;actor.position.y+=offset.y??0;actor.updateMatrixWorld(true);}}
   s.proceduralBase=[];for(const actor of washParticipants(s).map(p=>p.actor))actor.traverse(o=>{if(o.isBone||o.name==='Bip01')s.proceduralBase.push([o,o.quaternion.clone(),o.position.clone()]);});
   s.contactPaused=false;
   s.partnerGaze=null;
   const c=s.choice.state,manual=c.mode==='manual';s.spongeLeft.visible=false;
   s.sponge.visible=t>=7&&t<16&&(!manual||c.action==='arms'||c.action==='shoulders');
   if(s.independent&&t>=7&&t<16){
    s.sponge.visible=false;
    for(const participant of washParticipants(s))applyIndependentPose(participant,s.independent[participant.actor.userData.name],time);
   }else if(s.sponge.visible){
    const base=[];for(const actor of washParticipants(s).map(p=>p.actor))actor.traverse(o=>{if(o.isBone)base.push([o,o.quaternion.clone()]);});
    mutualWash(s,time);
    if(s.positionOffsets&&(washingPair(s)[0].actor.position.distanceTo(washingPair(s)[1].actor.position)<.30||s.handPoses?.some(h=>h.weight>.99&&(!h.surfaceHit||h.targetDistance>.045||h.bendDegrees>45||h.clearance<-.005)))){for(const [joint,q] of base)joint.quaternion.copy(q);for(const p of washParticipants(s))p.actor.updateMatrixWorld(true);s.sponge.visible=false;s.spongeLeft.visible=false;s.contactPaused=true;}
   }
   else if(manual&&t>=7&&t<16&&c.action==='talk'){
    const actors=washParticipants(s).map(p=>p.actor);s.talkBodyFacing=faceActivityGroup(actors);
    if(!s.keepMutualGaze)s.partnerGaze=trackActivityGaze(actors);
    const speaker=actors[Math.floor(c.elapsed/3)%actors.length];turnJointWorld(rigBone(speaker,'MJaw'),new THREE.Quaternion().setFromEuler(new THREE.Euler(.025+.018*Math.sin(c.elapsed*9),0,0)),.05);
   }
   else if(manual&&t>=7&&t<16&&c.action==='hair'){for(const p of washParticipants(s))gesture(p,'wash',time);}
  }
  const running=s.kind==='shower'&&t>=7&&t<16,drying=s.kind==='shower'&&s.phase==='dry';
  s.effects.visible=s.kind==='shower'&&t>=3&&t<exitStart;s.privacy.visible=false;s.towel.visible=drying;
  s.drops.forEach((o,i)=>{o.visible=running;const f=(t*1.3+i/22)%1;const p=washParticipants(s)[i%washParticipants(s).length],point=p.inside||inside;o.position.set(point.x+Math.sin(i*7)*.09,2.1-f*1.95,point.z+Math.cos(i*5)*.09);});
  s.mist.forEach((o,i)=>{o.visible=running||drying;const f=(t*.17+i/5)%1;o.position.set(s.centre.x+Math.sin(i*3+t)*.12,.5+f*1.55,-1.8);o.scale.setScalar(.08+f*.12);o.material.opacity=Math.sin(f*Math.PI)*(running?.08:.035);});
  const labels={'change-before':'關好門，準備沖涼…','robe-before':'關好門，除下浴袍…','shower':'花灑沖洗中…','dry':'用毛巾抹乾頸部…','robe-after':'披好浴袍，整理腰帶…','change-after':'換回原本衣服…'};
  label.textContent=t<3?'入內，關好門…':t>exitStart?'整理好，返回車廂…':s.kind==='shower'?labels[s.phase]:s.flushed?'沖水，整理好…':'洗手間使用中…';
  if(s.partner&&t>=5&&t<26)label.textContent=s.sponge.visible?s.washingNames[0]+' 幫 '+s.washingNames[1]+' 擦洗'+(s.washRegion||'手臂')+'…':washParticipants(s).map(p=>p.actor.userData.name).join(' ＋ ')+' · '+label.textContent;
  if(s.choice){
   const c=s.choice.state;choiceBox.hidden=t>=16;
   for(const [id,b] of choiceButtons){b.disabled=t>=16;b.ariaPressed=String(c.action===id||c.mode===id||id==='continue'&&c.continuous);}
   if(c.mode==='manual'&&t>=7&&t<16)label.textContent=c.waiting?'動作完成，請選下一步或抹乾結束。':WASH_CHOICES[c.action]+(c.continuous?' · 持續進行，按停止或切換動作':'…');
   else if(c.mode==='manual'&&t<7)label.textContent+=c.action?' · 已選：'+WASH_CHOICES[c.action]:' · 準備完成後由你選擇動作';
   if(t>=7&&t<16)for(const actor of washParticipants(s).map(p=>p.actor)){
    const offset=s.positionOffsets?.[actor.userData.name];
    if(!offset)continue;
    const head=rigBone(actor,'Head');
    if(!s.keepMutualGaze&&(offset.headPitch||offset.headYaw))head.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(offset.headPitch||0,offset.headYaw||0,0)));
    if(offset.roll)actor.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),offset.roll));
    if(offset.pivotYaw){
     const anchor=actor.parent.worldToLocal(head.getWorldPosition(new THREE.Vector3()));
     actor.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),offset.pivotYaw));
     actor.updateMatrixWorld(true);
     actor.position.add(anchor.sub(actor.parent.worldToLocal(head.getWorldPosition(new THREE.Vector3()))));
    }
    actor.updateMatrixWorld(true);
   }
   if(s.contactPaused)label.textContent='接觸暫停：請調近位置或重設站位。';
   for(const {name,key,select} of independentControls){
    select.disabled=t<7||t>=16;
    select.value=s.independent?.[name]?.[key]??({stance:'stand',hands:'idle',knees:'none',motion:'still',region:'whole'}[key]);
   }
   if(s.independent&&t>=7&&t<16)label.textContent='獨立動作進行中';
   blendChoice(s,dt);
   s.snapYaw=false;
   saveToolbar.hidden=t<7||t>=16;
   saveButton.disabled=saveToolbar.hidden||!!s.savingSnapshot;
   for(const {control} of speedControls)control.input.disabled=t<7||t>=16;
   mutualGaze.disabled=t<7||t>=16;
   mutualGaze.setAttribute('aria-pressed',String(!!s.keepMutualGaze));
   mouseCamera.setAttribute('aria-pressed',String(!!s.mouseCamera));
   if(t>=7&&t<16){
    if(s.keepMutualGaze)s.partnerGaze=trackActivityGaze(washParticipants(s).map(p=>p.actor));
    for(const actor of washParticipants(s).map(p=>p.actor)){
     const settings=s.independent?.[actor.userData.name];
     applyHandGrip(actor,settings?.joints,time);
     applyHeadNeckMotion(actor,supportedStance(settings?.stance)?supportedMotionOffsets(actor.userData.name,settings,time):settings?.joints,time,settings?.motion==='headForwardWide');

    }
   }
  }

  for(const p of washParticipants(s)){applyFacialPresence(p.actor,time);p.showerAppearance?.update?.(dt);}
  propTool.update();
  view(s);
  return s.observing;
 }
 return {start,update,openActivityControls(name='Karina'){if(!session?.partner)return false;session.observing=true;panel.hidden=false;choiceBox.hidden=false;selectActorTab(name);positionActor.value=name;positionBox.hidden=false;positionToggle.ariaExpanded='true';choiceBox.prepend(positionToggle,positionBox);activityDock.show();panel.scrollTop=0;return true;},selectWashAction,adjustPosition,setReviewAngle(yaw,pitch=.035,distance=1.12,focusOffset=0){if(session){session.focusOffset=focusOffset;session.closeYaw=yaw;session.closePitch=pitch;session.closeDistance=distance;view(session);}},get failureMessage(){return failureMessage;},owns:actor=>washParticipants(session).some(p=>p.actor===actor),get observing(){return !!session?.observing;},cancel:()=>end(false),get active(){return !!session;},diagnostics:()=>session?{party:session.party,independent:session.independent||null,participants:washParticipants(session).map(p=>({name:p.actor.userData.name,position:p.actor.position.toArray()})),talkBodyFacing:session.talkBodyFacing||null,positionOffsets:session.positionOffsets||{},contactPaused:!!session.contactPaused,balance:session.balance||null,partnerGaze:session.partnerGaze||null,choice:session.choice?.state||null,observing:session.observing,automatic:session.automatic,cutaway:session.cutaway.length,yaw:session.yaw,pitch:session.pitch,distance:session.distance,name:session.actor.userData.name,handPose:session.handPose,handPoses:session.handPoses,washRegion:session.washRegion,surfaceHit:session.surfaceHit,contactDistance:session.contactDistance,washIK:session.washIK,washingNames:session.washingNames,partner:session.partner?{name:session.partner.actor.userData.name,actor:session.partner.actor.position.toArray(),wardrobe:session.partner.robe?.info||null,washAppearance:session.partner.showerAppearance?.info||null,returned:!!session.partner.returned}:null,wardrobe:session.robe?.info||null,washAppearance:session.showerAppearance?.info||null,towel:session.towel.visible,kind:session.kind,time:session.time,phase:session.phase,seated:session.seated,actor:session.actor.position.toArray(),seat:performer.diagnostics(session.actor)}:{active:false}};
}







