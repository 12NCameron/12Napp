/* =========================================================
   DASHBOARD
   ========================================================= */
const chkKey=k=>`${SHIFTS.indexOf(shiftFor())}_${k}`;
async function setChk(k,v){CHECKS=Object.assign({},CHECKS,{[chkKey(k)]:v,date:today(),site:curSite()});try{await putChecks()}catch(e){writeErr(e)}}
/* New-site checklist: shown to managers until every step is done or they hide it. */
function setupChecklistHTML(){const k=curSite(),s=site();if(!CFG||!CAN_ADMIN||s.setupDone||s.status==='Archived')return'';
  const steps=[['Site details: address and site phone',!!(s.address&&s.sitePhone),'info'],['Units added',s.units.length>0,'setup'],
    ['Staff roster (at least 2 active staff)',staffNames().length>=2,'staff'],['Contacts filled in',(s.contacts||[]).some(c=>c.name&&c.reach),'info'],
    ['Participants moved in',pplOf(k).some(p=>p.status==='Active'),'site'],['Inventory list loaded',(INV[k]||[]).length>0,'inventory']];
  const done=steps.filter(x=>x[1]).length;
  return `<div class="card" style="margin-bottom:14px"><div class="toolbar" style="margin:0 0 6px"><b style="font-size:16px">Set up ${esc(s.name)}</b><span class="pill ${done===steps.length?'p-ok':'p-warn'}">${done} / ${steps.length}</span><span style="flex:1"></span><button class="btn sm" type="button" id="setupDone">${done===steps.length?'Done, hide this':'Hide checklist'}</button></div>
   ${steps.map(([l,ok,pg])=>`<div class="task"><div class="st">${ok?pill('Done','ok'):pill('To do','warn')}</div><button class="tt" type="button" data-setup="${pg}"><b>${esc(l)}</b></button></div>`).join('')}</div>`}
