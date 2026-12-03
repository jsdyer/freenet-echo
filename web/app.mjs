import {$,el,num,select,load,fail,link} from './ui.mjs';
import {networkIndex,nearestCapture,normalizeHost,archiveLink,displayStamp,previousText,changes} from './model.mjs';
let captures={},years=[],NETWORKS={},sourceStatus={},completeDate=null;
function card(id,year){
 const net=NETWORKS[id],records=captures[id]||{},yearly=records[year],box=el('article',undefined,'card');
 box.append(el('p',net.city+' · '+year,'meta'),el('h2',net.name));
 box.append(el('p',net.kind+' · '+net.context,'quiet'),el('p',sourceDate(id),'meta'));
 if(!yearly){box.append(el('p',Object.keys(records).length?'No indexed capture for this year.':'This homepage index has not been retrieved successfully yet. The source may be unavailable; this does not mean no captures exist.'));box.append(link('Browse the archive calendar','https://web.archive.org/web/*/'+net.homepages[0]));return box;}
 box.append(el('p',num(yearly.count)+' captures','metric'),el('p',num(yearly.versions)+' distinct archived content digests'));
 const links=el('p');links.append(link('First · '+displayStamp(yearly.first[0]),archiveLink(yearly.first)));
 if(yearly.first[0]!==yearly.last[0])links.append(el('br'),link('Last · '+displayStamp(yearly.last[0]),archiveLink(yearly.last)));
 box.append(links);
 if(yearly.text){
  const t=yearly.text;box.append(el('h3','From the captured homepage'),el('p',t.title),el('p',t.mentions.length?'Service terms found: '+t.mentions.join(', ')+'.':'None of the indexed service terms appeared in the extracted text.'));
  const prev=previousText(records,year);
  if(prev){
   const diff=changes(t.mentions,prev.mentions);
   const cmp=el('p');cmp.append('Compared with ',link(displayStamp(prev.stamp),archiveLink([prev.stamp,prev.url])),'. ');
   if(diff.added.length)cmp.append('Newly mentioned: '+diff.added.join(', ')+'. ');
   if(diff.removed.length)cmp.append('Previously mentioned only: '+diff.removed.join(', ')+'.');
   if(!diff.added.length&&!diff.removed.length)cmp.append('The two samples contain the same indexed service terms.');
   box.append(cmp);
  }
 } else box.append(el('p','Text comparison is unavailable for this year. Open a capture to inspect its contents.'));
 return box;
}
function render(){
 const left=$('left').value,right=$('right').value,year=$('year').value;
 const pair=[...new Set([left,right])];$('cards').replaceChildren(...pair.map(id=>card(id,year)));
 const head=el('tr');head.append(el('th','Year'),...pair.map(id=>el('th',NETWORKS[id].city)));$('head').replaceChildren(head);
 const max=Math.max(...years.flatMap(y=>pair.map(id=>captures[id]?.[y]?.count||0)));
 $('rows').replaceChildren(...years.map(y=>{
  const tr=el('tr');if(y===year)tr.className='chosen';const td=el('th'),button=el('button',y,'link');button.onclick=()=>{$('year').value=y;render();$('year').focus();};td.append(button);tr.append(td);
  for(const id of pair){const v=captures[id]?.[y],cell=el('td',v?num(v.count):'—');if(v){const bar=el('span',undefined,'bar');bar.style.width=(v.count/max*100)+'%';cell.append(bar);}tr.append(cell);}return tr;
 }));
 const blocks = pair.map(id => {
  const network = NETWORKS[id], section = el('section'), list = el('ul');
  const dateCounts = new Map();
  for (const [date, text, source] of network.history) {
   const row = el('li', date + ' · ' + text + ' ');
   const occurrence = (dateCounts.get(date) || 0) + 1;
   dateCounts.set(date, occurrence);
   row.id = 'milestone-' + id + '-' + date + (occurrence > 1 ? '-' + occurrence : '');
   if (row.id === location.hash.slice(1)) row.classList.add('linked-milestone');
   row.append(link('Source', source || network.source));
   const capture = nearestCapture(captures[id], date.slice(0, 4));
   if (capture) row.append(el('br'), link('Nearest indexed year-edge capture · ' + displayStamp(capture[0]), archiveLink(capture)));
   list.append(row);
  }
  section.append(el('h3', network.name), list);
  return section;
 });
 $('history').replaceChildren(...blocks);$('scope').textContent=Object.values(NETWORKS).map(n=>n.name+' · '+n.homepages.join(', ')+(n.to_year?' (through '+n.to_year+')':'')).join(' | ')+'. Hostnames with or without www are included.';
 const url=new URL(location.href);for(const id of ['left','right','year'])url.searchParams.set(id,$(id).value);history.replaceState(null,'',url);
}
async function start(){
 const [data,s,cfg]=await Promise.all([load('captures'),load('status'),fetch('./config.json').then(r=>{if(!r.ok)throw Error('Configuration unavailable');return r.json();})]);captures=data;NETWORKS=networkIndex(cfg);sourceStatus=s.sources||{};completeDate=s.retrieved;
 years=[...new Set(Object.values(data).flatMap(x=>Object.keys(x)))].sort();
 for(const id of ['left','right'])select(id,Object.entries(NETWORKS).map(([id,n])=>[id,n.city+' · '+n.name]));
 select('year',years.map(y=>[y,y]));const q=new URLSearchParams(location.search);
 $('left').value=Object.hasOwn(NETWORKS,q.get('left'))?q.get('left'):'halifax';$('right').value=Object.hasOwn(NETWORKS,q.get('right'))?q.get('right'):'vancouver';$('year').value=years.includes(q.get('year'))?q.get('year'):years.includes('2000')?'2000':years.at(-1);
 $('status').textContent=num(s.count)+' indexed captures · '+s.start+' – '+s.end+' · '+s.samples+' homepage text samples · Complete collection refreshed '+s.retrieved;
 for(const id of ['left','right','year'])$(id).onchange=render;render();renderDirectory();
 if (location.hash.startsWith('#milestone-')) document.getElementById(location.hash.slice(1))?.scrollIntoView();
 $('network-search').oninput=renderDirectory;$('kind').onchange=renderDirectory;
}
start().catch(fail);

