export const HANDHOLD_SPACING=.74;
const deltaAngle=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
export function formationPoints(pose,slots){return slots.map(offset=>({x:pose.x+Math.cos(pose.yaw)*offset,z:pose.z-Math.sin(pose.yaw)*offset}));}
export function findFormationSpot(x,z,yaw,slots,canWalk,validate=()=>true){
 for(let r=0;r<=5;r+=.35)for(let j=0;j<(r?20:1);j++)for(let turn=0;turn<8;turn++){const pose={x:x+Math.cos(j*Math.PI/10)*r,z:z+Math.sin(j*Math.PI/10)*r,yaw:yaw+turn*Math.PI/4},points=formationPoints(pose,slots);if(points.every(p=>canWalk(p.x,p.z))&&validate(points))return pose;}return null;
}
export function advanceFormation(pose,slots,dx,dz,dt,speed,canWalk,validate=()=>true){
 const length=Math.hypot(dx,dz);if(length<1e-6||dt<=0)return 0;
 const distance=Math.min(speed*dt,length),turn=Math.max(-dt*2.4,Math.min(dt*2.4,deltaAngle(pose.yaw,Math.atan2(dx,dz)))),steps=Math.max(1,Math.ceil((distance+Math.abs(turn)*HANDHOLD_SPACING)/.07)),sx=dx/length*distance/steps,sz=dz/length*distance/steps;let moved=0;
 for(let i=0;i<steps;i++){const previous={...pose},yaw=pose.yaw+turn/steps;const candidates=[{x:pose.x+sx,z:pose.z+sz,yaw},{x:pose.x+sx,z:pose.z,yaw},{x:pose.x,z:pose.z+sz,yaw},{x:pose.x+sx,z:pose.z+sz,yaw:pose.yaw}];const safe=candidates.find(candidate=>{const points=formationPoints(candidate,slots);return points.every(p=>canWalk(p.x,p.z))&&validate(points);});if(safe)Object.assign(pose,safe);moved+=Math.hypot(pose.x-previous.x,pose.z-previous.z);}
 return moved/dt;
}
