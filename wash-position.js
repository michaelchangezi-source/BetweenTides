const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
export function changeWashPosition(current,command){
 const p={x:current?.x??0,z:current?.z??0,yaw:current?.yaw??0};
 if(command==='reset')return {x:0,z:0,yaw:0};
 if(command==='left')p.x-=.025;if(command==='right')p.x+=.025;
 if(command==='forward')p.z+=.025;if(command==='back')p.z-=.025;
 if(command==='turnLeft')p.yaw+=Math.PI/36;if(command==='turnRight')p.yaw-=Math.PI/36;
 p.x=clamp(p.x,-100,100);p.z=clamp(p.z,-100,100);p.yaw=Math.atan2(Math.sin(p.yaw),Math.cos(p.yaw));return p;
}
