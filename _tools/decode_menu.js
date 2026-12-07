const fs = require('fs'), zlib = require('zlib'), path = require('path');
const dir = process.argv[2];
for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.json') && !f.includes('.decoded'))) {
  const j = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
  const dec = x => { if (typeof x === 'string' && x.startsWith('eJ')) { try { return JSON.parse(zlib.inflateSync(Buffer.from(x, 'base64')).toString()); } catch { return x; } } return x; };
  const walk = v => Array.isArray(v) ? v.map(walk) : (v && typeof v === 'object') ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x)])) : dec(v);
  const out = walk(j);
  fs.writeFileSync(path.join(dir, f.replace('.json', '.decoded.json')), JSON.stringify(out, null, 2));
  console.log(f, JSON.stringify(out).length);
}
