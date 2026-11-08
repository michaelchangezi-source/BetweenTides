export function addJointNavigation(panel,groups,name){
 panel.classList.add('activity-pose-panel');
 if(!document.getElementById('joint-navigation-style')){const style=document.createElement('style');style.id='joint-navigation-style';style.textContent='.activity-pose-panel [hidden]{display:none!important}.joint-navigation{display:flex;flex-wrap:wrap;gap:4px;margin:10px 0}.joint-navigation button{font:inherit;padding:6px 8px}.joint-search{display:block;margin:10px 0}.joint-search input{box-sizing:border-box;width:100%;min-height:36px;font:inherit;padding:7px;border:1px solid #82978f;border-radius:4px}.joint-search-status{display:block;line-height:1.5}';document.head.append(style);}
 const searchLabel=document.createElement('label'),search=document.createElement('input'),status=document.createElement('small'),nav=document.createElement('div');searchLabel.className='joint-search';searchLabel.append('搜尋身體部位',search);search.type='search';search.placeholder='例如：大腿、手腕、骨盆';search.setAttribute('aria-label',name+' 搜尋身體部位');status.className='joint-search-status';nav.className='joint-navigation';nav.setAttribute('aria-label',name+' 部位捷徑');
 const normalize=value=>value.trim().toLowerCase().replaceAll('大脾','大腿').replaceAll('盆骨','骨盆').replaceAll('臀','骨盆').replaceAll('膊頭','肩膊').replaceAll('手踭','手肘').replaceAll('腳板','腳踝');
 const searchable=value=>normalize(value).replace(/拇指|食指|中指|無名指|尾指/g,'手指$&').replaceAll('髖部','大腿髖部').replaceAll('中背','中腰背');let originalOpen=null;
 function filter(){
  const query=normalize(search.value),details=[...panel.querySelectorAll('details')],rows=[...panel.querySelectorAll('label')].filter(label=>label!==searchLabel&&label.querySelector('input'));
  if(query&&!originalOpen)originalOpen=new Map(details.map(d=>[d,d.open]));
  for(const row of rows){const input=row.querySelector('input'),caption=input.getAttribute('aria-label')||row.textContent;row.hidden=!!query&&!searchable(caption).includes(query);}
  for(const detail of details.reverse()){const labels=[...detail.querySelectorAll('label')].filter(row=>rows.includes(row));detail.hidden=!!query&&labels.length>0&&labels.every(row=>row.hidden);if(query&&!detail.hidden)detail.open=true;}
  if(!query&&originalOpen){for(const[d,open]of originalOpen)d.open=open;originalOpen=null;}
  const count=rows.filter(row=>!row.hidden&&row.querySelector('input[type=range]')).length;status.textContent=query?(count?'找到 '+count+' 項調整。':'找不到部位，試下「大腿」、「腰」或「手腕」。'):'先選部位；每組內再分左右及關節方向。';
 }
 search.oninput=filter;
 for(const [label,target]of groups){const button=document.createElement('button');button.type='button';button.textContent=label;button.onclick=()=>{search.value='';filter();panel.open=true;for(let node=target;node&&node!==panel;node=node.parentElement)if(node.tagName==='DETAILS')node.open=true;target.scrollIntoView({block:'nearest'});};nav.append(button);}
 const first=panel.querySelector(':scope > details');panel.insertBefore(searchLabel,first);panel.insertBefore(nav,first);panel.insertBefore(status,first);filter();
}
