// Variables used by Scriptable.
// icon-color: mint-green; icon-glyph: calendar-day;
const KEY = 'sam-dashboard-today-v1';
const CACHE='sam-dashboard-today-cache-v2';
const quick=typeof args!=='undefined' && (args.queryParameters?.quickAdd==='1' || (typeof URLScheme!=='undefined' && URLScheme.parameter('quickAdd')==='1'));
const HOME = 'https://dev.sams-dashboard.pages.dev/mobile';
const ADD = 'scriptable:///run/Today?quickAdd=1&openEditor=false';
const ADD_SETUP=HOME;
const ADD_KEY='sam-dashboard-today-add-v1';
let pair;
try { pair = Keychain.contains(KEY) ? JSON.parse(Keychain.get(KEY)) : null; } catch {}
if (!quick && config.runsInApp && !pair?.actionToken) {
  const a=new Alert();a.title=pair?'Enable check-off':'Connect Today';a.message='Paste the new private setup code from iPhone widget in your signed-in test dashboard.';
  a.addTextField('Setup code');a.addAction('Connect');a.addCancelAction('Cancel');
  if(await a.presentAlert()===0) {
    try {
      const value=JSON.parse(a.textFieldValue(0));
      if (!/^https:\/\/[a-z0-9]+\.supabase\.co\/?$/i.test(value.url) ||
          !/^[0-9a-f]{64}$/.test(value.token) ||
          !/^[0-9a-f]{64}$/.test(value.actionToken || '') ||
          typeof value.key!=='string' || value.key.length > 4096) throw Error();
      Keychain.set(KEY,JSON.stringify(value));pair=value;
      try {
        if(Keychain.contains(CACHE)) Keychain.remove(CACHE);
        if(Keychain.contains(ADD_KEY)) Keychain.remove(ADD_KEY);
      } catch {}
    } catch { const e=new Alert();e.title='Invalid setup code';e.addAction('OK');await e.presentAlert(); }
  }
}
const w=new ListWidget();w.backgroundColor=new Color('#FAF8F4');w.setPadding(13,15,12,15);w.url=HOME;
w.refreshAfterDate=new Date(Date.now()+10*60*1000);
function label(s,t,n,c,b=false) {
  const x=s.addText(t);x.font=b?Font.semiboldSystemFont(n):Font.systemFont(n);x.textColor=new Color(c);x.lineLimit=1;x.minimumScaleFactor=.76;return x;
}
async function rpc(name,body) {
  const rq=new Request(pair.url.replace(/\/$/,'')+'/rest/v1/rpc/'+name);
  rq.method='POST';rq.timeoutInterval=4;rq.headers={'Content-Type':'application/json',apikey:pair.key};
  if(pair.key.startsWith('eyJ')) rq.headers={...rq.headers,Authorization:'Bearer '+pair.key};
  rq.body=JSON.stringify(body);
  return await rq.loadJSON();
}
const tap=typeof args!=='undefined'?args.widgetAction?.id:null;
const check=tap?.match(/^done:(\d{4}-\d{2}-\d{2}):([0-9a-f-]{36})$/i);
const navigation=['today','previous','next'].includes(tap);
const stackView=typeof args!=='undefined' && String(args.widgetParameter || '').trim().toLowerCase()==='tomorrow';
const defaultOffset=stackView?1:0;
function austinDate() {
  const parts=new Intl.DateTimeFormat('en-US',{timeZone:'America/Chicago',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
  return ['year','month','day'].map(k=>parts.find(p=>p.type===k).value).join('-');
}
function saveCache(value) {
  if(!value?.snapshot || value.snapshot.date!==austinDate()) return;
  try { Keychain.set(CACHE,JSON.stringify({at:Date.now(),value})); } catch {}
}
function readCache(maxAge=15*60*1000) {
  try {
    const local=Keychain.contains(CACHE)?JSON.parse(Keychain.get(CACHE)):null;
    if(local?.value?.snapshot?.date===austinDate() && Date.now()-local.at<maxAge)
      return local.value;
  } catch {}
  return null;
}
// Tapping + launches a native iOS alert through Scriptable, not the dashboard page.
if(quick && config.runsInApp && !config.runsInWidget) {
  async function alertText(title,message) {
    const p=new Alert();p.title=title;p.message=message;p.addAction('OK');await p.presentAlert();
  }
  async function promptTask() {
    if(!pair) { await alertText('Set up Today first','Pair the Today script to your test dashboard before using Quick Add.');return; }
    let token;
    try { token=Keychain.contains(ADD_KEY)?Keychain.get(ADD_KEY):null; } catch {}
    if(!/^[0-9a-f]{64}$/.test(token || '')) {
      const p=new Alert();p.title='Enable Quick Add';p.message='Generate a Quick Add code under iPhone widget on the test dashboard, then paste it here. This code is add-only.';
      p.addTextField('Quick Add code');p.addAction('Enable');p.addAction('Open Dashboard');p.addCancelAction('Cancel');
      const selected=await p.presentAlert();
      if(selected===1) {Safari.open(ADD_SETUP);return;}
      if(selected!==0) return;
      token=p.textFieldValue(0).trim();
      if(!/^[0-9a-f]{64}$/.test(token)) {await alertText('Code not recognized','Use the Quick Add code, not the original pairing code.');return;}
      Keychain.set(ADD_KEY,token);
    }
    const a=new Alert();a.title='Add task to Today';a.addTextField('Task name');a.addAction('Add');a.addCancelAction('Cancel');
    if(await a.presentAlert()!==0) return;
    const title=a.textFieldValue(0).trim();
    if(!title || [...title].length>120 || /[\x00-\x1f\x7f]/.test(title)) {await alertText('Task not added','Enter a task name of 1–120 characters on one line.');return;}
    let result;
    try { result=await rpc('add_today_widget_task',{add_token:token,task_title:title,request_id:UUID.string().toLowerCase()}); }
    catch {await alertText('Couldn’t verify the save','Check Today before trying again, so you don’t add a duplicate.');return;}
    if(!result?.id) {
      const error=new Alert();error.title='Task not added';error.message='Quick Add may be turned off or waiting between saves. Try again, or reset the setup code if it keeps happening.';
      error.addAction('OK');error.addAction('Reset Quick Add code');
      if(await error.presentAlert()===1) {try {Keychain.remove(ADD_KEY);}catch{}}
      return;
    }
    try {
      const saved=readCache();
      if(saved?.snapshot?.date===result.date && !saved.snapshot.items.some(i=>i.checkId===result.id)) {
        const before=saved.snapshot;
        saveCache({...saved,snapshot:{...before,total:before.total+1,
          items:[{title,checkId:result.id,important:false},...before.items].slice(0,14)}});
      }
    } catch {}
  }
  await promptTask();
  Script.complete();
  return;
}
let data,checkError,offlineCopy,message='Run Today in Scriptable to pair.';
if(pair) {
  const cached=readCache();
  if(navigation && cached) data=cached;
  else if(check && pair.actionToken) {
    let done=false;
    try { done=await rpc('check_off_today_widget',{action_token:pair.actionToken,task_id:check[2],widget_date:check[1]}); }
    catch { checkError='Could not verify. Refresh Today.'; }
    if(done!==true && !checkError) checkError='Not checked. Refresh Today.';
    const matched=cached?.snapshot?.date===check[1] && cached.snapshot.items.find(i=>i.checkId===check[2]);
    if(done===true && matched) {
      const before=cached.snapshot;
      data={...cached,snapshot:{...before,
        items:before.items.filter(i=>i.checkId!==check[2]),
        doneItems:[{title:matched.title},...(before.doneItems||[])].slice(0,14),
        done:Math.min(before.total,before.done+1)}};
      saveCache(data);
      // A near-term system refresh reconciles changes from other devices.
      w.refreshAfterDate=new Date(Date.now()+60*1000);
    } else if(done!==true && cached) data=cached;
  }
  if(!data?.snapshot) {
    try {
      data=await rpc('read_today_widget',{widget_token:pair.token});
      if(data?.snapshot && Array.isArray(data.snapshot.items)) saveCache(data);
      else {
        message='Open Dashboard to refresh or re-pair.';
        try { if(Keychain.contains(CACHE)) Keychain.remove(CACHE); } catch {}
      }
    } catch {
      data=cached || readCache(8*60*60*1000);
      offlineCopy=Boolean(data?.snapshot);
      if(tap==='refresh' && offlineCopy) checkError='Couldn’t refresh. Try again.';
      message='Couldn’t refresh. Tap to open Dashboard.';
    }
  }
}
const root=data?.snapshot;
// Use the actual Home Screen size, or preview the small layout in the editor.
const family=config.widgetFamily || (config.runsInApp ? 'small' : 'medium');
const NAV='sam-dashboard-today-nav-v1'+(family==='small'?'-small':'')+(stackView?'-tomorrow':'');
const current=String(root?.date || '');
function shiftedDate(date,n) {
  const d=new Date(date+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);
  return d.toISOString().slice(0,10);
}
const RANGE=3;
let offset=defaultOffset;
if (root) {
  try {
    const old=Keychain.contains(NAV)?JSON.parse(Keychain.get(NAV)):null;
    if(old?.day===current && Number.isInteger(old.offset) && Math.abs(old.offset)<=RANGE)offset=old.offset;
    const action=typeof args!=='undefined'?args.widgetAction?.id:null;
    const next=action==='previous'?Math.max(-RANGE,offset-1):
      action==='next'?Math.min(RANGE,offset+1):action==='today'?defaultOffset:offset;
    if(next!==offset)Keychain.set(NAV,JSON.stringify({day:current,offset:next}));
    offset=next;
  } catch {}
}
const s=offset?root?.nearby?.[shiftedDate(current,offset)]:root;
function taskMarker(row,item,size,compact) {
  const mark=row.addStack();mark.centerAlignContent();mark.size=new Size(compact?20:22,17);
  const canTap=!offset && !offlineCopy && pair?.actionToken && item.checkId && typeof mark.setAction==='function';
  label(mark,canTap?'○':item.important?'★':'○',size,'#69594D',Boolean(item.important));
  if(canTap)
    mark.setAction('Mark '+item.title+' done',{id:'done:'+current+':'+item.checkId});
}
const compact=family==='small';
const twoColumns=family==='medium';
if(compact) {
  w.setPadding(6,9,6,9);
  // Scriptable only supports one URL target on small widgets. The + and any
  // non-button tap share this URL; the arrows and circles are widget actions.
  w.url=ADD;
} else if(twoColumns) {
  w.setPadding(6,14,6,14);
}
function arrow(parent,symbol,title,id) {
  const n=parent.addStack();n.centerAlignContent();n.size=new Size(compact?16:21,21);
  if(typeof n.setAction==='function') {
    label(n,symbol,compact?16:17,'#38261C',true);n.setAction(title,{id});
  } else if(typeof n.addButton==='function') {
    n.addButton(symbol,{id});
  }
}
const h=w.addStack();h.centerAlignContent();
const interactive=Boolean(root&&(typeof h.setAction==='function'||typeof h.addButton==='function'));
function edge(visible,symbol,title,id) {
  if(visible) arrow(h,symbol,title,id);
  else h.addStack().size=new Size(compact?16:21,21);
}
edge(interactive && offset>-RANGE,'‹','Previous day','previous');
h.addSpacer();
const center=h.addStack();center.centerAlignContent();
const date=center.addStack();date.centerAlignContent();
const day=offset===-1?'Yesterday':offset===1?'Tomorrow':offset===0?'Today':
  new Intl.DateTimeFormat('en-US',{weekday:'short',day:'numeric',timeZone:'UTC'})
    .format(new Date(shiftedDate(current,offset)+'T12:00:00Z'));
label(date,day,compact?13:17,'#38261C',true);
if(typeof date.setAction==='function') {
  if(interactive && offset!==defaultOffset) date.setAction(stackView?'Return to Tomorrow':'Return to Today',{id:'today'});
  else date.setAction('Refresh '+day,{id:'refresh'});
}
center.addSpacer(4);
const add=center.addStack();add.centerAlignContent();add.size=new Size(compact?17:23,21);
label(add,'+',compact?16:19,'#38261C',true);
if(!compact) add.url=ADD;
h.addSpacer();
edge(interactive && offset<RANGE,'›','Next day','next');

function countLabel(parent,count) {
  const box=parent.addStack();box.centerAlignContent();
  box.size=new Size(compact?28:36,compact||twoColumns?15:17);
  box.addSpacer();
  label(box,count,compact?9:10,'#69594D',true);
}
function taskRow(parent,item,count) {
  const row=parent.addStack();
  row.centerAlignContent();
  row.size=new Size(0,17);
  if(item.finished) {
    const mark=row.addStack();mark.centerAlignContent();
    mark.size=new Size(compact||twoColumns?20:22,17);
    label(mark,'✓',compact?13:14,'#69594D');
  } else taskMarker(row,item,compact?14:15,compact||twoColumns);
  row.addSpacer(compact?3:4);
  label(row,String(item.title),compact?12:13,item.finished?'#69594D':'#38261C',!item.finished&&Boolean(item.important));
  if(count) {row.addSpacer();countLabel(row,count);}
}
w.addSpacer(compact||twoColumns?3:5);
if(s && Array.isArray(s.items)) {
  const limit=compact?5:twoColumns?10:14;
  const items=s.items.slice(0,limit);
  const finished=(Array.isArray(s.doneItems)?s.doneItems:[]).slice(0,limit-items.length);
  items.push(...finished.map(i=>({...i,finished:true})));
  const count=s.done+'/'+s.total;
  if(!items.length) {
    label(w,s.total?'All done':'No plans',12,'#69594D',true);
  } else if(twoColumns && items.length>6) {
    const grid=w.addStack();grid.topAlignContent();
    const width=Math.max(105,Math.min(168,Math.floor((Device.screenSize().width-96)/2)));
    const left=grid.addStack();left.layoutVertically();left.size=new Size(width,0);
    grid.addSpacer(9);
    const right=grid.addStack();right.layoutVertically();right.size=new Size(width,0);
    const half=Math.ceil(items.length/2);
    items.slice(0,half).forEach(item=>taskRow(left,item));
    items.slice(half).forEach(item=>taskRow(right,item));
  } else {
    const list=w.addStack();list.layoutVertically();
    items.forEach(item=>taskRow(list,item));
  }
  w.addSpacer();
  const bottom=w.addStack();bottom.centerAlignContent();
  if(checkError) label(bottom,checkError,9,'#69594D');
  else if(offlineCopy) label(bottom,'Offline copy',9,'#69594D');
  else if(s.liveOnly) label(bottom,'Live tasks',9,'#69594D');
  bottom.addSpacer();
  countLabel(bottom,count);
} else {
  const hint=root?'Open Today on the dashboard to sync this day.':message;
  label(w,hint,11,'#69594D').lineLimit=3;
}
if (config.runsInApp) {
  if(family==='small') await w.presentSmall();
  else if(family==='large') await w.presentLarge();
  else await w.presentMedium();
}
Script.setWidget(w);Script.complete();
