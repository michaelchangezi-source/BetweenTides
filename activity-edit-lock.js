// Editor locks protect configuration; animation time continues normally.
export const activityLocked=(session,name)=>session?.activityLocks?.[name]===true;
export const anyActivityLocked=session=>Object.values(session?.activityLocks??{}).some(value=>value===true);
export const normalizeActivityLocks=source=>Object.fromEntries(['Michael','Karina','Sunderland'].map(name=>[name,source?.[name]===true]));
export function createActivityEditLock(panel,name,{getSession,onLock,isBlocked}){
 const field=document.createElement('fieldset');field.className='activity-edit-fields';field.style.cssText='border:0;padding:0;margin:0;min-width:0';
 const independent=[...panel.children].filter(c=>c.dataset.activityLockIndependent==='true');
 for(const child of [...panel.childNodes])if(!independent.includes(child))field.append(child);
 const button=document.createElement('button');button.type='button';button.className='activity-edit-lock';button.setAttribute('aria-label',name+' 鎖定位置／動作');
 const status=document.createElement('small');status.setAttribute('role','status');
 panel.append(button,status,field,...independent);
 let previous='';const update=()=>{const session=getSession(),locked=activityLocked(session,name),blocked=!!isBlocked?.(session,name),key=locked+'/'+blocked;if(key===previous)return;previous=key;field.disabled=locked||blocked;field.style.opacity=locked?'.55':'';button.setAttribute('aria-pressed',String(locked));button.textContent=locked?'已鎖定 · 解鎖位置／動作':'鎖定位置／動作';status.textContent=locked?'防止拖曳及修改；現有動作繼續播放。':blocked?'共用動作已鎖定；先解鎖角色再修改共用姿勢。':'';};
 button.onclick=()=>{const s=getSession();if(!s)return;(s.activityLocks??={})[name]=!activityLocked(s,name);onLock?.(name);update();};
 // Also reject synthetic edit events and keyboard actions in locked fields.
 for(const type of ['click','input','change','keydown','pointerdown'])field.addEventListener(type,e=>{if(activityLocked(getSession(),name)||isBlocked?.(getSession(),name)){e.preventDefault();e.stopImmediatePropagation();}},true);
 update();return {update,button,field};
}
