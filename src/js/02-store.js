/* =========================================================
   STORE — shared db when available, else this browser only
   ========================================================= */
const MODS=['notes','handoff','patrols','incidents','visitors','trespass','safetyaudit','firstaid','roomchecks','wellness','inout','guestunit','notices','inspections','plans','rent','pets','parking','entries','escalations','foodbank','schedpref','schedreq','tplan','session','eventprop','moveon','requests','intakes','engagement','workorders','requisitions'];
const AUDIT_KEYS=['sz','admin','laundry','baths','units','kitchen','utility','life','house','env','bldg','sec'];
const auditNo=r=>AUDIT_KEYS.map(k=>(r||{})[k]).filter(Boolean).flatMap(o=>Object.entries(o).filter(([,x])=>x&&x.v==='No').map(([k])=>k));
const faLow=r=>Object.keys(r||{}).filter(k=>/^fa\d$/.test(k)).flatMap(k=>Object.entries(r[k]||{}).filter(([,x])=>x&&(x.v==='Low'||x.v==='Missing')).map(([i,x])=>({item:i,v:x.v})));

/* ---------- Site types. Permanent housing follows the Community (Yellow) and Sunnyside SOP manuals. ---------- */
const KINDS={shelter:'Transitional / Bridge Housing (Neighbourly Homes)',housing:'Full-Time Housing (Community / Sunnyside)'};
/* Programs: Transitional and Bridge Housing use the Neighbourly Homes pages; Full-Time Housing uses the Community / Sunnyside pages. */
const PROGRAMS={transitional:{l:'Transitional Housing',kind:'shelter'},bridge:{l:'Bridge Housing',kind:'shelter'},fulltime:{l:'Full-Time Housing',kind:'housing'}};
const siteProgram=k=>{const s=(S().sites||{})[k||curSite()]||{};return PROGRAMS[s.program]&&PROGRAMS[s.program].kind===(s.kind||'shelter')?s.program:(s.kind==='housing'?'fulltime':'')};
const programLabel=k=>{const p=siteProgram(k);return p?PROGRAMS[p].l:'Transitional or Bridge Housing'};
const siteKind=k=>((S().sites||{})[k||curSite()]||{}).kind||'shelter';
const isHousing=()=>siteKind()==='housing';
const PILLARS=['Rent Payment','Home Upkeep','Guests, Occupancy & Home Stabilization','Peaceable Behaviour'];
const OTHER_RULES=['Parking','Pets','Other community rule'];
const LEVELS=['Yellow','Orange','Red','Gray'];
const LV_RANK={Green:1,White:0,Yellow:2,Orange:3,Red:4,Gray:5};
const PROB_DAYS={Red:49,Orange:42,Yellow:28},STEP_DOWN={Red:'Orange',Orange:'Yellow',Yellow:'Green'};
const LV_STYLE={White:'background:#fff;color:#333;border:1px solid #aaa',Green:'background:#2e7d32;color:#fff',Yellow:'background:#f6c90e;color:#222',Orange:'background:#ef7d00;color:#1a1a1a',Red:'background:#c62828;color:#fff',Gray:'background:#666;color:#fff'};
const lvPill=(s,extra)=>s?`<span class="pill" style="${LV_STYLE[s]||''}">${esc(s)}${extra||''}</span>`:'';
const daysBetween=(a,b)=>Math.round((new Date(b+'T12:00')-new Date(a+'T12:00'))/864e5);
const addMonthsISO=(ds,n)=>{const d=new Date(ds+'T12:00');d.setMonth(d.getMonth()+n);return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`};
const forResident=(r,p)=>r.unitPid?r.unitPid===p.id:String(r.unit)===String(p.unit);
/* One notice's effect on a pillar today: stays at its level until resolved, then steps back toward Green after each probation period. */
function noticeEffect(n,pillar,asOf){
  if(n.status==='Reversed on appeal'||!LEVELS.includes(n.level))return {s:'Green'};
  if(n.status!=='Resolved')return {s:n.level,why:n.deadline?`deadline ${fmtDate(n.deadline)}`:''};
  if(n.level==='Gray'||pillar==='Home Upkeep')return {s:'Green'};
  let lv=n.level,from=n.resolvedDate||n.date;const straight=site().probation==='straight';
  while(lv!=='Green'){const d=PROB_DAYS[lv];const until=addDays(from,d);if(asOf<until)return {s:lv,next:until,to:straight?'Green':STEP_DOWN[lv]};
    if(straight)return {s:'Green'};lv=STEP_DOWN[lv];from=until}
  return {s:'Green'}}
function pillarStatus(p,pillar,asOf){asOf=asOf||today();let best={s:'Green'};
  for(const n of siteRecs('notices').filter(r=>r.pillar===pillar&&forResident(r,p))){const e=noticeEffect(n,pillar,asOf);if(LV_RANK[e.s]>LV_RANK[best.s]||(LV_RANK[e.s]===LV_RANK[best.s]&&e.next&&best.next&&e.next>best.next))best=e}
  return best}
function residentStatus(p){const per=PILLARS.map(x=>pillarStatus(p,x));let o=per.reduce((a,b)=>LV_RANK[b.s]>LV_RANK[a]?b.s:a,'Green');
  if(o==='Green'&&p.moveIn&&daysBetween(p.moveIn,today())<=92)o='White';return {per,overall:o}}
function nextInspection(p){const list=siteRecs('inspections').filter(r=>forResident(r,p)).sort((a,b)=>(b.date||'').localeCompare(a.date||''));
  if(!list.length)return {due:p.moveIn?addMonthsISO(p.moveIn,6):'',first:true};
  const last=list[0];if(!/^Green/.test(last.result||''))return {due:last.followUp||last.date,followUp:true};
  let g=0;for(const r of list){if(/^Green/.test(r.result||''))g++;else break}
  return {due:addMonthsISO(last.date,g>=2?12:6)}}
const housingResidents=()=>pplOf(curSite()).filter(p=>p.status==='Active');
const parkingNext=r=>r.status!=='Open'?'':!r.first?'Give the first notice':!r.second?(addDays(r.first,7)<=today()?'7 days passed: give the second notice':`Second notice from ${fmtDate(addDays(r.first,7))}`):!r.review?(addDays(r.second,3)<=today()?'72 hours passed: management review':`Review from ${fmtDate(addDays(r.second,3))}`):r.review==='Removal approved'&&!r.removed?'Arrange licensed towing':'';

/* ---------- NH Behaviour Escalation Framework: the Resident Escalation forms ---------- */
const ESC_FORMS=['Room Status Update','Written Warning','Community Accountability Review (CAR)','Urgent Warning (Final Written Notice)','10-Day Final Improvement Notice','Eviction Request','Debrief & lessons learned'];
const ESC_MIN={'Room Status Update':'Supervisor','Community Accountability Review (CAR)':'Supervisor','10-Day Final Improvement Notice':'Supervisor','Debrief & lessons learned':'Supervisor','Urgent Warning (Final Written Notice)':'Manager','Eviction Request':'Manager'};
const ESC_WHO={'Room Status Update':'Safety & Operations Lead or a supervisor','Written Warning':'any staff member','Community Accountability Review (CAR)':'the Safety & Operations Lead with the Site Manager','Urgent Warning (Final Written Notice)':'a Site Manager','10-Day Final Improvement Notice':'a supervisor or manager','Eviction Request':'a Site Manager, for the NH Participant Program Review','Debrief & lessons learned':'the NH Operations Review'};
const isStep=(...s)=>r=>s.includes(r.step);
const isRoomForm=isStep('Room Status Update','10-Day Final Improvement Notice'),isWW=isStep('Written Warning'),isUW=isStep('Urgent Warning (Final Written Notice)'),isCAR=isStep('Community Accountability Review (CAR)'),isEV=isStep('Eviction Request'),isDebrief=isStep('Debrief & lessons learned');
const escOpenDate=r=>r.status==='Closed'?'':r.step==='10-Day Final Improvement Notice'?r.deadline:r.step==='Room Status Update'?r.nextCheck:isCAR(r)?r.carFollow:'';
const escDetail=r=>isWW(r)?r.level:isUW(r)?r.urgentType:isCAR(r)?`${r.carForm||''}${r.outcome?' · '+r.outcome:''}`:isRoomForm(r)?r.tier:isEV(r)?`${(r.evType||'').split(' (')[0]} · ${r.decision||'Pending'}`:'';
/* Foodbank: order dates are set per site; orders go in online 8–11 AM, pickup the Friday of that week. */
const fbDates=()=>String(site().foodbankDates||'').split(/[,\s]+/).filter(x=>/^\d{4}-\d{2}-\d{2}$/.test(x)).sort();
const fbCycle=()=>{const t0=today(),ds=fbDates();return ds.find(d=>d>=addDays(t0,-4))||''};
const fbPickup=d=>{const n=(5-dow(d)+7)%7;return addDays(d,n)};
const fbOf=(p,d)=>siteRecs('foodbank').filter(r=>forResident(r,p)&&(r.date||'').slice(0,7)===d.slice(0,7)).sort((a,b)=>(b.date||'').localeCompare(a.date||''))[0];
/* Unit Room Check frequency differs by site (e.g. daily at one site, every second Thursday at another). */
const UNIT_FREQ=['Daily','Weekdays (Mon–Fri)','Weekly (Thursdays)','Every second Thursday'];
const unitFreq=()=>site().unitCheckFreq||'Every second Thursday';
function unitCheckDue(ds){const f=unitFreq(),d=dow(ds);
  if(f==='Daily')return true;if(f==='Weekdays (Mon–Fri)')return d>=1&&d<=5;if(f==='Weekly (Thursdays)')return d===4;
  if(d!==4)return false;const a=site().unitCheckStart;if(!a)return true;return Math.abs(Math.round(daysBetween(a,ds)/7))%2===0}
const unitFreqText=()=>{const f=unitFreq();return f==='Every second Thursday'?'every second Thursday':f==='Weekly (Thursdays)'?'every Thursday':f==='Daily'?'daily':'every weekday'};
/* Staff Communication & Escalation Protocol (companion to the On-Call Policy) */
const contactGuideHTML=()=>{const ch=site().nonUrgent;return `<table>
  <tr><td><b>Emergency</b></td><td>Immediate safety risk to a participant, staff member or the public; fire, break-in, medical emergency, police or EMS.</td><td><b>Call the Site Manager</b> (or on-call staff) immediately, after 911 if needed.</td></tr>
  <tr><td><b>Urgent, non-emergency</b></td><td>A time-sensitive decision only the Site Manager can make: a same-day scheduling gap, a serious but not life-threatening incident.</td><td>Call or text during working hours. After hours only within a scheduled on-call window; otherwise the next business day.</td></tr>
  <tr><td><b>Routine / administrative</b></td><td>Schedule questions, policy or procedure lookups, how-do-I questions already answered in the SOPs.</td><td>Check the SOP Quick Reference or ask a peer first, then use ${ch?`<b>${esc(ch)}</b>`:'the site\'s non-urgent channel'}. Replies within 1–2 business days.</td></tr>
  <tr><td><b>Peer conflict / a coworker</b></td><td>Frustration with a coworker's conduct, comments or communication style.</td><td>Raise it with the coworker first, where safe. If it continues, bring it to your next 1:1 or team check-in, not a same-day call or text.</td></tr></table>`};
/* Schedule preferences: each staff member keeps one Schedule Preferences entry (they or a manager edit it), with a
   Week 1 / Week 2 pattern that follows the two-week pay period. Older preferences on the staff record still count
   until an entry exists. Schedule Requests are for days off. */
const WEEKDAYS=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];const SHIFT_NAMES=['Day','Evening','Night'];
const wdOf=ds=>WEEKDAYS[dow(ds)];
const staffRec=(name,k)=>staffOf(k||curSite()).find(s=>s.name===name&&s.status!=='Archived');
const prefRec=(name,k)=>recs('schedpref').filter(r=>r.site===(k||curSite())&&r.staff===name).sort((a,b)=>String(b.updatedAt||b.createdAt||'').localeCompare(String(a.updatedAt||a.createdAt||'')))[0];
const prefTwoWeeks=r=>!!r&&r.same==='Different each week';
const noOvernight=r=>!!r&&(r.noOvernight||[]).length>0;
const payWeekNo=(ds,k)=>(new Date(ds+'T12:00')-new Date(payStart(ds,k)+'T12:00'))/864e5>=7?2:1;
/* Each day of a week is one choice. Morning = Day shift (08–16), Evening (16–00), Overnight = Night shift (00–08). */
const DAY_PREFS=['Morning','Evening','Overnight','Any shift','Off',"Can't work"];  /* Off = would like the day off; Can't work = unavailable */
const DAY_PREF_SHIFT={Morning:'Day',Evening:'Evening',Overnight:'Night'};
const SHIFT_PREF_NAME={Day:'Morning',Evening:'Evening',Night:'Overnight'};
const FULL_DAY={Sun:'Sunday',Mon:'Monday',Tue:'Tuesday',Wed:'Wednesday',Thu:'Thursday',Fri:'Friday',Sat:'Saturday'};
const hasDayPrefs=(r,n)=>WEEKDAYS.some(d=>r[`w${n}_${d}`]);
function prefWeek(r,n){
  if(!hasDayPrefs(r,n)&&(r[`w${n}Shifts`]||r[`w${n}Days`]||r[`w${n}Unavail`]))return {shifts:r[`w${n}Shifts`]||[],days:r[`w${n}Days`]||[],unavailable:r[`w${n}Unavail`]||[]};
  const byDay={};WEEKDAYS.forEach(d=>{if(r[`w${n}_${d}`])byDay[d]=r[`w${n}_${d}`]});
  return {byDay,unavailable:WEEKDAYS.filter(d=>byDay[d]==="Can't work"),days:WEEKDAYS.filter(d=>byDay[d]&&!["Can't work",'Off'].includes(byDay[d])),off:WEEKDAYS.filter(d=>byDay[d]==='Off'),shifts:[]}}
