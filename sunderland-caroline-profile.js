import {readCaroline,normalizeCaroline} from './caroline-profile.js';
export const SUNDERLAND_CAROLINE_KEY='last-home-sunderland-caroline-body-review-v1';
export function readSunderlandCaroline(){try{const saved=localStorage.getItem(SUNDERLAND_CAROLINE_KEY);return saved?normalizeCaroline(JSON.parse(saved)):readCaroline();}catch{return readCaroline();}}
export function saveSunderlandCaroline(value){const p=normalizeCaroline(value);localStorage.setItem(SUNDERLAND_CAROLINE_KEY,JSON.stringify(p));return p;}
