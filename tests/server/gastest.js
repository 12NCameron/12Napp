const vm = require('vm'), fs = require('fs'), assert = require('assert');
const env = require('./gasmock.js');
assert.deepStrictEqual = (a, b, m) => assert.strictEqual(JSON.stringify(a), JSON.stringify(b), m);
const ctx = vm.createContext(Object.assign({}, env.globals));
vm.runInContext(fs.readFileSync(process.argv[2], 'utf8'), ctx, { filename: 'Code.gs' });
const run = (code) => vm.runInContext(code, ctx);
// each Apps Script request starts fresh; tests edit the Access and Devices tabs by hand, so the one-minute tab cache is cleared too
const reset = () => run("REG_ = null; BOOK_ = {}; CacheService.getScriptCache().remove('tab_access'); CacheService.getScriptCache().remove('tab_devices');");
const DEV = 'devLaptopA123456789abcd', DEV2 = 'devPhone0123456789abcde';
const as = (email, dev) => { reset(); ctx.REQ_EMAIL = email; ctx.REQ_DEVICE = { id: dev === undefined ? DEV : dev, label: 'Windows · Chrome' }; };
let ok = 0; const t = (name, fn) => { fn(); ok++; console.log('ok -', name); };

// ---- a central sheet as it is today: everything in one file, archives per site in script properties ----
const central = new env.Spreadsheet('NH Site Docs – Data');
const dataFolder = env.ROOT.createFolder('NH Site Docs'); env.FILES[central.id].moveTo(dataFolder);
env.setActive(central);
const F = ['Collection', 'ID', 'Server Updated', 'Deleted', 'Record (JSON)', 'Saved By'];
const sheet = (ss, name, rows) => { const s = ss.insertSheet(name); s.rows = [F.slice(), ...rows]; s.frozen = 1; return s; };
const cfg = { sites: { s1: { name: 'Site 1' }, s2: { name: 'Site 3' } } };
sheet(central, 'Access', []).rows = [['Email', 'Role', 'Sites', 'Notes'], ['boss@x.org', 'Administrator', '', ''], ['m1@x.org', 'Manager', 'Site 1', ''], ['m2@x.org', 'Manager', 's2', ''], ['f@x.org', 'Facilitator', 'Site 1', '', 'Yes'], ['pf@x.org', 'Facilitator', 'Site 1', ''], ['*@x.org', 'Facilitator', '', '']];
sheet(central, 'Setup', [['config', 'main', 100, false, JSON.stringify(cfg), 'boss@x.org']]);
const rec = (id, site, date, extra) => JSON.stringify(Object.assign({ id, site, date }, extra || {}));
const notes = sheet(central, 'Notes Data', [
  ['log-notes', 'n1', 200, false, rec('n1', 's1', '2025-03-01'), 'a', 'readable'],
  ['log-notes', 'n2', 210, false, rec('n2', 's2', '2026-01-01'), 'a', 'readable'],
  ['log-notes', 'n3', 220, true, '', 'a', 'old deleted entry'],
  ['log-notes', 'n4', 230, false, rec('n4', 's1', '2026-11-01'), 'a', 'readable']]);
notes.rows[0].push('Notes');
sheet(central, 'Participants', [['sites/s1/participants', 'p1', 240, false, JSON.stringify({ id: 'p1', name: 'Test Ava' }), 'a']]);
sheet(central, 'Inventory', [['inv-s2', 'i1', 250, false, JSON.stringify({ id: 'i1', item: 'Soap' }), 'a']]);
const oldArch = new env.Spreadsheet('NH Site Docs Archive – Site 1 – 2024');
sheet(oldArch, 'Notes Data', [['arch-notes', 'a1', 50, false, rec('a1', 's1', '2024-05-05'), 'a']]);
env.props.archiveBooks = JSON.stringify({ s1: { '2024': oldArch.id } });
env.props.ts = '250';
env.setOwner('owner@x.org');

