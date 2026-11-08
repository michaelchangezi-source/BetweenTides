// Playable relationship scenes share one saved cursor with chapter gates and memories.
const choice=(label,patch)=>({label,patch});
const scene=(id,title,text,next,extra={})=>({id,title,text,next,...extra});
const keepsakeLine=state=>state.sunderlandStory.keepsake==='notebook'
 ?'Sunderland 翻開 Michael 留俾佢嘅小簿。由藥箱清單到每日天氣，後面開始多咗一啲只想記低嘅小事。'
 :'Sunderland 將兩人一齊修好嘅手燈放上枱。燈罩仲有一道花痕，光已經唔再忽明忽暗。';
const vowLine=state=>state.sunderlandStory.vow==='road'
 ?'「將來留喺河灣又好，再上路又好，我都會同你商量，一齊揀下一段路。」'
 :'「以後每日收工，我都會返到你身邊。開心同難捱嘅日子，我都同你一齊過。」';

export const SUNDERLAND_STORY=Object.freeze([
 {id:'rescue',chapter:5,flag:'sunderlandRescued',title:'雨夜的新乘客',note:'第五章雨夜：Michael 救回成年倖存者 Sunderland；Karina 接應，Simon 照燈，Christina 照料傷勢。天光後，Sunderland 決定留在巴士養傷，同大家沿河上路。',scenes:[
  scene('signal','雨夜的一道求救訊號','山坡鄰居回過平安訊號，收音機卻未靜落嚟。雜音中，有另一把聲連續叫咗兩次。\n\n「我叫 Sunderland。維修棚下面……我隻腳郁唔到。仲有人聽到嗎？」\n\n佢係災難後一路獨自逃難嘅成年女子。今晚避雨時，山坡鬆落嘅泥石壓塌咗棚邊矮牆。Michael 放低茶杯，將收音機拉近：「聽到。你繼續同我講嘢，我哋嚟搵你。」','帶上急救包，同家人安排救援'),
  scene('search','Michael · 雨中的路','Simon 將燈轉向山坡，喺地圖圈出維修棚。Christina 清出車內長椅，Karina 同 Michael 帶住繩索同行，到安全路口接應。\n\nKarina 拉住佢件雨褸：「每到一個轉彎就報位置。我會一直喺度。」\nMichael 點頭，跟住 Sunderland 斷續嘅描述，繞過積水嘅斜路。\n\n手燈掃過牆腳時，一隻沾滿泥水嘅手抬起嚟。Sunderland 終於聽到有人唔經收音機叫佢個名。','行近 Sunderland，帶佢離開塌牆'),
  scene('shelter','Sunderland · 唔好放低我','Sunderland 嘅腳踝卡喺倒落嘅木架旁。Michael 穩住鬆動嘅木條，挪出足夠空間，先將佢扶到棚內乾地。佢試住企起身，痛得即刻縮返。\n\n「你行先啦，雨愈落愈大。」佢話完，手卻捉緊咗佢袖口。\nMichael 蹲低：「我哋一齊返去。你扶住我，唔使急。」\n\n路口亮起 Karina 嘅燈。兩人接力扶住 Sunderland，朝巴士窗內嗰片暖光行。','扶 Sunderland 上車，交俾家人照料',{rescued:true}),
  scene('warmth','Karina · 多一隻杯','Christina 替 Sunderland 收拾好傷口，讓佢墊高隻腳休息。Simon 掛起濕透嘅雨褸，Karina 將乾毛巾同暖水放到佢手邊。\n\nSunderland 望住四個陌生人，攬住杯好耐先開口：「我以為唔會再有人返轉頭。」\nMichael 坐到對面：「你個訊號，我哋收到喇。」\nKarina 又擺多一隻碗：「今晚先食少少。其他嘢等天光。」\n\nSunderland 一口一口飲完熱湯，手終於唔再震。','留低陪 Sunderland，等雨聲慢慢細落嚟'),
  scene('first-night','Michael · 留住一盞燈','半夜，車頂再傳來一下重重嘅雨聲。Sunderland 驚醒，第一時間望向車門。Michael 仲喺枱邊抹乾收音機。\n\n「我喺度。」佢將手燈留喺長椅旁，「想飲水就叫我。」\nSunderland 輕聲講起災難後轉過幾個避難點，每次都未住穩就又要走。Michael 冇催佢講落去，只將張薄毯拉到佢伸手攞到嘅地方。\n\n過咗好耐，佢先再次合埋眼。今次聽到嘅，係家人細聲收拾杯碟嘅聲音。','等到天光，聽 Sunderland 想點安排'),
  scene('stay','Sunderland · 可以同你哋走嗎？','天光後，Sunderland 想將僅餘嗰包乾糧交俾 Karina。Karina 叫佢留返：「你養好傷先，車上仲有位。」\n\nSunderland 轉向 Michael：「可唔可以畀我同行一段？等我行得返，我會幫手。」\nMichael：「可以。我哋沿河去搵一個能夠安定落嚟嘅地方。」\n\nChristina 喺家庭手記加上佢個名，Simon 收起車外嘅燈。Sunderland 將空杯放返枱上，第一次問起下一站，而唔係幾時要離開。','安頓 Sunderland，返去同家人飲茶'),
 ]},
 {id:'recovery',chapter:6,flag:'sunderlandRecovered',title:'沿河同行的日子',note:'第六章沿河：養傷與同行的日子裏，Sunderland 整理物資、照顧家人，也學會向 Michael 講出心事。兩人互相照顧，感情由感激慢慢變成牽掛。',scenes:[
  scene('morning','Sunderland · 養傷的早晨','沿河停留嘅幾日，巴士冇再趕路。Sunderland 開始可以扶住椅背慢慢企起身，Michael 每朝陪佢落車坐一陣。\n\n佢嫌自己拖慢行程。Michael 指住攤開嘅路況紀錄：「我哋本來就要等水位落。你坐喺度，仲可以幫我睇清楚啲細字。」\n\nSunderland 接過地圖，認真圈起東岸幾個標記。呢個早晨，佢終於有一件唔係等人照顧嘅事可以做。','同 Sunderland 整理沿河路況'),
  scene('work','Karina · 一齊做完的小事','腳傷逐漸好轉，Sunderland 主動接手藥箱清單，同 Karina 整理播種日曆。Michael 收工返車，總會見到枱邊留住一杯未凍嘅水。\n\n有一晚佢將兩包種子抄亂，Karina 冇責怪，坐低同佢逐包對返。兩個人一直傾到 Simon 催佢哋食飯。\n\nSunderland 笑住同 Michael 講：「原來 Karina 都會唔記得自己將鉛筆放咗喺邊。」\nMichael 望向夾住鉛筆嘅種子簿：「通常最後都係我搵返。」','收好清單，同大家食完晚飯'),
  scene('rain-echo','Michael · 雨聲再次響起','另一場小雨落到車窗。Sunderland 一下收緊肩膊，Michael 見到，停低手上嘅工具。\n\n佢問要唔要拉開窗簾，畀佢見到外面平坦嘅河岸。Sunderland 點頭，慢慢將嗰晚塌牆嘅聲講出嚟。\n\n「我以前唔係咁易驚。」\n「你唔使喺我面前扮冇事。」Michael 答。\n\nSunderland 靠住椅背，等自己呼吸平穩，先同佢講起災難前鍾意睇嘅書。兩人傾到雨停，都未察覺茶已經凍咗。','陪佢傾下災難以前的生活'),
  scene('care','Sunderland · 今次輪到我','Michael 修車時擦傷手背，返嚟先發現 Sunderland 已將清潔用品同紗布放好。佢要自己處理，Sunderland 將凳拉近。\n\n「你嗰晚都叫我唔使急。依家坐低先。」\n佢替 Michael 整好紗布，又將要搬嘅箱分成兩份，叫佢留一份畀自己。\n\nMichael 笑：「我係咪愈嚟愈唔聽話？」\n「係。所以要有人記得你都會攰。」\n\n佢講得自然，講完先低低頭。Michael 冇移開放喺枱邊嘅手。','留返一件可以一齊記住的東西'),
  scene('keepsake','Michael · 留給明天的小東西','收拾工具時，兩人搵到嗰晚用過嘅手燈，同一本仲有好多空白頁嘅小簿。Sunderland 話想留低一樣，記住自己喺呢架車重新開始嘅日子。\n\nMichael 將兩樣嘢放上枱：「你想先同我整好邊樣？」','', {choices:[choice('一齊修好雨夜用過的手燈',{keepsake:'lantern'}),choice('將小簿留畀 Sunderland 寫每日生活',{keepsake:'notebook'})]}),
  scene('walk','Sunderland · 想再行遠少少',state=>keepsakeLine(state)+'\n\n到佢可以自己行穩嗰日，兩人沿河走到第一棵柳樹。返程時，Sunderland 主動握住 Michael 嘅手。\n\n「最初我只係想多謝你救我。依家每日最想知嘅，係你幾時收工、今晚想食乜。Michael，我想同你再行遠少少。」\n\nMichael 握返實佢：「我都想你繼續喺度。等去到河灣，我哋一齊睇田。」\n\n巴士門口，Karina 叫佢哋趁湯仲熱返去。兩人慢慢行，直到窗內嘅燈照到腳邊。','陪 Sunderland 返巴士，繼續沿河上路'),
 ]},
 {id:'promise',chapter:7,flag:'sunderlandPromised',title:'說清楚的未來',note:'第七章約定：Sunderland 向 Michael 表白，希望以身相許、嫁作二房。Michael 回應心意；Karina 講出自己的感受後接受，三人約定坦白相待，在河灣安頓後成婚，Karina 仍為正室。',scenes:[
  scene('seeds','Sunderland · 不想再只講下一站',state=>(state.campaignChoices?.seeds==='share'?'分好留俾鄰居嘅種子後，':'將一半原種收好，留低育苗嗰份之後，')+'Sunderland 請 Michael 陪佢坐一陣。\n\n'+keepsakeLine(state)+'\n\n「以前問下一站，係想知邊度可以躲過一晚。依家我開始諗，如果明年仲喺同一張枱食飯，會係點。」\n\n佢望向 Michael，冇再避開眼神：「我有句說話，唔想一直收埋。」','留低，聽 Sunderland 講心意'),
  scene('confession','Sunderland · 我想嫁畀你','「災難嗰晚，你救返我。我一直都記得。但令我想留下嘅，仲有你每日肯聽我講嘢、攰咗都會記住屋企人嘅樣。」\n\nSunderland 握住 Michael 嘅手。\n\n「我愛上咗你。我想以身相許，嫁畀你，做你嘅第二位太太。以後換我陪你捱、陪你笑，同你一齊照顧呢個家。」\n\n佢停一停，再講：「呢個係我養好傷、諗清楚之後嘅決定。我想過嘅生活，入面有你。」','Michael 回應 Sunderland 的心意'),
  scene('answer','Michael · 我都想有你','Michael 望住佢：「我都愛你。見到你今日行得咁穩，仲會同我爭住搬嘢，我先知道自己已經習慣咗等你返嚟。」\n\n佢將手覆喺 Sunderland 手背上。\n\n「我願意同你成家。Karina 同我一路捱到今日，佢嘅感受，我都要親口聽。我想同你一齊同佢講清楚。」\n\nSunderland 點頭：「我都想親口話畀佢知。我珍惜你，亦珍惜佢俾我嘅位置。」','同 Sunderland 一齊向 Karina 坦白'),
  scene('karina','Karina · 我都想把說話講完','Karina 聽完，先將種子簿合埋。\n\n「我見到你哋愈嚟愈親近。心入面有時會酸，亦驚自己唔出聲，你就當我樣樣都受得。」佢望住 Michael，「我仍然想有我哋兩個人嘅時間，想你有事先同我講。」\n\nMichael 坐到佢身邊：「係我應該早啲講。你講，我聽。」\n\n三個人冇急住定婚期。嗰晚佢哋先講清楚各自驚乜，講到燈暗，約好第二日再坐低傾。','畀大家一晚時間，第二日再傾'),
  scene('women','Karina 與 Sunderland · 同一張飯桌','第二朝，Sunderland 幫 Karina 分裝種子，將自己留住嘅疑問講出嚟：「如果我留下，你會唔會覺得屋企連坐嘅位都窄咗？」\n\nKarina 靜咗一陣：「我想要嘅係講得出心事，唔使爭先有人聽。你唔開心，都唔好扮冇嘢。」\n\nSunderland：「我會講。我想同你一齊過日子，唔係只等 Michael 返嚟。」\n\nKarina 將另一半種子推到佢面前：「咁呢邊交俾你。今晚煮湯，我教你落幾多香草。」','三個人再次坐低，商量往後生活'),
  scene('agreement','Karina · 我願意一齊行落去','晚飯後，Karina 主動將兩張凳拉近。\n\n「我願意接受 Sunderland 嫁入呢個家。我仍然係正室，Sunderland 係 Michael 嘅二房太太。屋企嘅事，我哋一齊商量。」\n\nMichael 答應會留時間陪兩人，照顧同家務亦由大家分擔。Sunderland 講起想幫 Christina 整理課室，再同 Karina 照料苗圃。\n\n「有唔舒服就講，唔使忍到隔咗好幾晚。」Karina 話。\nSunderland 伸出手，Karina 握住，Michael 將兩人嘅手一齊握實。','同兩人定下河灣成婚的約定'),
  scene('promise','Michael · 帶住約定上路','Simon 問聽朝幾點出發，三個人互望一眼，先同佢同 Christina 講成婚嘅打算。\n\nChristina 笑住將家庭日記翻到一張新頁：「去到河灣，先安頓好，再慢慢辦。」\nSimon 話可以重新整理夫妻房，燈同架都由佢處理。\n\nSunderland 側過頭問 Michael：「到時，你想同我講邊句誓言？」','',{choices:[choice('約定每日都會返到彼此身邊',{vow:'home'}),choice('約定留低或上路，都一齊商量',{vow:'road'})]}),
 ]},
 {id:'wedding',chapter:8,flag:'sunderlandJoined',title:'河灣的一場婚禮',note:'第八章河灣婚禮：Sunderland 同 Michael 結為夫妻，成為二房太太，Karina 仍為正室。家人一起見證，五個人的名字寫進家庭日記；婚後第一朝，一家人繼續種田、煮茶，開始河灣的新生活。',scenes:[
  scene('settling','河灣 · 等第一批種子發芽','家庭合照放到窗邊之後，日子慢慢有咗規律。Simon 幫鄰居接電，Christina 每朝去課室，Michael 同兩位伴侶照顧新開嘅田。\n\n過咗一段時間，育苗盒終於冒出第一點綠。Sunderland 蹲低睇咗好耐，返去問 Michael：「我哋約定嗰件事，係咪可以開始準備喇？」\n\nKarina 將收好嘅花布攤上枱：「我已經諗住用呢幅做枱布。你哋想擺喺車門旁，定係樹蔭下面？」','一齊喺巴士旁準備婚禮'),
  scene('preparations','一家人 · 婚禮前一日',state=>'Simon 整理好夫妻房同儲物位置，將小燈掛到巴士旁。Christina 預備見證用嘅日記，鄰居送來鮮花同新鮮蔬菜。\n\nKarina 陪 Sunderland 將衣服整理好，再幫佢將頭髮撥到耳後：「聽日唔使一路諗住招呼人，坐定食返餐飯先。」\n\n'+keepsakeLine(state)+'\n\nSunderland 對住 Michael 笑：「嗰晚你叫我上車。我估唔到，會一路行到今日。」','等到翌日，牽 Sunderland 去家人面前'),
  scene('vows','Michael 與 Sunderland · 成婚',state=>'河灣嘅風吹過枱上鮮花。Simon 將燈亮起，Christina 翻開日記，Karina 企喺兩人身旁。\n\nSunderland：「Michael，我願意嫁畀你，成為你嘅第二位太太。由雨夜到今日，我愛上嘅係同你生活嘅每一日。以後我會同你、Karina 一齊守住呢個家。」\n\nMichael：「我願意娶你。」\n'+vowLine(state)+'\n\n兩人交換準備好嘅戒指。Sunderland 笑住流咗眼淚，Michael 替佢抹去，低頭輕吻佢額頭。','同 Karina、爸爸媽媽一齊見證婚姻'),
  scene('witness','Karina · 歡迎你正式成為家人','Karina 行近，將花放入 Sunderland 手中，再擁抱佢。\n\n「由今日起，你係 Michael 嘅二房太太。我仍然係正室，我哋都係呢個家嘅女主人。歡迎你，Sunderland。」\n\nSunderland 紅住眼答：「多謝你。我會記得我哋嗰晚講過嘅說話。」\n\nChristina 叫三人一齊企近啲。Simon 舉起相機，提醒大家先望鏡頭，唔好又望晒枱上啲菜。五個人笑成一團，鄰居替佢哋按低快門。','將成婚日期同名字寫入家庭日記'),
  scene('journal','Christina · 一頁有五個名字','Christina 將日記推到新人面前。Michael 同 Sunderland 寫低名字，Karina、Simon 同 Christina 喺旁邊簽作見證。\n\nSunderland 喺下方加咗一句：「嗰晚我以為自己失去咗所有去處。今日，我有一個會等我返嚟嘅家。」\n\n婚宴食到燈亮。Karina 同 Sunderland 將最後一碗湯分住飲，Michael 收好碗碟，聽住佢哋商量聽日要留幾多香草。\n\n日記合埋時，窗邊同時放住到埗合照，同今日新影嘅婚禮照片。','陪家人收好婚宴，迎接婚後第一朝'),
  scene('morning','Sunderland · 早晨，老公',state=>'第二朝，Sunderland 先醒。佢將暖水放到 Michael 手邊，叫咗一聲：「早晨，老公。」叫完自己先笑。\n\nKarina 拉開窗簾：「兩位，苗圃唔會因為尋日結婚就自己淋水。」\nMichael 應聲起身，Sunderland 拎起水壺。出門前，佢回頭望一眼'+(state.sunderlandStory.keepsake==='notebook'?'枱上嗰本已經寫咗好多頁嘅小簿':'窗邊嗰盞修好嘅手燈')+'。\n\n屋外，Simon 開始煮茶，Christina 叫大家記得返嚟食早餐。災難之後嘅路仲未行完，但一家五口已經知道，今日會一齊返到邊度。','記下新一頁，開始一家五口的生活'),
 ]},
]);

