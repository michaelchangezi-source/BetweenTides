import {normalizeActivityLocks} from './activity-edit-lock.js';
import {normalizeRoutines} from './routine-motion.js';
import {normalizeActivityProp} from './activity-prop-state.js';
import {normalizeSunderlandStory,resetSunderlandStoryForChapter} from './family-story.js';
import {SUNDERLAND_FULLNESS,normalizeSunderlandFullness} from './sunderland-profile.js';
import {FAMILY_ADULTS,normalizeFamilyGroup,familyGroup} from './family-party.js';
import {ACTIVITY_STANCES,ACTIVITY_MOTIONS,ACTIVITY_HANDS,ACTIVITY_KNEES,activityValues} from './activity-options.js';
import {getWorldLocation} from './world-map.js';
import {createFreeLife,normalizeFreeLife} from './free-life.js';
import {ROAD_BOUNDS} from './road-state.js';
import {POSE_OFFSET_LIMITS} from './independent-pose-controls.js';
import {WASH_CHOICES} from './bathroom-choice.js';
export const SAVE_KEY = 'last-home-roadlight-extended-v1';
export const SAVE_VERSION = 11;
export const CHAPTER_BEATS = Object.freeze([
  'departure', 'journey', 'return', 'dinner', 'dream', 'dawn',
  'relay-arrival', 'relay-power', 'relay-signal', 'relay-route',
  'light-arrival', 'light-memory', 'light-dream', 'campaign', 'completed',
]);

const ZONES = new Set(['freeLife', 'coast', 'inside', 'market', 'dream', 'relay', 'lighthouse', 'finalDream', 'campaign']);
const BOOLEAN_FIELDS = [
  'sunderlandRescued', 'sunderlandRecovered', 'sunderlandPromised', 'sunderlandJoined', 'driving', 'fuse', 'power', 'food', 'herbs', 'lamp', 'postcard', 'radio', 'dinner', 'dream',
  'completed', 'talked', 'visitedUpper', 'endingShown', 'chapter1Complete', 'chapter2Complete',
  'relayBriefed', 'relayPanel', 'relayMain', 'relayAntenna', 'relayPower', 'relaySignal',
  'lighthouseBriefed', 'beamReady', 'finalVisited',
];
const POSITION_LIMITS = {
  freeLife: { x: [-18,18], z: [-15,22], fallback: [0,-10] },
  campaign: { x: [-12.6, 12.6], z: [-11.6, 17.6], fallback: [0, -9] },
  coast: { x: [-12, 44], z: [-28, 123], fallback: [-5, 7] },
  inside: { x: [-2.45, 2.45], z: [-4.85, 4.85], fallback: [.9, 2.6] },
  market: { x: [-6, 6], z: [-5.5, 5.5], fallback: [0, -4] },
  dream: { x: [-3.3, 3.3], z: [-1.9, 31.9], fallback: [0, 0] },
  relay: { x: [-13, 13], z: [-13, 19], fallback: [0, -9] },
  lighthouse: { x: [-15, 15], z: [-15, 22], fallback: [0, -10] },
  finalDream: { x: [-4, 4], z: [-2, 34], fallback: [0, 0] },
};

export function createInitialState() {
  return {
    sunderlandRescued:false,sunderlandRecovered:false,sunderlandPromised:false,sunderlandJoined:false,sunderlandStory:normalizeSunderlandStory(null),version: SAVE_VERSION, chapter: 1, unlockedChapter: 1, chapterBeat: 'departure', stage: 0,
    zone: 'coast', cabinDeck: 1, x: -5, z: 7, busX: 0, busZ: 0, busYaw: 0, driving: false,
    fuse: false, power: false, food: false, herbs: false, lamp: false, postcard: false, radio: false,
    dinner: false, dinnerChoice: null, dream: false, completed: false, talked: false,
    visitedUpper: false, endingShown: false, chapter1Complete: false, chapter2Complete: false,
    relayBriefed: false, relayPanel: false, relayMain: false, relayAntenna: false, relayPower: false,
    relayDigits: [0, 0, 0, 0], relaySignal: false, routeChoice: null,
    lighthouseBriefed: false, mirrorValues: [0, 0, 0], beamReady: false, voices: [], finalVisited: false,
    coupleEvening: null, coupleTopic: null, coupleMorningDone: false,
    familyTalk: { Karina: 0, Simon: 0, Christina: 0, Sunderland:0 }, sunderlandFullness:SUNDERLAND_FULLNESS, notes: [],
    campaign: {}, campaignChoices: {}, completedChapters: [], freeLife:createFreeLife(),
  };
}

