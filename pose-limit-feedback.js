export function notePoseLimit(actor,message){(actor.userData.poseLimits??=[]).push(message);}
export function showPoseLimits(actor){
 if(typeof document==='undefined')return;const limits=[...new Set(actor.userData.poseLimits||[])],text=limits.length?'已達活動範圍：'+limits.slice(0,3).join('；')+(limits.length>3?'等':'')+'。可向相反方向調整。':'';
 for(const node of document.querySelectorAll('[data-pose-limit-status]'))if(node.dataset.poseLimitStatus===actor.userData.name){node.hidden=!text;if(node.textContent!==text)node.textContent=text;}
}
