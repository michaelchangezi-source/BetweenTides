import {activityGroup} from './activity-interface.js';
import {addJointNavigation} from './joint-navigation.js';
import {notePoseLimit} from './pose-limit-feedback.js';
import {constrainHips} from './hip-joint-limits.js';
import {applyLongSit} from './long-sit.js';
import * as THREE from './vendor/three.module.js';
import {moveNeckIndependently,rigBone,turnJointWorld,worldPosition,poseLeg} from './couple-pose-helper.js';

export const REACH_DISTANCE=Object.freeze({reachNear:.26,reach:.39,reachFar:.49});
export const MOVEMENT_RANGE=Object.freeze({vertical:.035,forward:.095,lateral:.055});

export function motionPhase(time,name,fast,speed=1){
 return time*(fast?4.4:2.1)*speed*(name==='Michael'?1:1.085)+(name==='Michael'?0:.47);
}

export function motionSpeedControl(name,onChange,initial=1,direction='上下',amplitude=false){
 const label=document.createElement('label'),input=document.createElement('input'),value=document.createElement('span');
 label.style.display='block';const caption=direction+(amplitude?'移動幅度':'移動速度');label.textContent=caption+' ';
 input.type='range';input.min=amplitude?0:.5;input.max=amplitude?2:3;input.step=.1;
 input.setAttribute('aria-label',name+' '+caption);
 const setValue=speed=>{input.value=speed;value.textContent=Number(input.value).toFixed(1)+'×'+(amplitude&&Number(input.value)===0?'（已停止）':'');};
 setValue(initial);
 input.oninput=()=>{const speed=Number(input.value);setValue(speed);onChange(speed);};
 label.append(input,value);
 return {label,input,setValue};
}

