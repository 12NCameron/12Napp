/* =========================================================
   PARTICIPANTS & UNITS (move in, transfer, move out, past participants)
   ========================================================= */
const siteEditable=()=>CAN_ADMIN&&CAN_WRITE&&!!CFG&&site().status!=='Archived';
const vacantUnits=()=>units().filter(u=>u.status==='Vacant'||u.status==='Pending Move-in');
function entriesFor(pid){const out=[];for(const m of MODS)for(const r of recs(m))if(Object.keys(r).some(x=>/Pid$/.test(x)&&r[x]===pid))out.push([m,r]);
  return out.sort((a,b)=>(recDate(b[1])+(b[1].time||'')).localeCompare(recDate(a[1])+(a[1].time||'')))}
async function setUnit(no,patch,msg){const k=curSite();await cfgSave(()=>{const u=CFG.sites[k].units.find(x=>String(x.no)===String(no));Object.assign(u,patch)},msg)}
async function moveIn(no){const k=curSite();const free=vacantUnits();if(!free.length)return toast('There are no vacant units. Add units under Sites & Export, or move someone out first.','err');
  const a=await ask({title:`Move a participant in · ${site().name}`,ok:'Move in',fields:[{l:'Unit',o:free.map(u=>'Unit '+u.no),v:'Unit '+(no||free[0].no)},{l:'Participant name or approved identifier',req:1},{l:'Move-in date',t:'date',v:today()},{l:'Approved appliances',v:''},{l:'Notes',v:''}]});
  if(!a)return;const unit=+a[0].replace(/\D/g,'');
  const p={id:uid(),name:a[1].trim(),unit,status:'Active',moveIn:a[2]||today(),moveOut:'',exitReason:'',appliances:a[3].trim(),notes:a[4].trim(),history:[{date:a[2]||today(),event:'Moved in',unit,by:me()||''}]};
  try{await putSub(k,'participants',p);await setUnit(unit,{status:'Occupied',participantId:p.id},`${p.name} moved in to Unit ${unit}`)}catch(e){writeErr(e)}}
async function moveOut(no){const k=curSite();const u=unitOf(no);const p=personById(u&&u.participantId);if(!p)return;
  const a=await ask({title:`Move ${p.name} out of Unit ${no}`,body:'They move to Past participants. Their history and all log entries are kept.',ok:'Move out',danger:true,
    fields:[{l:'Move-out date',t:'date',v:today()},{l:'Reason',o:EXIT_REASONS,v:EXIT_REASONS[0]},{l:'Unit after move-out',o:['Vacant','Out of service'],v:'Vacant'},{l:'Notes',v:''}]});
  if(!a)return;const q=clone(p);Object.assign(q,{status:'Archived',moveOut:a[0]||today(),exitReason:a[1]});if(a[3].trim())q.notes=(q.notes?q.notes+'\n':'')+a[3].trim();
  q.history=[...(q.history||[]),{date:a[0]||today(),event:`Moved out: ${a[1]}`,unit:+no,by:me()||''}];
  try{await putSub(k,'participants',q);await setUnit(no,{status:a[2],participantId:''},`${p.name} moved out`)}catch(e){writeErr(e)}}
async function transferUnit(no){const k=curSite();const p=personById(unitPid(no));if(!p)return;const free=vacantUnits();if(!free.length)return toast('There are no vacant units to transfer to.','err');
  const a=await ask({title:`Transfer ${p.name} from Unit ${no}`,ok:'Transfer',fields:[{l:'New unit',o:free.map(u=>'Unit '+u.no)},{l:'Transfer date',t:'date',v:today()}]});if(!a)return;
  const to=+a[0].replace(/\D/g,'');const q=clone(p);q.unit=to;q.history=[...(q.history||[]),{date:a[1]||today(),event:`Transferred from Unit ${no} to Unit ${to}`,unit:to,by:me()||''}];
  try{await putSub(k,'participants',q);await cfgSave(()=>{const us=CFG.sites[k].units;Object.assign(us.find(x=>x.no==no),{status:'Vacant',participantId:''});Object.assign(us.find(x=>x.no==to),{status:'Occupied',participantId:p.id})},`${p.name} moved to Unit ${to}`)}catch(e){writeErr(e)}}