function renderDash(v){
  const t=today(),sh=shiftFor(),hr=new Date().getHours();const pt=siteRecs('patrols').filter(r=>r.date===t);const has=re=>pt.some(r=>re.test(r.checkType));
  const lastP=sorted(siteRecs('patrols'))[0];const mins=lastP?Math.round((Date.now()-new Date(`${lastP.date}T${lastP.time}`))/6e4):null;
  const occ=units().filter(u=>u.status==='Occupied').length;const rcDone=new Set(siteRecs('roomchecks').filter(r=>r.date===t&&r.status!=='Due').map(r=>String(r.unit))).size;
  const wb=siteRecs('engagement').some(r=>r.date===t&&r.category==='Daily Whiteboard');const engLog=siteRecs('engagement').some(r=>r.date===t&&r.category!=='Daily Whiteboard');
  const low=(INV[curSite()]||[]).map(invCalc).filter(i=>i.status==='Low Stock'||i.status==='Out of Stock').length;
  const newInt=siteRecs('intakes').filter(r=>r.status==='New Inquiry');const ho=siteRecs('handoff').some(r=>r.date===t&&r.shift===sh);const weekday=dow(t)>=1&&dow(t)<=5;
  const St=(ok,txt,cls)=>ok===true?pill('Done','ok'):ok===false?pill(txt||'To do',cls||'warn'):pill(txt,cls||'');
  const Tick=k=>`<input type="checkbox" class="tick" data-chk="${k}" ${CHECKS[chkKey(k)]?'checked':''} aria-label="Mark this done">`;
  const np=pair().length;
  const tasks=[
   ['Shift start','Confirm 2 staff on shift',np?`On shift: ${esc(pair().join(' & '))}`:(schedNow().length?`Scheduled: ${esc(schedNow().join(' & '))}`:'Choose both staff at the top of the page.'),np>=2?pill('2 / 2','ok'):(schedNow().length&&CAN_WRITE?`<button class="btn sm pri" type="button" id="useSched">Use schedule</button>`:pill(`${np} / 2`,'bad')),'schedule'],
   ['Shift start','Review occupancy census','Check the unit roster, pending move-ins/outs and emergency contacts.',Tick('census'),'site'],
   ['8:00–10:00','Morning Safety Walkthrough','Courtyard, shared bathrooms/laundry, Admin Building, micro-home exteriors.',St(has(/Morning/)),'patrols',{checkType:'Morning Safety Walkthrough (8–10 AM)'}],
   ['by 8:30','Post the daily whiteboard','Check it hasn\'t run in the last 60 days. Use trauma-informed language.',St(wb),'engagement',WB_PRESET],
   ...(unitCheckDue(t)?[['Today','Unit Room Checks',`This site does Unit Room Checks ${unitFreqText()}. Knock, wait and announce; visual check only.`,(()=>{const n=new Set(siteRecs('wellness').filter(r=>r.date===t).map(r=>String(r.unit))).size;return St(occ&&n>=occ?true:n?null:false,`${n}/${occ}`,'warn')})(),'wellness']]:[]),
   ['12:00–2:00','Midday Spot Check','Second walkthrough of the day.',St(has(/Midday/)),'patrols',{checkType:'Midday Spot Check (12–2 PM)'}],
   ['Every 60–90 min','Perimeter patrol',lastP?`Last patrol ${esc(lastP.time)} (${fmtDate(lastP.date)}) by ${esc(lastP.staff)}`:'No patrols logged yet.',mins==null?pill('None yet','warn'):mins>90?pill(`${mins} min ago`,'bad'):pill(`${mins} min ago`,'ok'),'patrols',{checkType:'Hourly Patrol'}],
   ['1:00–2:00','Intake triage','Cross-check HIFIS and update contact records.',newInt.length?pill(`${newInt.length} new`,'warn'):pill('Clear','ok'),'intakes'],
   ['3:00–4:00','Supply check','Look at the restock queue and submit requisitions for low stock.'+(dow(t)===1?' <b>Monday:</b> cleaning supplies inventory check.':''),low?pill(`${low} low/out`,'warn'):pill('OK','ok'),'inventory'],
   ['by 4:00','Log participant engagement','Engagement around today\'s prompt (level 1–5) and any feedback. Aim for at least 5 logs a week.',St(engLog),'engagement'],
   ['9:30–10:00 PM','Evening Site Check','Emergency exits latched and locked, courtyard clear, bathrooms and Admin Building checked.',St(has(/Evening/)),'patrols',{checkType:'Evening Site Check (9:30–10 PM)',areas:['Emergency exits latched & locked','Courtyard & pathways','Shared bathrooms / showers / laundry','Admin Building interior']}],
   ['Whole shift','Shift task list',(()=>{const p=taskProgress(shiftIdx());return `${p.done} of ${p.total} tasks initialled${p.signed?`; signed off by ${esc(p.signed.by)}`:''}.`})(),(()=>{const p=taskProgress(shiftIdx());return p.signed?pill('Signed off','ok'):pill(`${p.done}/${p.total}`,p.done===p.total?'ok':'warn')})(),'tasks'],
   ['Last 20 min','Tidy the workspace','Stock rooms, gathering lounge and office clean, stocked and orderly for the next shift.',Tick('tidy'),'tasks'],
   ['Last 30 min','Shift notes review & handoff','Resolve or assign follow-ups, then complete the handoff with the incoming lead.',St(ho),'handoff']];
  const A=[];
  if(CAN_PUBLISH)(SCHED[curSite()]||[]).filter(w=>w.submitted).forEach(w=>A.push(['warn',`Schedule for the week of ${fmtDate(w.week)} is waiting for your approval${w.submittedBy?` (from ${w.submittedBy})`:''}.`,'schedule','']));
  if(CAN_PUBLISH){const n=siteRecs('schedreq').filter(r=>!r.status||r.status==='Pending').length;if(n)A.push(['warn',`${n} schedule request${n>1?'s are':' is'} waiting for a decision.`,'schedreq',''])}
  if(CAN_SCHEDULE){const wk=weekStart(today());const n=[wk,addDays(wk,7)].reduce((a,w)=>a+hoursReport(curSite(),w).filter(r=>r.issues.length).length,0);
    if(n)A.push(['warn',`${n} hours issue${n>1?'s':''} on this week's or next week's schedule (over ${MAX_WEEK_H} h a week, over ${MAX_PAY_H} h a pay period, or Full-Time under ${FT_MIN_H} h).`,'schedule',''])}
  if(CAN_SCHEDULE){const gaps=schedGaps(curSite(),7);if(gaps)A.push(['warn',`${gaps} shift${gaps>1?'s':''} in the next 7 days ${gaps>1?'have':'has'} fewer than 2 staff scheduled.`,'schedule',''])}
  if(CAN_ADMIN&&CAN_WRITE){const c=archiveCandidates(12);const n=MODS.reduce((a,m)=>a+c[m].length,0);if(n)A.push(['info',`${n} closed entr${n===1?'y is':'ies are'} over a year old. Archive them to keep the app quick.`,'archive',''])}
  {const L=ioLatest(curSite());for(const [u,l] of Object.entries(L))if(l.t==='Out'&&(Date.now()-l.at)/36e5>24)A.push(['bad',`${unitLabel(u)} has been out since ${fmtDate(l.date)} ${l.time} (over 24 hours). Check the Missing Participant protocol.`,'inout',''])}
  if(CAN_REVIEW&&+t.slice(8)>=7&&!siteRecs('safetyaudit').some(r=>(r.date||'').slice(0,7)===t.slice(0,7)))A.push(['warn','The monthly safety audit hasn\'t been done yet this month.','safetyaudit','']);
  if(CAN_REVIEW)siteRecs('safetyaudit').filter(r=>r.status!=='Completed'&&auditNo(r).length).forEach(r=>A.push(['warn',`Safety audit action items still open (${fmtDate(r.date)}).`,'safetyaudit',r.id]));
  {const fa=siteRecs('firstaid').map(r=>r.date).sort().pop();if(!fa||fa<addDays(t,-7))A.push(['warn',fa?`First aid kit last checked ${fmtDate(fa)}. Kits are checked weekly.`:'No first aid kit check recorded yet. Kits are checked weekly.','firstaid',''])}
  {const nowM=toMin(nowTime());siteRecs('guestunit').filter(r=>r.date===t&&r.status==='In use'&&toMin(r.end)<nowM).forEach(r=>A.push(['warn',`Guest Unit booking for ${r.unitLabel||'a participant'} ended at ${r.end}. Check in and update the booking.`,'guestunit',r.id]));
   const next=siteRecs('guestunit').filter(r=>r.date===t&&r.status==='Booked'&&toMin(r.start)>=nowM).sort((a,b)=>a.start.localeCompare(b.start))[0];if(next)A.push(['info',`Guest Unit booked today ${next.start}–${next.end} (${next.unitLabel||''}).`,'guestunit',next.id])}
  if(!isHousing()&&unitCheckDue(t)&&nowTime()>='15:00'){const occN=units().filter(u=>u.status==='Occupied').length;const n=new Set(siteRecs('wellness').filter(r=>r.date===t).map(r=>String(r.unit))).size;if(occN&&n<occN)A.push(['warn',`Unit Room Checks are due today: ${n} of ${occN} units done.`,'wellness',''])}
  if(!isHousing()&&fbDates().length){const d=fbDates().find(x=>x>=t);const subd=siteRecs('foodbank').filter(r=>(r.date||'').slice(0,7)===t.slice(0,7)&&r.status!=='Form filled out').length;
    if(d===t)A.push([nowTime()<'11:00'?'bad':'warn',`Foodbank orders go in online today, 8–11 AM (${subd} submitted so far).`,'foodbank','']);
    else if(d&&d<=addDays(t,3))A.push(['info',`Foodbank order day ${fmtDate(d)}: help registered participants fill out their forms.`,'foodbank','']);
    if(fbDates().some(x=>fbPickup(x)===t&&x<=t))A.push(['info','Foodbank orders are picked up today.','foodbank',''])}
  if(isTransitional()){const lb=p=>unitLabel(p.unit)||'a participant';
    const need=tpNeeded(),late=need.filter(p=>!p.moveIn||addDays(p.moveIn,14)<t),soon=need.filter(p=>p.moveIn&&addDays(p.moveIn,14)>=t);
    if(late.length)A.push(['bad',`Transition plan overdue (more than 14 days since move-in): ${shortList(late.map(lb))}.`,'tplan','']);
    if(soon.length)A.push(['info',`Transition plan to write: ${shortList(soon.map(p=>`${lb(p)} by ${fmtDate(addDays(p.moveIn,14))}`))}.`,'tplan','']);
    need.filter(p=>p.moveIn&&p.moveIn>=addDays(t,-3)).forEach(p=>A.push(['info',`New move-in, ${lb(p)}: the key staff member does a welcome conversation by ${fmtDate(addDays(p.moveIn,3))} (site tour, Guest Unit, how to ask for help).`,'tplan','']));
    const act=tpActive(),ci=act.filter(r=>tpGap(r)>=7),miss=act.filter(r=>tpGap(r)>=14);
    if(ci.length)A.push(['info',`Weekly check-ins due: ${shortList(ci.map(r=>`${r.unitLabel||unitLabel(r.unit)} (${r.keyStaff||'no key staff'})`))}.`,'tplan','']);
    if(CAN_ADMIN&&miss.length)A.push(['warn',`Two weekly check-ins missed in a row: ${shortList(miss.map(r=>r.unitLabel||unitLabel(r.unit)))}. Routine item: try a different approach with the team.`,'tplan','']);
    act.filter(r=>r.review&&r.review<=t&&(CAN_ADMIN||r.keyStaff===me())).forEach(r=>A.push(['warn',`Monthly transition plan review due: ${r.unitLabel||unitLabel(r.unit)} (key staff ${r.keyStaff||'?'}).`,'tplan',r.id]));
    if(CAN_ADMIN){const n=siteRecs('eventprop').filter(r=>(r.decision||'Pending')==='Pending'&&r.date>=t).length;if(n)A.push(['warn',`${n} event proposal${n>1?'s are':' is'} waiting for your decision.`,'eventprop',''])}
    siteRecs('eventprop').filter(r=>r.decision==='Approved'&&!r.held&&!r.reqDate&&r.date>=t&&r.date<=addDays(t,7)&&(r.sponsor===me()||CAN_REVIEW)).forEach(r=>A.push(['warn',`No supply request yet for ${r.name} on ${fmtDate(r.date)} (sponsor ${r.sponsor||'?'}).`,'eventprop',r.id]));
    siteRecs('eventprop').filter(r=>r.decision==='Approved'&&!r.held&&r.date<t&&(r.sponsor===me()||CAN_REVIEW)).forEach(r=>A.push(['info',`Record how ${r.name} went (${fmtDate(r.date)}): attendance and debrief.`,'eventprop',r.id]));
    siteRecs('session').filter(r=>sessionDue(r)&&(r.lead===me()||CAN_REVIEW)).forEach(r=>A.push(['info',`Record how the ${sessionTitle(r)} session went (${fmtDate(r.date)}).`,'session',r.id]));
    const todayP=[...siteRecs('session').filter(r=>r.date===t&&r.status!=='Cancelled').map(r=>`${r.start||''} ${sessionTitle(r)}`),...siteRecs('eventprop').filter(r=>r.date===t&&r.decision==='Approved'&&r.held!=='No, cancelled').map(r=>`${r.start||''} ${r.name}`)].sort();
    if(todayP.length)A.push(['info',`Programming today: ${todayP.map(x=>x.trim()).join(' · ')}.`,'session','']);
    siteRecs('moveon').filter(r=>(r.status||'In progress')==='In progress'&&r.moveDate&&r.moveDate<=addDays(t,7)&&moDone(r)<MOVEON_ITEMS.length).forEach(r=>A.push(['warn',`${r.unitLabel||unitLabel(r.unit)} moves on ${fmtDate(r.moveDate)}: ${moDone(r)} of ${MOVEON_ITEMS.length} checklist items done.`,'moveon',r.id]))}
  if(!isHousing()){const esc12=siteRecs('escalations').filter(r=>r.date>=addDays(t,-365));
    esc12.filter(r=>escOpenDate(r)&&escOpenDate(r)<=t).forEach(r=>A.push([escOpenDate(r)<t?'bad':'warn',`${r.step==='10-Day Final Improvement Notice'?'10-day review':r.step==='Room Status Update'?'Room status check-in':'CAR follow-up'} ${escOpenDate(r)<t?'overdue':'due today'}: ${r.unitLabel||''}`,'escalations',r.id]));
    if(CAN_ADMIN)esc12.filter(r=>isEV(r)&&r.status==='Open'&&(r.decision||'Pending')==='Pending').forEach(r=>A.push(['warn',`Eviction Request waiting for a Program Review decision: ${r.unitLabel||''}`,'escalations',r.id]));
    if(CAN_REVIEW){const by={};esc12.filter(isCAR).forEach(r=>{const key=r.unitPid||r.unit;by[key]=(by[key]||[]).concat(r)});
      Object.values(by).filter(l=>l.length>=3&&!l.some(r=>/Threshold/.test(r.carForm||''))).forEach(l=>A.push(['bad',`${l[0].unitLabel||'A participant'} has ${l.length} CARs in 12 months: a Placement Review is required.`,'pathway','']))}}
  if(CAN_ADMIN&&!isHousing()){const un=staffOf(curSite()).filter(s=>s.status==='Active'&&!isCleaner(s)&&!s.standards).length;if(un)A.push(['info',`${un} active staff member${un>1?'s haven\'t':' hasn\'t'} signed the Staff Standards & Commitment Agreement. Record the date on the Staff Roster.`,'staff',''])}
  if(isHousing()){const res=housingResidents();
    siteRecs('notices').filter(r=>r.status==='Active'&&r.deadline&&r.deadline<=t).forEach(r=>A.push([r.deadline<t?'bad':'warn',`Notice follow-up ${r.deadline<t?'overdue':'due today'}: ${r.unitLabel||''} (${r.pillar}, ${r.level})`,'notices',r.id]));
    siteRecs('notices').filter(r=>r.appeal&&!r.appealReplied).forEach(r=>{const due=addDays(r.appeal,14);A.push([due<=addDays(t,3)?'bad':'warn',`Written appeal response due ${fmtDate(due)}: ${r.unitLabel||''}`,'notices',r.id])});
    siteRecs('notices').filter(r=>/Notice to Vacate/.test(r.pathway||'')&&!r.tribunal).forEach(r=>{const due=addDays((r.servedAt||r.date).slice(0,10),7);A.push(['bad',`Send the Notice to Vacate copy to the Residential Tenancies Tribunal by ${fmtDate(due)}: ${r.unitLabel||''}`,'notices',r.id])});
    if(!site().landlord&&+t.slice(8)>=2){const paid=new Set(siteRecs('rent').filter(r=>r.month===t.slice(0,7)&&r.status==='Paid in full').map(r=>r.unitPid||String(r.unit)));
      const miss=res.filter(p=>!paid.has(p.id)&&!paid.has(String(p.unit))).length;if(miss)A.push([+t.slice(8)>=2?'bad':'warn',`Rent not yet confirmed for ${miss} resident${miss>1?'s':''} this month. Confirm by the morning of the 2nd.`,'rent',''])}
    {const due=res.map(p=>({p,n:nextInspection(p)})).filter(x=>x.n.due&&x.n.due<=addDays(t,14));if(due.length)A.push([due.some(x=>x.n.due<t)?'bad':'warn',`${due.length} home inspection${due.length>1?'s':''} due in the next 2 weeks or overdue. Give 24 hours' written notice.`,'board',''])}
    siteRecs('plans').filter(r=>r.outcome==='Open'&&r.review<=t).forEach(r=>A.push(['warn',`Support plan review due ${fmtDate(r.review)}: ${r.unitLabel||''}`,'plans',r.id]));
    siteRecs('parking').filter(r=>/passed/.test(parkingNext(r))).forEach(r=>A.push(['warn',`Parking: ${parkingNext(r)} (${r.vehicle})`,'parking',r.id]));
    siteRecs('entries').filter(r=>r.told==='Not yet'||r.ir==='Not yet').forEach(r=>A.push(['bad',`Emergency entry ${fmtDate(r.date)}: ${r.told==='Not yet'?'tell the resident what happened':'Incident Report still needed'} (${r.unitLabel||''})`,'entries',r.id]));
    siteRecs('pets').filter(r=>r.status==='Requested'&&daysBetween(r.date,t)>14).forEach(r=>A.push(['info',`Pet request waiting over 2 weeks: ${r.unitLabel||''}`,'pets',r.id]))}
  siteRecs('trespass').filter(r=>r.status==='Active'&&r.length!=='Permanent'&&r.expires&&r.expires<=addDays(t,14)).forEach(r=>A.push(['info',`No-trespass notice for ${r.name} ends ${fmtDate(r.expires)}: review it.`,'trespass',r.id]));
  if(np<2)A.push(['bad',np?`Only ${pair()[0]} is recorded on this shift. Shifts are staffed by two.`:'No staff recorded on this shift yet. Choose both staff at the top.','dash','']);
  if(CAN_REVIEW)siteRecs('incidents').filter(r=>r.review==='Submitted').forEach(r=>A.push(['warn',`Incident awaiting supervisor review: ${r.reportType} (${fmtDate(r.date)})`,'incidents',r.id]));
  siteRecs('incidents').filter(r=>r.reportType==='Missing Participant'&&r.review!=='Closed').forEach(r=>A.push(['bad',`Missing participant file open (${r.risk||'risk not set'}): daily leadership update required`,'incidents',r.id]));
  siteRecs('workorders').filter(r=>r.stage!=='Completed'&&/^1/.test(r.severity)).forEach(r=>A.push(['bad',`Critical work order open: ${r.where}: ${String(r.description).slice(0,70)}`,'workorders',r.id]));
  if(CAN_REVIEW)siteRecs('workorders').filter(r=>r.stage==='Awaiting Review'&&hoursSince(r.createdAt)>24).forEach(r=>A.push(['warn',`Work order awaiting review >24h: ${r.where}`,'workorders',r.id]));
  siteRecs('notes').filter(followDue).forEach(r=>A.push(['bad',`Follow-up overdue (${r.followUpWho||'unassigned'}, due ${fmtWhen(r.followUpBy)}): ${String(r.followUpDetails||r.notes).slice(0,70)}`,'notes',r.id]));
  siteRecs('notes').filter(r=>r.followUp==='Yes'&&r.followUpStatus!=='Resolved'&&r.priority==='HIGH'&&!followDue(r)).forEach(r=>A.push(['bad',`High-priority follow-up: ${r.participantLabel||''}: ${String(r.followUpDetails||r.notes).slice(0,70)}`,'notes',r.id]));
  siteRecs('wellness').filter(r=>roomFollow(r)&&r.checkInDone!=='Yes'&&r.checkInDue<=t).forEach(r=>A.push([r.checkInDue<t?'bad':'warn',`Private check-in ${r.checkInDue<t?'overdue':'due today'}: ${r.unitLabel}`,'wellness',r.id]));
  siteRecs('intakes').filter(r=>['Contact Logged','Card Active'].includes(r.status)&&(r.lastContact||r.date)<addDays(t,-2)).forEach(r=>A.push(['warn',`Referral without contact for over 48 hours: ${r.name}. Escalate to the Senior Intake Coordinator.`,'intakes',r.id]));
  if(CAN_REVIEW&&!isHousing()&&dow(t)>=4){const wk=siteRecs('engagement').filter(r=>r.date>=addDays(t,-6)&&r.category!=='Daily Whiteboard').length;if(wk<5)A.push(['info',`${wk} engagement log${wk===1?'':'s'} in the last 7 days. The goal is at least 5 a week.`,'engagement',''])}
  newInt.filter(r=>hoursSince(r.createdAt)>24).forEach(r=>A.push(['warn',`Intake unreviewed >24h: ${r.name}`,'intakes',r.id]));
  siteRecs('intakes').filter(r=>r.urgent==='Yes'&&!['Admitted','Closed','Referred to Case Management'].includes(r.status)).forEach(r=>A.push(['bad',`Urgent shelter need: ${r.name}. Flag to Case Management`,'intakes',r.id]));
  siteRecs('visitors').filter(r=>!r.timeOut).forEach(r=>A.push(['info',`On site: ${r.name} (${r.agency}) since ${r.timeIn}`,'visitors',r.id]));
  siteRecs('requests').filter(r=>r.approval==='Pending'&&r.category==='Appliance Approval').forEach(r=>A.push(['info',`Appliance approval pending management: ${r.item} (${r.unitLabel})`,'requests',r.id]));
  siteRecs('handoff').filter(r=>r.status!=='Acknowledged').forEach(r=>A.push(['warn',`Handoff not yet acknowledged: ${r.shift} (${fmtDate(r.date)})`,'handoff',r.id]));
  const recent=[];for(const m of MODS)siteRecs(m).forEach(r=>recent.push([m,r]));
  recent.sort((a,b)=>(b[1].updatedAt||b[1].createdAt||'').localeCompare(a[1].updatedAt||a[1].createdAt||''));
  v.innerHTML=`<h1>${hr<12?'Good morning':hr<17?'Good afternoon':'Good evening'}${me()?', '+esc(me()):''}</h1><p class="sub">${new Date().toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric',year:'numeric'})} · ${esc(site().name)} · ${esc(sh)}</p>
  ${setupChecklistHTML()}
  ${!me()?`<div class="card" style="margin-bottom:14px;background:var(--warnSoft);border-color:var(--line);color:var(--warnInk)"><b>Start each shift by choosing both staff</b> under “On shift” at the top, then who is logging. Every entry is signed with it.</div>`:''}
  <div class="card" style="margin-bottom:14px"><b>Quick log</b><div class="qa" style="margin-top:8px">
   <button class="btn pri" type="button" data-q="notes">＋ Shift note</button><button class="btn" type="button" data-q="patrols">＋ Patrol / walkthrough</button>
   <button class="btn" type="button" data-q="incidents">＋ Incident report</button><button class="btn" type="button" data-q="workorders">＋ Work order</button>
   <button class="btn" type="button" data-q="visitors">＋ Visitor sign-in</button><button class="btn" type="button" data-q="handoff">＋ Shift handoff</button></div></div>
  <div class="grid g2" style="align-items:start">
   <div class="card"><b style="font-size:16px">Daily shift routine</b><p class="meta" style="margin:2px 0 6px">From the 12N Site Operations cadence and NH SOPs 3.1.5, 3.1.8 and 3.3.5. Status updates from everyone's entries. Tap a task to log it.</p>
    ${tasks.map(([tm,ti,de,st,mod,pre],i)=>`<div class="task"><div class="tm">${tm}</div><button class="tt" type="button" data-task="${i}"><b>${ti}</b><span>${de}</span></button><div class="st">${st}</div></div>`).join('')}</div>
   <div class="grid">
    <div class="card"><b style="font-size:16px">Needs attention</b><div style="margin-top:8px">${A.length?A.map(([c,txt,m,id])=>`<button class="alert ${c}" type="button" data-m="${m}" data-id="${esc(id)}"><span class="dot"></span>${esc(txt)}</button>`).join(''):'<p class="meta">Nothing outstanding.</p>'}</div></div>
    <div class="card"><b style="font-size:16px">Recent activity</b>${recent.length?`<div class="tblwrap" style="margin-top:6px;border:0"><table>${recent.slice(0,8).map(([m,r])=>`<tr class="click" data-m="${m}" data-id="${esc(r.id)}"><td style="width:42%"><span class="pill">${esc(M[m].nav)}</span></td><td>${esc(r.updatedBy||r.createdBy)}<div class="meta" style="margin:0">${esc(new Date(r.updatedAt||r.createdAt).toLocaleString([],{dateStyle:'short',timeStyle:'short'}))}</div></td></tr>`).join('')}</table></div>`:'<p class="meta">No entries yet. They will appear here as staff log them.</p>'}</div>
    <div class="card"><b style="font-size:16px">Emergency</b><p style="margin:6px 0 0">Emergency: <b>911</b> · Police non-emergency: <b>${esc(site().nonEmergency||'—')}</b> · Site phone: <b>${esc(site().sitePhone||'—')}</b></p><p class="meta" style="margin-top:4px">Call 911 for imminent danger, a medical need or a crime. Never respond alone if it feels unsafe. File an Incident Report within 12 hours.</p></div>
   </div></div>`;
  v.querySelectorAll('[data-q]').forEach(b=>b.onclick=()=>openForm(b.dataset.q));
  v.querySelectorAll('[data-task]').forEach(b=>b.onclick=()=>{const t=tasks[+b.dataset.task];t[5]&&M[t[4]]?openForm(t[4],null,t[5]):go(t[4])});
  v.querySelectorAll('[data-m][data-id]').forEach(b=>b.onclick=()=>{const m=b.dataset.m,id=b.dataset.id;if(!id){if(m==='dash')$('#on1').focus();else{if(m==='archive')ARCH.tab='run';if(m==='schedule'){const w=(SCHED[curSite()]||[]).find(x=>x.submitted);if(w)SCHED_WEEK=w.week}go(m)}return}go(m);openForm(m,id)});
  const us=$('#useSched');if(us)us.onclick=async()=>{const s=schedNow();if(s[0])await setPair(0,s[0]);if(s[1])await setPair(1,s[1])};
  v.querySelectorAll('[data-setup]').forEach(b=>b.onclick=()=>go(b.dataset.setup));const sd=$('#setupDone');if(sd)sd.onclick=()=>cfgSave(()=>{CFG.sites[curSite()].setupDone=true},'Setup checklist hidden');
  v.querySelectorAll('[data-chk]').forEach(c=>c.onchange=()=>setChk(c.dataset.chk,c.checked))}

