/* =========================================================
   OPTION LISTS & PILLS
   ========================================================= */
const INTERACTION=["Incident Report filed","One on One","Weekly Check-in","Wellness Check","Room Checks","Group Activity","12N Community","Celebration","Reminder","Community agreement reminder","Support Request","Observation","Escalating situation","Safety","Maintenance","Cleaners","Guest Visit","Intake Request","Inventory","Law Enforcement Visit","Missing Participant Check","Staff Change"];
/* Entry types where the shift log only references an Incident Report (12N Note Taking and Report Writing Guideline). */
const NOTE_IR_TYPES=['Incident Report filed','Escalating situation','Behaviour Escalation','Safety','Law Enforcement Visit','Missing Participant Check'];
const followDue=r=>r.followUp==='Yes'&&r.followUpStatus!=='Resolved'&&r.followUpBy&&new Date(r.followUpBy)<new Date();
const fmtWhen=v=>{if(!v)return'';const d=new Date(v);return isNaN(d)?v:d.toLocaleString([],{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})};
/* Words that usually signal a guess, label or diagnosis rather than an observation. */
const SUBJECTIVE_RE=/\b(drunk|intoxicated|wasted|stoned|high as|hostile|aggressive|violent person|lazy|uncooperative|non-?compliant|difficult|demanding|rude|crazy|nuts|insane|psycho\w*|manic|paranoid|delusional|schizo\w*|bipolar|depressed|attention[- ]seek\w*|manipulat\w*|acting out|bad attitude|frequent flyer|addicts?|junkies?|druggies?|crackheads?|alcoholics?|homeless (person|people|man|woman|guy)|the homeless|dirty|filthy|disgusting|gross|hoarder|looking (for|to start) (trouble|a fight|a conflict)|seemed|appeared to be|probably|obviously|i think|i feel|i believe)\b/gi;
/* Person-first alternatives shown by the wording check. */
const PERSON_FIRST=[[/addicts?|junkies?|druggies?|crackheads?/i,'person who uses substances'],[/alcoholics?/i,'person who uses alcohol'],[/homeless|the homeless/i,'person experiencing homelessness'],
  [/non-?compliant|uncooperative/i,'“declined …” or “chose not to …”'],[/dirty|filthy|disgusting|gross|hoarder/i,'describe the room, e.g. “floor not visible; 3 bags of garbage”'],
  [/aggressive|hostile|violent person|acting out/i,'describe the behaviour, e.g. “raised voice, pacing, clenched fists”'],[/crazy|nuts|insane|psycho|manic|paranoid|delusional|schizo|bipolar|depressed/i,'describe what was said or done; leave out diagnoses']];
const INCIDENT_TYPES=["Near Miss","Behavioural Escalation","Participant Injury","Staff Injury","Medical Emergency or Overdose","Harassment","Violence","Property Damage","Breach of Community Agreements / Code of Conduct","Police or EMS Involvement","Missing Participant","Needle Stick / Sharps Injury","Alarm Activation (Homestar Gate)","Other / General Incident"];
const LOCATIONS=["Courtyard","Admin Building","Kitchen / Common area","Shared bathrooms / showers","Laundry","Guest space / Guest unit","Gate / Perimeter","Micro-home exterior","Inside a unit","Off-site activity","Other"];
const PLACES=["Admin Building","Shared bathrooms / showers","Laundry","Courtyard / pathways","Homestar Gate","Perimeter fence","Exterior lighting","Guest unit","Other"];
const ESC_STEPS=["—","1. Incident Report","2. Room Status Update","3. Written Warning","4. Community Accountability Review (CAR)","5. Urgent Warning (Final Written Notice)","6. Eviction Request Form","7. Program Review Committee decision","8. Debrief & Lessons Learned"];
const PILL={HIGH:'bad',High:'bad',MEDIUM:'warn',Medium:'warn',LOW:'info',Low:'info',Yes:'warn',No:'',
 'All-Clear':'ok',Noteworthy:'warn','Disruptive Visitor':'bad','Visitor disruption':'bad','Security Hazard':'bad','Trespass Warning':'bad',
 Pass:'ok',Fail:'warn','Follow-up':'warn','Day Off':'purple',Exempt:'ok',Due:'pink',Clean:'ok','Needs Support':'warn','Follow-Up Required':'bad',
 Approved:'ok',Pending:'warn',Denied:'',
 'Not approved':'',Open:'warn',Resolved:'ok',Acknowledged:'ok',
 Submitted:'info','Under Review':'warn','Follow-up Required':'bad','CAR Recommended':'purple',Closed:'ok',
 'Awaiting Review':'warn',Assigned:'info','In Progress':'acc',Completed:'ok',
 '1 — Critical':'bad','2 — Urgent':'warn','3 — Routine':'info','4 — Low':'',
 Stocked:'ok','In Stock':'ok','Low Stock':'warn','Out of Stock':'bad','Not Stocked':'',Surplus:'info',
 Requested:'warn',Ordered:'info',Received:'ok','New Inquiry':'warn','Contact Logged':'info','Card Active':'acc','Referred to Case Management':'purple',Admitted:'ok',
 'In HIFIS':'ok','Not in HIFIS':'bad',Unsure:'warn','On site':'warn','Signed out':'ok',
 'Needs Follow-Up':'warn',Urgent:'bad',Booked:'info','In use':'acc','Did not attend':'','On demand':'',Operational:'ok','Needs Maintenance':'warn',Required:'bad','Needs Repair':'warn',Missing:'bad',New:'info',Low:'warn',P:'ok',FU:'warn',U:'bad',In:'ok',Out:'warn',
 Occupied:'ok',Vacant:'','Pending Move-in':'warn','Out of service':'bad',Active:'ok',Inactive:'warn',Archived:''};
/* Earlier wording, shown in today's person-centred words (stored values are left as recorded). */
const SAY={Fail:'Follow-up',Denied:'Not approved','Disruptive Visitor':'Visitor disruption','Behaviour Escalation':'Escalating situation','Policy Reminder':'Community agreement reminder','Voluntary exit':'Chose to move on','Eviction / placement ended':'Program participation ended',Incarceration:'In custody',Deceased:'Passed away'};
const say=v=>SAY[v]||v;
const pill=(v,cls)=>v?`<span class="pill p-${cls??PILL[v]??''}">${esc(say(v))}</span>`:'';

