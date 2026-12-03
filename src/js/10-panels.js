/* =========================================================
   CUSTOM PANELS
   ========================================================= */
let gridDate=today();
const CUSTOM={
 tplanTop(el){const need=tpNeeded(),due=tpActive().filter(r=>tpGap(r)>=7).sort((a,b)=>tpGap(b)-tpGap(a));const t=today();
  const row=(lab,meta,btn)=>`<div class="toolbar" style="margin:4px 0;gap:8px"><span>${lab}</span>${meta}<span style="flex:1"></span>${btn}</div>`;
  el.innerHTML=`<div class="card" style="margin-bottom:14px"><b style="font-size:15px">This week</b>
   ${need.length?`<p class="meta" style="margin:10px 0 2px">Need a transition plan (within 14 days of move-in)</p>${need.map(p=>{const dd=p.moveIn?addDays(p.moveIn,14):'';return row(esc(unitLabel(p.unit)),dd?(dd<t?pill(`Overdue since ${fmtDate(dd)}`,'bad'):`<span class="meta" style="margin:0">due ${esc(fmtDate(dd))}</span>`):'',`<button class="btn sm" type="button" data-tpnew="${esc(p.unit)}">Write plan</button>`)}).join('')}`:''}
   ${due.length?`<p class="meta" style="margin:10px 0 2px">Weekly check-in due</p>${due.map(r=>{const g=tpGap(r),l=tpLast(r);return row(esc(r.unitLabel||unitLabel(r.unit)),`<span class="meta" style="margin:0">key staff ${esc(r.keyStaff||'?')} · last ${l?esc(fmtDate(l)):'none yet'}</span>${g>=14?pill('2 missed: tell the Site Manager','bad'):''}`,`<button class="btn sm" type="button" data-tpci="${esc(r.unit)}">Log check-in</button>`)}).join('')}`:''}
   ${!need.length&&!due.length?'<p class="meta">Every active participant has a plan, and every weekly check-in is up to date.</p>':''}</div>`;
  el.querySelectorAll('[data-tpnew]').forEach(b=>b.onclick=()=>openForm('tplan',null,{unit:b.dataset.tpnew}));
  el.querySelectorAll('[data-tpci]').forEach(b=>b.onclick=()=>openForm('notes',null,{participant:b.dataset.tpci,type:'Weekly Check-in'}))},
 progCal(el){const wk=progWk||weekStart(today());const days=weekDays(wk);
  const ss=siteRecs('session').filter(r=>r.status!=='Cancelled'&&days.includes(r.date));
  const ev=siteRecs('eventprop').filter(r=>days.includes(r.date)&&r.decision!=='Declined'&&r.held!=='No, cancelled');
  const lnk=(k,id,txt)=>`<button class="btn ghost sm" type="button" style="padding:0 2px;text-decoration:underline" data-${k}="${esc(id)}">${esc(txt)}</button>`;
  const rows=days.map(ds=>{const items=[...ss.filter(r=>r.date===ds).map(r=>({t:r.start||'',h:`${lnk('pso',r.id,sessionTitle(r))} · ${esc(r.lead||'')}${r.status==='Held'?' '+pill('Held','ok'):''}`})),
     ...ev.filter(r=>r.date===ds).map(r=>({t:r.start||'',h:`${lnk('pev',r.id,r.name||'Event')} · participant-led${(r.decision||'Pending')!=='Approved'?' '+pill(evStatus(r),'warn'):''}`}))].sort((a,b)=>a.t.localeCompare(b.t));
    return `<tr${ds===today()?' style="background:var(--hi,rgba(0,0,0,.04))"':''}><td style="white-space:nowrap;width:1%"><b>${esc(FULL_DAY[wdOf(ds)])}</b> ${esc(fmtDate(ds))}</td><td>${items.length?items.map(x=>`<div>${x.t?esc(x.t)+' · ':''}${x.h}</div>`).join(''):'<span class="meta" style="margin:0">—</span>'}</td></tr>`}).join('');
  const nx=nextCycle();
  el.innerHTML=`<div class="card" style="margin-bottom:14px"><div class="toolbar" style="margin-bottom:8px"><b style="font-size:15px">Programming calendar</b><span style="flex:1"></span>
    <button class="btn sm" type="button" data-pw="-7" aria-label="Previous week">‹</button><span>${esc(fmtDate(wk))} to ${esc(fmtDate(addDays(wk,6)))}</span><button class="btn sm" type="button" data-pw="7" aria-label="Next week">›</button>${wk!==weekStart(today())?'<button class="btn sm" type="button" data-pw="0">This week</button>':''}</div>
   <div class="tblwrap"><table><tbody>${rows}</tbody></table></div>
   <p class="meta">Next in the eight-week cycle: <b>Week ${nx+1} · ${esc(CYCLE[nx][0])}</b> <button class="btn sm" type="button" data-pnext>Plan it</button> · Repost next week's calendar on the community board every Friday.</p></div>`;
  el.querySelectorAll('[data-pw]').forEach(b=>b.onclick=()=>{const n=+b.dataset.pw;progWk=n?addDays(wk,n):null;render()});
  el.querySelectorAll('[data-pso]').forEach(b=>b.onclick=()=>openForm('session',b.dataset.pso));
  el.querySelectorAll('[data-pev]').forEach(b=>b.onclick=()=>openForm('eventprop',b.dataset.pev));
  el.querySelector('[data-pnext]').onclick=()=>openForm('session',null,{cycle:CYCLE_OPTS[nx],activity:CYCLE[nx][1]})},
 roomGrid(el){const by={};sorted(siteRecs('wellness').filter(r=>r.date===gridDate)).reverse().forEach(r=>{by[r.unit]=r});
  const tag=r=>!r?null:r.result==='Exempt'?['Exempt','Exempt']:r.roomStatus==='Urgent'?['Urgent','Urgent']:roomFollow(r)?['Follow-up','Needs Follow-Up']:['Pass','All Clear'];
  const occ=units().filter(u=>u.status==='Occupied');const done=occ.filter(u=>by[u.no]).length;const due=unitCheckDue(gridDate);
  el.innerHTML=`<div class="card" style="margin-bottom:14px"><div class="toolbar" style="margin-bottom:10px">
    <label for="gridDate"><b style="font-size:15px">Units for</b></label><input id="gridDate" type="date" value="${gridDate}" style="border:1px solid var(--line);border-radius:8px;padding:5px 8px;background:var(--panel)">
    <span class="pill ${done===occ.length?'p-ok':'p-warn'}">${done}/${occ.length} accounted for</span>${due?'':`<span class="pill p-purple">Not a check day here (${esc(unitFreqText())})</span>`}
    <span style="flex:1"></span><button class="btn sm" type="button" id="bulkEx">Mark the rest Exempt…</button></div>
    <div class="rgrid">${units().map(u=>{const r=by[u.no],g=tag(r);const st=g?g[1]:(u.status==='Occupied'?'Not checked':'');
      return `<button class="rtile ${g?g[0]:''}" type="button" data-unit="${u.no}" data-rid="${r?esc(r.id):''}"><b>Unit ${u.no}</b><small>${esc(unitName(u)||'—')}${u.status!=='Occupied'?' · '+esc(u.status):''}</small>${st?pill(st,g?(g[0]==='Urgent'?'bad':g[0]==='Follow-up'?'warn':'ok'):''):''}</button>`}).join('')}</div>
    <p class="meta">Tap a unit to fill in or open its Unit Room Check. This site checks units ${esc(unitFreqText())} (set under Site Info &amp; Contacts). Units not being checked (holiday, participant away, pre-approved) can be marked Exempt.</p></div>`;
  $('#gridDate').onchange=e=>{gridDate=e.target.value||today();render()};$('#bulkEx').onclick=bulkExempt;
  el.querySelectorAll('[data-unit]').forEach(b=>b.onclick=()=>b.dataset.rid?openForm('wellness',b.dataset.rid):openForm('wellness',null,{unit:b.dataset.unit,date:gridDate}))},
 engStats(el){const l=siteRecs('engagement');const att=l.reduce((a,r)=>a+(+r.attendance||0),0);const rated=l.filter(r=>r.rating);const hi=rated.filter(r=>r.rating==='High'||+r.rating>=4).length;
  const wb=l.find(r=>r.category==='Daily Whiteboard'&&r.date===today());const wk=l.filter(r=>r.date>=addDays(today(),-6)&&r.category!=='Daily Whiteboard').length;
  el.innerHTML=`<div class="grid g4" style="margin-bottom:14px"><div class="card kpi"><div class="l">Total sessions</div><div class="v">${l.length}</div></div>
   <div class="card kpi"><div class="l">Cumulative attendance</div><div class="v">${att}</div></div><div class="card kpi"><div class="l">Strong engagement (4–5)</div><div class="v">${rated.length?Math.round(hi/rated.length*100):0}%</div></div>
   <div class="card kpi"><div class="l">Logs this week (goal 5)</div><div class="v" style="color:${wk>=5?'var(--ok)':'var(--warn)'}">${wk}</div></div></div>
   <div class="card" style="margin-bottom:14px">${wb?`<b>Today's whiteboard:</b> “${esc(wb.quote)}” <span class="meta">by ${esc(wb.facilitator)}</span>`:`<b>Today's whiteboard hasn't been logged yet.</b> <button class="btn sm acc" type="button" id="logWb">Log today's quote</button>`}</div>`;
  const b=$('#logWb');if(b)b.onclick=()=>openForm('engagement',null,WB_PRESET)},
 inoutGrid(el){const k=curSite();if(IO.shift<0)IO.shift=shiftIdx();const d=IO.date,s=IO.shift;const latest=ioLatest(k);
  const list=units().filter(u=>u.status==='Occupied'||u.participantId);
  el.innerHTML=`<div class="card" style="margin-bottom:14px"><div class="toolbar" style="margin-bottom:10px">
    <label for="ioDate"><b>Sheet for</b></label><input id="ioDate" type="date" value="${d}" style="border:1px solid var(--line);border-radius:8px;padding:5px 8px;background:var(--panel)">
    <select id="ioShift" class="chip" aria-label="Shift">${SHIFTS.map((x,i)=>`<option value="${i}" ${i===s?'selected':''}>${x}</option>`).join('')}</select>
    <span class="meta" style="margin:0">Facilitators: <b>${esc(pair().join(' & ')||'set “On shift” at the top')}</b></span></div>
   ${list.length?`<div class="tblwrap"><table><thead><tr><th>Unit</th><th>Participant</th><th>Now</th><th>This shift</th><th></th></tr></thead><tbody>${list.map(u=>{
     const r=siteRecs('inout').find(x=>x.id===ioId(k,d,s,u.no));const l=latest[String(u.no)];const hrs=l?(Date.now()-l.at)/36e5:0;
     const now=!l?'<span class="meta" style="margin:0">—</span>':l.t==='Out'?pill(`Out since ${l.date===today()?'':fmtDate(l.date)+' '}${l.time}`,hrs>24?'bad':'warn'):pill('In');
     return `<tr><td><b>${u.no}</b></td><td>${esc(unitName(u)||'—')}</td><td>${now}</td><td>${r&&(r.events||[]).length?(r.events||[]).map((e,i)=>`<span class="chip" style="cursor:default;margin:0 4px 4px 0">${esc(e.t)} ${esc(e.time)}${CAN_WRITE?` <button type="button" class="btn sm ghost" style="padding:0 6px;min-height:0;line-height:1.3;font-weight:700;color:var(--bad,#b42318)" data-iodel="${esc(r.id)}" data-i="${i}" aria-label="Remove ${esc(e.t)} at ${esc(e.time)} for unit ${esc(u.no)}" title="Remove this entry">×</button>`:''}</span>`).join(''):esc(r?r.times:'')}</td>
      <td style="white-space:nowrap"><button class="btn sm" type="button" data-io="${u.no}" data-t="Out">Out</button> <button class="btn sm" type="button" data-io="${u.no}" data-t="In">In</button>${r?` <button class="btn sm ghost" type="button" data-ioedit="${esc(r.id)}">Edit</button>`:''}</td></tr>`}).join('')}</tbody></table></div>`
     :`<div class="empty">No participants are moved in at this site yet.</div>`}</div>`;
  $('#ioDate').onchange=e=>{IO.date=e.target.value||today();render()};$('#ioShift').onchange=e=>{IO.shift=+e.target.value;render()};
  el.querySelectorAll('[data-io]').forEach(b=>b.onclick=()=>ioTap(units().find(u=>String(u.no)===b.dataset.io),b.dataset.t));
  el.querySelectorAll('[data-ioedit]').forEach(b=>b.onclick=()=>openForm('inout',b.dataset.ioedit));
  el.querySelectorAll('[data-iodel]').forEach(b=>b.onclick=()=>ioRemove(b.dataset.iodel,+b.dataset.i))},
 shiftChange(el){const t0=today();const order=[2,0,1],lab={2:'N',0:'D',1:'E'};
  const row=i=>{const h=siteRecs('handoff').filter(r=>r.date===t0&&r.shift===SHIFTS[i]).sort((a,b)=>(b.createdAt||'').localeCompare(a.createdAt||''))[0];
    const staff=h?[h.outgoing,h.outgoing2].filter(Boolean):schedFor(curSite(),t0,i);
    return `<tr><td><b>${lab[i]}</b> <span class="meta" style="margin:0">${esc(SHIFTS[i].replace(/^\S+ /,''))}</span></td><td>${staff.length?esc(staff.join(' & ')):'<span class="meta" style="margin:0">—</span>'}</td>
     <td>${h?`${pill(h.signoff||'Handoff logged',h.signoff==='Both signed off'?'ok':'warn')} ${h.status==='Acknowledged'?pill('Acknowledged'+(h.ackBy?' by '+h.ackBy:''),'ok'):pill('Not yet acknowledged','warn')}`:'<span class="meta" style="margin:0">No handoff yet</span>'}</td></tr>`};
  el.innerHTML=`<div class="card" style="margin-bottom:14px"><b>Shift change: ${esc(fmtDate(t0))}</b><div class="tblwrap" style="margin-top:6px;border:0"><table><thead><tr><th>Shift</th><th>Staff on shift</th><th>Handover sign-off</th></tr></thead><tbody>${order.map(row).join('')}</tbody></table></div></div>`},
 foodGrid(el){const d=fbCycle();const ppl=pplOf(curSite()).filter(p=>p.status==='Active').sort((a,b)=>String(a.unit).localeCompare(String(b.unit),undefined,{numeric:true}));
  if(!d){el.innerHTML=`<div class="card" style="margin-bottom:14px">No foodbank order dates are set for this site. ${siteEditable()?'Add them under <a href="#info">Site Info &amp; Contacts</a>.':'A manager can add them under Site Info & Contacts.'}</div>`;return}
  const st=ppl.map(p=>({p,r:fbOf(p,d)}));const sub=st.filter(x=>x.r&&x.r.status!=='Form filled out').length,filled=st.filter(x=>x.r).length;
  el.innerHTML=`<div class="card" style="margin-bottom:14px"><b>Order date: ${esc(fmtDate(d))}${d===today()?' (today)':''}, online 8–11 AM</b> · pickup Friday ${esc(fmtDate(fbPickup(d)))}
   <div class="meta" style="margin:2px 0 8px">${filled} form${filled===1?'':'s'} filled out · ${sub} submitted online. Only participants registered with the foodbank need an order.</div>
   <div style="display:flex;flex-wrap:wrap;gap:6px">${st.map(({p,r})=>`<button type="button" class="chip ${r&&r.status!=='Form filled out'?'on':''}" data-fb="${esc(p.unit)}" ${r?`data-fbid="${esc(r.id)}"`:''} title="${esc(r?r.status:'No order this month')}">${esc(unitLabel(p.unit))}${r?(r.status==='Form filled out'?' · filled':' · ✓'):''}</button>`).join('')||'<span class="meta">No current participants.</span>'}</div></div>`;
  el.querySelectorAll('[data-fb]').forEach(b=>b.onclick=()=>b.dataset.fbid?openForm('foodbank',b.dataset.fbid):openForm('foodbank',null,{unit:b.dataset.fb}))},
 quickReq(el){const Q=['WD-40','Snow Shovel','Ice Melt','Radio Batteries','Garbage Bags','Toilet Paper','Naloxone Kits','Nitrile Gloves','Light Bulbs','Winter Gloves / Hats'];
  el.innerHTML=`<div class="card" style="margin-bottom:14px"><b>Quick requisition</b><div class="qa" style="margin-top:8px">${Q.map(q=>`<button class="btn sm" type="button" data-q="${esc(q)}">${esc(q)}</button>`).join('')}</div></div>`;
  el.querySelectorAll('[data-q]').forEach(b=>b.onclick=()=>openForm('requisitions',null,{item:b.dataset.q}))}};