const controls=[
 ['L UpperArm','左上臂'],['R UpperArm','右上臂'],
 ['L Thigh','左大腿'],['R Thigh','右大腿'],['Spine','腰部']
];
const leans=[['Spine2','上半身'],['lowerLean','雙腿前後擺']];
const jointControls=[
 ['Clavicle','肩膊',[['lift','抬高／放低',25],['side','前伸／後收',30]]],
 ['UpperArm','上臂旋轉',[['twist','內旋／外旋',45]]],
 ['Thigh','髖部旋轉',[['twist','內旋／外旋',35]]],
 ['Forearm','手肘',[['flex','屈伸',80],['twist','前臂旋轉',70]]],
 ['Hand','手腕',[['flex','屈伸',55],['side','左右側彎',30]]],
 ['Calf','膝頭／小腿',[['flex','屈伸',80]]],
 ['Foot','腳踝',[['flex','勾腳／壓腳',35],['side','內翻／外翻',15]]],
 ['Toe0','腳趾',[['flex','屈伸',35]]]
];
export const AXIAL_JOINT_CONTROLS=Object.freeze([
 ['neckPitch','Neck','頸部屈伸','pitch',15],['neckYaw','Neck','頸部左右轉','yaw',35],['neckRoll','Neck','頸部側傾','roll',20],
 ['backPitch','Spine1','中背屈伸','pitch',30],['backRoll','Spine1','中背側彎','roll',25],['backYaw','Spine1','中背扭轉','yaw',35],
 ['pelvisPitch','Pelvis','骨盆前傾／後傾','pitch',30],['pelvisRoll','Pelvis','骨盆左右傾','roll',25],['pelvisYaw','Pelvis','骨盆左右轉','yaw',35]
]);
export const FINGER_JOINT_CONTROLS=Object.freeze(['L','R'].flatMap(side=>Array.from({length:5},(_,finger)=>Array.from({length:3},(_,joint)=>{
 const bone=side+' Finger'+finger+(joint||'');return [bone+':curl',bone,(side==='L'?'左':'右')+['拇指','食指','中指','無名指','尾指'][finger]+' 第'+(joint+1)+'節'];
})).flat()));
export const BILATERAL_JOINT_GROUPS=Object.freeze([
 ['syncShoulders','肩膊','Clavicle','syncHands'],['syncUpperArms','上臂','UpperArm','syncHands'],
 ['syncElbows','手肘','Forearm','syncHands'],['syncWrists','手腕','Hand','syncHands'],
 ['syncFingers','手指關節','Finger','syncHands'],['syncGrip','抓握','grip','syncHands'],['syncHips','髖部','Thigh','syncFeet'],
 ['syncKnees','膝頭','Calf','syncFeet'],['syncAnkles','腳踝','Foot','syncFeet'],['syncToes','腳趾','Toe0','syncFeet']
].map(row=>Object.freeze(row)));
export function bilateralJointKey(key){return BILATERAL_JOINT_GROUPS.find(([, ,bone])=>bone==='grip'?/^grip(Left|Right)/.test(key):new RegExp('^[LR] '+bone+(bone==='Finger'?'[0-4][12]?':'')+'(?::|$)').test(key))?.[0]??null;}
export const POSE_OFFSET_LIMITS=Object.freeze(Object.fromEntries([
 ...AXIAL_JOINT_CONTROLS.map(([key,,,,limit])=>[key,limit]),...FINGER_JOINT_CONTROLS.map(([key])=>[key,85]),
 ...controls.flatMap(([bone])=>[[bone,80],[bone+':side',80]]),
 ...leans.map(([bone])=>[bone,80]),
 ['jointLinkage',1],['pelvisForward',20],['pelvisLift',15],['pelvisSide',15],
 ['Spine',65],['Spine2',65],['Spine:side',30],
 ['gripAmplitude',100],['gripSpeed',30],['gripHold',100],['gripLeftAmount',100],['gripRightAmount',100],['gripLeftSpeed',30],['gripRightSpeed',30],['headYawAmplitude',25],['headYawSpeed',30],['lateralAmount',200],
 ['syncHands',1],['syncFeet',1],...BILATERAL_JOINT_GROUPS.map(([key])=>[key,1]),['mouthBreath',1],['mouthAmplitude',100],['mouthSpeed',30],
 ['headYaw',40],['headPitch',25],['headForward',15],['headRoll',20],
 ['headNeckAmplitude',18],['headNeckWideAmplitude',30],['headNeckSpeed',30],
 ...['L','R'].flatMap(side=>jointControls.flatMap(([bone,,axes])=>axes.map(([axis,,limit])=>[side+' '+bone+':'+axis,limit])))
]));
export function motionRegionControl(name,onChange){
 const label=document.createElement('label'),select=document.createElement('select');
 label.style.display='block';label.textContent='前後／上下移動範圍 ';
 select.setAttribute('aria-label',name+' 前後／上下移動範圍');
 for(const [value,text] of [['whole','全身'],['upper','上半身'],['hips','臀部（骨盆位移）'],['waist','腰部'],['lower','腿部（支撐起落／重心前後）'],['head','頭部／頸部']])select.add(new Option(text,value));
 select.onchange=()=>onChange(select.value);
 label.append(select);
 return {label,select};
}
export function isLocalMotion(motion,region){
 return motion==='headForwardWide'||['upper','hips','waist','lower','head'].includes(region)&&/^(forward|vertical)(Fast)?$/.test(motion);
}
// Keep bone lengths intact. Local movement is articulated over a chain,
// rather than translating one vertebra away from its neighbours.
function bendTorso(actor,angle,start='Spine'){
 const axis=new THREE.Vector3(1,0,0).applyQuaternion(actor.getWorldQuaternion(new THREE.Quaternion()));
 // Both thighs are children of Spine in the production rigs.
 const shares=start==='Spine2'?[.35,.65]:[.65,.35];
 for(const [i,label] of ['Spine1','Spine2'].entries())turnJointWorld(rigBone(actor,label),new THREE.Quaternion().setFromAxisAngle(axis,angle*shares[i]));
}
function supportedShift(actor,offset){
 actor.updateMatrixWorld(true);
 const feet=['L','R'].map(side=>{const bone=rigBone(actor,side+' Foot');return bone?{side,bone,point:worldPosition(bone),rotation:bone.getWorldQuaternion(new THREE.Quaternion())}:null;}).filter(Boolean);
 if(feet.length!==2)return;
 const origin=worldPosition(actor);
 actor.position.copy(actor.parent?actor.parent.worldToLocal(origin.add(offset)):origin.add(offset));
 actor.updateMatrixWorld(true);
 const forward=new THREE.Vector3(0,0,1).applyQuaternion(actor.getWorldQuaternion(new THREE.Quaternion()));
 for(const {side,bone,point,rotation} of feet){
  const knee=worldPosition(rigBone(actor,side+' Calf'));
  poseLeg(actor,side,point,1,knee.addScaledVector(forward,.12),{minReach:.20,maxReach:.999,shoulder:1.85,elbow:2.65});
  bone.quaternion.copy(bone.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(rotation));
  actor.updateMatrixWorld(true);
 }
}
export function applyLocalMotion(actor,motion,region,time,speed,amplitude=1){
 if(!amplitude||!isLocalMotion(motion,region)||motion==='headForwardWide')return;
 amplitude=THREE.MathUtils.clamp(amplitude,0,2);
 const vertical=motion.startsWith('vertical');
 const phase=motionPhase(time,actor.userData.name,motion.endsWith('Fast'),speed);
 const wave=amplitude*Math.sin(phase);
 const rotation=actor.getWorldQuaternion(new THREE.Quaternion());
 const axis=new THREE.Vector3(1,0,0).applyQuaternion(rotation);
 if(region==='head'){
  const neck=rigBone(actor,'Neck'),head=rigBone(actor,'Head');
  if(!neck||!head)return;
  const angle=(vertical?.055:.085)*wave;
  moveNeckIndependently(neck,()=>turnJointWorld(neck,new THREE.Quaternion().setFromAxisAngle(axis,angle)));
  turnJointWorld(head,new THREE.Quaternion().setFromAxisAngle(axis,vertical?angle*.45:-angle*.55));
 }else if(region==='upper'||region==='waist'){
  bendTorso(actor,(vertical?.045:.10)*wave,region==='upper'?'Spine2':'Spine');
 }else{
  // Hips / lower body share a supported weight shift; never detach the pelvis.
  const offset=vertical?new THREE.Vector3(0,-.018*amplitude*(1-Math.cos(phase))/2,0):new THREE.Vector3(0,-.008*amplitude,.022*wave).applyQuaternion(rotation);
  supportedShift(actor,offset);
  bendTorso(actor,vertical?.025*wave:-.04*wave);
 }
 actor.updateMatrixWorld(true);
}
export function pairedPoseKey(key){
 if(/^grip(Left|Right)(Amount|Speed)$/.test(key))return key.includes('Left')?key.replace('Left','Right'):key.replace('Right','Left');
 if(/^[LR] (UpperArm|Clavicle|Forearm|Hand|Thigh|Calf|Foot|Toe0|Finger[0-4][12]?)(:.*)?$/.test(key))return (key[0]==='L'?'R':'L')+key.slice(1);
 return null;
}
export function bilateralLocks(offsets={}){
 const linked={};
 for(const [key,,,family] of BILATERAL_JOINT_GROUPS)linked[key]=!!(offsets[key]??offsets[family]??1);
 for(const family of ['syncHands','syncFeet'])linked[family]=BILATERAL_JOINT_GROUPS.filter(g=>g[3]===family).every(([key])=>linked[key]);
 return linked;
}
export function poseSliders(name,onChange,values={}){
 const notify=onChange,linked={},syncButtons=[];
 const readLinks=offsets=>Object.assign(linked,bilateralLocks(offsets));readLinks(values);
 onChange=(key,value)=>{notify(key,value);const peer=pairedPoseKey(key);if(peer&&linked[bilateralJointKey(key)]){notify(peer,value);const row=sliders.find(s=>s.key===peer);if(row){row.input.value=value;row.angle.textContent=row.format?row.format(value):value+'°';}}};
 const panel=document.createElement('details'),title=document.createElement('summary');
 title.textContent=name+' 姿勢微調';panel.append(title);
 const limitStatus=document.createElement('small');limitStatus.dataset.poseLimitStatus=name;limitStatus.hidden=true;panel.append(limitStatus);
 const torsoHint=document.createElement('small');torsoHint.textContent='腰背與骨盆前後傾合計：前彎最多 65°，後彎最多 35°；多軸同調亦有限制。';panel.append(torsoHint);
 const mouthGroup=activityGroup('嘴部呼吸張合');panel.append(mouthGroup);
 const headGroup=activityGroup('頭部與頸部'),gripGroup=activityGroup('雙手抓握'),torsoGroup=activityGroup('軀幹 · 腰背與骨盆'),swayGroup=activityGroup('身體左右幅度');
 const armsGroup=activityGroup('手臂 · 肩膊、上臂、手肘、手腕'),legsGroup=activityGroup('腿部 · 髖、大腿、膝、腳踝、腳趾'),fingersGroup=activityGroup('手指 · 每隻手指與指節');
 panel.append(headGroup,torsoGroup,armsGroup,gripGroup,fingersGroup,legsGroup,swayGroup);
 const sliders=[];
 let linkageEnabled=values.jointLinkage!==0;
 const linkage=document.createElement('div');linkage.className='activity-joint-linkage';
 const linkageButton=document.createElement('button');linkageButton.type='button';linkageButton.setAttribute('aria-label',name+' 關節連動');
 const updateLinkage=()=>{linkageButton.textContent='關節連動：'+(linkageEnabled?'開 · 支撐優先':'關 · 獨立調校');linkageButton.setAttribute('aria-pressed',String(linkageEnabled));};updateLinkage();
 linkageButton.onclick=()=>{linkageEnabled=!linkageEnabled;updateLinkage();notify('jointLinkage',linkageEnabled?1:0);};
 const linkageHint=document.createElement('small');linkageHint.textContent='開：以調整後姿勢的腳掌、膝部及手掌支點配合持續動作。手動改關節會更新支點，不會被預設姿勢鎖回去。骨盆位移仍按支撐範圍限制。關：獨立微調。每位角色分別保存。';
 linkage.append(linkageButton,linkageHint);title.after(linkage);
 for(const [key,label,limit] of [['pelvisForward','骨盆後移／前移',20],['pelvisLift','骨盆放低／抬高',15],['pelvisSide','骨盆左移／右移',15]]){
  const row=document.createElement('label'),input=document.createElement('input'),angle=document.createElement('span');row.textContent=label+' ';input.type='range';input.min=-limit;input.max=limit;input.step=1;input.value=values[key]??0;input.setAttribute('aria-label',name+' '+label);const format=n=>n+' cm';angle.textContent=format(Number(input.value));input.oninput=()=>{angle.textContent=format(Number(input.value));onChange(key,Number(input.value));};sliders.push({key,input,angle,format});row.append(input,angle);torsoGroup.append(row);
 }
 const syncBar=document.createElement('div');syncBar.className='activity-bilateral-sync';
 for(const [key,label] of [['syncHands','雙手左右同步'],['syncFeet','雙腳左右同步']]){
  const button=document.createElement('button');button.type='button';button.setAttribute('aria-label',name+' '+label);
  const update=()=>{button.textContent=label+'：'+(linked[key]?'開':'關');button.setAttribute('aria-pressed',String(linked[key]));};update();
  button.onclick=()=>{const enabled=!linked[key];linked[key]=enabled;notify(key,enabled?1:0);for(const [child,,,family] of BILATERAL_JOINT_GROUPS)if(family===key){linked[child]=enabled;notify(child,enabled?1:0);}for(const b of syncButtons)b.update();};
  syncButtons.push({key,update});syncBar.append(button);
 }
 function jointSyncButton(key,label,accessible){
  const family=BILATERAL_JOINT_GROUPS.find(g=>g[0]===key)[3];
  const button=document.createElement('button');button.type='button';button.setAttribute('aria-label',name+' '+accessible);
  const update=()=>{button.textContent=label+'左右同步：'+(linked[key]?'開':'關');button.setAttribute('aria-pressed',String(linked[key]));};update();
  button.onclick=()=>{linked[key]=!linked[key];for(const [child,,,parent] of BILATERAL_JOINT_GROUPS)if(parent===family)notify(child,linked[child]?1:0);linked[family]=BILATERAL_JOINT_GROUPS.filter(g=>g[3]===family).every(([k])=>linked[k]);notify(family,linked[family]?1:0);for(const b of syncButtons)b.update();};
  syncButtons.push({key,update});return button;
 }
 gripGroup.append(jointSyncButton('syncGrip','抓握','抓握左右同步'));
 fingersGroup.append(jointSyncButton('syncFingers','手指關節','手指關節左右同步'));
 const syncHint=document.createElement('small');syncHint.textContent='預設開啟。調整任一邊會同步另一邊；關閉後可獨立微調，儲存會保留你的選擇。';syncBar.append(syncHint);title.after(syncBar);
 for(const [key,label,min,max,fallback,format] of [
  ['mouthAmplitude','嘴部張合幅度',0,100,45,n=>n+'%'],
  ['mouthSpeed','嘴部張合速度',5,30,10,n=>(n/10).toFixed(1)+'×'],
  ['gripAmplitude','持續抓握幅度（0＝停止）',0,100,0,n=>n+'%'],
  ['gripSpeed','持續抓握速度',5,30,10,n=>(n/10).toFixed(1)+'×'],
  ['gripHold','保持握合程度',0,100,0,n=>n+'%'],
  ['gripLeftAmount','左手抓握比例（0＝停止）',0,100,100,n=>n+'%'],
  ['gripRightAmount','右手抓握比例（0＝停止）',0,100,100,n=>n+'%'],
  ['gripLeftSpeed','左手抓握速度倍率',5,30,10,n=>(n/10).toFixed(1)+'×'],
  ['gripRightSpeed','右手抓握速度倍率',5,30,10,n=>(n/10).toFixed(1)+'×'],
  ['headYawAmplitude','頭部持續左右幅度（0＝停止）',0,25,0,n=>n+'°'],
  ['headYawSpeed','頭部持續左右速度',5,30,10,n=>(n/10).toFixed(1)+'×'],
  ['lateralAmount','身體持續左右幅度（0＝停止）',0,200,100,n=>n+'%'],
  ['headYaw','頭部左右轉向',-40,40,0,n=>n+'°'],
  ['headPitch','頭部上下（抬頭／低頭）',-25,25,0,n=>n+'°'],
  ['headRoll','頭部左右側傾',-20,20,0,n=>n+'°'],
  ['headForward','頭部前後（後收／前伸）',-15,15,0,n=>n+'°'],
  ['headNeckAmplitude','頭頸前後移動幅度（0＝停止）',0,POSE_OFFSET_LIMITS.headNeckAmplitude,0,n=>n+'°'],
  ['headNeckWideAmplitude','頭頸大幅前後移動幅度',10,POSE_OFFSET_LIMITS.headNeckWideAmplitude,24,n=>n+'°'],
  ['headNeckSpeed','頭頸前後移動速度',5,POSE_OFFSET_LIMITS.headNeckSpeed,10,n=>(n/10).toFixed(1)+'×']
 ]){
  const row=document.createElement('label'),input=document.createElement('input'),angle=document.createElement('span');
  row.style.display='block';row.textContent=label+' ';
  input.type='range';input.min=min;input.max=max;input.step=1;
  input.setAttribute('aria-label',name+' '+label);
  const display=()=>{angle.textContent=format(Number(input.value));};
  input.value=values[key]??fallback;display();
  input.oninput=()=>{display();onChange(key,Number(input.value));};
  sliders.push({key,input,angle,fallback,format});
  row.append(input,angle);(key.startsWith('mouth')?mouthGroup:key.startsWith('grip')?gripGroup:key.startsWith('head')?headGroup:swayGroup).append(row);
 }
 const mouthLabel=document.createElement('label'),mouthEnabled=document.createElement('input');mouthEnabled.type='checkbox';mouthEnabled.checked=values.mouthBreath!==0;mouthEnabled.setAttribute('aria-label',name+' 啟用嘴部呼吸張合');mouthLabel.append(mouthEnabled,'啟用嘴部呼吸張合');mouthGroup.querySelector('summary').after(mouthLabel);mouthEnabled.onchange=()=>onChange('mouthBreath',mouthEnabled.checked?1:0);
 const stop=document.createElement('button');stop.type='button';stop.textContent='停止抓握及左右轉頭';stop.onclick=()=>{for(const key of ['gripAmplitude','gripHold','headYawAmplitude']){onChange(key,0);const row=sliders.find(s=>s.key===key);row.input.value=0;row.angle.textContent=row.format(0);}};panel.append(stop);
 panel.setPoseOffsets=(offsets={})=>{
  linkageEnabled=offsets.jointLinkage!==0;updateLinkage();
  mouthEnabled.checked=offsets.mouthBreath!==0;
  readLinks(offsets);for(const {update} of syncButtons)update();
  for(const {key,input,angle,fallback=0,format=n=>n+'°'} of sliders){
   input.value=offsets[key]??fallback;
   angle.textContent=format(Number(input.value));
  }
 };
 function slider(parent,key,label){
  const row=document.createElement('label'),input=document.createElement('input'),angle=document.createElement('span');
  const limit=POSE_OFFSET_LIMITS[key];
  row.style.display='block';row.textContent=label+' ';
  input.type='range';input.min=key.endsWith(':curl')?-10:['Spine','Spine2'].includes(key)?-35:-limit;input.max=limit;input.step=1;input.value=values[key]??0;input.style.maxWidth='100%';
  input.setAttribute('aria-label',name+' '+label);
  angle.textContent=input.value+'°';
  input.oninput=()=>{angle.textContent=input.value+'°';onChange(key,Number(input.value));};
  sliders.push({key,input,angle});
  row.append(input,angle);parent.append(row);
 }
 for(const [bone,label] of [...controls,...leans]){
  const sidewaysLabel=bone==='Spine'?'左／右側彎':'向內／向外';
  const axes=[[bone,'向後／向前']];
  if(!leans.some(([key])=>key===bone))axes.push([bone+':side',sidewaysLabel]);
  const target=bone.includes('UpperArm')?armsGroup:bone.includes('Thigh')?legsGroup:torsoGroup;
  for(const [key,direction] of axes)slider(target,key,label+' '+direction);
  if(/^L (UpperArm|Thigh)$/.test(bone)){const part=bone.endsWith('Thigh')?'髖／大腿':'上臂';target.querySelector('summary').after(jointSyncButton(bilateralJointKey(bone),part,part+'左右同步鎖定'));}
 }
 for(const [key,bone,label] of AXIAL_JOINT_CONTROLS)slider(bone==='Neck'?headGroup:torsoGroup,key,label);
 for(const [bone,joint,axes] of jointControls){
  const detail=activityGroup(joint),group=['Thigh','Calf','Foot','Toe0'].includes(bone)?legsGroup:armsGroup;
  if(!['UpperArm','Thigh'].includes(bone))detail.append(jointSyncButton(bilateralJointKey('L '+bone),joint,joint+'左右同步鎖定'));
  for(const [side,label] of [['L','左'],['R','右']])for(const [axis,direction] of axes)slider(detail,side+' '+bone+':'+axis,label+joint+' '+direction);
  group.append(detail);
 }
 for(const side of ['L','R']){
  const detail=activityGroup(side==='L'?'左手指節':'右手指節');fingersGroup.append(detail);
  for(const [key,bone,label] of FINGER_JOINT_CONTROLS.filter(([,bone])=>bone.startsWith(side+' ')))slider(detail,key,label+' 屈伸');
 }
 const hint=document.createElement('small');hint.textContent='關節滑桿會直接改變姿勢；連動以你調整後的姿勢配合持續動作。所有角度仍受關節活動範圍限制。';title.after(hint);
 addJointNavigation(panel,[['頭頸',headGroup],['軀幹／骨盆',torsoGroup],['肩臂／手腕',armsGroup],['手指',fingersGroup],['髖腿／腳趾',legsGroup]],name);
 return panel;
}
export const hasManualHeadPose=values=>['headYaw','headPitch','headForward','headRoll','neckPitch','neckYaw','neckRoll'].some(key=>Number.isFinite(values?.[key]));
export function applyHeadPose(actor,values){
 if(!hasManualHeadPose(values))return;
 const neck=rigBone(actor,'Neck'),head=rigBone(actor,'Head'),spine=rigBone(actor,'Spine2');
 if(!neck||!head||!spine)return;
 const left=rigBone(actor,'L Clavicle'),right=rigBone(actor,'R Clavicle');
 if(!left||!right)return;
 const axis=worldPosition(left).sub(worldPosition(right)).normalize();
 const up=worldPosition(neck).sub(worldPosition(spine)).normalize();
 const radians=(key)=>THREE.MathUtils.degToRad(THREE.MathUtils.clamp(values[key]??0,-POSE_OFFSET_LIMITS[key],POSE_OFFSET_LIMITS[key]));
 const yaw=radians('headYaw'),pitch=radians('headPitch'),reach=radians('headForward'),roll=radians('headRoll');
 const forward=axis.clone().cross(up).normalize();
 // Protraction uses a cervical arc with counter-rotation at the head.
 // No bone is translated or lengthened, including when the torso is bent.
 moveNeckIndependently(neck,()=>{
  turnJointWorld(neck,new THREE.Quaternion().setFromAxisAngle(forward,roll*.25));
  turnJointWorld(neck,new THREE.Quaternion().setFromAxisAngle(up,yaw*.35));
  turnJointWorld(neck,new THREE.Quaternion().setFromAxisAngle(axis,pitch*.35+reach));
 });
 turnJointWorld(head,new THREE.Quaternion().setFromAxisAngle(forward,roll*.75));
 turnJointWorld(head,new THREE.Quaternion().setFromAxisAngle(up,yaw*.65));
 turnJointWorld(head,new THREE.Quaternion().setFromAxisAngle(axis,pitch*.65-reach));
 actor.updateMatrixWorld(true);
}
// Combine automatic and manual cervical motion before applying joint limits.
export function applyHeadNeckMotion(actor,values,time,wide=false){
 applyMouthBreathing(actor,values,time);
 const yawAmplitude=THREE.MathUtils.clamp(values?.headYawAmplitude??0,0,25);
 if(yawAmplitude){const speed=THREE.MathUtils.clamp(values?.headYawSpeed??10,5,30)/10;values={...values,headYaw:(values?.headYaw??0)+yawAmplitude*Math.sin(motionPhase(time,actor.userData.name,false,speed))};}
 const amplitude=wide
  ?THREE.MathUtils.clamp(values?.headNeckWideAmplitude??24,10,POSE_OFFSET_LIMITS.headNeckWideAmplitude)
  :THREE.MathUtils.clamp(values?.headNeckAmplitude??0,0,POSE_OFFSET_LIMITS.headNeckAmplitude);
 if(!amplitude){applyHeadPose(actor,values);return;}
 const speed=THREE.MathUtils.clamp(values?.headNeckSpeed??10,5,POSE_OFFSET_LIMITS.headNeckSpeed)/10;
 const angle=amplitude*Math.sin(motionPhase(time,actor.userData.name,false,speed));
 applyHeadPose(actor,{...values,headPitch:(values?.headPitch??0)+angle*(wide?.3:1),headForward:(values?.headForward??0)+angle*(wide?.445:.05)});
}
// Long sitting keeps its support pose. Blend movement into the same bounded
// torso/head controls instead of adding an extra rotation after the limits.
export function longSitPoseOffsets(name,settings,time){
 const values={...settings?.joints},motion=settings?.motion,region=settings?.region;
 if(motion==='lateral'){values['Spine:side']=(values['Spine:side']??0)+6*THREE.MathUtils.clamp((values.lateralAmount??100)/100,0,2)*Math.sin(time*3.5*(settings.lateralSpeed??1));return values;}
 if(!isLocalMotion(motion,region==='head'?'head':'upper')||motion==='headForwardWide')return values;
 const vertical=motion.startsWith('vertical');
 const amplitude=THREE.MathUtils.clamp((vertical?settings.verticalAmplitude:settings.forwardAmplitude)??1,0,2);
 const speed=(vertical?settings.speed:settings.forwardSpeed)??1;
 const wave=amplitude*Math.sin(motionPhase(time,name,motion.endsWith('Fast'),speed));
 if(region==='head'){
  const angle=THREE.MathUtils.radToDeg((vertical?.055:.085)*wave);
  const pitch=angle*(vertical?1.45:.45);
  values.headPitch=(values.headPitch??0)+pitch;
  values.headForward=(values.headForward??0)+angle-.35*pitch;
 }else values.Spine2=(values.Spine2??0)+THREE.MathUtils.radToDeg((vertical?.045:.10)*wave);
 return values;
}
// Spread manual torso flexion across the lumbar and thoracic chain.
// Spine also owns the thighs in these rigs: keep their world transforms fixed.
export function applyTorsoLean(actor,waist=0,upper=0,side=0){
 const frame=actor.getWorldQuaternion(new THREE.Quaternion());
 const right=new THREE.Vector3(1,0,0).applyQuaternion(frame);
 const forward=new THREE.Vector3(0,0,-1).applyQuaternion(frame);
 const pitch=THREE.MathUtils.degToRad(THREE.MathUtils.clamp(waist+upper,-35,65));
 const roll=THREE.MathUtils.degToRad(THREE.MathUtils.clamp(side,-30,30));
 if(!pitch&&!roll)return;
 const upperBias=Math.abs(upper)/Math.max(Math.abs(waist)+Math.abs(upper),1e-9);
 const shares=[THREE.MathUtils.lerp(.35,.15,upperBias),THREE.MathUtils.lerp(.4,.35,upperBias),THREE.MathUtils.lerp(.25,.5,upperBias)];
 for(const [i,label] of ['Spine','Spine1','Spine2'].entries()){
  const joint=rigBone(actor,label);if(!joint)continue;
  joint.updateWorldMatrix(true,true);
  const anchors=label==='Spine'?joint.children.filter(b=>b.isBone&&/_[LR]_Thigh$/.test(b.name)).map(b=>[b,b.matrixWorld.clone()]):[];
  turnJointWorld(joint,new THREE.Quaternion().setFromAxisAngle(right,pitch*shares[i]));
  turnJointWorld(joint,new THREE.Quaternion().setFromAxisAngle(forward,roll*shares[i]));
  const inverse=joint.matrixWorld.clone().invert();
  for(const [bone,matrix] of anchors){matrix.premultiply(inverse).decompose(bone.position,bone.quaternion,bone.scale);bone.updateWorldMatrix(false,true);}
 }
 actor.updateMatrixWorld(true);
}
export function normalizePoseOffsets(values={}){
 // Saved values and combined axes obey the same bounds as the sliders.
 values=Object.fromEntries(Object.entries(values).map(([key,value])=>[key,Number.isFinite(value)?THREE.MathUtils.clamp(value,key.endsWith(':curl')?-10:-(POSE_OFFSET_LIMITS[key]??0),POSE_OFFSET_LIMITS[key]??0):0]));
 const torsoKeys=['Spine','Spine2','backPitch','pelvisPitch'],total=torsoKeys.reduce((n,k)=>n+(values[k]??0),0),bounded=THREE.MathUtils.clamp(total,-35,65);
 if(total!==bounded)for(const key of torsoKeys)values[key]=(values[key]??0)*bounded/total;
 return values;
}
export function applyPoseSliders(actor,values,{normalized=false}={}){
 if(!values)return;
 if(!normalized)values=normalizePoseOffsets(values);
 const manualBase=['L UpperArm','R UpperArm','L Thigh','R Thigh','L Hand','R Hand','L Foot','R Foot'].map(label=>{const bone=rigBone(actor,label);return bone?[bone,bone.quaternion.clone(),label.includes('UpperArm')?85:label.includes('Thigh')?180:label.includes('Hand')?55:35]:null;}).filter(Boolean);
 const rotation=actor.getWorldQuaternion(new THREE.Quaternion());
 const right=new THREE.Vector3(1,0,0).applyQuaternion(rotation);
 const forward=new THREE.Vector3(0,0,1).applyQuaternion(rotation);
 const up=new THREE.Vector3(0,1,0).applyQuaternion(rotation);
 const pelvis=rigBone(actor,'Pelvis');
 if(pelvis&&(values.pelvisForward||values.pelvisLift||values.pelvisSide)){
  const groundRight=right.clone();groundRight.y=0;if(groundRight.lengthSq()<1e-8)groundRight.set(1,0,0);groundRight.normalize();
  const groundForward=groundRight.clone().cross(new THREE.Vector3(0,1,0)).normalize();
  const target=worldPosition(pelvis).addScaledVector(groundForward,(values.pelvisForward??0)/100).addScaledVector(groundRight,(values.pelvisSide??0)/100).add(new THREE.Vector3(0,(values.pelvisLift??0)/100,0));
  pelvis.position.copy(pelvis.parent.worldToLocal(target));actor.updateMatrixWorld(true);
 }
 for(const [key,label,,axis,limit] of AXIAL_JOINT_CONTROLS){
  const angle=THREE.MathUtils.clamp(values[key]??0,-limit,limit),joint=rigBone(actor,label);
  if(angle&&joint){const apply=()=>turnJointWorld(joint,new THREE.Quaternion().setFromAxisAngle({pitch:right,yaw:up,roll:forward}[axis],THREE.MathUtils.degToRad(angle)));if(label==='Neck')moveNeckIndependently(joint,apply);else apply();}
 }
 for(const [key,label] of FINGER_JOINT_CONTROLS){const joint=rigBone(actor,label),angle=THREE.MathUtils.clamp(values[key]??0,-10,85);if(joint&&angle)joint.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),THREE.MathUtils.degToRad(angle)));}
 applyTorsoLean(actor,values.Spine??0,values.Spine2??0,values['Spine:side']??0);
 if(values.lowerLean)for(const side of ['L','R'])turnJointWorld(rigBone(actor,side+' Thigh'),new THREE.Quaternion().setFromAxisAngle(right,-THREE.MathUtils.degToRad(values.lowerLean)));
 for(const [bone] of controls){
  if(bone==='Spine')continue;
  const joint=rigBone(actor,bone);
  if(!joint)continue;
  const pitch=values[bone];
  const lateral=values[bone+':side'];
  if(pitch)turnJointWorld(joint,new THREE.Quaternion().setFromAxisAngle(right,THREE.MathUtils.degToRad(pitch)));
  if(lateral){
   const axis=forward.clone().negate();
   if(bone!=='Spine'){
    const side=bone[0];
    const other=rigBone(actor,(side==='L'?'R':'L')+bone.slice(1));
    const end=rigBone(actor,side+(bone.endsWith('Thigh')?' Calf':' Forearm'));
    if(!other||!end)continue;
    const origin=worldPosition(joint);
    const outward=right.clone().multiplyScalar(origin.clone().sub(worldPosition(other)).dot(right)>=0?1:-1);
    axis.copy(worldPosition(end).sub(origin).cross(outward));
    if(axis.lengthSq()<1e-8)axis.copy(forward).multiplyScalar(outward.dot(right));
    axis.normalize();
   }
   turnJointWorld(joint,new THREE.Quaternion().setFromAxisAngle(axis,THREE.MathUtils.degToRad(lateral)));
  }
 }
 for(const side of ['L','R']){
  for(const [bone,,axes] of jointControls){
   const label=side+' '+bone;
   if(!axes.some(([axis])=>values[label+':'+axis]))continue;
   const joint=rigBone(actor,label);
   if(!joint)continue;
   const origin=worldPosition(joint);
   const incoming=origin.clone().sub(worldPosition(joint.parent)).normalize();
   const child=joint.children.find(node=>node.isBone);
   const outgoing=child?worldPosition(child).sub(origin).normalize():forward;
   const bend=incoming.clone().cross(outgoing),hinge=bone==='Forearm'||bone==='Calf',threshold=hinge?1e-8:.01;
   // A nearly straight hinge still has a meaningful bend plane. Replacing
   // it too early with the body X axis could reverse an elbow or a knee.
   if(bend.lengthSq()<threshold){bend.copy(right).addScaledVector(incoming,-right.dot(incoming));if(hinge)bend.negate();}
   if(bend.lengthSq()<threshold)bend.copy(forward).addScaledVector(incoming,-forward.dot(incoming));
   bend.normalize();
   if(bone==='Foot'||bone==='Toe0')bend.copy(right);
   const sideways=bone==='Foot'?outgoing:outgoing.clone().cross(bend).normalize();
   for(const [axis] of axes){
    let angle=values[label+':'+axis];
    if(!angle)continue;
    if(axis==='flex'&&(bone==='Forearm'||bone==='Calf')){
     const flexion=THREE.MathUtils.radToDeg(incoming.angleTo(outgoing));
     const bounded=THREE.MathUtils.clamp(angle,2-flexion,150-flexion);if(Math.abs(bounded-angle)>.01)notePoseLimit(actor,(side==='L'?'左':'右')+(bone==='Calf'?'膝部':'手肘')+'（屈伸範圍）');angle=bounded;
    }
    const direction={flex:bend,twist:bone==='Hand'?incoming:outgoing,side:sideways,lift:forward}[axis];
    const sign=axis==='lift'&&origin.clone().sub(worldPosition(joint.parent)).dot(right)<0?-1:1;
    turnJointWorld(joint,new THREE.Quaternion().setFromAxisAngle(direction,THREE.MathUtils.degToRad(angle*sign)));
   }
  }
 }
 // A diagonal drag must not combine two safe axes into an unsafe total twist.
 for(const [bone,base,degrees] of manualBase){const angle=base.angleTo(bone.quaternion),limit=THREE.MathUtils.degToRad(degrees);if(angle>limit){bone.quaternion.slerpQuaternions(base,bone.quaternion.clone(),limit/angle);const part=/Thigh/.test(bone.name)?'髖／大腿':/UpperArm/.test(bone.name)?'上臂':/Hand/.test(bone.name)?'手腕':'腳踝';notePoseLimit(actor,(bone.name.includes('_L_')?'左':'右')+part+'（多軸幅度）');}}
 constrainHips(actor);
 actor.updateMatrixWorld(true);
}

