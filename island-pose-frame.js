// External pose solvers also change unanimated bone translations and scales.
// Preserve the last animation-owned frame, not just clip quaternions.
export function createPoseFrameGuard(){
 const frames=new WeakMap();
 function bones(actor){const result=[];actor.userData.model.traverse(b=>{if(b.isBone)result.push(b);});return result;}
 function capture(actor){let frame=frames.get(actor);if(!frame){frame={bones:bones(actor)};frame.values=frame.bones.map(b=>({p:b.position.clone(),q:b.quaternion.clone(),s:b.scale.clone()}));frames.set(actor,frame);}else frame.bones.forEach((b,i)=>{const v=frame.values[i];v.p.copy(b.position);v.q.copy(b.quaternion);v.s.copy(b.scale);});return frame;}
 function restore(actor){const frame=frames.get(actor);if(!frame){capture(actor);return;}frame.bones.forEach((b,i)=>{const v=frame.values[i];b.position.copy(v.p);b.quaternion.copy(v.q);b.scale.copy(v.s);});actor.updateMatrixWorld(true);}
 function clearSurface(actor){actor.traverse(o=>{if(!o.isSkinnedMesh)return;for(const name of ['homePoseCorrection','homePoseNormal']){const attribute=o.geometry.attributes[name];if(attribute){attribute.array.fill(0);attribute.needsUpdate=true;}}});const body=actor.userData.islandBody||actor.userData.carolineAppearance;body?.setSurfaceCorrection?.(false);body?.setSurfaceCorrection?.(true);}
 function reset(actor){restore(actor);clearSurface(actor);let correctionsZero=true;actor.traverse(o=>{if(o.isSkinnedMesh)for(const name of ['homePoseCorrection','homePoseNormal']){const a=o.geometry.attributes[name];if(a)correctionsZero&&=a.array.every(value=>value===0);}});return {...measure(actor),correctionsZero};}
 function measure(actor){const frame=frames.get(actor);if(!frame)return null;let translation=0,rotation=0,scale=0,finite=true;frame.bones.forEach((b,i)=>{const v=frame.values[i];translation=Math.max(translation,b.position.distanceTo(v.p));rotation=Math.max(rotation,b.quaternion.equals(v.q)?0:b.quaternion.clone().normalize().angleTo(v.q.clone().normalize()));scale=Math.max(scale,b.scale.distanceTo(v.s));finite&&=[...b.position.toArray(),...b.quaternion.toArray(),...b.scale.toArray()].every(Number.isFinite);});return {translation,rotation,scale,finite};}
 return {capture,restore,reset,measure};
}
