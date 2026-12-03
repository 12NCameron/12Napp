// A small in-memory stand-in for the Apps Script services Code.gs uses, for testing only.
let seq = 0; const nid = p => p + (++seq);
const FILES = {}, FOLDERS = {};
let OWNER = 'owner@x.org';
class Iter { constructor(a) { this.a = a; this.i = 0; } hasNext() { return this.i < this.a.length; } next() { return this.a[this.i++]; } }
class Person { constructor(e) { this.e = e; } getEmail() { return this.e; } }
class Folder {
  constructor(name, parent) { this.id = nid('fo'); this.name = name; this.parent = parent; this.trashed = false; this.viewers = []; this.editors = []; this.owner = OWNER; FOLDERS[this.id] = this; }
  getId() { return this.id; } getName() { return this.name; } setName(n) { this.name = n; return this; } getUrl() { return 'https://drive/' + this.id; }
  isTrashed() { return this.trashed; } setTrashed(t) { this.trashed = t; }
  getFoldersByName(n) { return new Iter(Object.values(FOLDERS).filter(f => f.parent === this && f.name === n)); }
  getFolders() { return new Iter(Object.values(FOLDERS).filter(f => f.parent === this)); }
  createFolder(n) { return new Folder(n, this); }
  getFilesByName(n) { return new Iter(Object.values(FILES).filter(f => f.parent === this && f.name() === n)); }
  getFiles() { return new Iter(Object.values(FILES).filter(f => f.parent === this)); }
  getViewers() { return this.viewers.map(e => new Person(e)); } getEditors() { return this.editors.map(e => new Person(e)); }
  addViewer(e) { if (!this.viewers.includes(e)) this.viewers.push(e); } removeViewer(e) { this.viewers = this.viewers.filter(x => x !== e); }
  getOwner() { return new Person(this.owner); } setOwner(e) { this.owner = e; }
}
const ROOT = new Folder('My Drive', null);
class File {
  constructor(obj, parent, mime) { this.obj = obj; this.id = obj.id; this.parent = parent; this.mime = mime; this.trashed = false; this.owner = OWNER; FILES[this.id] = this; }
  name() { return this.obj.name; } getId() { return this.id; } getMimeType() { return this.mime; } isTrashed() { return this.trashed; }
  moveTo(f) { this.parent = f; } getParents() { return new Iter(this.parent ? [this.parent] : []); }
  makeCopy(name, folder) { const c = new Spreadsheet(name); c.sheets = this.obj.sheets.map(s => { const n = new Sheet(s.name, c); n.rows = s.rows.map(r => r.slice()); return n; }); FILES[c.id].parent = folder; return FILES[c.id]; }
  getOwner() { return new Person(this.owner); } setOwner(e) { this.owner = e; }
}
const chain = () => new Proxy({}, { get: (t, k) => k === 'build' ? () => ({}) : () => chain() });
class Range {
  constructor(sh, r, c, nr, nc) { Object.assign(this, { sh, r, c, nr, nc }); }
  getValues() { const out = []; for (let i = 0; i < this.nr; i++) { const row = this.sh.rows[this.r - 1 + i] || []; const o = []; for (let j = 0; j < this.nc; j++) { const v = row[this.c - 1 + j]; o.push(v === undefined ? '' : v); } out.push(o); } return out; }
  getDisplayValues() { return this.getValues().map(r => r.map(v => v instanceof Date ? v.toISOString() : String(v))); }
  setValues(v) { if (v.length !== this.nr || v[0].length !== this.nc) throw new Error('setValues size mismatch ' + v.length + 'x' + v[0].length + ' vs ' + this.nr + 'x' + this.nc);
    for (let i = 0; i < this.nr; i++) { const ri = this.r - 1 + i; while (this.sh.rows.length <= ri) this.sh.rows.push([]); for (let j = 0; j < this.nc; j++) this.sh.rows[ri][this.c - 1 + j] = v[i][j]; } return this; }
  getValue() { return this.getValues()[0][0]; } setValue(v) { return this.setValues([[v]]); }
  createTextFinder(t) { const self = this; return { matchEntireCell() { return this; }, findAll() { const hits = []; self.getValues().forEach((row, i) => row.forEach((v, j) => { if (String(v) === t) hits.push({ getRow: () => self.r + i }); })); return hits; } }; }
}
['setFontWeight', 'setBackground', 'setFontLine', 'setFontColor', 'setDataValidation', 'setFontSize'].forEach(m => Range.prototype[m] = function () { return this; });
class Sheet {
  constructor(name, ss) { this.name = name; this.ss = ss; this.rows = []; this.frozen = 0; this.extra = 900; this.prot = false; }
  getName() { return this.name; } setName(n) { this.name = n; } getParent() { return this.ss; }
  getLastRow() { for (let i = this.rows.length - 1; i >= 0; i--) if ((this.rows[i] || []).some(v => v !== '' && v !== undefined && v !== null)) return i + 1; return 0; }
  getLastColumn() { return Math.max(0, ...this.rows.map(r => { let n = 0; (r || []).forEach((v, i) => { if (v !== '' && v !== undefined) n = i + 1; }); return n; })); }
  getRange(a, b, c, d) { if (typeof a === 'string') { const m = /^([A-Z])(\d+):([A-Z])(\d+)$/.exec(a); return new Range(this, +m[2], m[1].charCodeAt(0) - 64, +m[4] - +m[2] + 1, 1); } return new Range(this, a, b, c || 1, d || 1); }
  getMaxRows() { return Math.max(this.rows.length, this.getLastRow()) + this.extra; }
  getFrozenRows() { return this.frozen; } setFrozenRows(n) { this.frozen = n; }
  insertRowsAfter() { this.extra++; }
  deleteRows(s, n) { if (this.getMaxRows() - n <= this.frozen) throw new Error('cannot delete all non-frozen rows'); this.rows.splice(s - 1, n); this.extra = Math.max(this.extra, 0); }
  deleteRow(s) { this.deleteRows(s, 1); }
  hideColumns() {} setColumnWidths() {}
  getProtections() { return this.prot ? [{}] : []; }
  protect() { this.prot = true; const p = { setDescription: () => p, setWarningOnly: (w) => { this.warnOnly = w; return p; } }; return p; }
}
class Spreadsheet {
  constructor(name) { this.id = nid('ss'); this.name = name; this.sheets = [new Sheet('Sheet1', this)]; new File(this, ROOT, 'application/vnd.google-apps.spreadsheet'); }
  getId() { return this.id; } getName() { return this.name; } rename(n) { this.name = n; } getUrl() { return 'https://sheet/' + this.id; }
  getSheetByName(n) { return this.sheets.find(s => s.name === n) || null; } getSheets() { return this.sheets.slice(); }
  insertSheet(n, i) { const s = new Sheet(n, this); if (i === 0) this.sheets.unshift(s); else this.sheets.push(s); return s; }
  deleteSheet(s) { this.sheets = this.sheets.filter(x => x !== s); }
}
const props = {}; const cache = {}; const triggers = [];
let ACTIVE = null;
const env = {
  FILES, FOLDERS, ROOT, Spreadsheet, props, triggers, setOwner: e => { OWNER = e; },
  setActive: ss => { ACTIVE = ss; },
  globals: {
    console,
    SpreadsheetApp: { getActiveSpreadsheet: () => ACTIVE, openById: id => { const f = FILES[id]; if (!f || !f.obj.sheets) throw new Error('no file ' + id); return f.obj; }, create: n => new Spreadsheet(n), flush() {}, ProtectionType: { SHEET: 'SHEET' }, newDataValidation: () => chain() },
    DriveApp: { getFileById: id => { if (!FILES[id]) throw new Error('no file ' + id); return FILES[id]; }, getFolderById: id => { if (!FOLDERS[id]) throw new Error('no folder ' + id); return FOLDERS[id]; }, getRootFolder: () => ROOT },
    MimeType: { GOOGLE_SHEETS: 'application/vnd.google-apps.spreadsheet' },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => (k in props ? props[k] : null), setProperty: (k, v) => { props[k] = String(v); }, setProperties: o => Object.keys(o).forEach(k => { props[k] = String(o[k]); }) }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
    CacheService: { getScriptCache: () => ({ get: k => cache[k] || null, put: (k, v) => { cache[k] = v; }, remove: k => { delete cache[k]; } }) },
    Session: { getEffectiveUser: () => ({ getEmail: () => OWNER }), getActiveUser: () => ({ getEmail: () => '' }), getScriptTimeZone: () => 'UTC' },
    Utilities: { formatDate: (d) => d.toISOString().slice(0, 10) },
    ScriptApp: { getProjectTriggers: () => triggers.slice(), deleteTrigger: t => triggers.splice(triggers.indexOf(t), 1), newTrigger: fn => { const t = { fn, getHandlerFunction: () => fn }; const b = new Proxy({}, { get: (x, k) => k === 'create' ? () => { triggers.push(t); return t; } : () => b }); return b; } },
    DocumentApp: {}
  }
};
module.exports = env;
