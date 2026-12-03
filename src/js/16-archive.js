/* =========================================================
   ARCHIVE (old log entries, past participants, archived staff)
   ========================================================= */
const ARCH={tab:'logs',m:'notes',from:'',to:'',list:null,q:'',months:12,busy:false};
function archivedRecHTML(m,r){const mod=M[m];let rows='';
  for(const f of mod.fields){if(!f.k||f.t==='info'||(f.show&&!f.show(r)))continue;let v=r[f.k];
    if(f.t==='unit')v=r[f.k+'Label']||v;else if(f.t==='multi')v=(v||[]).join(', ');else if(f.t==='yntable')v=f.o.map(optLabel).map(o=>`${o}: ${(v||{})[o]?.v||'—'}`).join('; ');
    if(v===''||v==null)continue;rows+=`<tr><td style="font-weight:600;width:38%;vertical-align:top">${esc(f.l)}</td><td style="white-space:pre-wrap">${esc(v)}</td></tr>`}
  return `<div style="max-height:52vh;overflow:auto"><table>${rows}</table><p class="meta">Created ${esc(new Date(r.createdAt).toLocaleString())} by ${esc(r.createdBy||'?')}</p></div>`}
/* ---------- Devices: approve the work laptops, desktops and phones Facilitators use with the site account ---------- */
const DEVICE_RULE='Approve only a 12 Neighbours work laptop, desktop or phone used at this site, never a personal device or a tablet.';
const looksTablet=label=>/iPad|tablet/i.test(String(label||''));
const siteNameOf=k=>((S().sites||{})[k]||{}).name||k||'';
async function loadDevs(){try{DEVS=await API.run('devices');DEVS.at=Date.now()}catch(e){if(e.code==='device')return;DEVS={error:e.message||'Could not load devices.'}}if(cur==='devices')render()}
function renderDevices(v){
  let h=`<h1>Devices<span class="sopref">${esc(site().name)}</span></h1><p class="sub">Facilitators sign in only with the site's own account (marked <b>Site account</b> on the Access tab), on a device approved for this site. Supervisors, managers and administrators can use their own accounts on any device. A device waiting for approval shows a code on its screen: check it matches before you approve it.</p>`;
  if(MODE!=='api'){v.innerHTML=h+'<div class="card empty">Device approval applies to the installed app, opened from the site\'s NH Site Docs address.</div>';return}
  if(!DEVS||(!DEVS.error&&Date.now()-DEVS.at>60000)){v.innerHTML=h+'<div class="card empty">Loading devices…</div>';if(!DEVS||!DEVS.loading){DEVS=Object.assign(DEVS||{},{loading:true});loadDevs()}return}
  if(DEVS.error){v.innerHTML=h+`<div class="card empty">${esc(DEVS.error)} <button class="btn sm" type="button" id="devReload">Try again</button></div>`;$('#devReload').onclick=()=>{DEVS=null;render()};return}
  const k=curSite(),me=DEVS.me,mine=me&&me.status==='Active'&&me.site===k;
  if(me)h+=`<div class="card" style="margin-bottom:14px"><div class="toolbar" style="gap:10px"><b style="font-size:15px">This device</b><span style="font-family:ui-monospace,Consolas,monospace">${esc(me.code)}</span>${mine?pill('Approved','ok'):''}<span style="flex:1"></span>
    ${mine?'':`<button class="btn" type="button" data-devok="${esc(me.id)}">Approve this device for ${esc(site().name)}</button>`}</div>
    <p class="meta" style="margin:6px 0 0">${mine?`Approved for ${esc(site().name)}: the site account can sign in here.`:me.status==='Active'?`Approved for ${esc(siteNameOf(me.site))}.`:'Not approved. '+DEVICE_RULE}</p></div>`;
  const list=DEVS.list.filter(d=>d.site===k||!d.site).sort((a,b)=>(a.status==='Waiting'?0:1)-(b.status==='Waiting'?0:1)||String(b.requested).localeCompare(String(a.requested)));
  const ago=s=>s?new Date(s).toLocaleString():'';
  h+=`<div class="toolbar"><button class="btn sm" type="button" id="devReload">↻ Refresh</button></div>`;
  h+=list.length?`<div class="tblwrap"><table><thead><tr><th>Code</th><th>Name</th><th>Status</th><th>Requested by</th><th>Approved by</th><th>Last used</th><th></th></tr></thead><tbody>${list.map(d=>`<tr>
    <td style="font-family:ui-monospace,Consolas,monospace;white-space:nowrap">${esc(d.code)}${d.mine?' <span class="meta" style="margin:0">(this device)</span>':''}</td><td>${esc(d.name)}</td>
    <td>${pill(d.status,d.status==='Active'?'ok':d.status==='Waiting'?'warn':'')}</td><td>${esc(d.requestedBy)}<br><span class="meta" style="margin:0">${esc(ago(d.requested))}</span></td>
    <td>${esc(d.approvedBy)}</td><td>${esc(ago(d.lastSeen))}</td>
    <td style="white-space:nowrap">${d.status==='Active'?`<button class="btn sm danger" type="button" data-devoff="${esc(d.id)}">Remove</button>`:`<button class="btn sm pri" type="button" data-devok="${esc(d.id)}">Approve</button>`}</td></tr>`).join('')}</tbody></table></div>`
    :'<div class="card empty">No devices yet for this site. When the site account signs in on a new device, it appears here as Waiting.</div>';
  v.innerHTML=h;
  $('#devReload').onclick=()=>{DEVS=null;render()};
  v.querySelectorAll('[data-devok]').forEach(b=>b.onclick=async()=>{const d=DEVS.list.find(x=>x.id===b.dataset.devok)||{id:b.dataset.devok,code:me.code,name:DEVICE_LABEL};
    const a=await ask({title:`Approve device ${d.code}?`,body:`The site account will be able to sign in on it for ${esc(site().name)}. ${DEVICE_RULE} Check the code matches the one on the device's screen.${looksTablet(d.name)?' <b>This device reports itself as a tablet.</b>':''}`,ok:'Approve',fields:[{l:'Device name (e.g. Office laptop, Site phone)',v:d.name||'',req:1}]});
    if(!a)return;try{await API.run('registerDevice',d.id,k,String(a[0]).trim());toast('Device approved');DEVS=null;render()}catch(e){toast(e.message||'Could not approve the device','err')}});
  v.querySelectorAll('[data-devoff]').forEach(b=>b.onclick=async()=>{const d=DEVS.list.find(x=>x.id===b.dataset.devoff);
    if(!await ask({title:`Remove device ${d.code}?`,body:`${d.name||'This device'} will stop working for the site account, and the records stored on it are cleared the next time it connects. Use this for a lost, replaced or retired device.`,ok:'Remove',danger:true}))return;
    try{await API.run('revokeDevice',d.id);toast('Device removed');DEVS=null;render()}catch(e){toast(e.message||'Could not remove the device','err')}})}
