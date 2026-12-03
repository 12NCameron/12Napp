/* =========================================================
   IN-PAGE DIALOG (the viewer blocks alert/confirm/prompt)
   ========================================================= */
function ask({title,body='',ok='OK',cancel='Cancel',danger=false,fields=[]}){
  return new Promise(res=>{
    const d=document.createElement('div');d.className='dlg';d.setAttribute('role','dialog');d.setAttribute('aria-modal','true');
    d.innerHTML=`<div class="box"><h3>${esc(title)}</h3>${body?`<p>${body}</p>`:''}${fields.map((f,i)=>`<div class="fld"><label for="dq${i}">${esc(f.l)}</label>${f.multi?`<div id="dq${i}" role="group" aria-label="${esc(f.l)}" style="display:flex;flex-wrap:wrap;gap:6px">${f.multi.map(o=>`<label class="chip" style="cursor:pointer"><input type="checkbox" value="${esc(o)}" ${(f.v||[]).includes(o)?'checked':''}> ${esc(o)}</label>`).join('')}</div>`:f.o?`<select id="dq${i}">${f.o.map(o=>`<option ${o===f.v?'selected':''}>${esc(o)}</option>`).join('')}</select>`:f.t==='textarea'?`<textarea id="dq${i}" style="width:100%;min-height:70px">${esc(f.v??'')}</textarea>`:`<input id="dq${i}" type="${f.t||'text'}" value="${esc(f.v??'')}"${f.list?` list="dql${i}" autocomplete="off"`:''}>${f.list?`<datalist id="dql${i}">${f.list.map(o=>`<option value="${esc(o)}">`).join('')}</datalist>`:''}`}</div>`).join('')}
      <div class="acts">${cancel?`<button class="btn" data-a="no" type="button">${esc(cancel)}</button>`:''}<button class="btn ${danger?'dangerfill':'pri'}" data-a="ok" type="button">${esc(ok)}</button></div></div>`;
    const done=v=>{d.remove();res(v)};
    d.onclick=e=>{const a=e.target.dataset.a;if(a==='no'||e.target===d)done(null);if(a==='ok'){const vals=fields.map((f,i)=>f.multi?[...$('#dq'+i,d).querySelectorAll('input:checked')].map(x=>x.value):$('#dq'+i,d).value);const empty=v=>Array.isArray(v)?!v.length:!String(v).trim();if(fields.some((f,i)=>f.req&&empty(vals[i]))){toast('Please fill in '+fields.find((f,i)=>f.req&&empty(vals[i])).l,'err');return}done(fields.length?vals:true)}};
    d.onkeydown=e=>{if(e.key==='Escape'){e.stopPropagation();done(null)}if(e.key==='Enter'&&e.target.tagName==='INPUT')$('[data-a=ok]',d).click()};
    document.body.appendChild(d);($('input,select',d)||$('[data-a=ok]',d)).focus()})}