/* The shift someone prefers on a given weekday, as a schedule shift name ('' = no preference). */
const prefShiftOn=(p,wd)=>DAY_PREF_SHIFT[(p.byDay||{})[wd]]||'';
/* Preferences for a person; with a date, the pattern for that date's pay-period week. */
function prefOf(name,k,ds){const r=prefRec(name,k);if(!r)return ((staffRec(name,k)||{}).pref)||{};
  const n=prefTwoWeeks(r)&&ds?payWeekNo(ds,k):1;return Object.assign(prefWeek(r,n),{maxPerWeek:r.maxPerWeek,notes:r.notes,noNight:noOvernight(r)})}
function prefSummary(name,k){const r=prefRec(name,k);if(!r)return prefText(((staffRec(name,k)||{}).pref)||{});return prefRecText(r)}
function prefRecText(r){const tail=[noOvernight(r)?'No Overnight shifts':'',r.maxPerWeek?`Up to ${r.maxPerWeek} shifts/week`:'',r.notes||''].filter(Boolean).join(' · ');
  const body=prefTwoWeeks(r)?`Week 1: ${prefText(prefWeek(r,1))||'no preference'} | Week 2: ${prefText(prefWeek(r,2))||'no preference'}`:prefText(prefWeek(r,1));
  return [body,tail].filter(Boolean).join(' · ')}