export function createChapterState(chapter, carry = {}) {
  const state = createInitialState();
  const keep = ['sunderlandRescued','sunderlandRecovered','sunderlandPromised','sunderlandJoined','sunderlandFullness','coupleTopic', 'coupleMorningDone', 'coupleEvening', 'lamp', 'postcard', 'radio', 'dinnerChoice', 'visitedUpper', 'chapter1Complete', 'chapter2Complete', 'routeChoice'];
  for (const key of keep) if (carry[key] !== undefined) state[key] = carry[key];
  state.freeLife = normalizeFreeLife(carry.freeLife); state.freeLife.active=false;
  state.notes = Array.isArray(carry.notes) ? [...carry.notes] : [];
  if(carry.familyTalk)state.familyTalk={...state.familyTalk,...carry.familyTalk};
  state.unlockedChapter = Math.max(Number(carry.unlockedChapter) || 1, chapter);
  state.chapter = chapter;
  if(chapter>=4){
    for(const key of BOOLEAN_FIELDS)if(!['driving','completed','endingShown'].includes(key)&&carry[key]!==undefined)state[key]=carry[key];
    for(const key of ['relayDigits','mirrorValues','voices'])if(Array.isArray(carry[key]))state[key]=[...carry[key]];
  }
  // Replaying a chapter restores its relationship stage; free-life progress stays separate.
  if(chapter<=5)state.sunderlandRescued=false;
  if(chapter<=6)state.sunderlandRecovered=false;
  if(chapter<=7)state.sunderlandPromised=false;
  state.sunderlandJoined=false;
  state.sunderlandStory=resetSunderlandStoryForChapter(carry,chapter);
  state.campaign = structuredClone(carry.campaign || {}); delete state.campaign[chapter];
  state.campaignChoices = {...(carry.campaignChoices || {})};
  const ownChoices={4:['teacher'],5:['rain'],6:['path'],7:['seeds'],8:['exchange']}[chapter]||[];
  for(const key of ownChoices)delete state.campaignChoices[key];
  state.completedChapters = Array.isArray(carry.completedChapters) ? carry.completedChapters.filter(n=>n!==chapter) : [];
  if (chapter === 2) {
    state.chapter1Complete = true; state.zone = 'relay'; state.x = 0; state.z = -9;
    state.chapterBeat = 'relay-arrival'; state.stage = 0;
  } else if (chapter === 3) {
    state.relayPower = carry.relayPower === true;
    state.relaySignal = carry.relaySignal === true;
    state.relayDigits = Array.isArray(carry.relayDigits) ? [...carry.relayDigits] : [0, 0, 0, 0];
    state.chapter1Complete = true; state.chapter2Complete = true; state.zone = 'lighthouse';
    state.x = 0; state.z = -10; state.chapterBeat = 'light-arrival'; state.stage = 0;
  }
  if (chapter >= 4) {
    state.chapter1Complete = true; state.chapter2Complete = true; state.zone = 'campaign';
    state.x = 0; state.z = -9; state.chapterBeat = 'campaign'; state.stage = 0;
  }
  return state;
}

