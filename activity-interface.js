import {createActivityEditLock} from './activity-edit-lock.js';
// Shared presentation only: existing controls retain their handlers and values.
export function activityGroup(title,open=false){const d=document.createElement('details'),s=document.createElement('summary');s.textContent=title;d.open=open;d.append(s);return d;}
export function activityActorTabs(host,actors,lockOptions){
 const locks=lockOptions?actors.map(a=>createActivityEditLock(a.panel,a.name,lockOptions)):[];
 if(!document.getElementById('activity-interface-style')){const style=document.createElement('style');style.id='activity-interface-style';style.textContent=`
 .activity-controls{width:100%;text-align:left;box-sizing:border-box;font:14px sans-serif}
 .activity-controls [hidden]{display:none!important}.activity-controls .actor-tabs{display:flex;gap:6px;position:sticky;top:0;background:#17343c;z-index:2;padding:6px 0}
 .activity-controls .actor-tabs button{flex:1;margin:0;padding:10px;border:1px solid #82978f;border-radius:6px;color:inherit;background:#17343c}
 .activity-controls .actor-tabs button[aria-pressed=true]{background:#36594f;border-color:#e1d2a6;font-weight:bold}
 .activity-controls details{border:1px solid #667e7866;border-radius:6px;margin:8px 0;padding:8px}
 .activity-controls summary{cursor:pointer;font-weight:bold;padding:5px 0}.activity-controls label{display:grid!important;grid-template-columns:minmax(0,1fr);gap:5px;margin:10px 0}
 .activity-controls select{box-sizing:border-box;width:100%;min-height:36px;background:#17343c;color:#f0eadb;border:1px solid #82978f;border-radius:5px;padding:5px;font:inherit}
 .activity-controls input[type=range]{width:100%;max-width:100%;margin:3px 0}.activity-controls small{display:block;line-height:1.5;opacity:.85}
 .activity-controls button{max-width:100%;min-height:34px}.activity-controls .activity-primary{border-left:3px solid #c6b98b;padding-left:10px}
 `;document.head.append(style);}
 host.classList.add('activity-controls');host.style.display='block';
 const tabs=document.createElement('div');tabs.className='actor-tabs';tabs.setAttribute('aria-label','選擇要調整的角色');
 const buttons=actors.map(({name,panel})=>{panel.dataset.activityActor=name;const b=document.createElement('button');b.type='button';b.textContent=name;b.setAttribute('aria-label','調整 '+name+' 自選動作');tabs.append(b);return b;});
 let available=actors.map(a=>a.name);const select=name=>{if(!available.includes(name))name=available[0];actors.forEach((a,i)=>{const selected=a.name===name&&available.includes(a.name);a.panel.hidden=!selected;buttons[i].setAttribute('aria-pressed',String(selected));});select.onSelect?.(name);};select.refreshLocks=()=>locks.forEach(lock=>lock.update());select.setAvailable=names=>{select.refreshLocks();available=names;buttons.forEach((b,i)=>b.hidden=!names.includes(actors[i].name));select(names[0]);};
 buttons.forEach((b,i)=>b.onclick=()=>select(actors[i].name));const summary=host.querySelector(':scope > summary');if(summary)summary.after(tabs);else host.prepend(tabs);select(actors[0].name);return select;
}
export function organizeActorControls(panel,joints,name){
 const primary=document.createElement('div');primary.className='activity-primary';
 const motion=activityGroup('持續動作 · 速度與幅度'),hands=activityGroup('雙手 · 預設手勢與抓握'),knees=activityGroup('下肢 · 支撐與屈膝'),shortcuts=activityGroup('快捷組合'),audio=activityGroup('聲音');
 const kneeHint=document.createElement('small');kneeHint.textContent='各種姿勢均可使用；已經深屈時，按剩餘關節範圍增加。原位會取消這項額外屈膝。';knees.append(kneeHint);
 // Move direct controls out of the advanced panel without rebuilding inputs.
 for(const label of [...panel.querySelectorAll('label')]){const select=label.querySelector('select'),input=label.querySelector('input'),caption=(select||input)?.getAttribute('aria-label')||'';
  if(caption===name+' 姿勢')primary.append(label);
  else if(caption===name+' 持續動作'||caption.includes('移動範圍')||/^.* (上下|前後|左右)移動(速度|幅度)$/.test(caption))motion.append(label);
  else if(caption===name+' 手部')hands.append(label);
  else if([name+' 坐臥屈膝',name+' 屈膝程度'].includes(caption))knees.append(label);
 }
 for(const button of [...panel.querySelectorAll('button')]){if(/超低位寬蹲：|停止自動移動/.test(button.textContent))shortcuts.append(button);}
 for(const child of [...panel.children]){if(child.tagName==='DETAILS'&&child!==joints&&child.textContent.includes('呼吸聲'))audio.append(child);}
 const motionChoice=[...motion.children].find(n=>n.querySelector?.('select')?.getAttribute('aria-label')===name+' 持續動作');if(motionChoice)motion.querySelector('summary').after(motionChoice);
 const linkage=joints.querySelector('.activity-joint-linkage');if(linkage)primary.append(linkage);
 const limitStatus=joints.querySelector('[data-pose-limit-status]');if(limitStatus)primary.append(limitStatus);
 const hint=document.createElement('small');hint.textContent='先揀姿勢，再設定持續動作。每位角色各自保留設定。';primary.prepend(hint);
 const syncGroup=activityGroup('左右關節同步鎖定'),sync=joints.querySelector('.activity-bilateral-sync');if(sync)syncGroup.append(sync);
 const grip=[...joints.children].find(n=>n.tagName==='DETAILS'&&n.querySelector('summary')?.textContent==='雙手抓握');if(grip)hands.append(grip);
 joints.querySelector('summary').textContent='關節微調 · 按身體部位分類';
 panel.prepend(primary);panel.append(motion,hands,knees,syncGroup,shortcuts,joints,audio);
}

