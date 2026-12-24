// ── Guiding Principles page ───────────────────────────────────────────────────
// Table `principles` (migration 023): title, notes, rank (1..N), focus. Highlights are stored inline
// as ==words== in title/notes and rendered red+bold. Focus principles show in the Overview hover.
const _prEsc=s=>String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
// Highlight markup: ==text== (default yellow) or ==c:text== with c = y p g b v o (pastel yellow/pink/green/blue/purple/orange)
const PR_COLORS=[['y','Yellow','#fdf6cd'],['p','Pink','#fde4ee'],['g','Green','#dff4e6'],['b','Blue','#dfedfc'],['v','Purple','#ebe4fb'],['o','Orange','#fee9d3']];
const PR_DOT={y:'#f7dc6f',p:'#f4a6c4',g:'#8fd6a6',b:'#8cc2f5',v:'#bda6ef',o:'#f8b982'};
const _prHl=s=>_prEsc(s).replace(/==(?:([ypgbvo]):)?([^=][\s\S]*?)==/g,(m,c,t)=>`<span class="pr-hl pr-hl-${c||'y'}">${t}</span>`);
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
let _prSel=new Set(),_prAnchor=null,_prFocusOnly=false,_prDragId=null,_prLastField=null,_prDelArm=null,_prView='cards';
try{_prFocusOnly=localStorage._prFocusOnly==='1';_prView=localStorage._prView==='list'?'list':'cards';}catch(e){}
// Instant paint on refresh: last-known principles are cached locally (like the theme) and replaced as soon as Supabase answers.
try{if(!(st.principles||[]).length){const c=JSON.parse(localStorage._prCache||'[]');if(c.length)st.principles=c;}}catch(e){}
function _prCacheWrite(){try{localStorage._prCache=JSON.stringify((st.principles||[]).filter(p=>!String(p.id).startsWith('l-')).map(p=>({id:p.id,title:p.title,subtitle:p.subtitle||null,notes:p.notes||null,rank:p.rank,focus:!!p.focus,created_at:p.created_at})));}catch(e){}}
function setPrView(v){_prView=v==='list'?'list':'cards';try{localStorage._prView=_prView;}catch(e){}renderPrinciplesPage();}

