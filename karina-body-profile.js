// Local, bilateral volume adjustment in the source mesh's anatomical space.
// Expansion tapers across the attachment instead of ending at a hard boundary.
import {CONTOUR_ID,contourOffset} from './sunderland-contour.js';
import {MathUtils} from './vendor/three.module.js';
export function karinaChestOffset([x,y,z],scale,fullness=1,rounded=false,profile=null){
 if(profile===CONTOUR_ID)return contourOffset([x,y,z],scale,fullness);
 if(rounded){
 const base=karinaChestOffset([x,y,z],1,1,false),s=Math.sign(x),q=[Math.abs(x+base[0]),y+base[1],z+base[2]],smooth=(v,a,b)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);},step=Math.log(Math.max(1,Math.min(3,fullness)))/48;
 for(let i=0;i<48;i++){
  const w=smooth(q[2],1.35,1.85)*smooth(q[1],2.45,2.95)*(1-smooth(q[1],4.3,5.0))*(1-smooth(q[0],1.55,2.2))*smooth(q[0],.12,.42);
  q[0]+=(q[0]-.80)*.32*step*w;q[1]+=((q[1]-3.48)*.28-.03)*step*w;q[2]+=(q[2]-1.35)*.33*step*w;
 }
 return [(s*q[0]-x)*scale,(q[1]-y)*scale,(q[2]-z)*scale];
 }
 const side=Math.sign(x),u=Math.abs(x),cx=.80,cy=3.48;
 const radius=Math.hypot((u-cx)/.82,(y-cy)/.95);
 const mask=(1-MathUtils.smoothstep(radius,.6,1))*MathUtils.smoothstep(u,.25,.48)*MathUtils.smoothstep(z,1.2,1.65);
 // Five percent local expansion preserves the approved A silhouette.
 const baseX=side*(u-cx)*.05*mask;
 const baseY=(y-cy)*.05*mask;
 const baseZ=(z-1.2)*.05*mask;
 const width=Math.abs(x+baseX);
 const height=y+baseY;
 const depth=z+baseZ;
 const roundedRadius=Math.hypot((width-.82)/.83,(height-3.40)/.93);
 const roundedMask=(1-MathUtils.smoothstep(roundedRadius,.30,1))
  *MathUtils.smoothstep(width,.30,.58)*MathUtils.smoothstep(depth,1.18,1.69);
 if(!mask&&!roundedMask&&fullness===1)return [0,0,0];
 // Integrate a smooth dilation field instead of blending a fully displaced
 // patch against unmoved skin. Small steps retain an orderly surface through 300%.
 const original=[baseX+side*.055*(width-.82)*roundedMask,baseY+.045*(height-3.40)*roundedMask,baseZ+.19*roundedMask];
 const q=[u+side*original[0],y+original[1],z+original[2]];
 const smooth=(v,a,b)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*t*(t*(t*6-15)+10);};
 // A broad ellipsoidal front restores the upper/lower arc without pushing
 // the apex out. Blend only the breast surface; keep the attachment intact.
 if(rounded){
  const radius=Math.hypot((q[0]-.84)/.98,(q[1]-3.45)/1.10);
  const blend=.78*(1-smooth(radius,.65,1.06))*smooth(q[0],.18,.43)*smooth(q[2],1.15,1.65);
  const target=1.08+1.16*Math.sqrt(Math.max(0,1-Math.min(radius,1)**2));
  q[2]+=(target-q[2])*blend;
 }
 // Keep height close to the original rounded profile. Most added volume
 // is distributed across width and depth, not along the hanging axis.
 // A power flow contracts the medial arc smoothly, with no hard inner mask
 // and no clamping that could collect vertices on the centre line.
 const step=Math.log(Math.max(1,Math.min(3,fullness)))/48;
 for(let i=0;i<48&&step>0;i++){
  const w=(1-smooth(q[0],1.65,2.35))*smooth(q[1],2.05,2.5)*(1-smooth(q[1],4.45,5.3))*smooth(q[2],.8,1.5);
  if(q[0]>0)q[0]=.82*Math.exp(Math.log(q[0]/.82)*Math.exp(.40*step*w));
  q[1]+=(q[1]-3.48)*Math.expm1(.15*step*w);
  q[2]+=(q[2]-1.15)*Math.expm1(.45*step*w);
 }
 return [(side*q[0]-x)*scale,(q[1]-y)*scale,(q[2]-z)*scale];
}
