import {findWalkablePath} from './navigation.js';

const ROUTES={
 Karina:[['garden','照料菜圃',31],['spring','整理淡水',24],['camp','在樹蔭休息',38],['lagoon','沿潮池散步',26],['fire','準備晚餐',29],['lookout','看海休息',36]],
 Sunderland:[['grove','收集枝條',25],['fire','整理營火',35],['lagoon','在潮池找食物',32],['camp','休息與閱讀',27],['garden','查看幼苗',34],['spring','裝水',28]]
};
const validPoint=(x,z)=>Number.isFinite(x)&&Number.isFinite(z)&&Math.hypot(x,z)<36;
export function normalizeNpcActivities(raw){
 const result={};for(const name of Object.keys(ROUTES)){const s=raw?.[name];if(!s||!validPoint(s.x,s.z))continue;result[name]={x:s.x,z:s.z,index:Number.isInteger(s.index)?Math.max(0,s.index)%ROUTES[name].length:0,phase:s.phase==='acting'?'acting':'walking',remaining:Number.isFinite(s.remaining)?Math.max(0,Math.min(60,s.remaining)):0};}return result;
}
export function createIslandRoutines({locations,canWalk,move,animate,pose=()=>{}}){
 const states=new Map();
 function add(actor,saved){const name=actor.userData.name;if(!ROUTES[name])return;const entry=normalizeNpcActivities({[name]:saved})[name];if(entry)actor.position.set(entry.x,0,entry.z);states.set(name,{index:entry?.index??0,phase:entry?.phase??'walking',remaining:entry?.remaining??0,path:null,blocked:0,actor});}
 function restore(saved,actors){states.clear();for(const actor of actors)add(actor,saved?.[actor.userData.name]);}
 function update(dt,time,actors){for(const actor of actors){const name=actor.userData.name;if(!ROUTES[name])continue;if(states.get(name)?.actor!==actor)add(actor);const s=states.get(name),[location,task,duration]=ROUTES[name][s.index],base=locations[location],offset=name==='Karina'?-.85:.85,target={x:base.x+offset,z:base.z+.8};let speed=0;
  if(s.phase==='acting'){s.remaining-=dt;if(s.remaining<=0){s.index=(s.index+1)%ROUTES[name].length;s.phase='walking';s.path=null;actor.position.y=0;}}
  else{if(!s.path)s.path=findWalkablePath([actor.position.x,actor.position.z],[target.x,target.z],(x,z)=>canWalk(x,z,actor),{grid:.55,margin:6,maxNodes:6000});while(s.path.length&&Math.hypot(s.path[0][0]-actor.position.x,s.path[0][1]-actor.position.z)<.12)s.path.shift();
   if(s.path.length){const [x,z]=s.path[0];actor.position.y=0;speed=move(actor,x-actor.position.x,z-actor.position.z,dt,name==='Karina'?1.05:.95);s.blocked=speed<.02?s.blocked+dt:0;if(s.blocked>2){s.path=null;s.blocked=0;}}
   else if(Math.hypot(actor.position.x-target.x,actor.position.z-target.z)<1.5){s.phase='acting';s.remaining=duration;}
   else{s.remaining+=dt;if(s.remaining>3){s.index=(s.index+1)%ROUTES[name].length;s.path=null;s.remaining=0;}}
  }
  animate(actor,speed/2.8,time);if(s.phase==='acting')pose(actor,location,task,time);actor.userData.npcActivity={location,task,phase:s.phase,status:s.phase==='walking'?'前往'+base.name:task};
 }}
 function serialize(actors){return Object.fromEntries(actors.filter(a=>states.has(a.userData.name)).map(a=>{const s=states.get(a.userData.name);return [a.userData.name,{x:a.position.x,z:a.position.z,index:s.index,phase:s.phase,remaining:s.remaining}];}));}
 return {restore,add,update,serialize};
}
