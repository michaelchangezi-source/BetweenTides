// Persistent post-campaign progression. All rewards are finite and every step points to a playable 3D site.
export const REGIONAL_QUESTS=Object.freeze({
 ring:{name:'城郊互助線',summary:'替河灣整理一條安全補給線。',sites:[['suburb','近郊住宅區：找街坊留下的物資記號'],['market','超級市場：核對仍可分享的存貨'],['school','廢棄小學：取回社區聯絡冊']],recipe:'fieldpack'},
 coast:{name:'海岸守燈線',summary:'讓海岸的燈與回程記號再次連起來。',sites:[['fishpier','漁村碼頭：找漁民留下的潮汐記錄'],['lighthouse','燈塔：校對沿岸回程燈號'],['container','貨櫃碼頭：取回防水電纜']],recipe:'quietwrap'},
 hills:{name:'山路修復線',summary:'修好山路工具與安全標記。',sites:[['villa','山腰村屋：確認可避雨的落腳點'],['townmart','小鎮市集：找仍能使用的手工具'],['mine','廢棄礦場：取回耐用工具箱']],recipe:'fieldkit'},
 north:{name:'河谷明日線',summary:'把種子、水力與農社通訊接起來。',sites:[['valleyfarm','河谷農社：接下鄰居的種子請託'],['granary','舊糧倉：核對可留種的存糧'],['dam','水壩機房：取回巴士兼容接頭']],recipe:'routebattery'},
});

export const FIELD_GEAR=Object.freeze({
 fieldpack:{name:'加固背囊',cost:{parts:3,wood:2},effect:'每次搜索多帶回約 25% 物資。'},
 quietwrap:{name:'靜音綁帶',cost:{herb:2,wood:2},effect:'每次搜索少 4 點聲響。'},
 fieldkit:{name:'山路工具包',cost:{parts:3,voucher:1},effect:'偵察只需 5 分鐘。'},
 routebattery:{name:'路線後備電池',cost:{parts:4,voucher:2},effect:'每日安全探索時間增加 60 分鐘。'},
});

export const BUS_PROJECTS=Object.freeze([
 {name:'整理下層儲物架',cost:{parts:4,wood:4},effect:'搜索物資再增加約 15%。'},
 {name:'接通車頂後備電池',cost:{parts:6,fuel:2,voucher:2},effect:'每日安全探索時間再增加 60 分鐘。'},
 {name:'架設河灣社區電台',cost:{parts:7,wood:3,voucher:4},effect:'四區消息可以送回河灣，完成最後的家重建。'},
]);

const ids=Object.keys(REGIONAL_QUESTS),recipes=Object.keys(FIELD_GEAR);
const int=(value,max=9999)=>Number.isFinite(value)?Math.max(0,Math.min(max,Math.floor(value))):0;
const safeCost=(inventory,cost)=>Object.entries(cost).every(([key,n])=>(inventory[key]||0)>=n);
const pay=(inventory,cost)=>{if(!safeCost(inventory,cost))return false;for(const [key,n] of Object.entries(cost))inventory[key]-=n;return true;};

export function createProgression(){return {quests:Object.fromEntries(ids.map(id=>[id,0])),unlockedRecipes:[],crafted:Object.fromEntries(recipes.map(id=>[id,false])),busStage:0,legacySeen:false,legacyChoice:null,legacyDay:0};}

export function normalizeProgression(raw){const p=createProgression();if(!raw||typeof raw!=='object')return p;for(const id of ids)p.quests[id]=int(raw.quests?.[id],REGIONAL_QUESTS[id].sites.length);p.unlockedRecipes=Array.isArray(raw.unlockedRecipes)?[...new Set(raw.unlockedRecipes.filter(id=>recipes.includes(id)))]:[];for(const id of recipes)p.crafted[id]=raw.crafted?.[id]===true;p.busStage=int(raw.busStage,BUS_PROJECTS.length);p.legacySeen=raw.legacySeen===true;p.legacyChoice=['stay','share','road'].includes(raw.legacyChoice)?raw.legacyChoice:null;p.legacyDay=int(raw.legacyDay,99999);for(const [id,q] of Object.entries(REGIONAL_QUESTS))if(p.quests[id]>=q.sites.length&&!p.unlockedRecipes.includes(q.recipe))p.unlockedRecipes.push(q.recipe);return p;}

export function recordRegionalSearch(f,locationId){const p=f.progression=normalizeProgression(f.progression);for(const [id,q] of Object.entries(REGIONAL_QUESTS)){const step=p.quests[id],expected=q.sites[step];if(!expected||expected[0]!==locationId)continue;p.quests[id]++;const completed=p.quests[id]>=q.sites.length;if(completed&&!p.unlockedRecipes.includes(q.recipe))p.unlockedRecipes.push(q.recipe);return {advanced:true,completed,quest:q.name,step:p.quests[id],total:q.sites.length,recipe:completed?FIELD_GEAR[q.recipe].name:null,text:completed?`${q.name}完成。工作間解鎖「${FIELD_GEAR[q.recipe].name}」。`:`${q.name} ${p.quests[id]}/${q.sites.length}。下一站：${q.sites[p.quests[id]][1]}。`};}return {advanced:false,text:''};}

