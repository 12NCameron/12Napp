/* =========================================================
   INVENTORY
   ========================================================= */
function invCalc(i){const total=(+i.office||0)+(+i.bath||0)+(+i.guest||0);const par=+i.par||0;
  const asset=i.type==='Persistent';const status=par===0?'On demand':total===0?'Out of Stock':total<=par?'Low Stock':'In Stock';
  const cond=i.cond==='Fair'?'Good':i.cond==='Maintenance'?'Needs Repair':(i.cond||'Good');const op=i.opStatus||(cond==='Needs Repair'?'Needs Maintenance':cond==='Missing'?'Required':'Operational');
  const order=par>total?par-total:0;return {...i,total,status,order,cond,opStatus:op,cost:order*(+i.price||0),maint:asset&&op!=='Operational'}}
const money=n=>'$'+(Math.round((+n||0)*100)/100).toFixed(2);
let invGuide=false;try{invGuide=localStorage.getItem('nh_invGuide')==='1'}catch(e){}
let invFilter='all';
function renderInventory(v){
  const k=curSite();const items=INV[k]||[];const calc=items.map(invCalc);
  let h=`<h1>Inventory &amp; Par Levels<span class="sopref">Inventory SOP · NH 3.3.4 · 3.3.8</span></h1>
  <p class="sub">Weekly audit: walk room by room (office → staff bathroom → guest unit), update the counts, and record where surplus is stored. Take supplies out of the count for the room you took them from, and add deliveries once they're put away. Par 0 means on demand: never reordered automatically. Asset write-offs need Operations Manager sign-off.</p>`;
  if(!invReady[k]){v.innerHTML=h+`<div class="card empty">Loading inventory…</div>`;return}
  if(!items.length){v.innerHTML=h+`<div class="card empty">No inventory items for ${esc(site().name)} yet.<br><br>${CAN_WRITE?`<button class="btn pri" type="button" id="loadStd">Load the standard 44-item list</button>`:''}</div>`;
    const b=$('#loadStd');if(b)b.onclick=async()=>{b.disabled=true;b.textContent='Loading…';try{for(const s of SEED_INV)await putInv(k,seedInvItem(s));toast('Standard list loaded')}catch(e){writeErr(e);b.disabled=false}};return}
  const cons=calc.filter(i=>i.type!=='Persistent');const low=cons.filter(i=>i.status==='Low Stock').length,out=cons.filter(i=>i.status==='Out of Stock').length;
  const due=cons.filter(i=>i.order>0),cost=due.reduce((s,i)=>s+i.cost,0),maint=calc.filter(i=>i.maint).length,od=calc.filter(i=>i.status==='On demand').length;
  let show=calc;if(invFilter==='restock')show=show.filter(i=>i.type!=='Persistent'&&i.order>0);else if(invFilter==='maint')show=show.filter(i=>i.maint);else if(invFilter==='ondemand')show=show.filter(i=>i.status==='On demand');
  else if(invFilter==='assets')show=show.filter(i=>i.type==='Persistent');else if(invFilter!=='all')show=show.filter(i=>i.cat===invFilter);
  const kpi=(l,val,c,f)=>`<button type="button" class="card kpi" data-kf="${f}" style="text-align:left;cursor:pointer;border:1px solid var(--line)"><div class="l">${l}</div><div class="v" ${c?`style="color:var(--${c})"`:''}>${val}</div></button>`;
  h+=`<div class="grid g4" style="margin-bottom:14px">${kpi('Out of stock',out,'bad','restock')}${kpi('Low stock',low,'warn','restock')}
   ${kpi('Reorder now',`${due.length}<div class="meta" style="margin:0">${cost?money(cost)+' estimated':'add prices for a cost'}</div>`,'','restock')}${kpi('Assets needing attention',`${maint}${calc.some(i=>i.type==='Persistent'&&+i.assetValue)?`<div class="meta" style="margin:0">assets worth ${money(calc.filter(i=>i.type==='Persistent').reduce((s,i)=>s+(+i.assetValue||0),0))}</div>`:''}`,maint?'warn':'','maint')}</div>
  <p class="meta" style="margin:-6px 0 10px">${calc.length} items · ${od} on demand (par 0) · Last weekly audit: ${AUDIT?esc(fmtDate(AUDIT.date))+' by '+esc(AUDIT.by):'not yet'}</p>
  <div class="toolbar"><button class="btn pri" type="button" id="audit">✓ Mark weekly audit complete</button><button class="btn" type="button" id="addInv">＋ Add item</button>
   <button class="btn" type="button" id="draftMail">✉ Draft restock email</button><button class="btn" type="button" id="toReq">Send restock queue to Requisitions</button>
   <select class="chip" id="invFilt" aria-label="Filter inventory"><option value="all">All stock</option>${[['restock','Restock queue'],['maint','Assets needing attention'],['assets','Persistent assets'],['ondemand','On demand (par 0)']].map(([v2,l])=>`<option value="${v2}" ${invFilter===v2?'selected':''}>${l}</option>`).join('')}${INV_CATS.map(c=>`<option ${invFilter===c?'selected':''}>${c}</option>`).join('')}</select>
   <label class="chip" style="display:inline-flex;gap:6px;align-items:center"><input type="checkbox" id="invGuide" ${invGuide?'checked':''}> Show storage locations</label>
   <button class="btn sm" type="button" id="invCsv">⇩ CSV</button></div>
  <div class="tblwrap inv"><table><thead><tr><th>Item</th><th>Freq.</th><th>Office</th><th>Bathroom</th><th>Guest</th><th>Total</th><th>Par</th><th>Status</th><th>To order</th><th>Unit price</th><th>Condition / status</th><th></th></tr></thead><tbody>`;
  let lastCat='';const ro=CAN_WRITE?'':'disabled';
  for(const i of show.sort((a,b)=>INV_CATS.indexOf(a.cat)-INV_CATS.indexOf(b.cat)||a.id.localeCompare(b.id))){
    if(i.cat!==lastCat){h+=`<tr class="catrow"><td colspan="12">${esc(i.cat)}</td></tr>`;lastCat=i.cat}
    const n=f=>`<span style="display:inline-flex;align-items:center;gap:2px;white-space:nowrap">${ro?'':`<button type="button" class="btn sm ghost" data-step="-1" data-sid="${esc(i.id)}" data-f="${f}" aria-label="One fewer ${esc(i.item)} (${f})" style="padding:2px 6px">−</button>`}<input type="number" ${ro} min="0" inputmode="numeric" value="${esc(i[f])}" data-inv="${esc(i.id)}" data-f="${f}" aria-label="${f} count for ${esc(i.item)}" style="width:52px">${ro?'':`<button type="button" class="btn sm ghost" data-step="1" data-sid="${esc(i.id)}" data-f="${f}" aria-label="One more ${esc(i.item)} (${f})" style="padding:2px 6px">+</button>`}</span>`;
    const asset=i.type==='Persistent';
    const sel=(f,opts,val,lab)=>`<select ${ro} data-inv="${esc(i.id)}" data-f="${f}" aria-label="${lab} of ${esc(i.item)}">${opts.map(o=>`<option ${o===val?'selected':''}>${o}</option>`).join('')}</select>`;
    h+=`<tr><td><b style="font-weight:600">${esc(i.item)}</b>${CAN_WRITE?` <button type="button" class="btn sm ghost" data-edit="${esc(i.id)}" aria-label="Edit details of ${esc(i.item)}" style="padding:0 6px">✎</button>`:''}<div class="meta" style="margin:0">${esc(i.id)} · ${esc(i.type)}${i.model?' · '+esc(i.model):''}${asset&&i.assetLoc?' · '+esc(i.assetLoc):''}${asset&&i.assetValue?' · value '+money(i.assetValue):''}</div>${i.details?`<div class="meta" style="margin:0">${esc(i.details)}</div>`:''}
      ${invGuide?`<input ${ro} data-inv="${esc(i.id)}" data-f="storage" value="${esc(i.storage||'')}" placeholder="Where is it kept? Where is surplus stored?" aria-label="Storage location for ${esc(i.item)}" style="width:100%;min-width:200px;margin-top:4px">`:''}</td>
     <td>${esc(i.freq)}</td><td>${n('office')}</td><td>${n('bath')}</td><td>${n('guest')}</td><td><b>${i.total}</b></td><td><input type="number" ${ro} min="0" value="${esc(i.par)}" data-inv="${esc(i.id)}" data-f="par" aria-label="Par level for ${esc(i.item)}" style="width:52px"></td>
     <td>${asset?'<span class="meta" style="margin:0">Asset</span>':pill(i.status)}</td><td>${!asset&&i.order?i.order:''}</td>
     <td><input type="number" ${ro} min="0" step="0.01" value="${esc(i.price??'')}" data-inv="${esc(i.id)}" data-f="price" aria-label="Unit price for ${esc(i.item)}" style="width:72px"></td>
     <td style="white-space:nowrap">${sel('cond',ASSET_COND,i.cond,'Condition')}${asset?' '+sel('opStatus',ASSET_STATUS,i.opStatus,'Status')+' '+sel('assetLoc',['',...ASSET_LOCS],i.assetLoc||'','Location'):''}</td>
     <td>${CAN_ADMIN?`<button class="btn sm ghost danger" type="button" data-rm="${esc(i.id)}" aria-label="Remove ${esc(i.item)}">✕</button>`:''}</td></tr>`}
  v.innerHTML=h+`</tbody></table></div>`;
  $('#invFilt').onchange=e=>{invFilter=e.target.value;render()};$('#invCsv').onclick=exportInvCSV;$('#audit').onclick=markAudit;$('#addInv').onclick=addInvItem;$('#toReq').onclick=restockToReq;$('#draftMail').onclick=draftRestockEmail;
  $('#invGuide').onchange=e=>{invGuide=e.target.checked;try{localStorage.setItem('nh_invGuide',invGuide?'1':'0')}catch(x){}render()};
  v.querySelectorAll('[data-kf]').forEach(b=>b.onclick=()=>{invFilter=b.dataset.kf;render()});
  v.querySelectorAll('[data-edit]').forEach(b=>b.onclick=async()=>{const it=items.find(x=>x.id===b.dataset.edit);
    const a=await ask({title:`Edit ${it.item}`,ok:'Save',fields:[{l:'Item name',v:it.item,req:1},{l:'Model / brand',v:it.model||''},{l:'Category',o:INV_CATS.includes(it.cat)?INV_CATS:[it.cat,...INV_CATS],v:it.cat},{l:'Type',o:['Consumable','Persistent'],v:it.type},
      {l:'Replacement frequency',o:['Weekly','Bi-weekly','Monthly','Quarterly','As Needed','Annually'].includes(it.freq)?['Weekly','Bi-weekly','Monthly','Quarterly','As Needed','Annually']:[it.freq,'Weekly','Bi-weekly','Monthly','Quarterly','As Needed','Annually'],v:it.freq},
      {l:'Unit price',t:'number',v:it.price??''},{l:'Asset value (persistent items)',t:'number',v:it.assetValue??''},{l:'Storage location / surplus notes',v:it.storage||''},{l:'Notes / details',v:it.details||''}]});
    if(!a)return;const n2=x=>x===''?'':Math.max(0,+x||0);const q=Object.assign(clone(it),{item:a[0].trim(),model:a[1].trim(),cat:a[2],type:a[3],freq:a[4],price:n2(a[5]),assetValue:n2(a[6]),storage:a[7].trim(),details:a[8].trim(),updatedAt:new Date().toISOString(),updatedBy:me()});
    if(q.type==='Persistent'&&!q.opStatus)q.opStatus='Operational';try{await putInv(k,q);toast('Item updated')}catch(e){writeErr(e)}});
  const save=async(id,f,val)=>{const it=clone(items.find(x=>x.id===id));it[f]=val;if(f==='cond'&&it.type==='Persistent'&&!items.find(x=>x.id===id).opStatus)it.opStatus=val==='Needs Repair'?'Needs Maintenance':val==='Missing'?'Required':'Operational';
    it.updatedAt=new Date().toISOString();it.updatedBy=me();try{await putInv(k,it)}catch(e){writeErr(e)}};
  const TXT=['cond','opStatus','assetLoc','storage'];
  v.querySelectorAll('[data-inv]').forEach(el=>el.onchange=()=>{const f=el.dataset.f;save(el.dataset.inv,f,TXT.includes(f)?el.value.trim():f==='price'?(el.value===''?'':Math.max(0,+el.value)):(el.value===''?0:Math.max(0,Math.round(+el.value))))});
  v.querySelectorAll('[data-step]').forEach(b=>b.onclick=()=>{const it=items.find(x=>x.id===b.dataset.sid);save(it.id,b.dataset.f,Math.max(0,(+it[b.dataset.f]||0)+ +b.dataset.step))});
  v.querySelectorAll('[data-rm]').forEach(b=>b.onclick=async()=>{const it=items.find(x=>x.id===b.dataset.rm);if(await ask({title:`Remove “${it.item}”?`,body:'Asset write-offs need Operations Manager sign-off.',ok:'Remove',danger:true}))try{await delInvItem(k,it.id)}catch(e){writeErr(e)}})}
