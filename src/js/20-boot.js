/* =========================================================
   BOOT
   ========================================================= */
setInterval(()=>{$('#shiftPill').textContent=shiftFor();if(SHARED)subscribeSite();if(cur==='dash'&&!$('#scrim')&&!$('.dlg'))scheduleRender()},60000);
/* ---------- Standalone mode: Google Apps Script web app backed by a Google Sheet ----------
   Same document API the page uses on claude.ai (doc/collection, set/delete, onSnapshot),
   kept fresh by polling the server for rows changed since the last check. */
function makeGasDb(){
  const store=new Map(),listeners=new Set();let since=0,ready=false,timer=null,busy=false;
  const col=c=>{if(!store.has(c))store.set(c,new Map());return store.get(c)};
  const toErr=e=>{const m=String(e&&e.message||e||'');return /DENIED:/.test(m)?{code:'invalid_argument',message:m.replace(/^.*DENIED:\s*/,'')}:{code:'unavailable',message:m||'connection problem'}};
  const run=(fn,...a)=>new Promise((res,rej)=>google.script.run.withSuccessHandler(res).withFailureHandler(e=>rej(toErr(e)))[fn](...a));
  const md={fromCache:false,hasPendingWrites:false};
  function notify(touched){for(const l of listeners)if(!touched||touched.has(l.c))l.fire()}
  function apply(docs){const t=new Set();for(const x of docs){const m=col(x.c);if(x.del)m.delete(x.id);else m.set(x.id,x.d);t.add(x.c)}return t}
  async function poll(){if(busy)return;busy=true;
    try{const r=await run('changes',Math.max(0,since-5000));since=Math.max(since,+r.ts||0);const t=apply(r.docs||[]);
      if(GAS_OFFLINE){GAS_OFFLINE=false;scheduleRender()}
      if(!ready){ready=true;notify(null)}else if(t.size)notify(t)}
    catch(e){if(!GAS_OFFLINE){GAS_OFFLINE=true;scheduleRender()}}
    finally{busy=false;updateSync()}}
  function start(){poll();clearInterval(timer);timer=setInterval(()=>{if(!document.hidden)poll()},20000);
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)poll()});window.addEventListener('focus',poll)}
  function listen(c,fire){const l={c,fire};listeners.add(l);if(ready)setTimeout(fire,0);return ()=>listeners.delete(l)}
  function query(c,ord,lim){return{
    orderBy:(f,d)=>query(c,[f,d||'asc'],lim),limit:n=>query(c,ord,n),
    onSnapshot(next){return listen(c,()=>{let list=[...col(c).entries()].map(([id,d])=>({id,d}));
      if(ord){const [f,dir]=ord;list.sort((a,b)=>String(a.d[f]??'').localeCompare(String(b.d[f]??''))*(dir==='desc'?-1:1))}
      if(lim)list=list.slice(0,lim);
      const docs=list.map(x=>({id:x.id,exists:true,data:()=>x.d,metadata:md}));next({docs,size:docs.length,empty:!docs.length,metadata:md,docChanges:()=>[]})})}}}
  function docRef(c,id){return{id,path:c+'/'+id,
    async set(data){const prev=col(c).get(id);const body=clone(data);col(c).set(id,body);notify(new Set([c]));
      let flat={};try{flat=flatFor(c,body)}catch(e){}
      try{const r=await run('put',c,id,JSON.stringify(body),JSON.stringify(flat));since=Math.max(since,0)}
      catch(e){if(prev===undefined)col(c).delete(id);else col(c).set(id,prev);notify(new Set([c]));throw e}},
    async delete(){const prev=col(c).get(id);col(c).delete(id);notify(new Set([c]));
      try{await run('remove',c,id)}catch(e){if(prev!==undefined)col(c).set(id,prev);notify(new Set([c]));throw e}},
    onSnapshot(next){return listen(c,()=>{const d=col(c).get(id);next({id,exists:d!==undefined,data:()=>d,metadata:md})})}}}
  const db={doc(p){const s=p.split('/');return docRef(s.slice(0,-1).join('/'),s[s.length-1])},
    collection(c){const q=query(c,null,null);q.doc=id=>docRef(c,id||uid());q.path=c;return q}};
  return {db,start,run,poll}}