const finite = (value, fallback) => Number.isFinite(value) ? value : fallback;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export function normalizeRestSnapshot(source) {
  if (source?.version !== 1) return null;
  const result = { version: 1,activityLocks:normalizeActivityLocks(source.activityLocks),activityProp:normalizeActivityProp(source.activityProp),practice:normalizeRoutines(source.practice) };
  if(['Karina','Sunderland'].includes(source.activePartner))result.activePartner=source.activePartner;
  if(source.bodyModuleVersion===1) result.bodyModuleVersion=1;
  const number = (value, limit) => Number.isFinite(value) ? clamp(value, -limit, limit) : 0;
  for (const key of ['keepMutualGaze','mouseCamera','michaelPOV','restDuvetHidden','restShoulder','restHold','restTalk','restDragHead']) {
    if (typeof source[key] === 'boolean') result[key] = source[key];
  }
  if (['body','nightwear'].includes(source.restAppearance)) result.restAppearance = source.restAppearance;
  if (['lying','seated'].includes(source.restStyle)) result.restStyle = source.restStyle;
  const actors = FAMILY_ADULTS;
  result.party=normalizeFamilyGroup(source);
  for(const key of ['restMotionSpeeds','restForwardSpeeds','restLateralSpeeds','restVerticalAmplitudes','restForwardAmplitudes']){
    const amplitude=key.endsWith('Amplitudes');
    result[key]=Object.fromEntries(actors.filter(name=>Number.isFinite(source[key]?.[name]))
      .map(name=>[name,clamp(source[key][name],amplitude?0:.5,amplitude?2:3)]));
  }
  if (actors.includes(source.restDragActor)) result.restDragActor = source.restDragActor;
  if ([true,false,'headPivot','roll','lift'].includes(source.restDragRotate)) result.restDragRotate = source.restDragRotate;
  const choices = {
    actorRest: activityValues(ACTIVITY_STANCES),
    actorKnees: activityValues(ACTIVITY_KNEES),
    restHands: activityValues(ACTIVITY_HANDS),
    restMotions: activityValues(ACTIVITY_MOTIONS),
    restMotionRegions: ['whole','upper','waist','hips','lower','head']
  };
  for (const [key, allowed] of Object.entries(choices)) {
    result[key] = Object.fromEntries(actors.flatMap(name => {
      const saved = source[key]?.[name];
      const value = key === 'restMotionRegions' && saved === 'arms' ? 'hips' : saved;
      return allowed.includes(value) ? [[name,value]] : [];
    }));
  }
  const offsets = {
    restOffsets: {x:100,y:100,z:100,yaw:Math.PI,headYaw:Math.PI,roll:Math.PI},
    restHeads: {yaw:.65,pitch:.45},
    restJointOffsets: POSE_OFFSET_LIMITS
  };
  for (const [key, limits] of Object.entries(offsets)) {
    result[key] = Object.fromEntries(actors.flatMap(name => source[key]?.[name]
      ? [[name,Object.fromEntries(Object.entries(limits).filter(([axis]) => key !== 'restJointOffsets' || (Number.isFinite(source[key][name][axis]) && (axis !== 'headNeckSpeed' || source[key][name][axis] > 0))).map(([axis,limit]) => [axis,number(source[key][name][axis],limit)]))]]
      : []));
  }
  result.time = Math.max(0,number(source.time,1e7));
  result.actionTime = Math.max(.65,number(source.actionTime,1e7));
  const orbit = source.orbit;
  if (Array.isArray(orbit?.focus) && orbit.focus.length === 3 && orbit.focus.every(Number.isFinite)
    && [orbit.yaw,orbit.pitch,orbit.distance].every(Number.isFinite)) {
    result.orbit = {focus:orbit.focus.map(value=>number(value,100)),yaw:number(orbit.yaw,1e7),pitch:clamp(orbit.pitch,-.25,1.48),distance:clamp(orbit.distance,.8,7)};
  }
  return result;
}