function openPref(name){if(!name)return toast('Choose who is logging at the top first.','err');const r=prefRec(name);if(r){if(hasDayPrefs(r,1)||!(r.w1Shifts||r.w1Days||r.w1Unavail))return openForm('schedpref',r.id);
    const o=prefToDays(r);['id','site','createdAt','createdBy','createdUid','updatedAt','updatedBy','updatedUid','shiftStaff','w1Shifts','w1Days','w1Unavail','w2Shifts','w2Days','w2Unavail'].forEach(x=>delete o[x]);return openForm('schedpref',null,o)}
  const old=((staffRec(name)||{}).pref)||{};const pre={staff:name,maxPerWeek:old.maxPerWeek||'',notes:old.notes||''};const one=(old.shifts||[]).length===1?SHIFT_PREF_NAME[old.shifts[0]]:'';
  WEEKDAYS.forEach(d=>{const v=(old.unavailable||[]).includes(d)?"Can't work":one&&(!(old.days||[]).length||old.days.includes(d))?one:'';if(v)pre['w1_'+d]=v});openForm('schedpref',null,pre)}
/* Migrate an entry saved with the earlier lists (preferred shifts / days / can't work) into day-by-day choices. */
function prefToDays(r){const o=clone(r);[1,2].forEach(n=>{if(hasDayPrefs(o,n))return;const s=o[`w${n}Shifts`]||[],dd=o[`w${n}Days`]||[],un=o[`w${n}Unavail`]||[];const one=s.length===1?SHIFT_PREF_NAME[s[0]]:'';
  WEEKDAYS.forEach(d=>{const v=un.includes(d)?"Can't work":one&&(!dd.length||dd.includes(d))?one:dd.includes(d)?'Any shift':'';if(v)o[`w${n}_${d}`]=v})});return o}
