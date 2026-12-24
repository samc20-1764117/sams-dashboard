// If old cached HTML is loaded (no inline _BUILD), redirect to cache-busted URL
if(!window._BUILD&&!sessionStorage._bust){sessionStorage._bust='1';location.href='/?_='+Date.now();}
let _pgNavLock=false;
// ── Categories ─────────────────────────────────────────────────────────────────
const CATS={
  'home':     {bg:'#eff6ff',t:'#1e40af',d:'#3b82f6',dot:'#bfdbfe',b:'rgba(59,130,246,.2)'},
  'my work':  {bg:'#f3fde8',t:'#365314',d:'#65a30d',dot:'#bbf7d0',b:'rgba(101,163,13,.2)'},
  'work':     {bg:'#fdf2f8',t:'#9d174d',d:'#ec4899',dot:'#fbcfe8',b:'rgba(236,72,153,.2)'},
  'social':   {bg:'#faf5ff',t:'#6b21a8',d:'#9333ea',dot:'#e9d5ff',b:'rgba(147,51,234,.2)'},
  'long term':{bg:'#f8fafc',t:'#475569',d:'#94a3b8',dot:'#e2e8f0',b:'rgba(148,163,184,.25)'},
  'recurring':{bg:'#ddf4f0',t:'#0f6b7a',d:'#2a9db5',dot:'#99f6e4',b:'rgba(42,157,181,.25)'},
  'weekly_reset':{bg:'#eff6ff',t:'#1e40af',d:'#3b82f6',dot:'#bfdbfe',b:'rgba(59,130,246,.2)'},
  'buy':      {bg:'#fef9c3',t:'#713f12',d:'#eab308',dot:'#fef08a',b:'rgba(234,179,8,.25)'},
  'travel':   {bg:'#e0f2fe',t:'#0369a1',d:'#38bdf8',dot:'#bae6fd',b:'rgba(56,189,248,.25)'},
  'birthday': {bg:'#ffedd5',t:'#c2410c',d:'#f97316',dot:'#fed7aa',b:'rgba(249,115,22,.3)'},
  'holiday':  {bg:'#ffedd5',t:'#c2410c',d:'#f97316',dot:'#fed7aa',b:'rgba(249,115,22,.3)'},
  'shopping': {bg:'#fff7ed',t:'#9a3412',d:'#ea580c',dot:'#fed7aa',b:'rgba(234,88,12,.25)'},
  'videos':   {bg:'rgba(34,197,94,.1)',t:'#15803d',d:'#22c55e',dot:'#bbf7d0',b:'rgba(34,197,94,.2)'},
  'weekly goals':{bg:'#ffffff',t:'rgba(80,80,95,.85)',d:'rgba(200,200,215,.8)',dot:'#e8e8f0',b:'rgba(200,200,215,.4)'},
};
const IMP={bg:'#fef9c3',t:'#854d0e',d:'#eab308',dot:'#fef08a',b:'rgba(234,179,8,.35)'};
const OV={bg:'#fff0f0',t:'#b91c1c',d:'#ef4444',dot:'#fecaca',b:'rgba(239,68,68,.28)'};
const KCATS=['Home','My work','Work','Social+Travel','Long term','Weekly Goals'];
let HOURS=[...Array(20)].map((_,i)=>i+4);
const DNAMES=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
let PX=40/60; const KEY='samdash_v7';
function _syncPX(){const sc=document.getElementById('tbScroll');if(sc){const visH=sc.clientHeight;if(visH<=0)return;const hourH=visH/14;document.documentElement.style.setProperty('--hour-h',hourH+'px');PX=hourH/60;}}

const CATS_DARK={
  'home':{bg:'rgba(59,130,246,.14)',t:'#93c5fd',d:'#3b82f6',dot:'#93c5fd',b:'rgba(59,130,246,.18)'},
  'my work':{bg:'rgba(163,196,26,.12)',t:'#bef264',d:'#65a30d',dot:'#bef264',b:'rgba(163,196,26,.18)'},
  'work':{bg:'rgba(236,72,153,.12)',t:'#f9a8d4',d:'#ec4899',dot:'#f9a8d4',b:'rgba(236,72,153,.18)'},
  'social':{bg:'rgba(147,51,234,.14)',t:'#d8b4fe',d:'#9333ea',dot:'#d8b4fe',b:'rgba(147,51,234,.18)'},
  'long term':{bg:'rgba(148,163,184,.10)',t:'#94a3b8',d:'#94a3b8',dot:'#94a3b8',b:'rgba(148,163,184,.18)'},
  'recurring':{bg:'rgba(20,184,166,.12)',t:'#5eead4',d:'#2a9db5',dot:'#5eead4',b:'rgba(20,184,166,.18)'},
  'weekly_reset':{bg:'rgba(59,130,246,.14)',t:'#93c5fd',d:'#3b82f6',dot:'#93c5fd',b:'rgba(59,130,246,.18)'},
  'buy':{bg:'rgba(234,179,8,.12)',t:'#fde68a',d:'#eab308',dot:'#fde68a',b:'rgba(234,179,8,.18)'},
  'travel':{bg:'rgba(56,189,248,.12)',t:'#7dd3fc',d:'#38bdf8',dot:'#7dd3fc',b:'rgba(56,189,248,.18)'},
  'birthday':{bg:'rgba(249,115,22,.12)',t:'#fdba74',d:'#f97316',dot:'#fdba74',b:'rgba(249,115,22,.18)'},
  'holiday':{bg:'rgba(249,115,22,.12)',t:'#fdba74',d:'#f97316',dot:'#fdba74',b:'rgba(249,115,22,.18)'},
  'shopping':{bg:'rgba(249,115,22,.12)',t:'#fdba74',d:'#ea580c',dot:'#fdba74',b:'rgba(249,115,22,.18)'},
  'videos':{bg:'rgba(34,197,94,.12)',t:'#86efac',d:'#22c55e',dot:'#86efac',b:'rgba(34,197,94,.18)'},
  'weekly goals':{bg:'rgba(255,255,255,.04)',t:'#e8e8ea',d:'rgba(200,200,215,.6)',dot:'#e8e8ea',b:'rgba(255,255,255,.06)'},
};
const IMP_DARK={bg:'rgba(234,179,8,.12)',t:'#fde68a',d:'#eab308',dot:'#fde68a',b:'rgba(234,179,8,.25)'};
const OV_DARK={bg:'rgba(239,68,68,.12)',t:'#fca5a5',d:'#ef4444',dot:'#fca5a5',b:'rgba(239,68,68,.20)'};
function _isDk(){return document.body.classList.contains('dark');}
function gc(c){const m=_isDk()?CATS_DARK:CATS;return m[(c||'').toLowerCase()]||(_isDk()?{bg:'rgba(148,163,184,.08)',t:'#94a3b8',d:'#94a3b8',b:'rgba(148,163,184,.15)'}:{bg:'#f1f5f9',t:'#334155',d:'#94a3b8',b:'rgba(148,163,184,.2)'});}
function slug(c){return(c||'other').toLowerCase().replace(/\s+/g,'-');}

// ── State ──────────────────────────────────────────────────────────────────────
let cfg={url:'https://gtirvyrqfuuuxkkqaeap.supabase.co',key:'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imd0aXJ2eXJxZnV1dXhra3FhZWFwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzMwODY3NjAsImV4cCI6MjA4ODY2Mjc2MH0.6rtA0WeUUAcuV_sNVrxAbaaviPxPwNakh_bk7uylAOo',showAutoTB:true};
let st={tasks:[],recurring:[],shopping:[],blocks:[],travel:[],birthdays:[],ideas:[],principles:[],pup_skills:[],pupSessions:[],pupWeeklyFocus:[],recipes:[],videos:[],autoTimeblocks:[],autoTBOverrides:[],wrRules:[],wrOverrides:[],groceryStaples:[],groceryList:[],mealPlan:[],packTemplates:[],packItems:[],finance:[],finSubs:[],finPoints:[],easyMeals:[],cinemaItems:[],flights:[],habits:[],habitLogs:[],_grocStapleSkips:{},_holidayDates:{}};
let dayOff=0,wkOff=0,moOff=0,wrRecOff=0,sbOpen=true,activePg='overview';
let _wkGoalsCollapsed=localStorage.getItem('_wkGoalsCollapsed')==='1';
let _todTbCollapsed=localStorage.getItem('_todTbCollapsed')==='1';
let dragId=null,resizing=null,tMode='add',tId=null,tPreDate=null;
// Set by a delegated dragstart listener on #todList (see renderToday) to the dragged row's own
// .id (e.g. 'wrrule-virt-45') whenever the drag source is a row already inside the Today list —
// distinguishes an internal same-day reorder drop from a cross-day/other drop in dropOnTodayList.
let _todDragRowId=null;
// Same idea for the weekly cal day columns (see renderWkCal) — chips there use dataset.tid, not
// an id="ti-..." attribute, so this tracks the dragged chip's tid + the column (ds) it started in.
let _wkcDragTid=null,_wkcDragSrcDs=null;
let qaCtx='today',qaDsTarget=null,qaKCat='';
let tbWD=0,tbWT=null,wkcWD=0,wkcWT=null;
let selAtbId=null,selAtbDs=null;
// Undo stack
let undoStack=[];let undoTimer=null;
let shopSortMode='store'; // 'store' or 'alpha'

// ── Storage ────────────────────────────────────────────────────────────────────
function load(){try{const s=JSON.parse(localStorage.getItem(KEY)||'{}');if(s.cfg)cfg={...cfg,...s.cfg};if(s.blocks)st.blocks=s.blocks.map(b=>{const{_col,_ncols,...rest}=b;return rest;});if(s.sb!==undefined)sbOpen=s.sb;if(s.overrides)localOverrides=_ovProxy(s.overrides);if(s.overrideTs)_ovTs=s.overrideTs;if(s.delRec)deletedRecIds=new Set(s.delRec);if(s.delPupSess)deletedPupSessIds=new Set(s.delPupSess);if(s.tasks)st.tasks=s.tasks;if(s.recurring)st.recurring=s.recurring.map(r=>({...r,_doneByWk:r._doneByWk||{}}));if(s.shopping)st.shopping=s.shopping;if(s.travel)st.travel=s.travel;if(s.birthdays)st.birthdays=s.birthdays;if(s.ideas)st.ideas=s.ideas;if(s.pup_skills)st.pup_skills=s.pup_skills;if(s.pupSessions)st.pupSessions=s.pupSessions;if(s.pupWeeklyFocus)st.pupWeeklyFocus=s.pupWeeklyFocus;if(s.recipes)st.recipes=s.recipes;if(s.videos)st.videos=s.videos;if(s.autoTimeblocks)st.autoTimeblocks=s.autoTimeblocks;if(s.autoTBOverrides)st.autoTBOverrides=s.autoTBOverrides;if(s.wrRules)st.wrRules=s.wrRules;if(s.wrOverrides)st.wrOverrides=s.wrOverrides;if(s._ytDismissed)st._ytDismissed=s._ytDismissed;if(s.groceryStaples)st.groceryStaples=s.groceryStaples;if(s.groceryList)st.groceryList=s.groceryList;if(s.mealPlan)st.mealPlan=s.mealPlan;if(s.packTemplates)st.packTemplates=s.packTemplates;if(s.packItems)st.packItems=s.packItems;if(s.finance)st.finance=s.finance;if(s.finSubs)st.finSubs=s.finSubs;if(s.finPoints)st.finPoints=s.finPoints;if(s.easyMeals)st.easyMeals=s.easyMeals;if(s.cinemaItems)st.cinemaItems=s.cinemaItems;if(s.habits)st.habits=s.habits;if(s.habitLogs)st.habitLogs=s.habitLogs;if(s.flights)st.flights=s.flights;}catch(e){}}
let _lastSaveTs=0;
function save(){_lastSaveTs=Date.now();try{localStorage.setItem(KEY,JSON.stringify({cfg,blocks:st.blocks,sb:sbOpen,overrides:localOverrides,overrideTs:_ovTs,delRec:[...deletedRecIds],delPupSess:[...deletedPupSessIds],tasks:st.tasks,recurring:st.recurring,shopping:st.shopping,travel:st.travel,birthdays:st.birthdays,ideas:st.ideas,pup_skills:st.pup_skills,pupSessions:st.pupSessions,pupWeeklyFocus:st.pupWeeklyFocus,recipes:st.recipes,videos:st.videos,autoTimeblocks:st.autoTimeblocks,autoTBOverrides:st.autoTBOverrides,wrRules:st.wrRules,wrOverrides:st.wrOverrides,_ytDismissed:st._ytDismissed,groceryStaples:st.groceryStaples,groceryList:st.groceryList,mealPlan:st.mealPlan,packTemplates:st.packTemplates,packItems:st.packItems,finance:st.finance,finSubs:st.finSubs,finPoints:st.finPoints,easyMeals:st.easyMeals,cinemaItems:st.cinemaItems,flights:st.flights,habits:st.habits,habitLogs:st.habitLogs}));}catch(e){}}

// ── Auth ───────────────────────────────────────────────────────────────────────
let _sbClient=null;
let _authToken=null;
let _userId=null;
function _getAuthToken(){return _authToken||cfg.key;}
// On a 401/403 (expired token after idle, or write sent before session restored →
// anon-role RLS 42501), reload the session once and signal retry.
async function _sbRefreshAuth(){
  if(!_sbClient)return false;
  // getSession() restores the persisted session (and auto-refreshes if expired) —
  // covers the "wrote before session finished loading" race where _authToken is null
  try{const{data:{session}}=await _sbClient.auth.getSession();if(session&&session.access_token!==_authToken){_authToken=session.access_token;_userId=session.user?.id||_userId;return true;}}catch(e){}
  try{const{data}=await _sbClient.auth.refreshSession();if(data?.session){_authToken=data.session.access_token;_userId=data.session.user?.id||_userId;return true;}}catch(e){}
  return false;
}
function _initSbClient(){
  if(_sbClient||!cfg.url||!cfg.key)return;
  _sbClient=supabase.createClient(cfg.url,cfg.key,{auth:{persistSession:true,autoRefreshToken:true}});
  _sbClient.auth.onAuthStateChange((event,session)=>{
    if(session){_authToken=session.access_token;_userId=session.user?.id||null;}
    // Never show login overlay from auth state changes — network blips cause false SIGNED_OUT events.
    // Login is gated by checkAuth() on page load only. If truly signed out, next refresh will catch it.
  });
}
function showLoginOverlay(){
  const el=document.getElementById('loginOverlay');
  if(el){el.style.display='flex';setTimeout(()=>document.getElementById('loginEmail')&&document.getElementById('loginEmail').focus(),100);}
}
function hideLoginOverlay(){const el=document.getElementById('loginOverlay');if(el)el.style.display='none';}
async function doLogin(){
  const email=(document.getElementById('loginEmail')||{}).value||'';
  const pass=(document.getElementById('loginPass')||{}).value||'';
  const errEl=document.getElementById('loginErr');
  if(errEl)errEl.style.display='none';
  if(!_sbClient)_initSbClient();
  const{data,error}=await _sbClient.auth.signInWithPassword({email,password:pass});
  if(error){if(errEl){errEl.textContent=error.message;errEl.style.display='block';}return;}
  _authToken=data.session.access_token;
  _userId=data.session.user?.id||null;
  hideLoginOverlay();
  await syncAll();
}
async function checkAuth(){
  _initSbClient();
  if(!_sbClient){showLoginOverlay();return false;}
  // getSession() alone can come back empty on a cold PWA launch (e.g. the in-memory
  // lock hasn't finished reading storage yet) even though a valid refresh_token is on
  // disk — same race _sbRefreshAuth() already guards against. Try an explicit
  // refreshSession() before giving up and forcing a re-login.
  try{const{data:{session}}=await _sbClient.auth.getSession();if(session){_authToken=session.access_token;_userId=session.user?.id||null;return true;}}catch(e){}
  try{const{data}=await _sbClient.auth.refreshSession();if(data?.session){_authToken=data.session.access_token;_userId=data.session.user?.id||null;return true;}}catch(e){}
  showLoginOverlay();
  return false;
}