export function alignReachWrist(actor,side){
 const elbow=rigBone(actor,side+' Forearm');
 const hand=rigBone(actor,side+' Hand');
 const finger=rigBone(actor,side+' Finger2');
 if(!elbow||!hand||!finger)return;
 const wrist=worldPosition(hand);
 const armAxis=wrist.clone().sub(worldPosition(elbow));
 const handAxis=worldPosition(finger).sub(wrist);
 if(armAxis.lengthSq()<1e-8||handAxis.lengthSq()<1e-8)return;
 const correction=new THREE.Quaternion().setFromUnitVectors(handAxis.normalize(),armAxis.normalize());
 turnJointWorld(hand,correction,.75);
}

export const isWideCrouch=stance=>stance==='crouchWide'||stance==='crouchWideUltra';
export function applySupportedLowering(actor,settings,time){
  if(settings?.stance==='longSit')return applyLongSit(actor);
  const wide=isWideCrouch(settings?.stance);
  const ultraWide=settings?.stance==='crouchWideUltra';
  const crouched=wide||settings?.stance==='crouch';
  const motion=settings?.motion?.replace(/Fast$/,'');
  const phase=motionPhase(time,actor.userData.name,settings?.motion?.endsWith('Fast'),['vertical','deep','ultra'].includes(motion)?settings?.speed:motion==='forward'?settings?.forwardSpeed:1);
  const wave=(1-Math.cos(phase))/2;
  const verticalRange=MOVEMENT_RANGE.vertical*(settings?.verticalAmplitude??1);const forwardScale=settings?.forwardAmplitude??1;
  const baseLowering=settings?.baseLowering??(ultraWide ? .63 : wide ? .52 : crouched ? .30 : 0);
  const amplitude=settings?.motion==='ultra' ? (crouched ? .19 : .49)*(settings?.verticalAmplitude??1) : settings?.motion==='deep' ? (crouched ? .13 : .34)*(settings?.verticalAmplitude??1) : motion==='vertical' ? verticalRange : 0;
  let lowering=wide
   ?baseLowering-amplitude*wave
   :baseLowering+amplitude*wave+(motion==='forward'?.035*forwardScale:motion==='lateral'?.035:0);
  if(lowering>0){
   actor.updateMatrixWorld(true);
   const feet=['L','R'].map(side=>{
    const bone=rigBone(actor,side+' Foot');
    return {side,bone,point:bone.getWorldPosition(new THREE.Vector3()),rotation:bone.getWorldQuaternion(new THREE.Quaternion())};
   });
   const forward=new THREE.Vector3(0,0,1).applyQuaternion(actor.quaternion);
   if(wide){
    const right=new THREE.Vector3(1,0,0).applyQuaternion(actor.getWorldQuaternion(new THREE.Quaternion()));
    const spread=feet[0].point.clone().sub(feet[1].point).dot(right)>=0?1:-1;
    const extraWidth=ultraWide?.23:.19;
    feet[0].point.addScaledVector(right,extraWidth*spread);
    feet[1].point.addScaledVector(right,-extraWidth*spread);
   }
   // Keep the pelvis above the support surface even at 2x deep squat.
   const hipY=Math.min(...['L','R'].map(side=>worldPosition(rigBone(actor,side+' Thigh')).y));
   const minimumHipHeight=Math.max(.14,...feet.map(f=>{const hip=worldPosition(rigBone(actor,f.side+' Thigh')),knee=worldPosition(rigBone(actor,f.side+' Calf'));return .27*(hip.distanceTo(knee)+knee.distanceTo(f.point));}));
   const maximumLowering=Math.max(0,hipY-Math.min(...feet.map(f=>f.point.y))-minimumHipHeight);
   const restingLowering=Math.min(maximumLowering,baseLowering+(wide?0:motion==='forward'?.035*forwardScale:motion==='lateral'?.035:0));
   // Fit the oscillation itself into the available knee range. Clipping the
   // result after oscillation created a long stationary plateau at deep settings.
   lowering=wide?restingLowering-Math.min(amplitude,restingLowering)*wave:restingLowering+Math.min(amplitude,Math.max(0,maximumLowering-restingLowering))*wave;
   actor.position.y-=lowering;
   if(motion==='forward')actor.position.addScaledVector(forward,MOVEMENT_RANGE.forward*forwardScale*Math.sin(phase));
   if(settings?.motion==='lateral')actor.position.addScaledVector(new THREE.Vector3(1,0,0).applyQuaternion(actor.quaternion),MOVEMENT_RANGE.lateral*THREE.MathUtils.clamp((settings?.joints?.lateralAmount??100)/100,0,2)*Math.sin(time*3.5*(settings?.lateralSpeed??1)));
   actor.updateMatrixWorld(true);
   for(const {side,bone,point,rotation} of feet){
    const limits=wide?{minReach:.25,maxReach:1,shoulder:1.85,elbow:2.65}:{minReach:.25,maxReach:1,shoulder:2.6,elbow:2.65,hinge:true};
    poseLeg(actor,side,point,1,point.clone().addScaledVector(forward,.35).add(new THREE.Vector3(0,.28,0)),limits);
    bone.quaternion.copy(bone.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(rotation));
    actor.updateMatrixWorld(true);
   }
  }
}