const prefText=p=>{p=p||{};const a=[];if(p.byDay){const g={};WEEKDAYS.forEach(d=>{const v=p.byDay[d];if(v)(g[v]=g[v]||[]).push(d)});
    return [...DAY_PREFS.filter(v=>g[v]).map(v=>`${v}: ${g[v].join(', ')}`),p.maxPerWeek?`Up to ${p.maxPerWeek} shifts/week`:'',p.notes||''].filter(Boolean).join(' · ')}
  if((p.shifts||[]).length)a.push('Prefers '+p.shifts.join(' / '));if((p.days||[]).length)a.push('Best days: '+p.days.join(', '));if((p.unavailable||[]).length)a.push("Can't work: "+p.unavailable.join(', '));if(p.maxPerWeek)a.push(`Up to ${p.maxPerWeek} shifts/week`);if(p.notes)a.push(p.notes);return a.join(' · ')};
const isOffReq=r=>r.type==='Day(s) off';
const daysOffApproved=k=>recs('schedreq').filter(r=>r.site===(k||curSite())&&isOffReq(r)&&r.status==='Approved');
function offOn(name,ds,i,k){return daysOffApproved(k).find(r=>r.staff===name&&r.from<=ds&&(r.to||r.from)>=ds&&(!(r.offShifts||[]).length||r.offShifts.includes(SHIFT_NAMES[i])))}
const schedReqText=r=>isOffReq(r)?`${fmtDate(r.from)}${r.to&&r.to!==r.from?' to '+fmtDate(r.to):''}${(r.offShifts||[]).length?' · '+r.offShifts.join(', ')+' only':' · all shifts'}`:prefText({shifts:r.prefShifts,days:r.prefDays,unavailable:r.unavailable,maxPerWeek:r.maxPerWeek})+(r.effective?` (from ${fmtDate(r.effective)})`:'');
const toMin=s=>{const m=/^(\d\d):(\d\d)/.exec(s||'');return m?+m[1]*60+ +m[2]:null};
let DBX=null,USER=null,DL=null,SHARED=false,CAN_WRITE=true,CAN_ADMIN=true,CAN_SCHEDULE=true,MY_UID=null;
/* Layers, lowest to highest. CAN_ADMIN = Manager and up (kept name), CAN_ORG = Administrator. */
const RANK={Viewer:0,Facilitator:1,Supervisor:2,Manager:3,Administrator:4};
const ROLE_ALIAS={Admin:'Administrator',Staff:'Facilitator'};
let ROLE='Administrator',CAN_ORG=true,CAN_REVIEW=true,CAN_PUBLISH=true;
function applyRole(r){ROLE=ROLE_ALIAS[r]||r||'Viewer';const n=RANK[ROLE]??0;
  CAN_WRITE=n>=1;CAN_REVIEW=n>=2;CAN_SCHEDULE=n>=2;CAN_ADMIN=n>=3;CAN_PUBLISH=n>=3;CAN_ORG=n>=4}
