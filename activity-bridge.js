// The original camera also consumes neckHeight and surface-correction controls.
// Keep the complete appearance contract; the owning actor releases its body.
export function retainActivityAppearance(actor){
 const body=actor.userData.islandBody||actor.userData.carolineAppearance;
 if(!body||!Number.isFinite(body.neckHeight))throw Error('共用人體缺少有效的鏡頭定位。');
 return {...body,dispose(){}};
}
export function cameraIsFinite(camera){
 return [...camera.position.toArray(),...camera.quaternion.toArray(),...camera.projectionMatrix.elements].every(Number.isFinite);
}
