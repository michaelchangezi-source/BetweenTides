// Manual choices control only the washing interval, never entry or wardrobe changes.
export const WASH_CHOICES=Object.freeze({hair:'各自洗頭',rinse:'花灑沖水',arms:'清洗手臂',shoulders:'清洗肩背',talk:'面對面對話'});
export function createWashChoice(saved){
 let {mode='manual',action=null,elapsed=0,continuous=false,lastAction=null}=saved??{};
 let revision=0;
 return {
  select(id,time){
   if(time>=16||!['auto','finish','continue','stop',...Object.keys(WASH_CHOICES)].includes(id))return false;
   if(id==='continue'){
    continuous=true;if(!action&&lastAction){action=lastAction;elapsed=0;}mode='manual';revision++;return true;
   }
   if(id==='stop'){continuous=false;action=null;mode='manual';elapsed=0;revision++;return true;}
   if(id in WASH_CHOICES)lastAction=id;else continuous=false;
   mode=id==='auto'?'auto':id==='finish'?'finish':'manual';action=id in WASH_CHOICES?id:null;elapsed=0;revision++;return true;
  },
  tick(time,dt){
   if(time<7)return Math.min(7,time+dt);
   if(mode==='auto')return time+dt;
   if(mode==='finish')return Math.max(16,time+dt);
   if(!action)return 9.5;
   elapsed+=dt;
   if(elapsed>=5&&!continuous){action=null;revision++;return 9.5;}
   if(continuous&&elapsed>=4){
    const wave=(1-Math.cos((elapsed-4)*Math.PI/3))/2;
    return action==='shoulders'?12-.35*wave:9-.45*wave;
   }
   return action==='shoulders'?10+Math.min(2.4,elapsed*.5):7.2+Math.min(2.2,elapsed*.45);
  },
  get state(){return {mode,action,elapsed,revision,continuous,lastAction,waiting:mode==='manual'&&!action};}
 };
}