let MODE='local',GAS_OFFLINE=false,SHEET_URL='',SITE_SHEETS={},SITE_FOLDERS={},WEBAPP_URL='',ARCHIVE_URL='',GAS=null,ALLOWED_RAW=null,LAUNCH_SITE='',PENDING=0,SIGNIN_NEEDED=false,API=null,INSTALL_PROMPT=null;
const SERVER=()=>MODE==='gas'||MODE==='api';
let CFG=null,CFG_READY=false;const CACHE={};MODS.forEach(m=>CACHE[m]=[]);
const STAFF={},PPL={},SCHED={};const SUBREADY=new Set();
const INV={};let CHECKS={},AUDIT=null;let invReady={};
const confirmed=new Set();let syncTimedOut=false;
const LOCAL_KEY='12n-nh-shared-fallback-v1',PREF_KEY='12n-nh-pref-v1';
let PREF={meBy:{},site:''};try{PREF=Object.assign(PREF,JSON.parse(localStorage.getItem(PREF_KEY)||'{}'))}catch(e){}
function savePref(){try{localStorage.setItem(PREF_KEY,JSON.stringify(PREF))}catch(e){}}
let LOCAL=null;
function loadLocal(){try{LOCAL=JSON.parse(localStorage.getItem(LOCAL_KEY)||'null')}catch(e){}
  if(!LOCAL)LOCAL={cfg:DEFAULT_CFG(),rec:{},inv:{},checks:{},audits:{}};
  for(const x of ['staff','participants','schedule','arch'])LOCAL[x]=LOCAL[x]||{};
  CFG=normalizeCfg(LOCAL.cfg);CFG_READY=true;MODS.forEach(m=>CACHE[m]=LOCAL.rec[m]||(LOCAL.rec[m]=[]));
  localSites()}
function localSites(){for(const k in CFG.sites){INV[k]=LOCAL.inv[k]||(LOCAL.inv[k]=[]);invReady[k]=true;
  STAFF[k]=LOCAL.staff[k]||(LOCAL.staff[k]=[]);PPL[k]=LOCAL.participants[k]||(LOCAL.participants[k]=[]);SCHED[k]=LOCAL.schedule[k]||(LOCAL.schedule[k]=[]);
  SUBREADY.add('staff-'+k);SUBREADY.add('ppl-'+k);setTimeout(()=>migrateLegacy(k),0)}}
function persistLocal(){try{localStorage.setItem(LOCAL_KEY,JSON.stringify(LOCAL))}catch(e){toast('This browser is not keeping data. Export a backup.','err')}}
const S=()=>CFG||DEFAULT_CFG();
/* Sites this account may use (Access tab "Sites" column in the standalone app); null list = all. */
function allowedSites(){const keys=Object.keys(S().sites);if(!ALLOWED_RAW)return keys;
  const want=ALLOWED_RAW.map(x=>String(x).trim().toLowerCase());return keys.filter(k=>want.includes(k.toLowerCase())||want.includes(String(S().sites[k].name).trim().toLowerCase()))}
/* Sites shown in the site picker: open sites first; a closed site only if nothing else is open. */
function visibleSites(){const a=allowedSites();const open=a.filter(k=>S().sites[k].status!=='Archived');return open.length?open:a}
function curSite(){const v=visibleSites();if(!v.includes(PREF.site)&&!(allowedSites().includes(PREF.site)&&SHOW_CLOSED))PREF.site=v[0]||'';return PREF.site}
let SHOW_CLOSED=false;
const site=()=>S().sites[curSite()]||{name:'—',units:[],contacts:[],nonEmergency:'',sitePhone:'',status:'Active'};
function staffOf(k){const s=S().sites[k]||{};if((STAFF[k]||[]).length||!Array.isArray(s.staff))return STAFF[k]||[];
  return s.staff.map((x,i)=>({id:'legacy-'+i,name:x.name,role:x.role||'',phone:x.phone||'',email:x.email||'',status:x.active===false?'Inactive':'Active',legacy:true}))}
