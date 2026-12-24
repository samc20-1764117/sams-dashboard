const _dk=()=>document.body.classList.contains('dark');
const _OV=()=>_dk()?OV_DARK:OV;
const _IMP=()=>_dk()?IMP_DARK:IMP;
// ── Render all ─────────────────────────────────────────────────────────────────
function renderAll(){renderOv();if(typeof _prCarRender==="function")_prCarRender();renderWeeklyPage();renderShopFull();renderTravelPage();renderBdayPage();if(typeof renderHolidaysPage==='function')renderHolidaysPage();if(typeof renderIdeasPage==='function')renderIdeasPage();if(typeof renderPrinciplesPage==='function')renderPrinciplesPage();if(typeof renderPupsPage==='function')renderPupsPage();if(typeof renderRecipesPage==='function')renderRecipesPage();if(typeof renderVideosPageKeepScroll==='function'&&activePg==='videos')renderVideosPageKeepScroll();if(typeof renderFinancePage==='function'&&!(document.activeElement&&document.activeElement.closest&&document.activeElement.closest('#page-finance')&&(document.activeElement.isContentEditable||['INPUT','TEXTAREA','SELECT'].includes(document.activeElement.tagName))))renderFinancePage();if(document.getElementById('mModal')?.classList.contains('open'))renderMoCal();if(document.getElementById('recMoModal')?.classList.contains('open'))renderRecMoCal();if(document.getElementById('woModal')?.classList.contains('open'))renderWOModal();save();requestAnimationFrame(applySelHighlight);const m=document.getElementById('main');if(m&&m.style.opacity==='0')m.style.opacity='1';}

// Multi-select helper: when dragging one item type, also move all OTHER selected items to same day
// excludePrefixes: optional array of prefixes to skip (e.g. ['shop-cal-'] when shop handler already moves its own)
function _moveOtherSelected(ds,excludeSid,undos,excludePrefixes){
  if(!selectedTasks.has(excludeSid)||selectedTasks.size<=1)return;
  const wkKey=getWkKey(wkOff);
  [...selectedTasks].forEach(sid=>{
    if(sid===excludeSid)return;
    if(excludePrefixes&&excludePrefixes.some(p=>sid.startsWith(p)))return;
    // WR rules
    if(sid.startsWith('wrrule-virt-')||sid.startsWith('wrrule-')){
      const rid=sid.replace('wrrule-virt-','').replace('wrrule-','');const r=st.wrRules.find(x=>String(x.id)===String(rid));
      if(r){if(!r._dateOverrides)r._dateOverrides={};const prev=r._dateOverrides[wkKey];r._dateOverrides[wkKey]=ds;sbReq('PATCH','wr_recurring_rules',{date_overrides:r._dateOverrides},`?id=eq.${rid}`);
        undos.push(()=>{if(prev!==undefined)r._dateOverrides[wkKey]=prev;else delete r._dateOverrides[wkKey];sbReq('PATCH','wr_recurring_rules',{date_overrides:r._dateOverrides},`?id=eq.${rid}`);});}
      return;
    }
    // WR recurring (legacy wrec)
    if(sid.startsWith('wrec-')){
      const rid=sid.replace('wrec-','');const r=st.recurring.find(x=>String(x.id)===String(rid));
      if(r){if(!r._dateOverrides)r._dateOverrides={};const prev=r._dateOverrides[wkKey];r._dateOverrides[wkKey]=ds;sbReq('PATCH','wr_recurring_rules',{date_overrides:r._dateOverrides},recQs(r.id));
        undos.push(()=>{if(prev!==undefined)r._dateOverrides[wkKey]=prev;else delete r._dateOverrides[wkKey];sbReq('PATCH','wr_recurring_rules',{date_overrides:r._dateOverrides},recQs(r.id));});}
      return;
    }
    // Non-WR recurring
    if(sid.startsWith('rec-virt-')){
      const rid=sid.replace('rec-virt-','');const r=st.recurring.find(x=>String(x.id)===String(rid));
      if(r){if(!r._dateOverrides)r._dateOverrides={};const prev=r._dateOverrides[wkKey];r._dateOverrides[wkKey]=ds;sbReq('PATCH','wr_recurring_rules',{date_overrides:r._dateOverrides},recQs(r.id));
        undos.push(()=>{if(prev!==undefined)r._dateOverrides[wkKey]=prev;else delete r._dateOverrides[wkKey];sbReq('PATCH','wr_recurring_rules',{date_overrides:r._dateOverrides},recQs(r.id));});}
      return;
    }
    // Pup sessions
    if(sid.startsWith('pup-sess-')){
      const sessId=sid.replace('pup-sess-','');const sess=st.pupSessions.find(s=>String(s.id)===String(sessId));
      if(sess){const prev=sess.day_date;sess.day_date=ds;sbReqSilent('PATCH','pup_skill_sessions',{day_date:ds},`?id=eq.${sessId}`);
        undos.push(()=>{sess.day_date=prev;sbReqSilent('PATCH','pup_skill_sessions',{day_date:prev},`?id=eq.${sessId}`);});}
      return;
    }
    // Videos
    if(sid.startsWith('vid-ov-')){
      const vidId=sid.replace('vid-ov-','');
      const prevDs=_vidDayMap()[vidId]||null;
      _vidAssignToDay(vidId,ds);
      undos.push(()=>{if(prevDs)_vidAssignToDay(vidId,prevDs);else _vidUnassignDay(vidId);});
      return;
    }
    // Video steps
    if(sid.startsWith('vidstep-')){
      const m=sid.match(/^vidstep-(.+)-(step_\w+)-(\d{4}-\d{2}-\d{2})$/)||sid.match(/^vidstep-(.+)-(step_\w+)$/);
      if(m){const vidId=m[1],step=m[2],srcDay=m[3]||null;const prevDs=(_vidStepDayMap()[vidId+'::'+step]||{}).ds||null;_vidStepAssignToDay(vidId,step,ds,srcDay||prevDs);
        undos.push(()=>{if(srcDay)_vidStepAssignToDay(vidId,step,srcDay,ds);else if(prevDs)_vidStepAssignToDay(vidId,step,prevDs);else _vidStepUnassign(vidId,step);});}
      return;
    }
    // Shopping
    if(sid.startsWith('shop-cal-')){
      const shopId=sid.replace('shop-cal-','');const s=st.shopping.find(x=>String(x.id)===String(shopId));
      if(s){const prev=s.due_date;s.due_date=ds;sbReqNullable('PATCH','shopping_list',{due_date:ds},`?id=eq.${s.id}`);
        undos.push(()=>{s.due_date=prev;sbReqNullable('PATCH','shopping_list',{due_date:prev||null},`?id=eq.${s.id}`);});}
      return;
    }
    // Regular tasks (fallback — no known prefix)
    const t=st.tasks.find(x=>String(x.id)===sid);
    if(t&&!t._virtual){const prev=t.due_date;t.due_date=ds;localOverrides[sid]={due_date:ds};pendingLocal.add(sid);sbReqNullable('PATCH','tasks',{due_date:ds},`?id=eq.${t.id}`);
      undos.push(()=>{t.due_date=prev;localOverrides[sid]={due_date:prev};pendingLocal.add(sid);sbReqNullable('PATCH','tasks',{due_date:prev},`?id=eq.${t.id}`);});}
  });
}

function _hebBadge(name,wkKey){if(!/\bheb\b/i.test(name||''))return'';const arg=wkKey?`'${wkKey}'`:'';return`<span class="heb-cnt" onclick="event.stopPropagation();openGroceryModal(${arg});"><svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg></span>`}
function _pupBadge(name){if(!/prep pup training/i.test(name||''))return'';return`<span class="pup-link-badge" onclick="event.stopPropagation();if(typeof _openPupFocusModal==='function')_openPupFocusModal(null);" title="Weekly pup skills"><svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg></span>`}
function _recWkNote(r,wkKey){if(!r||!wkKey||!r._dateOverrides)return'';const ov=r._dateOverrides['name::'+wkKey];return(ov&&ov.notes)||'';}
const _LINK_SVG='<svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>';
// Absolute-positioned, hover-revealed (sits left of the .delbtn ✕ in .ti shopping rows — caller must add class="has-link" to the row).
function _shopLinkBadge(link){if(!link)return'';return`<a class="shop-link-badge" href="${escHtml(link)}" target="_blank" rel="noopener" onclick="event.stopPropagation()" title="Open link">${_LINK_SVG}</a>`;}
// Inline, always-visible — sits right after the item name (weekly-cal chips, today list, #wkList).
function _shopLinkBadgeInline(link){if(!link)return'';return`<a class="shop-link-badge-inline" href="${escHtml(link)}" target="_blank" rel="noopener" onclick="event.stopPropagation()" title="Open link">${_LINK_SVG}</a>`;}

function _toggleTodTbCollapse(e){if(e){e.stopPropagation();e.preventDefault();}_todTbCollapsed=!_todTbCollapsed;localStorage.setItem('_todTbCollapsed',_todTbCollapsed?'1':'0');_applyTodTbCollapse();}
function _applyTodTbCollapse(){
  const body=document.querySelector('.tod-tb-body');if(!body)return;
  const _wasCollapsed=body.classList.contains('tb-list-only');
  body.classList.toggle('tb-list-only',_todTbCollapsed);
  // The collapse button lives inside #tbSum (.tb-section), which is itself hidden by CSS when
  // collapsed — the bottom control expands it back, no separate visibility toggle needed here.
  if(_wasCollapsed&&!_todTbCollapsed){
    // The timeblock panel was just unhidden — its height read 0 while hidden, which can leave
    // _syncPX's --hour-h/PX stale. Resync against the now-real size before redrawing blocks.
    requestAnimationFrame(()=>{_syncPX();if(document.getElementById('tbGrid'))renderDayTB();});
  }
}
function renderOv(){
  renderToday();if(document.getElementById("tbGrid"))renderDayTB();renderWkSummary();renderWkCal();renderUnassigned();renderShopOv();renderRecOv();renderKanban();
  renderSummaryMetrics();
  _applyTodTbCollapse();
}
function renderSummaryMetrics(){
  const ds=d2s(getDayDate(dayOff));
  const blocked=st.blocks.filter(b=>b.ds===ds).reduce((s,b)=>s+b.dur,0);
  const _vidStepOvCount=(()=>{if(typeof _vidStepDayMap!=='function')return 0;const m=_vidStepDayMap();let c=0;const seen=new Set();Object.entries(m).forEach(([key,val])=>{const[vidId,step]=key.split('::');const v=(st.videos||[]).find(x=>String(x.id)===String(vidId)&&!x.is_deleted);if(!v||v[step]==='na'||v[step]==='done')return;if(val.ds<ds&&!_vidStepComputeDone(vidId,step,val.ds,val)){c++;seen.add(key+'::'+val.ds);}(val.extraDays||[]).forEach(ed=>{if(ed>=ds)return;const dk=key+'::'+ed;if(seen.has(dk))return;seen.add(dk);if(_vidStepComputeDone(vidId,step,ed,null))return;c++;});});(st.blocks||[]).filter(bl=>bl._vidStepVid&&bl._vidStepName&&bl.ds<ds&&bl._vidStepName!=='step_thumbnail'&&bl._vidStepName!=='step_description').forEach(bl=>{const dayKey=bl._vidStepVid+'::'+bl._vidStepName+'::'+bl.ds;if(seen.has(dayKey))return;seen.add(dayKey);const v=(st.videos||[]).find(x=>String(x.id)===String(bl._vidStepVid)&&!x.is_deleted);if(!v||v[bl._vidStepName]==='na'||v[bl._vidStepName]==='done')return;if(_vidStepComputeDone(bl._vidStepVid,bl._vidStepName,bl.ds,null))return;c++;});return c;})();
  const ovCount=st.tasks.filter(t=>!t.done&&isOv(t.due_date)&&t.category!=='Weekly Goals').length+st.shopping.filter(s=>!s.done&&s.due_date&&isOv(s.due_date)).length+_vidStepOvCount;
  const tpEl=document.getElementById('todPct'),wpEl=document.getElementById('wkPct');
  const el_tp=document.getElementById('smTodayPct'),el_wp=document.getElementById('smWkPct'),el_bl=document.getElementById('smBlocked'),el_ov=document.getElementById('smOverdue');
  if(el_tp&&tpEl)el_tp.textContent=tpEl.textContent||'0%';
  if(el_wp&&wpEl)el_wp.textContent=wpEl.textContent||'0%';
  if(el_bl)el_bl.textContent=blocked?`${Math.floor(blocked/60)}h${blocked%60?' '+blocked%60+'m':''}`:'-';
  if(el_ov){el_ov.textContent=ovCount;el_ov.style.color=ovCount>0?'#ef4444':'var(--text)';}
}

// ── Today tasks: real tasks for today + overdue + virtual recurring for today's DOW ──
function renderToday(){
  if(typeof _vidStepReconstructBlocks==='function')_vidStepReconstructBlocks();
  const dayDate=getDayDate(dayOff),ds=d2s(dayDate);
  const _fullDateStr=dayDate.toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric'});
  document.getElementById('todTitle').textContent=isDateToday(dayDate)?`Today • ${_fullDateStr}`:_fullDateStr;
  const _ovEl=document.getElementById('ovTitle');if(_ovEl)_ovEl.textContent=_fullDateStr;
  const _rsBtn=document.getElementById('todResetSortBtn');
  if(_rsBtn){const _hasOrder=(_dayOrder()[ds]||[]).length>0;_rsBtn.style.display=_hasOrder?'flex':'none';_rsBtn.dataset.ds=ds;}
  const _isToday=dayOff===0;
  const _hdot=document.getElementById('headerDot');if(_hdot)_hdot.style.display='none';
  const _hclk=document.getElementById('liveClock');if(_hclk)_hclk.style.display='none';
  let ts=st.tasks.filter(t=>{
    if(!t.due_date||t.category==='Weekly Goals')return false;
    const tds=t.due_date.split('T')[0];
    if(tds===ds)return true;
    if(dayOff===0&&isOv(t.due_date)&&!t.done)return true;
    return false;
  });
  // Add virtual recurring tasks + travel + birthdays for today
  // Also pull overdue recurring from past weeks (up to 4 weeks back)
  // Include the week containing the viewed day so forward-navigated recurring tasks appear
  const _dayWkKey=dsToWkKey(ds);const _dayWkOff=Math.round((new Date(_dayWkKey+'T00:00:00')-new Date(getWkKey(0)+'T00:00:00'))/(7*86400000));
  const _wkHi=Math.max(0,_dayWkOff);
  const allRecVirt=[];
  for(let w=_wkHi;w>=Math.min(0,_dayWkOff)-4;w--){
    getRecurringWeekTasks(w).forEach(v=>{
      // If this task has been __skip__'d for its occurrence week or any later week up to today, don't show as overdue
      const _rec=st.recurring.find(x=>String(x.id)===String(v._recId));
      if(_rec&&_rec._dateOverrides){for(let sw=w;sw<=0;sw++){if(_rec._dateOverrides[getWkKey(sw)]==='__skip__')return;}}
      // Dedup: same recId+wkKey = same instance; different wkKey = separate instances (e.g. HEB moved cross-week)
      const _dedupKey=v._recId+'::'+(v._wkKey||'');
      const existing=allRecVirt.findIndex(x=>(x._recId+'::'+(x._wkKey||''))===_dedupKey);
      if(existing>=0){
        const ev=allRecVirt[existing];
        const evFuture=!isOv(ev.due_date)&&!ev.done;
        const vFuture=!isOv(v.due_date)&&!v.done;
        // Keep the future/current-week one, skip the overdue past-week one
        if(vFuture&&!evFuture){allRecVirt[existing]=v;}
        // Don't add overdue if future already exists
      } else {allRecVirt.push(v);}
    });
  }
  // Weekly reset tasks pinned to today/overdue via _dateOverrides (look back 4 weeks)
  const _wkKeyNow=getWkKey(wkOff);
  const _wrecSeen=new Set();const wrecToday=[];
  for(let _w=_wkHi;_w>=Math.min(0,_dayWkOff)-4;_w--){const _wkKey=getWkKey(_w);st.recurring.filter(r=>(r.is_weekly_reset===true||r.is_weekly_reset==='true')&&r._dateOverrides&&r._dateOverrides[_wkKey]&&r._dateOverrides[_wkKey]!=='__skip__'&&!(st.wrOverrides||[]).some(o=>String(o.rule_id)===String(r.id)&&o.wk_key===_wkKey&&(o.override_type==='skip'||o.override_type==='move'))&&(r._dateOverrides[_wkKey]===ds||(dayOff===0&&r._dateOverrides[_wkKey]<ds&&r._dateOverrides[_wkKey]>=getWkKey(0)))&&!_wrecSeen.has(r.id+'::'+_wkKey)).forEach(r=>{_wrecSeen.add(r.id+'::'+_wkKey);const _isDone=!!(r._doneByWk&&r._doneByWk[_wkKey]);wrecToday.push({id:'wrec-'+r.id,name:r.name,category:'Recurring',due_date:r._dateOverrides[_wkKey],done:_isDone,_recId:r.id,_virtual:true,_wkKey:_wkKey,_isWrec:true});});}
  // New-style WR rules pinned to today/overdue via _dateOverrides (look back 4 weeks)
  const _wrRulesSeen=new Set();const wrRulesToday=[];
  for(let _w=_wkHi;_w>=Math.min(0,_dayWkOff)-4;_w--){const _wkKey=getWkKey(_w);st.wrRules.filter(r=>r._dateOverrides&&r._dateOverrides[_wkKey]&&r._dateOverrides[_wkKey]!=='__skip__'&&!(st.wrOverrides||[]).some(o=>String(o.rule_id)===String(r.id)&&o.wk_key===_wkKey&&(o.override_type==='skip'||o.override_type==='move'))&&(r._dateOverrides[_wkKey]===ds||(dayOff===0&&r._dateOverrides[_wkKey]<ds&&r._dateOverrides[_wkKey]>=getWkKey(0)&&!isDoneWRRule(r.id,_wkKey)))&&!_wrRulesSeen.has(r.id+'::'+_wkKey)).forEach(r=>{_wrRulesSeen.add(r.id+'::'+_wkKey);const _isDone=isDoneWRRule(r.id,_wkKey);wrRulesToday.push({id:'wrrule-virt-'+r.id,name:r.name,category:'Recurring',due_date:r._dateOverrides[_wkKey],done:_isDone,_ruleId:r.id,_virtual:true,_wkKey:_wkKey,_isWrRule:true});});}
  // Shopping items due today (or overdue when viewing today)
  const shopToday=st.shopping
    .filter(s=>!s.done&&s.due_date&&(s.due_date===ds||(dayOff===0&&isOv(s.due_date))))
    .map(s=>({id:'shop-cal-'+s.id,name:s.name,category:'Shopping',due_date:s.due_date,done:!!s.done,_shopId:s.id,_virtual:true,_type:'shop',store:s.store,link:s.link}));
  const pupSessToday=(st.pupSessions||[])
    .filter(s=>s.day_date===ds||(dayOff===0&&isOv(s.day_date)&&!s.done))
    .map(s=>{const skill=(st.pup_skills||[]).find(x=>String(x.id)===String(s.skill_id));if(!skill)return null;return{id:'pup-sess-'+s.id,name:skill.skill,category:'Recurring',due_date:s.day_date,done:s.done,_pupSessId:s.id,_skillId:s.skill_id,_pup:skill.pup,_virtual:true,_type:'pup'};}).filter(Boolean);
  // Videos assigned to today — auto-move overdue daymap entries and clean up orphaned blocks
  const _vdmToday=_vidDayMap();
  if(dayOff===0){
    let _vdmChanged=false;
    // 1. Move overdue daymap entries to today — but NOT published/done videos (they stay on the day
    //    they were done; auto-moving them dragged finished videos onto today as crossed-out duplicates).
    Object.entries(_vdmToday).forEach(([vid,vds])=>{const _av=(st.videos||[]).find(x=>String(x.id)===String(vid));if(vds&&vds<ds&&!(_av&&_av.status==='published')){_vdmToday[vid]=ds;_vdmChanged=true;}});
    if(_vdmChanged)_vidDayMapSet(_vdmToday);
    // 2. Remove video blocks on wrong days (daymap says X but block is on Y) — skip published videos so
    //    a stale daymap doesn't delete the block on the day they were actually done.
    for(let i=st.blocks.length-1;i>=0;i--){const b=st.blocks[i];if(!b._vidId)continue;const _cbv=(st.videos||[]).find(x=>String(x.id)===String(b._vidId));if(_cbv&&_cbv.status==='published')continue;const mapped=_vdmToday[String(b._vidId)];if(mapped&&b.ds!==mapped){sbDeleteBlock(b.id);st.blocks.splice(i,1);}}
  }
  const _vidStillPending=v=>v.status==='published'&&typeof _vidGroupFullyComplete==='function'&&!_vidGroupFullyComplete(v);
  const _hasTabTask0=vid=>{const m='_vid:'+vid;return st.tasks.some(t=>t.notes&&t.notes.includes(m));};
  const _vidOnTBToday=new Set(st.blocks.filter(b=>b.ds===ds&&b._vidId).map(b=>String(b._vidId)));
  const vidToday=(st.videos||[]).filter(v=>{if(v.is_deleted)return false;const vd=_vdmToday[String(v.id)];if(vd===ds&&v.status!=='published')return true;if(_vidOnTBToday.has(String(v.id)))return true;if(_vidStillPending(v)&&v.post_date===ds&&!_hasTabTask0(v.id))return true;return false;}).map(v=>({id:'vid-ov-'+v.id,name:v.topic||v.title,category:'Videos',due_date:ds,done:v.status==='published',_vidId:v.id,_virtual:true,_type:'vid'}));
  // No auto-move for vidsteps — they stay on their assigned day and show as overdue in today list
  const vidStepToday=dayOff===0?_vidStepTasksForDayWithOverdue(ds):_vidStepTasksForDay(ds);
  const finCancelToday=typeof _finCancelTasksForDate==='function'?_finCancelTasksForDate(ds):[];
  const virtToday=[
    ...allRecVirt.filter(v=>v.due_date===ds||(dayOff===0&&isOv(v.due_date)&&!v.done)),
    ...wrecToday,
    ...wrRulesToday,
    ...shopToday,
    ...pupSessToday,
    ...vidToday,
    ...vidStepToday,
    ...finCancelToday,
    ...getExtrasForDate(ds).map(t=>{
      // Birthday done state: never grey out in today list
      return t;
    })
  ];
  const allToday=[...ts,...virtToday];
  const sorted=sortTasksToday(allToday);
  const _pctItems=sorted.filter(t=>t._type!=='travel'&&t._type!=='holiday');
  const doneCount=_pctItems.filter(t=>t.done&&t._type!=='birthday').length+_pctItems.filter(t=>t._type==='birthday'&&st.blocks.some(b=>b.cat==='Birthday'&&b.title===t.name&&b._done)).length;
  // todBadge removed
  document.getElementById('todPL').textContent=`${doneCount}/${_pctItems.length}`;const _todP=document.getElementById('todPct');if(_todP)_todP.textContent=(_pctItems.length?Math.round(doneCount/_pctItems.length*100):0)+'%';
  document.getElementById('todPB').style.width=_pctItems.length?`${doneCount/_pctItems.length*100}%`:'0%';
  renderTodDonut(doneCount,_pctItems.length);
  const _todDs=ds;
  function _hasTBToday(t){
    if(t._type==='travel')return true;
    if(t._type==='birthday')return st.blocks.some(b=>b.ds===_todDs&&b.cat==='Birthday'&&b.title===t.name);
    if(t._type==='holiday')return true;
    const isOvToday=dayOff===0&&isOv(t.due_date)&&!t.done;
    if(t._shopId)return st.blocks.some(b=>(b.ds===_todDs||isOvToday)&&String(b.shopId)===String(t._shopId));
    if(t._ruleId){
      if(st.blocks.some(b=>(b.ds===_todDs||isOvToday)&&(String(b.ruleId)===String(t._ruleId)||String(b.recId)===String(t._ruleId))))return true;
      const recAutos=getRecAutoTBForDate(_todDs);
      if(recAutos.some(a=>String(a._recId)===String(t._ruleId)))return true;
      if(isOvToday){const ov=getRecAutoTBForDate(t.due_date);if(ov.some(a=>String(a._recId)===String(t._ruleId)))return true;}
      return false;
    }
    if(t._recId){
      if(st.blocks.some(b=>(b.ds===_todDs||isOvToday)&&String(b.recId)===String(t._recId)))return true;
      const recAutos=getRecAutoTBForDate(_todDs);
      if(recAutos.some(a=>String(a._recId)===String(t._recId)))return true;
      if(isOvToday){const ov=getRecAutoTBForDate(t.due_date);if(ov.some(a=>String(a._recId)===String(t._recId)))return true;}
      return false;
    }
    if(t._type==='vidstep'){
      return st.blocks.some(b=>b.ds===_todDs&&String(b._vidStepVid)===String(t._vidId)&&b._vidStepName===t._vidStep);
    }
    if(t._vidId)return st.blocks.some(b=>(b.ds===_todDs||isOvToday)&&String(b._vidId)===String(t._vidId));
    if(t._type==='pup')return st.blocks.some(b=>(b.ds===_todDs||isOvToday)&&String(b._pupSessId)===String(t._pupSessId));
    if(t._type==='fin-cancel')return st.blocks.some(b=>(b.ds===_todDs||isOvToday)&&String(b._finCancelSubId)===String(t._subId));
    if(!t._virtual)return st.blocks.some(b=>(b.ds===_todDs||isOvToday)&&String(b.taskId)===String(t.id));
    return true;
  }
  const _todListEl=document.getElementById('todList');
  // One-time delegated drag tracking for in-list reorder — the container element survives across
  // renders (only its innerHTML is replaced below), so this only needs attaching once, like
  // #shopOv's own drag setup. See _todDragRowId / dropOnTodayList for the actual reorder logic.
  if(_todListEl&&!_todListEl._reorderSetup){
    _todListEl._reorderSetup=true;
    _todListEl.addEventListener('dragstart',e=>{const row=e.target.closest('.ti[id^="ti-"]');_todDragRowId=row?row.id.slice(3):null;});
    _todListEl.addEventListener('dragend',()=>{_todDragRowId=null;const ph=_todListEl.querySelector('.tod-list-ph');if(ph)ph.remove();});
    _todListEl.addEventListener('dragover',e=>{
      if(!_todDragRowId)return;
      e.preventDefault();
      let ph=_todListEl.querySelector('.tod-list-ph');
      if(!ph){ph=document.createElement('div');ph.className='tod-list-ph';_todListEl.appendChild(ph);}
      const rows=[..._todListEl.querySelectorAll('.ti[id^="ti-"]')].filter(r=>r.id!=='ti-'+_todDragRowId);
      let inserted=false;
      for(const r of rows){const rc=r.getBoundingClientRect();if(e.clientY<rc.top+rc.height/2){_todListEl.insertBefore(ph,r);inserted=true;break;}}
      if(!inserted){if(rows.length)rows[rows.length-1].after(ph);else _todListEl.appendChild(ph);}
    });
    _todListEl.addEventListener('dragleave',e=>{if(_todDragRowId&&!_todListEl.contains(e.relatedTarget)){const ph=_todListEl.querySelector('.tod-list-ph');if(ph)ph.remove();}});
  }
  _todListEl.innerHTML=sorted.map(t=>{
    const arr=!t.done&&!_hasTBToday(t);
    return t._type==='travel'||t._type==='birthday'||t._type==='holiday'?tRowExtra(t):t._type==='vid'?tRowVidVirt(t,arr):t._type==='vidstep'?tRowVidStepVirt(t,arr):t._type==='fin-cancel'?tRowFinCancel(t,arr):t._type==='shop'?tRowShopVirt(t,true,arr,true):t._type==='pup'?tRowPupSess(t,true,arr):t._virtual?tRowTodayVirt(t,arr,true):tRow(t,{cat:true,catDot:true,drag:true,noDate:true,tbArrow:arr,noColor:true});
  }).join('');
  updateOvBanner();
  renderPupSkillsHighlight();
  renderHabitsHighlight();
  _attachListRubberBand(document.getElementById('todList'));
  _attachTBEdgeRubberBand();
  _attachWkcRubberBand();
  requestAnimationFrame(()=>_updateOverflowBadge(document.getElementById('todList')));
}
function _updateOverflowBadge(el){
  if(!el)return;
  const existing=el.querySelector('.wkc-more-badge');
  if(existing)existing.remove();
  if(el.scrollHeight<=el.clientHeight+1)return;
  const items=el.querySelectorAll('.ti,.chip');
  let hidden=0;
  const bottom=el.scrollTop+el.clientHeight;
  items.forEach(c=>{if(c.offsetTop+c.offsetHeight/2>bottom)hidden++;});
  if(hidden<=0)return;
  const badge=document.createElement('div');badge.className='wkc-more-badge';
  const pill=document.createElement('span');pill.textContent='+'+hidden+' more';
  pill.onclick=e=>{e.stopPropagation();el.scrollTo({top:el.scrollHeight,behavior:'smooth'});};
  badge.appendChild(pill);
  el.appendChild(badge);
  if(!el._overflowBound){el._overflowBound=true;el.addEventListener('scroll',()=>_updateOverflowBadge(el));}
}
// ── Pup Skills Highlight ───────────────────────────────────────────────────────
let _donutInited=false;
let _donutWas100=false;
function launchDonutConfetti(){
  const arc=document.getElementById('_donutArc');if(!arc)return;
  const svg=arc.closest('svg');
  const rect=svg.getBoundingClientRect();
  const ox=rect.left+rect.width/2, oy=rect.top+rect.height/2;
  // donut dance — single <g> per limb, line drawn in absolute SVG coords,
  // transformOrigin set to exact pivot so rotation stays anchored to ring.
  const NS='http://www.w3.org/2000/svg';
  const lc='#22c55e',lw='2.8';
  function makeLimb(cls,tx,ty,dx,dy){
    const g=document.createElementNS(NS,'g');
    g.classList.add(cls);
    g.style.transformOrigin=`${tx}px ${ty}px`;
    const line=document.createElementNS(NS,'line');
    line.setAttribute('x1',String(tx));line.setAttribute('y1',String(ty));
    line.setAttribute('x2',String(tx+dx));line.setAttribute('y2',String(ty+dy));
    line.setAttribute('stroke',lc);line.setAttribute('stroke-width',lw);
    line.setAttribute('stroke-linecap','round');
    const dot=document.createElementNS(NS,'circle');
    dot.setAttribute('cx',String(tx+dx));dot.setAttribute('cy',String(ty+dy));
    dot.setAttribute('r','3');dot.setAttribute('fill',lc);
    g.appendChild(line);g.appendChild(dot);
    return g;
  }
  function makeEye(cx,cy){
    const g=document.createElementNS(NS,'g');
    const w=document.createElementNS(NS,'circle');w.setAttribute('cx',String(cx));w.setAttribute('cy',String(cy));w.setAttribute('r','3.8');w.setAttribute('fill','white');
    const p=document.createElementNS(NS,'circle');p.setAttribute('cx',String(cx+0.7));p.setAttribute('cy',String(cy+0.8));p.setAttribute('r','2.3');p.setAttribute('fill','#1a1a1a');
    const s=document.createElementNS(NS,'circle');s.setAttribute('cx',String(cx+1.8));s.setAttribute('cy',String(cy-0.4));s.setAttribute('r','0.9');s.setAttribute('fill','white');
    g.appendChild(w);g.appendChild(p);g.appendChild(s);
    return g;
  }
  // Positions on the ring (r=22 from center 28,28):
  // right arm: 4 o'clock → (47,39), endpoint up-right (raised)
  // left arm:  8 o'clock → (9,39),  endpoint down-left (hanging)
  // legs: 5 o'clock → (39,47) and 7 o'clock → (17,47)
  const armR=makeLimb('d-arm-r',47,39, 11,-12);
  const armL=makeLimb('d-arm-l', 9,39,-11, 10);
  const legR=makeLimb('d-leg-r',39,47,  5, 13);
  const legL=makeLimb('d-leg-l',17,47, -5, 13);
  // eyes at ~10 o'clock and ~2 o'clock on the ring
  const eyeL=makeEye(20,8);
  const eyeR=makeEye(36,8);
  svg.style.overflow='visible';
  svg.classList.add('donut-dancing');
  [armR,armL,legR,legL,eyeL,eyeR].forEach(el=>svg.appendChild(el));
  setTimeout(()=>{
    svg.classList.remove('donut-dancing');
    svg.style.overflow='';
    [armR,armL,legR,legL,eyeL,eyeR].forEach(el=>el.remove());
  },3000);
  // sprinkles
  const colors=['#ffffff','#22c55e','#4ade80','#bbf7d0','#ffffff','#16a34a'];
  for(let i=0;i<42;i++){
    const delay=(Math.random()*150).toFixed(0)+'ms';
    const el=document.createElement('span');
    el.className='confetti-particle';
    // bias angle downward: more particles in lower half
    const angle=(Math.random()*360)*(Math.PI/180);
    const dist=60+Math.random()*90;
    const cx=Math.cos(angle)*dist;
    const cy=Math.sin(angle)*dist+20; // +20 pulls center of spread down
    const cr=(Math.random()-0.5)*600;
    const cd=(1.0+Math.random()*0.7).toFixed(2)+'s';
    const w=(2+Math.random()*3).toFixed(1)+'px';
    const h=(6+Math.random()*8).toFixed(1)+'px';
    const color=colors[Math.floor(Math.random()*colors.length)];
    el.style.cssText=`--cx:${cx.toFixed(1)}px;--cy:${cy.toFixed(1)}px;--cr:${cr.toFixed(1)}deg;--cd:${cd};--delay:${delay};left:${ox}px;top:${oy}px;width:${w};height:${h};background:${color};border-radius:2px;`;
    document.body.appendChild(el);
    setTimeout(()=>el.remove(), 2000);
  }
}
let _donutPctShown=0,_donutPctRaf=null;
function _donutTickPct(to,dur){
  const pEl=document.getElementById('_donutPct');if(!pEl)return;
  if(_donutPctRaf){cancelAnimationFrame(_donutPctRaf);_donutPctRaf=null;}
  const from=_donutPctShown;
  if(to===from){pEl.textContent=to+'%';return;}
  const start=performance.now();
  const step=now=>{
    const k=Math.min(1,(now-start)/dur);
    const v=Math.round(from+(to-from)*(1-Math.pow(1-k,3)));
    _donutPctShown=v;pEl.textContent=v+'%';
    if(k<1)_donutPctRaf=requestAnimationFrame(step);else _donutPctRaf=null;
  };
  _donutPctRaf=requestAnimationFrame(step);
}
function renderTodDonut(done,total){
  const wrap=document.getElementById('todProgressDonut');if(!wrap)return;
  if(!total){wrap.style.display='none';_donutInited=false;_donutWas100=false;_donutPctShown=0;return;}
  wrap.style.display='flex';
  const C=2*Math.PI*22;
  const arc=document.getElementById('_donutArc');
  const pEl=document.getElementById('_donutPct');
  const fEl=document.getElementById('_donutFrac');
  const pct=done/total;
  // Deliberately NOT data-tip — that attribute name is watched by the global cursor-following
  // tooltip (core.js "UI Tooltip"), which would show a SECOND tooltip alongside this one's own
  // fixed-position ::after below. data-donut-tip keeps this one exclusive to the CSS rule below.
  wrap.dataset.donutTip=Math.round(pct*100)+'% complete';
  const _svgEl=wrap.querySelector('svg');
  if(_svgEl){
    // getBoundingClientRect, not offsetLeft: offsetLeft is relative to whatever offsetParent the
    // browser picks, which doesn't reliably match #todProgressDonut itself (the box the ::after
    // tooltip actually positions against) across the collapsed/expanded layout modes — that
    // mismatch was pushing the tooltip way off to the left instead of centering it.
    const _wrapR=wrap.getBoundingClientRect(),_svgR=_svgEl.getBoundingClientRect();
    wrap.style.setProperty('--tip-left',((_svgR.left-_wrapR.left)+_svgR.width/2)+'px');
  }
  _donutTickPct(Math.round(pct*100),_donutInited?450:900);
  if(fEl)fEl.textContent=`${done}/${total}`;
  const lbEl=document.getElementById('_donutLabel');
  if(lbEl){const dd=getDayDate(dayOff);lbEl.textContent=isDateToday(dd)?'done today':'done '+dd.toLocaleDateString('en-US',{month:'short',day:'numeric'});}
  if(!arc)return;
  const isNow100=pct>=1;
  if(!_donutInited){
    _donutInited=true;
    if(isNow100)_donutWas100=true;
    arc.style.transition='none';
    arc.setAttribute('stroke-dasharray',`0 ${C}`);
    const svg=arc.closest('svg');if(svg)svg.classList.remove('donut-glow');
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      arc.style.transition='stroke-dasharray .9s cubic-bezier(.4,0,.2,1)';
      arc.setAttribute('stroke-dasharray',`${pct*C} ${C}`);
      if(isNow100&&!_donutWas100){_donutWas100=true;setTimeout(launchDonutConfetti,950);}
    }));
  } else {
    arc.style.transition='stroke-dasharray .45s cubic-bezier(.4,0,.2,1)';
    arc.setAttribute('stroke-dasharray',`${pct*C} ${C}`);
    if(isNow100&&!_donutWas100){_donutWas100=true;setTimeout(launchDonutConfetti,500);}
  }
  if(!isNow100)_donutWas100=false;
}
// Today-list "check off B → select C": checking off the currently-selected row leaves
// its id in `selectedTasks`, and since done items sort to the bottom, the highlight just
// follows it down there instead of advancing to what was the next item. Snapshot the next
// row's id on mousedown — BEFORE the checkbox's own onchange handler re-renders and
// reshuffles the list — then apply it once the dust settles in the change listener below.
let _todNextAfterCheck=null;
document.addEventListener('mousedown',e=>{
  const chk=e.target;
  if(!(chk instanceof HTMLInputElement)||!chk.classList.contains('chk'))return;
  _todNextAfterCheck=null;
  if(chk.checked)return; // only care about the about-to-be-CHECKED-OFF case, not unchecking
  const row=chk.closest('.ti');const rid=row&&row.id;if(!rid)return;
  const container=document.getElementById('todList');
  if(!container||!row.closest('#todList'))return;
  const sid=rid.slice(3);
  if(lastSelectedId!==sid&&!selectedTasks.has(sid))return; // wasn't the selected row — leave selection alone
  const rows=[...container.querySelectorAll('.ti[id^="ti-"]')];
  const idx=rows.indexOf(row);
  const next=idx>-1?rows[idx+1]:null;
  _todNextAfterCheck=next?next.id.slice(3):null;
});
// Checkbox pop + strikethrough draw on completion (overview rows with ids).
// Runs after the inline onchange handler has re-rendered, so it animates the fresh node.
document.addEventListener('change',e=>{
  const chk=e.target;
  if(!(chk instanceof HTMLInputElement)||!chk.classList.contains('chk'))return;
  const row=chk.closest('.ti');const rid=row&&row.id;if(!rid)return;
  const fresh=document.getElementById(rid);
  if(!fresh||!fresh.closest('#page-overview'))return;
  const wrap=fresh.querySelector('.chk-wrap');
  if(wrap){wrap.classList.add('chk-pop');setTimeout(()=>wrap.classList.remove('chk-pop'),320);}
  if(chk.checked&&fresh.classList.contains('done')){
    fresh.classList.add('just-done');
    setTimeout(()=>fresh.classList.remove('just-done'),360);
  }
  if(chk.checked&&_todNextAfterCheck){
    const nextId=_todNextAfterCheck;_todNextAfterCheck=null;
    const container=document.getElementById('todList');
    const nextRow=document.getElementById('ti-'+nextId);
    if(container&&nextRow){
      selectedTasks.clear();selectedTasks.add(nextId);lastSelectedId=nextId;_lastSelSurface='todList';
      applySelHighlight();
      _shopScrollTo(container,nextRow);
    }
  }else if(chk.checked){_todNextAfterCheck=null;}
});
function _pupWkMonday(off=0){const{mon}=getWkBounds(off);return d2s(mon);}
function _pupWkFocusIds(pup,off=0){
  const wkStart=_pupWkMonday(off);
  return(st.pupWeeklyFocus||[]).filter(f=>f.week_start===wkStart).map(f=>String(f.skill_id)).filter(sid=>{
    const sk=(st.pup_skills||[]).find(x=>String(x.id)===sid);
    return sk&&sk.pup===pup&&sk.stage!=='Mastered';
  });
}
function _pupWkFocusSkills(pup,off=0){
  const ids=_pupWkFocusIds(pup,off);
  return ids.map(sid=>(st.pup_skills||[]).find(x=>String(x.id)===sid)).filter(Boolean);
}
function _pupWkSessions(skillId){
  const{mon,sun}=getWkBounds(wkOff);
  const monDs=d2s(mon),sunDs=d2s(sun);
  return(st.pupSessions||[]).filter(s=>String(s.skill_id)===String(skillId)&&s.day_date>=monDs&&s.day_date<=sunDs);
}
async function addPupWeeklyFocus(skillId,off=0){
  const wkStart=_pupWkMonday(off);
  if((st.pupWeeklyFocus||[]).some(f=>String(f.skill_id)===String(skillId)&&f.week_start===wkStart))return;
  const tmp='pwf-tmp-'+Date.now();
  st.pupWeeklyFocus.push({id:tmp,skill_id:String(skillId),week_start:wkStart});
  save();renderPupSkillsHighlight();renderToday();renderWkCal();
  const sv=await sbReqSilent('POST','pup_weekly_focus',{skill_id:String(skillId),week_start:wkStart});
  if(sv&&sv[0]){const i=st.pupWeeklyFocus.findIndex(f=>f.id===tmp);if(i>-1)st.pupWeeklyFocus[i]=sv[0];}
  save();
}
async function removePupWeeklyFocus(skillId,off=0){
  const wkStart=_pupWkMonday(off);
  const rec=(st.pupWeeklyFocus||[]).find(f=>String(f.skill_id)===String(skillId)&&f.week_start===wkStart);
  if(!rec)return;
  st.pupWeeklyFocus=st.pupWeeklyFocus.filter(f=>f!==rec);
  save();renderPupSkillsHighlight();renderToday();renderWkCal();
  if(!String(rec.id).startsWith('pwf-tmp-'))sbReqSilent('DELETE','pup_weekly_focus',null,`?id=eq.${rec.id}`);
}
let _pupWkFocusSeeding=new Set();
async function seedPupWeeklyFocus(off=0){
  const wkStart=_pupWkMonday(off);
  if(_pupWkFocusSeeding.has(wkStart))return;
  const existing=(st.pupWeeklyFocus||[]).filter(f=>f.week_start===wkStart);
  if(existing.length)return;
  _pupWkFocusSeeding.add(wkStart);
  // Inherit from previous week; fall back to focus skills if no previous week
  const prevWkStart=_pupWkMonday(off-1);
  const prevFocus=(st.pupWeeklyFocus||[]).filter(f=>f.week_start===prevWkStart);
  const skillIds=prevFocus.length
    ?prevFocus.map(f=>String(f.skill_id)).filter(sid=>{const sk=(st.pup_skills||[]).find(x=>String(x.id)===sid);return sk&&sk.stage!=='Mastered';})
    :(st.pup_skills||[]).filter(s=>(s.focus===true||s.focus==='true')&&s.stage!=='Mastered').map(s=>String(s.id));
  for(const sid of skillIds){
    const tmp='pwf-tmp-'+Date.now()+'-'+sid;
    st.pupWeeklyFocus.push({id:tmp,skill_id:sid,week_start:wkStart});
    sbReqSilent('POST','pup_weekly_focus',{skill_id:sid,week_start:wkStart}).then(sv=>{
      if(sv&&sv[0]){const i=st.pupWeeklyFocus.findIndex(f=>f.id===tmp);if(i>-1)st.pupWeeklyFocus[i]=sv[0];}
      save();
    });
  }
  save();
  _pupWkFocusSeeding.delete(wkStart);
}
const _PUP_EYE_OFF='<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>';
const _PUP_EYE='<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>';
function _pupHiddenTiles(){try{return JSON.parse(localStorage._pupHiddenTiles||'[]');}catch(e){return[];}}
function _setPupTileHidden(pup,hidden){let arr=_pupHiddenTiles().filter(p=>p!==pup);if(hidden)arr.push(pup);localStorage._pupHiddenTiles=JSON.stringify(arr);renderPupSkillsHighlight();}
function renderPupSkillsHighlight(){
  const wrap=document.getElementById('pupSkillsHighlight');if(!wrap)return;
  // Rebuilding the rows below destroys the currently-hovered .ti element (if any) without firing
  // its mouseleave — happens on the 30s background sync poll while the mouse sits still over a
  // row — which orphaned the tooltip open forever showing stale comments. Force-hide up front so
  // every re-render starts clean; a genuine hover will just re-show it via a fresh mouseenter.
  clearTimeout(_pupTipTimer);const _pupTip=document.getElementById('_pupSkillTip');if(_pupTip)_pupTip.style.display='none';
  seedPupWeeklyFocus(wkOff);
  const mochiSkills=_pupWkFocusSkills('Mochi',wkOff);
  const sunnySkills=_pupWkFocusSkills('Sunny',wkOff);
  if(!mochiSkills.length&&!sunnySkills.length){wrap.innerHTML='';wrap.style.cssText='display:none';return;}
  const _hidden=_pupHiddenTiles();
  wrap.style.cssText='display:flex;gap:7px;margin:7px 0 7px 11px;flex-shrink:0';
  const mkChip=pup=>`<div class="pup-restore-chip" onclick="_setPupTileHidden('${pup}',false)" title="Show ${pup}">${_PUP_EYE}<span>${pup}</span></div>`;
  const mkTile=(pup,skills,accentColor)=>{
    const wkDoneTotal=skills.reduce((a,s)=>a+_pupWkDone(s.id),0);
    const wkSessTotal=skills.reduce((a,s)=>a+_pupWkSessTotal(s.id),0);
    const pct=wkSessTotal?Math.round(wkDoneTotal/wkSessTotal*100):0;
    const sorted=[...skills].sort((a,b)=>{
      const aHasDone=_pupWkDone(a.id)>0?1:0;
      const bHasDone=_pupWkDone(b.id)>0?1:0;
      return aHasDone-bHasDone;
    });
    const rows=sorted.map(s=>{
      const doneC=_pupWkDone(s.id);
      const total=_pupWkSessTotal(s.id);
      const hasDoneThisWk=doneC>0;
      return`<div class="ti" draggable="true" style="${hasDoneThisWk?'opacity:.35':''}" ondragstart="dragId='pupskill::${s.id}';event.dataTransfer.effectAllowed='copy';this.style.opacity='.4';document.body.classList.add('body-dragging');showWkcEdges(true);" ondragend="this.style.opacity='';document.body.classList.remove('body-dragging');showWkcEdges(false);" ondblclick="openPupEditModal('${s.id}')" onmouseenter="showPupSkillTip(this,'${s.id}')" onmouseleave="hidePupSkillTip()">
        <span class="tn" style="color:var(--muted);font-size:9px;font-weight:500">${escHtml(s.skill)}</span>
        <span class="vid-num" onclick="event.stopPropagation();openPupCountEdit('${s.id}',this)" title="Session details" style="font-size:8px;font-weight:600;color:var(--muted);flex-shrink:0;cursor:pointer;margin-left:auto">${doneC}/${total}</span>
      </div>`;
    }).join('');
    const dk=_dk();
    const progressBar=`<div style="height:3px;background:${dk?'rgba(255,255,255,.06)':'rgba(0,0,0,.06)'};margin:4px 10px 3px;border-radius:2px;overflow:hidden"><div style="height:100%;width:${pct}%;background:rgba(16,185,129,.7);border-radius:2px;transition:width .3s"></div></div>`;
    return`<div class="pup-tile" style="flex:1;display:flex;flex-direction:column;background:${dk?'rgba(255,255,255,.03)':'rgba(255,255,255,.55)'};border:1px solid ${dk?'rgba(255,255,255,.06)':'rgba(210,205,228,.3)'};border-radius:12px;padding:6px 0 5px;overflow:hidden;box-shadow:${dk?'none':'inset 0 1px 3px rgba(0,0,0,.04)'}">
      <div style="display:flex;align-items:center;padding:0 10px 2px;gap:4px">
        <span style="font-size:9px;font-weight:700;color:var(--muted);letter-spacing:.03em">${pup}</span>
        <span onclick="event.stopPropagation();openPupFocusPicker('${pup}')" style="cursor:pointer;font-size:7px;color:var(--muted);opacity:.4;line-height:1;margin-left:1px" title="Edit ${pup}'s skills for this week">✎</span>
        <span class="vid-num" style="font-size:8px;font-weight:600;color:var(--muted);margin-left:auto">${wkDoneTotal}/${wkSessTotal}</span>
        <span class="pup-tile-hide" onclick="event.stopPropagation();_setPupTileHidden('${pup}',true)" title="Hide ${pup}">${_PUP_EYE_OFF}</span>
      </div>
      ${rows}
      <div style="flex:1"></div>
      ${progressBar}
    </div>`;
  };
  let html='',anyTile=false;
  if(sunnySkills.length){if(_hidden.includes('Sunny'))html+=mkChip('Sunny');else{html+=mkTile('Sunny',sunnySkills,'#d4a017');anyTile=true;}}
  if(mochiSkills.length){if(_hidden.includes('Mochi'))html+=mkChip('Mochi');else{html+=mkTile('Mochi',mochiSkills,'#a78bfa');anyTile=true;}}
  wrap.innerHTML=html;
  wrap.style.flex=anyTile?'1':'0 0 auto';
  if(!wrap._dblBound){wrap._dblBound=true;wrap.addEventListener('dblclick',e=>{if(!e.target.closest('.ti'))_openPupFocusModal(null);});}
}
function openPupFocusPicker(pup){_openPupFocusModal(pup);}
let _pfpWkOff=0;
function _pfpClose(){const ov=document.getElementById('_pupFocusPicker');if(ov)ov.classList.remove('open');if(window._pfpKeyFn){document.removeEventListener('keydown',window._pfpKeyFn);window._pfpKeyFn=null;}}
function _pfpShiftWk(dir){
  _pfpWkOff+=dir;
  const ov=document.getElementById('_pupFocusPicker');if(!ov)return;
  _pfpRenderContent(ov.querySelector('.modal'));
}
function _pfpWkLabel(){return _pfpWkOff===0?'This Week':(_pfpWkOff>0?`+${_pfpWkOff} wks`:`${Math.abs(_pfpWkOff)}w ago`);}
function _pfpWkRange(){const m=new Date(_pupWkMonday(_pfpWkOff)+'T12:00:00');return m.toLocaleDateString('en-US',{month:'short',day:'numeric'})+' – '+(new Date(m.getTime()+6*86400000)).toLocaleDateString('en-US',{month:'short',day:'numeric'});}
function _openPupFocusModal(onlyPup){
  _pfpWkOff=wkOff;
  let ov=document.getElementById('_pupFocusPicker');
  if(!ov){
    ov=document.createElement('div');ov.id='_pupFocusPicker';ov.className='overlay';
    ov.onclick=e=>{if(e.target===ov)_pfpClose();};
    const modal=document.createElement('div');modal.className='modal';
    modal.style.cssText='padding:14px 16px 12px;min-width:480px;max-width:580px;max-height:75vh;overflow-y:auto';
    if(onlyPup)modal.style.cssText='padding:14px 16px 12px;min-width:260px;max-width:320px;max-height:75vh;overflow-y:auto';
    modal.dataset.onlyPup=onlyPup||'';
    ov.appendChild(modal);document.body.appendChild(ov);
  }
  const modal=ov.querySelector('.modal');
  modal.dataset.onlyPup=onlyPup||'';
  if(onlyPup){modal.style.minWidth='260px';modal.style.maxWidth='320px';}
  else{modal.style.minWidth='480px';modal.style.maxWidth='580px';}
  _pfpRenderContent(modal);
  requestAnimationFrame(()=>ov.classList.add('open'));
  // Keyboard handler
  if(window._pfpKeyFn)document.removeEventListener('keydown',window._pfpKeyFn);
  window._pfpKeyFn=e=>{
    if(!document.getElementById('_pupFocusPicker')?.classList.contains('open'))return;
    const inInput=e.target.matches('input,textarea,select,[contenteditable]');
    if(e.key==='Escape'){e.preventDefault();_pfpClose();return;}
    if(e.key==='Enter'&&!inInput){e.preventDefault();_pfpClose();return;}
    if(e.key==='ArrowLeft'&&!inInput){e.preventDefault();_pfpShiftWk(-1);return;}
    if(e.key==='ArrowRight'&&!inInput){e.preventDefault();_pfpShiftWk(1);return;}
    if(e.key==='t'&&!inInput){e.preventDefault();_pfpWkOff=0;const ov=document.getElementById('_pupFocusPicker');if(ov)_pfpRenderContent(ov.querySelector('.modal'));return;}
  };
  document.addEventListener('keydown',window._pfpKeyFn);
}
function _pfpRenderContent(modal){
  const onlyPup=modal.dataset.onlyPup||null;
  const pups=onlyPup?[onlyPup]:['Mochi','Sunny'];
  seedPupWeeklyFocus(_pfpWkOff);
  const wide=pups.length>1;
  const arrowBtn='cursor:pointer;font-size:14px;color:var(--muted);padding:2px 6px;border-radius:6px;user-select:none;line-height:1';
  modal.innerHTML=`<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px">
    <span onclick="_pfpShiftWk(-1)" style="${arrowBtn}" title="Previous week (←)">‹</span>
    <div style="text-align:center;flex:1">
      <div style="font-size:13px;font-weight:700;color:var(--text)">Weekly Skills</div>
      <div style="font-size:10px;color:var(--muted)">${_pfpWkLabel()} · ${_pfpWkRange()}</div>
    </div>
    <span onclick="_pfpShiftWk(1)" style="${arrowBtn}" title="Next week (→)">›</span>
  </div>
  <div style="display:${wide?'grid':'block'};grid-template-columns:1fr 1fr;gap:10px" id="_pfpCols"></div>`;
  const colsEl=modal.querySelector('#_pfpCols');
  pups.forEach(pup=>{
    const col=document.createElement('div');col.dataset.pup=pup;
    const themeBg=pup==='Mochi'?'rgba(139,92,246,0.06)':'rgba(251,191,36,0.07)';
    const themeBorder=pup==='Mochi'?'rgba(139,92,246,0.15)':'rgba(251,191,36,0.2)';
    const accentColor=pup==='Mochi'?'#8b5cf6':'#d97706';
    col.style.cssText=`background:${themeBg};border:1px solid ${themeBorder};border-radius:12px;padding:8px 10px;display:flex;flex-direction:column;gap:2px`;
    col.innerHTML=`<div style="font-size:10px;font-weight:700;color:${accentColor};letter-spacing:.04em;margin-bottom:4px">${pup}</div>
      <div class="_pfpSkills"></div>
      <div style="margin-top:6px;border-top:1px solid ${themeBorder};padding-top:6px">
        <input type="text" placeholder="Add new skill…" class="_pfpNewInput" data-pup="${pup}" style="width:100%;padding:4px 7px;border:1px solid var(--subtle);border-radius:6px;font-size:10px;background:var(--bg);color:var(--text);box-sizing:border-box">
      </div>`;
    colsEl.appendChild(col);
    _pfpRenderCol(pup,col);
  });
  // New skill inputs
  colsEl.querySelectorAll('._pfpNewInput').forEach(inp=>{
    inp.addEventListener('keydown',async e=>{
      if(e.key!=='Enter')return;
      e.stopPropagation();
      const val=inp.value.trim();if(!val)return;
      const pup=inp.dataset.pup;inp.value='';
      let skill=(st.pup_skills||[]).find(s=>s.pup===pup&&s.skill.toLowerCase()===val.toLowerCase());
      if(!skill){
        const tmp='ps-tmp-'+Date.now();
        skill={id:tmp,pup,skill:val,stage:'Learning',focus:false};
        st.pup_skills.push(skill);save();
        const sv=await sbReqSilent('POST','pup_skills',{pup,skill:val,stage:'Learning',focus:false});
        if(sv&&sv[0]){const i=st.pup_skills.findIndex(s=>s.id===tmp);if(i>-1)st.pup_skills[i]=sv[0];skill=st.pup_skills[i];}
        save();
      }
      await addPupWeeklyFocus(skill.id,_pfpWkOff);
      const col=colsEl.querySelector(`[data-pup="${pup}"]`);
      if(col)_pfpRenderCol(pup,col);
      renderPupSkillsHighlight();renderToday();renderWkCal();
    });
  });
}
function _pfpRenderCol(pup,col){
  if(!col)col=document.querySelector(`#_pfpCols [data-pup="${pup}"]`);if(!col)return;
  const listEl=col.querySelector('._pfpSkills');
  const allSkills=(st.pup_skills||[]).filter(s=>s.pup===pup&&s.stage!=='Mastered').sort((a,b)=>(a.skill||'').localeCompare(b.skill||''));
  const curIds=_pupWkFocusIds(pup,_pfpWkOff);
  const active=allSkills.filter(s=>curIds.includes(String(s.id)));
  const inactive=allSkills.filter(s=>!curIds.includes(String(s.id)));
  const accentHex=pup==='Mochi'?'#8b5cf6':'#d97706';
  const renderSkill=(s,checked)=>{
    const sid=String(s.id);
    const done=_pupWkDone(sid,_pfpWkOff);const total=_pupWkSessTotal(sid,_pfpWkOff);
    const countStr=checked&&(done||total)?`<span class="vid-num" style="font-size:8px;font-weight:600;color:var(--muted);margin-left:auto;flex-shrink:0">${done}/${total}</span>`:'';
    return`<div style="display:flex;align-items:center;gap:6px;padding:3px 4px;border-radius:6px;${checked?`background:${_dk()?'rgba(255,255,255,.06)':'rgba(255,255,255,.7)'};border:1px solid ${_dk()?'rgba(255,255,255,.06)':'rgba(210,205,228,.2)'};margin-bottom:2px`:'opacity:.55;margin-bottom:1px'}" ondblclick="event.stopPropagation();openPupEditModal('${sid}')">
      <input type="checkbox" ${checked?'checked':''} onchange="_pfpToggle('${sid}','${pup}',this.checked)" style="width:12px;height:12px;accent-color:${accentHex};cursor:pointer;flex-shrink:0">
      <span style="font-size:10px;color:var(--text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escHtml(s.skill)}</span>
      ${countStr}
    </div>`;
  };
  let html='';
  if(active.length)html+=active.map(s=>renderSkill(s,true)).join('');
  if(inactive.length){
    html+=`<div style="font-size:8px;font-weight:600;text-transform:uppercase;letter-spacing:.06em;color:var(--muted);margin:5px 0 3px;padding-left:2px">Available</div>`;
    html+=inactive.map(s=>renderSkill(s,false)).join('');
  }
  if(!allSkills.length)html='<div style="font-size:10px;color:var(--muted);padding:8px 0;text-align:center">No skills yet</div>';
  listEl.innerHTML=html;
}
async function _pfpToggle(skillId,pup,checked){
  if(checked)await addPupWeeklyFocus(skillId,_pfpWkOff);
  else await removePupWeeklyFocus(skillId,_pfpWkOff);
  _pfpRenderCol(pup);
  renderPupSkillsHighlight();renderToday();renderWkCal();
}
async function togPupSkillTrained(id,checked){
  const today=d2s(new Date());
  const existing=st.pupSessions.find(s=>String(s.skill_id)===String(id)&&s.day_date===today);
  if(checked){
    if(existing){
      const prev=existing.done;
      existing.done=true;
      save();renderPupSkillsHighlight();renderToday();renderWkCal();
      sbReqSilent('PATCH','pup_skill_sessions',{done:true},`?id=eq.${existing.id}`);
      pushUndo(()=>{existing.done=prev;save();renderPupSkillsHighlight();renderToday();renderWkCal();sbReqSilent('PATCH','pup_skill_sessions',{done:prev},`?id=eq.${existing.id}`);},'Checked pup skill');
    } else {
      const tmp='pss-tmp-'+Date.now();
      st.pupSessions.push({id:tmp,skill_id:id,day_date:today,done:true});
      save();renderPupSkillsHighlight();renderToday();renderWkCal();
      const sv=await sbReqSilent('POST','pup_skill_sessions',{skill_id:id,day_date:today,done:true});
      if(sv&&sv[0]){const i=st.pupSessions.findIndex(s=>s.id===tmp);if(i>-1)st.pupSessions[i]=sv[0];}
      save();
      const realId=st.pupSessions.find(s=>String(s.skill_id)===String(id)&&s.day_date===today)?.id;
      pushUndo(()=>{st.pupSessions=st.pupSessions.filter(s=>!(String(s.skill_id)===String(id)&&s.day_date===today));save();renderPupSkillsHighlight();renderToday();renderWkCal();if(realId)sbReqSilent('DELETE','pup_skill_sessions',null,`?id=eq.${realId}`);},'Checked pup skill');
    }
  } else {
    if(existing){
      const prev=existing.done;
      existing.done=false;
      save();renderPupSkillsHighlight();renderToday();renderWkCal();
      sbReqSilent('PATCH','pup_skill_sessions',{done:false},`?id=eq.${existing.id}`);
      pushUndo(()=>{existing.done=prev;save();renderPupSkillsHighlight();renderToday();renderWkCal();sbReqSilent('PATCH','pup_skill_sessions',{done:prev},`?id=eq.${existing.id}`);},'Unchecked pup skill');
    }
  }
}
async function togPupSessionDone(sessId,done){
  const sess=st.pupSessions.find(s=>String(s.id)===String(sessId));if(!sess)return;
  const prev=sess.done;
  sess.done=done;
  save();renderPupSkillsHighlight();renderToday();renderWkCal();
  sbReqSilent('PATCH','pup_skill_sessions',{done},`?id=eq.${sessId}`);
  pushUndo(()=>{sess.done=prev;save();renderPupSkillsHighlight();renderToday();renderWkCal();sbReqSilent('PATCH','pup_skill_sessions',{done:prev},`?id=eq.${sessId}`);},done?'Checked pup skill':'Unchecked pup skill');
}
async function removePupSession(sessId){
  const removed=st.pupSessions.find(s=>String(s.id)===String(sessId));if(!removed)return;
  const skill=(st.pup_skills||[]).find(x=>String(x.id)===String(removed.skill_id));
  const removedBlocks=st.blocks.filter(b=>
    (b._pupSessId&&String(b._pupSessId)===String(sessId))||
    (b.cat==='pup_session'&&skill&&b.title===skill.skill&&b.ds===removed.day_date)||
    (skill&&b.title===skill.skill&&b.ds===removed.day_date&&!b.taskId&&!b.recId&&!b.shopId&&!b.ruleId)
  );
  st.pupSessions=st.pupSessions.filter(s=>String(s.id)!==String(sessId));
  st.blocks=st.blocks.filter(b=>!removedBlocks.includes(b));
  deletedPupSessIds.add(String(sessId));
  save();renderAll();renderPupSkillsHighlight();
  sbReqSilent('DELETE','pup_skill_sessions',null,`?id=eq.${sessId}`);
  removedBlocks.forEach(b=>sbDeleteBlock(b.id));
  pushUndo(()=>{
    st.pupSessions.push(removed);deletedPupSessIds.delete(String(sessId));
    removedBlocks.forEach(b=>st.blocks.push(b));
    save();renderAll();renderPupSkillsHighlight();
    sbReqSilent('POST','pup_skill_sessions',{skill_id:removed.skill_id,day_date:removed.day_date,done:removed.done},'');
    removedBlocks.forEach(b=>sbSaveBlock(b));
  },'Removed pup session');
}
// ── Seed "Prep Pup Training" recurring Sunday task ──────────────────────────
let _pupRecSeeded=false;
async function seedPupReviewTask(){
  if(_pupRecSeeded)return;_pupRecSeeded=true;
  return; // disabled 2026-10-21: dismissal flag was per-origin (localStorage), so every new origin/cleared storage re-created the task
  // User explicitly deleted this seeded task — never resurrect it (delRec sets this flag).
  if(localStorage.getItem('_pupPrepSeedDismissed')==='1')return;
  // Rename existing "Prep pup training" → "Prep pups"
  const _oldPup=st.recurring.find(r=>/prep pup training/i.test(r.name));
  if(_oldPup){_oldPup.name='Prep pups';save();sbReqSilent('PATCH','wr_recurring_rules',{name:'Prep pups'},`?id=eq.${_oldPup.id}`);}
  const name='Prep pups';
  if(st.recurring.some(r=>/prep pup/i.test(r.name)))return;
  const tmp='rec-tmp-'+Date.now();
  const rec={id:tmp,name,cadence:'weekly',is_weekly_reset:false,is_enabled:true,appears_on_date:'Sunday',notes:'Review & set next week\'s focus skills for Mochi and Sunny',_doneByWk:{},_dateOverrides:{}};
  st.recurring.push(rec);save();renderToday();
  const res=await sbReqSilent('POST','wr_recurring_rules',{name:rec.name,cadence:rec.cadence,is_weekly_reset:false,is_enabled:true,appears_on_date:rec.appears_on_date,notes:rec.notes},'');
  if(res&&res[0]){const idx=st.recurring.findIndex(x=>x.id===tmp);if(idx>=0)st.recurring[idx]={...st.recurring[idx],...res[0],_doneByWk:{},_dateOverrides:{}};save();}
}
// ── Pup Skill Tooltip ────────────────────────────────────────────────────────
let _pupTipTimer=null;
function showPupSkillTip(el,id){
  clearTimeout(_pupTipTimer);
  const s=(st.pup_skills||[]).find(x=>String(x.id)===String(id));if(!s)return;
  let tip=document.getElementById('_pupSkillTip');
  if(!tip){tip=document.createElement('div');tip.id='_pupSkillTip';tip.style.cssText=`position:fixed;z-index:9999;background:${_dk()?'rgba(24,24,28,.97)':'rgba(255,255,255,.97)'};border:1px solid ${_dk()?'rgba(255,255,255,.10)':'rgba(210,205,228,.7)'};border-radius:10px;box-shadow:0 4px 16px rgba(0,0,0,${_dk()?'.35':'.12'});padding:8px 11px;font-size:11px;font-family:inherit;pointer-events:none;min-width:140px;max-width:200px`;document.body.appendChild(tip);}
  const pupColor=s.pup==='Mochi'?'#a78bfa':s.pup==='Sunny'?'#ca8a04':'var(--muted)';
  const pupLetter=s.pup==='Mochi'?'M':s.pup==='Sunny'?'S':'?';
  const skillLine=s.skill?`<div style="display:flex;justify-content:space-between;align-items:baseline;line-height:1.4;margin-bottom:3px"><span style="color:var(--text);font-weight:700;font-size:12px">${escHtml(s.skill)}</span><span style="font-weight:700;font-size:11px;color:${pupColor};margin-left:10px">${pupLetter}</span></div>`:'';
  const nextLine=s.next_step?`<div style="line-height:1.4;margin-bottom:2px;font-size:11px;font-weight:500;color:var(--muted)">${escHtml(s.next_step)}</div>`:'';
  const notesLine=s.comments?`<div style="line-height:1.4;font-size:10px;color:var(--subtle)">${escHtml(s.comments)}</div>`:'';
  const totalDone=_pupAllDone(id);const totalSess=_pupAllTotal(id);
  const totalLine=totalSess?`<div style="line-height:1.4;margin-top:3px;font-size:9px;color:var(--muted);border-top:1px solid ${_dk()?'rgba(255,255,255,.06)':'rgba(210,205,228,.25)'};padding-top:3px;font-variant-numeric:tabular-nums">${totalDone} done · ${totalSess} total sessions</div>`:'';
  tip.innerHTML=skillLine+nextLine+notesLine+totalLine;
  const r=el.getBoundingClientRect();
  const tw=tip.offsetWidth||200;
  let left=r.right+6;if(left+tw>window.innerWidth-8)left=r.left-tw-6;
  let top=r.top;if(top+tip.offsetHeight>window.innerHeight-8)top=window.innerHeight-tip.offsetHeight-8;
  tip.style.left=left+'px';tip.style.top=top+'px';tip.style.display='block';
}
function hidePupSkillTip(){
  _pupTipTimer=setTimeout(()=>{const t=document.getElementById('_pupSkillTip');if(t)t.style.display='none';},80);
}
// ── Habits Highlight (Overview) ─────────────────────────────────────────────
// Shows only stage==='building' habits — the 1-3 you're actively working into
// routine right now. Established/future habits live entirely on the Habits page.
function renderHabitsHighlight(){
  const el=document.getElementById('habitsHighlight');if(!el)return;
  const ds=d2s(getDayDate(dayOff));
  const building=st.habits.filter(h=>h.stage==='building'&&h.is_enabled!==false)
    .sort((a,b)=>(a.sort_order??0)-(b.sort_order??0)||(a.name||'').localeCompare(b.name||''));
  if(!building.length){el.innerHTML='';el.style.cssText='display:none';return;}
  el.style.cssText='display:block';
  const rows=building.map(h=>{
    const done=_habitDoneOn(h.id,ds);
    const streak=_habitStreak(h.id,ds);
    return`<div class="ti${done?' done':''}" style="${done?'opacity:.5':''}">
      <label class="chk-wrap" onclick="event.stopPropagation()"><input type="checkbox" class="chk" ${done?'checked':''} onchange="togHabitDone('${h.id}',this.checked,'${ds}')"></label>
      <span class="tn">${escHtml(h.name)}</span>
      ${streak>1?`<span style="font-size:10px;color:var(--muted);flex-shrink:0;margin-right:4px">🔥${streak}</span>`:''}
    </div>`;
  }).join('');
  el.innerHTML=`<div style="display:flex;align-items:center;padding:4px 10px 2px;gap:6px;border-top:1px solid ${_dk()?'rgba(255,255,255,.04)':'rgba(0,0,0,.06)'};margin-top:2px">
    <span style="font-size:10px;font-weight:600;letter-spacing:.05em;color:var(--muted);text-transform:uppercase;flex:1">Building</span>
    <span style="font-size:10px;color:var(--muted);font-weight:500">${building.filter(h=>_habitDoneOn(h.id,ds)).length}/${building.length}</span>
    <button class="btn btn-ghost btn-xs" onclick="showPage('habits')" style="padding:1px 6px;font-size:11px;line-height:1.4" title="Open Habits page">↗</button>
  </div><div style="padding:0 0 4px">${rows}</div>`;
}
function _habitDoneOn(habitId,ds){return st.habitLogs.some(l=>String(l.habit_id)===String(habitId)&&l.date===ds);}
function _habitStreak(habitId,fromDs){
  const dates=new Set(st.habitLogs.filter(l=>String(l.habit_id)===String(habitId)).map(l=>l.date));
  let n=0,cur=new Date(fromDs+'T12:00:00');
  while(dates.has(d2s(cur))){n++;cur.setDate(cur.getDate()-1);}
  return n;
}
async function togHabitDone(habitId,done,ds){
  const wasDone=_habitDoneOn(habitId,ds);
  if(done&&!wasDone){
    const localId='l-'+Date.now();
    st.habitLogs.push({id:localId,habit_id:habitId,date:ds});
    save();renderHabitsHighlight();if(typeof renderHabitsPage==='function'&&activePg==='habits')renderHabitsPage();
    const res=await sbReqSilent('POST','habit_logs',{habit_id:habitId,date:ds},'');
    if(res&&res[0]){const idx=st.habitLogs.findIndex(l=>l.id===localId);if(idx>=0)st.habitLogs[idx]=res[0];save();}
    pushUndo(()=>{st.habitLogs=st.habitLogs.filter(l=>l.id!==localId&&!(String(l.habit_id)===String(habitId)&&l.date===ds));save();renderHabitsHighlight();if(typeof renderHabitsPage==='function'&&activePg==='habits')renderHabitsPage();sbReqSilent('DELETE','habit_logs',null,`?habit_id=eq.${habitId}&date=eq.${ds}`);},'Checked habit');
  }else if(!done&&wasDone){
    const removed=st.habitLogs.filter(l=>String(l.habit_id)===String(habitId)&&l.date===ds);
    st.habitLogs=st.habitLogs.filter(l=>!(String(l.habit_id)===String(habitId)&&l.date===ds));
    save();renderHabitsHighlight();if(typeof renderHabitsPage==='function'&&activePg==='habits')renderHabitsPage();
    await sbReqSilent('DELETE','habit_logs',null,`?habit_id=eq.${habitId}&date=eq.${ds}`);
    pushUndo(()=>{st.habitLogs.push(...removed);save();renderHabitsHighlight();if(typeof renderHabitsPage==='function'&&activePg==='habits')renderHabitsPage();removed.forEach(r=>sbReqSilent('POST','habit_logs',{habit_id:r.habit_id,date:r.date},''));},'Unchecked habit');
  }
}
// Type priority for untimed tasks: travel sorted first via pre-check; important via pre-check
// Order: birthday(1) home(2) my work(3) work(4) social(5) recurring(6) shopping(7) pup(8) weekly-reset(9)
function taskTypePri(t){
  if(t._type==='birthday'||t._type==='holiday')return 1;
  const cat=(t.category||'').toLowerCase();
  if(cat==='home')return 2;
  if(cat==='my work')return 3;
  if(cat==='work')return 4;
  if(cat==='social')return 5;
  if(t._type==='vid')return 5.5;
  if(t._type==='vidstep')return 5.6;
  if(t._type==='fin-cancel')return 6.5;
  if(t._type==='shop')return 7;
  if(t._type==='pup')return 8;
  if(t._isWrec||t._isWrRule)return 9;
  if(t._virtual)return 6; // non-WR recurring
  return 5; // other regular tasks
}
// Manual per-day order is the tie-break used right after the hard travel/birthday/holiday/overdue/
// done tiers (the only tiers a manual reorder can never cross — see AskUserQuestion 2026-08-20,
// corrected 2026-08-21 to pull done back into the hard-tier list above). When BOTH items being
// compared have been placed in _dayOrder for this day, that placement wins outright, overriding
// important/timeblock-time — so a manually-reordered selection always moves as a whole. `naturalFn`
// (the old important[→timeblock-time]→type/name ordering) is only the FALLBACK, used when one or
// both items have never been manually placed — so freshly-added/never-dragged items still land in
// a sensible spot instead of a random one.
function _manualTieBreak(a,b,ds,naturalFn){
  const natural=naturalFn||(()=>taskTypePri(a)-taskTypePri(b)||(a.name||'').localeCompare(b.name||''));
  const order=ds?_dayOrder()[ds]:null;
  if(!order||!order.length)return natural();
  const ai=order.indexOf(a.id),bi=order.indexOf(b.id);
  if(ai<0&&bi<0)return natural();
  if(ai<0)return 1;
  if(bi<0)return -1;
  return ai-bi;
}
function _hardTierNatural(a,b){
  const aI=(a.important||a._type==='fin-cancel')&&!a.done,bI=(b.important||b._type==='fin-cancel')&&!b.done;
  if(aI&&!bI)return -1;if(!aI&&bI)return 1;
  return taskTypePri(a)-taskTypePri(b)||(a.name||'').localeCompare(b.name||'');
}
// Hard tiers a manual reorder can never cross, checked in this order: travel > birthday/holiday >
// overdue > done. Overdue floats up until it's moved to today or completed; done always sinks to
// the bottom, even below a manually-placed item (added 2026-08-21 — the 2026-08-20 widening let
// manual order override done too, which stranded checked-off tasks mid-list instead of sinking
// them, so done was pulled back out into its own hard tier). Only once all four agree do we fall
// to manual day-order (`_manualTieBreak`); its own fallback (important -> [timeblock,
// sortTasksForDay only] -> taskTypePri -> name) is the true bottom rung.
function sortByTypeOrder(tasks,ds){
  return[...tasks].sort((a,b)=>{
    const aT=a._type==='travel'&&!a.done,bT=b._type==='travel'&&!b.done;
    if(aT&&!bT)return -1;if(!aT&&bT)return 1;
    const aB=a._type==='birthday'||a._type==='holiday',bB=b._type==='birthday'||b._type==='holiday';
    if(aB&&!bB)return -1;if(!aB&&bB)return 1;
    const aO=isOv(a.due_date)&&!a.done,bO=isOv(b.due_date)&&!b.done;
    if(aO&&!bO)return -1;if(!aO&&bO)return 1;
    if(a.done&&!b.done)return 1;if(!a.done&&b.done)return -1;
    return _manualTieBreak(a,b,ds,()=>_hardTierNatural(a,b));
  });
}
// Sort for a specific day: blocked tasks first by start time, unblocked by type; fallback to type-only if no blocks
let _tiClickTimer;
function sortTasksForDay(tasks,ds){
  const blks=st.blocks.filter(b=>b.ds===ds);
  if(!blks.length)return sortByTypeOrder(tasks,ds);
  function tbSm(t){
    let b=null;
    if(t._type==='pup'&&t._pupSessId)b=blks.find(x=>String(x._pupSessId)===String(t._pupSessId));
    else if(t._type==='vidstep')b=blks.find(x=>String(x._vidStepVid)===String(t._vidId)&&x._vidStepName===t._vidStep);
    else if(t._vidId)b=blks.find(x=>String(x._vidId)===String(t._vidId));
    else if(t._shopId)b=blks.find(x=>String(x.shopId)===String(t._shopId));
    else if(t._ruleId)b=blks.find(x=>String(x.ruleId)===String(t._ruleId)||String(x.recId)===String(t._ruleId));
    else if(t._recId)b=blks.find(x=>String(x.recId)===String(t._recId));
    else if(!t._virtual)b=blks.find(x=>String(x.taskId)===String(t.id));
    return b?b.sm:null;
  }
  return[...tasks].sort((a,b)=>{
    const aT=a._type==='travel'&&!a.done,bT=b._type==='travel'&&!b.done;
    if(aT&&!bT)return -1;if(!aT&&bT)return 1;
    const aB=a._type==='birthday'||a._type==='holiday',bB=b._type==='birthday'||b._type==='holiday';
    if(aB&&!bB)return -1;if(!aB&&bB)return 1;
    const aO=isOv(a.due_date)&&!a.done,bO=isOv(b.due_date)&&!b.done;
    if(aO&&!bO)return -1;if(!aO&&bO)return 1;
    if(a.done&&!b.done)return 1;if(!a.done&&b.done)return -1;
    return _manualTieBreak(a,b,ds,()=>{
      const aSm=tbSm(a),bSm=tbSm(b);
      if(aSm!==null&&bSm===null)return -1;
      if(aSm===null&&bSm!==null)return 1;
      if(aSm!==null&&bSm!==null)return aSm-bSm;
      return _hardTierNatural(a,b);
    });
  });
}
function sortTasksToday(tasks){return sortTasksForDay(tasks,d2s(getDayDate(dayOff)));}
function sortByTBWeek(tasks){
  function tbSmAny(t){
    let b=null;
    if(t._vidId)b=st.blocks.find(x=>String(x._vidId)===String(t._vidId));
    else if(t._shopId)b=st.blocks.find(x=>String(x.shopId)===String(t._shopId));
    else if(t._ruleId)b=st.blocks.find(x=>String(x.ruleId)===String(t._ruleId)||String(x.recId)===String(t._ruleId));
    else if(t._recId)b=st.blocks.find(x=>String(x.recId)===String(t._recId));
    else if(!t._virtual)b=st.blocks.find(x=>String(x.taskId)===String(t.id));
    return b?b.sm:null;
  }
  if(!tasks.some(t=>tbSmAny(t)!==null))return sortByTypeOrder(tasks);
  return[...tasks].sort((a,b)=>{
    const aT=a._type==='travel'&&!a.done,bT=b._type==='travel'&&!b.done;
    if(aT&&!bT)return -1;if(!aT&&bT)return 1;
    const aB=a._type==='birthday'||a._type==='holiday',bB=b._type==='birthday'||b._type==='holiday';
    if(aB&&!bB)return -1;if(!aB&&bB)return 1;
    const aO=isOv(a.due_date)&&!a.done,bO=isOv(b.due_date)&&!b.done;
    if(aO&&!bO)return -1;if(!aO&&bO)return 1;
    if(a.done&&!b.done)return 1;if(!a.done&&b.done)return -1;
    const aI=(a.important||a._type==='fin-cancel')&&!a.done,bI=(b.important||b._type==='fin-cancel')&&!b.done;
    if(aI&&!bI)return -1;if(!aI&&bI)return 1;
    const aSm=tbSmAny(a),bSm=tbSmAny(b);
    if(aSm!==null&&bSm===null)return -1;
    if(aSm===null&&bSm!==null)return 1;
    if(aSm!==null&&bSm!==null)return aSm-bSm;
    return taskTypePri(a)-taskTypePri(b)||(a.name||'').localeCompare(b.name||'');
  });
}
// Per-row "move to today" arrow appended after an overdue row's day letter — Today-list rows
// only (never the Weekly Reset container's own red rows, which intentionally have no move
// action of their own — see rules/wr-system.md). Non-recurring types just move directly;
// recurring/WR route through _ovRowMoveClick, which opens the 3-way scope menu only when the
// occurrence is from a genuine past week (same-week nudges don't need a schedule decision).
function _dlblOvArrow(dayLetter,onclickJs){
  // right:24px (vs. the base .dlbl.ov right:9px) clears the delbtn, which is always-visible
  // (not hover-only) on overdue rows — see .ti.ov-row .delbtn in styles.css — so the two never
  // overlap. Inline so it wins over both the base rule and the .tb-list-only right:11px variant.
  // click/mousedown/draggable=false live on the WHOLE .dlbl.ov span (day letter + arrow both),
  // not just the tiny arrow glyph — clicking the letter itself used to fall through to the row's
  // drag (grab-hand cursor, no menu). The row's draggable="true" was hijacking those clicks into a
  // drag; draggable="false" alone does NOT stop that (the browser's drag-source search walks up
  // past a false descendant to the nearest true ancestor regardless), so the real fix lives in each
  // row's own ondragstart="..." string (and dStart() for tRow): it checks
  // event.target.closest('.dlbl.ov') and calls preventDefault() to cancel the drag outright,
  // letting the click fire normally instead. draggable="false" here is a harmless secondary signal.
  return`<span class="dlbl ov" draggable="false" style="display:inline-flex;align-items:center;gap:2px;right:24px;cursor:pointer" title="Move to today" onmousedown="event.stopPropagation()" onclick="event.stopPropagation();${onclickJs}">${dayLetter}<span class="dlbl-arrow">→</span></span>`;
}
// "due earlier this week" / "due last week" / "due N weeks ago" — accurate regardless of exactly
// how far back wkKey is (WR week-misses are always exactly 1 week back, but a non-WR miss from
// getOvRecurring's 4-week lookback might not be). n===0 (2026-09-26 addition) covers a miss whose
// OWN date is in the past but still falls in the CURRENT calendar week — e.g. "due yesterday"
// when today hasn't crossed into a new week yet — now that _ovRowMoveClick shows this same
// scope prompt for that case too instead of silently skipping it.
function _weeksAgoLabel(wkKey){
  const n=Math.round((new Date(getWkKey(0)+'T12:00')-new Date(wkKey+'T12:00'))/(7*86400000));
  return n<=0?'due earlier this week':n===1?'due last week':`due ${n} weeks ago`;
}
// Shared 4-way scope prompt for a recurring/WR occurrence overdue from a past week — used by both
// the per-row arrow and the bulk "Move to today" sequential queue, so they can never disagree on
// wording or order. Displayed top-to-bottom as: Skip past week / This time only / Same day /
// Change day to today. #wrScopePicker's markup renders its "skip" slot first, "remove" slot
// second, "this" slot third, "all" slot fourth — the label/callback assignment below (not the
// markup) is what keeps that order correct; don't "simplify" this to the more obvious
// skip/this/all/remove mapping, it'll silently reverse the this/all/remove part.
function _wrScopePrompt(e,name,wkKey,onSkip,onThisTime,onSameDay,onChangeDay){
  const title=name?`${name} (recurring) ${_weeksAgoLabel(wkKey)}`:'';
  showWrScopePicker(e,'↻  Same day','↻  Change day to today',onSameDay,onChangeDay,'⊘  This time only',onThisTime,title,'⊘  Skip past week',onSkip);
}
// WR/wrec past-week miss: 3-option menu (Skip past week / Move this occurrence / Move all future)
// — these are override-driven weekly-reset tasks with no meaningful "keep day vs change day"
// distinction the way a freeform non-WR recurring task has, so unlike _wrScopePrompt's 4-way menu
// below they collapse "move all future" to a single option (day-of-week left unchanged, setDow
// false — matches the Weekly Reset container's own top-block Move button, overview.js ~3109).
function _wrecScopePrompt(e,name,wkKey,onSkip,onThis,onAll){
  const title=name?`${name} (weekly reset) ${_weeksAgoLabel(wkKey)}`:'';
  showWrScopePicker(e,'⊞  Move this occurrence','↻  Move all future',onThis,onAll,'⊘  Skip past week',onSkip,title);
}
function _ovRowMoveClick(e,kind,id,wkKey){
  e.stopPropagation();e.preventDefault();
  const curWk=getWkKey(0);
  wkKey=wkKey||curWk;
  // Always show the scope menu (2026-09-26 fix — was gated on `wkKey!==curWk` a.k.a. "past
  // week", which silently skipped straight to a this-occurrence-only move whenever the miss
  // happened to fall in the SAME calendar week as today, e.g. "due yesterday" when today is
  // still within that week's Mon-Sun span. This arrow only ever renders on a row that's already
  // confirmed overdue (`ov && t.due_date`, the only call site below), so every click here is a
  // genuine past-due miss regardless of which calendar week it lands in — there's no "trivial,
  // no schedule question" case to shortcut, same as dragging the chip onto today already always
  // asks. Reported: "pup meds" due yesterday only offered a silent move via the arrow, no "move
  // all future" option, even though dragging it to today showed that choice.
  if(kind==='wrrule'){
    const rule=st.wrRules.find(r=>String(r.id)===String(id));if(!rule)return;
    _wrecScopePrompt(e,rule.name,wkKey,
      ()=>writeWrOverride(id,wkKey,{override_type:'skip'},{undoLabel:'Skipped WR task'}),
      ()=>wrMoveToThisWeek(id,wkKey,false),
      ()=>wrMoveToThisWeek(id,wkKey,true,false));
  } else if(kind==='wrec'){
    const rec=st.recurring.find(x=>String(x.id)===String(id));if(!rec)return;
    _wrecScopePrompt(e,rec.name,wkKey,
      ()=>_recSkipPastWeek(rec,wkKey),
      ()=>_recMoveThisOccToToday(rec,wkKey),
      ()=>_recMoveAllFuture(rec,wkKey,tod(),null,true));
  } else {
    const rec=st.recurring.find(x=>String(x.id)===String(id));if(!rec)return;
    _wrScopePrompt(e,rec.name,wkKey,
      ()=>_recSkipPastWeek(rec,wkKey),
      ()=>_recMoveThisOccToToday(rec,wkKey),
      ()=>_recMoveAllFuture(rec,wkKey,tod(),null,true),
      ()=>_recMoveAllFuture(rec,wkKey,tod(),null,false));
  }
}
function _taskMoveToToday(taskId){
  const t=st.tasks.find(x=>String(x.id)===String(taskId));if(!t)return;
  const today=tod();const prev=t.due_date;
  t.due_date=today;const sid=String(t.id);localOverrides[sid]={due_date:today};pendingLocal.add(sid);
  save();renderAll();
  sbReq('PATCH','tasks',{due_date:today},`?id=eq.${t.id}`).then(()=>{delete localOverrides[sid];pendingLocal.delete(sid);});
  pushUndo(()=>{t.due_date=prev;save();renderAll();sbReq('PATCH','tasks',{due_date:prev},`?id=eq.${t.id}`);},'Moved to today');
}
function _shopMoveToToday(shopId){
  const s=st.shopping.find(x=>String(x.id)===String(shopId));if(!s)return;
  const today=tod();const prev=s.due_date;
  s.due_date=today;save();renderAll();
  sbReqNullable('PATCH','shopping_list',{due_date:today},`?id=eq.${s.id}`);
  pushUndo(()=>{s.due_date=prev;save();renderAll();sbReqNullable('PATCH','shopping_list',{due_date:prev||null},`?id=eq.${s.id}`);},'Moved to today');
}
function _pupMoveToToday(sessId){
  const s=(st.pupSessions||[]).find(x=>String(x.id)===String(sessId));if(!s)return;
  const today=tod();const prev=s.day_date;
  s.day_date=today;save();renderAll();
  sbReqSilent('PATCH','pup_skill_sessions',{day_date:today},`?id=eq.${s.id}`);
  pushUndo(()=>{s.day_date=prev;save();renderAll();sbReqSilent('PATCH','pup_skill_sessions',{day_date:prev},`?id=eq.${s.id}`);},'Moved to today');
}
function _vidMoveToToday(vidId){
  const today=tod();const m=_vidDayMap();const prev=m[String(vidId)];
  m[String(vidId)]=today;_vidDayMapSet(m);save();renderAll();
  pushUndo(()=>{const m2=_vidDayMap();if(prev)m2[String(vidId)]=prev;else delete m2[String(vidId)];_vidDayMapSet(m2);save();renderAll();},'Moved to today');
}
// Virtual task row for today's list - done ones sink to bottom, greyed, uncheckable if done
function tRowTodayVirt(t,tbArrow=false,noColor=false){
  const s=gc((t._isWrec||t._isWrRule)?'weekly_reset':'recurring');
  const ov=isOv(t.due_date)&&!t.done;
  const ps=ov?_OV():s;
  const _dragId=t._isWrRule?`wrrule::${t._ruleId}`:t._isWrec?`wrec::${t._recId}::${t._wkKey||''}`:`rec::${t._recId}::${t.due_date||''}::${t._wkKey||''}`;
  const _chk=t._isWrRule?`togWrRule('${t._ruleId}',this.checked,'${t._wkKey||getWkKey(wkOff)}')`
    :t._isWrec?`togRec('${t._recId}',this.checked,'${t._wkKey||getWkKey(wkOff)}')`:`togRecVirt('${t._recId}',this.checked,'${t._wkKey||getWkKey(wkOff)}')`;
  const _xBtn=t._isWrRule?`showWrScopePicker(event,'⊘  Skip this week only','✕  Delete rule (all future)',()=>writeWrOverride('${t._ruleId}','${t._wkKey||getWkKey(wkOff)}',{override_type:'skip'},{undoLabel:'Skipped WR task this week'}),()=>wrCtxDeleteRule('${t._ruleId}'),'⊠  Remove from views',()=>unscheduleWrRule('${t._ruleId}','${t._wkKey||getWkKey(wkOff)}'))`
    :t._isWrec?`showWrScopePicker(event,'⊘  Skip this week only','✕  Delete recurring task',()=>skipWRec('${t._recId}','${t._wkKey||getWkKey(wkOff)}'),()=>delRec('${t._recId}'),'⊠  Remove from views',()=>unscheduleWRec('${t._recId}','${t._wkKey||getWkKey(wkOff)}'))`
    :`showWrScopePicker(event,'⊘  Skip this week only','✕  Delete recurring task',()=>skipRecVirtThisWk('${t._recId}','${t._wkKey||getWkKey(wkOff)}'),()=>delRec('${t._recId}'))`;
  const _recIdAttr=t._isWrRule?t._ruleId:t._recId;
  const _wkKeyAttr=t._wkKey||getWkKey(wkOff);
  const _dblClick=t._isWrRule?`event.stopPropagation();openWrEditModal('${t._ruleId}','${_wkKeyAttr}','this')`:`tiDblRec(event,'${_recIdAttr}','${_wkKeyAttr}')`;
  const _ctxMenu=t._isWrRule?`showWrRuleCtx(event,'${t._ruleId}','${_wkKeyAttr}')`:t._isWrec||t._virtual?`showWrRuleCtx(event,'${_recIdAttr}','${_wkKeyAttr}')`:`showCtx(event,'${t.id}',true,'${_recIdAttr}')`;
  const _rule=t._isWrRule?(st.wrRules||[]).find(x=>String(x.id)===String(t._ruleId)):(t._recId?(st.recurring||[]).find(x=>String(x.id)===String(t._recId)):null);
  const _noteText=t._wkNote||(_rule&&_rule.notes&&_rule.notes.trim())||'';
  const _noteAttr=_noteText?` data-note="${escHtml(_noteText)}"`:'';

  return`<div class="ti ${t.done?'done':''} ${ov?'ov-row':''}" style="${!ov&&!noColor?`background:${s.bg}`:''}" id="ti-${t.id}"${_noteAttr} draggable="true" ondragstart="if(event.target.closest('.dlbl.ov')){event.preventDefault();return;}dragId='${_dragId}';event.dataTransfer.effectAllowed='move';event.currentTarget.classList.add('dragging');document.body.classList.add('body-dragging');showWkcEdges(true);" ondragend="event.currentTarget.classList.remove('dragging');document.body.classList.remove('body-dragging');showWkcEdges(false);" onclick="selTask(event,'${t.id}')" ondblclick="${_dblClick}" oncontextmenu="${_ctxMenu}">
    <span class="ti-band" style="background:${ps.bg};border:1px solid ${ps.d}"></span>
    <label class="chk-wrap" onclick="event.stopPropagation()"><input type="checkbox" class="chk" ${t.done?'checked':''} onchange="${_chk}"></label>
    ${_hebBadge(t.name,t._wkKey)}${_pupBadge(t.name)}<span class="tn">${t.name}${t._wkNote?` <span class="wk-note">@${escHtml(t._wkNote)}</span>`:''}</span>
    ${!ov?`<svg class="cat-dot" width="9" height="9" viewBox="0 0 9 9"><circle cx="4.5" cy="4.5" r="3" fill="${ps.bg}" stroke="${ps.d}" stroke-opacity="0.4" stroke-width="1"/></svg>`:''}
    ${tbArrow?'<span class="tb-arrow">›</span>':''}
    ${ov&&t.due_date?_dlblOvArrow(['S','M','T','W','T','F','S'][new Date(t.due_date.split('T')[0]+'T12:00').getDay()],`_ovRowMoveClick(event,'${t._isWrRule?'wrrule':t._isWrec?'wrec':'rec'}','${t._isWrRule?t._ruleId:t._recId}','${t._wkKey||getWkKey(0)}')`):''}
    <button class="delbtn" onclick="event.stopPropagation();${_xBtn}">✕</button>
  </div>`;
}

function tRowShopVirt(t,noDate=false,tbArrow=false,noColor=false){
  const s=gc('shopping');
  const ov=isOv(t.due_date)&&!t.done;
  const ps=ov?_OV():s;
  return`<div class="ti ${t.done?'done':''} ${ov?'ov-row':''}" style="${!ov&&!noColor?`background:${s.bg}`:''}" id="ti-${t.id}" draggable="true"
    ondragstart="if(event.target.closest('.dlbl.ov')){event.preventDefault();return;}dragId='shop::${t._shopId}';event.dataTransfer.effectAllowed='move';event.currentTarget.classList.add('dragging');document.body.classList.add('body-dragging');showWkcEdges(true);"
    ondragend="event.currentTarget.classList.remove('dragging');document.body.classList.remove('body-dragging');showWkcEdges(false);"
    onclick="selTask(event,'${t.id}')" ondblclick="tiDblShop(event,'${t._shopId}')" oncontextmenu="showCtxShop(event,'${t._shopId}')">
    <span class="ti-band" style="background:${ps.bg};border:1px solid ${ps.d}"></span>
    <label class="chk-wrap" onclick="event.stopPropagation()"><input type="checkbox" class="chk" ${t.done?'checked':''} onchange="togShop('${t._shopId}',this.checked)"></label>
    <span class="tn">${t.name}${_shopLinkBadgeInline(t.link)}</span>
    ${!ov?`<svg class="cat-dot" width="9" height="9" viewBox="0 0 9 9"><circle cx="4.5" cy="4.5" r="3" fill="${ps.bg}" stroke="${ps.d}" stroke-opacity="0.4" stroke-width="1"/></svg>`:''}
    ${tbArrow?'<span class="tb-arrow">›</span>':''}
    ${(!noDate||ov)&&t.due_date?(ov?_dlblOvArrow(['S','M','T','W','T','F','S'][new Date(t.due_date.split('T')[0]+'T12:00').getDay()],`_shopMoveToToday('${t._shopId}')`):`<span class="dlbl">${fmtD(t.due_date)}</span>`):''}
    <button class="delbtn" onclick="event.stopPropagation();unscheduleShop('${t._shopId}')">✕</button>
  </div>`;
}
function tRowFinCancel(t,tbArrow=false){
  const s=_IMP();
  return`<div class="ti ${t.done?'done':'imp-row'}" id="ti-${t.id}" draggable="true"
    ondragstart="dragId='fin-cancel::${t._subId}';event.dataTransfer.effectAllowed='move';event.currentTarget.classList.add('dragging');document.body.classList.add('body-dragging');showWkcEdges(true)"
    ondragend="event.currentTarget.classList.remove('dragging');document.body.classList.remove('body-dragging');showWkcEdges(false)"
    onclick="selTask(event,'${t.id}')" ondblclick="showPage('finance')">
    <span class="ti-band" style="background:${s.bg};border:1px solid ${s.d}"></span>
    <label class="chk-wrap" onclick="event.stopPropagation()"><input type="checkbox" class="chk" ${t.done?'checked':''} onchange="togFinCancelDone('${t._subId}',this.checked)"></label>
    <span class="tn">${t.name}</span>
    <svg class="cat-dot" width="9" height="9" viewBox="0 0 9 9"><circle cx="4.5" cy="4.5" r="3" fill="${s.bg}" stroke="${s.d}" stroke-opacity="0.4" stroke-width="1"/></svg>
    ${tbArrow?'<span class="tb-arrow">›</span>':''}
  </div>`;
}
function tRowVidVirt(t,arr){
  const ov=isOv(t.due_date)&&!t.done;
  const _vs=ov?_OV():gc('videos');const vid=String(t._vidId);
  const _v3=(st.videos||[]).find(x=>String(x.id)===String(vid));
  const _steps3=typeof VID_STEPS_CORE!=='undefined'?VID_STEPS_CORE:(typeof VID_STEPS!=='undefined'?VID_STEPS:[]);
  let _pct3='';
  if(_v3){const _app3=_steps3.filter(ss=>_v3[ss]!=='na');const _dn3=_app3.filter(ss=>_v3[ss]==='done').length;_pct3=_app3.length?Math.round(_dn3/_app3.length*100):0;}
  // Timeblock collapsed (list-only) = no expanded timeblock panel to see per-stage progress on, so show
  // the same 5 step dots the videos popup uses (still click-to-toggle/drag-to-timeblock) instead of just
  // a bare percentage. Expanded view keeps the percentage as before — the timeblock itself shows the
  // detail there. Only for whole-video rows (`_type==='vid'`), not per-stage vidstep rows (tRowVidStepVirt).
  const _showStages=_todTbCollapsed&&!ov&&_v3&&typeof _vidOvStepDots==='function';
  return`<div class="ti ${t.done?'done':''} ${ov?'ov-row':''}" style="background:${_vs.bg}" id="ti-${t.id}" draggable="true"
    ondragstart="if(event.target.closest('.dlbl.ov')){event.preventDefault();return;}dragId='vid::${vid}';event.dataTransfer.effectAllowed='move';event.currentTarget.classList.add('dragging');document.body.classList.add('body-dragging');showWkcEdges(true)"
    ondragend="event.currentTarget.classList.remove('dragging');document.body.classList.remove('body-dragging');showWkcEdges(false)"
    onclick="selTask(event,'${t.id}')" ondblclick="if(typeof openVidEdit==='function')openVidEdit('${vid}')">
    <span class="ti-band" style="background:${_vs.bg};border:1px solid ${_vs.d}"></span>
    <label class="chk-wrap" onclick="event.stopPropagation()"><input type="checkbox" class="chk" ${t.done?'checked':''} onchange="if(this.checked)_vidCompleteFromOv('${vid}',this);else _vidUncompleteFromOv('${vid}')"></label>
    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="${_vs.t}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;opacity:.6"><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2" ry="2"/></svg>
    <span class="tn">${escHtml(t.name)}</span>
    ${ov&&t.due_date?_dlblOvArrow(['S','M','T','W','T','F','S'][new Date(t.due_date.split('T')[0]+'T12:00').getDay()],`_vidMoveToToday('${vid}')`):''}
    ${_showStages?`<div style="display:flex;gap:0;flex-shrink:0;align-items:center;margin-left:auto" onclick="event.stopPropagation()">${_vidOvStepDots(_v3,_steps3)}</div>`:(!ov?`<span style="font-size:9px;opacity:.5;margin-left:auto;flex-shrink:0">${_pct3}%</span>`:'')}
    ${arr?'<span class="tb-arrow">›</span>':''}
    <button class="delbtn" onclick="event.stopPropagation();_vidUnassignDay('${vid}')">✕</button>
  </div>`;
}
function tRowVidStepVirt(t,arr){
  const ov=isOv(t.due_date)&&!t.done;
  const _vs=ov?_OV():gc('videos');
  const _day=t._vidStepDay||'';
  return`<div class="ti ${t.done?'done':''} ${ov?'ov-row':''}" id="ti-${t.id}" draggable="true"
    ondragstart="if(event.target.closest('.dlbl.ov')){event.preventDefault();return;}dragId='vidstep::${t._vidId}::${t._vidStep}::${_day}';event.dataTransfer.effectAllowed='move';event.currentTarget.classList.add('dragging');document.body.classList.add('body-dragging');showWkcEdges(true)"
    ondragend="event.currentTarget.classList.remove('dragging');document.body.classList.remove('body-dragging');showWkcEdges(false)"
    onclick="selTask(event,'${t.id}')"
    ondblclick="if(typeof openVidEdit==='function')openVidEdit('${t._vidId}')">
    <span class="ti-band" style="background:${_vs.bg};border:1px solid ${_vs.d}"></span>
    <label class="chk-wrap" onclick="event.stopPropagation()"><input type="checkbox" class="chk" ${t.done?'checked':''} onchange="_vidStepToggleDone('${t._vidId}','${t._vidStep}',this.checked,false,'${_day}')"></label>
    <span class="tn">${escHtml(t.name)}</span>
    ${ov&&t.due_date?_dlblOvArrow(['S','M','T','W','T','F','S'][new Date(t.due_date.split('T')[0]+'T12:00').getDay()],`_vidStepAssignToDay('${t._vidId}','${t._vidStep}',tod(),'${_day}')`):''}
    ${!ov?`<svg class="cat-dot" width="9" height="9" viewBox="0 0 9 9"><circle cx="4.5" cy="4.5" r="3" fill="${_vs.bg}" stroke="${_vs.d}" stroke-opacity="0.4" stroke-width="1"/></svg>`:''}
    ${arr?'<span class="tb-arrow">›</span>':''}
    <button class="delbtn" onclick="event.stopPropagation();_vidStepUnassign('${t._vidId}','${t._vidStep}','${_day}')">✕</button>
  </div>`;
}
function _pupSessStyle(){
  if(_dk())return{bg:'rgba(56,170,210,.10)',t:'#67e8f9',d:'#38aad2',dot:'rgba(56,170,210,.15)',b:'rgba(56,170,210,.18)'};
  return{bg:'#f6fafd',b:'rgba(56,170,210,.16)',t:'#18577a',d:'#38aad2',dot:'rgba(56,170,210,.18)'};
}
function _pupDisplayName(t){const p=t._pup;return p?(p+': '+(t.name||'')):(t.name||'');}
function tRowPupSess(t,noColor=false,tbArrow=false){
  const ov=isOv(t.due_date)&&!t.done;
  const ps=ov?_OV():_pupSessStyle();
  return`<div class="ti ${t.done?'done':''} ${ov?'ov-row':''}" draggable="true" style="${!ov&&!noColor?`background:${ps.bg};border:1px solid ${ps.b}`:''}" id="ti-pup-sess-${t._pupSessId}" onclick="selTask(event,'pup-sess-${t._pupSessId}')" ondblclick="openPupEditModal('${t._skillId}')" ondragstart="if(event.target.closest('.dlbl.ov')){event.preventDefault();return;}dragId='pupsess::${t._pupSessId}';event.dataTransfer.effectAllowed='move';event.currentTarget.classList.add('dragging');document.body.classList.add('body-dragging');showWkcEdges(true);" ondragend="event.currentTarget.classList.remove('dragging');document.body.classList.remove('body-dragging');showWkcEdges(false);">
    <span class="ti-band" style="background:${ps.bg};border:1px solid ${ps.d}"></span>
    <label class="chk-wrap" onclick="event.stopPropagation()"><input type="checkbox" class="chk" ${t.done?'checked':''} onchange="togPupSessionDone('${t._pupSessId}',this.checked)"></label>
    <span class="tn">${escHtml(_pupDisplayName(t))}</span>
    ${ov&&t.due_date?_dlblOvArrow(['S','M','T','W','T','F','S'][new Date(t.due_date.split('T')[0]+'T12:00').getDay()],`_pupMoveToToday('${t._pupSessId}')`):''}
    ${!ov?`<svg class="cat-dot" width="9" height="9" viewBox="0 0 9 9"><circle cx="4.5" cy="4.5" r="3" fill="none" stroke="rgba(56,170,210,.35)" stroke-width="1.5"/></svg>`:''}
    ${tbArrow?'<span class="tb-arrow">›</span>':''}
    <button class="delbtn" onclick="event.stopPropagation();removePupSession('${t._pupSessId}')">✕</button>
  </div>`;
}
// ── Week summary (important→rest, NO overdue; + recurring tasks for this week) ─
function renderWkSummary(){
  const virtRec=getRecurringWeekTasks(wkOff);
  const virtExtras=getExtrasForWeek(wkOff);
  const _wkBdays=virtExtras.filter(t=>t._type==='birthday');
  const _wrecWkk=getWkKey(wkOff);
  const wrecThisWk=st.recurring
    .filter(r=>(r.is_weekly_reset===true||r.is_weekly_reset==='true')&&r._dateOverrides&&r._dateOverrides[_wrecWkk]&&r._dateOverrides[_wrecWkk]!=='__skip__')
    .map(r=>{const ds=r._dateOverrides[_wrecWkk];return{id:'rec-virt-'+r.id,name:r.name,category:'Recurring',due_date:ds,done:!!(r._doneByWk&&r._doneByWk[_wrecWkk]),_recId:r.id,_virtual:true,_isWrec:true,_wkKey:_wrecWkk,_wkNote:_recWkNote(r,_wrecWkk)};})
    .filter(v=>v.due_date&&!v.done);
  const wrRulesThisWk=st.wrRules
    .filter(r=>r._dateOverrides&&r._dateOverrides[_wrecWkk]&&r._dateOverrides[_wrecWkk]!=='__skip__'&&!isDoneWRRule(r.id,_wrecWkk))
    .map(r=>{const ds=r._dateOverrides[_wrecWkk];return{id:'wrrule-virt-'+r.id,name:r.name,category:'Recurring',due_date:ds,done:false,_ruleId:r.id,_virtual:true,_isWrRule:true,_wkKey:_wrecWkk,_wkNote:_recWkNote(r,_wrecWkk)};})
    .filter(v=>v.due_date);
  const shopThisWk=st.shopping
    .filter(s=>s.due_date&&isInWk(s.due_date,wkOff)&&!s.done)
    .map(s=>({id:'shop-cal-'+s.id,name:s.name,category:'Shopping',due_date:s.due_date,done:false,_shopId:s.id,_virtual:true,_type:'shop',store:s.store,link:s.link}));
  const shopThisWkDone=st.shopping
    .filter(s=>s.due_date&&isInWk(s.due_date,wkOff)&&s.done)
    .map(s=>({id:'shop-cal-'+s.id,name:s.name,category:'Shopping',due_date:s.due_date,done:true,_shopId:s.id,_virtual:true,_type:'shop',store:s.store,link:s.link}));
  const doneThisWk=[
    ...st.tasks.filter(t=>isInWk(t.due_date,wkOff)&&t.done),
    ...virtRec.filter(v=>v.done),
    ...shopThisWkDone
  ];
  let ts=[
    ...sortByTBWeek([
      ...st.tasks.filter(t=>isInWk(t.due_date,wkOff)&&!t.done),
      ...virtRec.filter(v=>!v.done),
      ...wrecThisWk,
      ...wrRulesThisWk,
      ...shopThisWk,
      ...virtExtras.map(t=>{
        if(t._type==='birthday'){const blk=st.blocks.find(b=>b.cat==='Birthday'&&b.title===t.name);if(blk&&blk._done)return{...t,done:true};}
        return t;
      })
    ]),
    ...doneThisWk
  ];
  const allReal=st.tasks.filter(t=>isInWk(t.due_date,wkOff));
  const doneReal=allReal.filter(t=>t.done).length;
  const doneVirt=virtRec.filter(v=>v.done).length;
  const bdayDone=virtExtras.filter(t=>t._type==='birthday'&&st.blocks.some(b=>b.cat==='Birthday'&&b.title===t.name&&b._done)).length;
  const totalAll=allReal.length+virtRec.length+virtExtras.filter(t=>t._type!=='holiday').length;
  const totalDone=doneReal+doneVirt+bdayDone;
  // wkBadge removed
  document.getElementById('wkPL').textContent=`${totalDone}/${totalAll}`;const _wkP=document.getElementById('wkPct');if(_wkP)_wkP.textContent=(totalAll?Math.round(totalDone/totalAll*100):0)+'%';
  document.getElementById('wkPB').style.width=totalAll?`${totalDone/totalAll*100}%`:'0%';
  document.getElementById('wkList').innerHTML=ts.map(t=>t._type==='travel'||t._type==='birthday'||t._type==='holiday'?tRowExtra(t):t._type==='fin-cancel'?tRowFinCancel(t):t._type==='shop'?tRowShopVirt(t):tRowWk(t)).join('');
  _attachListRubberBand(document.getElementById('wkList'));
}

// ── Week calendar ──────────────────────────────────────────────────────────────
// Track drag-to-add-travel state
let tvDragStart=null,tvDragEnd=null;
let calDrag={active:false,startDs:null,endDs:null,view:null,moved:false};
let _pasteColDates=null;

function _toggleWkGoalsCollapse(e){if(e){e.stopPropagation();e.preventDefault();}_wkGoalsCollapsed=!_wkGoalsCollapsed;localStorage.setItem('_wkGoalsCollapsed',_wkGoalsCollapsed?'1':'0');renderWkCal();}

function renderWkCal(){
  if(typeof _vidStepReconstructBlocks==='function')_vidStepReconstructBlocks();
  const dates=getWkDates(wkOff);
  document.getElementById('wkcLbl').textContent=`${dates[0].toLocaleDateString('en-US',{month:'short',day:'numeric'})} – ${dates[6].toLocaleDateString('en-US',{month:'short',day:'numeric'})}`;
  const head=document.getElementById('wkcHead');head.innerHTML='';
  dates.forEach(d=>{
    const ds=d2s(d);
    const viewingDs=d2s(getDayDate(dayOff));
    const isViewed=ds===viewingDs;
    const h=document.createElement('div');h.className='wkc-day-h'+(isViewed&&!isDateToday(d)?' wkc-day-sel':'');
    h.style.cursor='pointer';
    h.innerHTML=`<div class="wkc-dn">${DNAMES[d.getDay()===0?6:d.getDay()-1].slice(0,3)}</div><div class="wkc-dd ${isDateToday(d)?'tn2':''}">${d.getDate()}</div>`;
    let _wkcHClk=null;
    h.addEventListener('click',()=>{
      if(_wkcHClk){clearTimeout(_wkcHClk);_wkcHClk=null;return;}
      _wkcHClk=setTimeout(()=>{
        _wkcHClk=null;
        const todayDs=d2s(new Date());
        const diff=Math.round((new Date(ds+'T00:00:00')-new Date(todayDs+'T00:00:00'))/86400000);
        dayOff=diff;
        renderToday();renderDayTB();renderWkCal();
      },250);
    });
    h.addEventListener('dblclick',e=>{e.stopPropagation();if(_wkcHClk){clearTimeout(_wkcHClk);_wkcHClk=null;}openQA('wkc',null,ds);});
    if(_wkGoalsCollapsed&&d===dates[6]){
      h.innerHTML+=`<button class="wkc-goals-toggle wkc-goals-toggle-sun" onclick="_toggleWkGoalsCollapse(event)" title="Expand objectives">‹</button>`;
    }
    head.appendChild(h);
  });
  const goalsH=document.createElement('div');goalsH.className='wkc-day-h wkc-goals-h';
  const _unCnt=st.tasks.filter(t=>!t.due_date&&!t.done&&t.category!=='Long term'&&t.category!=='Weekly Goals').length;
  goalsH.innerHTML=_wkGoalsCollapsed?'':`<div style="display:flex;align-items:center;justify-content:center;gap:7px;width:100%"><button class="wo-hdr-btn" onclick="openWOModal()" style="font-size:10px;flex:1" title="Objectives">Obj.</button>${_unCnt?`<button class="wo-hdr-btn" onclick="toggleUnMenu()" id="unBadge2" title="${_unCnt} unassigned tasks" style="padding:3px 5px;position:relative;flex:none;width:auto"><span style="font-size:10px;font-weight:600">${_unCnt}</span><span id="unBadgeDot" style="display:none;position:absolute;top:0;right:0;width:7px;height:7px;border-radius:50%;background:rgba(139,92,246,.6)"></span></button>`:''}<button class="wkc-goals-toggle" onclick="_toggleWkGoalsCollapse(event)" title="Collapse objectives">✕</button></div>`;
  head.appendChild(goalsH);
  head.classList.toggle('wkc-goals-collapsed',_wkGoalsCollapsed);
  document.getElementById('wkcCols')?.classList.toggle('wkc-goals-collapsed',_wkGoalsCollapsed);

  // ── Render travel banners ────────────────────────────────────────────────────
  const bannerEl=document.getElementById('wkcBanners');
  // Wait for cols to lay out, then position
  const wkDss=dates.map(d=>d2s(d));
  // Get travel trips that overlap this week
  const travelThisWk=st.travel.filter(tv=>{
    const s=tv.start_date?tv.start_date.split('T')[0]:null;
    const e=tv.end_date?tv.end_date.split('T')[0]:s;
    if(!s)return false;
    return s<=wkDss[6]&&(e||s)>=wkDss[0];
  });
  const bdayThisWk=getBirthdaysInRange(wkDss[0],wkDss[6]);
  const holidayThisWk=getHolidaysInRange(wkDss[0],wkDss[6]);
  // Pre-compute banner lane counts (no DOM needed) so paddingTop is set before chips render
  const _preLanes=Array.from({length:7},()=>new Set());
  function _prePickLane(si,ei){for(let lane=0;;lane++){let ok=true;for(let i=si;i<=ei;i++){if(_preLanes[i].has(lane)){ok=false;break;}}if(ok)return lane;}}
  function _preAddBanner(startDs,endDs){
    const si=Math.max(0,wkDss.indexOf(wkDss.find(d=>d>=startDs)));
    const _eiRaw=wkDss.findIndex(d=>d>=(endDs||startDs));
    const ei=_eiRaw<0?6:Math.min(6,_eiRaw);
    if(si<0||si>6)return;
    const lane=_prePickLane(si,ei);
    for(let i=si;i<=ei;i++)_preLanes[i].add(lane);
  }
  [...travelThisWk].sort((a,b)=>(a.start_date||'').localeCompare(b.start_date||'')).forEach(tv=>{
    const sd=tv.start_date?tv.start_date.split('T')[0]:null;
    const ed=tv.end_date?tv.end_date.split('T')[0]:sd;
    if(sd)_preAddBanner(sd,ed);
  });
  bdayThisWk.forEach(b=>_preAddBanner(b.due_date,b.due_date));
  holidayThisWk.forEach(h=>_preAddBanner(h.due_date,h.due_date));
  const _colPaddingPre=_preLanes.map(lanes=>lanes.size?`${(Math.max(...lanes)+1)*20}px`:'0');
  setTimeout(()=>{
    bannerEl.innerHTML='';
    const wrap=document.getElementById('wkcWrap');
    if(!wrap)return;
    const colEls=[...document.querySelectorAll('#wkcCols .wkc-col')];
    if(colEls.length!==7)return;
    const wrapRect=wrap.getBoundingClientRect();
    const headEl=document.getElementById('wkcHead');
    const headH=headEl?headEl.offsetHeight:0;
    const today2=tod();

    // Lane tracking: for each column, which row-lanes are occupied
    const colLanes=Array.from({length:7},()=>new Set());
    function pickLane(si,ei){for(let lane=0;;lane++){let ok=true;for(let i=si;i<=ei;i++){if(colLanes[i].has(lane)){ok=false;break;}}if(ok)return lane;}}

    function addBanner(label,startDs,endDs,s,onClick,isPast){
      const si=Math.max(0,wkDss.indexOf(wkDss.find(d=>d>=startDs)));
      const _eiRaw=wkDss.findIndex(d=>d>=(endDs||startDs));
      const ei=_eiRaw<0?6:Math.min(6,_eiRaw);
      if(si<0||si>6)return;
      const colStart=colEls[si],colEnd=colEls[ei];
      if(!colStart||!colEnd)return;
      const sr=colStart.getBoundingClientRect(),er=colEnd.getBoundingClientRect();
      const left=sr.left-wrapRect.left,right=er.right-wrapRect.left;
      const lane=pickLane(si,ei);
      for(let i=si;i<=ei;i++)colLanes[i].add(lane);
      const ban=document.createElement('div');ban.className='wkc-banner';
      ban.style.cssText=`left:${left+2}px;top:${headH+lane*20}px;width:${right-left-4}px;background:${s.bg};color:${s.t};border-color:${s.b}${isPast?';opacity:.35':''}`;
      ban.innerHTML=label;
      if(onClick)ban.addEventListener('click',onClick);
      bannerEl.appendChild(ban);
      return ban;
    }

    travelThisWk.sort((a,b)=>(a.start_date||'').localeCompare(b.start_date||''));
    travelThisWk.forEach(tv=>{
      const s=gc('travel');
      const sd=tv.start_date?tv.start_date.split('T')[0]:null;
      const ed=tv.end_date?tv.end_date.split('T')[0]:sd;
      const isPast=!!(ed&&ed<today2);
      const modeIconHtml=tv.travel_mode==='plane'?_PLANE_SVG:tv.travel_mode==='drive'?_CAR_SVG:'';
      const packIcon=`<span class="ban-pack-inline" title="Packing list">${_PACK_SVG}</span>`;
      const label=tv.destination?`${packIcon}${modeIconHtml}${escHtml(tv.name)} → ${escHtml(tv.destination)}`:`${packIcon}${modeIconHtml}${escHtml(tv.name)}`;
      const tripsEndsThisWeek=!ed||ed<=wkDss[6];
      const ban=addBanner(label,sd,ed,s,null,isPast);
      if(!ban)return;
      const tvSid='tv-'+tv.id;
      ban.dataset.tvid=String(tv.id);
      const pkEl=ban.querySelector('.ban-pack-inline');
      if(pkEl)pkEl.addEventListener('click',e=>{e.stopPropagation();openPackingModal(tv.id);});
      const del=document.createElement('button');del.className='ban-del';del.textContent='✕';
      del.addEventListener('click',e=>{e.stopPropagation();delTravel(tv.id);});
      ban.appendChild(del);
      ban.draggable=true;
      ban.addEventListener('dragstart',e=>{
        e.stopPropagation();
        dragId='travel::'+tv.id+'::0';
        e.dataTransfer.effectAllowed='move';
        document.body.classList.add('body-dragging');
        showWkcEdges(true);
      });
      ban.addEventListener('dragend',()=>{document.body.classList.remove('body-dragging');showWkcEdges(false);if(dragId&&dragId.startsWith('travel::'))dragId=null;});
      ban.addEventListener('click',e=>{
        if(e.target.classList.contains('ban-del'))return;
        e.stopPropagation();
        selectedTasks.clear();selectedTasks.add(tvSid);lastSelectedId=tvSid;
        applySelHighlight();
      });
      ban.addEventListener('dblclick',e=>{e.stopPropagation();openTravelModal(tv.id);});
      ban.addEventListener('contextmenu',e=>{
        e.preventDefault();e.stopPropagation();
        selectedTasks.clear();selectedTasks.add(tvSid);lastSelectedId=tvSid;
        applySelHighlight();
        showCtx(e,null,false,null,null,null,tv.id);
      });
    });
    // Birthday/holiday banners: previously decorative only (no click/context wiring, no data-sid),
    // which meant they weren't selectable at all — days that only had a birthday/holiday banner
    // and no real chips looked "empty" to keyboard nav (_wkcAdvanceDay/_wkcColKeyNav both key off
    // .chip[data-tid] inside the column) and got silently skipped. Wired up the same way travel
    // banners already are (click/contextmenu -> selectedTasks, id = the same bd-.../hd-... id
    // tRowExtra already uses elsewhere via selTask, so highlight/undo/etc. stay consistent app-wide).
    bdayThisWk.forEach(b=>{
      const s=gc('birthday');
      const bdDone=st.blocks.some(bl=>bl.cat==='Birthday'&&bl.title===b.name&&bl._done);
      const bdPast=!bdDone&&b.due_date<today2;
      const ban=addBanner(escHtml(b.name),b.due_date,b.due_date,s,null,bdDone||bdPast);
      if(!ban)return;
      ban.dataset.sid=b.id;ban.dataset.cat='birthday';ban.dataset.ds=b.due_date;
      ban.addEventListener('click',e=>{e.stopPropagation();selectedTasks.clear();selectedTasks.add(b.id);lastSelectedId=b.id;applySelHighlight();});
      ban.addEventListener('contextmenu',e=>{e.preventDefault();e.stopPropagation();selectedTasks.clear();selectedTasks.add(b.id);lastSelectedId=b.id;applySelHighlight();});
    });
    holidayThisWk.forEach(h=>{
      const s=gc('holiday');
      const hdPast=h.due_date<today2;
      const ban=addBanner(escHtml(h.name),h.due_date,h.due_date,s,null,hdPast);
      if(!ban)return;
      ban.dataset.sid=h.id;ban.dataset.cat='holiday';ban.dataset.ds=h.due_date;
      ban.addEventListener('click',e=>{e.stopPropagation();selectedTasks.clear();selectedTasks.add(h.id);lastSelectedId=h.id;applySelHighlight();});
      ban.addEventListener('contextmenu',e=>{e.preventDefault();e.stopPropagation();selectedTasks.clear();selectedTasks.add(h.id);lastSelectedId=h.id;applySelHighlight();});
    });

    // Set banner container height based on lanes used (paddingTop already set synchronously)
    let maxLane=-1;
    colLanes.forEach(lanes=>{const ml=lanes.size?Math.max(...lanes):-1;if(ml>maxLane)maxLane=ml;});
    if(maxLane>=0)bannerEl.style.height=`${headH+(maxLane+1)*20}px`;
  },10);

  // ── Render per-day columns ───────────────────────────────────────────────────
  // _wkcDragTid/_wkcDragSrcDs (in-column reorder tracking) are set/cleared directly in each
  // chip's own dragstart/dragend below — NOT via a delegated #wkcCols listener, because the
  // chip's dragstart handler calls stopPropagation(), which would block that from ever bubbling.
  const cols=document.getElementById('wkcCols');
  cols.innerHTML='';
  dates.forEach((date,di)=>{
    const ds=d2s(date);
    const col=document.createElement('div');col.className='wkc-col'+(ds===d2s(getDayDate(dayOff))&&!isDateToday(date)?' wkc-col-sel':'');
    col.dataset.ds=ds;
    col.style.paddingTop=_colPaddingPre[di];

    // Mouse-drag to create travel spanning days
    col.addEventListener('mousedown',e=>{
      if(e.button!==0)return;
      _pasteColDates=[ds];
      if(e.target.closest('.chip,.wkc-banner,button'))return;
      calDrag={active:true,startDs:ds,endDs:ds,view:'wkc',moved:false};
      tvDragStart=di;tvDragEnd=di;
      highlightTvDrag(dates);
      e.preventDefault();
    });
    col.addEventListener('mouseenter',()=>{
      if(!calDrag.active||calDrag.view!=='wkc')return;
      if(ds!==calDrag.startDs)calDrag.moved=true;
      calDrag.endDs=ds;
      tvDragEnd=di;
      highlightTvDrag(dates);
    });

    // Drag-over for task drop
    col.addEventListener('dragover',e=>{
      // Same-column reorder: show a placeholder divider at the insertion point, skip everything
      // else (edge-zone week-nav, travel drag-select) — those don't apply while reordering.
      if(_wkcDragTid&&_wkcDragSrcDs===ds){
        e.preventDefault();
        let ph=col.querySelector('.wkc-col-ph');
        if(!ph){ph=document.createElement('div');ph.className='wkc-col-ph';col.appendChild(ph);}
        const chips=[...col.querySelectorAll('.chip[data-tid]')].filter(c=>c.dataset.tid!==_wkcDragTid);
        let inserted=false;
        for(const c of chips){const rc=c.getBoundingClientRect();if(e.clientY<rc.top+rc.height/2){col.insertBefore(ph,c);inserted=true;break;}}
        if(!inserted){if(chips.length)chips[chips.length-1].after(ph);else col.appendChild(ph);}
        return;
      }
      // Skip if cursor is in edge zone — let wkcWrap handle it
      const wr=document.getElementById('wkcWrap');
      if(wr){const rr=wr.getBoundingClientRect();const _sun=[...document.querySelectorAll('#wkcCols .wkc-col')].pop();const _sunR=_sun?_sun.getBoundingClientRect().right:rr.right;if(e.clientX-rr.left<44||e.clientX>_sunR-44){col.classList.remove('drop-here');return;}}
      if(dragId&&dragId.startsWith('wkgoal::'))return;
      e.preventDefault();
      if(tvDragStart!==null){
        // Travel drag-select mode
        tvDragEnd=di;
        highlightTvDrag(dates);
      } else {
        col.classList.add('drop-here');const _eL=document.getElementById('wkcEdgeL'),_eR=document.getElementById('wkcEdgeR');if(_eL)_eL.classList.remove('active');if(_eR)_eR.classList.remove('active');
      }
    });
    col.addEventListener('dragleave',e=>{col.classList.remove('drop-here');if(!col.contains(e.relatedTarget)){const ph=col.querySelector('.wkc-col-ph');if(ph)ph.remove();}});
    col.addEventListener('dblclick',e=>{
      if(e.target.classList.contains('chip')||e.target.closest('.chip'))return;
      openQA('wkc',null,ds);
    });
    col.addEventListener('drop',async e=>{
      // Same-column reorder — takes priority over every cross-day/other-type branch below,
      // exactly like #todList's own reorder check in dropOnTodayList.
      if(_wkcDragTid&&_wkcDragSrcDs===ds){
        e.preventDefault();
        const draggedTid=_wkcDragTid;_wkcDragTid=null;_wkcDragSrcDs=null;
        const ph=col.querySelector('.wkc-col-ph');
        if(!ph)return;
        const children=[...col.children];
        const phIdx=children.indexOf(ph);
        const origOrder=[...col.querySelectorAll('.chip[data-tid]')].map(c=>c.dataset.tid);
        const chips=[...col.querySelectorAll('.chip[data-tid]')].filter(c=>c.dataset.tid!==draggedTid);
        const before=chips.filter(c=>children.indexOf(c)<phIdx).map(c=>c.dataset.tid);
        const after=chips.filter(c=>children.indexOf(c)>=phIdx).map(c=>c.dataset.tid);
        const newOrder=[...before,draggedTid,...after];
        ph.remove();
        if(JSON.stringify(newOrder)===JSON.stringify(origOrder))return; // dropped back where it started — no-op, no toast
        const m=_dayOrder();
        const prevOrder=m[ds]?[...m[ds]]:null;
        m[ds]=newOrder;_dayOrderSet(m);
        renderAll();
        pushUndo(()=>{const m2=_dayOrder();if(prevOrder)m2[ds]=prevOrder;else delete m2[ds];_dayOrderSet(m2);renderAll();},'Reordered day');
        return;
      }
      // If in edge zone, let wkcWrap handle it
      const _wr=document.getElementById('wkcWrap');
      if(_wr){const _r=_wr.getBoundingClientRect();if(e.clientX-_r.left<44||_r.right-e.clientX<44)return;}
      e.preventDefault();col.classList.remove('drop-here');
      if(!dragId)return;
      // Keep keyboard nav pointed at wherever the moved item actually landed — without this,
      // _wkcColKeyNav (Up/Down) keeps looking in the SOURCE day (still stale from the click that
      // selected it) and finds nothing there once the item's moved away, so arrow nav silently
      // no-ops right after a same-week drag-to-another-day move (2026-08-23 fix).
      _lastSelSurface='wkcCol';_lastSelWkcDs=ds;
      if(dragId.startsWith('travel::')){
        const parts=dragId.split('::');const tvId=parts[1],offsetDays=parseInt(parts[2])||0;
        const tv2=st.travel.find(x=>String(x.id)===String(tvId));
        if(tv2){
          const tvSd=(tv2.start_date||'').split('T')[0];const tvEd=(tv2.end_date||'').split('T')[0]||tvSd;
          const dur=Math.round((new Date(tvEd+'T00:00:00')-new Date(tvSd+'T00:00:00'))/86400000);
          const newStart=ds,newEnd=d2s(new Date(new Date(ds+'T00:00:00').getTime()+dur*86400000));
          const prevStart=tv2.start_date,prevEnd=tv2.end_date;
          tv2.start_date=newStart;tv2.end_date=newEnd;dragId=null;save();renderAll();
          sbReq('PATCH','travel',{start_date:newStart,end_date:newEnd},`?id=eq.${tvId}`);
          pushUndo(()=>{tv2.start_date=prevStart;tv2.end_date=prevEnd;save();renderAll();sbReq('PATCH','travel',{start_date:(prevStart||'').split('T')[0],end_date:(prevEnd||'').split('T')[0]},`?id=eq.${tvId}`);},'Moved trip');
        }
        dragId=null;return;
      }
      if(dragId.startsWith('rec::')){
        const [,recId,origDate,srcWkKey]=dragId.split('::');
        const r=st.recurring.find(x=>String(x.id)===String(recId));
        if(r&&ds!==origDate){
          // Key by the SOURCE week so the moved instance stays distinct from the destination week's own
          // occurrence (carry-forward). The out-of-week date is preserved by _normOvs.
          const wkKey=srcWkKey||getWkKey(wkOff);
          const _recSid='rec-virt-'+recId;
          const _isMultiRec=selectedTasks.has(_recSid)&&selectedTasks.size>1;
          const doThisTime=()=>{
            if(!r._dateOverrides)r._dateOverrides={};
            const prevOverride=r._dateOverrides[wkKey];
            const savedBlocks=st.blocks.filter(b=>b.recId&&String(b.recId)===String(r.id)&&b.ds===origDate).map(b=>({...b}));
            r._dateOverrides[wkKey]=ds;
            removeTBBlocksForDate(ds,{recId:r.id,oldDs:origDate});
            const _recOtherUndos=[];
            _moveOtherSelected(ds,_recSid,_recOtherUndos);
            save();renderAll();if(document.getElementById('tbGrid'))renderDayTB();
            sbReq('PATCH','wr_recurring_rules',{date_overrides:r._dateOverrides},recQs(r.id));
            pushUndo(()=>{
              if(prevOverride)r._dateOverrides[wkKey]=prevOverride;
              else delete r._dateOverrides[wkKey];
              st.blocks=st.blocks.filter(b=>!(b.recId&&String(b.recId)===String(r.id)&&b.ds===ds));
              savedBlocks.forEach(b=>{st.blocks.push(b);sbSaveBlock(b);});
              _recOtherUndos.forEach(fn=>fn());
              save();renderAll();if(document.getElementById('tbGrid'))renderDayTB();
              sbReq('PATCH','wr_recurring_rules',{date_overrides:r._dateOverrides},recQs(r.id));
            },'Moved recurring task'+(selectedTasks.size>1?'s':''));
          };
          // Interval cadences (monthly/quarterly/biannual/annual): ask this-time vs all-future.
          // Weekly/biweekly and multi-select keep the direct this-time move.
          if(!_isMultiRec&&['monthly','quarterly','biannual','annual'].includes(r.cadence)){
            dragId=null;
            showWrScopePicker(e,'⊘  This time only','↻  All future',doThisTime,()=>_recMoveAllFuture(r,wkKey,ds));
          } else doThisTime();
        }
        dragId=null;return;
      }
      // New-style WR rule dragged onto weekly calendar
      if(dragId.startsWith('wrrule::')){
        const ruleId=dragId.split('::')[1];
        const newWkKey=dsToWkKey(ds);
        const _wrRuleSid=selectedTasks.has('wrrule-virt-'+ruleId)?'wrrule-virt-'+ruleId:'wrrule-'+ruleId;
        const _isMultiWR=selectedTasks.has(_wrRuleSid)&&selectedTasks.size>1;
        const _curWkKey=getWkKey(wkOff);
        const _wrMoveIds=_isMultiWR?[...selectedTasks].filter(sid=>sid.startsWith('wrrule-')||sid.startsWith('wrrule-virt-')).map(sid=>sid.replace('wrrule-virt-','').replace('wrrule-','')):[ruleId];
        const _wrMoves=_wrMoveIds.map(rid=>{const r=st.wrRules.find(x=>String(x.id)===String(rid));if(!r)return null;return{r,rid,prevCur:r._dateOverrides?.[_curWkKey],prevNew:r._dateOverrides?.[newWkKey]};}).filter(Boolean);
        _wrMoves.forEach(({r})=>{if(!r._dateOverrides)r._dateOverrides={};if(_curWkKey!==newWkKey&&r._dateOverrides[_curWkKey]!==undefined)delete r._dateOverrides[_curWkKey];r._dateOverrides[newWkKey]=ds;});
        const _wrUndos=[()=>{_wrMoves.forEach(({r,rid,prevCur,prevNew})=>{if(!r._dateOverrides)r._dateOverrides={};if(_curWkKey!==newWkKey){if(prevCur!==undefined)r._dateOverrides[_curWkKey]=prevCur;else delete r._dateOverrides[_curWkKey];}if(prevNew!==undefined)r._dateOverrides[newWkKey]=prevNew;else delete r._dateOverrides[newWkKey];sbReq('PATCH','wr_recurring_rules',{date_overrides:r._dateOverrides},`?id=eq.${rid}`);});}];
        // Multi-select: also move all other selected items
        if(_isMultiWR){
          [...selectedTasks].forEach(sid=>{
            if(sid.startsWith('wrrule'))return;
            if(sid.startsWith('wrec-')){
              const rid=sid.replace('wrec-','');const r2=st.recurring.find(x=>String(x.id)===String(rid));
              if(r2){if(!r2._dateOverrides)r2._dateOverrides={};const p=r2._dateOverrides[wkKey];r2._dateOverrides[wkKey]=ds;sbReq('PATCH','wr_recurring_rules',{date_overrides:r2._dateOverrides},recQs(r2.id));
                _wrUndos.push(()=>{if(p)r2._dateOverrides[wkKey]=p;else delete r2._dateOverrides[wkKey];sbReq('PATCH','wr_recurring_rules',{date_overrides:r2._dateOverrides},recQs(r2.id));});}
            }else if(sid.startsWith('rec-virt-')){
              const rid=sid.replace('rec-virt-','');const r2=st.recurring.find(x=>String(x.id)===String(rid));
              if(r2){if(!r2._dateOverrides)r2._dateOverrides={};const p=r2._dateOverrides[wkKey];r2._dateOverrides[wkKey]=ds;sbReq('PATCH','wr_recurring_rules',{date_overrides:r2._dateOverrides},recQs(r2.id));
                _wrUndos.push(()=>{if(p!==undefined)r2._dateOverrides[wkKey]=p;else delete r2._dateOverrides[wkKey];sbReq('PATCH','wr_recurring_rules',{date_overrides:r2._dateOverrides},recQs(r2.id));});}
            }else if(sid.startsWith('pup-sess-')){
              const sessId=sid.replace('pup-sess-','');const sess=st.pupSessions.find(s=>String(s.id)===String(sessId));
              if(sess){const prev=sess.day_date;sess.day_date=ds;sbReqSilent('PATCH','pup_skill_sessions',{day_date:ds},`?id=eq.${sessId}`);
                _wrUndos.push(()=>{sess.day_date=prev;sbReqSilent('PATCH','pup_skill_sessions',{day_date:prev},`?id=eq.${sessId}`);});}
            }else if(sid.startsWith('vid-ov-')){
              const vidId=sid.replace('vid-ov-','');_vidAssignToDay(vidId,ds);
            }else if(sid.startsWith('shop-cal-')){
              const shopId=sid.replace('shop-cal-','');const s=st.shopping.find(x=>String(x.id)===String(shopId));
              if(s){const prev=s.due_date;s.due_date=ds;sbReqNullable('PATCH','shopping_list',{due_date:ds},`?id=eq.${s.id}`);
                _wrUndos.push(()=>{s.due_date=prev;sbReqNullable('PATCH','shopping_list',{due_date:prev||null},`?id=eq.${s.id}`);});}
            }else{
              const t=st.tasks.find(x=>String(x.id)===sid);
              if(t&&!t._virtual){const prev=t.due_date;t.due_date=ds;localOverrides[sid]={due_date:ds};pendingLocal.add(sid);sbReqNullable('PATCH','tasks',{due_date:ds},`?id=eq.${t.id}`);
                _wrUndos.push(()=>{t.due_date=prev;localOverrides[sid]={due_date:prev};pendingLocal.add(sid);sbReqNullable('PATCH','tasks',{due_date:prev},`?id=eq.${t.id}`);});}
            }
          });
        }
        save();dragId=null;renderAll();if(document.getElementById('tbGrid'))renderDayTB();
        _wrMoves.forEach(({r,rid})=>sbReq('PATCH','wr_recurring_rules',{date_overrides:r._dateOverrides},`?id=eq.${rid}`));
        pushUndo(()=>{_wrUndos.forEach(fn=>fn());save();renderAll();if(document.getElementById('tbGrid'))renderDayTB();},'Moved tasks to '+ds);
        dragId=null;return;
      }
      // Weekly reset task dragged onto calendar
      if(dragId.startsWith('wrec::')){
        const _wrecParts=dragId.split('::');const recId=_wrecParts[1];const _wrecSrcWk=_wrecParts[2]||'';
        const r=st.recurring.find(x=>String(x.id)===String(recId));
        const newWkKey=dsToWkKey(ds);
        const _wrecSid='wrec-'+recId;
        const _isMultiWrec=selectedTasks.has(_wrecSid)&&selectedTasks.size>1;
        const _wrecUndos=[];
        // Helper: move a recurring rule's override from old week to new week
        const _curWkKey=_wrecSrcWk||getWkKey(wkOff);
        const _moveRecOv=(rec,qs)=>{
          if(!rec._dateOverrides)rec._dateOverrides={};
          const prevCur=rec._dateOverrides[_curWkKey];
          const prevNew=rec._dateOverrides[newWkKey];
          // Remove from current week if moving to a different week
          if(_curWkKey!==newWkKey&&prevCur!==undefined)delete rec._dateOverrides[_curWkKey];
          rec._dateOverrides[newWkKey]=ds;
          removeTBBlocksForDate(ds,{recId:rec.id});
          sbReq('PATCH','wr_recurring_rules',{date_overrides:rec._dateOverrides},qs);
          _wrecUndos.push(()=>{if(_curWkKey!==newWkKey&&prevCur!==undefined)rec._dateOverrides[_curWkKey]=prevCur;if(prevNew!==undefined)rec._dateOverrides[newWkKey]=prevNew;else delete rec._dateOverrides[newWkKey];sbReq('PATCH','wr_recurring_rules',{date_overrides:rec._dateOverrides},qs);});
        };
        if(r)_moveRecOv(r,recQs(r.id));
        // Multi-select: also move all other selected items
        if(_isMultiWrec){
          [...selectedTasks].forEach(sid=>{
            if(sid===_wrecSid)return;
            if(sid.startsWith('wrec-')){
              const rid=sid.replace('wrec-','');const r2=st.recurring.find(x=>String(x.id)===String(rid));
              if(r2)_moveRecOv(r2,recQs(r2.id));
            }else if(sid.startsWith('wrrule-virt-')||sid.startsWith('wrrule-')){
              const rid=sid.replace('wrrule-virt-','').replace('wrrule-','');const r2=st.wrRules.find(x=>String(x.id)===String(rid));
              if(r2)_moveRecOv(r2,`?id=eq.${rid}`);
            }else if(sid.startsWith('rec-virt-')){
              const rid=sid.replace('rec-virt-','');const r2=st.recurring.find(x=>String(x.id)===String(rid));
              if(r2){if(!r2._dateOverrides)r2._dateOverrides={};const wk=getWkKey(wkOff);const p=r2._dateOverrides[wk];r2._dateOverrides[wk]=ds;sbReq('PATCH','wr_recurring_rules',{date_overrides:r2._dateOverrides},recQs(r2.id));
                _wrecUndos.push(()=>{if(p!==undefined)r2._dateOverrides[wk]=p;else delete r2._dateOverrides[wk];sbReq('PATCH','wr_recurring_rules',{date_overrides:r2._dateOverrides},recQs(r2.id));});}
            }else if(sid.startsWith('pup-sess-')){
              const sessId=sid.replace('pup-sess-','');const sess=st.pupSessions.find(s=>String(s.id)===String(sessId));
              if(sess){const prev=sess.day_date;sess.day_date=ds;sbReqSilent('PATCH','pup_skill_sessions',{day_date:ds},`?id=eq.${sessId}`);
                _wrecUndos.push(()=>{sess.day_date=prev;sbReqSilent('PATCH','pup_skill_sessions',{day_date:prev},`?id=eq.${sessId}`);});}
            }else if(sid.startsWith('vid-ov-')){
              const vidId=sid.replace('vid-ov-','');_vidAssignToDay(vidId,ds);
            }else if(sid.startsWith('shop-cal-')){
              const shopId=sid.replace('shop-cal-','');const s=st.shopping.find(x=>String(x.id)===String(shopId));
              if(s){const prev=s.due_date;s.due_date=ds;sbReqNullable('PATCH','shopping_list',{due_date:ds},`?id=eq.${s.id}`);
                _wrecUndos.push(()=>{s.due_date=prev;sbReqNullable('PATCH','shopping_list',{due_date:prev||null},`?id=eq.${s.id}`);});}
            }else{
              const t=st.tasks.find(x=>String(x.id)===sid);
              if(t&&!t._virtual){const prev=t.due_date;t.due_date=ds;localOverrides[sid]={due_date:ds};pendingLocal.add(sid);sbReqNullable('PATCH','tasks',{due_date:ds},`?id=eq.${t.id}`);
                _wrecUndos.push(()=>{t.due_date=prev;localOverrides[sid]={due_date:prev};pendingLocal.add(sid);sbReqNullable('PATCH','tasks',{due_date:prev},`?id=eq.${t.id}`);});}
            }
          });
        }
        save();dragId=null;renderAll();renderWkCal();if(document.getElementById('tbGrid'))renderDayTB();
        pushUndo(()=>{_wrecUndos.forEach(fn=>fn());save();renderAll();renderWkCal();if(document.getElementById('tbGrid'))renderDayTB();},'Moved tasks to '+ds);
        dragId=null;return;
      }
      // Pup session chip dragged to a new day — move the session
      if(dragId.startsWith('pupsess::')){
        const[,sessId,origDs]=dragId.split('::');
        if(ds!==origDs){
          const sess=st.pupSessions.find(s=>String(s.id)===String(sessId));
          if(sess){
            const already=st.pupSessions.find(s=>String(s.skill_id)===String(sess.skill_id)&&s.day_date===ds&&String(s.id)!==String(sessId));
            if(!already){
              const prev=sess.day_date;
              sess.day_date=ds;
              const _pupSid='pup-sess-'+sessId;
              const _otherUndos=[];
              _moveOtherSelected(ds,_pupSid,_otherUndos);
              save();dragId=null;renderPupSkillsHighlight();setTimeout(()=>{renderAll();if(document.getElementById('tbGrid'))renderDayTB();},0);
              sbReqSilent('PATCH','pup_skill_sessions',{day_date:ds},`?id=eq.${sessId}`);
              pushUndo(()=>{sess.day_date=prev;_otherUndos.forEach(fn=>fn());save();renderPupSkillsHighlight();renderAll();if(document.getElementById('tbGrid'))renderDayTB();sbReqSilent('PATCH','pup_skill_sessions',{day_date:prev},`?id=eq.${sessId}`);},'Moved pup session'+(selectedTasks.size>1?'s':''));
            }
          }
        }
        dragId=null;return;
      }
      // Pup skill dragged onto calendar day — create a session
      if(dragId.startsWith('pupskill::')){
        const skillId=dragId.split('::')[1];const _capDragId=dragId;
        dragId=null;
        const already=st.pupSessions.find(s=>String(s.skill_id)===String(skillId)&&s.day_date===ds);
        if(!already){
          const tmp='pss-tmp-'+Date.now();
          st.pupSessions.push({id:tmp,skill_id:skillId,day_date:ds,done:false});
          save();setTimeout(()=>{renderPupSkillsHighlight();renderWkCal();renderToday();},0);
          const sv=await sbReqSilent('POST','pup_skill_sessions',{skill_id:skillId,day_date:ds,done:false});
          if(sv&&sv[0]){const i=st.pupSessions.findIndex(s=>s.id===tmp);if(i>-1)st.pupSessions[i]=sv[0];save();renderWkCal();renderToday();}else save();
          const realId=st.pupSessions.find(s=>String(s.skill_id)===String(skillId)&&s.day_date===ds)?.id;
          pushUndo(()=>{st.pupSessions=st.pupSessions.filter(s=>!(String(s.skill_id)===String(skillId)&&s.day_date===ds));save();renderPupSkillsHighlight();renderWkCal();renderToday();if(realId)sbReqSilent('DELETE','pup_skill_sessions',null,`?id=eq.${realId}`);},'Added pup session');
        }
        return;
      }
      // Shopping item dragged onto calendar
      if(dragId.startsWith('shop::')){
        const shopId=dragId.split('::')[1];
        const _isMultiShop=selectedTasks.has('shop-cal-'+shopId)&&selectedTasks.size>1;
        const _shopMoveIds=_isMultiShop?[...selectedTasks].filter(sid=>sid.startsWith('shop-cal-')).map(sid=>sid.replace('shop-cal-','')):[shopId];
        const _shopMoves=_shopMoveIds.map(sid=>{const s=st.shopping.find(x=>String(x.id)===String(sid));return s?{s,prev:s.due_date,prevOrder:s.shop_order,prevDs:(s.due_date||'').split('T')[0],savedTBs:st.blocks.filter(b=>b.shopId&&String(b.shopId)===String(sid)&&b.ds===(s.due_date||'').split('T')[0]).map(b=>({...b}))}:null;}).filter(Boolean);
        if(_shopMoves.length){
          const newOrder=_shopTopOrder(_shopMoves[0].s);
          _shopMoves.forEach(({s},i)=>{s.due_date=ds;s.shop_order=newOrder-i;removeTBBlocksForDate(ds,{shopId:s.id,oldDs:_shopMoves[i].prevDs});});
          const _shopOtherUndos=[];
          if(_isMultiShop)_moveOtherSelected(ds,'shop-cal-'+shopId,_shopOtherUndos,['shop-cal-']);
          save();dragId=null;renderAll();renderWkCal();if(document.getElementById('tbGrid'))renderDayTB();
          _shopMoves.forEach(({s})=>sbReqNullable('PATCH','shopping_list',{due_date:ds,shop_order:s.shop_order},`?id=eq.${s.id}`));
          pushUndo(()=>{
            _shopMoves.forEach(({s,prev,prevOrder,savedTBs})=>{s.due_date=prev;s.shop_order=prevOrder;savedTBs.forEach(b=>{if(!st.blocks.find(x=>x.id===b.id))st.blocks.push(b);sbSaveBlock(b);});sbReqNullable('PATCH','shopping_list',{due_date:prev||null,shop_order:prevOrder??null},`?id=eq.${s.id}`);});
            _shopOtherUndos.forEach(fn=>fn());
            save();renderAll();renderWkCal();if(document.getElementById('tbGrid'))renderDayTB();
          },'Assigned shopping item to '+ds);
        }
        dragId=null;return;
      }
      // Video dragged onto calendar
      if(dragId.startsWith('vid::')){
        const vidId=dragId.split('::')[1];
        const _vidSid='vid-ov-'+vidId;
        const _isMultiVid=selectedTasks.has(_vidSid)&&selectedTasks.size>1;
        // Merge the dragged item's own undo (pushed inside _vidAssignToDay) with the other selected
        // items' undo into ONE pushUndo, so a single Undo reverts the whole group — previously these
        // were two separate undo-stack entries, so one Undo press only reverted the "other" items and
        // left the actually-dragged item still moved (2026-08-25 fix, reported as "only undoing one at
        // a time"). Safe pop: only takes the entry if _vidAssignToDay actually pushed one (it can
        // no-op via an early-return guard, e.g. "already on this day").
        const _lenBefore=undoStack.length;
        _vidAssignToDay(vidId,ds);
        const _selfUndo=(undoStack.length>_lenBefore)?undoStack.pop():null;
        if(_isMultiVid){
          const _vidOtherUndos=[];
          _moveOtherSelected(ds,_vidSid,_vidOtherUndos);
          save();renderAll();if(document.getElementById('tbGrid'))renderDayTB();
          if(_vidOtherUndos.length||_selfUndo)pushUndo(()=>{_vidOtherUndos.forEach(fn=>fn());if(_selfUndo)_selfUndo.fn();save();renderAll();if(document.getElementById('tbGrid'))renderDayTB();},'Moved tasks to '+ds);
        }else if(_selfUndo){
          undoStack.push(_selfUndo);
        }
        dragId=null;return;
      }
      if(dragId.startsWith('vidstep::')){
        const parts=dragId.split('::');const _vsVid=parts[1],_vsStep=parts[2],_vsSrcDay=parts[3]||null;
        // Selection id matching the format `_moveOtherSelected` already knows how to move
        // (`vidstep-<vid>-<step>-<day>`, see the virtual-task construction, ~line 4712) — needed so a
        // multi-selected drag of several video-stage chips moves ALL of them, not just the one actually
        // dragged (2026-08-24 fix: this branch never called `_moveOtherSelected` at all, unlike every
        // other drag-type branch here, so a second selected vidstep chip silently never moved).
        const _vsSid='vidstep-'+_vsVid+'-'+_vsStep+(_vsSrcDay?('-'+_vsSrcDay):'');
        const _vsIsMultiSel=selectedTasks.has(_vsSid)&&selectedTasks.size>1;
        const _vsIsMulti=_vsStep!=='step_thumbnail'&&_vsStep!=='step_description';
        if(_vsIsMulti&&_vsSrcDay&&_vsSrcDay!==ds){
          // Multi-day step: move only source day's blocks to target day
          const _vsMoved=st.blocks.filter(bl=>String(bl._vidStepVid)===String(_vsVid)&&bl._vidStepName===_vsStep&&bl.ds===_vsSrcDay);
          const _vsPrevBlks=_vsMoved.map(bl=>({id:bl.id,ds:bl.ds}));
          _vsMoved.forEach(bl=>{bl.ds=ds;sbUpdateBlock(bl.id,{day_date:ds});});
          // Update daymap for the moved instance only: primary if it matches src day, else swap extraDay
          const _vsM=_vidStepDayMap();const _vsK=_vsVid+'::'+_vsStep;
          const _vsPrevMap=_vsM[_vsK]?JSON.parse(JSON.stringify(_vsM[_vsK])):null;
          const _vsE=_vsM[_vsK];
          if(!_vsE)_vsM[_vsK]={ds:ds,done:false};
          else if(_vsE.ds===_vsSrcDay)_vsE.ds=ds;
          else if(_vsE.extraDays&&_vsE.extraDays.includes(_vsSrcDay)){_vsE.extraDays=_vsE.extraDays.filter(d=>d!==_vsSrcDay);if(_vsE.ds!==ds&&!_vsE.extraDays.includes(ds))_vsE.extraDays.push(ds);if(!_vsE.extraDays.length)delete _vsE.extraDays;}
          if(_vsE)_vidStepMoveDoneDay(_vsE,_vsSrcDay,ds);
          _vidStepDayMapSet(_vsM);
          // Merge this item's own undo with the other selected items' undo into ONE pushUndo (below)
          // instead of two separate stack entries — see the vid:: branch above for why (2026-08-25 fix).
          const _vsSelfUndo=()=>{
            _vsPrevBlks.forEach(p=>{const bl=st.blocks.find(x=>x.id===p.id);if(bl){bl.ds=p.ds;sbUpdateBlock(bl.id,{day_date:p.ds});}});
            const m2=_vidStepDayMap();if(_vsPrevMap)m2[_vsK]=_vsPrevMap;else delete m2[_vsK];_vidStepDayMapSet(m2);
          };
          save();renderAll();if(document.getElementById('tbGrid'))renderDayTB();
          const _vsOtherUndos=[];
          if(_vsIsMultiSel)_moveOtherSelected(ds,_vsSid,_vsOtherUndos);
          if(_vsOtherUndos.length){save();renderAll();if(document.getElementById('tbGrid'))renderDayTB();}
          pushUndo(()=>{
            _vsSelfUndo();_vsOtherUndos.forEach(fn=>fn());
            save();renderAll();if(document.getElementById('tbGrid'))renderDayTB();
          },'Moved step'+(_vsOtherUndos.length?'s':''));
        } else {
          const _lenBefore=undoStack.length;
          _vidStepAssignToDay(_vsVid,_vsStep,ds);
          const _selfUndo=(undoStack.length>_lenBefore)?undoStack.pop():null;
          if(_vsIsMultiSel){
            const _vsOtherUndos2=[];
            _moveOtherSelected(ds,_vsSid,_vsOtherUndos2);
            save();renderAll();if(document.getElementById('tbGrid'))renderDayTB();
            if(_vsOtherUndos2.length||_selfUndo)pushUndo(()=>{_vsOtherUndos2.forEach(fn=>fn());if(_selfUndo)_selfUndo.fn();save();renderAll();if(document.getElementById('tbGrid'))renderDayTB();},'Moved tasks to '+ds);
          }else if(_selfUndo){
            undoStack.push(_selfUndo);
          }
        }
        dragId=null;return;
      }
      if(dragId.startsWith('fin-cancel::')){dragId=null;return;}
      const _dragSid=String(dragId);
      const _isMulti=selectedTasks.has(_dragSid)&&selectedTasks.size>1;
      // Also move all other selected items when multi-dragging
      const _mixedUndos=[];
      if(_isMulti){
        _moveOtherSelected(ds,_dragSid,_mixedUndos);
      }
      const _taskSids=_isMulti?[...selectedTasks].filter(sid=>{const _t=st.tasks.find(x=>String(x.id)===sid);return _t&&!_t._virtual;}):[_dragSid];
      const _moved=_taskSids.map(sid=>({t:st.tasks.find(x=>String(x.id)===sid),prev:null})).filter(x=>x.t);
      if(_moved.length){
        _moved.forEach(x=>{x.prev=x.t.due_date;});
        _moved.forEach(x=>{
          const prevDs=(x.prev||'').split('T')[0];
          x.savedTBs=st.blocks.filter(b=>String(b.taskId)===String(x.t.id)&&b.ds===prevDs).map(b=>({...b}));
          x.t.due_date=ds;
          localOverrides[String(x.t.id)]={due_date:ds};pendingLocal.add(String(x.t.id));
          removeTBBlocksForDate(ds,{taskId:x.t.id,oldDs:prevDs});
          // Auto-create timeblock on new day if task had one or has @time in name
          const _timeRx=/@(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\s*(?:-\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)?)?/i;
          const _tmM=x.t.name.match(_timeRx);
          let _newSm=null,_newDur=null;
          if(x.savedTBs.length){_newSm=x.savedTBs[0].sm;_newDur=x.savedTBs[0].dur;}
          else if(_tmM){const _eAp=(_tmM[6]||'').toLowerCase();const _sAp=(_tmM[3]||_tmM[6]||'').toLowerCase();let h=parseInt(_tmM[1]),mm=parseInt(_tmM[2]||'0');if(_sAp==='pm'&&h!==12)h+=12;else if(_sAp==='am'&&h===12)h=0;else if(!_sAp&&h>=1&&h<=8)h+=12;_newSm=h*60+mm;if(_tmM[4]){let eh=parseInt(_tmM[4]),emm=parseInt(_tmM[5]||'0');if(_eAp==='pm'&&eh!==12)eh+=12;else if(_eAp==='am'&&eh===12)eh=0;else if(!_eAp&&eh>=1&&eh<=8)eh+=12;const endSm=eh*60+emm;if(endSm>_newSm)_newDur=endSm-_newSm;}if(!_newDur){const lc=(x.t.category||'').toLowerCase();_newDur=lc==='social'?180:lc==='work'||lc==='my work'||lc==='recurring'?60:30;}}
          if(_newSm!==null&&!st.blocks.some(b=>String(b.taskId)===String(x.t.id)&&b.ds===ds)){const _nb={id:crypto.randomUUID(),title:x.t.name,ds,sm:_newSm,dur:_newDur,cat:x.t.category||'',taskId:String(x.t.id)};st.blocks.push(_nb);sbSaveBlock(_nb);}
        });
        dragId=null;save();renderAll();if(document.getElementById('tbGrid'))renderDayTB();
        pushUndo(()=>{
          _moved.forEach(x=>{x.t.due_date=x.prev;localOverrides[String(x.t.id)]={due_date:x.prev};pendingLocal.add(String(x.t.id));const _newBlks=st.blocks.filter(b=>String(b.taskId)===String(x.t.id)&&b.ds===ds);_newBlks.forEach(b=>sbDeleteBlock(b.id));st.blocks=st.blocks.filter(b=>!(String(b.taskId)===String(x.t.id)&&b.ds===ds));x.savedTBs.forEach(b=>{if(!st.blocks.find(y=>y.id===b.id))st.blocks.push(b);sbSaveBlock(b);});sbReqNullable('PATCH','tasks',{due_date:x.prev},`?id=eq.${x.t.id}`).then(()=>{delete localOverrides[String(x.t.id)];pendingLocal.delete(String(x.t.id));});});
          _mixedUndos.forEach(fn=>fn());
          save();renderAll();if(document.getElementById('tbGrid'))renderDayTB();
        },'Moved task'+(_moved.length>1?'s':''));
        await Promise.all(_moved.map(x=>sbReqNullable('PATCH','tasks',{due_date:ds},`?id=eq.${x.t.id}`).then(()=>pendingLocal.delete(String(x.t.id)))));
      } else { dragId=null; }
    });

    // Exclude travel+birthday from per-col chips (shown as banners instead)
    // Non-WR recurring: check current week + past weeks for overrides moved forward
    const _recSeenDay=new Set();const virtForDay=[];const virtForDayDone=[];
    for(let _pw=wkOff;_pw>=wkOff-4;_pw--){
      getRecurringWeekTasks(_pw).filter(v=>v.due_date===ds&&!_recSeenDay.has(String(v._recId))).forEach(v=>{
        _recSeenDay.add(String(v._recId));
        if(v.done)virtForDayDone.push(v);else virtForDay.push(v);
      });
    }
    const wkKey2=getWkKey(wkOff);
    // Add weekly reset tasks pinned to this date — check current week AND past weeks (overdue moved forward)
    const _wrecSeenDay=new Set();const wrecForDay=[];const wrecForDayDone=[];
    for(let _pw=wkOff;_pw>=wkOff-4;_pw--){const _pwk=getWkKey(_pw);
      st.recurring.filter(r=>(r.is_weekly_reset===true||r.is_weekly_reset==='true')&&r._dateOverrides&&r._dateOverrides[_pwk]===ds&&!_wrecSeenDay.has(String(r.id))).forEach(r=>{
        _wrecSeenDay.add(String(r.id));const _isDone=!!(r._doneByWk&&r._doneByWk[_pwk]);
        const _wn=_recWkNote(r,_pwk);
        const item={id:'rec-virt-'+r.id,name:r.name,category:'Recurring',due_date:ds,done:_isDone,_recId:r.id,_virtual:true,_wkKey:_pwk,_isWrec:true,_wkNote:_wn};
        if(_isDone)wrecForDayDone.push(item);else wrecForDay.push(item);
      });
    }
    const _wrRuleSeenDay=new Set();const wrRulesForDay=[];const wrRulesForDayDone=[];
    for(let _pw=wkOff;_pw>=wkOff-4;_pw--){const _pwk=getWkKey(_pw);
      st.wrRules.filter(r=>r._dateOverrides&&r._dateOverrides[_pwk]===ds&&!_wrRuleSeenDay.has(String(r.id))&&!(st.wrOverrides||[]).some(o=>String(o.rule_id)===String(r.id)&&o.wk_key===_pwk&&o.override_type==='skip')).forEach(r=>{
        _wrRuleSeenDay.add(String(r.id));const _isDone=isDoneWRRule(r.id,_pwk);
        const _wnr=_recWkNote(r,_pwk);
        const item={id:'wrrule-virt-'+r.id,name:r.name,category:'Recurring',due_date:ds,done:_isDone,_ruleId:r.id,_virtual:true,_wkKey:_pwk,_isWrRule:true,_wkNote:_wnr};
        if(_isDone)wrRulesForDayDone.push(item);else wrRulesForDay.push(item);
      });
    }
    // Add shopping items assigned to this date
    const shopForDay=st.shopping.filter(s=>s.due_date===ds&&!s.done).map(s=>({id:'shop-cal-'+s.id,name:s.name,category:'Shopping',due_date:ds,done:false,_shopId:s.id,_virtual:true,_type:'shop',link:s.link}));
    const shopForDayDone=st.shopping.filter(s=>s.due_date===ds&&s.done).map(s=>({id:'shop-cal-done-'+s.id,name:s.name,category:'Shopping',due_date:ds,done:true,_shopId:s.id,_virtual:true,_type:'shop',link:s.link}));
    const _mkPupSessItem=(s,done)=>{const skill=(st.pup_skills||[]).find(x=>String(x.id)===String(s.skill_id));if(!skill)return null;return{id:'pup-sess-'+(done?'done-':'')+s.id,name:skill.skill,category:'Recurring',due_date:ds,done,_pupSessId:s.id,_skillId:s.skill_id,_pup:skill.pup,_virtual:true,_type:'pup'};};
    const pupSessForDay=(st.pupSessions||[]).filter(s=>s.day_date===ds&&!s.done).map(s=>_mkPupSessItem(s,false)).filter(Boolean);
    const pupSessForDayDone=(st.pupSessions||[]).filter(s=>s.day_date===ds&&s.done).map(s=>_mkPupSessItem(s,true)).filter(Boolean);
    // Add videos assigned to this date
    const _vdm=_vidDayMap();
    const _vPend=v=>v.status==='published'&&typeof _vidGroupFullyComplete==='function'&&!_vidGroupFullyComplete(v);
    const _hasTabTask=vid=>{const m='_vid:'+vid;return st.tasks.some(t=>t.notes&&t.notes.includes(m));};
    const _vidOnTB=new Set(st.blocks.filter(b=>b.ds===ds&&b._vidId).map(b=>String(b._vidId)));
    const vidForDay=(st.videos||[]).filter(v=>!v.is_deleted&&(((_vdm[String(v.id)]===ds)&&v.status!=='published')||_vidOnTB.has(String(v.id))||(_vPend(v)&&v.post_date===ds&&!_hasTabTask(v.id)))).map(v=>({id:'vid-ov-'+v.id,name:v.topic||v.title,category:'Videos',due_date:ds,done:v.status==='published',_vidId:v.id,_virtual:true,_type:'vid'}));
    const vidStepForDay=_vidStepTasksForDay(ds);
    const vidStepDone=vidStepForDay.filter(t=>t.done);
    const vidStepUndone=vidStepForDay.filter(t=>!t.done);
    const finCancelForDay=typeof _finCancelTasksForDate==='function'?_finCancelTasksForDate(ds):[];
    const undoneDay=sortTasksForDay([
      ...st.tasks.filter(t=>t.due_date&&t.due_date.split('T')[0]===ds&&!t.done&&t.category!=='Weekly Goals'),
      ...virtForDay,
      ...wrecForDay,
      ...wrRulesForDay,
      ...shopForDay,
      ...pupSessForDay,
      ...vidForDay,
      ...vidStepUndone,
      ...finCancelForDay
    ],ds);
    const doneDay=sortTasksForDay([
      ...st.tasks.filter(t=>t.due_date&&t.due_date.split('T')[0]===ds&&t.done&&t.category!=='Weekly Goals'),
      ...virtForDayDone,
      ...wrecForDayDone,
      ...wrRulesForDayDone,
      ...shopForDayDone,
      ...pupSessForDayDone,
      ...vidStepDone
    ],ds);
    let dayTasks=[...undoneDay,...doneDay];
    dayTasks.forEach(t=>{
      const ov=isOv(t.due_date)&&!t.done,imp=t.important&&!ov&&!t.done;
      const _chipCat=(t._isWrec||t._isWrRule)?'weekly_reset':(t._virtual&&t._recId?'recurring':t.category);
      const s=ov?_OV():imp?_IMP():(t._type==='fin-cancel'&&!t.done)?_IMP():t._type==='vid'?gc('videos'):t._type==='vidstep'?gc('videos'):t._type==='pup'?_pupSessStyle():gc(_chipCat);
      const _chipRule=t._isWrRule?(st.wrRules||[]).find(x=>String(x.id)===String(t._ruleId)):(t._recId?(st.recurring||[]).find(x=>String(x.id)===String(t._recId)):null);
      // Border indicator is regular-tasks-only (recurring/WR "notes" are a different concept — this
      // week's custom note or the rule's permanent note — so they get the hover tooltip below but no
      // visual border, matching the Today-list treatment).
      const _chipRegularNote=!t._virtual?((t.notes&&!t.notes.startsWith('_vid:')&&t.notes.trim())||''):'';
      const _chipNoteText=_chipRegularNote||(t._virtual?(t._wkNote||(_chipRule&&_chipRule.notes&&_chipRule.notes.trim())||''):'');
      const chip=document.createElement('div');chip.className='chip'+(t.done?' done-chip':'')+(t._type==='fin-cancel'&&!t.done?' imp-row':'');
      chip.style.cssText=`background:${s.bg};color:${s.t};border-color:${s.b}${_chipRegularNote?`;border-left:2px solid ${s.d}80`:''}`;
      if(_chipNoteText)chip.dataset.note=_chipNoteText;
      if(!t._virtual)chip.dataset.tid=String(t.id);
      else if(t._type==='shop')chip.dataset.tid='shop-cal-'+t._shopId;
      else if(t._isWrRule)chip.dataset.tid='wrrule-virt-'+t._ruleId;
      else if(t._isWrec)chip.dataset.tid='wrec-'+t._recId;
      else if(t._recId)chip.dataset.tid='rec-virt-'+t._recId;
      else if(t._type==='vid')chip.dataset.tid='vid-ov-'+t._vidId;
      else if(t._type==='vidstep')chip.dataset.tid=t.id;
      else if(t._type==='pup')chip.dataset.tid='pup-sess-'+t._pupSessId;
      else if(t._type==='fin-cancel')chip.dataset.tid='fin-cancel-'+t._subId;
      // Stashes the item's TRUE originating week (t._wkKey) — for a carried/lookback occurrence
      // (e.g. a still-undone recurring task from LAST week showing pinned to today), this is NOT
      // the same as the currently-viewed week. The Cmd+←/→ move-by-day handler (features.js) reads
      // this to know which week's _dateOverrides entry actually needs updating — see the comment
      // there for the bug this fixes ("HEB from last week... won't let me move to tomorrow").
      if(t._wkKey)chip.dataset.wkkey=t._wkKey;
      chip.draggable=true;
      chip.addEventListener('dragstart',e2=>{
        // Set directly here, not via a delegated #wkcCols listener — this handler calls
        // e2.stopPropagation() below, which blocks dragstart from ever bubbling up to a
        // container-level listener (that's why the #wkcCols delegated one never fired).
        _wkcDragTid=chip.dataset.tid;_wkcDragSrcDs=ds;
        if(t._type==='fin-cancel'){dragId='fin-cancel::'+t._subId;}
        else if(t._type==='vid'){dragId='vid::'+t._vidId;}
        else if(t._type==='vidstep'){dragId='vidstep::'+t._vidId+'::'+t._vidStep+'::'+ds;}
        else if(t._type==='pup'){dragId='pupsess::'+t._pupSessId+'::'+ds;}
        else if(t._type==='shop'){dragId='shop::'+t._shopId;}
        else if(t._isWrRule){dragId='wrrule::'+t._ruleId;}
        else if(t._isWrec){dragId='wrec::'+t._recId+'::'+(t._wkKey||'');}
        else if(t._virtual){dragId='rec::'+t._recId+'::'+t.due_date+'::'+(t._wkKey||'');}
        else{dragId=String(t.id);}
        document.body.classList.add('body-dragging');
        chip.style.opacity='.4';showWkcEdges(true);e2.stopPropagation();
      });
      chip.addEventListener('dragend',()=>{chip.style.opacity='1';document.body.classList.remove('body-dragging');showWkcEdges(false);_wkcDragTid=null;_wkcDragSrcDs=null;document.querySelectorAll('.wkc-col-ph').forEach(p=>p.remove());});
      const chk=document.createElement('input');chk.type='checkbox';chk.className='wchk';chk.checked=t.done;
      chk.addEventListener('change',e2=>{
        e2.stopPropagation();
        if(t._type==='fin-cancel'){togFinCancelDone(t._subId,chk.checked);}
        else if(t._type==='vid'){if(chk.checked)_vidCompleteFromOv(t._vidId,chk);else _vidUncompleteFromOv(t._vidId);}
        else if(t._type==='vidstep'){_vidStepToggleDone(t._vidId,t._vidStep,chk.checked,false,t.due_date);}
        else if(t._type==='pup'){togPupSessionDone(t._pupSessId,chk.checked);}
        else if(t._type==='shop'){togShop(t._shopId,chk.checked);}
        else if(t._isWrRule){togWrRule(String(t._ruleId),chk.checked,t._wkKey||getWkKey(wkOff));}
        else if(t._isWrec){togRec(t._recId,chk.checked);}
        else if(t._virtual){togRecVirt(t._recId,chk.checked,t._wkKey||getWkKey(wkOff));}
        else{toggleTask(t.id,chk.checked,'week');}
      });
      const _chipPrefix=_hebBadge(t.name,t._wkKey)+_pupBadge(t.name);
      const _wkNoteSuffix=t._wkNote?` <span style="opacity:.5;font-size:8px">@${escHtml(t._wkNote)}</span>`:'';
      const nm=document.createElement('span');nm.className='chip-name';nm.innerHTML=_chipPrefix+tmIcon(t)+escHtml(t._type==='pup'?_pupDisplayName(t):t.name)+(t._type==='shop'?_shopLinkBadgeInline(t.link):'')+_wkNoteSuffix;
      // name click handled by chip click→selTask, dblclick→openEditTask
      chip.appendChild(chk);chip.appendChild(nm);
      // Bind click handlers for inline badge icons
      const _hebEl=nm.querySelector('.heb-cnt');if(_hebEl)_hebEl.addEventListener('click',ev=>{ev.stopPropagation();openGroceryModal(t._wkKey);});
      const _pupEl=nm.querySelector('.pup-link-badge');if(_pupEl)_pupEl.addEventListener('click',ev=>{ev.stopPropagation();if(typeof _openPupFocusModal==='function')_openPupFocusModal(null);});
      if(t._type==='vid'){
        const _v2=(st.videos||[]).find(x=>String(x.id)===String(t._vidId));
        if(_v2){const _steps2=typeof VID_STEPS_CORE!=='undefined'?VID_STEPS_CORE:(typeof VID_STEPS!=='undefined'?VID_STEPS:[]);const _app2=_steps2.filter(s=>_v2[s]!=='na');const _dn2=_app2.filter(s=>_v2[s]==='done').length;const _pct2=_app2.length?Math.round(_dn2/_app2.length*100):0;
          const pctEl=document.createElement('span');pctEl.style.cssText='font-size:8px;opacity:.5;flex-shrink:0;margin-left:auto';pctEl.textContent=_pct2+'%';chip.appendChild(pctEl);}
      }
      chip.addEventListener('contextmenu',e=>{
        if(t._isWrRule){showWrRuleCtx(e,String(t._ruleId),t._wkKey||getWkKey(wkOff));}
        else if((t._isWrec||t._virtual)&&t._recId){showWrRuleCtx(e,String(t._recId),t._wkKey||getWkKey(wkOff));}
        else if(!t._virtual)showCtx(e,t.id);
      });
      chip.addEventListener('click',e=>{
        if(e.target.closest('.wchk')||e.target.closest('.chip-del'))return;
        // Use data-tid as selection id (works for regular tasks, shop-cal-, and wrec- items)
        const sid=chip.dataset.tid||String(t.id);
        if(!sid)return;
        e.stopPropagation();
        // Weekly-cal has its own hand-rolled selection here rather than calling selTask() — set
        // the surface flag directly so _wkcColKeyNav/_shopOvKeyNav/_todListKeyNav know this click
        // (not a click in #todList or #shopOv) owns the next keystroke, even when the same
        // underlying item's id also renders in one of those (e.g. a shop item due today).
        _lastSelSurface='wkcCol';_lastSelWkcDs=ds;
        if(e.metaKey||e.ctrlKey){
          if(selectedTasks.has(sid))selectedTasks.delete(sid);else selectedTasks.add(sid);
          lastSelectedId=sid;
        } else if(e.shiftKey&&lastSelectedId){
          const col=chip.closest('.wkc-col');
          const allChips=col?[...col.querySelectorAll('.chip[data-tid]')]:[...document.querySelectorAll('#mCells .mcell-t[data-tid]')];
          const ids=allChips.map(el=>el.dataset.tid);
          const a=ids.indexOf(lastSelectedId),b=ids.indexOf(sid);
          if(a>-1&&b>-1){const lo=Math.min(a,b),hi=Math.max(a,b);ids.slice(lo,hi+1).forEach(x=>selectedTasks.add(x));}
          else selectedTasks.add(sid);
          lastSelectedId=sid;
        } else {
          selectedTasks.clear();selectedTasks.add(sid);lastSelectedId=sid;
        }
        applySelHighlight();
      });
      chip.addEventListener('dblclick',e=>{e.stopPropagation();if(t._type==='fin-cancel'){showPage('finance');}else if(t._type==='vid'){if(typeof openVidEdit==='function')openVidEdit(t._vidId);}else if(t._type==='pup'){openPupEditModal(t._skillId);}else if(t._type==='shop')tiDblShop(e,t._shopId);else if(t.notes&&t.notes.startsWith('_vid:')){if(typeof openVidEdit==='function')openVidEdit(t.notes.replace('_vid:',''));}else if(!t._virtual)tiDbl(e,t.id);else tiDblRec(e,t._recId,t._wkKey||getWkKey(wkOff));});
      const dx=document.createElement('button');dx.className='chip-del';dx.textContent='✕';
      dx.title=(t._type==='vid'||t._type==='vidstep'||t._type==='shop'||t._isWrec||t._isWrRule)?'Remove from calendar':(t._virtual&&t._recId)?'Delete recurring task':'Delete task';
      dx.addEventListener('click',e2=>{
        e2.stopPropagation();
        if(t._type==='vid'){_vidUnassignDay(t._vidId);return;}
        if(t._type==='pup'){removePupSession(t._pupSessId);return;}
        if(t._type==='shop'){
          const s=st.shopping.find(x=>String(x.id)===String(t._shopId));
          if(s){const prev=s.due_date;const linkedShopBlks=st.blocks.filter(b=>b.shopId&&String(b.shopId)===String(t._shopId)).map(b=>({...b}));s.due_date=null;st.blocks=st.blocks.filter(b=>!(b.shopId&&String(b.shopId)===String(t._shopId)));linkedShopBlks.forEach(b=>sbDeleteBlock(b.id));save();renderAll();renderWkCal();
            sbReqNullable('PATCH','shopping_list',{due_date:null},`?id=eq.${s.id}`);
            pushUndo(()=>{s.due_date=prev;linkedShopBlks.forEach(b=>{if(!st.blocks.find(x=>x.id===b.id))st.blocks.push(b);sbSaveBlock(b);});save();renderAll();renderWkCal();sbReqNullable('PATCH','shopping_list',{due_date:prev||null},`?id=eq.${s.id}`);},'Removed from calendar');}
        } else if(t._isWrRule){
          const _rid=String(t._ruleId),_wk=t._wkKey||getWkKey(wkOff);
          showWrScopePicker(e2,'⊘  Skip this week only','✕  Delete rule (all future)',
            ()=>writeWrOverride(_rid,_wk,{override_type:'skip'},{undoLabel:'Skipped WR task this week'}),
            ()=>wrCtxDeleteRule(_rid),'⊠  Remove from views',()=>unscheduleWrRule(_rid,_wk));
        } else if(t._isWrec){
          const _rid=String(t._recId),_wk=t._wkKey||getWkKey(wkOff);
          showWrScopePicker(e2,'⊘  Skip this week only','✕  Delete recurring task',
            ()=>skipWRec(_rid,_wk),
            ()=>delRec(_rid),'⊠  Remove from views',()=>unscheduleWRec(_rid,_wk));
        } else if(t._type==='vidstep'){
          _vidStepUnassign(t._vidId,t._vidStep,t.due_date);
        } else if(t._type==='fin-cancel'){
          delTask(t.id,e2);
        } else if(t._virtual&&t._recId){
          const _rid=String(t._recId),_wk=t._wkKey||getWkKey(wkOff);
          showWrScopePicker(e2,'⊘  Skip this week only','✕  Delete recurring task',
            ()=>skipRecVirtThisWk(_rid,_wk),
            ()=>delRec(_rid));
        } else{delTask(t.id,e2);}
      });
      chip.appendChild(dx);
      col.appendChild(chip);
    });

    cols.appendChild(col);
  });

  // ── Goals This Week column ────────────────────────────────────────────────
  const wkStart=d2s(dates[0]),wkEnd=d2s(dates[6]);
  const goalsCol=document.createElement('div');goalsCol.className='wkc-goals-col';goalsCol.style.paddingTop='0';
  goalsCol.addEventListener('dblclick',e=>{
    if(e.target.classList.contains('chip')||e.target.closest('.chip'))return;
    openQA('wkc',null,d2s(getDayDate(0)),'Weekly Goals');
  });
  const goalsUndone=st.tasks.filter(t=>t.category==='Weekly Goals'&&!t.done&&t.due_date&&t.due_date.split('T')[0]>=wkStart&&t.due_date.split('T')[0]<=wkEnd).sort((a,b)=>{const aI=a.important?0:1,bI=b.important?0:1;if(aI!==bI)return aI-bI;return(a.goal_order??9999)-(b.goal_order??9999);});
  const goalsDone=st.tasks.filter(t=>t.category==='Weekly Goals'&&t.done&&t.due_date&&t.due_date.split('T')[0]>=wkStart&&t.due_date.split('T')[0]<=wkEnd).sort((a,b)=>(a.goal_order??9999)-(b.goal_order??9999));
  // Overdue goals from past weeks (only show on current/future weeks, not when viewing past)
  const _goalsOvFromPast=wkStart<=tod()?st.tasks.filter(t=>t.category==='Weekly Goals'&&!t.done&&t.due_date&&t.due_date.split('T')[0]<wkStart).sort((a,b)=>(a.goal_order??9999)-(b.goal_order??9999)):[];
  const _goalsPast=wkEnd<tod();
  // "Move overdue to this week" banner
  if(!_wkGoalsCollapsed&&_goalsOvFromPast.length>0){
    const mvBanner=document.createElement('div');mvBanner.style.cssText='display:flex;flex-direction:column;align-items:center;padding:2px 4px;margin-bottom:2px';
    const mvTxt=document.createElement('span');mvTxt.textContent=`${_goalsOvFromPast.length} Overdue`;mvTxt.style.cssText=`font-size:8px;font-weight:600;color:${_dk()?'#fca5a5':'#b91c1c'}`;
    const mvBtn=document.createElement('button');mvBtn.textContent='Move to this week';mvBtn.style.cssText='background:#ef4444;color:#fff;border:none;border-radius:5px;padding:3px 6px;font-size:9px;font-weight:600;cursor:pointer;font-family:inherit;margin-top:2px;width:100%';
    mvBtn.addEventListener('click',e=>{e.stopPropagation();const prevDates=_goalsOvFromPast.map(t=>({id:t.id,prev:t.due_date}));_goalsOvFromPast.forEach(t=>{const sid=String(t.id);t.due_date=wkStart;localOverrides[sid]={due_date:wkStart};pendingLocal.add(sid);sbReqNullable('PATCH','tasks',{due_date:wkStart},`?id=eq.${t.id}`).then(()=>pendingLocal.delete(sid));});save();renderWkCal();renderWkSummary();if(document.getElementById('woModal')?.classList.contains('open'))renderWOModal();pushUndo(()=>{prevDates.forEach(p=>{const t=st.tasks.find(x=>String(x.id)===String(p.id));if(t){const sid=String(t.id);t.due_date=p.prev;localOverrides[sid]={due_date:p.prev};pendingLocal.add(sid);sbReqNullable('PATCH','tasks',{due_date:p.prev},`?id=eq.${t.id}`).then(()=>pendingLocal.delete(sid));}});save();renderWkCal();renderWkSummary();if(document.getElementById('woModal')?.classList.contains('open'))renderWOModal();},'Moved overdue goals to this week');});
    mvBanner.appendChild(mvTxt);mvBanner.appendChild(mvBtn);
    goalsCol.appendChild(mvBanner);
  }
  if(!_wkGoalsCollapsed)[..._goalsOvFromPast,...goalsUndone,...goalsDone].forEach(t=>{
    const _goalOv=_goalsPast&&!t.done;
    const _goalOvCarried=!_goalOv&&_goalsOvFromPast.includes(t);
    const imp=t.important&&!t.done&&!_goalOv&&!_goalOvCarried;
    const s=(_goalOv||_goalOvCarried)?_OV():imp?_IMP():{bg:_dk()?'rgba(255,255,255,.04)':'rgba(255,255,255,.82)',t:_dk()?'var(--text)':'rgba(80,80,95,.75)',b:_dk()?'rgba(255,255,255,.06)':'rgba(255,255,255,.9)'};
    const chip=document.createElement('div');chip.className='chip'+(t.done?' done-chip':'')+(_goalOv||_goalOvCarried?' ov-row':'');
    chip.style.cssText=`background:${s.bg};color:${s.t};border-color:${s.b}`;
    chip.dataset.tid=String(t.id);
    chip.draggable=true;
    let _blockGoalDrag=false;
    chip.addEventListener('dragstart',e2=>{if(_blockGoalDrag){e2.preventDefault();e2.stopPropagation();return;}dragId='wkgoal::'+String(t.id);document.body.classList.add('body-dragging');chip.style.opacity='.4';showWkcEdges(true);e2.stopPropagation();});
    chip.addEventListener('dragend',()=>{chip.style.opacity='1';document.body.classList.remove('body-dragging');showWkcEdges(false);});
    const chk=document.createElement('input');chk.type='checkbox';chk.className='wchk';chk.checked=t.done;
    chk.addEventListener('change',e2=>{e2.stopPropagation();toggleTask(t.id,chk.checked,'week');});
    const nm=document.createElement('span');nm.className='chip-name';nm.innerHTML=tmIcon(t)+escHtml(t.name);
    chip.appendChild(chk);chip.appendChild(nm);
    chip.addEventListener('contextmenu',e=>{showGoalCtx(e,String(t.id));});
    chip.addEventListener('click',e=>{
      if(e.target.closest('.wchk')||e.target.closest('.chip-del'))return;
      const sid=String(t.id);e.stopPropagation();
      if(e.metaKey||e.ctrlKey){if(selectedTasks.has(sid))selectedTasks.delete(sid);else selectedTasks.add(sid);lastSelectedId=sid;}
      else if(e.shiftKey&&lastSelectedId){const allC=[...goalsCol.querySelectorAll('.chip[data-tid]')];const ids=allC.map(el=>el.dataset.tid);const a=ids.indexOf(lastSelectedId),b=ids.indexOf(sid);if(a>-1&&b>-1){const lo=Math.min(a,b),hi=Math.max(a,b);ids.slice(lo,hi+1).forEach(x=>selectedTasks.add(x));}else selectedTasks.add(sid);lastSelectedId=sid;}
      else{selectedTasks.clear();selectedTasks.add(sid);lastSelectedId=sid;}
      applySelHighlight();
    });
    chip.addEventListener('dblclick',e=>{e.stopPropagation();tiDbl(e,t.id);});
    const dx=document.createElement('button');dx.className='chip-del';dx.textContent='✕';dx.title='Delete task';
    dx.addEventListener('click',e2=>{e2.stopPropagation();delTask(t.id,e2);});
    chip.appendChild(dx);
    chip.addEventListener('mousedown',e=>{
      if(e.target.closest('.wchk')||e.target.closest('.chip-del'))return;
      _blockGoalDrag=true;chip.draggable=false;
      let dragging=false,mode=null,ph=null;
      const startX=e.clientX,startY=e.clientY;
      const onMove=ev=>{
        const ddx=ev.clientX-startX,ddy=ev.clientY-startY;
        const dist=Math.abs(ddx)+Math.abs(ddy);
        if(!dragging&&dist<5)return;
        if(!dragging){window.getSelection()?.removeAllRanges();dragging=true;}
        if(!mode&&dist>=15){
          mode=Math.abs(ddx)>Math.abs(ddy)?'horiz':'vert';
          if(mode==='vert'){ph=document.createElement('div');ph.style.cssText=`height:2px;margin:2px 4px;border-radius:99px;background:rgba(150,150,160,.5);pointer-events:none;flex-shrink:0`;goalsCol.insertBefore(ph,chip);chip.remove();}
          else chip.style.opacity='.4';
        }
        if(!mode)return;
        ev.preventDefault();
        if(mode==='vert'){
          const chips=[...goalsCol.querySelectorAll('.chip')];let inserted=false;
          for(const c of chips){const rc=c.getBoundingClientRect();if(ev.clientY<rc.top+rc.height/2){goalsCol.insertBefore(ph,c);inserted=true;break;}}
          if(!inserted&&chips.length)chips[chips.length-1].after(ph);
        }else{
          const dir=ddx<-30?-1:ddx>30?1:0;
          goalsCol.dataset.wkdir=String(dir);
          const eL=document.getElementById('wkcEdgeL'),eR=document.getElementById('wkcEdgeR');
          if(eL&&eR){
            const gc=document.querySelector('.wkc-goals-col'),wrap=document.querySelector('.wkc-cols-wrap');
            if(gc&&wrap){const gr=gc.getBoundingClientRect(),wr=wrap.getBoundingClientRect();eL.style.left=(gr.left-wr.left)+'px';eR.style.left='';eR.style.right='';eR.style.transform='';}
            eL.classList.toggle('active',dir===-1);eR.classList.toggle('active',dir===1);
          }
        }
      };
      const onUp=()=>{
        document.removeEventListener('mousemove',onMove);document.removeEventListener('mouseup',onUp);
        _blockGoalDrag=false;chip.draggable=true;
        showWkcEdges(false);
        if(mode==='vert'&&ph){
          goalsCol.insertBefore(chip,ph);ph.remove();chip.style.opacity='';
          const allChips=[...goalsCol.querySelectorAll('.chip[data-tid]')];
          allChips.forEach((c,i)=>{const task=st.tasks.find(x=>String(x.id)===c.dataset.tid);if(task)task.goal_order=i;});
          save();allChips.forEach(c=>{const task=st.tasks.find(x=>String(x.id)===c.dataset.tid);if(task)sbReqNullable('PATCH','tasks',{goal_order:task.goal_order},`?id=eq.${task.id}`);});
        }else if(mode==='horiz'){
          chip.style.opacity='';
          const dir=parseInt(goalsCol.dataset.wkdir||'0');
          delete goalsCol.dataset.wkdir;
          if(dir!==0){
            const nd=new Date((t.due_date||d2s(dates[0]))+'T12:00');nd.setDate(nd.getDate()+dir*7);
            const nDs=d2s(nd);const prevDs=t.due_date;t.due_date=nDs;save();renderWkCal();renderWkSummary();
            pushUndo(()=>{t.due_date=prevDs;save();renderWkCal();renderWkSummary();sbReqNullable('PATCH','tasks',{due_date:prevDs},`?id=eq.${t.id}`);},'Moved goal week');
            sbReqNullable('PATCH','tasks',{due_date:nDs},`?id=eq.${t.id}`);
          }
        }else if(ph){const next=ph.nextSibling;ph.remove();goalsCol.insertBefore(chip,next);chip.style.opacity='';}
        else chip.style.opacity='';
      };
      document.addEventListener('mousemove',onMove);document.addEventListener('mouseup',onUp);
    });
    goalsCol.appendChild(chip);
  });
  // Unassigned badge now in wkc-nav header
  cols.appendChild(goalsCol);
  requestAnimationFrame(()=>{document.querySelectorAll('#wkcCols .wkc-col').forEach(c=>_updateOverflowBadge(c));});
  if(typeof renderMealRow==='function')renderMealRow();
}

function highlightTvDrag(dates){
  const colEls=[...document.querySelectorAll('#wkcCols .wkc-col')];
  const si=Math.min(tvDragStart,tvDragEnd??tvDragStart);
  const ei=Math.max(tvDragStart,tvDragEnd??tvDragStart);
  colEls.forEach((c,i)=>{
    c.classList.toggle('drag-sel',i>=si&&i<=ei);
  });
}
function clearTvHighlight(){
  document.querySelectorAll('#wkcCols .wkc-col').forEach(c=>c.classList.remove('drag-sel'));
}
function clearCalDrag(){
  calDrag={active:false,startDs:null,endDs:null,view:null,moved:false};
  clearTvHighlight();
  document.querySelectorAll('#mCells .mcell.travel-sel').forEach(c=>c.classList.remove('travel-sel'));
}
let _calDragShiftLock=false;
document.addEventListener('mousemove',e=>{
  if(!calDrag.active||calDrag.view!=='wkc'||_calDragShiftLock)return;
  const wrap=document.getElementById('wkcCols');if(!wrap)return;
  const r=wrap.getBoundingClientRect();
  const EDGE=30;
  if(e.clientX<r.left+EDGE){
    _calDragShiftLock=true;clearCalDrag();shiftWk(-1);
    setTimeout(()=>{_calDragShiftLock=false;},300);
  } else if(e.clientX>r.right-EDGE){
    _calDragShiftLock=true;clearCalDrag();shiftWk(1);
    setTimeout(()=>{_calDragShiftLock=false;},300);
  }
});
document.addEventListener('mouseup',()=>{
  if(!calDrag.active)return;
  const s=calDrag.startDs,e=calDrag.endDs,moved=calDrag.moved,_vw=calDrag.view;
  clearCalDrag();
  // Plain click on a month cell = choose it as the paste target (mirrors weekly-cal column click)
  if(!moved&&s&&_vw==='mo'){_pasteColDates=[s];const _c=document.querySelector('#mCells .mcell[data-ds="'+s+'"]');if(_c){document.querySelectorAll('#mCells .mcell.paste-tgt').forEach(x=>x.classList.remove('paste-tgt'));_c.classList.add('paste-tgt');}}
  if(moved&&s){
    const start=s<=e?s:e,end=s<=e?e:s;
    // Month modal ('mo') ALWAYS creates a trip: its paste flow never reads _pasteColDates, so a stale
    // copy buffer used to swallow the drag silently (no modal, no feedback). Only the week cal ('wkc') pastes.
    if(_vw==='wkc'&&typeof _copiedTasks!=='undefined'&&_copiedTasks.length>0){
      // Build array of dates in the dragged range for paste
      const arr=[];
      let cur=new Date(start+'T00:00:00');
      const endD=new Date(end+'T00:00:00');
      while(cur<=endD){arr.push(d2s(cur));cur.setDate(cur.getDate()+1);}
      _pasteColDates=arr;
    } else {
      openTravelModal(null,start,end);
    }
  }
});
document.addEventListener('dragstart',()=>{if(calDrag.active)clearCalDrag();});

// Edge zones for dragging to next/prev week
// type='goals': left edge starts at goals col, right edge after goals col (default right:0)
// type='cal' (default): left edge before Mon, right edge stops before goals col
function showWkcEdges(show){
  const eL=document.getElementById('wkcEdgeL'),eR=document.getElementById('wkcEdgeR');
  if(!eL||!eR)return;
  if(show){
    const wrap=document.querySelector('.wkc-cols-wrap');
    const sunCol=[...document.querySelectorAll('#wkcCols .wkc-col')].pop();
    if(wrap&&sunCol){const sr=sunCol.getBoundingClientRect(),wr=wrap.getBoundingClientRect();eR.style.left=(sr.right-wr.left-32)+'px';eR.style.right='auto';}
    else{eR.style.left='';eR.style.right='';}
    eL.classList.add('active');eR.classList.add('active');
  }else{eR.style.left='';eR.style.right='';eL.classList.remove('active');eR.classList.remove('active');}
  const er=document.getElementById('wkListEdgeR');
  if(er)er.classList.toggle('active',show);
}
// Edge drop zones
document.addEventListener('DOMContentLoaded',()=>{
  setupWkcEdgeDrop();
  setupEdge('wkListEdgeR',1);
});
function setupWkcEdgeDrop(){
  const wrap=document.getElementById('wkcWrap');if(!wrap)return;
  const EDGE=44;
  const edgeL=document.getElementById('wkcEdgeL');
  const edgeR=document.getElementById('wkcEdgeR');
  wrap.addEventListener('dragover',e=>{
    if(!dragId)return;
    const r=wrap.getBoundingClientRect();
    const sunCol=[...document.querySelectorAll('#wkcCols .wkc-col')].pop();
    const sunRight=sunCol?sunCol.getBoundingClientRect().right:r.right;
    const fl=e.clientX-r.left<EDGE,fr=e.clientX>sunRight-EDGE;
    if(fl||fr){
      e.preventDefault();
      if(edgeL)edgeL.style.opacity=fl?'1':'0';
      if(edgeR)edgeR.style.opacity=fr?'1':'0';
    } else {
      if(edgeL)edgeL.style.opacity='0';
      if(edgeR)edgeR.style.opacity='0';
    }
  });
  wrap.addEventListener('dragleave',e=>{
    if(!e.relatedTarget||!wrap.contains(e.relatedTarget)){
      if(edgeL)edgeL.style.opacity='';
      if(edgeR)edgeR.style.opacity='';
    }
  });
  wrap.addEventListener('drop',async e=>{
    if(!dragId)return;
    const r=wrap.getBoundingClientRect();
    const sunCol2=[...document.querySelectorAll('#wkcCols .wkc-col')].pop();
    const sunRight2=sunCol2?sunCol2.getBoundingClientRect().right:r.right;
    const fl=e.clientX-r.left<EDGE,fr=e.clientX>sunRight2-EDGE;
    if(!fl&&!fr)return;
    e.preventDefault();
    if(edgeL)edgeL.style.opacity='';
    if(edgeR)edgeR.style.opacity='';
    showWkcEdges(false);
    const dir=fl?-1:1;
    dragId=String(dragId);
    const targetWkOff=wkOff+dir;
    const targetDates=getWkDates(targetWkOff);
    const newDs=dir===1?d2s(targetDates[0]):d2s(targetDates[6]);
    if(dragId.startsWith('wrec::')){
      const _weParts=dragId.split('::');const recId=_weParts[1];const _weSrcWk=_weParts[2]||'';
      const rec=st.recurring.find(x=>String(x.id)===String(recId));
      if(rec){
        if(!rec._dateOverrides)rec._dateOverrides={};
        const curWkKey=_weSrcWk||getWkKey(wkOff);
        const tgtWkKey=getWkKey(targetWkOff);
        const prevCur=rec._dateOverrides[curWkKey];
        const prevTgt=rec._dateOverrides[tgtWkKey];
        if(curWkKey!==tgtWkKey&&prevCur!==undefined)delete rec._dateOverrides[curWkKey];
        rec._dateOverrides[tgtWkKey]=newDs;
        dragId=null;save();renderAll();
        sbReq('PATCH','wr_recurring_rules',{date_overrides:rec._dateOverrides},recQs(rec.id));
        pushUndo(()=>{if(curWkKey!==tgtWkKey&&prevCur!==undefined)rec._dateOverrides[curWkKey]=prevCur;if(prevTgt!==undefined)rec._dateOverrides[tgtWkKey]=prevTgt;else delete rec._dateOverrides[tgtWkKey];save();renderAll();sbReq('PATCH','wr_recurring_rules',{date_overrides:rec._dateOverrides},recQs(rec.id));},'Moved to other week');
      }
      dragId=null;return;
    }
    if(dragId.startsWith('rec::')){
      const _reParts=dragId.split('::');const recId=_reParts[1];const _reSrcWk=_reParts[3]||'';
      const rec=st.recurring.find(x=>String(x.id)===String(recId));
      if(rec){
        const curWkKey=_reSrcWk||getWkKey(wkOff);
        const doThisTime=()=>{
          if(!rec._dateOverrides)rec._dateOverrides={};
          const _prevOvs={...rec._dateOverrides};
          // Move THIS occurrence to the adjacent week ("move all future" is a separate gesture).
          // FORWARD: CARRY it — pin the source week's instance to a date in the (later) target week, no
          // '__skip__'. It renders in the target week via the calendar's back-lookback while that week's own
          // occurrence still shows (e.g. HEB carried to next Monday, next-week Sunday HEB still there), and
          // it stays out of the skipped-this-week list. _normOvs preserves the forward carry.
          // BACKWARD: the back-lookback can't reach a later source week from an earlier view, so skip the
          // source week and pin the (earlier) target week directly.
          if(dir>0){rec._dateOverrides[curWkKey]=newDs;}
          else{rec._dateOverrides[curWkKey]='__skip__';rec._dateOverrides[getWkKey(targetWkOff)]=newDs;}
          save();renderAll();
          sbReqSilent('PATCH','wr_recurring_rules',{date_overrides:rec._dateOverrides},`?id=eq.${rec.id}`);
          pushUndo(()=>{
            rec._dateOverrides=_prevOvs;save();renderAll();
            sbReqSilent('PATCH','wr_recurring_rules',{date_overrides:rec._dateOverrides},`?id=eq.${rec.id}`);
          },'Moved to other week');
        };
        if(['monthly','quarterly','biannual','annual'].includes(rec.cadence)){
          dragId=null;
          showWrScopePicker(e,'⊘  This time only','↻  All future',doThisTime,()=>{_recMoveAllFuture(rec,curWkKey,newDs);});
        } else doThisTime();
      }
      dragId=null;return;
    }
    if(dragId.startsWith('shop::')){
      const shopId=dragId.split('::')[1];
      const _isMultiShop=selectedTasks.has('shop-cal-'+shopId)&&selectedTasks.size>1;
      const _shopMoveIds=_isMultiShop?[...selectedTasks].filter(sid=>sid.startsWith('shop-cal-')).map(sid=>sid.replace('shop-cal-','')):[shopId];
      const _shopMoves=_shopMoveIds.map(sid=>{const s=st.shopping.find(x=>String(x.id)===String(sid));return s?{s,prev:s.due_date,prevOrder:s.shop_order}:null;}).filter(Boolean);
      if(_shopMoves.length){
        const newOrder=_shopTopOrder(_shopMoves[0].s);
        _shopMoves.forEach(({s},i)=>{s.due_date=newDs;s.shop_order=newOrder-i;});
        dragId=null;save();renderAll();
        _shopMoves.forEach(({s})=>sbReq('PATCH','shopping_list',{due_date:newDs,shop_order:s.shop_order},`?id=eq.${s.id}`));
        pushUndo(()=>{_shopMoves.forEach(({s,prev,prevOrder})=>{s.due_date=prev;s.shop_order=prevOrder;sbReq('PATCH','shopping_list',{due_date:prev||null,shop_order:prevOrder??null},`?id=eq.${s.id}`);});save();renderAll();},'Moved to other week');
      }
      dragId=null;return;
    }
    if(dragId.startsWith('vid::')){
      const vidId=dragId.split('::')[1];
      _vidAssignToDay(vidId,newDs);
      dragId=null;return;
    }
    if(dragId.startsWith('vidstep::')){
      const parts=dragId.split('::');const _eV=parts[1],_eS=parts[2],_eSD=parts[3]||null;
      if(_eS!=='step_thumbnail'&&_eS!=='step_description'&&_eSD){
        st.blocks.filter(bl=>String(bl._vidStepVid)===String(_eV)&&bl._vidStepName===_eS&&bl.ds===_eSD).forEach(bl=>{bl.ds=newDs;sbUpdateBlock(bl.id,{day_date:newDs});});
        const _eM3=_vidStepDayMap();const _eK3=_eV+'::'+_eS;const _eE3=_eM3[_eK3];if(!_eE3)_eM3[_eK3]={ds:newDs,done:false};else if(_eE3.ds===_eSD)_eE3.ds=newDs;else if(_eE3.extraDays&&_eE3.extraDays.includes(_eSD)){_eE3.extraDays=_eE3.extraDays.filter(d=>d!==_eSD);if(_eE3.ds!==newDs&&!_eE3.extraDays.includes(newDs))_eE3.extraDays.push(newDs);if(!_eE3.extraDays.length)delete _eE3.extraDays;}if(_eE3)_vidStepMoveDoneDay(_eE3,_eSD,newDs);_vidStepDayMapSet(_eM3);save();renderAll();if(document.getElementById('tbGrid'))renderDayTB();
      } else {_vidStepAssignToDay(_eV,_eS,newDs);}
      dragId=null;return;
    }
    if(dragId.startsWith('travel::')){
      const parts=dragId.split('::');const tvId=parts[1],offsetDays=parseInt(parts[2])||0;
      const tv2=st.travel.find(x=>String(x.id)===String(tvId));
      if(tv2){
        const tvSd=(tv2.start_date||'').split('T')[0];const tvEd=(tv2.end_date||'').split('T')[0]||tvSd;
        const dur=Math.round((new Date(tvEd+'T00:00:00')-new Date(tvSd+'T00:00:00'))/86400000);
        const newStart=newDs,newEnd=d2s(new Date(new Date(newDs+'T00:00:00').getTime()+dur*86400000));
        const prevStart=tv2.start_date,prevEnd=tv2.end_date;
        tv2.start_date=newStart;tv2.end_date=newEnd;dragId=null;save();renderAll();
        sbReq('PATCH','travel',{start_date:newStart,end_date:newEnd},`?id=eq.${tvId}`);
        pushUndo(()=>{tv2.start_date=prevStart;tv2.end_date=prevEnd;save();renderAll();sbReq('PATCH','travel',{start_date:(prevStart||'').split('T')[0],end_date:(prevEnd||'').split('T')[0]},`?id=eq.${tvId}`);},'Moved trip');
      }
      dragId=null;return;
    }
    if(dragId.startsWith('fin-cancel::')){dragId=null;return;}
    if(dragId.startsWith('wkgoal::')){
      const tid=dragId.split('::')[1];
      const gt=st.tasks.find(x=>String(x.id)===tid);dragId=null;
      if(gt){const prevDs=gt.due_date;const d=new Date((gt.due_date||d2s(new Date()))+'T12:00');d.setDate(d.getDate()+dir*7);const nDs=d2s(d);gt.due_date=nDs;save();renderAll();pushUndo(()=>{gt.due_date=prevDs;save();renderAll();sbReqNullable('PATCH','tasks',{due_date:prevDs},`?id=eq.${tid}`);},'Moved goal week');await sbReqNullable('PATCH','tasks',{due_date:nDs},`?id=eq.${tid}`);}
      return;
    }
    // Multi-task move: if dragged task is in selectedTasks with others, move all selected real tasks
    const _dragSid=String(dragId);const _isMulti=selectedTasks.has(_dragSid)&&selectedTasks.size>1;
    const _taskSids=_isMulti?[..._dragSid?selectedTasks:[]].filter(sid=>{const _t=st.tasks.find(x=>String(x.id)===sid);return _t&&!_t._virtual;}):[_dragSid];
    const _moved=_taskSids.map(sid=>({t:st.tasks.find(x=>String(x.id)===sid),prev:null})).filter(x=>x.t);
    _moved.forEach(x=>x.prev=x.t.due_date);
    _moved.forEach(x=>{x.t.due_date=newDs;localOverrides[String(x.t.id)]={due_date:newDs};pendingLocal.add(String(x.t.id));});
    dragId=null;save();renderAll();
    pushUndo(()=>{_moved.forEach(x=>{x.t.due_date=x.prev;localOverrides[String(x.t.id)]={due_date:x.prev};pendingLocal.add(String(x.t.id));sbReqNullable('PATCH','tasks',{due_date:x.prev},`?id=eq.${x.t.id}`).then(()=>pendingLocal.delete(String(x.t.id)));});renderAll();},'Moved to other week');
    await Promise.all(_moved.map(x=>sbReqNullable('PATCH','tasks',{due_date:newDs},`?id=eq.${x.t.id}`).then(()=>pendingLocal.delete(String(x.t.id)))));
  });
}
function setupEdge(id,dir){
  const el=document.getElementById(id);
  if(!el)return;
  el.addEventListener('dragover',e=>{e.preventDefault();el.style.opacity='1';});
  el.addEventListener('dragleave',()=>{el.style.opacity='';});
  el.addEventListener('drop',async e=>{
    e.preventDefault();el.style.opacity='';showWkcEdges(false);
    if(!dragId)return;
    dragId=String(dragId);
    // Target: first day of next week (Monday, dow=0) or last day of prev week (Sunday, dow=6)
    const targetWkOff=wkOff+dir;
    const targetDates=getWkDates(targetWkOff);
    const newDs=dir===1?d2s(targetDates[0]):d2s(targetDates[6]);
    // Handle wrec:: (weekly reset)
    if(dragId.startsWith('wrec::')){
      const _we2Parts=dragId.split('::');const recId=_we2Parts[1];const _we2SrcWk=_we2Parts[2]||'';
      const r=st.recurring.find(x=>String(x.id)===String(recId));
      if(r){
        if(!r._dateOverrides)r._dateOverrides={};
        const curWkKey=_we2SrcWk||getWkKey(wkOff);
        const tgtWkKey=getWkKey(targetWkOff);
        const prevCur=r._dateOverrides[curWkKey];
        const prevTgt=r._dateOverrides[tgtWkKey];
        if(curWkKey!==tgtWkKey&&prevCur!==undefined)delete r._dateOverrides[curWkKey];
        r._dateOverrides[tgtWkKey]=newDs;
        dragId=null;save();renderAll();
        sbReq('PATCH','wr_recurring_rules',{date_overrides:r._dateOverrides},recQs(r.id));
        pushUndo(()=>{if(curWkKey!==tgtWkKey&&prevCur!==undefined)r._dateOverrides[curWkKey]=prevCur;if(prevTgt!==undefined)r._dateOverrides[tgtWkKey]=prevTgt;else delete r._dateOverrides[tgtWkKey];save();renderAll();sbReq('PATCH','wr_recurring_rules',{date_overrides:r._dateOverrides},recQs(r.id));},'Moved to other week');
      }
      dragId=null;return;
    }
    // Handle rec:: (non-weekly recurring virtual)
    if(dragId.startsWith('rec::')){
      const _re2Parts=dragId.split('::');const recId=_re2Parts[1];const _re2SrcWk=_re2Parts[3]||'';
      const rec=st.recurring.find(x=>String(x.id)===String(recId));
      if(rec){
        const curWkKey=_re2SrcWk||getWkKey(wkOff);
        const doThisTime=()=>{
          if(!rec._dateOverrides)rec._dateOverrides={};
          const _prevOvs={...rec._dateOverrides};
          // Move THIS occurrence to the adjacent week (see the matching edge handler above for details).
          // Forward: carry (pin source week to a date in the later target week, no '__skip__', shows both).
          // Backward: skip source + pin the earlier target week (back-lookback can't reach a later source).
          if(dir>0){rec._dateOverrides[curWkKey]=newDs;}
          else{rec._dateOverrides[curWkKey]='__skip__';rec._dateOverrides[getWkKey(targetWkOff)]=newDs;}
          save();renderAll();
          sbReqSilent('PATCH','wr_recurring_rules',{date_overrides:rec._dateOverrides},`?id=eq.${rec.id}`);
          pushUndo(()=>{
            rec._dateOverrides=_prevOvs;save();renderAll();
            sbReqSilent('PATCH','wr_recurring_rules',{date_overrides:rec._dateOverrides},`?id=eq.${rec.id}`);
          },'Moved to other week');
        };
        if(['monthly','quarterly','biannual','annual'].includes(rec.cadence)){
          dragId=null;
          showWrScopePicker(e,'⊘  This time only','↻  All future',doThisTime,()=>{_recMoveAllFuture(rec,curWkKey,newDs);});
        } else doThisTime();
      }
      dragId=null;return;
    }
    if(dragId.startsWith('shop::')){
      const shopId=dragId.split('::')[1];
      const _isMultiShop=selectedTasks.has('shop-cal-'+shopId)&&selectedTasks.size>1;
      const _shopMoveIds=_isMultiShop?[...selectedTasks].filter(sid=>sid.startsWith('shop-cal-')).map(sid=>sid.replace('shop-cal-','')):[shopId];
      const _shopMoves=_shopMoveIds.map(sid=>{const s=st.shopping.find(x=>String(x.id)===String(sid));return s?{s,prev:s.due_date,prevOrder:s.shop_order}:null;}).filter(Boolean);
      if(_shopMoves.length){
        const newOrder=_shopTopOrder(_shopMoves[0].s);
        _shopMoves.forEach(({s},i)=>{s.due_date=newDs;s.shop_order=newOrder-i;});
        dragId=null;save();renderAll();
        _shopMoves.forEach(({s})=>sbReq('PATCH','shopping_list',{due_date:newDs,shop_order:s.shop_order},`?id=eq.${s.id}`));
        pushUndo(()=>{_shopMoves.forEach(({s,prev,prevOrder})=>{s.due_date=prev;s.shop_order=prevOrder;sbReq('PATCH','shopping_list',{due_date:prev||null,shop_order:prevOrder??null},`?id=eq.${s.id}`);});save();renderAll();},'Moved to other week');
      }
      dragId=null;return;
    }
    if(dragId.startsWith('vid::')){
      const vidId=dragId.split('::')[1];
      _vidAssignToDay(vidId,newDs);
      dragId=null;return;
    }
    if(dragId.startsWith('vidstep::')){
      const parts=dragId.split('::');const _eV=parts[1],_eS=parts[2],_eSD=parts[3]||null;
      if(_eS!=='step_thumbnail'&&_eS!=='step_description'&&_eSD){
        st.blocks.filter(bl=>String(bl._vidStepVid)===String(_eV)&&bl._vidStepName===_eS&&bl.ds===_eSD).forEach(bl=>{bl.ds=newDs;sbUpdateBlock(bl.id,{day_date:newDs});});
        const _eM3=_vidStepDayMap();const _eK3=_eV+'::'+_eS;const _eE3=_eM3[_eK3];if(!_eE3)_eM3[_eK3]={ds:newDs,done:false};else if(_eE3.ds===_eSD)_eE3.ds=newDs;else if(_eE3.extraDays&&_eE3.extraDays.includes(_eSD)){_eE3.extraDays=_eE3.extraDays.filter(d=>d!==_eSD);if(_eE3.ds!==newDs&&!_eE3.extraDays.includes(newDs))_eE3.extraDays.push(newDs);if(!_eE3.extraDays.length)delete _eE3.extraDays;}if(_eE3)_vidStepMoveDoneDay(_eE3,_eSD,newDs);_vidStepDayMapSet(_eM3);save();renderAll();if(document.getElementById('tbGrid'))renderDayTB();
      } else {_vidStepAssignToDay(_eV,_eS,newDs);}
      dragId=null;return;
    }
    if(dragId.startsWith('travel::')){
      const parts=dragId.split('::');const tvId=parts[1],offsetDays=parseInt(parts[2])||0;
      const tv2=st.travel.find(x=>String(x.id)===String(tvId));
      if(tv2){
        const tvSd=(tv2.start_date||'').split('T')[0];const tvEd=(tv2.end_date||'').split('T')[0]||tvSd;
        const dur=Math.round((new Date(tvEd+'T00:00:00')-new Date(tvSd+'T00:00:00'))/86400000);
        const newStart=newDs,newEnd=d2s(new Date(new Date(newDs+'T00:00:00').getTime()+dur*86400000));
        const prevStart=tv2.start_date,prevEnd=tv2.end_date;
        tv2.start_date=newStart;tv2.end_date=newEnd;dragId=null;save();renderAll();
        sbReq('PATCH','travel',{start_date:newStart,end_date:newEnd},`?id=eq.${tvId}`);
        pushUndo(()=>{tv2.start_date=prevStart;tv2.end_date=prevEnd;save();renderAll();sbReq('PATCH','travel',{start_date:(prevStart||'').split('T')[0],end_date:(prevEnd||'').split('T')[0]},`?id=eq.${tvId}`);},'Moved trip');
      }
      dragId=null;return;
    }
    // Regular task
    if(dragId.startsWith('fin-cancel::')){dragId=null;return;}
    if(dragId.startsWith('wkgoal::')){
      const tid=dragId.split('::')[1];
      const gt=st.tasks.find(x=>String(x.id)===tid);dragId=null;
      if(gt){const prevDs=gt.due_date;const d=new Date((gt.due_date||d2s(new Date()))+'T12:00');d.setDate(d.getDate()+dir*7);const nDs=d2s(d);gt.due_date=nDs;save();renderAll();pushUndo(()=>{gt.due_date=prevDs;save();renderAll();sbReqNullable('PATCH','tasks',{due_date:prevDs},`?id=eq.${tid}`);},'Moved goal week');await sbReqNullable('PATCH','tasks',{due_date:nDs},`?id=eq.${tid}`);}
      return;
    }
    const _dragSid2=String(dragId);const _isMulti2=selectedTasks.has(_dragSid2)&&selectedTasks.size>1;
    const _taskSids2=_isMulti2?[..._dragSid2?selectedTasks:[]].filter(sid=>{const _t=st.tasks.find(x=>String(x.id)===sid);return _t&&!_t._virtual;}):[_dragSid2];
    const _moved2=_taskSids2.map(sid=>({t:st.tasks.find(x=>String(x.id)===sid),prev:null})).filter(x=>x.t);
    _moved2.forEach(x=>x.prev=x.t.due_date);
    _moved2.forEach(x=>{x.t.due_date=newDs;localOverrides[String(x.t.id)]={due_date:newDs};pendingLocal.add(String(x.t.id));});
    dragId=null;save();renderAll();
    pushUndo(()=>{_moved2.forEach(x=>{x.t.due_date=x.prev;localOverrides[String(x.t.id)]={due_date:x.prev};pendingLocal.add(String(x.t.id));sbReqNullable('PATCH','tasks',{due_date:x.prev},`?id=eq.${x.t.id}`).then(()=>pendingLocal.delete(String(x.t.id)));});renderAll();},'Moved to other week');
    await Promise.all(_moved2.map(x=>sbReqNullable('PATCH','tasks',{due_date:newDs},`?id=eq.${x.t.id}`).then(()=>pendingLocal.delete(String(x.t.id)))));
  });
}

function moveGoalWeeks(taskId,delta){const t=st.tasks.find(x=>String(x.id)===taskId);if(!t)return;const prev=t.due_date;const d=new Date((t.due_date||d2s(new Date()))+'T12:00');d.setDate(d.getDate()+delta*7);const nDs=d2s(d);t.due_date=nDs;save();renderAll();renderRecMoCal();pushUndo(()=>{t.due_date=prev;save();renderAll();renderRecMoCal();sbReqNullable('PATCH','tasks',{due_date:prev},`?id=eq.${taskId}`);},'Moved goal week');sbReqNullable('PATCH','tasks',{due_date:nDs},`?id=eq.${taskId}`);}
function showGoalCtx(e,taskId){
  e.preventDefault();e.stopPropagation();
  showWrScopePicker(e,'← Previous week','→ Next week',
    ()=>moveGoalWeeks(taskId,-1),
    ()=>moveGoalWeeks(taskId,1),
    'Custom…',
    ()=>{const n=parseInt(prompt('Move how many weeks? (use negative for past)','1'));if(!isNaN(n)&&n!==0)moveGoalWeeks(taskId,n);}
  );
}
// ── Weekly Goals Keyboard Nav ──────────────────────────────────────────────────
function _wkGoalKeyNav(e){
  // Check if any goal tasks are selected
  const goalSel=[...selectedTasks].filter(s=>{const t=st.tasks.find(x=>String(x.id)===s);return t&&t.category==='Weekly Goals';});
  if(!goalSel.length)return false;
  // Excludes checkbox inputs deliberately — see the matching comment in _todListKeyNav for why.
  const _typing=(document.activeElement?.tagName==='INPUT'&&document.activeElement.type!=='checkbox')||document.activeElement?.tagName==='TEXTAREA'||document.activeElement?.tagName==='SELECT'||document.activeElement?.isContentEditable;
  if(_typing)return false;

  // Find the container — either WO modal body or overview goals column
  const woOpen=document.getElementById('woModal')?.classList.contains('open');
  let container=null,allChips=[];
  if(woOpen){
    // Find which column has selected chips
    const bodies=[...document.querySelectorAll('.wo-col-body')];
    for(const b of bodies){const chips=[...b.querySelectorAll('.wo-chip[data-tid]')];if(chips.some(c=>goalSel.includes(c.dataset.tid))){container=b;allChips=chips;break;}}
  }
  if(!container){
    const gc=document.querySelector('.wkc-goals-col');
    if(gc){container=gc;allChips=[...gc.querySelectorAll('.chip[data-tid]')];}
  }
  if(!container||!allChips.length)return false;
  const allIds=allChips.map(c=>c.dataset.tid);

  // Cmd+Up/Down: reorder
  if((e.metaKey||e.ctrlKey)&&(e.key==='ArrowUp'||e.key==='ArrowDown')){
    e.preventDefault();
    const dir=e.key==='ArrowUp'?-1:1;
    const selSet=new Set(goalSel);
    const prevOrders=allIds.map(id=>{const t=st.tasks.find(x=>String(x.id)===id);return{id,ord:t?t.goal_order:0};});
    // Normalize
    allIds.forEach((id,i)=>{const t=st.tasks.find(x=>String(x.id)===id);if(t)t.goal_order=i;});
    const idxs=goalSel.map(id=>allIds.indexOf(id)).filter(i=>i>=0).sort((a,b)=>a-b);
    if(!idxs.length)return true;
    if(dir===-1&&idxs[0]>0){
      const aboveId=allIds[idxs[0]-1];const above=st.tasks.find(x=>String(x.id)===aboveId);
      idxs.forEach(i=>{const t=st.tasks.find(x=>String(x.id)===allIds[i]);if(t)t.goal_order--;});
      if(above)above.goal_order=st.tasks.find(x=>String(x.id)===allIds[idxs[idxs.length-1]])?.goal_order+1||idxs.length;
    } else if(dir===1&&idxs[idxs.length-1]<allIds.length-1){
      const belowId=allIds[idxs[idxs.length-1]+1];const below=st.tasks.find(x=>String(x.id)===belowId);
      idxs.forEach(i=>{const t=st.tasks.find(x=>String(x.id)===allIds[i]);if(t)t.goal_order++;});
      if(below)below.goal_order=st.tasks.find(x=>String(x.id)===allIds[idxs[0]])?.goal_order-1||0;
    } else return true;
    // Re-normalize and save
    const sorted=allIds.map(id=>st.tasks.find(x=>String(x.id)===id)).filter(Boolean).sort((a,b)=>(a.goal_order??9999)-(b.goal_order??9999));
    sorted.forEach((t,i)=>{t.goal_order=i;sbReqNullable('PATCH','tasks',{goal_order:i},`?id=eq.${t.id}`);});
    save();renderWkCal();renderWkSummary();if(woOpen)renderWOModal();
    pushUndo(()=>{prevOrders.forEach(({id,ord})=>{const t=st.tasks.find(x=>String(x.id)===id);if(t){t.goal_order=ord;sbReqNullable('PATCH','tasks',{goal_order:ord},`?id=eq.${id}`);}});save();renderWkCal();renderWkSummary();if(document.getElementById('woModal')?.classList.contains('open'))renderWOModal();},'Reorder goals');
    setTimeout(()=>{selSet.forEach(id=>selectedTasks.add(id));applySelHighlight();},20);
    return true;
  }

  // Arrow Up/Down: navigate
  if(e.key==='ArrowUp'||e.key==='ArrowDown'){
    e.preventDefault();
    const lastSel=goalSel[goalSel.length-1];
    const curIdx=allIds.indexOf(lastSel);
    const newIdx=e.key==='ArrowUp'?Math.max(0,curIdx-1):Math.min(allIds.length-1,curIdx+1);
    const newId=allIds[newIdx];
    if(e.shiftKey){selectedTasks.add(newId);lastSelectedId=newId;}
    else{selectedTasks.clear();selectedTasks.add(newId);lastSelectedId=newId;}
    applySelHighlight();
    const el=allChips[newIdx];if(el)el.scrollIntoView({block:'nearest'});
    return true;
  }

  // X / Space / Enter: toggle checked/done for selected goal(s), multi-select aware, single
  // combined undo — same pattern as _wkcColKeyNav's own X/Space/Enter handler. Checking OFF (not
  // un-checking) advances selection to the next goal in the column's pre-toggle order instead of
  // re-selecting the same now-done item.
  if((e.key==='x'||e.key==='X'||e.key===' '||e.key==='Enter')&&!e.metaKey&&!e.ctrlKey&&!e.altKey){
    e.preventDefault();
    const willBeDone=new Set(goalSel.filter(sid=>{
      const chkEl=container.querySelector('[data-tid="'+CSS.escape(sid)+'"] .wchk');
      return chkEl&&!chkEl.checked;
    }));
    const preSnap=_stateSnap();
    const stackLenBefore=undoStack.length;
    goalSel.forEach(sid=>{
      const chkEl=container.querySelector('[data-tid="'+CSS.escape(sid)+'"] .wchk');
      if(chkEl)chkEl.click();
    });
    undoStack.splice(stackLenBefore);
    pushUndo(()=>{
      const cur=_stateSnap();
      _stateRestore(preSnap);
      _syncRedoDiff(cur,preSnap);
    },'Toggled '+goalSel.length+' goal'+(goalSel.length>1?'s':''));
    const allBecameDone=goalSel.length&&goalSel.every(sid=>willBeDone.has(sid));
    if(allBecameDone){
      const maxIdx=Math.max(...goalSel.map(sid=>allIds.indexOf(sid)));
      const nextId=maxIdx>=0&&maxIdx+1<allIds.length?allIds[maxIdx+1]:null;
      setTimeout(()=>{
        if(nextId){selectedTasks.clear();selectedTasks.add(nextId);lastSelectedId=nextId;}
        else{goalSel.forEach(id=>selectedTasks.add(id));}
        applySelHighlight();
      },20);
    }else{
      setTimeout(()=>{goalSel.forEach(id=>selectedTasks.add(id));applySelHighlight();},20);
    }
    return true;
  }

  // Delete/Backspace
  if(e.key==='Delete'||e.key==='Backspace'){
    e.preventDefault();
    goalSel.forEach(id=>{if(typeof delTask==='function')delTask(id);});
    selectedTasks.clear();
    return true;
  }

  return false;
}
// ── Weekly Objectives Modal ────────────────────────────────────────────────────
let _woViewOff=0; // weeks offset relative to wkOff for the modal view start
function openWOModal(){
  _woViewOff=0;
  renderWOModal();
  document.getElementById('woModal').classList.add('open');
}
function closeWOModal(e){
  const el=document.getElementById('woModal');
  if(e&&e.target!==el)return;
  el.classList.remove('open');
}
function woShift(dir){_woViewOff+=dir;renderWOModal();}
function renderWOModal(){
  const cols=document.getElementById('woCols');if(!cols)return;
  cols.innerHTML='';
  const MON_ABBR=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  for(let i=0;i<5;i++){
    const off=wkOff+_woViewOff+i;
    const{mon}=getWkBounds(off);
    const sun=new Date(mon);sun.setDate(mon.getDate()+6);
    const wkStart=d2s(mon),wkEnd=d2s(sun);
    const isCurrent=(off===wkOff);
    const isPast=off<wkOff;
    const col=document.createElement('div');
    col.className='wo-col'+(isCurrent?' wo-col-current':isPast?' wo-col-past':'');
    col.dataset.wkOff=String(off);col.dataset.wkStart=wkStart;col.dataset.wkEnd=wkEnd;
    const lbl=isCurrent?'This Week':(isPast?`${Math.abs(off-wkOff)}w ago`:(off-wkOff===1?'Next Week':`+${off-wkOff} wks`));
    const hdr=document.createElement('div');hdr.className='wo-col-h';
    hdr.innerHTML=`<div class="wo-col-lbl">${lbl}</div><div class="wo-col-range">${MON_ABBR[mon.getMonth()]} ${mon.getDate()} – ${MON_ABBR[sun.getMonth()]} ${sun.getDate()}</div>`;
    col.appendChild(hdr);
    const body=document.createElement('div');body.className='wo-col-body';body.dataset.wkOff=String(off);body.dataset.wkStart=wkStart;
    const goals=st.tasks.filter(t=>t.category==='Weekly Goals'&&t.due_date&&t.due_date.split('T')[0]>=wkStart&&t.due_date.split('T')[0]<=wkEnd)
      .sort((a,b)=>{const aI=a.important&&!a.done?0:1,bI=b.important&&!b.done?0:1;if(aI!==bI)return aI-bI;return(a.goal_order??9999)-(b.goal_order??9999);});
    // Overdue goals from past weeks carried into current week column only
    const _woOvGoals=isCurrent?st.tasks.filter(t=>t.category==='Weekly Goals'&&!t.done&&t.due_date&&t.due_date.split('T')[0]<wkStart):[];
    if(_woOvGoals.length>0){
      const woBanner=document.createElement('div');woBanner.style.cssText=`display:flex;flex-direction:column;align-items:center;padding:4px 6px;margin-bottom:3px;border-radius:4px;background:${_dk()?'rgba(239,68,68,.10)':'rgba(254,242,242,.9)'}`;
      const woTxt=document.createElement('span');woTxt.textContent=`${_woOvGoals.length} Overdue`;woTxt.style.cssText=`font-size:10px;font-weight:600;color:${_dk()?'#fca5a5':'#b91c1c'}`;
      const woBtn=document.createElement('button');woBtn.textContent='Move to this week';woBtn.style.cssText='background:#ef4444;color:#fff;border:none;border-radius:4px;padding:2px 8px;font-size:9px;font-weight:600;cursor:pointer;font-family:inherit;margin-top:2px;width:100%';
      woBtn.addEventListener('click',e=>{e.stopPropagation();const prevDates=_woOvGoals.map(t=>({id:t.id,prev:t.due_date}));_woOvGoals.forEach(t=>{const sid=String(t.id);t.due_date=wkStart;localOverrides[sid]={due_date:wkStart};pendingLocal.add(sid);sbReqNullable('PATCH','tasks',{due_date:wkStart},`?id=eq.${t.id}`).then(()=>pendingLocal.delete(sid));});save();renderWOModal();renderWkCal();renderWkSummary();pushUndo(()=>{prevDates.forEach(p=>{const t=st.tasks.find(x=>String(x.id)===String(p.id));if(t){const sid=String(t.id);t.due_date=p.prev;localOverrides[sid]={due_date:p.prev};pendingLocal.add(sid);sbReqNullable('PATCH','tasks',{due_date:p.prev},`?id=eq.${t.id}`).then(()=>pendingLocal.delete(sid));}});save();renderWOModal();renderWkCal();renderWkSummary();},'Moved overdue goals to this week');});
      woBanner.appendChild(woTxt);woBanner.appendChild(woBtn);
      body.appendChild(woBanner);
    }
    _woOvGoals.forEach(t=>{ body.appendChild(_woMakeChip(t,body,false,true,wkStart)); });
    goals.forEach(t=>{ body.appendChild(_woMakeChip(t,body,isPast,false,wkStart)); });
    body.addEventListener('dblclick',e=>{if(e.target===body)openQA('wkc',null,wkStart,'Weekly Goals');});
    col.appendChild(body);
    cols.appendChild(col);
  }
}
function _woMakeChip(t,body,isPastWk,isCarriedOv,targetWkStart){
  const ov=(isPastWk&&!t.done)||isCarriedOv;
  const imp=t.important&&!t.done&&!ov;
  const s=ov?_OV():imp?_IMP():{bg:_dk()?'rgba(255,255,255,.04)':'rgba(255,255,255,.82)',t:_dk()?'var(--text)':'rgba(80,80,95,.75)',b:_dk()?'rgba(255,255,255,.06)':'rgba(255,255,255,.9)'};
  const chip=document.createElement('div');
  chip.className='chip wo-chip'+(t.done?' done-chip':'')+(ov?' ov-row':'');chip.dataset.tid=String(t.id);
  chip.style.cssText=`background:${s.bg};color:${s.t};border-color:${s.b};width:100%;box-sizing:border-box`;
  // Checkbox
  const chk=document.createElement('input');chk.type='checkbox';chk.className='wchk';chk.checked=t.done;
  chk.addEventListener('change',e2=>{e2.stopPropagation();toggleTask(t.id,chk.checked,'week');});
  chip.appendChild(chk);
  // Name
  const nm=document.createElement('span');nm.className='chip-name';nm.innerHTML=tmIcon(t)+escHtml(t.name);
  chip.appendChild(nm);
  // Delete button
  const dx=document.createElement('button');dx.className='chip-del';dx.textContent='✕';dx.title='Delete task';
  dx.addEventListener('click',e2=>{e2.stopPropagation();delTask(t.id,e2);});
  chip.appendChild(dx);
  // Click = select
  chip.addEventListener('click',e=>{
    if(e.target.closest('.wchk,.chip-del'))return;
    const sid=String(t.id);e.stopPropagation();
    if(e.metaKey||e.ctrlKey){if(selectedTasks.has(sid))selectedTasks.delete(sid);else selectedTasks.add(sid);lastSelectedId=sid;}
    else if(e.shiftKey&&lastSelectedId){const allC=[...body.querySelectorAll('.chip[data-tid]')];const ids=allC.map(el=>el.dataset.tid);const a=ids.indexOf(lastSelectedId),b2=ids.indexOf(sid);if(a>-1&&b2>-1){const lo=Math.min(a,b2),hi=Math.max(a,b2);ids.slice(lo,hi+1).forEach(x=>selectedTasks.add(x));}else selectedTasks.add(sid);lastSelectedId=sid;}
    else{selectedTasks.clear();selectedTasks.add(sid);lastSelectedId=sid;}
    applySelHighlight();
  });
  // Double-click = edit
  chip.addEventListener('dblclick',e=>{e.stopPropagation();tiDbl(e,t.id);});
  // Right-click = full context menu (edit/duplicate/delete)
  chip.addEventListener('contextmenu',e=>{showCtx(e,String(t.id));});
  // Drag
  chip.addEventListener('mousedown',ev=>{
    if(ev.button!==0||ev.target.closest('.wchk,.chip-del'))return;
    ev.preventDefault();ev.stopPropagation();
    const srcBody=chip.parentElement||body,srcTid=String(t.id);
    let startX=ev.clientX,startY=ev.clientY,mode=null,ph=null,clone=null;
    const phStyle=`height:20px;margin:2px 0;border-radius:5px;background:${_dk()?'rgba(255,255,255,.04)':'rgba(255,255,255,.25)'};border:1.5px dashed ${_dk()?'rgba(255,255,255,.10)':'rgba(255,255,255,.7)'}`;
    const eL=document.getElementById('woEdgeL'),eR=document.getElementById('woEdgeR');
    const onMove=mv=>{
      const dx=mv.clientX-startX,dy=mv.clientY-startY;
      if(!mode&&Math.hypot(dx,dy)<15)return;
      if(!mode){
        mode=Math.abs(dy)>=Math.abs(dx)?'vert':'horiz';
        chip.style.opacity='.3';
        ph=document.createElement('div');ph.className='wo-ph';ph.style.cssText=phStyle;
        srcBody.insertBefore(ph,chip);
        if(mode==='horiz'){
          const cw=chip.getBoundingClientRect().width;
          clone=chip.cloneNode(true);
          clone.style.cssText+=`;position:fixed;pointer-events:none;z-index:9999;opacity:.85;cursor:grabbing;width:${cw}px`;
          document.body.appendChild(clone);
        }
      }
      if(mode==='vert'){
        const chips=[...srcBody.querySelectorAll('.wo-chip:not([data-tid="'+srcTid+'"])')];
        let ins=false;
        for(const c of chips){const rc=c.getBoundingClientRect();if(mv.clientY<rc.top+rc.height/2){srcBody.insertBefore(ph,c);ins=true;break;}}
        if(!ins)srcBody.appendChild(ph);
      } else {
        clone.style.left=(mv.clientX-40)+'px';clone.style.top=(mv.clientY-10)+'px';
        const wrap=document.getElementById('woColsWrap');
        const wr=wrap?wrap.getBoundingClientRect():null;
        const onLeft=wr&&mv.clientX<wr.left+44;
        const onRight=wr&&mv.clientX>wr.right-44;
        if(eL)eL.classList.toggle('active',onLeft);
        if(eR)eR.classList.toggle('active',onRight);
        if(!onLeft&&!onRight){
          const allBodies=[...document.querySelectorAll('.wo-col-body')];
          let overBody=null;
          for(const b of allBodies){const r=b.getBoundingClientRect();if(mv.clientX>=r.left&&mv.clientX<=r.right&&mv.clientY>=r.top&&mv.clientY<=r.bottom){overBody=b;break;}}
          if(overBody){
            const chips=[...overBody.querySelectorAll('.wo-chip:not([data-tid="'+srcTid+'"])')];
            let ins=false;
            for(const c of chips){const rc=c.getBoundingClientRect();if(mv.clientY<rc.top+rc.height/2){overBody.insertBefore(ph,c);ins=true;break;}}
            if(!ins)overBody.appendChild(ph);
          }
        }
      }
    };
    const onUp=async uv=>{
      document.removeEventListener('mousemove',onMove);document.removeEventListener('mouseup',onUp);
      if(clone)clone.remove();
      chip.style.opacity='';
      if(eL)eL.classList.remove('active');
      if(eR)eR.classList.remove('active');
      if(!mode){return;}
      if(mode==='vert'){
        if(!ph){return;}
        srcBody.insertBefore(chip,ph);ph.remove();
        const allChips=[...srcBody.querySelectorAll('.wo-chip[data-tid]')];
        allChips.forEach((c,i)=>{const tk=st.tasks.find(x=>String(x.id)===c.dataset.tid);if(tk){tk.goal_order=i;sbReqNullable('PATCH','tasks',{goal_order:i},`?id=eq.${tk.id}`);}});
        save();return;
      }
      // horiz mode
      const wrap=document.getElementById('woColsWrap');
      const wr=wrap?wrap.getBoundingClientRect():null;
      const onLeft=wr&&uv.clientX<wr.left+44;
      const onRight=wr&&uv.clientX>wr.right-44;
      if(onLeft||onRight){
        if(ph)ph.remove();
        const dir=onLeft?-1:1;
        const targetOff=(onLeft?wkOff+_woViewOff-1:wkOff+_woViewOff+5);
        const{mon:tMon}=getWkBounds(targetOff);
        const nDs=d2s(tMon);const prev=t.due_date;t.due_date=nDs;save();
        sbReqNullable('PATCH','tasks',{due_date:nDs},`?id=eq.${t.id}`);
        pushUndo(()=>{t.due_date=prev;save();renderAll();renderWkCal();sbReqNullable('PATCH','tasks',{due_date:prev},`?id=eq.${t.id}`);},'Moved goal week');
        renderWkCal();renderWkSummary();
        _woViewOff+=dir;renderWOModal();
      } else {
        if(!ph){return;}
        const destBody=ph.parentElement;
        if(!destBody){ph.remove();return;}
        const destOff=parseInt(destBody.dataset.wkOff);
        const destWkStart=destBody.dataset.wkStart;
        ph.replaceWith(chip);
        if(destOff!==parseInt(srcBody.dataset.wkOff)){
          const nDs=destWkStart;const prev=t.due_date;t.due_date=nDs;save();
          sbReqNullable('PATCH','tasks',{due_date:nDs},`?id=eq.${t.id}`);
          pushUndo(()=>{t.due_date=prev;save();renderAll();renderWkCal();sbReqNullable('PATCH','tasks',{due_date:prev},`?id=eq.${t.id}`);},'Moved goal week');
          renderWkCal();renderWkSummary();
        }
        const allChips=[...destBody.querySelectorAll('.wo-chip[data-tid]')];
        allChips.forEach((c,i)=>{const tk=st.tasks.find(x=>String(x.id)===c.dataset.tid);if(tk){tk.goal_order=i;sbReqNullable('PATCH','tasks',{goal_order:i},`?id=eq.${tk.id}`);}});
        save();renderWOModal();
      }
    };
    document.addEventListener('mousemove',onMove);document.addEventListener('mouseup',onUp);
  });
  return chip;
}
const _wkcSw={d:0,t:null,lock:false};
function onWkcWheel(e){_hSwipe(_wkcSw,e,dir=>shiftWk(dir));}

// Returns true if a weekly-reset recurring task is scheduled during week `off`
function isWRecDueThisWeek(r,off=0){
  const cadence=r.cadence||'weekly';
  const wkDates=getWkDates(off);
  if(cadence==='monthly'){
    const sched=r.appears_on_date||'';
    const domNum=parseInt(sched,10);
    const isDomOnly=!isNaN(domNum)&&String(domNum)===String(sched).trim();
    if(isDomOnly){
      if(domNum<1||domNum>31)return false;
      const match=wkDates.find(d=>d.getDate()===domNum);if(!match)return false;
      if(r.starting_date){const sd=new Date(r.starting_date+'T00:00:00');if(match<sd)return false;}
      return true;
    } else {
      const nwdMatch=sched.match(/^(\d+)(?:st|nd|rd|th)?\s+(\w+)$/i);if(!nwdMatch)return false;
      const n=parseInt(nwdMatch[1],10);
      const DAYS2=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
      const dow=DAYS2.findIndex(d=>d.toLowerCase()===nwdMatch[2].toLowerCase());if(dow<0)return false;
      const refDate=wkDates[0];const year=refDate.getFullYear(),month=refDate.getMonth();
      let count=0,targetDate=null;
      for(let day=1;day<=31;day++){const d=new Date(year,month,day);if(d.getMonth()!==month)break;if(d.getDay()===dow){count++;if(count===n){targetDate=d;break;}}}
      if(!targetDate)return false;
      if(!wkDates.some(d=>d2s(d)===d2s(targetDate)))return false;
      if(r.starting_date){const sd=new Date(r.starting_date+'T00:00:00');if(targetDate<sd)return false;}
      return true;
    }
  } else if(cadence==='biweekly'){
    if(!r.starting_date)return false;
    const dow=dayNameToIdx(r.appears_on_date);if(dow<0)return false;
    const sd=new Date(r.starting_date+'T00:00:00');
    const sdDow=(sd.getDay()+6)%7;
    const sdMon=new Date(sd);sdMon.setDate(sd.getDate()-sdDow);sdMon.setHours(0,0,0,0);
    const tgtMon=new Date(wkDates[0]);tgtMon.setHours(0,0,0,0);
    const weekDiff=Math.round((tgtMon-sdMon)/(7*86400000));
    return weekDiff>=0&&weekDiff%2===0;
  }
  // weekly — always due
  return true;
}

// ── Recurring Monthly View ────────────────────────────────────────────────────
function openRecMoModal(){
  // Ordering now matches openMModal() (features.js), the weekly-view Month button's own open
  // function — 2026-10-16 fix for "cutting off the top of today" on this modal specifically. This
  // used to render + scroll-to-today SYNCHRONOUSLY, THEN add .open a frame later — so
  // scrollRecMoToday()'s offsetTop/offsetHeight measurements ran against the grid while it was
  // still hidden/pre-open, before layout had actually settled into its visible state, landing the
  // scroll position slightly off (today's row ending up partially cut off at the top). Adding .open
  // FIRST (synchronously) and deferring the render+scroll to the NEXT frame — same as openMModal —
  // means the measurements happen once the modal is actually laid out and visible.
  const bg=document.querySelector('.bg-canvas');if(bg)bg.classList.add('orbs-paused');
  document.getElementById('recMoModal').classList.add('open');
  requestAnimationFrame(()=>{renderRecMoCal();scrollRecMoToday();});
}
function scrollRecMoToday(){
  // Matches scrollMoToday() (features.js, the weekly-view Month button's equivalent) exactly —
  // 2026-10-16 fix for "cutting off the top of today... make more consistent with month button for
  // weekly view". The old formula did a direct `tc.offsetTop - mgrid.offsetTop` subtraction, which
  // is only correct if tc's offsetParent chain has no intermediate positioned wrapper between it
  // and mgrid; walking the chain (like scrollMoToday does) is robust to that regardless of DOM
  // structure. It also only subtracted the weekday header's height (`mdowH`) plus a token 8px —
  // not enough buffer once `.mo-sep` (the month label, shared CSS class with #mModal's own — see
  // rules/pages.md) became sticky and bigger, since that sticky label sits BETWEEN the weekday
  // header and the day cells and needs its own height accounted for too. scrollMoToday's `-56`
  // already covers exactly that for the shared `.mo-sep`/weekday-header structure, so reusing it
  // here (rather than re-deriving a separate constant) is what keeps the two genuinely in sync if
  // that label's sizing ever changes again — one formula to update, not two.
  const mgrid=document.querySelector('#recMoModal .mgrid');
  const tc=document.querySelector('#recMoCells .mcell.tc');
  if(!tc||!mgrid)return;
  const mdow=document.getElementById('recMoDow');
  const mdowH=mdow?mdow.offsetHeight:0;
  const sep=mgrid.querySelector('.mo-sep');
  // sticky stack = weekday header (sep's top:22px) + month label height
  mgrid.scrollTop+=tc.getBoundingClientRect().top-mgrid.getBoundingClientRect().top-22-(sep?sep.offsetHeight:34)-3;
}
function renderRecMoCal(){
  const today=tod();
  const todayDate=new Date(today);
  const PAST=8,FUTURE=14,TOTAL=PAST+FUTURE;
  const startDow=(todayDate.getDay()+6)%7;
  const thisMonday=new Date(todayDate);thisMonday.setDate(todayDate.getDate()-startDow);
  const weekStart=new Date(thisMonday);weekStart.setDate(thisMonday.getDate()-PAST*7);
  const dayMap={};
  function addToDay(ds,item){if(!dayMap[ds])dayMap[ds]=[];dayMap[ds].push(item);}
  const wrWeekMap={};
  for(let w=0;w<TOTAL;w++){
    const wkOff=w-PAST;
    const{mon,sun}=getWkBounds(wkOff);
    const monDs=d2s(mon),sunDs=d2s(sun);
    wrWeekMap[w]=[];
    st.wrRules.filter(r=>r.is_enabled&&isWRRuleDueThisWeek(r,wkOff)).forEach(r=>{
      const editOv=st.wrOverrides.find(o=>o.override_type==='edit'&&String(o.rule_id)===String(r.id)&&o.wk_key===monDs);
      const displayName=(editOv&&editOv.custom_name)||r.name;
      const edited=!!(editOv&&(editOv.custom_name||editOv.custom_notes));
      wrWeekMap[w].push({name:displayName,isPup:r.pup_related===true||r.pup_related==='true',isWR:true,ruleId:String(r.id),wkKey:monDs,edited,cadence:r.cadence});
    });
    getRecurringWeekTasks(wkOff).forEach(t=>{
      const r=st.recurring.find(x=>String(x.id)===String(t._recId));
      const wkKey=t._wkKey||dsToWkKey(t.due_date); // schedule week (override is keyed by it, even after a cross-week move)
      const hasMoveOverride=r&&r._dateOverrides&&r._dateOverrides[wkKey]&&r._dateOverrides[wkKey]!=='__skip__';
      addToDay(t.due_date,{name:t.name,isPup:r&&(r.pup_related===true||r.pup_related==='true'),isWR:false,recId:String(t._recId),moved:!!hasMoveOverride,cadence:r&&r.cadence,srcWkKey:t._wkKey});
    });
  }
  const dowEl=document.getElementById('recMoDow');dowEl.innerHTML='';
  if(!dowEl.children.length){
    ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].forEach(dn=>{const el=document.createElement('div');el.className='mdowl';el.textContent=dn;dowEl.appendChild(el);});
    const wrHdr=document.createElement('div');wrHdr.className='mdowl';wrHdr.textContent='Weekly Reset';wrHdr.style.cssText='color:#3b82f6;border-left:1px solid rgba(59,130,246,.2);padding-left:4px';dowEl.appendChild(wrHdr);
  }
  const cells=document.getElementById('recMoCells');cells.innerHTML='';
  let curMo=-1;
  const DAYNAMES=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
  function makeChip(item,ds){
    const isWR=item.isWR;
    const wkKey=isWR?(item.wkKey||dsToWkKey(ds)):dsToWkKey(ds);
    // Compute done state
    let isDone=false;
    if(isWR){isDone=st.wrOverrides.some(o=>String(o.rule_id)===String(item.ruleId)&&o.wk_key===wkKey&&o.override_type==='complete'&&o.done===true);}
    else{const r=st.recurring.find(x=>String(x.id)===item.recId);isDone=!!(r&&r._doneByWk&&r._doneByWk[wkKey]);}
    const s=gc(isWR?'weekly_reset':'Recurring');
    const chip=document.createElement('div');chip.className='mcell-t';
    const tid=isWR?'wrrule-'+item.ruleId:'rec-virt-'+item.recId;
    chip.dataset.tid=tid;
    chip.style.cssText=`background:${s.bg};color:${s.t};border-color:${s.b};cursor:grab${isDone?';opacity:.5':''}`;
    // Checkbox
    const chkWrap=document.createElement('label');chkWrap.className='chk-wrap';chkWrap.style.cssText='padding:2px 3px;margin:-2px -1px;flex-shrink:0';
    chkWrap.addEventListener('click',e=>e.stopPropagation());
    const chk=document.createElement('input');chk.type='checkbox';chk.className='chk';chk.style.cssText='width:8px;height:8px';chk.checked=isDone;
    chk.addEventListener('change',function(){if(isWR)togWrRule(item.ruleId,this.checked,wkKey);else togRec(item.recId,this.checked,wkKey);});
    chkWrap.appendChild(chk);chip.appendChild(chkWrap);
    // Name
    // Prefix badges
    const _recBadgeHtml=_hebBadge(item.name,wkKey)+_pupBadge(item.name);
    if(_recBadgeHtml){const bw=document.createElement('span');bw.style.cssText='display:inline-flex;align-items:center;flex-shrink:0';bw.innerHTML=_recBadgeHtml;chip.appendChild(bw);const _hb=bw.querySelector('.heb-cnt');if(_hb)_hb.addEventListener('click',ev=>{ev.stopPropagation();openGroceryModal(wkKey);});const _pb=bw.querySelector('.pup-link-badge');if(_pb)_pb.addEventListener('click',ev=>{ev.stopPropagation();if(typeof _openPupFocusModal==='function')_openPupFocusModal(null);});}
    const nm=document.createElement('span');nm.style.cssText=`flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap${isDone?';text-decoration:line-through':''}`;
    nm.textContent=item.name;chip.appendChild(nm);
    // Indicator dot: moved (regular) or edited (WR)
    if((isWR&&item.edited)||(!isWR&&item.moved)){
      const dot=document.createElement('span');
      dot.style.cssText=`width:5px;height:5px;border-radius:50%;flex-shrink:0;margin-left:2px;background:${s.d};box-shadow:0 0 0 1px rgba(0,0,0,.15)`;
      dot.title=isWR?'Edited this week only':'Moved this week only';chip.appendChild(dot);
    }
    // Cadence badge slot (non-WR, non-weekly only) with hover-to-reveal X
    const _CAD_BADGE_MO={biweekly:'B',monthly:'M',quarterly:'Q',biannual:'BA',annual:'A',bimonthly:'B'};
    const _badgeLetter=item.cadence!=='weekly'&&_CAD_BADGE_MO[item.cadence];
    const dx=document.createElement('button');dx.className='chip-del';dx.textContent='✕';
    dx.addEventListener('click',e=>{
      e.stopPropagation();
      if(isWR){
        const wkKey=item.wkKey||dsToWkKey(ds);
        showWrScopePicker(e,'⊞  Remove from views','⊘  Skip this week',
          ()=>unscheduleWrRule(item.ruleId,wkKey),
          ()=>{unscheduleWrRule(item.ruleId,wkKey);writeWrOverride(item.ruleId,wkKey,{override_type:'skip'},{undoLabel:'Skipped WR task this week'});});
      } else {
        const r=st.recurring.find(x=>String(x.id)===item.recId);if(!r)return;
        const wkKey=dsToWkKey(ds);
        showWrScopePicker(e,'⊘  Skip this week only','✕  Delete recurring task',
          ()=>{if(!r._dateOverrides)r._dateOverrides={};const prev=r._dateOverrides[wkKey];r._dateOverrides[wkKey]='__skip__';save();renderAll();renderRecMoCal();sbReq('PATCH','wr_recurring_rules',{date_overrides:r._dateOverrides},recQs(r.id));pushUndo(()=>{if(prev!==undefined)r._dateOverrides[wkKey]=prev;else delete r._dateOverrides[wkKey];save();renderAll();renderRecMoCal();sbReq('PATCH','wr_recurring_rules',{date_overrides:r._dateOverrides},recQs(r.id));},'Skipped recurring this week');},
          ()=>delRec(item.recId));
      }
    });
    if(_badgeLetter){
      const slot=document.createElement('span');
      slot.style.cssText='flex-shrink:0;display:inline-flex;align-items:center;margin-left:2px;position:relative';
      const bdg=document.createElement('span');
      bdg.style.cssText='font-size:9px;font-weight:700;letter-spacing:.3px;padding:1px 3px;border-radius:3px;background:rgba(0,0,0,.13);color:inherit';
      bdg.textContent=_badgeLetter;
      dx.style.display='none';
      slot.appendChild(bdg);slot.appendChild(dx);
      slot.addEventListener('mouseenter',()=>{bdg.style.display='none';dx.style.display='';});
      slot.addEventListener('mouseleave',()=>{bdg.style.display='';dx.style.display='none';});
      chip.appendChild(slot);
    } else {
      chip.appendChild(dx);
    }
    // Click to select
    chip.addEventListener('click',e=>{if(e.target.closest('.chip-del,.chk-wrap'))return;selTask(e,tid);});
    // Double-click to edit
    chip.addEventListener('dblclick',e=>{
      e.stopPropagation();
      if(isWR){const wkKey=item.wkKey||dsToWkKey(ds);openWrEditModal(item.ruleId,wkKey,'all');}
      else tiDblRec(e,item.recId,getWkKey(wkOff));
    });
    // Drag
    chip.draggable=true;
    if(isWR){
      const srcWkKey=item.wkKey||dsToWkKey(ds);
      chip.addEventListener('dragstart',e=>{e.stopPropagation();dragId='recmo-wr::'+item.ruleId+'::'+srcWkKey;chip.style.opacity='.4';document.body.classList.add('body-dragging');});
      chip.addEventListener('dragend',()=>{chip.style.opacity='1';document.body.classList.remove('body-dragging');dragId=null;});
    } else {
      chip.addEventListener('dragstart',e=>{e.stopPropagation();dragId='recmo::'+item.recId+'::'+ds+'::'+(item.srcWkKey||dsToWkKey(ds));chip.style.opacity='.4';document.body.classList.add('body-dragging');});
      chip.addEventListener('dragend',()=>{chip.style.opacity='1';document.body.classList.remove('body-dragging');dragId=null;});
    }
    return chip;
  }
  for(let w=0;w<TOTAL;w++){
    const wkMon=new Date(weekStart);wkMon.setDate(weekStart.getDate()+w*7);
    const mo=wkMon.getMonth();
    if(mo!==curMo){
      curMo=mo;
      const sep=document.createElement('div');sep.className='mo-sep';
      sep.textContent=wkMon.toLocaleDateString('en-US',{month:'long',year:'numeric'});
      cells.appendChild(sep);
    }
    for(let d=0;d<7;d++){
      const date=new Date(wkMon);date.setDate(wkMon.getDate()+d);
      const ds=d2s(date);
      const cell=document.createElement('div');
      cell.className='mcell'+(ds===today?' tc':'');
      const _MO=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
      cell.dataset.tip=`${_MO[date.getMonth()]} ${date.getDate()}`;
      const hdr=document.createElement('div');hdr.style.cssText='display:flex;align-items:center;margin-bottom:2px';
      const dn=document.createElement('div');dn.className='mcell-n';dn.textContent=date.getDate();
      hdr.appendChild(dn);cell.appendChild(hdr);
      const body=document.createElement('div');body.className='mcell-body';cell.appendChild(body);
      (dayMap[ds]||[]).forEach(item=>body.appendChild(makeChip(item,ds)));
      // Drop target for recurring task drag (same week only)
      cell.addEventListener('dragover',e=>{if(dragId&&dragId.startsWith('recmo::'))e.preventDefault();cell.classList.add('dov');});
      cell.addEventListener('dragleave',()=>cell.classList.remove('dov'));
      cell.addEventListener('drop',e=>{
        e.preventDefault();cell.classList.remove('dov');
        if(!dragId||!dragId.startsWith('recmo::'))return;
        const parts=dragId.split('::');const recId=parts[1];const srcDs=parts[2];const srcWkKey=parts[3]||dsToWkKey(srcDs);dragId=null;
        if(ds===srcDs)return;
        const r=st.recurring.find(x=>String(x.id)===recId);if(!r)return;
        const tgtWkKey=dsToWkKey(ds);
        showWrScopePicker(e,
          '⊘  This time only',
          '↻  All future',
          ()=>{// this occurrence only — pin the source week's occurrence onto the dropped date (any week)
            if(!r._dateOverrides)r._dateOverrides={};const prev=r._dateOverrides[srcWkKey];
            r._dateOverrides[srcWkKey]=ds;save();renderAll();renderRecMoCal();
            sbReq('PATCH','wr_recurring_rules',{date_overrides:r._dateOverrides},recQs(r.id));
            pushUndo(()=>{if(prev!==undefined)r._dateOverrides[srcWkKey]=prev;else delete r._dateOverrides[srcWkKey];save();renderAll();renderRecMoCal();sbReq('PATCH','wr_recurring_rules',{date_overrides:r._dateOverrides},recQs(r.id));},'Moved recurring task this time');
          },
          ()=>_recMoveAllFuture(r,srcWkKey,ds,()=>renderRecMoCal())// all future — shift anchor + land on the dropped weekday/day-of-month
        );
      });
      cells.appendChild(cell);
    }
    // 8th column: WR tasks for this week (2-column layout for overflow)
    const wrCell=document.createElement('div');
    wrCell.className='mcell';
    wrCell.style.cssText=`background:${_dk()?'rgba(255,255,255,.03)':'rgba(239,246,255,.4)'};border:none`;
    const wrBody=document.createElement('div');wrBody.className='mcell-body';
    wrBody.style.cssText='columns:2;column-gap:2px';
    (wrWeekMap[w]||[]).forEach(item=>wrBody.appendChild(makeChip(item,d2s(wkMon))));
    wrCell.appendChild(wrBody);
    // Drop target for WR chip drag (different weeks)
    const destWkKey=d2s(wkMon);
    wrCell.addEventListener('dragover',e=>{if(dragId&&dragId.startsWith('recmo-wr::'))e.preventDefault();wrCell.classList.add('dov');});
    wrCell.addEventListener('dragleave',()=>wrCell.classList.remove('dov'));
    wrCell.addEventListener('drop',e=>{
      e.preventDefault();wrCell.classList.remove('dov');
      if(!dragId||!dragId.startsWith('recmo-wr::'))return;
      const parts=dragId.split('::');const ruleId=parts[1];const srcWkKey=parts[2];dragId=null;
      if(destWkKey===srcWkKey)return;
      const rule=st.wrRules.find(r=>String(r.id)===ruleId);if(!rule)return;
      const deltaMs=new Date(destWkKey+'T12:00')-new Date(srcWkKey+'T12:00');
      const deltaWeeks=Math.round(deltaMs/(7*24*60*60*1000));
      showWrScopePicker(e,
        '↻  All future',
        '⊞  This week only',
        ()=>{// Shift anchor — affects all future occurrences
          const prevAnchor=rule.starting_date;
          if(!rule._dateOverrides)rule._dateOverrides={};
          const _prevSrcPin=rule._dateOverrides[srcWkKey];
          const _addedSnap=_wrSnapshotSchedule(rule);
          const base=rule.starting_date?new Date(rule.starting_date+'T12:00'):new Date(srcWkKey+'T12:00');
          base.setDate(base.getDate()+deltaWeeks*7);
          const newAnchor=d2s(base);
          rule.starting_date=newAnchor;
          // moving the schedule forward: drop the source occurrence + undone past orphans so they don't linger as overdue
          if(_prevSrcPin!==undefined)delete rule._dateOverrides[srcWkKey];
          const _orphans=_wrClearPastOrphanPins(rule,true);
          sbReqSilent('PATCH','wr_recurring_rules',{starting_date:newAnchor,date_overrides:rule._dateOverrides},`?id=eq.${ruleId}`);
          save();renderRecOv();renderWeeklyPage();renderRecMoCal();
          pushUndo(()=>{rule.starting_date=prevAnchor;if(_addedSnap)rule._dateOverrides.__priorScheds__.pop();if(_prevSrcPin!==undefined)rule._dateOverrides[srcWkKey]=_prevSrcPin;_orphans.forEach(o=>{if(o.val===undefined)delete rule._dateOverrides[o.wk];else rule._dateOverrides[o.wk]=o.val;});sbReqSilent('PATCH','wr_recurring_rules',{starting_date:prevAnchor,date_overrides:rule._dateOverrides},`?id=eq.${ruleId}`);save();renderRecOv();renderWeeklyPage();renderRecMoCal();},'Shifted WR rule start');
        },
        ()=>{// Move override for this week only
          writeWrOverride(ruleId,srcWkKey,{override_type:'move',moved_to_wk_key:destWkKey},{undoLabel:'Moved WR task this week'});
          renderRecMoCal();
        }
      );
    });
    cells.appendChild(wrCell);
  }
}

// ── Weekly Reset card — generated from wr_recurring_rules for selected week ────
function shiftWrRec(n){_goToWeek(wrRecOff+n);}

// Fully-merged list of WR rules due in a given week — natural due-ness plus skip/move/edit
// overrides applied. Shared by renderRecOv (display) and _wrWeekMisses (overdue eligibility) so
// the two can never disagree about what's "already this week" vs. a genuine miss.
function _wrItemsForWeek(wkOff){
  const wkKey=getWkKey(wkOff);
  const baseItems=st.wrRules.filter(r=>isWRRuleDueThisWeek(r,wkOff));
  const ovThisWk=st.wrOverrides.filter(o=>o.wk_key===wkKey);
  const skipIds=new Set(ovThisWk.filter(o=>o.override_type==='skip').map(o=>String(o.rule_id)));
  const movedAwayIds=new Set(ovThisWk.filter(o=>o.override_type==='move').map(o=>String(o.rule_id)));
  const filtered=baseItems.filter(r=>!skipIds.has(String(r.id))&&!movedAwayIds.has(String(r.id)));
  const movedIn=st.wrOverrides
    .filter(o=>o.override_type==='move'&&o.moved_to_wk_key===wkKey)
    .map(o=>{const rule=st.wrRules.find(r=>String(r.id)===String(o.rule_id));return rule?{...rule,_movedIn:true}:null;})
    .filter(Boolean)
    .filter(r=>!filtered.some(x=>String(x.id)===String(r.id))&&!skipIds.has(String(r.id)));
  return[...filtered,...movedIn].map(r=>{
    const editOv=ovThisWk.find(o=>o.override_type==='edit'&&String(o.rule_id)===String(r.id));
    const hasChange=editOv&&((editOv.custom_name&&editOv.custom_name!==r.name)||(editOv.custom_notes!==undefined&&editOv.custom_notes!==r.notes));
    return{...r,_displayName:(editOv&&editOv.custom_name)||r.name,_edited:!!hasChange,_movedIn:r._movedIn||false};
  });
}
// WR rules whose most recent due week (checked exactly ONE week back — older misses stay
// history) was not done/skipped/moved, and that aren't also due THIS week (due-again supersedes
// last week's miss). Shared by renderRecOv's top overdue block AND getOvRecurring()/the bulk
// "Move to today" rollover, so they can never disagree about what counts as a week-level miss.
function _wrWeekMisses(){
  const curItems=_wrItemsForWeek(0);
  const out=[];
  st.wrRules.filter(r=>r.is_enabled).forEach(r=>{
    if(curItems.some(x=>String(x.id)===String(r.id)))return;
    // Handled THIS week (skip/move override, '__skip__' pin, or an "all future" shift made this week) also
    // supersedes last week's miss — curItems drops skipped/moved rules, so without this they read as "due nowhere".
    const _curWk=getWkKey(0);
    if(r._dateOverrides&&(r._dateOverrides[_curWk]==='__skip__'||(r._dateOverrides.__priorScheds__||[]).some(s=>s.before===_curWk)))return;
    if((st.wrOverrides||[]).some(o=>String(o.rule_id)===String(r.id)&&o.wk_key===_curWk&&(o.override_type==='skip'||o.override_type==='move')))return;
    const _startMon=r.starting_date?(()=>{const sd=new Date(r.starting_date+'T12:00');const dw=sd.getDay();const m=new Date(sd);m.setDate(sd.getDate()-(dw===0?6:dw-1));m.setHours(0,0,0,0);return m;})():null;
    for(let w=-1;w>=-8;w--){
      const pwk=getWkKey(w);
      if(_startMon&&new Date(pwk+'T12:00')<_startMon)break; // before the rule existed
      const pinned=r._dateOverrides&&r._dateOverrides[pwk];
      const dueThatWk=isWRRuleDueThisWeek(r,w)||(pinned&&pinned!=='__skip__');
      if(!dueThatWk)continue; // keep looking back for the most recent due week
      // Most recent prior due week found — flag overdue only if it wasn't handled, then stop
      const skipped=pinned==='__skip__'||(st.wrOverrides||[]).some(o=>String(o.rule_id)===String(r.id)&&o.wk_key===pwk&&o.override_type==='skip');
      const moved=(st.wrOverrides||[]).some(o=>String(o.rule_id)===String(r.id)&&o.wk_key===pwk&&o.override_type==='move');
      if(!skipped&&!moved&&!isDoneWRRule(r.id,pwk))out.push({r,pwk});
      break;
    }
  });
  return out;
}
function renderRecOv(){
  const wkKey=getWkKey(wrRecOff);
  // Week label for nav bar
  const{mon,sun}=getWkBounds(wrRecOff);
  const lbl=document.getElementById('wrRecWkLbl');
  if(lbl){
    const _lnk=`<a href="#weekly" onclick="event.preventDefault();showPage('weekly')" class="wo-hdr-btn wr-lbl-btn">`;
    if(wrRecOff===0){lbl.innerHTML=_lnk+'Reset</a>';}
    else{const fmt=d=>d.toLocaleDateString('en-US',{month:'short',day:'numeric'});lbl.innerHTML=_lnk+fmt(mon)+' – '+fmt(sun)+'</a>';}
  }
  const items=_wrItemsForWeek(wrRecOff);
  // ── End merge ────────────────────────────────────────────────────────────────

  // Done state: look for a 'complete' override for this rule + wkKey
  function isDoneWR(ruleId){
    return st.wrOverrides.some(o=>String(o.rule_id)===String(ruleId)&&o.wk_key===wkKey&&o.override_type==='complete'&&o.done===true);
  }
  const doneCount=items.filter(r=>isDoneWR(r.id)).length;
  const pct=items.length?Math.round(doneCount/items.length*100):0;
  const _rb=document.getElementById('recBadge');if(_rb)_rb.textContent=items.length-doneCount;
  const elReg=document.getElementById('recList');if(elReg)elReg.innerHTML='';
  function recOvOrder(r){
    const isPup=r.pup_related===true||r.pup_related==='true';
    const isPersonal=r.personal_related===true||r.personal_related==='true';
    const c=r.cadence||'weekly';
    const cadOrd=c==='weekly'?0:c==='biweekly'?2:c==='monthly'?4:c==='quarterly'?6:c==='biannual'?8:c==='annual'?10:12;
    return cadOrd+(isPup||isPersonal?1:0);
  }
  const sorted=[...items].sort((a,b)=>{
    const aDone=isDoneWR(a.id),bDone=isDoneWR(b.id);
    if(aDone&&!bDone)return 1;if(!aDone&&bDone)return -1;
    // Unassigned (no day pinned) items first
    const aAsgn=!aDone&&a._dateOverrides&&a._dateOverrides[wkKey]&&a._dateOverrides[wkKey]!=='__skip__';
    const bAsgn=!bDone&&b._dateOverrides&&b._dateOverrides[wkKey]&&b._dateOverrides[wkKey]!=='__skip__';
    if(!aAsgn&&bAsgn)return -1;if(aAsgn&&!bAsgn)return 1;
    return recOvOrder(a)-recOvOrder(b);
  });
  // Pup-related WR items get the SAME circular .chk checkbox as everything else (was a
  // custom multi-circle "paw print" glyph that didn't match the dashboard's checkbox
  // language, and used a one-off lavender tint no other theme referenced — 2026-09-22
  // feedback: "they dont look like they match the rest of the dashboard style... maybe we
  // just do circles like the others"). Kept distinguishable via color instead of shape:
  // .chk-pup (styles.css) tints the ring/fill with the same pup-blue accent already used for
  // pup time-blocks elsewhere (_pupSessStyle(), overview.js) rather than inventing a new color.
  function makePawEl(ruleId,isDone){
    const wrap=document.createElement('label');
    wrap.className='chk-wrap';
    wrap.title='Toggle';
    wrap.addEventListener('click',e=>e.stopPropagation());
    wrap.addEventListener('mousedown',e=>e.stopPropagation());
    const chk=document.createElement('input');
    chk.type='checkbox';chk.className='chk chk-pup';chk.checked=isDone;
    chk.addEventListener('change',function(){togWrRule(ruleId,this.checked,wkKey);});
    wrap.appendChild(chk);
    return wrap;
  }
  // Personal Maintenance (beauty) WR items — same pattern as makePawEl above, just tinted
  // purple (.chk-personal, styles.css) instead of pup-blue.
  function makeBeautyEl(ruleId,isDone){
    const wrap=document.createElement('label');
    wrap.className='chk-wrap';
    wrap.title='Toggle';
    wrap.addEventListener('click',e=>e.stopPropagation());
    wrap.addEventListener('mousedown',e=>e.stopPropagation());
    const chk=document.createElement('input');
    chk.type='checkbox';chk.className='chk chk-personal';chk.checked=isDone;
    chk.addEventListener('change',function(){togWrRule(ruleId,this.checked,wkKey);});
    wrap.appendChild(chk);
    return wrap;
  }
  // ── Overdue WR: PREVIOUS WEEK ONLY (older misses stay history), and only when the rule is
  // NOT also due this week (a weekly task due again supersedes last week's miss). Shows here in
  // the WR container ONLY — WR overdue is deliberately separate from the general overdue list.
  if(wrRecOff===0){
    _wrWeekMisses().forEach(({r,pwk})=>{
      const rid=String(r.id);
      const isPup=r.pup_related===true||r.pup_related==='true';
      const isPersonal=r.personal_related===true||r.personal_related==='true';
      const row=document.createElement('div');
      row.className='ti ov-row';
      row.style.cssText='cursor:default;break-inside:avoid;margin:0 6px;padding:3px 50px 3px 10px';
      row.addEventListener('contextmenu',e=>showWrRuleCtx(e,rid,pwk));
      if(isPup){row.appendChild(makePawEl(rid,false));}
      else if(isPersonal){row.appendChild(makeBeautyEl(rid,false));}
      else{const cw=document.createElement('label');cw.className='chk-wrap';cw.addEventListener('click',e=>e.stopPropagation());const c=document.createElement('input');c.type='checkbox';c.className='chk';c.addEventListener('change',function(){togWrRule(rid,this.checked,pwk);});cw.appendChild(c);row.appendChild(cw);}
      const nm=document.createElement('span');nm.className='tn';nm.textContent=r.name;row.appendChild(nm);
      const mv=document.createElement('button');
      mv.className='wr-ov-move';mv.textContent='Move';
      mv.style.cssText='position:absolute;right:6px;top:50%;transform:translateY(-50%)';
      mv.addEventListener('mousedown',e=>e.stopPropagation());
      mv.addEventListener('click',e=>{e.stopPropagation();showWrScopePicker(e,'⊞  Move this occurrence','↻  Move all future',()=>wrMoveToThisWeek(rid,pwk,false),()=>wrMoveToThisWeek(rid,pwk,true),'⊘  Skip',()=>writeWrOverride(rid,pwk,{override_type:'skip'},{undoLabel:'Skipped WR task'}));});
      row.appendChild(mv);
      if(elReg)elReg.appendChild(row);
    });
  }
  sorted.forEach(r=>{
    const rid=String(r.id);
    const isDone=isDoneWR(r.id);
    const isPup=r.pup_related===true||r.pup_related==='true';
    const isPersonal=r.personal_related===true||r.personal_related==='true';
    const selId='wrrule-'+rid;
    const pinDs=r._dateOverrides&&r._dateOverrides[wkKey];
    // Assigned to a day within the CURRENT week (wrRecOff===0 only — a past week's pins are all
    // trivially "before today" and would light up red permanently; a future week's never will)
    // that's already passed and still not done — distinct from the top _ovRows block above, which
    // only flags whole-WEEK misses from last week.
    const ovPin=wrRecOff===0&&!isDone&&pinDs&&pinDs!=='__skip__'&&pinDs<tod();
    const row=document.createElement('div');
    row.id='ti-'+selId;
    row.className='ti'+(isDone?' done':'')+(ovPin?' ov-row':'');
    row.style.cssText='cursor:pointer;break-inside:avoid;margin:0 6px;padding:3px 22px 3px 10px';
    row.draggable=true;
    row.addEventListener('dragstart',e=>{e.stopPropagation();dragId='wrrule::'+rid;e.dataTransfer.effectAllowed='move';row.style.opacity='.4';document.body.classList.add('body-dragging');showWkcEdges(true);});
    row.addEventListener('dragend',()=>{row.style.opacity='1';document.body.classList.remove('body-dragging');showWkcEdges(false);dragId=null;});
    row.addEventListener('click',e=>selTask(e,selId));
    row.addEventListener('dblclick',e=>{
      if(e.target.closest('button,label'))return;
      e.stopPropagation();clearSelection();
      openWrEditModal(rid,wkKey,'this');
    });
    row.addEventListener('contextmenu',e=>showWrRuleCtx(e,rid,wkKey));
    if(isPup){
      row.appendChild(makePawEl(rid,isDone));
    } else if(isPersonal){
      row.appendChild(makeBeautyEl(rid,isDone));
    } else {
      const chkWrap=document.createElement('label');chkWrap.className='chk-wrap';chkWrap.addEventListener('click',e=>e.stopPropagation());
      const chk=document.createElement('input');chk.type='checkbox';chk.className='chk';chk.checked=isDone;
      chk.addEventListener('change',function(){togWrRule(rid,this.checked,wkKey);});
      chkWrap.appendChild(chk);row.appendChild(chkWrap);
    }
    const nm=document.createElement('span');nm.className='tn';
    if(isDone)nm.style.cssText='text-decoration:line-through;color:var(--muted)';
    nm.textContent=r._displayName;
    row.appendChild(nm);
    const hasDot=r._edited;
    const del=document.createElement('button');
    del.className='delbtn';del.textContent='✕';del.title='Remove…';
    del.addEventListener('mousedown',e=>e.stopPropagation());
    del.addEventListener('click',e=>{
      e.stopPropagation();
      showWrScopePicker(e,
        '⊘  Skip this week only',
        '✕  Delete rule (all future)',
        ()=>writeWrOverride(rid,wkKey,{override_type:'skip'},{undoLabel:'Skipped WR task this week'}),
        ()=>wrCtxDeleteRule(rid)
      );
    });
    const _WR_CAD_BADGE={biweekly:'B',monthly:'M',quarterly:'Q',biannual:'BA',annual:'A',bimonthly:'B'};
    const wrBadgeLetter=(r.cadence&&r.cadence!=='weekly')&&_WR_CAD_BADGE[r.cadence];
    // Unassigned indicator: WR rule not yet assigned to a day this week
    const _wrAssigned=!isDone&&r._dateOverrides&&r._dateOverrides[wkKey]&&r._dateOverrides[wkKey]!=='__skip__';
    if(!isDone&&!_wrAssigned){
      const uaDot=document.createElement('span');
      uaDot.className='wr-unassigned';
      uaDot.title='Not assigned to a day yet';
      row.insertBefore(uaDot,row.firstChild);
    }
    if(wrBadgeLetter){
      row.classList.add('wr-has-cad');
      const bdg=document.createElement('span');
      bdg.className='wr-cad-badge'+(hasDot?' changed':'');
      bdg.title=hasDot?'Edited this week':'';
      bdg.textContent=wrBadgeLetter;
      row.appendChild(bdg);
    } else if(hasDot){
      const dot=document.createElement('span');
      dot.className='wr-dot';
      dot.title=r._movedIn?'Moved this week':'Edited this week';
      row.appendChild(dot);
    }
    if(ovPin){
      const dlbl=document.createElement('span');
      dlbl.className='dlbl ov';
      dlbl.textContent=['S','M','T','W','T','F','S'][new Date(pinDs+'T12:00').getDay()];
      row.appendChild(dlbl);
    }
    row.appendChild(del);
    if(elReg)elReg.appendChild(row);
  });
  // Update skipped-this-week button (scoped to whatever week is currently viewed, wrRecOff —
  // navigate the WR container's own week nav to see a different week's skips; there is no
  // separate "other weeks" aggregate, that was tried and reverted, see rules/wr-system.md)
  // Include both weekly-reset and plain weekly recurring tasks genuinely skipped this week (occurs that week)
  const _skippedWrecCount=_recSkippedThisWk(wkKey,wrRecOff).length;
  const _skippedWrRuleCount=st.wrOverrides.filter(o=>o.wk_key===wkKey&&o.override_type==='skip').length;
  const _skCount=_skippedWrRuleCount+_skippedWrecCount;
  const _skBtn=document.getElementById('wrSkippedBtn');
  if(_skBtn){_skBtn.style.display=_skCount?'':'none';_skBtn.textContent='↩ '+_skCount;}
  // Pill now only ever holds wrSkippedBtn (the + moved into the header, to the right of the
  // Reset label) — hide the whole pill when there's nothing skipped, or it reads as a stray
  // empty frosted-glass blob floating over the list.
  const _pill=document.getElementById('wrFloatPill');
  if(_pill)_pill.style.display=_skCount?'flex':'none';
  requestAnimationFrame(()=>{
    applySelHighlight();
    if(elReg){
      elReg.style.maxHeight='';
      const card=elReg.closest('.card');
      if(card){
        let taken=0;
        Array.from(card.children).forEach(c=>{if(c!==elReg&&c.id!=='recListPup'&&getComputedStyle(c).position!=='absolute')taken+=c.offsetHeight;});
        const avail=card.clientHeight-taken-1;
        if(avail>40)elReg.style.maxHeight=avail+'px';
      }
    }
  });
  if(document.getElementById('recMoModal')?.classList.contains('open'))renderRecMoCal();
  _attachListRubberBand(document.getElementById('recList'));
  requestAnimationFrame(()=>_updateOverflowBadge(document.getElementById('recList')));
}

// Upsert a wr_recurring_override — patches if one exists for (ruleId,wkKey), posts if not.
// payload should include override_type + any relevant fields. Nulls out unrelated fields.
function writeWrOverride(ruleId,wkKey,payload,{onDone,undoLabel='Changed WR task'}={}){
  const full={rule_id:ruleId,wk_key:wkKey,done:null,moved_to_wk_key:null,custom_name:null,custom_notes:null,...payload};
  const isSkip=payload.override_type==='skip';
  // Capture and remove timeblocks for this rule in the target week (skip only)
  const _skipRule=isSkip?st.wrRules.find(x=>String(x.id)===String(ruleId)):null;
  const _pinnedDs=_skipRule?._dateOverrides?.[wkKey];
  // The 3rd clause catches this rule's block when its ruleId/recId is null (pending rule_id migration) by
  // matching an unlinked block on the pinned day — but must NOT swallow video/stage/pup blocks that merely
  // happen to sit on that same day (they have no ruleId/recId/taskId/shopId either).
  const linkedBlocks=isSkip&&st.blocks?st.blocks.filter(b=>dsToWkKey(b.ds)===wkKey&&(String(b.ruleId)===String(ruleId)||String(b.recId)===String(ruleId)||(!b.ruleId&&!b.recId&&_pinnedDs&&b.ds===_pinnedDs&&!b.taskId&&!b.shopId&&!b._vidStepVid&&!b._vidId&&!b._pupSessId&&!b._finCancelSubId))):[];
  if(isSkip&&linkedBlocks.length){st.blocks=st.blocks.filter(b=>!linkedBlocks.some(lb=>lb.id===b.id));linkedBlocks.forEach(b=>sbDeleteBlock(b.id));}
  const _syncBlockDone=(isDone)=>{if(st.blocks)st.blocks.filter(b=>dsToWkKey(b.ds)===wkKey&&(String(b.ruleId)===String(ruleId)||String(b.recId)===String(ruleId))).forEach(b=>{b._done=isDone;});};
  const _rerender=()=>{renderRecOv();renderWkCal();renderWeeklyPage();renderToday();if(document.getElementById('tbGrid'))renderDayTB();};
  const existing=st.wrOverrides.find(o=>String(o.rule_id)===String(ruleId)&&o.wk_key===wkKey);
  if(existing){
    const prev={...existing};
    Object.assign(existing,full);
    sbReqSilent('PATCH','wr_recurring_overrides',full,`?id=eq.${existing.id}`);
    pushUndo(()=>{Object.assign(existing,prev);if(isSkip){linkedBlocks.forEach(b=>{if(st.blocks)st.blocks.push(b);sbSaveBlock(b);});}sbReqSilent('PATCH','wr_recurring_overrides',prev,`?id=eq.${existing.id}`);_syncBlockDone(prev.override_type==='complete'&&prev.done===true);_rerender();},undoLabel);
    if(payload.override_type==='complete')_syncBlockDone(payload.done===true);
    save();_rerender();if(onDone)onDone(existing);
  } else {
    const tmpId='wrov-tmp-'+Date.now();
    st.wrOverrides.push({...full,id:tmpId});
    let realId=null;
    sbReqSilent('POST','wr_recurring_overrides',full,'').then(res=>{
      if(res&&res[0]){realId=String(res[0].id);const idx=st.wrOverrides.findIndex(o=>String(o.id)===tmpId);if(idx>-1){st.wrOverrides[idx]=res[0];}save();if(onDone)onDone(res[0]);}
    });
    pushUndo(()=>{
      const id=realId||tmpId;
      st.wrOverrides=st.wrOverrides.filter(o=>String(o.id)!==id);
      if(isSkip){linkedBlocks.forEach(b=>{if(st.blocks)st.blocks.push(b);sbSaveBlock(b);});}
      if(realId)sbReqSilent('DELETE','wr_recurring_overrides',null,`?id=eq.${realId}`);
      _syncBlockDone(false);_rerender();
    },undoLabel);
    if(payload.override_type==='complete')_syncBlockDone(payload.done===true);
    save();_rerender();
  }
}

// Toggle done for a wr_recurring_rule via the overrides table
function togWrRule(ruleId,isDone,wkKey){
  if(isDone){
    writeWrOverride(ruleId,wkKey,{override_type:'complete',done:true},{undoLabel:'Toggled WR task'});
  } else {
    // Un-checking: remove the complete override entirely
    const existing=st.wrOverrides.find(o=>String(o.rule_id)===String(ruleId)&&o.wk_key===wkKey&&o.override_type==='complete');
    if(!existing)return;
    const prev={...existing};
    st.wrOverrides=st.wrOverrides.filter(o=>o!==existing);
    if(st.blocks)st.blocks.filter(b=>dsToWkKey(b.ds)===wkKey&&(String(b.ruleId)===String(ruleId)||String(b.recId)===String(ruleId))).forEach(b=>{b._done=false;});
    sbReqSilent('DELETE','wr_recurring_overrides',null,`?id=eq.${existing.id}`);
    pushUndo(()=>{st.wrOverrides.push(prev);if(st.blocks)st.blocks.filter(b=>dsToWkKey(b.ds)===wkKey&&(String(b.ruleId)===String(ruleId)||String(b.recId)===String(ruleId))).forEach(b=>{b._done=true;});sbReqSilent('POST','wr_recurring_overrides',prev,'');renderRecOv();renderWkCal();renderWeeklyPage();renderToday();if(document.getElementById('tbGrid'))renderDayTB();},'Toggled WR task');
    save();renderRecOv();renderWkCal();renderWeeklyPage();renderToday();if(document.getElementById('tbGrid'))renderDayTB();
  }
}

// ── WR Rule Context Menu ─────────────────────────────────────────────────────
let _wrCtxRuleId=null,_wrCtxWkKey=null,_wrCtxRecId=null,_wrCtxMulti=null;
// Map a selection ID (today list / weekly page rows) to a WR-rule or recurring target
function _wrSelTarget(sid){
  const m=String(sid).match(/^(wrrule(?:-virt)?|rec-virt|wrec)-(.+)$/);
  if(!m)return null;
  const id=String(m[2]);
  if(m[1].startsWith('wrrule')&&st.wrRules.some(r=>String(r.id)===id))return{isRec:false,id};
  if(st.recurring.some(r=>String(r.id)===id))return{isRec:true,id};
  return null;
}
// Run a ctx action once per selected WR/recurring item (or just the clicked one)
function _wrCtxEach(fn){
  const targets=_wrCtxMulti&&_wrCtxMulti.length>1?_wrCtxMulti.slice():null;
  if(!targets){fn();return;}
  targets.forEach(t=>{
    if(t.isRec){_wrCtxRecId=t.id;_wrCtxRuleId=null;}
    else{_wrCtxRuleId=t.id;_wrCtxRecId=null;}
    fn();
  });
  _wrCtxMulti=null;
  if(typeof clearSelection==='function')clearSelection();
}

function showWrRuleCtx(e,id,wkKey){
  e.preventDefault();e.stopPropagation();
  const isRule=st.wrRules.some(r=>String(r.id)===String(id));
  if(isRule){_wrCtxRuleId=String(id);_wrCtxRecId=null;}else{_wrCtxRecId=String(id);_wrCtxRuleId=null;}
  _wrCtxWkKey=wkKey;
  // Multi-select: if the clicked item is part of a multi-selection of WR/recurring items, actions apply to all
  _wrCtxMulti=null;
  if(typeof selectedTasks!=='undefined'&&selectedTasks.size>1){
    const seen=new Set(),targets=[];
    selectedTasks.forEach(sid=>{const t=_wrSelTarget(sid);if(t&&!seen.has(t.isRec+':'+t.id)){seen.add(t.isRec+':'+t.id);targets.push(t);}});
    if(targets.length>1&&targets.some(t=>t.id===String(id)))_wrCtxMulti=targets;
  }
  // Determine cadence
  const rule=isRule?st.wrRules.find(r=>String(r.id)===String(id)):st.recurring.find(r=>String(r.id)===String(id));
  const cad=rule?.cadence||'weekly';
  const isInterval=cad!=='weekly'&&cad!=='other';
  const m=document.getElementById('wrRuleCtxMenu');
  const _ico=(path,sz=12)=>`<svg width="${sz}" height="${sz}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`;
  const _icoNext=_ico('<line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>');
  const _icoPrev=_ico('<line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>');
  const _icoEdit=_ico('<path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/>');
  const _icoSkip=_ico('<circle cx="12" cy="12" r="10"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/>');
  const _icoX=_ico('<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',10);
  let h=`<div style="display:flex;align-items:center;justify-content:space-between;padding:4px 8px 2px">`;
  h+=`<span style="font-size:10px;font-weight:600;color:var(--muted)">${_wrCtxMulti?_wrCtxMulti.length+' selected':rule?.name||'Task'}</span>`;
  h+=`<button onclick="wrCtxDeleteRule()" style="background:none;border:none;cursor:pointer;color:var(--muted);padding:2px;border-radius:4px;display:flex;align-items:center" title="Delete rule permanently">${_icoX}</button>`;
  h+=`</div>`;
  if(isInterval){
    h+=`<div class="ctx-item" onclick="wrCtxSkipThisWeek()">${_icoSkip} Skip this cycle</div>`;
    h+=`<div class="ctx-cols">`;
    h+=`<div class="ctx-col ctx-col-box">`;
    h+=`<div class="ctx-col-hdr">This time only</div>`;
    h+=`<div class="ctx-item" onclick="wrCtxMoveNextWeek()">${_icoNext} Next</div>`;
    h+=`<div class="ctx-item" onclick="wrCtxMovePrevWeek()">${_icoPrev} Prev</div>`;
    h+=`<div class="ctx-item" onclick="wrCtxEditThisWeek()">${_icoEdit} Edit</div>`;
    h+=`</div>`;
    h+=`<div class="ctx-col ctx-col-box">`;
    h+=`<div class="ctx-col-hdr">All future</div>`;
    h+=`<div class="ctx-item" onclick="wrCtxShiftSchedule(7)">${_icoNext} Next</div>`;
    h+=`<div class="ctx-item" onclick="wrCtxShiftSchedule(-7)">${_icoPrev} Prev</div>`;
    h+=`<div class="ctx-item" onclick="wrCtxEditRule()">${_icoEdit} Edit</div>`;
    h+=`</div>`;
    h+=`</div>`;
  }else{
    h+=`<div class="ctx-item" onclick="wrCtxSkipThisWeek()">${_icoSkip} Skip this week</div>`;
    h+=`<div class="ctx-divider"></div>`;
    h+=`<div class="ctx-item" onclick="wrCtxEditThisWeek()">${_icoEdit} Edit this week only</div>`;
    h+=`<div class="ctx-item" onclick="wrCtxEditRule()">${_icoEdit} Edit rule (all future)</div>`;
  }
  m.innerHTML=h;
  const x=Math.min(e.clientX,window.innerWidth-220),y=Math.min(e.clientY,window.innerHeight-260);
  m.style.left=x+'px';m.style.top=y+'px';m.style.display='block';
}
function hideWrRuleCtx(){const m=document.getElementById('wrRuleCtxMenu');if(m)m.style.display='none';}
document.addEventListener('mousedown',e=>{if(!e.target.closest('#wrRuleCtxMenu'))hideWrRuleCtx();},{capture:true,passive:true});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){hideWrRuleCtx();hideWrScopePicker();}});

// ── Scope picker (Apple Calendar style: this week only / all future) ───────────
let _wrScopeCbThis=null,_wrScopeCbAll=null,_wrScopeCbRemove=null,_wrScopeCbSkip=null;
// skipLabel/onSkip is an optional 4th slot (rendered ABOVE removeLabel/onRemove) — only shown
// when passed, so every existing 3-slot caller is unaffected.
function showWrScopePicker(e,thisLabel,allLabel,onThis,onAll,removeLabel,onRemove,titleText,skipLabel,onSkip){
  e.preventDefault();e.stopPropagation();
  _wrScopeCbThis=onThis;_wrScopeCbAll=onAll;_wrScopeCbRemove=onRemove||null;_wrScopeCbSkip=onSkip||null;
  document.getElementById('wrScopeThis').textContent=thisLabel;
  document.getElementById('wrScopeAll').textContent=allLabel;
  const removeEl=document.getElementById('wrScopeRemove');
  if(removeEl){removeEl.textContent=removeLabel||'';removeEl.style.display=onRemove?'':'none';}
  const skipEl=document.getElementById('wrScopeSkip');
  if(skipEl){skipEl.textContent=skipLabel||'';skipEl.style.display=onSkip?'':'none';}
  const titleEl=document.getElementById('wrScopeTitle');
  if(titleEl){titleEl.textContent=titleText||'';titleEl.style.display=titleText?'':'none';titleEl.title=titleText||'';}
  const m=document.getElementById('wrScopePicker');
  const x=Math.min(e.clientX,window.innerWidth-180),y=Math.min(e.clientY,window.innerHeight-120);
  m.style.left=x+'px';m.style.top=y+'px';m.style.display='block';
}
function hideWrScopePicker(){const m=document.getElementById('wrScopePicker');if(m)m.style.display='none';}
function wrScopeDoRemove(){hideWrScopePicker();if(_wrScopeCbRemove)_wrScopeCbRemove();}
function wrScopeDoThis(){hideWrScopePicker();if(_wrScopeCbThis)_wrScopeCbThis();}
function wrScopeDoAll(){hideWrScopePicker();if(_wrScopeCbAll)_wrScopeCbAll();}
function wrScopeDoSkip(){hideWrScopePicker();if(_wrScopeCbSkip)_wrScopeCbSkip();}
document.addEventListener('mousedown',e=>{if(!e.target.closest('#wrScopePicker'))hideWrScopePicker();},{capture:true,passive:true});

/// ── Skipped-this-week popup ───────────────────────────────────────────────────
// Recurring tasks (WR-recurring + plain non-WR) genuinely skipped this week.
// A skip only counts if the task ACTUALLY occurs that week — a '__skip__' on an off-cycle week
// (e.g. a quarterly task between occurrences, or leftover from a "move all future" shift) is not a
// real skip and must not appear. Weekly-reset tasks are override-driven (no natural cadence), so a
// '__skip__' on them is always a genuine skip. `off` = week offset matching wkKey (getWkKey(off)===wkKey).
function _recSkippedThisWk(wkKey,off){
  return st.recurring.filter(r=>{
    if(!r._dateOverrides||r._dateOverrides[wkKey]!=='__skip__')return false;
    if(r.is_weekly_reset===true||r.is_weekly_reset==='true')return true;
    if(off===undefined)return true;
    const saved=r._dateOverrides[wkKey];delete r._dateOverrides[wkKey];
    const occurs=getRecurringWeekTasks(off).some(v=>String(v._recId)===String(r.id));
    r._dateOverrides[wkKey]=saved;
    return occurs;
  });
}
function openWrSkipped(e){
  e.stopPropagation();
  const wkKey=getWkKey(wrRecOff);
  const skippedRules=st.wrRules.filter(r=>(st.wrOverrides||[]).some(o=>String(o.rule_id)===String(r.id)&&o.wk_key===wkKey&&o.override_type==='skip'));
  const skippedWrec=_recSkippedThisWk(wkKey,wrRecOff);
  const picker=document.getElementById('wrSkippedPicker');if(!picker)return;
  picker.innerHTML='';
  if(!skippedRules.length&&!skippedWrec.length){picker.style.display='none';return;}
  const hdr=document.createElement('div');
  hdr.style.cssText='padding:4px 10px 4px;font-size:10px;color:var(--muted);font-weight:600;letter-spacing:.05em;border-bottom:1px solid rgba(210,205,228,.25);margin-bottom:2px';
  hdr.textContent='SKIPPED THIS WEEK';picker.appendChild(hdr);
  skippedRules.forEach(r=>{
    const itm=document.createElement('div');itm.className='ctx-item';itm.textContent='↩  '+r.name;
    itm.addEventListener('click',()=>{hideWrSkipped();unSkipWrRule(r.id,wkKey);});picker.appendChild(itm);
  });
  skippedWrec.forEach(r=>{
    const itm=document.createElement('div');itm.className='ctx-item';itm.textContent='↩  '+r.name;
    itm.addEventListener('click',()=>{hideWrSkipped();unSkipWRec(r.id,wkKey);});picker.appendChild(itm);
  });
  const rect=e.currentTarget.getBoundingClientRect();
  picker.style.left=Math.min(rect.left,window.innerWidth-200)+'px';
  picker.style.top='-9999px';picker.style.display='block';
  requestAnimationFrame(()=>{picker.style.top=Math.max(rect.top-picker.offsetHeight-6,8)+'px';});
}
function hideWrSkipped(){const m=document.getElementById('wrSkippedPicker');if(m)m.style.display='none';}
document.addEventListener('mousedown',e=>{if(!e.target.closest('#wrSkippedPicker,#wrSkippedBtn'))hideWrSkipped();},{capture:true,passive:true});
document.addEventListener('keydown',e=>{if(e.key==='Escape')hideWrSkipped();});

function unSkipWrRule(ruleId,wkKey){
  const existing=st.wrOverrides.find(o=>String(o.rule_id)===String(ruleId)&&o.wk_key===wkKey&&o.override_type==='skip');
  if(!existing)return;
  const prev={...existing};
  // Also clear any date override so the rule returns to WR container only, not other views
  const r=st.wrRules.find(x=>String(x.id)===String(ruleId));
  const prevDateOv=r&&r._dateOverrides?{...r._dateOverrides}:null;
  if(r&&r._dateOverrides&&r._dateOverrides[wkKey]){delete r._dateOverrides[wkKey];sbReqSilent('PATCH','wr_recurring_rules',{date_overrides:r._dateOverrides},`?id=eq.${ruleId}`);}
  st.wrOverrides=st.wrOverrides.filter(o=>!(String(o.rule_id)===String(ruleId)&&o.wk_key===wkKey&&o.override_type==='skip'));
  sbReqSilent('DELETE','wr_recurring_overrides',null,`?id=eq.${existing.id}`);
  pushUndo(()=>{
    st.wrOverrides.push(prev);
    sbReqSilent('POST','wr_recurring_overrides',prev,'');
    if(r&&prevDateOv){r._dateOverrides=prevDateOv;sbReqSilent('PATCH','wr_recurring_rules',{date_overrides:r._dateOverrides},`?id=eq.${ruleId}`);}
    renderRecOv();renderWkCal();renderWeeklyPage();renderToday();if(document.getElementById('tbGrid'))renderDayTB();
  },'Restored WR task');
  renderRecOv();renderWkCal();renderWeeklyPage();renderToday();if(document.getElementById('tbGrid'))renderDayTB();
}
function unSkipWRec(rid,wkKey){
  const r=st.recurring.find(x=>String(x.id)===String(rid));if(!r||!r._dateOverrides)return;
  const prev=r._dateOverrides[wkKey];
  delete r._dateOverrides[wkKey];
  save();sbReq('PATCH','wr_recurring_rules',{date_overrides:r._dateOverrides},recQs(rid));
  pushUndo(()=>{if(!r._dateOverrides)r._dateOverrides={};r._dateOverrides[wkKey]=prev;save();renderRecOv();renderWkCal();renderWeeklyPage();renderToday();},'Restored WR task');
  renderRecOv();renderWkCal();renderWeeklyPage();renderToday();
}

// Helper: check if a wr_recurring_rules item is done for a given wkKey
function isDoneWRRule(ruleId,wkKey){
  return st.wrOverrides.some(o=>String(o.rule_id)===String(ruleId)&&o.wk_key===wkKey&&o.override_type==='complete'&&o.done===true);
}
// Remove a wr_recurring_rules item from a view by clearing its _dateOverrides
function unscheduleWrRule(rid,wkKey){
  const r=st.wrRules.find(x=>String(x.id)===String(rid));if(!r||!r._dateOverrides)return;
  const prev=r._dateOverrides[wkKey];
  const _unschDs=prev&&prev!=='__skip__'?prev:null;
  delete r._dateOverrides[wkKey];
  const linkedBlocks=st.blocks?st.blocks.filter(b=>String(b.ruleId)===String(rid)||String(b.recId)===String(rid)||(!b.ruleId&&!b.recId&&_unschDs&&b.ds===_unschDs&&!b.taskId&&!b.shopId&&!b._vidStepVid&&!b._vidId&&!b._pupSessId&&!b._finCancelSubId)):[];
  if(st.blocks)st.blocks=st.blocks.filter(b=>!linkedBlocks.some(lb=>lb.id===b.id));
  save();renderAll();
  linkedBlocks.forEach(b=>sbDeleteBlock(b.id));
  sbReq('PATCH','wr_recurring_rules',{date_overrides:r._dateOverrides},recQs(rid));
  pushUndo(()=>{if(!r._dateOverrides)r._dateOverrides={};r._dateOverrides[wkKey]=prev;linkedBlocks.forEach(b=>{if(st.blocks)st.blocks.push(b);sbSaveBlock(b);});save();renderAll();sbReq('PATCH','wr_recurring_rules',{date_overrides:r._dateOverrides},recQs(rid));},'Removed WR task from calendar');
}
// X button on WR chips/rows outside the WR overlay: skip this week (+ clear date override) or delete rule
// Works for both old WR tasks (st.recurring) and new WR rules (st.wrRules)
function showWrXPicker(e,rid,wkKey){
  const isRule=st.wrRules.some(r=>String(r.id)===String(rid));
  showWrScopePicker(e,'⊞  Remove from views','⊘  Skip this week',
    ()=>{
      if(isRule){unscheduleWrRule(rid,wkKey);}
      else{unscheduleWRec(rid,wkKey);}
    },
    ()=>{
      if(isRule){unscheduleWrRule(rid,wkKey);writeWrOverride(rid,wkKey,{override_type:'skip'},{undoLabel:'Skipped WR task this week'});}
      else{unscheduleWRec(rid,wkKey);}
    }
  );
}

function wrCtxSkipThisWeek(){hideWrRuleCtx();_wrCtxEach(_wrCtxSkipThisWeekOne);}
function _wrCtxSkipThisWeekOne(){
  if(!_wrCtxWkKey)return;
  if(_wrCtxRecId){
    const r=st.recurring.find(x=>String(x.id)===_wrCtxRecId);if(!r)return;
    if(r.is_weekly_reset===true||r.is_weekly_reset==='true')skipWRec(_wrCtxRecId,_wrCtxWkKey);
    else skipRecVirtThisWk(_wrCtxRecId,_wrCtxWkKey);
    return;
  }
  if(!_wrCtxRuleId)return;
  writeWrOverride(_wrCtxRuleId,_wrCtxWkKey,{override_type:'skip'},{undoLabel:'Skipped WR task this week'});
}
function _wkKeyToOff(wkKey){
  const mon=new Date(wkKey+'T12:00'),now=new Date(),dow=(now.getDay()+6)%7;
  const curMon=new Date(now);curMon.setDate(now.getDate()-dow);curMon.setHours(0,0,0,0);
  return Math.round((mon-curMon)/(7*864e5));
}
// Clamp a pinned override date into targetWkKey's Mon–Sun; if landing in current week, never before today (prevents phantom overdue)
function _wrClampToWeek(ds,targetWkKey){
  const sun=new Date(targetWkKey+'T12:00');sun.setDate(sun.getDate()+6);const sunDs=d2s(sun);
  while(ds<targetWkKey){const d=new Date(ds+'T12:00');d.setDate(d.getDate()+7);ds=d2s(d);}
  while(ds>sunDs){const d=new Date(ds+'T12:00');d.setDate(d.getDate()-7);ds=d2s(d);}
  if(targetWkKey===getWkKey(0)&&ds<tod())ds=tod();
  return ds;
}
function _wrShiftAnchor(delta){hideWrRuleCtx();_wrCtxEach(()=>_wrShiftAnchorOne(delta));}
function _wrShiftAnchorOne(delta){
  if(_wrCtxRecId){
    const r=st.recurring.find(x=>String(x.id)===_wrCtxRecId);if(!r||!_wrCtxWkKey)return;
    if(!r._dateOverrides)r._dateOverrides={};
    const srcMon=new Date(_wrCtxWkKey+'T12:00');
    srcMon.setDate(srcMon.getDate()+(delta>0?7:-7));
    const targetWkKey=d2s(srcMon);
    // Conflict guard: check if already in target week (naturally or moved-in)
    const tgtOv=r._dateOverrides[targetWkKey];
    if(tgtOv&&tgtOv!=='__skip__'){showToast('Already scheduled that week','#6b7280',2000);return;}
    const tgtOff=_wkKeyToOff(targetWkKey);
    const natDue=getRecurringWeekTasks(tgtOff).some(t=>String(t._recId)===_wrCtxRecId);
    if(natDue){showToast('Already scheduled that week','#6b7280',2000);return;}
    const prevCurrent=r._dateOverrides[_wrCtxWkKey];
    const prevTarget=r._dateOverrides[targetWkKey];
    const _natDow=dayNameToIdx(r.appears_on_date);
    const _natDate=_natDow>=0?getDateForDow(_natDow,wkOff):null;
    const base=prevCurrent&&prevCurrent!=='__skip__'?new Date(prevCurrent+'T12:00'):_natDate?new Date(d2s(_natDate)+'T12:00'):new Date(_wrCtxWkKey+'T12:00');
    base.setDate(base.getDate()+delta);
    const next=_wrClampToWeek(d2s(base),targetWkKey);
    r._dateOverrides[_wrCtxWkKey]='__skip__';
    r._dateOverrides[targetWkKey]=next;
    save();renderAll();renderWkCal();renderToday();
    sbReq('PATCH','wr_recurring_rules',{date_overrides:r._dateOverrides},recQs(_wrCtxRecId));
    pushUndo(()=>{
      if(prevCurrent!==undefined)r._dateOverrides[_wrCtxWkKey]=prevCurrent;else delete r._dateOverrides[_wrCtxWkKey];
      if(prevTarget!==undefined)r._dateOverrides[targetWkKey]=prevTarget;else delete r._dateOverrides[targetWkKey];
      save();renderAll();renderWkCal();renderToday();
      sbReq('PATCH','wr_recurring_rules',{date_overrides:r._dateOverrides},recQs(_wrCtxRecId));
    },'Moved recurring task');
    return;
  }
  if(!_wrCtxRuleId)return;
  const rule=st.wrRules.find(r=>String(r.id)===_wrCtxRuleId);if(!rule)return;
  if(!rule._dateOverrides)rule._dateOverrides={};
  const srcWkKey=_wrCtxWkKey||getWkKey(wkOff);
  const srcMon=new Date(srcWkKey+'T12:00');
  srcMon.setDate(srcMon.getDate()+(delta>0?7:-7));
  const targetWkKey=d2s(srcMon);
  // Conflict guard: check if naturally due in target week or has non-skip override
  const tgtOff=_wkKeyToOff(targetWkKey);
  const naturallyDue=isWRRuleDueThisWeek(rule,tgtOff);
  const tgtOv=rule._dateOverrides[targetWkKey];
  const movedInOv=st.wrOverrides.some(o=>o.override_type==='move'&&o.moved_to_wk_key===targetWkKey&&String(o.rule_id)===String(_wrCtxRuleId));
  if((naturallyDue||movedInOv)&&(!tgtOv||tgtOv==='__skip__')){/* naturally due and not skipped — conflict */showToast('Already scheduled that week','#6b7280',2000);return;}
  if(tgtOv&&tgtOv!=='__skip__'){showToast('Already scheduled that week','#6b7280',2000);return;}
  const prevSrc=rule._dateOverrides[srcWkKey];
  const prevTgt=rule._dateOverrides[targetWkKey];
  // Only carry a day pin if the source instance had one — otherwise stay unassigned in target WR container (move override shows it)
  const curDs=prevSrc&&prevSrc!=='__skip__'?prevSrc:null;
  // 1. Update _dateOverrides: remove from current week, pin to target week only if previously pinned
  delete rule._dateOverrides[srcWkKey];
  if(curDs){const base=new Date(curDs+'T12:00');base.setDate(base.getDate()+delta);rule._dateOverrides[targetWkKey]=_wrClampToWeek(d2s(base),targetWkKey);}
  else delete rule._dateOverrides[targetWkKey];
  sbReq('PATCH','wr_recurring_rules',{date_overrides:rule._dateOverrides},`?id=eq.${_wrCtxRuleId}`);
  // 2. Create move override in wrOverrides so renderRecOv hides it from current week
  const _moveFull={rule_id:_wrCtxRuleId,wk_key:srcWkKey,override_type:'move',moved_to_wk_key:targetWkKey,done:null,custom_name:null,custom_notes:null};
  const _existingOv=st.wrOverrides.find(o=>String(o.rule_id)===String(_wrCtxRuleId)&&o.wk_key===srcWkKey);
  const _prevOv=_existingOv?{..._existingOv}:null;
  let _ovRealId=null;
  if(_existingOv){
    Object.assign(_existingOv,_moveFull);
    sbReqSilent('PATCH','wr_recurring_overrides',_moveFull,`?id=eq.${_existingOv.id}`);
  }else{
    const _tmpId='wrov-tmp-'+Date.now();
    st.wrOverrides.push({..._moveFull,id:_tmpId});
    sbReqSilent('POST','wr_recurring_overrides',_moveFull,'').then(res=>{if(res&&res[0]){_ovRealId=String(res[0].id);const idx=st.wrOverrides.findIndex(o=>String(o.id)===_tmpId);if(idx>-1)st.wrOverrides[idx]=res[0];}});
  }
  const _rerender=()=>{renderRecOv();renderWkCal();renderWeeklyPage();renderToday();if(document.getElementById('tbGrid'))renderDayTB();};
  save();_rerender();
  pushUndo(()=>{
    // Restore _dateOverrides
    if(prevSrc!==undefined)rule._dateOverrides[srcWkKey]=prevSrc;else delete rule._dateOverrides[srcWkKey];
    if(prevTgt!==undefined)rule._dateOverrides[targetWkKey]=prevTgt;else delete rule._dateOverrides[targetWkKey];
    sbReq('PATCH','wr_recurring_rules',{date_overrides:rule._dateOverrides},`?id=eq.${_wrCtxRuleId}`);
    // Restore wrOverride
    if(_prevOv){const ov=st.wrOverrides.find(o=>String(o.rule_id)===String(_wrCtxRuleId)&&o.wk_key===srcWkKey);if(ov)Object.assign(ov,_prevOv);sbReqSilent('PATCH','wr_recurring_overrides',_prevOv,`?id=eq.${ov?ov.id:_prevOv.id}`);}
    else{const id=_ovRealId||st.wrOverrides.find(o=>String(o.rule_id)===String(_wrCtxRuleId)&&o.wk_key===srcWkKey)?.id;st.wrOverrides=st.wrOverrides.filter(o=>String(o.rule_id)!==String(_wrCtxRuleId)||o.wk_key!==srcWkKey);if(id)sbReqSilent('DELETE','wr_recurring_overrides',null,`?id=eq.${id}`);}
    save();_rerender();
  },'Moved WR task to '+(delta>0?'next':'prev')+' week');
}
function wrCtxMovePrevWeek(){_wrShiftAnchor(-7);}
function wrCtxMoveNextWeek(){_wrShiftAnchor(7);}
// "All future" schedule shifts move the anchor, but UNDONE occurrences pinned in PAST weeks under the
// OLD schedule linger and render as overdue ("I moved it to this week but last week still shows overdue").
// Mark undone non-skip past-week pins as '__skip__' (done ones stay as history). NOT a plain delete:
// a deleted pin gets resurrected by a stale tab/device's prevPins merge on sync, but a DB '__skip__'
// wins over any stale local pin (core.js sync merge), so the removal sticks everywhere.
// Returns removed {wk,val} for undo (undo restores the original value).
function _wrClearPastOrphanPins(rule,isWrRule,lookback=6,skipWk=null){
  // "All future"/"this time only" must never rewrite past weeks — no freezing, no phantom-cleanup,
  // for any cadence. Past stays exactly as it was before the shift, always. Callers keep passing
  // (rule,isWrRule,lookback,skipWk) and treating the return as an undo list; always empty now.
  return [];
}
// Snapshot a WR rule's pre-shift starting_date before an "all future" anchor change, keyed to the
// week it stops applying. isWRRuleDueThisWeek (core.js) consults this so past weeks keep computing
// due-ness against the schedule that was actually in effect then — a shift only ever affects the
// current week onward. Returns true if a new segment was added (undo pops it back off).
function _wrSnapshotSchedule(rule){
  if(!rule._dateOverrides)rule._dateOverrides={};
  const wk=getWkKey(0);
  if(!rule._dateOverrides.__priorScheds__)rule._dateOverrides.__priorScheds__=[];
  if(rule._dateOverrides.__priorScheds__.some(s=>s.before===wk))return false;
  rule._dateOverrides.__priorScheds__.push({starting_date:rule.starting_date,before:wk});
  return true;
}
// "All future" move for a non-WR recurring rule: shift the recurrence anchor so the occurrence
// lands on `ds` (from srcWkKey's occurrence) and every future one follows. Monthly → new
// day-of-month; other cadences → new weekday. Clears the source pin, past orphans, and stale
// future pins. Handles save/render/PATCH/undo. `extraRender` runs after each re-render.
function _recMoveAllFuture(r,srcWkKey,ds,extraRender,keepDay){
  const DAYS_AF=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
  const prevStart=r.starting_date;const prevAppears=r.appears_on_date;
  if(!r._dateOverrides)r._dateOverrides={};
  const _prevSrcPin=r._dateOverrides[srcWkKey];
  const tgtWkKey=dsToWkKey(ds);
  // Anchor directly to the dropped date rather than shifting the old anchor by a srcWkKey→tgtWkKey
  // delta: the old delta math silently broke whenever the dragged instance was showing via a pin/carry
  // override instead of its natural due date (e.g. a previously-moved or carried-forward occurrence) —
  // srcWkKey then didn't reflect the recurrence's true cycle phase, so the shifted anchor landed on
  // some arbitrary week, sometimes many cycles away, instead of this/next week. Anchoring straight to
  // `ds` sidesteps that entirely and is equivalent to the old math whenever srcWkKey WAS the natural week.
  // keepDay=true ("all future, same day of week"): re-anchor the cadence to resume from `ds` without
  // changing WHICH day it falls on (e.g. HEB stays Sunday) — only the schedule's phase moves forward.
  const newStart=ds;
  const newAppears=keepDay?r.appears_on_date:((r.cadence==='monthly')?String(new Date(ds+'T00:00:00').getDate()):DAYS_AF[new Date(ds+'T00:00:00').getDay()]);
  if(_prevSrcPin!==undefined)delete r._dateOverrides[srcWkKey];
  const _futPins=_recClearFuturePins(r);
  r.starting_date=newStart;r.appears_on_date=newAppears;
  // Orphan clearing MUST run against the already-shifted schedule — the shift can surface phantom
  // past occurrences (new parity) that never existed before; never freeze the move target's week.
  const _orphans=_wrClearPastOrphanPins(r,false,6,tgtWkKey);
  // Same phantom in the CURRENT week: shifted schedule lands an undone occurrence on an already-past day
  const _curWk=getWkKey(0);
  if(_curWk!==tgtWkKey&&_curWk!==srcWkKey&&r._dateOverrides[_curWk]!=='__skip__'){
    const _curOcc=getRecurringWeekTasks(0).find(t=>String(t._recId)===String(r.id));
    if(_curOcc&&!_curOcc.done&&_curOcc.due_date<tod()){_orphans.push({wk:_curWk,val:r._dateOverrides[_curWk]});r._dateOverrides[_curWk]='__skip__';}
  }
  const rerender=()=>{save();renderAll();if(document.getElementById('tbGrid'))renderDayTB();if(extraRender)extraRender();};
  rerender();
  sbReq('PATCH','wr_recurring_rules',{starting_date:newStart,appears_on_date:newAppears,date_overrides:r._dateOverrides},recQs(r.id));
  pushUndo(()=>{r.starting_date=prevStart;r.appears_on_date=prevAppears;if(_prevSrcPin!==undefined)r._dateOverrides[srcWkKey]=_prevSrcPin;_orphans.forEach(o=>{if(o.val===undefined)delete r._dateOverrides[o.wk];else r._dateOverrides[o.wk]=o.val;});_futPins.forEach(o=>{r._dateOverrides[o.wk]=o.val;});rerender();sbReq('PATCH','wr_recurring_rules',{starting_date:prevStart,appears_on_date:prevAppears,date_overrides:r._dateOverrides},recQs(r.id));},'Moved recurring task all future');
}
// WR-rule equivalent of checking "is this rule's current-week occurrence still overdue and
// undone" — used by _wrCtxShiftScheduleOne's convergence loop (below) since WR rules (st.wrRules)
// don't go through getRecurringWeekTasks (that's st.recurring-only). Returns the overdue due-date
// string if so, else null. A pin at _dateOverrides[wk] gives the date directly; otherwise it's
// derived from appears_on_date the same way getRecurringWeekTasks does for non-WR interval
// cadences (WR rules share the same cadence/appears_on_date vocabulary).
function _wrRuleCurWkOverdueDs(rule){
  const wk=getWkKey(0);
  if(rule._dateOverrides&&rule._dateOverrides[wk]==='__skip__')return null;
  if(!isWRRuleDueThisWeek(rule,0))return null;
  if(isDoneWRRule(rule.id,wk))return null;
  const pin=rule._dateOverrides&&rule._dateOverrides[wk];
  let ds;
  if(pin&&pin!=='__skip__')ds=pin;
  else{
    const dow=dayNameToIdx(rule.appears_on_date);if(dow<0)return null;
    const d=getDateForDow(dow,0);if(!d)return null;
    ds=d2s(d);
  }
  return ds<tod()?ds:null;
}
function wrCtxShiftSchedule(delta){hideWrRuleCtx();_wrCtxEach(()=>_wrCtxShiftScheduleOne(delta));}
function _wrCtxShiftScheduleOne(delta){
  const rid=_wrCtxRecId||_wrCtxRuleId;if(!rid)return;
  const isRec=!!_wrCtxRecId;
  const rule=isRec?st.recurring.find(r=>String(r.id)===rid):st.wrRules.find(r=>String(r.id)===rid);
  if(!rule)return;
  // "All future → Next/Prev": shift the recurrence anchor by `delta` days so the next occurrence AND
  // every future one move a week. Correct for all interval cadences (biweekly=parity flip,
  // monthly=day-of-month, quarterly=anchor week). Falls back to the source week if no starting_date.
  const wkKey=_wrCtxWkKey||getWkKey(wkOff);
  const prevStart=rule.starting_date;
  const _addedSnap=!isRec?_wrSnapshotSchedule(rule):false;
  const base=rule.starting_date?new Date(rule.starting_date+'T12:00'):new Date(wkKey+'T12:00');
  base.setDate(base.getDate()+delta);
  rule.starting_date=d2s(base);
  // A single `delta` (±7 days = one week) nudge only flips the schedule's PARITY by one interval
  // step — for an occurrence that's been overdue a while, moving it forward exactly one step can
  // still land in the past (e.g. biweekly: today is Sunday, last occurrence was Friday 9 days ago
  // — one "Next" nudge moves it to THIS past Friday, 2 days ago, still overdue). It LOOKED handled
  // (no error, toast says "moved") but the task silently stayed overdue, just on a new date — the
  // exact "I moved it... but it's still showing overdue" bug report (2026-09-30, reported again
  // 2026-10-12 for a WR-rule biweekly task — same root cause, both `isRec` and the WR-rule branch
  // need it). Keep nudging in the same direction (bounded) until the current week's occurrence is
  // actually done or in the future. Only for a forward ("Next") shift — a backward ("Prev") shift
  // making something MORE overdue isn't a convergence problem to loop-fix.
  if(delta>0){
    let _guard=0;
    while(_guard<60){
      let _stillOv;
      if(isRec){
        const _curOcc=getRecurringWeekTasks(0).find(t=>String(t._recId)===String(rid));
        _stillOv=!!(_curOcc&&!_curOcc.done&&_curOcc.due_date<tod());
      }else{
        _stillOv=!!_wrRuleCurWkOverdueDs(rule);
      }
      if(!_stillOv)break;
      base.setDate(base.getDate()+delta);rule.starting_date=d2s(base);
      _guard++;
    }
  }
  // WR rules have a SEPARATE "past miss" tracking layer (_wrWeekMisses(), the WR card's own red
  // overdue row) that a schedule shift alone never satisfies — re-anchoring the schedule only
  // changes FUTURE due-ness, it doesn't mark whatever past due-week prompted this action as
  // resolved. Reported 2026-10-12: a biweekly WR rule ("Bathroom") right-clicked from its overdue
  // row, shifted "All future → Next" (even repeatedly, well past convergence above), kept showing
  // as a miss from the ORIGINAL due week regardless, because nothing ever told _wrWeekMisses() that
  // week had been handled. If `wkKey` (the week this was invoked from) was itself a genuine past
  // due-and-undone week, record it as moved — same override shape wrMoveToThisWeek/writeWrOverride
  // use elsewhere, so _wrWeekMisses()'s own "moved" check picks it up. (Separate pushUndo entry
  // from the schedule-shift undo below — writeWrOverride manages its own — so this is a 2-step
  // undo for one click; acceptable given how rarely this path fires, and far simpler/safer than
  // threading a second revert into the shift's own closure.)
  if(!isRec){
    const _wkKeyOff=Math.round((new Date(wkKey+'T12:00')-new Date(getWkKey(0)+'T12:00'))/(7*86400000));
    if(_wkKeyOff<0&&isWRRuleDueThisWeek(rule,_wkKeyOff)&&!isDoneWRRule(rid,wkKey)){
      const _alreadyHandled=(st.wrOverrides||[]).some(o=>String(o.rule_id)===String(rid)&&o.wk_key===wkKey&&(o.override_type==='skip'||o.override_type==='move'));
      if(!_alreadyHandled)writeWrOverride(rid,wkKey,{override_type:'move',moved_to_wk_key:getWkKey(0)},{undoLabel:'Resolved missed week'});
    }
  }
  // Clear anything pinning this rule to the CURRENT week, or the shifted schedule won't actually move it
  // off this week: its own per-week pin/skip, plus any stale move-override into/at this week.
  if(!rule._dateOverrides)rule._dateOverrides={};
  const _prevDov=rule._dateOverrides[wkKey];
  if(_prevDov!==undefined)delete rule._dateOverrides[wkKey];
  // Drop undone past-week occurrences from the old schedule so they don't linger as overdue —
  // but NEVER freeze the week the clicked occurrence deliberately moves INTO (shifting into a
  // past week must still show there as overdue).
  const _tgtMon=new Date(wkKey+'T12:00');_tgtMon.setDate(_tgtMon.getDate()+delta);
  const _orphans=_wrClearPastOrphanPins(rule,!isRec,6,d2s(_tgtMon));
  let _removedOvs=[];
  if(!isRec){
    _removedOvs=(st.wrOverrides||[]).filter(o=>String(o.rule_id)===String(rid)&&o.override_type==='move'&&(o.wk_key===wkKey||o.moved_to_wk_key===wkKey)).map(o=>({...o}));
    if(_removedOvs.length){
      st.wrOverrides=st.wrOverrides.filter(o=>!(String(o.rule_id)===String(rid)&&o.override_type==='move'&&(o.wk_key===wkKey||o.moved_to_wk_key===wkKey)));
      _removedOvs.forEach(o=>{if(o.id&&!String(o.id).startsWith('wrov-tmp-'))sbReqSilent('DELETE','wr_recurring_overrides',null,`?id=eq.${o.id}`);});
    }
  }
  sbReq('PATCH','wr_recurring_rules',{starting_date:rule.starting_date,date_overrides:rule._dateOverrides},isRec?recQs(rid):`?id=eq.${rid}`);
  const _rerender=()=>{renderRecOv();renderWkCal();renderWeeklyPage();renderToday();if(document.getElementById('tbGrid'))renderDayTB();};
  save();_rerender();
  if(typeof showToast==='function')showToast('Schedule moved '+(delta>0?'1 week later':'1 week earlier'),'#10b981',1600);
  pushUndo(()=>{
    rule.starting_date=prevStart;
    if(_addedSnap)rule._dateOverrides.__priorScheds__.pop();
    if(_prevDov!==undefined)rule._dateOverrides[wkKey]=_prevDov;
    _orphans.forEach(o=>{if(o.val===undefined)delete rule._dateOverrides[o.wk];else rule._dateOverrides[o.wk]=o.val;});
    _removedOvs.forEach(o=>{st.wrOverrides.push(o);sbReqSilent('POST','wr_recurring_overrides',{rule_id:o.rule_id,wk_key:o.wk_key,override_type:o.override_type,moved_to_wk_key:o.moved_to_wk_key||null,done:o.done||null,custom_name:o.custom_name||null,custom_notes:o.custom_notes||null},'');});
    sbReq('PATCH','wr_recurring_rules',{starting_date:prevStart,date_overrides:rule._dateOverrides},isRec?recQs(rid):`?id=eq.${rid}`);
    save();_rerender();
  },'Shifted schedule');
}
// nth-weekday-of-month index (1-4, or -1 for "last") for a given date — used when "all future,
// set day of week" needs to re-derive a monthly WR rule's monthly_nth/monthly_weekday from today.
function _nthWeekdayOfMonth(d){
  const day=d.getDate();
  const nextOcc=new Date(d);nextOcc.setDate(day+7);
  if(nextOcc.getMonth()!==d.getMonth())return -1;
  return Math.min(Math.ceil(day/7),4);
}
// Move an overdue/carried WR rule (day-pinned in a prior week) into the CURRENT week as UNASSIGNED.
// scope: allFuture=false → just this occurrence; allFuture=true → also re-anchor the recurrence to
// now. setDow (only meaningful with allFuture=true) → ALSO change which day it falls on to match
// today (day_of_week for weekly/biweekly, monthly_date/monthly_nth+weekday for monthly); omitted
// or false keeps the rule's original day — quarterly/biannual/annual have no day concept, so
// setDow is a no-op for those either way.
function wrMoveToThisWeek(ruleId,srcWkKey,allFuture,setDow){
  const rule=st.wrRules.find(r=>String(r.id)===String(ruleId));if(!rule)return;
  const curWkKey=getWkKey(0);
  if(!rule._dateOverrides)rule._dateOverrides={};
  const prevStart=rule.starting_date;
  const prevSrcPin=rule._dateOverrides[srcWkKey];
  const prevDow=rule.day_of_week,prevMNth=rule.monthly_nth,prevMWd=rule.monthly_weekday,prevMDate=rule.monthly_date;
  // Overrides to remove (recreate on undo): everything tied to the source week + any skip on the current week
  const _delKey=o=>String(o.rule_id)===String(ruleId)&&(o.wk_key===srcWkKey||(o.wk_key===curWkKey&&o.override_type==='skip'));
  const _deleted=(st.wrOverrides||[]).filter(_delKey).map(o=>({...o}));
  // 1. Drop the past-week day pin so it leaves the overdue/today list
  if(prevSrcPin!==undefined)delete rule._dateOverrides[srcWkKey];
  // 2. Delete stale source-week / current-week-skip overrides
  _deleted.forEach(o=>{if(o.id&&!String(o.id).startsWith('wrov-tmp-'))sbReqSilent('DELETE','wr_recurring_overrides',null,`?id=eq.${o.id}`);});
  if(_deleted.length)st.wrOverrides=(st.wrOverrides||[]).filter(o=>!_delKey(o));
  // 3. All future → re-anchor the recurrence to now (cadence recomputes from today)
  const _addedSnap=allFuture?_wrSnapshotSchedule(rule):false;
  if(allFuture){
    rule.starting_date=tod();
    if(setDow){
      const now=new Date(tod()+'T12:00');
      if(rule.cadence==='weekly'||rule.cadence==='biweekly'){
        rule.day_of_week=now.getDay();
      } else if(rule.cadence==='monthly'){
        if(rule.monthly_rule_type==='date_of_month')rule.monthly_date=now.getDate();
        else if(rule.monthly_rule_type==='nth_weekday'){rule.monthly_weekday=now.getDay();rule.monthly_nth=_nthWeekdayOfMonth(now);}
      }
    }
  }
  // 4. Ensure it shows in the current week UNASSIGNED — add a move-in override only if it isn't already present
  const naturallyDue=isWRRuleDueThisWeek(rule,0);
  const hasCur=(st.wrOverrides||[]).some(o=>String(o.rule_id)===String(ruleId)&&((o.wk_key===curWkKey&&o.override_type!=='skip')||(o.override_type==='move'&&o.moved_to_wk_key===curWkKey)));
  let _addedHolder=null;
  if(!naturallyDue&&!hasCur){
    const _moveFull={rule_id:ruleId,wk_key:srcWkKey,override_type:'move',moved_to_wk_key:curWkKey,done:null,custom_name:null,custom_notes:null};
    _addedHolder={..._moveFull,id:'wrov-tmp-'+Date.now()};
    st.wrOverrides.push(_addedHolder);
    sbReqSilent('POST','wr_recurring_overrides',_moveFull,'').then(res=>{if(res&&res[0])Object.assign(_addedHolder,res[0]);});
  }
  sbReq('PATCH','wr_recurring_rules',{starting_date:rule.starting_date,day_of_week:rule.day_of_week,monthly_nth:rule.monthly_nth,monthly_weekday:rule.monthly_weekday,monthly_date:rule.monthly_date,date_overrides:rule._dateOverrides},`?id=eq.${ruleId}`);
  const _rerender=()=>{save();renderRecOv();renderWkCal();renderWeeklyPage();renderToday();if(document.getElementById('tbGrid'))renderDayTB();};
  _rerender();
  if(typeof showToast==='function')showToast('Moved to this week'+(allFuture?' · all future':''),'#10b981',1600);
  pushUndo(()=>{
    rule.starting_date=prevStart;
    rule.day_of_week=prevDow;rule.monthly_nth=prevMNth;rule.monthly_weekday=prevMWd;rule.monthly_date=prevMDate;
    if(_addedSnap)rule._dateOverrides.__priorScheds__.pop();
    if(prevSrcPin!==undefined)rule._dateOverrides[srcWkKey]=prevSrcPin;else delete rule._dateOverrides[srcWkKey];
    if(_addedHolder){if(_addedHolder.id&&!String(_addedHolder.id).startsWith('wrov-tmp-'))sbReqSilent('DELETE','wr_recurring_overrides',null,`?id=eq.${_addedHolder.id}`);st.wrOverrides=st.wrOverrides.filter(o=>o!==_addedHolder);}
    _deleted.forEach(o=>{const _h={rule_id:o.rule_id,wk_key:o.wk_key,override_type:o.override_type,moved_to_wk_key:o.moved_to_wk_key||null,done:o.done||null,custom_name:o.custom_name||null,custom_notes:o.custom_notes||null,id:'wrov-tmp-'+Date.now()+'-'+o.wk_key};st.wrOverrides.push(_h);sbReqSilent('POST','wr_recurring_overrides',{rule_id:_h.rule_id,wk_key:_h.wk_key,override_type:_h.override_type,moved_to_wk_key:_h.moved_to_wk_key,done:_h.done,custom_name:_h.custom_name,custom_notes:_h.custom_notes},'').then(res=>{if(res&&res[0])Object.assign(_h,res[0]);});});
    sbReq('PATCH','wr_recurring_rules',{starting_date:prevStart,day_of_week:prevDow,monthly_nth:prevMNth,monthly_weekday:prevMWd,monthly_date:prevMDate,date_overrides:rule._dateOverrides},`?id=eq.${ruleId}`);
    save();renderRecOv();renderWkCal();renderWeeklyPage();renderToday();if(document.getElementById('tbGrid'))renderDayTB();
  },'Moved WR task to this week');
}
function wrCtxEditThisWeek(){
  hideWrRuleCtx();
  if(_wrCtxRecId){openRecEditModal(_wrCtxRecId,_wrCtxWkKey,'this');return;}
  if(!_wrCtxRuleId||!_wrCtxWkKey)return;
  openWrEditModal(_wrCtxRuleId,_wrCtxWkKey,'this');
}
function wrCtxEditRule(){
  hideWrRuleCtx();
  if(_wrCtxRecId){openRecEditModal(_wrCtxRecId);return;}
  if(!_wrCtxRuleId)return;
  openWrEditModal(_wrCtxRuleId,_wrCtxWkKey,'all');
}
function wrCtxDeleteRule(ruleId){
  hideWrRuleCtx();
  if(ruleId){_wrCtxDeleteRuleOne(ruleId);return;}
  if(_wrCtxMulti&&_wrCtxMulti.length>1){const targets=_wrCtxMulti.slice();_wrCtxMulti=null;_wrBulkDelete(targets);return;}
  _wrCtxEach(_wrCtxDeleteRuleOne);
}
// Bulk-delete WR rules and/or non-WR recurring tasks together with a single combined undo entry
// (mirrors delWrRule/delRec exactly, just batched so Cmd+Z undoes the whole selection at once —
// same "single undo" pattern as _vidOvBulkDelete).
function _wrBulkDelete(targets){
  if(!targets||!targets.length)return;
  const snap=targets.map(t=>{
    if(t.isRec){
      const r=st.recurring.find(x=>String(x.id)===t.id);
      return r?{isRec:true,id:t.id,copy:{...r}}:null;
    }
    const r=st.wrRules.find(x=>String(x.id)===t.id);
    return r?{isRec:false,id:t.id,copy:{...r}}:null;
  }).filter(Boolean);
  if(!snap.length)return;
  snap.forEach(s=>{
    const sid=s.id;
    if(s.isRec){
      if(s.copy.name&&/prep pup/i.test(s.copy.name))localStorage.setItem('_pupPrepSeedDismissed','1');
      deletedRecIds.add(sid);
      st.recurring=st.recurring.filter(r=>String(r.id)!==sid);
      if(!sid.startsWith('rec-tmp-')&&!sid.startsWith('rec-local-'))sbReq('DELETE','wr_recurring_rules',null,recQs(sid));
    } else {
      st.wrRules=st.wrRules.filter(r=>String(r.id)!==sid);
      st.wrOverrides=st.wrOverrides.filter(o=>String(o.rule_id)!==sid);
      sbReqSilent('DELETE','wr_recurring_rules',null,`?id=eq.${sid}`);
    }
  });
  if(typeof clearSelection==='function')clearSelection();
  save();renderRecOv();if(typeof renderRecurringPage==='function')renderRecurringPage();renderWeeklyPage();renderToday();renderWkSummary();renderWkCal();
  if(document.getElementById('tbGrid'))renderDayTB();
  pushUndo(async()=>{
    for(const s of snap){
      if(s.isRec){
        deletedRecIds.delete(s.id);
        const payload={name:s.copy.name,is_weekly_reset:s.copy.is_weekly_reset||false,cadence:s.copy.cadence||'weekly'};
        if(s.copy.appears_on_date)payload.appears_on_date=s.copy.appears_on_date;
        if(s.copy.starting_date)payload.starting_date=s.copy.starting_date;
        if(s.copy.repeat_date)payload.repeat_date=s.copy.repeat_date;
        const sv=await sbReq('POST','wr_recurring_rules',payload);
        st.recurring.push(sv&&sv[0]?{...sv[0],_doneByWk:s.copy._doneByWk||{},_done:s.copy._done||false}:s.copy);
      } else {
        const sv=await sbReqSilent('POST','wr_recurring_rules',{name:s.copy.name,cadence:s.copy.cadence,day_of_week:s.copy.day_of_week,starting_date:s.copy.starting_date,monthly_rule_type:s.copy.monthly_rule_type,monthly_nth:s.copy.monthly_nth,monthly_weekday:s.copy.monthly_weekday,monthly_date:s.copy.monthly_date,pup_related:s.copy.pup_related,notes:s.copy.notes,is_enabled:s.copy.is_enabled,sort_order:s.copy.sort_order},'');
        if(sv&&sv[0])st.wrRules.push(sv[0]);else st.wrRules.push(s.copy);
      }
    }
    save();renderRecOv();if(typeof renderRecurringPage==='function')renderRecurringPage();renderWeeklyPage();renderToday();renderWkSummary();renderWkCal();
    if(document.getElementById('tbGrid'))renderDayTB();
  },`Deleted ${snap.length} items`);
}
function _wrCtxDeleteRuleOne(ruleId){
  if(!ruleId&&_wrCtxRecId){delRec(_wrCtxRecId);return;}
  const rid=ruleId||_wrCtxRuleId;if(!rid)return;
  const rule=st.wrRules.find(r=>String(r.id)===String(rid));if(!rule)return;
  const prevRule={...rule};
  const sRid=String(rid);
  st.wrRules=st.wrRules.filter(r=>String(r.id)!==sRid);
  st.wrOverrides=st.wrOverrides.filter(o=>String(o.rule_id)!==sRid);
  sbReqSilent('DELETE','wr_recurring_rules',null,`?id=eq.${sRid}`);
  save();renderRecOv();if(typeof renderRecurringPage==='function')renderRecurringPage();
  pushUndo(async()=>{
    const sv=await sbReqSilent('POST','wr_recurring_rules',{name:prevRule.name,cadence:prevRule.cadence,day_of_week:prevRule.day_of_week,starting_date:prevRule.starting_date,monthly_rule_type:prevRule.monthly_rule_type,monthly_nth:prevRule.monthly_nth,monthly_weekday:prevRule.monthly_weekday,monthly_date:prevRule.monthly_date,pup_related:prevRule.pup_related,notes:prevRule.notes,is_enabled:prevRule.is_enabled,sort_order:prevRule.sort_order},'');
    if(sv&&sv[0])st.wrRules.push(sv[0]);else st.wrRules.push(prevRule);
    save();renderRecOv();if(typeof renderRecurringPage==='function')renderRecurringPage();
  },'Deleted WR rule');
}

// ── WR rule modal shared helpers ──────────────────────────────────────────────
const _WR_DAYS=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const _WR_NTHS=['1st','2nd','3rd','4th','Last'];
const _WR_NTH_VALS=[1,2,3,4,-1];

// Populate nth-weekday and day-of-month selects (idempotent — safe to call on every open)
function _wrBuildSelects(px){
  const nthWd=document.getElementById(px+'NthWd');
  if(nthWd&&!nthWd.options.length){
    _WR_NTH_VALS.forEach((nth,ni)=>_WR_DAYS.forEach((day,di)=>{
      const o=document.createElement('option');
      o.value=nth+'-'+di;o.textContent=_WR_NTHS[ni]+' '+day;nthWd.appendChild(o);
    }));
  }
  const dom=document.getElementById(px+'Dom');
  if(dom&&!dom.options.length){
    const suf=n=>n===1?'1st':n===2?'2nd':n===3?'3rd':n+'th';
    for(let i=1;i<=28;i++){const o=document.createElement('option');o.value=i;o.textContent=suf(i);dom.appendChild(o);}
  }
}

// Show/hide cadence-dependent fields for the given modal prefix ('wrAdd' or 'wrEdit')
let _wrAddType='wr';
function updateWrRuleCadenceUI(px){
  const cadence=document.getElementById(px+'Cadence').value;
  document.getElementById(px+'AnchorField').style.display=(cadence!=='weekly'||(px==='wrAdd'&&_wrAddType==='sch'))?'block':'none';
  if(px==='wrAdd'){
    const isSch=_wrAddType==='sch';
    const isMonthly=cadence==='monthly';
    document.getElementById('wrAddAppearDayField').style.display=isSch&&!isMonthly?'block':'none';
    document.getElementById('wrAddAppearDateField').style.display=isSch&&isMonthly?'block':'none';
  }
}

// Read cadence-related fields from modal, return partial rule payload
function _wrReadCadenceFields(px){
  const cadence=document.getElementById(px+'Cadence').value;
  const anchorVal=document.getElementById(px+'Anchor').value;
  return {cadence,starting_date:(cadence!=='weekly'||(px==='wrAdd'&&_wrAddType==='sch'))?anchorVal||null:null};
}

function wrAddSetType(type){
  _wrAddType=type;
  const base='flex:1;padding:6px 0;font-size:11px;font-weight:600;border:none;cursor:pointer;transition:background .12s,color .12s';
  document.getElementById('wrAddTypeWR').style.cssText=base+(type==='wr'?';background:var(--accent);color:#fff':';background:transparent;color:var(--muted)');
  document.getElementById('wrAddTypeSch').style.cssText=base+(type==='sch'?';background:var(--accent);color:#fff':';background:transparent;color:var(--muted)');
  document.getElementById('wrAddPupField').style.display=type==='wr'?'block':'none';
  document.getElementById('wrAddPersonalField').style.display=type==='wr'?'block':'none';
  document.getElementById('wrAddTimeField').style.display=type==='sch'?'block':'none';
  updateWrRuleCadenceUI('wrAdd');
  document.getElementById('wrAddName').focus();
}

// ── Unified edit WR modal ─────────────────────────────────────────────────────
let _wrEditRuleId=null,_wrEditWkKey=null,_wrEditScope='this';

function setWrEditScope(scope){
  _wrEditScope=scope;
  const thisBtn=document.getElementById('wrEditScopeThis');
  const allBtn=document.getElementById('wrEditScopeAll');
  const base='flex:1;padding:6px 0;font-size:12px;font-weight:500;border:none;cursor:pointer;transition:background .15s,color .15s;';
  thisBtn.style.cssText=base+(scope==='this'?'background:var(--accent);color:#fff':'background:transparent;color:var(--muted)');
  allBtn.style.cssText=base+(scope==='all'?'background:var(--accent);color:#fff':'background:transparent;color:var(--muted)');
  document.getElementById('wrEditPanelThis').style.display=scope==='this'?'block':'none';
  document.getElementById('wrEditPanelAll').style.display=scope==='all'?'block':'none';
  const sb=document.getElementById('wrEditSaveBtn');
  if(sb)sb.textContent=scope==='this'?'Save this week':'Save';
}

function openWrEditModal(ruleId,wkKey,defaultScope='this'){
  _wrEditRuleId=String(ruleId);_wrEditWkKey=wkKey||null;
  const rule=st.wrRules.find(r=>String(r.id)===_wrEditRuleId);if(!rule)return;
  // Populate "this week only" fields
  const existingOv=wkKey?st.wrOverrides.find(o=>String(o.rule_id)===_wrEditRuleId&&o.wk_key===wkKey&&o.override_type==='edit'):null;
  document.getElementById('wrMOccName').value=(existingOv&&existingOv.custom_name)||rule.name;
  document.getElementById('wrMOccNotes').value=(existingOv&&existingOv.custom_notes)||rule.notes||'';
  // Populate "all future" fields
  _wrBuildSelects('wrEdit');
  document.getElementById('wrEditName').value=rule.name||'';
  document.getElementById('wrEditPup').checked=!!(rule.pup_related===true||rule.pup_related==='true');
  document.getElementById('wrEditPersonal').checked=!!(rule.personal_related===true||rule.personal_related==='true');
  document.getElementById('wrEditCadence').value=rule.cadence||'weekly';
  document.getElementById('wrEditAnchor').value=rule.starting_date||d2s(new Date());
  document.getElementById('wrEditNotes').value=rule.notes||'';
  updateWrRuleCadenceUI('wrEdit');
  // Hide scope toggle when no week context (recurring page edits always go to "all future")
  const toggleEl=document.getElementById('wrEditScopeToggle');
  if(toggleEl)toggleEl.style.display=wkKey?'flex':'none';
  const scope=wkKey?defaultScope:'all';
  document.getElementById('wrEditModal').classList.add('open');
  setWrEditScope(scope);
  setTimeout(()=>{
    const el=scope==='this'?document.getElementById('wrMOccName'):document.getElementById('wrEditName');
    el.focus();const len=el.value.length;el.setSelectionRange(len,len);
  },50);
}

function wrEditSkipThisWeek(){
  if(!_wrEditRuleId||!_wrEditWkKey)return;
  closeMod('wrEditModal');
  writeWrOverride(_wrEditRuleId,_wrEditWkKey,{override_type:'skip'},{undoLabel:'Skipped WR task this week'});
}

function saveWrEditModal(){
  if(_wrEditScope==='this'){
    const name=document.getElementById('wrMOccName').value.trim();
    if(!name){closeMod('wrEditModal');return;}
    const notes=document.getElementById('wrMOccNotes').value.trim()||null;
    writeWrOverride(_wrEditRuleId,_wrEditWkKey,{override_type:'edit',custom_name:name,custom_notes:notes},{undoLabel:'Edited WR occurrence'});
  } else {
    const name=document.getElementById('wrEditName').value.trim();if(!name)return;
    const rule=st.wrRules.find(r=>String(r.id)===_wrEditRuleId);if(!rule)return;
    const prev={name:rule.name,cadence:rule.cadence,starting_date:rule.starting_date,pup_related:rule.pup_related,personal_related:rule.personal_related,notes:rule.notes};
    const cadenceFields=_wrReadCadenceFields('wrEdit');
    const patch={name,pup_related:document.getElementById('wrEditPup').checked,personal_related:document.getElementById('wrEditPersonal').checked,notes:document.getElementById('wrEditNotes').value.trim()||null,...cadenceFields};
    Object.assign(rule,patch);
    sbReqSilent('PATCH','wr_recurring_rules',patch,`?id=eq.${_wrEditRuleId}`);
    save();renderAll();renderWeeklyPage();
    pushUndo(()=>{Object.assign(rule,prev);sbReqSilent('PATCH','wr_recurring_rules',prev,`?id=eq.${_wrEditRuleId}`);save();renderAll();renderWeeklyPage();},'Edited WR rule');
  }
  closeMod('wrEditModal');
}

// ── Add WR rule modal ─────────────────────────────────────────────────────────
function openWrRuleAddModal(cadence,type='wr'){
  _wrBuildSelects('wrAdd');
  document.getElementById('wrAddName').value='';
  document.getElementById('wrAddPup').checked=false;
  document.getElementById('wrAddPersonal').checked=false;
  document.getElementById('wrAddCadence').value=cadence||'weekly';
  document.getElementById('wrAddAnchor').value=d2s(new Date());
  document.getElementById('wrAddAppearDay').value='Friday';
  document.getElementById('wrAddAppearDate').value='1';
  document.getElementById('wrAddNotes').value='';
  document.getElementById('wrAddStartTime').value='';
  document.getElementById('wrAddEndTime').value='';
  wrAddSetType(type);
  document.getElementById('wrRuleAddModal').classList.add('open');
  setTimeout(()=>document.getElementById('wrAddName').focus(),50);
}
async function saveWrRuleAdd(){
  const name=document.getElementById('wrAddName').value.trim();if(!name){closeMod('wrRuleAddModal');return;}
  const notes=document.getElementById('wrAddNotes').value.trim()||null;
  const cadenceFields=_wrReadCadenceFields('wrAdd');
  // Weekly/other tasks have no parity anchor — snap their start to the Monday of the chosen
  // (or current) week so a newly created task begins THIS week and never shows in past weeks.
  if(cadenceFields.cadence==='weekly'||cadenceFields.cadence==='other'){
    const _aD=cadenceFields.starting_date?new Date(cadenceFields.starting_date+'T12:00'):getWkBounds(0).mon;
    const _aDow=_aD.getDay();const _aMon=new Date(_aD);_aMon.setDate(_aD.getDate()-(_aDow===0?6:_aDow-1));
    cadenceFields.starting_date=d2s(_aMon);
  }
  closeMod('wrRuleAddModal');
  if(_wrAddType==='sch'){
    const cadence=cadenceFields.cadence;
    const isMonthly=cadence==='monthly';
    const appearsOn=isMonthly?document.getElementById('wrAddAppearDate').value||'1':document.getElementById('wrAddAppearDay').value||'Friday';
    const defStart=document.getElementById('wrAddStartTime').value||null;
    const defEnd=document.getElementById('wrAddEndTime').value||null;
    const localId='rec-tmp-'+Date.now();
    const r={id:localId,name,is_weekly_reset:false,appears_on_date:appearsOn,starting_date:cadenceFields.starting_date,cadence,notes,default_start_time:defStart,default_end_time:defEnd,_doneByWk:{},_done:false,_dateOverrides:{}};
    st.recurring.push(r);save();renderRecOv();renderWeeklyPage();renderWkSummary();renderWkCal();if(document.getElementById('tbGrid'))renderDayTB();
    let recServerId=null;
    pushUndo(()=>{const rid=recServerId||localId;st.recurring=st.recurring.filter(x=>String(x.id)!==String(rid));save();renderRecOv();renderWeeklyPage();renderWkSummary();renderWkCal();if(document.getElementById('tbGrid'))renderDayTB();if(recServerId)sbReq('DELETE','wr_recurring_rules',null,recQs(recServerId));},'Added recurring task');
    const payload={name,is_weekly_reset:false,appears_on_date:appearsOn,cadence};
    if(cadenceFields.starting_date)payload.starting_date=cadenceFields.starting_date;
    if(notes)payload.notes=notes;
    if(defStart)payload.default_start_time=defStart;
    if(defEnd)payload.default_end_time=defEnd;
    const sv=await sbReq('POST','wr_recurring_rules',payload);
    if(sv&&sv[0]){const i=st.recurring.findIndex(x=>x.id===localId);const entry={...sv[0],_doneByWk:{},_done:false,_dateOverrides:{}};if(i>-1)st.recurring[i]=entry;else if(!st.recurring.some(x=>String(x.id)===String(sv[0].id)))st.recurring.push(entry);recServerId=String(sv[0].id);save();renderRecOv();renderWeeklyPage();renderWkSummary();renderWkCal();}
    return;
  }
  const pup_related=document.getElementById('wrAddPup').checked;
  const personal_related=document.getElementById('wrAddPersonal').checked;
  const payload={name,pup_related,personal_related,notes,is_weekly_reset:true,is_enabled:true,sort_order:st.wrRules.length,...cadenceFields};
  const tmpId='wrrule-tmp-'+Date.now();
  st.wrRules.push({...payload,id:tmpId});
  save();renderRecOv();renderWeeklyPage();
  let realId=null;
  const sv=await sbReqSilent('POST','wr_recurring_rules',payload,'');
  if(sv&&sv[0]){
    realId=String(sv[0].id);
    const idx=st.wrRules.findIndex(r=>String(r.id)===tmpId);
    if(idx>-1)st.wrRules[idx]=sv[0];
    save();renderRecOv();renderWeeklyPage();
  }
  pushUndo(()=>{
    const id=realId||tmpId;
    st.wrRules=st.wrRules.filter(r=>String(r.id)!==id);
    if(realId)sbReqSilent('DELETE','wr_recurring_rules',null,`?id=eq.${realId}`);
    save();renderRecOv();renderWeeklyPage();
  },'Added WR rule');
}


// ── Unassigned badge ────────────────────────────────────────────────────────────
function renderUnassigned(){
  const ts=st.tasks.filter(t=>!t.due_date&&!t.done&&t.category!=='Long term'&&t.category!=='Weekly Goals');
  const badge=document.getElementById('unAssignedBadge');
  if(badge)badge.style.display='none';
  // Show count on objectives header button
  const btn2=document.getElementById('unBadge2');
  const _corner=document.getElementById('wkUnCorner');if(_corner){_corner.style.display=ts.length?'':'none';_corner.textContent=ts.length||'';_corner.title=ts.length?ts.length+' unassigned task'+(ts.length>1?'s':'')+' — click, then drag onto a day':'';}
  if(btn2){const _cnt=ts.length;btn2.style.display=_cnt?'':'none';btn2.innerHTML=`<span style="font-size:10px;font-weight:600">${_cnt||''}</span>`;btn2.title=_cnt?_cnt+' unassigned tasks':'No unassigned tasks';}
  if(!ts.length){closeUnMenu();}
  const menu=document.getElementById('unMenu');
  if(menu&&menu.style.display==='block'){
    menu.innerHTML=ts.length?ts.map(t=>tRow(t,{cat:true,drag:true,noColor:true})).join('')
      :`<div style="padding:12px;font-size:10px;color:var(--subtle);text-align:center">All assigned ✓</div>`;
  }
}
function toggleUnMenu(anchor){
  const menu=document.getElementById('unMenu');
  const back=document.getElementById('unMenuBack');
  const btn=(anchor&&anchor.getBoundingClientRect)?anchor:(document.getElementById('unBadge2')||document.getElementById('unAssignedBadge'));
  if(!menu||!btn)return;
  if(menu.style.display==='block'){closeUnMenu();return;}
  const ts=sortTasks(st.tasks.filter(t=>!t.due_date&&!t.done&&t.category!=='Long term'&&t.category!=='Weekly Goals'));
  menu.innerHTML=ts.length?ts.map(t=>tRow(t,{cat:true,drag:true,noColor:true})).join('')
    :`<div style="padding:12px;font-size:10px;color:var(--subtle);text-align:center">All assigned ✓</div>`;
  const r=btn.getBoundingClientRect();
  menu.style.left=(btn.id==='wkUnCorner'?Math.max(8,r.right-300):Math.max(8,r.left-140))+'px';
  menu.style.bottom=(window.innerHeight-r.top+6)+'px';
  menu.style.top='auto';
  menu.style.display='block';
  back.style.display='block';
}
function closeUnMenu(){
  const menu=document.getElementById('unMenu');
  const back=document.getElementById('unMenuBack');
  if(menu)menu.style.display='none';
  if(back)back.style.display='none';
}

// ── Drop on Today List ─────────────────────────────────────────────────────────
// In-list manual reorder — takes priority over the cross-day/other-container logic below whenever
// the drag started on a row already inside #todList (see the dragstart listener in renderToday).
// Uses the placeholder divider's position (inserted live during dragover, same pattern as
// #shopOv's own reorder) rather than re-deriving it from the drop coordinates, so the drop always
// matches exactly what was previewed. Persists a fresh full-day order array (_dayOrder) built from
// the CURRENT rendered order, which sortTasksForDay's tie-break reads — shared with the weekly cal
// day columns, so both stay in sync automatically.
function _dropReorderToday(e){
  e.preventDefault();
  const container=document.getElementById('todList');
  container.classList.remove('drop-here');
  const draggedId=_todDragRowId;_todDragRowId=null;
  const ph=container.querySelector('.tod-list-ph');
  if(!ph)return;
  const ds=d2s(getDayDate(dayOff));
  const children=[...container.children];
  const phIdx=children.indexOf(ph);
  const origOrder=[...container.querySelectorAll('.ti[id^="ti-"]')].map(r=>r.id.slice(3));
  const rows=[...container.querySelectorAll('.ti[id^="ti-"]')].filter(r=>r.id!=='ti-'+draggedId);
  const before=rows.filter(r=>children.indexOf(r)<phIdx).map(r=>r.id.slice(3));
  const after=rows.filter(r=>children.indexOf(r)>=phIdx).map(r=>r.id.slice(3));
  const newOrder=[...before,draggedId,...after];
  ph.remove();
  if(JSON.stringify(newOrder)===JSON.stringify(origOrder))return; // dropped back where it started — no-op, no toast
  const m=_dayOrder();
  const prevOrder=m[ds]?[...m[ds]]:null;
  m[ds]=newOrder;_dayOrderSet(m);
  renderAll();
  pushUndo(()=>{const m2=_dayOrder();if(prevOrder)m2[ds]=prevOrder;else delete m2[ds];_dayOrderSet(m2);renderAll();},'Reordered today');
}
// Today-list keyboard nav — mirrors _shopOvKeyNav exactly (Arrow select, Shift+Arrow extend,
// Cmd+Arrow reorder multi-select-aware, Delete/Backspace multi-delete) but adapted for the Today
// list's mixed item types (task/shop/wrrule/rec/pup/vid all in one list, not a single type).
function _todListKeyNav(e){
  // A shopping item due today (or a WR rule pinned to today) can render in #todList AND another
  // widget at once with the same id — _lastSelSurface (set per-click in selTask) is what actually
  // tells us this keystroke belongs here, not just "is a matching id currently in #todList".
  if(_lastSelSurface!=='todList')return false;
  const container=document.getElementById('todList');if(!container)return false;
  const rows=[...container.querySelectorAll('.ti[id^="ti-"]')];if(!rows.length)return false;
  const rowIds=rows.map(r=>r.id.slice(3));
  const todSel=[...selectedTasks].filter(id=>rowIds.includes(id));
  if(!todSel.length)return false;
  // Excludes checkbox inputs deliberately — a row's own checkbox often still holds keyboard focus
  // right after a mouse click on it, and without this exclusion Space would hit the BROWSER'S OWN
  // native checkbox-toggle-on-space behavior first (bypassing this handler entirely, silently
  // skipping the reselect-next logic below) instead of going through our unified toggle path.
  const _typing=(document.activeElement?.tagName==='INPUT'&&document.activeElement.type!=='checkbox')||document.activeElement?.tagName==='TEXTAREA'||document.activeElement?.tagName==='SELECT'||document.activeElement?.isContentEditable;
  if(_typing)return false;

  // Cmd+Up/Down: reorder selected items (manual day order, same splice pattern as shopping)
  if((e.metaKey||e.ctrlKey)&&(e.key==='ArrowUp'||e.key==='ArrowDown')){
    e.preventDefault();
    const dir=e.key==='ArrowUp'?-1:1;
    const ds=d2s(getDayDate(dayOff));
    const idxs=todSel.map(id=>rowIds.indexOf(id)).filter(i=>i>=0).sort((a,b)=>a-b);
    if(!idxs.length)return true;
    const newOrder=rowIds.slice();
    if(dir===-1){
      if(idxs[0]===0)return true;
      const moved=newOrder.splice(idxs[0]-1,1)[0];
      newOrder.splice(idxs[idxs.length-1],0,moved);
    } else {
      if(idxs[idxs.length-1]===newOrder.length-1)return true;
      const moved=newOrder.splice(idxs[idxs.length-1]+1,1)[0];
      newOrder.splice(idxs[0],0,moved);
    }
    const newIdxs=todSel.map(id=>newOrder.indexOf(id));
    const boundaryId=dir===-1?newOrder[Math.min(...newIdxs)]:newOrder[Math.max(...newIdxs)];
    const m=_dayOrder();
    const prevOrder=m[ds]?[...m[ds]]:null;
    m[ds]=newOrder;_dayOrderSet(m);
    save();renderAll();
    pushUndo(()=>{const m2=_dayOrder();if(prevOrder)m2[ds]=prevOrder;else delete m2[ds];_dayOrderSet(m2);renderAll();},'Reordered today');
    setTimeout(()=>{
      todSel.forEach(id=>selectedTasks.add(id));applySelHighlight();
      const bEl=document.getElementById('ti-'+boundaryId);
      if(bEl)_shopScrollTo(container,bEl);
    },20);
    return true;
  }

  // Arrow Up/Down: navigate selection — hitting the top/bottom edge (no shift) advances to the
  // previous/next day instead of stopping dead, so the whole week is reachable by keyboard alone.
  if(e.key==='ArrowUp'||e.key==='ArrowDown'){
    e.preventDefault();
    const dir=e.key==='ArrowUp'?-1:1;
    const lastSel=todSel[todSel.length-1];
    const curIdx=rowIds.indexOf(lastSel);
    const newIdx=curIdx+dir;
    if(!e.shiftKey&&(newIdx<0||newIdx>=rowIds.length)){_todAdvanceDay(dir);return true;}
    const clamped=Math.max(0,Math.min(rowIds.length-1,newIdx));
    const newId=rowIds[clamped];
    if(e.shiftKey){selectedTasks.add(newId);lastSelectedId=newId;}
    else{selectedTasks.clear();selectedTasks.add(newId);lastSelectedId=newId;}
    applySelHighlight();
    const el=document.getElementById('ti-'+newId);
    if(el)_shopScrollTo(container,el);
    return true;
  }

  // X / Space / Enter: toggle checked/done for every selected item (multi-select aware, single
  // undo) — mirrors the weekly-cal column's own X handler (_wkcColKeyNav) for parity. Reuses each
  // row's own checkbox via a real `.click()` rather than re-deriving each type's toggle logic.
  // When checking OFF (not un-checking) moves selection to the next row in the PRE-toggle order —
  // otherwise the highlight just follows the toggled row down to wherever done items sort to.
  if((e.key==='x'||e.key==='X'||e.key===' '||e.key==='Enter')&&!e.metaKey&&!e.ctrlKey&&!e.altKey){
    e.preventDefault();
    const eligible=todSel.filter(sid=>!/^(vid-ov-|vidstep-|fin-cancel-|bd-|hd-|tv-)/.test(sid));
    if(!eligible.length)return true;
    const willBeDone=new Set(eligible.filter(sid=>{
      const chkEl=document.getElementById('ti-'+sid)?.querySelector('.chk');
      return chkEl&&!chkEl.checked;
    }));
    const preSnap=_stateSnap();
    const stackLenBefore=undoStack.length;
    eligible.forEach(sid=>{
      const chkEl=document.getElementById('ti-'+sid)?.querySelector('.chk');
      if(chkEl)chkEl.click();
    });
    undoStack.splice(stackLenBefore);
    pushUndo(()=>{
      const cur=_stateSnap();
      _stateRestore(preSnap);
      _syncRedoDiff(cur,preSnap);
    },'Toggled '+eligible.length+' item'+(eligible.length>1?'s':''));
    const allBecameDone=eligible.length&&eligible.every(sid=>willBeDone.has(sid));
    if(allBecameDone){
      const maxIdx=Math.max(...eligible.map(sid=>rowIds.indexOf(sid)));
      const nextId=maxIdx>=0&&maxIdx+1<rowIds.length?rowIds[maxIdx+1]:null;
      setTimeout(()=>{
        const freshContainer=document.getElementById('todList');
        const el=nextId?document.getElementById('ti-'+nextId):null;
        if(nextId&&el){selectedTasks.clear();selectedTasks.add(nextId);lastSelectedId=nextId;}
        else{eligible.forEach(id=>selectedTasks.add(id));}
        applySelHighlight();
        if(el&&freshContainer)_shopScrollTo(freshContainer,el);
      },20);
    }else{
      setTimeout(()=>{eligible.forEach(id=>selectedTasks.add(id));applySelHighlight();},20);
    }
    return true;
  }

  // Delete/Backspace: delete all selected (per-type dispatch, single combined undo)
  if(e.key==='Delete'||e.key==='Backspace'){
    e.preventDefault();
    _todListBulkDelete(todSel);
    return true;
  }

  return false;
}
// Advances the Today list's viewed day (shiftDay already syncs wkOff/wrRecOff across week
// boundaries) and lands selection on an item in the next non-empty day, skipping empty days —
// bounded so a long empty stretch can't hang the keypress. targetIdx (number) preserves the
// selected item's horizontal position: plain Left/Right with a selection passes the item's
// current index in its own day's list so the same-position item gets selected in the next day too
// (clamped to that day's last item if it's shorter — "3rd task, no 3rd task over there, pick the
// 2nd/last one instead"), 2026-09-14. Left null/omitted, it falls back to continuing the Up/Down
// scroll direction by landing on the far end (dir<0 last item, dir>0 first item) — the
// list-edge-crossing case below this function.
function _todAdvanceDay(dir,targetIdx=null){
  let tries=0;
  while(tries<60){
    shiftDay(dir);
    const container=document.getElementById('todList');
    const rows=container?[...container.querySelectorAll('.ti[id^="ti-"]')]:[];
    if(rows.length){
      const idx=targetIdx!=null?Math.max(0,Math.min(targetIdx,rows.length-1)):(dir<0?rows.length-1:0);
      const targetEl=rows[idx];
      const targetId=targetEl.id.slice(3);
      selectedTasks.clear();selectedTasks.add(targetId);lastSelectedId=targetId;
      applySelHighlight();
      const el=document.getElementById('ti-'+targetId);if(el)_shopScrollTo(container,el);
      return;
    }
    tries++;
  }
}
// Weekly-cal keyboard nav — same system as _todListKeyNav (Arrow select, Shift+Arrow extend,
// Cmd+Arrow reorder, Delete/Backspace), scoped to whichever day column the last click landed in
// (tracked via _lastSelWkcDs, not derived by searching for a matching chip — see below). Gated on
// _lastSelSurface==='wkcCol' so this never fights _todListKeyNav for the same keypress even when
// the same id happens to render in both places (e.g. a task due today shows in both #todList and
// today's wkc-col) — whichever list the user last clicked into owns the keyboard from then on.
// Combined keyboard-navigable items for a weekly-cal day column: birthday/holiday banners (which
// render in the separate #wkcBanners overlay, outside .wkc-col, and never had a data-tid) come
// first — they sit visually above the column — followed by the column's own chips in DOM order.
// Without this, a day whose only content was a birthday/holiday banner looked "empty" to nav
// (_wkcAdvanceDay would silently skip right over it, and _wkcColKeyNav couldn't select into it at
// all) since those banners lived entirely outside the chip-based lookup (2026-09-14 fix — "all
// task types should be selectable in weekly view").
function _wkcDayItems(ds){
  const banners=[...document.querySelectorAll('.wkc-banner[data-sid][data-ds="'+CSS.escape(ds)+'"]')];
  const col=document.querySelector('.wkc-col[data-ds="'+CSS.escape(ds)+'"]');
  const chips=col?[...col.querySelectorAll('.chip[data-tid]')]:[];
  return[...banners,...chips];
}
function _wkcItemId(el){return el.dataset.sid||el.dataset.tid;}
function _wkcColKeyNav(e){
  if(_lastSelSurface!=='wkcCol')return false;
  if(!lastSelectedId||!_lastSelWkcDs)return false;
  // Resolve the column from the tracked ds, NOT by searching #wkcCols for a chip matching
  // lastSelectedId — a recurring task (daily cadence especially) renders the SAME data-tid in
  // EVERY column it appears in, so that search always found the first (Monday) match regardless
  // of which day the user actually selected it on, silently redirecting all nav to that column
  // ("gets stuck around recurring tasks").
  const col=document.querySelector('.wkc-col[data-ds="'+CSS.escape(_lastSelWkcDs)+'"]');
  if(!col)return false;
  const ds=col.dataset.ds;
  // rowIds stays CHIP-ONLY — manual day-order (_dayOrder) is a chip/task concept, banners aren't
  // reorderable this way. navIds is banners+chips, used for plain Up/Down selection movement.
  const chips=[...col.querySelectorAll('.chip[data-tid]')];
  const rowIds=chips.map(c=>c.dataset.tid);
  const navItems=_wkcDayItems(ds);
  const navIds=navItems.map(_wkcItemId);
  if(!navIds.length)return false;
  const colSel=[...selectedTasks].filter(id=>navIds.includes(id));
  if(!colSel.length)return false;

  // Cmd+Up/Down: reorder selected items (manual day order, same splice pattern as Today list).
  // Banner-only selections have no rowIds match, so idxs ends up empty and this cleanly no-ops.
  if((e.metaKey||e.ctrlKey)&&(e.key==='ArrowUp'||e.key==='ArrowDown')){
    e.preventDefault();
    const dir=e.key==='ArrowUp'?-1:1;
    const idxs=colSel.map(id=>rowIds.indexOf(id)).filter(i=>i>=0).sort((a,b)=>a-b);
    if(!idxs.length)return true;
    const newOrder=rowIds.slice();
    if(dir===-1){
      if(idxs[0]===0)return true;
      const moved=newOrder.splice(idxs[0]-1,1)[0];
      newOrder.splice(idxs[idxs.length-1],0,moved);
    } else {
      if(idxs[idxs.length-1]===newOrder.length-1)return true;
      const moved=newOrder.splice(idxs[idxs.length-1]+1,1)[0];
      newOrder.splice(idxs[0],0,moved);
    }
    const m=_dayOrder();
    const prevOrder=m[ds]?[...m[ds]]:null;
    m[ds]=newOrder;_dayOrderSet(m);
    save();renderAll();
    pushUndo(()=>{const m2=_dayOrder();if(prevOrder)m2[ds]=prevOrder;else delete m2[ds];_dayOrderSet(m2);renderAll();},'Reordered day');
    setTimeout(()=>{colSel.forEach(id=>selectedTasks.add(id));applySelHighlight();},20);
    return true;
  }

  // Arrow Up/Down: navigate selection within the column (banners+chips, via navIds). Bottom edge
  // (no shift) advances straight into the next day's column (crossing into next week via shiftWk
  // if needed) — Down never stops at day selection, confirmed-good behavior. Top edge is
  // deliberately asymmetric (2026-09-14 spec): it backs OUT to day selection on the SAME day first
  // (clears the task selection, day stays put) rather than crossing straight to the previous day —
  // a SECOND plain Up from there (nothing selected) is handled in the global keydown handler in
  // features.js, which shifts to the previous day AND selects its last item. So climbing all the
  // way up through the week is a task->day->task->day->... loop, one Up per step, while Down dives
  // straight through item->item across day boundaries with no stop.
  if(e.key==='ArrowUp'||e.key==='ArrowDown'){
    e.preventDefault();
    const dir=e.key==='ArrowUp'?-1:1;
    const lastSel=colSel[colSel.length-1];
    const curIdx=navIds.indexOf(lastSel);
    const newIdx=curIdx+dir;
    if(!e.shiftKey&&dir===-1&&newIdx<0){
      selectedTasks.clear();lastSelectedId=null;
      // Day selection IS "the viewed day" (dayOff) app-wide — it's what drives the header/column
      // circle highlight (.wkc-day-sel .wkc-dd, renderWkCal) as well as the Today list/TB grid.
      // The task being backed out of here was selected on column `ds`, which may not be the
      // currently-viewed dayOff at all (e.g. the task was reached by directly clicking a chip on
      // some other day) — without syncing dayOff to it, the circle stayed on whatever day was
      // last viewed instead of moving to show where the user actually backed out to, so "day
      // selection" looked like nothing was selected at all. Sync + re-render, same as the header's
      // own click handler.
      const todayDs=d2s(new Date());
      dayOff=Math.round((new Date(ds+'T00:00:00')-new Date(todayDs+'T00:00:00'))/86400000);
      renderToday();renderDayTB();renderWkCal();
      applySelHighlight();
      return true;
    }
    if(!e.shiftKey&&(newIdx<0||newIdx>=navIds.length)){_wkcAdvanceDay(dir,ds);return true;}
    const clamped=Math.max(0,Math.min(navIds.length-1,newIdx));
    const newId=navIds[clamped];
    if(e.shiftKey){selectedTasks.add(newId);lastSelectedId=newId;}
    else{selectedTasks.clear();selectedTasks.add(newId);lastSelectedId=newId;}
    applySelHighlight();
    return true;
  }

  // Excludes checkbox inputs deliberately — see the matching comment in _todListKeyNav above for why.
  const _typing=document.activeElement&&((document.activeElement.tagName==='INPUT'&&document.activeElement.type!=='checkbox')||document.activeElement.tagName==='TEXTAREA'||document.activeElement.tagName==='SELECT'||document.activeElement.isContentEditable);

  // X / Space / Enter: toggle checked/done for every selected item in this column, multi-select
  // aware. Reuses the chip's own checkbox (`.wchk`) via a real `.click()` rather than re-deriving
  // each type's toggle logic — guarantees identical behavior to a mouse click (including each
  // tog* function's own pushUndo/DB-sync) with zero duplicated dispatch code. Re-queried via
  // `document` fresh inside the loop (not the `col`/chip references captured above) because each
  // toggle's own renderWkCal() call rebuilds #wkcCols and detaches prior DOM nodes.
  // Multi-select still needs to feel like ONE undoable action, so the N individual pushUndo
  // entries each toggle just pushed are popped and replaced with a single combined entry built
  // from a full-state snapshot — same _stateRestore+_syncRedoDiff idiom doRedo() uses for its own
  // synthesized undo entry (core.js). That only round-trips correctly for state _stateSnap
  // actually covers, so types that live outside it (fin-cancel's `_finCancelDone` Set) or that
  // route through a popup-driven completion flow instead of a plain toggle (vid) are skipped here
  // — same scoping precedent as _todListBulkDelete's vidstep/travel/bd/hd exclusions above.
  // Checking OFF (not un-checking) advances selection to the next item in the column's PRE-toggle
  // order instead of re-selecting the same now-done row(s) — that just followed them wherever
  // done items sort to (usually the bottom), which read as "selection didn't move".
  if(!_typing&&(e.key==='x'||e.key==='X'||e.key===' '||e.key==='Enter')&&!e.metaKey&&!e.ctrlKey&&!e.altKey){
    e.preventDefault();
    const eligible=colSel.filter(sid=>!/^(vid-ov-|vidstep-|fin-cancel-|bd-|hd-|tv-)/.test(sid));
    if(!eligible.length)return true;
    const willBeDone=new Set(eligible.filter(sid=>{
      const chkEl=document.querySelector('.wkc-col[data-ds="'+CSS.escape(ds)+'"] .chip[data-tid="'+CSS.escape(sid)+'"] .wchk');
      return chkEl&&!chkEl.checked;
    }));
    const preSnap=_stateSnap();
    const stackLenBefore=undoStack.length;
    eligible.forEach(sid=>{
      const chkEl=document.querySelector('.wkc-col[data-ds="'+CSS.escape(ds)+'"] .chip[data-tid="'+CSS.escape(sid)+'"] .wchk');
      if(chkEl)chkEl.click();
    });
    undoStack.splice(stackLenBefore);
    pushUndo(()=>{
      const cur=_stateSnap();
      _stateRestore(preSnap);
      _syncRedoDiff(cur,preSnap);
    },'Toggled '+eligible.length+' item'+(eligible.length>1?'s':''));
    const allBecameDone=eligible.length&&eligible.every(sid=>willBeDone.has(sid));
    if(allBecameDone){
      const maxIdx=Math.max(...eligible.map(sid=>navIds.indexOf(sid)));
      const nextId=maxIdx>=0&&maxIdx+1<navIds.length?navIds[maxIdx+1]:null;
      setTimeout(()=>{
        if(nextId){selectedTasks.clear();selectedTasks.add(nextId);lastSelectedId=nextId;}
        else{eligible.forEach(id=>selectedTasks.add(id));}
        applySelHighlight();
      },20);
    }else{
      setTimeout(()=>{eligible.forEach(id=>selectedTasks.add(id));applySelHighlight();},20);
    }
    return true;
  }

  // E: open the edit modal for the selected item — single-selection only (an edit modal has no
  // multi-item form). Dispatches a synthetic dblclick on the chip/banner itself rather than
  // re-deriving each type's per-type edit dispatch (fin-cancel/vid/pup/shop/wrRule/wrec/rec/plain
  // task all resolve differently) — guarantees identical behavior to physically double-clicking.
  if(!_typing&&(e.key==='e'||e.key==='E')&&!e.metaKey&&!e.ctrlKey&&!e.altKey){
    if(colSel.length!==1)return false;
    e.preventDefault();
    const sid=colSel[0];
    const chipEl=document.querySelector('.wkc-col[data-ds="'+CSS.escape(ds)+'"] .chip[data-tid="'+CSS.escape(sid)+'"]')
      ||document.querySelector('.wkc-banner[data-sid="'+CSS.escape(sid)+'"]');
    if(chipEl)chipEl.dispatchEvent(new MouseEvent('dblclick',{bubbles:true,cancelable:true}));
    return true;
  }

  // Delete/Backspace: delete all selected (reuses the Today list's per-type dispatch)
  if(e.key==='Delete'||e.key==='Backspace'){
    e.preventDefault();
    _todListBulkDelete(colSel);
    return true;
  }

  return false;
}
// Advances the weekly-cal focused day column left/right (crossing into next/prev week via
// shiftWk when it runs past Monday/Sunday) and lands selection on an item (banner or chip, via
// _wkcDayItems — see that function's comment) in the next non-empty day, skipping empty days —
// bounded so a long empty stretch can't hang the keypress. Works in date-space rather than DOM
// indices since shiftWk fully re-renders #wkcCols. targetIdx (number) preserves the selected
// item's horizontal position: plain Left/Right with a selection passes the item's current index
// in its own column so the same-position item gets selected in the next day's column too (clamped
// to that column's last item if it's shorter), 2026-09-14. Left null/omitted, it falls back to
// continuing the Up/Down scroll direction by landing on the far end (dir<0 last item, dir>0 first
// item).
function _wkcAdvanceDay(dir,ds,targetIdx=null){
  let cur=new Date(ds+'T00:00:00');
  let tries=0;
  while(tries<60){
    cur=new Date(cur.getTime()+dir*86400000);
    const newDs=d2s(cur);
    const newWkKey=dsToWkKey(newDs);
    const curWkKey=getWkKey(wkOff);
    if(newWkKey!==curWkKey){
      const newWkOff=Math.round((new Date(newWkKey+'T00:00:00')-new Date(getWkKey(0)+'T00:00:00'))/(7*86400000));
      shiftWk(newWkOff-wkOff);
    }
    const items=_wkcDayItems(newDs);
    if(items.length){
      const idx=targetIdx!=null?Math.max(0,Math.min(targetIdx,items.length-1)):(dir<0?items.length-1:0);
      const targetId=_wkcItemId(items[idx]);
      selectedTasks.clear();selectedTasks.add(targetId);lastSelectedId=targetId;
      _lastSelWkcDs=newDs; // keep the tracked column in sync as we cross into a new day
      // Keep the Cmd+V paste target in sync too — a day column's own mousedown handler
      // (renderWkCal) sets _pasteColDates on click, but arrow-navigating into a new day never
      // did, so copying a task then arrowing to another day and pasting silently pasted back
      // onto the ORIGINAL day (or wherever a stale earlier click left it) instead of the day
      // you just navigated to (2026-09-30 bug report — "if i copy a task and then go to next day
      // ... by using left or right arrows ... and hit paste then it should paste on the day of
      // the selected task").
      _pasteColDates=[newDs];
      applySelHighlight();
      return;
    }
    tries++;
  }
}
// Deletes a mixed-type set of Today-list selections in one shot. Recurring/WR items are handed
// off to the existing _wrBulkDelete (already a single-combined-undo bulk delete for those two
// types); everything else (tasks/shopping/pup/video) gets its own combined undo here. Video
// "delete" unassigns it from today rather than deleting the video record, matching what that
// row's own X button already does.
function _todListBulkDelete(ids){
  const taskIds=[],shopIds=[],pupIds=[],vidIds=[],wrTargets=[];
  ids.forEach(id=>{
    if(id.startsWith('shop-cal-'))shopIds.push(id.replace('shop-cal-',''));
    else if(id.startsWith('wrrule-virt-')||id.startsWith('wrrule-'))wrTargets.push({isRec:false,id:id.replace('wrrule-virt-','').replace('wrrule-','')});
    else if(id.startsWith('rec-virt-')||id.startsWith('wrec-'))wrTargets.push({isRec:true,id:id.replace('rec-virt-','').replace('wrec-','')});
    else if(id.startsWith('pup-sess-'))pupIds.push(id.replace('pup-sess-',''));
    else if(id.startsWith('vid-ov-'))vidIds.push(id.replace('vid-ov-',''));
    // bd-/hd- (NOT bday-/hday- — that was a stale/never-matching prefix check; birthdays/holidays
    // are only reachable here at all as of 2026-09-14, when they became selectable in weekly view)
    // are deliberately excluded, same as travel/vidstep — no keyboard-delete path for those yet.
    else if(!id.startsWith('vidstep-')&&!id.startsWith('tv-')&&!id.startsWith('bd-')&&!id.startsWith('hd-'))taskIds.push(id);
  });
  if(wrTargets.length&&typeof _wrBulkDelete==='function')_wrBulkDelete(wrTargets);
  if(!taskIds.length&&!shopIds.length&&!pupIds.length&&!vidIds.length){selectedTasks.clear();applySelHighlight();return;}
  const taskCopies=taskIds.map(id=>st.tasks.find(x=>String(x.id)===id)).filter(Boolean).map(t=>({...t}));
  const shopCopies=shopIds.map(id=>st.shopping.find(x=>String(x.id)===id)).filter(Boolean).map(s=>({...s}));
  const pupCopies=pupIds.map(id=>(st.pupSessions||[]).find(x=>String(x.id)===id)).filter(Boolean).map(p=>({...p}));
  const vidPrevMap=_vidDayMap();
  const vidPrev=vidIds.map(id=>({id,ds:vidPrevMap[id]}));
  st.tasks=st.tasks.filter(t=>!taskIds.includes(String(t.id)));
  st.shopping=st.shopping.filter(s=>!shopIds.includes(String(s.id)));
  st.pupSessions=(st.pupSessions||[]).filter(p=>!pupIds.includes(String(p.id)));
  const vm=_vidDayMap();vidIds.forEach(id=>delete vm[id]);_vidDayMapSet(vm);
  selectedTasks.clear();save();renderAll();
  const total=taskIds.length+shopIds.length+pupIds.length+vidIds.length;
  pushUndo(()=>{
    taskCopies.forEach(c=>st.tasks.push(c));
    shopCopies.forEach(c=>st.shopping.push(c));
    pupCopies.forEach(c=>{if(!st.pupSessions)st.pupSessions=[];st.pupSessions.push(c);});
    const vm2=_vidDayMap();vidPrev.forEach(({id,ds})=>{if(ds)vm2[id]=ds;});_vidDayMapSet(vm2);
    save();renderAll();
    taskCopies.forEach(c=>sbReq('POST','tasks',{name:c.name,category:c.category,due_date:c.due_date,done:c.done,important:c.important}));
    shopCopies.forEach(c=>sbReq('POST','shopping_list',{name:c.name,store:c.store,done:c.done,due_date:c.due_date,shop_order:c.shop_order}));
    pupCopies.forEach(c=>sbReqSilent('POST','pup_skill_sessions',{skill_id:c.skill_id,day_date:c.day_date,done:c.done},''));
  },'Deleted '+total+' item'+(total>1?'s':''));
  taskIds.forEach(id=>sbReq('DELETE','tasks',null,`?id=eq.${id}`));
  shopIds.forEach(id=>sbReq('DELETE','shopping_list',null,`?id=eq.${id}`));
  pupIds.forEach(id=>sbReqSilent('DELETE','pup_skill_sessions',null,`?id=eq.${id}`));
}
function dropOnTodayList(e){
  if(_todDragRowId)return _dropReorderToday(e);
  if(!dragId)return;
  e.preventDefault();
  document.getElementById('todList').classList.remove('drop-here');
  const ds=d2s(getDayDate(dayOff));
  if(dragId.startsWith('wrrule::')){
    const ruleId=dragId.split('::')[1];
    const wkKey=getWkKey(wkOff);
    const _isMultiWR=(selectedTasks.has('wrrule-'+ruleId)||selectedTasks.has('wrrule-virt-'+ruleId))&&selectedTasks.size>1;
    const _wrMoveIds=_isMultiWR?[...selectedTasks].filter(sid=>sid.startsWith('wrrule-')||sid.startsWith('wrrule-virt-')).map(sid=>sid.replace('wrrule-virt-','').replace('wrrule-','')):[ruleId];
    const _wrMoves=_wrMoveIds.map(rid=>{const r=st.wrRules.find(x=>String(x.id)===String(rid));return r?{r,rid,prev:r._dateOverrides?.[wkKey]}:null;}).filter(Boolean);
    _wrMoves.forEach(({r})=>{if(!r._dateOverrides)r._dateOverrides={};r._dateOverrides[wkKey]=ds;});
    dragId=null;save();renderAll();
    _wrMoves.forEach(({r,rid})=>sbReq('PATCH','wr_recurring_rules',{date_overrides:r._dateOverrides},`?id=eq.${rid}`));
    pushUndo(()=>{_wrMoves.forEach(({r,rid,prev})=>{if(!r._dateOverrides)r._dateOverrides={};if(prev)r._dateOverrides[wkKey]=prev;else delete r._dateOverrides[wkKey];sbReq('PATCH','wr_recurring_rules',{date_overrides:r._dateOverrides},`?id=eq.${rid}`);});save();renderAll();},'Assigned WR task to today');
    dragId=null;return;
  }
  if(dragId.startsWith('wrec::')||dragId.startsWith('rec::')){
    const _tdParts=dragId.split('::');const recId=_tdParts[1];
    const _tdSrcWk=dragId.startsWith('wrec::')?(_tdParts[2]||''):(_tdParts[3]||'');
    const r=st.recurring.find(x=>String(x.id)===String(recId));
    if(r){
      const wkKey=_tdSrcWk||getWkKey(wkOff);
      if(!r._dateOverrides)r._dateOverrides={};
      const prev=r._dateOverrides[wkKey];
      r._dateOverrides[wkKey]=ds;
      dragId=null;save();renderAll();
      sbReq('PATCH','wr_recurring_rules',{date_overrides:r._dateOverrides},recQs(r.id));
      pushUndo(()=>{
        if(prev)r._dateOverrides[wkKey]=prev;else delete r._dateOverrides[wkKey];
        save();renderAll();sbReq('PATCH','wr_recurring_rules',{date_overrides:r._dateOverrides},recQs(r.id));
      },'Assigned recurring to today');
    }
    dragId=null;return;
  }
  if(dragId.startsWith('shop::')){
    const shopId=dragId.split('::')[1];
    const _isMultiShop=selectedTasks.has('shop-cal-'+shopId)&&selectedTasks.size>1;
    const _shopMoveIds=_isMultiShop?[...selectedTasks].filter(sid=>sid.startsWith('shop-cal-')).map(sid=>sid.replace('shop-cal-','')):[shopId];
    const _shopMoves=_shopMoveIds.map(sid=>{const s=st.shopping.find(x=>String(x.id)===String(sid));return s?{s,prev:s.due_date,prevOrder:s.shop_order}:null;}).filter(Boolean);
    if(_shopMoves.length){
      const newOrder=_shopTopOrder(_shopMoves[0].s);
      _shopMoves.forEach(({s},i)=>{s.due_date=ds;s.shop_order=newOrder-i;});
      dragId=null;save();renderAll();
      _shopMoves.forEach(({s})=>sbReq('PATCH','shopping_list',{due_date:ds,shop_order:s.shop_order},`?id=eq.${s.id}`));
      pushUndo(()=>{_shopMoves.forEach(({s,prev,prevOrder})=>{s.due_date=prev;s.shop_order=prevOrder;sbReq('PATCH','shopping_list',{due_date:prev||null,shop_order:prevOrder??null},`?id=eq.${s.id}`);});save();renderAll();},'Assigned shopping to today');
    }
    dragId=null;return;
  }
  // Video dragged onto today
  if(dragId.startsWith('vid::')){
    const vidId=dragId.split('::')[1];
    _vidAssignToDay(vidId,ds);
    dragId=null;return;
  }
  if(dragId.startsWith('vidstep::')){
    const parts=dragId.split('::');
    _vidStepAssignToDay(parts[1],parts[2],ds,parts[3]||null);dragId=null;return;
  }
  if(dragId.startsWith('fin-cancel::')){dragId=null;return;}
}

// ── Shop overview ──────────────────────────────────────────────────────────────
function _shopTopOrder(s){const orders=st.shopping.filter(x=>String(x.id)!==String(s.id)&&x.shop_order!=null).map(x=>x.shop_order);return orders.length?Math.min(...orders)-1:0;}
// New item's shop_order: top of the manual (non-calendar) tier — NOT necessarily the global min,
// since calendar items sort by due_date regardless of their own shop_order (see _shopOvSort), so
// a brand-new item just needs to beat every other manual-order item, not the calendar ones too.
function _shopNewOrder(){const orders=st.shopping.filter(x=>x.shop_order!=null).map(x=>x.shop_order);return orders.length?Math.min(...orders)-1:0;}
// Tiered sort (2026-09-11, explicit user request): on-calendar items (due_date set) always float
// to the top, soonest date first; everything else keeps the old manual-order-only behavior below
// that, so new items (which get _shopNewOrder(), the top of THIS tier) land right under the
// calendar items and above older manual-order items. This reverses the earlier "due_date is not a
// sort boundary" decision (see rules/pages.md) — that revert was about due_date silently
// interleaving with manual order card-by-card; a hard boolean tier (on-calendar vs not) doesn't
// have that problem since manual order still fully controls ordering within each tier.
function _shopOvSort(arr){
  return[...arr].sort((x,y)=>{
    const xCal=!!x.due_date,yCal=!!y.due_date;
    if(xCal!==yCal)return xCal?-1:1;
    if(xCal&&yCal){const c=(x.due_date||'').localeCompare(y.due_date||'');if(c)return c;}
    return(x.shop_order??9999)-(y.shop_order??9999);
  });
}
// ── Videos on Overview ────────────────────────────────────────────────────────
// Manual per-day task order (Today list drag-reorder, mirrored into the weekly cal day columns —
// both render through sortTasksForDay). {ds:[id,...]}, localStorage-backed like _vidDayMap.
function _dayOrder(){try{return JSON.parse(localStorage._dayOrder||'{}');}catch(e){return{};}}
function _dayOrderSet(m){localStorage._dayOrder=JSON.stringify(m);}
// Clears manual reorder for one day, reverting it to the default done/overdue/important/type sort.
function _resetDayOrder(ds){
  const m=_dayOrder();
  const prev=m[ds]?[...m[ds]]:null;
  if(!prev||!prev.length)return;
  delete m[ds];_dayOrderSet(m);
  save();renderAll();
  pushUndo(()=>{const m2=_dayOrder();m2[ds]=prev;_dayOrderSet(m2);renderAll();},'Reset sort order');
}
function _vidDayMap(){try{return JSON.parse(localStorage._vidDayMap||'{}');}catch(e){return{};}}
function _vidDayMapSet(m){localStorage._vidDayMap=JSON.stringify(m);}
// Video step → day map: key="vidId::stepName", value={ds,done}
function _vidStepDayMap(){try{return JSON.parse(localStorage._vidStepDayMap||'{}');}catch(e){return{};}}
function _vidStepDayMapSet(m){localStorage._vidStepDayMap=JSON.stringify(m);}
// Deleting or demoting-to-idea a video should remove its stage tasks (Build/VO/Cut/etc) from the
// weekly view and timeblock grid, not just rely on every render path remembering to filter by
// is_deleted/status — called from delVideo, _vidOvBulkDelete, _vidOvDemote, _vidOvBulkDemote.
// Returns a snapshot so the caller's pushUndo can restore it via _vidStepCleanupRestore.
function _vidStepCleanupForVideo(vidId){
  const vid=String(vidId);
  const m=_vidStepDayMap();
  const removedMapKeys={};
  let changed=false;
  Object.keys(m).forEach(key=>{if(key.startsWith(vid+'::')){removedMapKeys[key]=m[key];delete m[key];changed=true;}});
  if(changed)_vidStepDayMapSet(m);
  const removedBlocks=(st.blocks||[]).filter(bl=>String(bl._vidStepVid)===vid);
  if(removedBlocks.length){
    removedBlocks.forEach(bl=>{if(typeof sbDeleteBlock==='function')sbDeleteBlock(bl.id);});
    st.blocks=st.blocks.filter(bl=>String(bl._vidStepVid)!==vid);
  }
  return{removedMapKeys,removedBlocks};
}
function _vidStepCleanupRestore(snapshot){
  if(!snapshot)return;
  if(Object.keys(snapshot.removedMapKeys).length){
    const m=_vidStepDayMap();
    Object.entries(snapshot.removedMapKeys).forEach(([k,v])=>{m[k]=v;});
    _vidStepDayMapSet(m);
  }
  snapshot.removedBlocks.forEach(bl=>{
    if(!st.blocks.find(x=>x.id===bl.id)){st.blocks.push(bl);if(typeof sbSaveBlock==='function')sbSaveBlock(bl);}
  });
}
const _VID_STEP_LABELS={step_build:'Build',step_vo:'VO',step_cut:'Cut',step_thumbnail:'Th',step_description:'Des'};
function _vidStepReconstructBlocks(){
  const m=_vidStepDayMap();let mapChanged=false;
  // 0. Fix vidstep blocks with missing start_minutes — assign default instead of deleting
  const _minSm=HOURS[0]*60;
  const _defaultSm=8*60;// 8am
  for(let i=st.blocks.length-1;i>=0;i--){
    const bl=st.blocks[i];
    if(bl._vidStepVid&&bl._vidStepName&&bl.sm<_minSm){
      console.warn('[vidstep] Block with sm='+bl.sm+' fixed to default:',bl.title,bl.ds);
      bl.sm=_defaultSm;sbUpdateBlock(bl.id,{start_minutes:_defaultSm});
    }
  }
  // 1. Tag untagged video blocks with vidstep metadata
  (st.blocks||[]).filter(bl=>!bl._vidStepVid&&bl.cat==='Videos'&&!bl._vidId).forEach(bl=>{
    for(const [key] of Object.entries(m)){
      const [vid,step]=key.split('::');
      const v=(st.videos||[]).find(x=>String(x.id)===vid&&!x.is_deleted);
      if(!v)continue;
      const lbl=(_VID_STEP_LABELS[step]||step.replace('step_',''))+': '+(v.topic||v.title);
      if(bl.title===lbl){bl._vidStepVid=vid;bl._vidStepName=step;sbUpdateBlock(bl.id,{vid_id:vid,rec_id:step});break;}
    }
  });
  // 2. Ensure map entries exist for any vidstep blocks on today
  // For multi-day steps (Build/VO/Cut), only create if no entry exists — don't move existing entries to today
  const todayDs=d2s(new Date());
  const seen=new Set();
  (st.blocks||[]).filter(bl=>bl._vidStepVid&&bl._vidStepName&&bl.ds===todayDs).forEach(bl=>{
    const key=bl._vidStepVid+'::'+bl._vidStepName;
    if(seen.has(key))return;seen.add(key);
    const isMulti=bl._vidStepName!=='step_thumbnail'&&bl._vidStepName!=='step_description';
    if(isMulti){
      // Multi-day: only create entry if none exists (don't overwrite — preserves overdue on original day)
      if(!m[key]){m[key]={ds:todayDs,done:false};mapChanged=true;}
    } else {
      // Single-day (Th/Des): always sync daymap to today
      if(!m[key]||m[key].ds!==todayDs){m[key]={ds:todayDs,done:m[key]?m[key].done:false};mapChanged=true;}
    }
  });
  if(mapChanged)_vidStepDayMapSet(m);
}
function _vidStepAssignToDay(vidId,step,ds,srcDay){
  _vidStepReconstructBlocks();
  const m=_vidStepDayMap();const key=vidId+'::'+step;
  const prev=m[key]||null;
  const prevDs=prev?prev.ds:null;
  // The instance being moved: explicit srcDay (per-day drag) or the daymap primary
  const moveFrom=srcDay||prevDs;
  // Guard: already on this day (primary or extraDays)
  if(prevDs===ds){showToast('Already on this day','#e67e22',1500);return;}
  if(prev&&prev.extraDays&&prev.extraDays.includes(ds)){showToast('Already on this day','#e67e22',1500);return;}
  // Fresh drag (no srcDay) of a multi-day stage already on the calendar → add another instance, don't move
  if(!srcDay&&prev&&step!=='step_thumbnail'&&step!=='step_description'){_vidStepAssignExtraDay(vidId,step,ds);return;}
  if(srcDay&&prev&&prevDs!==srcDay){
    // Moving a non-primary instance: swap its extraDay, leave primary untouched
    const ne={...prev,extraDays:(prev.extraDays||[]).filter(d=>d!==srcDay)};
    if(ne.ds!==ds&&!ne.extraDays.includes(ds))ne.extraDays.push(ds);
    if(!ne.extraDays.length)delete ne.extraDays;
    if(prev.doneDays)ne.doneDays={...prev.doneDays};
    _vidStepMoveDoneDay(ne,srcDay,ds);
    m[key]=ne;
  } else {
    const ne={ds,done:prev?prev.done:false};
    if(prev&&prev.extraDays){const ex=prev.extraDays.filter(d=>d!==ds);if(ex.length)ne.extraDays=ex;}
    if(prev&&prev.doneDays)ne.doneDays={...prev.doneDays};
    if(moveFrom)_vidStepMoveDoneDay(ne,moveFrom,ds);
    m[key]=ne;
  }
  _vidStepDayMapSet(m);
  // Move timeblock blocks from the moved instance's day only
  const movedIds=[];
  if(moveFrom&&moveFrom!==ds){
    (st.blocks||[]).filter(bl=>String(bl._vidStepVid)===String(vidId)&&bl._vidStepName===step&&bl.ds===moveFrom).forEach(bl=>{
      movedIds.push(bl.id);bl.ds=ds;sbUpdateBlock(bl.id,{day_date:ds});
    });
  }
  save();renderAll();if(document.getElementById('tbGrid'))renderDayTB();
  const panel=document.getElementById('vidOvPanel');if(panel&&panel.style.display==='block')_renderVidOvMenu();
  pushUndo(()=>{_vidStepReconstructBlocks();const m2=_vidStepDayMap();if(prev)m2[key]=prev;else delete m2[key];_vidStepDayMapSet(m2);movedIds.forEach(id=>{const bl=st.blocks.find(x=>x.id===id);if(bl){bl.ds=moveFrom;sbUpdateBlock(bl.id,{day_date:moveFrom});}});save();renderAll();if(document.getElementById('tbGrid'))renderDayTB();const p2=document.getElementById('vidOvPanel');if(p2&&p2.style.display==='block')_renderVidOvMenu();},'Moved step');
}
function _vidStepToggleDone(vidId,step,checked,_fromTB,forDay){
  _vidStepReconstructBlocks();
  const m=_vidStepDayMap();const key=vidId+'::'+step;
  // Ensure daymap entry exists if blocks exist (paste may have skipped creating one)
  if(!m[key]){
    const anyBlock=(st.blocks||[]).find(bl=>String(bl._vidStepVid)===String(vidId)&&bl._vidStepName===step);
    if(!anyBlock)return;
    m[key]={ds:anyBlock.ds,done:false};
  }
  // Save previous state for undo
  const _prevMapDone=m[key].done;
  const _prevDoneDays=m[key].doneDays?JSON.parse(JSON.stringify(m[key].doneDays)):null;
  const _prevBlockStates=(st.blocks||[]).filter(bl=>String(bl._vidStepVid)===String(vidId)&&bl._vidStepName===step).map(bl=>({id:bl.id,done:bl._done}));
  // For Build/VO/Cut, done flag tracks whether ALL instances (TB blocks + calendar-only days) are done
  const _allInstanceDays=()=>{
    const days=new Set();
    if(m[key].ds)days.add(m[key].ds);
    (m[key].extraDays||[]).forEach(d=>days.add(d));
    (st.blocks||[]).filter(bl=>String(bl._vidStepVid)===String(vidId)&&bl._vidStepName===step).forEach(bl=>days.add(bl.ds));
    return[...days];
  };
  const _stageAllDone=()=>{const days=_allInstanceDays();return days.length>0&&days.every(d=>_vidStepComputeDone(vidId,step,d,m[key]));};
  if(step!=='step_thumbnail'&&step!=='step_description'){
    if(_fromTB){
      // Called from TB checkbox — block already toggled, just check if all instances are done
      m[key].done=_stageAllDone();
    } else if(forDay){
      // Called from today/weekly list with day scope — only toggle blocks for that day
      const dayBlocks=(st.blocks||[]).filter(bl=>String(bl._vidStepVid)===String(vidId)&&bl._vidStepName===step&&bl.ds===forDay);
      dayBlocks.forEach(bl=>{if(bl._done!==checked){bl._done=checked;sbUpdateBlock(bl.id,{done:checked});}});
      // Block-less day (calendar-only instance): store per-day done in daymap doneDays
      if(!dayBlocks.length){
        if(!m[key].doneDays)m[key].doneDays={};
        if(checked)m[key].doneDays[forDay]=true;else delete m[key].doneDays[forDay];
        if(!Object.keys(m[key].doneDays).length)delete m[key].doneDays;
      }
      // Update daymap done: all instances (blocks + calendar-only days) must be done
      m[key].done=_stageAllDone();
    } else {
      // Called from today/weekly list without day scope — mark ALL instances to match
      const stageBlocks=(st.blocks||[]).filter(bl=>String(bl._vidStepVid)===String(vidId)&&bl._vidStepName===step);
      stageBlocks.forEach(bl=>{if(bl._done!==checked){bl._done=checked;sbUpdateBlock(bl.id,{done:checked});}});
      const _blockDays=new Set(stageBlocks.map(bl=>bl.ds));
      _allInstanceDays().filter(d=>!_blockDays.has(d)).forEach(d=>{
        if(!m[key].doneDays)m[key].doneDays={};
        if(checked)m[key].doneDays[d]=true;else delete m[key].doneDays[d];
      });
      if(m[key].doneDays&&!Object.keys(m[key].doneDays).length)delete m[key].doneDays;
      m[key].done=checked;
    }
  } else {
    m[key].done=checked;
  }
  _vidStepDayMapSet(m);
  // Thumbnail & Description sync to actual video stage
  if(step==='step_thumbnail'||step==='step_description'){
    const v=(st.videos||[]).find(x=>String(x.id)===String(vidId));
    if(v){v[step]=checked?'done':'not_started';sbReqSilent('PATCH','videos',{[step]:v[step]},`?id=eq.${v.id}`);}
    // Also sync timeblock block done state
    const stBlk=(st.blocks||[]).find(bl=>String(bl._vidStepVid)===String(vidId)&&bl._vidStepName===step);
    if(stBlk){stBlk._done=checked;sbUpdateBlock(stBlk.id,{done:checked});}
  }
  // Sync core-step completion to the video record + prompt for post date when all stages finish
  let _promptPostDateVid=false,_prevVidStatus=null,_prevVidStepVal=null;
  const _coreList=typeof VID_STEPS_CORE!=='undefined'?VID_STEPS_CORE:['step_build','step_vo','step_cut','step_thumbnail','step_description'];
  const _vRec=(st.videos||[]).find(x=>String(x.id)===String(vidId));
  if(_vRec&&_coreList.includes(step)&&_vRec[step]!=='na'){
    _prevVidStatus=_vRec.status;_prevVidStepVal=_vRec[step];
    const _stageNowDone=m[key]?!!m[key].done:checked;
    // Build/VO/Cut: mirror overall stage completion onto the video record (Th/Des synced above)
    if(step!=='step_thumbnail'&&step!=='step_description'){
      const _nv=_stageNowDone?'done':'not_started';
      if(_vRec[step]!==_nv){_vRec[step]=_nv;sbReqSilent('PATCH','videos',{[step]:_nv},`?id=eq.${_vRec.id}`);}
    }
    // A core step counts as done if the record says so, or (Build/VO/Cut) the day-map stage is complete.
    // Build/VO/Cut completed earlier via the overview only set the day-map flag, never the record.
    const _stepDone=s=>{
      if(_vRec[s]==='done'||_vRec[s]==='na')return true;
      if(s==='step_thumbnail'||s==='step_description')return false;
      const e=m[vidId+'::'+s];return !!(e&&e.done);
    };
    const _coreDone=_coreList.every(_stepDone);
    // Backfill the record so v.step_* is consistent everywhere (percentages, videos page, publish)
    if(_stageNowDone&&_coreDone){
      _coreList.forEach(s=>{if(s!=='step_thumbnail'&&s!=='step_description'&&_vRec[s]!=='na'&&_vRec[s]!=='done'){_vRec[s]='done';sbReqSilent('PATCH','videos',{[s]:'done'},`?id=eq.${_vRec.id}`);}});
    }
    const _tabReq=_vRec.step_tableau_public&&_vRec.step_tableau_public!=='na'&&_vRec.step_tableau_public!=='done';
    if(_stageNowDone&&_coreDone){
      const _needsLink=_tabReq&&!_vRec.youtube_url;
      if(!_vRec.post_date||_needsLink){_promptPostDateVid=true;}
      else if(_vRec.status!=='published'&&_vRec.topic&&_vRec.title){
        _vRec.status='published';sbReqSilent('PATCH','videos',{status:'published'},`?id=eq.${_vRec.id}`);
        if(_tabReq&&typeof _vidCreateTabUpTask==='function')_vidCreateTabUpTask(vidId,_vRec.post_date);
      }
    } else if(!_coreDone&&_vRec.status==='published'){
      _vRec.status='in_progress';sbReqSilent('PATCH','videos',{status:'in_progress'},`?id=eq.${_vRec.id}`);
      if(typeof _vidDeleteTabTask==='function')_vidDeleteTabTask(vidId);
    }
  }
  save();renderAll();if(document.getElementById('tbGrid'))renderDayTB();
  if(_promptPostDateVid&&typeof _vidPromptPostDate==='function')_vidPromptPostDate(vidId);
  const panel=document.getElementById('vidOvPanel');if(panel&&panel.style.display==='block')_renderVidOvMenu();
  if(_vidOvAllOpen)_vidOvRenderAll();
  // Push undo (skip if called from TB — TB handler pushes its own undo)
  if(!_fromTB){
    const _undoVidStep=step,_undoVidId=vidId,_undoChecked=checked;
    pushUndo(()=>{
      const m2=_vidStepDayMap();if(m2[key]){m2[key].done=_prevMapDone;if(_prevDoneDays)m2[key].doneDays=_prevDoneDays;else delete m2[key].doneDays;_vidStepDayMapSet(m2);}
      _prevBlockStates.forEach(s=>{const bl=st.blocks.find(x=>x.id===s.id);if(bl){bl._done=s.done;sbUpdateBlock(bl.id,{done:s.done});}});
      if(_undoVidStep==='step_thumbnail'||_undoVidStep==='step_description'){
        const v2=(st.videos||[]).find(x=>String(x.id)===String(_undoVidId));
        if(v2){v2[_undoVidStep]=_undoChecked?'not_started':'done';sbReqSilent('PATCH','videos',{[_undoVidStep]:v2[_undoVidStep]},`?id=eq.${v2.id}`);}
      }
      // Restore video-record step value (Build/VO/Cut) + status changed by the core-done sync
      const v3=(st.videos||[]).find(x=>String(x.id)===String(_undoVidId));
      if(v3){
        if(_undoVidStep!=='step_thumbnail'&&_undoVidStep!=='step_description'&&_prevVidStepVal!=null&&v3[_undoVidStep]!==_prevVidStepVal){v3[_undoVidStep]=_prevVidStepVal;sbReqSilent('PATCH','videos',{[_undoVidStep]:_prevVidStepVal},`?id=eq.${v3.id}`);}
        if(_prevVidStatus!=null&&v3.status!==_prevVidStatus){v3.status=_prevVidStatus;sbReqSilent('PATCH','videos',{status:_prevVidStatus},`?id=eq.${v3.id}`);}
      }
      save();renderAll();if(document.getElementById('tbGrid'))renderDayTB();
    },'Step toggle');
  }
}
function _vidStepAssignExtraDay(vidId,step,ds){
  const m=_vidStepDayMap();const key=vidId+'::'+step;
  if(!m[key]){m[key]={ds,done:false};_vidStepDayMapSet(m);save();renderAll();if(document.getElementById('tbGrid'))renderDayTB();pushUndo(()=>{const m2=_vidStepDayMap();delete m2[key];_vidStepDayMapSet(m2);save();renderAll();if(document.getElementById('tbGrid'))renderDayTB();},'Assigned step');return;}
  const entry=m[key];
  if(entry.ds===ds)return;// already on this day
  if(!entry.extraDays)entry.extraDays=[];
  if(entry.extraDays.includes(ds))return;// already extra
  entry.extraDays.push(ds);_vidStepDayMapSet(m);
  save();renderAll();if(document.getElementById('tbGrid'))renderDayTB();
  const panel=document.getElementById('vidOvPanel');if(panel&&panel.style.display==='block')_renderVidOvMenu();
  pushUndo(()=>{const m2=_vidStepDayMap();const e2=m2[key];if(e2&&e2.extraDays){e2.extraDays=e2.extraDays.filter(d=>d!==ds);if(!e2.extraDays.length)delete e2.extraDays;_vidStepDayMapSet(m2);}save();renderAll();if(document.getElementById('tbGrid'))renderDayTB();},'Assigned step to day');
}
function _vidStepAddBlock(vidId,step,ds){
  const v=(st.videos||[]).find(x=>String(x.id)===String(vidId)&&!x.is_deleted);if(!v)return;
  const label=(_VID_STEP_LABELS[step]||step.replace('step_',''))+': '+(v.topic||v.title);
  const dur=(step==='step_build'||step==='step_vo'||step==='step_cut')?60:30;
  const now=new Date();const sm=Math.round((now.getHours()*60+now.getMinutes())/15)*15;
  const blk={id:crypto.randomUUID(),title:label,ds,sm,dur,cat:'Videos',_vidStepVid:String(vidId),_vidStepName:step};
  st.blocks.push(blk);sbSaveBlock(blk);
  // Ensure daymap has an entry if none exists (don't change existing);
  // a block now exists on this day, so block done-state takes over from doneDays
  const m=_vidStepDayMap();const key=vidId+'::'+step;
  if(!m[key]){m[key]={ds,done:false};_vidStepDayMapSet(m);}
  else if(m[key].doneDays&&m[key].doneDays[ds]!==undefined){_vidStepMoveDoneDay(m[key],ds,null);_vidStepDayMapSet(m);}
  save();renderAll();if(document.getElementById('tbGrid'))renderDayTB();
  pushUndo(()=>{st.blocks=st.blocks.filter(b=>b.id!==blk.id);sbDeleteBlock(blk.id);save();renderAll();if(document.getElementById('tbGrid'))renderDayTB();},'Added step block');
  return blk;
}
function _vidStepUnassign(vidId,step,forDay){
  const m=_vidStepDayMap();const key=vidId+'::'+step;
  const isMultiDay=step!=='step_thumbnail'&&step!=='step_description';
  // For Build/VO/Cut with forDay: only remove blocks for that day, keep other days
  if(isMultiDay&&forDay){
    const removedBlks=st.blocks.filter(bl=>String(bl._vidStepVid)===String(vidId)&&bl._vidStepName===step&&bl.ds===forDay);
    st.blocks=st.blocks.filter(bl=>!(String(bl._vidStepVid)===String(vidId)&&bl._vidStepName===step&&bl.ds===forDay));
    removedBlks.forEach(bl=>sbDeleteBlock(bl.id));
    // Also remove from extraDays + per-day done flag if present
    const prevMap=m[key]?JSON.parse(JSON.stringify(m[key])):null;
    if(m[key]&&m[key].extraDays){m[key].extraDays=m[key].extraDays.filter(d=>d!==forDay);if(!m[key].extraDays.length)delete m[key].extraDays;}
    if(m[key])_vidStepMoveDoneDay(m[key],forDay,null);
    // If daymap primary points to this day, reassign to another day with blocks/extraDays or remove
    if(m[key]&&m[key].ds===forDay){
      const otherBlock=st.blocks.find(bl=>String(bl._vidStepVid)===String(vidId)&&bl._vidStepName===step);
      const otherExtra=m[key].extraDays&&m[key].extraDays[0];
      if(otherBlock){m[key]={...m[key],ds:otherBlock.ds,done:!!otherBlock._done};}
      else if(otherExtra){m[key]={...m[key],ds:otherExtra};m[key].extraDays=m[key].extraDays.filter(d=>d!==otherExtra);if(!m[key].extraDays.length)delete m[key].extraDays;}
      else{delete m[key];}
    }
    _vidStepDayMapSet(m);
    save();renderAll();if(document.getElementById('tbGrid'))renderDayTB();
    const panel=document.getElementById('vidOvPanel');if(panel&&panel.style.display==='block')_renderVidOvMenu();
    const _mapChanged=JSON.stringify(prevMap)!==JSON.stringify(m[key]||null);
    if(removedBlks.length||_mapChanged)pushUndo(()=>{const m2=_vidStepDayMap();if(prevMap)m2[key]=prevMap;else delete m2[key];_vidStepDayMapSet(m2);removedBlks.forEach(bl=>{st.blocks.push(bl);sbSaveBlock(bl);});save();renderAll();if(document.getElementById('tbGrid'))renderDayTB();},'Removed step from day');
    return;
  }
  // Original behavior: remove ALL
  const prev=m[key]||null;delete m[key];_vidStepDayMapSet(m);
  const removedBlks=st.blocks.filter(bl=>String(bl._vidStepVid)===String(vidId)&&bl._vidStepName===step);
  st.blocks=st.blocks.filter(bl=>!(String(bl._vidStepVid)===String(vidId)&&bl._vidStepName===step));
  removedBlks.forEach(bl=>sbDeleteBlock(bl.id));
  save();renderAll();if(document.getElementById('tbGrid'))renderDayTB();
  const panel=document.getElementById('vidOvPanel');if(panel&&panel.style.display==='block')_renderVidOvMenu();
  if(prev||removedBlks.length)pushUndo(()=>{const m2=_vidStepDayMap();if(prev)m2[key]=prev;_vidStepDayMapSet(m2);removedBlks.forEach(bl=>{st.blocks.push(bl);sbSaveBlock(bl);});save();renderAll();if(document.getElementById('tbGrid'))renderDayTB();const p2=document.getElementById('vidOvPanel');if(p2&&p2.style.display==='block')_renderVidOvMenu();},'Removed step from calendar');
}
function _vidStepComputeDone(vidId,step,ds,mapEntry){
  // For Build/VO/Cut: check blocks for this specific day (independent per day);
  // block-less days (calendar-only instances) fall back to daymap doneDays[ds]
  // For Thumbnail/Description: use daymap done flag
  if(step!=='step_thumbnail'&&step!=='step_description'){
    const dayBlocks=(st.blocks||[]).filter(bl=>String(bl._vidStepVid)===String(vidId)&&bl._vidStepName===step&&bl.ds===ds);
    if(dayBlocks.length>0)return dayBlocks.every(bl=>bl._done);
    const e=mapEntry||_vidStepDayMap()[vidId+'::'+step];
    return !!(e&&e.doneDays&&e.doneDays[ds]);
  }
  return !!(mapEntry&&mapEntry.done);
}
// Carry a block-less day's done flag when an instance moves from one day to another
function _vidStepMoveDoneDay(e,from,to){
  if(!e||!e.doneDays||e.doneDays[from]===undefined)return;
  if(to&&to!==from)e.doneDays[to]=e.doneDays[from];
  delete e.doneDays[from];
  if(!Object.keys(e.doneDays).length)delete e.doneDays;
}
function _vidStepTasksForDayWithOverdue(todayDs){
  const m=_vidStepDayMap();const tasks=[];const seen=new Set();
  // 1. Steps from daymap (today or overdue) + extraDays
  Object.entries(m).forEach(([key,val])=>{
    const [vidId,step]=key.split('::');
    const v=(st.videos||[]).find(x=>String(x.id)===String(vidId)&&!x.is_deleted);if(!v)return;
    if(v[step]==='na')return;
    const label=_VID_STEP_LABELS[step]||step.replace('step_','');
    // Primary day
    if(val.ds<=todayDs){
      const isDone=v[step]==='done'||_vidStepComputeDone(vidId,step,val.ds,val);
      if(!(isDone&&val.ds<todayDs)){
        tasks.push({id:'vidstep-'+key.replace('::','-')+'-'+val.ds,name:label+': '+(v.topic||v.title),category:'Videos',due_date:val.ds,done:isDone,_vidId:vidId,_vidStep:step,_virtual:true,_type:'vidstep',_vidStepDay:val.ds});
        seen.add(key+'::'+val.ds);
      }
    }
    // Extra days (calendar-only, no TB block)
    if(val.extraDays){val.extraDays.forEach(ed=>{
      if(ed>todayDs)return;
      const dayKey=key+'::'+ed;if(seen.has(dayKey))return;
      const edDone=v[step]==='done'||_vidStepComputeDone(vidId,step,ed,null);
      if(edDone&&ed<todayDs)return;
      tasks.push({id:'vidstep-'+key.replace('::','-')+'-'+ed,name:label+': '+(v.topic||v.title),category:'Videos',due_date:ed,done:edDone,_vidId:vidId,_vidStep:step,_virtual:true,_type:'vidstep',_vidStepDay:ed});
      seen.add(dayKey);
    });}
  });
  // 2. Multi-day Build/VO/Cut blocks on other days (overdue past days + today) not covered by daymap
  const _isMultiStep=n=>n!=='step_thumbnail'&&n!=='step_description';
  (st.blocks||[]).filter(bl=>bl._vidStepVid&&bl._vidStepName&&bl.ds<=todayDs&&_isMultiStep(bl._vidStepName)).forEach(bl=>{
    const dayKey=bl._vidStepVid+'::'+bl._vidStepName+'::'+bl.ds;
    if(seen.has(dayKey))return;seen.add(dayKey);
    const v=(st.videos||[]).find(x=>String(x.id)===String(bl._vidStepVid)&&!x.is_deleted);if(!v)return;
    if(v[bl._vidStepName]==='na')return;
    const isDone=v[bl._vidStepName]==='done'||_vidStepComputeDone(bl._vidStepVid,bl._vidStepName,bl.ds,null);
    if(isDone&&bl.ds<todayDs)return;// done + overdue = hide from today
    const label=_VID_STEP_LABELS[bl._vidStepName]||bl._vidStepName.replace('step_','');
    tasks.push({id:'vidstep-'+bl._vidStepVid+'-'+bl._vidStepName+'-'+bl.ds,name:label+': '+(v.topic||v.title),category:'Videos',due_date:bl.ds,done:isDone,_vidId:bl._vidStepVid,_vidStep:bl._vidStepName,_virtual:true,_type:'vidstep',_vidStepDay:bl.ds});
  });
  return tasks;
}
function _vidStepTasksForDay(ds){
  const m=_vidStepDayMap();const tasks=[];const seen=new Set();
  // 1. Steps assigned to this day via daymap (primary + extraDays)
  Object.entries(m).forEach(([key,val])=>{
    const matchesPrimary=val.ds===ds;
    const matchesExtra=val.extraDays&&val.extraDays.includes(ds);
    if(!matchesPrimary&&!matchesExtra)return;
    const [vidId,step]=key.split('::');
    const v=(st.videos||[]).find(x=>String(x.id)===String(vidId)&&!x.is_deleted);if(!v)return;
    const label=_VID_STEP_LABELS[step]||step.replace('step_','');
    const isDone=v[step]==='done'||_vidStepComputeDone(vidId,step,ds,matchesPrimary?val:null);
    tasks.push({id:'vidstep-'+key.replace('::','-')+'-'+ds,name:label+': '+(v.topic||v.title),category:'Videos',due_date:ds,done:isDone,_vidId:vidId,_vidStep:step,_virtual:true,_type:'vidstep',_vidStepDay:ds});
    seen.add(key);
  });
  // 2. Steps that have TB blocks on this day but daymap points elsewhere (multi-day Build/VO/Cut)
  (st.blocks||[]).filter(bl=>bl._vidStepVid&&bl._vidStepName&&bl.ds===ds).forEach(bl=>{
    const key=bl._vidStepVid+'::'+bl._vidStepName;
    if(seen.has(key))return;seen.add(key);
    const v=(st.videos||[]).find(x=>String(x.id)===String(bl._vidStepVid)&&!x.is_deleted);if(!v)return;
    const step=bl._vidStepName;
    const label=_VID_STEP_LABELS[step]||step.replace('step_','');
    const isDone=v[step]==='done'||_vidStepComputeDone(bl._vidStepVid,step,ds,null);
    tasks.push({id:'vidstep-'+key.replace('::','-')+'-'+ds,name:label+': '+(v.topic||v.title),category:'Videos',due_date:ds,done:isDone,_vidId:bl._vidStepVid,_vidStep:step,_virtual:true,_type:'vidstep',_vidStepDay:ds});
  });
  return tasks;
}

let _vidOvTitleMode=false;
function _vidOvCloseTitleMode(){
  if(!_vidOvTitleMode)return;
  _vidOvTitleMode=false;
  const panel=document.getElementById('vidOvPanel');
  if(panel){const card=panel.parentElement;panel.style.right='0';panel.style.left='0';panel.style.width='';if(card){card.style.overflow='hidden';card.style.zIndex='';}}
  _renderVidOvMenu();
}
function _vidOvToggleTitleMode(){
  if(_vidOvTitleMode){_vidOvCloseTitleMode();return;}
  if(_vidOvAllOpen)_vidOvCloseAll();
  if(_vidCalOpen)_vidOvCloseCal();
  if(_vidOvAnOpen)_vidOvCloseAnalytics();
  _vidOvTitleMode=true;
  const panel=document.getElementById('vidOvPanel');
  if(panel){
    const card=panel.parentElement;
    // Position by explicit left/width in page coordinates (content-rect-based, see
    // _vidOvContentRect) instead of a `right` offset relative to the card's own edge — the card
    // sits inside .overview-cols, which centers itself with empty margin on each side once the
    // viewport is wider than its 1600px cap, so "card's left" isn't the same as the actual content
    // area's left; a right-offset computed against cardWidth alone silently inherited that gap and
    // undershot the true content width (2026-08-25 fix).
    const _cr=_vidOvContentRect();
    if(_cr){
      const cardRect=card.getBoundingClientRect();
      panel.style.left=(_cr.left-cardRect.left)+'px';
      panel.style.width=_cr.width+'px';
      panel.style.right='auto';
    }else{
      panel.style.right='-600px';
    }
    if(card){card.style.overflow='visible';card.style.zIndex='60';}
  }
  _renderVidOvMenu();
}
function _vidOvStartTitleEdit(el,vidId){
  if(el.querySelector('input'))return;
  const v=(st.videos||[]).find(x=>String(x.id)===String(vidId));if(!v)return;
  const prev=v.title||'';
  el.textContent='';
  const inp=document.createElement('input');
  inp.type='text';inp.value=prev;
  inp.style.cssText='width:100%;border:none;outline:1px solid rgba(14,165,233,.35);outline-offset:-1px;background:transparent;font-size:11px;color:var(--text);font-weight:500;padding:0 3px;border-radius:3px;font-family:inherit;height:12px;line-height:12px;box-sizing:border-box;margin:0';
  el.appendChild(inp);
  inp.focus();inp.select();
  const _commit=()=>{
    const val=inp.value.trim();
    if(inp._saved)return;inp._saved=true;
    el.textContent=val||'';el.style.color='var(--muted)';
    if(val!==prev){
      v.title=val;save();
      sbReqSilent('PATCH','videos',{title:val},`?id=eq.${vidId}`);
      pushUndo(()=>{v.title=prev;save();_renderVidOvMenu();sbReqSilent('PATCH','videos',{title:prev},`?id=eq.${vidId}`);},'Edit title');
    }
  };
  inp.addEventListener('keydown',e=>{
    if(e.key==='Enter'){e.preventDefault();e.stopPropagation();_commit();}
    if(e.key==='Escape'){e.stopPropagation();inp._saved=true;el.textContent=prev||'';}
    e.stopPropagation();
  });
  inp.addEventListener('blur',()=>setTimeout(_commit,80));
}
function _vidOvStartCommentEdit(el,vidId){
  if(el.querySelector('input'))return;
  const v=(st.videos||[]).find(x=>String(x.id)===String(vidId));if(!v)return;
  const prev=v.comment||'';
  el.textContent='';
  const inp=document.createElement('input');
  inp.type='text';inp.value=prev;
  inp.style.cssText='width:100%;border:none;outline:1px solid rgba(14,165,233,.35);outline-offset:-1px;background:transparent;font-size:11px;color:var(--text);font-weight:400;padding:0 3px;border-radius:3px;font-family:inherit;height:12px;line-height:12px;box-sizing:border-box;margin:0';
  el.appendChild(inp);
  inp.focus();inp.select();
  const _commit=()=>{
    const val=inp.value.trim();
    if(inp._saved)return;inp._saved=true;
    el.textContent=val||'';el.style.color='var(--muted)';
    if(val!==prev){
      v.comment=val;save();
      sbReqSilent('PATCH','videos',{comment:val},`?id=eq.${vidId}`);
      pushUndo(()=>{v.comment=prev;save();_renderVidOvMenu();sbReqSilent('PATCH','videos',{comment:prev},`?id=eq.${vidId}`);},'Edit comment');
    }
  };
  inp.addEventListener('keydown',e=>{
    if(e.key==='Enter'){e.preventDefault();e.stopPropagation();_commit();}
    if(e.key==='Escape'){e.stopPropagation();inp._saved=true;el.textContent=prev||'';}
    e.stopPropagation();
  });
  inp.addEventListener('blur',()=>setTimeout(_commit,80));
}
let _vidOvSelIdx=-1;
let _vidOvSelVid=null;
const _vidOvSelSet=new Set();
function _vidOvGetRows(){const p=document.getElementById('vidOvPanel');return p?Array.from(p.querySelectorAll('[data-vidrow]')):[]}
function _vidOvClickSelect(el,e){
  const rows=_vidOvGetRows();const idx=rows.indexOf(el);if(idx<0)return;
  const vid=el.dataset.vidrow||null;
  if(typeof _lastSelSurface!=='undefined')_lastSelSurface='vidOv';
  if(e&&e.shiftKey&&_vidOvSelIdx>=0){
    // Shift-click: range select
    const lo=Math.min(_vidOvSelIdx,idx),hi=Math.max(_vidOvSelIdx,idx);
    _vidOvSelSet.clear();
    for(let i=lo;i<=hi;i++){const r=rows[i];if(r&&r.dataset.vidrow)_vidOvSelSet.add(r.dataset.vidrow);}
    _vidOvSelIdx=idx;_vidOvSelVid=vid;
  }else if(e&&(e.metaKey||e.ctrlKey)){
    // Cmd-click: toggle in selection
    if(_vidOvSelSet.has(vid))_vidOvSelSet.delete(vid);else _vidOvSelSet.add(vid);
    _vidOvSelIdx=idx;_vidOvSelVid=vid;
  }else{
    if(_vidOvSelSet.size===1&&_vidOvSelSet.has(vid)){_vidOvSelSet.clear();_vidOvSelIdx=-1;_vidOvSelVid=null;}
    else{_vidOvSelSet.clear();_vidOvSelSet.add(vid);_vidOvSelIdx=idx;_vidOvSelVid=vid;}
  }
  _vidOvHighlight();if(typeof _vidCalHighlightChip==='function')_vidCalHighlightChip(_vidOvSelVid);
}
function _vidOvDeselect(e){if(!e.target.closest('[data-vidrow]')){_vidOvSelIdx=-1;_vidOvSelVid=null;_vidOvSelSet.clear();_vidOvHighlight();}}
function _vidOvHighlight(){const rows=_vidOvGetRows();rows.forEach(r=>{r.classList.toggle('vid-sel',_vidOvSelSet.has(r.dataset.vidrow));});if(typeof _vidCalHighlightChip==='function')_vidCalHighlightChip(_vidOvSelVid);_vidCrossSyncSel();}
// Echoes the Overview panel's video selection into every other view. The Today list, week/day
// timeblock chips, and calendar grid already highlight matching 'vid-ov-<id>'/'vidstep-<id>-<step>'
// entries for free via the app-wide selectedTasks/applySelHighlight system, so we just need to keep
// that Set in sync with _vidOvSelSet. The full Videos page and the All Videos panel aren't wired
// into that system, so they get a separate lightweight .vid-cross-sel outline instead.
function _vidCrossSyncSel(){
  if(typeof selectedTasks!=='undefined'){
    // Clear our own previous echo (both namespaces) before re-adding — never touches unrelated
    // task selections (blk-, wrec-, rec-virt-, etc).
    [...selectedTasks].forEach(id=>{if(id.startsWith('vid-ov-')||id.startsWith('vidstep-'))selectedTasks.delete(id);});
    const sMap=typeof _vidStepDayMap==='function'?_vidStepDayMap():{};
    _vidOvSelSet.forEach(vid=>{
      selectedTasks.add('vid-ov-'+vid);
      // Pending stage tasks for this video: applySelHighlight's .tb-block branch matches the
      // dateless 'vidstep-<vid>-<step>' form, while its .ti/.chip branch matches the exact rendered
      // id including the day ('vidstep-<vid>-<step>-<ds>') — add both forms for every step/day.
      Object.keys(sMap).forEach(key=>{
        if(!key.startsWith(vid+'::'))return;
        const step=key.split('::')[1];
        const e=sMap[key];if(!e)return;
        selectedTasks.add('vidstep-'+vid+'-'+step);
        [e.ds,...(e.extraDays||[])].filter(Boolean).forEach(ds=>selectedTasks.add('vidstep-'+vid+'-'+step+'-'+ds));
      });
    });
    if(typeof applySelHighlight==='function')applySelHighlight();
  }
  document.querySelectorAll('.vid-cross-sel').forEach(el=>el.classList.remove('vid-cross-sel'));
  const id=_vidOvSelVid;
  if(!id)return;
  document.querySelectorAll(`[data-vid="${id}"],[data-alldrag="${id}"]`).forEach(el=>el.classList.add('vid-cross-sel'));
}
// Reverse direction: a click elsewhere (Today list, week/day timeblock chips) that lands on a
// 'vid-ov-<id>' or 'vidstep-<id>-<step>[-<ds>]' entry in the shared selectedTasks set should also
// highlight that video in the Overview panel list, its calendar chip, and the Videos-page/All
// Videos-panel echo — called from the tail of applySelHighlight so it stays in lockstep with every
// selection change regardless of where it originated. Never touches selectedTasks itself (that
// would re-enter applySelHighlight from inside its own call).
function _vidOvSyncFromGlobalSel(){
  if(typeof selectedTasks==='undefined'||typeof _vidOvSelSet==='undefined')return;
  const vids=new Set();
  selectedTasks.forEach(id=>{
    if(id.startsWith('vid-ov-'))vids.add(id.replace('vid-ov-',''));
    else if(id.startsWith('vidstep-')){
      const m=id.replace('vidstep-','').match(/^(.+?)-step_/);
      if(m)vids.add(m[1]);
    }
  });
  const same=vids.size===_vidOvSelSet.size&&[...vids].every(v=>_vidOvSelSet.has(v));
  if(same)return;
  _vidOvSelSet.clear();vids.forEach(v=>_vidOvSelSet.add(v));
  _vidOvSelVid=vids.size?[...vids][vids.size-1]:null;
  const panel=document.getElementById('vidOvPanel');
  if(panel)panel.querySelectorAll('[data-vidrow]').forEach(r=>{r.classList.toggle('vid-sel',_vidOvSelSet.has(r.dataset.vidrow));});
  if(typeof _vidCalHighlightChip==='function')_vidCalHighlightChip(_vidOvSelVid);
  document.querySelectorAll('.vid-cross-sel').forEach(el=>el.classList.remove('vid-cross-sel'));
  if(_vidOvSelVid)document.querySelectorAll(`[data-vid="${_vidOvSelVid}"],[data-alldrag="${_vidOvSelVid}"]`).forEach(el=>el.classList.add('vid-cross-sel'));
}
function _vidOvRestoreSel(){
  if(!_vidOvSelVid&&!_vidOvSelSet.size)return;
  const rows=_vidOvGetRows();
  if(_vidOvSelVid){const idx=rows.findIndex(r=>r.dataset.vidrow===_vidOvSelVid);if(idx>=0)_vidOvSelIdx=idx;}
  _vidOvHighlight();
}
function _vidOvKeyNav(e){
  const panel=document.getElementById('vidOvPanel');
  if(!panel||panel.style.display!=='block')return false;
  // Bail on any typing target (input/select/textarea/contentEditable) BEFORE touching single-key
  // shortcuts below — this was missing entirely (2026-09-02 fix: typing "December" in the schedule's
  // month picker, or just typing into the search box, hit 't'/'e'/'n'/'b'/'l'/'m' as real shortcuts
  // here since nothing checked what had focus first, same class of bug the rest of the codebase
  // already guards against, e.g. the global 'd' dark-mode handler's `select:focus` check).
  const _vidOvTag=document.activeElement?.tagName;
  if(_vidOvTag==='INPUT'||_vidOvTag==='TEXTAREA'||_vidOvTag==='SELECT'||document.activeElement?.isContentEditable)return false;
  // T always works for toggling toolbox
  if(e.key==='t'&&!e.metaKey&&!e.ctrlKey&&!_vidCalOpen){e.preventDefault();_vidOvToggleAll();return true;}
  if(e.key==='e'&&!e.metaKey&&!e.ctrlKey&&!_vidCalOpen){e.preventDefault();_vidOvToggleTitleMode();return true;}
  if((e.key==='n'||e.key==='b')&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&!_vidCalOpen){e.preventDefault();_vidOvNewVideo('B');return true;}
  if(e.key==='l'&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&!_vidCalOpen){e.preventDefault();_vidOvNewVideo('L');return true;}
  // Was an unconditional `if(_vidOvAllOpen)return false;` — disabled ALL of this function's
  // remaining behavior (arrow nav, Cmd+↑/↓ reorder, Delete/Backspace, Enter, M) the moment the
  // All Videos toolbox was ALSO open, even when the user's actual selection/focus was still in
  // the main Up Next list (2026-09-28 bug report: "command up and down for reorder... not
  // working for up next when i have the toolbox pop up open as well"). The function already has
  // a more precise `_lastSelSurface==='vidOv'` check a few lines down, added later specifically
  // to answer "which list should this keypress act on" for exactly this kind of ambiguity — this
  // blanket bail predates that and was never removed, so it was silently overriding the more
  // correct check with a cruder one. Only bail here when the toolbox, not the main list, is
  // actually what the user was last interacting with; `_allKey` (the toolbox's own listener,
  // gated on its own `_voaSel`) still handles that case independently.
  if(_vidOvAllOpen&&_lastSelSurface!=='vidOv')return false;
  if(_vidCalOpen&&(e.key==='ArrowLeft'||e.key==='ArrowRight'))return false;
  const rows=_vidOvGetRows();if(!rows.length)return false;
  // Cmd+Up/Down: reorder videos — gated on _lastSelSurface same as plain Up/Down below, so a
  // leftover _vidOvSelSet from an earlier click into the popup doesn't hijack the reorder keystroke
  // away from the weekly view/today list when the user has since clicked a video/vidstep chip there
  // (2026-08-27 fix: this branch checked only _vidOvSelSet.size>0, so it always won for video/vidstep
  // items specifically — the exact case where the popup usually has a stale selection sitting around).
  if((e.metaKey||e.ctrlKey)&&(e.key==='ArrowUp'||e.key==='ArrowDown')&&_vidOvSelSet.size>0&&_lastSelSurface==='vidOv'){
    e.preventDefault();const dir=e.key==='ArrowUp'?-1:1;
    // Check if any selected is a child video
    const selIds=[..._vidOvSelSet];
    const firstSel=(st.videos||[]).find(v=>String(v.id)===selIds[0]&&!v.is_deleted);
    if(firstSel&&firstSel.video_type!=='B'&&firstSel.big_video_id){
      // Reorder children within parent
      const parentId=String(firstSel.big_video_id);
      const children=(st.videos||[]).filter(c=>!c.is_deleted&&String(c.big_video_id)===parentId&&c.status!=='published').sort((a,b)=>(a.vid_order??9999)-(b.vid_order??9999));
      children.forEach((c,i)=>{if(c.vid_order==null)c.vid_order=i;});
      const selChildIds=selIds.filter(id=>children.some(c=>String(c.id)===id));
      if(selChildIds.length){
        const prevOrders=children.map(c=>({id:c.id,ord:c.vid_order}));
        const idxs=selChildIds.map(id=>children.findIndex(c=>String(c.id)===id)).filter(i=>i>=0).sort((a,b)=>a-b);
        if(dir===-1&&idxs[0]>0){const above=children[idxs[0]-1];idxs.forEach(i=>{children[i].vid_order--;});above.vid_order=children[idxs[idxs.length-1]].vid_order+1;}
        else if(dir===1&&idxs[idxs.length-1]<children.length-1){const below=children[idxs[idxs.length-1]+1];idxs.forEach(i=>{children[i].vid_order++;});below.vid_order=children[idxs[0]].vid_order-1;}
        children.sort((a,b)=>(a.vid_order??9999)-(b.vid_order??9999));children.forEach((c,i)=>{c.vid_order=i;sbReqSilent('PATCH','videos',{vid_order:i},`?id=eq.${c.id}`);});
        save();_renderVidOvMenu();
        pushUndo(()=>{prevOrders.forEach(p=>{const c=(st.videos||[]).find(x=>String(x.id)===String(p.id));if(c){c.vid_order=p.ord;sbReqSilent('PATCH','videos',{vid_order:p.ord},`?id=eq.${p.id}`);}});save();_renderVidOvMenu();},'Reorder videos');
      }
    } else {
      // Reorder B videos — simple swap approach
      const bVids=(st.videos||[]).filter(v=>!v.is_deleted&&v.video_type==='B'&&v.status==='up_next').sort((a,b)=>(a.vid_order??9999)-(b.vid_order??9999));
      // Normalize vid_order for all B vids
      bVids.forEach((v,i)=>{v.vid_order=i;});
      const selBId=selIds[0];
      const idx=bVids.findIndex(v=>String(v.id)===selBId);
      if(idx>=0){
        const swapIdx=idx+dir;
        if(swapIdx>=0&&swapIdx<bVids.length){
          const prevOrders=bVids.map(v=>({id:v.id,ord:v.vid_order}));
          // Swap vid_order
          const tmp=bVids[idx].vid_order;bVids[idx].vid_order=bVids[swapIdx].vid_order;bVids[swapIdx].vid_order=tmp;
          bVids.forEach(v=>sbReqSilent('PATCH','videos',{vid_order:v.vid_order},`?id=eq.${v.id}`));
          // Carry each swapped B's children along with its new vid_order — see
          // _vidCarryChildrenOrder (only the two swapped B's actually changed order here, unlike
          // the drag path which renumbers every B).
          const childPrevOrders=[bVids[idx],bVids[swapIdx]].map(v=>({children:_vidCarryChildrenOrder(v.id,v.vid_order)}));
          save();_renderVidOvMenu();
          pushUndo(()=>{
            prevOrders.forEach(p=>{const v=(st.videos||[]).find(x=>String(x.id)===String(p.id));if(v){v.vid_order=p.ord;sbReqSilent('PATCH','videos',{vid_order:p.ord},`?id=eq.${p.id}`);}});
            childPrevOrders.forEach(({children})=>children.forEach(p=>{const c=(st.videos||[]).find(x=>String(x.id)===String(p.id));if(c){c.vid_order=p.ord;sbReqSilent('PATCH','videos',{vid_order:p.ord??null},`?id=eq.${p.id}`);}}));
            save();_renderVidOvMenu();
          },'Reorder videos');
        }
      }
    }
    return true;
  }
  // Plain Up/Down only navigates the panel's own list when IT was the last surface clicked —
  // otherwise (e.g. the user last clicked into the weekly view while the panel sat open beside it)
  // let the arrow key fall through to that surface's own nav instead of hijacking it here.
  if((e.key==='ArrowDown'||e.key==='ArrowUp')&&_lastSelSurface!=='vidOv')return false;
  if(e.key==='ArrowDown'){e.preventDefault();_vidOvSelIdx=Math.min(_vidOvSelIdx+1,rows.length-1);const nv=rows[_vidOvSelIdx]?.dataset.vidrow;if(e.shiftKey&&nv){_vidOvSelSet.add(nv);}else{_vidOvSelSet.clear();if(nv)_vidOvSelSet.add(nv);}_vidOvSelVid=nv||null;_vidOvHighlight();return true;}
  if(e.key==='ArrowUp'){e.preventDefault();_vidOvSelIdx=Math.max(_vidOvSelIdx-1,0);const nv=rows[_vidOvSelIdx]?.dataset.vidrow;if(e.shiftKey&&nv){_vidOvSelSet.add(nv);}else{_vidOvSelSet.clear();if(nv)_vidOvSelSet.add(nv);}_vidOvSelVid=nv||null;_vidOvHighlight();return true;}
  if((e.key==='Delete'||e.key==='Backspace')&&_vidOvSelSet.size>0){
    e.preventDefault();
    const ids=[..._vidOvSelSet];
    const row=rows.find(r=>_vidOvSelSet.has(r.dataset.vidrow));
    _vidOvShowActionMenu(ids,row||null);
    return true;
  }
  if(e.key==='Enter'&&_vidOvSelIdx>=0&&_vidOvSelIdx<rows.length){
    e.preventDefault();const vid=rows[_vidOvSelIdx].dataset.vidrow;
    if(typeof openVidEdit==='function')openVidEdit(vid);return true;
  }
  if(e.key==='m'||e.key==='M'){e.preventDefault();_vidOvToggleCal();return true;}
  return false;
}
function toggleVidOvMenu(){
  if(typeof closeAutoTBManager==='function')closeAutoTBManager();
  const panel=document.getElementById('vidOvPanel');
  if(!panel)return;
  if(panel.style.display==='block'){closeVidOvMenu();return;}
  _renderVidOvMenu();
  panel.style.display='block';
  requestAnimationFrame(()=>{requestAnimationFrame(()=>{panel.style.opacity='1';panel.style.transform='translateX(0)';});});
}
function closeVidOvMenu(){
  // Suppressed briefly while saving from the add/edit modal so the Save click doesn't also close the
  // toolbox (mirrors Enter, which doesn't trigger the stray close).
  if(window._vidOvSuppressClose)return;
  const panel=document.getElementById('vidOvPanel');
  if(!panel||panel.style.display==='none')return;
  _vidOvSelIdx=-1;
  if(_vidCalOpen)_vidOvCloseCal();
  if(_vidOvAllOpen)_vidOvCloseAll();
  if(_vidOvAnOpen)_vidOvCloseAnalytics();
  if(_vidOvTitleMode)_vidOvCloseTitleMode();
  panel.style.opacity='0';panel.style.transform='translateX(-12px)';
  setTimeout(()=>{panel.style.display='none';},250);
}
function _vidOvNewVideo(type,status){
  if(typeof openVidModal==='function'){
    openVidModal(type||'B');
    const _st=status||'up_next';
    const _ss=document.getElementById('vmStatus');
    if(_ss){_ss.value=_st;if(typeof _vidSetStatusDisplay==='function')_vidSetStatusDisplay(_st);}
  }
}
function _renderVidOvMenu(){
  const menu=document.getElementById('vidOvPanel');if(!menu)return;
  // Keep a published big visible while its group isn't fully complete (its smalls are still pending).
  // Standalone L (no big_video_id) is included here too since 2026-09-11 — it can sit directly in
  // up_next now instead of being forced back to idea. _vidOvMenuItem renders it as a plain top-level
  // row (no add-child button/children loop); the divider-insertion loop below marks the transition
  // from a Big group into these so they don't read as that group's children.
  let vids=(st.videos||[]).filter(v=>!v.is_deleted&&(v.video_type==='B'||!v.big_video_id)&&(v.status==='up_next'||(v.status==='published'&&!_vidGroupFullyComplete(v)))).sort((a,b)=>(a.vid_order??9999)-(b.vid_order??9999));
  if(window._vidOvFocusWk===undefined&&localStorage._vidOvFocusWk==='1')window._vidOvFocusWk=true;
  const _focusActive=!!window._vidOvFocusWk;
  // Focus mode: highlight (not filter) videos on calendar this week
  let _focusSet=null;
  if(_focusActive){
    _focusSet=new Set();
    const _wkStart=getWkKey(wkOff);
    const _wkEnd=d2s(new Date(new Date(_wkStart+'T00:00:00').getTime()+6*86400000));
    const _map=_vidDayMap();
    const _sMap=_vidStepDayMap();
    const _inWk=ds=>ds&&ds>=_wkStart&&ds<=_wkEnd;
    // A step only keeps a video "in focus" while it has an INCOMPLETE instance this week — not
    // whether the whole video/group is done. Check every day the step occupies this week (primary
    // `ds` plus any `extraDays` for multi-day steps) via the same done-check the overdue banner
    // uses, so e.g. finishing this week's Cut removes the highlight even though other weeks' steps
    // (or the group overall) aren't done — but adding a new instance for tomorrow brings it right
    // back (2026-08-25 fix: previously any presence in the week counted, done or not; a same-turn
    // attempt at whole-group completeness was too broad — reverted per explicit correction).
    const _vidHasStepInWk=vid=>{
      for(const k in _sMap){
        if(!k.startsWith(String(vid.id)+'::'))continue;
        const e=_sMap[k];if(!e)continue;
        const step=k.split('::')[1];
        // The video record's own v[step] is the authoritative "is this stage done" answer (it's what
        // the stage dots in the popup itself show) — a day-map scheduling entry can go stale and keep
        // reading not-done (e.g. `{ds,done:false}` with no doneDays, left over from before the stage
        // was completed some other way) even after the record says done. Trusting the day-map instance
        // over the record kept fully-published videos in focus forever (2026-09-01 fix).
        if(vid[step]==='done'||vid[step]==='na')continue;
        const days=[e.ds,...(e.extraDays||[])].filter(Boolean);
        for(const d of days){if(_inWk(d)&&!_vidStepComputeDone(vid.id,step,d,e))return true;}
      }
      return false;
    };
    // The video's own day-map slot / post_date only keep it in focus while NOT done — same "done
    // instance drops focus" rule _vidHasStepInWk already applies per-step. Without this, a video
    // whose calendar task or post_date fell earlier this week but is already published (or, for a
    // step-only checkbox video, past+complete) kept the yellow highlight all week regardless
    // (2026-08-27 fix — these two checks had no completion gate at all, unlike the step check).
    vids.forEach(vid=>{
      const sid=String(vid.id);
      const dayDs=_map[sid];
      const _done=vid.status==='published';
      if((!_done&&(_inWk(dayDs)||_inWk(vid.post_date)))||_vidHasStepInWk(vid))_focusSet.add(sid);
      (st.videos||[]).filter(c=>!c.is_deleted&&String(c.big_video_id)===sid).forEach(c=>{
        const csid=String(c.id);
        const cd=_map[csid];
        const _cDone=c.status==='published';
        if((!_cDone&&(_inWk(cd)||_inWk(c.post_date)))||_vidHasStepInWk(c)){_focusSet.add(sid);_focusSet.add(csid);}
      });
    });
  }
  const _moonColor=_focusActive?'#eab308':'var(--muted)';
  const _moonGlow=_focusActive?'filter:drop-shadow(0 0 4px rgba(234,179,8,.5))':'';
  const _ib='background:none;border:none;cursor:pointer;padding:0;display:flex;align-items:center;justify-content:center;width:20px;height:20px;flex-shrink:0';
  const _hdr=`<div class="tod-tb-header" style="position:relative"><button onclick="_vidOvToggleCal()" style="${_ib};color:${_vidCalOpen?'var(--accent)':'var(--muted)'}" title="Monthly schedule (M)"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg></button><button onclick="_vidOvToggleAll()" style="${_ib};color:${_vidOvAllOpen?'var(--accent)':'var(--muted)'}" title="All videos"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a1 1 0 000 1.4l1.6 1.6a1 1 0 001.4 0l3.77-3.77a6 6 0 01-7.94 7.94l-6.91 6.91a2.12 2.12 0 01-3-3l6.91-6.91a6 6 0 017.94-7.94l-3.76 3.76z"/></svg></button><button onclick="_vidOvToggleTitleMode()" style="${_ib};color:${_vidOvTitleMode?'var(--accent)':'var(--muted)'}" title="Edit titles"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg></button><button onclick="_vidOvNewVideo('B')" style="${_ib};color:var(--muted)" title="Add video (N)"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg></button><span style="flex:1;text-align:center;font-size:12px;font-weight:700;color:var(--text);letter-spacing:-.1px">Videos</span><button onclick="_vidOvToggleFocusWk()" style="${_ib};color:${_moonColor};${_moonGlow}" title="Focus this week"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z"/></svg></button><button onclick="_vidOvToggleAnalytics()" style="${_ib};color:${_vidOvAnOpen?'var(--accent)':'var(--muted)'}" title="Analytics"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg></button><button onclick="closeVidOvMenu();showPage('videos')" style="${_ib};color:var(--muted)" title="Go to Videos page"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg></button><button onclick="closeVidOvMenu()" style="${_ib};color:var(--muted)" title="Close"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="square" stroke-linejoin="round"><line x1="19" y1="5" x2="5" y2="19"/><line x1="5" y1="5" x2="19" y2="19"/></svg></button></div>`;
  if(!vids.length){
    const _empty='<div style="padding:30px;font-size:12px;color:var(--subtle);text-align:center">No videos to add</div>';
    const _listW=menu.dataset.calListW;
    const _extOpen0=_vidCalOpen||_vidOvAllOpen;
    const _embedId0=_vidCalOpen?'vidOvCalEmbed':'vidOvAllEmbed';
    menu.innerHTML=_hdr+(_extOpen0?`<div style="display:flex;align-items:stretch;height:calc(100% - 31px);min-height:0">${_listW?`<div style="width:${_listW};flex-shrink:0">${_empty}</div>`:`<div style="flex:1;min-width:0">${_empty}</div>`}<div id="${_embedId0}" style="flex:1;min-width:0;border-left:1px solid var(--border);display:flex;flex-direction:column;min-height:0;overflow:hidden"></div></div>`:_empty);
    if(_vidCalOpen)_vidOvRenderCal();else if(_vidOvAllOpen)_vidOvRenderAll();
    return;
  }
  const steps=typeof VID_STEPS_CORE!=='undefined'?VID_STEPS_CORE:(typeof VID_STEPS!=='undefined'?VID_STEPS:[]);
  const labels=typeof VID_STEP_LABELS!=='undefined'?VID_STEP_LABELS:{};
  const _calListW=(_vidCalOpen||_vidOvAllOpen)?menu.dataset.calListW:null;
  // dragover: an in-progress same-container reorder (_vidOvChildDrag/_vidOvBDrag) shows the
  // reorder-indicator line as usual; any other drag (foreign video, or nothing dragged yet) just
  // always accepts — a blank-space drop here now does something useful (see _vidOvUpNextDrop) rather
  // than needing to be gated/rejected (2026-09-14, replaces an earlier red-tint reject indicator).
  let listHtml=`<div id="vidOvContent" style="padding:4px 10px 0;${_calListW?`width:${_calListW};flex-shrink:0`:'flex:1;min-width:0'};min-height:0;overflow-y:auto" ondragover="event.preventDefault();if(_vidOvChildDrag||_vidOvBDrag)_vidOvDragIndicator(event)" ondragleave="_vidOvClearIndicator()" ondrop="_vidOvContentDrop(event)">`;
  // Column header row — [+btn 16px][name flex][stages+%][post 52px][x 18px]. height:26px matches the
  // In Progress/Ideas toolbox column headers (_vidOvRenderAll) so all three read as one synced header
  // row across the list + toolbox (2026-09-14).
  listHtml+='<div style="display:flex;align-items:center;padding:3px 19px 3px 6px;gap:5px;position:relative;height:26px;box-sizing:border-box">';
  // Add button lives far right (matching the In Progress/Ideas toolbox headers), same position:absolute
  // technique as the title-mode close button below — an in-flow flex item here would eat into the row's
  // width and shift the stage-dot columns out of alignment with the actual data rows (see that button's
  // own comment). Shares its right:0 slot; when title mode is also active it steps in to right:16px so
  // the two don't overlap (2026-09-14).
  listHtml+=`<button onclick="event.stopPropagation();if(typeof _vidOvNewVideo==='function')_vidOvNewVideo('B','up_next')" style="position:absolute;top:50%;right:${_vidOvTitleMode?'16px':'0'};transform:translateY(-50%);background:none;border:none;cursor:pointer;padding:0;width:14px;height:14px;display:flex;align-items:center;justify-content:center;color:var(--muted);flex-shrink:0" title="Add video to Up Next"><svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg></button>`;
  listHtml+='<span style="flex:1;min-width:0"></span>';
  listHtml+='<span style="flex-shrink:0;width:10px"></span>';
  if(_vidOvTitleMode)listHtml+='<span style="flex:1;min-width:0;font-size:9px;color:var(--muted);font-weight:700;line-height:12px">Title</span><span style="flex:1;min-width:0;font-size:9px;color:var(--muted);font-weight:700;line-height:12px">Comment</span>';
  listHtml+='<div style="display:flex;gap:0;flex-shrink:0;align-items:center">';
  listHtml+=steps.map(s=>`<div style="width:22px;text-align:center;font-size:9px;color:var(--muted);font-weight:700;flex-shrink:0">${(labels[s]||s).charAt(0)}</div>`).join('');
  listHtml+='</div>';
  listHtml+='<span style="width:28px;flex-shrink:0"></span>';
  listHtml+='<span style="width:14px;flex-shrink:0;margin-left:12px"></span>';
  // Close button is the LAST element in the row (flush right), same as the main popup's own close
  // button and the schedule header's — lining the three up vertically is what makes it read as
  // "closes only this sub-view" rather than another exit for the whole popup.
  // margin-right:-9px corrects for this row's wider 19px right padding (vs the main popup header's
  // 10px) so the button's right EDGE lands at the same 10px offset as the main close button and the
  // schedule's — verified by measuring both in an isolated test box at the real panel width.
  // position:absolute (not a flex sibling) so it takes zero space in the row — as an in-flow flex
  // item it was consuming space that data rows don't have, shifting this header's stage-dot columns
  // out of alignment with the actual per-video rows below it (2026-09-01 fix, found live: header's
  // stage-dot column measured 10px left of the data rows' until this was pulled out of flow).
  if(_vidOvTitleMode)listHtml+='<button onclick="_vidOvCloseTitleMode()" style="position:absolute;top:50%;right:0;transform:translateY(-50%);background:none;border:none;cursor:pointer;padding:0;width:12px;height:12px;display:flex;align-items:center;justify-content:center;color:var(--muted)" title="Close edit titles (doesn\'t close the videos popup)"><svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="square" stroke-linejoin="round"><line x1="19" y1="5" x2="5" y2="19"/><line x1="5" y1="5" x2="19" y2="19"/></svg></button>';
  listHtml+='</div>';

  // Divider before a standalone L that directly follows a Big's own row/children — makes clear it's
  // not part of the group above it, since both kinds now share this same top-level list (2026-09-11).
  let _prevWasBig=false;
  vids.forEach(v=>{
    if(v.video_type!=='B'&&_prevWasBig)listHtml+='<div style="height:1px;background:rgba(210,205,228,.3);margin:4px 6px"></div>';
    listHtml+=_vidOvMenuItem(v,steps,_focusSet);
    _prevWasBig=v.video_type==='B';
  });
  listHtml+='</div>';
  // When the calendar or all-videos toolbox is open it lives in a column beside the list, both
  // inside #vidOvPanel itself (extended further right — see _vidOvToggleCal/_vidOvToggleAll),
  // instead of a separate floating panel (2026-09-01: all-videos converted to match calendar's
  // existing in-place pattern, per explicit request — it used to float on top of the page).
  const _extOpen=_vidCalOpen||_vidOvAllOpen;
  const _embedId=_vidCalOpen?'vidOvCalEmbed':'vidOvAllEmbed';
  let html=_hdr;
  // Always wrap the list in the flex row (not just when the calendar/toolbox is also open) — #vidOvPanel
  // itself is plain display:block, so #vidOvContent's own inline flex:1 was a no-op without a flex
  // parent around it: the list only ever took its natural content height and left a dead zone below the
  // last row (down to the popup's actual bottom) with no drop handler on it at all. That's what made
  // "drag a small video to the blank space at the bottom to promote it" impossible whenever the list was
  // shorter than the popup — there was no real blank space inside #vidOvContent to drop onto (2026-09-15).
  html+=`<div style="display:flex;align-items:stretch;height:calc(100% - 31px);min-height:0">${listHtml}${_extOpen?`<div id="${_embedId}" style="flex:1;min-width:0;border-left:1px solid var(--border);display:flex;flex-direction:column;min-height:0;overflow:hidden"></div>`:''}</div>`;
  menu.innerHTML=html;
  // Insert zone hover delay
  menu.querySelectorAll('.vid-insert-zone').forEach(iz=>{
    let _izT=null;
    iz.addEventListener('mouseenter',()=>{_izT=setTimeout(()=>{iz.classList.add('_iz-active');},500);});
    iz.addEventListener('mouseleave',()=>{clearTimeout(_izT);iz.classList.remove('_iz-active');});
  });
  // Post date click — delegate via mousedown on post spans
  menu.addEventListener('mousedown',e=>{
    const postEl=e.target.closest('[data-postvid]');
    if(postEl){e.stopPropagation();e.preventDefault();_vidOvEditPostDate(postEl.dataset.postvid,postEl);return;}
  });
  _vidOvRestoreSel();
  // Click empty space to deselect
  menu.onclick=e=>{if(!e.target.closest('[data-vidrow]')&&!e.target.closest('button')&&!e.target.closest('.vid-step-dot')&&!e.target.closest('.vid-insert-zone')&&!e.target.closest('[data-postvid]')){_vidOvSelIdx=-1;_vidOvSelVid=null;_vidOvSelSet.clear();_vidOvHighlight();}};
  menu.ondblclick=e=>{if(!e.target.closest('[data-vidrow]')&&!e.target.closest('button')&&!e.target.closest('.vid-step-dot')&&!e.target.closest('.vid-insert-zone')&&!e.target.closest('.tod-tb-header')){if(typeof _vidOvNewVideo==='function')_vidOvNewVideo('B');}};
  if(_vidCalOpen)_vidOvRenderCal();else if(_vidOvAllOpen)_vidOvRenderAll();
}
function _vidOvStepDots(vid,steps){
  const sid=String(vid.id);
  return steps.map(s=>{
    const val=vid[s]||'not_started';
    const cls=val==='done'?'done':val==='na'?'na':'';
    return`<div style="width:22px;display:flex;align-items:center;justify-content:center;flex-shrink:0"><div class="vid-step-dot${cls?' '+cls:''}" draggable="true" style="width:12px;height:12px;border-radius:2px;cursor:pointer" onclick="event.stopPropagation();_vidOvToggleStep('${sid}','${s}',this)" oncontextmenu="event.preventDefault();event.stopPropagation();_vidOvNaStep('${sid}','${s}')" ondragstart="event.stopPropagation();dragId='vidstep::${sid}::${s}';event.dataTransfer.effectAllowed='move';document.body.classList.add('body-dragging');showWkcEdges(true)" ondragend="document.body.classList.remove('body-dragging');showWkcEdges(false)"></div></div>`;
  }).join('');
}
function _vidOvPct(vid,steps){const app=steps.filter(s=>vid[s]!=='na');const dn=app.filter(s=>vid[s]==='done').length;const p=app.length?Math.round(dn/app.length*100):0;return p||'';}
function _vidOvMenuItem(v,steps,focusSet){
  const sid=String(v.id);
  const _isFocused=focusSet&&focusSet.has(sid);
  const _dragAttr=`draggable="true" ondragstart="_vidOvSelVid='${sid}';_vidOvBDrag=event.currentTarget;dragId='vid::${sid}';event.dataTransfer.effectAllowed='move';document.body.classList.add('body-dragging');showWkcEdges(true);event.currentTarget.style.opacity='.4'" ondragend="_vidOvBDrag=null;event.currentTarget.style.opacity='1';document.body.classList.remove('body-dragging');showWkcEdges(false)"`;
  const _dblAttr=`ondblclick="event.stopPropagation();if(typeof openVidEdit==='function')openVidEdit('${sid}')"`;
  const _ctxAttr=`oncontextmenu="if(typeof showVidCtx==='function')showVidCtx(event,'${sid}')"`;
  const _hovBg=_dk()?'rgba(255,255,255,.04)':'rgba(0,0,0,.04)';
  const _hov=`onmouseenter="this.style.background='${_hovBg}'" onmouseleave="this.style.background='none'" onclick="_vidOvClickSelect(this,event)"`;
  const _map=_vidDayMap();const _onCal=!!_map[sid];
  const _btnAccent=_onCal||_isFocused;
  const _addBtn=`<div onclick="event.stopPropagation();_vidOvInlineAdd('${sid}',null,null,this.closest('[data-vidrow]'))" style="width:12px;min-width:12px;max-width:12px;height:12px;min-height:12px;max-height:12px;display:flex;align-items:center;justify-content:center;align-self:center;border-radius:2px;border:1px solid ${_btnAccent?'var(--accent)':'var(--border)'};background:var(--bg);color:${_btnAccent?'var(--accent)':'var(--muted)'};cursor:pointer;flex-shrink:0;flex-grow:0;box-sizing:border-box;overflow:hidden" title="Add small video"><svg width="6" height="6" viewBox="0 0 6 6" style="display:block;flex-shrink:0" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"><line x1="3" y1="1" x2="3" y2="5"/><line x1="1" y1="3" x2="5" y2="3"/></svg></div>`;
  const _xBtn=`<button class="vid-ov-x" onclick="event.stopPropagation();_vidOvXClick('${sid}',this)" title="Actions">✕</button>`;
  const _postDate=v.post_date?_vidOvPostStr(v.post_date):'';
  const _postColor=v.post_date?_vidOvPostColor(v):'var(--muted)';
  const _postField=`<span class="vid-ov-post" data-postvid="${sid}" style="width:28px;flex-shrink:0;font-size:9px;text-align:right;font-variant-numeric:tabular-nums;font-family:system-ui,-apple-system,sans-serif;color:${_postColor};cursor:pointer;line-height:12px">${_postDate||''}</span>`;
  const _focusCls=_isFocused?' vid-ov-focus':'';
  // Standalone L video shown at top level (2026-09-11: the enforced-to-idea guard that used to hide
  // these from up_next/in_progress was removed at the user's request). No add-child button, no
  // children loop (a Small can't have its own children), no nest-drop target (only Bigs are nest
  // targets) — dragstart sets dragId only, not _vidOvBDrag, so it can't be mistaken for a same-list
  // Big reorder by _vidOvContentDrop's B-reorder branch.
  if(v.video_type!=='B'){
    const _lDragAttr=`draggable="true" ondragstart="_vidOvSelVid='${sid}';dragId='vid::${sid}';event.dataTransfer.effectAllowed='move';document.body.classList.add('body-dragging');showWkcEdges(true);event.currentTarget.style.opacity='.4'" ondragend="event.currentTarget.style.opacity='1';document.body.classList.remove('body-dragging');showWkcEdges(false)"`;
    const _lTitleField=_vidOvTitleMode?`<span class="vid-ov-title" data-vidtitle="${sid}" ondblclick="event.stopPropagation();_vidOvStartTitleEdit(this,'${sid}')" style="flex:1;min-width:0;font-size:11px;font-weight:500;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;cursor:text;padding:0 3px;border-radius:3px;line-height:12px;display:block;min-height:12px">${v.title?escHtml(v.title):''}</span>`:'';
    const _lCommentField=_vidOvTitleMode?`<span class="vid-ov-title" data-vidcomment="${sid}" ondblclick="event.stopPropagation();_vidOvStartCommentEdit(this,'${sid}')" style="flex:1;min-width:0;font-size:11px;font-weight:400;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;cursor:text;padding:0 3px;border-radius:3px;line-height:12px;display:block;min-height:12px">${v.comment?escHtml(v.comment):''}</span>`:'';
    return `<div data-vidrow="${sid}" ${_lDragAttr} ${_dblAttr} ${_ctxAttr} ${_hov} class="${_focusCls}" style="padding:5px 19px 5px 6px;border-radius:6px;font-size:11px;font-weight:500;color:var(--muted);cursor:grab;display:flex;align-items:center;gap:5px;transition:background .1s"><div style="width:12px;flex-shrink:0"></div><span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;line-height:12px">${escHtml(v.topic||v.title)}</span><span style="flex-shrink:0;width:10px"></span>${_lTitleField}${_lCommentField}<div style="display:flex;gap:0;flex-shrink:0;align-items:center">${_vidOvStepDots(v,steps)}</div>${_postField}<div class="vid-ov-pctx" style="width:14px;flex-shrink:0;position:relative;margin-left:12px;display:flex;align-items:center;justify-content:flex-end;line-height:12px"><span class="vid-ov-pct" style="font-size:9px;opacity:.5;font-variant-numeric:tabular-nums;font-family:system-ui,-apple-system,sans-serif;line-height:12px">${_vidOvPct(v,steps)?_vidOvPct(v,steps)+'%':''}</span>${_xBtn}</div></div>`;
  }
  const _nestAttr=`ondragover="_vidOvNestDragOver(event)" ondragleave="_vidOvNestDragLeave(event)" ondrop="_vidOvNestDrop(event,'${sid}')"`;
  const _titleField=_vidOvTitleMode?`<span class="vid-ov-title" data-vidtitle="${sid}" ondblclick="event.stopPropagation();_vidOvStartTitleEdit(this,'${sid}')" style="flex:1;min-width:0;font-size:11px;font-weight:500;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;cursor:text;padding:0 3px;border-radius:3px;line-height:12px;display:block;min-height:12px">${v.title?escHtml(v.title):''}</span>`:'';
  const _commentField=_vidOvTitleMode?`<span class="vid-ov-title" data-vidcomment="${sid}" ondblclick="event.stopPropagation();_vidOvStartCommentEdit(this,'${sid}')" style="flex:1;min-width:0;font-size:11px;font-weight:400;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;cursor:text;padding:0 3px;border-radius:3px;line-height:12px;display:block;min-height:12px">${v.comment?escHtml(v.comment):''}</span>`:'';
  let html=`<div data-vidrow="${sid}" ${_dragAttr} ${_nestAttr} ${_dblAttr} ${_ctxAttr} ${_hov} class="${_focusCls}" style="padding:5px 19px 5px 6px;border-radius:6px;font-size:12px;font-weight:600;color:var(--text);cursor:grab;display:flex;align-items:center;gap:5px;transition:background .1s">${_addBtn}<span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;line-height:12px">${escHtml(v.topic||v.title)}</span><span style="flex-shrink:0;width:10px"></span>${_titleField}${_commentField}<div style="display:flex;gap:0;flex-shrink:0;align-items:center">${_vidOvStepDots(v,steps)}</div>${_postField}<div class="vid-ov-pctx" style="width:14px;flex-shrink:0;position:relative;margin-left:12px;display:flex;align-items:center;justify-content:flex-end;line-height:12px"><span class="vid-ov-pct" style="font-size:9px;opacity:.5;font-variant-numeric:tabular-nums;font-family:system-ui,-apple-system,sans-serif;line-height:12px">${_vidOvPct(v,steps)?_vidOvPct(v,steps)+'%':''}</span>${_xBtn}</div></div>`;
  // Children (S/L videos)
  // Keep a published small visible (shown done) under its big until the whole group is complete.
  const children=(st.videos||[]).filter(c=>!c.is_deleted&&String(c.big_video_id)===String(v.id)&&c.status!=='idea'&&(c.status!=='published'||!_vidGroupFullyComplete(c))).sort((a,b)=>(a.vid_order??9999)-(b.vid_order??9999));
  children.forEach((c,ci)=>{
    const csid=String(c.id);
    const _cOnCal=!!_map[csid];
    const _cFocused=focusSet&&focusSet.has(csid);
    const _cFocusCls=_cFocused?' vid-ov-focus':'';
    const _cxBtn=`<button class="vid-ov-x" onclick="event.stopPropagation();_vidOvXClick('${csid}',this)" title="Actions">✕</button>`;
    const _cPostDate=c.post_date?_vidOvPostStr(c.post_date):'';
    const _cPostColor=c.post_date?_vidOvPostColor(c):'var(--muted)';
    const _cPostField=`<span class="vid-ov-post" data-postvid="${csid}" style="width:28px;flex-shrink:0;font-size:9px;text-align:right;font-variant-numeric:tabular-nums;font-family:system-ui,-apple-system,sans-serif;color:${_cPostColor};cursor:pointer;line-height:12px">${_cPostDate||''}</span>`;
    html+=`<div draggable="true" ondragstart="_vidOvSelVid='${csid}';_vidOvChildDrag=event.currentTarget;dragId='vid::${csid}';event.dataTransfer.effectAllowed='move';document.body.classList.add('body-dragging');showWkcEdges(true);event.currentTarget.style.opacity='.4'" ondragend="event.currentTarget.style.opacity='1';_vidOvChildDrag=null;document.body.classList.remove('body-dragging');showWkcEdges(false)" ondragover="_vidOvNestChildDragOver(event)" ondragleave="_vidOvNestChildDragLeave(event)" ondrop="_vidOvNestChildDrop(event,'${sid}','${csid}')" ${_hov} ondblclick="event.stopPropagation();if(typeof openVidEdit==='function')openVidEdit('${csid}')" oncontextmenu="if(typeof showVidCtx==='function')showVidCtx(event,'${csid}')" data-vidrow="${csid}" data-cvid="${csid}" data-nest-parent="${sid}" class="${_cFocusCls}" style="padding:5px 19px 5px 6px;border-radius:6px;font-size:11px;font-weight:500;color:var(--muted);cursor:grab;display:flex;align-items:center;gap:5px;transition:background .1s"><div style="width:8px;flex-shrink:0;box-sizing:border-box;display:flex;align-items:center;justify-content:center;color:${_cOnCal?'var(--accent)':'rgba(140,135,160,.4)'};font-size:9px;font-weight:${_cOnCal?'700':'400'}">└</div><span style="flex-shrink:0;min-width:0;width:20px;margin-left:-3px;margin-right:-3px;text-align:right;font-size:11px;font-weight:500;color:var(--muted);opacity:.55;font-variant-numeric:tabular-nums;font-family:Menlo,Consolas,monospace;overflow:visible">${ci+1}.</span><span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;line-height:12px">${escHtml(c.topic||c.title)}</span>${_vidOvTitleMode?`<span class="vid-ov-title" data-vidtitle="${csid}" ondblclick="event.stopPropagation();_vidOvStartTitleEdit(this,'${csid}')" style="flex:1;min-width:0;font-size:11px;font-weight:500;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;cursor:text;padding:0 3px;border-radius:3px;line-height:12px;display:block;min-height:12px">${c.title?escHtml(c.title):''}</span>`:''}${_vidOvTitleMode?`<span class="vid-ov-title" data-vidcomment="${csid}" ondblclick="event.stopPropagation();_vidOvStartCommentEdit(this,'${csid}')" style="flex:1;min-width:0;font-size:11px;font-weight:400;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;cursor:text;padding:0 3px;border-radius:3px;line-height:12px;display:block;min-height:12px">${c.comment?escHtml(c.comment):''}</span>`:''}<div style="display:flex;gap:0;flex-shrink:0;align-items:center">${_vidOvStepDots(c,steps)}</div>${_cPostField}<div class="vid-ov-pctx" style="width:14px;flex-shrink:0;position:relative;margin-left:12px;display:flex;align-items:center;justify-content:flex-end;line-height:12px"><span class="vid-ov-pct" style="font-size:9px;opacity:.4;font-variant-numeric:tabular-nums;font-family:system-ui,-apple-system,sans-serif;line-height:12px">${_vidOvPct(c,steps)?_vidOvPct(c,steps)+'%':''}</span>${_cxBtn}</div></div>`;
    if(ci<children.length-1){const oA=c.vid_order??ci;const oB=children[ci+1].vid_order??(ci+1);html+=`<div class="vid-insert-zone"><button class="vid-insert-btn" onclick="event.stopPropagation();_vidOvInlineAdd('${sid}',${oA},${oB},this.closest('.vid-insert-zone'))">+</button></div>`;}
  });
  return html;
}

function _vidOvInlineAdd(bigId,orderBefore,orderAfter,afterEl){
  // Remove any existing inline add
  const existing=document.querySelector('.vid-ov-inline-add');if(existing)existing.remove();
  const parent=(st.videos||[]).find(v=>String(v.id)===String(bigId));
  const insertOrder=orderBefore!=null&&orderAfter!=null?(orderBefore+orderAfter)/2:null;
  const row=document.createElement('div');
  row.className='vid-ov-inline-add';
  row.style.cssText='padding:3px 6px;display:flex;align-items:center;gap:5px';
  // autocomplete="off" (2026-09-28 fix — "the + button... auto-populating with the last one
  // selected"): this input has no name/id and gets recreated fresh on every "+" click, so Chrome's
  // form-fill heuristics were offering (and sometimes auto-filling) whatever was typed into the
  // PREVIOUS inline-add input as a suggestion, reading as "it remembered my last entry." The video
  // calendar's own search input (`#vidCalSearchInput`) already sets this for the same reason.
  row.innerHTML=`<div style="width:12px;flex-shrink:0;box-sizing:border-box;display:flex;align-items:center;justify-content:center;color:rgba(140,135,160,.4);font-size:9px">└</div><input type="text" autocomplete="off" placeholder="Video topic..." style="flex:1;min-width:0;border:none;outline:none;background:transparent;font-size:11px;color:var(--text);font-weight:500;padding:3px 4px;border-radius:4px;box-shadow:inset 0 0 0 1px rgba(14,165,233,.3)">`;
  const inp=row.querySelector('input');
  // For + on B video (no orderBefore), insert after last child row
  if(afterEl&&afterEl.parentNode&&orderBefore==null){
    let lastChild=afterEl;
    let next=afterEl.nextElementSibling;
    while(next&&(next.dataset.cvid||next.classList.contains('vid-insert-zone')||next.classList.contains('vid-ov-inline-add'))){lastChild=next;next=next.nextElementSibling;}
    lastChild.parentNode.insertBefore(row,lastChild.nextSibling);
  }else if(afterEl&&afterEl.parentNode){afterEl.parentNode.insertBefore(row,afterEl.nextSibling);}
  else{const panel=document.getElementById('vidOvPanel');if(panel){const content=panel.querySelector('div[style*="padding:4px 10px"]')||panel;content.appendChild(row);}}
  setTimeout(()=>inp.focus(),30);
  const _save=async()=>{
    const topic=inp.value.trim();row.remove();
    if(!topic)return;
    const siblings=(st.videos||[]).filter(c=>!c.is_deleted&&String(c.big_video_id)===String(bigId));
    const maxOrder=Math.max(0,...siblings.map(c=>c.vid_order??0));
    const data={topic,title:'',video_type:'L',status:parent&&parent.status!=='idea'?parent.status:'up_next',big_video_id:bigId,vid_order:insertOrder!=null?insertOrder:maxOrder+1,step_tableau_public:'na',step_upload_tableau:'na'};
    const tmp='l-'+Date.now();const rec={id:tmp,...data};
    st.videos.push(rec);save();_renderVidOvMenu();renderAll();
    if(_vidOvAllOpen)_vidOvRenderAll();
    pushUndo(async()=>{const v2=(st.videos||[]).find(x=>x.id===tmp||x.id===rec.id);if(v2){v2.is_deleted=true;save();_renderVidOvMenu();renderAll();if(_vidOvAllOpen)_vidOvRenderAll();const sid2=String(v2.id);if(!sid2.startsWith('l-'))await sbReqSilent('PATCH','videos',{is_deleted:true},`?id=eq.${sid2}`);};},'Added video');
    const sv=await sbReqSilent('POST','videos',data);
    if(sv&&sv[0]){rec.id=sv[0].id;const ix=st.videos.findIndex(x=>x.id===tmp);if(ix>-1)st.videos[ix]=sv[0];}
    save();_renderVidOvMenu();
  };
  inp.addEventListener('keydown',e=>{
    if(e.key==='Enter'){e.preventDefault();e.stopPropagation();_save();}
    if(e.key==='Escape'){e.stopPropagation();row.remove();}
  });
  inp.addEventListener('blur',()=>{setTimeout(()=>{if(document.body.contains(row))_save();},100);});
}
function _vidOvDemote(vidId){
  const v=(st.videos||[]).find(x=>String(x.id)===String(vidId));if(!v)return;
  const prevStatus=v.status;
  const prevBigId=v.big_video_id;
  v.status='idea';
  const prevPostDate=v.post_date;
  v.post_date=null;
  const patch={status:'idea',post_date:null};
  // For small videos, unlink from big video
  if(v.video_type!=='B'&&v.big_video_id){
    v.big_video_id=null;patch.big_video_id=null;
  }
  // Also demote children of B videos
  const childUndos=[];
  if(v.video_type==='B'){
    (st.videos||[]).filter(c=>!c.is_deleted&&String(c.big_video_id)===String(vidId)&&c.status!=='published').forEach(c=>{
      const cp=c.status;const cpBig=c.big_video_id;const cpPost=c.post_date;
      const cStepSnap=_vidStepCleanupForVideo(c.id);
      c.status='idea';c.big_video_id=null;c.post_date=null;
      childUndos.push({id:c.id,prevStatus:cp,prevBig:cpBig,prevPost:cpPost,stepSnap:cStepSnap});
      sbReqSilent('PATCH','videos',{status:'idea',big_video_id:null,post_date:null},`?id=eq.${c.id}`);
    });
  }
  // Remove from day map if assigned, and remove any scheduled stage tasks (Build/VO/Cut/etc) —
  // an idea video shouldn't still show stage tasks in the weekly view/timeblock grid.
  const map=_vidDayMap();const prevDay=map[String(vidId)]||null;
  if(prevDay){delete map[String(vidId)];_vidDayMapSet(map);}
  const stepSnap=_vidStepCleanupForVideo(vidId);
  save();_renderVidOvMenu();renderAll();if(document.getElementById('tbGrid'))renderDayTB();
  sbReqSilent('PATCH','videos',patch,`?id=eq.${vidId}`);
  pushUndo(()=>{
    v.status=prevStatus;v.big_video_id=prevBigId;v.post_date=prevPostDate;
    _vidStepCleanupRestore(stepSnap);
    childUndos.forEach(cu=>{const c=(st.videos||[]).find(x=>String(x.id)===String(cu.id));if(c){c.status=cu.prevStatus;c.big_video_id=cu.prevBig;c.post_date=cu.prevPost;_vidStepCleanupRestore(cu.stepSnap);sbReqSilent('PATCH','videos',{status:cu.prevStatus,big_video_id:cu.prevBig,post_date:cu.prevPost??null},`?id=eq.${cu.id}`);}});
    if(prevDay){const m2=_vidDayMap();m2[String(vidId)]=prevDay;_vidDayMapSet(m2);}
    save();_renderVidOvMenu();renderAll();if(document.getElementById('tbGrid'))renderDayTB();
    sbReqSilent('PATCH','videos',{status:prevStatus,big_video_id:prevBigId,post_date:prevPostDate??null},`?id=eq.${vidId}`);
  },'Moved to ideas');
}
function _vidOvBulkDemote(ids){
  const undoData=ids.map(vid=>{
    const v=(st.videos||[]).find(x=>String(x.id)===vid);if(!v)return null;
    const prevStatus=v.status;const prevBig=v.big_video_id;const prevPost=v.post_date;
    const map=_vidDayMap();const prevDay=map[vid]||null;
    const childData=v.video_type==='B'?(st.videos||[]).filter(c=>!c.is_deleted&&String(c.big_video_id)===vid&&c.status!=='published').map(c=>({id:c.id,status:c.status,big:c.big_video_id,post:c.post_date,stepSnap:_vidStepCleanupForVideo(c.id)})):[];
    const stepSnap=_vidStepCleanupForVideo(vid);
    return{vid,prevStatus,prevBig,prevPost,prevDay,childData,stepSnap};
  }).filter(Boolean);
  ids.forEach(vid=>{
    const v=(st.videos||[]).find(x=>String(x.id)===vid);if(!v)return;
    v.status='idea';v.post_date=null;const patch={status:'idea',post_date:null};
    if(v.video_type!=='B'&&v.big_video_id){v.big_video_id=null;patch.big_video_id=null;}
    if(v.video_type==='B'){(st.videos||[]).filter(c=>!c.is_deleted&&String(c.big_video_id)===vid&&c.status!=='published').forEach(c=>{c.status='idea';c.big_video_id=null;c.post_date=null;sbReqSilent('PATCH','videos',{status:'idea',big_video_id:null,post_date:null},`?id=eq.${c.id}`);});}
    const map=_vidDayMap();if(map[vid]){delete map[vid];_vidDayMapSet(map);}
    sbReqSilent('PATCH','videos',patch,`?id=eq.${vid}`);
  });
  save();_renderVidOvMenu();renderAll();if(document.getElementById('tbGrid'))renderDayTB();if(_vidOvAllOpen&&typeof _vidOvRenderAll==='function')_vidOvRenderAll();
  pushUndo(()=>{
    undoData.forEach(u=>{
      const v=(st.videos||[]).find(x=>String(x.id)===u.vid);if(!v)return;
      v.status=u.prevStatus;v.big_video_id=u.prevBig;v.post_date=u.prevPost;
      _vidStepCleanupRestore(u.stepSnap);
      sbReqSilent('PATCH','videos',{status:u.prevStatus,big_video_id:u.prevBig,post_date:u.prevPost??null},`?id=eq.${u.vid}`);
      u.childData.forEach(cu=>{const c=(st.videos||[]).find(x=>String(x.id)===String(cu.id));if(c){c.status=cu.status;c.big_video_id=cu.big;c.post_date=cu.post;_vidStepCleanupRestore(cu.stepSnap);sbReqSilent('PATCH','videos',{status:cu.status,big_video_id:cu.big,post_date:cu.post??null},`?id=eq.${cu.id}`);}});
      if(u.prevDay){const m=_vidDayMap();m[u.vid]=u.prevDay;_vidDayMapSet(m);}
    });
    save();_renderVidOvMenu();renderAll();if(document.getElementById('tbGrid'))renderDayTB();if(_vidOvAllOpen&&typeof _vidOvRenderAll==='function')_vidOvRenderAll();
  },'Moved to ideas');
}
function _vidOvBulkDelete(ids){
  const undoData=ids.map(vid=>{
    const v=(st.videos||[]).find(x=>String(x.id)===vid);if(!v)return null;
    return{vid,wasDeleted:v.is_deleted,stepSnap:_vidStepCleanupForVideo(vid)};
  }).filter(Boolean);
  ids.forEach(vid=>{
    const v=(st.videos||[]).find(x=>String(x.id)===vid);if(!v)return;
    v.is_deleted=true;
    if(typeof _vidSelected!=='undefined')_vidSelected.delete(vid);
    if(!vid.startsWith('l-'))sbReqSilent('PATCH','videos',{is_deleted:true},`?id=eq.${vid}`);
  });
  save();_renderVidOvMenu();renderAll();if(document.getElementById('tbGrid'))renderDayTB();if(_vidOvAllOpen&&typeof _vidOvRenderAll==='function')_vidOvRenderAll();
  pushUndo(()=>{
    undoData.forEach(u=>{
      const v=(st.videos||[]).find(x=>String(x.id)===u.vid);if(!v)return;
      v.is_deleted=u.wasDeleted;
      _vidStepCleanupRestore(u.stepSnap);
      if(!u.vid.startsWith('l-'))sbReqSilent('PATCH','videos',{is_deleted:u.wasDeleted},`?id=eq.${u.vid}`);
    });
    save();_renderVidOvMenu();renderAll();if(document.getElementById('tbGrid'))renderDayTB();if(_vidOvAllOpen&&typeof _vidOvRenderAll==='function')_vidOvRenderAll();
  },'Deleted videos');
}
function _vidOvXClick(vid,btn){
  const ids=_vidOvSelSet.has(vid)&&_vidOvSelSet.size>1?[..._vidOvSelSet]:_voaSel.has(vid)&&_voaSel.size>1?[..._voaSel]:[vid];
  _vidOvShowActionMenu(ids,btn);
}
function _vidOvShowActionMenu(ids,anchorEl){
  const ex=document.querySelector('.vid-ov-action-menu');if(ex)ex.remove();
  if(!ids.length)return;
  const menu=document.createElement('div');menu.className='vid-ov-action-menu';
  let si=0;
  const opts=['Move to Ideas','Delete'];
  const render=()=>{menu.innerHTML=opts.map((o,i)=>`<div class="vid-ov-action-item${i===si?' sel':''}" data-i="${i}">${o}</div>`).join('');};
  render();
  if(anchorEl){const r=anchorEl.getBoundingClientRect();menu.style.position='fixed';menu.style.top=(r.bottom+2)+'px';menu.style.right=(window.innerWidth-r.right)+'px';}
  else{menu.style.position='fixed';menu.style.top='50%';menu.style.left='50%';menu.style.transform='translate(-50%,-50%)';}
  document.body.appendChild(menu);
  const close=()=>{menu.remove();document.removeEventListener('keydown',hk,true);document.removeEventListener('mousedown',hc,true);};
  const exec=()=>{
    const action=si;close();
    if(action===0)_vidOvBulkDemote(ids);
    else _vidOvBulkDelete(ids);
    _vidOvSelSet.clear();_vidOvSelIdx=-1;_vidOvSelVid=null;
    if(typeof _voaSel!=='undefined'&&_voaSel.size>0){_voaSel.clear();if(typeof _voaLast!=='undefined')_voaLast=null;if(typeof _voaApplySel==='function')_voaApplySel();}
  };
  const hk=e=>{
    if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();return;}
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();e.stopPropagation();si=si===0?1:0;render();return;}
    if(e.key==='Enter'){e.preventDefault();e.stopPropagation();exec();return;}
  };
  const hc=e=>{
    const item=e.target.closest('.vid-ov-action-item');
    if(item){e.preventDefault();e.stopPropagation();si=parseInt(item.dataset.i);exec();return;}
    if(!e.target.closest('.vid-ov-action-menu'))close();
  };
  document.addEventListener('keydown',hk,true);
  document.addEventListener('mousedown',hc,true);
}
function _vidOvToggleStep(vidId,step,dotEl){
  const v=(st.videos||[]).find(x=>String(x.id)===String(vidId));if(!v)return;
  if(v[step]==='na')return;
  const prev=v[step];const next=prev==='done'?'not_started':'done';
  v[step]=next;
  if(next==='done'&&dotEl)_vidStepCelebrate(dotEl);
  // Sync step_upload_tableau
  const linked=step==='step_tableau_public'?'step_upload_tableau':null;
  const linkedPrev=linked?v[linked]:null;
  if(linked)v[linked]=next;
  const prevStatus=v.status;
  // Core 5 done + post_date + topic + title → published
  const coreSteps=typeof VID_STEPS_CORE!=='undefined'?VID_STEPS_CORE:['step_build','step_vo','step_cut','step_thumbnail','step_description'];
  const coreDone=coreSteps.every(s=>v[s]==='done'||v[s]==='na');
  const _tabReqOv=v.step_tableau_public&&v.step_tableau_public!=='na'&&v.step_tableau_public!=='done';
  const _needsLinkOv=_tabReqOv&&!v.youtube_url;
  if(coreDone&&next==='done'&&coreSteps.includes(step)&&(!v.post_date||_needsLinkOv)){
    // Core 5 just completed — prompt for post_date/link if missing
    const patchOv={[step]:next};if(linked)patchOv[linked]=next;
    save();_renderVidOvMenu();renderAll();if(document.getElementById('tbGrid'))renderDayTB();
    sbReqSilent('PATCH','videos',patchOv,`?id=eq.${vidId}`);
    pushUndo(()=>{v[step]=prev;if(linked)v[linked]=linkedPrev;v.status=prevStatus;save();_renderVidOvMenu();renderAll();if(document.getElementById('tbGrid'))renderDayTB();const up={[step]:prev,status:prevStatus};if(linked)up[linked]=linkedPrev;sbReqSilent('PATCH','videos',up,`?id=eq.${vidId}`);},'Toggle step');
    _vidPromptPostDate(vidId);
    return;
  }
  if(coreDone&&v.topic&&v.title&&v.post_date&&v.status!=='published'){
    v.status='published';
    const tabReq=v.step_tableau_public&&v.step_tableau_public!=='na'&&v.step_tableau_public!=='done';
    if(tabReq&&typeof _vidCreateTabUpTask==='function')_vidCreateTabUpTask(vidId,v.post_date);
  }else if(!coreDone&&v.status==='published'){
    v.status='in_progress';
    if(typeof _vidDeleteTabTask==='function')_vidDeleteTabTask(vidId);
  }
  // If tab just completed, mark tab task done + remove from day map if group complete
  if(step==='step_tableau_public'&&next==='done'&&coreDone){
    const marker='_vid:'+vidId;
    const tabTask=st.tasks.find(t=>t.notes&&t.notes.includes(marker)&&!t.done);
    if(tabTask){tabTask.done=true;sbReqSilent('PATCH','tasks',{done:true},`?id=eq.${tabTask.id}`);}
    // Keep in day map — completed videos stay visible
  }
  // Sync daymap + timeblock blocks
  const _ovM=_vidStepDayMap();const _ovK=vidId+'::'+step;
  const _todayDs=d2s(new Date());
  if(next==='done'){
    if(_ovM[_ovK]){_ovM[_ovK].done=true;_vidStepDayMapSet(_ovM);}
    (st.blocks||[]).forEach(bl=>{if(String(bl._vidStepVid)===String(vidId)&&bl._vidStepName===step&&!bl._done){bl._done=true;sbUpdateBlock(bl.id,{done:true});}});
  } else {
    if(_ovM[_ovK]){_ovM[_ovK].done=false;_vidStepDayMapSet(_ovM);}
    // Only uncheck blocks on today or future — past completed blocks stay done
    (st.blocks||[]).forEach(bl=>{if(String(bl._vidStepVid)===String(vidId)&&bl._vidStepName===step&&bl._done&&bl.ds>=_todayDs){bl._done=false;sbUpdateBlock(bl.id,{done:false});}});
  }
  save();_renderVidOvMenu();renderAll();if(document.getElementById('tbGrid'))renderDayTB();
  const patch={[step]:next,status:v.status};if(linked)patch[linked]=next;
  sbReqSilent('PATCH','videos',patch,`?id=eq.${vidId}`);
  pushUndo(()=>{
    if(v.status==='published'&&prevStatus!=='published'&&typeof _vidDeleteTabTask==='function')_vidDeleteTabTask(vidId);
    v[step]=prev;if(linked)v[linked]=linkedPrev;v.status=prevStatus;
    // Reverse daymap + block sync
    const _uM=_vidStepDayMap();const _uK=vidId+'::'+step;
    const _uTodayDs=d2s(new Date());
    if(prev==='done'){
      if(_uM[_uK]){_uM[_uK].done=true;_vidStepDayMapSet(_uM);}
      (st.blocks||[]).forEach(bl=>{if(String(bl._vidStepVid)===String(vidId)&&bl._vidStepName===step&&!bl._done){bl._done=true;sbUpdateBlock(bl.id,{done:true});}});
    } else {
      if(_uM[_uK]){_uM[_uK].done=false;_vidStepDayMapSet(_uM);}
      // Only uncheck blocks on today or future — past completed blocks stay done
      (st.blocks||[]).forEach(bl=>{if(String(bl._vidStepVid)===String(vidId)&&bl._vidStepName===step&&bl._done&&bl.ds>=_uTodayDs){bl._done=false;sbUpdateBlock(bl.id,{done:false});}});
    }
    save();_renderVidOvMenu();renderAll();if(document.getElementById('tbGrid'))renderDayTB();
    const up={[step]:prev,status:prevStatus};if(linked)up[linked]=linkedPrev;
    sbReqSilent('PATCH','videos',up,`?id=eq.${vidId}`);
  },'Toggle step');
}
function _vidOvNaStep(vidId,step){
  const v=(st.videos||[]).find(x=>String(x.id)===String(vidId));if(!v)return;
  const prev=v[step];const next=prev==='na'?'not_started':'na';
  v[step]=next;
  // Toggle linked step (tab/up are paired)
  const linked=step==='step_tableau_public'?'step_upload_tableau':null;
  const linkedPrev=linked?v[linked]:null;
  if(linked)v[linked]=next;
  save();_renderVidOvMenu();renderAll();
  const patch={[step]:next};if(linked)patch[linked]=next;
  sbReqSilent('PATCH','videos',patch,`?id=eq.${vidId}`);
  pushUndo(()=>{v[step]=prev;if(linked)v[linked]=linkedPrev;save();_renderVidOvMenu();renderAll();const up={[step]:prev};if(linked)up[linked]=linkedPrev;sbReqSilent('PATCH','videos',up,`?id=eq.${vidId}`);},'Toggle n/a');
}
// ── Post date helpers ────────────────────────────────────────────────────────
function _vidOvPostStr(ds){if(!ds)return'';const d=new Date(ds+'T12:00:00');return(d.getMonth()+1)+'/'+d.getDate();}
function _vidOvPostColor(){return'var(--subtle)';}
function _vidOvEditPostDate(vidId,el){
  if(el.querySelector('input'))return;
  const v=(st.videos||[]).find(x=>String(x.id)===String(vidId));if(!v)return;
  const inp=document.createElement('input');inp.type='text';
  inp.placeholder='m/d';
  inp.value=v.post_date?_vidOvPostStr(v.post_date):'';
  inp.style.cssText='width:28px;font-size:9px;padding:0;border:none;border-bottom:1px solid var(--accent);border-radius:0;background:transparent;outline:none;color:var(--text);text-align:right;font-variant-numeric:tabular-nums;font-family:system-ui,-apple-system,sans-serif;box-sizing:border-box;margin:0;line-height:1';
  const origHtml=el.innerHTML;
  const _restoreHtml=(txt)=>{el.textContent=txt||'';el.style.color=v.post_date?_vidOvPostColor(v):'var(--muted)';};
  el.innerHTML='';el.appendChild(inp);inp.focus();inp.select();
  let closed=false;
  const commitSilent=()=>{
    const raw=inp.value.trim();
    const parsed=raw?_vidParseShortDate(raw):null;
    if(parsed&&parsed!==v.post_date){
      const prev=v.post_date;v.post_date=parsed;
      save();if(_vidCalOpen)_vidOvRenderCal();
      sbReqSilent('PATCH','videos',{post_date:v.post_date},`?id=eq.${vidId}`);
      pushUndo(()=>{v.post_date=prev;save();_renderVidOvMenu();renderAll();if(_vidCalOpen)_vidOvRenderCal();sbReqSilent('PATCH','videos',{post_date:prev},`?id=eq.${vidId}`);},'Set post date');
      _restoreHtml(_vidOvPostStr(parsed));
    } else {
      el.innerHTML=origHtml;
    }
  };
  const doClose=(doSave,rerender)=>{
    if(closed)return;closed=true;
    if(doSave)commitSilent();
    else el.innerHTML=origHtml;
    if(rerender){save();_renderVidOvMenu();renderAll();}
  };
  inp.addEventListener('keydown',e=>{
    e.stopPropagation();
    if(e.key==='Escape')doClose(false,false);
    if(e.key==='Enter'){e.preventDefault();doClose(true,true);}
  });
  inp.addEventListener('dblclick',e=>e.stopPropagation());
  inp.addEventListener('click',e=>e.stopPropagation());
  inp.addEventListener('blur',()=>setTimeout(()=>doClose(true,false),100));
}
function _vidParseShortDate(s){
  // Accepts: m/d, m/d/yy, m/d/yyyy, m-d, m-d-yy, m-d-yyyy
  const parts=s.split(/[\/\-\.]/);
  if(parts.length<2)return null;
  const m=parseInt(parts[0],10),d=parseInt(parts[1],10);
  if(!m||!d||m<1||m>12||d<1||d>31)return null;
  let y=new Date().getFullYear();
  if(parts.length>=3&&parts[2]){
    let yp=parseInt(parts[2],10);
    if(yp<100)yp+=2000;
    y=yp;
  }
  return`${y}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
}
// ── Step celebration ─────────────────────────────────────────────────────────
function _vidStepCelebrate(dotEl){
  if(!dotEl)return;
  const r=dotEl.getBoundingClientRect();
  const cx=r.left+r.width/2,cy=r.top+r.height/2;
  const colors=['#10b981','#34d399','#6ee7b7','#fbbf24','#60a5fa','#a78bfa'];
  for(let i=0;i<8;i++){
    const p=document.createElement('div');
    p.style.cssText=`position:fixed;z-index:9999;width:5px;height:5px;border-radius:50%;pointer-events:none;background:${colors[i%colors.length]}`;
    p.style.left=cx+'px';p.style.top=cy+'px';
    document.body.appendChild(p);
    const angle=(Math.PI*2/8)*i;const dist=18+Math.random()*14;
    const dx=Math.cos(angle)*dist,dy=Math.sin(angle)*dist;
    p.animate([
      {transform:'translate(-50%,-50%) scale(1)',opacity:1},
      {transform:`translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px)) scale(0)`,opacity:0}
    ],{duration:450+Math.random()*200,easing:'cubic-bezier(.2,1,.3,1)',fill:'forwards'});
    setTimeout(()=>p.remove(),700);
  }
}
// ── Monthly calendar panel ───────────────────────────────────────────────────
// Embedded beside the video list inside #vidOvPanel itself (same extend-the-real-panel
// mechanism as Edit-Title mode: panel.style.right goes negative to grow the panel past the
// card), rather than a separate floating panel over the page (2026-08-25).
let _vidCalOpen=false,_vidCalMonth=null,_vidCalYear=null;
const _VID_CAL_W=440;
function _vidOvToggleCal(){
  if(_vidCalOpen){_vidOvCloseCal();return;}
  if(_vidOvAllOpen)_vidOvCloseAll();
  if(_vidOvAnOpen)_vidOvCloseAnalytics();
  if(_vidOvTitleMode)_vidOvCloseTitleMode();
  const now=new Date();_vidCalMonth=now.getMonth();_vidCalYear=now.getFullYear();
  _vidCalOpen=true;
  const panel=document.getElementById('vidOvPanel');
  if(panel){
    const card=panel.parentElement;
    const cardRect=card?card.getBoundingClientRect():panel.getBoundingClientRect();
    // Fill the full page content width, same as Title mode, instead of a fixed sidebar width —
    // the list keeps its original (pre-extension) width via panel.dataset.calListW, and the
    // calendar column (flex:1 in _renderVidOvMenu) fills whatever's left.
    const _cr=_vidOvContentRect();
    // Clamped so the panel's right edge can never land past the viewport itself — _vidOvContentRect()
    // is meant to already stay within it, but if that ever drifts (stale measurement, mid-resize),
    // an unclamped ext pushes Search/Today/Close off-screen with no way to reach them (2026-09-02 fix).
    let ext=_cr?Math.max(300,_cr.left+_cr.width-cardRect.right):_VID_CAL_W;
    ext=Math.min(ext,Math.max(150,window.innerWidth-10-cardRect.right));
    panel.dataset.calListW=Math.round(cardRect.width)+'px';
    panel.style.right=(-ext)+'px';
    if(card){card.style.overflow='visible';card.style.zIndex='60';}
  }
  _renderVidOvMenu();
  // Close only on clicks truly outside the panel/card, Escape, or M key
  setTimeout(()=>{
    const _calClose=e=>{
      if(!_vidCalOpen)return;
      if(!document.body.contains(e.target))return;
      // Don't close if clicking inside the video panel (calendar is now part of it), card, overlays, or context menus
      const vp=document.getElementById('vidOvPanel');
      const heroCard=vp?.closest('.card');
      if(vp&&vp.contains(e.target))return;
      if(heroCard&&heroCard.contains(e.target))return;
      if(e.target.closest('.overlay'))return;
      if(e.target.closest('#vidCtxMenu'))return;
      _vidOvCloseCal();document.removeEventListener('click',_calClose);document.removeEventListener('keydown',_calKey);
    };
    const _calKey=e=>{
      if(!_vidCalOpen){document.removeEventListener('click',_calClose);document.removeEventListener('keydown',_calKey);return;}
      const _ct=document.activeElement?.tagName;
      const _typing=_ct==='INPUT'||_ct==='TEXTAREA'||_ct==='SELECT'||document.activeElement?.isContentEditable;
      if(e.key==='Escape'){_vidOvCloseCal();document.removeEventListener('click',_calClose);document.removeEventListener('keydown',_calKey);return;}
      if(_typing)return;
      if(e.key==='ArrowLeft'){e.preventDefault();_vidCalMonth--;if(_vidCalMonth<0){_vidCalMonth=11;_vidCalYear--;}_vidOvRenderCal();}
      if(e.key==='ArrowRight'){e.preventDefault();_vidCalMonth++;if(_vidCalMonth>11){_vidCalMonth=0;_vidCalYear++;}_vidOvRenderCal();}
      if(e.key==='t'||e.key==='T'){e.preventDefault();_vidOvToggleAll();return;}
      if(e.key==='e'){e.preventDefault();_vidOvToggleTitleMode();return;}
      if(e.key==='y'||e.key==='Y'){e.preventDefault();_vidCalToggleYear();}
    };
    document.addEventListener('click',_calClose);
    document.addEventListener('keydown',_calKey);
  },100);
}
function _vidOvCloseCal(){
  _vidCalOpen=false;
  _vidOvSelVid=null;
  const panel=document.getElementById('vidOvPanel');
  if(panel){
    panel.querySelectorAll('[data-vidrow]').forEach(r=>r.classList.remove('vid-sel'));
    delete panel.dataset.calListW;
    const card=panel.parentElement;
    panel.style.right='0';panel.style.left='0';panel.style.width='';
    if(card){card.style.overflow='hidden';card.style.zIndex='';}
  }
  _renderVidOvMenu();
}
// Year/Month select filter — scrolls directly to the chosen month instead of re-rendering, same
// technique _vidOvRenderCal itself uses to land on the current month on open. Re-added 2026-09-02
// (briefly removed, then restored once _vidOvKeyNav's missing typing-focus guard — the actual cause
// of month-picker keystrokes firing popup shortcuts — was fixed at the source).
function _vidCalGoToYM(y,m){
  y=parseInt(y);m=parseInt(m);
  window._vidCalSelY=y;window._vidCalSelM=m;
  const scrollEl=document.getElementById('vidCalScroll');if(!scrollEl)return;
  const key=`${y}-${String(m+1).padStart(2,'0')}`;
  const firstCell=scrollEl.querySelector(`[data-caldate^="${key}"]`);
  if(!firstCell)return;
  const target=firstCell.closest('[style*="display:flex;align-items:stretch"]')||firstCell;
  scrollEl.scrollTop+=target.getBoundingClientRect().top-scrollEl.getBoundingClientRect().top;
}
function _vidCalChipColor(v,ds,today){
  const isBig=v.video_type==='B';
  const isDone=v.status==='published';
  const isPast=ds<=today;
  const dk=_dk();
  if(isDone||isPast){
    return isBig?{bg:dk?'rgba(16,185,129,.20)':'rgba(16,185,129,.15)',fg:dk?'#34d399':'#059669'}:{bg:dk?'rgba(101,163,13,.18)':'rgba(101,163,13,.10)',fg:dk?'#a3e635':'#65a30d'};
  }
  return isBig?{bg:dk?'rgba(14,100,210,.22)':'rgba(14,100,210,.14)',fg:dk?'#60a5fa':'#1d4ed8'}:{bg:dk?'rgba(14,165,233,.20)':'rgba(14,165,233,.10)',fg:dk?'#38bdf8':'#0ea5e9'};
}
function _vidCalRenderMonth(y,m,vidsByDate,today,search){
  const first=new Date(y,m,1);
  const daysInMonth=new Date(y,m+1,0).getDate();
  const mo=first.toLocaleDateString('en-US',{month:'short'});
  const now=new Date();const isCurMonth=y===now.getFullYear()&&m===now.getMonth();
  const isNewYear=m===0;
  const accentColor=isCurMonth?'var(--accent)':'var(--text)';
  const dk=_dk();
  // Glass container for each month
  let html=`<div style="display:flex;align-items:stretch;margin-bottom:4px;background:${dk?'rgba(255,255,255,.03)':'rgba(255,255,255,.5)'};backdrop-filter:blur(8px);border:1px solid ${dk?'rgba(255,255,255,.08)':'rgba(210,205,228,.15)'};border-radius:8px;overflow:hidden${isNewYear?';margin-top:8px':''}">`;
  // Left label: month on top, divider, year below
  html+=`<div style="width:38px;flex-shrink:0;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:4px 2px;background:${isCurMonth?(dk?'rgba(249,115,22,.10)':'rgba(249,115,22,.06)'):(dk?'rgba(255,255,255,.03)':'rgba(120,113,145,.03)')};border-right:1px solid ${dk?'rgba(255,255,255,.06)':'rgba(210,205,228,.1)'}">`;
  html+=`<span style="font-size:10px;font-weight:700;color:${accentColor};line-height:1.1">${mo}</span>`;
  html+=`<span style="font-size:8px;font-weight:500;color:var(--muted);line-height:1;margin-top:3px">${y}</span>`;
  html+='</div>';
  // Days grid
  html+='<div style="flex:1;display:grid;grid-template-columns:repeat(5,1fr);gap:1px;min-width:0;padding:2px">';
  const firstDow=first.getDay();
  const weekdayIdx=firstDow===0?-1:firstDow===6?-1:firstDow-1;
  if(weekdayIdx>0)for(let i=0;i<weekdayIdx;i++)html+='<div></div>';
  for(let d=1;d<=daysInMonth;d++){
    const dt=new Date(y,m,d);
    const dow=dt.getDay();
    if(dow===0||dow===6)continue;
    const ds=`${y}-${String(m+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
    const isToday=ds===today;
    const dayVids=vidsByDate[ds]||[];
    // Filter chips if searching
    let filteredVids=dayVids;
    if(search){const q=search.toLowerCase();filteredVids=dayVids.filter(v=>(v.topic||'').toLowerCase().includes(q)||(v.title||'').toLowerCase().includes(q));}
    const singleVid=filteredVids.length===1;
    const multiVid=filteredVids.length>1;
    html+=`<div class="vid-cal-day${isToday?' vid-cal-today':''}" data-caldate="${ds}" ondragover="event.preventDefault();this.classList.add('vid-cal-drop')" ondragleave="this.classList.remove('vid-cal-drop')" ondrop="_vidCalDrop(event,'${ds}')" style="padding:2px 4px;min-height:20px;overflow:hidden;display:flex;align-items:center;gap:3px${multiVid?';flex-wrap:wrap':''}">`;
    html+=`<span style="font-size:7px;font-weight:${isToday?'700':'500'};color:${isToday?'#f97316':'var(--subtle)'};line-height:1;flex-shrink:0;width:12px;text-align:right;font-family:'SF Mono',ui-monospace,monospace">${d}</span>`;
    filteredVids.forEach(v=>{
      const {bg,fg}=_vidCalChipColor(v,ds,today);
      const sid=String(v.id);
      html+=`<div draggable="true" ondragstart="event.dataTransfer.effectAllowed='move';_vidCalDragId='${sid}'" onclick="event.stopPropagation();_vidCalSelectChip('${sid}')" ondblclick="event.stopPropagation();event.preventDefault();if(typeof openVidEdit==='function')openVidEdit('${sid}')" class="vid-cal-chip" style="background:${bg};color:${fg};border-left:2px solid ${fg};flex:1;min-width:0${multiVid?';width:calc(100% - 13px)':''}" title="${escHtml(v.topic||v.title)}">${escHtml(v.topic||v.title)}</div>`;
    });
    html+='</div>';
  }
  html+='</div></div>';
  return html;
}
function _vidCalSelectChip(vidId){
  _vidOvSelVid=vidId;
  _vidOvSelSet.clear();_vidOvSelSet.add(vidId);
  if(typeof _lastSelSurface!=='undefined')_lastSelSurface='vidOv';
  // Highlight in video popup
  const panel=document.getElementById('vidOvPanel');
  if(panel){
    panel.querySelectorAll('[data-vidrow]').forEach(r=>{r.classList.remove('vid-sel');});
    const row=panel.querySelector(`[data-vidrow="${vidId}"]`);
    if(row){row.classList.add('vid-sel');row.scrollIntoView({block:'nearest'});}
  }
  // Highlight in calendar
  _vidCalHighlightChip(vidId);
  _vidCrossSyncSel();
}
function _vidCalHighlightChip(vidId){
  const cal=document.getElementById('vidOvCalEmbed');
  if(!cal)return;
  cal.querySelectorAll('.vid-cal-chip').forEach(c=>c.style.outline='');
  if(!vidId)return;
  cal.querySelectorAll('.vid-cal-chip').forEach(c=>{
    const oc=c.getAttribute('onclick')||'';
    if(oc.includes("'"+vidId+"'"))c.style.outline='1.5px solid rgba(14,165,233,.5)';
  });
}
// Yearly heatmap view
let _vidCalYearView=false;
function _vidCalToggleYear(){
  _vidCalYearView=!_vidCalYearView;
  _vidOvRenderCal();
}
function _vidCalClearSearch(){window._vidCalSearch='';const si=document.getElementById('vidCalSearchInput');if(si)si.value='';_vidOvRenderCal();}
function _vidCalRenderYearView(allVids,today){
  const byYM={};
  allVids.forEach(v=>{
    const ym=v.post_date.slice(0,7);
    if(!byYM[ym])byYM[ym]=[];
    byYM[ym].push(v);
  });
  const now=new Date();
  const pastYears=[...new Set(allVids.map(v=>v.post_date.slice(0,4)))].sort();
  // Always include current year + next year
  const futureYrs=[String(now.getFullYear()),String(now.getFullYear()+1)];
  const years=[...new Set([...pastYears,...futureYrs])].sort();
  const months=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const maxCount=Math.max(...Object.values(byYM).map(a=>a.length),1);
  let h='<div style="display:flex;gap:10px;padding:8px 12px;flex:1;overflow-y:auto;overflow-x:auto">';
  years.forEach(yr=>{
    h+=`<div style="flex:1;min-width:90px">`;
    h+=`<div style="font-size:11px;font-weight:700;color:var(--text);text-align:center;margin-bottom:6px">${yr}</div>`;
    let yrTotal=0;
    months.forEach((mo,mi)=>{
      const key=`${yr}-${String(mi+1).padStart(2,'0')}`;
      const vids=byYM[key]||[];
      yrTotal+=vids.length;
      const intensity=vids.length?Math.max(0.08,vids.length/maxCount*0.55):0;
      const big=vids.filter(v=>v.video_type==='B').length;
      const small=vids.length-big;
      const isFuture=parseInt(yr)>now.getFullYear()||(parseInt(yr)===now.getFullYear()&&mi>now.getMonth());
      const isCurMonth=parseInt(yr)===now.getFullYear()&&mi===now.getMonth();
      h+=`<div style="display:flex;align-items:center;gap:3px;padding:2px 4px;margin:1px 0;border-radius:3px;background:${vids.length?`rgba(14,165,233,${intensity})`:'transparent'};${isCurMonth?'border:1px solid rgba(249,115,22,.25)':'border:1px solid transparent'}" title="${mo} ${yr}: ${vids.length} videos (${big}B, ${small}L)">`;
      h+=`<span style="font-size:8px;color:${isCurMonth?'#f97316':'var(--muted)'};width:20px;flex-shrink:0;font-weight:${isCurMonth?'700':'400'}">${mo}</span>`;
      h+=`<div style="flex:1;height:10px;background:rgba(120,113,145,.06);border-radius:2px;overflow:hidden;display:flex">`;
      if(big)h+=`<div style="width:${big/maxCount*100}%;height:100%;background:#1d4ed8;border-radius:2px 0 0 2px"></div>`;
      if(small)h+=`<div style="width:${small/maxCount*100}%;height:100%;background:#0ea5e9;${big?'':'border-radius:2px 0 0 2px'}"></div>`;
      h+=`</div>`;
      h+=`<span style="font-size:8px;font-weight:600;color:${isFuture?'var(--subtle)':'var(--text)'};width:12px;text-align:right;flex-shrink:0">${vids.length||''}</span>`;
      h+='</div>';
    });
    h+=`<div style="text-align:center;font-size:9px;font-weight:700;color:var(--text);margin-top:4px;padding-top:4px;border-top:1px solid var(--border)">${yrTotal}</div>`;
    h+='</div>';
  });
  h+='</div>';
  return h;
}
// Content-area rect for title-mode/calendar panel extension: #main has no max-width
// but includes #page-overview's own horizontal padding (clamp(12px,3vw,56px)), so using #main's
// raw rect overshoots the actual visible content by that padding on each side — inset by it here
// instead (2026-08-25 fix; previously .overview-cols, which is correctly inset but caps at
// max-width:1600px, making these panels too NARROW on wide screens instead of too wide).
function _vidOvContentRect(){
  const main=document.getElementById('main');
  if(!main)return null;
  const mr=main.getBoundingClientRect();
  const pageEl=document.getElementById('page-overview');
  const cs=pageEl?getComputedStyle(pageEl):null;
  const padL=cs?parseFloat(cs.paddingLeft)||0:0;
  const padR=cs?parseFloat(cs.paddingRight)||0:0;
  return{left:mr.left+padL,width:mr.width-padL-padR,top:mr.top,height:mr.height};
}
function _vidOvRenderCal(){
  // Renders into the #vidOvCalEmbed column that _renderVidOvMenu injects into #vidOvPanel
  // itself when _vidCalOpen — no longer a separate floating panel over the page (2026-08-25).
  const panel=document.getElementById('vidOvCalEmbed');
  if(!panel)return;
  const today=d2s(new Date());
  const allVids=(st.videos||[]).filter(v=>!v.is_deleted&&v.post_date&&v.status!=='idea');
  const vidsByDate={};
  allVids.forEach(v=>{const d=v.post_date;if(!vidsByDate[d])vidsByDate[d]=[];vidsByDate[d].push(v);});
  // Find earliest post date for scroll range
  const dates=allVids.map(v=>v.post_date).sort();
  const earliest=dates.length?dates[0]:today;
  const startY=parseInt(earliest.slice(0,4));
  const startM=parseInt(earliest.slice(5,7))-1;
  const now=new Date();
  // Extend to end of next year for future planning
  const endY=now.getFullYear()+1;const endM=11;
  const totalMonths=((endY*12+endM)-(startY*12+startM))+1;
  const _search=window._vidCalSearch||'';
  // Header
  const _ib='background:none;border:none;cursor:pointer;padding:0;display:flex;align-items:center;justify-content:center;width:20px;height:20px;flex-shrink:0';
  // Prev/next-month arrows removed (2026-09-01): _vidOvRenderCal always shows the full continuous
  // month range and never reads _vidCalMonth/_vidCalYear for scroll position, so those buttons were
  // dead weight \u2014 clicking them changed no visible state (pre-existing bug, see rules/videos.md).
  // Header gets its own tint (`.vid-cal-header`) so it visually reads as a sub-panel of the main
  // popup, not another instance of the same bar; the close button is the last flex child, same as
  // the main popup's own close button, so the two line up vertically \u2014 a visual cue this X closes
  // only the schedule.
  // No year/month <select> here (removed 2026-09-02, was here briefly) \u2014 a native <select>'s own
  // Year/Month selects are safe now that _vidOvKeyNav gates on typing focus (2026-09-02) \u2014 typing
  // "Dec" in here used to also fire 't'/'e'/'n'/'b'/'l'/'m' popup shortcuts since that handler never
  // checked what had focus; that's fixed at the source, not by avoiding <select> here.
  // Search/Today are solid white pills (no border) \u2014 matches the popup's other white "+" button
  // convention; a themed border/background here read as too dark to notice against the header tint.
  const _pillStyle='background:rgba(255,255,255,.92);color:#333;border:none;border-radius:6px;box-shadow:0 1px 3px rgba(0,0,0,.25)';
  if(window._vidCalSelY===undefined){window._vidCalSelY=now.getFullYear();window._vidCalSelM=now.getMonth();}
  const _selStyle=`${_pillStyle};padding:2px 4px;font-family:inherit;font-size:9px;font-weight:600;outline:none;flex-shrink:0`;
  const _yearOpts=[];for(let y=startY;y<=endY;y++)_yearOpts.push(`<option value="${y}"${y===window._vidCalSelY?' selected':''}>${y}</option>`);
  const _monthNames=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const _monthOpts=_monthNames.map((mn,i)=>`<option value="${i}"${i===window._vidCalSelM?' selected':''}>${mn}</option>`).join('');
  let html=`<div class="tod-tb-header vid-cal-header" style="position:relative">
    <select id="vidCalMonthSel" onchange="_vidCalGoToYM(document.getElementById('vidCalYearSel').value,this.value)" style="${_selStyle}">${_monthOpts}</select>
    <select id="vidCalYearSel" onchange="_vidCalGoToYM(this.value,document.getElementById('vidCalMonthSel').value)" style="${_selStyle}">${_yearOpts.join('')}</select>
    <button onclick="_vidCalToggleYear()" style="${_ib};color:${_vidCalYearView?'var(--accent)':'var(--muted)'}" title="Yearly overview (Y)"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></svg></button>
    <span style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);font-size:12px;font-weight:700;color:var(--text);letter-spacing:-.1px;pointer-events:none">Schedule</span>
    <div style="flex:1;min-width:6px"></div>
    <div style="position:relative;display:flex;align-items:center;min-width:0"><input id="vidCalSearchInput" type="text" autocomplete="off" placeholder="Search..." value="${_search.replace(/"/g,'&quot;')}" oninput="window._vidCalSearch=this.value;_vidOvRenderCal()" onkeydown="event.stopPropagation();if(event.key==='Escape'){window._vidCalSearch='';this.value='';_vidOvRenderCal();}" style="${_pillStyle};padding:3px 8px;font-family:inherit;font-size:10px;outline:none;width:100%;min-width:36px;max-width:100px;box-sizing:border-box">${_search?'<button onclick="_vidCalClearSearch()" style="position:absolute;right:4px;top:50%;transform:translateY(-50%);background:none;border:none;cursor:pointer;font-size:9px;color:#333;padding:0">\u2715</button>':''}</div>
    <button onclick="var n=new Date();_vidCalMonth=n.getMonth();_vidCalYear=n.getFullYear();window._vidCalSelY=n.getFullYear();window._vidCalSelM=n.getMonth();_vidOvRenderCal()" style="${_ib};${_pillStyle};font-size:9px;font-weight:700;width:auto;padding:2px 7px" title="Back to today (T)">Today</button>
    <button onclick="_vidOvCloseCal()" style="${_ib};color:var(--muted);margin-left:2px" title="Close schedule (doesn't close the videos popup)"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="square" stroke-linejoin="round"><line x1="19" y1="5" x2="5" y2="19"/><line x1="5" y1="5" x2="19" y2="19"/></svg></button>
  </div>`;
  if(_vidCalYearView){
    html+=_vidCalRenderYearView(allVids,today);
    panel.innerHTML=html;
    return;
  }
  // Fixed weekday row with left label spacer
  html+='<div style="display:flex;flex-shrink:0;padding:2px 10px 0"><div style="width:38px;flex-shrink:0"></div><div style="flex:1;display:grid;grid-template-columns:repeat(5,1fr);gap:1px;padding:0 2px">';
  ['Mon','Tue','Wed','Thu','Fri'].forEach(d=>{html+=`<div style="font-size:8px;font-weight:600;color:var(--muted);text-align:center;padding:1px 0">${d}</div>`;});
  html+='</div></div>';
  // Months in scrollable container from earliest to future
  html+='<div id="vidCalScroll" style="flex:1;overflow-y:auto;padding:2px 10px 6px" ondragover="event.preventDefault()">';
  for(let i=0;i<totalMonths;i++){
    let cm=startM+i,cy=startY;
    while(cm>11){cm-=12;cy++;}
    html+=_vidCalRenderMonth(cy,cm,vidsByDate,today,_search);
  }
  html+='</div>';
  panel.innerHTML=html;
  const scrollEl=document.getElementById('vidCalScroll');
  if(scrollEl&&!scrollEl._whlBound){
    scrollEl._whlBound=true;
    scrollEl.addEventListener('wheel',e=>{e.stopPropagation();},{passive:true});
  }
  // Scroll to current month at top
  if(scrollEl&&!_search){
    const curMonthKey=`${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}`;
    // Find first day cell of current month
    const firstCell=scrollEl.querySelector(`[data-caldate^="${curMonthKey}"]`);
    if(firstCell){
      const target=firstCell.closest('[style*="display:flex;align-items:stretch"]')||firstCell;
      // Scroll #vidCalScroll directly instead of scrollIntoView, which walks every scrollable
      // ancestor — now that the calendar lives inside #main (a real scroll container) rather than
      // its own body-appended fixed panel, scrollIntoView would drag #main's scroll position along
      // with it (2026-08-25 fix).
      scrollEl.scrollTop+=target.getBoundingClientRect().top-scrollEl.getBoundingClientRect().top;
    }
  }
  // Refocus search input if was searching
  if(_search){const si=document.getElementById('vidCalSearchInput');if(si){si.focus();si.setSelectionRange(si.value.length,si.value.length);}}
}
// ── Focus this week toggle ───────────────────────────────────────────────────
function _vidOvToggleFocusWk(){
  window._vidOvFocusWk=!window._vidOvFocusWk;
  localStorage._vidOvFocusWk=window._vidOvFocusWk?'1':'';
  _renderVidOvMenu();
}
// ── All Videos panel (In Progress + Ideas) ──────────────────────────────────
let _vidOvAllOpen=false;
let _voaSel=new Set(),_voaLast=null,_voaCopied=[];
function _voaGetRows(){const p=document.getElementById('vidOvAllEmbed');return p?[...p.querySelectorAll('[data-alldrag]')]:[]}
function _voaApplySel(){_voaGetRows().forEach(r=>{r.classList.toggle('vid-sel',_voaSel.has(r.dataset.alldrag));});}
function _voaRowClick(e,sid){
  if(e.target.closest('.vid-step-dot')||e.target.closest('button'))return;
  if(e.metaKey||e.ctrlKey){if(_voaSel.has(sid))_voaSel.delete(sid);else _voaSel.add(sid);}
  else if(e.shiftKey&&_voaLast){const rows=_voaGetRows().map(r=>r.dataset.alldrag);const a=rows.indexOf(_voaLast),b=rows.indexOf(sid);if(a>-1&&b>-1){const[lo,hi]=[Math.min(a,b),Math.max(a,b)];for(let i=lo;i<=hi;i++)_voaSel.add(rows[i]);}}
  else{if(_voaSel.size===1&&_voaSel.has(sid))_voaSel.clear();else{_voaSel.clear();_voaSel.add(sid);}}
  _voaLast=sid;_voaApplySel();
}
function _vidOvToggleAll(){
  if(_vidOvAllOpen){_vidOvCloseAll();return;}
  if(_vidCalOpen)_vidOvCloseCal();
  if(_vidOvAnOpen)_vidOvCloseAnalytics();
  if(_vidOvTitleMode)_vidOvCloseTitleMode();
  _vidOvAllOpen=true;_voaSel.clear();_voaLast=null;
  // Extends #vidOvPanel in place, same mechanism as _vidOvToggleCal (2026-09-01: this used to create
  // its own position:fixed floating panel over the page — converted to match Calendar/Title mode's
  // in-place extension per explicit request, so it sits beside the list instead of on top of it).
  const panel=document.getElementById('vidOvPanel');
  if(panel){
    const card=panel.parentElement;
    const cardRect=card?card.getBoundingClientRect():panel.getBoundingClientRect();
    const _cr=_vidOvContentRect();
    // Clamped so the panel's right edge can never land past the viewport itself — _vidOvContentRect()
    // is meant to already stay within it, but if that ever drifts (stale measurement, mid-resize),
    // an unclamped ext pushes Search/Today/Close off-screen with no way to reach them (2026-09-02 fix).
    let ext=_cr?Math.max(300,_cr.left+_cr.width-cardRect.right):_VID_CAL_W;
    ext=Math.min(ext,Math.max(150,window.innerWidth-10-cardRect.right));
    panel.dataset.calListW=Math.round(cardRect.width)+'px';
    panel.style.right=(-ext)+'px';
    if(card){card.style.overflow='visible';card.style.zIndex='60';}
  }
  _renderVidOvMenu();
  setTimeout(()=>{
    const _allClose=e=>{
      const vp=document.getElementById('vidOvPanel');
      if(!vp||!_vidOvAllOpen)return;
      if(!document.body.contains(e.target))return;
      const vm=document.getElementById('vidModal');const ctx=document.getElementById('vidCtxMenu');
      if(vm&&vm.classList.contains('open')&&vm.contains(e.target))return;
      if(ctx&&ctx.contains(e.target))return;
      if(e.type==='click'&&!vp.contains(e.target)){_vidOvCloseAll();document.removeEventListener('click',_allClose);document.removeEventListener('keydown',_allKey);}
    };
    const _allKey=e=>{
      if(!_vidOvAllOpen){document.removeEventListener('click',_allClose);document.removeEventListener('keydown',_allKey);return;}
      const vm=document.getElementById('vidModal');
      if(vm&&vm.classList.contains('open'))return;
      const _ct=document.activeElement?.tagName;
      const _typing=_ct==='INPUT'||_ct==='TEXTAREA'||_ct==='SELECT'||document.activeElement?.isContentEditable;
      if(_typing)return;
      if(e.key==='Escape'){if(_voaSel.size){_voaSel.clear();_voaApplySel();e.preventDefault();return;}_vidOvCloseAll();document.removeEventListener('click',_allClose);document.removeEventListener('keydown',_allKey);return;}
      if((e.key==='n'||e.key==='b')&&!e.metaKey&&!e.ctrlKey&&!e.altKey){e.preventDefault();_vidOvNewVideo('B');return;}
      if(e.key==='l'&&!e.metaKey&&!e.ctrlKey&&!e.altKey){e.preventDefault();_vidOvNewVideo('L');return;}
      // Delete/Backspace — delete selected
      if((e.key==='Delete'||e.key==='Backspace')&&_voaSel.size>0){e.preventDefault();const ids=[..._voaSel];const row=document.querySelector('[data-alldrag].vid-sel');_vidOvShowActionMenu(ids,row||null);return;}
      // Cmd+C — copy
      if((e.metaKey||e.ctrlKey)&&e.key==='c'&&_voaSel.size>0){e.preventDefault();_voaCopied=[];_voaSel.forEach(id=>{const v=(st.videos||[]).find(x=>String(x.id)===id);if(v)_voaCopied.push({...v});});if(typeof showToast==='function')showToast('Copied '+_voaCopied.length+' video(s)','#0ea5e9',1500);return;}
      // Cmd+V — paste
      if((e.metaKey||e.ctrlKey)&&e.key==='v'&&_voaCopied.length>0){e.preventDefault();_voaCopied.forEach(v=>{if(typeof _vidDuplicate==='function')_vidDuplicate(v.id);});setTimeout(()=>{_vidOvRenderAll();_renderVidOvMenu();},50);return;}
      const rows=_voaGetRows().map(r=>r.dataset.alldrag);
      // Arrow Up/Down — navigate selection
      if(e.key==='ArrowUp'||e.key==='ArrowDown'){
        const dir=e.key==='ArrowUp'?-1:1;
        // Cmd+Up/Down — reorder within status
        if((e.metaKey||e.ctrlKey)&&!e.shiftKey&&_voaSel.size>0){
          e.preventDefault();
          const selIds=[..._voaSel];
          const groups={};
          selIds.forEach(sid=>{const v=(st.videos||[]).find(x=>String(x.id)===sid);if(!v)return;const key=v.status+'|'+v.video_type;if(!groups[key])groups[key]=[];groups[key].push(v);});
          Object.values(groups).forEach(selVids=>{
            const sample=selVids[0];
            const siblings=(st.videos||[]).filter(x=>!x.is_deleted&&x.status===sample.status&&x.video_type===sample.video_type).sort((a,b)=>(a.vid_order??9999)-(b.vid_order??9999));
            siblings.forEach((s,i)=>{if(s.vid_order==null)s.vid_order=i;});
            const selSet=new Set(selVids.map(v=>String(v.id)));
            const selIdxs=siblings.map((s,i)=>selSet.has(String(s.id))?i:-1).filter(i=>i>=0).sort((a,b)=>a-b);
            if(!selIdxs.length)return;
            if(dir===-1&&selIdxs[0]===0)return;
            if(dir===1&&selIdxs[selIdxs.length-1]===siblings.length-1)return;
            if(dir===-1){const above=siblings[selIdxs[0]-1];selIdxs.forEach(i=>{siblings[i].vid_order--;});above.vid_order=siblings[selIdxs[selIdxs.length-1]].vid_order+1;}
            else{const below=siblings[selIdxs[selIdxs.length-1]+1];selIdxs.forEach(i=>{siblings[i].vid_order++;});below.vid_order=siblings[selIdxs[0]].vid_order-1;}
            siblings.forEach(s=>sbReqSilent('PATCH','videos',{vid_order:s.vid_order},`?id=eq.${s.id}`));
          });
          save();_vidOvRenderAll();_renderVidOvMenu();return;
        }
        // Shift+Up/Down — extend selection
        if(e.shiftKey&&!e.metaKey&&!e.ctrlKey){
          e.preventDefault();if(!rows.length)return;
          if(!_voaSel.size){const id=dir===-1?rows[rows.length-1]:rows[0];_voaSel.add(id);_voaLast=id;}
          else{const li=rows.indexOf(_voaLast);if(li===-1)return;const ni=li+dir;if(ni<0||ni>=rows.length)return;_voaSel.add(rows[ni]);_voaLast=rows[ni];}
          _voaApplySel();const sr=document.querySelector('[data-alldrag="'+_voaLast+'"]');if(sr)sr.scrollIntoView({block:'nearest'});return;
        }
        // Plain Up/Down — single navigate
        if(!e.metaKey&&!e.ctrlKey&&!e.shiftKey){
          e.preventDefault();if(!rows.length)return;
          if(!_voaSel.size){const id=dir===-1?rows[rows.length-1]:rows[0];_voaSel.clear();_voaSel.add(id);_voaLast=id;}
          else{const li=rows.indexOf(_voaLast);if(li===-1)return;const ni=li+dir;if(ni<0||ni>=rows.length)return;_voaSel.clear();_voaSel.add(rows[ni]);_voaLast=rows[ni];}
          _voaApplySel();const sr=document.querySelector('[data-alldrag="'+_voaLast+'"]');if(sr)sr.scrollIntoView({block:'nearest'});return;
        }
      }
      // Arrow Left/Right — move between statuses (idea ↔ in_progress ↔ up_next)
      // Works with toolbox selection OR video popup selection
      const _selIds=_voaSel.size>0?[..._voaSel]:(_vidOvSelVid?[_vidOvSelVid]:[]);
      if((e.key==='ArrowLeft'||e.key==='ArrowRight')&&_selIds.length>0){
        e.preventDefault();
        const isRight=e.key==='ArrowRight';
        // Right: up_next→in_progress→idea, Left: idea→in_progress→up_next
        const statusMap=isRight?{up_next:'in_progress',in_progress:'idea'}:{idea:'in_progress',in_progress:'up_next'};
        const allIds=_selIds;
        const vids=allIds.map(id=>(st.videos||[]).find(x=>String(x.id)===id)).filter(Boolean);
        const toMove=vids.filter(v=>statusMap[v.status]);
        if(!toMove.length)return;
        const undos=toMove.map(v=>({id:v.id,prev:v.status,prevBig:v.big_video_id,prevPost:v.post_date}));
        toMove.forEach(v=>{v.status=statusMap[v.status];});
        // When moving to idea, clear big_video_id and post_date for L videos
        toMove.forEach(v=>{if(v.status==='idea'){v.post_date=null;if(v.video_type!=='B'&&v.big_video_id){v.big_video_id=null;}}});
        // Move children of B videos
        const childUndos=[];
        toMove.filter(v=>v.video_type==='B').forEach(v=>{
          (st.videos||[]).filter(c=>!c.is_deleted&&String(c.big_video_id)===String(v.id)&&!_voaSel.has(String(c.id))).forEach(c=>{
            const ns=statusMap[c.status];if(ns){childUndos.push({id:c.id,prev:c.status,prevBig:c.big_video_id,prevPost:c.post_date});c.status=ns;if(ns==='idea'){c.big_video_id=null;c.post_date=null;}}
          });
        });
        // Clear selections after move
        if(_voaSel.size===0&&_vidOvSelVid){_vidOvSelVid=null;_vidOvSelIdx=-1;}
        save();_vidOvRenderAll();_renderVidOvMenu();renderAll();
        pushUndo(()=>{[...undos,...childUndos].forEach(u=>{const v2=(st.videos||[]).find(x=>String(x.id)===u.id);if(v2){v2.status=u.prev;v2.big_video_id=u.prevBig;v2.post_date=u.prevPost;}});save();_vidOvRenderAll();_renderVidOvMenu();renderAll();[...undos,...childUndos].forEach(u=>sbReqSilent('PATCH','videos',{status:u.prev,big_video_id:u.prevBig??null,post_date:u.prevPost??null},`?id=eq.${u.id}`));},'Move status');
        (async()=>{for(const v of toMove)await sbReqSilent('PATCH','videos',{status:v.status,big_video_id:v.big_video_id??null,post_date:v.post_date??null},`?id=eq.${v.id}`);for(const cm of childUndos){const c=(st.videos||[]).find(x=>String(x.id)===cm.id);if(c)await sbReqSilent('PATCH','videos',{status:c.status,big_video_id:c.big_video_id??null,post_date:c.post_date??null},`?id=eq.${c.id}`);}})();
        return;
      }
      // Enter — edit selected
      if(e.key==='Enter'&&_voaSel.size===1){e.preventDefault();const sid=[..._voaSel][0];if(typeof openVidEdit==='function')openVidEdit(sid);return;}
    };
    document.addEventListener('click',_allClose);
    document.addEventListener('keydown',_allKey);
  },100);
}
function _vidOvCloseAll(){
  // Same suppression saveVidModal sets around a Save so the add/edit modal's Save-click/Enter can
  // never also collapse the toolbox out from under it (mirrors closeVidOvMenu's own check, 2026-09-14
  // — this path wasn't guarded before, only the outer popup close was).
  if(window._vidOvSuppressClose)return;
  _vidOvAllOpen=false;_voaSel.clear();_voaLast=null;
  const panel=document.getElementById('vidOvPanel');
  if(panel){
    delete panel.dataset.calListW;
    const card=panel.parentElement;
    panel.style.right='0';panel.style.left='0';panel.style.width='';
    if(card){card.style.overflow='hidden';card.style.zIndex='';}
  }
  _renderVidOvMenu();
}
function _vidOvAllProgRow(v){
  const sid=String(v.id);
  const _hovBg=typeof _dk==='function'&&_dk()?'rgba(255,255,255,.04)':'rgba(0,0,0,.04)';
  const _sel=_voaSel.has(sid);
  const _isB=v.video_type==='B';
  const _xBtn=`<button class="vid-ov-x" onclick="event.stopPropagation();_vidOvXClick('${sid}',this)" title="Actions">✕</button>`;
  if(!_isB){
    // Standalone L video — render as small/child style
    let html=`<div data-vidrow="${sid}" data-alldrag="${sid}" draggable="true" ondragstart="dragId='vid::${sid}';event.dataTransfer.effectAllowed='move'" onclick="_voaRowClick(event,'${sid}')" ondblclick="if(typeof openVidEdit==='function')openVidEdit('${sid}')" oncontextmenu="if(typeof showVidCtx==='function')showVidCtx(event,'${sid}')" class="${_sel?'vid-sel':''}" style="padding:5px 6px;border-radius:6px;font-size:11px;font-weight:500;color:var(--muted);cursor:grab;display:flex;align-items:center;gap:5px" onmouseenter="if(!this.classList.contains('vid-sel'))this.style.background='${_hovBg}'" onmouseleave="if(!this.classList.contains('vid-sel'))this.style.background=''"><div style="width:12px;flex-shrink:0"></div><span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escHtml(v.topic||v.title)}</span><div style="display:flex;flex-shrink:0;align-items:center">${_vidOvStepDots(v,['step_build'])}</div><div class="vid-ov-pctx" style="width:14px;flex-shrink:0;position:relative;margin-left:2px;display:flex;align-items:center;justify-content:flex-end;line-height:12px">${_xBtn}</div></div>`;
    return html;
  }
  const _addBtn=`<div onclick="event.stopPropagation();_vidOvInlineAdd('${sid}',null,null,this.closest('[data-alldrag]'))" style="width:12px;min-width:12px;max-width:12px;height:12px;min-height:12px;max-height:12px;display:flex;align-items:center;justify-content:center;align-self:center;border-radius:2px;border:1px solid var(--border);background:var(--bg);color:var(--muted);cursor:pointer;flex-shrink:0;flex-grow:0;box-sizing:border-box;overflow:hidden" title="Add small video"><svg width="6" height="6" viewBox="0 0 6 6" style="display:block;flex-shrink:0" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"><line x1="3" y1="1" x2="3" y2="5"/><line x1="1" y1="3" x2="5" y2="3"/></svg></div>`;
  // Big row now DARK (bold var(--text)), matching how Big rows read in the Up Next list
  // (_vidOvMenuItem) — was flattened to plain var(--muted)/500 on 2026-09-14 to match Up Next's
  // OLD muted treatment at the time, but Up Next's own Big-row style has since become dark and
  // this "In Progress" column never followed, leaving the two visibly inconsistent (2026-09-22
  // feedback: "i want the big videos to have the darker text to match how they look in up
  // next"). Keep these two in sync going forward — if Up Next's Big-row style changes again,
  // mirror it here too.
  let html=`<div data-vidrow="${sid}" data-alldrag="${sid}" draggable="true" ondragstart="dragId='vid::${sid}';event.dataTransfer.effectAllowed='move'" ondragover="_vidOvNestDragOver(event)" ondragleave="_vidOvNestDragLeave(event)" ondrop="_vidOvNestDrop(event,'${sid}')" onclick="_voaRowClick(event,'${sid}')" ondblclick="if(typeof openVidEdit==='function')openVidEdit('${sid}')" oncontextmenu="if(typeof showVidCtx==='function')showVidCtx(event,'${sid}')" class="${_sel?'vid-sel':''}" style="padding:5px 6px;border-radius:6px;font-size:12px;font-weight:600;color:var(--text);cursor:grab;display:flex;align-items:center;gap:5px" onmouseenter="if(!this.classList.contains('vid-sel'))this.style.background='${_hovBg}'" onmouseleave="if(!this.classList.contains('vid-sel'))this.style.background=''">${_addBtn}<span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;line-height:12px">${escHtml(v.topic||v.title)}</span><div style="display:flex;flex-shrink:0;align-items:center">${_vidOvStepDots(v,['step_build'])}</div><div class="vid-ov-pctx" style="width:14px;flex-shrink:0;position:relative;margin-left:2px;display:flex;align-items:center;justify-content:flex-end;line-height:12px">${_xBtn}</div></div>`;
  // Show children (small videos) — numbered "1.", "2." like Up Next's own child rows, instead of just
  // a bare └ with no index (2026-09-14, per explicit request to make this list read more like Up Next).
  if(v.video_type==='B'){
    const children=(st.videos||[]).filter(c=>!c.is_deleted&&String(c.big_video_id)===sid&&(c.status==='in_progress'||c.status==='up_next')&&c.status===v.status).sort((a,b)=>(a.vid_order??9999)-(b.vid_order??9999));
    children.forEach((c,ci)=>{
      const csid=String(c.id);
      const _csel=_voaSel.has(csid);
      const _cxBtn=`<button class="vid-ov-x" onclick="event.stopPropagation();_vidOvXClick('${csid}',this)" title="Actions">✕</button>`;
      html+=`<div data-vidrow="${csid}" data-alldrag="${csid}" data-nest-parent="${sid}" draggable="true" ondragstart="dragId='vid::${csid}';event.dataTransfer.effectAllowed='move'" ondragover="_vidOvNestChildDragOver(event)" ondragleave="_vidOvNestChildDragLeave(event)" ondrop="_vidOvNestChildDrop(event,'${sid}','${csid}')" onclick="_voaRowClick(event,'${csid}')" ondblclick="if(typeof openVidEdit==='function')openVidEdit('${csid}')" oncontextmenu="if(typeof showVidCtx==='function')showVidCtx(event,'${csid}')" class="${_csel?'vid-sel':''}" style="padding:5px 6px;border-radius:6px;font-size:11px;font-weight:500;color:var(--muted);cursor:grab;display:flex;align-items:center;gap:5px" onmouseenter="if(!this.classList.contains('vid-sel'))this.style.background='${_hovBg}'" onmouseleave="if(!this.classList.contains('vid-sel'))this.style.background=''"><div style="width:8px;flex-shrink:0;box-sizing:border-box;display:flex;align-items:center;justify-content:center;color:rgba(140,135,160,.4);font-size:9px">└</div><span style="flex-shrink:0;min-width:0;width:16px;margin-left:-3px;margin-right:-1px;text-align:right;font-size:11px;font-weight:500;color:var(--muted);opacity:.55;font-variant-numeric:tabular-nums;font-family:Menlo,Consolas,monospace;overflow:visible">${ci+1}.</span><span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;line-height:11px">${escHtml(c.topic||c.title)}</span><div style="display:flex;flex-shrink:0;align-items:center">${_vidOvStepDots(c,['step_build'])}</div><div class="vid-ov-pctx" style="width:14px;flex-shrink:0;position:relative;margin-left:2px;display:flex;align-items:center;justify-content:flex-end;line-height:12px">${_cxBtn}</div></div>`;
    });
  }
  return html;
}
function _vidOvAllIdeaRow(v){
  const sid=String(v.id);
  const _hovBg=typeof _dk==='function'&&_dk()?'rgba(255,255,255,.04)':'rgba(0,0,0,.04)';
  const _sel=_voaSel.has(sid);
  const _xBtn=`<button class="vid-ov-x" onclick="event.stopPropagation();_vidOvBulkDelete(['${sid}'])" title="Delete" style="position:static;transform:none;width:14px;height:14px;font-size:10px">✕</button>`;
  return`<div data-vidrow="${sid}" data-alldrag="${sid}" draggable="true" ondragstart="dragId='vid::${sid}';event.dataTransfer.effectAllowed='move'" onclick="_voaRowClick(event,'${sid}')" ondblclick="if(typeof openVidEdit==='function')openVidEdit('${sid}')" oncontextmenu="if(typeof showVidCtx==='function')showVidCtx(event,'${sid}')" class="${_sel?'vid-sel':''}" style="padding:3px 8px 3px 10px;border-radius:6px;font-size:11px;font-weight:500;color:var(--text);cursor:grab;display:flex;align-items:center;gap:4px" onmouseenter="if(!this.classList.contains('vid-sel'))this.style.background='${_hovBg}'" onmouseleave="if(!this.classList.contains('vid-sel'))this.style.background=''"><span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;line-height:normal">${escHtml(v.topic||v.title)}</span>${_xBtn}</div>`;
}
function _vidOvRenderAll(){
  // Renders into the #vidOvAllEmbed column that _renderVidOvMenu injects into #vidOvPanel itself
  // when _vidOvAllOpen — no longer its own position:fixed floating panel over the page (2026-09-01,
  // converted to match Calendar's existing in-place embed pattern; see _vidOvToggleAll).
  const panel=document.getElementById('vidOvAllEmbed');
  if(!panel)return;
  const all=(st.videos||[]).filter(v=>!v.is_deleted);
  // In Progress — top-level B + standalone L (children shown under parent)
  const upNextIds=new Set(all.filter(v=>v.status==='up_next').map(v=>String(v.id)));
  const inProgAll=all.filter(v=>v.status==='in_progress'&&!(v.big_video_id&&upNextIds.has(String(v.big_video_id)))).sort((a,b)=>(a.vid_order??9999)-(b.vid_order??9999));
  const inProg=inProgAll.filter(v=>v.video_type==='B'||!v.big_video_id||!inProgAll.find(p=>String(p.id)===String(v.big_video_id)));
  const bigIdeas=all.filter(v=>v.status==='idea'&&v.video_type==='B').sort((a,b)=>(a.vid_order??9999)-(b.vid_order??9999));
  const littleIdeas=all.filter(v=>v.status==='idea'&&v.video_type!=='B').sort((a,b)=>(a.vid_order??9999)-(b.vid_order??9999));
  // 2-column layout: In Progress | Ideas
  let h=`<div onclick="if(!event.target.closest('[data-alldrag]')&&!event.target.closest('button')){_voaSel.clear();_voaLast=null;_voaApplySel()}" style="display:grid;grid-template-columns:1.5fr 1fr;grid-template-rows:auto 1fr;flex:1;min-height:0">`;
  // Column headers — height:26px (overrides .tod-tb-header's 31px min-height) to match the Up Next
  // list's own stage-dot header row height (_renderVidOvMenu), so the header row reads as one synced
  // strip across the list + both toolbox columns (2026-09-14). border-bottom:none overrides
  // .tod-tb-header's default rule under the text — Up Next's own header has no such rule, so these two
  // dropped theirs too for consistency. The "+" buttons are plain icon-only buttons (same svg/stroke as
  // the close-all ✕ below, no border box) so every header icon reads at the same visual weight — the
  // old bordered-text "+" looked noticeably smaller/lighter next to the ✕.
  h+=`<div class="tod-tb-header" style="grid-column:1;grid-row:1;border-right:1.5px solid rgba(210,205,228,.3);border-bottom:none;justify-content:flex-start;padding-left:14px;min-height:26px;height:26px;box-sizing:border-box;display:flex;align-items:center;gap:6px"><span style="font-size:9px;font-weight:600;color:var(--muted);letter-spacing:.03em;flex:1">In Progress</span><button onclick="event.stopPropagation();if(typeof _vidOvNewVideo==='function')_vidOvNewVideo('B','in_progress')" style="background:none;border:none;cursor:pointer;padding:0;width:14px;height:14px;display:flex;align-items:center;justify-content:center;color:var(--muted);flex-shrink:0" title="Add video to In Progress"><svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg></button></div>`;
  h+=`<div class="tod-tb-header" style="grid-column:2;grid-row:1;border-bottom:none;justify-content:flex-start;padding-left:14px;display:flex;align-items:center;gap:6px;min-height:26px;height:26px;box-sizing:border-box"><span style="font-size:9px;font-weight:600;color:var(--muted);letter-spacing:.03em;flex:1">Ideas</span><button onclick="event.stopPropagation();if(typeof openVidModal==='function')openVidModal()" style="background:none;border:none;cursor:pointer;padding:0;width:14px;height:14px;display:flex;align-items:center;justify-content:center;color:var(--muted);flex-shrink:0" title="Add idea (N)"><svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg></button><button onclick="event.stopPropagation();_vidOvCloseAll()" style="background:none;border:none;cursor:pointer;padding:0;width:14px;height:14px;display:flex;align-items:center;justify-content:center;color:var(--muted);flex-shrink:0" title="Close all videos"><svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" stroke-linejoin="round"><line x1="19" y1="5" x2="5" y2="19"/><line x1="5" y1="5" x2="19" y2="19"/></svg></button></div>`;
  // In Progress column — dblclick on blank space (not a row/button) adds directly into In Progress
  // instead of falling through to the list's own blank-dblclick handler, which always forces up_next
  // (2026-09-14 fix — previously a double-click here silently created an Up Next video instead).
  h+=`<div ondblclick="if(!event.target.closest('[data-vidrow]')&&!event.target.closest('button')){event.stopPropagation();if(typeof _vidOvNewVideo==='function')_vidOvNewVideo('B','in_progress');}" style="grid-column:1;grid-row:2;min-height:0;overflow-y:auto;border-right:1.5px solid rgba(210,205,228,.3);padding:4px" ondragover="event.preventDefault();this.style.background='rgba(245,158,11,.03)'" ondragleave="this.style.background=''" ondrop="this.style.background='';_vidOvAllDrop(event,'in_progress')">`;
  if(inProg.length){
    // Divider before a standalone L that directly follows a Big's own row/children — same "not part
    // of the group above it" clarification as the Up Next list (2026-09-11).
    let _prevWasBig=false;
    inProg.forEach(v=>{
      if(v.video_type!=='B'&&_prevWasBig)h+='<div style="height:1px;background:rgba(210,205,228,.3);margin:4px 6px"></div>';
      h+=_vidOvAllProgRow(v);
      _prevWasBig=v.video_type==='B';
    });
  }
  else h+='<div style="color:var(--muted);font-size:11px;padding:12px 10px;opacity:.5">Drag ideas here to start</div>';
  h+='</div>';
  // Ideas column — matching videos page style. The Big/Little sub-sections below are flex-shrink:0
  // (natural height, not stretched to fill), so whenever there aren't enough rows to fill the column
  // there's genuinely empty space beneath Little with no drop target of its own — a Small dropped there
  // used to just do nothing. ondragover/ondrop on this outer container now catch that blank space and
  // default to promoting the dropped video to a standalone Big (2026-09-15, per explicit request —
  // "pull a small video into the empty space to convert it to a big video"). The inner Big/Little
  // zones stopPropagation in their own ondrop so a drop actually landing on one of them isn't also
  // caught here and double-applied.
  h+=`<div ondragover="event.preventDefault()" ondrop="_vidOvAllDropType(event,'B')" style="grid-column:2;grid-row:2;min-height:0;overflow-y:auto;padding:4px;display:flex;flex-direction:column">`;
  if(bigIdeas.length||littleIdeas.length){
    // flex-shrink:0 — without it, this section's box (a flex child of the Ideas column) can be
    // squeezed shorter than its actual rows need whenever there isn't enough room, since its rows
    // are plain block content with no scroll of their own; the squeeze doesn't clip them, it just lets
    // the last few spill downward past the box's bottom edge, straight into the Little section that
    // starts right there — read as "Little's header overlapping Little's rows" (2026-09-02 fix,
    // confirmed live: box height measured shorter than scrollHeight until this was added).
    h+=`<div ondblclick="if(!event.target.closest('[data-vidrow]')&&!event.target.closest('button')){event.stopPropagation();if(typeof openVidModal==='function')openVidModal('B');}" style="min-height:30px;padding-bottom:4px;flex-shrink:0" ondragover="event.preventDefault();this.style.background='rgba(139,92,246,.03)'" ondragleave="this.style.background=''" ondrop="event.stopPropagation();this.style.background='';_vidOvAllDropType(event,'B')">`;
    // Big/Little labels tinted differently (subtle — same 9px/600/tracking treatment as before, just
    // no longer both flat var(--muted) grey) so the two idea sub-sections are easier to tell apart at
    // a glance (2026-09-14, per explicit request — kept low-contrast on purpose).
    h+=`<div style="font-size:9px;font-weight:600;color:rgba(124,58,237,.62);padding:4px 6px 4px 10px;letter-spacing:.03em">Big</div>`;
    if(bigIdeas.length)bigIdeas.forEach(v=>{h+=_vidOvAllIdeaRow(v);});
    else h+='<div style="color:var(--muted);font-size:10px;padding:4px 10px;opacity:.5">None</div>';
    h+='</div>';
    h+=`<div ondblclick="if(!event.target.closest('[data-vidrow]')&&!event.target.closest('button')){event.stopPropagation();if(typeof openVidModal==='function')openVidModal('L');}" style="min-height:30px;border-top:1px solid rgba(210,205,228,.15);padding-bottom:4px;flex-shrink:0" ondragover="event.preventDefault();this.style.background='rgba(139,92,246,.03)'" ondragleave="this.style.background=''" ondrop="event.stopPropagation();this.style.background='';_vidOvAllDropType(event,'L')">`;
    h+=`<div style="font-size:9px;font-weight:600;color:rgba(14,165,233,.65);padding:4px 6px 4px 10px;letter-spacing:.03em">Little</div>`;
    if(littleIdeas.length)littleIdeas.forEach(v=>{h+=_vidOvAllIdeaRow(v);});
    else h+='<div style="color:var(--muted);font-size:10px;padding:4px 10px;opacity:.5">None</div>';
    h+='</div>';
  }else{
    h+='<div style="color:var(--muted);font-size:11px;padding:12px 10px;opacity:.5">No ideas yet</div>';
  }
  h+='</div></div>';
  panel.innerHTML=h;
}
// Dropped in blank column/list space (missed the explicit nest zones — a Big row's middle band, or
// a specific child row): a BIG video just moves to newStatus, cascading its own children along with
// it (unchanged, long-standing behavior). A SMALL video instead gets PROMOTED to a standalone Big in
// newStatus (video_type→'B', big_video_id cleared) — 2026-09-14, replacing an earlier version of
// this fix that rejected the drop outright. Rejecting left the user with no way to pull a video out
// of a group via a blank-space drop at all; converting it to its own Big is the actually-useful
// action for "I dropped this small somewhere that isn't a specific group" — it can never end up in
// an invisible status+parent combination this way, since a promoted Big always has big_video_id=null.
//
// Multi-select-aware (2026-09-14): if the actually-dragged video is part of the current toolbox
// selection (_voaSel) or the Up Next list's own selection (_vidOvSelSet), and that selection has more
// than one video in it, the WHOLE selection moves together instead of just the one row the drag
// happened to start from — dragging several selected Up Next videos onto Ideas/In Progress/Up Next
// used to silently move only the single dragged one, which read as "multi-select drag is broken."
function _vidOvDragBatchIds(vidId){
  if(typeof _voaSel!=='undefined'&&_voaSel.has(vidId)&&_voaSel.size>1)return[..._voaSel];
  if(typeof _vidOvSelSet!=='undefined'&&_vidOvSelSet.has(vidId)&&_vidOvSelSet.size>1)return[..._vidOvSelSet];
  return[vidId];
}
function _vidOvAllDrop(event,newStatus){
  event.preventDefault();
  const vidId=(typeof dragId==='string'&&dragId.startsWith('vid::'))?dragId.replace('vid::',''):null;
  if(!vidId)return;
  const ids=_vidOvDragBatchIds(vidId);
  const undos=[];
  ids.forEach(id=>{
    const v=(st.videos||[]).find(x=>String(x.id)===String(id));if(!v)return;
    const prevType=v.video_type,prevBig=v.big_video_id,prevStatus=v.status,prevOrder=v.vid_order;
    const childUndos=[];
    const wasL=v.video_type!=='B';
    if(wasL){
      v.video_type='B';v.big_video_id=null;v.status=newStatus;
      const sibs=(st.videos||[]).filter(x=>!x.is_deleted&&x.video_type==='B'&&x.status===newStatus&&String(x.id)!==String(v.id));
      v.vid_order=(Math.max(0,...sibs.map(x=>x.vid_order??0)))+1;
    }else{
      v.status=newStatus;
      (st.videos||[]).filter(c=>!c.is_deleted&&String(c.big_video_id)===String(id)&&c.status!=='published').forEach(c=>{
        const cp=c.status;c.status=newStatus;
        childUndos.push({id:c.id,prev:cp});
        sbReqSilent('PATCH','videos',{status:newStatus},`?id=eq.${c.id}`);
      });
    }
    sbReqSilent('PATCH','videos',wasL?{video_type:'B',big_video_id:null,status:newStatus,vid_order:v.vid_order}:{status:newStatus},`?id=eq.${v.id}`);
    undos.push({id:v.id,prevType,prevBig,prevStatus,prevOrder,childUndos});
  });
  save();_vidOvRenderAll();_renderVidOvMenu();renderAll();
  pushUndo(()=>{
    undos.forEach(u=>{
      const v=(st.videos||[]).find(x=>String(x.id)===String(u.id));if(!v)return;
      v.video_type=u.prevType;v.big_video_id=u.prevBig;v.status=u.prevStatus;v.vid_order=u.prevOrder;
      u.childUndos.forEach(cu=>{const c=(st.videos||[]).find(x=>String(x.id)===String(cu.id));if(c){c.status=cu.prev;sbReqSilent('PATCH','videos',{status:cu.prev},`?id=eq.${cu.id}`);}});
      sbReqSilent('PATCH','videos',{video_type:u.prevType,big_video_id:u.prevBig??null,status:u.prevStatus,vid_order:u.prevOrder??null},`?id=eq.${v.id}`);
    });
    save();_vidOvRenderAll();_renderVidOvMenu();renderAll();
  },undos.length>1?`Changed status of ${undos.length} videos`:'Changed video status');
}
function _vidOvAllDropType(event,newType){
  event.preventDefault();
  const vidId=(typeof dragId==='string'&&dragId.startsWith('vid::'))?dragId.replace('vid::',''):null;
  if(!vidId)return;
  const ids=_vidOvDragBatchIds(vidId);
  const undos=[];
  ids.forEach(id=>{
    const v=(st.videos||[]).find(x=>String(x.id)===String(id));if(!v)return;
    const prevType=v.video_type,prevStatus=v.status,prevBig=v.big_video_id;
    v.video_type=newType;
    if(v.status!=='idea')v.status='idea';
    v.big_video_id=null;
    sbReqSilent('PATCH','videos',{video_type:newType,status:'idea',big_video_id:null},`?id=eq.${v.id}`);
    undos.push({id:v.id,prevType,prevStatus,prevBig});
  });
  save();_vidOvRenderAll();_renderVidOvMenu();renderAll();
  pushUndo(()=>{
    undos.forEach(u=>{
      const v=(st.videos||[]).find(x=>String(x.id)===String(u.id));if(!v)return;
      v.video_type=u.prevType;v.status=u.prevStatus;v.big_video_id=u.prevBig;
      sbReqSilent('PATCH','videos',{video_type:u.prevType,status:u.prevStatus,big_video_id:u.prevBig??null},`?id=eq.${v.id}`);
    });
    save();_vidOvRenderAll();_renderVidOvMenu();renderAll();
  },undos.length>1?`Changed type of ${undos.length} videos`:'Changed video type');
}
function _vidOvUpNextDrop(event){
  event.preventDefault();
  const vidId=(typeof dragId==='string'&&dragId.startsWith('vid::'))?dragId.replace('vid::',''):null;
  if(!vidId)return;
  const ids=_vidOvDragBatchIds(vidId);
  const undos=[];
  ids.forEach(id=>{
    const v=(st.videos||[]).find(x=>String(x.id)===String(id));if(!v)return;
    const prevType=v.video_type,prevBig=v.big_video_id,prevStatus=v.status,prevOrder=v.vid_order;
    const childUndos=[];
    const wasL=v.video_type!=='B';
    // Same "promote a Small to its own Big" behavior as _vidOvAllDrop (2026-09-14) — see its comment.
    // A Big with no status change (already up_next) still no-ops, same as before; a Small always does
    // the conversion even if its status happened to already read up_next, since the point here is
    // pulling it out of its group, not just the status bit.
    if(!wasL&&v.status==='up_next')return;
    if(wasL){
      v.video_type='B';v.big_video_id=null;v.status='up_next';
      const sibs=(st.videos||[]).filter(x=>!x.is_deleted&&x.video_type==='B'&&x.status==='up_next'&&String(x.id)!==String(v.id));
      v.vid_order=(Math.max(0,...sibs.map(x=>x.vid_order??0)))+1;
    }else{
      v.status='up_next';
      (st.videos||[]).filter(c=>!c.is_deleted&&String(c.big_video_id)===String(id)&&c.status!=='published').forEach(c=>{
        childUndos.push({id:c.id,prev:c.status});c.status='up_next';
        sbReqSilent('PATCH','videos',{status:'up_next'},`?id=eq.${c.id}`);
      });
    }
    sbReqSilent('PATCH','videos',wasL?{video_type:'B',big_video_id:null,status:'up_next',vid_order:v.vid_order}:{status:'up_next'},`?id=eq.${v.id}`);
    undos.push({id:v.id,prevType,prevBig,prevStatus,prevOrder,childUndos});
  });
  save();if(_vidOvAllOpen)_vidOvRenderAll();_renderVidOvMenu();renderAll();
  pushUndo(()=>{
    undos.forEach(u=>{
      const v=(st.videos||[]).find(x=>String(x.id)===String(u.id));if(!v)return;
      v.video_type=u.prevType;v.big_video_id=u.prevBig;v.status=u.prevStatus;v.vid_order=u.prevOrder;
      u.childUndos.forEach(cu=>{const c=(st.videos||[]).find(x=>String(x.id)===String(cu.id));if(c){c.status=cu.prev;sbReqSilent('PATCH','videos',{status:cu.prev},`?id=eq.${cu.id}`);}});
      sbReqSilent('PATCH','videos',{video_type:u.prevType,big_video_id:u.prevBig??null,status:u.prevStatus,vid_order:u.prevOrder??null},`?id=eq.${v.id}`);
    });
    save();if(_vidOvAllOpen)_vidOvRenderAll();_renderVidOvMenu();renderAll();
  },undos.length>1?`Moved ${undos.length} videos to up next`:'Moved to up next');
}
// ── Nest onto a Big video (Up Next list + toolbox In Progress column) ──────────
// A Big row is a valid nest target — dropping a Small (from Ideas or a standalone in In Progress)
// onto it assigns big_video_id and syncs status to the parent's. Dropping a BIG video onto it
// instead demotes the dragged Big into a Small under the target — its own former children get
// promoted to standalone (big_video_id cleared, status left untouched) rather than reparented or
// forced to idea, per explicit 2026-09-11 request (this is also why the render-time/status-change
// guards forcing standalone L → idea were removed — a promoted child needs somewhere to legally
// exist). Only the MIDDLE band of a Big row's own height is the nest target; the top/bottom bands
// pass the dragover through un-prevented so it bubbles to whatever container-level handler already
// owns that zone (the Up Next list's own B-reorder indicator line, or the toolbox column's
// status-change drop) — this is what lets simple reordering/status-drop keep working right next to
// the new nest behavior instead of the nest zone swallowing every drop on a Big row.
function _vidOvIsNestZone(e){
  const rect=e.currentTarget.getBoundingClientRect();
  if(!rect.height)return false;
  const rel=(e.clientY-rect.top)/rect.height;
  return rel>0.25&&rel<0.75;
}
function _vidOvNestDragOver(e){
  if(_vidOvIsNestZone(e)){e.preventDefault();e.stopPropagation();e.currentTarget.classList.add('vid-ov-nest-target');}
  else e.currentTarget.classList.remove('vid-ov-nest-target');
}
function _vidOvNestDragLeave(e){e.currentTarget.classList.remove('vid-ov-nest-target');}
function _vidOvNestDrop(e,targetBigId){
  e.currentTarget.classList.remove('vid-ov-nest-target');
  if(!_vidOvIsNestZone(e))return; // outside the middle band — let it bubble to the container's own drop handler
  e.preventDefault();e.stopPropagation();
  _vidOvNestCommit(targetBigId,null,false);
}
// ── Nest at a specific position between two existing children (2026-09-11) ────────────────────
// Dropping on a Big's own row (above) always appends to the end of its children; dropping on a
// CHILD row instead inserts before/after that specific sibling, split by which half of the child's
// own row height the cursor is over — same top/bottom-half convention used elsewhere for "insert
// here" (e.g. the reorder-indicator line). Every child row carries data-nest-parent so this can
// check whether the ALREADY-in-progress drag is a same-parent child reorder (the pre-existing
// indicator-line system in #vidOvContent, main list only) — if so this backs off entirely (no
// preventDefault/stopPropagation) so that system's own drop still fires exactly as it did before
// this feature existed; only a cross-parent nest (different parent, standalone, or a Big being
// demoted) is claimed here.
function _vidOvNestChildDragOver(e){
  e.preventDefault(); // always allow a drop here — matches this row's old unconditional preventDefault()
  if(_vidOvChildDrag){
    const dragC=(st.videos||[]).find(x=>String(x.id)===String(_vidOvChildDrag.dataset.cvid));
    if(dragC&&String(dragC.big_video_id)===String(e.currentTarget.dataset.nestParent)){
      e.currentTarget.classList.remove('vid-ov-nest-before','vid-ov-nest-after');
      return; // same-parent reorder already in flight — let it keep bubbling to the existing system
    }
  }
  e.stopPropagation();
  const rect=e.currentTarget.getBoundingClientRect();
  const before=(e.clientY-rect.top)/rect.height<0.5;
  e.currentTarget.classList.toggle('vid-ov-nest-before',before);
  e.currentTarget.classList.toggle('vid-ov-nest-after',!before);
}
function _vidOvNestChildDragLeave(e){e.currentTarget.classList.remove('vid-ov-nest-before','vid-ov-nest-after');}
function _vidOvNestChildDrop(e,targetBigId,refChildId){
  const isBefore=e.currentTarget.classList.contains('vid-ov-nest-before');
  e.currentTarget.classList.remove('vid-ov-nest-before','vid-ov-nest-after');
  if(_vidOvChildDrag){
    const dragC=(st.videos||[]).find(x=>String(x.id)===String(_vidOvChildDrag.dataset.cvid));
    if(dragC&&String(dragC.big_video_id)===String(targetBigId))return; // let the existing same-parent reorder drop run instead
  }
  e.preventDefault();e.stopPropagation();
  _vidOvNestCommit(targetBigId,refChildId,isBefore);
}
// Shared by both drop sites above. refChildId/insertBefore null/false = append to the end (dropped
// on the Big's own row); otherwise splices in next to that specific sibling.
function _vidOvNestCommit(targetBigId,refChildId,insertBefore){
  const draggedId=(typeof dragId==='string'&&dragId.startsWith('vid::'))?dragId.replace('vid::',''):null;
  if(!draggedId||String(draggedId)===String(targetBigId)||String(draggedId)===String(refChildId))return;
  const target=(st.videos||[]).find(x=>String(x.id)===String(targetBigId));
  if(!target||target.video_type!=='B'||target.is_deleted)return;
  // Multi-select-aware (2026-09-23, same _vidOvDragBatchIds pattern _vidOvUpNextDrop/_vidOvAllDrop
  // already used) — this nest-onto-a-different-Big drop never got that treatment when it was
  // built, so dragging several selected Small videos onto a different Big silently moved only
  // the single one the drag gesture happened to start from ("multi select and actions" bug report).
  const ids=_vidOvDragBatchIds(draggedId).filter(id=>String(id)!==String(targetBigId)&&String(id)!==String(refChildId));
  if(!ids.length)return;
  // No-op guard: a single item dropped back onto its own parent's own row (append-to-end path
  // only — a between-siblings drop should still be free to actually move it within the group).
  // Not worth extending to a multi-item batch: re-affirming an already-correct member's position
  // alongside genuinely-moving siblings is harmless, just a redundant PATCH for that one.
  if(refChildId==null&&ids.length===1){
    const only=(st.videos||[]).find(x=>String(x.id)===String(ids[0]));
    if(only&&only.video_type==='L'&&String(only.big_video_id)===String(targetBigId))return;
  }
  // Clear same-container reorder-drag state so a stale _vidOvBDrag/_vidOvChildDrag from this same
  // gesture can't also fire the container's own reorder branch on a later event.
  _vidOvBDrag=null;_vidOvChildDrag=null;_vidOvClearIndicator();

  const movingSet=new Set(ids.map(String));
  const siblings=(st.videos||[]).filter(c=>!c.is_deleted&&String(c.big_video_id)===String(targetBigId)&&!movingSet.has(String(c.id))).sort((a,b)=>(a.vid_order??9999)-(b.vid_order??9999));
  siblings.forEach((s,i)=>{if(s.vid_order==null)s.vid_order=i;});
  const refIdx=refChildId!=null?siblings.findIndex(s=>String(s.id)===String(refChildId)):-1;
  // baseOrder/step span the target slot (append-to-end, or the gap between two specific
  // siblings) so the WHOLE batch lands consecutively there — vid_order[i] = baseOrder+step*(i+1)
  // in every branch, keeping one formula regardless of how many are moving.
  let baseOrder,step;
  if(refIdx<0){
    baseOrder=Math.max(0,...siblings.map(s=>s.vid_order??0));step=1;
  }else if(insertBefore){
    const prevSib=siblings[refIdx-1];
    const lo=prevSib?prevSib.vid_order:siblings[refIdx].vid_order-(ids.length+1);
    baseOrder=lo;step=(siblings[refIdx].vid_order-lo)/(ids.length+1);
  }else{
    const nextSib=siblings[refIdx+1];
    const hi=nextSib?nextSib.vid_order:siblings[refIdx].vid_order+(ids.length+1);
    baseOrder=siblings[refIdx].vid_order;step=(hi-baseOrder)/(ids.length+1);
  }

  // Process in the batch's own existing relative vid_order (not selection-set insertion order),
  // so a multi-select nest doesn't scramble the videos relative to each other.
  const orderedDragged=ids.map(id=>(st.videos||[]).find(x=>String(x.id)===String(id))).filter(v=>v&&!v.is_deleted)
    .sort((a,b)=>(a.vid_order??9999)-(b.vid_order??9999));
  const undos=[];
  orderedDragged.forEach((dragged,i)=>{
    const prevType=dragged.video_type,prevBig=dragged.big_video_id,prevStatus=dragged.status,prevOrder=dragged.vid_order;
    const orphanUndo=[];
    if(prevType==='B'){
      (st.videos||[]).filter(c=>!c.is_deleted&&String(c.big_video_id)===String(dragged.id)).forEach(c=>{
        orphanUndo.push({id:c.id,prevBig:c.big_video_id});
        c.big_video_id=null;
        sbReqSilent('PATCH','videos',{big_video_id:null},`?id=eq.${c.id}`);
      });
    }
    dragged.video_type='L';
    dragged.big_video_id=parseInt(targetBigId)||targetBigId;
    if(dragged.status!==target.status&&dragged.status!=='published')dragged.status=target.status;
    dragged.vid_order=baseOrder+step*(i+1);
    sbReqSilent('PATCH','videos',{video_type:'L',big_video_id:dragged.big_video_id,status:dragged.status,vid_order:dragged.vid_order},`?id=eq.${dragged.id}`);
    undos.push({id:dragged.id,prevType,prevBig,prevStatus,prevOrder,orphanUndo});
  });
  if(!undos.length)return;

  save();_renderVidOvMenu();if(_vidOvAllOpen)_vidOvRenderAll();renderAll();

  const label=undos.length>1?`Moved ${undos.length} videos`:(undos[0].prevType==='B'?'Converted to small video':'Assigned to big video');
  pushUndo(()=>{
    undos.forEach(u=>{
      const v=(st.videos||[]).find(x=>String(x.id)===String(u.id));if(!v)return;
      v.video_type=u.prevType;v.big_video_id=u.prevBig;v.status=u.prevStatus;v.vid_order=u.prevOrder;
      u.orphanUndo.forEach(o=>{const c=(st.videos||[]).find(x=>String(x.id)===String(o.id));if(c){c.big_video_id=o.prevBig;sbReqSilent('PATCH','videos',{big_video_id:o.prevBig},`?id=eq.${o.id}`);}});
      sbReqSilent('PATCH','videos',{video_type:u.prevType,big_video_id:u.prevBig??null,status:u.prevStatus,vid_order:u.prevOrder??null},`?id=eq.${v.id}`);
    });
    save();_renderVidOvMenu();if(_vidOvAllOpen)_vidOvRenderAll();renderAll();
  },label);
}
// ── Analytics panel ─────────────────────────────────────────────────────────
let _vidOvAnOpen=false;
function _vidOvToggleAnalytics(){
  if(_vidOvAnOpen){_vidOvCloseAnalytics();return;}
  if(_vidCalOpen)_vidOvCloseCal();
  if(_vidOvAllOpen)_vidOvCloseAll();
  if(_vidOvTitleMode)_vidOvCloseTitleMode();
  _vidOvAnOpen=true;_vidOvRenderAnalyticsPanel();
  setTimeout(()=>{
    const _anClose=e=>{
      const p=document.getElementById('vidOvAnPanel');const vp=document.getElementById('vidOvPanel');
      if(!p||!_vidOvAnOpen)return;
      if(!document.body.contains(e.target))return;
      if(e.type==='click'&&!p.contains(e.target)&&(!vp||!vp.contains(e.target))){_vidOvCloseAnalytics();document.removeEventListener('click',_anClose);document.removeEventListener('keydown',_anKey);}
    };
    const _anKey=e=>{
      if(!_vidOvAnOpen){document.removeEventListener('click',_anClose);document.removeEventListener('keydown',_anKey);return;}
      if(e.key==='Escape'){_vidOvCloseAnalytics();document.removeEventListener('click',_anClose);document.removeEventListener('keydown',_anKey);}
    };
    document.addEventListener('click',_anClose);
    document.addEventListener('keydown',_anKey);
  },100);
}
function _vidOvCloseAnalytics(){
  _vidOvAnOpen=false;
  const el=document.getElementById('vidOvAnPanel');
  if(el){el.style.opacity='0';el.style.transform='translateX(12px)';setTimeout(()=>el.remove(),250);}
}
function _vidOvRenderAnalyticsPanel(){
  let panel=document.getElementById('vidOvAnPanel');
  // Built via inline styles (not a CSS class), so `body.dark` selectors in styles.css can't reach
  // it — branch the colors here instead. Computed and (re)applied on every call, not just at
  // creation (2026-08-25 fix): the panel used to only get colored once, when first created, so
  // toggling dark mode while it already existed left it stuck with whatever theme was active at
  // creation time. Same fix applied to all 3 vidOv floating panels (Calendar/All-videos/Analytics).
  const _bg=_dk()?'rgba(24,24,28,.98)':'rgba(255,255,255,.98)';
  const _bd=_dk()?'rgba(255,255,255,.08)':'rgba(210,205,228,.18)';
  const _sh=_dk()?'0 10px 30px rgba(0,0,0,.32)':'0 10px 30px rgba(0,0,0,.08)';
  if(!panel){
    panel=document.createElement('div');panel.id='vidOvAnPanel';
    const card=document.getElementById('vidOvPanel')?.closest('.card');
    // Span the full page content width (matching every other page's margins), not just the
    // right-hand column or the overview-cols max-width cap (2026-08-25: switched from
    // .overview-cols to #main, which has no max-width, to actually reach full page width).
    const rightPanel=_vidOvContentRect();
    if(card){
      const cr=card.getBoundingClientRect();
      const rr=rightPanel||{left:cr.right+10,width:700,top:cr.top,height:cr.height};
      panel.style.cssText=`position:fixed;top:${cr.top}px;left:${rr.left}px;width:${rr.width}px;height:${cr.height}px;z-index:200;background:${_bg};backdrop-filter:blur(12px);border:1px solid ${_bd};border-radius:16px;box-shadow:${_sh};overflow:hidden;display:flex;flex-direction:column;opacity:0;transform:translateX(12px);transition:opacity .25s ease,transform .25s ease`;
    }else{
      panel.style.cssText=`position:fixed;top:60px;right:20px;width:700px;bottom:20px;z-index:200;background:${_bg};backdrop-filter:blur(12px);border:1px solid ${_bd};border-radius:16px;box-shadow:${_sh};overflow:hidden;display:flex;flex-direction:column;opacity:0;transform:translateX(12px);transition:opacity .25s ease,transform .25s ease`;
    }
    document.body.appendChild(panel);
    requestAnimationFrame(()=>requestAnimationFrame(()=>{panel.style.opacity='1';panel.style.transform='translateX(0)';}));
  }else{
    panel.style.background=_bg;panel.style.borderColor=_bd;panel.style.boxShadow=_sh;
  }
  // Ensure YT data is loaded (may not be if videos page hasn't been visited) — read local cache
  // instantly, then trigger the SAME once-per-session guarded fetches the Videos page uses
  // (_ytEnsureFetch/_ytEnsureAnalyticsFetch, videos.js) so this panel isn't stuck showing nothing
  // just because the Videos page was never opened this session (2026-08-24 fix). Both functions
  // no-op if already fetched, so this never adds a second request — same quota footprint as before.
  if(typeof _ytData!=='undefined'&&!_ytData){
    try{const _lsc=JSON.parse(localStorage.getItem('_ytCache')||'null');
    if(_lsc&&_lsc.channelStats){_ytData=_lsc;if(typeof _ytBuildMatch==='function')_ytBuildMatch();}}catch(e){}
  }
  if(typeof _ytAnalytics!=='undefined'&&!_ytAnalytics){
    try{const _lac=JSON.parse(localStorage.getItem('_ytAnalyticsCache')||'null');
    if(_lac&&_lac.monthly)_ytAnalytics=_lac;}catch(e){}
  }
  if(typeof _ytEnsureFetch==='function')_ytEnsureFetch();
  if(typeof _ytEnsureAnalyticsFetch==='function')_ytEnsureAnalyticsFetch();
  // Reuse exact same analytics render from videos page
  const _anCloseBtn=`<button onclick="_vidOvCloseAnalytics()" title="Close" style="position:absolute;top:10px;right:10px;z-index:5;background:none;border:none;cursor:pointer;color:var(--muted);padding:3px;border-radius:4px;display:flex;align-items:center;justify-content:center"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="square" stroke-linejoin="round"><line x1="19" y1="5" x2="5" y2="19"/><line x1="5" y1="5" x2="19" y2="19"/></svg></button>`;
  if(typeof _vidRenderAnalytics==='function'){
    const content=_vidRenderAnalytics();
    panel.innerHTML=`<div style="position:relative;width:100%;height:100%;overflow-y:auto">${_anCloseBtn}${content}</div>`;
  }else{
    panel.innerHTML=`<div style="position:relative;width:100%;height:100%">${_anCloseBtn}<div style="padding:40px;text-align:center;color:var(--muted);font-size:12px">Analytics not available</div></div>`;
  }
}
let _vidCalDragId=null;
function _vidCalDrop(event,ds){
  event.preventDefault();event.currentTarget.classList.remove('vid-cal-drop');
  const vidId=_vidCalDragId||((typeof dragId==='string'&&dragId.startsWith('vid::'))?dragId.replace('vid::',''):null);
  _vidCalDragId=null;
  if(!vidId)return;
  const v=(st.videos||[]).find(x=>String(x.id)===String(vidId));if(!v)return;
  const prev=v.post_date;
  v.post_date=ds;
  save();_vidOvRenderCal();_renderVidOvMenu();renderAll();
  sbReqSilent('PATCH','videos',{post_date:ds},`?id=eq.${vidId}`);
  pushUndo(()=>{v.post_date=prev;save();_vidOvRenderCal();_renderVidOvMenu();renderAll();sbReqSilent('PATCH','videos',{post_date:prev},`?id=eq.${vidId}`);},'Moved post date');
}
let _vidOvChildDrag=null;
let _vidOvBDrag=null;
function _vidOvReorder(event,bigId,targetId){
  event.preventDefault();event.currentTarget.style.borderTop='';
  if(!_vidOvChildDrag)return;
  const dragId2=_vidOvChildDrag.dataset.cvid;
  if(!dragId2||dragId2===targetId)return;
  const children=(st.videos||[]).filter(c=>!c.is_deleted&&String(c.big_video_id)===String(bigId)).sort((a,b)=>(a.vid_order??9999)-(b.vid_order??9999));
  const fromIdx=children.findIndex(c=>String(c.id)===dragId2);
  const toIdx=children.findIndex(c=>String(c.id)===targetId);
  if(fromIdx<0||toIdx<0)return;
  const [moved]=children.splice(fromIdx,1);
  children.splice(toIdx,0,moved);
  children.forEach((c,i)=>{c.vid_order=i;sbReqSilent('PATCH','videos',{vid_order:i},`?id=eq.${c.id}`);});
  save();_renderVidOvMenu();
  pushUndo(()=>{children.splice(toIdx,1);children.splice(fromIdx,0,moved);children.sort((a,b)=>(a.vid_order??9999)-(b.vid_order??9999));children.forEach((c,i)=>{c.vid_order=i;sbReqSilent('PATCH','videos',{vid_order:i},`?id=eq.${c.id}`);});save();_renderVidOvMenu();},'Reordered video');
}
function _vidOvReorderAt(event,bigId,targetId){
  event.preventDefault();
  if(!_vidOvChildDrag)return;
  const dragId2=_vidOvChildDrag.dataset.cvid;
  if(!dragId2||dragId2===targetId)return;
  const children=(st.videos||[]).filter(c=>!c.is_deleted&&String(c.big_video_id)===String(bigId)).sort((a,b)=>(a.vid_order??9999)-(b.vid_order??9999));
  const fromIdx=children.findIndex(c=>String(c.id)===dragId2);
  let toIdx=children.findIndex(c=>String(c.id)===targetId);
  if(fromIdx<0||toIdx<0)return;
  // If mouse is below midpoint, insert after target
  const r=event.currentTarget.getBoundingClientRect();
  const insertAfter=event.clientY>=r.top+r.height/2;
  if(insertAfter)toIdx++;
  // Adjust for removal
  const [moved]=children.splice(fromIdx,1);
  if(fromIdx<toIdx)toIdx--;
  if(toIdx>children.length)toIdx=children.length;
  children.splice(toIdx,0,moved);
  children.forEach((c,i)=>{c.vid_order=i;sbReqSilent('PATCH','videos',{vid_order:i},`?id=eq.${c.id}`);});
  const savedFrom=fromIdx,savedTo=toIdx;
  save();_renderVidOvMenu();
  pushUndo(()=>{children.splice(savedTo,1);children.splice(savedFrom,0,moved);children.sort((a,b)=>(a.vid_order??9999)-(b.vid_order??9999));children.forEach((c,i)=>{c.vid_order=i;sbReqSilent('PATCH','videos',{vid_order:i},`?id=eq.${c.id}`);});save();_renderVidOvMenu();},'Reordered video');
}
let _vidOvDropLine=null;
let _vidOvDropLastIdx=-1;
function _vidOvDragIndicator(e){
  if(!_vidOvChildDrag&&!_vidOvBDrag)return;
  const cont=document.getElementById('vidOvContent');if(!cont)return;
  let rows;
  let _dragMode='child';
  if(_vidOvBDrag){
    _dragMode='B';
    rows=[...cont.querySelectorAll('[data-vidrow]')].filter(r=>!r.dataset.cvid);
  } else {
    const dragVid=_vidOvChildDrag.dataset.cvid;
    const dragV=(st.videos||[]).find(x=>String(x.id)===dragVid);if(!dragV)return;
    const bigId=String(dragV.big_video_id);
    rows=[...cont.querySelectorAll('[data-cvid]')].filter(r=>{
      const rv=(st.videos||[]).find(x=>String(x.id)===r.dataset.cvid);
      return rv&&String(rv.big_video_id)===bigId;
    });
    // If the cursor has left this group's own row span (dragged past it into blank space, or a
    // different group), don't force a same-parent reorder indicator — clear it and let
    // _vidOvContentDrop fall through to _vidOvUpNextDrop, which promotes the child to its own
    // standalone Big at the bottom instead (2026-09-15, per explicit request). Before this check, a
    // dragged child's target was computed purely from its ORIGINAL parent's siblings regardless of
    // where the cursor actually was, so it always snapped back into a same-parent reorder no matter
    // how far away — including into blank space, where nothing should reorder at all.
    if(rows.length){
      const parentRow=cont.querySelector(`[data-vidrow="${bigId}"]`);
      const _top=parentRow?parentRow.getBoundingClientRect().top:rows[0].getBoundingClientRect().top;
      const _bottom=rows[rows.length-1].getBoundingClientRect().bottom;
      if(e.clientY<_top-4||e.clientY>_bottom+4){_vidOvClearIndicator();return;}
    }
  }
  if(!rows.length)return;
  // Find nearest gap — use row centers so cursor anywhere in a row maps to above/below
  let bestIdx=0,bestDist=Infinity;
  rows.forEach((r,i)=>{
    const rect=r.getBoundingClientRect();
    const mid=rect.top+rect.height/2;
    if(e.clientY<mid){const d=mid-e.clientY;if(d<bestDist){bestDist=d;bestIdx=i;}}
    else{const d=e.clientY-mid;if(d<bestDist){bestDist=d;bestIdx=i+1;}}
  });
  // Hysteresis: only change position if cursor moved past 30% into another row's zone
  if(_vidOvDropLastIdx>=0&&_vidOvDropLastIdx!==bestIdx){
    const prevRow=rows[Math.min(_vidOvDropLastIdx,rows.length-1)];
    if(prevRow){const pr=prevRow.getBoundingClientRect();const threshold=pr.height*0.3;if(bestDist<threshold){bestIdx=_vidOvDropLastIdx;}}
  }
  // Show indicator line
  if(!_vidOvDropLine){_vidOvDropLine=document.createElement('div');_vidOvDropLine.style.cssText='height:2px;background:rgba(14,165,233,.6);border-radius:1px;pointer-events:none;margin:-1px 6px;box-shadow:0 0 4px rgba(14,165,233,.3);transition:transform .08s ease-out';}
  // Remove from old position
  if(_vidOvDropLine.parentNode)_vidOvDropLine.remove();
  // Insert at the gap
  const refRow=rows[bestIdx]||null;
  if(refRow)refRow.parentNode.insertBefore(_vidOvDropLine,refRow);
  else{const lastRow=rows[rows.length-1];if(lastRow&&lastRow.nextSibling)lastRow.parentNode.insertBefore(_vidOvDropLine,lastRow.nextSibling);else if(lastRow)lastRow.parentNode.appendChild(_vidOvDropLine);}
  _vidOvDropLine._dropIdx=bestIdx;_vidOvDropLine._dragMode=_dragMode;if(_dragMode==='child'){const dv2=_vidOvChildDrag.dataset.cvid;const dv3=(st.videos||[]).find(x=>String(x.id)===dv2);_vidOvDropLine._bigId=dv3?String(dv3.big_video_id):null;}else{_vidOvDropLine._bigId=null;}_vidOvDropLastIdx=bestIdx;
}
function _vidOvClearIndicator(){if(_vidOvDropLine&&_vidOvDropLine.parentNode)_vidOvDropLine.remove();_vidOvDropLastIdx=-1;}
// Keeps a Big video's children numerically grouped with it after a same-list reorder (drag or
// Cmd+Up/Down) moves the Big's own vid_order — children otherwise kept whatever vid_order they
// already had, which is harmless for THIS popup's own rendering (it looks children up fresh by
// big_video_id, not by vid_order, so they always render right after their parent regardless) but
// left them free to collide/tie with some OTHER Big's newly-normalized vid_order, or to sort out
// of step with their parent in a view that DOES do a flat global vid_order sort across B's and
// L's together (the dedicated Videos page's Current tab, `_vidDashList`/videos.js). Returns the
// {id, prevOrder} list for undo. `parentOrder` is the Big's NEW vid_order after the reorder.
function _vidCarryChildrenOrder(parentId,parentOrder){
  const children=(st.videos||[]).filter(c=>!c.is_deleted&&String(c.big_video_id)===String(parentId)).sort((a,b)=>(a.vid_order??9999)-(b.vid_order??9999));
  const prev=children.map(c=>({id:c.id,ord:c.vid_order}));
  children.forEach((c,i)=>{c.vid_order=parentOrder+0.01*(i+1);sbReqSilent('PATCH','videos',{vid_order:c.vid_order},`?id=eq.${c.id}`);});
  return prev;
}
function _vidOvContentDrop(event){
  event.preventDefault();
  // Child video drag reorder
  if(_vidOvChildDrag&&_vidOvDropLine&&_vidOvDropLine._bigId){
    const bigId=_vidOvDropLine._bigId;
    const toPos=_vidOvDropLine._dropIdx;
    _vidOvClearIndicator();
    const dragVid=_vidOvChildDrag.dataset.cvid;
    const children=(st.videos||[]).filter(c=>!c.is_deleted&&String(c.big_video_id)===bigId).sort((a,b)=>(a.vid_order??9999)-(b.vid_order??9999));
    const fromIdx=children.findIndex(c=>String(c.id)===dragVid);
    if(fromIdx<0)return;
    let toIdx=toPos;
    const origIds=children.map(c=>String(c.id));
    const prevOrders=children.map(c=>({id:c.id,ord:c.vid_order}));
    const [moved]=children.splice(fromIdx,1);
    if(fromIdx<toIdx)toIdx--;
    if(toIdx>children.length)toIdx=children.length;
    if(toIdx<0)toIdx=0;
    children.splice(toIdx,0,moved);
    if(JSON.stringify(children.map(c=>String(c.id)))===JSON.stringify(origIds))return; // dropped back where it started — no-op, no toast
    children.forEach((c,i)=>{c.vid_order=i;sbReqSilent('PATCH','videos',{vid_order:i},`?id=eq.${c.id}`);});
    save();_renderVidOvMenu();
    pushUndo(()=>{prevOrders.forEach(p=>{const c=(st.videos||[]).find(x=>String(x.id)===String(p.id));if(c){c.vid_order=p.ord;sbReqSilent('PATCH','videos',{vid_order:p.ord},`?id=eq.${p.id}`);}});save();_renderVidOvMenu();},'Reordered video');
    return;
  }
  // B video drag reorder
  if(_vidOvBDrag&&_vidOvDropLine&&_vidOvDropLine._dragMode==='B'){
    const toPos=_vidOvDropLine._dropIdx;
    _vidOvClearIndicator();
    const dragVid=_vidOvBDrag.dataset.vidrow;
    const bVids=(st.videos||[]).filter(v=>!v.is_deleted&&v.video_type==='B'&&v.status==='up_next').sort((a,b)=>(a.vid_order??9999)-(b.vid_order??9999));
    bVids.forEach((v,i)=>{if(v.vid_order==null)v.vid_order=i;});
    const fromIdx=bVids.findIndex(v=>String(v.id)===dragVid);
    if(fromIdx<0){_vidOvBDrag=null;return;}
    const origIds=bVids.map(v=>String(v.id));
    const prevOrders=bVids.map(v=>({id:v.id,ord:v.vid_order}));
    let toIdx=toPos;
    const [moved]=bVids.splice(fromIdx,1);
    if(fromIdx<toIdx)toIdx--;
    if(toIdx>bVids.length)toIdx=bVids.length;
    if(toIdx<0)toIdx=0;
    bVids.splice(toIdx,0,moved);
    _vidOvBDrag=null;
    if(JSON.stringify(bVids.map(v=>String(v.id)))===JSON.stringify(origIds))return; // dropped back where it started — no-op, no toast
    bVids.forEach((v,i)=>{v.vid_order=i;sbReqSilent('PATCH','videos',{vid_order:i},`?id=eq.${v.id}`);});
    // Carry every B's children along with its new vid_order (see _vidCarryChildrenOrder) — not
    // just the dragged one, since renumbering ALL B's to 0,1,2... can also shift where an
    // untouched B's own children need to sit relative to it.
    const childPrevOrders=bVids.map(v=>({parentId:String(v.id),children:_vidCarryChildrenOrder(v.id,v.vid_order)}));
    save();_renderVidOvMenu();
    pushUndo(()=>{
      prevOrders.forEach(p=>{const v=(st.videos||[]).find(x=>String(x.id)===String(p.id));if(v){v.vid_order=p.ord;sbReqSilent('PATCH','videos',{vid_order:p.ord},`?id=eq.${p.id}`);}});
      childPrevOrders.forEach(({children})=>children.forEach(p=>{const c=(st.videos||[]).find(x=>String(x.id)===String(p.id));if(c){c.vid_order=p.ord;sbReqSilent('PATCH','videos',{vid_order:p.ord??null},`?id=eq.${p.id}`);}}));
      save();_renderVidOvMenu();
    },'Reordered video');
    return;
  }
  _vidOvClearIndicator();
  // Fall through to up_next drop for non-child drags
  _vidOvUpNextDrop(event);
}
function _vidAssignToDay(vidId,ds){
  const map=_vidDayMap();
  const prev=map[String(vidId)]||null;
  map[String(vidId)]=ds;
  _vidDayMapSet(map);
  // Remove ALL timeblocks from old days (not just the first one)
  const _vidBlksRemoved=[];
  for(let i=st.blocks.length-1;i>=0;i--){const b=st.blocks[i];if(String(b._vidId)===String(vidId)&&b.ds!==ds){_vidBlksRemoved.push(st.blocks.splice(i,1)[0]);}}
  _vidBlksRemoved.forEach(b=>sbDeleteBlock(b.id));
  save();renderAll();if(document.getElementById('tbGrid'))renderDayTB();
  // Re-render panel if open
  const panel=document.getElementById('vidOvPanel');
  if(panel&&panel.style.display==='block')_renderVidOvMenu();
  pushUndo(()=>{const m2=_vidDayMap();if(prev)m2[String(vidId)]=prev;else delete m2[String(vidId)];_vidDayMapSet(m2);_vidBlksRemoved.forEach(b=>{st.blocks.push(b);sbSaveBlock(b);});save();renderAll();if(document.getElementById('tbGrid'))renderDayTB();const p2=document.getElementById('vidOvPanel');if(p2&&p2.style.display==='block')_renderVidOvMenu();},'Added video to calendar');
}
function _vidUnassignDay(vidId){
  const map=_vidDayMap();
  const prev=map[String(vidId)]||null;
  delete map[String(vidId)];
  _vidDayMapSet(map);
  // Remove linked timeblock
  const _vidBlkIdx=st.blocks.findIndex(b=>String(b._vidId)===String(vidId));
  const _vidBlkRemoved=_vidBlkIdx>=0?st.blocks.splice(_vidBlkIdx,1)[0]:null;
  if(_vidBlkRemoved)sbDeleteBlock(_vidBlkRemoved.id);
  save();renderAll();if(document.getElementById('tbGrid'))renderDayTB();
  const panel=document.getElementById('vidOvPanel');
  if(panel&&panel.style.display==='block')_renderVidOvMenu();
  if(prev)pushUndo(()=>{const m2=_vidDayMap();m2[String(vidId)]=prev;_vidDayMapSet(m2);if(_vidBlkRemoved){st.blocks.push(_vidBlkRemoved);sbSaveBlock(_vidBlkRemoved);}save();renderAll();if(document.getElementById('tbGrid'))renderDayTB();const p2=document.getElementById('vidOvPanel');if(p2&&p2.style.display==='block')_renderVidOvMenu();},'Removed video from calendar');
}
// A video's whole big/small group is complete only when the big AND every non-deleted small are
// published. Used to keep a finished member visible (grouped under its big) in the up-next list and
// in today/weekly until the entire group is done — smalls stay with their big and vice versa.
function _vidGroupFullyComplete(v){
  if(!v)return false;
  const bigId=v.video_type==='B'?String(v.id):(v.big_video_id?String(v.big_video_id):null);
  if(!bigId)return v.status==='published';
  const big=(st.videos||[]).find(x=>String(x.id)===bigId&&!x.is_deleted);
  if(big&&big.status!=='published')return false;
  const smalls=(st.videos||[]).filter(x=>!x.is_deleted&&String(x.big_video_id)===bigId);
  return smalls.every(s=>s.status==='published');
}
function _vidCompleteFromOv(vidId,anchorEl){
  const v=(st.videos||[]).find(x=>String(x.id)===String(vidId));
  if(!v)return;
  const coreSteps=typeof VID_STEPS_CORE!=='undefined'?VID_STEPS_CORE:['step_build','step_vo','step_cut','step_thumbnail','step_description'];
  const tabRequired=v.step_tableau_public&&v.step_tableau_public!=='na'&&v.step_tableau_public!=='done';

  // Mark core 5 stages done
  const vidPatch={};
  coreSteps.forEach(s=>{
    if(v[s]==='na')return;
    v[s]='done';vidPatch[s]='done';
  });

  // Always set to published (tab pending videos still show on overview)
  v.status='published';vidPatch.status='published';
  sbReqSilent('PATCH','videos',vidPatch,`?id=eq.${v.id}`);

  // Keep in day map so completed videos stay visible on today/weekly

  // Prompt for post date (creates tab task if needed)
  _vidPromptPostDate(vidId,anchorEl);
  save();renderAll();
  if(typeof renderVideosPageKeepScroll==='function')renderVideosPageKeepScroll();
}

let _vidOvPromptOpen=false;
function _vidPromptPostDate(vidId,anchorEl){
  if(_vidOvPromptOpen)return;
  const v=(st.videos||[]).find(x=>String(x.id)===String(vidId));if(!v)return;
  // If post_date already set AND link not needed, skip prompt
  const _tabReqP2=v.step_tableau_public&&v.step_tableau_public!=='na'&&v.step_tableau_public!=='done';
  if(v.post_date&&(!_tabReqP2||v.youtube_url)){_vidCreateTabUpTask(vidId,v.post_date);return;}
  _vidOvPromptOpen=true;
  // Prompt with a small popover near the anchor
  const ds=v.post_date||d2s(getDayDate(0));
  const overlay=document.createElement('div');overlay.style.cssText='position:fixed;inset:0;z-index:600';
  const pop=document.createElement('div');
  pop.style.cssText=`position:fixed;width:260px;padding:14px;background:${_dk()?'rgba(24,24,28,.98)':'rgba(255,255,255,.98)'};border:1px solid ${_dk()?'rgba(255,255,255,.08)':'rgba(210,205,228,.4)'};border-radius:10px;box-shadow:0 8px 24px rgba(0,0,0,${_dk()?'.4':'.15'});backdrop-filter:blur(12px);z-index:601`;
  if(anchorEl){
    const r=anchorEl.getBoundingClientRect();
    pop.style.top=Math.min(r.bottom+6,window.innerHeight-200)+'px';
    pop.style.left=Math.max(8,Math.min(r.left,window.innerWidth-280))+'px';
  }else{pop.style.top='50%';pop.style.left='50%';pop.style.transform='translate(-50%,-50%)';}
  const _tabReq=v.step_tableau_public&&v.step_tableau_public!=='na'&&v.step_tableau_public!=='done';
  pop.innerHTML=`
    <div style="font-size:12px;font-weight:600;margin-bottom:6px">Post Date — ${escHtml(v.topic||v.title)}</div>
    <p style="font-size:10px;color:var(--muted);margin:0 0 10px">${_tabReq?'A tab task will be created for this date.':'Video will be marked complete.'}</p>
    <div style="margin-bottom:10px"><input id="_vidPostDateInp" type="date" value="${ds}" style="width:100%;font-size:12px;padding:4px 6px;border:1px solid var(--border);border-radius:6px"></div>
    ${_tabReq?`<div style="margin-bottom:10px"><input id="_vidYtUrlInp" type="text" placeholder="YouTube link (optional)" value="${v.youtube_url||''}" style="width:100%;font-size:11px;padding:4px 6px;border:1px solid var(--border);border-radius:6px;box-sizing:border-box"></div>`:''}
    <div style="display:flex;justify-content:flex-end;gap:6px"><button class="btn btn-ghost btn-xs" id="_vidPostCancel">Cancel</button><button class="btn btn-dark btn-xs" id="_vidPostSave">Set Date</button></div>`;
  document.body.appendChild(overlay);document.body.appendChild(pop);
  const _cleanup=()=>{_vidOvPromptOpen=false;overlay.remove();pop.remove();};
  overlay.addEventListener('click',_cleanup);
  document.getElementById('_vidPostCancel').addEventListener('click',_cleanup);
  document.getElementById('_vidPostSave').addEventListener('click',async()=>{
    const postDate=document.getElementById('_vidPostDateInp').value;
    if(!postDate){_cleanup();return;}
    v.post_date=postDate;
    v.status='published';
    const ytInp=document.getElementById('_vidYtUrlInp');
    const ytUrl=ytInp?ytInp.value.trim():'';
    if(ytUrl)v.youtube_url=ytUrl;
    const vidPatch={post_date:postDate,status:'published'};if(ytUrl)vidPatch.youtube_url=ytUrl;
    await sbReqSilent('PATCH','videos',vidPatch,`?id=eq.${v.id}`);
    _cleanup();
    const _tr=v.step_tableau_public&&v.step_tableau_public!=='na'&&v.step_tableau_public!=='done';
    if(_tr){_vidCreateTabUpTask(vidId,postDate);}
    // Keep in day map — completed videos stay visible
    save();renderAll();
    if(typeof renderVideosPageKeepScroll==='function')renderVideosPageKeepScroll();
  });
  pop.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();document.getElementById('_vidPostSave').click();}if(e.key==='Escape')_cleanup();});
  setTimeout(()=>document.getElementById('_vidPostDateInp')?.focus(),60);
}

const _vidTabCreating=new Set();
async function _vidCreateTabUpTask(vidId,postDate){
  const v=(st.videos||[]).find(x=>String(x.id)===String(vidId));if(!v)return;
  // Check if task already exists or is being created
  const marker='_vid:'+vidId;
  if(_vidTabCreating.has(vidId))return;
  const existing=st.tasks.find(t=>t.notes&&t.notes.includes(marker));
  if(existing)return;
  _vidTabCreating.add(vidId);
  const name='Post Tab - '+(v.topic||v.title);
  const localId='l-'+Date.now();
  const t={id:localId,name,category:'Videos',due_date:postDate,done:false,important:false,notes:marker};
  st.tasks.push(t);
  // Create timeblock immediately with local task ID
  const tb={id:crypto.randomUUID(),title:name,ds:postDate,sm:450,dur:30,cat:'Videos',taskId:localId,_done:false};
  st.blocks.push(tb);
  save();renderAll();if(document.getElementById('tbGrid'))renderDayTB();
  const sv=await sbReq('POST','tasks',{name,category:'Videos',due_date:postDate,done:false,important:false,notes:marker});
  if(sv&&sv[0]){
    const i=st.tasks.findIndex(x=>x.id===localId);if(i>-1)st.tasks[i]=sv[0];
    tb.taskId=String(sv[0].id);
  }
  sbSaveBlock(tb);
  _vidTabCreating.delete(vidId);
}
function _vidCompleteTabUp(vidId){
  const v=(st.videos||[]).find(x=>String(x.id)===String(vidId));
  if(!v)return;
  const vidPatch={};
  // Mark both tab fields done
  ['step_tableau_public','step_upload_tableau'].forEach(s=>{if(v[s]&&v[s]!=='na'&&v[s]!=='done'){v[s]='done';vidPatch[s]='done';}});
  // Mark the auto-created tab task as done
  const marker='_vid:'+vidId;
  const tabTask=st.tasks.find(t=>t.notes&&t.notes.includes(marker)&&!t.done);
  if(tabTask){tabTask.done=true;sbReqSilent('PATCH','tasks',{done:true},`?id=eq.${tabTask.id}`);}
  // Keep in day map so completed videos stay visible on today/weekly
  sbReqSilent('PATCH','videos',vidPatch,`?id=eq.${v.id}`);
  save();renderAll();
  if(typeof renderVideosPageKeepScroll==='function')renderVideosPageKeepScroll();
}
function _vidUncompleteTabUp(vidId){
  const v=(st.videos||[]).find(x=>String(x.id)===String(vidId));
  if(!v)return;
  const vidPatch={};
  ['step_tableau_public','step_upload_tableau'].forEach(s=>{if(v[s]==='done'){v[s]='not_started';vidPatch[s]='not_started';}});
  if(Object.keys(vidPatch).length){
    sbReqSilent('PATCH','videos',vidPatch,`?id=eq.${v.id}`);
    save();renderAll();
    if(typeof renderVideosPageKeepScroll==='function')renderVideosPageKeepScroll();
  }
}
function _vidUncompleteFromOv(vidId){
  // Undo: set back to in_progress, clear steps
  const v=(st.videos||[]).find(x=>String(x.id)===String(vidId));
  if(!v)return;
  const steps=typeof VID_STEPS!=='undefined'?VID_STEPS:[];
  steps.forEach(s=>{if(v[s]==='done'){v[s]='not_started';}});
  if(v.step_upload_tableau==='done')v.step_upload_tableau='not_started';
  v.status='in_progress';
  sbReqSilent('PATCH','videos',{status:'in_progress',step_upload_tableau:v.step_upload_tableau,...Object.fromEntries(steps.filter(s=>v[s]!=='na').map(s=>[s,'not_started']))},`?id=eq.${v.id}`);
  // Delete auto-created tab/up task if it exists
  const marker='_vid:'+vidId;
  const taskIdx=st.tasks.findIndex(t=>t.notes&&t.notes.includes(marker));
  if(taskIdx>-1){
    const task=st.tasks[taskIdx];
    st.tasks.splice(taskIdx,1);
    if(String(task.id).startsWith('l-')){}else{sbReqSilent('DELETE','tasks',null,`?id=eq.${task.id}`);}
  }
  save();renderAll();
  if(typeof renderVideosPageKeepScroll==='function')renderVideosPageKeepScroll();
}

function _shopScrollTo(container,el){
  const ct=container.getBoundingClientRect(),er=el.getBoundingClientRect();
  if(er.top<ct.top)container.scrollTop-=ct.top-er.top;
  else if(er.bottom>ct.bottom)container.scrollTop+=er.bottom-ct.bottom;
}
function _shopOvKeyNav(e){
  // #shopOv shows EVERY undone shopping item (not date-filtered), so a shop item due today has a
  // row with the identical id in #shopOv AND #todList at the same time — "does this id exist in
  // #shopOv" is true almost always and can't tell us where the click actually happened. Only
  // _lastSelSurface (set once per click in selTask) can. Whichever list was last clicked owns the
  // keystroke — same pattern as _wkcColKeyNav vs _todListKeyNav.
  if(_lastSelSurface!=='shopOv')return false;
  if(!lastSelectedId||!lastSelectedId.startsWith('shop-cal-'))return false;
  const container=document.getElementById('shopOv');if(!container)return false;
  const shopSel=[...selectedTasks].filter(s=>s.startsWith('shop-cal-'));
  if(!shopSel.length)return false;
  const rows=[...container.querySelectorAll('.ti')];if(!rows.length)return false;
  const _typing=document.activeElement?.tagName==='INPUT'||document.activeElement?.tagName==='TEXTAREA'||document.activeElement?.tagName==='SELECT'||document.activeElement?.isContentEditable;
  if(_typing)return false;

  // Cmd+Up/Down: reorder selected items
  if((e.metaKey||e.ctrlKey)&&(e.key==='ArrowUp'||e.key==='ArrowDown')){
    e.preventDefault();
    const dir=e.key==='ArrowUp'?-1:1;
    const selIds=new Set(shopSel.map(s=>s.replace('shop-cal-','')));
    const sorted=_shopOvSort(st.shopping.filter(s=>!s.done));
    const prevOrders=sorted.map((s,i)=>({id:s.id,shop_order:i}));
    const idxs=[...selIds].map(id=>sorted.findIndex(s=>String(s.id)===id)).filter(i=>i>=0).sort((a,b)=>a-b);
    if(!idxs.length)return true;
    // Move the whole selected block past its one neighbor by splicing it out and reinserting —
    // simpler and symmetric for up/down and single/multi-select than juggling shop_order deltas.
    // Manual order controls position WITHIN a tier, but can't cross the calendar/non-calendar
    // tier boundary (_shopOvSort) — that would just get re-sorted back on next render, so it's
    // blocked outright (no-op) rather than left to silently snap back.
    if(dir===-1){
      if(idxs[0]===0)return true;
      if(!!sorted[idxs[0]-1].due_date!==!!sorted[idxs[0]].due_date)return true;
      const moved=sorted.splice(idxs[0]-1,1)[0];
      sorted.splice(idxs[idxs.length-1],0,moved);
    } else {
      if(idxs[idxs.length-1]===sorted.length-1)return true;
      if(!!sorted[idxs[idxs.length-1]+1].due_date!==!!sorted[idxs[idxs.length-1]].due_date)return true;
      const moved=sorted.splice(idxs[idxs.length-1]+1,1)[0];
      sorted.splice(idxs[0],0,moved);
    }
    sorted.forEach((s,i)=>{s.shop_order=i;sbReqNullable('PATCH','shopping_list',{shop_order:i},`?id=eq.${s.id}`);});
    // Leading edge of the moved block in the direction of travel — the one that needs to stay
    // in view (_shopScrollTo only moves the viewport if it's actually off-screen, so this doesn't
    // reintroduce the old "jumps every keypress" problem for moves that stay in view).
    const newIdxs=[...selIds].map(id=>sorted.findIndex(s=>String(s.id)===id));
    const boundaryId=dir===-1?sorted[Math.min(...newIdxs)].id:sorted[Math.max(...newIdxs)].id;
    save();renderShopOv();
    pushUndo(()=>{prevOrders.forEach(({id,shop_order})=>{const it=st.shopping.find(x=>String(x.id)===String(id));if(it){it.shop_order=shop_order;sbReqNullable('PATCH','shopping_list',{shop_order:shop_order??null},`?id=eq.${id}`);}});save();renderShopOv();},'Reorder shopping');
    // Re-select after render
    setTimeout(()=>{
      selIds.forEach(id=>selectedTasks.add('shop-cal-'+id));applySelHighlight();
      const bEl=document.getElementById('ti-shop-cal-'+boundaryId);
      if(bEl)_shopScrollTo(container,bEl);
    },20);
    return true;
  }

  // Arrow Up/Down: navigate selection
  if(e.key==='ArrowUp'||e.key==='ArrowDown'){
    e.preventDefault();
    const allIds=rows.map(r=>r.id.replace('ti-',''));
    const lastSel=shopSel[shopSel.length-1];
    const curIdx=allIds.indexOf(lastSel);
    const newIdx=e.key==='ArrowUp'?Math.max(0,curIdx-1):Math.min(allIds.length-1,curIdx+1);
    const newId=allIds[newIdx];
    if(e.shiftKey){
      selectedTasks.add(newId);lastSelectedId=newId;
    } else {
      selectedTasks.clear();selectedTasks.add(newId);lastSelectedId=newId;
    }
    applySelHighlight();
    // Scroll into view within container
    const el=document.getElementById('ti-'+newId);
    if(el)_shopScrollTo(container,el);
    return true;
  }

  // Delete/Backspace: delete selected
  if(e.key==='Delete'||e.key==='Backspace'){
    e.preventDefault();
    const ids=new Set(shopSel.map(s=>s.replace('shop-cal-','')));
    const copies=[];ids.forEach(id=>{const s=st.shopping.find(x=>String(x.id)===String(id));if(s)copies.push({...s});});
    ids.forEach(id=>{st.shopping=st.shopping.filter(x=>String(x.id)!==String(id));});
    selectedTasks.clear();save();renderShopOv();if(typeof renderShopFull==='function')renderShopFull();
    pushUndo(()=>{copies.forEach(c=>st.shopping.push(c));save();renderShopOv();if(typeof renderShopFull==='function')renderShopFull();copies.forEach(c=>sbReq('POST','shopping_list',{name:c.name,store:c.store,done:c.done,due_date:c.due_date,shop_order:c.shop_order}));},'Deleted '+copies.length+' item'+(copies.length>1?'s':''));
    ids.forEach(id=>sbReq('DELETE','shopping_list',null,`?id=eq.${id}`));
    return true;
  }

  return false;
}
function _shopOvGetSelIds(clickedId){
  const ids=new Set([String(clickedId)]);
  selectedTasks.forEach(sid=>{if(sid.startsWith('shop-cal-'))ids.add(sid.replace('shop-cal-',''));});
  return ids;
}
function _shopOvMoveToTop(ids){
  const prevOrders=st.shopping.filter(x=>!x.done).map(x=>({id:x.id,shop_order:x.shop_order}));
  const sorted=_shopOvSort(st.shopping.filter(s=>!s.done));
  const moving=sorted.filter(s=>ids.has(String(s.id)));
  const rest=sorted.filter(s=>!ids.has(String(s.id)));
  [...moving,...rest].forEach((s,i)=>s.shop_order=i);
  save();st.shopping.filter(x=>!x.done).forEach(it=>sbReqNullable('PATCH','shopping_list',{shop_order:it.shop_order??null},`?id=eq.${it.id}`));
  pushUndo(()=>{prevOrders.forEach(({id,shop_order})=>{const it=st.shopping.find(x=>String(x.id)===String(id));if(it){it.shop_order=shop_order;sbReqNullable('PATCH','shopping_list',{shop_order:shop_order??null},`?id=eq.${id}`);}});renderShopOv();},'Move to top');
  renderShopOv();
}
function _shopOvMoveToBottom(ids){
  const prevOrders=st.shopping.filter(x=>!x.done).map(x=>({id:x.id,shop_order:x.shop_order}));
  const sorted=_shopOvSort(st.shopping.filter(s=>!s.done));
  const rest=sorted.filter(s=>!ids.has(String(s.id)));
  const moving=sorted.filter(s=>ids.has(String(s.id)));
  [...rest,...moving].forEach((s,i)=>s.shop_order=i);
  save();st.shopping.filter(x=>!x.done).forEach(it=>sbReqNullable('PATCH','shopping_list',{shop_order:it.shop_order??null},`?id=eq.${it.id}`));
  pushUndo(()=>{prevOrders.forEach(({id,shop_order})=>{const it=st.shopping.find(x=>String(x.id)===String(id));if(it){it.shop_order=shop_order;sbReqNullable('PATCH','shopping_list',{shop_order:shop_order??null},`?id=eq.${id}`);}});renderShopOv();},'Move to bottom');
  renderShopOv();
}
function _shopOvCtx(e,shopId){
  e.preventDefault();e.stopPropagation();
  // Ensure clicked item is selected
  if(!selectedTasks.has('shop-cal-'+shopId))selTask(e,'shop-cal-'+shopId);
  const ids=_shopOvGetSelIds(shopId);
  const count=ids.size;
  const label=count>1?count+' items':'item';
  // Remove existing
  let menu=document.getElementById('shopOvCtxMenu');
  if(menu)menu.remove();
  menu=document.createElement('div');
  menu.id='shopOvCtxMenu';
  menu.className='vid-ov-action-menu';
  menu.style.cssText=`position:fixed;left:${Math.min(e.clientX,window.innerWidth-160)}px;top:${Math.min(e.clientY,window.innerHeight-140)}px;z-index:99999;min-width:150px`;
  menu.innerHTML=`<div class="vid-ov-action-item" data-i="top" style="padding:6px 14px;cursor:pointer">↑  Move to top</div><div class="vid-ov-action-item" data-i="bot" style="padding:6px 14px;cursor:pointer">↓  Move to bottom</div><div style="height:1px;margin:3px 8px;background:var(--border)"></div><div class="vid-ov-action-item" data-i="edit" style="padding:6px 14px;cursor:pointer">✏️  Edit</div><div class="vid-ov-action-item" data-i="del" style="padding:6px 14px;cursor:pointer;color:#ef4444">✕  Delete ${label}</div>`;
  document.body.appendChild(menu);
  menu.querySelector('[data-i="top"]').onclick=()=>{menu.remove();_shopOvMoveToTop(ids);};
  menu.querySelector('[data-i="bot"]').onclick=()=>{menu.remove();_shopOvMoveToBottom(ids);};
  menu.querySelector('[data-i="edit"]').onclick=()=>{menu.remove();if(typeof openEditShop==='function')openEditShop(shopId);};
  menu.querySelector('[data-i="del"]').onclick=()=>{
    menu.remove();
    const copies=[];ids.forEach(id=>{const s=st.shopping.find(x=>String(x.id)===String(id));if(s)copies.push({...s});});
    ids.forEach(id=>{st.shopping=st.shopping.filter(x=>String(x.id)!==String(id));});
    selectedTasks.clear();save();renderShopOv();if(typeof renderShopFull==='function')renderShopFull();
    pushUndo(()=>{copies.forEach(c=>st.shopping.push(c));save();renderShopOv();if(typeof renderShopFull==='function')renderShopFull();copies.forEach(c=>sbReq('POST','shopping_list',{name:c.name,store:c.store,done:c.done,due_date:c.due_date,shop_order:c.shop_order}));},'Deleted '+copies.length+' item'+(copies.length>1?'s':''));
    ids.forEach(id=>sbReq('DELETE','shopping_list',null,`?id=eq.${id}`));
  };
  const _close=ev=>{if(!menu.contains(ev.target)){menu.remove();document.removeEventListener('mousedown',_close);}};
  setTimeout(()=>document.addEventListener('mousedown',_close),50);
  const _esc=ev=>{if(ev.key==='Escape'){menu.remove();document.removeEventListener('keydown',_esc);document.removeEventListener('mousedown',_close);}};
  document.addEventListener('keydown',_esc);
}
function renderShopOv(){
  const shopSorted=_shopOvSort(st.shopping.filter(s=>!s.done));
  const container=document.getElementById('shopOv');
  container.style.maxHeight='';
  container.innerHTML='';
  // Set up container DnD for in-list reorder (once per container lifetime)
  if(!container._shopDnDSetup){
    container._shopDnDSetup=true;
    let _shopScrollRAF=null;
    container.addEventListener('dragover',e=>{
      if(!dragId||!dragId.startsWith('shop::'))return;
      e.preventDefault();
      // Auto-scroll near edges
      const rect=container.getBoundingClientRect();
      const edge=30;
      const speed=6;
      cancelAnimationFrame(_shopScrollRAF);
      if(e.clientY-rect.top<edge)container.scrollTop-=speed;
      else if(rect.bottom-e.clientY<edge)container.scrollTop+=speed;
      let ph=container.querySelector('.shop-ov-ph');
      if(!ph){ph=document.createElement('div');ph.className='shop-ov-ph';ph.style.cssText='height:2px;margin:2px 10px;border-radius:99px;background:rgba(150,150,160,.5);pointer-events:none;flex-shrink:0';container.appendChild(ph);}
      const rows=[...container.querySelectorAll('.ti')];
      let inserted=false;
      for(const r of rows){const rc=r.getBoundingClientRect();if(e.clientY<rc.top+rc.height/2){container.insertBefore(ph,r);inserted=true;break;}}
      if(!inserted&&rows.length)rows[rows.length-1].after(ph);
    });
    container.addEventListener('dragleave',e=>{
      if(!container.contains(e.relatedTarget)){const ph=container.querySelector('.shop-ov-ph');if(ph)ph.remove();}
    });
    container.addEventListener('drop',e=>{
      e.preventDefault();
      const ph=container.querySelector('.shop-ov-ph');
      if(!dragId||!dragId.startsWith('shop::'))return;
      const shopId=dragId.split('::')[1];
      const s=st.shopping.find(x=>String(x.id)===String(shopId));
      if(!s){if(ph)ph.remove();return;}
      if(!ph)return; // no placeholder means not a reorder drop
      const prevOrders=st.shopping.filter(x=>!x.done).map(x=>({id:x.id,shop_order:x.shop_order}));
      // Multi-select: gather all selected shop IDs (include dragged)
      const selShopIds=new Set([shopId]);
      selectedTasks.forEach(sid=>{if(sid.startsWith('shop-cal-'))selShopIds.add(sid.replace('shop-cal-',''));});
      const allRows=[...container.querySelectorAll('.ti')];
      const children=[...container.children];
      const phIdx=children.indexOf(ph);
      const before=allRows.filter(r=>children.indexOf(r)<phIdx&&!selShopIds.has(r.id.replace('ti-shop-cal-',''))).map(r=>r.id.replace('ti-shop-cal-',''));
      const after=allRows.filter(r=>children.indexOf(r)>=phIdx&&!selShopIds.has(r.id.replace('ti-shop-cal-',''))).map(r=>r.id.replace('ti-shop-cal-',''));
      const orderedIds=[...before,...selShopIds,...after];
      orderedIds.forEach((id,i)=>{const it=st.shopping.find(x=>String(x.id)===String(id));if(it)it.shop_order=i;});
      ph.remove();
      save();
      st.shopping.filter(x=>!x.done).forEach(it=>sbReqNullable('PATCH','shopping_list',{shop_order:it.shop_order??null},`?id=eq.${it.id}`));
      pushUndo(()=>{prevOrders.forEach(({id,shop_order})=>{const it=st.shopping.find(x=>String(x.id)===String(id));if(it){it.shop_order=shop_order;sbReqNullable('PATCH','shopping_list',{shop_order:shop_order??null},`?id=eq.${id}`);}});renderShopOv();},'Reorder shopping');
      renderShopOv();
    });
  }
  shopSorted.forEach(s=>{
    const el=document.createElement('div');
    el.className='ti'+(s.link?' has-link':'');el.id='ti-shop-cal-'+s.id;el.style.cssText='margin:0 6px;padding:3px 22px 3px 10px';
    el.draggable=true;
    el.addEventListener('dragstart',e=>{if(e.target.closest('.chk-wrap,.delbtn'))return;e.stopPropagation();dragId='shop::'+s.id;e.dataTransfer.effectAllowed='move';el.style.opacity='.4';document.body.classList.add('body-dragging');showWkcEdges(true);});
    el.addEventListener('dragend',()=>{el.style.opacity='';document.body.classList.remove('body-dragging');showWkcEdges(false);const ph=container.querySelector('.shop-ov-ph');if(ph)ph.remove();dragId=null;});
    el.innerHTML=
      `<label class="chk-wrap"><input type="checkbox" class="chk"${s.done?' checked':''}></label>`+
      `<span class="tn">${escHtml(s.name)}</span>`+
      `<span class="cpill" style="background:none;color:var(--subtle);border:none;box-shadow:none;backdrop-filter:none;-webkit-backdrop-filter:none;padding:0;flex-shrink:0">${escHtml(s.store||'')}</span>`+
      _shopLinkBadge(s.link)+
      `<button class="delbtn">✕</button>`;
    el.addEventListener('click',e=>tiClickShop(e,s.id));
    el.addEventListener('dblclick',e=>tiDblShop(e,s.id));
    el.addEventListener('contextmenu',e=>_shopOvCtx(e,s.id));
    el.querySelector('.chk-wrap').addEventListener('click',e=>e.stopPropagation());
    el.querySelector('.chk').addEventListener('change',e=>togShop(s.id,e.target.checked));
    el.querySelector('.delbtn').addEventListener('click',e=>{e.stopPropagation();delShop(s.id);});
    container.appendChild(el);
  });
  _attachListRubberBand(container);
}

// ── Virtual recurring task row for This Week ─────────────────────────────────
function tRowWk(t){
  if(t._virtual){
    const s=gc((t._isWrec||t._isWrRule)?'weekly_reset':'recurring');
    const _wkCtxMenu=t._isWrRule?`showWrRuleCtx(event,'${t._ruleId}','${t._wkKey||getWkKey(wkOff)}')`:`showWrRuleCtx(event,'${t._recId}','${t._wkKey||getWkKey(wkOff)}')`;
    const _wkXBtn=t._isWrRule?`showWrScopePicker(event,'⊘  Skip this week only','✕  Delete rule (all future)',()=>writeWrOverride('${t._ruleId}','${t._wkKey||getWkKey(wkOff)}',{override_type:'skip'},{undoLabel:'Skipped WR task this week'}),()=>wrCtxDeleteRule('${t._ruleId}'),'⊠  Remove from views',()=>unscheduleWrRule('${t._ruleId}','${t._wkKey||getWkKey(wkOff)}'))`
      :t._isWrec?`showWrScopePicker(event,'⊘  Skip this week only','✕  Delete recurring task',()=>skipWRec('${t._recId}','${t._wkKey||getWkKey(wkOff)}'),()=>delRec('${t._recId}'),'⊠  Remove from views',()=>unscheduleWRec('${t._recId}','${t._wkKey||getWkKey(wkOff)}'))`
      :`showWrScopePicker(event,'⊘  Skip this week only','✕  Delete recurring task',()=>skipRecVirtThisWk('${t._recId}','${t._wkKey||getWkKey(wkOff)}'),()=>delRec('${t._recId}'))`;
    return`<div class="ti ${t.done?'done':''}" style="background:${s.bg}" id="ti-${t.id}" onclick="selTask(event,'${t.id}')" ondblclick="${t._isWrRule?`event.stopPropagation();openWrEditModal('${t._ruleId}','${t._wkKey||getWkKey(wkOff)}','this')`:`tiDblRec(event,'${t._recId}','${t._wkKey||getWkKey(wkOff)}')`}" oncontextmenu="${_wkCtxMenu}">
      <label class="chk-wrap" onclick="event.stopPropagation()"><input type="checkbox" class="chk" ${t.done?'checked':''} onchange="${t._isWrec?`togRec('${t._recId}',this.checked)`:`togRecVirt('${t._recId}',this.checked,'${t._wkKey||getWkKey(wkOff)}')`}"></label>
      ${_hebBadge(t.name,t._wkKey)}${_pupBadge(t.name)}<span class="tn">${t.name}${t._wkNote?` <span class="wk-note">@${escHtml(t._wkNote)}</span>`:''}</span>
      <span class="cpill" style="background:${s.bg};color:${s.t};border-color:${s.b}">Recurring</span>
      <span class="dlbl">${fmtD(t.due_date)}</span>
      <button class="delbtn" onclick="event.stopPropagation();${_wkXBtn}">✕</button>
    </div>`;
  }
  return tRow(t,{cat:true,due:true,drag:true});
}
function togRecVirt(recId,done,wkKey){
  const r=st.recurring.find(x=>String(x.id)===String(recId));if(!r)return;
  if(!r._doneByWk)r._doneByWk={};
  const prev=!!r._doneByWk[wkKey];
  if(done) r._doneByWk[wkKey]=true;
  else delete r._doneByWk[wkKey];
  r._done=false;
  st.blocks.filter(b=>String(b.recId)===String(recId)).forEach(b=>b._done=done);
  save();renderToday();renderWkSummary();renderRecOv();renderWkCal();
  if(document.getElementById('tbGrid'))renderDayTB();
  sbReq('PATCH','wr_recurring_rules',{done_by_week:r._doneByWk},recQs(recId));
  pushUndo(()=>{
    if(!r._doneByWk)r._doneByWk={};
    if(prev)r._doneByWk[wkKey]=true;else delete r._doneByWk[wkKey];
    st.blocks.filter(b=>String(b.recId)===String(recId)).forEach(b=>b._done=prev);
    save();renderToday();renderWkSummary();renderRecOv();renderWkCal();
    if(document.getElementById('tbGrid'))renderDayTB();
    sbReq('PATCH','wr_recurring_rules',{done_by_week:r._doneByWk},recQs(recId));
  },(done?'Checked':'Unchecked')+' recurring');
}

// ── Extra (travel/birthday) virtual row ──────────────────────────────────────
function tRowExtra(t){
  const s=gc(t.category);
  const sl=t.category.toLowerCase();
  const isTv=t._type==='travel';
  const isBd=t._type==='birthday';
  const isHd=t._type==='holiday';
  const sub=isTv&&t.end_date?` – ${fmtD(t.end_date)}`:'';
  const modeIcon=isTv?(t.travel_mode==='plane'?_PLANE_SVG:t.travel_mode==='drive'?_CAR_SVG:''):'';
  const bdDrag=isBd?`draggable="true" ondragstart="dStart(event,'bday::${t._srcId}::${t.due_date}')" ondragend="dEnd(event)"`:'';
  const _bdDone=isBd&&t.done;
  const _pastGrey=(isBd&&!_bdDone&&t.due_date&&t.due_date<tod())||(isHd&&t.due_date&&t.due_date<tod());
  return`<div class="ti ti-${sl}${_bdDone?' done':''}${t._flPending?' fl-pend':''}" style="${t._flPending?`--fl-c:${s.d};`:''}background:${s.bg}${isTv?`;border-color:${s.b}`:''}${_bdDone||_pastGrey?';opacity:.45':''}" id="ti-${t.id}" ${bdDrag} onclick="selTask(event,'${t.id}')">
    ${isTv?`<button class="pack-icon-btn pack-seg" style="border:1px solid ${s.b};border-right-width:2px" onclick="event.stopPropagation();openPackingModal('${t._srcId}')" title="Packing list">${_PACK_SVG}</button>`:''}
    <span class="tn" style="color:${s.t}${_bdDone||_pastGrey?';text-decoration:line-through':''}">${modeIcon}${isBd?t.name.replace('🎂','<span class="bday-emoji">🎂</span>'):t.name}</span>
    ${isTv||isBd||isHd?'':`<svg class="cat-dot" width="9" height="9" viewBox="0 0 9 9"><circle cx="4.5" cy="4.5" r="3" fill="${s.bg}" stroke="${s.d}" stroke-opacity="0.4" stroke-width="1"/></svg>`}
    ${isBd||isHd?'':`<span class="dlbl" style="${isTv?`margin-left:auto;color:${_dk()?'var(--muted)':'#475569'}`:''}">${fmtD(t.due_date)}${sub}</span>`}
    ${isTv?`<button class="delbtn" onclick="event.stopPropagation();delTravel('${t._srcId}')">✕</button>`:''}
    ${t._flPending?`<span class="fl-acts"><button class="fl-ok" title="Approve flight" onclick="event.stopPropagation();_flSetState('${t._srcId}','accepted')">✓</button><button title="Deny flight" onclick="event.stopPropagation();_flSetState('${t._srcId}','ignored')">✕</button></span>`:''}
  </div>`;
}

const _CAR_SVG=`<svg width="14" height="10" viewBox="0 0 24 16" fill="currentColor" style="display:inline-block;vertical-align:middle;margin-right:3px;margin-top:-2px"><path d="M22 9h-.8L18.9 4.1A2 2 0 0017.1 3H6.9a2 2 0 00-1.8 1.1L2.8 9H2a1 1 0 00-1 1v2a1 1 0 001 1h.8a2.5 2.5 0 004.4 0h9.6a2.5 2.5 0 004.4 0H22a1 1 0 001-1v-2a1 1 0 00-1-1zM6 13.5a1.5 1.5 0 110-3 1.5 1.5 0 010 3zm12 0a1.5 1.5 0 110-3 1.5 1.5 0 010 3zM4.4 9l2-4.5h11.2l2 4.5H4.4z"/></svg>`;
const _PLANE_SVG=`<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" style="display:inline-block;vertical-align:middle;margin-right:3px;margin-top:-2px"><g transform="rotate(90,12,12)"><path d="M21 16v-2l-8-5V3.5A1.5 1.5 0 0011.5 2 1.5 1.5 0 0010 3.5V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z"/></g></svg>`;
function tmIcon(t){if(!t||t._virtual)return '';if(t.travel_mode==='plane')return _PLANE_SVG;if(t.travel_mode==='drive')return _CAR_SVG;return '';}

// ── Task row (overdue→imp→rest) ────────────────────────────────────────────────
function tRow(t,o={}){
  const ov=isOv(t.due_date)&&!t.done;
  const imp=t.important&&!ov&&!t.done;
  const _isPostTab=t.notes&&t.notes.startsWith('_vid:');
  const s=ov?_OV():imp?_IMP():_isPostTab?{bg:'rgba(22,163,74,.18)',t:'#166534',d:'#16a34a',b:'rgba(22,163,74,.35)'}:gc(t.category);
  const sl=ov?'ov':imp?'imp':slug(t.category);
  const _dblHandler=_isPostTab?`if(typeof openVidEdit==='function')openVidEdit('${t.notes.replace('_vid:','')}')`:`tiDbl(event,'${t.id}')`;
  const _hasNotes=!_isPostTab&&t.notes&&t.notes.trim();
  const _noteAttr=_hasNotes?` data-note="${escHtml(t.notes.trim())}"`:'';
  return`<div class="ti ${t.done?'done':''} ${ov?'ov-row':''} ${imp&&!ov?'imp-row':''}" style="${!ov&&!imp&&!o.noColor?`background:${s.bg}`:''}" id="ti-${t.id}"${_noteAttr} ${o.drag?`draggable="true" ondragstart="dStart(event,'${t.id}')" ondragend="dEnd(event)"`:''} onclick="selTask(event,'${t.id}')" ondblclick="${_dblHandler}" oncontextmenu="showCtx(event,'${t.id}')">
    ${o.catDot?`<span class="ti-band${_hasNotes?' ti-band-note':''}" style="background:${s.bg};border:1px solid ${s.d}${_hasNotes?`;box-shadow:0 0 4px 1px ${s.d}`:''}"></span>`:''}
    <label class="chk-wrap" onclick="event.stopPropagation()" onmousedown="event.stopPropagation()"><input type="checkbox" class="chk" ${t.done?'checked':''} onchange="toggleTask('${t.id}',this.checked,'${o.drag?'wk':''}')"></label>
    <span class="tn">${tmIcon(t)}${escHtml(t.name)}</span>
    ${o.cat?(o.catDot&&!ov?`<svg class="cat-dot" width="9" height="9" viewBox="0 0 9 9"><circle cx="4.5" cy="4.5" r="3" fill="${s.bg}" stroke="${s.d}" stroke-opacity="0.4" stroke-width="1"/></svg>${_hasNotes?`<span class="cat-dot-note" style="background:linear-gradient(90deg,transparent,${s.d},transparent);box-shadow:0 0 2px ${s.d}"></span>`:''}`:(!o.catDot?`<span class="cpill" style="background:${s.bg};color:${s.t};border-color:${s.b}">${escHtml(t.category||'?')}</span>`:'')):''}
    ${o.tbArrow?'<span class="tb-arrow">›</span>':''}
    ${o.flag?'<span class="flag-u">📅</span>':''}
    ${!o.flag&&(!o.noDate||ov)&&t.due_date?ov?_dlblOvArrow(['S','M','T','W','T','F','S'][new Date(t.due_date.split('T')[0]+'T12:00').getDay()],`_taskMoveToToday('${t.id}')`):`<span class="dlbl" style="cursor:pointer" onclick="openInlineDatePicker(event,'${t.id}','${t.due_date}')">${fmtD(t.due_date)} <span class="date-clr" title="Clear date" onclick="event.stopPropagation();clearTaskDate('${t.id}',event)">×</span></span>`:''}
    <button class="delbtn" onclick="delTask('${t.id}',event)">✕</button>
  </div>`;
}

function dStart(e,id){
  // A plain click on the small overdue-row move arrow was being hijacked into a drag (see the
  // matching guard in each ondragstart= string below for the other row types) — cancel the drag
  // entirely so the click still fires normally.
  if(e.target.closest('.dlbl.ov')){e.preventDefault();return;}
  dragId=String(id);e.currentTarget.classList.add('dragging');document.body.classList.add('body-dragging');showWkcEdges(true);const _b=document.getElementById('unMenuBack');if(_b)_b.style.pointerEvents='none';
}
function dEnd(e){e.currentTarget.classList.remove('dragging');document.body.classList.remove('body-dragging');showWkcEdges(false);closeUnMenu();const _b=document.getElementById('unMenuBack');if(_b)_b.style.pointerEvents='';}

// ── Kanban ─────────────────────────────────────────────────────────────────────
function renderKanban(){
  const kb=document.getElementById('kanban');kb.innerHTML='';
  KCATS.forEach(cat=>{
    if(cat==='Social+Travel'){
      // Stacked column: Travel on top, Social below
      const wrapper=document.createElement('div');wrapper.className='kol';const soc=gc('Social');wrapper.style.cssText=`flex:1;min-width:200px;max-width:300px`;
      ['Travel','Social'].forEach((subCat,si)=>{
        const isTv=subCat==='Travel';
        const s=gc(subCat);
        const tasks=isTv
          ?[
              ...[...st.travel].sort((a,b)=>(a.start_date||'').localeCompare(b.start_date||'')).map(tv=>({
                id:'tv-'+tv.id,name:(tv.destination?`${tv.name} → ${tv.destination}`:tv.name),
                category:'Travel',due_date:tv.start_date,end_date:tv.end_date,
                done:false,_srcId:tv.id,_type:'travel'
              })),
              ...sortTasks(st.tasks.filter(t=>t.category==='Travel'&&!t.done))
            ]
          :sortTasks(st.tasks.filter(t=>t.category===subCat&&!t.done));
        const sub=document.createElement('div');sub.style.cssText=`flex:1;display:flex;flex-direction:column;overflow:hidden;background:color-mix(in srgb,${s.bg} 35%,${_dk()?'rgba(24,24,28,.92)':'rgba(255,255,255,.92)'})${!isTv?`;border-top:1px solid ${_dk()?'rgba(255,255,255,.06)':'rgba(210,205,228,.18)'}`:''}`;
        const head=document.createElement('div');head.className='kol-head';head.style.cssText='border-bottom:1px solid rgba(210,205,228,.2);background:transparent';
        head.innerHTML=`<div class="kol-title" style="color:${s.t}">${subCat}</div><div class="kol-cnt">${tasks.length}</div>`;
        const hp=document.createElement('button');hp.className='btn-plus';hp.textContent='+';hp.addEventListener('click',()=>openQA('kanban',hp,'',subCat));head.appendChild(hp);
        sub.appendChild(head);
        const body=document.createElement('div');body.className='kol-body dzone';body.id=`kb-${slug(subCat)}`;
        tasks.forEach(t=>{
          const isRealTrip=t._type==='travel';
          const ov2=isOv(t.due_date)&&!t.done&&!isRealTrip,imp2=t.important&&!ov2&&!t.done;
          const row=document.createElement('div');row.className=`kol-item ${ov2?'ov-row':''} ${imp2?'imp-row':''}`.trim();
          if(isRealTrip){
            const nm=document.createElement('span');nm.className='kn';nm.style.color=s.t;nm.textContent='✈ '+t.name;nm.addEventListener('click',()=>openTravelModal(t._srcId));row.appendChild(nm);
            if(t.due_date){const dl=document.createElement('span');dl.className='dlbl';dl.textContent=fmtD(t.due_date)+(t.end_date?' – '+fmtD(t.end_date):'');row.appendChild(dl);}
            const packBtn=document.createElement('button');packBtn.className='pack-icon-btn';packBtn.innerHTML=_PACK_SVG;packBtn.title='Packing list';packBtn.addEventListener('click',ev=>{ev.stopPropagation();openPackingModal(t._srcId);});row.appendChild(packBtn);
            const del=document.createElement('button');del.className='delbtn';del.textContent='✕';del.addEventListener('click',ev=>{ev.stopPropagation();delTravel(t._srcId);});row.appendChild(del);
          } else {
            row.dataset.tid=String(t.id);row.draggable=true;row.addEventListener('dragstart',e=>dStart(e,t.id));row.addEventListener('dragend',()=>row.classList.remove('dragging'));row.addEventListener('contextmenu',e=>showCtx(e,t.id));row.addEventListener('click',e=>selTask(e,t.id));row.addEventListener('dblclick',e=>tiDbl(e,t.id));
            const chkWrap=document.createElement('label');chkWrap.className='chk-wrap';chkWrap.addEventListener('click',e=>e.stopPropagation());const chk=document.createElement('input');chk.type='checkbox';chk.className='chk';chk.checked=!!t.done;chk.addEventListener('change',()=>toggleTask(t.id,chk.checked));chkWrap.appendChild(chk);row.appendChild(chkWrap);

            const nm=document.createElement('span');nm.className='kn';nm.textContent=t.name;row.appendChild(nm);
            if(t.due_date){const dl=document.createElement('span');dl.className=`dlbl ${ov2?'ov':''}`;dl.textContent=fmtD(t.due_date);row.appendChild(dl);}
            const del=document.createElement('button');del.className='delbtn';del.textContent='✕';del.addEventListener('click',e=>delTask(t.id,e));row.appendChild(del);
          }
          body.appendChild(row);
        });
        sub.appendChild(body);
        const addRow=document.createElement('div');addRow.className='kol-add';
        if(isTv){
          const tvBtn=document.createElement('button');tvBtn.className='btn btn-ghost btn-xs';tvBtn.style.cssText='flex:1;font-size:9px';tvBtn.textContent='+ Add Trip';
          tvBtn.addEventListener('click',()=>openTravelModal());addRow.appendChild(tvBtn);
          const plBtn=document.createElement('button');plBtn.className='btn btn-ghost btn-xs';plBtn.style.cssText='flex:1;font-size:9px';plBtn.innerHTML=_PACK_SVG+' Packing Lists';
          plBtn.addEventListener('click',()=>showPage('packing'));addRow.appendChild(plBtn);
        } else {
          const kinp=document.createElement('input');kinp.className='kol-input';kinp.placeholder='Add…';
          kinp.addEventListener('keydown',e=>{if(e.key==='Enter')addKanban(subCat,kinp);});
          const kabtn=document.createElement('button');kabtn.className='btn btn-ghost btn-xs';kabtn.textContent='+';kabtn.addEventListener('click',()=>addKanban(subCat,kinp));
          addRow.appendChild(kinp);addRow.appendChild(kabtn);
        }
        body.addEventListener('dragover',e=>{e.preventDefault();body.classList.add('over');});
        body.addEventListener('dragleave',()=>body.classList.remove('over'));
        body.addEventListener('drop',e=>{e.preventDefault();body.classList.remove('over');if(dragId&&!dragId.startsWith('travel::'))reassignCat(dragId,subCat);});
        sub.appendChild(addRow);wrapper.appendChild(sub);
      });
      kb.appendChild(wrapper);
      return;
    }
    // Regular column
    const s=gc(cat);
    const tasks=sortTasks(st.tasks.filter(t=>t.category===cat&&!t.done));
    const col=document.createElement('div');col.className='kol';
    col.style.cssText=`background:color-mix(in srgb,${s.bg} 35%,${_dk()?'rgba(24,24,28,.92)':'rgba(255,255,255,.92)'});border:1px solid ${s.b};backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px)`;
    const head=document.createElement('div');head.className='kol-head';head.style.cssText='border-bottom:1px solid rgba(210,205,228,.2);background:transparent';
    head.innerHTML=`<div class="kol-title" style="color:${s.t}">${cat}</div><div class="kol-cnt">${tasks.length}</div>`;
    const hplus=document.createElement('button');hplus.className='btn-plus';hplus.textContent='+';hplus.addEventListener('click',()=>openQA('kanban',hplus,'',cat));head.appendChild(hplus);
    col.appendChild(head);
    const body=document.createElement('div');body.className='kol-body dzone';body.id=`kb-${slug(cat)}`;
    tasks.forEach(t=>{
      const ov2=isOv(t.due_date)&&!t.done,imp2=t.important&&!ov2&&!t.done;
      const row=document.createElement('div');row.className=`kol-item ${ov2?'ov-row':''} ${imp2?'imp-row':''}`.trim();
      row.dataset.tid=String(t.id);row.draggable=true;row.addEventListener('dragstart',e=>dStart(e,t.id));row.addEventListener('dragend',()=>row.classList.remove('dragging'));row.addEventListener('contextmenu',e=>showCtx(e,t.id));row.addEventListener('click',e=>selTask(e,t.id));row.addEventListener('dblclick',e=>tiDbl(e,t.id));
      const chkWrap=document.createElement('label');chkWrap.className='chk-wrap';chkWrap.addEventListener('click',e=>e.stopPropagation());const chk=document.createElement('input');chk.type='checkbox';chk.className='chk';chk.checked=!!t.done;chk.addEventListener('change',()=>toggleTask(t.id,chk.checked));chkWrap.appendChild(chk);row.appendChild(chkWrap);

      const nm=document.createElement('span');nm.className='kn';nm.textContent=t.name;row.appendChild(nm);
      if(t.due_date){const dl=document.createElement('span');dl.className=`dlbl ${ov2?'ov':''}`;dl.textContent=fmtD(t.due_date);row.appendChild(dl);}
      const del=document.createElement('button');del.className='delbtn';del.textContent='✕';del.addEventListener('click',e=>delTask(t.id,e));row.appendChild(del);
      body.appendChild(row);
    });
    col.appendChild(body);
    const addRow=document.createElement('div');addRow.className='kol-add';
    const kinp=document.createElement('input');kinp.className='kol-input';kinp.placeholder='Add…';
    kinp.addEventListener('keydown',e=>{if(e.key==='Enter')addKanban(cat,kinp);});
    const kabtn=document.createElement('button');kabtn.className='btn btn-ghost btn-xs';kabtn.textContent='+';kabtn.addEventListener('click',()=>addKanban(cat,kinp));
    addRow.appendChild(kinp);addRow.appendChild(kabtn);
    body.addEventListener('dragover',e=>{e.preventDefault();body.classList.add('over');});
    body.addEventListener('dragleave',()=>body.classList.remove('over'));
    body.addEventListener('drop',e=>{e.preventDefault();body.classList.remove('over');reassignCat(dragId,cat);});
    col.appendChild(addRow);
    kb.appendChild(col);
  });
}
async function addKanban(cat,inp){const n=inp?.value.trim();if(!n)return;const t={id:'l-'+Date.now(),name:n,category:cat,due_date:null,done:false,important:false};st.tasks.push(t);renderAll();inp.value='';const sv=await sbReq('POST','tasks',{name:n,category:cat,due_date:null,done:false});if(sv&&sv[0]){const i=st.tasks.findIndex(x=>x.id===t.id);if(i>-1)st.tasks[i]=sv[0];}
  pushUndo(()=>{st.tasks=st.tasks.filter(x=>x.id!==t.id);renderAll();sbReq('DELETE','tasks',null,`?id=eq.${t.id}`);},'Added task');}
async function reassignCat(id,cat){if(!id)return;const t=st.tasks.find(x=>String(x.id)===String(id));if(!t)return;const prev=t.category;t.category=cat;renderAll();dragId=null;pushUndo(()=>{t.category=prev;renderAll();sbReq('PATCH','tasks',{category:prev},`?id=eq.${id}`);},'Moved category');await sbReq('PATCH','tasks',{category:cat},`?id=eq.${id}`);}

// ── Rubber-band drag-select for list containers ────────────────────────────────
function _attachListRubberBand(container){
  if(!container||container._rbSetup)return;
  container._rbSetup=true;
  container.addEventListener('mousedown',e=>{
    if(e.button!==0)return;
    if(e.target.closest('.chk-wrap,.delbtn,.btn,input,button,a'))return;
    if(e.target.closest('[draggable="true"]'))return;
    e.preventDefault();
    const startX=e.clientX,startY=e.clientY;
    let rbMoved=false,selBox=null;
    const onMove=ev=>{
      const dx=ev.clientX-startX,dy=ev.clientY-startY;
      if(!rbMoved&&Math.sqrt(dx*dx+dy*dy)>5){
        rbMoved=true;
        selBox=document.createElement('div');
        selBox.style.cssText='position:fixed;background:rgba(42,157,181,.12);border:1px solid rgba(42,157,181,.45);border-radius:3px;pointer-events:none;z-index:999;';
        document.body.appendChild(selBox);
      }
      if(selBox){
        const cr=container.getBoundingClientRect();
        const y1=Math.min(startY,ev.clientY),y2=Math.max(startY,ev.clientY);
        selBox.style.left=cr.left+'px';selBox.style.width=cr.width+'px';
        selBox.style.top=y1+'px';selBox.style.height=(y2-y1)+'px';
      }
    };
    const onUp=ev=>{
      document.removeEventListener('mousemove',onMove);
      document.removeEventListener('mouseup',onUp);
      if(selBox)selBox.remove();
      if(rbMoved){
        const x1=Math.min(startX,ev.clientX),y1=Math.min(startY,ev.clientY);
        const y2=Math.max(startY,ev.clientY);
        if(!ev.shiftKey)selectedTasks.clear();
        container.querySelectorAll('[id^="ti-"]').forEach(el=>{
          const r=el.getBoundingClientRect();
          if(r.bottom>y1&&r.top<y2){const sid=el.id.replace(/^ti-/,'');if(sid){selectedTasks.add(sid);lastSelectedId=sid;}}
        });
        applySelHighlight();
        container.addEventListener('click',ev2=>ev2.stopPropagation(),{capture:true,once:true});
      }
    };
    document.addEventListener('mousemove',onMove);
    document.addEventListener('mouseup',onUp);
  });
}

// ── Rubber-band from outside timeblock column — selects timeblock blocks ────────
function _attachTBEdgeRubberBand(){
  const cols=document.querySelector('.overview-cols');
  if(!cols||cols._tbEdgeRbSetup)return;
  cols._tbEdgeRbSetup=true;
  cols.addEventListener('mousedown',e=>{
    if(e.button!==0)return;
    if(e.target.closest('.overview-left'))return;
    if(e.target.closest('.card,.wkc-outer,.wkc-inner,.wkc-cols-wrap'))return;
    if(e.target.closest('button,a,input,textarea,select,.chip,.ti,.tb-block,.wkc-banner'))return;
    e.preventDefault();
    const startY=e.clientY;
    let rbMoved=false,selBox=null;
    const onMove=ev=>{
      if(!rbMoved&&Math.abs(ev.clientY-startY)>5){
        rbMoved=true;
        selBox=document.createElement('div');
        selBox.style.cssText='position:fixed;background:rgba(42,157,181,.10);border-top:1.5px solid rgba(42,157,181,.5);border-bottom:1.5px solid rgba(42,157,181,.5);pointer-events:none;z-index:999;';
        document.body.appendChild(selBox);
      }
      if(selBox){
        const y1=Math.min(startY,ev.clientY),y2=Math.max(startY,ev.clientY);
        const x1=Math.min(e.clientX,ev.clientX),x2=Math.max(e.clientX,ev.clientX);
        selBox.style.left=x1+'px';selBox.style.width=(x2-x1)+'px';
        selBox.style.top=y1+'px';selBox.style.height=(y2-y1)+'px';
      }
    };
    const onUp=ev=>{
      document.removeEventListener('mousemove',onMove);
      document.removeEventListener('mouseup',onUp);
      if(selBox)selBox.remove();
      if(!rbMoved)return;
      const y1=Math.min(startY,ev.clientY),y2=Math.max(startY,ev.clientY);
      const x1=Math.min(e.clientX,ev.clientX),x2=Math.max(e.clientX,ev.clientX);
      const tbCol=document.querySelector('.tb-col');
      if(!tbCol)return;
      const colRect=tbCol.getBoundingClientRect();
      const selTop=y1-colRect.top,selBot=y2-colRect.top;
      _lastTBRbRange={selTop,selBot};
      if(!ev.shiftKey)selectedTasks.clear();
      tbCol.querySelectorAll('.tb-block[data-bid]').forEach(be=>{
        const bl=st.blocks.find(x=>String(x.id)===String(be.dataset.bid));
        if(!bl)return;
        const br=be.getBoundingClientRect();
        if(br.bottom>y1&&br.top<y2&&br.right>x1&&br.left<x2){const sid=_getTBBlockSelId(bl);if(sid){selectedTasks.add(sid);lastSelectedId=sid;}}
      });
      // Also select auto-blocks in range
      tbCol.querySelectorAll('.atb-block[data-atb-id]').forEach(ae=>{
        const ar=ae.getBoundingClientRect();
        if(ar.bottom>y1&&ar.top<y2&&ar.right>x1&&ar.left<x2)selectedTasks.add('atb::'+ae.dataset.atbId);
      });
      applySelHighlight();
    };
    document.addEventListener('mousemove',onMove);
    document.addEventListener('mouseup',onUp);
  });
}

// ── Rubber-band from empty areas in weekly calendar — selects chips ────────────
function _attachWkcRubberBand(){
  const wrap=document.getElementById('wkcWrap');
  if(!wrap||wrap._wkcRbSetup)return;
  wrap._wkcRbSetup=true;
  wrap.addEventListener('mousedown',e=>{
    if(e.button!==0)return;
    if(e.target.closest('.chip,.ti,.tb-block,.wkc-banner,.wkc-goals-col,.meal-chip,.meal-cell'))return;
    if(e.target.closest('button,a,input,textarea,select'))return;
    const colsEl=document.getElementById('wkcCols');
    if(!colsEl)return;
    const colsRect=colsEl.getBoundingClientRect();
    if(e.clientX<colsRect.left||e.clientX>colsRect.right)return;
    const startX=e.clientX,startY=e.clientY;
    let rbMoved=false,selBox=null;
    const onMove=ev=>{
      const dx=Math.abs(ev.clientX-startX),dy=Math.abs(ev.clientY-startY);
      // Don't activate if drag is primarily horizontal (let calDrag handle travel)
      if(!rbMoved&&dy>5&&dy>dx*2){
        rbMoved=true;
        ev.preventDefault();
        selBox=document.createElement('div');
        selBox.style.cssText='position:fixed;background:rgba(42,157,181,.12);border:1px solid rgba(42,157,181,.45);border-radius:3px;pointer-events:none;z-index:999;';
        document.body.appendChild(selBox);
      }
      if(selBox){
        // Compute X span across covered columns only
        const x1v=Math.min(startX,ev.clientX),x2v=Math.max(startX,ev.clientX);
        const colEls=[...document.querySelectorAll('#wkcCols .wkc-col')];
        let boxLeft=Infinity,boxRight=-Infinity;
        colEls.forEach(c=>{const r=c.getBoundingClientRect();if(r.right>x1v&&r.left<x2v){boxLeft=Math.min(boxLeft,r.left);boxRight=Math.max(boxRight,r.right);}});
        if(boxLeft===Infinity){boxLeft=x1v;boxRight=x2v;}
        const y1=Math.min(startY,ev.clientY),y2=Math.max(startY,ev.clientY);
        selBox.style.left=boxLeft+'px';selBox.style.width=(boxRight-boxLeft)+'px';
        selBox.style.top=y1+'px';selBox.style.height=(y2-y1)+'px';
      }
    };
    const onUp=ev=>{
      document.removeEventListener('mousemove',onMove);
      document.removeEventListener('mouseup',onUp);
      if(selBox)selBox.remove();
      if(!rbMoved)return;
      const x1=Math.min(startX,ev.clientX),x2=Math.max(startX,ev.clientX);
      const y1=Math.min(startY,ev.clientY),y2=Math.max(startY,ev.clientY);
      if(!ev.shiftKey)selectedTasks.clear();
      document.querySelectorAll('#wkcCols .chip[data-tid]').forEach(chip=>{
        const r=chip.getBoundingClientRect();
        if(r.bottom>y1&&r.top<y2&&r.right>x1&&r.left<x2){
          const sid=chip.dataset.tid;
          if(sid){selectedTasks.add(sid);lastSelectedId=sid;}
        }
      });
      applySelHighlight();
    };
    document.addEventListener('mousemove',onMove);
    document.addEventListener('mouseup',onUp);
  });
}

// ── Recurring auto-timeblock ──────────────────────────────────────────────────
function getRecAutoTBForDate(ds){
  // Compute week offset from ds to get the right recurring tasks
  const dsDate=new Date(ds+'T00:00:00');
  const today=new Date();today.setHours(0,0,0,0);
  const dsDow=(dsDate.getDay()+6)%7;
  const todDow=(today.getDay()+6)%7;
  const dsMon=new Date(dsDate);dsMon.setDate(dsDate.getDate()-dsDow);
  const todMon=new Date(today);todMon.setDate(today.getDate()-todDow);
  const wOff=Math.round((dsMon-todMon)/(7*86400000));
  const virtTasks=getRecurringWeekTasks(wOff);
  const wkKey=dsToWkKey(ds);
  return virtTasks.filter(v=>{
    if(v.due_date!==ds)return false;
    const r=st.recurring.find(x=>String(x.id)===String(v._recId));
    if(!r||!r.default_start_time)return false;
    // Skip if already manually placed in timeblock
    if(st.blocks.some(b=>b.ds===ds&&String(b.recId)===String(r.id)))return false;
    // Skip if deleted for this week via tb override
    const tbOv=r._dateOverrides&&r._dateOverrides['tb::'+wkKey];
    if(tbOv==='__skip__')return false;
    return true;
  }).map(v=>{
    const r=st.recurring.find(x=>String(x.id)===String(v._recId));
    const wkKey2=dsToWkKey(ds);
    const tbOv=r._dateOverrides&&r._dateOverrides['tb::'+wkKey2];
    const startTime=tbOv&&tbOv.start?tbOv.start:r.default_start_time;
    const endTime=tbOv&&tbOv.end?tbOv.end:r.default_end_time;
    const [sh,sm2]=(startTime||'00:00').split(':');
    const startMinutes=parseInt(sh)*60+parseInt(sm2||0);
    let dur;
    if(endTime){const [eh,em]=endTime.split(':');dur=Math.max(15,parseInt(eh)*60+parseInt(em||0)-startMinutes);}
    else{dur=r.default_tb_duration||60;}
    return{_recAutoId:String(r.id),_recId:String(r.id),label:v.name,sm:startMinutes,dur,ds,_hasOv:!!tbOv};
  });
}
function delRecAutoTBForDay(recId,ds){
  const r=st.recurring.find(x=>String(x.id)===String(recId));if(!r)return;
  const wkKey=dsToWkKey(ds);
  if(!r._dateOverrides)r._dateOverrides={};
  const prev=r._dateOverrides['tb::'+wkKey];
  r._dateOverrides['tb::'+wkKey]='__skip__';
  sbReqSilent('PATCH','wr_recurring_rules',{date_overrides:r._dateOverrides},`?id=eq.${r.id}`);
  pushUndo(()=>{if(prev!==undefined)r._dateOverrides['tb::'+wkKey]=prev;else delete r._dateOverrides['tb::'+wkKey];sbReqSilent('PATCH','wr_recurring_rules',{date_overrides:r._dateOverrides},`?id=eq.${r.id}`);save();if(document.getElementById('tbGrid'))renderDayTB();},'Removed recurring from timeblock');
  save();if(document.getElementById('tbGrid'))renderDayTB();
}
function drawRecAutoTBBlock(col,ratb,ds){
  const top=(ratb.sm-HOURS[0]*60)*PX,ht=Math.max(ratb.dur*PX,16);
  const _rec=st.recurring.find(x=>String(x.id)===String(ratb._recId));
  const _wkKey=dsToWkKey(ds);
  const _isDone=!!(_rec&&_rec._doneByWk&&_rec._doneByWk[_wkKey]);
  const el=document.createElement('div');
  el.className='atb-block rec-atb-block'+(_isDone?' done-block':'');
  el.dataset.recAutoId=ratb._recAutoId;
  el.dataset.recId=String(ratb._recId);
  const ncols=ratb._ncols||1,col_i=ratb._col||0,colW=100/ncols,left2=col_i*colW;
  el.style.cssText=`top:${top}px;height:${ht}px;left:calc(${left2}% + 2px);right:calc(${100-left2-colW}% + 2px);width:auto`;
  const _showTime=ncols<=1;
  el.innerHTML=`<div class="tb-row"><input type="checkbox" class="tb-chk" ${_isDone?'checked':''}><span class="tb-bt${ratb.dur>=30?' wrap':''}">${ratb.label}</span><div class="tb-right">${_showTime?`<span class="tb-btime">${tStr(ratb.sm)}-${tStr(ratb.sm+ratb.dur)}</span>`:''}<button class="tb-bdel atb-del" onclick="event.stopPropagation();delRecAutoTBForDay('${ratb._recAutoId}','${ds}')">✕</button></div></div><div class="tb-resize atb-resize"></div>`;
  const _ratbChk=el.querySelector('.tb-chk');
  if(_ratbChk)_ratbChk.addEventListener('change',function(e2){
    e2.stopPropagation();this.blur();
    togRecVirt(String(ratb._recId),this.checked,_wkKey);
  });
  // Resize
  const resH=el.querySelector('.atb-resize');
  if(resH)resH.addEventListener('mousedown',e=>{
    e.stopPropagation();e.preventDefault();
    const startY=e.clientY,startDur=ratb.dur;
    const onResMove=ev=>{ratb.dur=Math.max(15,Math.round((startDur+(ev.clientY-startY)/PX)/15)*15);el.style.height=Math.max(ratb.dur*PX,16)+'px';const bt=el.querySelector('.tb-btime');if(bt)bt.textContent=tStr(ratb.sm)+'-'+tStr(ratb.sm+ratb.dur);const _c=el.closest('.tb-col');if(_c)_relayoutTBCol(_c,ds);};
    const onResUp=()=>{document.removeEventListener('mousemove',onResMove);document.removeEventListener('mouseup',onResUp);if(ratb.dur===startDur)return;_saveRecAutoTBOv(ratb,ds,startDur,ratb.sm);};
    document.addEventListener('mousemove',onResMove);document.addEventListener('mouseup',onResUp);
  });
  // Click for selection (shift/cmd)
  let _ratbDragged=false;
  el.addEventListener('click',e=>{
    if(e.target.classList.contains('atb-del')||e.target.classList.contains('atb-resize')||e.target.classList.contains('tb-chk'))return;
    if(_ratbDragged)return;
    e.stopPropagation();
    const ratbSid='rec-virt-'+ratb._recId;
    if(e.metaKey||e.ctrlKey){if(selectedTasks.has(ratbSid))selectedTasks.delete(ratbSid);else selectedTasks.add(ratbSid);lastSelectedId=ratbSid;}
    else if(e.shiftKey&&lastSelectedId){const col2=el.closest('.tb-col');if(col2){const ids=[];col2.querySelectorAll('.tb-block[data-bid]').forEach(be=>{const bl=st.blocks.find(x=>String(x.id)===String(be.dataset.bid));if(bl){const sid=_getTBBlockSelId(bl);if(sid)ids.push(sid);}});col2.querySelectorAll('.atb-block[data-atb-id]').forEach(ae=>ids.push('atb::'+ae.dataset.atbId));col2.querySelectorAll('.ratb-block[data-rec-id]').forEach(re=>ids.push('rec-virt-'+re.dataset.recId));const ai=ids.indexOf(lastSelectedId),bi2=ids.indexOf(ratbSid);if(ai>-1&&bi2>-1){const lo=Math.min(ai,bi2),hi=Math.max(ai,bi2);ids.slice(lo,hi+1).forEach(x=>selectedTasks.add(x));}else selectedTasks.add(ratbSid);}lastSelectedId=ratbSid;}
    else{selectedTasks.clear();selectedTasks.add(ratbSid);lastSelectedId=ratbSid;}
    applySelHighlight();
  });
  // Drag to move
  el.addEventListener('mousedown',e=>{
    if(e.target.classList.contains('atb-del')||e.target.classList.contains('atb-resize')||e.target.classList.contains('tb-chk'))return;
    if(e.detail>=2){e.stopPropagation();openRecEditModal(ratb._recId,dsToWkKey(ds),'this');return;}
    e.preventDefault();e.stopPropagation();
    const startY=e.clientY,startSm=ratb.sm;
    _ratbDragged=false;let dragging=false;
    const onMove=ev=>{const dy=ev.clientY-startY;if(!dragging&&Math.abs(dy)<5)return;dragging=true;_ratbDragged=true;ratb.sm=Math.max(HOURS[0]*60,Math.round((startSm+dy/PX)/15)*15);el.style.top=(ratb.sm-HOURS[0]*60)*PX+'px';const bt=el.querySelector('.tb-btime');if(bt)bt.textContent=tStr(ratb.sm)+'-'+tStr(ratb.sm+ratb.dur);const _c=el.closest('.tb-col');if(_c)_relayoutTBCol(_c,ds);};
    const onUp=()=>{document.removeEventListener('mousemove',onMove);document.removeEventListener('mouseup',onUp);if(!dragging||ratb.sm===startSm)return;_saveRecAutoTBOv(ratb,ds,ratb.dur,startSm);};
    document.addEventListener('mousemove',onMove);document.addEventListener('mouseup',onUp);
  });
  // Drop zone for tasks
  el.addEventListener('dragover',e=>{if(!dragId)return;e.preventDefault();e.stopPropagation();el.classList.add('tb-drop-over');});
  el.addEventListener('dragleave',()=>el.classList.remove('tb-drop-over'));
  el.addEventListener('drop',e=>{if(!dragId)return;e.preventDefault();e.stopPropagation();el.classList.remove('tb-drop-over');dropOnTB(e,ds,null,null,ratb.sm);});
  col.appendChild(el);
}
function _saveRecAutoTBOv(ratb,ds,prevDur,prevSm){
  const r=st.recurring.find(x=>String(x.id)===String(ratb._recId));if(!r)return;
  const wkKey=dsToWkKey(ds);
  if(!r._dateOverrides)r._dateOverrides={};
  const prevOv=r._dateOverrides['tb::'+wkKey];
  const newStart=`${String(Math.floor(ratb.sm/60)).padStart(2,'0')}:${String(ratb.sm%60).padStart(2,'0')}`;
  const endSm=ratb.sm+ratb.dur;
  const newEnd=`${String(Math.floor(endSm/60)).padStart(2,'0')}:${String(endSm%60).padStart(2,'0')}`;
  r._dateOverrides['tb::'+wkKey]={start:newStart,end:newEnd};
  sbReqSilent('PATCH','wr_recurring_rules',{date_overrides:r._dateOverrides},`?id=eq.${r.id}`);
  pushUndo(()=>{ratb.sm=prevSm;ratb.dur=prevDur;if(prevOv!==undefined)r._dateOverrides['tb::'+wkKey]=prevOv;else delete r._dateOverrides['tb::'+wkKey];sbReqSilent('PATCH','wr_recurring_rules',{date_overrides:r._dateOverrides},`?id=eq.${r.id}`);save();if(document.getElementById('tbGrid'))renderDayTB();},'Moved recurring block');
  save();if(document.getElementById('tbGrid'))renderDayTB();
}
// ── Time blocker ───────────────────────────────────────────────────────────────
function renderDayTB(){
  if(window._tbEditing)return;
  const date=getDayDate(dayOff),ds=d2s(date);
  // Dedup: remove duplicate blocks for same task on same day (keep first)
  const _seenTB=new Set();
  for(let i=st.blocks.length-1;i>=0;i--){
    const b=st.blocks[i];if(b.ds!==ds)continue;
    const k=b.taskId?'t:'+b.taskId:b._vidId?'v:'+b._vidId:null;
    if(!k)continue;// vidstep, rec, shop, etc. may have legitimate duplicates
    if(_seenTB.has(k)){st.blocks.splice(i,1);sbDeleteBlock(b.id);}else _seenTB.add(k);
  }
  const lbl=document.getElementById('dayLbl');if(lbl)lbl.textContent=isDateToday(date)?`Today ${date.toLocaleDateString('en-US',{month:'short',day:'numeric'})}`:date.toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'});
  const grid=document.getElementById('tbGrid');if(!grid)return;grid.innerHTML='';
  // Ensure tb-scroll allows drag events through
  const tbSc=document.getElementById('tbScroll');
  if(tbSc&&!tbSc._dragBound){tbSc._dragBound=true;tbSc.addEventListener('dragover',e=>e.preventDefault(),{passive:false});}
  const gut=document.createElement('div');gut.className='tb-gutter';
  const _dow=new Date(ds+'T00:00:00').getDay(),_isWkday=_dow>=1&&_dow<=5;
  HOURS.forEach(h=>{const l=document.createElement('div');l.className='tb-tlbl';l.textContent=h===12?'12p':h>12?`${h-12}p`:`${h}a`;if(_isWkday&&(h===8||h===16)){l.style.color=_dk()?'rgba(255,220,200,.8)':'rgba(90,65,40,.95)';l.style.fontWeight='700';}gut.appendChild(l);});
  grid.appendChild(gut);
  const col=document.createElement('div');col.className='tb-col';
  HOURS.forEach(h=>{
    const row=document.createElement('div');row.className='tb-hour';
    row.addEventListener('dragover',e=>{e.preventDefault();row.classList.add('don');});
    row.addEventListener('dragleave',()=>row.classList.remove('don'));
    row.addEventListener('drop',e=>{e.preventDefault();row.classList.remove('don');dropOnTB(e,ds,h,row);});
    // Double-click: create 30min block instantly at that time slot
    row.addEventListener('dblclick',e=>{
      if(e.target.classList.contains('tb-block')||e.target.closest('.tb-block'))return;
      const rowRect2=row.getBoundingClientRect();
      const frac2=(e.clientY-rowRect2.top)/rowRect2.height;
      const minsInRow2=Math.round(frac2*60/15)*15;
      const sm=h*60+Math.max(0,Math.min(45,minsInRow2));
      const blk={id:crypto.randomUUID(),title:'',ds,sm,dur:30,cat:'Home'};
      st.blocks.push(blk);
      // Don't save() yet — block only persists after inline edit commits
      // Compute layout (handles overlap) then redraw all blocks in col
      computeTBLayout(ds);
      // Remove existing blocks from col and redraw all with correct positions
      col.querySelectorAll('.tb-block').forEach(el=>el.remove());
      getVisibleBlocks(ds).forEach(b=>drawTBBlock(col,b));
      startTBInlineEdit(blk.id,col,()=>{
        pushUndo(()=>{st.blocks=st.blocks.filter(b=>b.id!==blk.id);save();renderDayTB();},'Added block');
      });
    });
    col.appendChild(row);
  });
  grid.appendChild(col);_syncPX();
  // Auto-create birthday blocks at 7:30am if not already placed
  getBirthdayTasks(ds).forEach(bt=>{
    if(st.blocks.some(b=>b.ds===ds&&b.cat==='Birthday'&&b.title===bt.name))return;
    const blk={id:'bday-auto-'+bt._srcId+'-'+ds,title:bt.name,ds,sm:450,dur:30,cat:'Birthday'};
    st.blocks.push(blk);sbSaveBlock(blk);save();
  });
  // Compute layout then draw (auto blocks participate in overlap calc)
  const autoBlocks=getAutoTBForDate(ds);
  const recAutoBlocks=getRecAutoTBForDate(ds);
  computeTBLayout(ds,[...autoBlocks,...recAutoBlocks]);
  getVisibleBlocks(ds).forEach(b=>drawTBBlock(col,b));
  autoBlocks.forEach(a=>drawAutoTBBlock(col,a,ds));
  recAutoBlocks.forEach(a=>drawRecAutoTBBlock(col,a,ds));
  // autoTBToggle opacity no longer needed — button opens manager now
  if(isDateToday(date)){const nl=document.createElement('div');nl.className='nowline';nl.id='tbNowLine';const nm=new Date(),nmins=(nm.getHours()-HOURS[0])*60+nm.getMinutes();if(nmins>=0){nl.style.top=nmins*PX+'px';nl.innerHTML='<div class="nowdot"></div>';}col.appendChild(nl);}
  // Drag on empty space: DOWN = create new block, UP = select multiple blocks
  col.addEventListener('mousedown',e=>{
    if(e.button!==0||e.target.closest('.tb-block,.atb-block'))return;
    if(window._tbEditing){const ei=col.querySelector('.tb-edit');if(ei)ei.blur();return;}
    e.preventDefault();
    const colRect=col.getBoundingClientRect();
    const startRelY=Math.max(0,e.clientY-colRect.top);
    const startClientY=e.clientY,startClientX=e.clientX;
    const snap=y=>Math.round((HOURS[0]*60+y/PX)/15)*15;
    let mode=null; // null until threshold, then 'create' or 'select'
    let preview=null,selBox=null;
    const onMove=ev=>{
      const curClientY=ev.clientY;
      const curRelY=Math.max(0,curClientY-col.getBoundingClientRect().top);
      const dy=curClientY-startClientY;
      if(!mode&&Math.abs(dy)<5)return;
      if(!mode){
        mode=dy>0?'create':'select';
        if(mode==='create'){
          preview=document.createElement('div');
          preview.style.cssText='position:absolute;left:2px;right:2px;background:rgba(42,157,181,.18);border:1.5px dashed rgba(42,157,181,.7);border-radius:5px;pointer-events:none;z-index:50;box-sizing:border-box;';
          preview.style.top=startRelY+'px';preview.style.height='0px';
          col.appendChild(preview);
        } else {
          selBox=document.createElement('div');
          selBox.style.cssText='position:fixed;background:rgba(42,157,181,.10);border-top:1.5px solid rgba(42,157,181,.5);border-bottom:1.5px solid rgba(42,157,181,.5);pointer-events:none;z-index:999;left:0;right:0';
          document.body.appendChild(selBox);
        }
      }
      if(mode==='create'){
        const top2=Math.min(startRelY,curRelY),bot2=Math.max(startRelY,curRelY);
        const smSnap=snap(top2),emSnap=snap(bot2);
        const snappedTop=(smSnap-HOURS[0]*60)*PX,snappedBot=(emSnap-HOURS[0]*60)*PX;
        preview.style.top=snappedTop+'px';preview.style.height=Math.max(15*PX,snappedBot-snappedTop)+'px';
      } else {
        const y1=Math.min(startClientY,curClientY),y2=Math.max(startClientY,curClientY);
        const x1=Math.min(startClientX,ev.clientX),x2=Math.max(startClientX,ev.clientX);
        selBox.style.left=x1+'px';selBox.style.width=(x2-x1)+'px';
        selBox.style.top=y1+'px';selBox.style.height=(y2-y1)+'px';
      }
    };
    const onUp=ev=>{
      document.removeEventListener('mousemove',onMove);
      document.removeEventListener('mouseup',onUp);
      if(preview)preview.remove();
      if(selBox)selBox.remove();
      if(!mode){_tbPasteSm=snap(startRelY);return;}
      if(mode==='create'){
        const curRelY=Math.max(0,ev.clientY-col.getBoundingClientRect().top);
        const top2=Math.min(startRelY,curRelY),bot2=Math.max(startRelY,curRelY);
        const sm=snap(top2),em=snap(bot2);
        const dur=Math.max(15,em-sm);
        const blk={id:crypto.randomUUID(),title:'',ds,sm,dur,cat:'Home'};
        st.blocks.push(blk);
        computeTBLayout(ds);
        col.querySelectorAll('.tb-block').forEach(el=>el.remove());
        getVisibleBlocks(ds).forEach(b=>drawTBBlock(col,b));
        startTBInlineEdit(blk.id,col,()=>{
          pushUndo(()=>{st.blocks=st.blocks.filter(b=>b.id!==blk.id);save();renderDayTB();},'Added block');
        });
      } else {
        // Select blocks in range (check both X and Y overlap with actual element bounds)
        const y1=Math.min(startClientY,ev.clientY),y2=Math.max(startClientY,ev.clientY);
        const x1=Math.min(startClientX,ev.clientX),x2=Math.max(startClientX,ev.clientX);
        const colRect2=col.getBoundingClientRect();
        const selTop=y1-colRect2.top,selBot=y2-colRect2.top;
        _lastTBRbRange={selTop,selBot};
        if(!ev.shiftKey)selectedTasks.clear();
        col.querySelectorAll('.tb-block[data-bid]').forEach(be=>{
          const bl=st.blocks.find(x=>String(x.id)===String(be.dataset.bid));
          if(!bl)return;
          const br=be.getBoundingClientRect();
          if(br.bottom>y1&&br.top<y2&&br.right>x1&&br.left<x2){const sid=_getTBBlockSelId(bl);if(sid){selectedTasks.add(sid);lastSelectedId=sid;}}
        });
        // Also select auto-blocks in range
        col.querySelectorAll('.atb-block[data-atb-id]').forEach(ae=>{
          const ar=ae.getBoundingClientRect();
          if(ar.bottom>y1&&ar.top<y2&&ar.right>x1&&ar.left<x2)selectedTasks.add('atb::'+ae.dataset.atbId);
        });
        col.querySelectorAll('.ratb-block[data-rec-id]').forEach(re=>{
          const rr=re.getBoundingClientRect();
          if(rr.bottom>y1&&rr.top<y2&&rr.right>x1&&rr.left<x2)selectedTasks.add('rec-virt-'+re.dataset.recId);
        });
        applySelHighlight();
      }
    };
    document.addEventListener('mousemove',onMove);
    document.addEventListener('mouseup',onUp);
  });
  renderTBSum(ds);requestAnimationFrame(applySelHighlight);
  // Default scroll to current time minus 1 hour; reset when day changes but preserve position mid-session
  const tbSc2=document.getElementById('tbScroll');
  if(tbSc2&&tbSc2._scrollDay!==ds){const _scrollVal=Math.round((6.5-HOURS[0])*60*PX);tbSc2.scrollTop=_scrollVal;if(tbSc2.scrollTop===_scrollVal){tbSc2._scrollDay=ds;}else{tbSc2._scrollDay=null;}}
}
function getVisibleBlocks(ds){
  const isViewingToday=(ds===d2s(getDayDate(0)));
  return st.blocks.filter(b=>{
    if(b.ds!==ds)return false;
    if(b.taskId){
      const t=st.tasks.find(x=>String(x.id)===String(b.taskId));
      if(!t||t.category==='Weekly Goals')return false;
      const tds=(t.due_date||'').split('T')[0];if(tds&&tds!==ds&&!(isViewingToday&&isOv(t.due_date)&&!t.done))return false;
    } else if(b.recId){
      const rec=st.recurring.find(x=>String(x.id)===String(b.recId));
      if(rec){
        const wkk=dsToWkKey(ds);
        // Block is valid if current week's override matches ds, OR any other week's override points to ds
        if(rec._dateOverrides&&rec._dateOverrides[wkk]!==undefined&&rec._dateOverrides[wkk]!==ds){
          const anyOvMatch=Object.values(rec._dateOverrides).some(v=>v===ds);
          if(!anyOvMatch)return false;
        }
      } else {
        const r=st.wrRules.find(x=>String(x.id)===String(b.recId));
        if(!r)return false;
        const wkk=dsToWkKey(ds);
        if(r._dateOverrides&&r._dateOverrides[wkk]!==undefined&&r._dateOverrides[wkk]!==ds){
          const anyOvMatch=Object.values(r._dateOverrides).some(v=>v===ds);
          if(!anyOvMatch)return false;
        }
      }
    } else if(b.ruleId){
      const r=st.wrRules.find(x=>String(x.id)===String(b.ruleId));
      if(!r)return false;
      const wkk=dsToWkKey(ds);
      if(r._dateOverrides&&r._dateOverrides[wkk]!==undefined&&r._dateOverrides[wkk]!==ds)return false;
    } else {
      const t=st.tasks.find(x=>x.name===b.title&&!x.done);
      if(t){const tds=(t.due_date||'').split('T')[0];if(tds&&tds!==ds&&!(isViewingToday&&isOv(t.due_date)))return false;}
    }
    return true;
  });
}
function computeTBLayout(ds,extraBlocks=[]){
  const blocks=[...getVisibleBlocks(ds),...extraBlocks];
  const sorted=[...blocks].sort((a,b)=>a.sm-b.sm||(b.dur-a.dur));
  const colEnds=[];
  sorted.forEach(b=>{
    let placed=false;
    for(let i=0;i<colEnds.length;i++){
      if(b.sm>=colEnds[i]){colEnds[i]=b.sm+b.dur;b._col=i;placed=true;break;}
    }
    if(!placed){b._col=colEnds.length;colEnds.push(b.sm+b.dur);}
  });
  sorted.forEach(b=>{
    let maxCol=0;
    sorted.forEach(b2=>{if(b2.sm<b.sm+b.dur&&b2.sm+b2.dur>b.sm)maxCol=Math.max(maxCol,b2._col);});
    b._ncols=maxCol+1;
  });
}
function _relayoutTBCol(col,ds){
  const autoBlocks=getAutoTBForDate(ds);
  const recAutoBlocks=getRecAutoTBForDate(ds);
  computeTBLayout(ds,[...autoBlocks,...recAutoBlocks]);
  col.querySelectorAll('.tb-block[data-bid]').forEach(el=>{
    const b=st.blocks.find(x=>String(x.id)===el.dataset.bid);
    if(!b)return;
    const ncols=b._ncols||1,col_i=b._col||0,colW=100/ncols,left=col_i*colW;
    el.style.left=`calc(${left}% + 2px)`;el.style.right=`calc(${100-left-colW}% + 2px)`;
  });
  col.querySelectorAll('.atb-block[data-atb-id]').forEach(el=>{
    const a=[...autoBlocks,...recAutoBlocks].find(x=>x._atbId===el.dataset.atbId);
    if(!a)return;
    const ncols=a._ncols||1,col_i=a._col||0,colW=100/ncols,left=col_i*colW;
    el.style.left=`calc(${left}% + 2px)`;el.style.right=`calc(${100-left-colW}% + 2px)`;
  });
}
function _getTBBlockSelId(bl){if(bl.cat==='pup_session'&&bl._pupSessId)return'pup-sess-'+String(bl._pupSessId);if(bl._finCancelSubId)return'fin-cancel-'+String(bl._finCancelSubId);if(bl._vidStepVid&&bl._vidStepName)return'vidstep-'+String(bl._vidStepVid)+'-'+String(bl._vidStepName);if(bl._vidId)return'blk-'+bl.id;if(bl.cat==='Birthday')return'blk-'+bl.id;if(bl.ruleId)return'blk-'+bl.id;if(bl.recId&&(st.wrRules||[]).some(x=>String(x.id)===String(bl.recId)))return'blk-'+bl.id;const r=bl.recId?st.recurring.find(x=>String(x.id)===String(bl.recId)):null;const iw=r&&(r.is_weekly_reset===true||r.is_weekly_reset==='true');return bl.taskId?'blk-'+bl.id:bl.recId?(iw?'wrec-':'rec-virt-')+bl.recId:bl.shopId?'blk-'+bl.id:'blk-'+bl.id;}
function drawTBBlock(col,b){
  // Reconstruct vidstep data from title if not set (after page refresh)
  if(!b._vidStepVid&&b.cat==='Videos'&&!b._vidId){
    const _vsm=_vidStepDayMap();
    for(const [key] of Object.entries(_vsm)){
      const [vid,step]=key.split('::');
      const v=(st.videos||[]).find(x=>String(x.id)===vid&&!x.is_deleted);
      if(!v)continue;
      const lbl=(_VID_STEP_LABELS[step]||step.replace('step_',''))+': '+(v.topic||v.title);
      if(b.title===lbl){b._vidStepVid=vid;b._vidStepName=step;break;}
    }
  }
  const top=(b.sm-HOURS[0]*60)*PX,ht=Math.max(b.dur*PX,16);
  const linkedTask=b.taskId?st.tasks.find(x=>String(x.id)===String(b.taskId)):null;
  const linkedRec=b.recId?(st.recurring.find(x=>String(x.id)===String(b.recId))||st.wrRules.find(x=>String(x.id)===String(b.recId))):null;
  const linkedShop=b.shopId?st.shopping.find(x=>String(x.id)===String(b.shopId)):null;
  // Derive done from linked item (authoritative) so stale block._done never causes mismatch
  const _wrRuleId=b.ruleId||(b.recId&&st.wrRules.some(x=>String(x.id)===String(b.recId))?b.recId:null);
  if(linkedTask)b._done=!!linkedTask.done;
  else if(_wrRuleId)b._done=isDoneWRRule(_wrRuleId,dsToWkKey(b.ds));
  else if(linkedRec)b._done=!!(linkedRec._doneByWk&&linkedRec._doneByWk[dsToWkKey(b.ds)]);
  else if(linkedShop)b._done=!!linkedShop.done;
  else if(b._vidId){const _vb2=(st.videos||[]).find(x=>String(x.id)===String(b._vidId));if(_vb2)b._done=_vb2.status==='published';}
  else if(b._finCancelSubId){b._done=typeof _finCancelDone!=='undefined'&&_finCancelDone.has(String(b._finCancelSubId));}
  const isImp=linkedTask&&linkedTask.important&&!linkedTask.done;
  const linkedRule=b.ruleId?st.wrRules.find(x=>String(x.id)===String(b.ruleId)):null;
  const recCat=linkedRec?(linkedRec.is_weekly_reset===false?'recurring':'weekly_reset'):null;
  const effectiveCat=linkedTask?linkedTask.category:recCat||(linkedRule?'weekly_reset':null)||(b.cat||'Home');
  const isPupBlock=b.cat==='pup_session';
  const isPostTab=linkedTask&&linkedTask.notes&&linkedTask.notes.startsWith('_vid:');
  const isFinCancel=!!b._finCancelSubId;
  const s=isFinCancel?_IMP():isImp?_IMP():isPupBlock?_pupSessStyle():isPostTab?(_dk()?{bg:'rgba(22,163,74,.12)',t:'#86efac',d:'#16a34a',b:'rgba(22,163,74,.20)'}:{bg:'rgba(22,163,74,.18)',t:'#166534',d:'#16a34a',b:'rgba(22,163,74,.35)'}):gc(effectiveCat);
  const el=document.createElement('div');
  el.className='tb-block'+(b._done?' done-block':'');el.dataset.bid=b.id;
  el.addEventListener('contextmenu',e=>{
    if(b.taskId)showCtx(e,b.taskId,false,null,null,b.id);
    else if(b.recId)showCtx(e,'rec-virt-'+b.recId,true,b.recId,null,b.id);
    else if(b.shopId){showCtxShop(e,b.shopId);document.getElementById('ctxMenu')._blockId=b.id;}
  });
  // Allow dragging tasks from Today list directly onto an existing block (creates overlap at same start time)
  el.addEventListener('dragover',e=>{if(!dragId)return;e.preventDefault();e.stopPropagation();el.classList.add('tb-drop-over');});
  el.addEventListener('dragleave',()=>el.classList.remove('tb-drop-over'));
  el.addEventListener('drop',e=>{if(!dragId)return;e.preventDefault();e.stopPropagation();el.classList.remove('tb-drop-over');dropOnTB(e,b.ds,null,null,b.sm);});
  const ncols=b._ncols||1,col_i=b._col||0;
  const colW=100/ncols;
  const left=col_i*colW;
  el.style.cssText=`top:${top}px;height:${ht}px;background:${s.bg};color:${s.t};border-color:${s.b};left:calc(${left}% + 2px);right:calc(${100-left-colW}% + 2px);width:auto`;
  const _showTime=(b._ncols||1)<=1;
  const _linkedTask=b.taskId?st.tasks.find(t=>String(t.id)===String(b.taskId)):null;
  const _linkedRec=b.recId?st.recurring.find(r=>String(r.id)===String(b.recId)):null;
  const _rawNotes=(_linkedTask&&_linkedTask.notes)||(_linkedRec&&_linkedRec.notes)||'';
  const _notes=(_rawNotes&&_rawNotes.startsWith('_vid:'))?'':_rawNotes;
  const _tbWkNote=_linkedRec?_recWkNote(_linkedRec,dsToWkKey(b.ds)):(linkedRule?_recWkNote(linkedRule,dsToWkKey(b.ds)):'');
  const _allNotes=[_notes,_tbWkNote].filter(Boolean).join('\n');
  const _notesHtml=_allNotes?`<div class="tb-notes">${_allNotes.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/\n/g,'<br>')}</div>`:'';
  let _displayTitle=(_linkedTask&&_linkedTask.name)||(_linkedRec&&_linkedRec.name)||(linkedShop&&linkedShop.name)||b.title;
  if(isPupBlock){const _ps=b._pupSessId?(st.pupSessions||[]).find(s=>String(s.id)===String(b._pupSessId)):null;const _sk=_ps?(st.pup_skills||[]).find(x=>String(x.id)===String(_ps.skill_id)):null;const _pup=_sk?.pup;if(_pup)_displayTitle=_pup+': '+_displayTitle;}
  let _vidStepsHtml='';let _vidWhiteBg=false;
  if(b._vidId&&b.dur>=60){
    const _vb=(st.videos||[]).find(x=>String(x.id)===String(b._vidId));
    if(_vb){const _steps=typeof VID_STEPS_CORE!=='undefined'?VID_STEPS_CORE:(typeof VID_STEPS!=='undefined'?VID_STEPS:[]);const _app=_steps.filter(s=>_vb[s]!=='na');
      const _lbls=typeof VID_STEP_LABELS!=='undefined'?VID_STEP_LABELS:{};
      _vidStepsHtml=`<div class="tb-vid-steps" style="display:flex;align-items:flex-start;gap:4px;padding:4px 8px 6px;flex-wrap:wrap;flex:1">${_app.map(s=>{const _dn=_vb[s]==='done';const _ltr=(_lbls[s]||s).charAt(0).toUpperCase();return`<div class="vid-step-dot tb-vsd${_dn?' done':''}" data-vid="${b._vidId}" data-step="${s}" title="${_lbls[s]||s}" style="width:13px;height:13px;cursor:pointer;border-radius:2px;display:flex;align-items:center;justify-content:center;font-size:8px;font-weight:700;line-height:1">${_dn?'':_ltr}</div>`;}).join('')}</div>`;
      _vidWhiteBg=true;
    }
  }
  if(_vidWhiteBg)el.style.cssText+=`;background:${_dk()?'rgba(34,197,94,.12)':'rgba(255,255,255,.88)'};color:${_dk()?'#86efac':'#15803d'};border-color:rgba(34,197,94,.25)`;
  // Vid step block: add stage complete square
  let _vidStepSquareHtml='';
  if(b._vidStepVid&&b._vidStepName&&b._vidStepName!=='step_thumbnail'&&b._vidStepName!=='step_description'){
    const _vsV2=(st.videos||[]).find(x=>String(x.id)===String(b._vidStepVid));
    const _vsDone=_vsV2&&_vsV2[b._vidStepName]==='done';
    _vidStepSquareHtml=`<div class="tb-vstep-sq${_vsDone?' done':''}" data-vid="${b._vidStepVid}" data-step="${b._vidStepName}" title="${_vsDone?'Stage complete':'Complete stage'}" style="width:9px;height:9px;border:1.5px solid rgba(34,197,94,.5);border-radius:1.5px;cursor:pointer;flex-shrink:0;margin-right:3px;margin-top:-1px;display:inline-flex;align-items:center;justify-content:center;background:${_vsDone?'#16a34a':'transparent'}"></div>`;
  }
  // Post Tab tasks: link button replaces time, double-click opens video edit
  let _copyLinkHtml='';let _ptVidId=null;
  if(isPostTab){
    _ptVidId=linkedTask.notes.replace('_vid:','');
    const _ptVid=(st.videos||[]).find(x=>String(x.id)===String(_ptVidId));
    if(_ptVid&&_ptVid.youtube_url)_copyLinkHtml=`<button class="tb-copy-link" data-url="${_ptVid.youtube_url.replace(/"/g,'&quot;')}" title="Copy YouTube link" style="background:none;border:none;cursor:pointer;padding:0;flex-shrink:0;display:inline-flex;align-items:center;margin-right:2px;color:#15803d;position:relative;top:-1px"><svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#15803d" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg></button>`;
  }
  const _showTimeHere=_showTime&&!isPostTab&&!b._vidStepVid;
  const _tbWkKey=b.recId?(()=>{const _r2=st.wrRules.find(x=>String(x.id)===String(b.recId));if(_r2&&_r2._dateOverrides){for(const[k,v] of Object.entries(_r2._dateOverrides)){if(v===b.ds)return k;}}return dsToWkKey(b.ds);})():dsToWkKey(b.ds);
  const _tbBadgePrefix=_hebBadge(_displayTitle,_tbWkKey)+_pupBadge(_displayTitle);
  el.innerHTML=`<div class="tb-row"><input type="checkbox" class="tb-chk" ${b._done?'checked':''}>${_tbBadgePrefix}<span class="tb-bt${b.dur>=30?' wrap':''}">${_displayTitle}</span><div class="tb-right">${_vidStepSquareHtml}${_showTimeHere?`<span class="tb-btime">${tStr(b.sm)}-${tStr(b.sm+b.dur)}</span>`:''}${_copyLinkHtml}<button class="tb-bdel" onclick="delBlock('${b.id}',event)">✕</button></div></div>${_vidStepsHtml}${_notesHtml}<div class="tb-resize" data-id="${b.id}"></div>`;
  if(b._vidId)el.querySelectorAll('.vid-step-dot[data-step]').forEach(dot=>{
    dot.addEventListener('click',e=>{e.stopPropagation();if(typeof _vidOvToggleStep==='function')_vidOvToggleStep(dot.dataset.vid,dot.dataset.step);});
  });
  const _vstSq=el.querySelector('.tb-vstep-sq');
  if(_vstSq)_vstSq.addEventListener('click',e=>{
    e.stopPropagation();
    const vid=_vstSq.dataset.vid,step=_vstSq.dataset.step;
    const v=(st.videos||[]).find(x=>String(x.id)===String(vid));if(!v)return;
    const prevVal=v[step];const newVal=prevVal==='done'?'not_started':'done';
    v[step]=newVal;
    sbReqSilent('PATCH','videos',{[step]:newVal},`?id=eq.${v.id}`);
    // Sync daymap + timeblock blocks to match stage state
    const m=_vidStepDayMap();const key=vid+'::'+step;
    const _sqTodayDs=d2s(new Date());
    const _prevBlkStates=[];
    if(newVal==='done'){
      // Mark all blocks done
      (st.blocks||[]).forEach(bl=>{if(String(bl._vidStepVid)===String(vid)&&bl._vidStepName===step){_prevBlkStates.push({id:bl.id,done:bl._done});if(!bl._done){bl._done=true;sbUpdateBlock(bl.id,{done:true});}}});
      if(m[key]){m[key].done=true;_vidStepDayMapSet(m);}
    } else {
      // Only uncheck today/future blocks — past completed blocks stay done
      (st.blocks||[]).forEach(bl=>{if(String(bl._vidStepVid)===String(vid)&&bl._vidStepName===step){_prevBlkStates.push({id:bl.id,done:bl._done});if(bl._done&&bl.ds>=_sqTodayDs){bl._done=false;sbUpdateBlock(bl.id,{done:false});}}});
      if(m[key]){m[key].done=false;_vidStepDayMapSet(m);}
    }
    // All stages complete → prompt for post date / publish (same as completing on the videos page)
    let _sqPrompt=false;const _sqPrevStatus=v.status;
    const _coreList=typeof VID_STEPS_CORE!=='undefined'?VID_STEPS_CORE:['step_build','step_vo','step_cut','step_thumbnail','step_description'];
    if(_coreList.includes(step)){
      // A core step counts as done if the record says so, or (Build/VO/Cut) the day-map stage is complete
      const _stepDone=s=>{if(v[s]==='done'||v[s]==='na')return true;if(s==='step_thumbnail'||s==='step_description')return false;const e=m[vid+'::'+s];return !!(e&&e.done);};
      const _coreDone=_coreList.every(_stepDone);
      const _tabReq=v.step_tableau_public&&v.step_tableau_public!=='na'&&v.step_tableau_public!=='done';
      if(newVal==='done'&&_coreDone){
        // Backfill the record so v.step_* is consistent everywhere
        _coreList.forEach(s=>{if(s!=='step_thumbnail'&&s!=='step_description'&&v[s]!=='na'&&v[s]!=='done'){v[s]='done';sbReqSilent('PATCH','videos',{[s]:'done'},`?id=eq.${v.id}`);}});
        const _needsLink=_tabReq&&!v.youtube_url;
        if(!v.post_date||_needsLink){_sqPrompt=true;}
        else if(v.status!=='published'&&v.topic&&v.title){v.status='published';sbReqSilent('PATCH','videos',{status:'published'},`?id=eq.${v.id}`);if(_tabReq&&typeof _vidCreateTabUpTask==='function')_vidCreateTabUpTask(vid,v.post_date);}
      } else if(newVal!=='done'&&!_coreDone&&v.status==='published'){
        v.status='in_progress';sbReqSilent('PATCH','videos',{status:'in_progress'},`?id=eq.${v.id}`);if(typeof _vidDeleteTabTask==='function')_vidDeleteTabTask(vid);
      }
    }
    pushUndo(()=>{v[step]=prevVal;v.status=_sqPrevStatus;sbReqSilent('PATCH','videos',{[step]:prevVal,status:_sqPrevStatus},`?id=eq.${v.id}`);_prevBlkStates.forEach(s=>{const bl2=st.blocks.find(x=>x.id===s.id);if(bl2){bl2._done=s.done;sbUpdateBlock(bl2.id,{done:s.done});}});const m2=_vidStepDayMap();if(m2[key]){m2[key].done=prevVal==='done';_vidStepDayMapSet(m2);}save();renderAll();if(document.getElementById('tbGrid'))renderDayTB();},'Stage toggle');
    save();renderAll();if(document.getElementById('tbGrid'))renderDayTB();
    if(_sqPrompt&&typeof _vidPromptPostDate==='function')_vidPromptPostDate(vid);
    const panel=document.getElementById('vidOvPanel');if(panel&&panel.style.display==='block')_renderVidOvMenu();
  });
  const _clBtn=el.querySelector('.tb-copy-link');
  if(_clBtn)_clBtn.addEventListener('click',e=>{e.stopPropagation();navigator.clipboard.writeText(_clBtn.dataset.url);_clBtn.innerHTML='<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#16a34a" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>';setTimeout(()=>{_clBtn.innerHTML='<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#15803d" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>';},1500);});
  const _tbHebBtn=el.querySelector('.heb-cnt');
  if(_tbHebBtn)_tbHebBtn.addEventListener('click',e=>{e.stopPropagation();openGroceryModal(_tbWkKey);});
  const _tbPupBtn=el.querySelector('.pup-link-badge');
  if(_tbPupBtn)_tbPupBtn.addEventListener('click',e=>{e.stopPropagation();if(typeof _openPupFocusModal==='function')_openPupFocusModal(null);});
  const tbChk=el.querySelector('.tb-chk');
  if(tbChk)tbChk.addEventListener('change',function(e){
    e.stopPropagation();
    this.blur();
    const checked=this.checked;
    const _origDone=b._done;// capture BEFORE any mutation
    b._done=checked;
    el.classList.toggle('done-block',b._done);
    sbUpdateBlock(b.id,{done:checked});
    if(b.taskId){
      toggleTask(b.taskId,checked,'tb');
    } else if(b.ruleId||st.wrRules.some(x=>String(x.id)===String(b.recId))){
      togWrRule(String(b.ruleId||b.recId),checked,dsToWkKey(b.ds));
    } else if(b.recId){
      const _lr=st.recurring.find(x=>String(x.id)===String(b.recId));
      const _isWr=_lr&&(_lr.is_weekly_reset===true||_lr.is_weekly_reset==='true');
      const _bwk=dsToWkKey(b.ds);
      if(_isWr)togRec(String(b.recId),checked,_bwk);
      else togRecVirt(String(b.recId),checked,_bwk);
    } else if(b.shopId){
      togShop(String(b.shopId),checked);
    } else if(b._vidStepVid){
      // Block already toggled above; now sync daymap (only done when ALL same-day blocks done)
      _vidStepToggleDone(b._vidStepVid,b._vidStepName,checked,true);
      pushUndo(()=>{b._done=_origDone;sbUpdateBlock(b.id,{done:_origDone});_vidStepToggleDone(b._vidStepVid,b._vidStepName,!checked,true);save();renderAll();if(document.getElementById('tbGrid'))renderDayTB();},'Step checkbox');
    } else if(b._vidId){
      b._done=checked;sbUpdateBlock(b.id,{done:checked});save();renderToday();renderWkSummary();renderWkCal();
    } else if(b.cat==='pup_session'&&b._pupSessId){
      togPupSessionDone(String(b._pupSessId),checked);
    } else if(b._finCancelSubId){
      togFinCancelDone(String(b._finCancelSubId),checked);
    } else {
      if(b.cat==='Birthday'){
        b._done=checked;sbUpdateBlock(b.id,{done:checked});save();renderToday();renderWkSummary();renderWkCal();
      } else {
        const mT=st.tasks.find(x=>x.name===b.title);
        const mR=st.recurring.find(x=>x.name===b.title);
        const mS=st.shopping.find(x=>x.name===b.title);
        if(mT)toggleTask(mT.id,checked,'tb');
        else if(mR)togRec(String(mR.id),checked);
        else if(mS)togShop(String(mS.id),checked);
        else save();
      }
    }
  });
  const tbRes=el.querySelector('.tb-resize');
  if(tbRes)tbRes.addEventListener('mousedown',e=>{
    e.stopPropagation();e.preventDefault();
    const tbSelId=_getTBBlockSelId(b);
    const multiIds=tbSelId&&selectedTasks.has(tbSelId)&&selectedTasks.size>1?[...selectedTasks].filter(s=>s.startsWith('blk-')).map(s=>s.replace('blk-','')):[];
    const others=multiIds.filter(id=>id!==b.id).map(id=>{const bl=st.blocks.find(x=>String(x.id)===id);return bl?{id,sd:bl.dur}:null;}).filter(Boolean);
    resizing={id:b.id,sy:e.clientY,sd:b.dur,others};
    document.addEventListener('mousemove',onRM);document.addEventListener('mouseup',onRU);
  });
  let tbDragging=false,tbOnMove=null,tbOnUp=null;
  function _tbSelId(){return _getTBBlockSelId(b);}
  function _tbBlockSelId(bl){return _getTBBlockSelId(bl);}
  el.addEventListener('click',e=>{
    if(e.target.classList.contains('tb-resize')||e.target.classList.contains('tb-bdel')||e.target.classList.contains('tb-chk')||e.target.classList.contains('vid-step-dot')||e.target.classList.contains('tb-copy-link'))return;
    if(tbDragging)return;
    e.stopPropagation();
    const tbSelId=_tbSelId();if(!tbSelId)return;
    if(e.metaKey||e.ctrlKey){if(selectedTasks.has(tbSelId))selectedTasks.delete(tbSelId);else selectedTasks.add(tbSelId);lastSelectedId=tbSelId;}
    else if(e.shiftKey&&lastSelectedId){const col2=el.closest('.tb-col')||document.getElementById('tbScroll');const ids=[];if(col2){col2.querySelectorAll('.tb-block[data-bid],.atb-block[data-atb-id]').forEach(be=>{if(be.dataset.bid){const bl=st.blocks.find(x=>String(x.id)===String(be.dataset.bid));if(bl){const sid=_tbBlockSelId(bl);if(sid)ids.push(sid);}}else if(be.dataset.atbId){ids.push('atb::'+be.dataset.atbId);}});}const ai=ids.indexOf(lastSelectedId),bi2=ids.indexOf(tbSelId);if(ai>-1&&bi2>-1){const lo=Math.min(ai,bi2),hi=Math.max(ai,bi2);ids.slice(lo,hi+1).forEach(x=>selectedTasks.add(x));}else selectedTasks.add(tbSelId);lastSelectedId=tbSelId;}
    else{selectedTasks.clear();selectedTasks.add(tbSelId);lastSelectedId=tbSelId;}
    applySelHighlight();
  });
  el.addEventListener('dblclick',e=>{
    if(e.target.classList.contains('tb-resize')||e.target.classList.contains('tb-bdel')||e.target.classList.contains('tb-chk')||e.target.classList.contains('vid-step-dot')||e.target.classList.contains('tb-copy-link'))return;
    e.stopPropagation();
    clearSelection();
    if(b.cat==='pup_session'){const _ps=b._pupSessId?(st.pupSessions||[]).find(s=>String(s.id)===String(b._pupSessId)):null;const _sk=_ps?(st.pup_skills||[]).find(x=>String(x.id)===String(_ps.skill_id)):((st.pup_skills||[]).find(x=>x.skill===b.title));if(_sk)openPupEditModal(_sk.id);}
    else if(b._vidStepVid){if(typeof openVidEdit==='function')openVidEdit(b._vidStepVid);}
    else if(b._vidId){if(typeof openVidEdit==='function')openVidEdit(b._vidId);}
    else if(isPostTab&&_ptVidId){if(typeof openVidEdit==='function')openVidEdit(_ptVidId);}
    else if(b.taskId){openEditTask(b.taskId);}
    else if(b.ruleId){openWrEditModal(String(b.ruleId),dsToWkKey(b.ds),'this');}
    else if(b.recId){openRecEditModal(String(b.recId),dsToWkKey(b.ds),'this');}
    else if(b._finCancelSubId){showPage('finance');}
    else{startTBInlineEdit(b.id,el.closest('.tb-col'));}
  });
  el.addEventListener('mousedown',e=>{
    if(e.target.classList.contains('tb-resize')||e.target.classList.contains('tb-bdel')||e.target.classList.contains('tb-chk')||e.target.classList.contains('vid-step-dot')||e.target.classList.contains('tb-copy-link'))return;
    if(e.detail>=2)return;
    e.stopPropagation();
    const startY=e.clientY,startSm=b.sm;
    tbDragging=false;
    // Multi-select drag: if this block is in a multi-selection, move all selected blocks + selected auto-blocks
    const tbSelId=_tbSelId();
    const isMultiDrag=tbSelId&&selectedTasks.has(tbSelId)&&selectedTasks.size>1;
    let multiBlocks=null,multiAutoBlocks=null;
    if(isMultiDrag){
      const col2=el.closest('.tb-col');
      if(col2){
        multiBlocks=[...col2.querySelectorAll('.tb-block[data-bid]')].map(be=>{const bl=st.blocks.find(x=>String(x.id)===String(be.dataset.bid));if(!bl)return null;const sid=_getTBBlockSelId(bl);if(!sid||!selectedTasks.has(sid))return null;return{bl,el2:be,startSm2:bl.sm};}).filter(Boolean);
        const selAtbSet=new Set([...selectedTasks].filter(id=>id.startsWith('atb::')).map(id=>id.replace('atb::','')));
        if(selAtbSet.size){const atbs=getAutoTBForDate(b.ds||d2s(getDayDate(dayOff)));multiAutoBlocks=[];col2.querySelectorAll('.atb-block[data-atb-id]').forEach(ae=>{if(!selAtbSet.has(ae.dataset.atbId))return;const aa=atbs.find(a=>a._atbId===ae.dataset.atbId);if(aa)multiAutoBlocks.push({aa,el2:ae,startSm2:aa.sm});});if(!multiAutoBlocks.length)multiAutoBlocks=null;}
      }
    }
    const _sm2t=sm=>`${String(Math.floor(sm/60)).padStart(2,'0')}:${String(sm%60).padStart(2,'0')}:00`;
    tbOnMove=ev=>{
      const dy=ev.clientY-startY;
      if(!tbDragging&&Math.abs(dy)<5)return;
      tbDragging=true;
      const dm=Math.round(dy/PX/15)*15;
      if(multiBlocks){
        multiBlocks.forEach(({bl,el2,startSm2})=>{const ns=Math.max(HOURS[0]*60,Math.min(HOURS[HOURS.length-1]*60,startSm2+dm));bl.sm=ns;el2.style.top=(ns-HOURS[0]*60)*PX+'px';const bt2=el2.querySelector('.tb-btime');if(bt2)bt2.textContent=tStr(ns)+'-'+tStr(ns+bl.dur);});
        if(multiAutoBlocks)multiAutoBlocks.forEach(({aa,el2,startSm2})=>{const ns=Math.max(HOURS[0]*60,Math.min(HOURS[HOURS.length-1]*60,startSm2+dm));aa.sm=ns;el2.style.top=(ns-HOURS[0]*60)*PX+'px';const bt2=el2.querySelector('.tb-btime');if(bt2)bt2.textContent=tStr(ns)+'-'+tStr(ns+aa.dur);});
      } else {
        const newSm=Math.max(HOURS[0]*60,Math.min(HOURS[HOURS.length-1]*60,startSm+dm));
        b.sm=newSm;el.style.top=(b.sm-HOURS[0]*60)*PX+'px';
        const bt=el.querySelector('.tb-btime');if(bt)bt.textContent=tStr(b.sm)+'-'+tStr(b.sm+b.dur);
      }
      const _col2=el.closest('.tb-col');if(_col2)_relayoutTBCol(_col2,b.ds);
      el.classList.add('dragging-block');
    };
    tbOnUp=()=>{
      document.removeEventListener('mousemove',tbOnMove);
      document.removeEventListener('mouseup',tbOnUp);
      el.classList.remove('dragging-block');
      if(tbDragging){
        if(multiBlocks){
          const snaps=multiBlocks.map(({bl,startSm2})=>({bl,startSm2,newSm:bl.sm}));
          const atbSnaps=multiAutoBlocks?multiAutoBlocks.map(({aa,startSm2})=>({aa,startSm2,newSm:aa.sm,prevOvId:aa._ovId})):[];
          pushUndo(()=>{
            snaps.forEach(({bl,startSm2})=>{bl.sm=startSm2;sbUpdateBlock(bl.id,{start_minutes:startSm2});});
            atbSnaps.forEach(({aa,startSm2,prevOvId})=>{aa.sm=startSm2;const ps=_sm2t(startSm2),pe=_sm2t(startSm2+aa.dur);if(prevOvId){const ov=st.autoTBOverrides.find(o=>String(o.id)===prevOvId);if(ov){ov.start_time=ps;ov.end_time=pe;}sbReqSilent('PATCH','auto_timeblock_overrides',{start_time:ps,end_time:pe},`?id=eq.${prevOvId}`);}else if(aa._ovId){const rid=aa._ovId;st.autoTBOverrides=st.autoTBOverrides.filter(o=>String(o.id)!==rid);sbReqSilent('DELETE','auto_timeblock_overrides',null,`?id=eq.${rid}`);aa._ovId=null;}});
            save();renderAll();if(document.getElementById('tbGrid'))renderDayTB();
          },'Moved blocks');
          // Update auto-block overrides in memory BEFORE rendering so renderDayTB sees new positions
          atbSnaps.forEach(({aa,newSm,prevOvId})=>{const ns2=_sm2t(newSm),ne2=_sm2t(newSm+aa.dur);if(prevOvId){const ov=st.autoTBOverrides.find(o=>String(o.id)===prevOvId);if(ov){ov.start_time=ns2;ov.end_time=ne2;}sbReqSilent('PATCH','auto_timeblock_overrides',{start_time:ns2,end_time:ne2},`?id=eq.${prevOvId}`);}else{const pl={base_id:aa._atbId,date:aa.ds,start_time:ns2,end_time:ne2};const tmpId='atbov-tmp-'+Date.now();st.autoTBOverrides.push({...pl,id:tmpId});sbReqSilent('POST','auto_timeblock_overrides',pl,'').then(res=>{if(res&&res[0]){const idx=st.autoTBOverrides.findIndex(o=>String(o.id)===tmpId);if(idx>-1){st.autoTBOverrides[idx]=res[0];aa._ovId=String(res[0].id);}save();}});}});
          save();renderAll();if(document.getElementById('tbGrid'))renderDayTB();
          snaps.forEach(({bl,newSm})=>sbUpdateBlock(bl.id,{start_minutes:newSm}));
        } else {
          const newSm=b.sm;pushUndo(()=>{b.sm=startSm;save();renderAll();if(document.getElementById('tbGrid'))renderDayTB();sbUpdateBlock(b.id,{start_minutes:startSm});},'Moved block');save();renderAll();if(document.getElementById('tbGrid'))renderDayTB();sbUpdateBlock(b.id,{start_minutes:newSm});
        }
      }
      tbDragging=false;
    };
    document.addEventListener('mousemove',tbOnMove);
    document.addEventListener('mouseup',tbOnUp);
  });
  col.appendChild(el);
}
function renderTBSum(ds){
  const c={};getVisibleBlocks(ds).forEach(b=>c[b.cat]=(c[b.cat]||0)+b.dur);
  getAutoTBForDate(ds).forEach(a=>c['Auto']=(c['Auto']||0)+a.dur);
  getRecAutoTBForDate(ds).forEach(a=>c['Recurring']=(c['Recurring']||0)+a.dur);
  const tot=Object.values(c).reduce((a,v)=>a+v,0);
  const dayMins=(HOURS[HOURS.length-1]-HOURS[0]+1)*60;
  const free=Math.max(0,dayMins-tot);
  const freeStr=free>=60?`${Math.floor(free/60)}h${free%60?` ${free%60}m`:''}`:` ${free}m`;
  // ✕/reset/Auto/Videos all share one style so they read as one consistent button row —
  // don't give any of them a one-off font-size/padding again (bit us before).
  const _tbBtnSt='font-size:8px;padding:3px 5px;flex-shrink:0;display:flex;align-items:center';
  const _rsHtml=(_dayOrder()[ds]||[]).length?`<button class="btn btn-ghost btn-xs" onclick="_resetDayOrder('${ds}')" title="Reset sort order for this day" style="margin-left:auto;${_tbBtnSt}">↺</button>`:'';
  document.getElementById('tbSum').innerHTML=`<div class="si"><span>Blocked:</span><span class="sv">${Math.floor(tot/60)}h ${tot%60}m</span><span class="tb-free">(${freeStr} free)</span></div><button class="btn btn-ghost btn-xs" id="todTbToggleBtn" onclick="_toggleTodTbCollapse(event)" title="Collapse timeblock" style="${_tbBtnSt}">✕</button>${_rsHtml}<button class="btn btn-ghost btn-xs" id="autoTBToggle" onclick="openAutoTBManager()" title="Manage auto blocks" style="${_rsHtml?'':'margin-left:auto;'}${_tbBtnSt}">Auto</button><button class="btn btn-ghost btn-xs" onclick="toggleVidOvMenu()" title="Videos" style="${_tbBtnSt};gap:3px"><svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2" ry="2"/></svg></button><button class="btn btn-ghost btn-xs pr-car-show" onclick="_prCarSetHidden(false)" title="Show principles reminder" style="${_tbBtnSt};gap:3px"><svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polygon points="16.2 7.8 14.1 14.1 7.8 16.2 9.9 9.9 16.2 7.8"/></svg></button>`;
}
// ── Auto Timeblocks ────────────────────────────────────────────────────────────
function getAutoTBForDate(ds){
  if(!cfg.showAutoTB)return[];
  const dow=new Date(ds+'T00:00:00').getDay(); // 0=Sun,6=Sat
  return st.autoTimeblocks.filter(a=>a.is_enabled).flatMap(a=>{
    const days=a.days?a.days.split(',').map(Number):null;
    if(days){if(!days.includes(dow))return[];}
    else{if(dow<1||dow>5)return[];} // legacy weekday-only
    const ov=st.autoTBOverrides.find(o=>String(o.base_id)===String(a.id)&&o.date===ds);
    if(ov&&(ov.start_time===null||ov.start_time===undefined))return[]; // deleted for this day
    const startTime=ov?ov.start_time:a.start_time;
    const endTime=ov?ov.end_time:a.end_time;
    const[sh,sm2]=((startTime||'00:00').split(':'));
    const[eh,em]=((endTime||'00:30').split(':'));
    const startMinutes=parseInt(sh)*60+parseInt(sm2||0);
    const endMinutes=parseInt(eh)*60+parseInt(em||0);
    const dur=Math.max(15,endMinutes-startMinutes);
    return[{_atbId:String(a.id),_ovId:ov?String(ov.id):null,label:a.label||'',sm:startMinutes,dur,ds,_cat:a.category||null}];
  });
}
function delAutoTBForDay(atbId,ds,ovId){
  const prevOv=ovId?{...st.autoTBOverrides.find(o=>String(o.id)===ovId)}:null;
  if(ovId){
    const ov=st.autoTBOverrides.find(o=>String(o.id)===ovId);
    if(ov){ov.start_time=null;ov.end_time=null;}
    sbReqSilent('PATCH','auto_timeblock_overrides',{start_time:null,end_time:null},`?id=eq.${ovId}`);
    pushUndo(()=>{
      const ov2=st.autoTBOverrides.find(o=>String(o.id)===ovId);
      if(ov2&&prevOv){ov2.start_time=prevOv.start_time;ov2.end_time=prevOv.end_time;}
      sbReqSilent('PATCH','auto_timeblock_overrides',{start_time:prevOv.start_time,end_time:prevOv.end_time},`?id=eq.${ovId}`);
      save();if(document.getElementById('tbGrid'))renderDayTB();
    },'Deleted auto block');
  } else {
    const tmpId='atbov-tmp-'+Date.now();
    const payload={base_id:atbId,date:ds,start_time:null,end_time:null};
    st.autoTBOverrides.push({...payload,id:tmpId});
    let realId=null;
    sbReqSilent('POST','auto_timeblock_overrides',payload,'').then(res=>{
      if(res&&res[0]){
        realId=String(res[0].id);
        const idx=st.autoTBOverrides.findIndex(o=>String(o.id)===tmpId);
        if(idx>-1)st.autoTBOverrides[idx]=res[0];
        save();
      }
    });
    pushUndo(()=>{
      const id=realId||tmpId;
      st.autoTBOverrides=st.autoTBOverrides.filter(o=>String(o.id)!==id);
      if(realId)sbReqSilent('DELETE','auto_timeblock_overrides',null,`?id=eq.${realId}`);
      save();if(document.getElementById('tbGrid'))renderDayTB();
    },'Deleted auto block');
  }
  selAtbId=null;selAtbDs=null;
  save();if(document.getElementById('tbGrid'))renderDayTB();
}
function drawAutoTBBlock(col,atb,ds){
  const top=(atb.sm-HOURS[0]*60)*PX,ht=Math.max(atb.dur*PX,16);
  const el=document.createElement('div');
  el.className='atb-block'+(atb._cat?' atb-cat':'');
  el.dataset.atbId=atb._atbId;
  el.addEventListener('dragover',e=>{if(!dragId)return;e.preventDefault();e.stopPropagation();el.classList.add('tb-drop-over');});
  el.addEventListener('dragleave',()=>el.classList.remove('tb-drop-over'));
  el.addEventListener('drop',e=>{if(!dragId)return;e.preventDefault();e.stopPropagation();el.classList.remove('tb-drop-over');dropOnTB(e,ds,null,null,atb.sm);});
  const ncols=atb._ncols||1,col_i=atb._col||0,colW=100/ncols,left=col_i*colW;
  const _showTime=ncols<=1;
  let css=`top:${top}px;height:${ht}px;left:calc(${left}% + 2px);right:calc(${100-left-colW}% + 2px);width:auto`;
  if(atb._cat){const c=gc(atb._cat);const bg=`color-mix(in srgb,${c.bg} 18%,rgba(245,244,250,.28))`;const t=`color-mix(in srgb,${c.t} 30%,#b0aec0)`;const b=`color-mix(in srgb,${c.b} 20%,rgba(210,205,228,.18))`;css+=`;background:${bg};color:${t};border-color:${b};--_atb-bg:${bg};--_atb-t:${t};--_atb-b:${b}`;}
  el.style.cssText=css;
  el.innerHTML=`<div class="tb-row"><span class="tb-bt${atb.dur>=30?' wrap':''}">${atb.label}</span><div class="tb-right">${_showTime?`<span class="tb-btime">${tStr(atb.sm)}-${tStr(atb.sm+atb.dur)}</span>`:''}<button class="tb-bdel atb-del" onclick="event.stopPropagation();delAutoTBForDay('${atb._atbId}','${ds}',${atb._ovId?`'${atb._ovId}'`:'null'})">✕</button></div></div><div class="tb-resize atb-resize"></div>`;
  const atbRes=el.querySelector('.atb-resize');
  if(atbRes)atbRes.addEventListener('mousedown',e=>{
    e.stopPropagation();e.preventDefault();
    const startY=e.clientY,startDur=atb.dur;
    let atbResizing=true;
    const onResMove=ev=>{
      if(!atbResizing)return;
      atb.dur=Math.max(15,Math.round((startDur+(ev.clientY-startY)/PX)/15)*15);
      el.style.height=Math.max(atb.dur*PX,16)+'px';
      const bt=el.querySelector('.tb-btime');if(bt)bt.textContent=tStr(atb.sm)+'-'+tStr(atb.sm+atb.dur);
      const _col2=el.closest('.tb-col');if(_col2)_relayoutTBCol(_col2,ds);
    };
    const onResUp=()=>{
      atbResizing=false;
      document.removeEventListener('mousemove',onResMove);document.removeEventListener('mouseup',onResUp);
      const newDur=atb.dur;if(newDur===startDur)return;
      const endSm=atb.sm+newDur;
      const newStart=`${String(Math.floor(atb.sm/60)).padStart(2,'0')}:${String(atb.sm%60).padStart(2,'0')}:00`;
      const newEnd=`${String(Math.floor(endSm/60)).padStart(2,'0')}:${String(endSm%60).padStart(2,'0')}:00`;
      const prevEndSm=atb.sm+startDur;
      const prevEnd=`${String(Math.floor(prevEndSm/60)).padStart(2,'0')}:${String(prevEndSm%60).padStart(2,'0')}:00`;
      if(atb._ovId){
        const ov=st.autoTBOverrides.find(o=>String(o.id)===atb._ovId);if(ov)ov.end_time=newEnd;
        sbReqSilent('PATCH','auto_timeblock_overrides',{start_time:newStart,end_time:newEnd},`?id=eq.${atb._ovId}`);
        const ovId=atb._ovId;
        pushUndo(()=>{atb.dur=startDur;const ov2=st.autoTBOverrides.find(o=>String(o.id)===ovId);if(ov2)ov2.end_time=prevEnd;sbReqSilent('PATCH','auto_timeblock_overrides',{start_time:newStart,end_time:prevEnd},`?id=eq.${ovId}`);save();if(document.getElementById('tbGrid'))renderDayTB();},'Resized auto block');
      }else{
        const payload={base_id:atb._atbId,date:ds,start_time:newStart,end_time:newEnd};
        const tmpId='atbov-tmp-'+Date.now();
        st.autoTBOverrides.push({...payload,id:tmpId});
        sbReqSilent('POST','auto_timeblock_overrides',payload,'').then(res=>{if(res&&res[0]){const idx=st.autoTBOverrides.findIndex(o=>String(o.id)===tmpId);if(idx>-1){st.autoTBOverrides[idx]=res[0];atb._ovId=String(res[0].id);}save();}});
        pushUndo(()=>{atb.dur=startDur;const _realOvId=atb._ovId;st.autoTBOverrides=st.autoTBOverrides.filter(o=>String(o.id)!==tmpId&&(!_realOvId||String(o.id)!==String(_realOvId)));if(_realOvId)sbReqSilent('DELETE','auto_timeblock_overrides',null,`?id=eq.${_realOvId}`);atb._ovId=null;save();if(document.getElementById('tbGrid'))renderDayTB();},'Resized auto block');
      }
      save();if(document.getElementById('tbGrid'))renderDayTB();
    };
    document.addEventListener('mousemove',onResMove);document.addEventListener('mouseup',onResUp);
  });
  el.addEventListener('click',e=>{
    if(e.target.classList.contains('atb-del')||e.target.classList.contains('atb-resize'))return;
    if(atbDragging)return;
    e.stopPropagation();
    const atbSid='atb::'+atb._atbId;
    if(e.metaKey||e.ctrlKey){if(selectedTasks.has(atbSid))selectedTasks.delete(atbSid);else selectedTasks.add(atbSid);lastSelectedId=atbSid;}
    else if(e.shiftKey&&lastSelectedId){const col2=el.closest('.tb-col');if(col2){const ids=[];col2.querySelectorAll('.tb-block[data-bid]').forEach(be=>{const bl=st.blocks.find(x=>String(x.id)===String(be.dataset.bid));if(bl){const sid=_getTBBlockSelId(bl);if(sid)ids.push(sid);}});col2.querySelectorAll('.atb-block[data-atb-id]').forEach(ae=>ids.push('atb::'+ae.dataset.atbId));const ai=ids.indexOf(lastSelectedId),bi2=ids.indexOf(atbSid);if(ai>-1&&bi2>-1){const lo=Math.min(ai,bi2),hi=Math.max(ai,bi2);ids.slice(lo,hi+1).forEach(x=>selectedTasks.add(x));}else selectedTasks.add(atbSid);}lastSelectedId=atbSid;}
    else{if(selectedTasks.size===1&&selectedTasks.has(atbSid)){selectedTasks.clear();selAtbId=null;selAtbDs=null;lastSelectedId=null;}else{selectedTasks.clear();selectedTasks.add(atbSid);lastSelectedId=atbSid;}}
    applySelHighlight();
  });
  let atbDragging=false,atbOnMove=null,atbOnUp=null;
  el.addEventListener('mousedown',e=>{
    if(e.target.classList.contains('atb-del')||e.target.classList.contains('atb-resize'))return;
    if(e.detail>=2)return;
    e.preventDefault();e.stopPropagation();
    selAtbId=atb._atbId;selAtbDs=ds;
    document.querySelectorAll('.atb-block.sel-atb').forEach(x=>x.classList.remove('sel-atb'));
    el.classList.add('sel-atb');
    const startY=e.clientY,startSm=atb.sm;
    atbDragging=false;
    // Multi-drag: collect any selected regular TB blocks AND other selected auto-blocks
    const _atbSm2t=sm=>`${String(Math.floor(sm/60)).padStart(2,'0')}:${String(sm%60).padStart(2,'0')}:00`;
    const _atbMultiSelId=selectedTasks.has('atb::'+atb._atbId);
    let atbMultiBlocks=null,otherSelAtbs=null;
    if(_atbMultiSelId&&selectedTasks.size>1){
      const col2=el.closest('.tb-col');
      if(col2){atbMultiBlocks=[...col2.querySelectorAll('.tb-block[data-bid]')].map(be=>{const bl=st.blocks.find(x=>String(x.id)===String(be.dataset.bid));if(!bl)return null;const sid=_getTBBlockSelId(bl);if(!sid||!selectedTasks.has(sid))return null;return{bl,el2:be,startSm2:bl.sm};}).filter(Boolean);if(!atbMultiBlocks.length)atbMultiBlocks=null;}
      // Collect other selected auto-blocks (not the one being dragged)
      const allAtbsNow=getAutoTBForDate(ds);
      const otherList=[];
      col2&&col2.querySelectorAll('.atb-block[data-atb-id]').forEach(ae=>{
        const aid=ae.dataset.atbId;
        if(aid===atb._atbId||!selectedTasks.has('atb::'+aid))return;
        const aa=allAtbsNow.find(a=>a._atbId===aid);
        if(aa)otherList.push({aa,el2:ae,startSm2:aa.sm});
      });
      if(otherList.length)otherSelAtbs=otherList;
    }
    atbOnMove=ev=>{
      const dy=ev.clientY-startY;
      if(!atbDragging&&Math.abs(dy)<5)return;
      atbDragging=true;
      const dm=Math.round(dy/PX/15)*15;
      const newSm=Math.max(HOURS[0]*60,Math.min(HOURS[HOURS.length-1]*60,startSm+dm));
      atb.sm=newSm;
      el.style.top=(atb.sm-HOURS[0]*60)*PX+'px';
      const bt=el.querySelector('.tb-btime');if(bt)bt.textContent=tStr(atb.sm)+'-'+tStr(atb.sm+atb.dur);
      if(atbMultiBlocks)atbMultiBlocks.forEach(({bl,el2,startSm2})=>{const ns=Math.max(HOURS[0]*60,Math.min(HOURS[HOURS.length-1]*60,startSm2+dm));bl.sm=ns;el2.style.top=(ns-HOURS[0]*60)*PX+'px';const bt2=el2.querySelector('.tb-btime');if(bt2)bt2.textContent=tStr(ns)+'-'+tStr(ns+bl.dur);});
      if(otherSelAtbs)otherSelAtbs.forEach(({aa,el2,startSm2})=>{const ns=Math.max(HOURS[0]*60,Math.min(HOURS[HOURS.length-1]*60,startSm2+dm));aa.sm=ns;el2.style.top=(ns-HOURS[0]*60)*PX+'px';const bt2=el2.querySelector('.tb-btime');if(bt2)bt2.textContent=tStr(ns)+'-'+tStr(ns+aa.dur);});
      const _col2=el.closest('.tb-col');if(_col2)_relayoutTBCol(_col2,ds);
      el.classList.add('dragging-block');
    };
    atbOnUp=()=>{
      document.removeEventListener('mousemove',atbOnMove);
      document.removeEventListener('mouseup',atbOnUp);
      el.classList.remove('dragging-block');
      if(atbDragging){
        atbDragging=false;
        const endSm=atb.sm+atb.dur;
        const newStart=`${String(Math.floor(atb.sm/60)).padStart(2,'0')}:${String(atb.sm%60).padStart(2,'0')}:00`;
        const newEnd=`${String(Math.floor(endSm/60)).padStart(2,'0')}:${String(endSm%60).padStart(2,'0')}:00`;
        const prevEndSm=startSm+atb.dur;
        const prevStart=`${String(Math.floor(startSm/60)).padStart(2,'0')}:${String(startSm%60).padStart(2,'0')}:00`;
        const prevEnd=`${String(Math.floor(prevEndSm/60)).padStart(2,'0')}:${String(prevEndSm%60).padStart(2,'0')}:00`;
        const mbSnaps=atbMultiBlocks?atbMultiBlocks.map(({bl,startSm2})=>({bl,startSm2,newSm:bl.sm})):[];
        const otherAtbSnaps=otherSelAtbs?otherSelAtbs.map(({aa,startSm2})=>({atbId:aa._atbId,prevSm:startSm2,dur:aa.dur,hadOv:!!st.autoTBOverrides.find(o=>String(o.base_id)===aa._atbId&&o.date===ds)})):[];
        const _undoOtherAtbs=()=>{otherAtbSnaps.forEach(({atbId,prevSm,dur,hadOv})=>{const ps2=_atbSm2t(prevSm),pe2=_atbSm2t(prevSm+dur);const curOv=st.autoTBOverrides.find(o=>String(o.base_id)===atbId&&o.date===ds);if(curOv){if(!hadOv){st.autoTBOverrides=st.autoTBOverrides.filter(o=>o!==curOv);sbReqSilent('DELETE','auto_timeblock_overrides',null,`?id=eq.${curOv.id}`);}else{curOv.start_time=ps2;curOv.end_time=pe2;sbReqSilent('PATCH','auto_timeblock_overrides',{start_time:ps2,end_time:pe2},`?id=eq.${curOv.id}`);}}});};
        if(atb._ovId){
          const ov=st.autoTBOverrides.find(o=>String(o.id)===atb._ovId);
          if(ov){ov.start_time=newStart;ov.end_time=newEnd;}
          sbReqSilent('PATCH','auto_timeblock_overrides',{start_time:newStart,end_time:newEnd},`?id=eq.${atb._ovId}`);
          const ovId=atb._ovId;
          pushUndo(()=>{atb.sm=startSm;const ov2=st.autoTBOverrides.find(o=>String(o.id)===ovId);if(ov2){ov2.start_time=prevStart;ov2.end_time=prevEnd;}sbReqSilent('PATCH','auto_timeblock_overrides',{start_time:prevStart,end_time:prevEnd},`?id=eq.${ovId}`);mbSnaps.forEach(({bl,startSm2})=>{bl.sm=startSm2;sbUpdateBlock(bl.id,{start_minutes:startSm2});});_undoOtherAtbs();save();if(document.getElementById('tbGrid'))renderDayTB();},'Moved auto block');
        } else {
          const payload={base_id:atb._atbId,date:ds,start_time:newStart,end_time:newEnd};
          const tmpId='atbov-tmp-'+Date.now();
          st.autoTBOverrides.push({...payload,id:tmpId});
          sbReqSilent('POST','auto_timeblock_overrides',payload,'').then(res=>{
            if(res&&res[0]){
              const idx=st.autoTBOverrides.findIndex(o=>String(o.id)===tmpId);
              if(idx>-1){st.autoTBOverrides[idx]=res[0];atb._ovId=String(res[0].id);}
              save();
            }
          });
          pushUndo(()=>{atb.sm=startSm;const _realOvId=atb._ovId;st.autoTBOverrides=st.autoTBOverrides.filter(o=>String(o.id)!==tmpId&&(!_realOvId||String(o.id)!==String(_realOvId)));if(_realOvId)sbReqSilent('DELETE','auto_timeblock_overrides',null,`?id=eq.${_realOvId}`);atb._ovId=null;mbSnaps.forEach(({bl,startSm2})=>{bl.sm=startSm2;sbUpdateBlock(bl.id,{start_minutes:startSm2});});_undoOtherAtbs();save();if(document.getElementById('tbGrid'))renderDayTB();},'Moved auto block');
        }
        mbSnaps.forEach(({bl,newSm})=>sbUpdateBlock(bl.id,{start_minutes:newSm}));
        // Persist other selected auto-blocks
        if(otherSelAtbs)otherSelAtbs.forEach(({aa})=>{
          const ns=aa.sm,ne=aa.sm+aa.dur;
          const ns2=_atbSm2t(ns),ne2=_atbSm2t(ne);
          const curOv2=st.autoTBOverrides.find(o=>String(o.base_id)===aa._atbId&&o.date===ds);
          if(curOv2){curOv2.start_time=ns2;curOv2.end_time=ne2;sbReqSilent('PATCH','auto_timeblock_overrides',{start_time:ns2,end_time:ne2},`?id=eq.${curOv2.id}`);}
          else{const pl={base_id:aa._atbId,date:ds,start_time:ns2,end_time:ne2};const tid='atbov-tmp-'+Date.now();st.autoTBOverrides.push({...pl,id:tid});sbReqSilent('POST','auto_timeblock_overrides',pl,'').then(res=>{if(res&&res[0]){const i=st.autoTBOverrides.findIndex(o=>String(o.id)===tid);if(i>-1){st.autoTBOverrides[i]=res[0];aa._ovId=String(res[0].id);}}save();});}
        });
        save();if(document.getElementById('tbGrid'))renderDayTB();
      }
    };
    document.addEventListener('mousemove',atbOnMove);
    document.addEventListener('mouseup',atbOnUp);
  });
  col.appendChild(el);
}
function toggleAutoTB(){
  cfg.showAutoTB=!cfg.showAutoTB;save();
  if(document.getElementById('tbGrid'))renderDayTB();
}
// ── Auto TB Manager ───────────────────────────────────────────────────────────
const _ATB_CATS=[{val:'',label:'None (grey)'},{val:'home',label:'Home'},{val:'my work',label:'My Work'},{val:'work',label:'Work'},{val:'social',label:'Social'}];
function _parseAtbTime(v){
  if(!v)return null;
  v=v.trim();
  // HH:MM or HH:MM:SS (24h)
  const m24=/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(v);
  if(m24&&!(/[ap]/i.test(v))){const h=parseInt(m24[1]),m=parseInt(m24[2]);if(h>=0&&h<=23&&m>=0&&m<=59)return String(h).padStart(2,'0')+':'+String(m).padStart(2,'0')+':00';}
  // 5:30pm, 5pm, 530pm, 5:30 pm
  const mx=/^(\d{1,2})(?::?(\d{2}))?\s*(am|pm)?$/i.exec(v);
  if(!mx)return null;
  let h=parseInt(mx[1]),m=parseInt(mx[2]||'0');
  const ap=(mx[3]||'').toLowerCase();
  if(ap==='pm'&&h<12)h+=12;
  if(ap==='am'&&h===12)h=0;
  if(!ap){if(h>=1&&h<=8)h+=12;} // smart AM/PM like @time
  if(h<0||h>23||m<0||m>59)return null;
  return String(h).padStart(2,'0')+':'+String(m).padStart(2,'0')+':00';
}
function _fmtAtbTime(dbTime){
  if(!dbTime)return'';
  const[hh,mm]=(dbTime||'').split(':');
  return tStr(parseInt(hh)*60+parseInt(mm||0));
}
const _ATB_DAYS=[{d:1,l:'M'},{d:2,l:'T'},{d:3,l:'W'},{d:4,l:'Th'},{d:5,l:'F'},{d:6,l:'Sa'},{d:0,l:'Su'}];
let _atbMgrEl=null,_atbEditId=null;
function openAutoTBManager(){
  if(_atbMgrEl){closeAutoTBManager();return;}
  const sec=document.querySelector('.tod-section');if(!sec)return;
  _atbMgrEl=document.createElement('div');
  _atbMgrEl.className='atb-mgr';
  sec.appendChild(_atbMgrEl);
  _renderATBMgr();
  requestAnimationFrame(()=>requestAnimationFrame(()=>_atbMgrEl.classList.add('open')));
  _atbMgrEl.addEventListener('keydown',e=>{
    if(e.key==='Escape'){closeAutoTBManager();return;}
    if(e.key==='Enter'&&!e.target.closest('input')&&!e.target.classList.contains('day-tog')){closeAutoTBManager();}
  });
  setTimeout(()=>document.addEventListener('click',_atbOutsideClick,true),50);
}
function _atbOutsideClick(e){
  if(!_atbMgrEl)return document.removeEventListener('click',_atbOutsideClick,true);
  if(!_atbMgrEl.contains(e.target)&&!e.target.closest('.atb-mgr')&&!e.target.closest('[onclick*="openAutoTBManager"]')){closeAutoTBManager();}
}
function closeAutoTBManager(){
  if(!_atbMgrEl)return;
  document.removeEventListener('click',_atbOutsideClick,true);
  _atbMgrEl.classList.remove('open');
  const el=_atbMgrEl;_atbMgrEl=null;_atbEditId=null;
  setTimeout(()=>el.remove(),200);
}
function _renderATBMgr(){
  if(!_atbMgrEl)return;
  const items=st.autoTimeblocks||[];
  let h=`<div class="atb-mgr-head"><h3>Auto Blocks</h3><button onclick="closeAutoTBManager()" style="background:none;border:none;cursor:pointer;font-size:11px;color:var(--muted);padding:0 2px">✕</button></div>`;
  items.forEach(a=>{
    const c=a.category?gc(a.category):null;
    const barCol=c?c.d:'#c8c6d4';
    const days=a.days?a.days.split(',').map(Number):_ATB_DAYS.filter(x=>x.d>=1&&x.d<=5).map(x=>x.d);
    const tS=_fmtAtbTime(a.start_time);
    const tE=_fmtAtbTime(a.end_time);
    const onBg=c?c.bg:'rgba(180,175,200,.2)';
    const onTxt=c?c.t:'#6b6880';
    const onBdr=c?c.b:'rgba(180,175,200,.4)';
    h+=`<div class="atb-mgr-item" data-atb-id="${a.id}" style="border-left:2.5px solid ${barCol}"><div class="atb-mgr-catbar" onclick="_atbCycleCat(${a.id})" title="Change category"></div>`;
    h+=`<div class="atb-mgr-r1">`;
    h+=`<input class="atb-mgr-name" value="${a.label||''}" placeholder="Name" onchange="_atbInlineSave(${a.id},'label',this.value)" onkeydown="if(event.key==='Enter')this.blur();if(event.key==='ArrowUp'||event.key==='ArrowDown'){event.preventDefault();_atbCycleCat(${a.id});}">`;
    h+=`<span class="atb-mgr-trange"><input class="atb-mgr-tinput" value="${tS}" onblur="_atbSaveTime(${a.id},'start_time',this)" onkeydown="if(event.key==='Enter')this.blur();if(event.key==='ArrowUp'||event.key==='ArrowDown'){event.preventDefault();_atbCycleCat(${a.id});}"><span class="atb-mgr-tsep">-</span><input class="atb-mgr-tinput" value="${tE}" onblur="_atbSaveTime(${a.id},'end_time',this)" onkeydown="if(event.key==='Enter')this.blur();if(event.key==='ArrowUp'||event.key==='ArrowDown'){event.preventDefault();_atbCycleCat(${a.id});}"></span>`;
    h+=`<button class="atb-mgr-x" onclick="_atbDelRule(${a.id})">✕</button>`;
    h+=`</div>`;
    h+=`<div class="atb-mgr-r2">`;
    _ATB_DAYS.forEach(dd=>{h+=`<span class="day-tog${days.includes(dd.d)?' on':''}" data-day="${dd.d}" tabindex="0" onclick="if(this._kbTog){this._kbTog=false;return;}_atbTogDay(${a.id},${dd.d},this)" onkeydown="_atbDayKey(event,this,${a.id})" style="${days.includes(dd.d)?`background:${onBg};color:${onTxt};border-color:${onBdr}`:''}">${dd.l}</span>`;});
    h+=`</div></div>`;
  });
  if(_atbEditId==='new'){
    h+=`<div class="atb-mgr-item atb-mgr-new" id="atbNewItem" style="border-left:2.5px solid #c8c6d4"><div class="atb-mgr-catbar" onclick="_atbCycleCatNew()" title="Change category"></div>`;
    h+=`<div class="atb-mgr-r1">`;
    h+=`<input class="atb-mgr-name" id="atbF_label" autofocus onkeydown="_atbNewInputKey(event,'label')">`;
    h+=`<span class="atb-mgr-trange"><input class="atb-mgr-tinput" id="atbF_start" value="" onkeydown="_atbNewInputKey(event,'start')"><span class="atb-mgr-tsep">-</span><input class="atb-mgr-tinput" id="atbF_end" value="" onkeydown="_atbNewInputKey(event,'end')"></span>`;
    h+=`<button class="atb-mgr-x" onclick="_atbCancelEdit()" style="opacity:1;color:var(--muted)">✕</button>`;
    h+=`</div>`;
    h+=`<div class="atb-mgr-r2">`;
    _ATB_DAYS.forEach(dd=>{h+=`<span class="day-tog${dd.d>=1&&dd.d<=5?' on':''}" data-day="${dd.d}" tabindex="0" onclick="if(this._kbTog){this._kbTog=false;return;}this.classList.toggle('on')" onkeydown="_atbDayKey(event,this)">${dd.l}</span>`;});
    h+=`</div></div>`;
  }
  h+=`<button class="atb-mgr-add" onclick="_atbStartEdit('new')">+ Add auto block</button>`;
  _atbMgrEl.innerHTML=h;
}
let _atbNewCatIdx=0;
function _atbStartEdit(id){_atbEditId=id;_atbNewCatIdx=0;_renderATBMgr();}
function _atbCancelEdit(){_atbEditId=null;_renderATBMgr();}
function _atbDayKey(e,el,id){
  if(e.key===' '){e.preventDefault();e.stopImmediatePropagation();el._kbTog=true;if(id!=null){_atbTogDay(id,+el.dataset.day,el);}else{el.classList.toggle('on');}return;}
  if(e.key==='Enter'){e.preventDefault();if(_atbEditId==='new')_atbSaveNew();else el.blur();return;}
  if(e.key==='ArrowRight'){e.preventDefault();e.stopPropagation();const next=el.nextElementSibling;if(next&&next.classList.contains('day-tog'))next.focus();return;}
  if(e.key==='ArrowLeft'){e.preventDefault();e.stopPropagation();const prev=el.previousElementSibling;if(prev&&prev.classList.contains('day-tog'))prev.focus();return;}
  if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();if(id!=null)_atbCycleCat(id);else _atbCycleCatNew();return;}
  if(e.key==='Tab'&&!e.shiftKey){const next=el.nextElementSibling;if(!next||!next.classList.contains('day-tog')){e.preventDefault();if(_atbEditId==='new')_atbSaveNew();else closeAutoTBManager();}}
}
function _atbNewInputKey(e,field){
  if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();_atbCycleCatNew();return;}
  if(e.key==='Enter'){e.preventDefault();if(field==='label')document.getElementById('atbF_start').focus();else if(field==='start')document.getElementById('atbF_end').focus();else{const d=document.querySelector('.atb-mgr-new .day-tog');if(d)d.focus();else _atbSaveNew();}}
  if(e.key==='Tab'&&!e.shiftKey&&field==='end'){e.preventDefault();const d=document.querySelector('.atb-mgr-new .day-tog');if(d)d.focus();}
}
function _atbInlineSave(id,field,val){
  const a=st.autoTimeblocks.find(x=>x.id===id);if(!a)return;
  a[field]=val;
  const patch={};patch[field]=val;
  sbReqSilent('PATCH','auto_timeblocks',patch,`?id=eq.${id}`);
  save();if(document.getElementById('tbGrid'))renderDayTB();
}
function _atbSaveTime(id,field,el){
  const parsed=_parseAtbTime(el.value);
  if(!parsed){el.value=_fmtAtbTime((st.autoTimeblocks.find(x=>x.id===id)||{})[field]);return;}
  _atbInlineSave(id,field,parsed);
  el.value=_fmtAtbTime(parsed);
}
function _atbTogDay(id,day,el){
  const a=st.autoTimeblocks.find(x=>x.id===id);if(!a)return;
  const days=a.days?a.days.split(',').map(Number):_ATB_DAYS.filter(x=>x.d>=1&&x.d<=5).map(x=>x.d);
  const idx=days.indexOf(day);
  const adding=idx<0;
  if(idx>-1)days.splice(idx,1);else days.push(day);
  el.classList.toggle('on');
  const c=a.category?gc(a.category):null;
  if(adding&&c){el.style.background=c.bg;el.style.color=c.t;el.style.borderColor=c.b;}
  else if(adding){el.style.cssText='';}
  else{el.style.cssText='';}
  a.days=days.length?days.join(','):null;
  sbReqSilent('PATCH','auto_timeblocks',{days:a.days},`?id=eq.${id}`);
  save();if(document.getElementById('tbGrid'))renderDayTB();
}
function _atbCycleCat(id){
  const a=st.autoTimeblocks.find(x=>x.id===id);if(!a)return;
  const curIdx=_ATB_CATS.findIndex(c=>c.val===(a.category||''));
  const next=_ATB_CATS[(curIdx+1)%_ATB_CATS.length];
  a.category=next.val||null;
  sbReqSilent('PATCH','auto_timeblocks',{category:a.category},`?id=eq.${id}`);
  // Update DOM directly instead of full re-render
  const item=_atbMgrEl&&_atbMgrEl.querySelector(`[data-atb-id="${id}"]`);
  if(item){
    const c=a.category?gc(a.category):null;
    item.style.borderLeftColor=c?c.d:'#c8c6d4';
    const onBg=c?c.bg:'rgba(180,175,200,.2)',onTxt=c?c.t:'#6b6880',onBdr=c?c.b:'rgba(180,175,200,.4)';
    item.querySelectorAll('.day-tog.on').forEach(d=>{if(c){d.style.background=onBg;d.style.color=onTxt;d.style.borderColor=onBdr;}else{d.style.cssText='';}});
  }
  save();if(document.getElementById('tbGrid'))renderDayTB();
}
function _atbCycleCatNew(){
  _atbNewCatIdx=(_atbNewCatIdx+1)%_ATB_CATS.length;
  const c=_ATB_CATS[_atbNewCatIdx];
  const col=c.val?gc(c.val):null;
  const item=document.getElementById('atbNewItem');
  if(item)item.style.borderLeftColor=col?col.d:'#c8c6d4';
}
function _atbSaveNew(){
  const label=document.getElementById('atbF_label').value.trim();
  const startTime=_parseAtbTime(document.getElementById('atbF_start').value);
  const endTime=_parseAtbTime(document.getElementById('atbF_end').value);
  const cat=_ATB_CATS[_atbNewCatIdx].val||null;
  const dayEls=document.querySelectorAll('.atb-mgr-new .day-tog.on');
  const days=[...dayEls].map(e=>e.dataset.day).join(',');
  if(!label||!startTime||!endTime)return;
  const payload={label,start_time:startTime,end_time:endTime,is_enabled:true,sort_order:(st.autoTimeblocks.length+1),day_scope:'weekday'};
  if(cat)payload.category=cat;
  if(days)payload.days=days;
  const tmpId='atb-tmp-'+Date.now();
  st.autoTimeblocks.push({...payload,id:tmpId});
  sbReqSilent('POST','auto_timeblocks',payload,'').then(res=>{
    if(res&&res[0]){const idx=st.autoTimeblocks.findIndex(x=>x.id===tmpId);if(idx>-1)st.autoTimeblocks[idx]=res[0];save();_renderATBMgr();}
    else{console.error('Auto block save failed, payload:',payload,'response:',res);showToast('Auto block save failed — check console','error');}
  });
  _atbEditId=null;save();_renderATBMgr();
  if(document.getElementById('tbGrid'))renderDayTB();
}
function _atbTogEnabled(id){
  const a=st.autoTimeblocks.find(x=>x.id===id);if(!a)return;
  a.is_enabled=!a.is_enabled;
  sbReqSilent('PATCH','auto_timeblocks',{is_enabled:a.is_enabled},`?id=eq.${id}`);
  save();_renderATBMgr();if(document.getElementById('tbGrid'))renderDayTB();
}
function _atbDelRule(id){
  const a=st.autoTimeblocks.find(x=>x.id===id);if(!a)return;
  st.autoTimeblocks=st.autoTimeblocks.filter(x=>x.id!==id);
  st.autoTBOverrides=st.autoTBOverrides.filter(o=>String(o.base_id)!==String(id));
  sbReqSilent('DELETE','auto_timeblocks',null,`?id=eq.${id}`);
  sbReqSilent('DELETE','auto_timeblock_overrides',null,`?base_id=eq.${id}`);
  pushUndo(()=>{st.autoTimeblocks.push(a);save();_renderATBMgr();if(document.getElementById('tbGrid'))renderDayTB();sbReqSilent('POST','auto_timeblocks',{label:a.label,start_time:a.start_time,end_time:a.end_time,day_scope:a.day_scope,is_enabled:a.is_enabled,sort_order:a.sort_order,category:a.category,days:a.days},'');},'Deleted auto block');
  save();_renderATBMgr();if(document.getElementById('tbGrid'))renderDayTB();
}
function dropOnTB(e,ds,h,row,smOverride){
  if(!dragId)return;
  let sm;
  if(smOverride!==undefined){sm=smOverride;}else{
  // row = tb-hour div for hour h; its height = HOUR_PX = 1hr
  const rowRect=row.getBoundingClientRect();
  const fracInRow=(e.clientY-rowRect.top)/rowRect.height; // 0..1 within the hour
  const minsInRow=Math.round(fracInRow*60/15)*15;
  sm=h*60+Math.max(0,Math.min(45,minsInRow));}
  let title='New block',cat='Home',taskId=null;
  // Default duration by task name/category
  const autoDur=(name,category)=>{const c=(category||'').toLowerCase();const n=(name||'').toLowerCase();if(c==='social'||/social/.test(n))return 180;if(c==='work'||c==='my work'||c==='recurring'||/\bheb\b/.test(n)||/pilates/.test(n))return 60;return 30;};
  // helper: compute wkKey (Monday of the week) from a date string
  const wkKeyFromDs=d=>{const dt=new Date(d+'T00:00:00');const dow=(dt.getDay()+6)%7;const mon=new Date(dt);mon.setDate(dt.getDate()-dow);return d2s(mon);};
  if(dragId.startsWith('pupskill::')||dragId.startsWith('pupsess::')){
    const isPupSess=dragId.startsWith('pupsess::');
    let skillId;
    if(isPupSess){const sessId=dragId.split('::')[1];const sess=st.pupSessions.find(s=>String(s.id)===String(sessId));if(!sess){dragId=null;return;}skillId=sess.skill_id;}
    else{skillId=dragId.split('::')[1];}
    const skill=(st.pup_skills||[]).find(x=>String(x.id)===String(skillId));if(!skill){dragId=null;return;}
    // Check multi-select
    const _pupDragSid=isPupSess?'pup-sess-'+dragId.split('::')[1]:null;
    const _isMultiPup=_pupDragSid&&selectedTasks.has(_pupDragSid)&&selectedTasks.size>1;
    const _addedBlks=[];const _undoOps=[];
    let _curSm=sm;
    // Helper to add a single pup session block
    const _addPupBlock=(skId,curSm)=>{
      const sk=(st.pup_skills||[]).find(x=>String(x.id)===String(skId));
      if(!sk)return curSm;
      if(st.blocks.some(b=>b.ds===ds&&b.cat==='pup_session'&&String(b._pupSessId)&&(st.pupSessions.find(s=>String(s.id)===String(b._pupSessId)&&String(s.skill_id)===String(skId)))))return curSm;
      const sessAlr=st.pupSessions.find(s=>String(s.skill_id)===String(skId)&&s.day_date===ds);
      let newSess=false;let tmpId=null;
      if(!sessAlr){
        const tmp='pss-tmp-'+Date.now()+'-'+Math.random();tmpId=tmp;newSess=true;
        st.pupSessions.push({id:tmp,skill_id:skId,day_date:ds,done:false});
        sbReqSilent('POST','pup_skill_sessions',{skill_id:skId,day_date:ds,done:false}).then(sv=>{if(sv&&sv[0]){const i=st.pupSessions.findIndex(s=>s.id===tmp);if(i>-1){tmpId=sv[0].id;st.pupSessions[i]=sv[0];}const blkRef=st.blocks.find(b=>b._pupSessId===tmp);if(blkRef)blkRef._pupSessId=sv[0].id;}save();});
      }
      const sessRef=st.pupSessions.find(s=>String(s.skill_id)===String(skId)&&s.day_date===ds);
      const blk={id:crypto.randomUUID(),title:sk.skill,ds,sm:curSm,dur:30,cat:'pup_session',_pupSessId:(sessRef?.id||tmpId)||null};
      st.blocks.push(blk);_addedBlks.push(blk);sbSaveBlock(blk);
      const _skId=skId,_tmpId=tmpId,_newSess=newSess;
      _undoOps.push(()=>{if(_newSess){st.pupSessions=st.pupSessions.filter(s=>!(String(s.skill_id)===String(_skId)&&s.day_date===ds));if(_tmpId)sbReqSilent('DELETE','pup_skill_sessions',null,`?id=eq.${_tmpId}`);}});
      return curSm+30;
    };
    _curSm=_addPupBlock(skillId,_curSm);
    // Multi-select: also add other selected items
    if(_isMultiPup){
      for(const sid of [...selectedTasks]){
        if(sid===_pupDragSid)continue;
        if(sid.startsWith('pup-sess-')){
          const sessId2=sid.replace('pup-sess-','');const sess2=st.pupSessions.find(s=>String(s.id)===String(sessId2));
          if(sess2)_curSm=_addPupBlock(sess2.skill_id,_curSm);
        } else if(sid.startsWith('wrrule-virt-')||sid.startsWith('wrrule-')){
          const rid=sid.replace('wrrule-virt-','').replace('wrrule-','');const r=st.wrRules.find(x=>String(x.id)===String(rid));
          if(r&&!st.blocks.some(b=>b.ds===ds&&(String(b.ruleId)===String(rid)||String(b.recId)===String(rid)))){
            const prevDateOv=r._dateOverrides?{...r._dateOverrides}:{};if(!r._dateOverrides)r._dateOverrides={};r._dateOverrides[wkKeyFromDs(ds)]=ds;
            const blk={id:crypto.randomUUID(),title:r.name,ds,sm:_curSm,dur:30,cat:'Recurring',ruleId:String(r.id),recId:String(r.id)};
            st.blocks.push(blk);_addedBlks.push(blk);sbSaveBlock(blk);sbReq('PATCH','wr_recurring_rules',{date_overrides:r._dateOverrides},`?id=eq.${rid}`);
            _undoOps.push(()=>{r._dateOverrides=prevDateOv;sbReq('PATCH','wr_recurring_rules',{date_overrides:prevDateOv},`?id=eq.${rid}`);});_curSm+=30;}
        } else if(sid.startsWith('wrec-')){
          const rid=sid.replace('wrec-','');const r=st.recurring.find(x=>String(x.id)===String(rid));
          if(r&&!st.blocks.some(b=>b.ds===ds&&String(b.recId)===String(rid))){
            const prevDateOv=r._dateOverrides?{...r._dateOverrides}:{};if(!r._dateOverrides)r._dateOverrides={};r._dateOverrides[wkKeyFromDs(ds)]=ds;
            const _dur=r.default_tb_duration||autoDur(r.name,'Recurring');
            const blk={id:crypto.randomUUID(),title:r.name,ds,sm:_curSm,dur:_dur,cat:'Recurring',recId:String(r.id)};
            st.blocks.push(blk);_addedBlks.push(blk);sbSaveBlock(blk);sbReq('PATCH','wr_recurring_rules',{date_overrides:r._dateOverrides},recQs(r.id));
            _undoOps.push(()=>{r._dateOverrides=prevDateOv;sbReq('PATCH','wr_recurring_rules',{date_overrides:prevDateOv},recQs(r.id));});_curSm+=_dur;}
        } else if(sid.startsWith('rec-virt-')){
          const rid=sid.replace('rec-virt-','');const r=st.recurring.find(x=>String(x.id)===String(rid));
          if(r&&!st.blocks.some(b=>b.ds===ds&&String(b.recId)===String(rid))){
            const prevDateOv=r._dateOverrides?{...r._dateOverrides}:{};if(!r._dateOverrides)r._dateOverrides={};r._dateOverrides[wkKeyFromDs(ds)]=ds;
            const _dur=r.default_tb_duration||autoDur(r.name,'Recurring');
            const blk={id:crypto.randomUUID(),title:r.name,ds,sm:_curSm,dur:_dur,cat:'Recurring',recId:String(r.id)};
            st.blocks.push(blk);_addedBlks.push(blk);sbSaveBlock(blk);sbReq('PATCH','wr_recurring_rules',{date_overrides:r._dateOverrides},recQs(r.id));
            _undoOps.push(()=>{r._dateOverrides=prevDateOv;sbReq('PATCH','wr_recurring_rules',{date_overrides:prevDateOv},recQs(r.id));});_curSm+=_dur;}
        } else if(sid.startsWith('vid-ov-')){
          // skip — video TB has special handling
        } else if(sid.startsWith('vidstep-')){
          const vsm=sid.match(/^vidstep-(.+)-(step_\w+)-(\d{4}-\d{2}-\d{2})$/)||sid.match(/^vidstep-(.+)-(step_\w+)$/);
          if(vsm){
            const vsVid=vsm[1],vsStep=vsm[2],vsSrcDay=vsm[3]||null;
            if(vsStep!=='step_thumbnail'&&vsStep!=='step_description'){
              if(typeof _vidStepAssignToDay==='function')_vidStepAssignToDay(vsVid,vsStep,ds,vsSrcDay);
            }
          }
        } else if(sid.startsWith('shop-cal-')){
          const shopId2=sid.replace('shop-cal-','');const s=st.shopping.find(x=>String(x.id)===String(shopId2));
          if(s&&!st.blocks.some(b=>b.ds===ds&&String(b.shopId)===String(shopId2))){
            const prevDue=s.due_date;s.due_date=ds;
            const blk={id:crypto.randomUUID(),title:s.name,ds,sm:_curSm,dur:autoDur(s.name,'Shopping'),cat:'Shopping',shopId:String(s.id)};
            st.blocks.push(blk);_addedBlks.push(blk);sbSaveBlock(blk);sbReqNullable('PATCH','shopping_list',{due_date:ds},`?id=eq.${s.id}`);
            _undoOps.push(()=>{s.due_date=prevDue;sbReqNullable('PATCH','shopping_list',{due_date:prevDue||null},`?id=eq.${s.id}`);});_curSm+=autoDur(s.name,'Shopping');}
        } else {
          const t=st.tasks.find(x=>String(x.id)===sid);
          if(t&&!t._virtual&&!st.blocks.find(b=>b.taskId===String(t.id)&&b.ds===ds)){
            const _dur=autoDur(t.name,t.category||'Home');const prevDate=t.due_date;
            const blk={id:crypto.randomUUID(),title:t.name,ds,sm:_curSm,dur:_dur,cat:t.category||'Home',taskId:String(t.id)};
            if((t.due_date||'').split('T')[0]!==ds){t.due_date=ds;sbReq('PATCH','tasks',{due_date:ds},`?id=eq.${t.id}`);}
            st.blocks.push(blk);_addedBlks.push(blk);sbSaveBlock(blk);
            _undoOps.push(()=>{t.due_date=prevDate||null;sbReq('PATCH','tasks',{due_date:prevDate||null},`?id=eq.${t.id}`);});_curSm+=_dur;}
        }
      }
    }
    if(!_addedBlks.length){dragId=null;return;}
    dragId=null;selectedTasks.clear();save();renderAll();renderPupSkillsHighlight();renderWkCal();renderToday();if(document.getElementById('tbGrid'))renderDayTB();
    const _blkIds=_addedBlks.map(b=>b.id);
    pushUndo(()=>{
      st.blocks=st.blocks.filter(b=>!_blkIds.includes(b.id));_blkIds.forEach(id=>sbDeleteBlock(id));
      _undoOps.forEach(fn=>fn());
      save();renderAll();renderPupSkillsHighlight();renderWkCal();renderToday();if(document.getElementById('tbGrid'))renderDayTB();
    },_addedBlks.length>1?`Added ${_addedBlks.length} to time block`:'Added pup skill to time block');
    return;
  }
  if(dragId.startsWith('wrrule::')){
    const ruleId=dragId.split('::')[1];
    const _wrSid=selectedTasks.has('wrrule-'+ruleId)?'wrrule-'+ruleId:selectedTasks.has('wrrule-virt-'+ruleId)?'wrrule-virt-'+ruleId:'wrrule-'+ruleId;
    const _isMultiWR=selectedTasks.has(_wrSid)&&selectedTasks.size>1;
    const wkKey=wkKeyFromDs(ds);
    const _addedBlks=[];const _undoOps=[];
    let _curSm=sm;
    // Collect all selected items to add
    const _allSids=_isMultiWR?[...selectedTasks]:[_wrSid];
    for(const sid of _allSids){
      if(sid.startsWith('wrrule-')||sid.startsWith('wrrule-virt-')){
        const rid=sid.replace('wrrule-virt-','').replace('wrrule-','');
        const r=st.wrRules.find(x=>String(x.id)===String(rid));
        if(!r)continue;
        if(st.blocks.some(b=>b.ds===ds&&(String(b.ruleId)===String(rid)||String(b.recId)===String(rid))))continue;
        const prevDateOv=r._dateOverrides?{...r._dateOverrides}:{};
        if(!r._dateOverrides)r._dateOverrides={};
        r._dateOverrides[wkKey]=ds;
        const blk={id:crypto.randomUUID(),title:r.name,ds,sm:_curSm,dur:30,cat:'Recurring',ruleId:String(r.id),recId:String(r.id)};
        st.blocks.push(blk);_addedBlks.push(blk);sbSaveBlock(blk);
        sbReq('PATCH','wr_recurring_rules',{date_overrides:r._dateOverrides},`?id=eq.${rid}`);
        _undoOps.push(()=>{r._dateOverrides=prevDateOv;sbReq('PATCH','wr_recurring_rules',{date_overrides:prevDateOv},`?id=eq.${rid}`);});
        _curSm+=30;
      } else if(sid.startsWith('wrec-')){
        const rid=sid.replace('wrec-','');
        const r=st.recurring.find(x=>String(x.id)===String(rid));
        if(!r)continue;
        if(st.blocks.some(b=>b.ds===ds&&String(b.recId)===String(rid)))continue;
        const prevDateOv=r._dateOverrides?{...r._dateOverrides}:{};
        if(!r._dateOverrides)r._dateOverrides={};
        r._dateOverrides[wkKey]=ds;
        const _dur=r.default_tb_duration||autoDur(r.name,'Recurring');
        const blk={id:crypto.randomUUID(),title:r.name,ds,sm:_curSm,dur:_dur,cat:'Recurring',recId:String(r.id)};
        st.blocks.push(blk);_addedBlks.push(blk);sbSaveBlock(blk);
        sbReq('PATCH','wr_recurring_rules',{date_overrides:r._dateOverrides},recQs(r.id));
        _undoOps.push(()=>{r._dateOverrides=prevDateOv;sbReq('PATCH','wr_recurring_rules',{date_overrides:prevDateOv},recQs(r.id));});
        _curSm+=_dur;
      } else if(sid.startsWith('pup-sess-')){
        const sessId2=sid.replace('pup-sess-','');const sess2=st.pupSessions.find(s=>String(s.id)===String(sessId2));
        if(!sess2)continue;const sk2=(st.pup_skills||[]).find(x=>String(x.id)===String(sess2.skill_id));if(!sk2)continue;
        const blk={id:crypto.randomUUID(),title:sk2.skill,ds,sm:_curSm,dur:30,cat:'pup_session',_pupSessId:String(sess2.id)};
        st.blocks.push(blk);_addedBlks.push(blk);sbSaveBlock(blk);_curSm+=30;
      } else if(sid.startsWith('shop-cal-')){
        const shopId2=sid.replace('shop-cal-','');const s2=st.shopping.find(x=>String(x.id)===String(shopId2));
        if(!s2||st.blocks.some(b=>b.ds===ds&&String(b.shopId)===String(shopId2)))continue;
        const prevDue=s2.due_date;s2.due_date=ds;
        const _dur=autoDur(s2.name,'Shopping');
        const blk={id:crypto.randomUUID(),title:s2.name,ds,sm:_curSm,dur:_dur,cat:'Shopping',shopId:String(s2.id)};
        st.blocks.push(blk);_addedBlks.push(blk);sbSaveBlock(blk);sbReqNullable('PATCH','shopping_list',{due_date:ds},`?id=eq.${s2.id}`);
        _undoOps.push(()=>{s2.due_date=prevDue;sbReqNullable('PATCH','shopping_list',{due_date:prevDue||null},`?id=eq.${s2.id}`);});_curSm+=_dur;
      } else if(sid.startsWith('rec-virt-')){
        const rid=sid.replace('rec-virt-','');const r2=st.recurring.find(x=>String(x.id)===String(rid));
        if(!r2||st.blocks.some(b=>b.ds===ds&&String(b.recId)===String(rid)))continue;
        const prevDateOv2=r2._dateOverrides?{...r2._dateOverrides}:{};if(!r2._dateOverrides)r2._dateOverrides={};r2._dateOverrides[wkKey]=ds;
        const _dur=r2.default_tb_duration||autoDur(r2.name,'Recurring');
        const blk={id:crypto.randomUUID(),title:r2.name,ds,sm:_curSm,dur:_dur,cat:'Recurring',recId:String(r2.id)};
        st.blocks.push(blk);_addedBlks.push(blk);sbSaveBlock(blk);sbReq('PATCH','wr_recurring_rules',{date_overrides:r2._dateOverrides},recQs(r2.id));
        _undoOps.push(()=>{r2._dateOverrides=prevDateOv2;sbReq('PATCH','wr_recurring_rules',{date_overrides:prevDateOv2},recQs(r2.id));});_curSm+=_dur;
      } else {
        const t=st.tasks.find(x=>String(x.id)===sid);
        if(!t||t._virtual)continue;
        const _tid=String(t.id);
        if(st.blocks.find(b=>b.taskId===_tid&&b.ds===ds))continue;
        const _dur=autoDur(t.name,t.category||'Home');
        const prevDate=t.due_date;
        const blk={id:crypto.randomUUID(),title:t.name,ds,sm:_curSm,dur:_dur,cat:t.category||'Home',taskId:_tid};
        if((t.due_date||'').split('T')[0]!==ds){t.due_date=ds;sbReq('PATCH','tasks',{due_date:ds},`?id=eq.${t.id}`);}
        st.blocks.push(blk);_addedBlks.push(blk);sbSaveBlock(blk);
        _undoOps.push(()=>{t.due_date=prevDate||null;sbReq('PATCH','tasks',{due_date:prevDate||null},`?id=eq.${t.id}`);});
        _curSm+=_dur;
      }
    }
    if(!_addedBlks.length){dragId=null;showToast('Already in time block','#6b7280',2000);return;}
    dragId=null;selectedTasks.clear();save();renderAll();renderRecOv();renderPupSkillsHighlight();
    const _blkIds=_addedBlks.map(b=>b.id);
    pushUndo(()=>{
      st.blocks=st.blocks.filter(b=>!_blkIds.includes(b.id));
      _blkIds.forEach(id=>sbDeleteBlock(id));
      _undoOps.forEach(fn=>fn());
      save();renderAll();renderRecOv();renderPupSkillsHighlight();
    },_addedBlks.length>1?`Added ${_addedBlks.length} to time block`:'Added to time block');
    return;
  }
  if(dragId.startsWith('wrec::')){
    const _tbWeParts=dragId.split('::');const recId=_tbWeParts[1];const _tbWeSrcWk=_tbWeParts[2]||'';
    const _wrecSid='wrec-'+recId;
    const _isMultiWrec=selectedTasks.has(_wrecSid)&&selectedTasks.size>1;
    const wkKey=_tbWeSrcWk||wkKeyFromDs(ds);
    const _addedBlks=[];const _undoOps=[];
    let _curSm=sm;
    const _allSids=_isMultiWrec?[...selectedTasks]:[_wrecSid];
    for(const sid of _allSids){
      if(sid.startsWith('wrec-')){
        const rid=sid.replace('wrec-','');
        const r=st.recurring.find(x=>String(x.id)===String(rid));
        if(!r)continue;
        if(st.blocks.some(b=>b.ds===ds&&String(b.recId)===String(rid)))continue;
        const prevDateOv=r._dateOverrides?{...r._dateOverrides}:{};
        if(!r._dateOverrides)r._dateOverrides={};
        r._dateOverrides[wkKey]=ds;
        const _dur=r.default_tb_duration||autoDur(r.name,'Recurring');
        const blk={id:crypto.randomUUID(),title:r.name,ds,sm:_curSm,dur:_dur,cat:'Recurring',recId:String(r.id)};
        st.blocks.push(blk);_addedBlks.push(blk);sbSaveBlock(blk);
        sbReq('PATCH','wr_recurring_rules',{date_overrides:r._dateOverrides},recQs(r.id));
        _undoOps.push(()=>{r._dateOverrides=prevDateOv;sbReq('PATCH','wr_recurring_rules',{date_overrides:prevDateOv},recQs(r.id));});
        _curSm+=_dur;
      } else if(sid.startsWith('wrrule-')||sid.startsWith('wrrule-virt-')){
        const rid=sid.replace('wrrule-virt-','').replace('wrrule-','');
        const r=st.wrRules.find(x=>String(x.id)===String(rid));
        if(!r)continue;
        if(st.blocks.some(b=>b.ds===ds&&(String(b.ruleId)===String(rid)||String(b.recId)===String(rid))))continue;
        const prevDateOv=r._dateOverrides?{...r._dateOverrides}:{};
        if(!r._dateOverrides)r._dateOverrides={};
        r._dateOverrides[wkKey]=ds;
        const blk={id:crypto.randomUUID(),title:r.name,ds,sm:_curSm,dur:30,cat:'Recurring',ruleId:String(r.id),recId:String(r.id)};
        st.blocks.push(blk);_addedBlks.push(blk);sbSaveBlock(blk);
        sbReq('PATCH','wr_recurring_rules',{date_overrides:r._dateOverrides},`?id=eq.${rid}`);
        _undoOps.push(()=>{r._dateOverrides=prevDateOv;sbReq('PATCH','wr_recurring_rules',{date_overrides:prevDateOv},`?id=eq.${rid}`);});
        _curSm+=30;
      } else if(sid.startsWith('pup-sess-')){
        const sessId2=sid.replace('pup-sess-','');const sess2=st.pupSessions.find(s=>String(s.id)===String(sessId2));
        if(!sess2)continue;const sk2=(st.pup_skills||[]).find(x=>String(x.id)===String(sess2.skill_id));if(!sk2)continue;
        const blk={id:crypto.randomUUID(),title:sk2.skill,ds,sm:_curSm,dur:30,cat:'pup_session',_pupSessId:String(sess2.id)};
        st.blocks.push(blk);_addedBlks.push(blk);sbSaveBlock(blk);_curSm+=30;
      } else if(sid.startsWith('rec-virt-')){
        const rid=sid.replace('rec-virt-','');const r2=st.recurring.find(x=>String(x.id)===String(rid));
        if(!r2||st.blocks.some(b=>b.ds===ds&&String(b.recId)===String(rid)))continue;
        const prevDateOv2=r2._dateOverrides?{...r2._dateOverrides}:{};if(!r2._dateOverrides)r2._dateOverrides={};r2._dateOverrides[wkKey]=ds;
        const _dur=r2.default_tb_duration||autoDur(r2.name,'Recurring');
        const blk={id:crypto.randomUUID(),title:r2.name,ds,sm:_curSm,dur:_dur,cat:'Recurring',recId:String(r2.id)};
        st.blocks.push(blk);_addedBlks.push(blk);sbSaveBlock(blk);sbReq('PATCH','wr_recurring_rules',{date_overrides:r2._dateOverrides},recQs(r2.id));
        _undoOps.push(()=>{r2._dateOverrides=prevDateOv2;sbReq('PATCH','wr_recurring_rules',{date_overrides:prevDateOv2},recQs(r2.id));});_curSm+=_dur;
      } else if(sid.startsWith('shop-cal-')){
        const shopId2=sid.replace('shop-cal-','');const s2=st.shopping.find(x=>String(x.id)===String(shopId2));
        if(!s2||st.blocks.some(b=>b.ds===ds&&String(b.shopId)===String(shopId2)))continue;
        const prevDue=s2.due_date;s2.due_date=ds;
        const _dur=autoDur(s2.name,'Shopping');
        const blk={id:crypto.randomUUID(),title:s2.name,ds,sm:_curSm,dur:_dur,cat:'Shopping',shopId:String(s2.id)};
        st.blocks.push(blk);_addedBlks.push(blk);sbSaveBlock(blk);sbReqNullable('PATCH','shopping_list',{due_date:ds},`?id=eq.${s2.id}`);
        _undoOps.push(()=>{s2.due_date=prevDue;sbReqNullable('PATCH','shopping_list',{due_date:prevDue||null},`?id=eq.${s2.id}`);});_curSm+=_dur;
      } else {
        const t=st.tasks.find(x=>String(x.id)===sid);
        if(!t||t._virtual)continue;
        const _tid=String(t.id);
        if(st.blocks.find(b=>b.taskId===_tid&&b.ds===ds))continue;
        const _dur=autoDur(t.name,t.category||'Home');
        const prevDate=t.due_date;
        const blk={id:crypto.randomUUID(),title:t.name,ds,sm:_curSm,dur:_dur,cat:t.category||'Home',taskId:_tid};
        if((t.due_date||'').split('T')[0]!==ds){t.due_date=ds;sbReq('PATCH','tasks',{due_date:ds},`?id=eq.${t.id}`);}
        st.blocks.push(blk);_addedBlks.push(blk);sbSaveBlock(blk);
        _undoOps.push(()=>{t.due_date=prevDate||null;sbReq('PATCH','tasks',{due_date:prevDate||null},`?id=eq.${t.id}`);});
        _curSm+=_dur;
      }
    }
    if(!_addedBlks.length){dragId=null;showToast('Already in time block','#6b7280',2000);return;}
    dragId=null;selectedTasks.clear();save();renderAll();renderRecOv();renderWeeklyPage();renderPupSkillsHighlight();
    const _blkIds=_addedBlks.map(b=>b.id);
    pushUndo(()=>{
      st.blocks=st.blocks.filter(b=>!_blkIds.includes(b.id));
      _blkIds.forEach(id=>sbDeleteBlock(id));
      _undoOps.forEach(fn=>fn());
      save();renderAll();renderRecOv();renderWeeklyPage();renderPupSkillsHighlight();
    },_addedBlks.length>1?`Added ${_addedBlks.length} to time block`:'Added to time block');
    return;
  } else if(dragId.startsWith('shop::')){
    const shopId=dragId.split('::')[1];
    const s=st.shopping.find(x=>String(x.id)===String(shopId));
    if(!s){dragId=null;return;}
    if(st.blocks.some(b=>b.ds===ds&&String(b.shopId)===String(shopId))){dragId=null;showToast('Already in time block','#6b7280',2000);return;}
    const prevDue=s.due_date;const prevOrder=s.shop_order;
    const newOrder=_shopTopOrder(s);s.shop_order=newOrder;s.due_date=ds;
    const blk={id:crypto.randomUUID(),title:s.name,ds,sm,dur:autoDur(s.name,'Shopping'),cat:'Shopping',shopId:String(s.id)};
    st.blocks.push(blk);dragId=null;save();renderAll();if(document.getElementById('tbGrid'))renderDayTB();
    sbSaveBlock(blk);
    sbReq('PATCH','shopping_list',{due_date:ds,shop_order:newOrder},`?id=eq.${s.id}`);
    pushUndo(()=>{
      st.blocks=st.blocks.filter(b=>b.id!==blk.id);
      s.due_date=prevDue;s.shop_order=prevOrder;
      sbReq('PATCH','shopping_list',{due_date:prevDue||null,shop_order:prevOrder??null},`?id=eq.${s.id}`);
      sbDeleteBlock(blk.id);save();renderAll();if(document.getElementById('tbGrid'))renderDayTB();
    },'Added to time block');
    return;
  } else if(dragId.startsWith('rec::')){
    // recurring virtual task: rec::recId::date::wkKey
    const _tbReParts=dragId.split('::');const recId=_tbReParts[1];const _tbReSrcWk=_tbReParts[3]||'';
    const r=st.recurring.find(x=>String(x.id)===String(recId));
    if(!r){dragId=null;return;}
    const wkKey=_tbReSrcWk||wkKeyFromDs(ds);
    const prevDateOv=r._dateOverrides?{...r._dateOverrides}:{};
    if(!r._dateOverrides)r._dateOverrides={};
    r._dateOverrides[wkKey]=ds;
    const _recDur=r.default_tb_duration||autoDur(r.name,'Recurring');
    const blk={id:crypto.randomUUID(),title:r.name,ds,sm,dur:_recDur,cat:'Recurring',recId:String(r.id)};
    st.blocks.push(blk);dragId=null;save();renderAll();if(document.getElementById('tbGrid'))renderDayTB();
    sbSaveBlock(blk);
    sbReq('PATCH','wr_recurring_rules',{date_overrides:r._dateOverrides},recQs(r.id));
    pushUndo(()=>{
      st.blocks=st.blocks.filter(b=>b.id!==blk.id);
      r._dateOverrides=prevDateOv;
      sbReq('PATCH','wr_recurring_rules',{date_overrides:r._dateOverrides},recQs(r.id));
      sbDeleteBlock(blk.id);save();renderAll();if(document.getElementById('tbGrid'))renderDayTB();
    },'Added to time block');
    return;
  } else if(dragId.startsWith('bday::')){
    const parts=dragId.split('::');const bdayId=parts[1],bdayName=st.birthdays.find(x=>String(x.id)===String(bdayId));
    if(!bdayName){dragId=null;return;}
    const blk={id:crypto.randomUUID(),title:`${bdayName.name}'s Birthday 🎂`,ds,sm,dur:60,cat:'Birthday',_bdayId:bdayId};
    st.blocks.push(blk);dragId=null;save();renderAll();if(document.getElementById('tbGrid'))renderDayTB();
    sbSaveBlock(blk);
    pushUndo(()=>{st.blocks=st.blocks.filter(b=>b.id!==blk.id);sbDeleteBlock(blk.id);save();renderAll();if(document.getElementById('tbGrid'))renderDayTB();},'Added birthday to time block');
    return;
  } else if(dragId.startsWith('fin-cancel::')){
    const subId=dragId.split('::')[1];
    const sub=st.finSubs.find(x=>String(x.id)===String(subId));
    if(!sub){dragId=null;return;}
    if(st.blocks.some(b=>b.ds===ds&&String(b._finCancelSubId)===String(subId))){dragId=null;showToast('Already in time block','#6b7280',2000);return;}
    const _fcTitle=(()=>{if(!sub.due_day)return'Cancel '+sub.name;const _m=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];const now=new Date(ds+'T00:00:00');const yr=now.getFullYear(),mo=now.getMonth();let dd;if(sub.due_month&&sub.due_month>=1&&sub.due_month<=12){dd=new Date(yr,sub.due_month-1,sub.due_day);if(dd<now)dd=new Date(yr+1,sub.due_month-1,sub.due_day);}else{dd=new Date(yr,mo,sub.due_day);if(dd<now)dd=new Date(yr,mo+1,sub.due_day);}return'Cancel '+sub.name+' by '+_m[dd.getMonth()]+' '+dd.getDate();})();
    const blk={id:crypto.randomUUID(),title:_fcTitle,ds,sm,dur:30,cat:'Home',_finCancelSubId:String(subId)};
    st.blocks.push(blk);dragId=null;save();renderAll();if(document.getElementById('tbGrid'))renderDayTB();
    sbSaveBlock(blk);
    pushUndo(()=>{st.blocks=st.blocks.filter(b=>b.id!==blk.id);sbDeleteBlock(blk.id);save();renderAll();if(document.getElementById('tbGrid'))renderDayTB();},'Added to time block');
    return;
  } else if(dragId.startsWith('vid::')){
    const vidId=dragId.split('::')[1];
    const v=(st.videos||[]).find(x=>String(x.id)===String(vidId));
    if(!v){dragId=null;return;}
    if(st.blocks.some(b=>b.ds===ds&&String(b._vidId)===String(vidId))){dragId=null;showToast('Already in time block','#6b7280',2000);return;}
    // Remove ALL existing blocks for this video on other days
    const _oldVidBlks=[];
    for(let i=st.blocks.length-1;i>=0;i--){const b=st.blocks[i];if(String(b._vidId)===String(vidId)&&b.ds!==ds){_oldVidBlks.push(st.blocks.splice(i,1)[0]);}}
    _oldVidBlks.forEach(b=>sbDeleteBlock(b.id));
    const blk={id:crypto.randomUUID(),title:v.topic||v.title||'Video',ds,sm,dur:60,cat:'Videos',_vidId:String(vidId)};
    // Assign video to this day if not already
    const _vdm=_vidDayMap();const prevDay=_vdm[String(vidId)];
    if(prevDay!==ds){_vdm[String(vidId)]=ds;_vidDayMapSet(_vdm);}
    st.blocks.push(blk);dragId=null;save();renderAll();if(document.getElementById('tbGrid'))renderDayTB();
    sbSaveBlock(blk);
    pushUndo(()=>{
      st.blocks=st.blocks.filter(b=>b.id!==blk.id);sbDeleteBlock(blk.id);
      _oldVidBlks.forEach(b=>{st.blocks.push(b);sbSaveBlock(b);});
      if(prevDay!==ds){const m2=_vidDayMap();if(prevDay)m2[String(vidId)]=prevDay;else delete m2[String(vidId)];_vidDayMapSet(m2);}
      save();renderAll();if(document.getElementById('tbGrid'))renderDayTB();
    },'Added video to time block');
    return;
  } else if(dragId.startsWith('vidstep::')){
    const parts=dragId.split('::');const _vsVidId=parts[1],_vsStep=parts[2],_vsSrcDay=parts[3]||null;
    const _vsV=(st.videos||[]).find(x=>String(x.id)===String(_vsVidId));
    if(!_vsV){dragId=null;return;}
    const _vsIsMulti=_vsStep!=='step_thumbnail'&&_vsStep!=='step_description';
    // Th/Des: only allow one timeblock block total
    if(!_vsIsMulti){
      const existing=st.blocks.find(bl=>String(bl._vidStepVid)===String(_vsVidId)&&bl._vidStepName===_vsStep);
      if(existing){dragId=null;return;}
      const _vsLabel=(_VID_STEP_LABELS[_vsStep]||_vsStep.replace('step_',''))+': '+(_vsV.topic||_vsV.title);
      _vidStepAssignToDay(_vsVidId,_vsStep,ds);
      const existingOnDay=st.blocks.find(bl=>String(bl._vidStepVid)===String(_vsVidId)&&bl._vidStepName===_vsStep&&bl.ds===ds);
      if(existingOnDay){existingOnDay.sm=sm;sbUpdateBlock(existingOnDay.id,{start_minutes:sm});dragId=null;save();renderAll();if(document.getElementById('tbGrid'))renderDayTB();return;}
      const blk={id:crypto.randomUUID(),title:_vsLabel,ds,sm,dur:30,cat:'Videos',_vidStepVid:_vsVidId,_vidStepName:_vsStep};
      st.blocks.push(blk);dragId=null;save();renderAll();if(document.getElementById('tbGrid'))renderDayTB();sbSaveBlock(blk);
      pushUndo(()=>{st.blocks=st.blocks.filter(b=>b.id!==blk.id);sbDeleteBlock(blk.id);save();renderAll();if(document.getElementById('tbGrid'))renderDayTB();},'Added step to time block');
      return;
    }
    // Build/VO/Cut: if dragged from a specific day, move those blocks; otherwise add new block
    if(_vsSrcDay&&_vsSrcDay!==ds){
      const _vsMoved=st.blocks.filter(bl=>String(bl._vidStepVid)===String(_vsVidId)&&bl._vidStepName===_vsStep&&bl.ds===_vsSrcDay);
      const _vsPrevBlks=_vsMoved.map(bl=>({id:bl.id,ds:bl.ds,sm:bl.sm}));
      _vsMoved.forEach(bl=>{bl.ds=ds;bl.sm=sm;sbUpdateBlock(bl.id,{day_date:ds,start_minutes:sm});});
      const _vsM2=_vidStepDayMap();const _vsK2=_vsVidId+'::'+_vsStep;
      const _vsPrevMap=_vsM2[_vsK2]?JSON.parse(JSON.stringify(_vsM2[_vsK2])):null;
      const _vsE2=_vsM2[_vsK2];
      if(_vsE2&&_vsE2.ds===_vsSrcDay)_vsE2.ds=ds;
      else if(_vsE2&&_vsE2.extraDays&&_vsE2.extraDays.includes(_vsSrcDay)){_vsE2.extraDays=_vsE2.extraDays.filter(d=>d!==_vsSrcDay);if(_vsE2.ds!==ds&&!_vsE2.extraDays.includes(ds))_vsE2.extraDays.push(ds);if(!_vsE2.extraDays.length)delete _vsE2.extraDays;}
      if(_vsE2)_vidStepMoveDoneDay(_vsE2,_vsSrcDay,ds);
      _vidStepDayMapSet(_vsM2);
      // Calendar-only instance (no blocks on src day) dropped on TB: create a block at drop position
      let _vsNewBlk=null;
      if(!_vsMoved.length){
        const _vsLbl=(_VID_STEP_LABELS[_vsStep]||_vsStep.replace('step_',''))+': '+(_vsV.topic||_vsV.title);
        _vsNewBlk={id:crypto.randomUUID(),title:_vsLbl,ds,sm,dur:30,cat:'Videos',_vidStepVid:_vsVidId,_vidStepName:_vsStep};
        st.blocks.push(_vsNewBlk);sbSaveBlock(_vsNewBlk);
      }
      dragId=null;save();renderAll();if(document.getElementById('tbGrid'))renderDayTB();
      pushUndo(()=>{_vsPrevBlks.forEach(p=>{const bl=st.blocks.find(x=>x.id===p.id);if(bl){bl.ds=p.ds;bl.sm=p.sm;sbUpdateBlock(bl.id,{day_date:p.ds,start_minutes:p.sm});}});if(_vsNewBlk){st.blocks=st.blocks.filter(b=>b.id!==_vsNewBlk.id);sbDeleteBlock(_vsNewBlk.id);}const m2=_vidStepDayMap();if(_vsPrevMap)m2[_vsK2]=_vsPrevMap;else delete m2[_vsK2];_vidStepDayMapSet(m2);save();renderAll();if(document.getElementById('tbGrid'))renderDayTB();},'Moved step');
      return;
    }
    // Add new block on this day (don't move existing)
    const _vsLabel=(_VID_STEP_LABELS[_vsStep]||_vsStep.replace('step_',''))+': '+(_vsV.topic||_vsV.title);
    const newBlk=_vidStepAddBlock(_vsVidId,_vsStep,ds);
    if(newBlk){newBlk.sm=sm;sbUpdateBlock(newBlk.id,{start_minutes:sm});}
    dragId=null;save();renderAll();if(document.getElementById('tbGrid'))renderDayTB();
    return;
  } else {
    // Multi-select: if dragged task is in selectedTasks with others, add all selected items
    const _isMultiTB=selectedTasks.has(String(dragId))&&selectedTasks.size>1;
    const _allSids=_isMultiTB?[...selectedTasks]:[String(dragId)];
    const _addedBlks=[];const _undoOps=[];
    let _curSm=sm;
    const wkKey=wkKeyFromDs(ds);
    for(const sid of _allSids){
      if(sid.startsWith('wrec-')){
        const rid=sid.replace('wrec-','');
        const r=st.recurring.find(x=>String(x.id)===String(rid));
        if(!r)continue;
        if(st.blocks.some(b=>b.ds===ds&&String(b.recId)===String(rid)))continue;
        const prevDateOv=r._dateOverrides?{...r._dateOverrides}:{};
        if(!r._dateOverrides)r._dateOverrides={};
        r._dateOverrides[wkKey]=ds;
        const _dur=autoDur(r.name,'Recurring');
        const blk={id:crypto.randomUUID(),title:r.name,ds,sm:_curSm,dur:_dur,cat:'Recurring',recId:String(r.id)};
        st.blocks.push(blk);_addedBlks.push(blk);sbSaveBlock(blk);
        sbReq('PATCH','wr_recurring_rules',{date_overrides:r._dateOverrides},recQs(r.id));
        _undoOps.push(()=>{r._dateOverrides=prevDateOv;sbReq('PATCH','wr_recurring_rules',{date_overrides:prevDateOv},recQs(r.id));});
        _curSm+=_dur;
      } else if(sid.startsWith('wrrule-virt-')||sid.startsWith('wrrule-')){
        const rid=sid.replace('wrrule-virt-','').replace('wrrule-','');
        const r=st.wrRules.find(x=>String(x.id)===String(rid));
        if(!r)continue;
        if(st.blocks.some(b=>b.ds===ds&&(String(b.ruleId)===String(rid)||String(b.recId)===String(rid))))continue;
        const prevDateOv=r._dateOverrides?{...r._dateOverrides}:{};
        if(!r._dateOverrides)r._dateOverrides={};
        r._dateOverrides[wkKey]=ds;
        const blk={id:crypto.randomUUID(),title:r.name,ds,sm:_curSm,dur:30,cat:'Recurring',ruleId:String(r.id),recId:String(r.id)};
        st.blocks.push(blk);_addedBlks.push(blk);sbSaveBlock(blk);
        sbReq('PATCH','wr_recurring_rules',{date_overrides:r._dateOverrides},`?id=eq.${rid}`);
        _undoOps.push(()=>{r._dateOverrides=prevDateOv;sbReq('PATCH','wr_recurring_rules',{date_overrides:prevDateOv},`?id=eq.${rid}`);});
        _curSm+=30;
      } else if(sid.startsWith('rec-virt-')){
        const rid=sid.replace('rec-virt-','');
        const r=st.recurring.find(x=>String(x.id)===String(rid));
        if(!r)continue;
        if(st.blocks.some(b=>b.ds===ds&&String(b.recId)===String(rid)))continue;
        const prevDateOv=r._dateOverrides?{...r._dateOverrides}:{};
        if(!r._dateOverrides)r._dateOverrides={};
        r._dateOverrides[wkKey]=ds;
        const _dur=autoDur(r.name,'Recurring');
        const blk={id:crypto.randomUUID(),title:r.name,ds,sm:_curSm,dur:_dur,cat:'Recurring',recId:String(r.id)};
        st.blocks.push(blk);_addedBlks.push(blk);sbSaveBlock(blk);
        sbReq('PATCH','wr_recurring_rules',{date_overrides:r._dateOverrides},recQs(r.id));
        _undoOps.push(()=>{r._dateOverrides=prevDateOv;sbReq('PATCH','wr_recurring_rules',{date_overrides:prevDateOv},recQs(r.id));});
        _curSm+=_dur;
      } else if(sid.startsWith('pup-sess-')){
        const sessId2=sid.replace('pup-sess-','');const sess2=st.pupSessions.find(s=>String(s.id)===String(sessId2));
        if(!sess2)continue;const sk2=(st.pup_skills||[]).find(x=>String(x.id)===String(sess2.skill_id));if(!sk2)continue;
        const blk={id:crypto.randomUUID(),title:sk2.skill,ds,sm:_curSm,dur:30,cat:'pup_session',_pupSessId:String(sess2.id)};
        st.blocks.push(blk);_addedBlks.push(blk);sbSaveBlock(blk);_curSm+=30;
      } else if(sid.startsWith('shop-cal-')){
        const shopId2=sid.replace('shop-cal-','');const s2=st.shopping.find(x=>String(x.id)===String(shopId2));
        if(!s2||st.blocks.some(b=>b.ds===ds&&String(b.shopId)===String(shopId2)))continue;
        const prevDue=s2.due_date;s2.due_date=ds;
        const _dur=autoDur(s2.name,'Shopping');
        const blk={id:crypto.randomUUID(),title:s2.name,ds,sm:_curSm,dur:_dur,cat:'Shopping',shopId:String(s2.id)};
        st.blocks.push(blk);_addedBlks.push(blk);sbSaveBlock(blk);sbReqNullable('PATCH','shopping_list',{due_date:ds},`?id=eq.${s2.id}`);
        _undoOps.push(()=>{s2.due_date=prevDue;sbReqNullable('PATCH','shopping_list',{due_date:prevDue||null},`?id=eq.${s2.id}`);});_curSm+=_dur;
      } else {
        const t=st.tasks.find(x=>String(x.id)===sid);
        if(!t||t._virtual)continue;
        const _tid=String(t.id);
        if(st.blocks.find(b=>b.taskId===_tid&&b.ds===ds))continue;
        const _dur=autoDur(t.name,t.category||'Home');
        const prevDate=t.due_date;
        const blk={id:crypto.randomUUID(),title:t.name,ds,sm:_curSm,dur:_dur,cat:t.category||'Home',taskId:_tid};
        if((t.due_date||'').split('T')[0]!==ds){t.due_date=ds;sbReq('PATCH','tasks',{due_date:ds},`?id=eq.${t.id}`);}
        st.blocks.push(blk);_addedBlks.push(blk);sbSaveBlock(blk);
        _undoOps.push(()=>{t.due_date=prevDate||null;sbReq('PATCH','tasks',{due_date:prevDate||null},`?id=eq.${t.id}`);});
        _curSm+=_dur;
      }
    }
    if(!_addedBlks.length){dragId=null;showToast('Already in time block','#6b7280',2000);return;}
    dragId=null;selectedTasks.clear();save();renderAll();renderPupSkillsHighlight();if(document.getElementById('tbGrid'))renderDayTB();
    const _blkIds=_addedBlks.map(b=>b.id);
    pushUndo(()=>{
      st.blocks=st.blocks.filter(b=>!_blkIds.includes(b.id));
      _blkIds.forEach(id=>sbDeleteBlock(id));
      _undoOps.forEach(fn=>fn());
      save();renderAll();renderPupSkillsHighlight();if(document.getElementById('tbGrid'))renderDayTB();
    },_addedBlks.length>1?`Added ${_addedBlks.length} tasks to time block`:'Added to time block');
    return;
  }
  const blk={id:crypto.randomUUID(),title,ds,sm,dur:30,cat,taskId};
  st.blocks.push(blk);dragId=null;save();renderAll();
  pushUndo(()=>{st.blocks=st.blocks.filter(b=>b.id!==blk.id);save();renderDayTB();},'Added block');
}
function startTBInlineEdit(blockId,col,onCommit){
  const el=(col||document).querySelector(`[data-bid="${blockId}"]`);
  if(!el){const el2=document.querySelector(`[data-bid="${blockId}"]`);if(!el2)return;return startTBInlineEdit(blockId,el2.closest('.tb-col'),onCommit);}
  const b=st.blocks.find(x=>x.id===blockId);
  if(!b)return;
  el.style.minHeight='22px';el.style.zIndex='10';
  // Category cycling — up/down arrows flip through KCATS, block color updates live
  const _cycleCats=['Home','My work','Work','Social'];
  let _catIdx=Math.max(0,_cycleCats.indexOf(b.cat||'Home'));
  function _applyColor(){
    const cs=gc(_cycleCats[_catIdx]);
    el.style.background=cs.bg;el.style.color=cs.t;el.style.borderColor=cs.b;
    if(_catLbl){_catLbl.textContent=_cycleCats[_catIdx];_catLbl.style.color=cs.t;}
  }
  // Small category label shown below the input while editing
  const _catLbl=document.createElement('div');
  _catLbl.style.cssText='font-size:7.5px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;padding:1px 3px 0;opacity:.75;pointer-events:none;transition:color .15s';
  _catLbl.textContent=_cycleCats[_catIdx];
  const tbRow=el.querySelector('.tb-row');
  if(tbRow)tbRow.after(_catLbl);else el.appendChild(_catLbl);
  let btSpan=el.querySelector('.tb-bt');
  const inp=document.createElement('input');
  inp.className='tb-edit';
  inp.value=b.title||'';
  inp.placeholder='Name…';
  inp.style.cssText=`width:100%;font-size:9px;font-weight:600;background:${_dk()?'rgba(255,255,255,.06)':'rgba(255,255,255,.8)'};border:none;border-radius:3px;padding:1px 3px;outline:none;font-family:inherit;color:var(--text);min-width:0;box-sizing:border-box`;
  if(btSpan)btSpan.replaceWith(inp);else{if(tbRow)tbRow.prepend(inp);else el.prepend(inp);}
  _applyColor();
  window._tbEditing=true;
  let committed=false;
  let _tbImp=false;
  function _applyImpStyle(){
    if(_tbImp){const is=_IMP();el.style.background=is.bg;el.style.color=is.t;el.style.borderColor=is.b;if(_catLbl)_catLbl.style.color=is.t;}
    else _applyColor();
  }
  async function commit(){
    if(committed)return;committed=true;window._tbEditing=false;
    _catLbl.remove();
    const val=inp.value.trim();
    const chosenCat=_cycleCats[_catIdx];
    if(!val){st.blocks=st.blocks.filter(x=>x.id!==blockId);save();renderDayTB();return;}
    b.title=val;b.cat=chosenCat;
    if(!b.taskId){
      const newTask={id:'t-'+Date.now(),name:val,category:chosenCat,due_date:b.ds,done:false,important:_tbImp};
      st.tasks.push(newTask);b.taskId=String(newTask.id);
      if(onCommit)onCommit();
      save();renderAll();if(document.getElementById('tbGrid'))renderDayTB();
      const sv=await sbReq('POST','tasks',{name:val,category:chosenCat,due_date:b.ds,done:false,important:_tbImp});
      if(sv&&sv[0]){const ti=st.tasks.findIndex(x=>x.id===newTask.id);if(ti>-1)st.tasks[ti]={...sv[0]};b.taskId=String(sv[0].id);save();renderToday();renderWkSummary();renderWkCal();if(document.getElementById('tbGrid'))renderDayTB();}
      sbSaveBlock(b);
    } else {
      const lt=st.tasks.find(x=>String(x.id)===String(b.taskId));
      const prevTitle=b.title,prevCat=b.cat,prevImp=lt?lt.important:false,prevTCat=lt?lt.category:null;
      if(lt){lt.important=_tbImp;lt.category=chosenCat;}
      b.cat=chosenCat;
      if(onCommit)onCommit();
      save();renderAll();if(document.getElementById('tbGrid'))renderDayTB();
      sbUpdateBlock(b.id,{title:b.title,category:chosenCat});
      if(lt)sbReq('PATCH','tasks',{important:_tbImp,category:chosenCat},`?id=eq.${b.taskId}`);
      pushUndo(()=>{
        b.title=prevTitle;b.cat=prevCat;
        if(lt){lt.important=prevImp;lt.category=prevTCat;}
        save();renderAll();if(document.getElementById('tbGrid'))renderDayTB();
        sbUpdateBlock(b.id,{title:prevTitle,category:prevCat});
        if(lt)sbReq('PATCH','tasks',{important:prevImp,category:prevTCat},`?id=eq.${b.taskId}`);
      },'Edited block');
    }
  }
  inp.addEventListener('keydown',e=>{
    if(e.key==='ArrowDown'){e.preventDefault();_catIdx=(_catIdx+1)%_cycleCats.length;_applyColor();}
    else if(e.key==='ArrowUp'){e.preventDefault();_catIdx=(_catIdx-1+_cycleCats.length)%_cycleCats.length;_applyColor();}
    else if((e.metaKey||e.ctrlKey)&&e.key==='i'){e.preventDefault();_tbImp=!_tbImp;_applyImpStyle();}
    else if(e.key==='Enter'){e.preventDefault();commit();}
    else if(e.key==='Escape'){committed=true;window._tbEditing=false;_catLbl.remove();st.blocks=st.blocks.filter(x=>x.id!==blockId);save();renderDayTB();}
  });
  inp.addEventListener('blur',commit);
  requestAnimationFrame(()=>{inp.focus();const _l=inp.value.length;inp.setSelectionRange(_l,_l);});
}

function updateNowLine(){
  const l=document.getElementById('tbNowLine');if(!l)return;
  const n=new Date(),m=(n.getHours()-HOURS[0])*60+n.getMinutes();
  if(m<0){l.style.display='none';return;}
  l.style.display='block';l.style.top=m*PX+'px';
  l.innerHTML='<div class="nowdot"></div>';
}
if(!window._nowLineInterval)window._nowLineInterval=setInterval(updateNowLine,60000);
function onRM(e){if(!resizing)return;const b=st.blocks.find(x=>x.id===resizing.id);if(!b)return;const delta=Math.round((e.clientY-resizing.sy)/PX/15)*15;b.dur=Math.max(15,resizing.sd+delta);if(resizing.others)resizing.others.forEach(o=>{const ob=st.blocks.find(x=>String(x.id)===o.id);if(ob)ob.dur=Math.max(15,o.sd+delta);});renderDayTB();}
function onRU(){if(!resizing)return;const bid=resizing.id;const prevDur=resizing.sd;const others=(resizing.others||[]).slice();resizing=null;document.removeEventListener('mousemove',onRM);document.removeEventListener('mouseup',onRU);const b=st.blocks.find(x=>x.id===bid);if(!b)return;const newDur=b.dur;const otherNewDurs=others.map(o=>{const ob=st.blocks.find(x=>String(x.id)===o.id);return{id:o.id,prev:o.sd,cur:ob?ob.dur:o.sd};});pushUndo(()=>{b.dur=prevDur;sbUpdateBlock(bid,{duration_minutes:prevDur});otherNewDurs.forEach(o=>{const ob=st.blocks.find(x=>String(x.id)===o.id);if(ob){ob.dur=o.prev;sbUpdateBlock(o.id,{duration_minutes:o.prev});}});save();renderAll();if(document.getElementById('tbGrid'))renderDayTB();},'Resized block'+(others.length?'s':''));save();renderAll();if(document.getElementById('tbGrid'))renderDayTB();sbUpdateBlock(bid,{duration_minutes:newDur});otherNewDurs.forEach(o=>sbUpdateBlock(o.id,{duration_minutes:o.cur}));}
// ── 'A' key: add selected today-list items to TB at current time ──────────────
function _addSelectedToTB(sids){
  const ds=d2s(getDayDate(dayOff));
  const now=new Date();const nowSm=now.getHours()*60+now.getMinutes();
  let sm=Math.round(nowSm/15)*15;
  const autoDur=(name,category)=>{const c=(category||'').toLowerCase();const n=(name||'').toLowerCase();if(c==='social'||/social/.test(n))return 180;if(c==='work'||c==='my work'||c==='recurring'||/\bheb\b/.test(n)||/pilates/.test(n))return 60;return 30;};
  const wkKey2=getWkKey(wkOff);
  let added=0;const undos=[];const newBlks=[];
  for(const sid of sids){
    // Regular task
    const t=st.tasks.find(x=>String(x.id)===sid);
    if(t&&!t._virtual){
      if(st.blocks.some(b=>String(b.taskId)===sid&&b.ds===ds))continue;
      const dur=autoDur(t.name,t.category);
      const blk={id:crypto.randomUUID(),title:t.name,ds,sm,dur,cat:t.category||'Home',taskId:sid};
      st.blocks.push(blk);newBlks.push(blk);sbSaveBlock(blk);
      undos.push(()=>{st.blocks=st.blocks.filter(b=>b.id!==blk.id);sbDeleteBlock(blk.id);});
      sm+=dur;added++;continue;
    }
    // Vidstep (Build/VO/Cut only)
    if(sid.startsWith('vidstep-')){
      const m2=sid.match(/^vidstep-(.+)-(step_\w+)-\d{4}-\d{2}-\d{2}$/)||sid.match(/^vidstep-(.+)-(step_\w+)$/);
      if(m2){
        const vidId=m2[1],step=m2[2];
        if(step==='step_thumbnail'||step==='step_description')continue;
        if(st.blocks.some(b=>String(b._vidStepVid)===String(vidId)&&b._vidStepName===step&&b.ds===ds))continue;
        _vidStepAddBlock(vidId,step,ds);
        added++;
      }
      continue;
    }
    // WR rules
    if(sid.startsWith('wrrule-virt-')||sid.startsWith('wrrule-')){
      const rid=sid.replace('wrrule-virt-','').replace('wrrule-','');
      const r=st.wrRules.find(x=>String(x.id)===String(rid));
      if(r&&!st.blocks.some(b=>b.ds===ds&&(String(b.ruleId)===String(rid)||String(b.recId)===String(rid)))){
        const prevOv=r._dateOverrides?{...r._dateOverrides}:{};if(!r._dateOverrides)r._dateOverrides={};r._dateOverrides[wkKey2]=ds;
        const blk={id:crypto.randomUUID(),title:r.name,ds,sm,dur:30,cat:'Recurring',ruleId:String(r.id),recId:String(r.id)};
        st.blocks.push(blk);newBlks.push(blk);sbSaveBlock(blk);sbReq('PATCH','wr_recurring_rules',{date_overrides:r._dateOverrides},`?id=eq.${rid}`);
        undos.push(()=>{r._dateOverrides=prevOv;sbReq('PATCH','wr_recurring_rules',{date_overrides:prevOv},`?id=eq.${rid}`);});
        sm+=30;added++;
      }
      continue;
    }
    // WR recurring (wrec)
    if(sid.startsWith('wrec-')){
      const rid=sid.replace('wrec-','');
      const r=st.recurring.find(x=>String(x.id)===String(rid));
      if(r&&!st.blocks.some(b=>b.ds===ds&&String(b.recId)===String(rid))){
        const dur=r.default_tb_duration||autoDur(r.name,'Recurring');
        const prevOv=r._dateOverrides?{...r._dateOverrides}:{};if(!r._dateOverrides)r._dateOverrides={};r._dateOverrides[wkKey2]=ds;
        const blk={id:crypto.randomUUID(),title:r.name,ds,sm,dur,cat:'Recurring',recId:String(r.id)};
        st.blocks.push(blk);newBlks.push(blk);sbSaveBlock(blk);sbReq('PATCH','wr_recurring_rules',{date_overrides:r._dateOverrides},recQs(r.id));
        undos.push(()=>{r._dateOverrides=prevOv;sbReq('PATCH','wr_recurring_rules',{date_overrides:prevOv},recQs(r.id));});
        sm+=dur;added++;
      }
      continue;
    }
    // Non-WR recurring
    if(sid.startsWith('rec-virt-')){
      const recId=sid.replace('rec-virt-','');
      if(st.blocks.some(b=>String(b.recId)===recId&&b.ds===ds))continue;
      const r=st.recurring.find(x=>String(x.id)===recId);if(!r)continue;
      const dur=r.default_tb_duration||autoDur(r.name,'Recurring');
      const prevOv=r._dateOverrides?{...r._dateOverrides}:{};if(!r._dateOverrides)r._dateOverrides={};r._dateOverrides[wkKey2]=ds;
      const blk={id:crypto.randomUUID(),title:r.name,ds,sm,dur,cat:'Recurring',recId};
      st.blocks.push(blk);newBlks.push(blk);sbSaveBlock(blk);sbReq('PATCH','wr_recurring_rules',{date_overrides:r._dateOverrides},recQs(r.id));
      undos.push(()=>{r._dateOverrides=prevOv;sbReq('PATCH','wr_recurring_rules',{date_overrides:prevOv},recQs(r.id));});
      sm+=dur;added++;continue;
    }
    // Shopping
    if(sid.startsWith('shop-cal-')){
      const shopId=sid.replace('shop-cal-','');
      const s=st.shopping.find(x=>String(x.id)===String(shopId));
      if(s&&!st.blocks.some(b=>b.ds===ds&&String(b.shopId)===String(shopId))){
        const dur=autoDur(s.name,'Shopping');
        const prevDue=s.due_date;s.due_date=ds;
        const blk={id:crypto.randomUUID(),title:s.name,ds,sm,dur,cat:'Shopping',shopId:String(s.id)};
        st.blocks.push(blk);newBlks.push(blk);sbSaveBlock(blk);sbReqNullable('PATCH','shopping_list',{due_date:ds},`?id=eq.${s.id}`);
        undos.push(()=>{s.due_date=prevDue;sbReqNullable('PATCH','shopping_list',{due_date:prevDue||null},`?id=eq.${s.id}`);});
        sm+=dur;added++;
      }
      continue;
    }
    // Pup sessions
    if(sid.startsWith('pup-sess-')){
      const sessId=sid.replace('pup-sess-','');
      const sess=st.pupSessions.find(s=>String(s.id)===String(sessId));
      if(sess){
        const sk=(st.pup_skills||[]).find(x=>String(x.id)===String(sess.skill_id));
        if(sk&&!st.blocks.some(b=>b.ds===ds&&b.cat==='pup_session'&&String(b._pupSessId)===String(sessId))){
          const blk={id:crypto.randomUUID(),title:sk.skill,ds,sm,dur:30,cat:'pup_session',_pupSessId:String(sessId)};
          st.blocks.push(blk);newBlks.push(blk);sbSaveBlock(blk);
          undos.push(()=>{st.blocks=st.blocks.filter(b=>b.id!==blk.id);sbDeleteBlock(blk.id);});
          sm+=30;added++;
        }
      }
      continue;
    }
  }
  if(added){
    save();renderAll();if(document.getElementById('tbGrid'))renderDayTB();
    if(undos.length)pushUndo(()=>{undos.forEach(fn=>fn());newBlks.forEach(b=>sbDeleteBlock(b.id));st.blocks=st.blocks.filter(b=>!newBlks.some(nb=>nb.id===b.id));save();renderAll();if(document.getElementById('tbGrid'))renderDayTB();},'Added to time block');
    showToast('Added to time block','#6d5fe6',1200);
  }
}
// ── Tab cycling through TB blocks + auto blocks + today's unassigned tasks ────
function _tbTabCycle(reverse){
  const ds=d2s(getDayDate(dayOff));
  // 1. All TB items: manual blocks + auto blocks, sorted by start time
  //    For overlapping blocks (same sm), sort right-to-left (higher _col first)
  const blocks=getVisibleBlocks(ds).slice();
  const autoBlocks=getAutoTBForDate(ds);
  const recAutoBlocks=getRecAutoTBForDate(ds);
  // Ensure layout is computed so _col is set
  computeTBLayout(ds,[...autoBlocks,...recAutoBlocks]);
  // Build unified list with type tags
  const tbItems=[];
  blocks.forEach(b=>tbItems.push({type:'block',sm:b.sm,col:b._col||0,id:_getTBBlockSelId(b),bid:b.id}));
  autoBlocks.forEach(a=>tbItems.push({type:'auto',sm:a.sm,col:a._col||0,id:'atb::'+a._atbId}));
  recAutoBlocks.forEach(a=>tbItems.push({type:'recauto',sm:a.sm,col:a._col||0,id:a._recId?'rec-virt-'+a._recId:'atb::'+a._atbId}));
  // Sort by start time, then left-to-right (lower col first) for overlaps
  tbItems.sort((a,b)=>a.sm-b.sm||(a.col-b.col));
  const tbIds=tbItems.map(x=>x.id);
  // 2. Today's tasks NOT on the time block
  const todayList=document.getElementById('todList');
  const unIds=[];
  if(todayList){
    todayList.querySelectorAll('.ti[id],.chip[data-tid]').forEach(el=>{
      // Only include items with the tb-arrow (not on TB)
      if(!el.querySelector('.tb-arrow'))return;
      const sid=el.id?el.id.replace('ti-',''):(el.dataset.tid||'');
      if(sid)unIds.push(sid);
    });
  }
  const allIds=[...tbIds,...unIds];
  if(!allIds.length)return;
  // Find current position
  let cur=-1;
  if(lastSelectedId&&selectedTasks.size===1&&selectedTasks.has(lastSelectedId)){
    cur=allIds.indexOf(lastSelectedId);
  }
  // Move
  let next;
  if(cur===-1)next=reverse?allIds.length-1:0;
  else if(reverse)next=(cur-1+allIds.length)%allIds.length;
  else next=(cur+1)%allIds.length;
  const sid=allIds[next];
  selectedTasks.clear();selectedTasks.add(sid);lastSelectedId=sid;
  applySelHighlight();
  // Scroll into view
  const isTB=next<tbIds.length;
  if(isTB){
    const item=tbItems[next];
    let el;
    if(item.type==='block')el=document.querySelector(`.tb-block[data-bid="${item.bid}"]`);
    else if(item.type==='auto')el=document.querySelector(`.atb-block[data-atb-id="${item.id.replace('atb::','')}"]`);
    else el=document.querySelector(`.ratb-block[data-rec-id="${item.id.replace('rec-virt-','')}"]`);
    if(el)el.scrollIntoView({block:'nearest',behavior:'smooth'});
  } else {
    const el=document.getElementById('ti-'+sid)||todayList?.querySelector(`[data-tid="${sid}"]`);
    if(el)el.scrollIntoView({block:'nearest',behavior:'smooth'});
  }
}
function delBlock(id,e){
  e&&e.stopPropagation();
  const b=st.blocks.find(x=>x.id===id);if(!b)return;
  const copy={...b};
  let removedSess=null;
  if(b.cat==='pup_session'&&b._pupSessId){
    removedSess=st.pupSessions.find(s=>String(s.id)===String(b._pupSessId));
    if(removedSess){st.pupSessions=st.pupSessions.filter(s=>String(s.id)!==String(b._pupSessId));sbReqSilent('DELETE','pup_skill_sessions',null,`?id=eq.${b._pupSessId}`);}
  }
  pushUndo(()=>{
    st.blocks.push(copy);
    if(removedSess){st.pupSessions.push(removedSess);sbReqSilent('POST','pup_skill_sessions',{skill_id:removedSess.skill_id,day_date:removedSess.day_date,done:removedSess.done},'');}
    save();renderAll();renderPupSkillsHighlight();renderToday();renderWkCal();if(document.getElementById('tbGrid'))renderDayTB();sbSaveBlock(copy);
  },'Removed from time block');
  st.blocks=st.blocks.filter(x=>x.id!==id);
  save();renderAll();renderPupSkillsHighlight();renderToday();renderWkCal();if(document.getElementById('tbGrid'))renderDayTB();sbDeleteBlock(id);
}
// Shared horizontal swipe helper: one fire per swipe, rapid successive swipes allowed
function _hSwipe(state,e,cb){
  if(Math.abs(e.deltaX)<5&&!e.shiftKey)return false;
  e.preventDefault();
  const dx=e.shiftKey?e.deltaY:e.deltaX;
  // While locked, keep resetting d to 0 and extend lock until events stop
  if(state.lock){
    state.d=0;
    if(state.t)clearTimeout(state.t);
    state.t=setTimeout(()=>{state.lock=false;state.d=0;state.t=null;},100);
    return true;
  }
  state.d+=dx;
  if(state.t)clearTimeout(state.t);
  if(Math.abs(state.d)>30){cb(state.d>0?1:-1);state.d=0;state.lock=true;
    state.t=setTimeout(()=>{state.lock=false;state.d=0;state.t=null;},100);}
  else{state.t=setTimeout(()=>{state.d=0;state.t=null;},200);}
  return true;
}
const _wrRecSw={d:0,t:null,lock:false};
function onWrRecWheel(e){_hSwipe(_wrRecSw,e,dir=>shiftWrRec(dir));}
const _todSw={d:0,t:null,lock:false};
function onTodWheel(e){_hSwipe(_todSw,e,dir=>shiftDay(dir));}
const _tbSw={d:0,t:null,lock:false};
function onTBWheel(e){
  if(_hSwipe(_tbSw,e,dir=>shiftDay(dir)))return;
  const sc=document.getElementById('tbScroll');const atTop=sc.scrollTop<=0,atBot=sc.scrollTop+sc.clientHeight>=sc.scrollHeight-2;
  if(e.deltaY<0&&atTop){e.preventDefault();tbWD+=e.deltaY;if(tbWT)clearTimeout(tbWT);tbWT=setTimeout(()=>{if(tbWD<-40)shiftDay(-1);tbWD=0;tbWT=null;},100);}
  else if(e.deltaY>0&&atBot){e.preventDefault();tbWD+=e.deltaY;if(tbWT)clearTimeout(tbWT);tbWT=setTimeout(()=>{if(tbWD>40)shiftDay(1);tbWD=0;tbWT=null;},100);}
}
function shiftDay(n){const fl=document.getElementById('dayFlash');fl.textContent=n>0?'→':'←';fl.classList.add('show');setTimeout(()=>fl.classList.remove('show'),300);dayOff+=n;const _newDs=d2s(getDayDate(dayOff));const _newWkKey=dsToWkKey(_newDs);const _curWkKey=getWkKey(wkOff);if(_newWkKey!==_curWkKey){const _newWkOff=Math.round((new Date(_newWkKey+'T00:00:00')-new Date(getWkKey(0)+'T00:00:00'))/(7*86400000));wkOff=_newWkOff;wrRecOff=_newWkOff;renderWkSummary();if(typeof renderRecOv==='function')renderRecOv();const _vp=document.getElementById('vidOvPanel');if(_vp&&_vp.style.display==='block'&&typeof _renderVidOvMenu==='function')_renderVidOvMenu();}renderWkCal();renderDayTB();renderToday();if(typeof applySelHighlight==='function')applySelHighlight();}
function goToday(){dayOff=0;if(wkOff!==0||wrRecOff!==0){wkOff=0;wrRecOff=0;renderWkSummary();if(typeof renderRecOv==='function')renderRecOv();const _vp=document.getElementById('vidOvPanel');if(_vp&&_vp.style.display==='block'&&typeof _renderVidOvMenu==='function')_renderVidOvMenu();}renderWkCal();renderDayTB();renderToday();if(typeof applySelHighlight==='function')applySelHighlight();}
// Weekly calendar, Weekly Reset card, and the videos pop-up focus week share ONE week offset, so
// navigating any of them moves the others in lockstep and the focus highlight follows the shown week.
function _goToWeek(off){
  wkOff=off;wrRecOff=off;
  renderWkSummary();renderWkCal();renderUnassigned();renderPupSkillsHighlight();
  if(typeof renderMealRow==='function')renderMealRow();
  if(typeof renderRecOv==='function')renderRecOv();
  const _vp=document.getElementById('vidOvPanel');if(_vp&&_vp.style.display==='block'&&typeof _renderVidOvMenu==='function')_renderVidOvMenu();
  // Keep the multi-select highlight across week changes — selection IDs (e.g. wrrule-virt-<ruleId>) are
  // week-independent, so a selected weekly-reset task stays highlighted in every week it appears.
  // Call synchronously (NOT via rAF): the week renders above are synchronous, and rAF is frame-throttled
  // (won't fire in a backgrounded tab / can race a re-render), which left the highlight unapplied.
  if(typeof applySelHighlight==='function')applySelHighlight();
}
function shiftWk(n){_goToWeek(wkOff+n);}
function goThisWk(){_goToWeek(0);}

// ── Notes expand on hover ────────────────────────────────────────────────────
(function(){
  function expandNotes(notesEl){
    const block=notesEl.closest('.tb-block');if(!block)return;
    if(notesEl.offsetTop+notesEl.offsetHeight<=block.clientHeight+2)return;
    if(block._expandOrig!==undefined)return;
    block._expandOrig=block.style.height;
    block.style.height=block.scrollHeight+'px';
    block.classList.add('tb-expanded');
  }
  function collapseNotes(block){
    if(!block||block._expandOrig===undefined)return;
    block.style.height=block._expandOrig;
    block.classList.remove('tb-expanded');
    delete block._expandOrig;
  }
  document.addEventListener('mouseover',e=>{const n=e.target.closest('.tb-notes');if(n)expandNotes(n);});
  document.addEventListener('mouseleave',e=>{const b=e.target.closest&&e.target.closest('.tb-block');if(b)collapseNotes(b);},true);
  document.addEventListener('mouseover',e=>{
    const b=e.target.closest('.tb-block');
    document.querySelectorAll('.tb-block.tb-expanded').forEach(bl=>{if(bl!==b)collapseNotes(bl);});
  });
})();
function openBModal(){document.getElementById('bModal').classList.add('open');}
function saveBlock(){
  const title=document.getElementById('bTitle').value.trim();if(!title)return;
  const[hh,mm]=document.getElementById('bStart').value.split(':').map(Number);
  const blk={id:crypto.randomUUID(),title,ds:d2s(getDayDate(dayOff)),sm:hh*60+(mm||0),dur:parseInt(document.getElementById('bDur').value),cat:document.getElementById('bCat').value};
  st.blocks.push(blk);document.getElementById('bTitle').value='';closeMod('bModal');save();renderDayTB();
  sbSaveBlock(blk);
  pushUndo(()=>{st.blocks=st.blocks.filter(b=>b.id!==blk.id);save();renderDayTB();sbDeleteBlock(blk.id);},'Added block');
}


// Double-click empty space in Weekly Reset / Shopping = add new (same as the + button)
document.addEventListener('dblclick',e=>{
  const card=e.target.closest&&e.target.closest('.row1-right-top > .card');if(!card)return;
  if(e.target.closest('.ti,button,a,input,textarea,[contenteditable],.ch,.ch-prog,.wr-float-pill,.delbtn'))return;
  if(card.querySelector('#recList')){e.preventDefault();openWrRuleAddModal();}
  else if(card.querySelector('#shopOv')){e.preventDefault();openQA('shop',card.querySelector('.ch .btn-plus:last-of-type')||card);}
});
