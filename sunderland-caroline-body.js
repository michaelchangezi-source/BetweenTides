import * as T from './vendor/three.module.js';
import {readSunderlandCaroline} from './sunderland-caroline-profile.js';
import {createWashAppearance} from './shower-appearance.js';

// A review-only adapter: retain Sunderland's existing head, hair and skeleton.
// Transfer Caroline's complete body profile into the same activity body mapper.
export function applyCarolineBodyToSunderland(actor){
 const p=readSunderlandCaroline();
 actor.userData.originalSunderlandDesign=actor.userData.sunderlandDesign;
 delete actor.userData.sunderlandDesign;
 actor.userData.karinaPreview={...p,enabled:true,face:false,landmarkScale:1,landmarkLower:0};
 actor.userData.bodyTemplate='Karina';
 actor.userData.carolineProfile={...p};
 actor.userData.transferredBodyProfile={source:'Caroline',target:'Sunderland',height:p.height,bodyWidth:p.bodyWidth,waist:p.waist,pelvisWidth:p.pelvisWidth,thigh:p.thigh,chest:p.chest,fullness:p.fullness,hips:p.hips,hipFullness:p.hipFullness};
 const appearance=createWashAppearance(actor),body=actor.getObjectByName('wash-continuous-body');
 actor.userData.carolineAppearance=appearance;actor.userData.carolineBody=body;body.userData.ownedGeometry=true;
 actor.updateMatrixWorld(true);const bounds=new T.Box3();
 actor.traverse(m=>{if(!m.isSkinnedMesh||!m.visible)return;m.skeleton.update();for(const i of new Set(m.geometry.index.array))bounds.expandByPoint(m.localToWorld(m.getVertexPosition(i,new T.Vector3())));});
 const measured=bounds.max.y-bounds.min.y;actor.userData.model.position.y-=bounds.min.y;actor.scale.setScalar(p.height/measured);actor.userData.height=p.height;
 actor.userData.carolineRig={source:'wash-free-activity',bodyTemplate:'Karina',appearance:'original-Sunderland-head-Caroline-body',boneNames:body.skeleton.bones.map(b=>b.name)};
 return actor;
}