const pplOf=k=>PPL[k]||[];
const isCleaner=s=>/clean/i.test(s.role||'');
const staffNames=()=>staffOf(curSite()).filter(s=>s.status==='Active'&&s.name&&!isCleaner(s)).map(s=>s.name); /* cleaners don't staff shifts or sign logs */
/* Visiting staff (casuals, people pulled from another site): listed for one shift only, stored with that shift's checks. */
const visitors=()=>{const v=CHECKS['visit_'+shiftIdx()];return Array.isArray(v)?v.filter(x=>x&&x.name):[]};
const visitorOf=n=>visitors().find(x=>x.name===n);
const shiftNames=()=>{const st=staffNames();return [...st,...visitors().map(x=>x.name).filter(n=>!st.includes(n))]};
const personById=(id,k=curSite())=>pplOf(k).find(p=>p.id===id);
const me=()=>(PREF.meBy||{})[curSite()]||'';
/* Two staff work each shift. The pair is shared (stored with today's shift checks) so every device sees who is on. */
const shiftIdx=()=>SHIFTS.indexOf(shiftFor());
const pair2=()=>{const p=CHECKS['staff_'+shiftIdx()];return Array.isArray(p)?[p[0]||'',p[1]||'']:['','']};
const pair=()=>pair2().filter(Boolean);
async function cfgSave(mut,msg){const before=clone(CFG);mut();try{await putCfg();if(msg)toast(msg)}catch(e){CFG=before;writeErr(e);render()}}
const recs=m=>CACHE[m];
const siteRecs=m=>CACHE[m].filter(r=>r.site===curSite());
const units=()=>site().units;
const unitOf=no=>units().find(x=>String(x.no)===String(no));
const unitPid=no=>(unitOf(no)||{}).participantId||'';
function unitName(u){if(!u)return'';const p=u.participantId&&personById(u.participantId);return p?p.name:(u.name||'')}
function unitLabel(no){if(no===''||no==null)return'';if(isNaN(+no))return String(no);const n=unitName(unitOf(no));return `Unit ${no}${n?' · '+n:''}`}

function writeErr(e){
  if(e&&e.code==='invalid_argument')return toast('Not saved: your access to this page is view-only. Ask the owner to share it with you as a Contributor.','err');
  if(e&&e.code==='quota_exceeded')return toast('Not saved: the shared database is full. Export to Excel, then ask the owner to archive old records.','err');
  toast('Not saved: '+(e&&e.message||'connection problem')+'. Try again.','err')}
async function putRec(m,r){
  r=clone(r);
  if(SHARED){await DBX.collection('log-'+m).doc(r.id).set(r);
    const i=CACHE[m].findIndex(x=>x.id===r.id);if(i<0)CACHE[m].unshift(r);else CACHE[m][i]=r}
  else{const a=LOCAL.rec[m];const i=a.findIndex(x=>x.id===r.id);if(i<0)a.unshift(r);else a[i]=r;persistLocal()}
  scheduleRender()}
async function removeRec(m,id){
  if(SHARED)await DBX.collection('log-'+m).doc(id).delete();
  const a=SHARED?CACHE[m]:LOCAL.rec[m];const i=a.findIndex(x=>x.id===id);if(i>=0)a.splice(i,1);
  if(!SHARED)persistLocal();scheduleRender()}
async function putCfg(){if(SHARED){await DBX.doc('config/main').set(clone(CFG));subscribeSiteRecords()}else{persistLocal();localSites()}scheduleRender()}
async function putInv(k,item){item=clone(item);
  if(SHARED)await DBX.collection('inv-'+k).doc(item.id).set(item);
  const a=INV[k]||(INV[k]=[]);const i=a.findIndex(x=>x.id===item.id);if(i<0)a.push(item);else a[i]=item;
  if(!SHARED)persistLocal();scheduleRender()}
async function delInvItem(k,id){if(SHARED)await DBX.collection('inv-'+k).doc(id).delete();
  const a=INV[k];a.splice(a.findIndex(x=>x.id===id),1);if(!SHARED)persistLocal();scheduleRender()}
const checksDocId=()=>`${curSite()}_${today()}`;
async function putChecks(){if(SHARED)await DBX.doc('checks/'+checksDocId()).set(clone(CHECKS));else{LOCAL.checks[checksDocId()]=CHECKS;persistLocal()}scheduleRender()}
async function putAudit(a){AUDIT=a;if(SHARED)await DBX.doc('checks/audit_'+curSite()).set(a);else{LOCAL.audits[curSite()]=a;persistLocal()}scheduleRender()}
/* Staff and participant records (kind = 'staff' | 'participants'). */
async function putSub(k,kind,obj){obj=clone(obj);
  if(SHARED)await DBX.collection(`sites/${k}/${kind}`).doc(obj.id).set(obj);
  const store=kind==='staff'?STAFF:kind==='schedule'?SCHED:PPL;const a=store[k]||(store[k]=[]);const i=a.findIndex(x=>x.id===obj.id);if(i<0)a.push(obj);else a[i]=obj;
  if(!SHARED)persistLocal();scheduleRender()}
