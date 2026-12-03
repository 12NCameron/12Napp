/* =========================================================
   HANDOFF AUTO-SUMMARY
   ========================================================= */
function openItems(){const t=today();const out=[];
  siteRecs('notes').filter(r=>r.followUp==='Yes'&&r.followUpStatus!=='Resolved').forEach(r=>out.push([followDue(r)?'Follow-up OVERDUE':'Follow-up',`${r.participantLabel||unitLabel(r.participant)}: ${r.followUpDetails||r.notes}${r.followUpWho?` · Who: ${r.followUpWho}`:''}${r.followUpBy?` · By: ${fmtWhen(r.followUpBy)}`:''}`]));
  siteRecs('incidents').filter(r=>r.review!=='Closed'&&r.date>=addDays(t,-2)).forEach(r=>out.push(['Incident',`${r.reportType} at ${r.location} (${fmtDate(r.date)} ${r.time}), ${r.review}`]));
  siteRecs('workorders').filter(r=>r.stage!=='Completed'&&/^1|^2/.test(r.severity)).forEach(r=>out.push(['Work order',`${r.severity}: ${r.where}: ${r.description}`]));
  siteRecs('visitors').filter(r=>!r.timeOut).forEach(r=>out.push(['Visitor on site',`${r.name} (${r.agency}) since ${r.timeIn}`]));
  siteRecs('patrols').filter(r=>r.date===t&&r.classification!=='All-Clear').forEach(r=>out.push(['Patrol',`${r.time} ${r.classification}: ${[r.internal,r.external].filter(Boolean).join(' / ')}`]));
  siteRecs('wellness').filter(r=>roomFollow(r)&&r.checkInDone!=='Yes').forEach(r=>out.push(['Wellness check-in',`${r.unitLabel} due ${fmtDate(r.checkInDue)}`]));
  siteRecs('requisitions').filter(r=>r.priority==='High'&&!['Received','Denied','Not approved'].includes(r.status)).forEach(r=>out.push(['Supply',`${r.item} ×${r.qty} (${r.status})`]));
  return out}
function autoSummaryText(){return openItems().map(([a,b])=>`• [${a}] ${b}`).join('\n')}
function autoSummaryHTML(){const o=openItems();return o.length?`<b>${o.length} open item${o.length>1?'s':''}</b> from the shared logs were copied into “To follow up” below. Edit as needed.`:'No open follow-ups, incidents, urgent work orders or visitors on site right now.'}

