/* =========================================================
   FORM DRAWER
   ========================================================= */
let draft=null,draftMod=null,draftIsNew=false,saving=false;
function openForm(m,id,preset){
  if(!me()){toast('Set who is on shift and who is logging (top of the page) so entries are signed.','err');(pair().length?$('#meSel'):$('#on1')).focus();return}
  if(!CAN_WRITE&&!id){toast('You have view-only access to this page.','err');return}
  closeForm();draftMod=m;const mod=M[m];
  if(id){const r=recs(m).find(x=>x.id===id);if(!r)return;draft=clone(r);draftIsNew=false}
  else{draft={};for(const f of mod.fields)if(f.k&&f.def!==undefined)draft[f.k]=typeof f.def==='function'?f.def(draft):f.def;Object.assign(draft,preset||{});draftIsNew=true}
  const sc=document.createElement('div');sc.className='scrim';sc.id='scrim';sc.onclick=e=>{if(e.target===sc)closeForm()};
  sc.innerHTML=`<div class="drawer" role="dialog" aria-modal="true" aria-label="${esc(mod.title)}"><div class="dhead"><h2>${draftIsNew?'New':'Edit'} · ${esc(mod.title)}</h2><button class="btn ghost" type="button" data-x aria-label="Close">✕</button></div>
   <div class="dbody"><div class="fgrid" id="fgrid"></div>${!draftIsNew?`<div class="meta">Created ${esc(new Date(draft.createdAt).toLocaleString())} by ${esc(draft.createdBy||'?')}${(draft.shiftStaff||[]).length?` (on shift: ${esc(draft.shiftStaff.join(' & '))})`:''}${draft.updatedAt?` · Last edited ${esc(new Date(draft.updatedAt).toLocaleString())} by ${esc(draft.updatedBy||'?')}`:''}</div>`:''}</div>
   <div class="dfoot">${CAN_WRITE?`<button class="btn pri" type="button" data-save>Save</button>`:''}<button class="btn" type="button" data-x>${CAN_WRITE?'Cancel':'Close'}</button><span class="sp"></span>
   ${mod.copy&&!draftIsNew?`<button class="btn" type="button" data-copy>⇩ Printable copy</button>`:''}
   ${!draftIsNew&&CAN_WRITE&&(CAN_ADMIN||draftMod==='inout')?`<button class="btn danger" type="button" data-del>Delete</button>`:''}</div></div>`;
  document.body.appendChild(sc);
  sc.querySelectorAll('[data-x]').forEach(b=>b.onclick=closeForm);
  const sv=sc.querySelector('[data-save]');if(sv)sv.onclick=saveForm;
  const cp=sc.querySelector('[data-copy]');if(cp)cp.onclick=copyRec;
  const dl=sc.querySelector('[data-del]');if(dl)dl.onclick=delRec;
  buildFields();const f=sc.querySelector('.fgrid input,.fgrid select,.fgrid textarea,.fgrid button');if(f)f.focus({preventScroll:true})}