/* ---------- Installed app mode: works offline, syncs with the Apps Script server ----------
   Every change is saved on this device first (IndexedDB) and queued; the queue is sent in order
   whenever there is a connection and a valid Google sign-in. The server's changes are pulled
   every 20 seconds and when the app comes back to the foreground. */
const idb=(()=>{let dbp=null;
  const open=()=>dbp||(dbp=new Promise((res,rej)=>{const r=indexedDB.open('nh-site-docs',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)}));
  const tx=(mode,fn)=>open().then(db=>new Promise((res,rej)=>{const t=db.transaction('kv',mode);const req=fn(t.objectStore('kv'));t.oncomplete=()=>res(req&&req.result);t.onerror=()=>rej(t.error)}));
  return {get:k=>tx('readonly',s=>s.get(k)),set:(k,v)=>tx('readwrite',s=>s.put(v,k)),clear:()=>tx('readwrite',s=>s.clear())}})();

/* ---------- This device: a random ID sent with every request. Facilitators work only from devices approved for their site. ---------- */
const DEVICE_ID=(()=>{let d='';try{d=localStorage.getItem('nh-device')||''}catch(e){}
  if(!/^[A-Za-z0-9_-]{20,64}$/.test(d)){const b=new Uint8Array(18);crypto.getRandomValues(b);d=btoa(String.fromCharCode(...b)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
    try{localStorage.setItem('nh-device',d)}catch(e){} /* without storage (private browsing) the ID lasts until the app is closed */}
  return d})();
const DEVICE_LABEL=(()=>{const ua=navigator.userAgent||'';const os=/iPad/.test(ua)?'iPad':/iPhone/.test(ua)?'iPhone':/Android/.test(ua)?(/Mobile/.test(ua)?'Android phone':'Android tablet'):/Windows/.test(ua)?'Windows':/CrOS/.test(ua)?'Chromebook':/Mac OS/.test(ua)?'Mac':'Device';
  const br=/Edg\//.test(ua)?'Edge':/Chrome\//.test(ua)?'Chrome':/Firefox\//.test(ua)?'Firefox':/Safari\//.test(ua)?'Safari':'';return os+(br?' · '+br:'')})();
const deviceCode=id=>{const s=String(id||'').replace(/[^A-Za-z0-9]/g,'').toUpperCase();return s.slice(0,4)+'-'+s.slice(4,8)};
let DEVICE_BLOCK=null,DEVS=null;
async function deviceBlocked(e){const first=!DEVICE_BLOCK;DEVICE_BLOCK={message:e.message,code:e.devCode||deviceCode(DEVICE_ID)};
  if(first){try{localStorage.removeItem('nh-session')}catch(x){}if(API)await API.clearAll()} /* nothing stays on a device that isn't allowed */
  showDeviceBlock()}
function showDeviceBlock(){const b=DEVICE_BLOCK;$('#view').innerHTML=`<div class="card" style="max-width:560px;margin:40px auto;text-align:center">
  <img class="signlogo" src="${LOGO}" alt="the 12 neighbours community" width="400" height="177">
  <h1 style="font-size:20px">This device needs to be approved</h1><p class="sub" style="margin:6px auto 12px">${esc(b.message)}</p>
  <p class="meta" style="margin:0">Device code</p><div style="font:700 30px/1.2 ui-monospace,Consolas,monospace;letter-spacing:3px;margin:4px 0 14px">${esc(b.code)}</div>
  <p class="sub" style="margin:0 auto 16px;text-align:left">A supervisor or manager of this site approves it in NH Site Docs under <b>This site → Devices</b>, after checking the code matches. Or they can sign in on this device with their own account and approve it there.</p>
  <div class="qa" style="justify-content:center"><button class="btn pri" type="button" id="devRetry">Check again</button><button class="btn" type="button" id="devSwitch">Use a different account</button></div></div>`;
  $('#devRetry').onclick=()=>location.reload();
  $('#devSwitch').onclick=()=>{try{if(window.google&&google.accounts&&google.accounts.id)google.accounts.id.disableAutoSelect()}catch(e){}forgetToken();try{localStorage.removeItem('nh-session')}catch(e){}location.reload()}}
function makeApiDb(){
  const store=new Map(),listeners=new Set(),pendingKeys=new Set();let since=0,ready=false,busy=false,outbox=[],saveT=null,timer=null;
  const col=c=>{if(!store.has(c))store.set(c,new Map());return store.get(c)};
  const md={fromCache:false,hasPendingWrites:false};
  const toErr=m=>{m=String(m||'');if(/DEVICE:/.test(m)){const [why,code]=m.replace(/^.*DEVICE:\s*/,'').split('||');return {code:'device',message:why,devCode:code||''}}return /AUTH:/.test(m)?{code:'unauthenticated',message:m.replace(/^.*AUTH:\s*/,'')}:/DENIED:/.test(m)?{code:'invalid_argument',message:m.replace(/^.*DENIED:\s*/,'')}:{code:'server',message:m||'unknown problem'}};
  async function run(fn,...args){
    if(navigator.onLine===false)throw {code:'unavailable',message:'No internet connection'};
    const token=await getToken();if(!token){needSignIn();throw {code:'unauthenticated',message:'Sign in again'}}
    let r;try{const res=await fetch(NH_CONFIG.apiUrl,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({fn,args,token,device:DEVICE_ID,label:DEVICE_LABEL}),redirect:'follow'});r=await res.json()}
    catch(e){throw {code:'unavailable',message:'Can\'t reach the server'}}
    if(!r||!r.ok){const e=toErr(r&&r.error);if(e.code==='unauthenticated'){forgetToken();needSignIn()}if(e.code==='device')await deviceBlocked(e);throw e}
    return r.result}
  function notify(t){for(const l of listeners)if(!t||t.has(l.c))l.fire()}
  function persist(){clearTimeout(saveT);saveT=setTimeout(()=>{idb.set('store',[...store].map(([c,m])=>[c,[...m]])).catch(()=>{});idb.set('since',since).catch(()=>{});idb.set('outbox',outbox).catch(()=>{})},300)}
  function counts(){pendingKeys.clear();outbox.forEach(o=>pendingKeys.add(o.c+'|'+o.id));const before=PENDING;PENDING=outbox.length;if(before!==PENDING){updateSync();scheduleRender()}}
  function apply(docs){const t=new Set();for(const x of docs){if(pendingKeys.has(x.c+'|'+x.id))continue;const m=col(x.c);if(x.del)m.delete(x.id);else m.set(x.id,x.d);t.add(x.c)}return t}
  /* op.prev = the value before this device's unsynced changes, so a refused change can be undone here too. */
  function queue(op){const earlier=outbox.find(o=>o.c===op.c&&o.id===op.id);if(earlier)op.prev=earlier.prev;outbox=outbox.filter(o=>o!==earlier);outbox.push(op);counts();persist();setTimeout(poll,30)}
  function undo(o){const m=col(o.c);if(o.prev==null)m.delete(o.id);else m.set(o.id,o.prev);notify(new Set([o.c]))}
  async function flush(){
    while(outbox.length){const o=outbox[0];
      try{if(o.op==='put')await run('put',o.c,o.id,o.json,o.flat);else await run('remove',o.c,o.id)}
      catch(e){if(e.code==='invalid_argument'){toast('A change could not be saved: '+e.message,'err');outbox.shift();counts();undo(o);persist();continue}throw e}
      outbox.shift();counts();persist()}}
  async function poll(){if(busy||DEVICE_BLOCK)return;busy=true;const wasOff=GAS_OFFLINE;
    try{await flush();const r=await run('changes',Math.max(0,since-5000));since=Math.max(since,+r.ts||0);const t=apply(r.docs||[]);persist();
      GAS_OFFLINE=false;if(!ready){ready=true;notify(null)}else if(t.size)notify(t)}
    catch(e){if(e.code==='unavailable')GAS_OFFLINE=true}
    finally{busy=false;updateSync();if(wasOff!==GAS_OFFLINE)scheduleRender()}}
  async function load(){try{const [s,sn,ob]=await Promise.all([idb.get('store'),idb.get('since'),idb.get('outbox')]);
    if(s)for(const [c,arr] of s)store.set(c,new Map(arr));since=+sn||0;outbox=Array.isArray(ob)?ob:[];counts();if(s&&s.length){ready=true;notify(null)}}catch(e){}}
  function start(){poll();clearInterval(timer);timer=setInterval(()=>{if(!document.hidden)poll()},20000);
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)poll()});window.addEventListener('online',poll);window.addEventListener('focus',poll)}
  function listen(c,fire){const l={c,fire};listeners.add(l);if(ready)setTimeout(fire,0);return ()=>listeners.delete(l)}
  function query(c,ord,lim){return{orderBy:(f,d)=>query(c,[f,d||'asc'],lim),limit:n=>query(c,ord,n),
    onSnapshot(next){return listen(c,()=>{let list=[...col(c).entries()].map(([id,d])=>({id,d}));
      if(ord){const [f,dir]=ord;list.sort((a,b)=>String(a.d[f]??'').localeCompare(String(b.d[f]??''))*(dir==='desc'?-1:1))}
      if(lim)list=list.slice(0,lim);const docs=list.map(x=>({id:x.id,exists:true,data:()=>x.d,metadata:md}));next({docs,size:docs.length,empty:!docs.length,metadata:md,docChanges:()=>[]})})}}}
  function docRef(c,id){return{id,path:c+'/'+id,
    async set(data){const before=col(c).get(id);const body=clone(data);col(c).set(id,body);notify(new Set([c]));let flat={};try{flat=flatFor(c,body)}catch(e){}
      queue({op:'put',c,id,json:JSON.stringify(body),flat:JSON.stringify(flat),prev:before===undefined?null:clone(before)})},
    async delete(){const before=col(c).get(id);col(c).delete(id);notify(new Set([c]));queue({op:'remove',c,id,prev:before===undefined?null:clone(before)})},
    onSnapshot(next){return listen(c,()=>{const d=col(c).get(id);next({id,exists:d!==undefined,data:()=>d,metadata:md})})}}}
  const db={doc(p){const s=p.split('/');return docRef(s.slice(0,-1).join('/'),s[s.length-1])},collection(c){const q=query(c,null,null);q.doc=id=>docRef(c,id||uid());q.path=c;return q}};
  async function clearAll(){store.clear();outbox=[];since=0;counts();try{await idb.clear()}catch(e){}}
  return {db,start,run,poll,load,clearAll,pending:()=>outbox.length}}

