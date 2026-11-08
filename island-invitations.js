const clean=(s,max)=>typeof s==='string'?s.trim().slice(0,max):'';
export function normalizeInvitations(raw){
 const result=new Map();if(!Array.isArray(raw))return [];
 for(const value of raw.slice(0,16)){if(!value||!['Karina','Sunderland'].includes(value.partner)||!['wash','night'].includes(value.activity))continue;const line=clean(value.line,180),reply=clean(value.reply,180);if(!line||!reply)continue;result.set(value.partner+':'+value.activity,{partner:value.partner,activity:value.activity,line,reply});}return [...result.values()];
}
export function invitationFor(entries,partner,activity){return normalizeInvitations(entries).find(v=>v.partner===partner&&v.activity===activity)||{partner,activity,line:activity==='wash'?'想同你親近一點，一齊去沖洗，好嗎？':'今晚想同你多相處一會，一齊休息，好嗎？',reply:'好，我也想和你一起。慢慢來，好嗎？'};}
export function saveInvitation(entries,value){return normalizeInvitations([...normalizeInvitations(entries),value]);}