function closeForm(){const s=$('#scrim');if(s)s.remove();draft=null}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('#scrim')&&!$('.dlg'))closeForm()});
const staffOpts=sel=>{const st=shiftNames();return `<option value=""></option>`+st.map(n=>`<option ${n===sel?'selected':''}>${esc(n)}</option>`).join('')+(sel&&!st.includes(sel)?`<option selected>${esc(sel)}</option>`:'')};
const unitOpts=(sel,extras)=>`<option value=""></option>`+(extras||[]).map(x=>`<option value="${esc(x)}" ${x===sel?'selected':''}>${esc(x)}</option>`).join('')+units().map(u=>`<option value="${u.no}" ${String(u.no)===String(sel)?'selected':''}>${esc(unitLabel(u.no))}${u.status!=='Occupied'?' ('+esc(u.status)+')':''}</option>`).join('');
function buildFields(){
  const g=$('#fgrid');const mod=M[draftMod];let h='';
  mod.fields.forEach((f,i)=>{const id='f'+i;const val=f.k?draft[f.k]:undefined;const isReq=typeof f.req==='function'?'dyn':f.req;
    const lab=f.l?`<label for="${id}">${esc(f.l)}${isReq?` <span class="req" ${isReq==='dyn'?`data-dynreq="1"`:''}>*</span>`:''}</label>`:'';
    const hint=f.hint?`<span class="hint">${esc(f.hint)}</span>`:'';let inp='';
    switch(f.t){
      case 'sect':h+=`<div class="secth" data-i="${i}">${esc(f.l)}</div>`;return;
      case 'info':h+=`<div class="infob ${f.warn?'warn':''}" data-i="${i}" data-info="1"></div>`;return;
      case 'text':inp=`<input id="${id}" type="text" value="${esc(val)}" placeholder="${esc(f.ph||'')}" ${f.list?`list="${id}l"`:''}>${f.list?`<datalist id="${id}l">${f.list().map(x=>`<option value="${esc(x)}">`).join('')}</datalist>`:''}`;break;
      case 'number':inp=`<input id="${id}" type="number" min="0" inputmode="numeric" value="${esc(val)}">`;break;
      case 'date':case 'time':case 'month':case 'datetime-local':inp=`<input id="${id}" type="${f.t}" value="${esc(val)}">`;break;
      case 'textarea':inp=`<textarea id="${id}" placeholder="${esc(f.ph||'')}">${esc(val)}</textarea>`;break;
      case 'select':inp=`<select id="${id}"><option value="">${esc(f.blank||'')}</option>${f.o.map(o=>`<option ${o===val?'selected':''}>${esc(o)}</option>`).join('')}${val&&!f.o.includes(val)?`<option selected>${esc(val)}</option>`:''}</select>`;break;
      case 'staff':inp=`<select id="${id}">${staffOpts(val)}</select>`;break;
      case 'unit':inp=`<select id="${id}">${unitOpts(val,f.extras)}</select>`;break;
      case 'place':inp=`<select id="${id}"><option value=""></option><optgroup label="Buildings & shared areas">${PLACES.map(o=>`<option ${o===val?'selected':''}>${esc(o)}</option>`).join('')}</optgroup><optgroup label="Units">${units().map(u=>{const o='Unit '+u.no;return `<option ${o===val?'selected':''}>${o}</option>`}).join('')}</optgroup></select>`;break;
      case 'seg':inp=`<div class="seg" id="${id}" role="group">${f.o.map(o=>`<button type="button" class="${o===val?'on':''}" aria-pressed="${o===val}" data-v="${esc(o)}">${esc(o)}</button>`).join('')}</div>`;break;
      case 'multi':inp=`<div class="chips" id="${id}">${f.o.map(o=>{const on=(val||[]).includes(o);return `<label class="${on?'on':''}"><input type="checkbox" value="${esc(o)}" ${on?'checked':''}>${esc(o)}</label>`}).join('')}</div>`;break;
      case 'yntable':{const vv=val||{};const vals=f.vals||['Yes','No'];inp=`<div style="overflow-x:auto"><table class="ynt" id="${id}">${f.o.map((o,j)=>{const lb=optLabel(o),ds=Array.isArray(o)?o[1]:'';return `<tr><td style="width:46%"><b style="font-weight:600">${esc(lb)}</b>${ds?`<span class="desc">${esc(ds)}</span>`:''}</td><td><div class="seg" data-row="${j}" role="group" aria-label="${esc(lb)}">${vals.map(x=>`<button type="button" class="${(vv[lb]||{}).v===x?'on':''}" data-v="${x}">${x}</button>`).join('')}</div></td><td><input aria-label="Notes: ${esc(lb)}" placeholder="Notes" data-note="${j}" value="${esc((vv[lb]||{}).n)}"></td></tr>`}).join('')}</table></div>`;break}}
    h+=`<div class="fld ${f.full||f.t==='textarea'?'full':''}" data-i="${i}">${f.vals?'':lab}${inp}${hint}</div>`}); /* rating tables sit under their own section heading */
  g.innerHTML=h;
  mod.fields.forEach((f,i)=>{const el=g.querySelector('#f'+i);if(!el||!f.k)return;
    if(f.t==='seg')el.onclick=e=>{const b=e.target.closest('button');if(!b)return;draft[f.k]=draft[f.k]===b.dataset.v&&!f.req?'':b.dataset.v;el.querySelectorAll('button').forEach(x=>{x.classList.toggle('on',x.dataset.v===draft[f.k]);x.setAttribute('aria-pressed',x.dataset.v===draft[f.k])});onChange(f)};
    else if(f.t==='multi')el.onchange=()=>{draft[f.k]=[...el.querySelectorAll('input:checked')].map(x=>x.value);el.querySelectorAll('label').forEach(l=>l.classList.toggle('on',l.querySelector('input').checked));onChange(f)};
    else if(f.t==='yntable'){el.onclick=e=>{const b=e.target.closest('button');if(!b)return;const o=optLabel(f.o[+b.parentElement.dataset.row]);draft[f.k]=draft[f.k]||{};const c=draft[f.k][o]||{};c.v=c.v===b.dataset.v?'':b.dataset.v;draft[f.k][o]=c;b.parentElement.querySelectorAll('button').forEach(x=>x.classList.toggle('on',x.dataset.v===c.v));onChange(f)};
      el.oninput=e=>{const j=e.target.dataset.note;if(j==null)return;const o=optLabel(f.o[j]);draft[f.k]=draft[f.k]||{};(draft[f.k][o]=draft[f.k][o]||{}).n=e.target.value}}
    else{const evt=/^(text|textarea|number)$/.test(f.t)?'input':'change';el.addEventListener(evt,()=>{draft[f.k]=f.t==='number'?(el.value===''?'':+el.value):el.value;onChange(f)})}});
  refreshVis()}