/* ---------- Google sign-in (Google Identity Services) ---------- */
let TOKEN=null,TOKEN_EXP=0,gisReady=null,credWaiters=[],AFTER_SIGNIN=null;
const jwtExp=t=>{try{return JSON.parse(atob(t.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))).exp*1000}catch(e){return 0}};
try{const s=JSON.parse(localStorage.getItem('nh-token')||'null');if(s&&s.exp>Date.now()+60000){TOKEN=s.t;TOKEN_EXP=s.exp}}catch(e){}
function forgetToken(){TOKEN=null;TOKEN_EXP=0;try{localStorage.removeItem('nh-token')}catch(e){}}
function loadGis(){return gisReady||(gisReady=new Promise((res,rej)=>{
    if(window.google&&google.accounts&&google.accounts.id)return res();
    const s=document.createElement('script');s.src='https://accounts.google.com/gsi/client';s.async=true;s.onload=()=>res();s.onerror=()=>{gisReady=null;rej(new Error('Google sign-in could not load. Check the connection.'))};document.head.appendChild(s)})
  .then(()=>google.accounts.id.initialize({client_id:NH_CONFIG.clientId,callback:onCredential,auto_select:true,cancel_on_tap_outside:false,itp_support:true,use_fedcm_for_prompt:true,hd:NH_CONFIG.domain||undefined})))}
