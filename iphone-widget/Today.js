// Variables used by Scriptable.
// icon-color: mint-green; icon-glyph: calendar-day;
const KEY = 'sam-dashboard-today-v1';
const HOME = 'https://sams-dashboard.pages.dev/mobile-today.html';
let pair;
try { pair = Keychain.contains(KEY) ? JSON.parse(Keychain.get(KEY)) : null; } catch {}
if (config.runsInApp && !pair) {
  const a=new Alert();a.title='Connect Today';a.message='Paste the private setup code from iPhone widget in your signed-in dashboard.';
  a.addTextField('Setup code');a.addAction('Connect');a.addCancelAction('Cancel');
  if(await a.presentAlert()===0) {
    try {
      const value=JSON.parse(a.textFieldValue(0));
      if (!/^https:\/\/[a-z0-9]+\.supabase\.co\/?$/i.test(value.url) ||
          !/^[0-9a-f]{64}$/.test(value.token) ||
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
let data,message='Run Today in Scriptable to pair.';
if(pair) try {
  const rq=new Request(pair.url.replace(/\/$/,'')+'/rest/v1/rpc/read_today_widget');
  rq.method='POST';rq.timeoutInterval=8;rq.headers={'Content-Type':'application/json',apikey:pair.key};
  if(pair.key.startsWith('eyJ')) rq.headers={...rq.headers,Authorization:'Bearer '+pair.key};
  rq.body=JSON.stringify({widget_token:pair.token});
  data=await rq.loadJSON();
  if(!data?.snapshot || !Array.isArray(data.snapshot.items)) message='Open Dashboard to refresh or re-pair.';
} catch {message='Couldn’t refresh. Tap to open Dashboard.';}
const s=data?.snapshot;
const h=w.addStack();h.centerAlignContent();
label(h,'Today',19,'#38261C',true);h.addSpacer();
if(s) {
  const c=new DrawContext();c.size=new Size(36,36);c.opaque=false;c.respectScreenScale=true;
  c.setLineWidth(3.5);c.setStrokeColor(new Color('#D8EEDF'));c.strokeEllipse(new Rect(3,3,30,30));
  const p=new Path();const fraction=s.total?Math.max(0,Math.min(1,s.done/s.total)):1;
  for(let i=0;i<=Math.round(64*fraction);i++){const a=-Math.PI/2+i*2*Math.PI/64,pt=new Point(18+15*Math.cos(a),18+15*Math.sin(a));i?p.addLine(pt):p.move(pt);}
  c.setStrokeColor(new Color('#20A56F'));c.addPath(p);c.strokePath();
  c.setTextAlignedCenter();c.setFont(Font.semiboldSystemFont(9));c.setTextColor(new Color('#098E66'));c.drawTextInRect(s.done+'/'+s.total,new Rect(0,12,36,14));
  h.addImage(c.getImage()).imageSize=new Size(32,32);
  w.addSpacer(3);
  const limit=config.widgetFamily==='small'?2:config.widgetFamily==='large'?7:3;
  if(!s.items.length)label(w,s.total?'All done for today':'No plans today',13,'#8B796B',true);
  for(const item of s.items.slice(0,limit)) {
    const row=w.addStack();row.centerAlignContent();if(item.important){row.backgroundColor=new Color('#FCF4D8');row.cornerRadius=5;}
    label(row,'▏',13,/^#[0-9a-f]{6}$/i.test(item.color)?item.color:'#B2A395',true);
    label(row,'○',11,'#A59A91');row.addSpacer(5);label(row,String(item.title),13,'#38261C',Boolean(item.important));
    w.addSpacer(2);
  }
  w.addSpacer();
  const time=new Date(data.updatedAt);
  let footer=s.items.length>limit?'+'+(s.items.length-limit)+' more  ·  ':'';
  if(!isNaN(time.getTime()))footer+='Synced '+new Intl.DateTimeFormat('en-US',{hour:'numeric',minute:'2-digit',timeZone:'America/Chicago'}).format(time);
  label(w,footer,9,'#8B796B');
} else {
  w.addSpacer(8);const line=label(w,message,12,'#8B796B');line.lineLimit=3;
}
if (config.runsInApp) await w.presentMedium();
Script.setWidget(w);Script.complete();