const IO={date:today(),shift:-1};
async function ioTap(u,t){const k=curSite();if(!me())return toast('Set who is logging (top of the page) first.','err');
  const s=IO.shift<0?shiftIdx():IO.shift,d=IO.date;let time=nowTime();
  if(d!==today()||s!==shiftIdx()){const a=await ask({title:`${t} time · Unit ${u.no}`,ok:'Record',fields:[{l:'Time',t:'time',v:nowTime(),req:1}]});if(!a)return;time=a[0]}
  const id=ioId(k,d,s,u.no);const ex=recs('inout').find(x=>x.id===id);const now=new Date().toISOString();
  const r=ex?clone(ex):{id,site:k,date:d,shift:SHIFTS[s],unit:String(u.no),events:[],createdAt:now,createdBy:me(),shiftStaff:pair()};
  r.unitLabel=unitLabel(u.no);r.unitPid=u.participantId||'';if(!r.facilitators)r.facilitators=pair().join(', ');
  r.events=[...(r.events||[]),{t,time,by:me()}].sort((a,b)=>a.time.localeCompare(b.time));r.times=ioTimes(r.events);if(ex){r.updatedAt=now;r.updatedBy=me()}
  try{await putRec('inout',r);toast(`Unit ${u.no}: ${t} ${time}`)}catch(e){writeErr(e)}}
