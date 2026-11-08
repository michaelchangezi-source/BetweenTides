import {Vector3,Triangle} from './vendor/three.module.js';

// Keep colour and relief on the same surface landmark. The small Karina
// adjustment is in source space, before skeletal deformation, so it follows
// the body in both neutral and raised-arm poses.
export function anatomyLandmarks(data,coords,name,extraLower=0){
 const point=i=>new Vector3(...(coords?.[i]||data.vertices[i][0]));
 return data.nippleVertices.map(id=>{
  const original=point(id);
  if(name!=='Karina')return original;
  const target=original.clone();target.y-=.06+Math.max(0,Math.min(.12,extraLower));
  const triangle=new Triangle(),closest=new Vector3();let best=Infinity,result=original;
  for(let i=0;i<data.indices.length;i+=3){
   triangle.set(...data.indices.slice(i,i+3).map(point));
   if(triangle.a.distanceToSquared(original)>.16&&triangle.b.distanceToSquared(original)>.16&&triangle.c.distanceToSquared(original)>.16)continue;
   triangle.closestPointToPoint(target,closest);
   const distance=closest.distanceToSquared(target);
   if(distance<best){best=distance;result=closest.clone();}
  }
  return result;
 });
}
