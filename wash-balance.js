// Small lateral weight transfer, with no forward pelvic movement.
export function washBalance(elapsed,weight=1){
 const phase=Math.max(0,elapsed)*Math.PI/3;
 const ramp=Math.min(1,Math.max(0,elapsed)/1.2),ease=ramp*ramp*(3-2*ramp);
 return {lateral:.006*Math.sin(phase)*ease*weight,lower:.004*(1-Math.cos(phase))*ease*weight};
}