// Call after arm/wrist support: move fingers only, preserving the hand target.
export function applyHandGrip(actor,values,time){
 const strength=THREE.MathUtils.clamp((values?.gripAmplitude??0)/100,0,1);
 const hold=THREE.MathUtils.clamp((values?.gripHold??0)/100,0,1);
 if(!strength&&!hold)return;
 const speed=THREE.MathUtils.clamp(values?.gripSpeed??10,5,30)/10;

 for(const side of ['L','R']){
  const prefix=side==='L'?'Left':'Right';
  const amount=THREE.MathUtils.clamp((values?.['grip'+prefix+'Amount']??100)/100,0,1);
  const sideSpeed=THREE.MathUtils.clamp((values?.['grip'+prefix+'Speed']??10)/10,.5,3);
  const phase=time*2.4*THREE.MathUtils.clamp(speed*sideSpeed,.5,3);
  // These rigs mirror finger geometry, but both finger chains curl about +Z.
  // Smooth open-close cycle, with slightly staggered fingers.
  for(let finger=0;finger<=4;finger++){
   const closed=(hold+(1-hold)*(1-Math.cos(phase-finger*.07))*.5*strength)*amount;
   for(let joint=0;joint<3;joint++){
    const bone=rigBone(actor,side+' Finger'+finger+(joint||''));if(!bone)continue;
    const manual=THREE.MathUtils.degToRad(Math.max(0,values?.[side+' Finger'+finger+(joint||'')+':curl']??0));
    const angle=Math.min((finger===0?[.40,.70,.55]:[1.05,1.45,1.05])[joint]*closed,Math.max(0,1.5-manual));
    bone.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),angle));
   }
  }
 }
 actor.updateMatrixWorld(true);
}

