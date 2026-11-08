// Daily household time advances only while the lower cabin is playable.
const NAMES=['Karina','Simon','Christina','Michael','Sunderland'];
const JOBS=NAMES.flatMap((name,i)=>[{id:name+':toilet',name,kind:'toilet',at:35+i*75},{id:name+':shower',name,kind:'shower',at:360+i*95}]).sort((a,b)=>a.at-b.at);
export function normalizeHousehold(raw={}){return {enabled:raw?.enabled!==false,day:Math.max(0,Math.floor(Number(raw?.day)||0)),seconds:Math.max(0,Math.min(86400,Number(raw?.seconds)||0)),done:Array.isArray(raw?.done)?raw.done.filter(id=>JOBS.some(j=>j.id===id)):[],retry:Math.max(0,Math.min(86400,Number(raw?.retry)||0))};}
export function createHouseholdRoutine({getLife,getActors,getPlayer,bathroom,prepare,playerIdle}){
 let pending=null;
 function state(){const life=getLife();return life.household ||= normalizeHousehold();}
 function update(dt,enabled){const life=getLife(),s=state();if(s.day!==life.day){Object.assign(s,normalizeHousehold({enabled:s.enabled,day:life.day}));pending=null;}if(!enabled||!s.enabled)return;s.seconds+=Math.min(dt,.1);if(bathroom.active||s.seconds<s.retry)return;
  const jobs=JOBS.filter(j=>j.at<=s.seconds&&!s.done.includes(j.id));
  for(const job of jobs){const actor=getActors().find(a=>a.userData.name===job.name&&a.visible);if(!actor||actor===getPlayer()&&!playerIdle())continue;prepare(actor);if(bathroom.start(job.kind,actor,{automatic:true})){pending={...job,day:s.day};return;}}
  if(jobs.length)s.retry=s.seconds+12;
 }
 function finish(done,kind,actor){const s=state(),id=actor.userData.name+':'+kind;if(done&&(!pending||pending.day===s.day)&&!s.done.includes(id))s.done.push(id);s.retry=s.seconds+(done?18:60);pending=null;}
 return {update,finish,toggle(){const s=state();s.enabled=!s.enabled;return s.enabled;},diagnostics:()=>({...state(),pending})};
}