// ── Supabase ───────────────────────────────────────────────────────────────────
let _sbNetFails=0,_sbNetToastTimer=null;
// Egress meter: cumulative bytes downloaded from Supabase this month (per device, localStorage)
function _egAdd(n){try{const d=new Date(),mo=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');let e=JSON.parse(localStorage.getItem('samdash_egress')||'{}');if(e.month!==mo)e={month:mo,bytes:0};e.bytes+=n;localStorage.setItem('samdash_egress',JSON.stringify(e));}catch(x){}}
async function sbReq(method,table,body,qs='',_retried=false){
  if(!cfg.url||!cfg.key)return null;
  if(method!=='POST'&&/eq\.t-/.test(qs))return null;
  const _wrTbl=(table==='wr_recurring_rules'||table==='wr_recurring_overrides')&&method!=='GET';
  const _wrKey=_wrTbl?_wrPatchBegin(table,body,qs):null;
  try{
    const prefer=method==='DELETE'?'return=minimal':'return=representation';
    const r=await fetch(`${cfg.url}/rest/v1/${table}${qs}`,{method,headers:{'apikey':cfg.key,'Authorization':`Bearer ${_getAuthToken()}`,'Content-Type':'application/json','Prefer':prefer},body:body?JSON.stringify(body):null});
    if(!r.ok){
      if((r.status===401||r.status===403)&&!_retried&&await _sbRefreshAuth())return sbReq(method,table,body,qs,true);
      const errText=await r.text();
      console.error('Supabase error',method,table,r.status,errText);
      let errMsg='';try{const ej=JSON.parse(errText);errMsg=ej.message||ej.details||'';}catch(x){errMsg=errText.slice(0,120);}
      showToast('⚠️ Save failed ('+r.status+'): '+errMsg,'#ef4444',8000);
      return null;
    }
    _sbNetFails=0;
    const t=await r.text();_egAdd(t.length);return t?JSON.parse(t):[];
  }catch(e){
    console.error('Supabase fetch error',method,table,e);
    _sbNetFails++;
    if(!_sbNetToastTimer){showToast('⚠️ Save failed — check connection','#ef4444',4000);_sbNetToastTimer=setTimeout(()=>{_sbNetToastTimer=null;},10000);}
    return null;
  }finally{
    if(_wrTbl)_wrPatchFinish(_wrKey);
  }
}
// localOverrides: map of taskId -> partial fields that always win over DB on sync
// Persisted to localStorage so refreshes don't lose pending changes.
// _ovTs records WHEN each override was set (proxy traps assignment), so the merge can
// drop an override when the DB row was updated more recently by another device.
let _ovTs={};
const _ovProxy=o=>new Proxy(o,{
  set(t,k,v){t[k]=v;_ovTs[k]=Date.now();return true;},
  deleteProperty(t,k){delete t[k];delete _ovTs[k];return true;}
});
let localOverrides=_ovProxy({});
// Per-tab table-version cursor for gated sync. In-memory ON PURPOSE (not persisted):
// a shared localStorage cursor would let one tab advance it and starve another tab's
// refetch (stale st, then its save() clobbers the fresh copy). Page load = full sync.
let _tblVer={};

async function sbReqNullable(method,table,body,qs='',_retried=false){
  if(!cfg.url||!cfg.key)return null;
  try{
    const payload=JSON.stringify(body);
    // Use Content-Type application/json - PostgREST will set NULL for explicit null values
    const r=await fetch(`${cfg.url}/rest/v1/${table}${qs}`,{
      method,
      headers:{
        'apikey':cfg.key,
        'Authorization':`Bearer ${_getAuthToken()}`,
        'Content-Type':'application/json',
        'Prefer':'return=minimal'
      },
      body:payload
    });
    if((r.status===401||r.status===403)&&!_retried&&await _sbRefreshAuth())return sbReqNullable(method,table,body,qs,true);
    return r.ok;
  }catch(e){return null;}
}
// Track task ids that have pending local edits (cleared after confirmed DB write)
const pendingLocal=new Set();
const pendingTravelIds=new Set();
const pendingShopIds=new Set();
// Block ids created/saved locally but not yet confirmed in the DB. Only these are preserved
// across a sync — a block missing from the DB that ISN'T pending was deleted elsewhere.
const pendingBlockIds=new Set();
// In-flight writes to wr_recurring_rules/wr_recurring_overrides, keyed by the WR rule id each
// write belongs to (falls back to '*' — treated as "every rule" — when the rule id can't be
// determined from the call, e.g. an override DELETE that only carries its own row id). Used to
// bound how long a sync's "keep the local _dateOverrides" protection lasts — see syncAll's WR
// merge. Keyed per-rule (not a single global counter) so an in-flight write to one rule can't
// make the merge discard a genuine concurrent update to a DIFFERENT rule arriving from sync.
let _wrPatchInFlight=new Map();
function _wrPatchKey(table,body,qs){
  if(table==='wr_recurring_rules'){
    const m=/[?&]id=eq\.([^&]+)/.exec(qs||'');
    if(m)return decodeURIComponent(m[1]);
  } else if(table==='wr_recurring_overrides'&&body&&body.rule_id!=null){
    return String(body.rule_id);
  }
  return '*';
}
function _wrPatchBegin(table,body,qs){
  const k=_wrPatchKey(table,body,qs);
  _wrPatchInFlight.set(k,(_wrPatchInFlight.get(k)||0)+1);
  return k;
}
function _wrPatchFinish(k){
  if(k==null)return;
  const n=(_wrPatchInFlight.get(k)||1)-1;
  if(n<=0)_wrPatchInFlight.delete(k);else _wrPatchInFlight.set(k,n);
}
function _wrInFlight(id){return _wrPatchInFlight.has('*')||_wrPatchInFlight.has(String(id));}
let deletedRecIds=new Set();
let deletedPupSessIds=new Set();
// ── Supabase silent request (no toast on failure) ────────────────────────────
async function sbReqSilent(method,table,body,qs='',_retried=false){
  if(!cfg.url||!cfg.key)return null;
  if(method!=='POST'&&/eq\.t-/.test(qs))return null;
  const _wrTbl=(table==='wr_recurring_rules'||table==='wr_recurring_overrides')&&method!=='GET';
  const _wrKey=_wrTbl?_wrPatchBegin(table,body,qs):null;
  try{
    const r=await fetch(`${cfg.url}/rest/v1/${table}${qs}`,{
      method,
      headers:{'apikey':cfg.key,'Authorization':`Bearer ${_getAuthToken()}`,'Content-Type':'application/json','Prefer':'return=representation'},
      body:body?JSON.stringify(body):null
    });
    if(!r.ok){
      if((r.status===401||r.status===403)&&!_retried&&await _sbRefreshAuth())return sbReqSilent(method,table,body,qs,true);
      const t=await r.text();console.warn('Supabase silent fail',method,table,r.status,t);return null;}
    const t=await r.text();_egAdd(t.length);return t?JSON.parse(t):[];
  }catch(e){console.warn('sbReqSilent error',method,table,e);return null;}
  finally{
    if(_wrTbl)_wrPatchFinish(_wrKey);
  }
}

// ── Recurring task DB filter helper ─────────────────────────────────────────
// Some recurring tasks have numeric DB ids; others have local text fallback ids.
// Returns the correct query string to target the right row.
function recQs(id){return `?id=eq.${id}`;}

// ── Time block DB helpers ────────────────────────────────────────────────────
async function sbSaveBlock(b){
  if(!cfg.url||!cfg.key)return;
  const smVal=b.sm||0;
  const startTime=`${String(Math.floor(smVal/60)).padStart(2,'0')}:${String(smVal%60).padStart(2,'0')}:00`;
  const payload={
    id:b.id,title:b.title||'',day_date:b.ds,
    start_time:startTime,start_minutes:smVal,
    duration_minutes:b.dur,category:b.cat||'Home',
    task_id:b.taskId||null,rec_id:b._vidStepName||b.recId||null,shop_id:b.shopId||null,
    vid_id:b._vidStepVid||b._vidId||null,
    done:b._done||false
  };
  pendingBlockIds.add(String(b.id));
  try{
    const r=await fetch(`${cfg.url}/rest/v1/time_blocks?on_conflict=id`,{
      method:'POST',
      headers:{
        'apikey':cfg.key,'Authorization':`Bearer ${_getAuthToken()}`,
        'Content-Type':'application/json',
        'Prefer':'resolution=merge-duplicates,return=representation'
      },
      body:JSON.stringify(payload)
    });
    if(!r.ok){const _t=await r.text();console.error('sbSaveBlock error',r.status,_t);setBadge('err','Block save failed');}
  }catch(e){console.error('sbSaveBlock fetch error',e);}
}
async function sbDeleteBlock(id){
  pendingBlockIds.delete(String(id));
  if(!cfg.url||!cfg.key)return;
  try{
    const r=await fetch(`${cfg.url}/rest/v1/time_blocks?id=eq.${id}`,{method:'DELETE',headers:{'apikey':cfg.key,'Authorization':`Bearer ${_getAuthToken()}`,'Prefer':'return=minimal'}});
    if(!r.ok){const t=await r.text();console.error('sbDeleteBlock error',r.status,t);}
  }catch(e){console.error('sbDeleteBlock error',e);}
}
async function sbUpdateBlock(id,fields){
  if(!cfg.url||!cfg.key)return;
  try{
    const r=await fetch(`${cfg.url}/rest/v1/time_blocks?id=eq.${id}`,{method:'PATCH',headers:{'apikey':cfg.key,'Authorization':`Bearer ${_getAuthToken()}`,'Content-Type':'application/json','Prefer':'return=minimal'},body:JSON.stringify(fields)});
    if(!r.ok){const t=await r.text();console.error('sbUpdateBlock error',r.status,t);}
  }catch(e){console.error('sbUpdateBlock error',e);}
}

async function manualBackup(){
  const btn=document.getElementById('backupTxt');
  btn.textContent='Saving…';
  try{
    const tables=['tasks','shopping_list','travel','birthdays','pup_skills','time_blocks','auto_timeblocks','auto_timeblock_overrides','wr_recurring_rules','wr_recurring_overrides','grocery_staples','grocery_list','meal_plan'];
    const backup={exported_at:new Date().toISOString(),mode:'manual',tables:{}};
    await Promise.all(tables.map(async t=>{
      try{
        const r=await fetch(`${cfg.url}/rest/v1/${t}?select=*`,{headers:{'apikey':cfg.key,'Authorization':`Bearer ${_getAuthToken()}`}});
        backup.tables[t]=await r.json();
      }catch(e){backup.tables[t]=null;}
    }));
    const blob=new Blob([JSON.stringify(backup,null,2)],{type:'application/json'});
    const a=document.createElement('a');
    a.href=URL.createObjectURL(blob);
    a.download='backup_manual.json';
    a.click();
    URL.revokeObjectURL(a.href);
    btn.textContent='Saved!';
    setTimeout(()=>btn.textContent='Backup Sync',2000);
  }catch(e){
    btn.textContent='Failed';
    setTimeout(()=>btn.textContent='Backup Sync',2000);
  }
}

// ── client_kv: cross-device sync for localStorage maps (video day assignments) ──
// Desktop assigns video steps/videos to days in localStorage (_vidStepDayMap/_vidDayMap),
// which mobile could never see. Mirror those blobs through the client_kv table:
// push when the local copy changed since last push, otherwise adopt the server copy.
// day_order (added 2026-09-21, migration 015): manual per-day task order was localStorage-
// only, per device — a drag-reorder on desktop never showed up on mobile and vice versa,
// even though the underlying sort algorithm has always matched exactly. Both platforms'
// _dayOrder()/_dayOrderSet() already just read/write localStorage._dayOrder directly, so
// adding it here is the ENTIRE fix — no changes needed anywhere else, on either platform.
const _KV_MAPS={vid_step_day_map:'_vidStepDayMap',vid_day_map:'_vidDayMap',holiday_toggles:'_holidayToggles',day_order:'_dayOrder'};
async function _kvSyncMaps(rows){
  for(const[k,lsKey]of Object.entries(_KV_MAPS)){
    try{
      const local=localStorage[lsKey]||'{}';
      const pushedKey=lsKey+'Pushed';
      const pushed=localStorage[pushedKey];
      const row=rows?rows.find(r=>r.k===k):null;
      const server=row?JSON.stringify(row.v||{}):null;
      // Dirty = changed since last push; first run counts as dirty only if local has data the server lacks
      const dirty=pushed===undefined?(local!=='{}'&&(server===null||server==='{}')):local!==pushed;
      if(dirty){
        const r=await sbReqSilent('PATCH','client_kv',{v:JSON.parse(local),updated_at:new Date().toISOString()},`?k=eq.${k}`);
        if(r)localStorage[pushedKey]=local;
      }else if(server!==null&&server!==local){
        localStorage[lsKey]=server;localStorage[pushedKey]=server;
      }else if(server!==null&&pushed===undefined){
        localStorage[pushedKey]=local;
      }
    }catch(e){console.warn('kv sync',k,e);}
  }
}
async function syncAll(silent=false){
  if(!cfg.url||!cfg.key){setBadge('err','Not connected');return;}
  if(_sbClient){const{data:{session}}=await _sbClient.auth.getSession();if(session)_authToken=session.access_token;}
  if(!silent)setBadge('loading','Syncing…');
  try{
    // ── Version-gated sync: poll tiny table_versions first, only refetch changed tables ──
    if(!silent)_tblVer={}; // manual/init sync = force full refresh
    let _vMap=null;
    const _vRows=await sbReqSilent('GET','table_versions',null,'?select=tbl,ver');
    if(_vRows&&_vRows.length){_vMap={};_vRows.forEach(r=>{_vMap[r.tbl]=r.ver;});}
    // null/empty _vMap (migration not run, offline, RLS issue) → _dirty always true → full sync
    // Force-fetch tables with unconfirmed local writes: their merge blocks contain the
    // re-push/override-clear self-heal, which only runs on a non-null fetch result.
    const _force=new Set();
    if(pendingLocal.size||Object.keys(localOverrides).length)_force.add('tasks');
    if(pendingShopIds.size)_force.add('shopping_list');
    if(pendingTravelIds.size)_force.add('travel');
    if(pendingBlockIds.size)_force.add('time_blocks');
    const _dirty=t=>!_vMap||_force.has(t)||_vMap[t]===undefined||_tblVer[t]!==_vMap[t];
    const _gv=(fn,t,qs)=>_dirty(t)?fn('GET',t,null,qs):Promise.resolve(null);
    const[tasks,shop,trav,bdays,pupSkills,pupSessionsDb,pupWkFocusDb,recipes,videosDb,gStaples,gList,mealPlanDb,packTplDb,packItemDb,finDb,finSubDb,finPointsDb,ideasDb,cinemaDb,habitsDb,habitLogsDb,clientKv,flightsDb,principlesDb]=await Promise.all([
      _gv(sbReq,'tasks','?order=due_date.asc.nullslast&select=*'),
      _gv(sbReq,'shopping_list','?order=shop_order.asc.nullslast,store.asc,name.asc&select=*'),
      _gv(sbReq,'travel','?order=start_date.asc&select=*'),
      _gv(sbReq,'birthdays','?order=birthday.asc&select=*'),
      _gv(sbReqSilent,'pup_skills','?order=pup.asc,skill_order.asc,skill.asc&select=*'),
      _gv(sbReqSilent,'pup_skill_sessions','?order=day_date.asc&select=*'),
      _gv(sbReqSilent,'pup_weekly_focus','?select=*'),
      _gv(sbReqSilent,'recipes','?order=sort_order.asc.nullslast,name.asc&select=*'),
      _gv(sbReqSilent,'videos','?is_deleted=neq.true&order=created_at.asc&select=*'),
      _gv(sbReqSilent,'grocery_staples','?order=sort_order.asc.nullslast,name.asc&select=*'),
      _gv(sbReqSilent,'grocery_list','?order=sort_order.asc.nullslast,name.asc&select=*'),
      _gv(sbReqSilent,'meal_plan','?order=meal_date.asc,sort_order.asc.nullslast&select=*'),
      _gv(sbReqSilent,'packing_templates','?order=category.asc,sort_order.asc.nullslast,name.asc&select=*'),
      _gv(sbReqSilent,'packing_items','?order=sort_order.asc.nullslast,name.asc&select=*'),
      _gv(sbReqSilent,'finance','?order=sort_order.asc.nullslast,name.asc&select=*'),
      _gv(sbReqSilent,'finance_subs','?order=sort_order.asc.nullslast,name.asc&select=*'),
      _gv(sbReqSilent,'fin_points','?order=expires_on.asc.nullslast,sort_order.asc.nullslast&select=*'),
      _gv(sbReqSilent,'ideas','?order=created_at.desc&select=*'),
      _gv(sbReqSilent,'cinema_items','?order=sort_order.asc.nullslast,created_at.desc&select=*'),
      _gv(sbReqSilent,'habits','?order=sort_order.asc.nullslast,name.asc&select=*'),
      _gv(sbReqSilent,'habit_logs','?select=*'),
      _gv(sbReqSilent,'client_kv','?select=*'),
      // Flights: today-forward only (by flight date, not email date) and never 'ignored' ones.
      _gv(sbReqSilent,'flights','?review_state=neq.ignored&depart_local=gte.'+tod()+'T00:00:00&order=depart_local.asc&select=*'),
      _gv(sbReqSilent,'principles','?order=rank.asc,created_at.asc&select=*')
    ]);
    if(principlesDb)st.principles=principlesDb;
    if(flightsDb)st.flights=flightsDb;
    if(ideasDb)st.ideas=ideasDb;
    if(cinemaDb)st.cinemaItems=cinemaDb;
    if(habitsDb)st.habits=habitsDb;
    if(habitLogsDb)st.habitLogs=habitLogsDb;
    if(pupSessionsDb)st.pupSessions=pupSessionsDb.filter(s=>!deletedPupSessIds.has(String(s.id)));
    if(pupWkFocusDb)st.pupWeeklyFocus=pupWkFocusDb;
    if(gStaples)st.groceryStaples=gStaples;
    if(gList)st.groceryList=gList;
    if(mealPlanDb)st.mealPlan=mealPlanDb;
    if(packTplDb){const localTpl=st.packTemplates.filter(t=>String(t.id).startsWith('l-'));st.packTemplates=[...packTplDb,...localTpl.filter(l=>!packTplDb.find(d=>d.id===l.id))];}
    if(packItemDb){const localPI=st.packItems.filter(t=>String(t.id).startsWith('l-'));st.packItems=[...packItemDb,...localPI.filter(l=>!packItemDb.find(d=>d.id===l.id))];}
    if(finDb){
      const dbIds=new Set(finDb.map(r=>String(r.id)));
      const localOnly=st.finance.filter(r=>String(r.id).startsWith('l-')&&!dbIds.has(String(r.id)));
      st.finance=[...finDb,...localOnly];
    }
    if(finSubDb){
      const dbIds=new Set(finSubDb.map(r=>String(r.id)));
      const localOnly=st.finSubs.filter(r=>String(r.id).startsWith('l-')&&!dbIds.has(String(r.id)));
      st.finSubs=[...finSubDb,...localOnly];
    }
    if(finPointsDb){
      const dbIds=new Set(finPointsDb.map(r=>String(r.id)));
      const localOnly=st.finPoints.filter(r=>String(r.id).startsWith('l-')&&!dbIds.has(String(r.id)));
      st.finPoints=[...finPointsDb,...localOnly];
    }
    // Fetch time_blocks separately so a failure doesn't break the whole sync
    const blocks=await _gv(sbReqSilent,'time_blocks','?order=day_date.asc,start_minutes.asc&select=*');
    // Fetch auto timeblocks
    const[autoTBs,autoTBOvs]=await Promise.all([
      _gv(sbReqSilent,'auto_timeblocks','?is_enabled=eq.true&order=sort_order.asc&select=*'),
      _gv(sbReqSilent,'auto_timeblock_overrides','?order=date.asc&select=*')
    ]);
    if(autoTBs)st.autoTimeblocks=autoTBs;
    if(autoTBOvs)st.autoTBOverrides=autoTBOvs;
    // Fetch WR recurring rules + overrides
    const[wrRules,wrOvs]=await Promise.all([
      _gv(sbReqSilent,'wr_recurring_rules','?is_enabled=eq.true&order=sort_order.asc,name.asc&select=*'),
      _gv(sbReqSilent,'wr_recurring_overrides','?order=wk_key.asc&select=*')
    ]);
    if(wrRules){
      const prevPins={};st.wrRules.forEach(r=>{if(r._dateOverrides)prevPins[String(r.id)]=r._dateOverrides;});
      const prevRecOvs={};st.recurring.forEach(r=>{if(r._dateOverrides)prevRecOvs[String(r.id)]=r._dateOverrides;});
      const prevRecSchedule={};st.recurring.forEach(r=>{prevRecSchedule[String(r.id)]={starting_date:r.starting_date,appears_on_date:r.appears_on_date};});
      // Same "keep local while genuinely in flight" reasoning as prevPins below, but for the
      // schedule fields a this-time/same-day/change-day move can touch (starting_date, day_of_week,
      // monthly_*) — without this, a sync landing between the PATCH firing and it actually
      // committing overwrote the optimistic change back to the pre-move value, and it only "took"
      // for real once a LATER sync pulled the now-committed row — the "not instant, needs a
      // refresh" symptom. _dateOverrides already had this protection; these fields didn't.
      const prevSchedule={};st.wrRules.forEach(r=>{prevSchedule[String(r.id)]={starting_date:r.starting_date,day_of_week:r.day_of_week,monthly_nth:r.monthly_nth,monthly_weekday:r.monthly_weekday,monthly_date:r.monthly_date};});
      const _isWR=r=>r.is_weekly_reset===true||r.is_weekly_reset==='true';
      // Normalize override dates. A pin (_dateOverrides[wkKey]=date) normally holds a date within its week.
      // EXCEPTION — forward carry: a non-WR task's overdue instance can be moved forward to a later week and
      // is intentionally kept under its ORIGINAL week key with an out-of-week (future) date, so it stays a
      // SEPARATE instance from that later week's own occurrence (e.g. last week's HEB landed on this Monday
      // while this week's HEB stays on its Sunday). Those forward pins MUST be preserved as-is.
      // WR rules → drop out-of-week pins (the wr_recurring_overrides move/schedule shows the instance).
      // Non-WR → keep forward carries; only clamp backward (earlier-than-week) dates, which are stale bad data.
      const _normOvs=(o,del)=>{Object.keys(o).forEach(k=>{let v=o[k];if(!v||v==='__skip__'||!/^\d{4}-\d{2}-\d{2}$/.test(String(v))||!/^\d{4}-\d{2}-\d{2}$/.test(k))return;const sun=new Date(k+'T12:00');sun.setDate(sun.getDate()+6);const sunDs=d2s(sun);if(v>=k&&v<=sunDs)return;if(del){delete o[k];return;}if(v>sunDs)return;while(v<k){const d=new Date(v+'T12:00');d.setDate(d.getDate()+7);v=d2s(d);}o[k]=v;});return o;};
      st.wrRules=wrRules.filter(_isWR);
      // Only keep the local value over the freshly-fetched DB value while a write to THIS rule is
      // genuinely in flight (_wrInFlight(r.id)) — otherwise a value cached from one sync gets
      // silently re-preferred forever, and a change made on another device (e.g. desktop moving
      // a task to a different day) never becomes visible here. Scoped per-rule so an in-flight
      // write to one rule can't clobber a genuine concurrent update to a different rule.
      st.wrRules.forEach(r=>{
        const dbOvs={...(r.date_overrides||{})};const prevOvs=_wrInFlight(r.id)?prevPins[String(r.id)]:null;if(prevOvs){Object.keys(prevOvs).forEach(k=>{if(dbOvs[k]==='__skip__')return;dbOvs[k]=prevOvs[k];});}r._dateOverrides=_normOvs(dbOvs,true);
        const prevSched=_wrInFlight(r.id)?prevSchedule[String(r.id)]:null;
        if(prevSched){r.starting_date=prevSched.starting_date;r.day_of_week=prevSched.day_of_week;r.monthly_nth=prevSched.monthly_nth;r.monthly_weekday=prevSched.monthly_weekday;r.monthly_date=prevSched.monthly_date;}
      });
      const nonWR=wrRules.filter(r=>!_isWR(r));
      const dbIds=new Set(nonWR.map(r=>String(r.id)));
      const localPending=st.recurring.filter(r=>{
        const sid=String(r.id);
        if(!sid.startsWith('rec-tmp-')&&!sid.startsWith('rec-local-'))return false;
        return !r._realId||!dbIds.has(String(r._realId));
      });
      st.recurring=[
        ...nonWR.filter(r=>!deletedRecIds.has(String(r.id))).map(r=>{
          const dbwk=r.done_by_week||{};
          const isDone=!!(dbwk[getWkKey(0)]);
          const dateOvs={...(r.date_overrides||{})};
          // Only preserve the local value while a write to THIS rule is genuinely in flight
          // (_wrInFlight(r.id)) — see the matching comment on the wrRules merge above.
          const prevOvs=_wrInFlight(r.id)?prevRecOvs[String(r.id)]:null;
          if(prevOvs){Object.keys(prevOvs).forEach(k=>{if(dateOvs[k]==='__skip__')return;dateOvs[k]=prevOvs[k];});}
          // Same reasoning as the wrRules schedule-field protection above — an all-future move
          // (_recMoveAllFuture) touches starting_date/appears_on_date too, not just date_overrides.
          const prevSched=_wrInFlight(r.id)?prevRecSchedule[String(r.id)]:null;
          const schedOverride=prevSched?{starting_date:prevSched.starting_date,appears_on_date:prevSched.appears_on_date}:null;
          return{...r,...schedOverride,_doneByWk:dbwk,_done:isDone,_dateOverrides:_normOvs(dateOvs)};
        }),
        ...localPending
      ];
    }
    if(wrOvs)st.wrOverrides=wrOvs;
    if(tasks){
      const merged=tasks.map(dbT=>{
        const sid=String(dbT.id);
        const override=localOverrides[sid];
        if(override){
          const allMatch=Object.entries(override).every(([k,v])=>{
            const dbVal=dbT[k]===undefined?null:dbT[k];
            const ov=v===''?null:v;
            return dbVal===ov;
          });
          if(allMatch){delete localOverrides[sid];save();}
          else if(dbT.updated_at&&Date.parse(dbT.updated_at)>(_ovTs[sid]||0)+5000){
            // DB row was updated AFTER this override was set → another device changed it.
            // Remote wins; drop the override instead of re-pushing our stale value
            // (re-pushing here reverted phone-made moves back to the old date).
            delete localOverrides[sid];save();
          }
          else{
            // DB still doesn't reflect this local change — a prior PATCH silently failed
            // (e.g. expired session/network blip). Re-push it so it eventually lands instead
            // of leaving the override to mask the failure forever (which left other devices stale).
            const _body={};Object.entries(override).forEach(([k,v])=>{_body[k]=v===''?null:v;});
            sbReqSilent('PATCH','tasks',_body,`?id=eq.${sid}`);
            return{...dbT,...override};
          }
        }
        if(pendingLocal.has(sid)){
          const local=st.tasks.find(lt=>String(lt.id)===sid);
          if(local) return local;
        }
        // NOTE: the old "preserve local changes for 60s after last save" catch-all was
        // removed 2026-07-08: save() runs at the end of every 30s sync, so the window
        // never closed and remote (phone-made) changes were masked forever. In-flight
        // local edits are protected by pendingLocal + localOverrides above.
        return dbT;
      });
      const dbIds=new Set(tasks.map(t=>String(t.id)));
      const localOnly=st.tasks.filter(lt=>{const sid=String(lt.id);return(sid.startsWith('l-')||sid.startsWith('t-'))&&!dbIds.has(sid);});
      st.tasks=[...merged,...localOnly];
    }
    if(shop){
      const dbShopIds=new Set(shop.map(s=>String(s.id)));
      const localOnlyShop=st.shopping.filter(s=>String(s.id).startsWith('l-')&&!dbShopIds.has(String(s.id)));
      if(pendingShopIds.size>0){
        st.shopping=[...shop.map(sv=>{const sid=String(sv.id);if(pendingShopIds.has(sid)){const loc=st.shopping.find(x=>String(x.id)===sid);if(loc)return loc;}return sv;}),...localOnlyShop];
      } else {
        st.shopping=[...shop,...localOnlyShop];
      }
    }
    if(trav){
      const localOnly=st.travel.filter(tv=>String(tv.id).startsWith('l-'));
      st.travel=trav.map(sv=>{
        const sid=String(sv.id);
        const local=st.travel.find(tv=>String(tv.id)===sid);
        if(pendingTravelIds.has(sid)&&local)return local;
        // Preserve travel_mode from local/localStorage since DB column may not exist
        return(local&&local.travel_mode)?{...sv,travel_mode:local.travel_mode}:sv;
      });
      localOnly.forEach(tv=>{if(!st.travel.find(x=>x.id===tv.id))st.travel.push(tv);});
    }
    if(bdays)st.birthdays=bdays.map(b=>{const loc=st.birthdays.find(x=>String(x.id)===String(b.id));return(loc&&loc.present_ideas&&!b.present_ideas)?{...b,present_ideas:loc.present_ideas}:b;});
    if(pupSkills){
      if(!silent){
        _pupUndoDirty=false;
        const prevMap=new Map(st.pup_skills.map(s=>[String(s.id),s]));
        const _mergePup=(dbS,prev)=>{const m={...dbS};if(prev?._trainedWk)m._trainedWk=prev._trainedWk;return m;};
        if(typeof _pupPendingIds!=='undefined'&&_pupPendingIds.size>0){
          st.pup_skills=pupSkills.map(dbS=>{
            const sid=String(dbS.id);
            const prev=prevMap.get(sid);
            if(_pupPendingIds.has(sid)){return prev||dbS;}
            return _mergePup(dbS,prev);
          });
        } else {
          st.pup_skills=pupSkills.map(dbS=>_mergePup(dbS,prevMap.get(String(dbS.id))));
        }
      } else if(!_pupUndoDirty){
        const prevMap=new Map(st.pup_skills.map(s=>[String(s.id),s]));
        const _mergePup2=(dbS,prev)=>{const m={...dbS};if(prev?._trainedWk)m._trainedWk=prev._trainedWk;return m;};
        st.pup_skills=pupSkills.map(dbS=>_mergePup2(dbS,prevMap.get(String(dbS.id))));
      }
    }
    if(recipes){
      if(!silent){_recUndoDirty=false;st.recipes=recipes;}
      else if(!_recUndoDirty){st.recipes=recipes;}
    }
    if(videosDb){
      const localOnly=(st.videos||[]).filter(v=>String(v.id).startsWith('l-'));
      // Preserve local vid_order if DB doesn't have it yet
      const localOrders={};(st.videos||[]).forEach(v=>{if(v.vid_order!=null)localOrders[String(v.id)]=v.vid_order;});
      st.videos=[...videosDb,...localOnly.filter(lv=>!videosDb.find(dv=>String(dv.id)===String(lv.id)))];
      st.videos.forEach(v=>{if(v.vid_order==null&&localOrders[String(v.id)]!=null)v.vid_order=localOrders[String(v.id)];});
    }
    if(blocks){
      const dbIds=new Set(blocks.map(b=>String(b.id)));
      // Only keep local blocks that are genuinely pending (created locally, not yet confirmed in
      // the DB). A block missing from the DB that ISN'T pending was deleted on another device —
      // drop it rather than resurrecting it (which left phantom blocks + checked-off step tasks).
      const localOnly=st.blocks.filter(b=>!dbIds.has(String(b.id))&&pendingBlockIds.has(String(b.id)));
      // Re-push any pending block the DB still doesn't have, so a silently-failed save eventually lands.
      localOnly.forEach(b=>sbSaveBlock(b));
      dbIds.forEach(id=>pendingBlockIds.delete(String(id))); // confirmed in DB → no longer pending
      st.blocks=[...blocks.map(b=>{
        let sm=b.start_minutes;
        if(sm==null&&b.start_time){const[hh,mm]=(b.start_time||'00:00').split(':');sm=parseInt(hh)*60+parseInt(mm);}
        let _pupSessId=null;
        if(b.category==='pup_session'){const _sk=(st.pup_skills||[]).find(x=>x.skill===b.title);if(_sk){const _ss=(st.pupSessions||[]).find(s=>String(s.skill_id)===String(_sk.id)&&s.day_date===b.day_date);if(_ss)_pupSessId=_ss.id;}}
        let _finCancelSubId=null;
        if((b.title||'').startsWith('Cancel ')&&st.finSubs){const _sub=st.finSubs.find(s=>b.title==='Cancel '+s.name||b.title.startsWith('Cancel '+s.name+' by '));if(_sub)_finCancelSubId=String(_sub.id);}
        const _isVidStep=b.vid_id&&b.rec_id&&b.rec_id.startsWith('step_');
        return{id:b.id,title:b.title||'',ds:b.day_date,sm:sm||0,
          dur:b.duration_minutes||30,cat:b.category||'Home',
          taskId:b.task_id||null,recId:_isVidStep?null:b.rec_id||null,shopId:b.shop_id||null,_vidId:_isVidStep?null:b.vid_id||null,ruleId:null,_done:b.done||false,_pupSessId,_finCancelSubId,
          _vidStepVid:_isVidStep?b.vid_id:null,_vidStepName:_isVidStep?b.rec_id:null};
      }),...localOnly];
    }
    await _kvSyncMaps(clientKv);
    // Advance version cursors: only for tables whose fetch succeeded (non-null) or that
    // weren't dirty. Failed/skipped-apply fetches keep the old cursor → retried next poll.
    if(_vMap){
      const _res={tasks,shopping_list:shop,travel:trav,birthdays:bdays,
        pup_skills:(silent&&_pupUndoDirty)?null:pupSkills,
        pup_skill_sessions:pupSessionsDb,pup_weekly_focus:pupWkFocusDb,
        recipes:(silent&&_recUndoDirty)?null:recipes,
        videos:videosDb,grocery_staples:gStaples,grocery_list:gList,meal_plan:mealPlanDb,
        packing_templates:packTplDb,packing_items:packItemDb,finance:finDb,finance_subs:finSubDb,
        ideas:ideasDb,time_blocks:blocks,auto_timeblocks:autoTBs,auto_timeblock_overrides:autoTBOvs,
        wr_recurring_rules:wrRules,wr_recurring_overrides:wrOvs,client_kv:clientKv,
        habits:habitsDb,habit_logs:habitLogsDb};
      Object.keys(_res).forEach(t=>{if(_vMap[t]!==undefined&&(_res[t]||!_dirty(t)))_tblVer[t]=_vMap[t];});
    }
    save();
    const n=new Date();setBadge('',`Synced ${n.getHours()}:${String(n.getMinutes()).padStart(2,'0')}`);
    document.body.classList.add('preload');renderAll();requestAnimationFrame(()=>requestAnimationFrame(()=>document.body.classList.remove('preload')));
    if(typeof seedPupReviewTask==='function')seedPupReviewTask();
  }catch(e){console.error('syncAll error',e);setBadge('err','Error');}
}
function setBadge(t,x){
  ['','2','3','4','5','6'].forEach(s=>{
    const ic=document.getElementById('syncIcon'+(s?s:''));
    const bar=document.getElementById('syncBar'+s);
    if(ic){
      ic.style.animation=t==='loading'?'spin .8s linear infinite':'';
      ic.style.color=t==='err'?'#ef4444':t==='loading'?'#f59e0b':'';
    }
    if(bar)bar.dataset.tip=x||'Sync';
  });
}

// ── Date utils ─────────────────────────────────────────────────────────────────
const tod=()=>d2s(new Date());
const isOv=(d)=>d&&d.split('T')[0]<tod();
function getWkBounds(off=0){
  const n=new Date(),dow=(n.getDay()+6)%7;
  const mon=new Date(n);mon.setDate(n.getDate()-dow+off*7);mon.setHours(0,0,0,0);
  const sun=new Date(mon);sun.setDate(mon.getDate()+6);sun.setHours(23,59,59,999);
  return{mon,sun};
}
function isInWk(d,off=0){
  if(!d)return false;const dt=new Date(d+'T12:00');
  const{mon,sun}=getWkBounds(off);
  return dt>=mon&&dt<=sun;
}
function fmtD(d){if(!d)return'';return new Date(d+'T12:00').toLocaleDateString('en-US',{month:'short',day:'numeric'});}
function tStr(m){const h=Math.floor(m/60),mn=m%60,ap=h>=12?'pm':'am';return`${h>12?h-12:h===0?12:h}:${String(mn).padStart(2,'0')}${ap}`;}
function getDayDate(off=0){const d=new Date();d.setDate(d.getDate()+off);return d;}
function isDateToday(d){const t=new Date();return d.getDate()===t.getDate()&&d.getMonth()===t.getMonth()&&d.getFullYear()===t.getFullYear();}
function getWkDates(off=0){
  const n=new Date(),dow=(n.getDay()+6)%7,mon=new Date(n);
  mon.setDate(n.getDate()-dow+off*7);
  return DNAMES.map((_,i)=>{const d=new Date(mon);d.setDate(mon.getDate()+i);return d;});
}
function d2s(d){return`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;}

// ── Day name → 0-indexed Mon=0..Sun=6 ─────────────────────────────────────
const DAYIDX={'monday':0,'tuesday':1,'wednesday':2,'thursday':3,'friday':4,'saturday':5,'sunday':6};
function dayNameToIdx(n){return DAYIDX[(n||'').toLowerCase().trim()]??-1;}
// Given a week offset, get the date for a specific day-of-week (Mon=0..Sun=6)
function getDateForDow(dow,wkOff2=0){
  const dates=getWkDates(wkOff2);return dates[dow]||null;
}
// Build virtual task objects from recurring items that have appears_on_date
// is_weekly_reset=false items → appear in This Week on their appears_on_date day
// Respects cadence (weekly/biweekly/monthly) and starting_date
function getRecurringWeekTasks(off=0){
  const out=[];
  const wkDates=getWkDates(off);
  st.recurring.filter(r=>!r.is_weekly_reset&&r.appears_on_date&&r.cadence!=='daily').forEach(r=>{
    const cadence=r.cadence||'weekly';
    const wkKey=getWkKey(off);
    let date=null;

    if(cadence==='monthly'){
      const sched=r.appears_on_date||'';
      const domNum=parseInt(sched,10);
      const isDomOnly=!isNaN(domNum)&&String(domNum)===String(sched).trim();
      if(isDomOnly){
        if(domNum<1||domNum>31)return;
        const match=wkDates.find(d=>d.getDate()===domNum);
        if(!match)return;
        if(r.starting_date){const sd=new Date(r.starting_date+'T00:00:00');if(match<sd)return;}
        date=match;
      } else {
        // Nth weekday format: "2nd Sunday"
        const nwdMatch=sched.match(/^(\d+)(?:st|nd|rd|th)?\s+(\w+)$/i);
        if(!nwdMatch)return;
        const n=parseInt(nwdMatch[1],10);
        const DAYS2=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
        const dow=DAYS2.findIndex(d=>d.toLowerCase()===nwdMatch[2].toLowerCase());
        if(dow<0)return;
        // A Mon–Sun week can span two calendar months (e.g. Aug 31 – Sep 6). Checking only
        // wkDates[0]'s month misses the target whenever the week starts in the tail end of the
        // prior month — e.g. "1st Sunday" of September (Sep 6) falls in the week that starts
        // Aug 31, but Aug 31 is still August, so the old single-month lookup computed August's
        // 1st Sunday instead and never found a match in that week at all.
        let targetDate=null;
        const _nwdMonths=[];
        for(const dt of[wkDates[0],wkDates[6]]){
          if(!_nwdMonths.some(x=>x.y===dt.getFullYear()&&x.m===dt.getMonth()))_nwdMonths.push({y:dt.getFullYear(),m:dt.getMonth()});
        }
        for(const{y,m}of _nwdMonths){
          let count=0;
          for(let day=1;day<=31;day++){
            const d=new Date(y,m,day);if(d.getMonth()!==m)break;
            if(d.getDay()===dow){count++;if(count===n){if(wkDates.some(w=>d2s(w)===d2s(d)))targetDate=d;break;}}
          }
          if(targetDate)break;
        }
        if(!targetDate)return;
        if(r.starting_date){const sd=new Date(r.starting_date+'T00:00:00');if(targetDate<sd)return;}
        date=targetDate;
      }
    } else {
      // weekly, or biweekly/quarterly/biannual/annual — use appears_on_date day of week
      const dow=dayNameToIdx(r.appears_on_date);if(dow<0)return;
      date=getDateForDow(dow,off);if(!date)return;
      const isInterval=cadence==='biweekly'||cadence==='quarterly'||cadence==='biannual'||cadence==='annual';
      // Plain weekly is bounded by the raw starting_date. Interval cadences are bounded by the
      // week-aligned weekDiff<0 check below instead — comparing the raw occurrence date to
      // starting_date here would wrongly exclude the anchor week whenever starting_date falls
      // later in the week than the scheduled weekday (e.g. rule due Monday, starting_date set to
      // a Tuesday in that same week — the anchor week gets skipped and the rule waits a full
      // interval before it ever appears).
      if(!isInterval&&r.starting_date){const sd=new Date(r.starting_date+'T00:00:00');if(date<sd)return;}
      if(isInterval&&r.starting_date){
        const interval=cadence==='quarterly'?13:cadence==='biannual'?26:cadence==='annual'?52:2;
        const sd=new Date(r.starting_date+'T00:00:00');
        const sdDow=(sd.getDay()+6)%7;
        const sdMon=new Date(sd);sdMon.setDate(sd.getDate()-sdDow);sdMon.setHours(0,0,0,0);
        const tgtMon=new Date(wkDates[0]);tgtMon.setHours(0,0,0,0);
        const weekDiff=Math.round((tgtMon-sdMon)/(7*86400000));
        // Allow if there's an explicit override for this week even if off-cycle
        if((weekDiff<0||weekDiff%interval!==0)&&!(r._dateOverrides&&r._dateOverrides[wkKey]&&r._dateOverrides[wkKey]!=='__skip__'))return;
      }
    }

    // Skip tasks manually removed from this week via X button
    if(r._dateOverrides&&r._dateOverrides[wkKey]==='__skip__')return;
    // Check for a per-week date override (from dragging)
    const overrideDate=r._dateOverrides&&r._dateOverrides[wkKey];
    const ds=overrideDate||d2s(date);
    const isDone=r._doneByWk&&r._doneByWk[wkKey];
    const nameOv=r._dateOverrides&&r._dateOverrides['name::'+wkKey];
    const displayName=(nameOv&&nameOv.name)||r.name;
    const _wkNote=(nameOv&&nameOv.notes)||'';
    out.push({id:'rec-virt-'+r.id,name:displayName,category:'Recurring',due_date:ds,done:!!isDone,important:!!r.important,_recId:r.id,_virtual:true,_wkKey:wkKey,_edited:!!(nameOv&&nameOv.name),_wkNote});
  });
  return out;
}
// ── Travel + Birthday virtual tasks ─────────────────────────────────────────
// Travel: shows on start_date AND on any day within the trip (for today's list)
function getTravelTasks(filterDate, onlyStartDate=false){
  // filterDate = 'YYYY-MM-DD' to match, or null to get all upcoming
  // onlyStartDate = true: only include on start_date (for week summary list — show once)
  return st.travel.map(tv=>{
    const sd=tv.start_date?tv.start_date.split('T')[0]:null;
    const ed=tv.end_date?tv.end_date.split('T')[0]:null;
    const label=tv.destination?`${tv.name} → ${tv.destination}`:tv.name;
    return{
      id:'tv-'+tv.id, name:label, category:'Travel',
      due_date:sd, end_date:ed, done:false, travel_mode:tv.travel_mode||null,
      _srcId:tv.id, _srcTable:'travel', _virtual:true, _type:'travel'
    };
  }).filter(t=>{
    if(!t.due_date)return false;
    if(filterDate){
      if(onlyStartDate) return t.due_date===filterDate;
      // Show on start date OR if today is within trip
      if(t.due_date===filterDate)return true;
      if(t.end_date&&filterDate>=t.due_date&&filterDate<=t.end_date)return true;
      return false;
    }
    return true;
  });
}
// Birthday: recurs every year on month/day — always show current + next year's upcoming
function getBirthdayTasks(filterDate){
  const today=tod();
  const curYear=new Date().getFullYear();
  const out=[];
  st.birthdays.forEach(b=>{
    if(!b.birthday)return;
    const parts=b.birthday.split('-');
    // Support MM-DD (2 parts) and YYYY-MM-DD (3 parts)
    const mo=String(parts.length===2?parts[0]:parts[1]).padStart(2,'0');
    const day=String(parts.length===2?parts[1]:parts[2]).padStart(2,'0');
    [curYear,curYear+1].forEach(yr=>{
      const ds=`${yr}-${mo}-${day}`;
      // If filtering for a specific date, only return exact match
      if(filterDate){if(ds===filterDate)out.push(mkBdayTask(b,ds));return;}
      // Otherwise: skip past ones from this year, always include next year's
      if(yr===curYear&&ds<today)return;
      out.push(mkBdayTask(b,ds));
    });
  });
  return filterDate?out:out.sort((a,b2)=>a.due_date.localeCompare(b2.due_date));
}
// Get birthdays in a date range [startDs, endDs] inclusive
function getBirthdaysInRange(startDs,endDs){
  const curYear=new Date().getFullYear();
  const out=[],seen=new Set();
  st.birthdays.forEach(b=>{
    if(!b.birthday)return;
    const parts=b.birthday.split('-');
    const mo=String(parts.length===2?parts[0]:parts[1]).padStart(2,'0');
    const day=String(parts.length===2?parts[1]:parts[2]).padStart(2,'0');
    [curYear,curYear+1].forEach(yr=>{
      const ds=`${yr}-${mo}-${day}`;
      if(ds>=startDs&&ds<=endDs){const key=b.id+'-'+ds;if(!seen.has(key)){seen.add(key);out.push(mkBdayTask(b,ds));}}
    });
  });
  return out;
}
function mkBdayTask(b,ds){
  return{
    id:`bd-${b.id}-${ds}`,
    name:`${b.name}'s Birthday 🎂`,
    category:'Birthday',
    due_date:ds,done:false,
    _srcId:b.id,_srcTable:'birthdays',_virtual:true,_type:'birthday'
  };
}
// ── Holidays: dates fetched from /api/holidays (federal via Nager.Date + computed cultural) ──
// Catalog mirrors functions/api/holidays.js CATALOG — kept in sync manually (no shared modules, see Architecture).
const HOLIDAY_CATALOG=[
  {key:'new_years',name:"New Year's Day",group:'Federal'},
  {key:'mlk',name:'Martin Luther King, Jr. Day',group:'Federal'},
  {key:'presidents',name:'Presidents Day',group:'Federal'},
  {key:'memorial',name:'Memorial Day',group:'Federal'},
  {key:'juneteenth',name:'Juneteenth',group:'Federal'},
  {key:'independence',name:'Independence Day',group:'Federal'},
  {key:'labor',name:'Labor Day',group:'Federal'},
  {key:'columbus',name:'Columbus Day',group:'Federal'},
  {key:'veterans',name:'Veterans Day',group:'Federal'},
  {key:'thanksgiving',name:'Thanksgiving Day',group:'Federal'},
  {key:'christmas',name:'Christmas Day',group:'Federal'},
  {key:'valentines',name:"Valentine's Day",group:'Cultural'},
  {key:'st_patricks',name:"St. Patrick's Day",group:'Cultural'},
  {key:'easter',name:'Easter',group:'Cultural'},
  {key:'cinco_de_mayo',name:'Cinco de Mayo',group:'Cultural'},
  {key:'mothers_day',name:"Mother's Day",group:'Cultural'},
  {key:'fathers_day',name:"Father's Day",group:'Cultural'},
  {key:'halloween',name:'Halloween',group:'Cultural'},
  {key:'nye',name:"New Year's Eve",group:'Cultural'},
];
function _holidayToggles(){try{return JSON.parse(localStorage._holidayToggles||'{}');}catch(e){return{};}}
function isHolidayEnabled(key){return _holidayToggles()[key]!==false;}
function toggleHolidayEnabled(key){const t=_holidayToggles();t[key]=!(t[key]!==false);localStorage._holidayToggles=JSON.stringify(t);}
function _allHolidayEntries(){const out=[];Object.values(st._holidayDates||{}).forEach(arr=>(arr||[]).forEach(h=>out.push(h)));return out;}
function mkHolidayTask(h){
  return{
    id:`hd-${h.key}-${h.date}`,
    name:h.name,
    category:'Holiday',
    due_date:h.date,done:false,
    _srcId:h.key,_virtual:true,_type:'holiday'
  };
}
function getHolidayTasks(filterDate){
  const enabled=_allHolidayEntries().filter(h=>isHolidayEnabled(h.key));
  if(filterDate)return enabled.filter(h=>h.date===filterDate).map(mkHolidayTask);
  return enabled.map(mkHolidayTask).sort((a,b)=>a.due_date.localeCompare(b.due_date));
}
function getHolidaysInRange(startDs,endDs){
  return _allHolidayEntries().filter(h=>isHolidayEnabled(h.key)&&h.date>=startDs&&h.date<=endDs).map(mkHolidayTask);
}
// Fetch current + next year from our cached endpoint (federal dates shift on weekends, so never hardcode)
function _fetchHolidays(){
  try{const c=JSON.parse(localStorage._holidayCache||'null');if(c)st._holidayDates=c;}catch(e){}
  const yr=new Date().getFullYear();
  [yr,yr+1].forEach(y=>{
    fetch('/api/holidays?year='+y,{cache:'no-store'}).then(r=>r.ok?r.json():null).then(d=>{
      if(!d||!d.holidays)return;
      st._holidayDates[y]=d.holidays;
      try{localStorage._holidayCache=JSON.stringify(st._holidayDates);}catch(e){}
      renderAll();
    }).catch(()=>{});
  });
}
// ── Flights (read-only calendar items from the `flights` table) ─────────────
// Rendered through the existing read-only 'holiday' path (no edit/delete/pack buttons, not
// draggable) with Travel colors, so a flight can never trigger a trip action. Only accepted,
// non-cancelled flights show; pending ones live in the review modal (openFlightsModal).
function mkFlightTask(f){
  const ds=String(f.depart_local).slice(0,10);
  const tm=new Date(String(f.depart_local).slice(0,16)).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'});
  return{id:'fl-'+f.id,name:`✈ ${f.flight_number} ${f.origin}→${f.destination} ${tm}`,category:'Travel',
    due_date:ds,done:false,_srcId:f.id,_virtual:true,_type:'holiday',_flight:true,_flPending:f.review_state==='pending'};
}
function _flightsShown(){return(st.flights||[]).filter(f=>(f.review_state==='accepted'||f.review_state==='pending')&&f.status!=='cancelled');}
function getFlightTasks(ds){return _flightsShown().filter(f=>String(f.depart_local).slice(0,10)===ds).map(mkFlightTask);}
function getFlightsInRange(a,b){return _flightsShown().filter(f=>{const d=String(f.depart_local).slice(0,10);return d>=a&&d<=b;}).map(mkFlightTask);}
// Get all virtual extras for a given date string
function getExtrasForDate(ds){
  return[...getTravelTasks(ds),...getBirthdayTasks(ds),...getHolidayTasks(ds),...getFlightTasks(ds)];
}
// Get all virtual extras for a week (used in week summary list)
// Travel shown ONCE (on start date), birthdays once on their day
function getExtrasForWeek(off=0){
  const dates=getWkDates(off);
  const wkDss=dates.map(d=>d2s(d));
  // Travel: show once — on start_date if in week, else on first day of week if trip spans
  const travelItems=st.travel.filter(tv=>{
    const s=tv.start_date?tv.start_date.split('T')[0]:null;
    const e=tv.end_date?tv.end_date.split('T')[0]:s;
    if(!s)return false;
    return s<=wkDss[6]&&(e||s)>=wkDss[0];
  }).map(tv=>{
    const sd=tv.start_date.split('T')[0];
    const ed=tv.end_date?tv.end_date.split('T')[0]:sd;
    const label=tv.destination?`${tv.name} → ${tv.destination}`:tv.name;
    return{id:'tv-'+tv.id,name:label,category:'Travel',due_date:sd,end_date:ed,done:false,travel_mode:tv.travel_mode||null,_virtual:true,_type:'travel'};
  });
  // Include birthdays from 3 days before week start through 3 days after week end
  const bStart=new Date(dates[0]);bStart.setDate(bStart.getDate()-3);
  const bEnd=new Date(dates[6]);bEnd.setDate(bEnd.getDate()+3);
  const bdayItems=getBirthdaysInRange(d2s(bStart),d2s(bEnd));
  const holidayItems=getHolidaysInRange(d2s(bStart),d2s(bEnd));
  return[...travelItems,...bdayItems,...holidayItems,...getFlightsInRange(wkDss[0],wkDss[6])];
}

// Stable key for a given week offset
function getWkKey(off=0){
  const{mon}=getWkBounds(off);return d2s(mon);
}
function dsToWkKey(ds){
  const d=new Date(ds+'T00:00:00'),day=d.getDay(),mon=new Date(d);
  mon.setDate(d.getDate()-(day===0?6:day-1));return d2s(mon);
}

// ── WR recurring rules schedule generation ────────────────────────────────────
// Returns the nth occurrence of `weekday` (0=Sun) in the given year/month.
// nth=-1 means "last".
function getNthWeekday(year,month,nth,weekday){
  if(nth===-1){
    const last=new Date(year,month+1,0);
    let off=last.getDay()-weekday;if(off<0)off+=7;
    return new Date(year,month,last.getDate()-off);
  }
  const first=new Date(year,month,1);
  let off=weekday-first.getDay();if(off<0)off+=7;
  return new Date(year,month,1+off+(nth-1)*7);
}

// Returns true if the wr_recurring_rule fires during week `off`.
function isWRRuleDueThisWeek(rule,off=0){
  if(!rule.is_enabled)return false;
  const cadence=rule.cadence||'weekly';
  const{mon,sun}=getWkBounds(off);
  // An "all future" schedule shift snapshots the pre-shift starting_date into __priorScheds__,
  // keyed by the week it stopped applying (`before`). Past weeks must keep computing due-ness
  // against whichever anchor was actually in effect for them at the time — never the shifted one —
  // so a shift never repaints history (biweekly parity flip, monthly day-of-month, etc).
  let sd=rule.starting_date;
  const _segs=rule._dateOverrides&&rule._dateOverrides.__priorScheds__;
  if(_segs&&_segs.length){
    // Compare week-key strings, not Date objects — `mon` is midnight while `before` is stored/parsed
    // at noon, so a Date comparison wrongly caught the shift's own current week as "still past".
    const _wkNow=d2s(mon);
    let best=null;
    _segs.forEach(s=>{if(_wkNow<s.before&&(!best||s.before<best.before))best=s;});
    if(best)sd=best.starting_date;
  }
  if(cadence==='weekly'||cadence==='other'){
    // Bound to the rule's start week so newly created tasks don't appear in past weeks.
    // Legacy rules with no starting_date stay unbounded (every week), preserving old behavior.
    if(sd){
      const sdd=new Date(sd+'T12:00');
      const sDow=sdd.getDay();const sMon=new Date(sdd);sMon.setDate(sdd.getDate()-(sDow===0?6:sDow-1));sMon.setHours(0,0,0,0);
      if(mon<sMon)return false;
    }
    return true;
  }
  if(cadence==='biweekly'){
    if(!sd)return false;
    const anchor=new Date(sd+'T12:00');
    const aDay=anchor.getDay();
    const aMon=new Date(anchor);aMon.setDate(anchor.getDate()-(aDay===0?6:aDay-1));
    const diffMs=mon-aMon;
    const diffWks=Math.round(diffMs/(7*24*60*60*1000));
    return diffWks%2===0;
  }
  if(cadence==='monthly'){
    if(!sd)return false;
    const anchorDay=new Date(sd+'T12:00').getDate();
    // Check both months that may overlap this Mon–Sun span
    const months=[];
    for(const dt of[mon,sun]){
      if(!months.some(x=>x.y===dt.getFullYear()&&x.m===dt.getMonth()))
        months.push({y:dt.getFullYear(),m:dt.getMonth()});
    }
    for(const{y,m}of months){
      const maxDay=new Date(y,m+1,0).getDate();
      const occ=new Date(y,m,Math.min(anchorDay,maxDay));
      if(occ>=mon&&occ<=sun)return true;
    }
    return false;
  }
  if(cadence==='quarterly'||cadence==='biannual'||cadence==='annual'){
    if(!sd)return false;
    const intervalWks=cadence==='quarterly'?13:cadence==='biannual'?26:52;
    const anchor=new Date(sd+'T12:00');
    const aDay=anchor.getDay();
    const aMon=new Date(anchor);aMon.setDate(anchor.getDate()-(aDay===0?6:aDay-1));
    const diffWks=Math.round((mon-aMon)/(7*24*60*60*1000));
    return diffWks>=0&&diffWks%intervalWks===0;
  }
  return false;
}

// Remove undone move pins for current+future weeks — a leftover pin would keep overriding a
// changed schedule (e.g. day-of-month edited 26→25 but an old pin still shows the 26th).
// Skips ('__skip__') and done weeks stay. Returns removed entries for undo.
function _recClearFuturePins(r){
  const out=[];if(!r._dateOverrides)return out;
  const nowWk=getWkKey(0);
  Object.keys(r._dateOverrides).forEach(k=>{
    if(!/^\d{4}-\d{2}-\d{2}$/.test(k)||k<nowWk)return;
    const v=r._dateOverrides[k];
    if(v==='__skip__')return;
    if(r._doneByWk&&r._doneByWk[k])return;
    out.push({wk:k,val:v});delete r._dateOverrides[k];
  });
  return out;
}

// Sort: overdue→important→rest, done last
function sortTasks(tasks){
  return [...tasks].sort((a,b)=>{
    if(a.done&&!b.done)return 1;if(!a.done&&b.done)return -1;
    const aO=isOv(a.due_date)&&!a.done,bO=isOv(b.due_date)&&!b.done;
    if(aO&&!bO)return -1;if(!aO&&bO)return 1;
    const aI=a.important&&!a.done,bI=b.important&&!b.done;
    if(aI&&!bI)return -1;if(!aI&&bI)return 1;
    return(a.due_date||'z').localeCompare(b.due_date||'z');
  });
}

// ── Remove linked TB blocks when task moves off a date ──────────────────────────
function removeTBBlocksForDate(ds, opts={}){
  // opts: {taskId, recId, shopId, oldDs}
  const fromDs=opts.oldDs||d2s(new Date());
  if(ds===fromDs)return; // moved to same day — don't remove
  if(opts.taskId){
    const removed=st.blocks.filter(b=>String(b.taskId)===String(opts.taskId)&&b.ds===fromDs);
    removed.forEach(b=>sbDeleteBlock(b.id));
    st.blocks=st.blocks.filter(b=>!(String(b.taskId)===String(opts.taskId)&&b.ds===fromDs));
  }
  if(opts.recId){
    const removedRec=st.blocks.filter(b=>b.recId&&String(b.recId)===String(opts.recId)&&b.ds===fromDs);
    removedRec.forEach(b=>sbDeleteBlock(b.id));
    st.blocks=st.blocks.filter(b=>!(b.recId&&String(b.recId)===String(opts.recId)&&b.ds===fromDs));
  }
  // shopping items: match by shopId
  if(opts.shopId){
    const removedShop=st.blocks.filter(b=>b.shopId&&String(b.shopId)===String(opts.shopId)&&b.ds===fromDs);
    removedShop.forEach(b=>sbDeleteBlock(b.id));
    st.blocks=st.blocks.filter(b=>!(b.shopId&&String(b.shopId)===String(opts.shopId)&&b.ds===fromDs));
  }
  save();
  if(document.getElementById('tbGrid'))renderDayTB();
}

// ── Undo / Redo ───────────────────────────────────────────────────────────────
// Each entry: {undoFn, redoFn, msg}
// pushUndo(undoFn, msg) - called by actions
// Before calling undoFn, we snapshot state so redoFn can restore it
let redoStack=[];

function _stateSnap(){
  return{
    tasks:JSON.parse(JSON.stringify(st.tasks)),
    recurring:JSON.parse(JSON.stringify(st.recurring)),
    shopping:JSON.parse(JSON.stringify(st.shopping)),
    travel:JSON.parse(JSON.stringify(st.travel)),
    birthdays:JSON.parse(JSON.stringify(st.birthdays)),
    blocks:JSON.parse(JSON.stringify(st.blocks||[])),
    wrRules:JSON.parse(JSON.stringify(st.wrRules||[])),
    wrOverrides:JSON.parse(JSON.stringify(st.wrOverrides||[])),
    autoTBOverrides:JSON.parse(JSON.stringify(st.autoTBOverrides||[])),
    pupSessions:JSON.parse(JSON.stringify(st.pupSessions||[])),
    pup_skills:JSON.parse(JSON.stringify(st.pup_skills||[])),
    pupWeeklyFocus:JSON.parse(JSON.stringify(st.pupWeeklyFocus||[])),
    videos:JSON.parse(JSON.stringify(st.videos||[])),
    // Video day/step scheduling lives in localStorage, not `st` — redo's generic state restore
    // would otherwise silently skip it, leaving a moved video (or video step) stuck undone.
    _vidStepDayMap:typeof _vidStepDayMap==='function'?_vidStepDayMap():null,
    _vidDayMap:typeof _vidDayMap==='function'?_vidDayMap():null,
    // Manual Today-list/weekly-cal day order (drag-reorder) — also localStorage, same reasoning.
    _dayOrder:typeof _dayOrder==='function'?_dayOrder():null
  };
}

function _stateRestore(snap){
  st.tasks=snap.tasks;
  st.recurring=snap.recurring;
  st.shopping=snap.shopping;
  st.travel=snap.travel;
  st.birthdays=snap.birthdays;
  st.blocks=snap.blocks;
  if(snap.wrRules)st.wrRules=snap.wrRules;
  if(snap.wrOverrides)st.wrOverrides=snap.wrOverrides;
  if(snap.autoTBOverrides)st.autoTBOverrides=snap.autoTBOverrides;
  if(snap.pupSessions)st.pupSessions=snap.pupSessions;
  if(snap.pup_skills)st.pup_skills=snap.pup_skills;
  if(snap.pupWeeklyFocus)st.pupWeeklyFocus=snap.pupWeeklyFocus;
  if(snap.videos)st.videos=snap.videos;
  if(snap._vidStepDayMap&&typeof _vidStepDayMapSet==='function')_vidStepDayMapSet(snap._vidStepDayMap);
  if(snap._vidDayMap&&typeof _vidDayMapSet==='function')_vidDayMapSet(snap._vidDayMap);
  if(snap._dayOrder&&typeof _dayOrderSet==='function')_dayOrderSet(snap._dayOrder);
  save();
  renderAll();
  renderPupSkillsHighlight();
  renderHabitsHighlight();
  if(document.getElementById('tbGrid'))renderDayTB();
  renderWkCal();renderRecOv();renderWeeklyPage();
  if(typeof renderVideosPageKeepScroll==='function'&&document.getElementById('videosContent'))renderVideosPageKeepScroll();
}

function pushUndo(fn,msg,onExpire){
  // New action clears redo history
  redoStack=[];
  // Snapshot state NOW (before the undo fn runs) so we can redo later
  const snapBeforeUndo=_stateSnap();
  undoStack.push({fn,msg,onExpire,snapBeforeUndo});
  _showUndoToast(msg||'Action done');
  if(undoTimer)clearTimeout(undoTimer);
  undoTimer=setTimeout(()=>{
    document.getElementById('undoToast').classList.remove('show');
    const top=undoStack[undoStack.length-1];
    if(top&&top.onExpire)top.onExpire();
  },4000);
}

function showToast(msg,color,duration){
  // Create a temporary error toast
  let t=document.getElementById('errToast');
  if(!t){t=document.createElement('div');t.id='errToast';t.style.cssText='position:fixed;bottom:56px;left:50%;transform:translateX(-50%) translateY(60px);background:#ef4444;color:#fff;font-size:11px;font-weight:600;padding:7px 14px;border-radius:20px;box-shadow:0 4px 16px rgba(0,0,0,.2);transition:transform .22s ease,opacity .22s ease;opacity:0;z-index:901;white-space:nowrap';document.body.appendChild(t);}
  t.textContent=msg;
  if(color)t.style.background=color;
  t.style.transform='translateX(-50%) translateY(0)';t.style.opacity='1';
  clearTimeout(t._timer);
  t._timer=setTimeout(()=>{t.style.transform='translateX(-50%) translateY(60px)';t.style.opacity='0';},duration||3000);
}
function _showUndoToast(msg){
  const toast=document.getElementById('undoToast');
  document.getElementById('undoMsg').textContent=msg;
  const rb=document.getElementById('redoBtn');
  if(rb)rb.style.display='none';
  toast.classList.add('show');
}

function _showRedoToast(msg){
  const toast=document.getElementById('undoToast');
  document.getElementById('undoMsg').textContent='Redone: '+msg;
  const rb=document.getElementById('redoBtn');
  if(rb)rb.style.display='none';
  toast.classList.add('show');
  if(undoTimer)clearTimeout(undoTimer);
  undoTimer=setTimeout(()=>toast.classList.remove('show'),4000);
}

function _showUndoDoneToast(msg){
  const toast=document.getElementById('undoToast');
  document.getElementById('undoMsg').textContent='Undone: '+msg;
  const rb=document.getElementById('redoBtn');
  if(rb)rb.style.display='none';
  toast.classList.add('show');
  if(undoTimer)clearTimeout(undoTimer);
  undoTimer=setTimeout(()=>toast.classList.remove('show'),4000);
}

// Flash overview rows changed by undo/redo
// Diff strips transient state: flash/check animations + selection styling (sel-row class
// and --sel-* inline props are applied async via requestAnimationFrame, so they'd show
// as a false diff on every selected row otherwise)
function _rowDiffHtml(el){
  return el.outerHTML
    .replace(/ ?(undo-flash|just-done|chk-pop|sel-row)/g,'')
    .replace(/--sel-[\w-]*:[^;"]*;?\s*/g,'');
}
// Key by container + id: the same task renders in multiple lists (todList, wkList, …)
// with identical element ids but different markup — keying by id alone makes them
// overwrite each other in the map and false-flash on every undo
function _rowKey(el){
  const c=el.parentElement?el.parentElement.closest('[id]'):null;
  return(c?c.id:'')+'::'+el.id;
}
function _rowSnapMap(){
  const m=new Map();
  document.querySelectorAll('#page-overview .ti[id]').forEach(el=>m.set(_rowKey(el),_rowDiffHtml(el)));
  return m;
}
function _flashChangedRows(before){
  document.querySelectorAll('#page-overview .ti[id]').forEach(el=>{
    if(before.get(_rowKey(el))!==_rowDiffHtml(el)){
      el.classList.add('undo-flash');
      setTimeout(()=>el.classList.remove('undo-flash'),900);
    }
  });
}
function doUndo(){
  if(!undoStack.length)return;
  const entry=undoStack.pop();
  const _rowsBefore=_rowSnapMap();
  // Snapshot state right before undo so redo can restore to this point
  const snapAfterUndo=entry.snapBeforeUndo; // this IS the pre-undo state
  const snapForRedo=_stateSnap(); // current state = what redo should restore to... wait, that's wrong
  // Actually: snapBeforeUndo = state before the action happened = what undo restores to
  // redoFn should restore to the state BEFORE we called doUndo = current state right now
  const currentSnap=_stateSnap();
  entry.fn();
  _flashChangedRows(_rowsBefore);
  redoStack.push({snap:currentSnap,msg:entry.msg});
  _showUndoDoneToast(entry.msg||'Action');
}

function _syncRedoDiff(before,after){
  const ps=[];
  const bT=before.tasks||[],aT=after.tasks||[];
  for(const t of aT){
    const p=bT.find(x=>String(x.id)===String(t.id));
    if(!p){ps.push(sbReq('POST','tasks',{name:t.name,category:t.category,due_date:t.due_date,done:t.done,important:t.important}));continue;}
    const ch={};
    if(t.due_date!==p.due_date)ch.due_date=t.due_date;
    if(t.done!==p.done)ch.done=t.done;
    if(t.category!==p.category)ch.category=t.category;
    if(t.important!==p.important)ch.important=t.important;
    if(Object.keys(ch).length)ps.push(sbReq('PATCH','tasks',ch,`?id=eq.${t.id}`));
  }
  for(const t of bT){if(!aT.find(x=>String(x.id)===String(t.id)))ps.push(sbReq('DELETE','tasks',null,`?id=eq.${t.id}`));}
  const bR=before.recurring||[],aR=after.recurring||[];
  for(const r of aR){
    const p=bR.find(x=>String(x.id)===String(r.id));
    if(p&&JSON.stringify(r._dateOverrides)!==JSON.stringify(p._dateOverrides))ps.push(sbReq('PATCH','wr_recurring_rules',{date_overrides:r._dateOverrides},recQs(r.id)));
  }
  const bWR=before.wrRules||[],aWR=after.wrRules||[];
  for(const r of aWR){
    const p=bWR.find(x=>String(x.id)===String(r.id));
    if(p&&JSON.stringify(r._dateOverrides)!==JSON.stringify(p._dateOverrides))ps.push(sbReqSilent('PATCH','wr_recurring_rules',{date_overrides:r._dateOverrides},`?id=eq.${r.id}`));
  }
  const bWO=before.wrOverrides||[],aWO=after.wrOverrides||[];
  for(const o of aWO){
    const p=bWO.find(x=>String(x.id)===String(o.id));
    if(!p)ps.push(sbReqSilent('POST','wr_recurring_overrides',o,''));
    else if(JSON.stringify(o)!==JSON.stringify(p))ps.push(sbReqSilent('PATCH','wr_recurring_overrides',o,`?id=eq.${o.id}`));
  }
  for(const o of bWO){if(!aWO.find(x=>String(x.id)===String(o.id)))ps.push(sbReqSilent('DELETE','wr_recurring_overrides',null,`?id=eq.${o.id}`));}
  const bS=before.shopping||[],aS=after.shopping||[];
  for(const s of aS){
    const p=bS.find(x=>String(x.id)===String(s.id));
    if(p&&s.due_date!==p.due_date)ps.push(sbReqNullable('PATCH','shopping_list',{due_date:s.due_date},`?id=eq.${s.id}`));
  }
  const bV=before.travel||[],aV=after.travel||[];
  for(const tv of aV){
    const p=bV.find(x=>String(x.id)===String(tv.id));
    if(p&&(tv.start_date!==p.start_date||tv.end_date!==p.end_date))ps.push(sbReq('PATCH','travel',{start_date:tv.start_date,end_date:tv.end_date},`?id=eq.${tv.id}`));
  }
  const bB=before.blocks||[],aB=after.blocks||[];
  for(const b of aB){
    const p=bB.find(x=>String(x.id)===String(b.id));
    if(!p){ps.push(sbSaveBlock(b));continue;}
    if(b.sm!==p.sm||b.dur!==p.dur)ps.push(sbSaveBlock(b));
  }
  for(const b of bB){if(!aB.find(x=>String(x.id)===String(b.id)))ps.push(sbDeleteBlock(b.id));}
  const bAO=before.autoTBOverrides||[],aAO=after.autoTBOverrides||[];
  for(const o of aAO){
    const p=bAO.find(x=>String(x.id)===String(o.id));
    if(!p){ps.push(sbReqSilent('POST','auto_timeblock_overrides',{base_id:o.base_id,date:o.date,start_time:o.start_time,end_time:o.end_time},''));continue;}
    if(o.start_time!==p.start_time||o.end_time!==p.end_time)ps.push(sbReqSilent('PATCH','auto_timeblock_overrides',{start_time:o.start_time,end_time:o.end_time},`?id=eq.${o.id}`));
  }
  for(const o of bAO){if(!aAO.find(x=>String(x.id)===String(o.id)))ps.push(sbReqSilent('DELETE','auto_timeblock_overrides',null,`?id=eq.${o.id}`));}
  const bPS=before.pupSessions||[],aPS=after.pupSessions||[];
  for(const s of aPS){
    const p=bPS.find(x=>String(x.id)===String(s.id));
    if(!p){ps.push(sbReqSilent('POST','pup_skill_sessions',{skill_id:s.skill_id,day_date:s.day_date,done:s.done},''));continue;}
    const ch={};if(s.done!==p.done)ch.done=s.done;if(s.day_date!==p.day_date)ch.day_date=s.day_date;if(Object.keys(ch).length)ps.push(sbReqSilent('PATCH','pup_skill_sessions',ch,`?id=eq.${s.id}`));
  }
  for(const s of bPS){if(!aPS.find(x=>String(x.id)===String(s.id)))ps.push(sbReqSilent('DELETE','pup_skill_sessions',null,`?id=eq.${s.id}`));}
  const bPK=before.pup_skills||[],aPK=after.pup_skills||[];
  for(const s of aPK){
    const p=bPK.find(x=>String(x.id)===String(s.id));if(!p)continue;
    const ch={};
    const fields=['skill','pup','category','level','stage','focus','next_step','word','signal','comments','skill_order'];
    fields.forEach(f=>{if(String(s[f]??'')!==String(p[f]??''))ch[f]=s[f]??null;});
    if(Object.keys(ch).length)ps.push(sbReqSilent('PATCH','pup_skills',ch,`?id=eq.${s.id}`));
  }
  const bV2=before.videos||[],aV2=after.videos||[];
  const vidFields=['title','topic','status','post_date','duration_minutes','video_type','big_video_id','vid_order',
    'step_build','step_vo','step_film','step_cut','step_thumbnail','step_description','step_tableau_public','step_upload_tableau'];
  for(const v of aV2){
    const p=bV2.find(x=>String(x.id)===String(v.id));if(!p)continue;
    const ch={};
    vidFields.forEach(f=>{if(String(v[f]??'')!==String(p[f]??''))ch[f]=v[f]??null;});
    if(Object.keys(ch).length)ps.push(sbReqSilent('PATCH','videos',ch,`?id=eq.${v.id}`));
  }
  return Promise.all(ps);
}
async function doRedo(){
  if(!redoStack.length)return;
  const{snap,msg}=redoStack.pop();
  const beforeRedo=_stateSnap();
  const _rowsBefore=_rowSnapMap();
  _stateRestore(snap);
  _flashChangedRows(_rowsBefore);
  await _syncRedoDiff(beforeRedo,snap);
  // undo-after-redo must also patch DB back to pre-redo state
  undoStack.push({fn:()=>{_stateRestore(beforeRedo);_syncRedoDiff(snap,beforeRedo);},msg,snapBeforeUndo:beforeRedo});
  _showRedoToast(msg||'Action');
}
let _lastPPress=0,_pNavTimer=null,_lastVPress=0,_vNavTimer=null,_lastGPress=0,_gNavTimer=null;
document.addEventListener('keydown',e=>{
  if((e.metaKey||e.ctrlKey)&&e.key==='a'){const _ael=document.activeElement;const _isInput=_ael&&(_ael.tagName==='INPUT'||_ael.tagName==='TEXTAREA');if(!_isInput)e.preventDefault();return;}
  if((e.metaKey||e.ctrlKey)&&e.key==='z'){
    const _ael=document.activeElement;
    const _isInput=_ael&&(_ael.tagName==='INPUT'||_ael.tagName==='TEXTAREA'||_ael.tagName==='SELECT');
    const _focusedInput=_isInput&&!_ael.closest('.overlay:not(.open)');
    if(_focusedInput)return;
    e.preventDefault();
    const _onPupsZ=document.getElementById('page-pups')?.classList.contains('active');
    if(_onPupsZ){if(e.shiftKey){pupRedo();}else{pupUndo();}return;}
    const _onRecZ=document.getElementById('page-recipes')?.classList.contains('active');
    if(_onRecZ){if(e.shiftKey){recRedo();}else{recUndo();}return;}
    const _onBdayZ=document.getElementById('page-birthdays')?.classList.contains('active');
    if(_onBdayZ){if(e.shiftKey){bdayRedo();}else{bdayUndo();}return;}
    if(e.shiftKey){doRedo();}else{doUndo();}
    return;
  }
  if(e.key==='Escape'){const _mWasOpen=document.getElementById('mModal').classList.contains('open');const _recMoWasOpen=document.getElementById('recMoModal')?.classList.contains('open');const _bgModals=['mModal','recMoModal'];const _fgOpen=document.querySelectorAll('.overlay.open:not(#mModal):not(#recMoModal)');const _qaIsOpen=document.getElementById('qaPopup').classList.contains('open');if(_fgOpen.length||_qaIsOpen){_fgOpen.forEach(o=>o.classList.remove('open'));}else{document.querySelectorAll('.overlay.open').forEach(o=>o.classList.remove('open'));if(_mWasOpen)document.activeElement?.blur();}closeQA();const pfp=document.getElementById('pupFilterPop');if(pfp)pfp.classList.remove('pfopen');const rfp=document.getElementById('recFilterPop');if(rfp)rfp.classList.remove('rfopen');hidePupCtx();hidePupTip();hideBdayCtx();hideRecCtx();closeRecSidePanel();}
  if(document.getElementById('page-pups')?.classList.contains('active')&&!document.querySelector('input:focus,textarea:focus,select:focus,.overlay.open')){
    if((e.key==='ArrowUp'||e.key==='ArrowDown')&&_selSkillKeys?.size&&!_pupSortCol){e.preventDefault();pupMoveSelected(e.key==='ArrowUp'?-1:1);return;}
    if((e.key==='Delete'||e.key==='Backspace')&&_selSkillKeys?.size){e.preventDefault();const first=[..._selSkillKeys][0];if(first)deletePupGroup(first);return;}
  }
  if(document.getElementById('page-recipes')?.classList.contains('active')&&!document.querySelector('input:focus,textarea:focus,select:focus')){
    if((e.key==='Delete'||e.key==='Backspace')&&_selRecIds.size){e.preventDefault();recCtxDelete();return;}
    if((e.metaKey||e.ctrlKey)&&e.key==='c'&&_selRecIds.size){
      _copiedRecs=st.recipes.filter(r=>_selRecIds.has(String(r.id))).map(r=>({...r}));
      showToast(`Copied ${_copiedRecs.length}`,'#f59e0b',1200);return;
    }
    if((e.metaKey||e.ctrlKey)&&e.key==='v'&&_copiedRecs.length){
      e.preventDefault();
      recSnapshot();
      (async()=>{
        for(const r of _copiedRecs){
          const copy={...r,id:'l-'+Date.now(),name:r.name+' (copy)'};
          st.recipes.push(copy);
          const fields=_recFields(copy);
          const sv=await sbReq('POST','recipes',fields);
          if(sv&&sv[0]){const i=st.recipes.findIndex(x=>x.id===copy.id);if(i>-1)st.recipes[i]=sv[0];}
        }
        save();renderRecipeTable();
      })();
      return;
    }
  }
  // Birthdays page shortcuts
  if(document.getElementById('page-birthdays')?.classList.contains('active')&&!document.querySelector('input:focus,textarea:focus,select:focus')){
    if((e.key==='Delete'||e.key==='Backspace')&&_bdaySelIds.size){e.preventDefault();bdayCtxDelete();return;}
    if((e.metaKey||e.ctrlKey)&&e.key==='c'&&_bdaySelIds.size){
      _copiedBdays=st.birthdays.filter(b=>_bdaySelIds.has(String(b.id))).map(b=>({...b}));
      showToast(`Copied ${_copiedBdays.length}`,'#f97316',1200);return;
    }
    if((e.metaKey||e.ctrlKey)&&e.key==='v'&&_copiedBdays.length){
      e.preventDefault();
      (async()=>{
        bdaySnapshot();
        for(const b of _copiedBdays){
          const copy={...b,id:'l-'+Date.now(),name:b.name+' (copy)'};
          st.birthdays.push(copy);
          const sv=await sbReq('POST','birthdays',{name:copy.name,birthday:copy.birthday,...(copy.present_ideas?{present_ideas:copy.present_ideas}:{})});
          if(sv&&sv[0]){const i=st.birthdays.findIndex(x=>x.id===copy.id);if(i>-1)st.birthdays[i]=sv[0];}
        }
        save();renderAll();renderBdayPage();
      })();
      return;
    }
  }
  if((e.key==='Delete'||e.key==='Backspace')&&selAtbId&&selAtbDs&&!document.querySelector('input:focus,textarea:focus')){
    const atb=getAutoTBForDate(selAtbDs).find(a=>a._atbId===selAtbId);
    if(atb){e.preventDefault();delAutoTBForDay(selAtbId,selAtbDs,atb._ovId);}
  }
  if(e.key===' '&&!document.querySelector('input:focus,textarea:focus,select:focus,[contenteditable]:focus')&&document.getElementById('mModal').classList.contains('open')){e.preventDefault();closeMod('mModal');}
  if(e.key===' '&&!document.querySelector('input:focus,textarea:focus,select:focus,[contenteditable]:focus')&&document.getElementById('recMoModal').classList.contains('open')){e.preventDefault();closeMod('recMoModal');}
  if((e.metaKey||e.ctrlKey)&&e.key==='i'){
    const _tImp=document.getElementById('tImp');const _qaImp=document.getElementById('qaImp');
    if(_tImp&&document.getElementById('tModal').classList.contains('open')){e.preventDefault();_tImp.checked=!_tImp.checked;}
    else if(_qaImp&&document.getElementById('qaPopup').classList.contains('open')){e.preventDefault();_qaImp.checked=!_qaImp.checked;}
    else if(selectedTasks.size){
      e.preventDefault();
      const undos=[];
      for(const sid of selectedTasks){
        const t=st.tasks.find(x=>String(x.id)===sid);
        if(t){const prev=!!t.important;t.important=!prev;sbReqNullable('PATCH','tasks',{important:t.important},`?id=eq.${t.id}`);undos.push(()=>{t.important=prev;sbReqNullable('PATCH','tasks',{important:prev},`?id=eq.${t.id}`);});continue;}
        // Recurring
        const recId=sid.startsWith('rec-virt-')?sid.replace('rec-virt-',''):sid.startsWith('wrec-')?sid.replace('wrec-',''):null;
        if(recId){const r=st.recurring.find(x=>String(x.id)===recId);if(r){const prev=!!r.important;r.important=!prev;sbReqSilent('PATCH','wr_recurring_rules',{important:r.important},`?id=eq.${recId}`);undos.push(()=>{r.important=prev;sbReqSilent('PATCH','wr_recurring_rules',{important:prev},`?id=eq.${recId}`);});continue;}}
        // WR rule
        const wrId=sid.startsWith('wrrule-virt-')?sid.replace('wrrule-virt-',''):sid.startsWith('wrrule-')?sid.replace('wrrule-',''):null;
        if(wrId){const r=st.wrRules.find(x=>String(x.id)===wrId);if(r){const prev=!!r.important;r.important=!prev;sbReqSilent('PATCH','wr_recurring_rules',{important:r.important},`?id=eq.${wrId}`);undos.push(()=>{r.important=prev;sbReqSilent('PATCH','wr_recurring_rules',{important:prev},`?id=eq.${wrId}`);});continue;}}
        // Shopping
        if(sid.startsWith('shop-cal-')){const shopId=sid.replace('shop-cal-','');const s=st.shopping.find(x=>String(x.id)===shopId);if(s){const prev=!!s.important;s.important=!prev;sbReqNullable('PATCH','shopping_list',{important:s.important},`?id=eq.${shopId}`);undos.push(()=>{s.important=prev;sbReqNullable('PATCH','shopping_list',{important:prev},`?id=eq.${shopId}`);});continue;}}
      }
      save();renderAll();if(document.getElementById('tbGrid'))renderDayTB();
      pushUndo(()=>{undos.forEach(fn=>fn());save();renderAll();if(document.getElementById('tbGrid'))renderDayTB();},'Toggled important');
    }
  }
  if(e.key==='Enter'&&!e.metaKey&&!e.ctrlKey){
    const qa=document.getElementById('qaPopup');
    if(qa.classList.contains('open')){e.preventDefault();submitQA();return;}
    if(document.activeElement?.tagName==='TEXTAREA') return;
    if(document.getElementById('tModal').classList.contains('open')){e.preventDefault();saveTModal();}
    else if(document.getElementById('shopEditModal').classList.contains('open')){e.preventDefault();saveShopEdit();}
    else if(document.getElementById('recEditModal').classList.contains('open')){e.preventDefault();saveRecEdit();}
    else if(document.getElementById('recModal').classList.contains('open')){e.preventDefault();saveRecModal();}
    else if(document.getElementById('bModal').classList.contains('open')){e.preventDefault();saveBlock();}
    else if(document.getElementById('mModal').classList.contains('open')&&!document.querySelector('input:focus,textarea:focus')){e.preventDefault();closeMod('mModal');document.activeElement?.blur();}
    else if(document.getElementById('recMoModal').classList.contains('open')&&!document.querySelector('input:focus,textarea:focus')&&!selectedTasks.size){e.preventDefault();closeMod('recMoModal');document.activeElement?.blur();}
  }
  if(e.key==='Enter'&&(e.metaKey||e.ctrlKey)){
    e.preventDefault();
    const qa=document.getElementById('qaPopup');
    if(qa.classList.contains('open')){submitQA();return;}
    if(document.getElementById('tModal').classList.contains('open')){saveTModal();}
    else if(document.getElementById('shopEditModal').classList.contains('open')){saveShopEdit();}
    else if(document.getElementById('recEditModal').classList.contains('open')){saveRecEdit();}
    else if(document.getElementById('recModal').classList.contains('open')){saveRecModal();}
    else if(document.getElementById('bModal').classList.contains('open')){saveBlock();}
    else if(document.getElementById('mModal').classList.contains('open')){closeMod('mModal');document.activeElement?.blur();}
    else if(document.getElementById('recMoModal').classList.contains('open')&&!selectedTasks.size){closeMod('recMoModal');document.activeElement?.blur();}
  }
  if(e.key==='Tab'&&!e.metaKey&&!e.ctrlKey&&activePg==='overview'&&document.getElementById('tbGrid')&&!document.querySelector('input:focus,textarea:focus,select:focus,[contenteditable="true"]:focus')&&!document.querySelector('.overlay.open')&&!document.getElementById('qaPopup')?.classList.contains('open')&&!window._tbEditing){
    e.preventDefault();if(typeof _tbTabCycle==='function')_tbTabCycle(e.shiftKey);return;
  }
  if(e.key==='o'&&!e.metaKey&&!e.ctrlKey&&!document.querySelector('input:focus,textarea:focus,select:focus,[contenteditable="true"]:focus')&&!document.querySelector('.overlay.open')){
    e.preventDefault();showPage('overview');
  }
  // C = Cinema (bare key, same pattern as b/p/f/h/l page toggles)
  if(e.key==='c'&&!e.metaKey&&!e.ctrlKey&&!document.querySelector('input:focus,textarea:focus,select:focus,[contenteditable="true"]:focus')&&!document.querySelector('.overlay.open')){
    e.preventDefault();if(activePg==='cinema')showPage('overview');else showPage('cinema');
  }
  if(e.key==='v'&&!e.metaKey&&!e.ctrlKey&&!document.querySelector('input:focus,textarea:focus,select:focus,[contenteditable="true"]:focus')&&!document.querySelector('.overlay.open')){
    e.preventDefault();
    const now=Date.now();
    if(_lastVPress&&now-_lastVPress<350){
      _lastVPress=0;if(_vNavTimer){clearTimeout(_vNavTimer);_vNavTimer=null;}
      if(activePg==='videos')showPage('overview');else showPage('videos');
    } else {
      _lastVPress=now;
      _vNavTimer=setTimeout(()=>{_vNavTimer=null;
        if(activePg!=='overview')showPage('overview');
        setTimeout(()=>{if(typeof closeAutoTBManager==='function')closeAutoTBManager();if(typeof toggleVidOvMenu==='function')toggleVidOvMenu();},activePg==='overview'?0:100);
      },350);
    }
  }
  if(e.key==='p'&&!e.metaKey&&!e.ctrlKey&&!document.querySelector('input:focus,textarea:focus,select:focus,[contenteditable="true"]:focus')&&!document.querySelector('.overlay.open')){
    e.preventDefault();
    // p = pups (toggle); pp (double-press within 350ms) = principles (toggle) — same pattern as v / vv
    const now=Date.now();
    if(_lastPPress&&now-_lastPPress<350){
      _lastPPress=0;if(_pNavTimer){clearTimeout(_pNavTimer);_pNavTimer=null;}
      if(activePg==='principles')showPage('overview');else showPage('principles');
    } else {
      _lastPPress=now;
      _pNavTimer=setTimeout(()=>{_pNavTimer=null;if(activePg==='pups')showPage('overview');else showPage('pups');},350);
    }
  }
  if(e.key==='f'&&!e.metaKey&&!e.ctrlKey&&!document.querySelector('input:focus,textarea:focus,select:focus,[contenteditable="true"]:focus')&&!document.querySelector('.overlay.open')){
    e.preventDefault();if(activePg==='finance')showPage('overview');else showPage('finance');
  }
  if(e.key==='h'&&!e.metaKey&&!e.ctrlKey&&!document.querySelector('input:focus,textarea:focus,select:focus,[contenteditable="true"]:focus')&&!document.querySelector('.overlay.open')&&!(typeof _sKeyTimer!=='undefined'&&_sKeyTimer)){
    e.preventDefault();if(activePg==='habits')showPage('overview');else showPage('habits');
  }
  // B = birthdays (skip if video popup is open — it uses B for adding a "Big" video)
  if(e.key==='b'&&!e.metaKey&&!e.ctrlKey&&!document.querySelector('input:focus,textarea:focus,select:focus,[contenteditable="true"]:focus')&&!document.querySelector('.overlay.open')){
    const _vpB=document.getElementById('vidOvPanel');
    if(!(_vpB&&_vpB.style.display==='block')){e.preventDefault();if(activePg==='birthdays')showPage('overview');else showPage('birthdays');}
  }
  // GG to close help overlay when open
  if(e.key==='g'&&!e.metaKey&&!e.ctrlKey&&!document.querySelector('input:focus,textarea:focus,select:focus,[contenteditable="true"]:focus')&&document.getElementById('helpOverlay').classList.contains('open')){
    const now=Date.now();
    if(_lastGPress&&now-_lastGPress<400){_lastGPress=0;e.preventDefault();e.stopImmediatePropagation();closeMod('helpOverlay');return;}
    _lastGPress=now;e.preventDefault();e.stopImmediatePropagation();return;
  }
  // G = grid lines (handled in index.html), GG = help overlay
  if(e.key==='g'&&!e.metaKey&&!e.ctrlKey&&!document.querySelector('input:focus,textarea:focus,select:focus,[contenteditable="true"]:focus')&&!document.querySelector('.overlay.open')){
    const now=Date.now();
    if(_lastGPress&&now-_lastGPress<400){
      _lastGPress=0;
      // Remove grid if first G toggled it on, stop index.html grid handler
      const ov=document.getElementById('_dbgGrid');if(ov)ov.remove();
      e.preventDefault();e.stopImmediatePropagation();_showHelpOverlay();return;
    }
    _lastGPress=now;
  }
  // L = style guide
  const _vPanel=document.getElementById('vidOvPanel');
  if(e.key==='l'&&!e.metaKey&&!e.ctrlKey&&!document.querySelector('input:focus,textarea:focus,select:focus,[contenteditable="true"]:focus')&&!document.querySelector('.overlay.open')&&!(_vPanel&&_vPanel.style.display==='block')){
    e.preventDefault();if(activePg==='guide')showPage('overview');else showPage('guide');return;
  }
  // No `.overlay.open` gate at all (2026-10-16, widened from an earlier `:not(#mModal)` carve-out
  // that only fixed Month view specifically — reported again for the Weekly Reset card's OWN Month
  // button/recMoModal, and explicit request not to keep whack-a-moling this modal by modal: "make
  // sure d can be accessed anywhere after any action i dont want to have to catch these one by
  // one"). Checked every overlay/modal in the codebase for a conflicting 'd'-key binding — none
  // exists anywhere, so there was never a real conflict to guard against; the blanket block (and
  // then the single-modal carve-out) was overly cautious "just in case," not protecting anything
  // real. The `input:focus,textarea:focus,select:focus,[contenteditable="true"]:focus` check below
  // is the actually-correct scope for this shortcut — block only while genuinely typing, not
  // "whenever some modal happens to be open." If a real conflict ever surfaces in some modal, add
  // a targeted check for THAT modal's own state, not a blanket `.overlay.open` reintroduction.
  if(e.key==='d'&&!e.metaKey&&!e.ctrlKey&&!document.querySelector('input:focus,textarea:focus,select:focus,[contenteditable="true"]:focus')){
    e.preventDefault();if(typeof toggleDark==='function')toggleDark();
  }
  // M to toggle month view on overview (skip if video popup is open — it uses M for its own calendar)
  if(e.key==='m'&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&!document.querySelector('input:focus,textarea:focus,select:focus,[contenteditable="true"]:focus')){
    const _vp=document.getElementById('vidOvPanel');
    if(_vp&&_vp.style.display==='block')return;
    if(document.getElementById('mModal').classList.contains('open')){e.preventDefault();closeMod('mModal');return;}
    if(activePg==='overview'&&!document.querySelector('.overlay.open')){e.preventDefault();openMModal();return;}
  }
  // T inside Month view / Recurring Tasks month view = jump to this week
  if(e.key==='t'&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&!document.querySelector('input:focus,textarea:focus,select:focus,[contenteditable="true"]:focus')){
    if(document.getElementById('mModal')?.classList.contains('open')){e.preventDefault();moGoToday();return;}
    if(document.getElementById('recMoModal')?.classList.contains('open')){e.preventDefault();scrollRecMoToday();return;}
  }
  // F/O inside Month view = toggle Filters / Objectives side panels
  if(e.key==='f'&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&!document.querySelector('input:focus,textarea:focus,select:focus,[contenteditable="true"]:focus')&&document.getElementById('mModal')?.classList.contains('open')){e.preventDefault();toggleMoFilter();return;}
  if(e.key==='o'&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&!document.querySelector('input:focus,textarea:focus,select:focus,[contenteditable="true"]:focus')&&document.getElementById('mModal')?.classList.contains('open')){e.preventDefault();toggleMoGoals();return;}
  // Enter closes the settings popup if it's open
  if(e.key==='Enter'&&!document.querySelector('input:focus,textarea:focus,select:focus,[contenteditable="true"]:focus')&&document.getElementById('settingsPopup')?.classList.contains('open')){e.preventDefault();toggleSettingsPopup();return;}
  // Cmd+Left/Right to switch between pages — skipped when a task is selected on overview, where
  // Cmd+Arrow instead moves the selection ±1 day (features.js's keydown handler owns that case).
  if((e.metaKey||e.ctrlKey)&&(e.key==='ArrowLeft'||e.key==='ArrowRight')&&!document.querySelector('input:focus,textarea:focus,select:focus,[contenteditable="true"]:focus')&&!document.querySelector('.overlay.open')&&!(activePg==='overview'&&typeof selectedTasks!=='undefined'&&selectedTasks.size)){
    e.preventDefault();
    if(_pgNavLock)return;_pgNavLock=true;setTimeout(()=>{_pgNavLock=false;},150);
    const _pgOrder=['overview','videos','pups','recipes','finance','birthdays','ideas','packing'];
    const _ci=_pgOrder.indexOf(activePg);
    if(_ci!==-1){
      const _ni=e.key==='ArrowLeft'?_ci-1:_ci+1;
      if(_ni>=0&&_ni<_pgOrder.length){showPage(_pgOrder[_ni]);}
    }
  }
  // I = ideas page
  if(e.key==='i'&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&!document.querySelector('input:focus,textarea:focus,select:focus,[contenteditable="true"]:focus')&&!document.querySelector('.overlay.open')){
    e.preventDefault();if(activePg==='ideas')showPage('overview');else showPage('ideas');return;
  }
  // Close help overlay with Enter
  if((e.key==='Enter')&&document.getElementById('helpOverlay').classList.contains('open')){
    e.preventDefault();closeMod('helpOverlay');
  }
  // Close ideas archive modal with Enter
  if(e.key==='Enter'&&!document.querySelector('input:focus,textarea:focus')){
    const _iam=document.getElementById('ideasArchiveModal');
    if(_iam&&_iam.classList.contains('open')){e.preventDefault();closeMod('ideasArchiveModal');return;}
  }
  // N on ideas page = new idea
  if(e.key==='n'&&!e.metaKey&&!e.ctrlKey&&!document.querySelector('input:focus,textarea:focus,select:focus,[contenteditable="true"]:focus')&&!document.querySelector('.overlay.open')){
    if(document.getElementById('page-ideas')?.classList.contains('active')){e.preventDefault();openIdeasAddForm();return;}
  }
  // N on cinema page = new movie/show
  if(e.key==='n'&&!e.metaKey&&!e.ctrlKey&&!document.querySelector('input:focus,textarea:focus,select:focus,[contenteditable="true"]:focus')&&!document.querySelector('.overlay.open')){
    if(document.getElementById('page-cinema')?.classList.contains('active')){e.preventDefault();openCinemaModal();return;}
  }
  // Delete/Backspace on cinema page = delete selected items
  if((e.key==='Delete'||e.key==='Backspace')&&typeof _cinemaSelIds!=='undefined'&&_cinemaSelIds.size&&!document.querySelector('input:focus,textarea:focus,select:focus,[contenteditable="true"]:focus')&&!document.querySelector('.overlay.open')){
    if(document.getElementById('page-cinema')?.classList.contains('active')){e.preventDefault();deleteCinemaSelected();return;}
  }
});

// ── Help Overlay ─────────────────────────────────────────────────────────────
function _showHelpOverlay(){
  const _global=[
    ['⌘ ←/→','Switch between pages (or move selected task ±1 day if something\'s selected)'],
    ['O','Go to Overview'],
    ['V','Video popup (toggle)'],
    ['VV','Go to Videos page'],
    ['P','Go to Pups'],
    ['PP','Go to Principles (double-press)'],
    ['F','Go to Finance'],
    ['H','Go to Holidays'],
    ['B','Go to Birthdays'],
    ['W','Go to Weekly Reset / Recurring Tasks'],
    ['N','Quick Add task (to current day)'],
    ['R','Reload page'],
    ['S','Toggle sidebar'],
    ['S H','Open shopping / HEB modal'],
    ['I','Go to Ideas'],
    ['L','Style Guide'],
    ['G','Grid lines (debug)'],
    ['GG','Show this help'],
    ['Esc','Close any modal / deselect all'],
    ['⌘Z','Undo last action'],
    ['⌘S','Prevented (no-op)'],
  ];
  const _pages={
    overview:[
      ['T','Jump to Today'],
      ['M','Open / close month view'],
      ['F (month view)','Toggle Filters panel'],
      ['O (month view)','Toggle Objectives panel'],
      ['←/→','Previous / next day (or jump to top task in prev/next day if something\'s selected)'],
      ['W + ←/→','Previous / next week'],
      ['⌘ ←/→ (selected)','Move selected task ±1 day'],
      ['↑/↓ (time block selected)','Move block ±30 min'],
      ['Space','Toggle skip on WR rule'],
      ['Delete / ⌫','Delete selected tasks'],
      ['X / Space / Enter','Toggle checked/done for selected task(s) — Today list, weekly-cal, or Weekly Goals'],
      ['E (weekly cal)','Edit selected task (single selection only)'],
      ['⌘C / ⌘V','Copy / paste tasks'],
      ['⌘I','Toggle importance highlight'],
      ['⌘A','Select all (when not in input)'],
      ['Click','Select task or time block'],
      ['Shift+Click','Multi-select range'],
      ['Drag','Reorder / reschedule tasks'],
      ['E (vid panel)','Toggle edit titles/comments'],
      ['S (vid panel)','Toggle schedule (else: sidebar)'],
      ['↑/↓ (vid panel)','Navigate videos'],
      ['Delete (vid panel)','Remove video from calendar'],
      ['Enter (vid panel)','Edit selected video'],
    ],
    videos:[
      ['N / B','New big video'],['L','New little video'],
      ['E / C','Toggle completed (table view)'],
      ['←/→','Switch tabs (Current → All → Analytics → Monthly)'],
      ['↑','Scroll to top'],
      ['↓','Scroll to current section'],
      ['Delete / ⌫','Delete selected videos'],
      ['⌘C / ⌘V','Copy / paste videos'],
      ['Arrow keys (board)','Navigate video cards'],
    ],
    pups:[
      ['←/→','Previous / next week'],
      ['T','Jump to this week'],
      ['↑/↓ (selected)','Reorder selected skills'],
      ['Delete / ⌫','Delete selected skill group'],
      ['⌘C / ⌘V','Copy / paste skills'],
      ['Click','Select skill row'],
      ['Shift+Click','Multi-select range'],
    ],
    recipes:[
      ['Delete / ⌫','Delete selected recipes'],
      ['⌘C / ⌘V','Copy / paste recipes'],
      ['Click','Select recipe row'],
    ],
    finance:[],
    birthdays:[
      ['Delete / ⌫','Delete selected birthdays'],
      ['⌘C / ⌘V','Copy / paste birthdays'],
      ['Click','Select birthday row'],
    ],
    ideas:[
      ['N','New idea'],
      ['Enter','Close archive modal'],
    ],
    holidays:[
      ['Click toggle','Enable / disable a holiday'],
    ],
    weekly:[
      ['Click','Select row'],
      ['Shift+Click','Multi-select range'],
      ['Dblclick row','Edit recurring task / WR rule'],
      ['Dblclick Due On / Starting cell','Inline edit'],
      ['Right-click row','Context menu'],
      ['Space','Toggle skip on selected WR rule(s)'],
      ['Delete / ⌫','Delete selected rows'],
      ['⌘C / ⌘V','Copy / paste rows'],
    ],
  };
  const pg=activePg||'overview';
  const pgShortcuts=_pages[pg]||[];
  let html='<div style="font-family:DM Sans,sans-serif">';
  html+='<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px"><h3 style="margin:0;font-size:15px;color:var(--text)">Keyboard Shortcuts</h3><span style="font-size:11px;background:rgba(109,95,230,.1);color:#6d5fe6;padding:2px 8px;border-radius:6px;font-weight:600">'+pg+'</span></div>';
  if(pgShortcuts.length){
    html+='<div style="margin-bottom:14px"><div style="font-size:10px;text-transform:uppercase;letter-spacing:.05em;color:var(--muted);margin-bottom:8px;font-weight:600">This Page</div>';
    html+=_helpRows(pgShortcuts);
    html+='</div>';
  }
  html+='<div><div style="font-size:10px;text-transform:uppercase;letter-spacing:.05em;color:var(--muted);margin-bottom:8px;font-weight:600">Global</div>';
  html+=_helpRows(_global);
  html+='</div></div>';
  document.getElementById('helpContent').innerHTML=html;
  document.getElementById('helpOverlay').classList.add('open');
}
function _helpRows(arr){
  let h='<div style="display:grid;grid-template-columns:auto 1fr;gap:4px 12px">';
  arr.forEach(([key,desc])=>{
    h+='<div style="text-align:right"><kbd style="background:rgba(109,95,230,.08);border:1px solid rgba(109,95,230,.15);border-radius:4px;padding:1px 6px;font-size:11px;font-family:SF Mono,monospace;color:#6d5fe6;font-weight:500">'+key+'</kbd></div>';
    h+='<div style="font-size:12px;color:var(--text);line-height:1.8">'+desc+'</div>';
  });
  h+='</div>';
  return h;
}

// ── UI Tooltip ────────────────────────────────────────────────────────────────
(function(){
  const _t=()=>document.getElementById('uiTip');
  let _tipTimer=null,_tipEl=null;
  document.addEventListener('mousemove',e=>{
    const tip=_t();if(!tip)return;
    const el=e.target.closest('[data-tip]');
    if(el){
      tip.style.left=(e.clientX+14)+'px';tip.style.top=(e.clientY-36)+'px';
      if(el!==_tipEl){clearTimeout(_tipTimer);tip.style.opacity='0';_tipEl=el;_tipTimer=setTimeout(()=>{tip.textContent=el.dataset.tip;tip.style.opacity='1';},1000);}
    } else {
      clearTimeout(_tipTimer);_tipTimer=null;_tipEl=null;tip.style.opacity='0';
    }
  });
  document.addEventListener('mouseleave',()=>{clearTimeout(_tipTimer);_tipTimer=null;_tipEl=null;const tip=_t();if(tip)tip.style.opacity='0';});
})();