export function normalizeWashSnapshot(source) {
  if(source?.version!==1||!familyGroup(source).names.includes(source.lead))return null;
  const number=(value,min,max,fallback=0)=>clamp(finite(value,fallback),min,max);
  const action=value=>Object.keys(WASH_CHOICES).includes(value)?value:null;
  const actors=familyGroup(source).names;
  const independent=Object.fromEntries(actors.filter(name=>source.independent?.[name]).map(name=>{
    const actor=source.independent[name];
    const valid=(value,options)=>options.includes(value)?value:options[0];
    return [name,{
      stance:valid(actor.stance,activityValues(ACTIVITY_STANCES)),
      hands:valid(actor.hands,activityValues(ACTIVITY_HANDS)),
      knees:valid(actor.knees,activityValues(ACTIVITY_KNEES)),
      motion:valid(actor.motion,activityValues(ACTIVITY_MOTIONS)),
      region:valid(actor.region,['whole','upper','hips','waist','lower','head']),
      speed:number(actor.speed,.5,3,1),
      forwardSpeed:number(actor.forwardSpeed,.5,3,1),
      lateralSpeed:number(actor.lateralSpeed,.5,3,1),
      verticalAmplitude:number(actor.verticalAmplitude,0,2,1),
      forwardAmplitude:number(actor.forwardAmplitude,0,2,1),
      joints:Object.fromEntries(Object.entries(POSE_OFFSET_LIMITS).filter(([key])=>Number.isFinite(actor.joints?.[key])).map(([key,limit])=>[key,number(actor.joints[key],-limit,limit)]))
    }];
  }));
  const positionOffsets=Object.fromEntries(actors.filter(name=>source.positionOffsets?.[name]).map(name=>{
    const offset=source.positionOffsets[name];
    return [name,{x:number(offset.x,-100,100),z:number(offset.z,-100,100),y:number(offset.y,-100,100),
      yaw:number(offset.yaw,-Math.PI,Math.PI),headYaw:number(offset.headYaw,-.65,.65),headPitch:number(offset.headPitch,-.45,.45),
      pivotYaw:number(offset.pivotYaw,-1e7,1e7),roll:number(offset.roll,-Math.PI,Math.PI)}];
  }));
  return {version:1,party:normalizeFamilyGroup(source),lead:source.lead,time:number(source.time,7,15.999,9.5),animationTime:number(source.animationTime,0,1e7),
    activityLocks:normalizeActivityLocks(source.activityLocks),independent:Object.keys(independent).length?independent:null,positionOffsets,activeWashPartner:actors.includes(source.activeWashPartner)&&source.activeWashPartner!=='Michael'?source.activeWashPartner:actors.find(n=>n!=='Michael'),activityProp:normalizeActivityProp(source.activityProp),practice:normalizeRoutines(source.practice),
    choice:{mode:source.choice?.mode==='auto'?'auto':'manual',action:action(source.choice?.action),
      lastAction:action(source.choice?.lastAction),continuous:source.choice?.continuous===true,elapsed:number(source.choice?.elapsed,0,1e7)},
    closeYaw:number(source.closeYaw,-1e7,1e7,Math.PI/2),closePitch:number(source.closePitch,-.65,.85),
    closeDistance:number(source.closeDistance,.6,2.8,1.9),keepMutualGaze:source.keepMutualGaze===true,
    mouseCamera:source.mouseCamera===true,michaelPOV:source.michaelPOV===true};
}

function sanitizePosition(state) {
  const a=state.freeLife?.survival?.action,r=a?.road;
  if(state.zone==='freeLife'&&state.freeLife?.area==='expedition'&&['road','return'].includes(a?.phase)&&r){const p=r.mode==='foot'?r.foot:{x:r.x,z:r.distance};if(Number.isFinite(p?.x)&&Number.isFinite(p?.z)){state.x=clamp(p.x,ROAD_BOUNDS.minX+.5,ROAD_BOUNDS.maxX-.5);state.z=clamp(p.z,ROAD_BOUNDS.minZ+.5,ROAD_BOUNDS.maxZ-.5);return;}}

  const limits = POSITION_LIMITS[state.zone] || POSITION_LIMITS.coast;
  state.x = clamp(finite(state.x, limits.fallback[0]), limits.x[0], limits.x[1]);
  state.z = clamp(finite(state.z, limits.fallback[1]), limits.z[0], limits.z[1]);
  if (state.zone === 'coast' && Math.abs(state.x - 22) < 8.25 && Math.abs(state.z - 82) < 6.25) {
    [state.x, state.z] = limits.fallback;
  }
}

