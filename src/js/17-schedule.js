/* =========================================================
   SCHEDULE (two staff per shift; managers and supervisors edit, everyone views once published)
   ========================================================= */
/* Schedule weeks run Sunday to Saturday. Weeks saved before 26 Nov 2026 were Monday to Sunday; their shifts are
   still read by date, and opening such a week shows them so the first save carries them into the Sunday week. */
const weekStart=ds=>addDays(ds,-dow(ds));
const weekDays=w=>Array.from({length:7},(_,i)=>addDays(w,i));
const dayName=ds=>new Date(ds+'T12:00').toLocaleDateString(undefined,{weekday:'short'});
const schedWeek=(k,w)=>(SCHED[k]||[]).find(x=>x.id===w);
/* Scheduled pair for a date/shift (published weeks only, unless asked). */
/* What facilitators see: the approved copy. Weeks saved before approvals existed used days + published. */
const pubDays=w=>w?(w.publishedDays||(w.published&&!('publishedDays' in w)?w.days:null)):null;
function schedFor(k,ds,i,drafts){const own=schedWeek(k,weekStart(ds));
  for(const w of [own,...(SCHED[k]||[]).filter(x=>x!==own)]){if(!w)continue;const src=drafts?w.days:pubDays(w);if(src&&src[ds])return ((src[ds]||{})[i]||[]).filter(Boolean)}return []}
/* The week's own record, or one put together from Monday-start weeks saved earlier. */
function weekDoc(k,wk){const own=schedWeek(k,wk);if(own)return own;const days={},pub={};let any=false,anyPub=false;
  for(const x of SCHED[k]||[])for(const ds of weekDays(wk)){if((x.days||{})[ds]&&!days[ds]){days[ds]=clone(x.days[ds]);any=true}const pd=pubDays(x);if(pd&&pd[ds]&&!pub[ds]){pub[ds]=clone(pd[ds]);anyPub=true}}
  if(!any&&!anyPub)return undefined;return Object.assign({id:wk,week:wk,days,notes:''},anyPub?{publishedDays:pub,published:true}:{})}
const schedNow=()=>schedFor(curSite(),today(),shiftIdx());
function schedGaps(k,n){let g=0;for(let d=0;d<n;d++){const ds=addDays(today(),d);for(let i=0;i<3;i++){if(d===0&&i<shiftIdx()&&shiftIdx()!==2)continue;if(schedFor(k,ds,i,true).length<2)g++}}return g}
/* Hours rules (agency): at most 44 h a week and 88 h a two-week pay period. Full-Time is guaranteed 32 h a week;
   Part-Time isn't guaranteed more than 8 h. Every shift is 8 hours. Only Supervisors and up see employment status. */
const SHIFT_H=8,MAX_WEEK_H=44,MAX_PAY_H=88,FT_MIN_H=32,PT_MIN_H=8,EMPLOYMENT=['Full-Time','Part-Time'];
const PAY_ANCHOR_DEFAULT='2026-01-04';
const payStart=(ds,k)=>{const a=weekStart((S().sites[k||curSite()]||{}).payStart||PAY_ANCHOR_DEFAULT);const n=Math.floor((new Date(ds+'T12:00')-new Date(a+'T12:00'))/864e5);return addDays(a,Math.floor(n/14)*14)};
const employmentOf=(n,k)=>(staffRec(n,k)||{}).employment||'';
function hoursIn(k,from,days){const c={};for(let d=0;d<days;d++){const ds=addDays(from,d);for(let i=0;i<3;i++)schedFor(k,ds,i,true).forEach(n=>c[n]=(c[n]||0)+SHIFT_H)}return c}
/* One row per person scheduled this week or Active on the roster: hours this week and this pay period, with problems. */
function hoursReport(k,wk){const week=hoursIn(k,wk,7);const pays=[...new Set([payStart(wk,k),payStart(addDays(wk,6),k)])];const pay=pays.map(ps=>({ps,h:hoursIn(k,ps,14)}));
  const names=new Set([...Object.keys(week),...staffOf(k).filter(s=>s.status==='Active'&&!isCleaner(s)).map(s=>s.name)]);
  return [...names].sort().map(n=>{const emp=employmentOf(n,k),w=week[n]||0,pp=Math.max(...pay.map(x=>x.h[n]||0)),worst=pay.find(x=>(x.h[n]||0)===pp);const issues=[];
    if(w>MAX_WEEK_H)issues.push(['bad',`over ${MAX_WEEK_H} h this week`]);
    if(pp>MAX_PAY_H)issues.push(['bad',`over ${MAX_PAY_H} h in the pay period from ${fmtDate(worst.ps)}`]);
    if(emp==='Full-Time'&&w<FT_MIN_H)issues.push(['warn',`below the ${FT_MIN_H} h Full-Time guarantee`]);
    return {n,emp,w,pp,ps:worst.ps,issues}})}
