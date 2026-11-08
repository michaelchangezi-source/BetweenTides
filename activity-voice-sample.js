const buffers=new WeakMap();
export function loadFemaleExertion(context){
 let pending=buffers.get(context);
 if(!pending){pending=(async()=>{const response=await fetch(new URL('./assets/audio/female-exertion.wav',import.meta.url),{signal:AbortSignal.timeout(10000)});if(!response.ok)throw Error('Voice sample unavailable');return context.decodeAudioData(await response.arrayBuffer());})();buffers.set(context,pending);pending.catch(()=>buffers.delete(context));}
 return pending;
}
