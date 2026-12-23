// ── Guiding Principles page ───────────────────────────────────────────────────
// Table `principles` (migration 023): title, notes, rank (1..N), focus. Highlights are stored inline
// as ==words== in title/notes and rendered red+bold. Focus principles show in the Overview hover.
const _prEsc=s=>String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
// Highlight markup: ==text== (default yellow) or ==c:text== with c = y p g b v o (pastel yellow/pink/green/blue/purple/orange)
const PR_COLORS=[['y','Yellow','#fdf1a6'],['p','Pink','#fbc9dc'],['g','Green','#c5ecd0'],['b','Blue','#c4e0fb'],['v','Purple','#dccdf8'],['o','Orange','#fed7b0']];
const _prHl=s=>_prEsc(s).replace(/==(?:([ypgbvo]):)?([^=][\s\S]*?)==/g,(m,c,t)=>`<span class="pr-hl pr-hl-${c||'y'}">${t}</span>`);
let _prLastColor='y';try{_prLastColor=localStorage._prColor||'y';}catch(e){}
function _prNotesHtml(notes){
  const lines=String(notes||'').split('\n');let out='',inUl=false;
  lines.forEach(l=>{
    const m=l.match(/^\s*[-•*]\s+(.*)$/);
    if(m){if(!inUl){out+='<ul>';inUl=true;}out+=`<li>${_prHl(m[1])}</li>`;}
    else{if(inUl){out+='</ul>';inUl=false;}if(l.trim())out+=`<p>${_prHl(l)}</p>`;}
  });
  return out+(inUl?'</ul>':'');
}
const _prSorted=()=>[...(st.principles||[])].sort((a,b)=>(a.rank||9999)-(b.rank||9999)||String(a.created_at).localeCompare(String(b.created_at)));
let _prFocusOnly=false,_prDragId=null,_prLastField=null,_prDelArm=null;
try{_prFocusOnly=localStorage._prFocusOnly==='1';}catch(e){}

function renderPrinciplesPage(){
  const box=document.getElementById('principlesPageContent');if(!box)return;
  const all=_prSorted(),list=_prFocusOnly?all.filter(p=>p.focus):all;
  const cnt=document.getElementById('prCount');if(cnt)cnt.textContent=all.length+(all.length===1?' principle':' principles');
  const fb=document.getElementById('prFocusBtn');if(fb){fb.setAttribute('aria-checked',String(_prFocusOnly));}
  if(!all.length){box.innerHTML='<div class="pr-empty">No principles yet — click <b>+</b> to add the first one.</div>';return;}
  if(!list.length){box.innerHTML='<div class="pr-empty">Nothing starred as a focus yet. Click the ☆ on a principle to add it here.</div>';return;}
  box.innerHTML=list.map(p=>{
    const n=all.indexOf(p)+1,drag=!_prFocusOnly;
    return `<div class="pr-card${p.focus?' pr-focus':''}" data-id="${_prEsc(p.id)}" ${drag?'draggable="true"':''} ondragstart="_prDragStart(event,'${_prEsc(p.id)}')" ondragover="_prDragOver(event)" ondragleave="this.classList.remove('pr-over')" ondrop="_prDrop(event,'${_prEsc(p.id)}')" ondragend="_prDragEnd()" ondblclick="openPrincipleModal('${_prEsc(p.id)}')">
      <div class="pr-body"><div class="pr-title"><span class="pr-num">${n}.</span> ${_prHl(p.title)}</div>${p.notes?`<div class="pr-notes">${_prNotesHtml(p.notes)}</div>`:''}</div>
      <div class="pr-acts"><button class="pr-star${p.focus?' on':''}" title="${p.focus?'Remove from focus':'Focus on this'}" onclick="event.stopPropagation();togglePrincipleFocus('${_prEsc(p.id)}')">${p.focus?'★':'☆'}</button><button class="pr-edit" title="Edit" onclick="event.stopPropagation();openPrincipleModal('${_prEsc(p.id)}')">✎</button></div>
    </div>`;}).join('');
}
function togglePrFocusOnly(){_prFocusOnly=!_prFocusOnly;try{localStorage._prFocusOnly=_prFocusOnly?'1':'';}catch(e){}renderPrinciplesPage();}

// ── persistence helpers ──
function _prRenumber(list){const ch=[];list.forEach((x,i)=>{if(x.rank!==i+1){x.rank=i+1;ch.push(x);}});return ch;}
function _prPatch(x,f){if(x&&!String(x.id).startsWith('l-'))sbReqSilent('PATCH','principles',f,`?id=eq.${x.id}`);}
function togglePrincipleFocus(id){
  const p=(st.principles||[]).find(x=>String(x.id)===String(id));if(!p)return;
  p.focus=!p.focus;p.updated_at=new Date().toISOString();renderPrinciplesPage();_prPatch(p,{focus:p.focus});
}

