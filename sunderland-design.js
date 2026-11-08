// Body-design choices use the same anatomical source space as the activity body.
export const SUNDERLAND_DESIGN_KEY='last-home-sunderland-master-v2';
const chestBase=[
 ['original','01 現有柔圓',0,0,0,0,0],['teardrop','02 自然水滴',-.03,.08,.01,-.12,-.07],
 ['low','03 低重心圓弧',.03,.06,0,-.18,-.08],['lift','04 高重心圓弧',-.02,-.03,.02,.16,.08],
 ['wide','05 寬圓',.15,-.05,-.03,0,0],['narrow','06 窄圓',-.13,.06,.06,0,0],
 ['upper','07 上弧飽滿',.02,.03,.02,.06,.16],['lower','08 下弧飽滿',.04,.07,.02,-.06,-.16],
 ['oval','09 柔和橢圓',-.06,.15,-.01,-.02,0],['compact','10 緊湊圓弧',-.10,-.10,.10,.05,0],
 ['broad','11 廣底自然',.12,.09,-.06,-.04,0],['shallow','12 貼身淺圓',.07,.04,-.15,0,0],
 ['projected','13 前弧立體',-.03,-.02,.15,.01,0],['outer','14 外側舒展',.08,0,-.02,0,0,.07],
 ['balanced','15 平衡運動',.02,-.08,-.05,.08,.04]
];
const hipBase=[
 ['original','01 現有自然',0,0,0,0],['round','02 均衡圓潤',.07,.03,.08,0],
 ['lift','03 上提圓弧',.02,-.03,.05,.13],['low','04 低重心水滴',.04,.10,.04,-.12],
 ['wide','05 橫向飽滿',.16,-.04,-.03,0],['narrow','06 收窄立體',-.10,.04,.12,0],
 ['upper','07 上弧飽滿',.04,.04,.06,.08,.12],['lower','08 下弧飽滿',.06,.06,.05,-.06,-.12],
 ['oval','09 縱向橢圓',-.04,.14,.02,0],['compact','10 緊湊圓弧',-.08,-.09,.10,.06],
 ['soft','11 柔和寬弧',.10,.09,-.02,-.03],['shallow','12 平順淺弧',.05,.06,-.14,0],
 ['projected','13 後弧立體',-.02,-.03,.18,0],['athletic','14 提臀運動',.03,-.07,.08,.10],
 ['heart','15 上寬下收',.10,.02,.03,.03,.10]
];
// Additional profiles vary independent observed morphological dimensions:
// footprint, projection, upper/lower distribution, attachment height and spacing.
// These are authored designs, not 50 medically recognised categories.
const chestFamilies=[
 ['drop','水滴',-.02,.10,.02,-.16,-.10,0],
 ['lowarc','低重心柔弧',.04,.06,.01,-.22,-.06,0],
 ['broadroot','寬底柔弧',.20,.04,-.08,-.03,-.03,.03],
 ['narrowroot','窄底柔弧',-.17,.10,.10,-.02,-.04,0],
 ['upperarc','上弧圓潤',.02,.01,.07,.08,.15,0],
 ['longarc','縱向自然',-.04,.22,-.03,-.10,-.04,.02],
 ['athleticarc','平順運動',.07,-.08,-.08,.08,.04,.02]
];
const hipFamilies=[
 ['aroot','下寬 A 弧',.12,.08,.03,-.05,-.17],
 ['oroot','均衡 O 弧',.09,.03,.12,0,0],
 ['hroot','直線 H 弧',.08,.15,-.04,0,.03],
 ['vroot','上寬 V 弧',.07,-.02,.01,.08,.18],
 ['athleticroot','運動肌弧',.02,-.06,.10,.11,.05],
 ['lowroot','低重心柔弧',.08,.16,.08,-.14,-.08],
 ['longroot','縱向橢圓',-.09,.22,.05,-.02,0]
];
const variants=[['柔淺',.025,.015,-.10,-.025],['中等',0,0,0,0],['立體',-.02,-.015,.10,.015],['寬舒',.10,.025,-.025,-.01],['窄長',-.08,.08,.035,.02]];
function extend(base,families){const rows=base.slice();for(const [id,label,w,h,d,l,balance,spread=0]of families)for(const [variant,vw,vh,vd,vl]of variants){rows.push([id+'-'+rows.length,String(rows.length+1).padStart(2,'0')+' '+label+'・'+variant,w+vw,h+vh,d+vd,l+vl,balance,spread]);}return Object.freeze(rows.map(Object.freeze));}
export const CHEST_SHAPES=Object.freeze([...extend(chestBase,chestFamilies),Object.freeze(['contour-study-v1','51 獨立輪廓候選',0,0,0,0,0])]);
export const SUNDERLAND_RELEASE_DESIGN=Object.freeze({version:1,chest:'contour-study-v1',fullness:3,hips:'original',hipFullness:1});
export const HIP_SHAPES=extend(hipBase,hipFamilies);
export function shapeDescription(row,kind){const [,label,w,h,d,l,b]=row;return `${label.replace(/^\d+ /,'')}：${w>.08?'較寬底部':w<-.08?'較窄底部':'中等底部'}、${d>.05?'較高前凸':d<-.05?'較淺輪廓':'中等突出度'}、${l<-.06?'重心較低':l>.06?'重心較高':'重心居中'}。${kind==='chest'?(b<-.05?'下弧較飽滿。':b>.05?'上弧較飽滿。':'上下平衡。'):'臀部與腰、大腿漸變銜接。'}`;}
const smooth=(x,a,b)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*t*(t*(t*6-15)+10);};
const percent=(v,fallback)=>v==null||!Number.isFinite(Number(v))?fallback:Math.max(1,Math.min(3,Number(v)));
export function normalizeSunderlandDesign(value={}){if(!value||typeof value!=='object')value={};return {version:1,chest:CHEST_SHAPES.some(p=>p[0]===value.chest)?value.chest:'original',fullness:percent(value.fullness,1.5),hips:HIP_SHAPES.some(p=>p[0]===value.hips)?value.hips:'original',hipFullness:percent(value.hipFullness,1)};}
export function readSunderlandMaster(){try{const raw=globalThis.localStorage?.getItem(SUNDERLAND_DESIGN_KEY);return raw?normalizeSunderlandDesign(JSON.parse(raw)):{...SUNDERLAND_RELEASE_DESIGN};}catch{return {...SUNDERLAND_RELEASE_DESIGN};}}
export function sunderlandShapeOffset([x,y,z],scale,settings){
 const d=normalizeSunderlandDesign(settings),s=Math.sign(x),u=Math.abs(x);let dx=0,dy=0,dz=0;
 if(d.chest!=='original'){
  const [, ,width,height,depth,lift,balance,spread=0]=CHEST_SHAPES.find(p=>p[0]===d.chest);
  const r=Math.hypot((u-.83)/1.12,(y-3.42)/1.28),w=(1-smooth(r,.50,1.05))*smooth(u,.18,.45)*smooth(z,.85,1.55);
  dx+=s*((u-.83)*width+spread)*w;dy+=((y-3.42)*height+lift)*w;
  dz+=((z-1.1)*depth+balance*(y-3.42))*w;
 }
 if(d.hips!=='original'||d.hipFullness!==1){
  const [, ,width,height,depth,lift,balance=0]=HIP_SHAPES.find(p=>p[0]===d.hips);
  const r=Math.hypot((u-.85)/1.32,(y+.28)/1.56),w=(1-smooth(r,.45,1.12))*smooth(-z,.12,.72)*smooth(u,.10,.35);
  const v=Math.cbrt(d.hipFullness)-1;
  dx+=s*((u-.35)*(.7*v+width))*w;dy+=((y+.28)*(.20*v+height)+lift)*w;
  dz-=((Math.max(.15,-z-.15))*(1.05*v+depth)+balance*(y+.28))*w;
 }
 return [dx*scale,dy*scale,dz*scale];
}