/* Move legacy staff lists and participant names out of the config into their own records (managers only, once). */
const migrating=new Set();
async function migrateLegacy(k){
  if(!CAN_ADMIN||!CAN_WRITE||migrating.has(k)||!CFG||!CFG.sites[k])return;
  if(!SUBREADY.has('staff-'+k)||!SUBREADY.has('ppl-'+k))return;
  const s=CFG.sites[k];const hasStaff=Array.isArray(s.staff);const legacyUnits=s.units.some(u=>u.name&&!u.participantId);
  if(!hasStaff&&!legacyUnits&&!s.units.some(u=>'name' in u||'moveIn' in u||'appliances' in u))return;
  migrating.add(k);
  try{
    if(hasStaff&&!(STAFF[k]||[]).length)for(const x of s.staff)if(x.name)await putSub(k,'staff',{id:uid(),name:x.name,role:x.role||'',phone:x.phone||'',email:x.email||'',status:x.active===false?'Inactive':'Active',start:'',end:''});
    const us=clone(s.units);
    for(const u of us)if(u.name&&!u.participantId){const p={id:uid(),name:u.name,unit:u.no,status:'Active',moveIn:u.moveIn||'',moveOut:'',exitReason:'',appliances:u.appliances||'',notes:'',
      history:[{date:u.moveIn||today(),event:'Moved in (carried over from the earlier roster)',unit:u.no,by:me()||'Setup'}]};
      await putSub(k,'participants',p);u.participantId=p.id;if(u.status==='Vacant')u.status='Occupied'}
    const before=clone(CFG);CFG.sites[k].units=us.map(({name,appliances,moveIn,...rest})=>rest);delete CFG.sites[k].staff;
    try{await putCfg()}catch(e){CFG=before;throw e}
  }catch(e){migrating.delete(k);writeErr(e)}}

/* ---------- Archive: closed log entries older than a cutoff move out of the live log, kept and searchable ---------- */
const recDate=r=>r.date||String(r.createdAt||'').slice(0,10);
const IS_CLOSED={schedpref:()=>false,tplan:r=>(r.status||'Active')!=='Active',session:r=>r.status!=='Planned',eventprop:r=>r.decision==='Declined'||!!r.held,moveon:r=>(r.status||'In progress')!=='In progress',notes:r=>r.followUp!=='Yes'||r.followUpStatus==='Resolved',handoff:r=>r.status==='Acknowledged',patrols:()=>true,
  incidents:r=>r.review==='Closed',visitors:r=>!!r.timeOut,roomchecks:()=>true,wellness:r=>!roomFollow(r)||r.checkInDone==='Yes',inout:()=>true,
  requests:r=>r.approval!=='Pending',intakes:r=>['Admitted','Closed'].includes(r.status),engagement:()=>true,workorders:r=>r.stage==='Completed',
  requisitions:r=>['Received','Denied','Not approved'].includes(r.status),
  guestunit:r=>r.status!=='Booked'&&r.status!=='In use'||r.date<today(),safetyaudit:r=>r.status==='Completed'||!auditNo(r).length,firstaid:()=>true,
  notices:r=>r.status!=='Active',inspections:()=>true,plans:r=>r.outcome&&r.outcome!=='Open',rent:()=>true,pets:r=>r.status!=='Requested',
  parking:r=>r.status!=='Open',escalations:r=>r.status==='Closed',schedreq:r=>!!r.status&&r.status!=='Pending'&&(!isOffReq(r)||(r.to||r.from||'')<today()),foodbank:r=>r.status==='Picked up'||(r.date||'')<addDays(today(),-40),entries:r=>r.told!=='Not yet'&&r.ir!=='Not yet',trespass:r=>r.status!=='Active'};
function archiveCandidates(months){const cutoff=addDays(today(),-Math.round(months*30.44));const ok=new Set(allowedSites());
  return Object.fromEntries(MODS.map(m=>[m,recs(m).filter(r=>ok.has(r.site)&&recDate(r)&&recDate(r)<cutoff&&IS_CLOSED[m](r))]))}
async function archiveEntries(m,list,progress){
  if(!list.length)return 0;let n=0;
  if(SERVER()){for(let i=0;i<list.length;i+=200){const ids=list.slice(i,i+200).map(r=>r.id);await GAS.run('archiveMove',m,ids);n+=ids.length;progress&&progress(n)}}
  else if(SHARED){for(const r of list){await DBX.collection('arch-'+m).doc(r.id).set(clone(r));await DBX.collection('log-'+m).doc(r.id).delete();n++;if(n%20===0)progress&&progress(n)}}
  else{const a=LOCAL.arch[m]||(LOCAL.arch[m]=[]);for(const r of list){a.push(clone(r));const i=LOCAL.rec[m].findIndex(x=>x.id===r.id);if(i>=0)LOCAL.rec[m].splice(i,1);n++}persistLocal()}
  const gone=new Set(list.map(r=>r.id));CACHE[m]=(SHARED?CACHE[m]:LOCAL.rec[m]).filter(r=>!gone.has(r.id));if(!SHARED)CACHE[m]=LOCAL.rec[m];scheduleRender();return n}
async function loadArchive(m,k,from,to){let list=[];
  if(SERVER())list=await GAS.run('archiveQuery',m,k,from||'',to||'');
  else if(SHARED){const s=await DBX.collection('arch-'+m).where('site','==',k).limit(1000).get();list=s.docs.map(d=>d.data())}
  else list=(LOCAL.arch[m]||[]).filter(r=>r.site===k);
  return sorted(list.filter(r=>(!from||recDate(r)>=from)&&(!to||recDate(r)<=to)))}