function onChange(f){
  if(draftMod==='wellness'){if(f.k==='roomStatus')draft._statusSet=true;
    else if(!draft._statusSet&&(f.t==='yntable'||['unapproved','panelOk','smokeResult','bedding'].includes(f.k))){draft.roomStatus=roomAutoStatus(draft);const i=M.wellness.fields.findIndex(x=>x.k==='roomStatus');const el=$('#f'+i);if(el)el.querySelectorAll('button').forEach(x=>x.classList.toggle('on',x.dataset.v===draft.roomStatus))}}
  if(draftMod==='notes'&&f.k==='time'){draft.shift=shiftFor(draft.time);const i=M.notes.fields.findIndex(x=>x.k==='shift');const s=$('#f'+i);if(s)s.value=draft.shift}
  if(draftMod==='roomchecks'&&f.k==='status'&&rcFollow(draft.status)&&draft.followUp!=='Yes'){draft.followUp='Yes';const i=M.roomchecks.fields.findIndex(x=>x.k==='followUp');$('#f'+i).querySelectorAll('button').forEach(x=>x.classList.toggle('on',x.dataset.v==='Yes'))}
  if(draftMod==='session'&&f.k==='cycle'){const i=cycleIdx(draft);const prev=CYCLE.map(c=>c[1]);if(i>=0&&(!draft.activity||prev.includes(draft.activity))){draft.activity=CYCLE[i][1];const j=M.session.fields.findIndex(x=>x.k==='activity');const el=$('#f'+j);if(el)el.value=draft.activity}}
  refreshVis()}
function refreshVis(){M[draftMod].fields.forEach((f,i)=>{const w=$(`#fgrid [data-i="${i}"]`);if(!w)return;const vis=!f.show||!!f.show(draft);w.hidden=!vis;
  if(w.dataset.info&&vis)w.innerHTML=f.html(draft);const r=w.querySelector('[data-dynreq]');if(r)r.style.visibility=f.req(draft)?'visible':'hidden'})}