async function draftRestockEmail(){const k=curSite(),s=site();const calc=(INV[k]||[]).map(invCalc).filter(i=>i.type!=='Persistent');
  const line=i=>`- ${i.item}: order ${i.order} (have ${i.total}, par ${i.par})${i.price?` · ${money(i.price)} each, ${money(i.cost)}`:''}`;
  const crit=calc.filter(i=>i.status==='Out of Stock'),rec=calc.filter(i=>i.status==='Low Stock'),od=calc.filter(i=>i.status==='On demand').length;
  const tot=[...crit,...rec].reduce((a,i)=>a+i.cost,0);
  const subject=`${s.name} Inventory Check - Weekly Restock List (${fmtDate(today())})`;
  const body=[`Hello,`,``,`Here is this week's restock list for ${s.name}.`,``,`CRITICAL / WHAT WE NEED (out of stock)`,...(crit.length?crit.map(line):['- Nothing out of stock']),``,
    `RECOMMENDED / WHAT WE COULD USE (low stock)`,...(rec.length?rec.map(line):['- Nothing low']),``,tot?`Estimated total: ${money(tot)}`:'',
    od?`${od} on-demand item${od>1?'s are':' is'} (par 0) left off this list to avoid unnecessary spending.`:'',``,`Thank you,`,`${s.name} team${me()?' ('+me()+')':''}`].filter((x,i,a)=>x!==''||a[i-1]!=='').join('\n');
  const to=s.restockEmail||'';
  const r=await ask({title:'Weekly restock email',ok:'Copy text',cancel:'Close',body:`<b>To:</b> ${to?esc(to):'<i>not set. Add it under Site Info &amp; Contacts.</i>'}<br><b>Subject:</b> ${esc(subject)}<textarea readonly style="width:100%;min-height:260px;margin-top:8px;font:13px/1.4 ui-monospace,monospace;border:1px solid var(--line);border-radius:8px;padding:8px">${esc(body)}</textarea>
    ${to?`<a class="btn sm" style="margin-top:8px;display:inline-block" href="mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}">Open in my email app</a>`:''}`});
  if(r)copyText(`Subject: ${subject}\n\n${body}`,'Restock email copied')}
