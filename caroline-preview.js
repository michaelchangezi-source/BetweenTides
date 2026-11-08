import * as T from './vendor/three.module.js';
import {loadCharacters,createCharacter,animateCharacter} from './characters.js';
import {createWashAppearance} from './shower-appearance.js';
import {readCaroline as readCarolineSource,saveCaroline as saveCarolineSource,CAROLINE_DEFAULTS,normalizeCaroline} from './caroline-profile.js';
import {readBodyProfile,saveBodyProfile,bodyDefaults,normalizeBodyProfile} from './body-customization-profile.js';
import {prepareCustomBody} from './body-customization-runtime.js';
import {readSunderlandCaroline,saveSunderlandCaroline} from './sunderland-caroline-profile.js';
import {CHEST_SHAPES,HIP_SHAPES} from './sunderland-design.js';
import {applyLongSit,supportLongSitHands} from './long-sit.js';
import {rigBone} from './couple-pose-helper.js';
import {disposeSceneGraph} from './scene-disposal.js';

const editor=document.body.dataset.subject==='GameBodyEditor',selectedHeroine=new URLSearchParams(location.search).get('character')==='Karina'?'Karina':'Sunderland';
const transferred=document.body.dataset.subject==='SunderlandCaroline',candidateLabel=editor?selectedHeroine:transferred?'Sunderland':'Caroline',candidateFactory=editor?selectedHeroine+'Editor':transferred?'SunderlandCaroline':'Caroline',comparisonName=editor&&selectedHeroine==='Karina'?'Sunderland':'Karina';
let editorDirty=false;
const readCaroline=editor?()=>readBodyProfile(selectedHeroine):transferred?readSunderlandCaroline:readCarolineSource,saveCaroline=editor?p=>{editorDirty=true;return saveBodyProfile(selectedHeroine,p);}:transferred?saveSunderlandCaroline:saveCarolineSource;
const $=id=>document.getElementById(id),stage=$('stage'),canvas=$('world');
if(editor){document.querySelector('.back').onclick=e=>{if(parent!==window){e.preventDefault();parent.postMessage({type:'last-home-body-editor-close',saved:editorDirty},location.origin);}};$('heroine').value=selectedHeroine;document.querySelector('h1').textContent=selectedHeroine;document.title=selectedHeroine+' · 遊戲身形調整';$('heroine').onchange=()=>location.href='./character-body-editor.html?character='+$('heroine').value+'&compare=1';$('comparison-note').innerHTML='左：'+selectedHeroine+' · 右：'+comparisonName+'<br>同一光線、視角及動作 · 分別保存設定';$('compare').textContent='與 '+comparisonName+' 並排比較';}
const errors=[];
function fail(e){const message=e?.message||String(e);errors.push(message);$('error').textContent=message;$('loading').hidden=true;}
addEventListener('error',e=>fail(e.error||e.message));addEventListener('unhandledrejection',e=>fail(e.reason));
const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:true});
renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.AgXToneMapping;renderer.toneMappingExposure=1.15;
const scene=new T.Scene();scene.background=new T.Color('#d6dfd9');scene.fog=new T.Fog('#d6dfd9',12,30);
const camera=new T.PerspectiveCamera(36,1,.035,60),holder=new T.Group(),comparisonHolder=new T.Group();scene.add(holder,comparisonHolder);comparisonHolder.visible=false;
scene.add(new T.HemisphereLight('#fff9ee','#889e94',2.4));
const key=new T.DirectionalLight('#fff0de',2.9);key.position.set(-3,5,5);scene.add(key);
const fill=new T.DirectionalLight('#d6e8f4',1.7);fill.position.set(4,3,1);scene.add(fill);
const rim=new T.DirectionalLight('#ffffff',2);rim.position.set(1,4,-4);scene.add(rim);
const floor=new T.Mesh(new T.PlaneGeometry(60,60),new T.MeshStandardMaterial({color:'#c4d0c6',roughness:1}));floor.rotation.x=-Math.PI/2;floor.position.y=-.012;scene.add(floor);
const grid=new T.GridHelper(10,20,'#9eafa3','#bac9bf');grid.position.y=-.008;scene.add(grid);
let actor,npc,karina=null,karinaBase=[],comparing=false,loaded=false,busy=false,elapsed=0,yaw=.35,pitch=.04,distance=.66,focus='face',destination=null,travel=0;
let draft=readCaroline(),base=[],dialogOpen=false;
const keys=new Set(),inputs={},jointOffsets={},auditSamples=[];
const jointDefinitions=[['Neck','頸部'],['Head','頭部'],['Spine1','腰背'],['L UpperArm','左上臂'],['R UpperArm','右上臂'],['L Forearm','左手肘'],['R Forearm','右手肘'],['L Hand','左手腕'],['R Hand','右手腕'],['L Thigh','左髖'],['R Thigh','右髖'],['L Calf','左膝'],['R Calf','右膝']];
function range(parent,key,label,min,max,step,unit='%',kind='body'){
 const row=document.createElement('label');row.className='range';const text=document.createElement('span'),out=document.createElement('output'),input=document.createElement('input');text.textContent=label;input.type='range';Object.assign(input,{min,max,step,value:kind==='joint'?0:draft[key]});input.setAttribute('aria-label',label);
 const update=()=>{const value=Number(input.value);out.value=unit==='cm'?Math.round(value*100)+' cm':unit==='°'?value+'°':Math.round(value*100)+'%';if(kind==='joint')jointOffsets[key]=value;else draft[key]=value;};
 input.oninput=()=>{update();if(kind!=='joint'){if(editor)queuePreview();else $('status').textContent='比例已調整，按儲存更新模型。';}};update();row.append(text,out,input);$(parent).append(row);if(kind!=='joint')inputs[key]=input;
}
for(const [key,label,min,max,step,unit]of [['height','身高',1.48,1.9,.01,'cm'],['bodyWidth','體型寬厚',.85,1.2,.01],['waist','腰部比例',.82,1.12,.01],['pelvisWidth','胯部寬度',.88,1.22,.01],['thigh','大腿比例',.88,1.22,.01],['fullness','胸部豐滿度 100%–300%',1,3,.01],['hipFullness','臀部豐滿度 100%–300%',1,3,.01]])range('body-controls',key,label,min,max,step,unit);
for(const [key,label,min,max]of [['jaw','下顎寬度',.86,1.1],['cheek','面頰比例',.94,1.1],['lip','嘴唇比例',.9,1.15]])range('face-controls',key,label,min,max,.01);
for(const [key,label]of jointDefinitions)range('joint-controls',key,label,-55,55,1,'°','joint');
for(const [key,rows]of [['chest',CHEST_SHAPES],['hips',HIP_SHAPES]]){for(const [id,label]of rows)$(key).add(new Option(label,id));$(key).value=draft[key];$(key).onchange=()=>{draft[key]=$(key).value;if(editor)queuePreview();else $('status').textContent='輪廓已選擇，按儲存更新。';};}
function sync(){for(const [k,input]of Object.entries(inputs)){input.value=draft[k];input.oninput();}for(const k of ['chest','hips'])$(k).value=draft[k];}
function resetJoints(){for(const input of $('joint-controls').querySelectorAll('input')){input.value=0;input.oninput();}}
$('reset-joints').onclick=resetJoints;
function removeActor(){if(!actor)return;actor.userData.carolineAppearance?.dispose();actor.userData.mixer?.stopAllAction();disposeSceneGraph(holder);actor=null;}
let previewPending=false,previewScheduled=false;
function queuePreview(){
 previewPending=true;
 if(!loaded||busy||previewScheduled)return;
 previewScheduled=true;
 requestAnimationFrame(async()=>{previewScheduled=false;if(!previewPending)return;previewPending=false;await rebuild(false);if(previewPending)queuePreview();});
}
async function rebuild(persist=true){
 if(!loaded||busy)return;busy=true;$('apply').disabled=true;$('loading').hidden=false;
 // Let the loading notice paint before the shared surface is fitted.
 await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
 try{
  if(persist)draft=saveCaroline(draft);else draft=editor?normalizeBodyProfile(selectedHeroine,draft):normalizeCaroline(draft);
  const previous=editor&&actor?{position:actor.position.clone(),quaternion:actor.quaternion.clone()}:null;
  const replacement=createCharacter(candidateFactory,{bodyProfileOverride:editor?draft:null});removeActor();actor=replacement;holder.add(actor);if(previous){actor.position.copy(previous.position);actor.quaternion.copy(previous.quaternion);}else{actor.position.set(0,0,0);actor.rotation.y=0;}
  base=[];actor.traverse(b=>{if(b.isBone)base.push([b,b.position.clone(),b.quaternion.clone()]);});
  destination=null;keys.clear();travel=0;if(!editor||persist){resetJoints();$('pose').value='idle';}$('dialog').hidden=true;dialogOpen=false;
  if(editor){actor.updateMatrixWorld(true);renderer.render(scene,camera);}$('error').textContent='';
  $('status').textContent=editor&&!persist?'即時預覽已更新 · 未儲存':`已載入 · ${Math.round(draft.height*100)} cm · 共用女性活動模型／Bip01 骨架`;
 }catch(e){fail(e);}finally{busy=false;$('apply').disabled=false;$('loading').hidden=true;if(editor&&previewPending)queuePreview();}
}
$('apply').onclick=()=>rebuild();$('reset').onclick=()=>{draft={...(editor?bodyDefaults(selectedHeroine):transferred?readCarolineSource():CAROLINE_DEFAULTS)};sync();void rebuild();};
function setFocus(value){focus=value;$('pose').value='idle';if(value==='walk'){comparing=false;comparisonHolder.visible=false;$('compare').setAttribute('aria-pressed','false');$('comparison-note').hidden=true;}$('badge').innerHTML=comparing?candidateLabel.toUpperCase()+' / '+comparisonName.toUpperCase()+' <span>SAME LIGHT / SHARED RIG</span>':candidateLabel.toUpperCase()+' <span>FIRST LOOK / 01</span>';distance=focus==='face'?(comparing?1.25:.66):focus==='walk'?5:comparing?4.5:3.3;pitch=focus==='face'?.04:.08;destination=null;keys.clear();if(actor){actor.position.set(0,0,0);actor.rotation.y=0;}if(npc)npc.visible=focus==='walk';grid.visible=focus==='walk';for(const button of document.querySelectorAll('[data-focus]'))button.setAttribute('aria-pressed',String(button.dataset.focus===focus));$('instructions').textContent=focus==='walk'?'點地面／WASD 行走 · E 與 Michael 交談 · 拖曳轉鏡':'拖曳轉鏡 · 滾輪縮放 · 同一套活動骨架與蒙皮';}
$('compare').onclick=async()=>{
 if(busy||!loaded)return;busy=true;$('loading').hidden=false;
 await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
 try{
  if(!karina){karina=prepareCustomBody(createCharacter(comparisonName,{bodyProfile:false}),{daywear:false});karina.userData.compareAppearance=karina.userData.carolineAppearance;comparisonHolder.add(karina);karina.traverse(b=>{if(b.isBone)karinaBase.push([b,b.position.clone(),b.quaternion.clone()]);});}
  comparing=!comparing;comparisonHolder.visible=comparing;$('compare').setAttribute('aria-pressed',String(comparing));$('comparison-note').hidden=!comparing;
  setFocus('body');$('status').textContent=comparing?'並排比較已啟動：左 '+candidateLabel+'、右現有 '+comparisonName+'；同一光線、視角與動作。':'已返回 '+candidateLabel+' 單人預覽。';
 }catch(e){fail(e);}finally{busy=false;$('loading').hidden=true;if(editor&&previewPending)queuePreview();}
};
for(const b of document.querySelectorAll('[data-focus]'))b.onclick=()=>setFocus(b.dataset.focus);
for(const b of document.querySelectorAll('[data-yaw]'))b.onclick=()=>{yaw=Number(b.dataset.yaw);if(actor)actor.rotation.y=0;};
$('pose').onchange=()=>{destination=null;keys.clear();resetJoints();};
function talk(){if(!actor||focus!=='walk'||actor.position.distanceTo(npc.position)>2.4)return;keys.clear();destination=null;dialogOpen=true;$('dialog').hidden=false;$('dialog').querySelector('small').textContent=candidateLabel.toUpperCase();$('line').textContent=('Michael：「歡迎來到河灣，Caroline。」\nCaroline：「你好！我想先四處走走，熟習一下這個地方。」').replaceAll('Caroline',candidateLabel);actor.userData.talking=true;npc.userData.talking=true;actor.rotation.y=Math.atan2(npc.position.x-actor.position.x,npc.position.z-actor.position.z);}
$('interact').onclick=talk;$('close-dialog').onclick=()=>{dialogOpen=false;$('dialog').hidden=true;actor.userData.talking=false;npc.userData.talking=false;};
addEventListener('keydown',e=>{if(e.target.matches('input,select,textarea'))return;if(e.code==='KeyE'){talk();return;}if(e.code==='Escape'){$('close-dialog').click();return;}if(focus!=='walk'||dialogOpen)return;if(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)){e.preventDefault();keys.add(e.code);destination=null;}});
canvas.addEventListener('blur',()=>keys.clear());addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',()=>keys.clear());
document.addEventListener('visibilitychange',()=>{if(document.hidden)keys.clear();});
let drag=null;
canvas.onpointerdown=e=>{canvas.focus();drag={start:[e.clientX,e.clientY],last:[e.clientX,e.clientY],moved:false};canvas.setPointerCapture(e.pointerId);};
canvas.onpointermove=e=>{if(!drag)return;const dx=e.clientX-drag.last[0],dy=e.clientY-drag.last[1];if(Math.hypot(e.clientX-drag.start[0],e.clientY-drag.start[1])>5)drag.moved=true;if(drag.moved){yaw-=dx*.007;pitch=T.MathUtils.clamp(pitch+dy*.005,-.3,.65);}drag.last=[e.clientX,e.clientY];};
canvas.onpointerup=e=>{if(drag&&!drag.moved&&focus==='walk'&&!dialogOpen){const r=canvas.getBoundingClientRect(),ray=new T.Raycaster();ray.setFromCamera(new T.Vector2((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2),camera);const p=ray.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),0),new T.Vector3());if(p)destination=p.clamp(new T.Vector3(-4,0,-4),new T.Vector3(4,0,4));}drag=null;};canvas.onpointercancel=()=>drag=null;
canvas.onwheel=e=>{e.preventDefault();distance=T.MathUtils.clamp(distance+e.deltaY*.0025,focus==='face'?.42:1.7,8);};
function resize(){const w=stage.clientWidth,h=stage.clientHeight;renderer.setPixelRatio(Math.min(devicePixelRatio,1.4,Math.sqrt(1500000/(w*h))));renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}new ResizeObserver(resize).observe(stage);resize();
function health(subject=actor){
 const actor=subject;const meshes=[],bounds=new T.Box3();let invalid=0,weightError=0,missingBones=[];actor.updateMatrixWorld(true);
 actor.traverse(m=>{if(!m.isSkinnedMesh||!m.visible)return;const g=m.geometry;let count=0;m.skeleton.update();for(const id of new Set(g.index?.array||Array.from({length:g.attributes.position.count},(_,i)=>i))){const v=m.getVertexPosition(id,new T.Vector3());if(!v.toArray().every(Number.isFinite))invalid++;else bounds.expandByPoint(m.localToWorld(v));const w=g.attributes.skinWeight;if(w)weightError=Math.max(weightError,Math.abs(w.getX(id)+w.getY(id)+w.getZ(id)+w.getW(id)-1));count++;}meshes.push({name:m.name,vertices:count,bones:m.skeleton.bones.length});});
 for(const label of ['Pelvis','Spine','Spine1','Spine2','Neck','Head','L UpperArm','R UpperArm','L Forearm','R Forearm','L Hand','R Hand','L Thigh','R Thigh','L Calf','R Calf','L Foot','R Foot'])if(!rigBone(actor,label))missingBones.push(label);
 const seam=(actor.userData.carolineAppearance??actor.userData.compareAppearance)?.info.measureSeam?.()||[];return {name:actor.userData.name,transferredBodyProfile:actor.userData.transferredBodyProfile||null,maxNeckGapMm:Math.max(0,...seam)*1000,source:actor.userData.carolineRig?.source||'wash-free-activity',profile:actor.userData.customBodyProfile??actor.userData.carolineProfile??actor.userData.karinaPreview,hair:actor.userData.hairStyle,removedDonorHairTriangles:actor.userData.carolineHairCleanup||0,pose:$('pose').value,position:actor.position.toArray(),travelMetres:travel,measuredHeightMetres:bounds.max.y-bounds.min.y,meshes,invalidVertices:invalid,maxWeightError:weightError,missingBones,errors:[...errors],animation:actor.userData.actions?Object.keys(actor.userData.actions):[],passed:invalid===0&&weightError<1e-4&&missingBones.length===0&&errors.length===0};
}
$('audit').onclick=()=>{try{const report=health();if(comparing){report.comparison=health(karina);report.passed&&=report.comparison.passed;}auditSamples.push(report);$('diagnostics').textContent=JSON.stringify(report,null,2);$('status').textContent=report.passed?'骨架／蒙皮檢查通過：關節齊全、座標有限、權重正常。':'檢查發現問題，請查看模型檢查。';}catch(e){fail(e);}};
$('export').onclick=()=>{const data={version:1,character:candidateLabel,bodyTemplate:'wash-free-activity',profile:readCaroline()},url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download=candidateLabel+'-body-profile.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
function frame(now){
 requestAnimationFrame(frame);const dt=Math.min(.05,(now-last)/1000);last=now;if(!actor||busy||document.hidden)return;elapsed+=dt;
 for(const [b,p,q]of base){b.position.copy(p);b.quaternion.copy(q);}actor.position.y=0;if(comparing){const spread=focus==='face'?.32:.58;actor.position.x=-spread*Math.cos(yaw);actor.position.z=spread*Math.sin(yaw);actor.rotation.y=0;}
 let speed=0;const pose=$('pose').value;
 if(focus==='walk'&&!dialogOpen){
  const direction=new T.Vector3(Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft')),0,Number(keys.has('KeyS')||keys.has('ArrowDown'))-Number(keys.has('KeyW')||keys.has('ArrowUp')));
  if(direction.lengthSq())direction.normalize().applyAxisAngle(new T.Vector3(0,1,0),yaw);else if(destination){direction.copy(destination).sub(actor.position);direction.y=0;if(direction.length()<.06)destination=null;else direction.normalize();}
  if(direction.lengthSq()&&(keys.size||destination)){
   const step=direction.clone().multiplyScalar(1.3*dt),next=actor.position.clone().add(step);next.x=T.MathUtils.clamp(next.x,-4,4);next.z=T.MathUtils.clamp(next.z,-4,4);
   if(next.distanceTo(npc.position)>.7){const moved=actor.position.distanceTo(next);actor.position.copy(next);speed=moved/dt;travel+=moved;actor.rotation.y=Math.atan2(direction.x,direction.z);}
  }
 }
 actor.userData.talking=dialogOpen||pose==='talk';animateCharacter(actor,speed>0?speed/2.8:pose==='walk'?1.3/2.8:0,elapsed);
 if(pose==='sit'){applyLongSit(actor);supportLongSitHands(actor);}
 if(pose==='reach'){rigBone(actor,'L UpperArm').rotateX(-.65);rigBone(actor,'R UpperArm').rotateX(-.65);rigBone(actor,'L Forearm').rotateY(.65);rigBone(actor,'R Forearm').rotateY(-.65);}
 for(const [label]of jointDefinitions){const angle=jointOffsets[label]||0;if(angle)rigBone(actor,label)?.rotateX(T.MathUtils.degToRad(angle));}actor.updateMatrixWorld(true);
 if(npc.visible)animateCharacter(npc,0,elapsed+.2);
 if(comparing&&karina){
  const spread=focus==='face'?.32:.58;karina.position.set(spread*Math.cos(yaw),0,-spread*Math.sin(yaw));karina.rotation.y=0;for(const [b,p,q]of karinaBase){b.position.copy(p);b.quaternion.copy(q);}karina.userData.talking=pose==='talk';animateCharacter(karina,pose==='walk'?1.3/2.8:0,elapsed);
  for(const label of ['Idle','Walk','Run','Talk'])karina.userData.actions[label].time=actor.userData.actions[label].time;karina.userData.mixer.update(0);
  if(pose==='sit'){applyLongSit(karina);supportLongSitHands(karina);}
  if(pose==='reach'){rigBone(karina,'L UpperArm').rotateX(-.65);rigBone(karina,'R UpperArm').rotateX(-.65);rigBone(karina,'L Forearm').rotateY(.65);rigBone(karina,'R Forearm').rotateY(-.65);}
  for(const [label]of jointDefinitions){const angle=jointOffsets[label]||0;if(angle)rigBone(karina,label)?.rotateX(T.MathUtils.degToRad(angle));}karina.updateMatrixWorld(true);
 }

 const target=focus==='face'?rigBone(actor,'Head').getWorldPosition(new T.Vector3()).add(new T.Vector3(0,.045,0)):pose==='sit'?rigBone(actor,'Pelvis').getWorldPosition(new T.Vector3()).add(new T.Vector3(0,.28,.25)):actor.position.clone().add(new T.Vector3(0,.9,0));
 if(comparing){const other=focus==='face'?rigBone(karina,'Head').getWorldPosition(new T.Vector3()).add(new T.Vector3(0,.045,0)):pose==='sit'?rigBone(karina,'Pelvis').getWorldPosition(new T.Vector3()).add(new T.Vector3(0,.28,.25)):karina.position.clone().add(new T.Vector3(0,.9,0));target.lerp(other,.5);}
 camera.position.copy(target).add(new T.Vector3(Math.sin(yaw)*Math.cos(pitch)*distance,Math.sin(pitch)*distance,Math.cos(yaw)*Math.cos(pitch)*distance));camera.lookAt(target);
 $('interact').hidden=focus!=='walk'||dialogOpen||actor.position.distanceTo(npc.position)>2.4;
 if(now-lastDraw>1000/30){renderer.render(scene,camera);lastDraw=now;}
}
if(editor){$('save-game').onclick=()=>{try{saveBodyProfile(selectedHeroine,draft);$('status').textContent='已保存，正在套用到正式遊戲…';if(parent!==window)parent.postMessage({type:'last-home-body-profile-applied'},location.origin);else location.href='./index.html';}catch(e){fail(e);}};}
let last=performance.now(),lastDraw=0;
try{await loadCharacters();loaded=true;npc=createCharacter('Michael');npc.position.set(1.5,0,-1.1);npc.rotation.y=-.8;npc.visible=false;scene.add(npc);await rebuild(false);for(const id of ['apply','reset','export','audit'])$(id).disabled=false;if(editor)$('save-game').disabled=false;setFocus('face');requestAnimationFrame(frame);if(new URLSearchParams(location.search).get('compare')==='1')await $('compare').onclick();}catch(e){fail(e);}
