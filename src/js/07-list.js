/* =========================================================
   LIST VIEW
   ========================================================= */
function cellVal(m,r,c){if(typeof c==='object')return c.f(r);const f=M[m].fields.find(x=>x.k===c);const v=r[c];if(!f)return esc(v);
  if(f.t==='date')return esc(fmtDate(v));if(f.t==='unit')return esc(r[c+'Label']||unitLabel(v));if(f.t==='multi')return esc((v||[]).join(', '));
  if(f.t==='seg'||(f.t==='select'&&PILL[v]!==undefined))return pill(v);return esc(say(v))}
const colLabel=(m,c)=>typeof c==='object'?c.l:(M[m].fields.find(x=>x.k===c)||{}).l||c;
const sorted=list=>list.slice().sort((a,b)=>((b.date||'')+(b.time||b.timeIn||'')).localeCompare((a.date||'')+(a.time||a.timeIn||''))||(b.createdAt||'').localeCompare(a.createdAt||''));
function renderList(v,m){
  const mod=M[m];const chips=chipState[m]||(chipState[m]=new Set());const q=(searchState[m]||'').toLowerCase();
  let list=siteRecs(m);for(const i of chips){const c=mod.chips[i];if(c)list=list.filter(c.f)}
  if(q)list=list.filter(r=>JSON.stringify(r).toLowerCase().includes(q));list=sorted(list);
  const hadFocus=document.activeElement&&document.activeElement.classList.contains('search');
  let h=`<h1>${esc(mod.title)}<span class="sopref">${esc(mod.sop)}</span></h1><p class="sub">${esc(mod.desc)}</p><div id="customTop"></div>
   <div class="toolbar"><button class="btn pri" type="button" data-new>＋ New entry</button>
   <input class="search" id="search-${m}" aria-label="Search ${esc(mod.title)}" placeholder="Search ${esc(mod.title.toLowerCase())}…" value="${esc(searchState[m]||'')}">
   ${(mod.chips||[]).map((c,i)=>`<button class="chip ${chips.has(i)?'on':''}" type="button" data-chip="${i}">${esc(c.l)}</button>`).join('')}
   <button class="btn sm" type="button" data-csv>⇩ CSV</button></div>`;
  if(!list.length)h+=`<div class="card empty">${siteRecs(m).length?'No entries match these filters.':'No entries yet for this site. Tap <b>＋ New entry</b> to add the first one.'}</div>`;
  else{h+=`<div class="tblwrap"><table><thead><tr>${mod.cols.map(c=>`<th>${esc(colLabel(m,c))}</th>`).join('')}${mod.rowAction?'<th></th>':''}</tr></thead><tbody>`;
    for(const r of list.slice(0,500)){h+=`<tr class="click" data-open="${esc(r.id)}" tabindex="0">${mod.cols.map(c=>{const f=typeof c==='string'&&mod.fields.find(x=>x.k===c);return `<td class="${f&&f.t==='textarea'?'clip':''}">${cellVal(m,r,c)}</td>`}).join('')}
      ${mod.rowAction?`<td>${mod.rowAction.show(r)?`<button class="btn sm" type="button" data-act="${esc(r.id)}">${esc(mod.rowAction.l)}</button>`:''}</td>`:''}</tr>`}
    h+=`</tbody></table></div><p class="meta">${list.length} entr${list.length===1?'y':'ies'}${list.length>500?' (showing newest 500)':''}</p>`}
  v.innerHTML=h;
  v.querySelector('[data-new]').onclick=()=>openForm(m);v.querySelector('[data-csv]').onclick=()=>exportCSV(m);
  v.querySelectorAll('[data-chip]').forEach(b=>b.onclick=()=>{const i=+b.dataset.chip;chips.has(i)?chips.delete(i):chips.add(i);render()});
  const s=v.querySelector('.search');s.oninput=()=>{searchState[m]=s.value;clearTimeout(window._st);window._st=setTimeout(render,250)};
  if(hadFocus){s.focus();s.setSelectionRange(s.value.length,s.value.length)}
  v.querySelectorAll('tr[data-open]').forEach(tr=>{tr.onclick=e=>{if(e.target.closest('[data-act]'))return;openForm(m,tr.dataset.open)};tr.onkeydown=e=>{if(e.key==='Enter')openForm(m,tr.dataset.open)}});
  v.querySelectorAll('[data-act]').forEach(b=>b.onclick=async e=>{e.stopPropagation();const r=clone(recs(m).find(x=>x.id===b.dataset.act));mod.rowAction.run(r);r.updatedAt=new Date().toISOString();r.updatedBy=me();try{await putRec(m,r);toast('Updated')}catch(err){writeErr(err)}});
  if(mod.custom)CUSTOM[mod.custom]($('#customTop'))}