export function normalizeSunderlandStory(raw,state={}){
 const source=raw?.version===1?raw:{};
 const progress={version:1,keepsake:['lantern','notebook'].includes(source.keepsake)?source.keepsake:null,vow:['home','road'].includes(source.vow)?source.vow:null};
 for(const act of SUNDERLAND_STORY){
  const cursor=source[act.id],completed=state[act.flag]===true;
  progress[act.id]=act.scenes.some(s=>s.id===cursor)?cursor:completed?'done':act.scenes[0].id;
 }
 return progress;
}
export function resetSunderlandStoryForChapter(state,chapter){
 const progress=normalizeSunderlandStory(state.sunderlandStory,state);
 for(const act of SUNDERLAND_STORY)if(act.chapter>=chapter)progress[act.id]=act.scenes[0].id;
 if(chapter<=6)progress.keepsake=null;
 if(chapter<=7)progress.vow=null;
 return progress;
}
export function sunderlandStoryComplete(state,id){return normalizeSunderlandStory(state.sunderlandStory,state)[id]==='done';}
export function sunderlandAvailable(state){return state.freeLife?.active===true||(state.chapter>=5&&state.sunderlandRescued===true);}
export const SUNDERLAND_HISTORY='Sunderland 係災難後喺雨夜獲 Michael 救回嘅成年倖存者。喺巴士養傷、沿河同行嘅日子，兩人由互相照顧慢慢相愛。\n\n佢親口向 Michael 表白，希望以身相許。三人同 Karina 坦白傾清楚後，喺河灣安頓、舉行婚禮。Sunderland 成為 Michael 嘅二房太太，Karina 仍為正室。\n\nSunderland：「以前等天光，係想知道自己仲可以去邊。依家等你返嚟，係想同你講今日發生咗乜。」';
export function sunderlandDialogue(state){
 if(state.freeLife?.active||state.sunderlandJoined&&state.chapter>=8)return SUNDERLAND_HISTORY;
 if(state.sunderlandPromised)return 'Sunderland：「想嫁畀你嘅說話，我同你、Karina 都講清楚喇。河灣成婚嘅約定，我記住。等安頓好，我哋一齊將個日子寫入家庭日記。」';
 if(state.sunderlandRecovered)return 'Sunderland：「傷口好返之後，我先發現自己最期待嘅，係每日同你一齊收好工具、等大家返嚟食飯。我想繼續陪你行落去。有句心事，我想搵個時間親口講。」';
 return 'Sunderland 暫時喺巴士養傷，手邊放住家人留低嘅暖水。\n\n「嗰晚見到你返轉頭，我先敢相信自己仲有明天。多謝你同 Karina 接住我，等腳傷好返，我都想幫大家。」';
}

