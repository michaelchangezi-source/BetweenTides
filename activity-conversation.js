import {familyGroup} from './family-party.js';
const stories={
 karina:{
  wash:[
   [['Karina','今日又想扮英雄？下次記得等埋我。'],['Michael','知喇。兩個人一齊返屋企，先算完成任務。'],['Karina','呢句幾啱聽，記住呀。']],
   [['Michael','水溫啱唔啱？'],['Karina','啱。你今日難得咁細心。'],['Michael','我想你知，平平安安陪住你嘅日子，我一樣珍惜。']]
  ],
  night:[
   [['Karina','今晚唔好咁快瞓，我仲想同你傾多陣。'],['Michael','你想講到幾夜，我就陪到幾夜。'],['Karina','咁聽朝唔准賴我令你遲起身。']],
   [['Michael','外面再亂都好，返到嚟見到你，我就安心。'],['Karina','咁就靠近少少，今日嘅煩惱留返門外。'],['Michael','好。今晚先好好陪住你。']]
  ]
 },
 sunderland:{
  wash:[
   [['Sunderland','你又幫我預備好毛巾？我會畀你縱壞㗎。'],['Michael','一條毛巾都算縱？'],['Sunderland','係你記得我嘅習慣，先令人開心。']],
   [['Sunderland','以前我總係驚，安穩日子會突然完。'],['Michael','我哋慢慢將呢度變成真正嘅屋企。'],['Sunderland','好。聽日嘅事，我都想同你一齊做。']]
  ],
  night:[
   [['Sunderland','今日已經見足你一日，點解仲係想你陪耐啲？'],['Michael','咁我今晚就留低，聽你慢慢講。'],['Sunderland','你應承得咁快，我反而唔識接。']],
   [['Michael','仲未想瞓？'],['Sunderland','想記住呢一刻。依家可以安心講晚安，好難得。'],['Michael','聽朝醒嚟，我哋再一齊講早晨。']]
  ]
 },
 family:{
  wash:[
   [['Karina','Michael，你係咪又將毛巾放錯格？'],['Sunderland','我估佢係想我哋一齊幫佢執。'],['Michael','畀你哋識穿添。今晚我負責收拾，你哋休息。']],
   [['Sunderland','原來一齊過日子，連排住沖涼都可以咁熱鬧。'],['Karina','最緊要大家都平安返到嚟。'],['Michael','係。呢啲平常事，就係我想守住嘅生活。']]
  ],
  night:[
   [['Karina','今晚唔准再講工程同物資。'],['Sunderland','贊成。Michael，依家輪到你陪我哋。'],['Michael','遵命。今晚嘅時間留畀你哋。']],
   [['Sunderland','聽日可唔可以一齊睇日出？'],['Karina','可以，不過叫醒 Michael 就交畀你。'],['Michael','我聽到㗎。今次一定早過你哋起身。']]
  ]
 }
};
export function activityConversation(party,scene='night',index=0){const group=familyGroup(party),rows=stories[group.id][scene==='wash'?'wash':'night'];return rows[((Math.trunc(index)||0)%rows.length+rows.length)%rows.length].map(([speaker,text])=>({speaker,text}));}
export function createActivityConversation(getNames){
 const section=document.createElement('details'),title=document.createElement('summary'),play=document.createElement('button'),output=document.createElement('p');
 title.textContent='傾兩句';play.type='button';play.textContent='開始／下一段對話';output.setAttribute('role','status');output.style.cssText='white-space:pre-line;text-align:left;line-height:1.7';
 const counts=new Map();play.onclick=()=>{const names=getNames();if(names.length<2)return;const party=names.includes('Karina')&&names.includes('Sunderland')?'family':names.includes('Sunderland')?'sunderland':'karina',index=counts.get(party)||0;counts.set(party,index+1);output.textContent=activityConversation(party,'wash',index).map(v=>`${v.speaker}：${v.text}`).join('\n\n');};
 section.append(title,play,output);return section;
}
