// JSON-only road domain. The road and destination retain separate combat ledgers.
export const ROAD_LENGTH=300;
export const ROAD_FORWARD_BASE=10;
export const ROAD_FORWARD_CONDITION=.105;
export const ROAD_REVERSE_SPEED=5.4;
export const ROAD_DRIVE_SUBSTEP=.75;
// All widths are metres. Rendered shoulders, OBB driving and pedestrian bounds
// share this layout so widening the surface cannot leave an invisible narrow wall.
export const ROAD_LAYOUT=Object.freeze({asphaltHalf:14,shoulder:3,driveHalf:16.5,railX:17.3,stopX:19,shelterX:23});
export const ROAD_BOUNDS=Object.freeze({minX:-28,maxX:28,minZ:-14,maxZ:314});
export const ROAD_DRIVE_BOUNDS=Object.freeze({minX:-ROAD_LAYOUT.driveHalf,maxX:ROAD_LAYOUT.driveHalf,minZ:-14,maxZ:307});
export const ROAD_STOPS=[
 {id:'layby-tools',x:ROAD_LAYOUT.stopX,z:55,label:'路邊維修棚',loot:{parts:2,wood:1}},
 {id:'layby-water',x:-ROAD_LAYOUT.stopX,z:125,label:'廢棄休息亭',loot:{water:3,ration:1}},
 {id:'layby-meds',x:ROAD_LAYOUT.stopX,z:200,label:'救援小站',loot:{meds:1,ammo:4}},
 {id:'layby-fuel',x:-ROAD_LAYOUT.stopX,z:268,label:'路邊燃料堆',loot:{fuel:2,parts:1}},
];
export const ROAD_ENEMIES=Array.from({length:18},(_,i)=>({id:'road-'+i,type:i%6===4?'runner':'walker',x:[-3.6,0,3.5,9,-9,4][i%6],z:i<9?19+i*12:139+(i-9)*18,hp:i%6===4?58:76,yaw:Math.PI}));
export const ROAD_OBSTACLES=[{id:'barrier-a',x:-12.4,z:50,w:1.3,d:1.2},{id:'barrier-b',x:12.4,z:88,w:1.3,d:1.2},{id:'barrier-c',x:-12.4,z:178,w:1.3,d:1.2},{id:'barrier-d',x:12.4,z:238,w:1.3,d:1.2}];
export const ROAD_RAILS=[];
for(const x of [-ROAD_LAYOUT.railX,ROAD_LAYOUT.railX])for(let z=-8;z<315;z+=9){if(ROAD_STOPS.some(p=>Math.sign(p.x)===Math.sign(x)&&Math.abs(z-p.z)<12)||z<10||z>288)continue;ROAD_RAILS.push({x,z,w:.12,d:3.06});}
export const ROAD_SCENERY_COLLIDERS=[...ROAD_OBSTACLES,...ROAD_RAILS,...ROAD_STOPS.flatMap(p=>{const side=Math.sign(p.x);return [{x:side*ROAD_LAYOUT.shelterX,z:p.z+3,w:1.75,d:1.5},{x:p.x,z:p.z,w:.475,d:.425},...[-4,6].map(dz=>({x:side*21,z:p.z+dz,w:1,d:.275}))];})];
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),finite=(n,d=0)=>Number.isFinite(n)?n:d;
export const roadTopSpeed=condition=>ROAD_FORWARD_BASE+clamp(finite(condition,100),0,100)*ROAD_FORWARD_CONDITION;
export function roadBusContains(x,z,road,padding=0){const dx=x-road.x,dz=z-road.distance,c=Math.cos(road.heading),s=Math.sin(road.heading);return Math.abs(dx*c-dz*s)<1.74+padding&&Math.abs(dx*s+dz*c)<6.05+padding;}
export function canPlaceRoadBus(x,z,yaw,obstacles=ROAD_SCENERY_COLLIDERS){const c=Math.cos(yaw),s=Math.sin(yaw),w=1.74,d=6.05,ex=Math.abs(c)*w+Math.abs(s)*d,ez=Math.abs(s)*w+Math.abs(c)*d,b=ROAD_DRIVE_BOUNDS;if(x-ex<b.minX||x+ex>b.maxX||z-ez<b.minZ||z+ez>b.maxZ)return false;for(const o of obstacles){const dx=o.x-x,dz=o.z-z;if(Math.abs(dx)>ex+o.w||Math.abs(dz)>ez+o.d)continue;if(Math.abs(dx*c-dz*s)>w+Math.abs(c)*o.w+Math.abs(s)*o.d)continue;if(Math.abs(dx*s+dz*c)>d+Math.abs(s)*o.w+Math.abs(c)*o.d)continue;return false;}return true;}
export function normalizeRoadSnapshot(raw,condition=100,phase='road'){
 const source=raw&&typeof raw==='object'&&!Array.isArray(raw)?raw:{},legacy=source.version!==3,heading=Math.atan2(Math.sin(legacy&&phase==='return'?Math.PI-finite(source.heading):finite(source.heading)),Math.cos(legacy&&phase==='return'?Math.PI-finite(source.heading):finite(source.heading))),extent=Math.abs(Math.cos(heading))*1.74+Math.abs(Math.sin(heading))*6.05,limit=ROAD_LAYOUT.driveHalf-extent;
 const distance=legacy&&phase==='return'?ROAD_LENGTH-clamp(finite(source.distance),0,120)/120*ROAD_LENGTH:finite(source.distance);
 const data={version:3,mode:source.mode==='foot'?'foot':'driving',distance:clamp(distance,-6,ROAD_LENGTH),x:clamp(finite(source.x),-limit,limit),speed:clamp(finite(source.speed),-ROAD_REVERSE_SPEED,roadTopSpeed(condition)),heading,fuelDebt:clamp(finite(source.fuelDebt),0,1),impacts:[...new Set((Array.isArray(source.impacts)?source.impacts:[]).filter(id=>Number.isInteger(id)&&id>=0&&id<18))],contacts:[...new Set((Array.isArray(source.contacts)?source.contacts:[]).filter(id=>['edge',...ROAD_OBSTACLES.map(o=>o.id)].includes(id)))],claimed:[...new Set((Array.isArray(source.claimed)?source.claimed:[]).filter(id=>ROAD_STOPS.some(s=>s.id===id)))],combat:source.combat?.version===2?JSON.parse(JSON.stringify(source.combat)):null,foot:null,companionPose:null};
 if(!canPlaceRoadBus(data.x,data.distance,data.heading)){data.x=0;data.heading=0;}
 const point=value=>value&&Number.isFinite(value.x)&&Number.isFinite(value.z)?{x:clamp(value.x,ROAD_BOUNDS.minX+.5,ROAD_BOUNDS.maxX-.5),z:clamp(value.z,ROAD_BOUNDS.minZ+.5,ROAD_BOUNDS.maxZ-.5),yaw:finite(value.yaw)}:null;
 data.foot=point(source.foot);data.companionPose=point(source.companionPose);if(data.mode==='foot'){data.speed=0;if(!data.foot)data.foot={x:data.x+3.05,z:data.distance,yaw:data.heading};}
 if(!data.combat)data.combat={version:2,enemies:ROAD_ENEMIES.map(e=>({...e})),stamina:100,kills:0,shots:0,hits:0};
 for(const enemy of data.combat.enemies||[]){const id=Number(enemy.id?.slice(5));if(enemy.hp===0&&!data.impacts.includes(id)&&ROAD_ENEMIES.some(e=>e.id===enemy.id))data.impacts.push(id);if(data.impacts.includes(id)){enemy.hp=0;enemy.mode='dead';enemy.deadTime=1;}}
 return data;
}
export function findRoadExit(road,canWalk){const c=Math.cos(road.heading),s=Math.sin(road.heading);for(const side of [1,-1])for(const lateral of [3.05,4,5])for(const along of [3.65,0,-3.65,6.9,-6.9]){const x=road.x+side*lateral*c+along*s,z=road.distance-side*lateral*s+along*c;if(!roadBusContains(x,z,road,.5)&&canWalk(x,z))return {x,z,yaw:road.heading};}return null;}
export function canBoardRoad(x,z,road){const dx=x-road.x,dz=z-road.distance,c=Math.cos(road.heading),s=Math.sin(road.heading),lx=Math.abs(dx*c-dz*s),lz=Math.abs(dx*s+dz*c);return !roadBusContains(x,z,road,.15)&&Math.hypot(Math.max(0,lx-1.74),Math.max(0,lz-6.05))<=1.8;}
