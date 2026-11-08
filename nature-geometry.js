import * as T from './vendor/three.module.js';
// Spatial clustering keeps the scanned silhouette and UV seams at distant scales.
export function coastalRockLOD(source,divisions=18){
 const g=source.index?source:source.clone(),p=g.attributes.position,uv=g.attributes.uv;g.computeBoundingBox();const size=g.boundingBox.getSize(new T.Vector3()),min=g.boundingBox.min,cell=Math.max(size.x,size.y,size.z)/divisions;
 const bins=new Map(),remap=[],positions=[],texcoords=[],counts=[];
 for(let i=0;i<p.count;i++){const key=[Math.round((p.getX(i)-min.x)/cell),Math.round((p.getY(i)-min.y)/cell),Math.round((p.getZ(i)-min.z)/cell),uv?Math.floor(uv.getX(i)*4):0,uv?Math.floor(uv.getY(i)*4):0].join(',');let id=bins.get(key);if(id===undefined){id=counts.length;bins.set(key,id);positions.push(0,0,0);texcoords.push(0,0);counts.push(0);}remap[i]=id;counts[id]++;positions[id*3]+=p.getX(i);positions[id*3+1]+=p.getY(i);positions[id*3+2]+=p.getZ(i);if(uv){texcoords[id*2]+=uv.getX(i);texcoords[id*2+1]+=uv.getY(i);}}
 for(let i=0;i<counts.length;i++){for(let j=0;j<3;j++)positions[i*3+j]/=counts[i];for(let j=0;j<2;j++)texcoords[i*2+j]/=counts[i];}
 const index=[],seen=new Set(),total=g.index?.count??p.count;for(let i=0;i<total;i+=3){const a=remap[g.index?g.index.getX(i):i],b=remap[g.index?g.index.getX(i+1):i+1],c=remap[g.index?g.index.getX(i+2):i+2];if(a===b||b===c||a===c)continue;const key=[a,b,c].sort((a,b)=>a-b).join(',');if(seen.has(key))continue;seen.add(key);index.push(a,b,c);}
 const result=new T.BufferGeometry();result.setAttribute('position',new T.Float32BufferAttribute(positions,3));result.setAttribute('uv',new T.Float32BufferAttribute(texcoords,2));result.setIndex(index);result.computeVertexNormals();return result;
}