t('setup moves records into site files and merges old archives', () => {
  as('owner@x.org');
  const msg = run('setup()');
  assert(/Done: moved 5 /.test(msg), msg);
  reset();
  const b1 = run('siteBook_("s1", false)'), b2 = run('siteBook_("s2", false)');
  assert(b1 && b2, 'site books exist');
  assert.strictEqual(b1.getName(), 'NH Site Docs – Site 1');
  assert.deepStrictEqual(b1.getSheetByName('Notes Data').rows.slice(1).map(r => r[1]), ['n1', 'n4']);
  assert.strictEqual(b1.getSheetByName('Notes Data').rows[1][6], 'readable', 'readable columns copied by header');
  assert.deepStrictEqual(b2.getSheetByName('Notes Data').rows.slice(1).map(r => r[1]), ['n2']);
  assert.deepStrictEqual(central.getSheetByName('Notes Data').rows.slice(1).map(r => r[1]), ['n3'], 'only the old deleted row stays central');
  assert.strictEqual(b1.getSheetByName('Participants').getLastRow(), 2);
  assert.strictEqual(b2.getSheetByName('Inventory').getLastRow(), 2);
  const a24 = run('archiveBook_("2024", false)');
  assert(a24 && a24.getSheetByName('Notes Data').rows.some(r => r[1] === 'a1'), 'old site archive merged into the yearly archive');
  assert.strictEqual(oldArch.getSheetByName('Notes Data').getLastRow(), 1);
  assert(b1.getSheetByName('Notes Data').prot, 'site tabs carry the edit warning');
  assert.strictEqual(env.triggers.length, 2);
  assert(env.FILES[b1.id].parent.name === 'Site 1' && env.FILES[b1.id].parent.parent.name === 'NH Site Docs – Records', 'book sits in its site folder');
  assert.deepStrictEqual(run('siteFolder_("s1")').viewers, ['m1@x.org']);
  assert.deepStrictEqual(run('siteFolder_("s2")').viewers, ['m2@x.org']);
});

t('running setup again changes nothing', () => {
  as('owner@x.org');
  const before = JSON.stringify(Object.keys(env.FILES).length);
  run('setup()');
  assert.strictEqual(JSON.stringify(Object.keys(env.FILES).length), before, 'no new files');
  reset();
  assert.strictEqual(run('siteBook_("s1", false)').getSheetByName('Notes Data').getLastRow(), 3);
  assert.strictEqual(env.triggers.length, 2);
});

let since;
t('a supervisor or manager registers a site device', () => {
  as('m1@x.org');
  run(`registerDevice('${DEV}','s1','Site 1 laptop')`);
  const d = central.getSheetByName('Devices').rows.find(r => r[0] === DEV);
  assert.strictEqual(d[4], 'Active'); assert.strictEqual(d[2], 's1'); assert.strictEqual(d[1], 'DEVL-APTO');
});
t('changes: a site-limited account only gets its site', () => {
  as('f@x.org');
  const r = run('changes(0)');
  const ids = r.docs.map(d => d.id).sort();
  assert(ids.includes('n1') && ids.includes('n4') && ids.includes('p1') && ids.includes('main'), ids.join());
  assert(!ids.includes('n2') && !ids.includes('i1'), 'no Site 3 records: ' + ids.join());
  since = r.ts;
  as('boss@x.org');
  const all = run('changes(0)').docs.map(d => d.id);
  assert(all.includes('n2') && all.includes('i1') && all.includes('a1') === false);
});

t('put writes to the site file and changes() picks it up', () => {
  as('f@x.org');
  run(`put('log-notes','n5',${JSON.stringify(rec('n5', 's1', '2026-11-28'))},${JSON.stringify(JSON.stringify({ Notes: '=SUM(1)' }))})`);
  reset();
  const sh = run('siteBook_("s1", false)').getSheetByName('Notes Data');
  const row = sh.rows.find(r => r[1] === 'n5');
  assert(row, 'saved in site file');
  assert.strictEqual(row[6], "'=SUM(1)", 'formula text neutralised');
  as('f@x.org');
  const r = run(`changes(${since})`);
  assert.deepStrictEqual(r.docs.map(d => d.id), ['n5']);
  as('m2@x.org');
  assert.deepStrictEqual(run(`changes(${since})`).docs.map(d => d.id), [], 'Site 3 manager does not get Site 1 changes');
});

t('a site-limited account cannot write to another site', () => {
  as('f@x.org');
  assert.throws(() => run(`put('log-notes','n6',${JSON.stringify(rec('n6', 's2', '2026-11-28'))},'{}')`), /not set up for that site/);
});

