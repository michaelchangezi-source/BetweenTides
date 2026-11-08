// Independent neutral contour study. Not a photographic reconstruction.
// Work from source coordinates, never from the low-arc preset or its offset.
const smooth=(x,a,b)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*t*(t*(t*6-15)+10);};
export const CONTOUR_ID='contour-study-v1';
export function contourOffset(source,scale=1,fullness=1.5){
 const [x,y,z]=source,side=Math.sign(x),q=[Math.abs(x),y,z];
 const gain=Math.log(Math.max(1,Math.min(3,Number(fullness)||1)));
 // C2 continuous, bilateral flow keeps the torso attachment fixed. Expansion
 // is shared between width and depth; upper and lower arcs have separate bias.
 for(let i=0;i<64;i++){
  const w=smooth(q[2],1.10,1.70)*smooth(q[1],2.15,2.80)*(1-smooth(q[1],4.22,4.95))*smooth(q[0],.12,.38)*(1-smooth(q[0],1.62,2.25));
  const upper=smooth(q[1],3.40,4.30);
  q[0]+=(q[0]-.84)*(.12+.32*gain)*w/64;
  q[1]+=((q[1]-3.40)*(.07+.23*gain)-(.14+.045*gain))*w/64;
  q[2]+=((q[2]-1.18)*(.035+.35*gain)-.08*upper)*w/64;
 }
 return [(side*q[0]-x)*scale,(q[1]-y)*scale,(q[2]-z)*scale];
}
