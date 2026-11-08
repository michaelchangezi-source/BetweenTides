import {closestWalkable} from './navigation.js';
export const ACTOR_RADIUS=.36;
export function obstacleEnabled(c){return !c.owners||c.owners.every(o=>o.visible!==false);}
export function intersectsObstacle(x,z,c,radius=ACTOR_RADIUS){
 if(!obstacleEnabled(c))return false;
 if(c.kind==='segment'){const dx=c.bx-c.ax,dz=c.bz-c.az,t=Math.max(0,Math.min(1,((x-c.ax)*dx+(z-c.az)*dz)/(dx*dx+dz*dz||1)));return Math.hypot(x-c.ax-t*dx,z-c.az-t*dz)<radius+c.r;}
 if(c.kind==='box'){const dx=x-c.x,dz=z-c.z,cos=Math.cos(c.yaw||0),sin=Math.sin(c.yaw||0),lx=cos*dx-sin*dz,lz=sin*dx+cos*dz;return Math.hypot(Math.max(Math.abs(lx)-c.hx,0),Math.max(Math.abs(lz)-c.hz,0))<radius;}
 return Math.hypot(x-c.x,z-c.z)<radius+c.r;
}
export function createGroundCollision(colliders,isLand){
 const cell=3,buckets=new Map();
 for(const c of colliders){let minX,maxX,minZ,maxZ;
  if(c.kind==='segment'){minX=Math.min(c.ax,c.bx)-c.r;maxX=Math.max(c.ax,c.bx)+c.r;minZ=Math.min(c.az,c.bz)-c.r;maxZ=Math.max(c.az,c.bz)+c.r;}
  else{const ex=c.kind==='box'?Math.abs(Math.cos(c.yaw||0))*c.hx+Math.abs(Math.sin(c.yaw||0))*c.hz:c.r,ez=c.kind==='box'?Math.abs(Math.sin(c.yaw||0))*c.hx+Math.abs(Math.cos(c.yaw||0))*c.hz:c.r;minX=c.x-ex;maxX=c.x+ex;minZ=c.z-ez;maxZ=c.z+ez;}
  for(let ix=Math.floor(minX/cell);ix<=Math.floor(maxX/cell);ix++)for(let iz=Math.floor(minZ/cell);iz<=Math.floor(maxZ/cell);iz++){const key=ix+','+iz;if(!buckets.has(key))buckets.set(key,[]);buckets.get(key).push(c);}
 }
 return (x,z,radius=ACTOR_RADIUS)=>{if(!isLand(x,z))return false;for(let ix=Math.floor((x-radius)/cell);ix<=Math.floor((x+radius)/cell);ix++)for(let iz=Math.floor((z-radius)/cell);iz<=Math.floor((z+radius)/cell);iz++)for(const c of buckets.get(ix+','+iz)||[])if(intersectsObstacle(x,z,c,radius))return false;return true;};
}
export function safeGroundPoint(x,z,canWalk,{maxRadius=8,fallback=[0,6]}={}){
 return closestWalkable(x,z,canWalk,{maxRadius,step:.12})||closestWalkable(...fallback,canWalk,{maxRadius:12,step:.16});
}
export function recoverGroundPosition(position,canWalk,options){
 if(canWalk(position.x,position.z))return false;const safe=safeGroundPoint(position.x,position.z,canWalk,options);if(!safe)return false;position.x=safe[0];position.z=safe[1];return true;
}