function safeDigits(value, size) {
  if (!Array.isArray(value) || value.length !== size) return Array(size).fill(0);
  return value.map(item => clamp(Math.floor(finite(item, 0)), 0, 9));
}

export function normalizeSave(candidate) {
  if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) return null;
  if (![3, 4, 5, 6, 7, 8, 9, 10, SAVE_VERSION].includes(candidate.version) || !ZONES.has(candidate.zone)) return null;
  const chapter = clamp(Math.floor(finite(candidate.chapter, 1)), 1, 8);
  if (!CHAPTER_BEATS.includes(candidate.chapterBeat)) return null;
  const state = createInitialState();
  Object.assign(state, candidate);
  state.version = SAVE_VERSION;
  state.chapter = chapter;
  state.unlockedChapter = clamp(Math.floor(finite(candidate.unlockedChapter, chapter)), chapter, 8);
  state.zone = candidate.zone;
  state.cabinDeck = candidate.cabinDeck === 2 ? 2 : 1;
  state.stage = clamp(Math.floor(finite(candidate.stage, 0)), 0, 7);
  state.busX = clamp(finite(candidate.busX, 0), -9, 10);
  state.busZ = clamp(finite(candidate.busZ, 0), -20, 110);
  state.busYaw = finite(candidate.busYaw, 0);
  for (const field of BOOLEAN_FIELDS) state[field] = candidate[field] === true;
  if(state.sunderlandJoined)state.sunderlandPromised=true;
  if(state.sunderlandPromised)state.sunderlandRecovered=true;
  if(state.sunderlandRecovered)state.sunderlandRescued=true;
  state.sunderlandStory=normalizeSunderlandStory(candidate.sunderlandStory,state);
  state.driving = false;
  state.sunderlandFullness=normalizeSunderlandFullness(Number(candidate.version)<11&&Math.abs(Number(candidate.sunderlandFullness)-1.6)<1e-6?1.5:candidate.sunderlandFullness);
  state.coupleEvening = ['kiss', 'cuddle', 'talk'].includes(candidate.coupleEvening) ? candidate.coupleEvening : null;
  state.coupleTopic = ['day','dream','future'].includes(candidate.coupleTopic) ? candidate.coupleTopic : null;
  state.coupleMorningDone = candidate.coupleMorningDone === true;
  state.dinnerChoice = ['best-tomatoes', 'grow-more'].includes(candidate.dinnerChoice) ? candidate.dinnerChoice : null;
  state.routeChoice = ['cliff', 'tunnel'].includes(candidate.routeChoice) ? candidate.routeChoice : null;
  state.relayDigits = safeDigits(candidate.relayDigits, 4);
  state.mirrorValues = safeDigits(candidate.mirrorValues, 3).map(value => value % 3);
  state.voices = Array.isArray(candidate.voices) ? [...new Set(candidate.voices.filter(v => ['Karina', 'Simon', 'Christina'].includes(v)))] : [];
  state.familyTalk = {
    Sunderland:clamp(Math.floor(finite(candidate.familyTalk?.Sunderland,0)),0,20),
    Karina: clamp(Math.floor(finite(candidate.familyTalk?.Karina, 0)), 0, 20),
    Simon: clamp(Math.floor(finite(candidate.familyTalk?.Simon, 0)), 0, 20),
    Christina: clamp(Math.floor(finite(candidate.familyTalk?.Christina, 0)), 0, 20),
  };
  state.notes = Array.isArray(candidate.notes) ? candidate.notes.filter(v => typeof v === 'string').slice(0, 80).map(v => v.slice(0, 500)) : [];
  state.campaign = {};
  const fields = {
    4:['board','book','essay','chalk','drawing','delivered'],
    5:['manual','powerOff','filter','pump','reply','tea'],
    6:['map','record','sign','route','trade'],
    7:['chart','water','seeds','plan'],
    8:['welcome','exchange','lesson','dinner','photo','journal'],
  };
  for (const [id, keys] of Object.entries(fields)) {
    const source=candidate.campaign?.[id]; if (!source || typeof source!=='object') continue;
    const progress={}; for(const key of keys) progress[key]=source[key]===true;
    if(id==='5')progress.flashes=clamp(Math.floor(finite(source.flashes,0)),0,3);
    if(id==='7')progress.valves=Array.isArray(source.valves)&&source.valves.length===3?source.valves.map(v=>v===true):[false,false,false];
    state.campaign[id]=progress;
  }
  state.campaignChoices={};
  const choices={teacher:['carry','read'],rain:['warmth','filter'],path:['river'],seeds:['nursery','share'],exchange:['filter','seeds']};
  for(const [key,values] of Object.entries(choices))if(values.includes(candidate.campaignChoices?.[key]))state.campaignChoices[key]=candidate.campaignChoices[key];
  state.completedChapters=Array.isArray(candidate.completedChapters)?[...new Set(candidate.completedChapters.filter(v=>Number.isInteger(v)&&v>=1&&v<=8))]:[];
  if(candidate.version===3 && chapter===3 && candidate.completed===true){
    state.chapter=4; state.zone='campaign'; state.chapterBeat='campaign'; state.x=0; state.z=-9;
    state.stage=0; state.completed=false; state.endingShown=false; state.unlockedChapter=Math.max(4,state.unlockedChapter);
    state.completedChapters=[...new Set([...state.completedChapters,1,2,3])];
  }
  state.freeLife=normalizeFreeLife(candidate.freeLife);if(state.freeLife.survival.expedition&&!getWorldLocation(state.freeLife.survival.expedition.locationId)){state.freeLife.survival.expedition=null;state.freeLife.survival.encounter=null;state.freeLife.area='hub';state.freeLife.exploration.locationId=null;}
  const lifeUnlocked=state.freeLife.freedom.mode==='sandbox'||(chapter===8&&state.completed)||state.completedChapters.includes(8)||(candidate.freeLife?.unlocked===true&&state.unlockedChapter===8);
  state.freeLife.unlocked=lifeUnlocked;
  state.freeLife.active=state.freeLife.active&&lifeUnlocked;
  if(state.freeLife.active){state.zone=candidate.zone==='inside'?'inside':'freeLife';state.chapterBeat='completed';}
  else if(state.chapter>=4){state.zone='campaign';state.chapterBeat=state.chapter===8&&state.completed?'completed':'campaign';}
  else if(state.zone==='freeLife')state.zone='coast';
  if(state.chapter!==8)state.completed=false;
  if (chapter >= 2) state.chapter1Complete = true;
  if (chapter >= 3) state.chapter2Complete = true;
  sanitizePosition(state);
  delete state.restSnapshot;
  delete state.washSnapshot;
  if(state.zone==='inside'&&state.cabinDeck===1){
    const snapshot=normalizeWashSnapshot(candidate.washSnapshot);
    if(snapshot)state.washSnapshot=snapshot;
  }
  if (state.zone === 'inside' && state.cabinDeck === 2) {
    const snapshot = normalizeRestSnapshot(candidate.restSnapshot);
    if (snapshot) state.restSnapshot = snapshot;
  }
  return state;
}

export function parseSave(raw) {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  try { return normalizeSave(JSON.parse(raw)); } catch { return null; }
}

export function serializeSave(state) {
  return JSON.stringify({ ...state, version: SAVE_VERSION, driving: false });
}
