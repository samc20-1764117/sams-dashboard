/* Optional Today feed. The dashboard stays the source of truth. */
(() => {
  let enabled, checking, latest, sent, sending, timer, ui, pairBusy = false;
  const hex = bytes => Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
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
            .select('user_id').eq('user_id',_userId).maybeSingle();
          if (!error) enabled = Boolean(data);
        } finally { checking = false; }
      }
      if (!enabled || !latest) return;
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
        const snapshot = input.nearby || !keep ? input : {...input,nearby:keep};
        const {error,data} = await _sbClient.from('today_widget')
          .update({snapshot, updated_at:new Date().toISOString()})
          .eq('user_id',owner).eq('updated_at',row.updated_at).select('user_id');
        if (error) return;
        if (data?.length) { sent = key; break; }
      }
    } catch { /* Never interrupt dashboard rendering. */ }
    finally { sending = false; }
  }
  function snapshotFor(date, sorted, done, total) {
    return {date,done,total,items:sorted.filter(t => !t.done).slice(0,7).map(t => ({
      title:String(t.name || '').replace(/[\x00-\x1f\x7f]/g,' ').trim().slice(0,90),
      color:catColor(t),important:Boolean(t.important)
    }))};
  }
  function adjacentDates() {
    if (typeof mGetTodayTasks !== 'function' || typeof _mTodayOffset !== 'number') return null;
    const prev = _mTodayOffset, days = {};
    try {
      for (const n of [-1,1]) {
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
    latest = snapshotFor(date,sorted,done,total);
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
    ui.innerHTML='<h2 style="margin-top:0">iPhone Today widget</h2><p>Pair Scriptable to this dashboard. The setup code only reads your Today widget and replaces any previous code.</p><button type="button" data-pair>Generate setup code</button> <button type="button" data-revoke>Disconnect widget</button><p role="status"></p><textarea hidden readonly rows="3" style="width:100%" aria-label="Private setup code"></textarea> <button type="button" data-copy hidden>Copy setup code</button><form method="dialog" style="margin-top:14px"><button>Close</button></form>';
    const status=ui.querySelector('[role=status]'), box=ui.querySelector('textarea'), copy=ui.querySelector('[data-copy]');
    const pair=ui.querySelector('[data-pair]'), revoke=ui.querySelector('[data-revoke]');
    copy.onclick=async()=>{try{await navigator.clipboard.writeText(box.value);status.textContent='Copied. Paste it only into Scriptable on your iPhone.';}catch{box.select();status.textContent='Copy the selected code.';}};
    const withBusy=action=>async()=>{
      if(pairBusy) return;
      pairBusy=true;pair.disabled=true;revoke.disabled=true;box.hidden=true;copy.hidden=true;box.value='';
      try{await action();}catch{status.textContent='Could not update pairing. Check the dashboard connection and try again.';}
      finally{pairBusy=false;pair.disabled=false;revoke.disabled=false;}
    };
    pair.onclick=withBusy(async()=>{
      if(sending){status.textContent='Sync in progress. Try again in a moment.';return;}
      if (!isPublicKey(cfg.key) || !/^https:\/\/[a-z0-9]+\.supabase\.co\/?$/i.test(cfg.url)) {
        status.textContent='Widget requires the public key for a hosted Supabase project.';
        return;
      }
      const token=hex(crypto.getRandomValues(new Uint8Array(32)));
      const token_hash=hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))));
      const snapshot=latest?.date===currentDate()?latest:null;
      const {error}=await _sbClient.from('today_widget').upsert({user_id:_userId,token_hash,snapshot,updated_at:new Date().toISOString()});
      if(error)throw error;
      enabled=true;sent=JSON.stringify(snapshot);
      box.value=JSON.stringify({token,url:cfg.url,key:cfg.key});box.hidden=false;copy.hidden=false;
      status.textContent='Paste this code into the Today script in Scriptable. Keep it private.';
    });
    revoke.onclick=withBusy(async()=>{
      if(sending){status.textContent='Sync in progress. Try again in a moment.';return;}
      const {error}=await _sbClient.from('today_widget').delete().eq('user_id',_userId);
      if(error)throw error;
      enabled=false;sent=undefined;
      status.textContent='Widget disconnected.';
    });
    document.body.append(ui);
    ui.addEventListener('close',()=>{ui.remove();ui=null;},{once:true});
    ui.showModal();
  }
  window.openTodayWidgetSetup = openPanel;
})();
