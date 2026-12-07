const fs = require('fs'), path = require('path'), https = require('https');
const dir = path.resolve(process.argv[2]); const days = ['monday','tuesday','wednesday','thursday','friday','saturday','sunday'];
const cats = new Map();
for (const d of days) for (const c of JSON.parse(fs.readFileSync(path.join(dir, `menu_${d}.decoded.json`))).data.flat()) {
  if (!cats.has(c.id)) cats.set(c.id, { ...c, subcatMap: new Map() });
  const C = cats.get(c.id);
  for (const s of c.subcat || []) { if (!C.subcatMap.has(s.id)) C.subcatMap.set(s.id, { ...s, itemMap: new Map() }); const S = C.subcatMap.get(s.id); for (const i of s.item || []) S.itemMap.set(i.id, i); }
}
const q = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
const rows = [['category','category_description','subcategory','subcategory_description','item_id','item','item_description','price','delivery','collection','days','image','url'].join(',')];
let md = '# Somas Foods — Full Menu (backup ' + new Date().toISOString().slice(0,10) + ')\n\nSource: somasfoods.com (FoodHub store 822661)\n\n';
const images = new Set();
const slugify = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
for (const C of [...cats.values()].sort((a,b)=>a.pos-b.pos)) {
  md += `## ${C.name}\n\n${C.description ? C.description.replace(/\\"/g,'"') + '\n\n' : ''}`;
  for (const S of [...C.subcatMap.values()].sort((a,b)=>a.pos-b.pos)) {
    md += `### ${S.name}\n${S.description ? '\n_' + S.description + '_\n' : ''}\n| Item | Price | Description |\n|---|---|---|\n`;
    if (S.image) images.add(S.image);
    for (const i of [...S.itemMap.values()].sort((a,b)=>a.pos-b.pos)) {
      const avail = days.filter(d => i[d] == 1).map(d=>d.slice(0,3)).join(' ');
      if (i.image) images.add(i.image);
      md += `| ${i.name} | £${i.price} | ${(i.description||'').replace(/\|/g,'/').replace(/\n/g,' ')} |\n`;
      rows.push([C.name, C.description, S.name, S.description, i.id, i.name, i.description, i.price, i.delivery, i.collection, avail, i.image, `https://somasfoods.com/order-now/${slugify(C.name)}/${slugify(S.name)}/${slugify(i.name)}/${i.id}`].map(q).join(','));
    }
    md += '\n';
  }
}
fs.writeFileSync(path.join(dir, 'menu_full.csv'), '﻿' + rows.join('\n'));
fs.writeFileSync(path.join(dir, 'menu_full.md'), md);
console.log('categories', cats.size, 'items', rows.length - 1, 'images', images.size);
const imgDir = path.resolve(dir, '..', '..', 'assets', 'menu-images'); fs.mkdirSync(imgDir, { recursive: true });
const get = (u, f) => new Promise(res => https.get(u, r => { if (r.statusCode !== 200) { r.resume(); return res(false); } const w = fs.createWriteStream(f); r.pipe(w); w.on('finish', () => res(true)); }).on('error', () => res(false)));
(async () => { let n = 0; for (const u of images) { const base = path.basename(new URL(u).pathname); const f = path.join(imgDir, base); if (!fs.existsSync(f) && await get(u, f)) n++; const big = u.replace(/_500(\.\w+)$/, '$1'); if (big !== u) await get(big, path.join(imgDir, 'fullsize_' + path.basename(new URL(big).pathname))); } console.log('downloaded', n); })();
