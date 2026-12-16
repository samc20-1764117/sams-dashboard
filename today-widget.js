/* Optional Today feed. The dashboard stays the source of truth. */
(() => {
  let enabled, actionEnabled, checking, latest, sent, sending, timer, ui, pairBusy = false;
  const hex = bytes => Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
  // The database caps the serialized snapshot. Keep room for JSONB spacing,
  // trimming the longest list in turn so no single day crowds out the others.
  function fitSnapshot(snapshot) {
    const nearby=snapshot.nearby ? Object.fromEntries(Object.entries(snapshot.nearby)
      .map(([date,day])=>[date,{...day,items:[...day.items],doneItems:[...(day.doneItems || [])]}])) : undefined;
    const fitted={...snapshot,items:[...snapshot.items],doneItems:[...(snapshot.doneItems || [])],...(nearby ? {nearby} : {})};
    const days=[fitted,...Object.values(nearby || {})];
    const encoder=new TextEncoder();
    while(encoder.encode(JSON.stringify(fitted)).length>6500) {
      const done=days.reduce((a,b)=>a.doneItems.length>=b.doneItems.length ? a : b);
      if(done.doneItems.length) { done.doneItems.pop();continue; }
      const candidates=days.filter(day=>day.items.length && (day!==fitted || day.items.length>6));
      const top=(candidates.length?candidates:days).reduce((a,b)=>a.items.length>=b.items.length ? a : b);
      if(!top.items.length) break;
      top.items.pop();
    }
    return fitted;
  }
  function catColor(task) {
    const key = task._isWrRule || task._isWrec ? 'weekly_reset' :
      ['shop','travel','birthday','holiday'].includes(task._type)
       ? (task._type === 'shop' ? 'shopping' : task._type) : task.category || '';
    const c = typeof gc === 'function' ? gc(key).d : '';
    return /^#[a-f0-9]{6}$/i.test(c || '') ? c : '#A89B90';
  }
  function currentDate() {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone:'America/Chicago', year:'numeric', month:'2-digit', day:'2-digit'
    }).formatToParts(new Date());
    const get = k => parts.find(p => p.type === k).value;
    return [get('year'),get('month'),get('day')].join('-');
  }
  async function sync() {
    if (!latest || !_sbClient || !_userId || !_authToken || sending || pairBusy) return;
    sending = true;
    try {
      if (enabled === undefined && !checking) {
        checking = true;
        try {
          const {data,error} = await _sbClient.from('today_widget')
            .select('user_id,action_hash').eq('user_id',_userId).maybeSingle();
          if (!error) { enabled = Boolean(data); actionEnabled = Boolean(data?.action_hash); }
        } finally { checking = false; }
      }
      if (!enabled || !latest) return;
      if (todayInput && actionEnabled && !latest.items.some(t=>t.checkId)) {
        const {date,sorted,done,total}=todayInput;
        latest={...snapshotFor(date,sorted,done,total,true),nearby:latest.nearby};
      }
      if (!latest.nearby) {
        const nearby = adjacentDates();
        if (nearby) latest = {...latest,nearby};
      }
      const owner = _userId, input = latest, key = JSON.stringify(input);
      if (key === sent) return;
      // A desktop session can render Today but not invoke the mobile date model.
      // Merge its current-day update without clobbering adjacent snapshots from mobile.
      for (let attempt = 0; attempt < 2; attempt++) {
        const {data:row,error:readError} = await _sbClient.from('today_widget')
          .select('snapshot,updated_at').eq('user_id',owner).maybeSingle();
        if (readError || !row || _userId !== owner) return;
        const keep = row.snapshot?.date === input.date ? row.snapshot.nearby : undefined;
        const snapshot = fitSnapshot(input.nearby || !keep ? input : {...input,nearby:keep});
        const {error,data} = await _sbClient.from('today_widget')
          .update({snapshot, updated_at:new Date().toISOString()})
          .eq('user_id',owner).eq('updated_at',row.updated_at).select('user_id');
        if (error) return;
        if (data?.length) { sent = key; break; }
      }
    } catch { /* Never interrupt dashboard rendering. */ }
    finally { sending = false; }
  }
  function snapshotFor(date, sorted, done, total, actions=false) {
    const title=t=>String(t.name || '').replace(/[\x00-\x1f\x7f]/g,' ').trim().slice(0,90);
    const pending=sorted.filter(t=>!t.done).slice(0,14);
    const doneItems=sorted.filter(t=>t.done).slice(0,14-pending.length).map(t=>({title:title(t)}));
    const order = date === currentDate() && typeof _dayOrder === 'function' ? (_dayOrder()[date] || []).slice(0,14) : [];
    return {date,done,total,doneItems,...(order.length ? {order} : {}),items:pending.map(t => ({
      title:title(t),
      color:catColor(t),important:Boolean(t.important),
      ...(actions && canCheck(t,date) ? {checkId:String(t.id),checkDue:String(t.due_date).slice(0,10)} : {})
    }))};
  }
  function canCheck(t,date) {
    const tid=String(t.id), due=String(t.due_date || '').slice(0,10);
    return !t._type && !t._virtual && !t._isWrec && !t._isWrRule &&
      t.category !== 'Weekly Goals' && !String(t.notes || '').startsWith('_vid:') &&
      /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(tid) &&
      /^\d{4}-\d{2}-\d{2}$/.test(due) && due <= date &&
      !(typeof st !== 'undefined' && st.blocks?.some(b=>String(b.taskId)===tid));
  }
  let todayInput;
  function adjacentDates() {
    if (typeof mGetTodayTasks !== 'function' || typeof _mTodayOffset !== 'number') return null;
    const prev = _mTodayOffset, days = {};
    try {
      for (const n of [-3,-2,-1,1,2,3]) {
        _mTodayOffset = n;
        const ds = _mTodayDateStr();
        const sorted = mGetTodayTasks().filter(t => t._type !== 'pup' || t.due_date === ds);
        const countable = sorted.filter(t => !_mNoCheck(t));
        days[ds] = snapshotFor(ds,sorted,countable.filter(t=>t.done).length,countable.length);
      }
      return days;
    } catch { return null; }
    finally { _mTodayOffset = prev; }
  }
  window.updateTodayWidget = (date, sorted, done, total) => {
    if (date !== currentDate()) return;
    todayInput = {date, sorted, done, total};
    latest = snapshotFor(date,sorted,done,total,actionEnabled);
    // No adjacent data is calculated or uploaded until pairing is enabled.
    if (enabled) {
      const nearby = adjacentDates();
      if (nearby) latest.nearby = nearby;
    }
    if (JSON.stringify(latest) !== sent) {
      clearTimeout(timer);
      timer=setTimeout(sync,650);
    }
  };
  function isPublicKey(key) {
    if (/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) return true;
    try {
      const body=key.split('.')[1].replace(/-/g,'+').replace(/_/g,'/');
      return JSON.parse(atob(body)).role === 'anon';
    } catch { return false; }
  }
  async function openPanel() {
    if (!_authToken || !_userId) { alert('Sign in to your dashboard first.'); return; }
    if (ui?.open) return;
    ui = document.createElement('dialog');
    ui.style.cssText='max-width:420px;width:calc(100% - 40px);padding:24px;border:1px solid #e9e0d6;border-radius:20px;background:#faf8f4;color:#332018;font:15px system-ui';
    ui.innerHTML='<h2 style="margin-top:0">iPhone Today widget</h2><p>Pair Scriptable to this dashboard. The setup code lets this widget show Today and check off regular tasks. It replaces your previous pairing. You can disconnect it here anytime.</p><button type="button" data-pair>Generate setup code</button> <button type="button" data-revoke>Disconnect widget</button><p><button type="button" data-add>Generate Quick Add code</button> <button type="button" data-disable-add>Turn off Quick Add</button></p><p role="status"></p><textarea hidden readonly rows="3" style="width:100%" aria-label="Private setup code"></textarea> <button type="button" data-copy hidden>Copy setup code</button><form method="dialog" style="margin-top:14px"><button>Close</button></form>';
    const status=ui.querySelector('[role=status]'), box=ui.querySelector('textarea'), copy=ui.querySelector('[data-copy]');
    const pair=ui.querySelector('[data-pair]'), revoke=ui.querySelector('[data-revoke]');
    const add=ui.querySelector('[data-add]'), disableAdd=ui.querySelector('[data-disable-add]');
    const buttons=[pair,revoke,add,disableAdd];
    copy.onclick=async()=>{try{await navigator.clipboard.writeText(box.value);status.textContent='Copied. Paste it only into Scriptable on your iPhone.';}catch{box.select();status.textContent='Copy the selected code.';}};
    const withBusy=action=>async()=>{
      if(pairBusy) return;
      pairBusy=true;buttons.forEach(b=>b.disabled=true);box.hidden=true;copy.hidden=true;box.value='';
      try{await action();}catch{status.textContent='Could not update pairing. Check the dashboard connection and try again.';}
      finally{pairBusy=false;buttons.forEach(b=>b.disabled=false);}
    };
    pair.onclick=withBusy(async()=>{
      if(sending){status.textContent='Sync in progress. Try again in a moment.';return;}
      if (!isPublicKey(cfg.key) || !/^https:\/\/[a-z0-9]+\.supabase\.co\/?$/i.test(cfg.url)) {
        status.textContent='Widget requires the public key for a hosted Supabase project.';
        return;
      }
      const token=hex(crypto.getRandomValues(new Uint8Array(32)));
      const actionToken=hex(crypto.getRandomValues(new Uint8Array(32)));
      const action_hash=hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(actionToken))));
      const token_hash=hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))));
      const input=todayInput;
      let snapshot=input?.date===currentDate()?snapshotFor(input.date,input.sorted,input.done,input.total,true):null;
      if(snapshot) { const nearby=adjacentDates(); if(nearby) snapshot.nearby=nearby; snapshot=fitSnapshot(snapshot); }
      const {error}=await _sbClient.from('today_widget').upsert({user_id:_userId,token_hash,action_hash,snapshot,updated_at:new Date().toISOString()});
      if(error)throw error;
      enabled=true;actionEnabled=true;latest=snapshot;sent=JSON.stringify(snapshot);
      box.value=JSON.stringify({token,actionToken,url:cfg.url,key:cfg.key});box.hidden=false;copy.hidden=false;
      status.textContent='Paste this code into the Today script in Scriptable. Keep it private.';
    });
    add.onclick=withBusy(async()=>{
      const addToken=hex(crypto.getRandomValues(new Uint8Array(32)));
      const add_hash=hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(addToken))));
      const {data,error}=await _sbClient.from('today_widget').update({add_hash,add_last_request:null,add_last_task:null})
        .eq('user_id',_userId).select('user_id');
      if(error)throw error;
      if(!data?.length) {status.textContent='Pair the Today widget before enabling Quick Add.';return;}
      box.value=addToken;box.hidden=false;copy.hidden=false;
      status.textContent='Copy this Quick Add code. Tap + in your widget and paste it when asked. It only gives permission to add tasks.';
    });
    disableAdd.onclick=withBusy(async()=>{
      const {error}=await _sbClient.from('today_widget').update({add_hash:null,add_last_request:null,add_last_task:null})
        .eq('user_id',_userId);
      if(error)throw error;
      status.textContent='Quick Add turned off. Your widget can still show and check tasks.';
    });
    revoke.onclick=withBusy(async()=>{
      if(sending){status.textContent='Sync in progress. Try again in a moment.';return;}
      const {error}=await _sbClient.from('today_widget').delete().eq('user_id',_userId);
      if(error)throw error;
      enabled=false;actionEnabled=false;sent=undefined;
      status.textContent='Widget disconnected.';
    });
    document.body.append(ui);
    ui.addEventListener('close',()=>{ui.remove();ui=null;},{once:true});
    ui.showModal();
  }
  window.openTodayWidgetSetup = openPanel;
})();