function onCredential(resp){if(!resp||!resp.credential)return;TOKEN=resp.credential;TOKEN_EXP=jwtExp(TOKEN);
  try{localStorage.setItem('nh-token',JSON.stringify({t:TOKEN,exp:TOKEN_EXP}))}catch(e){}
  credWaiters.splice(0).forEach(f=>f(TOKEN));
  if(SIGNIN_NEEDED){SIGNIN_NEEDED=false;updateSync();scheduleRender()}
  if(AFTER_SIGNIN){const f=AFTER_SIGNIN;AFTER_SIGNIN=null;f()}else if(API)API.poll()}
async function getToken(){
  if(TOKEN&&TOKEN_EXP>Date.now()+60000)return TOKEN;
  if(SIGNIN_NEEDED)return null;
  try{await loadGis()}catch(e){return null}
  return new Promise(res=>{const first=!credWaiters.length;credWaiters.push(res);
    if(first)try{google.accounts.id.prompt()}catch(e){}
    setTimeout(()=>{const i=credWaiters.indexOf(res);if(i>=0){credWaiters.splice(i,1);res(null)}},8000)})}
function needSignIn(){if(!SIGNIN_NEEDED){SIGNIN_NEEDED=true;updateSync();scheduleRender()}}
function renderSignInButton(el){loadGis().then(()=>{el.innerHTML='';google.accounts.id.renderButton(el,{theme:'outline',size:'large',text:'signin_with',shape:'pill'})}).catch(e=>{el.textContent=e.message})}
async function signOut(){const n=API?API.pending():0;
  if(!await ask({title:'Sign out of this device?',body:(n?`<b>${n} change${n>1?'s have':' has'} not synced yet and will be lost.</b> Connect to the internet and wait for them to sync first.\n\n`:'')+'This removes the records stored on this device. Everything already synced stays in Google Drive.',ok:'Sign out',danger:true}))return;
  try{if(window.google&&google.accounts&&google.accounts.id)google.accounts.id.disableAutoSelect()}catch(e){}
  forgetToken();try{localStorage.removeItem('nh-session')}catch(e){}if(API)await API.clearAll();location.reload()}
