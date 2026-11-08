// Neutral post-exercise breaths and everyday drinking effects.
// Both women share short aspirated inhalations and a lightly voiced exertion exhale.
export const SOUND_EFFECTS=Object.freeze([['breath','呼吸／運動後喘氣'],['straw','飲管飲水'],['sip','啜飲一口水']]);
const rates={slow:1.35,normal:1,quick:.78};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function synthesizeActivitySound(name,{sampleRate=48000,rate='normal',effect='breath',seed=7083}={}){
 sampleRate=clamp(Number.isFinite(sampleRate)?sampleRate:48000,8000,192000);
 const liquid=effect==='straw'||effect==='sip',feminine=name==='Karina'||name==='Sunderland';
 const tempo=rates[rate]??1,cycle=(feminine?1.75:3.65)*tempo,duration=liquid?(effect==='straw'?1.35:.85):cycle*3;
 const result=new Float32Array(Math.ceil(duration*sampleRate));
 let state=seed>>>0,low=0,high=0,voicePhase=0;
 const random=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/2147483648-1;};
 const upper=1-Math.exp(-2*Math.PI*(feminine?3400:2300)/sampleRate),lower=1-Math.exp(-2*Math.PI*(feminine?650:380)/sampleRate);
 for(let i=0;i<result.length;i++){
  const t=i/sampleRate,n=random();low+=upper*(n-low);high+=lower*(n-high);
  let value;
  if(liquid){
   const progress=t/duration,envelope=Math.sin(Math.PI*clamp(progress,0,1))**2;
   // Short liquid bubbles under a faint air stream; no mouth or voiced sounds.
   const pulse=Math.max(0,Math.sin(t*(effect==='straw'?47:31)))**8;
   value=envelope*((effect==='straw'?.11:.06)*(low-high)+.15*pulse*Math.sin(2*Math.PI*(320*t+180*t*t)));
  }else{
   const c=Math.min(2,Math.floor(t/cycle)),p=t/tempo-c*(feminine?1.75:3.65),variation=[1,.92,1.05][c];
   if(feminine){
    const inhale=p>=.06&&p<.48?Math.sin(Math.PI*(p-.06)/.42)**1.6:0;
    const exhale=p>=.64&&p<1.28?Math.sin(Math.PI*(p-.64)/.64)**2:0;
    const progress=clamp((p-.64)/.64,0,1),pitch=244+[0,9,-7][c]-19*progress+2*n;
    voicePhase+=2*Math.PI*pitch/sampleRate;
    // A brief, quiet /h/ onset and /uh/ exhale as after running. No sustained vowel.
    const voice=.52*Math.sin(voicePhase)+.27*Math.sin(voicePhase*2)+.13*Math.sin(voicePhase*3)+.06*Math.sin(voicePhase*5);
    const voicedEnvelope=exhale*Math.sin(Math.PI*progress)**2;
    value=variation*((low-high)*(.36*inhale+.28*exhale)+.15*voice*voicedEnvelope);
   }else{
    const inhale=p>=.12&&p<1.12?Math.sin(Math.PI*(p-.12))**2:0;
    const exhale=p>=1.42&&p<3.12?Math.sin(Math.PI*(p-1.42)/1.7)**2:0;
    value=(low-high)*(inhale*.29+exhale*.41)*variation;
   }
  }
  const edge=Math.min(1,t/.025,(duration-t)/.035);
  result[i]=clamp(value*Math.max(0,edge),-.85,.85);
 }
 result[0]=result[result.length-1]=0;return result;
}
