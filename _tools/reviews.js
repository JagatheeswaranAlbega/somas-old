const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const OUT = path.resolve(__dirname, '..', 'data', 'reviews');
(async () => { const b = await chromium.launch(); const p = await b.newPage();
  let req; p.on('request', r => { if (r.url().includes('/api/consumer/reviews?')) req = req || r; });
  await p.goto('https://somasfoods.com/review', { waitUntil: 'load' }); await p.waitForTimeout(8000);
  if (!req) { console.log('no review request seen'); return b.close(); }
  const h = Object.fromEntries(Object.entries(await req.allHeaders()).filter(([k]) => !k.startsWith(':') && k !== 'accept-encoding')); const all = [];
  for (let n = 1; n <= 10; n++) {
    const u = req.url().replace(/page=\d+/, 'page=' + n).replace(/limit=\d+/, 'limit=20');
    const r = await p.request.get(u, { headers: h }); const j = await r.json();
    fs.writeFileSync(path.join(OUT, `reviews_page${n}.json`), JSON.stringify(j, null, 2));
    const rows = j.data || j.reviews || (j.data && j.data.data) || []; const arr = Array.isArray(rows) ? rows : (rows.data || []);
    console.log('page', n, r.status(), arr.length); if (!arr.length) { fs.unlinkSync(path.join(OUT, `reviews_page${n}.json`)); break; } all.push(...arr);
  }
  fs.writeFileSync(path.join(OUT, 'reviews_all.json'), JSON.stringify(all, null, 2)); console.log('total', all.length); await b.close(); })();
