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
// Each bar counts the distinct selected networks once, just like the table.
function showTimeline(pair, year) {
 const counts = years.map(y => pair.reduce((n,id) => n + (captures[id]?.[y]?.count || 0), 0));
 const index = years.indexOf(year);
 if(index < 0) return;
 const peak = Math.max(...counts, 1);
 const slider = $('tune');
 slider.max = years.length - 1;
 slider.value = index;
 slider.setAttribute('aria-valuetext', year);
 $('earlier').disabled = !index;
 $('later').disabled = index === years.length - 1;
 $('read-year').textContent = year;
 $('from').textContent = years[0];
 $('to').textContent = years.at(-1);
 $('graph').replaceChildren(...counts.map((n,i) => {
  const bar = el('i', undefined, i === index ? 'here' : '');
  bar.style.height = n ? 'max(2px,' + (n / peak * 100) + '%)' : '0';
  return bar;
 }));
 const n = counts[index];
 $('stats').textContent = n ? num(n) + ' indexed ' + (n === 1 ? 'capture' : 'captures')
   + (pair.length > 1 ? ' in total' : '') : 'No captures indexed';
 $('time').hidden = false;
 for(const row of $('directory').children) {
  row.classList.toggle('selected', pair.includes(row.dataset.network));
 }
}

function render(){
 const left=$('left').value,right=$('right').value,year=$('year').value;
 const pair=[...new Set([left,right])];$('cards').replaceChildren(...pair.map(id=>card(id,year)));
 showTimeline(pair,year);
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
 for(const id of ['left','right'])select(id,Object.entries(NETWORKS).map(([id,n])=>[id,n.name.startsWith(n.city) ? n.name : n.city+' · '+n.name]));
 select('year',years.map(y=>[y,y]));const q=new URLSearchParams(location.search);
 $('left').value=Object.hasOwn(NETWORKS,q.get('left'))?q.get('left'):'halifax';$('right').value=Object.hasOwn(NETWORKS,q.get('right'))?q.get('right'):'vancouver';$('year').value=years.includes(q.get('year'))?q.get('year'):years.includes('2000')?'2000':years.at(-1);
 $('status').textContent=num(s.count)+' indexed captures · '+s.start+' – '+s.end+' · '+s.samples+' homepage text samples · Complete collection refreshed '+s.retrieved;
 for(const id of ['left','right','year'])$(id).onchange=render;
 const tune = index => {
  if(years[index] && $('year').value !== years[index]){
   $('year').value = years[index];
   render();
  }
 };
 $('earlier').onclick = () => tune($('year').selectedIndex - 1);
 $('later').onclick = () => tune($('year').selectedIndex + 1);
 $('tune').oninput = e => tune(e.currentTarget.valueAsNumber);
 renderDirectory();
 render();
 const compact = matchMedia('(max-width: 800px)');
 const toggle = $('disclose');
 const showList = open => {
  $('directory').hidden = !open;
  toggle.setAttribute('aria-expanded', String(open));
  toggle.textContent = open ? 'Hide list' : 'Show list';
 };
 showList(!compact.matches);
 compact.addEventListener('change', () => showList(!compact.matches || !!$('network-search').value || !!$('kind').value));
 toggle.onclick = () => showList(toggle.getAttribute('aria-expanded') !== 'true');
 document.querySelector('a[href="#networks"]').addEventListener('click', () => showList(true));
 const filter = () => { renderDirectory(); showList(true); };
 $('network-search').oninput = filter;
 $('kind').onchange = filter;
 if (location.hash.startsWith('#milestone-')) document.getElementById(location.hash.slice(1))?.scrollIntoView();

}
start().catch(fail);

function renderDirectory(){
 const query=$('network-search').value.toLowerCase(),kind=$('kind').value;
 const entries=Object.entries(NETWORKS).filter(([id,n])=>(!kind||n.kind===kind)&&[n.name,n.city,n.context,...n.homepages].join(' ').toLowerCase().includes(query));
 $('directory-count').textContent = entries.length === 1 ? '1 match' : entries.length + ' networks and portals';
 if (!entries.length) {
  $('directory').replaceChildren(el('p','No matches. Try a city or choose all networks and portals.','quiet'));
  return;
 }
 $('directory').replaceChildren(...entries.map(([id,n])=>{
  const a = el('article', undefined, 'file');
  a.dataset.network = id;
  a.classList.toggle('selected', [$('left').value, $('right').value].includes(id));
  const button = el('button', n.name);
  button.setAttribute('aria-label', n.name + ' · Compare this network');
  button.title = 'Use as the first network';
  button.onclick = () => {
   $('left').value = id;
   render();
   $('left').focus();
   $('compare').scrollIntoView({block:'start'});
  };
  const title = el('h3');
  title.append(button);
  a.append(title, el('p', n.city + ' · ' + n.kind, 'place'));
  const records = captures[id] || {};
  const first = Object.values(records).map(x=>x.first).sort((a,b)=>a[0].localeCompare(b[0]))[0];
  if(first) {
   const firstLink = link('First indexed · ' + displayStamp(first[0]).slice(0,10),archiveLink(first));
   firstLink.title = 'Earliest indexed capture · ' + displayStamp(first[0]);
   a.append(firstLink);
  } else a.append(el('p','Index unavailable in this edition.','quiet'),link('Browse archived homepage','https://web.archive.org/web/*/'+n.homepages[0]));
  const notes = el('details');
  notes.append(el('summary','Network notes'), el('p',n.context), el('p',sourceDate(id),'meta'));
  if(first) notes.append(el('p','Earliest indexed capture · ' + displayStamp(first[0]),'meta'));
  a.append(notes);
  return a;
 }));
}
$('other-domain').onsubmit=e=>{e.preventDefault();try{const host=normalizeHost($('host').value);$('custom-result').replaceChildren(link('Trace '+host+' in Domain Biography','https://coolcode.ca/domain-biography/?domain='+encodeURIComponent(host)),' · ',link('Browse its archived homepage','https://web.archive.org/web/*/'+host+'/'));}catch(error){$('custom-result').textContent=error.message;}};

function sourceDate(id){
 const source=sourceStatus[id];
 if(source?.retrieved)return 'Index retrieved '+source.retrieved.slice(0,10)+(source.state==='unavailable'?' · latest check unavailable':'');
 if(captures[id])return 'Index retrieved '+completeDate;
 return source?.checked_at?'Last attempted '+source.checked_at.slice(0,10)+' · index unavailable':'Index not yet collected';
}