async function addInvItem(){const a=await ask({title:'Add inventory item',ok:'Add item',fields:[{l:'Item name',req:1},{l:'Category',o:INV_CATS,v:'Office Supplies'},{l:'Type',o:['Consumable','Persistent'],v:'Consumable'},{l:'Replacement frequency',o:['Weekly','Bi-weekly','Monthly','Quarterly','As Needed','Annually'],v:'Monthly'},{l:'Par level (0 = on demand, never reordered)',t:'number',v:2},{l:'Unit price (optional)',t:'number',v:''},{l:'Storage location / surplus notes (optional)',v:''}]});
  if(!a)return;const k=curSite();const n=(INV[k]||[]).reduce((m,i)=>Math.max(m,+String(i.id).replace(/\D/g,'')||0),0)+1;
  try{await putInv(k,{id:'INV-'+String(n).padStart(3,'0'),type:a[2],cat:a[1],item:a[0].trim(),freq:a[3],office:0,bath:0,guest:0,par:Math.max(0,+a[4]||0),price:a[5]===''?'':Math.max(0,+a[5]||0),storage:a[6].trim(),cond:a[2]==='Persistent'?'New':'Good',...(a[2]==='Persistent'?{opStatus:'Operational'}:{})});toast('Item added')}catch(e){writeErr(e)}}
