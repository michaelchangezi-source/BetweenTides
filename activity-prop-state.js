const finite=(value,fallback=0)=>Number.isFinite(value)?value:fallback;
const clamp=(value,min,max)=>Math.max(min,Math.min(max,finite(value)));
export const ACTIVITY_PROP_SIZE=Object.freeze({length:.15,width:.035,shaftWidth:.026});
export function normalizeActivityProp(source){
 return {locked:source?.locked===true,visible:source?.visible===true,placed:source?.placed===true,
  position:Object.fromEntries(['x','y','z'].map(a=>[a,clamp(source?.position?.[a],-100,100)])),
  rotation:Object.fromEntries(['x','y','z'].map(a=>[a,Math.atan2(Math.sin(finite(source?.rotation?.[a])),Math.cos(finite(source?.rotation?.[a])))]))};
}