function playAct(state,act,api,{replay=false}={}){
 const progress=state.sunderlandStory;
 function show(){
  const index=act.scenes.findIndex(s=>s.id===progress[act.id]);
  if(index<0){api.onDone?.();return;}
  const entry=act.scenes[index];
  const advance=patch=>{
   // A repeated click on an old dialog must not advance a second scene.
   if(progress[act.id]!==entry.id)return;
   if(patch)Object.assign(progress,patch);
   if(entry.rescued)state.sunderlandRescued=true;
   progress[act.id]=act.scenes[index+1]?.id||'done';
   if(progress[act.id]==='done'){state[act.flag]=true;api.note?.(act.note);}
   api.save?.();
   if(progress[act.id]==='done')api.onDone?.();else show();
  };
  const actions=(entry.choices||[choice(entry.next)]).map(c=>[c.label,()=>advance(c.patch)]);
  actions.push([replay?'返回回憶目錄':'先休息，稍後繼續',()=>{api.save?.();api.onPause?.();}]);
  api.dialog(entry.title,typeof entry.text==='function'?entry.text(state):entry.text,actions,
   `${replay?'回憶':state.chapter>act.chapter?'沿途補記':'CHAPTER 0'+act.chapter} / ${act.title} · ${index+1}/${act.scenes.length}`);
 }
 show();
}
function playThrough(state,id,api){
 state.sunderlandStory=normalizeSunderlandStory(state.sunderlandStory,state);
 const target=SUNDERLAND_STORY.findIndex(a=>a.id===id);
 const pending=SUNDERLAND_STORY.slice(0,target+1).find(a=>state.sunderlandStory[a.id]!=='done');
 if(!pending){api.onDone?.();return;}
 playAct(state,pending,{...api,onDone:()=>playThrough(state,id,api)});
}
export const openSunderlandRescue=(state,api)=>playThrough(state,'rescue',api);
export const openSunderlandRecovery=(state,api)=>playThrough(state,'recovery',api);
export const openSunderlandPromise=(state,api)=>playThrough(state,'promise',api);
export const openSunderlandWelcome=(state,api)=>playThrough(state,'wedding',api);

export function openSunderlandMemories(state,{dialog,onClose=()=>{}}){
 const available=SUNDERLAND_STORY.filter(act=>state.freeLife?.active||sunderlandStoryComplete(state,act.id));
 const menu=()=>dialog('Sunderland · 沿途故事','由雨夜嗰盞燈，到河灣窗邊嘅婚禮照片。想一齊翻返邊一頁？',[
  ...available.map(act=>[act.title,()=>{
   // Recollections cannot mutate live flags, choices, journal, day or ending.
   const memory={...state,sunderlandStory:normalizeSunderlandStory(state.sunderlandStory,state)};
   memory.sunderlandStory[act.id]=act.scenes[0].id;
   playAct(memory,act,{dialog,onDone:menu,onPause:menu},{replay:true});
  }]),['合上回憶，繼續今日生活',onClose],
 ],'家庭日記 / 沿途故事');
 menu();
}