function renderPrinciplesPage(){
  _prCarRender();
  const box=document.getElementById('principlesPageContent');if(!box)return;
  if(!box._prBg){box._prBg=1;box.addEventListener('click',_prBg);box.addEventListener('dblclick',_prBg);}
  _prCacheWrite();
  const ids0=new Set((st.principles||[]).map(p=>String(p.id)));[..._prSel].forEach(i=>{if(!ids0.has(i))_prSel.delete(i);});
  const all=_prSorted(),list=_prFocusOnly?all.filter(p=>p.focus):all,cards=_prView==='cards';
  const cnt=document.getElementById('prCount');if(cnt)cnt.textContent=all.length+(all.length===1?' principle':' principles');
  const fb=document.getElementById('prFocusBtn');if(fb){fb.classList.toggle('on',_prFocusOnly);fb.setAttribute('aria-pressed',String(_prFocusOnly));}
  const vc=document.getElementById('prViewCards'),vl=document.getElementById('prViewList');
  if(vc){vc.classList.toggle('on',cards);vc.setAttribute('aria-pressed',String(cards));}if(vl){vl.classList.toggle('on',!cards);vl.setAttribute('aria-pressed',String(!cards));}
  if(!all.length){box.innerHTML='<div class="pr-empty">No principles yet — click <b>+</b> to add the first one.</div>';return;}
  if(!list.length){box.innerHTML='<div class="pr-empty">Nothing flagged as a focus yet. Click the ☆ on a principle to add it here.</div>';return;}
  const drag=!_prFocusOnly,eid=p=>_prEsc(p.id);
  const html=list.map(p=>{
    const n=all.indexOf(p)+1,sub=p.subtitle?`<div class="pr-sub">${_prHl(p.subtitle)}</div>`:'';
    return `<div class="pr-card${p.focus?' pr-focus':''}${_prSel.has(String(p.id))?' pr-sel':''}" data-id="${eid(p)}" onclick="_prClick(event,'${eid(p)}')" ${drag?'draggable="true"':''} ondragstart="_prDragStart(event,'${eid(p)}')" ondragover="_prDragOver(event,'${eid(p)}')" ondrop="_prDrop(event)" ondragend="_prDragEnd()" ondblclick="openPrincipleModal('${eid(p)}')">
      <div class="pr-body"><div class="pr-title">${_prHl(p.title)}</div>${sub}${!cards&&p.notes?`<div class="pr-notes">${_prNotesHtml(p.notes)}</div>`:''}</div>
      <span class="pr-idx" title="Rank ${n}">${n}</span><div class="pr-acts"><button class="pr-star${p.focus?' on':''}" title="${p.focus?'Remove from focus':'Focus on this'}" onclick="event.stopPropagation();togglePrincipleFocus('${eid(p)}')">${p.focus?'★':'☆'}</button></div>
    </div>`;}).join('');
  box.innerHTML=cards?`<div class="pr-grid" id="prWrap" ondragover="if(_prDragId!=null)event.preventDefault()" ondrop="_prDrop(event)">${html}</div>`:`<div class="pr-listwrap" id="prWrap" ondragover="if(_prDragId!=null)event.preventDefault()" ondrop="_prDrop(event)">${html}</div>`;
}
function _prVisibleIds(){return [...document.querySelectorAll('#prWrap .pr-card')].map(c=>c.dataset.id);}
function _prPaintSel(){document.querySelectorAll('#prWrap .pr-card').forEach(c=>c.classList.toggle('pr-sel',_prSel.has(c.dataset.id)));}
function _prClick(e,id){
  if(e.target.closest('button'))return;e.stopPropagation();
  const vis=_prVisibleIds();
  if(e.shiftKey&&_prAnchor!=null&&vis.includes(_prAnchor)){const a=vis.indexOf(_prAnchor),b=vis.indexOf(id);if(!(e.metaKey||e.ctrlKey))_prSel.clear();vis.slice(Math.min(a,b),Math.max(a,b)+1).forEach(i=>_prSel.add(i));}
  else if(e.metaKey||e.ctrlKey){_prSel.has(id)?_prSel.delete(id):_prSel.add(id);_prAnchor=id;}
  else{_prSel.clear();_prSel.add(id);_prAnchor=id;}
  _prPaintSel();
}
function _prBg(e){if(e.target.closest('.pr-card'))return;if(e.type==='dblclick')openPrincipleModal();else if(_prSel.size){_prSel.clear();_prPaintSel();}}
function togglePrFocusOnly(){_prFocusOnly=!_prFocusOnly;try{localStorage._prFocusOnly=_prFocusOnly?'1':'';}catch(e){}renderPrinciplesPage();}

// ── persistence helpers ──
function _prRenumber(list){const ch=[];list.forEach((x,i)=>{if(x.rank!==i+1){x.rank=i+1;ch.push(x);}});return ch;}
function _prPatch(x,f){if(x&&!String(x.id).startsWith('l-'))sbReqSilent('PATCH','principles',f,`?id=eq.${x.id}`);}
function togglePrincipleFocus(id){
  const p=(st.principles||[]).find(x=>String(x.id)===String(id));if(!p)return;
  p.focus=!p.focus;p.updated_at=new Date().toISOString();renderPrinciplesPage();_prPatch(p,{focus:p.focus});
}