t('editing an entry still in the central sheet moves it to the site file', () => {
  notes.rows.push(['log-notes', 'n7', 260, false, rec('n7', 's2', '2026-02-02'), 'a', 'x', 'https://doc/7', 270]);
  as('m2@x.org');
  run(`put('log-notes','n7',${JSON.stringify(rec('n7', 's2', '2026-02-02', { notes: 'edited' }))},'{}')`);
  reset();
  assert(!central.getSheetByName('Notes Data').rows.some(r => r[1] === 'n7'), 'gone from central');
  const sh = run('siteBook_("s2", false)').getSheetByName('Notes Data');
  assert.strictEqual(sh.rows.filter(r => r[1] === 'n7').length, 1);
});

t('remove marks the row deleted in the site file', () => {
  as('m1@x.org');
  run(`remove('log-notes','n5')`);
  reset();
  const row = run('siteBook_("s1", false)').getSheetByName('Notes Data').rows.find(r => r[1] === 'n5');
  assert.strictEqual(row[3], true);
  as('f@x.org');
  assert(run(`changes(${since})`).docs.some(d => d.id === 'n5' && d.del));
});

t('archive, search and restore use the yearly archive files', () => {
  as('m1@x.org');
  assert.strictEqual(run(`archiveMove('notes',['n1'])`).moved, 1);
  reset();
  assert(!run('siteBook_("s1", false)').getSheetByName('Notes Data').rows.some(r => r[1] === 'n1'));
  assert(run('archiveBook_("2025", false)').getSheetByName('Notes Data').rows.some(r => r[1] === 'n1' && r[0] === 'arch-notes'));
  as('m1@x.org');
  assert.deepStrictEqual(run(`archiveQuery('notes','s1','','')`).map(d => d.id).sort(), ['a1', 'n1']);
  as('m2@x.org');
  assert.throws(() => run(`archiveQuery('notes','s1','','')`), /not set up/);
  assert.deepStrictEqual(run(`archiveQuery('notes','s2','','')`), []);
  as('m1@x.org');
  assert.strictEqual(run(`archiveRestore('notes',['n1'],'s1','2025')`).restored, 1);
  reset();
  assert(run('siteBook_("s1", false)').getSheetByName('Notes Data').rows.some(r => r[1] === 'n1' && r[0] === 'log-notes'));
  assert(!central.getSheetByName('Removed').rows.some(r => r[1] === 'n1'), 'tombstone cleared on restore');
});

t('deleting every data row keeps the sheet valid', () => {
  reset();
  const sh = run('siteBook_("s2", false)').getSheetByName('Inventory');
  sh.extra = 0;
  ctx.__sh = sh;
  run('deleteRowsAt_(__sh, [2])');
  assert.strictEqual(sh.getLastRow(), 1);
});

t('survives a copy of the script (script properties lost): files are found through the Files tab', () => {
  const saved = Object.assign({}, env.props);
  Object.keys(env.props).forEach(k => delete env.props[k]);
  const count = Object.keys(env.FILES).length;
  as('f@x.org');
  run(`put('log-notes','n8',${JSON.stringify(rec('n8', 's1', '2026-11-28'))},'{}')`);
  reset();
  assert.strictEqual(Object.keys(env.FILES).length, count, 'no duplicate files made');
  assert(run('siteBook_("s1", false)').getSheetByName('Notes Data').rows.some(r => r[1] === 'n8'));
  Object.assign(env.props, saved, { ts: env.props.ts, tabTs: env.props.tabTs });
});

t('a broken file ID is reconnected by name, not duplicated', () => {
  const files = central.getSheetByName('Files');
  const row = files.rows.find(r => r[0] === 'book' && r[1] === 's1');
  const real = row[2]; row[2] = 'ss-missing';
  as('f@x.org');
  run(`put('log-notes','n9',${JSON.stringify(rec('n9', 's1', '2026-11-28'))},'{}')`);
  assert.strictEqual(files.rows.find(r => r[0] === 'book' && r[1] === 's1')[2], real);
});

