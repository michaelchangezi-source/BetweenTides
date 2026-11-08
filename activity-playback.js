import {stanceMotion} from './activity-options.js';
import {isLocalMotion} from './independent-pose-controls.js';
export function resumeRestMotion(session,name,motion){
 (session.restMotions??={})[name]=motion;
 if(motion!=='still'){session.restHold=false;session.restTalk=false;}
 session.restShoulder=false;
}
export function effectiveActivityMotion(settings={}){
 const motion=settings.motion??stanceMotion[settings.stance]??'still',preset=stanceMotion[settings.stance];
 return {...settings,motion,stance:preset?'stand':settings.stance,
  baseLowering:preset&&motion!==preset?({crouchLight:.12,crouchFast:.12,crouchDeep:.30,crouchUltra:.42}[settings.stance]):undefined};
}
export function supportMotionSettings(settings={}){
 const selected=effectiveActivityMotion(settings);return isLocalMotion(selected.motion,selected.region)?{...selected,motion:'still'}:selected;
}
