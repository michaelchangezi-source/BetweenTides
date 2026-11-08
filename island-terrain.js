export const SEA_LEVEL=-.24;
export const PLAY_RADIUS=36;
export const MAX_ISLAND_RADIUS=52;
export function smoothstep(a,b,x){const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);}
export function shoreRadius(angle){return 43.5+2.8*Math.sin(angle*3+.4)+1.7*Math.sin(angle*5-.6)+.8*Math.cos(angle*9);}
function baseHeight(x,z,{retreat=false}={}){
 const r=Math.hypot(x,z),edge=shoreRadius(Math.atan2(z,x));
 const hill=3.1*Math.exp(-((x+13)**2+(z+14)**2)/160)+5.2*Math.exp(-((x-5)**2+(z+28)**2)/95)+.85*Math.exp(-((x-23)**2+(z+7)**2)/70);
 const ripples=.11*Math.sin(x*.38+.4)*Math.cos(z*.29)+.055*Math.sin(x*.9+z*.44);
 const camp=1-smoothstep(retreat?8:5.8,retreat?13:10.8,Math.hypot(x,z-1.5));
 const elevation=(.2+hill+ripples)*(1-camp);
 const fade=1-smoothstep(edge-7,edge+.5,r);
 return elevation*fade-1.3*smoothstep(edge-1,edge+4,r);
}
export function springWaterLevel(){return baseHeight(13,-15)-.24;}
export function terrainHeight(x,z,options={}){
 let h=baseHeight(x,z,options);if(options.retreat)return h;
 const spring=1-smoothstep(1.1,3.3,Math.hypot(x-13,z+15));
 h-=spring*.62;
 if(x>18){const channelZ=10+Math.sin((x-21)*.18)*1.5,width=1-smoothstep(1.1,3.0,Math.abs(z-channelZ)),reach=smoothstep(18,22,x);h+=(Math.min(h,-.65)-h)*width*reach;}
 const lagoon=1-smoothstep(1.6,4.0,Math.hypot(x-21,z-10));h+=(Math.min(h,-.65)-h)*lagoon;
 return h;
}
export function islandPoint(x,z){return Number.isFinite(x)&&Number.isFinite(z)&&Math.hypot(x,z)<MAX_ISLAND_RADIUS;}
export function walkableShore(x,z){return islandPoint(x,z)&&Math.hypot(x,z)<shoreRadius(Math.atan2(z,x))+1.2&&terrainHeight(x,z)>SEA_LEVEL-.62;}
export function terrainBiome(x,z,{retreat=false}={}){
 const r=Math.hypot(x,z),edge=shoreRadius(Math.atan2(z,x)),h=terrainHeight(x,z,{retreat});
 const patch=.5+.24*Math.sin(x*.21)*Math.cos(z*.17)+.12*Math.sin(z*.47+x*.19);
 const forest=(1-smoothstep(edge-16,edge-8,r))*smoothstep(4.5,12,Math.hypot(x,z-1.5))*smoothstep(.28,.62,patch);
 const channelWet=!retreat&&x>18?(1-smoothstep(2,4,Math.abs(z-(10+Math.sin((x-21)*.18)*1.5))))*smoothstep(18,22,x):0;
 const wet=Math.max(smoothstep(edge-6,edge-1,r),channelWet);
 const rock=smoothstep(2.2,4.6,h)*(.65+.35*Math.sin(x*.3+z*.2)**2);
 return {forest,wet,rock};
}
export function seededRandom(seed=8421){let n=seed>>>0;return()=>{n=(n*1664525+1013904223)>>>0;return n/4294967296;};}
