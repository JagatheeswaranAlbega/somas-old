// Records every response the site makes into ../archive so it can be replayed offline.
const { chromium, devices } = require('playwright');
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { keyOf, looseKeyOf } = require('./archive_lib');
const A = path.resolve(__dirname, '..', 'archive'); fs.mkdirSync(path.join(A, 'bodies'), { recursive: true });
const idxFile = path.join(A, 'index.json');
const index = fs.existsSync(idxFile) ? JSON.parse(fs.readFileSync(idxFile)) : { exact: {}, loose: {} };
const pages = fs.readFileSync(path.join(__dirname, 'pages.txt'), 'utf8').split(/\r?\n/).filter(Boolean);
const menu = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../data/menu/menu_friday.decoded.json'))).data.flat();
let saved = 0;
async function save(resp) {
  try {
    const req = resp.request(); const method = req.method(); const url = resp.url();
    if (url.startsWith('data:') || url.startsWith('blob:')) return;
    const status = resp.status(); if (status >= 300 && status < 400) return;
    const body = await resp.body().catch(() => null); if (body == null) return;
    const h = resp.headers(); const sha = crypto.createHash('sha1').update(body).digest('hex');
    const f = path.join(A, 'bodies', sha); if (!fs.existsSync(f)) fs.writeFileSync(f, body);
    const rec = { url, status, body: sha, headers: { 'content-type': h['content-type'] || '' }, type: req.resourceType() };
    const k = keyOf(method, url); if (!index.exact[k] || status === 200) index.exact[k] = rec;
    const lk = looseKeyOf(method, url); if (!index.loose[lk] || status === 200) index.loose[lk] = rec;
    saved++;
  } catch (e) {}
}
const flush = () => fs.writeFileSync(idxFile, JSON.stringify(index));
async function dismiss(p) { const v = p.locator('text=View Menu').first(); if (await v.isVisible().catch(() => false)) { await v.click().catch(() => {}); await p.waitForTimeout(800); } }
async function scroll(p) { const vp = p.viewportSize(); await p.mouse.move(vp.width / 2, vp.height / 2); for (let i = 0; i < 200; i++) { const before = await p.evaluate(() => scrollY); await p.mouse.wheel(0, vp.height * .8); await p.waitForTimeout(150); if (i > 5 && (await p.evaluate(() => scrollY)) === before && i % 1 === 0) { if (++p._still > 4) break; } else p._still = 0; } }
(async () => {
  const browser = await chromium.launch();
  for (const [prof, opts] of [['desktop', { viewport: { width: 1440, height: 900 } }], ['mobile', devices['iPhone 13']]]) {
    const ctx = await browser.newContext({ ...opts, locale: 'en-GB', serviceWorkers: 'block' });
    const p = await ctx.newPage(); const pend = []; p.on('response', r => pend.push(save(r)));
    for (const url of [...pages, 'https://somasfoods.com/basket', 'https://somasfoods.com/orderHistory', 'https://somasfoods.com/social-login', 'https://somasfoods.com/menu']) {
      try { await p.goto(url, { waitUntil: 'load', timeout: 90000 }); await p.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {}); await p.waitForTimeout(2000); await dismiss(p); p._still = 0; await scroll(p); console.log(prof, 'page', url); }
      catch (e) { console.log(prof, 'FAIL', url, e.message.split('\n')[0]); }
    }
    // interactions: open item popups (one per subcategory), more menu, offers, search, add to basket
    try {
      await p.goto('https://somasfoods.com/', { waitUntil: 'load' }); await p.waitForTimeout(4000); await dismiss(p);
      for (const t of ['More', 'Get a Free Gift', 'Info']) { const l = p.getByText(t, { exact: true }).filter({ visible: true }).first(); if (await l.count()) { await l.click({ timeout: 4000 }).catch(() => {}); await p.waitForTimeout(1500); await p.keyboard.press('Escape'); } }
      await p.goto('https://somasfoods.com/', { waitUntil: 'load' }); await p.waitForTimeout(4000); await dismiss(p);
      for (const c of menu) for (const s of c.subcat || []) { const it = (s.item || [])[0]; if (!it) continue;
        const loc = p.getByText(it.name, { exact: true }).filter({ visible: true }).last();
        for (let i = 0; i < 40 && !(await loc.count()); i++) { await p.mouse.wheel(0, 600); await p.waitForTimeout(200); }
        if (await loc.count()) { await loc.click({ timeout: 4000 }).catch(() => {}); await p.waitForTimeout(1500); const x = p.locator('[data-testid$="item_modal_close_icon"]').first(); if (await x.isVisible().catch(() => false)) await x.click().catch(() => {}); await p.waitForTimeout(400); }
      }
      await p.goto('https://somasfoods.com/order-now/pizzas', { waitUntil: 'load' }); await p.waitForTimeout(4000); await dismiss(p);
      await p.getByText('15" Margherita Pizza', { exact: true }).filter({ visible: true }).last().click(); await p.waitForTimeout(1500);
      await p.getByText(/^ADD/).filter({ visible: true }).first().click(); await p.waitForTimeout(2000);
      await p.getByText('BASKET', { exact: true }).filter({ visible: true }).first().click().catch(() => {}); await p.waitForTimeout(8000);
      console.log(prof, 'interactions done');
    } catch (e) { console.log(prof, 'interaction FAIL', e.message.split('\n')[0]); }
    await Promise.all(pend); flush(); await ctx.close();
  }
  // make sure every menu image is archived
  const ctx = await browser.newContext(); const p = await ctx.newPage();
  const imgs = new Set(); for (const c of menu) { if (c.image) imgs.add(c.image); for (const s of c.subcat || []) { if (s.image) imgs.add(s.image); for (const i of s.item || []) if (i.image) imgs.add(i.image); } }
  for (const u of imgs) { if (index.exact[keyOf('GET', u)]) continue; try { const r = await p.request.get(u); const b = await r.body(); const sha = crypto.createHash('sha1').update(b).digest('hex'); fs.writeFileSync(path.join(A, 'bodies', sha), b); const rec = { url: u, status: r.status(), body: sha, headers: { 'content-type': r.headers()['content-type'] || '' }, type: 'image' }; index.exact[keyOf('GET', u)] = rec; index.loose[looseKeyOf('GET', u)] = rec; } catch {} }
  flush(); await browser.close();
  console.log('saved responses', saved, 'keys', Object.keys(index.exact).length);
})();