// Jaw rotation keeps the chin attached. The previous local rotation is restored
// before each mixer tick and also before reapplication at the same timestamp.
export function applyMouthBreathing(actor,values={},time){
 const old=actor.userData.mouthBreathRestore;if(old){old.bone.quaternion.copy(old.quaternion);delete actor.userData.mouthBreathRestore;}
 if(values?.mouthBreath===0)return;
 const jaw=rigBone(actor,'MJaw'),bottom=rigBone(actor,'MBottomLip'),upper=rigBone(actor,'MUpperLip'),left=rigBone(actor,'LMouthCorner'),right=rigBone(actor,'RMouthCorner');if(!jaw||!bottom||!upper||!left||!right)return;
 actor.updateMatrixWorld(true);const axis=worldPosition(left).sub(worldPosition(right)).normalize(),lip=worldPosition(bottom).sub(worldPosition(jaw)),down=worldPosition(bottom).sub(worldPosition(upper)).normalize();
 const sign=Math.sign(lip.clone().cross(down).dot(axis))||1;
 const amplitude=THREE.MathUtils.clamp((values.mouthAmplitude??45)/100,0,1),speed=THREE.MathUtils.clamp((values.mouthSpeed??10)/10,.5,3);
 const wave=(1-Math.cos(time*1.55*speed+(actor.userData.name==='Karina'?.47:0)))/2;
 actor.userData.mouthBreathRestore={bone:jaw,quaternion:jaw.quaternion.clone()};
 turnJointWorld(jaw,new THREE.Quaternion().setFromAxisAngle(axis,sign*.18*amplitude*wave));actor.updateMatrixWorld(true);
}