async function readmit(p){const k=curSite();const free=vacantUnits();if(!free.length)return toast('There are no vacant units.','err');
  const a=await ask({title:`Move ${p.name} back in`,ok:'Welcome back',fields:[{l:'Unit',o:free.map(u=>'Unit '+u.no)},{l:'Move-in date',t:'date',v:today()}]});if(!a)return;
  const unit=+a[0].replace(/\D/g,'');const q=clone(p);Object.assign(q,{status:'Active',unit,moveIn:a[1]||today(),moveOut:'',exitReason:''});
  q.history=[...(q.history||[]),{date:a[1]||today(),event:'Moved back in',unit,by:me()||''}];
  try{await putSub(k,'participants',q);await setUnit(unit,{status:'Occupied',participantId:p.id},`Welcome back, ${p.name}: Unit ${unit}`)}catch(e){writeErr(e)}}
async function viewPerson(p){const ent=entriesFor(p.id);
  const body=`<b>${esc(p.status==='Active'?'Current participant':'Past participant')}</b> · Unit ${esc(p.unit)} · moved in ${esc(fmtDate(p.moveIn)||'—')}${p.moveOut?` · moved out ${esc(fmtDate(p.moveOut))} (${esc(p.exitReason)})`:''}
   ${p.appliances?`<br>Approved appliances: ${esc(p.appliances)}`:''}${p.notes?`<br>Notes: ${esc(p.notes)}`:''}
   <br><br><b>History</b><br>${(p.history||[]).map(h=>`${esc(fmtDate(h.date))}: ${esc(h.event)}${h.by?` (${esc(h.by)})`:''}`).join('<br>')||'—'}
   <br><br><b>Log entries (live)</b>: ${ent.length}<br>${ent.slice(0,8).map(([m,r])=>`${esc(fmtDate(recDate(r)))} · ${esc(M[m].nav)}${r.type?` · ${esc(r.type)}`:r.reportType?` · ${esc(r.reportType)}`:r.status?` · ${esc(r.status)}`:''}`).join('<br>')}${ent.length>8?'<br>…':''}`;
  const ed=siteEditable();
  if(await ask({title:p.name,body,ok:ed?'Edit details':'Close',cancel:ed?'Close':''})&&ed){
    const a=await ask({title:`Edit ${p.name}`,ok:'Save',fields:[{l:'Name or approved identifier',req:1,v:p.name},{l:'Approved appliances',v:p.appliances||''},{l:'Notes',v:p.notes||''}]});if(!a)return;
    const q=clone(p);Object.assign(q,{name:a[0].trim(),appliances:a[1].trim(),notes:a[2].trim()});try{await putSub(curSite(),'participants',q);toast('Saved')}catch(e){writeErr(e)}}}
function pastParticipantsHTML(q){const k=curSite();q=(q||'').toLowerCase();
  const past=pplOf(k).filter(p=>p.status==='Archived'&&(!q||JSON.stringify(p).toLowerCase().includes(q))).sort((a,b)=>String(b.moveOut).localeCompare(String(a.moveOut)));
  return past.length?`<div class="tblwrap"><table><thead><tr><th>Participant</th><th>Last unit</th><th>Moved in</th><th>Moved out</th><th>Reason</th><th></th></tr></thead><tbody>${past.map(p=>`<tr class="click" data-pv="${esc(p.id)}" tabindex="0"><td>${esc(p.name)}</td><td>${esc(p.unit)}</td><td>${esc(fmtDate(p.moveIn))}</td><td>${esc(fmtDate(p.moveOut))}</td><td>${esc(p.exitReason)}</td><td>${siteEditable()?`<button class="btn sm" type="button" data-readmit="${esc(p.id)}">Welcome back</button>`:''}</td></tr>`).join('')}</tbody></table></div>`
   :`<div class="card empty">${q?'No past participants match.':'No past participants yet.'}</div>`}
function wirePast(v){v.querySelectorAll('[data-pv]').forEach(tr=>{const go2=e=>{if(e.target.closest('[data-readmit]'))return;viewPerson(personById(tr.dataset.pv))};tr.onclick=go2;tr.onkeydown=e=>{if(e.key==='Enter')go2(e)}});
  v.querySelectorAll('[data-readmit]').forEach(b=>b.onclick=e=>{e.stopPropagation();readmit(personById(b.dataset.readmit))})}
