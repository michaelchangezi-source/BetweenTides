import {decodeActivityBody} from './activity-body-codec.js';
const response=await fetch(new URL('./assets/body/activity-body.bin',import.meta.url));
if(!response.ok)throw new Error('Activity body load failed: '+response.status);
export const SHOWER_BODY=decodeActivityBody(await response.arrayBuffer());
