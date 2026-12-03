/* =========================================================
   SITE INFO & CONTACTS
   ========================================================= */
function renderInfo(v){const s=site();const ro=siteEditable()?'':'disabled';
  v.innerHTML=`<h1>Site Info &amp; Contacts<span class="sopref">${esc(s.name)} · ${esc(programLabel())}</span></h1>
  <p class="sub">Details, emergency numbers and the contact directory for this site.${ro?' Only managers can change them.':''}</p>
  <div class="grid g2" style="margin-bottom:18px;max-width:820px">
   <div class="fld"><label for="si_name">Site name</label><input id="si_name" ${ro} value="${esc(s.name)}"></div>
   <div class="fld"><label for="si_addr">Address</label><input id="si_addr" ${ro} value="${esc(s.address)}"></div>
   <div class="fld"><label for="si_phone">Site phone</label><input id="si_phone" ${ro} type="tel" value="${esc(s.sitePhone)}"></div>
   <div class="fld"><label for="si_police">Police non-emergency</label><input id="si_police" ${ro} type="tel" value="${esc(s.nonEmergency)}"></div>
   <div class="fld"><label for="si_open">Opened</label><input id="si_open" ${ro} type="date" value="${esc(s.opened)}"></div>
   ${isHousing()?`<div class="fld"><label for="si_landlord">Landlord partner (leave blank if 12 Neighbours is the landlord)</label><input id="si_landlord" ${ro} value="${esc(s.landlord||'')}" placeholder="e.g. the property owner"><span class="hint">When set, Red notices and legal (RTA) notices are shown as coming from them, and the monthly rent reminder is turned off.</span></div>
   <div class="fld"><label for="si_prob">Returning to Green</label><select id="si_prob" ${ro}><option value="step" ${s.probation!=='straight'?'selected':''}>One level at a time (Community manual)</option><option value="straight" ${s.probation==='straight'?'selected':''}>Straight back to Green (Sunnyside manual)</option></select></div>`:''}
   ${!isHousing()?`<div class="fld"><label for="si_ufreq">Unit Room Checks</label><select id="si_ufreq" ${ro}>${UNIT_FREQ.map(o=>`<option ${o===unitFreq()?'selected':''}>${o}</option>`).join('')}</select><span class="hint">How often this site completes the Unit Room Check Form.</span></div>
   ${unitFreq()==='Every second Thursday'?`<div class="fld"><label for="si_ustart">A Thursday when checks happen</label><input id="si_ustart" ${ro} type="date" value="${esc(s.unitCheckStart||'')}"><span class="hint">Sets which Thursdays are check days.</span></div>`:''}`:''}
   ${!isHousing()?`<div class="fld"><label for="si_fb">Foodbank order dates</label><input id="si_fb" ${ro} value="${esc(s.foodbankDates||'')}" placeholder="2026-12-15, 2027-01-19"><span class="hint">Dates as YYYY-MM-DD, separated by commas. Orders go in online 8–11 AM; pickup is the Friday of that week.</span></div>`:''}
   ${CAN_SCHEDULE?`<div class="fld"><label for="si_pay">First day of a pay period</label><input id="si_pay" ${ro} type="date" value="${esc(s.payStart||'')}"><span class="hint">Any day in the first week of a pay period, past or future. Pay periods run two weeks, Sunday to Saturday${s.payStart?'':` (until set: from ${esc(fmtDate(PAY_ANCHOR_DEFAULT))})`}.</span></div>`:''}
   <div class="fld"><label for="si_nonurgent">Non-urgent channel for the Site Manager</label><input id="si_nonurgent" ${ro} value="${esc(s.nonUrgent||'')}" placeholder="e.g. a shared email address or a named group chat"><span class="hint">For routine questions and updates; replies within 1–2 business days. The Site Manager's personal phone is for urgent and emergency contact only.</span></div>
   <div class="fld"><label for="si_restock">Restock orders go to (email)</label><input id="si_restock" ${ro} type="email" value="${esc(s.restockEmail||'')}" placeholder="manager@12neighbours.com"></div></div>
  <h2 style="font-size:18px">When to contact the Site Manager</h2>
  <div class="card ref" style="margin-bottom:18px;max-width:980px">${contactGuideHTML()}<p class="meta" style="margin:6px 0 0">Staff Communication &amp; Escalation Protocol · companion to the On-Call Policy.</p></div>
  <h2 style="font-size:18px">Contact &amp; escalation directory</h2>
  <div class="tblwrap inv"><table><thead><tr><th>Role</th><th>Contact name</th><th>Phone / email</th><th>Escalate for</th><th></th></tr></thead><tbody>
   ${(s.contacts||[]).map((c,i)=>`<tr>${['role','name','reach','when'].map(f=>`<td><input ${ro} style="width:100%;min-width:${f==='when'?220:150}px" value="${esc(c[f])}" data-c="${i}" data-f="${f}" aria-label="${f} for contact ${i+1}"></td>`).join('')}
    <td>${ro?'':`<button class="btn sm ghost danger" type="button" data-crm="${i}" aria-label="Remove contact ${i+1}">✕</button>`}</td></tr>`).join('')||`<tr><td colspan="5" class="empty">No contacts yet.</td></tr>`}
  </tbody></table></div>
  <div class="toolbar" style="margin-top:10px">${ro?'':`<button class="btn" type="button" id="addContact">＋ Add contact</button>`}<span class="meta" style="margin:0">Check this directory at each monthly review.</span></div>`;
  const k=curSite();const fld=(id,f,msg)=>{const el=$(id);el.onchange=()=>cfgSave(()=>{CFG.sites[k][f]=el.value.trim()},msg||'Saved')};
  fld('#si_name','name','Site renamed');fld('#si_addr','address');fld('#si_phone','sitePhone');fld('#si_police','nonEmergency');fld('#si_open','opened');fld('#si_restock','restockEmail','Restock contact saved');fld('#si_nonurgent','nonUrgent','Non-urgent channel saved');if($('#si_fb'))fld('#si_fb','foodbankDates','Foodbank dates saved');if($('#si_pay'))fld('#si_pay','payStart','Pay period saved');if($('#si_ufreq')){const e=$('#si_ufreq');e.onchange=()=>cfgSave(()=>{CFG.sites[k].unitCheckFreq=e.value},'Room check frequency saved')}if($('#si_ustart'))fld('#si_ustart','unitCheckStart','Saved');if($('#si_landlord')){fld('#si_landlord','landlord','Landlord partner saved');fld('#si_prob','probation','Saved')}
  v.querySelectorAll('[data-c]').forEach(el=>el.onchange=()=>cfgSave(()=>{CFG.sites[k].contacts[+el.dataset.c][el.dataset.f]=el.value},'Contact saved'));
  v.querySelectorAll('[data-crm]').forEach(b=>b.onclick=async()=>{const c=s.contacts[+b.dataset.crm];if(await ask({title:'Remove this contact?',body:esc(`${c.role||''}${c.name?': '+c.name:''}`),ok:'Remove',danger:true}))cfgSave(()=>{CFG.sites[k].contacts.splice(+b.dataset.crm,1)},'Contact removed')});
  const ac=$('#addContact');if(ac)ac.onclick=()=>cfgSave(()=>{CFG.sites[k].contacts.push({role:'',name:'',reach:'',when:''})})}