// ── drag to reorder ──
function _prDragStart(e,id){_prDragId=id;e.dataTransfer.effectAllowed='move';try{e.dataTransfer.setData('text/plain',id);}catch(x){}e.currentTarget.classList.add('pr-dragging');}
function _prDragOver(e){if(_prDragId==null)return;e.preventDefault();e.currentTarget.classList.add('pr-over');}
function _prDragEnd(){_prDragId=null;document.querySelectorAll('.pr-card').forEach(c=>c.classList.remove('pr-over','pr-dragging'));}
function _prDrop(e,targetId){
  e.preventDefault();const id=_prDragId;_prDragEnd();if(id==null||String(id)===String(targetId))return;
  const list=_prSorted(),from=list.findIndex(x=>String(x.id)===String(id)),to=list.findIndex(x=>String(x.id)===String(targetId));
  if(from<0||to<0)return;const[m]=list.splice(from,1);list.splice(to,0,m);
  st.principles=list;const ch=_prRenumber(list);renderPrinciplesPage();ch.forEach(x=>_prPatch(x,{rank:x.rank}));
}

// ── add / edit modal ──
function openPrincipleModal(id){
  closePrincipleModal();
  const p=id?(st.principles||[]).find(x=>String(x.id)===String(id)):null;
  const n=(st.principles||[]).length;
  const el=document.createElement('div');el.id='prModal';el.className='pr-overlay';
  el.innerHTML=`<div class="pr-modal" role="dialog" aria-label="${p?'Edit':'New'} principle">
    <div class="pr-mh"><span>${p?'Edit principle':'New principle'}</span><button class="pr-x" onclick="closePrincipleModal()" title="Close (Esc)">✕</button></div>
    <label class="pr-lbl">Title</label>
    <input id="prTitle" class="pr-in" type="text" autocomplete="off" placeholder="e.g. Recognize the opportunity within the challenge." value="${_prEsc(p?p.title:'')}">
    <div class="pr-tools"><span class="pr-hint">Highlight:</span>${PR_COLORS.map(c=>`<button class="pr-sw" style="background:${c[2]}" onmousedown="event.preventDefault()" onclick="prHighlight('${c[0]}')" title="${c[1]}"></button>`).join('')}<button class="pr-sw pr-sw-x" onmousedown="event.preventDefault()" onclick="prHighlight(null)" title="Remove highlight">✕</button><span class="pr-hint">select words first · ⌘E = last color</span></div>
    <label class="pr-lbl">Notes <span class="pr-hint">one bullet per line, start with “- ”</span></label>
    <textarea id="prNotes" class="pr-in pr-ta" rows="7" placeholder="- Sometimes the very thing you are resisting is the opportunity you were asking for.">${_prEsc(p?p.notes||'':'')}</textarea>
    <div class="pr-row">
      <label class="pr-rank">Rank <input id="prRank" class="pr-in" type="number" min="1" max="${p?n:n+1}" value="${p?(p.rank||1):n+1}"></label>
      <button id="prFocusSw" class="sal-sw" role="switch" aria-checked="${p?!!p.focus:false}" onclick="this.setAttribute('aria-checked',this.getAttribute('aria-checked')==='true'?'false':'true')"><span class="trk"></span>Focus on this</button>
      <span style="flex:1"></span>
      ${p?`<button id="prDelBtn" class="pr-del" onclick="deletePrinciple('${_prEsc(p.id)}')">Delete</button>`:''}
      <button class="btn btn-ghost btn-xs" onclick="closePrincipleModal()">Cancel</button>
      <button class="btn btn-xs pr-save" onclick="savePrinciple(${p?`'${_prEsc(p.id)}'`:'null'})">Save</button>
    </div></div>`;
  document.body.appendChild(el);
  el.addEventListener('mousedown',e=>{if(e.target===el)closePrincipleModal();});
  ['prTitle','prNotes'].forEach(i=>{const f=document.getElementById(i);f.addEventListener('focus',()=>{_prLastField=f;});});
  el.addEventListener('keydown',e=>{
    if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closePrincipleModal();}
    else if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='e'){e.preventDefault();prHighlight();}
    else if((e.metaKey||e.ctrlKey)&&e.key==='Enter'){e.preventDefault();savePrinciple(p?p.id:null);}
    else if(e.key==='Enter'&&e.target.id==='prTitle'){e.preventDefault();document.getElementById('prNotes').focus();}
  });
  _prLastField=document.getElementById('prTitle');_prLastField.focus();
}
function closePrincipleModal(){const m=document.getElementById('prModal');if(m)m.remove();_prDelArm=null;}
function prHighlight(color){
  const a=document.activeElement,f=(a&&(a.id==='prTitle'||a.id==='prNotes'))?a:_prLastField;if(!f)return;
  f.focus();let s=f.selectionStart,e=f.selectionEnd,v=f.value;if(s===e)return;
  const toggle=color===undefined;if(toggle)color=_prLastColor;
  let cur=null,from=s,to=e,inner=v.slice(s,e);
  const sel=v.slice(s,e).match(/^==(?:([ypgbvo]):)?([^=][\s\S]*?)==$/);
  if(sel){cur=sel[1]||'y';inner=sel[2];}
  else{const pre=v.slice(0,s).match(/==(?:([ypgbvo]):)?$/);if(pre&&v.slice(e,e+2)==='=='){cur=pre[1]||'y';from=s-pre[0].length;to=e+2;}}
  let out;
  if(color===null||(cur&&toggle&&cur===color))out=inner;                 // clear (or ⌘E on same color = toggle off)
  else{out=`==${color}:${inner}==`;if(color!==undefined&&!toggle||toggle){_prLastColor=color;try{localStorage._prColor=color;}catch(x){}}}
  f.value=v.slice(0,from)+out+v.slice(to);
  const ns=from+(out===inner?0:out.indexOf(inner));f.setSelectionRange(ns,ns+inner.length);
}
function savePrinciple(id){
  const title=document.getElementById('prTitle').value.trim(),notes=document.getElementById('prNotes').value.replace(/\s+$/,'');
  if(!title){const t=document.getElementById('prTitle');t.classList.add('pr-bad');t.focus();setTimeout(()=>t.classList.remove('pr-bad'),900);return;}
  const focus=document.getElementById('prFocusSw').getAttribute('aria-checked')==='true',want=parseInt(document.getElementById('prRank').value)||9999;
  const now=new Date().toISOString();
  let list=_prSorted(),row;
  if(id){row=list.find(x=>String(x.id)===String(id));if(!row)return;list=list.filter(x=>x!==row);Object.assign(row,{title,notes:notes||null,focus,updated_at:now});}
  else row={id:'l-'+Date.now(),title,notes:notes||null,focus,rank:0,created_at:now,updated_at:now};
  list.splice(Math.max(0,Math.min(list.length,want-1)),0,row);
  st.principles=list;const ch=_prRenumber(list);
  closePrincipleModal();renderPrinciplesPage();
  if(id){_prPatch(row,{title,notes:row.notes,focus,rank:row.rank,updated_at:now});ch.filter(x=>x!==row).forEach(x=>_prPatch(x,{rank:x.rank}));}
  else{
    const localId=row.id;
    sbReq('POST','principles',{title,notes:row.notes,focus,rank:row.rank}).then(sv=>{
      if(sv&&sv[0]){const i=st.principles.findIndex(x=>x.id===localId);if(i>=0)st.principles[i]=sv[0];renderPrinciplesPage();}
    });
    ch.filter(x=>x!==row).forEach(x=>_prPatch(x,{rank:x.rank}));
  }
}
function deletePrinciple(id){
  const b=document.getElementById('prDelBtn');
  if(_prDelArm!==id){_prDelArm=id;if(b)b.textContent='Delete?';setTimeout(()=>{if(_prDelArm===id){_prDelArm=null;const bb=document.getElementById('prDelBtn');if(bb)bb.textContent='Delete';}},3000);return;}
  const list=_prSorted().filter(x=>String(x.id)!==String(id));st.principles=list;const ch=_prRenumber(list);
  closePrincipleModal();renderPrinciplesPage();
  if(!String(id).startsWith('l-'))sbReqSilent('DELETE','principles',null,`?id=eq.${id}`);
  ch.forEach(x=>_prPatch(x,{rank:x.rank}));
}

