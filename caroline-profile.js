// Caroline's review settings are independent of all story saves and Karina.
import {CHEST_SHAPES,HIP_SHAPES} from './sunderland-design.js';
export const CAROLINE_KEY='last-home-caroline-review-v1';
export const CAROLINE_DEFAULTS=Object.freeze({height:1.68,bodyWidth:1,waist:.94,pelvisWidth:1.03,thigh:1.04,chest:'balanced',fullness:1.15,hips:'round',hipFullness:1.08,jaw:1.02,cheek:1.06,lip:1.10});
const ranges={height:[1.48,1.9],bodyWidth:[.85,1.2],waist:[.82,1.12],pelvisWidth:[.88,1.22],thigh:[.88,1.22],fullness:[1,3],hipFullness:[1,3],jaw:[.86,1.1],cheek:[.94,1.1],lip:[.9,1.15]};
export function normalizeCaroline(value={}){
 const p={...CAROLINE_DEFAULTS};
 for(const [key,[min,max]] of Object.entries(ranges)){const n=Number(value[key]);if(Number.isFinite(n))p[key]=Math.max(min,Math.min(max,n));}
 for(const [key,rows]of [['chest',CHEST_SHAPES],['hips',HIP_SHAPES]])if(rows.some(row=>row[0]===value[key]))p[key]=value[key];
 return p;
}
export function readCaroline(){try{return normalizeCaroline(JSON.parse(localStorage.getItem(CAROLINE_KEY)||'{}'));}catch{return {...CAROLINE_DEFAULTS};}}
export function saveCaroline(p){const value=normalizeCaroline(p);localStorage.setItem(CAROLINE_KEY,JSON.stringify(value));return value;}
