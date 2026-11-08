// Persistent authored encounters. Pure state operations, also used by save migration and tests.
export const SITE_STORIES = Object.freeze({
 market:{name:'超市的最後一格電',clue:'配電箱標示：後備電只能維持一組設備。冷櫃留住食物，貨閘後面是修理材料。',choices:[['cold','接通冷櫃，保存食物',{ration:4,herb:2},'Karina','今晚可以將一鍋熱湯分給鄰居。'],['gate','開啟貨閘，取回修理材料',{parts:4,wood:2},'Simon','呢啲零件可以令下一段路安全啲。']],mark:'超市補給燈'},
 school:{name:'未寄出的撤離信',clue:'黑板寫着「水向下流，人往高處」。地面信件已濕，高層書架的聯絡冊仍然乾爽。',choices:[['archive','依水痕找高層聯絡冊',{voucher:2,seeds:2},'Christina','孩子寫低嘅名字，終於可以帶返有人嘅地方。'],['ground','先找地下信箱',null,'Christina','水痕比信箱高，再對照黑板就會知道乾爽位置。']],mark:'校舍聯絡站'},
 lighthouse:{name:'潮汐與三束光',clue:'守燈日誌：雨天先修岸上燈號；晴天退潮時，才走礁石線。燈號三短閃代表安全。',choices:[['shore','修好岸上三短閃',{parts:1,voucher:3},'Simon','回程可以認住呢束光。'],['tide','晴天沿退潮礁石找電纜',{parts:4},'Karina','今次我哋有先睇天氣，唔使硬闖。']],mark:'海岸回程燈'},
 dam:{name:'給下游的一條水路',clue:'維修圖：先洩壓，再開田渠；回流管接往河灣。兩條支路要分開使用。',choices:[['release','先打開洩壓閥',null,'Simon','壓力降咗，依家可以揀水流去向。'],['farm','洩壓後引水到農田',{seeds:4,potato:3},'Karina','下游塊田會記得今日嘅水。'],['home','洩壓後接回河灣濾水管',{water:6,parts:2},'Simon','乾淨水可以沿新管路慢慢送返屋企。']],mark:'水壩分流記號'},
});
export const BUS_MODULES=Object.freeze({
 workshop:{name:'隨車工作台',cost:{parts:4,wood:2},effect:'搜索額外物資 +20%，每晨車況回復 8%。'},
 greenhouse:{name:'窗邊育苗架',cost:{parts:2,wood:4,seeds:2},effect:'每晨香草 +1、種子 +1，屋企留住下一季。'},
 radio:{name:'長程電台',cost:{parts:5,voucher:2},effect:'每天領乾糧 +1；可遠程完成社區工程的聯絡步驟。'},
 family:{name:'家庭回憶角',cost:{wood:3,herb:2},effect:'每晨默契 +1、交換券 +1，展示沿途故事紀念卡。'},
});
export const SITE_SUPPORT=Object.freeze({
 market:{who:'Simon',choice:['bridge','請 Simon 分接電源，分給冷櫃與貨閘',{ration:2,parts:2},'Simon','電分兩邊，每邊少啲，但食物同工具都可以帶返屋企。']},
 school:{who:'Christina',choice:['register','請 Christina 按班級名冊找教材',{voucher:3,seeds:2},'Christina','我認得老師留下嘅分類記號，呢箱書可以俾下一班孩子用。']},
 lighthouse:{who:'Karina',choice:['supplies','和 Karina 設立岸上補給記號',{ration:2,meds:1},'Karina','唔止幫自己返屋企，亦留個記號俾下一個經過嘅人。']},
 dam:{who:'Simon',choice:['balance','洩壓後請 Simon 校準兩路分流',{water:3,seeds:2},'Simon','流量分開調好，河灣同下游塊田都可以慢慢用水。']},
});
export const DREAM_MEANINGS=Object.freeze({market:['power','有限電力要先分配'],school:['high','沿水痕找高處'],lighthouse:['tide','先分辨天氣與潮線'],dam:['pressure','先洩壓，再分流水路']});
export function siteOptions(f,id){const s=SITE_STORIES[id],help=SITE_SUPPORT[id];return s?[...s.choices,...(help&&f.survival?.expedition?.companion===help.who?[help.choice]:[])]:[];}
export function siteConsequences(id,choice){return ({market:{cold:'每三日共享冷櫃送來乾糧 1。',gate:'每三日整理工具送來零件 1。',bridge:'每三日獲乾糧 1；冷櫃與工具都保留下來。'},school:{archive:'聯絡冊會保留在河灣閱讀角。',register:'教材會保留在河灣閱讀角。'},lighthouse:{shore:'往後出發起始聲響降低 3。',tide:'晴天找到的電纜供本次維修使用。',supplies:'每三日沿岸旅人回贈乾糧 1。'},dam:{home:'修好的管路每天額外送來清水 1。',farm:'每三日下游農田送來薯仔 1。',balance:'每天額外清水 1，每三日種子 1。'}})[id]?.[choice]||'';}
const CHAINS=[
 {name:'電台那邊的技工',site:'market',supply:{ration:2},reward:{parts:3},intro:'有人困在超市附近，電台仍有微弱回應。準備乾糧 2，再到超市查找。',ending:'技工阿榮已到河灣，修好的水泵旁多了一盞工作燈。',mark:'技工工作燈'},
 {name:'下一班學生',site:'school',supply:{wood:2},reward:{voucher:3,seeds:2},intro:'Christina 想替孩子找回課堂。準備木材 2，到舊小學尋回可用教材。',ending:'閱讀角掛起孩子的新畫，河灣有了下一班學生。',mark:'孩子閱讀角'},
 {name:'沿岸報平安',site:'lighthouse',supply:{parts:2},reward:{meds:2,herb:2},intro:'沿岸旅人需要回程燈。準備零件 2，再去燈塔確認線路。',ending:'漁民每晚報平安，河灣公告板多了沿岸航線。',mark:'沿岸報平安台'},
];
export function createLivingWorld(){return {sites:{},released:false,memories:[],modules:[],chains:CHAINS.map(()=>({stage:0,day:0})),dream:{site:'market',day:1,read:false,solved:false},lastHomeDay:0};}
export function normalizeLivingWorld(raw){
 const w=createLivingWorld();if(!raw||typeof raw!=='object')return w;
 for(const [id,s] of Object.entries(SITE_STORIES)){const choice=[...s.choices,SITE_SUPPORT[id].choice].find(c=>c[0]===raw.sites?.[id]);if(choice&&choice[2])w.sites[id]=choice[0];}
 w.released=raw.released===true;w.modules=[...new Set((Array.isArray(raw.modules)?raw.modules:[]).filter(k=>BUS_MODULES[k]))].slice(0,2);
 w.memories=(Array.isArray(raw.memories)?raw.memories:[]).filter(m=>m&&typeof m.text==='string'&&['Karina','Simon','Christina'].includes(m.who)).slice(-24).map(m=>({who:m.who,text:m.text.slice(0,240),day:Math.max(1,Math.floor(Number(m.day)||1))}));
 w.chains=CHAINS.map((_,i)=>({stage:Math.max(0,Math.min(4,Math.floor(Number(raw.chains?.[i]?.stage)||0))),day:Math.max(0,Math.floor(Number(raw.chains?.[i]?.day)||0))}));
 if(SITE_STORIES[raw.dream?.site])w.dream={site:raw.dream.site,day:Math.max(1,Math.floor(Number(raw.dream.day)||1)),read:raw.dream.read===true,solved:raw.dream.solved===true};
 w.lastHomeDay=Math.max(0,Math.floor(Number(raw.lastHomeDay)||0));return w;
}
export function world(f){return f.livingWorld||(f.livingWorld=createLivingWorld());}
const afford=(f,c)=>Object.entries(c).every(([k,n])=>(f.inventory[k]||0)>=n);
function pay(f,c){if(!afford(f,c))return false;for(const [k,n]of Object.entries(c))f.inventory[k]-=n;return true;}
function reward(f,r,field=false){const bag=field&&f.survival?.expedition?f.survival.expedition.bag:f.inventory;for(const[k,n]of Object.entries(r||{}))bag[k]=(bag[k]||0)+n;}
export function remember(f,who,text){const w=world(f);w.memories.push({who,text,day:f.day});w.memories=w.memories.slice(-24);}
export function familyMemory(f,who){const m=world(f).memories.filter(m=>!who||m.who===who).at(-1);return m?`${m.who}：「${m.text}」`:'一家人等你帶返今日見過嘅故事。';}
export function resolveSiteStory(f,id,choice){
 const w=world(f),s=SITE_STORIES[id],t=f.survival?.expedition,a=f.survival?.action;
 if(!s||!t||t.locationId!==id||a?.phase!=='field'||f.survival.failed)return {ok:false,text:'先平安抵達現場，再查看記錄板。'};
 if(w.sites[id])return {ok:false,text:'這段故事已留下記錄。'+familyMemory(f)};
 const c=siteOptions(f,id).find(c=>c[0]===choice);if(!c)return {ok:false,text:'請先查看現場線索，特別方案需要相應家人同行。'};
 if(id==='dam'&&choice==='release'){w.released=true;return {ok:true,pending:true,text:c[4]};}
 if(id==='dam'&&!w.released)return {ok:false,text:'壓力錶仍在紅區。維修圖寫明先洩壓，可以安全重試。'};
 if(id==='school'&&choice==='ground')return {ok:false,text:c[4]};
 if(id==='lighthouse'&&choice==='tide'&&f.weather==='rain')return {ok:false,text:'雨天潮線不安全。可修岸上燈號，或晴天再來。'};
 w.sites[id]=choice;reward(f,c[2],true);remember(f,c[3],c[4]);f.morale++;
 return {ok:true,text:c[4]+' 物資放入隨身背囊，安全回家才入庫。現場會保留「'+s.mark+'」。'+siteConsequences(id,choice)};
}
export function installModule(f,id){const w=world(f),m=BUS_MODULES[id];if(f.survival?.expedition)return {ok:false,text:'先返回河灣，再改裝巴士。'};if(!m||w.modules.includes(id))return {ok:false,text:'此配置已裝好或未能辨認。'};if(w.modules.length>=2)return {ok:false,text:'兩個位置已使用。先拆回一件，材料會全數退回。'};if(!pay(f,m.cost))return {ok:false,text:'材料未齊，未扣物資。'};w.modules.push(id);return {ok:true,text:m.name+'已投入使用。'+m.effect};}
export function removeModule(f,id){const w=world(f);if(f.survival?.expedition||!w.modules.includes(id))return {ok:false,text:'請在河灣處理已安裝配置。'};w.modules=w.modules.filter(k=>k!==id);reward(f,BUS_MODULES[id].cost);return {ok:true,text:BUS_MODULES[id].name+'已拆回，建造材料全數退回。'};}
export function dreamText(f){const w=world(f),d=w.dream;return ({market:'夢裏，一扇紅色貨閘旁有一格電。冷霧同工具聲，分別來自兩個方向。',school:'夢裏有水聲，黑板寫住「人往高處」，一本乾爽嘅簿仍然等人。',lighthouse:'夢裏有三次短閃。雨落喺岸邊，礁石只在晴光中露面。',dam:'夢裏壓力錶由紅轉綠，然後水才分往兩條路。'})[d.site]+'\n\n到現場讀記錄，再選擇夢境提醒了甚麼。判斷錯可以重新對照，不扣物資。'+(d.solved?'\n✓ 已對照現場，線索記在手帳。':'');}
export function interpretDream(f,id,meaning){const w=world(f),d=w.dream,t=f.survival?.expedition;if(!t||f.survival.action?.phase!=='field'||t.locationId!==id||f.survival.failed)return {ok:false,text:'先抵達現場，才可對照夢境。'};if(!d.read)return {ok:false,text:'先在生活手帳翻開昨夜夢境。'};if(d.solved)return {ok:false,text:'今日夢境已對照，不會重複派獎。'};if(id!==d.site||meaning!==DREAM_MEANINGS[d.site][0])return {ok:false,text:'這個解讀與夢境及現場記錄未吻合。可以保留判斷，稍後再試。'};d.solved=true;t.scouted=true;t.noise=Math.max(0,t.noise-12);reward(f,{voucher:1},true);remember(f,'Karina','個夢冇代我哋揀，只係提醒我哋先睇清楚。');return {ok:true,text:'線索吻合。已偵察，聲響 -12，背囊交換券 +1。'};}
export function chainStatus(f){const w=world(f);return CHAINS.map((c,i)=>({ ...c,index:i,...w.chains[i],step:['準備物資','到現場完成一次搜索','翌日回河灣聯絡與安置','翌日查看社區新面貌','已完成'][w.chains[i].stage]}));}
export function advanceChain(f,i){const w=world(f),c=CHAINS[i],p=w.chains[i];if(!c||!p||f.survival?.expedition)return {ok:false,text:'先返回河灣，再安排社區工作。'};
 if(p.stage===0){if(!pay(f,c.supply))return {ok:false,text:'準備物資未齊，未扣材料。'};p.stage=1;p.day=f.day;return {ok:true,text:c.intro+' 準備已收好，現在可以出發。'};}
 if(p.stage===1)return {ok:false,text:'到指定地點完成一次搜索，帶回消息。'};
 if(p.stage===2){if(f.day<=p.day)return {ok:false,text:'先休息一晚，讓對方沿安全路線抵達。'};if(!w.modules.includes('radio')&&!pay(f,{wood:1}))return {ok:false,text:'安置需要木材 1；裝有長程電台可協調鄰居代備。'};p.stage=3;p.day=f.day;remember(f,i===1?'Christina':i===0?'Simon':'Karina','今日有人沿我哋留下嘅記號，搵到河灣。');return {ok:true,text:'已安排安置，翌日可查看完成的社區工程。'};}
 if(p.stage===3){if(f.day<=p.day)return {ok:false,text:'工程需要一晚，明早再來。'};p.stage=4;reward(f,c.reward);f.stats.community++;remember(f,i===1?'Christina':i===0?'Simon':'Karina',c.ending);return {ok:true,text:c.ending};}
 return {ok:false,text:c.ending};
}
export function recordLivingSearch(f,id){for(const c of chainStatus(f))if(c.stage===1&&c.site===id){world(f).chains[c.index]={stage:2,day:f.day};remember(f,c.index===1?'Christina':'Simon','現場消息帶齊，返屋企安排下一步。');}}
export function nextLivingDay(f){const w=world(f);if(w.lastHomeDay===f.day)return '';w.lastHomeDay=f.day;const ids=Object.keys(SITE_STORIES),pending=ids.filter(id=>!w.sites[id]);w.dream={site:(pending.length?pending:ids)[(f.day-1)%(pending.length||ids.length)],day:f.day,read:false,solved:false};const lines=['昨夜夢境已記入生活手帳',...siteDayBenefits(f)];for(const id of w.modules){if(id==='greenhouse')reward(f,{herb:1,seeds:1});if(id==='radio')reward(f,{ration:1});if(id==='family'){f.morale++;reward(f,{voucher:1});}if(id==='workshop'&&f.survival?.vehicle)f.survival.vehicle.condition=Math.min(100,f.survival.vehicle.condition+8);lines.push(BUS_MODULES[id].name+'已提供今日支援');}return lines.join('。');}
export function livingSummary(f){const w=world(f);return `昨夜夢境\n${dreamText(f)}\n\n沿途故事 ${Object.keys(w.sites).length}/4\n${Object.entries(SITE_STORIES).map(([id,s])=>`${w.sites[id]?'✓':'◇'} ${s.name}`).join('\n')}\n\n巴士配置 ${w.modules.length}/2\n${w.modules.map(id=>BUS_MODULES[id].name).join('、')||'可在此手帳選擇改裝'}\n\n多日社區事件\n${chainStatus(f).map(c=>`${c.stage===4?'✓':'◇'} ${c.name}：${c.step}`).join('\n')}\n\n共同經歷\n${w.memories.slice(-5).map(m=>`第 ${m.day} 日 · ${m.who}：${m.text}`).join('\n')||'下一次出門，帶一個故事返屋企。'}`;}

function siteDayBenefits(f){
 const sites=world(f).sites,lines=[];
 if(['home','balance'].includes(sites.dam)){reward(f,{water:1});lines.push('水壩管路送來清水 1');}
 if(f.day%3===0){
  if(['cold','bridge'].includes(sites.market)){reward(f,{ration:1});lines.push('共享冷櫃送來乾糧 1');}
  if(sites.market==='gate'){reward(f,{parts:1});lines.push('超市工具點送來零件 1');}
  if(sites.lighthouse==='supplies'){reward(f,{ration:1});lines.push('沿岸旅人送來乾糧 1');}
  if(sites.dam==='farm'){reward(f,{potato:1});lines.push('下游農田送來薯仔 1');}
  if(sites.dam==='balance'){reward(f,{seeds:1});lines.push('分流農田送來種子 1');}
 }
 return lines;
}