// Keep the controls at the edge and centre the scene in the remaining space.
export function createActivityDock(panel,camera,{night=false}={}){
 if(!document.getElementById('activity-dock-style')){const style=document.createElement('style');style.id='activity-dock-style';style.textContent=`
 .activity-docked{position:fixed!important;left:auto!important;right:8px!important;top:8px!important;bottom:8px!important;width:min(340px,38vw)!important;min-width:0!important;max-width:38vw!important;max-height:calc(100vh - 16px)!important;overflow:auto!important;box-sizing:border-box;padding:10px!important;background:#17343cf5!important;font:13px sans-serif!important;z-index:90!important}
 .activity-docked button{font-size:12px!important;padding:7px!important}.activity-docked .couple-panel-bar{position:static}.activity-docked .couple-panel-bar button:not(.couple-panel-toggle){display:none}.activity-docked .activity-controls{font-size:13px}
 .activity-docked.activity-peek{width:auto!important;max-width:200px!important;height:44px!important;bottom:auto!important;overflow:hidden!important}
 .activity-docked.activity-peek>*:not(.activity-dock-toggle){display:none!important}.activity-dock-toggle[hidden]{display:none!important}.activity-dock-toggle{position:sticky;top:0;z-index:4;display:block;margin:0 0 6px auto}
 body.activity-night-editing #dialog{visibility:hidden!important;pointer-events:none!important}
 @media(max-width:700px){.activity-docked{left:8px!important;right:8px!important;top:auto!important;bottom:8px!important;width:calc(100vw - 16px)!important;max-width:none!important;max-height:38vh!important}.activity-docked.activity-peek{left:auto!important;top:8px!important;bottom:auto!important;width:auto!important}}
 `;document.head.append(style);}
 const toggle=document.createElement('button');toggle.type='button';toggle.className='activity-dock-toggle';toggle.textContent='收起控制 · 看清人物';toggle.hidden=true;panel.prepend(toggle);
 let enabled=false,peek=false,previousView=null,last='';
 toggle.onclick=()=>{peek=!peek;panel.classList.toggle('activity-peek',peek);toggle.textContent=peek?'展開動作控制':'收起控制 · 看清人物';update(enabled);};
 function update(active){
  if(active&&!enabled)previousView=camera.view?.enabled?{...camera.view}:null;
  enabled=!!active;panel.classList.toggle('activity-docked',enabled);toggle.hidden=!enabled;
  if(night)document.body.classList.toggle('activity-night-editing',enabled);
  const visible=enabled&&!peek&&panel.getClientRects().length>0&&!panel.classList.contains('couple-panel-collapsed');
  const small=innerWidth<=700,rect=visible?panel.getBoundingClientRect():null;
  const x=rect&&!small?(innerWidth-rect.left)/2:0,y=rect&&small?(innerHeight-rect.top)/2:0;
  const key=[innerWidth,innerHeight,x,y,enabled].join(',');if(key===last)return;last=key;
  if(enabled&&visible)camera.setViewOffset(innerWidth,innerHeight,x,y,innerWidth,innerHeight);
  else if(previousView)camera.setViewOffset(previousView.fullWidth,previousView.fullHeight,previousView.offsetX,previousView.offsetY,previousView.width,previousView.height);
  else camera.clearViewOffset();
 }
 function dispose(){update(false);toggle.remove();panel.classList.remove('activity-peek');}
 return {update,dispose,show(){peek=false;panel.classList.remove('activity-peek','couple-panel-collapsed');toggle.textContent='收起控制 · 看清人物';update(true);}};
}
