import * as T from './vendor/three.module.js';
// Capture footprints before rendering batches erase the original mesh hierarchy.
export function createSceneryCollision(){
 const colliders=[],pending=[];
 function add(object,shape,label=object.name){pending.push({object,shape,label});}
 function freeze(root){root.updateWorldMatrix(true,true);for(let i=pending.length-1;i>=0;i--){const {object,shape,label}=pending[i];let ancestor=object;while(ancestor&&ancestor!==root)ancestor=ancestor.parent;if(!ancestor)continue;const owners=[];for(let a=object;a;a=a.parent)owners.push(a);const m=object.matrixWorld,p=new T.Vector3().setFromMatrixPosition(m),scale=new T.Vector3(),q=new T.Quaternion();m.decompose(new T.Vector3(),q,scale);const yaw=new T.Euler().setFromQuaternion(q,'YXZ').y;
   if(shape.kind==='segment'){const a=new T.Vector3(shape.ax,0,shape.az).applyMatrix4(m),b=new T.Vector3(shape.bx,0,shape.bz).applyMatrix4(m);colliders.push({kind:'segment',ax:a.x,az:a.z,bx:b.x,bz:b.z,r:shape.r*Math.max(Math.abs(scale.x),Math.abs(scale.z)),owners,label});}
   else if(shape.kind==='box')colliders.push({kind:'box',x:p.x,z:p.z,hx:shape.hx*Math.abs(scale.x),hz:shape.hz*Math.abs(scale.z),yaw,owners,label});
   else colliders.push({x:p.x,z:p.z,r:shape.r*Math.max(Math.abs(scale.x),Math.abs(scale.z)),owners,label});pending.splice(i,1);
  }}
 return {colliders,add,freeze};
}