// ── Overview hover: the principles flagged "focus" ──
function _prShowTip(btn){
  let t=document.getElementById('prTip');if(!t){t=document.createElement('div');t.id='prTip';t.className='pr-tip';document.body.appendChild(t);}
  const f=_prSorted().filter(p=>p.focus),all=_prSorted();
  t.innerHTML=`<div class="pr-tip-h">Focusing on</div>`+(f.length?f.map(p=>`<div class="pr-tip-i"><div class="pr-title"><span class="pr-num">${all.indexOf(p)+1}.</span> ${_prHl(p.title)}</div>${p.notes?`<div class="pr-notes">${_prNotesHtml(p.notes)}</div>`:''}</div>`).join(''):'<div class="pr-tip-e">Nothing starred yet — open Principles and click ☆.</div>');
  t.style.display='block';
  const r=btn.getBoundingClientRect(),w=t.offsetWidth,h=t.offsetHeight;
  t.style.left=Math.max(8,Math.min(window.innerWidth-w-8,r.left+r.width/2-w/2))+'px';
  t.style.top=(r.top-h-8<8?Math.min(window.innerHeight-h-8,r.bottom+8):r.top-h-8)+'px';
}
function _prHideTip(){const t=document.getElementById('prTip');if(t)t.style.display='none';}

// N on the Principles page = new principle (only when not typing)
document.addEventListener('keydown',e=>{
  if(e.key!=='n'||e.metaKey||e.ctrlKey||e.altKey)return;
  const pg=document.getElementById('page-principles');if(!pg||!pg.classList.contains('active')||document.getElementById('prModal'))return;
  if(e.target.closest&&e.target.closest('input,textarea,select,[contenteditable="true"]'))return;
  e.preventDefault();e.stopPropagation();openPrincipleModal();
},true);