/* Remove one Out/In tap entered by mistake or for testing. The change is saved like any edit, with who removed it and when. */
async function ioRemove(id,i){const ex=recs('inout').find(x=>x.id===id);const e=ex&&(ex.events||[])[i];if(!e)return;
  if(!await ask({title:`Remove ${e.t} ${e.time}?`,body:`Unit ${esc(ex.unit)} · ${esc(fmtDate(ex.date))} · ${esc(ex.shift)}. Use this for a tap entered by mistake or for testing.`,ok:'Remove',danger:true}))return;
  const r=clone(ex);r.events=r.events.filter((_,j)=>j!==i);r.times=ioTimes(r.events);r.updatedAt=new Date().toISOString();r.updatedBy=me()||'';
  r.removed=[...(r.removed||[]),{...e,removedBy:me()||'',removedAt:r.updatedAt}];
  try{if(!r.events.length&&CAN_WRITE){await removeRec('inout',id)}else await putRec('inout',r);toast(`Removed ${e.t} ${e.time}`)}catch(err){writeErr(err)}}
const WB_PRESET={category:'Daily Whiteboard',activity:'Daily Whiteboard',boardType:'Quote',focus:'Reflection & Morale',location:'Admin Building'};
async function bulkExempt(){
  const has=new Set(siteRecs('wellness').filter(r=>r.date===gridDate).map(r=>String(r.unit)));const rest=units().filter(u=>u.status==='Occupied'&&!has.has(String(u.no)));
  if(!rest.length)return toast('Every unit already has an entry for this date.');if(!me())return toast('Choose your name in “Staff on shift” first.','err');
  const a=await ask({title:`Mark ${rest.length} unit(s) Exempt?`,body:`Units without an entry for ${fmtDate(gridDate)}: ${rest.map(u=>u.no).join(', ')}`,ok:'Mark Exempt',fields:[{l:'Reason',o:['Pre-approved Exemption','Holiday','Staff Meeting','Medical / Hospital','Participant Away'],v:'Pre-approved Exemption'}]});
  if(!a)return;const now=new Date().toISOString();
  try{for(const u of rest)await putRec('wellness',{id:uid(),site:curSite(),createdAt:now,createdBy:me(),date:gridDate,unit:String(u.no),unitLabel:unitLabel(u.no),result:'Exempt',exemptReason:a[0],staff:me(),shiftStaff:pair()});toast(`${rest.length} unit(s) marked Exempt`)}catch(e){writeErr(e)}}