t('backups copy every live file and keep the newest 8', () => {
  as('owner@x.org');
  const msg = run('backupNow()');
  assert(/Backed up 5 files/.test(msg), msg); // central, 2 sites, and archives on the first backup of the month
  assert(Object.values(env.FILES).some(f => /backup/.test(f.name())));
});

t('sharing follows the Access tab', () => {
  const acc = central.getSheetByName('Access');
  acc.rows.find(r => r[0] === 'm2@x.org')[1] = 'Supervisor';
  as('owner@x.org');
  run('shareSiteFolders()');
  reset();
  assert.deepStrictEqual(run('siteFolder_("s2")').viewers, [], 'access removed from someone no longer a manager');
});

t('ownership transfer hands over every file and folder', () => {
  as('owner@x.org');
  run('NEW_OWNER = "jamie@x.org"');
  const msg = run('transferOwnership()');
  assert(/^Done/.test(msg), msg);
  reset();
  assert.strictEqual(env.FILES[central.id].owner, 'jamie@x.org');
  assert.strictEqual(env.FILES[run('siteBook_("s1", false)').id].owner, 'jamie@x.org');
  assert.strictEqual(run('rootFolder_()').owner, 'jamie@x.org');
});

t('whoami gives managers their own site sheet links', () => {
  as('m1@x.org');
  const w = run('whoami()');
  assert.deepStrictEqual(Object.keys(w.siteSheets), ['s1']);
  assert.strictEqual(w.sheetUrl, '', 'the central sheet link is for administrators');
  as('boss@x.org');
  assert(run('whoami()').sheetUrl);
});
t('personal facilitator accounts are refused, even on a registered device', () => {
  as('pf@x.org');
  assert.throws(() => run('whoami()'), /personal account/);
  as('someone@x.org'); // matched only by the *@ row
  assert.throws(() => run('changes(0)'), /personal account/);
});
t('a site account on an unregistered device waits for approval', () => {
  as('f@x.org', DEV2);
  assert.throws(() => run('changes(0)'), /DEVICE: This device isn't registered/);
  const row = central.getSheetByName('Devices').rows.find(r => r[0] === DEV2);
  assert.strictEqual(row[4], 'Waiting'); assert.strictEqual(row[2], 's1', 'site guessed from the account'); assert.strictEqual(row[5], 'f@x.org');
  as('f@x.org', '');
  assert.throws(() => run('whoami()'), /DEVICE: This copy of the app is out of date/);
});
t('supervisors and up sign in anywhere; the Devices page lists only their sites', () => {
  as('m2@x.org', '');
  central.getSheetByName('Access').rows.find(r => r[0] === 'm2@x.org')[1] = 'Manager';
  as('m2@x.org', DEV2);
  const r = run('devices()');
  assert.strictEqual(r.me.code, 'DEVP-HONE');
  assert.deepStrictEqual(r.list.map(d => d.id), [], 'Site 3 manager sees no Site 1 devices');
  assert.throws(() => run(`registerDevice('${DEV2}','s1','x')`), /not set up for that site/);
  as('m1@x.org', DEV2);
  assert.deepStrictEqual(run('devices()').list.map(d => d.id).sort(), [DEV, DEV2].sort());
  run(`registerDevice('${DEV2}','s1','Office phone')`);
  as('f@x.org', DEV2);
  assert(run('changes(0)').docs.length > 0, 'approved device works');
});
t('a device for another site, or a revoked device, is refused', () => {
  as('m2@x.org');
  central.getSheetByName('Access').rows.push(['s3dev@x.org', 'Facilitator', 'Site 3', '', 'Yes']);
  as('s3dev@x.org', DEV);
  assert.throws(() => run('changes(0)'), /registered to a different site/);
  as('m1@x.org');
  run(`revokeDevice('${DEV2}')`);
  as('f@x.org', DEV2);
  assert.throws(() => run('changes(0)'), /access was removed/);
  as('f@x.org', DEV2);
  assert.throws(() => run(`devices()`), /access was removed/);
});
t('Devices stays out of the data the app receives', () => {
  as('boss@x.org');
  assert(!run('changes(0)').docs.some(d => String(d.id).startsWith('dev')));
});

// ---- schedule emails ----
const MAILS = []; ctx.MailApp = { sendEmail: o => MAILS.push(o), getRemainingDailyQuota: () => 100 };
t('publishing a pay period emails each scheduled staff member their shifts', () => {
  as('m1@x.org');
  run(`put('sites/s1/staff','st1',${JSON.stringify(JSON.stringify({id:'st1',name:'Sam Lee',email:'sam@x.org',status:'Active'}))})`);
  as('m1@x.org');
  run(`put('sites/s1/staff','st2',${JSON.stringify(JSON.stringify({id:'st2',name:'Ana Diaz',email:'ana@x.org',status:'Active'}))})`);
  as('m1@x.org');
  run(`put('sites/s1/staff','st3',${JSON.stringify(JSON.stringify({id:'st3',name:'Kim Roe',email:'',status:'Active'}))})`);
  const w1 = { id: '2026-11-29', week: '2026-11-29', days: {}, publishedDays: { '2026-11-30': { 0: ['Sam Lee', 'Ana Diaz'], 2: ['Kim Roe', 'Sam Lee'] } }, published: true };
  const w2 = { id: '2026-12-06', week: '2026-12-06', days: {}, publishedDays: { '2026-12-11': { 1: ['Ana Diaz', ''] } }, published: true };
  as('m1@x.org'); run(`put('sites/s1/schedule','2026-11-29',${JSON.stringify(JSON.stringify(w1))})`);
  as('m1@x.org'); run(`put('sites/s1/schedule','2026-12-06',${JSON.stringify(JSON.stringify(w2))})`);
  as('m1@x.org'); const r = run(`emailSchedule('s1','2026-11-29')`);
  assert.deepStrictEqual(r.sent.sort(), ['Ana Diaz', 'Sam Lee']); assert.deepStrictEqual(r.noEmail, ['Kim Roe']);
  const sam = MAILS.find(m => m.to === 'sam@x.org');
  assert(/Monday, November the 30th, Morning shift \(08:00–16:00\), 2026 with Ana Diaz/.test(sam.body), sam.body);
  assert(/Monday, November the 30th, Overnight shift \(00:00–08:00, the night of Sunday into Monday\), 2026 with Kim Roe/.test(sam.body), sam.body);
  assert(/Friday, December the 11th, Evening shift \(16:00–00:00\), 2026 with no shift partner assigned yet/.test(MAILS.find(m => m.to === 'ana@x.org').body));
  assert.strictEqual(sam.replyTo, 'm1@x.org'); assert(/^Your schedule: Site 1, November 29 – December 12, 2026$/.test(sam.subject), sam.subject);
  // republish after a change: only the people whose shifts changed hear about it
  MAILS.length = 0; w2.publishedDays['2026-12-11'][1] = ['Ana Diaz', 'Kim Roe']; w1.publishedDays['2026-11-30'][0] = ['Ana Diaz', ''];
  as('m1@x.org'); run(`put('sites/s1/schedule','2026-11-29',${JSON.stringify(JSON.stringify(w1))})`);
  as('m1@x.org'); run(`put('sites/s1/schedule','2026-12-06',${JSON.stringify(JSON.stringify(w2))})`);
  as('m1@x.org'); const r2 = run(`emailSchedule('s1','2026-11-29')`);
  assert.deepStrictEqual(r2.updated.sort(), ['Ana Diaz', 'Sam Lee']);
  assert(/^Updated schedule/.test(MAILS[0].subject));
  MAILS.length = 0; as('m1@x.org'); const r3 = run(`emailSchedule('s1','2026-11-29')`);
  assert.strictEqual(MAILS.length, 0); assert.deepStrictEqual(r3.unchanged.sort(), ['Ana Diaz', 'Sam Lee']);
  as('m1@x.org'); run(`emailSchedule('s1','2026-11-29',true)`); assert.strictEqual(MAILS.length, 2, 'send again to everyone');
  // someone taken off every shift is told
  MAILS.length = 0; w1.publishedDays = { '2026-11-30': { 0: ['Ana Diaz', ''] } };
  as('m1@x.org'); run(`put('sites/s1/schedule','2026-11-29',${JSON.stringify(JSON.stringify(w1))})`);
  as('m1@x.org'); const r4 = run(`emailSchedule('s1','2026-11-29')`);
  assert.deepStrictEqual(r4.cancelled, ['Sam Lee']); assert(/no longer scheduled/.test(MAILS.find(m => m.to === 'sam@x.org').body));
});
t('only managers of the site can send schedule emails', () => {
  as('m2@x.org'); assert.throws(() => run(`emailSchedule('s1','2026-11-29')`), /not set up for that site/);
  as('f@x.org'); assert.throws(() => run(`emailSchedule('s1','2026-11-29')`), /Only managers/);
});
t('importRecords writes old logs live or straight into the yearly archive, once', () => {
  const item = (id, date, site) => { const d = { id, site: site || 's2', date, notes: 'old note ' + id }; return { id, json: JSON.stringify(d), flat: JSON.stringify({ Date: date, Notes: d.notes, 'Google Doc': 'x' }) }; };
  as('m2@x.org');
  const r = run(`importRecords('notes','s2',${JSON.stringify([item('o1', '2026-11-20'), item('o2', '2026-11-21')])},false)`);
  assert.strictEqual(r.added, 2, JSON.stringify(r));
  as('m2@x.org');
  const a = run(`importRecords('notes','s2',${JSON.stringify([item('o3', '2026-05-01'), item('o4', '2025-12-31'), item('bad', '2026-05-01', 's1')])},true)`);
  assert.strictEqual(a.added, 2); assert.strictEqual(a.invalid, 1, 'an entry for another site is refused');
  reset();
  const live = run('siteBook_("s2", false)').getSheetByName('Notes Data');
  assert(live.rows.some(r => r[1] === 'o1' && r[0] === 'log-notes'));
  assert(!live.rows[0].includes('Google Doc'), 'doc columns are never set by an import');
  assert(run('archiveBook_("2026", false)').getSheetByName('Notes Data').rows.some(r => r[1] === 'o3' && r[0] === 'arch-notes'));
  assert(run('archiveBook_("2025", false)').getSheetByName('Notes Data').rows.some(r => r[1] === 'o4'));
  as('m2@x.org');
  assert.deepStrictEqual(run(`archiveQuery('notes','s2','2026-01-01','2026-12-31')`).map(d => d.id).filter(x => /^o/.test(x)), ['o3']);
  as('m2@x.org'); assert(run(`changes(0)`).docs.some(d => d.id === 'o1'), 'live imports reach the app');
  as('m2@x.org'); const again = run(`importRecords('notes','s2',${JSON.stringify([item('o1', '2026-11-20'), item('o3', '2026-05-01')])},false)`);
  assert.strictEqual(again.added + again.skipped, 2); assert.strictEqual(run(`importRecords('notes','s2',${JSON.stringify([item('o1', '2026-11-20')])},false)`).added, 0);
  as('m2@x.org'); assert.strictEqual(run(`importRecords('notes','s2',${JSON.stringify([item('o3', '2026-05-01')])},true)`).skipped, 1, 'archived once only');
  as('m1@x.org'); assert.throws(() => run(`importRecords('notes','s2',[],false)`), /not set up for that site/);
  as('f@x.org'); assert.throws(() => run(`importRecords('notes','s1',[],false)`), /Only managers/);
});
t('the Access and Devices tabs are cached between requests; approving a device applies at once', () => {
  as('m1@x.org'); run('whoami()');
  const acc = central.getSheetByName('Access'); const row = acc.rows.find(r => r[0] === 'pf@x.org'); row[1] = 'Viewer';
  ctx.REQ_EMAIL = 'pf@x.org'; ctx.REQ_DEVICE = { id: DEV, label: 'x' }; // same minute, no reset: still the cached role
  assert.throws(() => run('whoami()'), /personal account/);
  as('pf@x.org'); assert.throws(() => run('whoami()'), /personal account/); row[1] = 'Facilitator';
  const D3 = 'devLaptop0123456789abcdef';
  as('f@x.org', D3); assert.throws(() => run('whoami()'), /DEVICE/);
  ctx.REQ_EMAIL = 'm1@x.org'; run(`registerDevice('${D3}','s1','Office laptop')`);
  ctx.REQ_EMAIL = 'f@x.org'; ctx.REQ_DEVICE = { id: D3, label: 'x' }; // no reset: the approval must not wait for the cache
  assert.strictEqual(run('whoami()').email, 'f@x.org');
});
console.log(ok + ' tests passed');
