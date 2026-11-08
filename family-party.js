export const FAMILY_ADULTS=Object.freeze(['Michael','Karina','Sunderland']);
export const FAMILY_GROUPS=Object.freeze([
 Object.freeze({id:'karina',label:'Michael ＋ Karina',nightLabel:'同 Karina 過夜 · 自選活動',names:Object.freeze(['Michael','Karina'])}),
 Object.freeze({id:'sunderland',label:'Michael ＋ Sunderland',nightLabel:'同 Sunderland 過夜 · 自選活動',names:Object.freeze(['Michael','Sunderland'])}),
 Object.freeze({id:'family',label:'Michael ＋ Karina ＋ Sunderland',nightLabel:'三人過夜 · Michael、Karina、Sunderland',names:Object.freeze(['Michael','Karina','Sunderland'])})
]);
export function normalizeFamilyGroup(value){const id=typeof value==='string'?value:value?.party;return FAMILY_GROUPS.find(g=>g.id===id)?.id||'karina';}
export function familyGroup(value){return FAMILY_GROUPS.find(g=>g.id===normalizeFamilyGroup(value));}
export function sceneActors(s){return s.actors||[s.man,s.wife];}
export function washParticipants(s){return s?[s,s.partner,...(s.extras||[])].filter(Boolean):[];}
export function familyUnlocked(state){return state.freeLife?.active===true||(state.chapter>=8&&state.sunderlandJoined===true);}

export function bedOffset(s,actor){const actors=sceneActors(s);return actors.length===3?(s.restShoulder===true?(actor===s.man?.29:actor===s.wife?-.17:1.01):({Michael:0,Karina:-.77,Sunderland:.77}[actor.userData.name]??0)):actor===s.man?.29:-(s.restShoulder===true?.17:.29);}
export function floorSlot(s,actor){const actors=sceneActors(s),i=actors.indexOf(actor);return actors.length===3?[-1.35,-.65,.05][i]:[-.95,-.15][i];}
export function partyForActors(actors){const names=actors.map(a=>a.userData.name);return FAMILY_GROUPS.find(g=>g.names.length===names.length&&g.names.every(n=>names.includes(n)))?.id||'karina';}

export function washingPair(s){const people=washParticipants(s),lead=people.find(p=>p.actor.userData.name==='Michael')||people[0],others=people.filter(p=>p!==lead);return [lead,others.find(p=>p.actor.userData.name===s.activeWashPartner)||others[0]];}
