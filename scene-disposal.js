import {disposeSkinningResources} from './dual-quaternion-skinning.js';
// Release per-scene GPU resources while retaining the shared character/surface cache.
export function disposeSceneGraph(root){
 const geometries=new Set(),materials=new Set(),textures=new Set(),skeletons=new Set();
 root.traverse(o=>{
  if(o.isSkinnedMesh)disposeSkinningResources(o);
  if(o.isSkinnedMesh&&o.skeleton)skeletons.add(o.skeleton);
  if(!o.isMesh&&!o.isLine&&!o.isPoints)return;
  if(o.geometry&&(!o.userData.sharedAsset||o.userData.ownedGeometry))geometries.add(o.geometry);
  for(const m of Array.isArray(o.material)?o.material:[o.material]){
   if(!m)continue;materials.add(m);
   for(const value of Object.values(m))if(value?.isTexture&&!value.userData.cachedAsset&&!o.userData.sharedAsset)textures.add(value);
  }
 });
 for(const skeleton of skeletons)skeleton.dispose();
 for(const geometry of geometries)geometry.dispose();
 for(const material of materials)material.dispose();
 for(const texture of textures)texture.dispose();
 root.clear();
 return {geometries:geometries.size,materials:materials.size,textures:textures.size,skeletons:skeletons.size};
}
