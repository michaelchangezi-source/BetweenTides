// Half extents, shared by visible fortifications and the walking collision map.
const wall=(name,x,z,w,d)=>({name,x,z,w,d,kind:'wall'});
const gate=(name,x,z,w,d)=>({name,x,z,w,d,kind:'gate'});
export function riverbendDefenseLayout(campaign=false){
 const west=campaign?-12.8:-17.65,east=campaign?12.8:13.1,south=campaign?-11.8:-13.45,north=campaign?17.8:21.3;
 const midX=(west+east)/2,midZ=(south+north)/2,halfX=(east-west)/2,halfZ=(north-south)/2;
 const segments=[wall('河灣西圍牆',west,midZ,.18,halfZ+.18),wall('河灣北圍牆左',(west+.4)/2,north,(.4-west)/2,.18),gate('河林巡查小閘',2,north,1.6,.18),wall('河灣北圍牆右',(3.6+east)/2,north,(east-3.6)/2,.18),wall('河灣南圍牆左',(west-3)/2,south,(-3-west)/2,.18),gate('河灣車輛主閘',0,south,3,.22),wall('河灣南圍牆右',(3+east)/2,south,(east-3)/2,.18)];
 if(campaign)segments.push(wall('河灣河岸圍欄',east,midZ,.18,halfZ+.18));
 else segments.push(wall('河岸圍欄南',east,(south+12.7)/2,.14,(12.7-south)/2),wall('河岸圍欄北',east,(15.3+north)/2,.14,(north-15.3)/2),wall('釣魚棧橋南護欄',15.55,12.7,2.45,.1),wall('釣魚棧橋北護欄',15.55,15.3,2.45,.1),gate('釣魚棧橋端欄',18,14,.1,1.3));
 const towers=campaign?[{x:-11.5,z:16.2},{x:11.4,z:16.2}]:[{x:-15.7,z:-11.35},{x:-15.7,z:19.3},{x:11.2,z:19.3}];
 return {segments,towers,targets:{defenses:{x:campaign?2:-4.5,z:campaign?-9.2:-11.7,range:1.7}},bounds:{west,east,south,north},center:{x:midX,z:midZ},half:{x:halfX,z:halfZ}};
}
export const RIVERBEND_DEFENSE_TEXT='河灣係有圍牆嘅倖存者聚落。舊鐵板同木樁接成外牆，車輛主閘、河林小閘同河岸圍欄連住守望台；釣魚棧橋亦封好兩側同末端。\n\n白天兩組鄰居輪值巡查，入夜收起外圍工作、鎖閘同點亮守望燈。有人外出，就先喺行旅地圖登記路線，守門人確認道路後放行；返回時再關好主閘。\n\n外面仍有喪屍。圍牆、警鈴同輪值畀一家人一個可以休息、種田同上課嘅地方，出門搜索仍然要保持警覺。';
