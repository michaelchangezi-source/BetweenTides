import {normalizeCaroline} from './caroline-profile.js';
export const BODY_CUSTOMIZATION_KEY='last-home-body-customization-v1';
export const APPROVED_SUNDERLAND=Object.freeze({height:1.69,bodyWidth:1,waist:.94,pelvisWidth:1.03,thigh:1.04,chest:'balanced',fullness:1.15,hips:'round',hipFullness:1.08,landmarkScale:1,landmarkLower:0});
const KARINA_BASE={height:1.72,bodyWidth:1.03,waist:.96,pelvisWidth:1.04,thigh:1.10,chest:'teardrop',fullness:2.25,hips:'original',hipFullness:1,landmarkScale:1.4,landmarkLower:.035};
function stored(){try{const p=JSON.parse(localStorage.getItem(BODY_CUSTOMIZATION_KEY)||'{}');return p&&typeof p==='object'?p:{};}catch{return {};}}
export function bodyDefaults(name){
 if(name==='Sunderland')return {...APPROVED_SUNDERLAND};
 if(name!=='Karina')throw Error('Unsupported body profile: '+name);
 let prior={};try{prior=JSON.parse(localStorage.getItem('karina-isolated-review-v3')||'{}');}catch{}
 return {...KARINA_BASE,...prior,height:prior.height??KARINA_BASE.height};
}
export function normalizeBodyProfile(name,p){const base=bodyDefaults(name);return {...normalizeCaroline({...base,...p}),landmarkScale:base.landmarkScale,landmarkLower:base.landmarkLower};}
export function readBodyProfile(name){return normalizeBodyProfile(name,stored()[name]||bodyDefaults(name));}
export function saveBodyProfile(name,p){const data=stored(),value=normalizeBodyProfile(name,p);data.version=1;data[name]=value;localStorage.setItem(BODY_CUSTOMIZATION_KEY,JSON.stringify(data));return value;}
export function resetBodyProfile(name){return saveBodyProfile(name,bodyDefaults(name));}