export function craftFieldGear(f,id){const p=f.progression=normalizeProgression(f.progression),r=FIELD_GEAR[id];if(!r||!p.unlockedRecipes.includes(id))return {ok:false,text:'這張裝備圖紙尚未解鎖。'};if(p.crafted[id])return {ok:false,text:r.name+'已經完成並裝入背囊。'};if(!pay(f.inventory,r.cost))return {ok:false,text:'材料未齊，今次未扣除。'};p.crafted[id]=true;return {ok:true,text:r.name+'完成。'+r.effect};}

export function buildBusProject(f){const p=f.progression=normalizeProgression(f.progression),project=BUS_PROJECTS[p.busStage];if(!project)return {ok:false,text:'三項巴士重建工程已完成。'};if(!pay(f.inventory,project.cost))return {ok:false,text:'工程材料未齊，今次未扣除。'};p.busStage++;return {ok:true,text:project.name+'完成。'+project.effect};}

export function equipmentEffects(f){const p=f.progression=normalizeProgression(f.progression);return {lootMultiplier:1+(f.livingWorld?.modules?.includes('workshop')?.2:0)+(p.crafted.fieldpack?.25:0)+(p.busStage>=1?.15:0),noiseReduction:p.crafted.quietwrap?4:0,scoutMinutes:p.crafted.fieldkit?5:15,dayLimit:(f.freedom?.unlimitedDay?99999:600)+(p.crafted.routebattery?60:0)+(p.busStage>=2?60:0)};}

export function completionStatus(f){const p=f.progression=normalizeProgression(f.progression),quests=ids.filter(id=>p.quests[id]>=REGIONAL_QUESTS[id].sites.length).length,family=(f.stats?.dinners||0)+(f.stats?.community||0)+Math.floor((f.stats?.requests||0)/2);return {quests,totalQuests:ids.length,bus:p.busStage,totalBus:BUS_PROJECTS.length,family,totalFamily:6,ready:quests===ids.length&&p.busStage===BUS_PROJECTS.length&&family>=6,seen:p.legacySeen};}

export function nextLifeSteps(f){if(f.freedom?.mode==='sandbox')return [({none:'今日自己安排。生活手帳可選生活重心、規則及家園佈置。',garden:'照看菜田、釣魚或交換食材；上層休息會迎接新一天。',explore:'打開地區地圖，自己揀下一段路。路線限制可在自由規則調整。',family:'探望家人，或在生活手帳佈置自己的河灣。',stories:'共同手帳有昨夜夢境。到超市、校舍、燈塔或水壩查看記錄板。'})[f.freedom.focus||'none']];const p=f.progression=normalizeProgression(f.progression);for(const [id,q] of Object.entries(REGIONAL_QUESTS)){const step=p.quests[id];if(step<q.sites.length)return [`主線：${q.name} ${step}/${q.sites.length}，去「${q.sites[step][1]}」並完成一次搜索。`];}for(const id of p.unlockedRecipes)if(!p.crafted[id])return [`裝備：去共享工作間製作「${FIELD_GEAR[id].name}」，${FIELD_GEAR[id].effect}`];if(p.busStage<BUS_PROJECTS.length)return [`巴士：去共享工作間進行「${BUS_PROJECTS[p.busStage].name}」。`];const c=completionStatus(f);if(!c.ready)return [`家人：完成晚餐、社區小事或家人委託，家庭進度 ${Math.min(c.family,c.totalFamily)}/${c.totalFamily}。`];if(!c.seen)return ['里程碑已準備好：在生活手帳選擇「一家人寫下新一頁」。'];return ['河灣已成為大家的家。你仍可種田、陪家人、完成收藏與探索 40 處地點。'];}

const COMMUNITY_EVENTS=Object.freeze([
 {name:'修好鄰居的雨水桶',cost:{wood:2},reward:{water:4},line:'Christina 畫好簡單步驟，大家一齊把漏水位置補好。'},
 {name:'替共同廚房補一餐',cost:{potato:2},reward:{voucher:2},line:'Karina 帶住熱湯過去，返嚟時多咗兩張交換券。'},
 {name:'校正農社的小電箱',cost:{parts:2},reward:{fuel:2},line:'Simon 教大家逐條線核對，舊發電機終於穩定。'},
 {name:'整理孩子的閱讀角',cost:{wood:1,herb:1},reward:{seeds:3},line:'一家人把乾花夾進書頁，孩子送回三包種子。'},
]);
export function communityEvent(f){return COMMUNITY_EVENTS[(Math.max(1,f.day)-1)%COMMUNITY_EVENTS.length];}
export function resolveCommunityEvent(f){if(f.daily.community)return {ok:false,text:'今日的社區小事已經完成。'};const event=communityEvent(f);if(!pay(f.inventory,event.cost))return {ok:false,text:'材料未齊，今次未扣除。'};for(const [key,n] of Object.entries(event.reward))f.inventory[key]=(f.inventory[key]||0)+n;f.daily.community=true;f.stats.community=(f.stats.community||0)+1;f.morale=(f.morale||0)+1;return {ok:true,text:event.line};}

export function recordLegacy(f,choice){const c=completionStatus(f),p=f.progression;if(!c.ready||p.legacySeen)return false;p.legacySeen=true;p.legacyChoice=['stay','share','road'].includes(choice)?choice:'stay';p.legacyDay=f.day;return true;}
