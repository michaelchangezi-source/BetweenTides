const TAU=Math.PI*2;

export function closestWalkable(x,z,isWalkable,{maxRadius=5,step=.22}={}){
 if(!Number.isFinite(x)||!Number.isFinite(z)||!Number.isFinite(step)||step<=0)return null;
 if(isWalkable(x,z))return [x,z];
 for(let radius=step;radius<=maxRadius+1e-6;radius+=step){
  const samples=Math.max(16,Math.ceil(TAU*radius/step));
  for(let i=0;i<samples;i++){
   const angle=i/samples*TAU,nx=x+Math.cos(angle)*radius,nz=z+Math.sin(angle)*radius;
   if(isWalkable(nx,nz))return [nx,nz];
  }
 }
 return null;
}

export function segmentWalkable(a,b,isWalkable,step=.16){
 if(!a||!b||![a[0],a[1],b[0],b[1],step].every(Number.isFinite)||step<=0)return false;
 const distance=Math.hypot(b[0]-a[0],b[1]-a[1]),samples=Math.max(1,Math.ceil(distance/step));
 for(let i=1;i<=samples;i++){
  const t=i/samples;
  if(!isWalkable(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t))return false;
 }
 return true;
}

function simplifyPath(points,isWalkable){
 if(points.length<3)return points;
 const result=[points[0]];let anchor=0;
 while(anchor<points.length-1){
  let next=points.length-1;
  while(next>anchor+1&&!segmentWalkable(points[anchor],points[next],isWalkable,.025))next--;
  result.push(points[next]);anchor=next;
 }
 return result;
}

export function findWalkablePath(start,goal,isWalkable,{grid=.34,margin=6,maxNodes=30000}={}){
 if(!start||!goal||![...start,...goal,grid,margin,maxNodes].every(Number.isFinite)||grid<=0)return [];
 const safeStart=closestWalkable(start[0],start[1],isWalkable,{maxRadius:2,step:grid/2});
 const safeGoal=closestWalkable(goal[0],goal[1],isWalkable,{maxRadius:4,step:grid/2});
 if(!safeStart||!safeGoal)return [];
 if(segmentWalkable(safeStart,safeGoal,isWalkable,.025))return [safeGoal];
 const minX=Math.min(safeStart[0],safeGoal[0])-margin,maxX=Math.max(safeStart[0],safeGoal[0])+margin;
 const minZ=Math.min(safeStart[1],safeGoal[1])-margin,maxZ=Math.max(safeStart[1],safeGoal[1])+margin;
 const ix=x=>Math.round(x/grid),key=(x,z)=>x+','+z,toPoint=(x,z)=>[x*grid,z*grid];
 const sx=ix(safeStart[0]),sz=ix(safeStart[1]),gx=ix(safeGoal[0]),gz=ix(safeGoal[1]);
 const startKey=key(sx,sz),open=[{x:sx,z:sz,g:0,f:Math.hypot(gx-sx,gz-sz)}];
 const best=new Map([[startKey,0]]),parent=new Map(),closed=new Set();let found=null,visited=0;
 const directions=[[1,0,1],[-1,0,1],[0,1,1],[0,-1,1],[1,1,Math.SQRT2],[1,-1,Math.SQRT2],[-1,1,Math.SQRT2],[-1,-1,Math.SQRT2]];
 while(open.length&&visited++<maxNodes){
  let bestIndex=0;for(let i=1;i<open.length;i++)if(open[i].f<open[bestIndex].f)bestIndex=i;
  const current=open.splice(bestIndex,1)[0],currentKey=key(current.x,current.z);if(closed.has(currentKey))continue;closed.add(currentKey);
  const currentPoint=toPoint(current.x,current.z);
  if(Math.hypot(currentPoint[0]-safeGoal[0],currentPoint[1]-safeGoal[1])<=grid*1.5&&segmentWalkable(currentPoint,safeGoal,isWalkable,.025)){found=current;break;}
  for(const [dx,dz,cost] of directions){
   const nx=current.x+dx,nz=current.z+dz,[wx,wz]=toPoint(nx,nz);
   if(wx<minX||wx>maxX||wz<minZ||wz>maxZ||!isWalkable(wx,wz))continue;
   if(dx&&dz){const [ax,az]=toPoint(current.x+dx,current.z),[bx,bz]=toPoint(current.x,current.z+dz);if(!isWalkable(ax,az)||!isWalkable(bx,bz))continue;}
   const nextKey=key(nx,nz),ng=current.g+cost;if(ng>=Number(best.get(nextKey)??Infinity))continue;
   if(!segmentWalkable(currentPoint,[wx,wz],isWalkable,.025))continue;
   best.set(nextKey,ng);parent.set(nextKey,currentKey);open.push({x:nx,z:nz,g:ng,f:ng+Math.hypot(gx-nx,gz-nz)});
  }
 }
 if(!found)return [];
 const points=[];let cursor=key(found.x,found.z);
 while(cursor!==startKey){const [x,z]=cursor.split(',').map(Number);points.push(toPoint(x,z));cursor=parent.get(cursor);if(!cursor)return [];}
 points.push(safeStart);points.reverse();if(Math.hypot(points.at(-1)[0]-safeGoal[0],points.at(-1)[1]-safeGoal[1])>.01)points.push(safeGoal);else points[points.length-1]=safeGoal;
 return simplifyPath(points,isWalkable).slice(1);
}