let pastQ='';
function renderParticipants(v){
  const k=curSite(),u=units(),ed=siteEditable();const occ=u.filter(x=>x.status==='Occupied').length,vac=u.filter(x=>x.status==='Vacant').length;
  const migratingNote=u.some(x=>x.name&&!x.participantId)?`<div class="infob warn" style="margin-bottom:12px">This site's roster is from an earlier version. It moves into participant records the next time a manager opens the app.</div>`:'';
  v.innerHTML=`<h1>Participants &amp; Units<span class="sopref">NH 3.2.1 · 3.3.9</span></h1>
  <p class="sub">Who lives at <b>${esc(site().name)}</b> now, and who has lived here. The roster must match HIFIS census data. Move-ins, transfers and move-outs need Case Management and Shift Lead confirmation.${ed?'':' Only managers can change the roster.'}</p>${migratingNote}
  <div class="grid g4" style="margin-bottom:14px"><div class="card kpi"><div class="l">Units</div><div class="v">${u.length}</div></div>
   <div class="card kpi"><div class="l">Occupied</div><div class="v">${occ}</div></div><div class="card kpi"><div class="l">Vacant</div><div class="v">${vac}</div></div>
   <div class="card kpi"><div class="l">Occupancy rate</div><div class="v">${u.length?Math.round(occ/u.length*100):0}%</div></div></div>
  ${ed?`<div class="toolbar"><button class="btn pri" type="button" id="mvIn">＋ Move a participant in</button></div>`:''}
  ${u.length?`<div class="tblwrap" style="margin-bottom:22px"><table><thead><tr><th>Unit</th><th>Participant</th><th>Status</th><th>Since</th><th>Approved appliances</th><th></th></tr></thead><tbody>
   ${u.map(x=>{const p=x.participantId&&personById(x.participantId);return `<tr><td><b>${x.no}</b></td>
    <td>${p?`<button class="btn sm ghost" type="button" data-view="${esc(p.id)}" style="padding:0;text-decoration:underline">${esc(p.name)}</button>`:esc(x.name||'—')}</td>
    <td>${pill(x.status)}</td><td>${esc(fmtDate(p&&p.moveIn||x.moveIn||''))}</td><td>${esc(p?p.appliances:(x.appliances||''))}</td>
    <td style="white-space:nowrap">${!ed?'':x.status==='Occupied'&&p?`<button class="btn sm" type="button" data-tr="${x.no}">Transfer</button> <button class="btn sm danger" type="button" data-out="${x.no}">Move out</button>`
      :x.status==='Out of service'?`<button class="btn sm" type="button" data-svc="${x.no}" data-to="Vacant">Back in service</button>`
      :x.status==='Occupied'?'':`<button class="btn sm pri" type="button" data-in="${x.no}">Move in</button> <button class="btn sm" type="button" data-svc="${x.no}" data-to="Out of service">Out of service</button>`}</td></tr>`}).join('')}
  </tbody></table></div>`:`<div class="card empty" style="margin-bottom:22px">No units yet. ${CAN_ORG?'Add units under <a href="#setup">Sites &amp; Export</a>.':'Ask a manager to add units.'}</div>`}
  <div class="infob warn" style="margin-bottom:18px">All appliance approvals go through management. Log requests under <a href="#requests">Participant Requests</a>.</div>
  <div class="toolbar"><h2 style="font-size:18px;margin:0">Past participants</h2><span class="pill">${pplOf(k).filter(p=>p.status==='Archived').length}</span>
   <input class="search" id="pastQ" placeholder="Search past participants…" aria-label="Search past participants" value="${esc(pastQ)}"></div><div id="pastList">${pastParticipantsHTML(pastQ)}</div>`;
  const mi=$('#mvIn');if(mi)mi.onclick=()=>moveIn();
  v.querySelectorAll('[data-in]').forEach(b=>b.onclick=()=>moveIn(b.dataset.in));
  v.querySelectorAll('[data-out]').forEach(b=>b.onclick=()=>moveOut(b.dataset.out));
  v.querySelectorAll('[data-tr]').forEach(b=>b.onclick=()=>transferUnit(b.dataset.tr));
  v.querySelectorAll('[data-svc]').forEach(b=>b.onclick=()=>setUnit(b.dataset.svc,{status:b.dataset.to},`Unit ${b.dataset.svc}: ${b.dataset.to}`));
  v.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>viewPerson(personById(b.dataset.view)));
  const pq=$('#pastQ');pq.oninput=()=>{pastQ=pq.value;$('#pastList').innerHTML=pastParticipantsHTML(pastQ);wirePast(v)};wirePast(v)}

