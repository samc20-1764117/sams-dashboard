// Variables used by Scriptable.
// icon-color: mint-green; icon-glyph: calendar-day;
const KEY = 'sam-dashboard-today-v1';
const HOME = 'https://dev.sams-dashboard.pages.dev/mobile';
let pair;
try { pair = Keychain.contains(KEY) ? JSON.parse(Keychain.get(KEY)) : null; } catch {}
if (config.runsInApp && !pair?.actionToken) {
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
    } catch { const e=new Alert();e.title='Invalid setup code';e.addAction('OK');await e.presentAlert(); }
  }
}
const w=new ListWidget();w.backgroundColor=new Color('#FAF8F4');w.setPadding(13,15,12,15);w.url=HOME;
w.refreshAfterDate=new Date(Date.now()+15*60*1000);
function label(s,t,n,c,b=false) {
  const x=s.addText(t);x.font=b?Font.semiboldSystemFont(n):Font.systemFont(n);x.textColor=new Color(c);x.lineLimit=1;x.minimumScaleFactor=.76;return x;
}
async function rpc(name,body) {
  const rq=new Request(pair.url.replace(/\/$/,'')+'/rest/v1/rpc/'+name);
  rq.method='POST';rq.timeoutInterval=8;rq.headers={'Content-Type':'application/json',apikey:pair.key};
  if(pair.key.startsWith('eyJ')) rq.headers={...rq.headers,Authorization:'Bearer '+pair.key};
  rq.body=JSON.stringify(body);
  return await rq.loadJSON();
}
const tap=typeof args!=='undefined'?args.widgetAction?.id:null;
const check=tap?.match(/^done:(\d{4}-\d{2}-\d{2}):([0-9a-f-]{36})$/i);
let data,checkError,message='Run Today in Scriptable to pair.';
if(pair) try {
  if(check && pair.actionToken) {
    let done=false;
    try { done=await rpc('check_off_today_widget',{action_token:pair.actionToken,task_id:check[2],widget_date:check[1]}); } catch {}
    if(done!==true) checkError='Not checked. Open dashboard.';
  }
  if(!data?.snapshot) data=await rpc('read_today_widget',{widget_token:pair.token});
  if(!data?.snapshot || !Array.isArray(data.snapshot.items)) message='Open Dashboard to refresh or re-pair.';
} catch {message='Couldn’t refresh. Tap to open Dashboard.';}
const root=data?.snapshot;
// Use the actual Home Screen size, or preview the small layout in the editor.
const family=config.widgetFamily || (config.runsInApp ? 'small' : 'medium');
const NAV='sam-dashboard-today-nav-v1'+(family==='small'?'-small':'');
const current=String(root?.date || '');
function shiftedDate(date,n) {
  const d=new Date(date+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);
  return d.toISOString().slice(0,10);
}
let offset=0;
if (root) {
  try {
    const old=Keychain.contains(NAV)?JSON.parse(Keychain.get(NAV)):null;
    if(old?.day===current && [-1,0,1].includes(old.offset))offset=old.offset;
    const action=typeof args!=='undefined'?args.widgetAction?.id:null;
    const next=action==='previous'?Math.max(-1,offset-1):
      action==='next'?Math.min(1,offset+1):action==='today'?0:offset;
    if(next!==offset)Keychain.set(NAV,JSON.stringify({day:current,offset:next}));
    offset=next;
  } catch {}
}
const s=offset?root?.nearby?.[shiftedDate(current,offset)]:root;
function taskMarker(row,item,size) {
  const mark=row.addStack();mark.centerAlignContent();mark.size=new Size(19,18);
  const canTap=!offset && pair?.actionToken && item.checkId && typeof mark.setAction==='function';
  label(mark,canTap?'○':item.important?'★':'○',size,'#69594D',Boolean(item.important));
  if(canTap)
    mark.setAction('Mark '+item.title+' done',{id:'done:'+current+':'+item.checkId});
}
function nav(parent,symbol,title,id) {
  const n=parent.addStack();n.centerAlignContent();n.size=new Size(19,23);
  if(typeof n.setAction==='function') {
    label(n,symbol,17,'#38261C',true);n.setAction(title,{id});
  } else if(typeof parent.addButton==='function') {
    // Older versions without inline stack actions can still use a native button.
    n.addButton(symbol,{id});
  }
}
if (family==='small') {
  w.setPadding(10,12,10,12);
  const head=w.addStack();head.centerAlignContent();
  const controls=Boolean(root && (typeof head.setAction==='function' || typeof head.addButton==='function'));
  if(controls && offset>-1) nav(head,'‹','Previous day','previous');
  head.addSpacer();
  const day=head.addStack();
  label(day,offset<0?'Yesterday':offset>0?'Tomorrow':'Today',14,'#38261C',true);
  if(controls && offset && typeof day.setAction==='function') day.setAction('Return to today',{id:'today'});
  head.addSpacer();
  if(controls && offset<1) nav(head,'›','Next day','next');
  if(s && Array.isArray(s.items)) {
    w.addSpacer(5);
    const list=w.addStack();list.layoutVertically();
    const limit=4;
    const tasks=s.items.slice(0,limit);
    for(const item of tasks) {
      const row=list.addStack();row.centerAlignContent();row.size=new Size(0,18);
      taskMarker(row,item,11);
      row.addSpacer(4);
      label(row,String(item.title),12,'#38261C',Boolean(item.important));
    }
    if(!tasks.length) label(list,s.total?'All done':'No plans today',12,'#69594D',true);
    w.addSpacer();
    const remaining=Math.max(s.items.length,Number(s.total)-Number(s.done))-tasks.length;
    const footer=w.addStack();
    label(footer,checkError || s.done+'/'+s.total+' done',9,'#69594D');
    if(!checkError && remaining>0) { footer.addSpacer();label(footer,'+'+remaining+' more',9,'#69594D'); }
  } else {
    w.addSpacer(6);
    label(w,root?'Open Today on the dashboard to sync this day.':message,11,'#69594D').lineLimit=3;
  }
} else {
const h=w.addStack();h.centerAlignContent();
const inter=Boolean(root &&
 (typeof h.setAction==='function'||typeof h.addButton==='function'));
if(inter && offset>-1){nav(h,'‹','Previous day','previous');h.addSpacer(3);}
const head=h.addStack();head.centerAlignContent();
label(head,offset<0?'Yesterday':offset>0?'Tomorrow':'Today',18,'#38261C',true);
if(inter && offset && typeof head.setAction==='function')head.setAction('Return to today',{id:'today'});
if(inter && offset<1){h.addSpacer(3);nav(h,'›','Next day','next');}
h.addSpacer();
if(root && !s)message='Open Today on the mobile test dashboard to sync this day.';
if(s) {
  label(h,s.done+' / '+s.total+' done',11,'#69594D',true);
  w.addSpacer(8);
  const twoColumns=family==='medium';
  const limit=7;
  const items=s.items.slice(0,limit);
  function taskRow(parent,item) {
    const row=parent.addStack();
    row.centerAlignContent();
    if(twoColumns)row.size=new Size(0,19);
    taskMarker(row,item,12);
    row.addSpacer(3);
    label(row,String(item.title),13,'#38261C',Boolean(item.important));
    if(!twoColumns)parent.addSpacer(3);
  }
  if(!items.length) {
    label(w,s.total?'All done':'No plans',13,'#69594D',true);
  } else if(twoColumns && items.length>4) {
    const grid=w.addStack();grid.topAlignContent();
    const width=Math.max(105,Math.min(168,Math.floor((Device.screenSize().width-96)/2)));
    const left=grid.addStack();left.layoutVertically();left.size=new Size(width,0);
    grid.addSpacer(9);
    const right=grid.addStack();right.layoutVertically();right.size=new Size(width,0);
    items.slice(0,4).forEach(item=>taskRow(left,item));
    items.slice(4).forEach(item=>taskRow(right,item));
  } else {
    items.forEach(item=>taskRow(w,item));
  }
  w.addSpacer();
  const time=new Date(data.updatedAt);
  let footer=s.items.length>limit?'+'+(s.items.length-limit)+' more  ·  ':'';
  if(!isNaN(time.getTime()))footer+='Synced '+new Intl.DateTimeFormat('en-US',{hour:'numeric',minute:'2-digit',timeZone:'America/Chicago'}).format(time);
  label(w,checkError || footer,9,'#69594D');
} else {
  w.addSpacer(8);const line=label(w,message,12,'#69594D');line.lineLimit=3;
}
}
if (config.runsInApp) {
  if(family==='small') await w.presentSmall();
  else if(family==='large') await w.presentLarge();
  else await w.presentMedium();
}
Script.setWidget(w);Script.complete();
