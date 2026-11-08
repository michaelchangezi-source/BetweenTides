import {sceneActors} from './family-party.js';
import * as THREE from './vendor/three.module.js';
import {createRestDuvetGeometry} from './couple-pose-helper.js';
import {createWashAppearance} from './shower-appearance.js';
export function prepareRestBodies(s){
 if(s.restBodies)return;
 for(const dispose of s.disposeNightwear||[])dispose();s.disposeNightwear=[];s.restHiddenNightwear=[];
 for(const [joint,q,p] of s.rigRest){joint.quaternion.copy(q);joint.position.copy(p);}
 s.group.updateMatrixWorld(true);s.restBodies=sceneActors(s).map(createWashAppearance);s.qaHideDuvet=false;
 const spec=s.duvetSpec,waistEdge=s.bedCentre.z+.12,length=waistEdge-spec.footEdge;
 s.duvet.geometry.dispose();s.duvet.geometry=createRestDuvetGeometry({width:spec.width,length,mattressWidth:spec.mattressWidth});s.duvet.position.z=(waistEdge+spec.footEdge)/2;s.duvetSpec={...spec,waistEdge,length};
}

export function fitRestCover(s){
 if(s.restCoverFitted||!s.duvet)return;
 const cloth=s.duvet,position=cloth.geometry.attributes.position,cols=49,rows=41,box=new THREE.Box3().setFromObject(cloth),width=box.max.x-box.min.x,length=s.duvetSpec.length,originZ=cloth.position.z-length/2,grid=new Float32Array(cols*rows).fill(-Infinity),point=new THREE.Vector3();
 for(const actor of sceneActors(s)){const body=actor.getObjectByName('wash-continuous-body');if(!body)continue;body.skeleton.update();
  const index=body.geometry.attributes.skinIndex,weights=body.geometry.attributes.skinWeight;
  for(let i=0;i<body.geometry.attributes.position.count;i++){
   let lowerWeight=0;for(let j=0;j<4;j++)if(/(?:Pelvis|Thigh|Calf|Foot|Toe)/i.test(body.skeleton.bones[index.getComponent(i,j)]?.name||''))lowerWeight+=weights.getComponent(i,j);
   if(lowerWeight<.5)continue;
   body.localToWorld(body.getVertexPosition(i,point));const x=Math.round((point.x-box.min.x)/width*(cols-1)),z=Math.round((point.z-originZ)/length*(rows-1));if(x<0||x>=cols||z<0||z>=rows)continue;const k=z*cols+x;grid[k]=Math.max(grid[k],point.y);}
 }
 const base=cloth.geometry.userData.coverBase;
 if(base)position.array.set(base);else cloth.geometry.userData.coverBase=position.array.slice();
 let covered=0;const surface=s.bedContact.surfaceY;
 for(let i=0;i<position.count;i++){point.fromBufferAttribute(position,i);cloth.localToWorld(point);const gx=Math.round((point.x-box.min.x)/width*(cols-1)),gz=Math.round((point.z-originZ)/length*(rows-1));let high=-Infinity;
  for(let dz=-2;dz<=2;dz++)for(let dx=-2;dx<=2;dx++){const x=gx+dx,z=gz+dz;if(x>=0&&x<cols&&z>=0&&z<rows)high=Math.max(high,grid[z*cols+x]-.012*Math.hypot(dx,dz));}
  if(Number.isFinite(high)&&high>surface){point.y=Math.max(point.y,high+.035);covered++;cloth.worldToLocal(point);position.setY(i,point.y);}
 }
 position.needsUpdate=true;cloth.geometry.computeVertexNormals();cloth.geometry.computeBoundingSphere();s.restCoverFitted={coveredVertices:covered,clearance:.035};
}
