import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from '../vendor/three.module.js';
import {coastalRockLOD} from '../nature-geometry.js';
test('distant scanned rock retains its bounds and valid triangles with substantially fewer faces',()=>{
 const base=new URL('../assets/nature/rock_07/',import.meta.url),data=JSON.parse(readFileSync(new URL('rock_07.gltf',base),'utf8')),bytes=readFileSync(new URL(data.buffers[0].uri,base)),primitive=data.meshes[0].primitives[0],g=new T.BufferGeometry();
 function attribute(id,itemSize){const a=data.accessors[id],view=data.bufferViews[a.bufferView],type=a.componentType===5126?Float32Array:a.componentType===5125?Uint32Array:Uint16Array,start=bytes.byteOffset+(view.byteOffset||0)+(a.byteOffset||0),array=new type(bytes.buffer.slice(start,start+a.count*itemSize*type.BYTES_PER_ELEMENT));return new T.BufferAttribute(array,itemSize);}
 g.setAttribute('position',attribute(primitive.attributes.POSITION,3));g.setAttribute('uv',attribute(primitive.attributes.TEXCOORD_0,2));g.setIndex(attribute(primitive.indices,1));g.computeBoundingBox();const lod=coastalRockLOD(g);lod.computeBoundingBox();
 assert.ok(lod.index.count<g.index.count*.5);assert.ok(lod.index.count>1500);
 for(const value of lod.attributes.normal.array)assert.ok(Number.isFinite(value));
 const original=g.boundingBox.getSize(new T.Vector3()),reduced=lod.boundingBox.getSize(new T.Vector3());for(const axis of ['x','y','z'])assert.ok(Math.abs(original[axis]-reduced[axis])<original[axis]*.08);
});
