const fs = require('fs'), path = require('path');
const R = path.resolve(__dirname, '..');
const walk = d => fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]) : [];
const rel = f => path.relative(R, f).split(path.sep).join('/');
const store = (() => { const s = require(path.join(R, 'data/api/somasfoods.com/api/consumer/store.json')); const d = s.data || s; return Array.isArray(d) ? d[0] : d; })();
const hours = store.opening_hours && store.opening_hours.advanced || {};
const info = { name: store.name, phone: store.phone, address: [store.number, store.street, store.town, store.city, store.postcode].filter(Boolean).join(', '), lat: store.lat, lng: store.lng, cuisines: (store.cuisines || []).map(c => c.name), delivery_charge: store.delivery_charge, min_order: store.min_order, delivery_time: store.delivery_time, collection_time: store.collection_time, description: store.description, logo: store.website_logo_url || store.logo_url, banner: store.banner_url, facebook: store.facebook, rating: store.rating, total_reviews: store.total_reviews, opening_hours: hours, seo: store.seo_details, title: store.title, keywords: store.keywords };
fs.writeFileSync(path.join(R, 'data/store_info.json'), JSON.stringify(info, null, 2));

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const sec = (title, files, kind) => {
  if (!files.length) return '';
  const items = files.map(f => kind === 'video'
    ? `<figure><video src="${rel(f)}" controls preload="metadata"></video><figcaption>${esc(rel(f))}</figcaption></figure>`
    : `<figure><a href="${rel(f)}" target="_blank"><img loading="lazy" src="${rel(f)}"></a><figcaption>${esc(path.basename(f))}</figcaption></figure>`).join('');
  return `<details><summary>${esc(title)} <span>(${files.length})</span></summary><div class="grid ${kind}">${items}</div></details>`;
};
const png = d => walk(path.join(R, d)).filter(f => f.endsWith('.png')).sort();
const groups = [];
for (const prof of ['desktop', 'mobile']) {
  const all = png(`screenshots/pages/${prof}`);
  groups.push(sec(`Pages – ${prof} – full page & above-the-fold`, all.filter(f => !f.includes('__segments')), 'img'));
  groups.push(sec(`Pages – ${prof} – scroll segments (long pages)`, all.filter(f => f.includes('__segments')), 'img'));
}
groups.push(sec('UI states – desktop', png('screenshots/ui-states/desktop'), 'img'));
groups.push(sec('UI states – mobile', png('screenshots/ui-states/mobile'), 'img'));
groups.push(sec('Item popups – desktop (every item)', png('screenshots/item-popups/desktop'), 'img'));
groups.push(sec('Item popups – mobile (one per subcategory)', png('screenshots/item-popups/mobile'), 'img'));
groups.push(sec('Recordings – ordering flow', walk(path.join(R, 'recordings/flows')).filter(f => f.endsWith('.webm')), 'video'));
groups.push(sec('Recordings – desktop scroll-through', walk(path.join(R, 'recordings/desktop')).filter(f => f.endsWith('.webm')).sort(), 'video'));
groups.push(sec('Recordings – mobile scroll-through', walk(path.join(R, 'recordings/mobile')).filter(f => f.endsWith('.webm')).sort(), 'video'));
groups.push(sec('Menu images', walk(path.join(R, 'assets/menu-images')).sort(), 'img'));

const hoursRows = Object.entries(hours).map(([k, v]) => `<tr><th>${esc(k)}</th><td>${['MON','TUE','WED','THU','FRI','SAT','SUN'].map(d => esc((v[d] || ['-']).join(', '))).join('<br>')}</td></tr>`).join('');
fs.writeFileSync(path.join(R, 'index.html'), `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Somas Foods – Old site backup</title>
<style>body{font:15px/1.5 system-ui,sans-serif;margin:0 auto;max-width:1300px;padding:24px;color:#222}h1{margin:0}summary{cursor:pointer;font-weight:600;padding:10px 0;border-bottom:1px solid #ddd}summary span{color:#888;font-weight:400}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:14px;padding:14px 0}.grid.video{grid-template-columns:repeat(auto-fill,minmax(380px,1fr))}figure{margin:0}img,video{width:100%;max-height:420px;object-fit:cover;object-position:top;border:1px solid #ddd;border-radius:6px;background:#f6f6f6}figcaption{font-size:12px;color:#555;word-break:break-all}
table{border-collapse:collapse}th,td{text-align:left;vertical-align:top;padding:4px 12px 4px 0}.links a{margin-right:14px}</style></head><body>
<h1>Somas Foods – old website backup</h1><p>Captured ${new Date().toISOString().slice(0, 10)} from https://somasfoods.com/ (FoodHub platform, store 822661) before expiry.</p>
<p><b>${esc(info.name)}</b> · ${esc(info.address)} · ${esc(info.phone)} · Rating ${esc(info.rating)} (${esc(info.total_reviews)} reviews)</p>
<table>${hoursRows}</table>
<p class="links"><a href="README.md">README</a><a href="data/menu/menu_full.md">Full menu (Markdown)</a><a href="data/menu/menu_full.csv">Full menu (CSV)</a><a href="data/reviews/reviews_all.json">Reviews JSON</a><a href="data/store_info.json">Store info</a><a href="text/">Page text</a><a href="html/pages/">Rendered HTML</a></p>
${groups.join('\n')}</body></html>`);
console.log('index.html written');