let SCHED_WEEK='';
function renderSchedule(v){
  const k=curSite();if(!SCHED_WEEK)SCHED_WEEK=weekStart(today());const wk=SCHED_WEEK;const days=weekDays(wk);
  const can=CAN_SCHEDULE&&CAN_WRITE&&site().status!=='Archived';const doc=weekDoc(k,wk);
  const w=doc?clone(doc):{id:wk,week:wk,days:{},notes:''};const pub=pubDays(w);
  const view=can?(w.days||{}):(pub||{});const names=staffNames();const t0=today(),si=shiftIdx();
  const changed=!!pub&&JSON.stringify(pub)!==JSON.stringify(w.days||{});
  const ps=payStart(wk,k),pweeks=[ps,addDays(ps,7)];
  const pdoc=id=>{const d=weekDoc(k,id);return d?clone(d):{id,week:id,days:{},notes:''}};
  const pdocs=pweeks.map(id=>id===wk?w:pdoc(id));
  const periodPub=pdocs.every(d=>pubDays(d)),periodSubmitted=pdocs.some(d=>d.submitted);
  const periodChanged=pdocs.some(d=>{const p=pubDays(d);return !!p&&JSON.stringify(p)!==JSON.stringify(d.days||{})});
  const status=!doc?pill('Not started',''):w.submitted?pill('Waiting for approval','warn'):pub?(changed&&can?pill('Published · draft has changes','warn'):pill('Published','ok')):pill('Draft','');
  const dayLoad={};days.forEach(ds=>{const c={};for(let i=0;i<3;i++)((view[ds]||{})[i]||[]).filter(Boolean).forEach(n=>c[n]=(c[n]||0)+1);dayLoad[ds]=c});
  const weekH=can?hoursIn(k,wk,7):{};
  const sel=(ds,i,j)=>{const cur=(((view[ds]||{})[i])||[])[j]||'';const list=names.includes(cur)||!cur?names:[cur,...names];
    return `<select data-sd="${ds}" data-si="${i}" data-sj="${j}" aria-label="${dayName(ds)} ${ds} ${SHIFTS[i]} staff ${j+1}" style="width:100%;border:1px solid var(--line);border-radius:6px;padding:4px;background:var(--panel)"><option value="">—</option>${list.map(n=>`<option value="${esc(n)}" ${n===cur?'selected':''}>${esc(n)}${offOn(n,ds,i,k)?' (day off)':(prefOf(n,k,ds).unavailable||[]).includes(wdOf(ds))?" (can't work)":i===2&&prefOf(n,k,ds).noNight?' (no Overnights)':(prefOf(n,k,ds).off||[]).includes(wdOf(ds))?' (prefers off)':prefShiftOn(prefOf(n,k,ds),wdOf(ds))===SHIFT_NAMES[i]?' (prefers)':''}${n!==cur&&(weekH[n]||0)+SHIFT_H>MAX_WEEK_H?` (${weekH[n]} h)`:''}</option>`).join('')}</select>`};
  const flags=(ds,i,a)=>a.map(n=>{const p=prefOf(n,k,ds);const want=prefShiftOn(p,wdOf(ds));if(offOn(n,ds,i,k))return pill(`${n}: approved day off`,'bad');if((p.unavailable||[]).includes(wdOf(ds)))return pill(`${n}: can't work ${wdOf(ds)}`,'warn');if(i===2&&p.noNight)return pill(`${n}: not available for Overnights`,'warn');if((p.off||[]).includes(wdOf(ds)))return pill(`${n}: prefers ${wdOf(ds)} off`,'');if(want&&want!==SHIFT_NAMES[i])return pill(`${n}: prefers ${SHIFT_PREF_NAME[want]}`,'');if(!p.byDay&&(p.shifts||[]).length&&!p.shifts.includes(SHIFT_NAMES[i]))return pill(`${n}: prefers ${p.shifts.join('/')}`,'');return ''}).filter(Boolean).map(x=>`<div style="margin-top:4px">${x}</div>`).join('');
  const perWeek={};days.forEach(ds=>{for(let i=0;i<3;i++)((view[ds]||{})[i]||[]).filter(Boolean).forEach(n=>perWeek[n]=(perWeek[n]||0)+1)});
  const overMax=Object.entries(perWeek).filter(([n,c])=>+prefOf(n,k).maxPerWeek&&c>+prefOf(n,k).maxPerWeek);
  const pend=recs('schedreq').filter(r=>r.site===k&&(!r.status||r.status==='Pending'));
  const offWeek=daysOffApproved(k).filter(r=>r.from<=days[6]&&(r.to||r.from)>=days[0]);
  const myReqs=recs('schedreq').filter(r=>r.site===k&&r.staff===me()).sort((a,b)=>(b.date||'').localeCompare(a.date||'')).slice(0,5);
  const mine=me()?[0,1].flatMap(o=>weekDays(addDays(weekStart(t0),7*o))).filter(ds=>ds>=t0).flatMap(ds=>[0,1,2].filter(i=>schedFor(k,ds,i).includes(me())&&!(ds===t0&&i<si&&si!==2)).map(i=>`${dayName(ds)} ${fmtDate(ds)} · ${SHIFTS[i]}`)):[];
  const intro=!can?'This is the approved schedule. Talk to your supervisor about changes.'
    :CAN_PUBLISH?'Build both weeks of the pay period, then approve and publish them together. Facilitators only see what you publish, and each scheduled staff member gets their shifts by email.'
    :'Build both weeks of the pay period as a draft, then submit them. A manager approves and publishes them before facilitators see them.';
  v.innerHTML=`<h1>Schedule<span class="sopref">${esc(site().name)}</span></h1>
  <p class="sub">Two staff on every shift. ${intro}</p>
  <div class="toolbar"><button class="btn sm" type="button" id="wkPrev" aria-label="Previous week">◀</button><b>Week of ${esc(fmtDate(wk))}</b><button class="btn sm" type="button" id="wkNext" aria-label="Next week">▶</button>
   ${wk!==weekStart(t0)?'<button class="btn sm" type="button" id="wkNow">This week</button>':''}
   <span class="meta" style="margin:0">Pay period ${esc(fmtDate(ps).replace(/, \d{4}$/,''))} – ${esc(fmtDate(addDays(ps,13)))} · week ${payWeekNo(wk,k)} of 2</span>
   ${can?status:''}${can&&w.submitted&&w.submittedBy?`<span class="meta" style="margin:0">Submitted by ${esc(w.submittedBy)}</span>`:''}${can&&pub&&w.publishedBy?`<span class="meta" style="margin:0">Published by ${esc(w.publishedBy)}</span>`:''}
   <span style="flex:1"></span>${can?`<button class="btn sm" type="button" id="wkCopy">Copy previous week</button>`:''}
   ${can&&!CAN_PUBLISH&&!w.submitted?`<button class="btn sm pri" type="button" id="wkSubmit">Submit 2 weeks for approval</button>`:''}
   ${can&&!CAN_PUBLISH&&w.submitted?`<button class="btn sm" type="button" id="wkWithdraw">Withdraw submission</button>`:''}
   ${CAN_PUBLISH&&can?`<button class="btn sm pri" type="button" id="wkPub">${periodPub&&!periodChanged&&!periodSubmitted?'Published':'Approve &amp; publish 2 weeks'}</button>${pub?'<button class="btn sm" type="button" id="wkUnpub">Unpublish</button>':''}${pub&&MODE==='api'?'<button class="btn sm" type="button" id="wkMail">Email staff again</button>':''}`:''}</div>
  ${!can&&!pub?`<div class="card empty">The schedule for this week hasn't been published yet.</div>`:`
  <div class="tblwrap"><table style="min-width:760px"><thead><tr><th>Shift</th>${days.map(ds=>`<th style="${ds===t0?'background:var(--sun);color:var(--onSun)':''}">${dayName(ds)}<div style="font-weight:400;text-transform:none">${esc(fmtDate(ds).replace(/, \d{4}$/,''))}</div></th>`).join('')}</tr></thead><tbody>
   ${SHIFTS.map((sh,i)=>`<tr><td><b>${esc(sh.split(' ')[0])}</b><div class="meta" style="margin:0">${esc(sh.replace(/^\S+ /,''))}</div></td>${days.map(ds=>{const a=((view[ds]||{})[i]||[]).filter(Boolean);
     const dbl=a.filter(n=>dayLoad[ds][n]>1);const now=ds===t0&&i===si;
     return `<td style="min-width:110px;${now?'outline:2px solid var(--brand);outline-offset:-2px':''}">${can?sel(ds,i,0)+'<div style="height:4px"></div>'+sel(ds,i,1):(a.length?esc(a.join(' & ')):'<span class="meta" style="margin:0">—</span>')}
      ${can&&a.length<2?`<div style="margin-top:4px">${pill(a.length?'1 of 2':'Needs 2','warn')}</div>`:''}${can&&dbl.length?`<div style="margin-top:4px">${pill('2 shifts this day: '+dbl.join(', '),'warn')}</div>`:''}${can?flags(ds,i,a):''}</td>`}).join('')}</tr>`).join('')}
  </tbody></table></div>`}
  ${can?(()=>{const H=hoursReport(k,wk);const bad=H.filter(r=>r.issues.length).length;return `<details class="card" style="margin-top:12px" ${bad||overMax.length?'open':''}><summary><b>Hours this week</b> ${bad?pill(`${bad} to check`,H.some(r=>r.issues.some(x=>x[0]==='bad'))?'bad':'warn'):pill('Within limits','ok')}</summary>
   <p class="meta" style="margin:6px 0 8px">Each shift counts as ${SHIFT_H} h. Agency limits: ${MAX_WEEK_H} h a week and ${MAX_PAY_H} h a pay period. Full-Time staff are guaranteed ${FT_MIN_H} h a week; Part-Time staff aren't guaranteed more than ${PT_MIN_H} h. Counts include draft changes.</p>
   <div class="tblwrap"><table><thead><tr><th>Name</th><th>Status</th><th>This week</th><th>Pay period</th><th></th></tr></thead><tbody>${H.map(r=>`<tr><td><b>${esc(r.n)}</b></td><td>${esc(r.emp||'Not set')}</td><td style="font-variant-numeric:tabular-nums">${r.w} h</td><td style="font-variant-numeric:tabular-nums">${r.pp} h <span class="meta" style="margin:0">from ${esc(fmtDate(r.ps))}</span></td><td>${r.issues.map(x=>pill(x[1],x[0])).join(' ')}${overMax.some(([n])=>n===r.n)?' '+pill(`prefers up to ${prefOf(r.n,k).maxPerWeek} shifts`,'warn'):''}</td></tr>`).join('')||'<tr><td colspan="5" class="empty">No one scheduled.</td></tr>'}</tbody></table></div>
   ${H.some(r=>!r.emp)?`<p class="meta">Set Full-Time or Part-Time on the <a href="#staff">Staff Roster</a>.</p>`:''}</details>`})():''}
  <div class="grid g2" style="margin-top:16px;align-items:start">
   ${can?`<div class="card"><b>Requests &amp; preferences</b>
     <p class="meta" style="margin:4px 0 8px">${pend.length?`<a href="#schedreq">${pend.length} request${pend.length>1?'s':''} waiting for a decision</a>${CAN_PUBLISH?'':' (a manager decides)'}`:'No requests waiting.'}</p>
     ${offWeek.length?`<div style="margin-bottom:8px"><b style="font-size:13px">Approved days off this week</b><ul style="margin:4px 0 0 18px;padding:0">${offWeek.map(r=>`<li>${esc(r.staff)}: ${esc(schedReqText(r))}</li>`).join('')}</ul></div>`:''}
     <table><tbody>${staffOf(k).filter(s=>s.status==='Active'&&!isCleaner(s)).map(s=>`<tr><td style="white-space:nowrap"><b>${esc(s.name)}</b></td><td class="meta" style="margin:0">${esc(prefSummary(s.name,k)||'No preferences recorded')}</td></tr>`).join('')}</tbody></table>
     <p class="meta">Staff set their own preferences; you can also edit them from the <a href="#staff">Staff Roster</a>. This week is Week ${payWeekNo(wk,k)} of the pay period.</p></div>`
    :`<div class="card"><b>My preferences &amp; requests</b>
     <p class="meta" style="margin:4px 0 8px">${me()?esc(prefSummary(me(),k)||'No preferences recorded yet.'):'Choose who is logging at the top first.'}</p>
     ${myReqs.length?`<ul style="margin:0 0 8px 18px;padding:0">${myReqs.map(r=>`<li>${esc(r.type)} · ${esc(schedReqText(r))} · <b>${esc(r.status||'Pending')}</b>${r.decisionNote?' · '+esc(r.decisionNote):''}</li>`).join('')}</ul>`:''}
     ${CAN_WRITE?`<div class="toolbar" style="margin:0"><button class="btn sm pri" type="button" id="myPref">${me()&&prefRec(me())?'Edit my preferences':'Set my preferences'}</button><button class="btn sm" type="button" id="schedReq">Request days off</button></div>`:''}</div>`}
   <div class="card"><b>My upcoming shifts</b>${me()?(mine.length?`<ul style="margin:8px 0 0 18px;padding:0">${mine.slice(0,10).map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:'<p class="meta">No published shifts for you in the next two weeks.</p>'):'<p class="meta">Choose who is logging at the top to see your shifts.</p>'}</div>
   <div class="card"><b>Notes for this week</b>${can?`<textarea id="wkNotes" aria-label="Notes for this week" style="width:100%;min-height:90px;margin-top:8px;border:1px solid var(--line);border-radius:8px;padding:8px;background:var(--panel)">${esc(w.notes||'')}</textarea>`:`<p style="white-space:pre-wrap">${esc(pub?(w.notes||'—'):'—')}</p>`}</div></div>`;
  const who=()=>me()||MY_UID||'';
  const save=async(mut,msg)=>{const d=clone(w);mut(d);d.updatedAt=new Date().toISOString();d.updatedBy=who();try{await putSub(k,'schedule',d);if(msg)toast(msg)}catch(e){writeErr(e);render()}};
  const savePeriod=async(mut,msg)=>{try{for(const src of pdocs){const d=clone(src);mut(d);d.updatedAt=new Date().toISOString();d.updatedBy=who();await putSub(k,'schedule',d)}if(msg)toast(msg);return true}catch(e){writeErr(e);render();return false}};
  const mailStaff=async all=>{if(MODE!=='api'){toast('Schedule emails are sent from the installed NH Site Docs app.');return}
    toast('Emailing staff…');let r;try{r=await API.run('emailSchedule',k,ps,!!all)}catch(e){toast('Published, but the emails could not be sent: '+(e.message||e),'err');return}
    const li=(l,a)=>a.length?`<li><b>${l}:</b> ${esc(a.join(', '))}</li>`:'';
    const any=r.sent.length+r.updated.length+r.cancelled.length;
    await ask({title:any?'Schedule emailed':'No emails needed',cancel:'',ok:'OK',body:`Pay period ${esc(fmtDate(ps))} to ${esc(fmtDate(addDays(ps,13)))}.<ul style="margin:8px 0 0 18px;padding:0">${li('Emailed their shifts',r.sent)}${li('Emailed updated shifts',r.updated)}${li('Told they are no longer scheduled',r.cancelled)}${li('No change, not emailed',r.unchanged)}${li('No email on the Staff Roster',r.noEmail)}</ul>${r.noEmail.length?'<p class="meta" style="margin:8px 0 0">Add their email on the Staff Roster, then choose <b>Email staff again</b>.</p>':''}`})};
  $('#wkPrev').onclick=()=>{SCHED_WEEK=addDays(wk,-7);render()};$('#wkNext').onclick=()=>{SCHED_WEEK=addDays(wk,7);render()};
  const wn=$('#wkNow');if(wn)wn.onclick=()=>{SCHED_WEEK=weekStart(t0);render()};
  v.querySelectorAll('[data-sd]').forEach(el=>el.onchange=()=>{const ds=el.dataset.sd,i=+el.dataset.si,j=+el.dataset.sj;
    const other=((((w.days||{})[ds]||{})[i])||[])[1-j];if(el.value&&el.value===other){toast('Pick two different people for this shift.','err');render();return}
    save(d=>{d.days=d.days||{};d.days[ds]=d.days[ds]||{};const a=(d.days[ds][i]||['','']).slice(0,2);while(a.length<2)a.push('');a[j]=el.value;d.days[ds][i]=a})});
  const wc=$('#wkCopy');if(wc)wc.onclick=async()=>{const prev=weekDoc(k,addDays(wk,-7));if(!prev)return toast('There is no schedule for the previous week.','err');
    if(doc&&Object.keys(doc.days||{}).length&&!await ask({title:'Replace this week\'s draft?',body:'This week already has shifts filled in. Copy the previous week over them?',ok:'Copy'}))return;
    save(d=>{d.days={};weekDays(prev.week).forEach((ds,n)=>{if((prev.days||{})[ds])d.days[addDays(wk,n)]=clone(prev.days[ds])})},'Copied the previous week into the draft')};
  const gaps=()=>pdocs.reduce((g,d)=>g+weekDays(d.week||d.id).reduce((n,ds)=>n+[0,1,2].filter(i=>(((d.days||{})[ds]||{})[i]||[]).filter(Boolean).length<2).length,0),0);
  const ws=$('#wkSubmit');if(ws)ws.onclick=async()=>{const g=gaps();if(g&&!await ask({title:'Submit with gaps?',body:`${g} shift${g>1?'s have':' has'} fewer than 2 staff.`,ok:'Submit anyway'}))return;
    savePeriod(d=>{d.submitted=true;d.submittedBy=who();d.submittedAt=new Date().toISOString()},'Both weeks sent to a manager for approval')};
  const ww=$('#wkWithdraw');if(ww)ww.onclick=()=>savePeriod(d=>{d.submitted=false},'Submission withdrawn');
  const wp=$('#wkPub');if(wp)wp.onclick=async()=>{const g=gaps();
    if(!await ask({title:'Publish both weeks?',body:`Pay period ${esc(fmtDate(ps))} to ${esc(fmtDate(addDays(ps,13)))}.${g?` <b>${g} shift${g>1?'s have':' has'} fewer than 2 staff.</b>`:''} Facilitators will see the schedule${MODE==='api'?', and each scheduled staff member is emailed their shifts (if they were emailed before, only when their shifts changed)':''}.`,ok:g?'Publish anyway':'Publish'}))return;
    if(await savePeriod(d=>{d.publishedDays=clone(d.days||{});d.published=true;d.publishedAt=new Date().toISOString();d.publishedBy=who();d.submitted=false},'Both weeks approved and published'))await mailStaff(false)};
  const wu=$('#wkUnpub');if(wu)wu.onclick=async()=>{if(!await ask({title:'Unpublish this pay period?',body:'Facilitators will no longer see either week until they are published again. The drafts are kept. No emails are sent.',ok:'Unpublish'}))return;
    savePeriod(d=>{d.publishedDays=null;d.published=false},'Schedule unpublished')};
  const wm=$('#wkMail');if(wm)wm.onclick=async()=>{if(await ask({title:'Email the schedule again?',body:`Everyone scheduled in the pay period ${esc(fmtDate(ps))} to ${esc(fmtDate(addDays(ps,13)))} is emailed their published shifts again, even if nothing changed.`,ok:'Send'}))mailStaff(true)};
  const nt=$('#wkNotes');if(nt)nt.onchange=()=>save(d=>{d.notes=nt.value});
  const sr=$('#schedReq');if(sr)sr.onclick=()=>openForm('schedreq',null,{staff:me()});
  const mp=$('#myPref');if(mp)mp.onclick=()=>openPref(me())}