function showSignIn(msg){$('#view').innerHTML=`<div class="card" style="max-width:520px;margin:40px auto;text-align:center">
  <img class="signlogo" src="${LOGO}" alt="the 12 neighbours community" width="400" height="177"><p class="meta" style="margin:0 0 4px">NH Site Docs · Neighbourly Homes</p>
  <h1 style="font-size:20px">Sign in</h1><p class="sub" style="margin:6px auto 16px">Use your ${esc(NH_CONFIG.domain||'12 Neighbours')} Google account. After the first sign-in, this device keeps working even without internet.</p>
  ${msg?`<div class="infob warn" style="text-align:left;margin-bottom:14px">${esc(msg)}</div>`:''}<div id="gisMain" style="display:flex;justify-content:center;min-height:44px"></div></div>`;
  renderSignInButton($('#gisMain'))}
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();INSTALL_PROMPT=e;if(cur==='setup')scheduleRender()});

async function bootApi(){
  MODE='api';
  if(!NH_CONFIG.apiUrl||!NH_CONFIG.clientId){$('#view').innerHTML=`<div class="card empty">This copy of NH Site Docs isn't connected yet. A manager needs to fill in <b>config.js</b> (see SETUP.md).</div>`;return}
  try{LAUNCH_SITE=new URLSearchParams(location.search).get('site')||''}catch(e){}
  API=makeApiDb();GAS=API;await API.load();
  let sess=null;try{sess=JSON.parse(localStorage.getItem('nh-session')||'null')}catch(e){}
  const applySess=u=>{SERVER_API_SEEN=+u.serverApi||0;MY_UID=u.email||null;applyRole(u.role);SHEET_URL=u.sheetUrl||'';SITE_SHEETS=u.siteSheets||{};SITE_FOLDERS=u.siteFolders||{};ARCHIVE_URL=u.recordsUrl||'';ALLOWED_RAW=Array.isArray(u.sites)&&u.sites.length?u.sites:null};
  let started=false;const startApp=()=>{if(started)return;started=true;API_STARTED=true;DBX=API.db;SHARED=true;CFG_READY=false;subscribeAll();API.start();render()};
  const refresh=async()=>{try{const u=await API.run('whoami');if(sess&&sess.email&&u.email!==sess.email){await API.clearAll()}sess=u;localStorage.setItem('nh-session',JSON.stringify(u));applySess(u);startApp();render()}
    catch(e){if(e.code==='device')return;if(e.code==='invalid_argument'){forgetToken();try{localStorage.removeItem('nh-session')}catch(x){}await API.clearAll();showSignIn(e.message)}
      else if(e.code==='unauthenticated'&&!started){AFTER_SIGNIN=refresh;showSignIn()}else if(e.code==='server'&&!started){AFTER_SIGNIN=refresh;showSignIn('The NH Site Docs server ran into a problem, so you cannot sign in right now. Tell a manager or administrator: '+e.message)}
      else if(!started){GAS_OFFLINE=true;showSignIn('No connection. Connect to the internet for the first sign-in on this device.')}}};
  if(sess){applySess(sess);startApp();refresh()}
  else{AFTER_SIGNIN=refresh;showSignIn();if(TOKEN)refresh()}
  if('serviceWorker' in navigator&&location.protocol!=='file:'){
    /* Pick up new versions while the app stays open: check when it comes back to the foreground and every 30 minutes.
       When a new version takes over, reload, unless a form is open, so nothing typed is lost. */
    const hadSW=!!navigator.serviceWorker.controller;let pendingReload=false;
    const reloadIfIdle=()=>{if(document.querySelector('#scrim')){if(!pendingReload)toast('A new version of the app is ready. It loads after you save or close this form.');pendingReload=true;return}location.reload()};
    navigator.serviceWorker.addEventListener('controllerchange',()=>{if(hadSW)reloadIfIdle()});
    setInterval(()=>{if(pendingReload)reloadIfIdle()},5000);
    navigator.serviceWorker.register('sw.js').then(reg=>{const check=()=>reg.update().catch(()=>{});
      document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')check()});setInterval(check,30*60*1000)}).catch(()=>{})}}

(async function boot(){
  if(window.NH_CONFIG){await bootApi();return}
  if(window.google&&google.script&&google.script.run){
    MODE='gas';const g=makeGasDb();
    try{const u=await g.run('whoami');MY_UID=u.email||null;applyRole(u.role);SHEET_URL=u.sheetUrl||'';ARCHIVE_URL=u.archiveUrl||'';WEBAPP_URL=u.webAppUrl||'';ALLOWED_RAW=Array.isArray(u.sites)&&u.sites.length?u.sites:null;
      LAUNCH_SITE=await new Promise(res=>{try{google.script.url.getLocation(loc=>res((loc&&loc.parameter&&loc.parameter.site)||''))}catch(e){res('')}})}
    catch(e){$('#view').innerHTML=`<div class="card empty"><b>You don't have access to NH Site Docs.</b><br>${esc(e.message||'')}<br>Ask a manager to add your email to the Access tab of the data sheet.</div>`;MODE='denied';return}
    GAS=g;DBX=g.db;SHARED=true;CFG_READY=false;subscribeAll();g.start();render();return}
  if(window.claude&&typeof window.claude.use==='function'){MODE='claude';
    try{[DBX,USER,DL]=await Promise.all([claude.use('db'),claude.use('user'),claude.use('downloads')])}catch(e){}}
  if(DBX){SHARED=true;CFG_READY=false;
    if(USER){try{MY_UID=await USER.id()}catch(e){}let ed=false;try{ed=await USER.canEdit()}catch(e){}applyRole(ed?'Administrator':'Facilitator');try{const w=await USER.can('data.write');if(w===false)applyRole('Viewer')}catch(e){}}
    else applyRole('Facilitator')
    subscribeAll()}
  else{MODE='local';try{LAUNCH_SITE=new URLSearchParams(location.search).get('site')||''}catch(e){}loadLocal();applyLaunchSite()}
  render()})();
if(!(window.google&&window.google.script)&&!window.NH_CONFIG)render();
