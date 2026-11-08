export const WALK_SPEED=2.7;
export const RUN_SPEED=8;

// Sample the whole movement segment so faster running cannot skip a tree.
export function advanceGroundPosition(position,dx,dz,dt,speed,canWalk){
 const length=Math.hypot(dx,dz);if(length<1e-6||dt<=0)return 0;
 const step=Math.min(speed*dt,length),count=Math.max(1,Math.ceil(step/.1));
 const sx=dx/length*step/count,sz=dz/length*step/count;let moved=0;
 for(let i=0;i<count;i++){
  const x=position.x,z=position.z,nx=x+sx,nz=z+sz;
  if(canWalk(nx,nz)){position.x=nx;position.z=nz;}
  else{if(canWalk(nx,position.z))position.x=nx;if(canWalk(position.x,nz))position.z=nz;}
  moved+=Math.hypot(position.x-x,position.z-z);
 }
 return moved/dt;
}