function renderDirectory(){
 const query=$('network-search').value.toLowerCase(),kind=$('kind').value;
 const entries=Object.entries(NETWORKS).filter(([id,n])=>(!kind||n.kind===kind)&&[n.name,n.city,n.context,...n.homepages].join(' ').toLowerCase().includes(query));
 $('directory-count').textContent=entries.length+' networks and portals';
 $('directory').replaceChildren(...entries.map(([id,n])=>{
  const a=el('article',undefined,'card');a.append(el('p',n.kind,'meta'),el('h3',n.name),el('p',n.city),el('p',n.context),el('p',sourceDate(id),'meta'));
  const records=captures[id]||{},first=Object.values(records).map(x=>x.first).sort((a,b)=>a[0].localeCompare(b[0]))[0];
  if(first)a.append(link('Earliest indexed capture · '+displayStamp(first[0]),archiveLink(first)));
  else a.append(el('p','Index unavailable in this edition.','quiet'),link('Browse archived homepage','https://web.archive.org/web/*/'+n.homepages[0]));
  const button=el('button','Compare this network');button.onclick=()=>{$('left').value=id;render();$('left').focus();};a.append(el('p'),button);return a;
 }));
}
$('other-domain').onsubmit=e=>{e.preventDefault();try{const host=normalizeHost($('host').value);$('custom-result').replaceChildren(link('Trace '+host+' in Domain Biography','https://coolcode.ca/domain-biography/?domain='+encodeURIComponent(host)),' · ',link('Browse its archived homepage','https://web.archive.org/web/*/'+host+'/'));}catch(error){$('custom-result').textContent=error.message;}};

function sourceDate(id){
 const source=sourceStatus[id];
 if(source?.retrieved)return 'Index retrieved '+source.retrieved.slice(0,10)+(source.state==='unavailable'?' · latest check unavailable':'');
 if(captures[id])return 'Index retrieved '+completeDate;
 return source?.checked_at?'Last attempted '+source.checked_at.slice(0,10)+' · index unavailable':'Index not yet collected';
}