// ── drag to reorder (Notion/Canva-style): card lifts, the others glide aside live, drop commits. Rank = position, renumbered 1..N ──
let _prDropped=false;
function _prFlip(mutate){
  const cs=[...document.querySelectorAll('#prWrap .pr-card')],before=new Map(cs.map(c=>[c,c.getBoundingClientRect()]));
  mutate();
  cs.forEach(c=>{if(c.classList.contains('pr-dragging'))return;const a=before.get(c),n=c.getBoundingClientRect(),dx=a.left-n.left,dy=a.top-n.top;if(!dx&&!dy)return;
    c.style.transition='none';c.style.transform=`translate(${dx}px,${dy}px)`;c.getBoundingClientRect();
    c.style.transition='transform .22s cubic-bezier(.2,.8,.2,1)';c.style.transform='';});
}
function _prDragStart(e,id){
  _prDragId=id;_prDropped=false;e.dataTransfer.effectAllowed='move';try{e.dataTransfer.setData('text/plain',id);}catch(x){}
  const el=e.currentTarget;setTimeout(()=>el.classList.add('pr-dragging'),0);document.getElementById('prWrap')?.classList.add('pr-sorting');
}
function _prDragOver(e,targetId){
  if(_prDragId==null)return;e.preventDefault();e.dataTransfer.dropEffect='move';
  const wrap=document.getElementById('prWrap'),me=wrap&&wrap.querySelector(`.pr-card[data-id="${CSS.escape(String(_prDragId))}"]`),t=e.currentTarget;
  if(!me||t===me)return;
  const r=t.getBoundingClientRect(),grid=_prView==='cards';
  const after=grid?(e.clientX>r.left+r.width/2):(e.clientY>r.top+r.height/2);
  const want=after?t.nextElementSibling:t;if(want===me||(after&&t.nextElementSibling===me)||(!after&&t.previousElementSibling===me))return;
  _prFlip(()=>wrap.insertBefore(me,want));
}
function _prDragEnd(){
  const wrap=document.getElementById('prWrap');_prDragId=null;
  if(wrap)wrap.classList.remove('pr-sorting');document.querySelectorAll('.pr-card').forEach(c=>{c.classList.remove('pr-dragging');c.style.transform='';c.style.transition='';});
  if(!_prDropped)renderPrinciplesPage();   // cancelled (Esc / dropped outside): restore saved order
}
function _prDrop(e){
  e.preventDefault();if(_prDragId==null)return;_prDropped=true;
  const ids=[...document.querySelectorAll('#prWrap .pr-card')].map(c=>c.dataset.id),byId=new Map(_prSorted().map(x=>[String(x.id),x]));
  const list=ids.map(i=>byId.get(i)).filter(Boolean);if(list.length!==byId.size){renderPrinciplesPage();return;}
  st.principles=list;const ch=_prRenumber(list);
  renderPrinciplesPage();ch.forEach(x=>_prPatch(x,{rank:x.rank}));
}

