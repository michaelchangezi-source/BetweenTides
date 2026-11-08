import {loadFemaleExertion} from './activity-voice-sample.js';
// Natural air and everyday drinking effects, only after an explicit user action.
import {synthesizeActivitySound,SOUND_EFFECTS} from './activity-audio-synthesis.js';
const breathVolumes={quiet:.32,normal:.60,loud:.90};

export function breathControls(name,audio,isActive){
 const panel=document.createElement('details'),title=document.createElement('summary');
 title.textContent=name+' 呼吸及日常音效';panel.append(title);
 function addSelect(label,options){
  const field=document.createElement('label'),select=document.createElement('select');
  field.textContent=label+' ';field.style.display='block';
  select.setAttribute('aria-label',name+' '+label);
  for(const [value,text] of options)select.add(new Option(text,value));
  select.value='normal';field.append(select);panel.append(field);
  return select;
 }
 const effect=addSelect('音效',SOUND_EFFECTS);effect.value='breath';
 const rate=addSelect('呼吸節奏',[['slow','慢'],['normal','正常'],['quick','較快']]);
 const volume=addSelect('呼吸音量',[['quiet','細聲'],['normal','正常'],['loud','大聲']]);
 const play=document.createElement('button'),mute=document.createElement('button'),status=document.createElement('span');
 const loop=document.createElement('button'),stop=document.createElement('button');
 status.setAttribute('role','status');
 play.type=mute.type=loop.type=stop.type='button';
 play.textContent='播放呼吸聲';mute.textContent=audio.isMuted(name)?'取消靜音':'靜音';
 loop.textContent='持續播放';stop.textContent='停止播放';
 play.disabled=loop.disabled=audio.isMuted(name);
 let playbackRequest=0;
 async function start(continuous){
  if(!isActive()){status.textContent='請先進入自選動作。';return;}
  const request=++playbackRequest;
  status.textContent='正在啟動聲音…';
  const started=await audio.play(name,{rate:rate.value,volume:volume.value,continuous,effect:effect.value});
  if(request!==playbackRequest||!isActive())return;
  status.textContent=started?(continuous?'持續播放中。':'已開始播放。'):'聲音未能播放，請再試。';
 }
 play.onclick=()=>start(false);
 loop.onclick=()=>start(true);
 stop.onclick=()=>{
  playbackRequest++;
  audio.stop(name);
  status.textContent='已停止播放。';
 };
 mute.onclick=()=>{
  playbackRequest++;
  const muted=audio.toggleMute(name);
  mute.textContent=muted?'取消靜音':'靜音';
  play.disabled=muted;loop.disabled=muted||effect.value!=='breath';
  status.textContent=muted?'已靜音。':'';
 };
 effect.onchange=()=>{playbackRequest++;audio.stop(name);play.textContent=effect.value==='breath'?'播放呼吸聲':'播放飲水音效';loop.disabled=audio.isMuted(name)||effect.value!=='breath';rate.disabled=effect.value!=='breath';status.textContent='';};
 panel.append(play,loop,stop,mute,status);
 return panel;
}

export function createIndependentActionAudio({loadVoice=loadFemaleExertion}={}){
 let context;
 const muted=new Set(),playing=new Map(),requests=new Map();
 function stop(name){
  const source=playing.get(name);
  if(source){playing.delete(name);source.stop();}
 }
 return {
  async play(name,{rate='normal',volume='normal',continuous=false,effect='breath'}={}){
   const Audio=globalThis.AudioContext||globalThis.webkitAudioContext;
   if(!Audio||muted.has(name))return false;
   const request=Symbol();
   requests.set(name,request);
   try{
    const ctx=context??=new Audio();
    if(ctx.state!=='running')await ctx.resume();
    if(context!==ctx||muted.has(name)||requests.get(name)!==request)return false;
    stop(name);
    const femaleVoice=effect==='breath'&&(name==='Karina'||name==='Sunderland');
    let buffer;
    if(femaleVoice)buffer=await loadVoice(ctx);
    else{const samples=synthesizeActivitySound(name,{sampleRate:ctx.sampleRate,rate,effect,seed:Math.floor(Math.random()*4294967296)});buffer=ctx.createBuffer(1,samples.length,ctx.sampleRate);buffer.getChannelData(0).set(samples);}
    if(context!==ctx||muted.has(name)||requests.get(name)!==request)return false;
    const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();
    source.buffer=buffer;source.loop=continuous&&effect==='breath';
    if(femaleVoice&&source.playbackRate)source.playbackRate.value=({slow:.90,normal:1,quick:1.10})[rate]??1;
    filter.type='lowpass';filter.frequency.value=5200;filter.Q.value=.55;
    gain.gain.value=breathVolumes[volume]??breathVolumes.normal;
    source.connect(filter).connect(gain).connect(ctx.destination);
    source.onended=()=>{if(playing.get(name)===source)playing.delete(name);source.disconnect();filter.disconnect();gain.disconnect();};
    source.start();playing.set(name,source);
    return true;
   }catch{return false;}finally{if(requests.get(name)===request)requests.delete(name);}
  },
  stop(name){requests.delete(name);stop(name);},
  toggleMute(name){
   if(muted.delete(name))return false;
   muted.add(name);requests.delete(name);stop(name);return true;
  },
  isMuted:name=>muted.has(name),
  close(){
   requests.clear();
   for(const name of playing.keys())stop(name);
   const old=context;context=null;
   old?.close().catch(()=>{});
  }
 };
}
