/* =========================================================
   STAFF ROSTER (Active / Inactive / Archived)
   ========================================================= */
let showArchivedStaff=false;
function renderStaff(v){
  const k=curSite();const all=staffOf(k);const legacy=all.some(s=>s.legacy);const ed=siteEditable()&&!legacy;const ro=ed?'':'disabled';
  const list=all.filter(s=>showArchivedStaff||s.status!=='Archived').sort((a,b)=>STAFF_STATUSES.indexOf(a.status)-STAFF_STATUSES.indexOf(b.status)||String(a.name).localeCompare(String(b.name)));
  const n=st=>all.filter(s=>s.status===st).length;
  const showEnd=list.some(s=>s.status==='Archived');  /* End date only matters once someone is former staff */
  v.innerHTML=`<h1>Staff Roster<span class="sopref">${esc(site().name)}</span></h1>
  <p class="sub">The staff who work at <b>${esc(site().name)}</b>. Active staff appear in “On shift” and in the reporter and facilitator fields. Set someone to <b>On leave</b> while they're away, and <b>Former staff</b> when they leave the site. Their past entries keep their name either way.${ed?'':legacy?' This roster is from an earlier version. It moves into staff records the next time a manager opens the app.':' Only managers can change the roster.'}</p>
  <div class="grid g4" style="margin-bottom:14px"><div class="card kpi"><div class="l">Active</div><div class="v">${n('Active')}</div></div><div class="card kpi"><div class="l">On leave</div><div class="v">${n('Inactive')}</div></div><div class="card kpi"><div class="l">Former staff</div><div class="v">${n('Archived')}</div></div><div class="card kpi"><div class="l">Active cleaners</div><div class="v">${all.filter(s=>s.status==='Active'&&isCleaner(s)).length}</div><div class="meta" style="margin:0">Total active personnel: ${n('Active')}</div></div></div>
  <div class="toolbar">${ed?`<button class="btn pri" type="button" id="addStaff">＋ Add staff member</button><button class="btn" type="button" id="copyStaff">Copy staff from another site…</button>`:''}
   <label class="chip ${showArchivedStaff?'on':''}" style="cursor:pointer"><input type="checkbox" id="showArch" ${showArchivedStaff?'checked':''} style="position:absolute;opacity:0">Show former staff</label></div>
  <div class="tblwrap inv"><table><thead><tr><th>Name</th><th>Role</th><th>Phone</th><th>Email</th><th>Start</th>${showEnd?'<th>End</th>':''}<th>Standards signed</th>${CAN_SCHEDULE?'<th>Employment</th>':''}<th>Schedule preferences</th><th>Status</th></tr></thead><tbody>
   ${list.map(s=>`<tr><td><input ${ro} style="width:150px" value="${esc(s.name)}" data-s="${esc(s.id)}" data-f="name" aria-label="Name"></td>
    <td><input ${ro} style="width:170px" list="roleList" value="${esc(s.role)}" data-s="${esc(s.id)}" data-f="role" aria-label="Role, ${esc(s.name)}"></td>
    <td><input ${ro} type="tel" style="width:130px" value="${esc(s.phone)}" data-s="${esc(s.id)}" data-f="phone" aria-label="Phone, ${esc(s.name)}"></td>
    <td><input ${ro} type="email" style="width:200px" value="${esc(s.email)}" data-s="${esc(s.id)}" data-f="email" aria-label="Email, ${esc(s.name)}"></td>
    <td><input ${ro} type="date" style="width:140px" value="${esc(s.start||'')}" data-s="${esc(s.id)}" data-f="start" aria-label="Start date, ${esc(s.name)}"></td>
    ${showEnd?`<td>${s.status==='Archived'?`<input ${ro} type="date" style="width:140px" value="${esc(s.end||'')}" data-s="${esc(s.id)}" data-f="end" aria-label="End date, ${esc(s.name)}">`:''}</td>`:''}
    <td><input ${ro} type="date" style="width:140px" value="${esc(s.standards||'')}" data-s="${esc(s.id)}" data-f="standards" aria-label="Date ${esc(s.name)} signed the Staff Standards & Commitment Agreement"></td>
    ${CAN_SCHEDULE?`<td><select ${ro} data-s="${esc(s.id)}" data-f="employment" aria-label="Employment, ${esc(s.name)}"><option value="">Not set</option>${EMPLOYMENT.map(o=>`<option ${o===s.employment?'selected':''}>${o}</option>`).join('')}</select></td>`:''}
    <td style="min-width:180px"><span class="meta" style="margin:0;white-space:normal">${esc(prefSummary(s.name,k)||'Not set')}</span>${CAN_WRITE&&site().status!=='Archived'?` <button class="btn sm ghost" type="button" data-pref="${esc(s.id)}" aria-label="Edit schedule preferences for ${esc(s.name)}">✎</button>`:''}</td>
    <td><select ${ro} data-s="${esc(s.id)}" data-f="status" aria-label="Status, ${esc(s.name)}">${STAFF_STATUSES.map(o=>`<option value="${o}" ${o===s.status?'selected':''}>${STAFF_LABEL[o]}</option>`).join('')}</select></td></tr>`).join('')||`<tr><td colspan="${(CAN_SCHEDULE?10:9)-(showEnd?0:1)}" class="empty">No staff on this site's roster yet.</td></tr>`}
  </tbody></table></div>
  <datalist id="roleList">${['Community Facilitator','Site Supervisor','Manager of Neighbourly Homes','Safety & Operations Lead','Director of Neighbourly Homes','Support Staff','Intake Coordinator','Overnight Staff','Cleaner','Volunteer'].map(r=>`<option value="${r}">`).join('')}</datalist>`;
  $('#showArch').onchange=e=>{showArchivedStaff=e.target.checked;render()};
  v.querySelectorAll('[data-pref]').forEach(b=>b.onclick=()=>openPref((all.find(x=>x.id===b.dataset.pref)||{}).name));
  v.querySelectorAll('[data-s]').forEach(el=>el.onchange=async()=>{const s=clone(all.find(x=>x.id===el.dataset.s));const f=el.dataset.f;s[f]=el.value.trim();
    if(f==='status'&&s.status==='Archived'&&!s.end)s.end=today();if(f==='status'&&s.status==='Active')s.end='';
    try{await putSub(k,'staff',s);toast(f==='status'?`${s.name}: ${STAFF_LABEL[s.status]||s.status}`:'Roster saved')}catch(e){writeErr(e);render()}});
  const a=$('#addStaff');if(a)a.onclick=async()=>{const r=await ask({title:`Add staff to ${site().name}`,ok:'Add',fields:[{l:'Name',req:1},{l:'Role',v:'Community Facilitator'},{l:'Phone',t:'tel'},{l:'Email',t:'email'},{l:'Start date',t:'date',v:today()},{l:'Employment',o:['Not set',...EMPLOYMENT],v:'Not set'}]});if(!r)return;
    if(all.some(s=>s.name.toLowerCase()===r[0].trim().toLowerCase()&&s.status!=='Archived'))return toast(`${r[0].trim()} is already on this roster.`,'err');
    try{await putSub(k,'staff',{id:uid(),name:r[0].trim(),role:r[1].trim(),phone:r[2].trim(),email:r[3].trim(),start:r[4]||'',end:'',status:'Active',employment:EMPLOYMENT.includes(r[5])?r[5]:''});toast('Added to roster')}catch(e){writeErr(e)}};
  const c=$('#copyStaff');if(c)c.onclick=async()=>{const others=allowedSites().filter(x=>x!==k);if(!others.length)return toast('There is only one site.');
    const r=await ask({title:'Copy staff from another site',body:'Adds that site\'s active staff who aren\'t already on this roster, with their contact details.',ok:'Copy',fields:[{l:'From site',o:others.map(x=>S().sites[x].name),v:S().sites[others[0]].name}]});if(!r)return;
    const src=others.find(x=>S().sites[x].name===r[0]);const have=new Set(all.map(s=>s.name.toLowerCase()));
    const add=staffOf(src).filter(s=>s.status==='Active'&&s.name&&!have.has(s.name.toLowerCase()));if(!add.length)return toast('Everyone from that site is already on this roster.');
    try{for(const s of add)await putSub(k,'staff',{id:uid(),name:s.name,role:s.role||'',phone:s.phone||'',email:s.email||'',start:today(),end:'',status:'Active',employment:s.employment||''});toast(`Copied ${add.length} staff`)}catch(e){writeErr(e)}}}