async function markAudit(){if(!me())return toast('Choose your name in “Staff on shift” first.','err');try{await putAudit({date:today(),by:me(),site:curSite()});toast('Weekly audit recorded')}catch(e){writeErr(e)}}
async function restockToReq(){if(!me())return toast('Choose your name in “Staff on shift” first.','err');
  const q=(INV[curSite()]||[]).map(invCalc).filter(i=>i.order>0&&i.type!=='Persistent');const open=new Set(siteRecs('requisitions').filter(r=>!['Received','Denied','Not approved'].includes(r.status)).map(r=>r.item));
  const add=q.filter(i=>!open.has(i.item));if(!add.length)return toast('The restock queue is already in Requisitions.');
  if(!await ask({title:`Create ${add.length} requisition(s)?`,body:'One for each item at or below par that does not already have an open requisition.',ok:'Create'}))return;
  const now=new Date().toISOString();try{for(const i of add)await putRec('requisitions',{id:uid(),site:curSite(),createdAt:now,createdBy:me(),date:today(),by:me(),item:i.item,invId:i.id,qty:i.order,reason:`Restock to par (${i.total}/${i.par})`,priority:i.status==='Out of Stock'&&/Safety/.test(i.cat)?'High':'Medium',status:'Requested'});
  toast(`${add.length} requisition(s) created`);go('requisitions')}catch(e){writeErr(e)}}

