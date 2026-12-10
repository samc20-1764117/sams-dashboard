// Notebook pages (Learning, later Crafts/Inspiration/Quotes). LOCAL ONLY — never sent to Supabase.
// Stored in localStorage (persists inside the DockClock window); Export buttons write .md/.json to drop in iCloud.
let _lrn=null,_lrnSel=null,_lrnT=null;
const _lrnSt={want:'Want to learn',learning:'Learning',learned:'Learned'};
function _lrnLoad(){if(_lrn)return _lrn;try{_lrn=JSON.parse(localStorage.getItem('_nbLearn')||'null');}catch(e){}if(!_lrn||!Array.isArray(_lrn.topics))_lrn={topics:[]};return _lrn;}
function _lrnSave(){try{localStorage.setItem('_nbLearn',JSON.stringify(_lrn));}catch(e){}}
function _lrnSaveSoon(){clearTimeout(_lrnT);_lrnT=setTimeout(_lrnSave,300);}
function _lrnTopic(){const d=_lrnLoad();return d.topics.find(t=>t.id===_lrnSel)||null;}
const _lrnUid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const _lrnToday=()=>new Date().toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});
function renderLearnPage(){
  const host=document.getElementById('learnPageContent');if(!host)return;
  const d=_lrnLoad();
  if(!_lrnTopic())_lrnSel=(d.topics.slice().sort(_lrnSort)[0]||{}).id||null;
  const item=t=>`<div class="lrn-item${t.id===_lrnSel?' on':''}" onclick="_lrnPick('${t.id}')"><span class="lrn-star${t.pinned?' on':''}" onclick="event.stopPropagation();_lrnPin('${t.id}')" title="Flag">${t.pinned?'★':'☆'}</span><span class="lrn-it">${escHtml(t.title||'Untitled')}</span><span class="lrn-ct">${t.entries.length||''}</span></div>`;
  const pinned=d.topics.filter(t=>t.pinned);
  let list=pinned.length?`<div class="lrn-grp">★ Flagged</div>${pinned.map(item).join('')}`:'';
  ['learning','want','learned'].forEach(k=>{const a=d.topics.filter(t=>t.status===k&&!t.pinned);if(a.length)list+=`<div class="lrn-grp">${_lrnSt[k]}</div>${a.map(item).join('')}`;});
  host.innerHTML=`<div class="lrn-wrap"><div class="lrn-side"><button class="lrn-new" onclick="_lrnAdd()">+ New topic</button><div class="lrn-list">${list||'<div class="lrn-empty">Nothing yet</div>'}</div>
    <div class="lrn-foot"><button class="fin-hist-btn" onclick="_lrnExport('md')">Export .md</button><button class="fin-hist-btn" onclick="_lrnExport('json')">Backup</button><button class="fin-hist-btn" onclick="_lrnImport()">Import</button></div></div>
    <div class="lrn-main">${_lrnPage()}</div></div>`;
}
function _lrnSort(a,b){return (b.pinned?1:0)-(a.pinned?1:0)||String(b.created).localeCompare(String(a.created));}
function _lrnPage(){
  const t=_lrnTopic();if(!t)return `<div class="lrn-blank">Create a topic to start your notebook.</div>`;
  const ed=(f,ph,cls)=>`<div class="lrn-ed ${cls||''}" contenteditable="true" data-ph="${ph}" data-f="${f}" oninput="_lrnField(this)">${escHtml(t[f]||'')}</div>`;
  const ents=t.entries.map((e,i)=>`<div class="lrn-ent"><div class="lrn-ent-d">${escHtml(e.date)}<button class="lrn-x" onclick="_lrnDelEntry(${i})" title="Delete">✕</button></div><div class="lrn-ed" contenteditable="true" data-ph="What did you learn?" data-ei="${i}" oninput="_lrnEntry(this)" onkeydown="_lrnEntryKey(event,${i})">${escHtml(e.text||'')}</div></div>`).join('');
  const res=t.resources.map((r,i)=>`<div class="lrn-res"><div class="lrn-ed" contenteditable="true" data-ph="Link or note" data-ri="${i}" oninput="_lrnRes(this)">${escHtml(r)}</div><button class="lrn-x" onclick="_lrnDelRes(${i})">✕</button></div>`).join('');
  return `<div class="lrn-top"><div class="lrn-seg">${Object.keys(_lrnSt).map(k=>`<button class="${t.status===k?'on':''}" onclick="_lrnStatus('${k}')">${_lrnSt[k]}</button>`).join('')}</div><button class="lrn-x lrn-del" onclick="_lrnDelTopic()" title="Delete topic">Delete</button></div>
    ${ed('title','Topic','lrn-title')}
    <div class="lrn-sec">Why I want to learn this</div>${ed('why','Motivation, goal…')}
    <div class="lrn-sec">What I've learned <button class="lrn-plus" onclick="_lrnAddEntry()">+</button></div>${ents||'<div class="lrn-empty">No learnings yet — press + to add one.</div>'}
    <div class="lrn-sec">Resources <button class="lrn-plus" onclick="_lrnAddRes()">+</button></div>${res||'<div class="lrn-empty">Books, links, courses…</div>'}`;
}
function _lrnPick(id){_lrnSel=id;renderLearnPage();}
function _lrnAdd(){const d=_lrnLoad(),t={id:_lrnUid(),title:'',status:'want',pinned:false,why:'',entries:[],resources:[],created:new Date().toISOString()};d.topics.push(t);_lrnSel=t.id;_lrnSave();renderLearnPage();const e=document.querySelector('.lrn-title');if(e)e.focus();}
function _lrnPin(id){const t=_lrnLoad().topics.find(x=>x.id===id);if(t){t.pinned=!t.pinned;_lrnSave();renderLearnPage();}}
function _lrnStatus(k){const t=_lrnTopic();if(t){t.status=k;_lrnSave();renderLearnPage();}}
function _lrnField(el){const t=_lrnTopic();if(!t)return;t[el.dataset.f]=el.textContent;_lrnSaveSoon();if(el.dataset.f==='title'){const it=document.querySelector('.lrn-item.on .lrn-it');if(it)it.textContent=el.textContent||'Untitled';}}
function _lrnEntry(el){const t=_lrnTopic();if(t&&t.entries[+el.dataset.ei]){t.entries[+el.dataset.ei].text=el.innerText;_lrnSaveSoon();}}
function _lrnRes(el){const t=_lrnTopic();if(t){t.resources[+el.dataset.ri]=el.textContent;_lrnSaveSoon();}}
function _lrnAddEntry(){const t=_lrnTopic();if(!t)return;t.entries.push({date:_lrnToday(),text:''});_lrnSave();renderLearnPage();const a=document.querySelectorAll('.lrn-ent .lrn-ed');if(a.length)a[a.length-1].focus();}
function _lrnAddRes(){const t=_lrnTopic();if(!t)return;t.resources.push('');_lrnSave();renderLearnPage();const a=document.querySelectorAll('.lrn-res .lrn-ed');if(a.length)a[a.length-1].focus();}
function _lrnEntryKey(e,i){if(e.key==='Enter'&&(e.metaKey||e.ctrlKey)){e.preventDefault();_lrnAddEntry();}}
function _lrnDelEntry(i){const t=_lrnTopic();if(t){t.entries.splice(i,1);_lrnSave();renderLearnPage();}}
function _lrnDelRes(i){const t=_lrnTopic();if(t){t.resources.splice(i,1);_lrnSave();renderLearnPage();}}
function _lrnDelTopic(){const t=_lrnTopic();if(!t||!confirm('Delete "'+(t.title||'Untitled')+'" and all its notes?'))return;_lrn.topics=_lrn.topics.filter(x=>x!==t);_lrnSel=null;_lrnSave();renderLearnPage();}
function _lrnDl(name,text,type){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);}
function _lrnExport(kind){const d=_lrnLoad();if(kind==='json')return _lrnDl('learning-backup.json',JSON.stringify(d,null,1),'application/json');
  const md=d.topics.slice().sort(_lrnSort).map(t=>`# ${t.pinned?'★ ':''}${t.title||'Untitled'}\n*${_lrnSt[t.status]}*\n\n${t.why?'**Why:** '+t.why+'\n\n':''}${t.entries.map(e=>`## ${e.date}\n${e.text}\n`).join('\n')}${t.resources.length?'\n### Resources\n'+t.resources.map(r=>'- '+r).join('\n')+'\n':''}`).join('\n---\n\n');
  _lrnDl('Learning.md',md,'text/markdown');}
function _lrnImport(){const i=document.createElement('input');i.type='file';i.accept='.json';i.onchange=()=>{const f=i.files[0];if(!f)return;f.text().then(x=>{try{const j=JSON.parse(x);if(!Array.isArray(j.topics))throw 0;if(!confirm('Replace current Learning notes with this backup?'))return;_lrn=j;_lrnSel=null;_lrnSave();renderLearnPage();}catch(e){alert('Not a valid backup file');}});};i.click();}