// ── add / edit modal ──
// The title/notes editors are contenteditable so highlights show for real (no ==markers== while editing).
// Highlights are applied with execCommand('hiliteColor') and converted back to ==c:text== markup on save.
const _prHex=c=>(PR_COLORS.find(x=>x[0]===c)||PR_COLORS[0])[2];
const _prRgb=h=>{const n=parseInt(h.slice(1),16);return `rgb(${n>>16}, ${n>>8&255}, ${n&255})`;};
const _prCodeOfRgb=bg=>{const m=PR_COLORS.find(x=>_prRgb(x[2])===bg.replace(/\s+/g,' ').replace(/,(\S)/g,', $1'));return m?m[0]:'y';};
const _prToEditor=t=>_prEsc(t).replace(/==(?:([ypgbvo]):)?([^=][\s\S]*?)==/g,(m,c,x)=>`<span style="background-color:${_prHex(c||'y')}">${x}</span>`).replace(/\n/g,'<br>');
function _prFromEditor(el){
  const runs=[],push=(t,c)=>{if(t==='')return;const l=runs[runs.length-1];if(l&&l.c===c)l.t+=t;else runs.push({t,c});};
  const walk=(n,c)=>{
    if(n.nodeType===3){push(n.nodeValue.replace(/ /g,' '),c);return;}
    if(n.nodeType!==1)return;
    if(n.tagName==='BR'){push('\n',null);return;}
    let cc=c;const bg=n.style&&n.style.backgroundColor;
    if(bg)cc=(bg==='transparent'||/rgba\(0, ?0, ?0, ?0\)/.test(bg))?null:_prCodeOfRgb(bg);
    if(/^(DIV|P|LI)$/.test(n.tagName)&&runs.length&&!/\n$/.test(runs[runs.length-1].t))push('\n',null);
    n.childNodes.forEach(k=>walk(k,cc));
  };
  el.childNodes.forEach(k=>walk(k,null));
  let out='';
  runs.forEach(r=>{
    if(!r.c){out+=r.t;return;}
    r.t.split(/(\n)/).forEach(part=>{
      if(part===''||part==='\n'){out+=part;return;}
      const m=part.match(/^(\s*)([\s\S]*?)(\s*)$/);out+=m[1]+(m[2]?`==${r.c}:${m[2]}==`:'')+m[3];
    });
  });
  return out.replace(/\s+$/,'');
}
function openPrincipleModal(id){
  closePrincipleModal();
  const p=id?(st.principles||[]).find(x=>String(x.id)===String(id)):null;
  const n=(st.principles||[]).length;
  const el=document.createElement('div');el.id='prModal';el.className='pr-overlay';
  el.innerHTML=`<div class="pr-modal" role="dialog" aria-label="${p?'Edit':'New'} principle">
    <div class="pr-mh"><span>${p?'Edit principle':'New principle'}</span><button class="pr-x" tabindex="-1" onclick="closePrincipleModal()" title="Close (Esc)">✕</button></div>
    <div class="pr-mb">
      <div class="pr-fld"><div class="pr-lblrow"><label class="pr-lbl">Title</label>
        <div class="pr-swatches" title="Select text, then pick a highlight color"><span class="pr-hint">Highlight</span>${PR_COLORS.map(c=>`<button class="pr-sw" tabindex="-1" style="background:${PR_DOT[c[0]]}" onmousedown="event.preventDefault()" onclick="prHighlight('${c[0]}')" title="${c[1]}"></button>`).join('')}<button class="pr-sw pr-sw-x" tabindex="-1" onmousedown="event.preventDefault()" onclick="prHighlight(null)" title="Remove highlight">✕</button></div></div>
        <div id="prTitle" class="pr-in pr-ed pr-ed-title" contenteditable="true" spellcheck="true" data-ph="What's the principle?">${_prToEditor(p?p.title:'')}</div></div>
      <div class="pr-fld"><label class="pr-lbl">Subtitle <span class="pr-hint">shown on cards</span></label>
        <div id="prSub" class="pr-in pr-ed pr-ed-sub" contenteditable="true" spellcheck="true" data-ph="A short one-line summary">${_prToEditor(p?p.subtitle||'':'')}</div></div>
      <div class="pr-fld pr-fld-grow"><label class="pr-lbl">Notes <span class="pr-hint">type “- ” for a bullet</span></label>
        <div id="prNotes" class="pr-in pr-ed pr-ed-notes" contenteditable="true" spellcheck="true" data-ph="- Sometimes the very thing you are resisting is the opportunity you were asking for.">${_prToEditor(p?p.notes||'':'')}</div></div>
    </div>
    <div class="pr-row">
      <label class="pr-rank">Rank <input id="prRank" class="pr-in" type="number" min="1" max="${p?n:n+1}" value="${p?(p.rank||1):n+1}"></label>
      <button id="prFocusSw" class="pr-flag${p&&p.focus?' on':''}" data-on="${p&&p.focus?1:0}" aria-pressed="${p&&p.focus?'true':'false'}" onclick="this.classList.toggle('on');const o=this.classList.contains('on');this.dataset.on=o?1:0;this.setAttribute('aria-pressed',o)" title="Show this in the Overview hover">★ Focus</button>
      ${p?`<button id="prDelBtn" class="pr-del" tabindex="-1" onclick="deletePrinciple('${_prEsc(p.id)}')">Delete</button>`:''}
      <span style="flex:1"></span>
      <button class="pr-btn" tabindex="-1" onclick="closePrincipleModal()">Cancel</button>
      <button class="pr-btn pr-save" onclick="savePrinciple(${p?`'${_prEsc(p.id)}'`:'null'})">Save</button>
    </div></div>`;
  document.body.appendChild(el);
  el.addEventListener('mousedown',e=>{if(e.target===el)closePrincipleModal();});
  const T=document.getElementById('prTitle'),S=document.getElementById('prSub'),N=document.getElementById('prNotes');
  [T,S,N].forEach(f=>{
    f.addEventListener('focus',()=>{_prLastField=f;});
    f.addEventListener('paste',e=>{e.preventDefault();let t=(e.clipboardData||window.clipboardData).getData('text/plain');if(f!==N)t=t.replace(/\s*\n\s*/g,' ');document.execCommand('insertText',false,t);});
  });
  const _txt=r=>{const d=document.createElement('div');d.appendChild(r.cloneContents());d.querySelectorAll('br').forEach(x=>x.replaceWith('\n'));d.querySelectorAll('div,p').forEach(x=>x.prepend('\n'));return d.textContent.replace(/\u00a0/g,' ');};
  const _line=()=>{const sl=getSelection();if(!sl.rangeCount||!N.contains(sl.anchorNode))return null;const r=document.createRange();r.selectNodeContents(N);r.setEnd(sl.anchorNode,sl.anchorOffset);const before=_txt(r).split('\n').pop();const r2=document.createRange();r2.selectNodeContents(N);r2.setStart(sl.anchorNode,sl.anchorOffset);const after=_txt(r2).split('\n')[0];return {before,after,sl};};
  N.addEventListener('keydown',e=>{
    if(e.metaKey||e.ctrlKey||e.altKey)return;
    const L=_line();if(!L||!L.sl.isCollapsed)return;
    if(e.key===' '&&(L.before==='-'||L.before==='*')){e.preventDefault();L.sl.modify('extend','backward','character');document.execCommand('insertText',false,'• ');return;}
    if(e.key==='Enter'){
      e.preventDefault();
      if(/^•\s*$/.test(L.before)&&!L.after.trim()){for(let i=0;i<L.before.length;i++){L.sl.modify('extend','backward','character');}document.execCommand('delete');document.execCommand('insertLineBreak');return;}
      document.execCommand('insertLineBreak');
      if(/^•\s/.test(L.before))document.execCommand('insertText',false,'• ');
    }
  });
  // Same modal-key rules as tModal/cinemaModal (rules/tasks-ui.md): overlay owns keys & stops propagation; Esc closes;
  // Enter saves everywhere except Notes (newline) and buttons (activate); ⌘/Ctrl+Enter saves everywhere;
  // Enter/⌘Enter with an EMPTY title just cancels; "n" outside a field closes (same key toggles).
  el.addEventListener('keydown',e=>{
    e.stopPropagation();
    const inField=e.target.closest&&e.target.closest('input,textarea,select,[contenteditable="true"]');
    if(e.key==='Escape'){e.preventDefault();closePrincipleModal();}
    else if(e.key==='Enter'&&(e.metaKey||e.ctrlKey||(!e.shiftKey&&e.target.id!=='prNotes'&&e.target.tagName!=='BUTTON'))){
      e.preventDefault();
      if(!_prFromEditor(document.getElementById('prTitle')).trim())closePrincipleModal();else savePrinciple(p?p.id:null);
    }
    else if((e.key==='n'||e.key==='N')&&!inField&&!e.metaKey&&!e.ctrlKey&&!e.altKey){e.preventDefault();closePrincipleModal();}
  });
  _prLastField=T;T.focus();
  const r=document.createRange();r.selectNodeContents(T);r.collapse(false);const sl=getSelection();sl.removeAllRanges();sl.addRange(r);
}
function closePrincipleModal(){const m=document.getElementById('prModal');if(m)m.remove();_prDelArm=null;if(document.activeElement&&document.activeElement!==document.body)document.activeElement.blur();}
// Select text in the title/notes, then click a color (or ✕ to clear).
function prHighlight(code){
  const a=document.activeElement,f=(a&&(a.id==='prTitle'||a.id==='prSub'||a.id==='prNotes'))?a:_prLastField;if(!f)return;
  const sel=getSelection();if(!sel.rangeCount||sel.isCollapsed||!f.contains(sel.anchorNode)||!f.contains(sel.focusNode))return;
  f.focus();document.execCommand('styleWithCSS',false,true);
  document.execCommand('hiliteColor',false,code?_prHex(code):'transparent');
}
function savePrinciple(id){
  const title=_prFromEditor(document.getElementById('prTitle')).replace(/\n+/g,' ').trim(),subtitle=_prFromEditor(document.getElementById('prSub')).replace(/\n+/g,' ').trim(),notes=_prFromEditor(document.getElementById('prNotes'));
  if(!title){const t=document.getElementById('prTitle');t.classList.add('pr-bad');t.focus();setTimeout(()=>t.classList.remove('pr-bad'),900);return;}
  const focus=document.getElementById('prFocusSw').dataset.on==='1',want=parseInt(document.getElementById('prRank').value)||9999;
  const now=new Date().toISOString();
  let list=_prSorted(),row;
  if(id){row=list.find(x=>String(x.id)===String(id));if(!row)return;list=list.filter(x=>x!==row);const hadSub=!!row.subtitle;Object.assign(row,{title,subtitle:subtitle||null,notes:notes||null,focus,updated_at:now});row._subTouch=hadSub||!!subtitle;}
  else row={id:'l-'+Date.now(),title,subtitle:subtitle||null,notes:notes||null,focus,rank:0,created_at:now,updated_at:now};
  list.splice(Math.max(0,Math.min(list.length,want-1)),0,row);
  st.principles=list;const ch=_prRenumber(list);
  closePrincipleModal();renderPrinciplesPage();
  if(id){const f={title,notes:row.notes,focus,rank:row.rank,updated_at:now};if(row._subTouch)f.subtitle=row.subtitle;delete row._subTouch;_prPatch(row,f);ch.filter(x=>x!==row).forEach(x=>_prPatch(x,{rank:x.rank}));}
  else{
    const localId=row.id;
    sbReq('POST','principles',Object.assign({title,notes:row.notes,focus,rank:row.rank},subtitle?{subtitle}:{})).then(sv=>{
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
let _prTipT=null;
function _prTipEl(id,cls){let t=document.getElementById(id);if(!t){t=document.createElement('div');t.id=id;t.className='pr-tip'+(cls?' '+cls:'');t.onmouseenter=()=>{clearTimeout(_prTipT);};t.onmouseleave=()=>_prHideTip();document.body.appendChild(t);}return t;}
// Overview quick link: hover shows focus principles (title + subtitle only); hover one to see its notes in a side panel.
function _prShowTip(btn){
  clearTimeout(_prTipT);
  const t=_prTipEl('prTip'),f=_prSorted().filter(p=>p.focus);
  t.innerHTML=`<div class="pr-tip-h">Focusing on</div>`+(f.length?f.map(p=>`<div class="pr-tip-i${p.notes?' has-n':''}" data-id="${_prEsc(p.id)}" onmouseenter="_prNoteShow(this)"><div class="pr-title">${_prHl(p.title)}</div>${p.subtitle?`<div class="pr-sub">${_prHl(p.subtitle)}</div>`:''}</div>`).join(''):'<div class="pr-tip-e">Nothing starred yet — open Principles and click ☆.</div>');
  t.style.display='block';
  const r=btn.getBoundingClientRect(),w=t.offsetWidth,h=t.offsetHeight;
  t.style.left=Math.max(8,Math.min(window.innerWidth-w-8,r.left+r.width/2-w/2))+'px';
  t.style.top=(r.bottom+8+h>window.innerHeight-8?Math.max(8,r.top-h-8):r.bottom+8)+'px';
  const n=document.getElementById('prTipN');if(n)n.style.display='none';
}
function _prNoteShow(row){
  const p=(st.principles||[]).find(x=>String(x.id)===row.dataset.id),n=_prTipEl('prTipN','pr-tip-notes');
  document.querySelectorAll('#prTip .pr-tip-i').forEach(x=>x.classList.toggle('on',x===row));
  if(!p||!p.notes){n.style.display='none';return;}
  n.innerHTML=`<div class="pr-title">${_prHl(p.title)}</div><div class="pr-notes">${_prNotesHtml(p.notes)}</div>`;
  n.style.display='block';
  const t=document.getElementById('prTip').getBoundingClientRect(),rr=row.getBoundingClientRect(),w=n.offsetWidth,h=n.offsetHeight;
  const right=t.right+8+w<=window.innerWidth-8;
  n.style.left=(right?t.right+8:Math.max(8,t.left-8-w))+'px';
  n.style.top=Math.max(8,Math.min(window.innerHeight-h-8,rr.top-8))+'px';
}
function _prHideTip(now){
  clearTimeout(_prTipT);
  const hide=()=>['prTip','prTipN'].forEach(i=>{const e=document.getElementById(i);if(e)e.style.display='none';});
  if(now)hide();else _prTipT=setTimeout(hide,180);
}

// N on the Principles page = new principle (only when not typing)
function _prDeleteSel(){
  const all=_prSorted(),gone=all.filter(p=>_prSel.has(String(p.id)));if(!gone.length)return;
  const snap=gone.map(p=>({...p,_r:p.rank}));
  const list=all.filter(p=>!_prSel.has(String(p.id)));_prSel.clear();st.principles=list;const ch=_prRenumber(list);renderPrinciplesPage();
  gone.forEach(p=>{if(!String(p.id).startsWith('l-'))sbReqSilent('DELETE','principles',null,`?id=eq.${p.id}`);});ch.forEach(x=>_prPatch(x,{rank:x.rank}));
  pushUndo(async()=>{
    const cur=_prSorted();snap.sort((a,b)=>a._r-b._r).forEach(r=>{const{_r,...row}=r;cur.splice(Math.min(_r-1,cur.length),0,row);});
    st.principles=cur;_prRenumber(cur);renderPrinciplesPage();
    for(const r of snap){if(String(r.id).startsWith('l-'))continue;const row=st.principles.find(x=>x.id===r.id);if(!row)continue;
      const sv=await sbReq('POST','principles',{title:row.title,subtitle:row.subtitle||undefined,notes:row.notes,focus:!!row.focus,rank:row.rank});if(sv&&sv[0])row.id=sv[0].id;}
    st.principles.forEach(x=>_prPatch(x,{rank:x.rank}));renderPrinciplesPage();
  },gone.length>1?`Deleted ${gone.length} principles`:'Deleted principle');
}
function _prCols(){const c=[...document.querySelectorAll('#prWrap .pr-card')];if(!c.length||_prView!=='cards')return 1;const t=c[0].offsetTop;return Math.max(1,c.filter(x=>x.offsetTop===t).length);}
function _prArrow(e,dir){ // dir: -1/+1 along reading order, ±cols for up/down in grid
  const vis=_prVisibleIds();if(!vis.length)return;
  if(e.metaKey||e.ctrlKey){ // ⌘+Arrow reorders the selected block (not while filtered)
    if(_prFocusOnly||!_prSel.size)return;const all=_prSorted(),n=Math.abs(dir),d=Math.sign(dir);
    for(let k=0;k<n;k++){const idx=all.map((p,i)=>_prSel.has(String(p.id))?i:-1).filter(i=>i>=0);
      if(d<0){if(idx[0]===0)break;idx.forEach(i=>{if(!_prSel.has(String(all[i-1].id))){[all[i-1],all[i]]=[all[i],all[i-1]];}});}
      else{if(idx[idx.length-1]===all.length-1)break;idx.reverse().forEach(i=>{if(!_prSel.has(String(all[i+1].id))){[all[i+1],all[i]]=[all[i],all[i+1]];}});}}
    st.principles=all;const ch=_prRenumber(all);if(ch.length){renderPrinciplesPage();ch.forEach(x=>_prPatch(x,{rank:x.rank}));document.querySelector('.pr-sel')?.scrollIntoView({block:'nearest',behavior:'smooth'});}
    return;}
  const cur=_prAnchor!=null&&vis.includes(_prAnchor)?vis.indexOf(_prAnchor):(dir>0?-1:vis.length);
  const nx=Math.max(0,Math.min(vis.length-1,cur+dir)),id=vis[nx];
  if(!e.shiftKey)_prSel.clear();
  if(e.shiftKey){const a=vis.indexOf(_prAnchor<0?id:_prAnchor);const lo=Math.min(a<0?nx:a,nx),hi=Math.max(a<0?nx:a,nx);_prSel.clear();vis.slice(lo,hi+1).forEach(i=>_prSel.add(i));}
  else{_prSel.add(id);_prAnchor=id;}
  _prPaintSel();document.querySelector(`#prWrap .pr-card[data-id="${CSS.escape(id)}"]`)?.scrollIntoView({block:'nearest',behavior:'smooth'});
}
document.addEventListener('keydown',e=>{
  const pg=document.getElementById('page-principles');if(!pg||!pg.classList.contains('active')||document.getElementById('prModal'))return;
  if(e.target.closest&&e.target.closest('input,textarea,select,[contenteditable="true"]'))return;
  const mod=e.metaKey||e.ctrlKey,k=e.key;
  if(k==='Enter'&&e.target.closest&&e.target.closest('button'))return;
  const eat=()=>{e.preventDefault();e.stopPropagation();};
  if((k==='n'||k==='N')&&!e.altKey){eat();openPrincipleModal();return;}          // N or ⌘N → new
  if(mod&&(k==='a'||k==='A')){eat();_prVisibleIds().forEach(i=>_prSel.add(i));_prPaintSel();return;}
  if(mod&&!/^Arrow/.test(k))return;
  if(k==='Escape'){if(_prSel.size){eat();_prSel.clear();_prPaintSel();}return;}
  if(k==='Delete'||k==='Backspace'){if(_prSel.size){eat();_prDeleteSel();}return;}
  if((k==='e'||k==='E'||k==='Enter')&&_prSel.size){eat();openPrincipleModal([..._prSel][0]);return;}
  if((k==='f'||k==='F')&&_prSel.size){eat();const ps=(st.principles||[]).filter(p=>_prSel.has(String(p.id))),v=!ps.every(p=>p.focus);ps.forEach(p=>{p.focus=v;p.updated_at=new Date().toISOString();_prPatch(p,{focus:v});});renderPrinciplesPage();return;}
  const c=_prCols();
  if(k==='ArrowLeft'||k==='ArrowUp'||k==='ArrowRight'||k==='ArrowDown'){eat();const horiz=k==='ArrowLeft'||k==='ArrowRight';
    const dir=(k==='ArrowLeft'||k==='ArrowUp'?-1:1)*(horiz?1:(_prView==='cards'?c:1));
    if(!horiz||_prView==='cards'||true)_prArrow(e,dir);}
},true);


// ── Overview carousel: starred principles, one at a time, ‹ › to browse; auto-advances; hover = notes ──
let _prCarI=-1,_prCarT=null,_prCarPaused=false;
let _prCarHid=(()=>{try{return localStorage._prCarHidden==='1';}catch(e){return false;}})();
function _prCarSetHidden(b){_prCarHid=!!b;try{localStorage._prCarHidden=b?'1':'';}catch(e){}_prHideTip(1);_prCarRender();}
function _prCarList(){return _prSorted().filter(p=>p.focus);}
function _prCarRender(dir){
  const box=document.getElementById('prCar'),txt=document.getElementById('prCarTxt');if(!box||!txt)return;
  const f=_prCarList();
  document.body.classList.toggle('pr-car-off',_prCarHid&&f.length>0);
  if(!f.length||_prCarHid){box.style.display='none';clearInterval(_prCarT);return;}
  box.style.display='';
  if(_prCarI<0){let sid='';try{sid=localStorage._prCarId||'';}catch(e){}const k=f.findIndex(x=>String(x.id)===sid);_prCarI=k>=0?k:Math.floor(Date.now()/86400000)%f.length;}
  _prCarI=((_prCarI%f.length)+f.length)%f.length;
  const p=f[_prCarI];try{localStorage._prCarId=String(p.id);}catch(e){}
  txt.innerHTML=`<div class="pr-title">${_prHl(p.title)}</div>${p.subtitle?`<div class="pr-sub">${_prHl(p.subtitle)}</div>`:''}`;
  txt.dataset.id=p.id;
  box.classList.toggle('single',f.length<2);
  if(dir){txt.classList.remove('slide-l','slide-r');void txt.offsetWidth;txt.classList.add(dir>0?'slide-l':'slide-r');}
  clearInterval(_prCarT);if(f.length>1)_prCarT=setInterval(()=>{if(!_prCarPaused&&document.getElementById('prCar')&&!document.hidden)_prCarGo(1,1);},20000);
}
function _prCarGo(d){_prCarI+=d;_prCarRender(d);_prHideTip(1);}
function _prCarHover(on){
  _prCarPaused=!!on;
  if(!on){_prHideTip();return;}
  const txt=document.getElementById('prCarTxt'),p=(st.principles||[]).find(x=>String(x.id)===txt.dataset.id);
  if(!p||!p.notes)return;
  clearTimeout(_prTipT);
  const n=_prTipEl('prTipN','pr-tip-notes');
  n.innerHTML=`<div class="pr-title">${_prHl(p.title)}</div><div class="pr-notes">${_prNotesHtml(p.notes)}</div>`;
  n.style.display='block';
  const r=txt.getBoundingClientRect(),w=n.offsetWidth,hh=n.offsetHeight;
  n.style.left=Math.max(8,Math.min(innerWidth-w-8,r.left))+'px';
  n.style.top=Math.max(8,r.top-hh-8)+'px';
}
