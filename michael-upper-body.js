import * as T from './vendor/three.module.js';
export function michaelUpperTorsoWeights(v,weights){
 const core=T.MathUtils.smootherstep(v[1],3.3,4.35)*(1-T.MathUtils.smootherstep(v[1],6.0,6.6))*(1-T.MathUtils.smootherstep(Math.abs(v[0]),.8,1.7));if(!core)return weights;const mapped=new Map();for(const [label,w]of weights){const arm=/Clavicle|UpperArm/.test(label);mapped.set(label,(mapped.get(label)||0)+w*(arm?1-core:1));if(arm)mapped.set('Spine2',(mapped.get('Spine2')||0)+w*core);}return [...mapped].filter(([,w])=>w>1e-7);
}
export function relaxMichaelShoulders(actor){
 if(actor.userData.michaelShoulderFit)return;actor.updateMatrixWorld(true);const down=new T.Vector3(0,-.022,0).applyQuaternion(actor.getWorldQuaternion(new T.Quaternion()));for(const side of ['L','R']){const clavicle=actor.userData.model.getObjectByName('Bip01_'+side+'_Clavicle');if(!clavicle)continue;const target=clavicle.getWorldPosition(new T.Vector3()).add(down);clavicle.position.copy(clavicle.parent.worldToLocal(target));}actor.updateMatrixWorld(true);actor.userData.michaelShoulderFit={loweringMm:22};
}
export function fairMichaelRetainedNeck(clipped,neck,plane,fair,headY=null){
 const original=clipped.surface.map(v=>v.p.clone()),limit=headY===null?plane+.025:Math.min(headY-.005,neck.y+.105),sculpt=[];
 if(headY!==null)for(let i=0;i<original.length;i++){const p=original[i],v=clipped.surface[i];if(!v.isSkin||p.y>=limit||Math.abs(p.x-neck.x)>.105){sculpt[i]=0;continue;}const weight=1-T.MathUtils.smootherstep(p.y,plane+.012,limit),dx=p.x-neck.x,dz=p.z-(neck.z+.008),ellipse=Math.hypot(dx/.052,dz/.048);sculpt[i]=weight;if(ellipse>1){const change=new T.Vector3(dx,0,dz).multiplyScalar((1/ellipse-1)*weight).clampLength(0,.018);v.p.add(change);}}
 const result=fair(clipped,neck,plane);let maximum=0;
 for(let i=0;i<original.length;i++){const point=original[i],v=clipped.surface[i];if(!v.isSkin||point.y>=limit){v.p.copy(point);result.mask[i]=0;continue;}const correction=v.p.clone().sub(point).clampLength(0,headY===null?.004:.018);v.p.copy(point).add(correction);result.mask[i]=Math.max(result.mask[i],sculpt[i]||0);maximum=Math.max(maximum,correction.length());}result.maxCorrectionMm=maximum*1000;return result;
}
// Work on the fitted rest surface, pinning the original head seam and arms.
export function fairMichaelUpperBody(points,source,neighbours,pinned,{neck,left,right}){
 const mask=source.map((v,i)=>pinned.has(i)?0:T.MathUtils.smootherstep(v[1],3.5,4.45)*(1-T.MathUtils.smootherstep(v[1],6.0,6.65))*(1-T.MathUtils.smootherstep(Math.abs(v[0]),1.85,2.75)));
 let fair=points.map(p=>p.clone());
 function pass(gain){fair=fair.map((p,i)=>{if(!mask[i]||!neighbours[i].size)return p;const average=new T.Vector3();for(const j of neighbours[i])average.add(fair[j]);return p.clone().lerp(average.multiplyScalar(1/neighbours[i].size),gain*mask[i]);});}
 for(let i=0;i<14;i++){pass(.46);pass(-.47);}for(let i=0;i<12;i++)pass(.24);
 let maxOffsetMm=0,vertices=0,crownReductionMm=0;
 fair=fair.map((p,i)=>{if(!mask[i])return points[i];const joint=points[i].x>neck.x?left:right,span=Math.abs(joint.x-neck.x),lateral=Math.abs(points[i].x-neck.x),crown=T.MathUtils.smootherstep(lateral,span*.55,span*.85)*(1-T.MathUtils.smootherstep(lateral,span*1.15,span*1.6));
  const shoulderTop=T.MathUtils.lerp(neck.y+.055,joint.y+.025,T.MathUtils.smootherstep(lateral,.07,span*1.1));
  const shoulderBand=T.MathUtils.smootherstep(p.y,joint.y-.08,joint.y+.015)*(1-T.MathUtils.smootherstep(lateral,span*1.25,span*1.65))*T.MathUtils.smootherstep(lateral,.075,.13);
  const drop=Math.max(0,p.y-shoulderTop)*Math.max(crown,shoulderBand)*mask[i];p.y-=Math.min(drop,.07);crownReductionMm=Math.max(crownReductionMm,Math.min(drop,.07)*1000);
  const delta=p.clone().sub(points[i]).clampLength(0,.07);maxOffsetMm=Math.max(maxOffsetMm,delta.length()*1000);vertices++;return points[i].clone().add(delta);
 });
 return {points:fair,mask,stats:{vertices,maxOffsetMm,crownReductionMm,pinnedSeam:pinned.size}};
}
