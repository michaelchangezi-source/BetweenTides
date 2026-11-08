import {invitationFor,saveInvitation} from './island-invitations.js';
export function openInvitationEditor({state,sheet,button,p,save,toast,dialog,closeSheet,shower,night}){
 const c=sheet('自訂邀請對話');p(c,'寫下 Michael 的邀請和對方的回答，再選擇接到沖涼或晚安自由活動。每位同伴、每種活動分別保存對話。');
 function field(text,element){const label=document.createElement('label');label.className='invitation-field';label.append(document.createTextNode(text),element);c.append(label);return element;}
 const partner=field('對話對象',document.createElement('select'));for(const name of ['Karina',...(state.sunderlandJoined?['Sunderland']:[])]){const option=document.createElement('option');option.value=name;option.textContent=name;partner.append(option);}
 const activity=field('接續活動',document.createElement('select'));for(const [value,text]of [['wash','沖涼自由活動'],['night','晚安自由活動']]){const option=document.createElement('option');option.value=value;option.textContent=text;activity.append(option);}
 const line=field('Michael 的邀請',document.createElement('textarea')),reply=field('對方的回答',document.createElement('textarea'));for(const field of [line,reply]){field.maxLength=180;field.rows=3;}
 function load(){const value=invitationFor(state.invitationDialogues,partner.value,activity.value);line.value=value.line;reply.value=value.reply;}partner.onchange=activity.onchange=load;load();
 function store(){if(!line.value.trim()||!reply.value.trim()){toast('請填寫雙方的對話。');return null;}const value={partner:partner.value,activity:activity.value,line:line.value,reply:reply.value};state.invitationDialogues=saveInvitation(state.invitationDialogues,value);save();return invitationFor(state.invitationDialogues,value.partner,value.activity);}
 button(c,'儲存對話',()=>{if(store())toast('邀請對話已隨目前模式保存。');});
 button(c,'開始這段對話',()=>{const value=store();if(!value)return;closeSheet();dialog('Michael',value.line,[['等對方回答',()=>dialog(value.partner,value.reply,[['接受邀請，進入'+(value.activity==='wash'?'沖涼':'晚安')+'自由活動',()=>value.activity==='wash'?shower(value.partner.toLowerCase()):night(value.partner.toLowerCase())],['今天先休息',()=>{}]],'彼此選擇')],['暫時取消',()=>{}]],'邀請');});
}
