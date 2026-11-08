// Versioned little-endian packed activity geometry. Retains the existing
// array-based consumer interface and string bone labels after decoding.
export function decodeActivityBody(buffer){
 const bytes=new Uint8Array(buffer),view=new DataView(buffer);
 if(bytes[0]!==76||bytes[1]!==72||bytes[2]!==65||bytes[3]!==66)throw Error('Invalid activity body signature');
 const length=view.getUint32(4,true);if(length>buffer.byteLength-8)throw Error('Invalid activity body header');
 const meta=JSON.parse(new TextDecoder().decode(bytes.subarray(8,8+length)));if(meta.version!==1)throw Error('Unsupported activity body version');
 const start=(8+length+3)&~3,types={f32:Float32Array,u32:Uint32Array,u8:Uint8Array};
 const arrays=Object.fromEntries(meta.sections.map(s=>{const Type=types[s.type];if(!Type||s.offset+s.count*Type.BYTES_PER_ELEMENT>buffer.byteLength-start)throw Error('Invalid activity body section');return [s.name,new Type(buffer,start+s.offset,s.count)];}));
 const triples=a=>Array.from({length:a.length/3},(_,i)=>[a[i*3],a[i*3+1],a[i*3+2]]),positions=triples(arrays.positions);let cursor=0;
 const vertices=positions.map((p,i)=>{const weights=[];for(let k=0;k<arrays.counts[i];k++,cursor++)weights.push([meta.bones[arrays.bones[cursor]],arrays.weights[cursor]]);return [p,weights];});
 if(cursor!==arrays.weights.length)throw Error('Activity body weight count mismatch');
 return {vertices,indices:Array.from(arrays.indices),baseVertices:triples(arrays.base),maleVertices:triples(arrays.male),nippleVertices:meta.nippleVertices,frames:meta.frames,maleFrames:meta.maleFrames};
}
