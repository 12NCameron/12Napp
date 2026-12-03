// Quick check of a built app page: every inline script parses, no build placeholder is left,
// and the files the page and its offline cache need are next to it.
// Run: node tests/app/check.js dist/app/index.html
const fs = require('fs'), path = require('path'), vm = require('vm');
const file = process.argv[2] || 'dist/app/index.html';
const html = fs.readFileSync(file, 'utf8');
const fail = m => { console.error('FAIL - ' + m); process.exit(1); };

const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
if (!scripts.length) fail('no inline script found');
scripts.forEach((code, i) => { try { new vm.Script(code, { filename: `inline-script-${i}.js` }); } catch (e) { fail(`script ${i} does not parse: ${e.message}`); } });
const left = html.match(/\{\{[A-Z_]+\}\}/);
if (left) fail('unfilled build placeholder ' + left[0]);
if (!/const SERVER_API_NEEDED=\d+;/.test(html)) fail('SERVER_API_NEEDED is missing');

const dir = path.dirname(file);
for (const f of ['config.js', 'sw.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png']) {
  if (!fs.existsSync(path.join(dir, f))) fail('missing ' + f);
}
console.log(`ok - ${scripts.length} script(s) parse, ${Math.round(html.length / 1024)} KB`);