async function restoreArchived(m,r){
  if(SERVER())await GAS.run('archiveRestore',m,[r.id],r.site,recDate(r).slice(0,4));
  else if(SHARED){await DBX.collection('log-'+m).doc(r.id).set(clone(r));await DBX.collection('arch-'+m).doc(r.id).delete()}
  else{LOCAL.arch[m]=(LOCAL.arch[m]||[]).filter(x=>x.id!==r.id);LOCAL.rec[m].unshift(clone(r));persistLocal()}
  if(SHARED&&!CACHE[m].some(x=>x.id===r.id))CACHE[m].unshift(clone(r));scheduleRender()}

/* ---------- live subscriptions ---------- */
const subs={};
function sub(key,ref,next){if(subs[key])subs[key]();
  subs[key]=ref.onSnapshot(s=>{if(!s.metadata.fromCache){confirmed.add(key);updateSync()}next(s)},e=>{confirmed.add(key);if(e.code==='revoked'){SHARED_REVOKED=true}updateSync();scheduleRender()})}
let SHARED_REVOKED=false;
function subscribeAll(){
  sub('cfg',DBX.doc('config/main'),s=>{CFG=s.exists?normalizeCfg(clone(s.data())):null;CFG_READY=true;applyLaunchSite();subscribeSiteRecords();subscribeSite();scheduleRender()});
  for(const m of MODS)sub('log-'+m,DBX.collection('log-'+m).orderBy('createdAt','desc').limit(1000),s=>{CACHE[m]=s.docs.map(d=>d.data());scheduleRender()});
  setTimeout(()=>{syncTimedOut=true;updateSync()},10000)}
/* Staff and participant records for every site this account can use (rosters are small). */
const recSubs=new Set();
function subscribeSiteRecords(){if(!CFG||!SHARED)return;
  for(const k of allowedSites()){if(recSubs.has(k))continue;recSubs.add(k);
    sub('staff-'+k,DBX.collection(`sites/${k}/staff`),s=>{STAFF[k]=s.docs.map(d=>clone(d.data()));SUBREADY.add('staff-'+k);migrateLegacy(k);scheduleRender()});
    sub('ppl-'+k,DBX.collection(`sites/${k}/participants`),s=>{PPL[k]=s.docs.map(d=>clone(d.data()));SUBREADY.add('ppl-'+k);migrateLegacy(k);scheduleRender()});
    sub('sched-'+k,DBX.collection(`sites/${k}/schedule`),s=>{SCHED[k]=s.docs.map(d=>clone(d.data()));scheduleRender()})}}
/* A launch link (…?site=<id or name>) opens straight to that site's page. */
function applyLaunchSite(){if(!LAUNCH_SITE||!CFG)return;const want=LAUNCH_SITE.trim().toLowerCase();
  const k=allowedSites().find(x=>x.toLowerCase()===want||String(S().sites[x].name).trim().toLowerCase()===want);
  if(k){PREF.site=k;savePref()}LAUNCH_SITE=''}
let subscribedSite=null,subscribedDay=null;
function subscribeSite(){
  const k=curSite();if(!k||!SHARED)return;
  if(subscribedSite===k&&subscribedDay===today())return;subscribedSite=k;subscribedDay=today();
  sub('inv',DBX.collection('inv-'+k),s=>{INV[k]=s.docs.map(d=>clone(d.data()));invReady[k]=true;scheduleRender()});
  sub('checks',DBX.doc('checks/'+checksDocId()),s=>{CHECKS=s.exists?clone(s.data()):{};scheduleRender()});
  sub('audit',DBX.doc('checks/audit_'+k),s=>{AUDIT=s.exists?s.data():null;scheduleRender()})}
function updateSync(){const el=$('#sync');if(!el)return;
  if(!SHARED){el.className='syncpill warn';el.lastElementChild.textContent='This device only';return}
  if(SHARED_REVOKED){el.className='syncpill warn';el.lastElementChild.textContent='Access changed';return}
  if(MODE==='api'&&SIGNIN_NEEDED){el.className='syncpill warn';el.lastElementChild.textContent=PENDING?`Sign in to sync ${PENDING}`:'Sign in again';return}
  if(SERVER()&&GAS_OFFLINE){el.className='syncpill warn';el.lastElementChild.textContent=PENDING?`Offline · ${PENDING} waiting to sync`:'Offline · working from this device';return}
  if(MODE==='api'&&PENDING){el.className='syncpill';el.lastElementChild.textContent=`Syncing ${PENDING}…`;return}
  const all=confirmed.size>=MODS.length+1;
  el.className='syncpill '+(all?'live':syncTimedOut?'warn':'');el.lastElementChild.textContent=all?'Live · shared':syncTimedOut?'Can\'t reach shared data yet':'Connecting…'}

/* ---------- render scheduling (don't steal focus while someone is typing) ---------- */
let renderPending=false,rT;
function scheduleRender(){clearTimeout(rT);rT=setTimeout(()=>{const a=document.activeElement;
  if(a&&$('#view').contains(a)&&/^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName)&&!a.classList.contains('search')){renderPending=true;return}render()},60)}
document.addEventListener('focusout',()=>{if(renderPending){renderPending=false;setTimeout(()=>{const a=document.activeElement;if(!(a&&$('#view').contains(a)&&/^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName)))render();else renderPending=true},0)}});