function renderArchive(v){
  const tabs=[['logs','Log entries'],['people','Past participants'],['staff','Former staff'],...(CAN_ADMIN&&CAN_WRITE?[['run','Archive old entries']]:[])];
  if(!tabs.some(t=>t[0]===ARCH.tab))ARCH.tab='logs';
  let h=`<h1>Archive<span class="sopref">${esc(site().name)}</span></h1>
  <p class="sub">Records the site no longer works from day to day. Nothing here is deleted: archived log entries stay searchable and can be restored, and past participants and archived staff keep their history.</p>
  <div class="seg" role="tablist" style="margin-bottom:14px">${tabs.map(([id,l])=>`<button type="button" class="${ARCH.tab===id?'on':''}" data-tab="${id}" role="tab" aria-selected="${ARCH.tab===id}">${l}</button>`).join('')}</div>`;
  if(ARCH.tab==='logs'){
    h+=`<div class="toolbar"><select id="arM" class="chip" aria-label="Log">${MODS.map(m=>`<option value="${m}" ${m===ARCH.m?'selected':''}>${esc(M[m].nav)}</option>`).join('')}</select>
     <label class="meta" style="margin:0" for="arFrom">From</label><input id="arFrom" type="date" value="${esc(ARCH.from)}" style="border:1px solid var(--line);border-radius:8px;padding:5px 8px;background:var(--panel)">
     <label class="meta" style="margin:0" for="arTo">To</label><input id="arTo" type="date" value="${esc(ARCH.to)}" style="border:1px solid var(--line);border-radius:8px;padding:5px 8px;background:var(--panel)">
     <button class="btn pri" type="button" id="arLoad">${ARCH.busy?'Loading…':'Search archive'}</button>
     ${ARCH.list&&ARCH.list.length?`<input class="search" id="arQ" placeholder="Filter results…" aria-label="Filter results" value="${esc(ARCH.q)}"><button class="btn sm" type="button" id="arCsv">⇩ CSV</button>`:''}</div>`;
    if(ARCH.list){const q=ARCH.q.toLowerCase();const list=ARCH.list.filter(r=>!q||JSON.stringify(r).toLowerCase().includes(q));const mod=M[ARCH.m];
      h+=list.length?`<div class="tblwrap"><table><thead><tr>${mod.cols.map(c=>`<th>${esc(colLabel(ARCH.m,c))}</th>`).join('')}</tr></thead><tbody>${list.slice(0,500).map((r,i)=>`<tr class="click" data-ar="${i}" tabindex="0">${mod.cols.map(c=>`<td class="clip">${cellVal(ARCH.m,r,c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div><p class="meta">${list.length} archived entr${list.length===1?'y':'ies'}${list.length>500?' (showing 500)':''}</p>`
        :`<div class="card empty">No archived ${esc(mod.nav.toLowerCase())} for ${esc(site().name)} in that range.</div>`}
    else h+=`<div class="card empty">Choose a log and a date range, then search. Leave the dates blank to see everything archived for this site.</div>`}
  if(ARCH.tab==='people')h+=`<div class="toolbar"><input class="search" id="pastQ" placeholder="Search past participants…" aria-label="Search past participants" value="${esc(pastQ)}"></div><div id="pastList">${pastParticipantsHTML(pastQ)}</div>`;
  if(ARCH.tab==='staff'){const arch=staffOf(curSite()).filter(s=>s.status==='Archived');
    h+=arch.length?`<div class="tblwrap"><table><thead><tr><th>Name</th><th>Role</th><th>Start</th><th>End</th><th></th></tr></thead><tbody>${arch.map(s=>`<tr><td>${esc(s.name)}</td><td>${esc(s.role)}</td><td>${esc(fmtDate(s.start))}</td><td>${esc(fmtDate(s.end))}</td><td>${siteEditable()?`<button class="btn sm" type="button" data-sr="${esc(s.id)}">Restore to roster</button>`:''}</td></tr>`).join('')}</tbody></table></div>`:`<div class="card empty">No former staff for this site.</div>`}
  if(ARCH.tab==='run'){const cand=archiveCandidates(ARCH.months);const total=MODS.reduce((a,m)=>a+cand[m].length,0);
    h+=`<div class="card" style="max-width:720px"><p style="margin-top:0">Moves <b>closed</b> entries older than the cutoff out of the live logs into the archive${SERVER()?' (a yearly archive spreadsheet in each site\'s Drive folder)':''}. This keeps the app quick as years of records build up. Open items are never archived: unresolved follow-ups, open incidents, unfinished work orders, active intakes, pending requests and requisitions, wellness check-ins not done, unacknowledged handoffs, and visitors still signed in.</p>
     <div class="toolbar"><label for="arMonths"><b>Archive entries older than</b></label><select id="arMonths" class="chip">${[3,6,12,18,24,36].map(n=>`<option value="${n}" ${n===ARCH.months?'selected':''}>${n} months</option>`).join('')}</select></div>
     <table style="margin:8px 0 14px">${MODS.map(m=>`<tr><td>${esc(M[m].nav)}</td><td style="text-align:right;font-variant-numeric:tabular-nums">${cand[m].length}</td></tr>`).join('')}<tr><td><b>Total</b></td><td style="text-align:right"><b>${total}</b></td></tr></table>
     <button class="btn pri" type="button" id="arRun" ${total?'':'disabled'}>Archive ${total} entr${total===1?'y':'ies'}</button>
     <p class="meta">Covers every site you manage${ALLOWED_RAW?' (your account\'s sites)':''}. ${MODE==='claude'?'On the claude.ai page this covers the newest 1,000 entries per log.':''}</p></div>`}
  v.innerHTML=h;
  v.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{ARCH.tab=b.dataset.tab;render()});
  if(ARCH.tab==='logs'){$('#arM').onchange=e=>{ARCH.m=e.target.value;ARCH.list=null;render()};$('#arFrom').onchange=e=>ARCH.from=e.target.value;$('#arTo').onchange=e=>ARCH.to=e.target.value;
    $('#arLoad').onclick=async()=>{ARCH.busy=true;render();try{ARCH.list=await loadArchive(ARCH.m,curSite(),ARCH.from,ARCH.to)}catch(e){toast('Could not load the archive: '+(e.message||'connection problem'),'err')}ARCH.busy=false;render()};
    const aq=$('#arQ');if(aq)aq.oninput=()=>{ARCH.q=aq.value;clearTimeout(window._aq);window._aq=setTimeout(()=>{render();const x=$('#arQ');if(x){x.focus();x.setSelectionRange(x.value.length,x.value.length)}},250)};
    const ac=$('#arCsv');if(ac)ac.onclick=()=>{const objs=ARCH.list.map(r=>recFlat(ARCH.m,r));const head=Object.keys(recFlat(ARCH.m,{}));download(`12N-Archive-${M[ARCH.m].sheet.replace(/\W+/g,'-')}-${today()}.csv`,toCsv([head,...objs.map(o=>head.map(x=>o[x]))]))};
    v.querySelectorAll('[data-ar]').forEach(tr=>tr.onclick=async()=>{const q=ARCH.q.toLowerCase();const r=ARCH.list.filter(x=>!q||JSON.stringify(x).toLowerCase().includes(q))[+tr.dataset.ar];
      const canR=CAN_ADMIN&&CAN_WRITE;if(await ask({title:`${M[ARCH.m].title} · ${fmtDate(recDate(r))}`,body:archivedRecHTML(ARCH.m,r),ok:canR?'Restore to live log':'Close',cancel:canR?'Close':''})&&canR){
        try{await restoreArchived(ARCH.m,r);ARCH.list=ARCH.list.filter(x=>x.id!==r.id);toast('Restored to the live log');render()}catch(e){writeErr(e)}}})}
  if(ARCH.tab==='people'){const pq=$('#pastQ');pq.oninput=()=>{pastQ=pq.value;$('#pastList').innerHTML=pastParticipantsHTML(pastQ);wirePast(v)};wirePast(v)}
  if(ARCH.tab==='staff')v.querySelectorAll('[data-sr]').forEach(b=>b.onclick=async()=>{const s=clone(staffOf(curSite()).find(x=>x.id===b.dataset.sr));s.status='Active';s.end='';try{await putSub(curSite(),'staff',s);toast(`${s.name} is back on the roster`)}catch(e){writeErr(e)}});
  if(ARCH.tab==='run'){$('#arMonths').onchange=e=>{ARCH.months=+e.target.value;render()};
    $('#arRun').onclick=async()=>{const cand=archiveCandidates(ARCH.months);const total=MODS.reduce((a,m)=>a+cand[m].length,0);if(!total)return;
      if(!await ask({title:`Archive ${total} entries?`,body:`Closed entries older than ${ARCH.months} months move to the archive. They stay searchable here and can be restored one at a time.`,ok:'Archive'}))return;
      let done=0;try{for(const m of MODS){await archiveEntries(m,cand[m],n=>toast(`Archiving… ${done+n}/${total}`));done+=cand[m].length}
        if(GAS&&GAS.poll)GAS.poll();toast(`Archived ${done} entries`)}catch(e){writeErr(e);toast(`Stopped after ${done} of ${total}`,'err')}render()}}}