const isEmpty=v=>v==null||v===''||(Array.isArray(v)&&!v.length);
async function saveForm(){
  if(saving||!draft)return;const mod=M[draftMod];const bad=[];
  $('#fgrid').querySelectorAll('.fld.err').forEach(x=>x.classList.remove('err'));
  mod.fields.forEach((f,i)=>{if(!f.k)return;const vis=!f.show||f.show(draft);const req=typeof f.req==='function'?f.req(draft):f.req;
    if(vis&&req&&isEmpty(draft[f.k])){bad.push(f.l);$(`#fgrid [data-i="${i}"]`).classList.add('err')}});
  if(bad.length){toast('Please complete: '+bad.join(', '),'err');$('#fgrid .fld.err')?.scrollIntoView({block:'center'});return}
  const m=draftMod,d=draft,isNew=draftIsNew;
  // Writing check from the 12N Note Taking and Report Writing Guideline: observations, not guesses or labels.
  const txt=m==='notes'?d.notes:m==='incidents'?d.description:'';
  if(txt){const hits=[...new Set((String(txt).match(SUBJECTIVE_RE)||[]).map(w=>w.toLowerCase()))];
    const tooLong=m==='notes'&&NOTE_IR_TYPES.includes(d.type)&&String(txt).length>400;
    if(hits.length||tooLong){const parts=[];
      if(hits.length){const tips=[...new Set(hits.map(h=>(PERSON_FIRST.find(([re])=>re.test(h))||[])[1]).filter(Boolean))];
        parts.push(`These words can read as a label, judgement or diagnosis: “${hits.slice(0,6).join('”, “')}”. Use respectful, person-first language and describe what you saw or heard (e.g. “Participant declined room cleaning assistance” rather than “uncooperative”).${tips.length?'\n\nTry: '+tips.join(' · '):''}`)}
      if(tooLong)parts.push('This looks like a full incident account. Keep the shift log to a brief reference and put the details in the Incident Report.');
      if(!await ask({title:'Check the wording',body:parts.join('\n\n'),ok:'Save anyway',cancel:'Edit entry'}))return}}
  if(m==='engagement'&&d.category==='Daily Whiteboard'&&d.quote){const norm=s=>String(s||'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
    const rep=recs('engagement').find(r=>r.id!==d.id&&r.category==='Daily Whiteboard'&&norm(r.quote)===norm(d.quote)&&Math.abs((new Date(d.date)-new Date(r.date))/864e5)<60);
    if(rep&&!await ask({title:'Quote used recently',body:`This quote was posted on ${fmtDate(rep.date)}, less than 60 days ago.`,ok:'Save anyway'}))return}
  if(m==='guestunit'){const s=toMin(d.start),e=toMin(d.end);
    if(s<480||s>1080){toast('Bookings start between 8:00 AM and 6:00 PM.','err');return}
    if(e<=s||e>1200){toast('The end time must be after the start and no later than 8:00 PM.','err');return}
    if(e-s>120){toast('Guest Unit bookings are 2 hours at most.','err');return}
    if(!['Cancelled','Did not attend'].includes(d.status)){const clash=siteRecs('guestunit').find(r=>r.id!==d.id&&r.date===d.date&&!['Cancelled','Did not attend'].includes(r.status)&&toMin(r.start)<e&&toMin(r.end)>s);
      if(clash){toast(`The Guest Unit is already booked ${clash.start}–${clash.end} that day.`,'err');return}}
    const norm=x=>String(x||'').toLowerCase().replace(/[^a-z]+/g,' ').trim();const past=pplOf(curSite()).filter(p=>p.status!=='Active'&&norm(p.name)&&norm(p.name)===norm(d.guest));
    if(past.length&&!await ask({title:'Check the guest',body:`“${d.guest}” matches the name of a former participant. Former 12 Neighbours participants can't be Guest Unit guests. Save only if this is a different person.`,ok:'Different person, save'}))return}
  if(m==='escalations'&&ESC_MIN[d.step]&&(RANK[ROLE]??0)<RANK[ESC_MIN[d.step]]){toast(`The ${d.step} is completed by ${ESC_WHO[d.step]}. Talk to your supervisor, and record what happened in an Incident Report or Written Warning.`,'err');return}
  if(m==='foodbank'&&(d.protein||[]).length!==2){toast('Choose 2 proteins.','err');return}
  if(m==='notices'){if(d.level!=='Gray'&&/^Non-urgent/.test(d.matter||'')&&d.deadline&&daysBetween(d.date,d.deadline)<7&&!await ask({title:'Short deadline',body:'Non-urgent matters need at least 7 days to comply. Use a shorter deadline only for a conduct matter.',ok:'Save anyway'}))return;
    if(d.appealOutcome==='Reversed'&&d.status!=='Reversed on appeal'){d.status='Reversed on appeal'}}
  if(m==='inspections'&&d.noticeGiven&&d.noticeGiven>=d.date&&!await ask({title:'Less than 24 hours\' notice',body:'Inspections need at least 24 hours\' written notice, unless the resident agreed otherwise.',ok:'Save anyway'}))return;
  if(m==='rent'&&isNew){const dup=siteRecs('rent').find(r=>r.month===d.month&&String(r.unit)===String(d.unit));if(dup&&!await ask({title:'Already recorded',body:`${unitLabel(d.unit)} already has a rent check for ${d.month}. Edit that one instead?`,ok:'Add another'}))return}
  if(m==='pets'&&d.status==='Approved'&&(d.photo!=='Received'||d.vaccines!=='Received'||d.formD!=='Signed')&&!await ask({title:'Approval is missing paperwork',body:'Approval needs a photo, vaccination records and a signed Pet Agreement (Form D).',ok:'Save anyway'}))return;
  if(m==='guestunit'){const norm=x=>String(x||'').toLowerCase().replace(/[^a-z]+/g,' ').trim();const ban=siteRecs('trespass').find(r=>r.status==='Active'&&norm(r.name)&&norm(r.name)===norm(d.guest));
    if(ban&&!await ask({title:'Name is on the no-trespass list',body:`“${d.guest}” matches an active no-trespass notice from ${fmtDate(ban.date)}. Save only if this is a different person.`,ok:'Different person, save'}))return}
  let sqPrev=null;if(m==='schedreq'){const ex=recs('schedreq').find(x=>x.id===d.id)||{};sqPrev=ex.status||'Pending';
    if(!CAN_PUBLISH){d.status=ex.status||'Pending';d.decisionNote=ex.decisionNote||'';d.decidedBy=ex.decidedBy||'';d.decidedAt=ex.decidedAt||''}
    else{d.status=d.status||'Pending';if(d.status!==sqPrev){d.decidedBy=d.status==='Pending'?'':me();d.decidedAt=d.status==='Pending'?'':new Date().toISOString()}}
    if(isOffReq(d)&&d.to&&d.to<d.from){toast('The last day off is before the first.','err');return}}
  if(m==='schedpref'){['w1Shifts','w1Days','w1Unavail','w2Shifts','w2Days','w2Unavail'].forEach(x=>delete d[x]);if(!prefTwoWeeks(d))WEEKDAYS.forEach(x=>delete d['w2_'+x]);
    if(isNew){const ex=prefRec(d.staff);if(ex){Object.assign(d,{id:ex.id,site:ex.site,createdAt:ex.createdAt,createdBy:ex.createdBy,updatedAt:new Date().toISOString(),updatedBy:me()});saving=true;
      try{await putRec(m,d)}catch(e){saving=false;writeErr(e);return}saving=false;closeForm();toast('Preferences saved');return}}}
  const progPrev=isNew?{}:clone(recs(m).find(x=>x.id===d.id)||{});
  if(m==='tplan'){TP_AREAS.forEach(([key,name])=>{if(!(d.areas||[]).includes(name))['goal','step','who','by'].forEach(x=>delete d[`g_${key}_${x}`])});
    if((d.areas||[]).length>3&&!await ask({title:'More than three areas',body:'Participants pick the two or three areas that matter most right now; nobody works on all eight at once.',ok:'Save anyway',cancel:'Edit plan'}))return;
    if(isNew){const ex=tpForUnit(d.unit);if(ex&&!await ask({title:'Already has a plan',body:`${unitLabel(d.unit)} already has an active transition plan, written ${fmtDate(ex.date)}. Update that one instead?`,ok:'Add another',cancel:'Cancel'}))return}}
  if(m==='session'&&d.status==='Planned'&&d.reqDate&&d.date&&daysBetween(d.reqDate,d.date)<5&&!await ask({title:'Supplies requested late',body:'Supplies go in through Requisitions at least 5 days before the session.',ok:'Save anyway',cancel:'Edit'}))return;
  if(m==='eventprop'){const prev=progPrev.decision||'Pending';
    if(!CAN_ADMIN){d.decision=progPrev.decision||'Pending';d.decisionNote=progPrev.decisionNote||'';d.decidedBy=progPrev.decidedBy||'';d.decidedAt=progPrev.decidedAt||''}
    else{d.decision=d.decision||'Pending';if(d.decision!==prev){d.decidedBy=d.decision==='Pending'?'':me();d.decidedAt=d.decision==='Pending'?'':new Date().toISOString()}}
    if(d.decision!=='Approved'){delete d.held;delete d.attended;delete d.debrief}
    if(isNew&&evAhead(d)<7&&!await ask({title:'Less than 7 days ahead',body:'Proposals go in at least 7 days before the event, so supplies can be ordered. The Site Manager can still agree to a shorter lead time.',ok:'Submit anyway',cancel:'Edit'}))return}
  if(m==='moveon'&&isNew){const ex=siteRecs('moveon').find(r=>(r.status||'In progress')==='In progress'&&String(r.unit)===String(d.unit));
    if(ex&&!await ask({title:'Already started',body:`${unitLabel(d.unit)} already has a move-on checklist in progress, started ${fmtDate(ex.started)}. Update that one instead?`,ok:'Add another',cancel:'Cancel'}))return}
  if(m==='requisitions'){const inv=(INV[curSite()]||[]).find(i=>String(i.item).toLowerCase()===String(d.item||'').trim().toLowerCase());d.invId=inv?inv.id:(d.invId||'')}
  if(m==='roomchecks'&&isNew){const dup=siteRecs('roomchecks').find(r=>r.date===d.date&&String(r.unit)===String(d.unit));
    if(dup&&!await ask({title:'Already checked',body:`${unitLabel(d.unit)} already has a check for ${fmtDate(d.date)}.`,ok:'Add another'}))return}
  delete d._statusSet;
  if(m==='inout'){d.events=ioParse(d.times).map(e=>Object.assign(e,{by:me()}));d.times=ioTimes(d.events);if(!d.events.length){toast('Enter times like "Out 14:05, In 15:30".','err');return}}
  mod.fields.forEach(f=>{if(f.t==='unit'&&f.k){d[f.k+'Label']=d[f.k]?unitLabel(d[f.k]):'';d[f.k+'Pid']=d[f.k]?unitPid(d[f.k]):''}});
  const now=new Date().toISOString();
  if(isNew){d.id=uid();d.site=curSite();d.createdAt=now;d.createdBy=me();d.shiftStaff=pair();
    if(m==='inout'){d.id=ioId(d.site,d.date,SHIFTS.indexOf(d.shift),d.unit);const ex=recs('inout').find(x=>x.id===d.id);if(ex){d.events=[...(ex.events||[]),...d.events].sort((a,b)=>a.time.localeCompare(b.time));d.times=ioTimes(d.events);d.createdAt=ex.createdAt;d.createdBy=ex.createdBy}}if(MY_UID)d.createdUid=MY_UID}else{d.updatedAt=now;d.updatedBy=me();if(MY_UID)d.updatedUid=MY_UID}
  saving=true;const sb=$('[data-save]');if(sb){sb.disabled=true;sb.textContent='Saving…'}
  try{await putRec(m,d)}catch(e){saving=false;if(sb){sb.disabled=false;sb.textContent='Save'}writeErr(e);return}
  saving=false;closeForm();toast(isNew?'Entry saved':'Changes saved');
  if(m==='incidents'&&isNew&&d.reportType==='Missing Participant')await ask({title:'Next step: phone the Site Manager',body:'SOP 3.1.16: call now with the participant\'s name, risk level, last confirmed contact and the wellness checks you tried.',ok:'Got it',cancel:''});
  if(m==='incidents'&&isNew&&await ask({title:'Add a shift log reference?',body:'The guideline asks for a brief note in the shift log that points to this Incident Report, plus any instructions the incoming team needs.',ok:'Add reference',cancel:'Not now'}))
    openForm('notes',null,{type:'Incident Report filed',irStatus:'Filed',location:d.location,priority:/Violence|Medical|Missing|Police/.test(d.reportType)?'HIGH':'MEDIUM',participant:'Neighbourly Homes (general)',
      notes:`Incident Report filed: ${d.reportType} at ${d.location}${d.locationDetail?' ('+d.locationDetail+')':''}, ${fmtDate(d.date)} ${d.time}.`});
  if(m==='firstaid')await offerFaReq(d);
  if(m==='session'&&d.status==='Held'&&progPrev.status!=='Held'&&await ask({title:'Log it in Shift Notes?',body:'Each session gets one Shift Notes entry: topic, number attending, what worked and follow-ups.',ok:'Add Shift Notes entry',cancel:'Not now'}))
    openForm('notes',null,{date:d.date,type:d.cycle===SOCIAL_OPT?'12N Community':'Group Activity',participant:'Neighbourly Homes (general)',notes:`Programming: ${sessionTitle(d)}. ${d.attended!==''&&d.attended!=null?d.attended+' attending. ':''}${d.notes||''}`.trim()});
  if(m==='eventprop'&&d.held==='Yes'&&progPrev.held!=='Yes'&&await ask({title:'Log it in Shift Notes?',body:'The sponsor logs the event in Shift Notes: event, number attending, any follow-ups. Credit the host at the next community meeting.',ok:'Add Shift Notes entry',cancel:'Not now'}))
    openForm('notes',null,{date:d.date,type:'Celebration',participant:'Neighbourly Homes (general)',notes:`Participant-led event: ${d.name}. ${d.attended!==''&&d.attended!=null?d.attended+' attending. ':''}${d.debrief||''}`.trim()});
  if(m==='moveon'&&d.status==='Moved'&&progPrev.status!=='Moved'){const pl=tpForUnit(d.unit);
    if(await ask({title:'Moved: next steps',body:`The Site Manager records the move-out in Participants & Units with the exit reason "Moved to permanent housing", so the roster matches HIFIS.${pl?'\n\nMark the transition plan as Moved on?':''}`,ok:pl?'Mark plan Moved on':'Got it',cancel:pl?'Not now':''})&&pl)
      try{await putRec('tplan',Object.assign(clone(pl),{status:'Moved on',updatedAt:new Date().toISOString(),updatedBy:me()}));toast('Transition plan marked Moved on')}catch(e){writeErr(e)}}
  if(m==='inspections'){const lvl=(d.result||'').split(':')[0];
    if(/^Green/.test(d.result||'')){const open=siteRecs('notices').filter(r=>r.pillar==='Home Upkeep'&&r.status==='Active'&&(d.unitPid?r.unitPid===d.unitPid:String(r.unit)===String(d.unit)));
      if(open.length&&await ask({title:'Close the Home Upkeep notice?',body:`This inspection found no concerns. Mark ${open.length>1?'the '+open.length+' open Home Upkeep notices':'the open Home Upkeep notice'} resolved? Home Upkeep returns to Green right away.`,ok:'Mark resolved',cancel:'Not now'}))
        try{for(const r of open)await putRec('notices',Object.assign(clone(r),{status:'Resolved',resolvedDate:d.date,updatedAt:new Date().toISOString(),updatedBy:me()}));toast('Home Upkeep back to Green')}catch(e){writeErr(e)}}
    else if(isNew&&LEVELS.includes(lvl)&&await ask({title:`Issue ${lvl==='Orange'?'an':'a'} ${lvl} notice?`,body:'Inspection results of Yellow or above come with a written notice and a follow-up inspection.',ok:'Write the notice',cancel:'Not now'}))
      openForm('notices',null,{unit:d.unit,pillar:'Home Upkeep',level:lvl,matter:'Non-urgent (7+ days to fix)',deadline:d.followUp||addDays(today(),7),concern:Object.entries(d.cond||{}).filter(([,x])=>x&&x.v==='Concern').map(([k,x])=>k+(x.n?': '+x.n:'')).join('\n')});
    if(isNew&&((d.cond||{})['Maintenance needed (any cause)']||{}).v==='Concern')offerWO({unit:d.unit,notes:((d.cond||{})['Maintenance needed (any cause)']||{}).n||''},'Home Inspection')}
  if(m==='entries'&&isNew&&d.ir==='Not yet'&&await ask({title:'Write the Incident Report now?',body:'An emergency entry needs an Incident Report as well, completed this shift.',ok:'Open Incident Report',cancel:'Later'}))openForm('incidents');
  if(m==='safetyaudit'&&isNew){const b=[...Object.keys(d.bldg||{}),...Object.keys(d.utility||{})].filter(i=>((d.bldg||{})[i]||(d.utility||{})[i]).v==='No');
    if(b.length)offerWO({notes:b.map(i=>{const x=(d.bldg||{})[i]||(d.utility||{})[i];return i+(x.n?' – '+x.n:'')}).join('\n')},'Monthly Safety Audit')}
  if(m==='patrols'&&isNew&&((d.observed||[]).includes('Maintenance needed')||(d.observed||[]).includes('Damage, leaks or pests')))offerWO(d,'Daily Safety Walkthrough');
  if(m==='wellness'&&isNew){const fl=roomFlags(d).filter(x=>['appliances','plumbing','general','sleeping'].includes(x.table)&&x.item!=='Floor & Clutter'&&x.item!=='Trash & Waste'&&x.item!=='Odour');
    if(fl.length||(d.support||[]).includes('Maintenance / repairs')||d.smokeResult==='Fail')offerWO(Object.assign({},d,{notes:[...fl.map(x=>`${x.item}: ${x.v==='U'?'Urgent':'Follow-up'}${x.n?' – '+x.n:''}`),d.smokeResult==='Fail'?'Smoke detector failed test':'',d.notes||''].filter(Boolean).join('\n')}),'Room Wellness Check')}}
async function offerFaReq(d){const low=faLow(d);if(!low.length)return;const open=new Set(siteRecs('requisitions').filter(r=>!['Received','Denied','Not approved'].includes(r.status)).map(r=>r.item));
  const add=low.filter(x=>!open.has('First aid: '+x.item));if(!add.length)return;
  if(!await ask({title:`Request ${add.length} first aid item${add.length>1?'s':''}?`,body:add.map(x=>`${x.item} (${x.v==='Missing'?'missing':'low'})`).join(', '),ok:'Create requisitions',cancel:'Not now'}))return;
  const now=new Date().toISOString();try{for(const x of add)await putRec('requisitions',{id:uid(),site:curSite(),createdAt:now,createdBy:me(),date:today(),by:me(),item:'First aid: '+x.item,qty:'',reason:`First aid kit (${d.kit}): ${x.v==='Missing'?'missing':'low'}`,priority:/Naloxone|Gloves/.test(x.item)||x.v==='Missing'?'High':'Medium',status:'Requested'});toast('Requisitions created')}catch(e){writeErr(e)}}
async function offerWO(rec,src){if(await ask({title:'Create a work order?',body:'Maintenance was flagged. SOP 3.3.10: every maintenance issue needs a work order.',ok:'Create work order',cancel:'Not now'}))
  openForm('workorders',null,{source:src,where:rec.unit?'Unit '+rec.unit:'',description:[rec.internal,rec.external,rec.notes,rec.action].filter(Boolean).join('\n')})}
async function delRec(){const m=draftMod,id=draft.id;if(!await ask({title:'Delete this entry?',body:m==='inout'?`Removes every Out/In time for unit ${esc(draft.unit||'')} on this shift, for everyone. Use this for an entry made by mistake. (To remove just one time, use the × next to it on the sheet.)`:'It will be removed for everyone. This cannot be undone.',ok:'Delete',danger:true}))return;
  try{await removeRec(m,id);closeForm();toast('Entry deleted')}catch(e){writeErr(e)}}
function copyRec(){const mod=M[draftMod];let rows='';
  for(const f of mod.fields){if(!f.k||f.t==='info'||(f.show&&!f.show(draft)))continue;let v=draft[f.k];
    if(f.t==='unit')v=draft[f.k+'Label']||unitLabel(v);else if(f.t==='multi')v=(v||[]).join(', ');
    else if(f.t==='yntable')v=f.o.map(optLabel).map(o=>`${o}: ${(v||{})[o]?.v||'—'}${(v||{})[o]?.n?' ('+v[o].n+')':''}`).join('\n');
    rows+=`<tr><td>${esc(f.l)}</td><td style="white-space:pre-wrap">${esc(v)}</td></tr>`}
  const html=`<!doctype html><meta charset="utf-8"><title>${esc(mod.title)} ${esc(draft.date||'')}</title><style>body{font:12pt Arial,sans-serif;margin:24px}table{width:100%;border-collapse:collapse}td{border:1px solid #999;padding:5px 7px;vertical-align:top}td:first-child{width:32%;font-weight:600;background:#f2f2f2}</style>
<h2>12 Neighbours · Neighbourly Homes: ${esc(mod.title)}</h2><p>${esc(site().name)} · Exported ${esc(new Date().toLocaleString())} by ${esc(me())}</p><table>${rows}</table>
<p>Submitted ${esc(new Date(draft.createdAt).toLocaleString())} by ${esc(draft.createdBy)}</p><p style="margin-top:30px">Signature: ______________________ &nbsp; Reviewed by: ______________________</p>`;
  download(`12N-${mod.sheet.replace(/\W+/g,'-')}-${draft.date||today()}.html`,html)}

