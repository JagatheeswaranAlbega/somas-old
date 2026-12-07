const { chromium, devices } = require('playwright');
const fs = require('fs'), path = require('path');
const OUT = path.resolve(__dirname, '..');
const pages = fs.readFileSync(process.argv[2], 'utf8').split(/\r?\n/).filter(Boolean);
const tag = process.argv[3] || 'pages';
const mk = d => fs.mkdirSync(d, { recursive: true });
const slug = u => { const p = new URL(u).pathname.replace(/^\/|\/$/g, ''); return p ? p.replace(/\//g, '__') : 'home'; };
const seenAssets = new Set(), apiSeen = new Set(), itemLinks = new Set();

function saveResponse(r) {
  return (async () => {
    try {
      const u = new URL(r.url()); if (r.status() !== 200) return;
      const ct = r.headers()['content-type'] || '';
      if (ct.includes('json')) {
        const key = u.hostname + u.pathname;
        if (apiSeen.has(key)) return; apiSeen.add(key);
        const f = path.join(OUT, 'data', 'api', u.hostname, u.pathname.replace(/^\//, '').replace(/\.json$/, '') + '.json');
        mk(path.dirname(f)); const body = await r.body();
        try { fs.writeFileSync(f, JSON.stringify(JSON.parse(body), null, 2)); } catch { fs.writeFileSync(f, body); }
        fs.appendFileSync(path.join(OUT, 'data', 'api', '_urls.txt'), r.url() + '\n');
        return;
      }
      if (!/image|css|javascript|font|svg|woff|video/.test(ct) && !/\.(png|jpe?g|gif|webp|svg|css|js|woff2?|ttf|otf|ico|mp4)$/i.test(u.pathname)) return;
      const key = u.hostname + u.pathname; if (seenAssets.has(key)) return; seenAssets.add(key);
      let p = u.pathname.replace(/^\//, ''); if (!p || p.endsWith('/')) p += 'index';
      const f = path.join(OUT, 'assets', u.hostname, p);
      mk(path.dirname(f)); fs.writeFileSync(f, await r.body());
    } catch (e) {}
  })();
}

async function autoScroll(page) {
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += 400) { window.scrollTo(0, y); await new Promise(r => setTimeout(r, 120)); }
    window.scrollTo(0, 0);
  });
  await page.waitForTimeout(1500);
}

async function dismiss(page) {
  for (const sel of ['button:has-text("View Menu")', 'text=View Menu', '[aria-label="close"]', '[aria-label="Close"]']) {
    const el = page.locator(sel).first();
    if (await el.isVisible().catch(() => false)) { await el.click().catch(() => {}); await page.waitForTimeout(800); return; }
  }
  await page.keyboard.press('Escape').catch(() => {});
}
(async () => {
  const browser = await chromium.launch();
  const profiles = {
    desktop: { viewport: { width: 1440, height: 900 } },
    mobile: { ...devices['iPhone 13'] },
  };
  for (const [name, opts] of Object.entries(profiles)) {
    const ctx = await browser.newContext({ ...opts, locale: 'en-GB' });
    const page = await ctx.newPage();
    const pending = []; page.on('response', r => pending.push(saveResponse(r)));
    for (const url of pages) {
      const s = slug(url);
      try {
        await page.goto(url, { waitUntil: 'load', timeout: 90000 }); await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
        await page.waitForTimeout(2500);
        const sdir = path.join(OUT, 'screenshots', tag, name); mk(sdir);
        await page.screenshot({ path: path.join(sdir, s + '__with-popup.png') });
        await dismiss(page);
        await page.screenshot({ path: path.join(sdir, s + '__above-fold.png') });
        await autoScroll(page);
        const H = await page.evaluate(() => document.documentElement.scrollHeight);
        if (H <= 14000) await page.screenshot({ path: path.join(sdir, s + '.png'), fullPage: true });
        if (H > 6000) {
          const segDir = path.join(sdir, s + '__segments'); mk(segDir);
          const vh = page.viewportSize().height; let i = 0;
          for (let y = 0; y < H; y += vh - 100) {
            await page.evaluate(y => scrollTo(0, y), y); await page.waitForTimeout(500);
            await page.screenshot({ path: path.join(segDir, String(++i).padStart(3, '0') + '.png') });
          }
          await page.evaluate(() => scrollTo(0, 0));
        }
        if (name === 'desktop') {
          mk(path.join(OUT, 'html', tag)); mk(path.join(OUT, 'text', tag));
          fs.writeFileSync(path.join(OUT, 'html', tag, s + '.html'), await page.content());
          fs.writeFileSync(path.join(OUT, 'text', tag, s + '.txt'), url + '\n' + (await page.title()) + '\n\n' + await page.evaluate(() => document.body.innerText));
          const meta = await page.evaluate(() => ({ title: document.title, metas: [...document.querySelectorAll('meta')].map(m => ({ name: m.getAttribute('name') || m.getAttribute('property'), content: m.content })).filter(m => m.name) }));
          mk(path.join(OUT, 'data', 'seo')); fs.writeFileSync(path.join(OUT, 'data', 'seo', `${tag}__${s}.json`), JSON.stringify({ url, ...meta }, null, 2));
          (await page.$$eval('a[href]', as => as.map(a => a.href))).forEach(h => { if (/\/order-now\/.+\/\d+$/.test(h)) itemLinks.add(h); });
        }
        console.log(name, 'OK', url);
      } catch (e) { console.log(name, 'FAIL', url, e.message.split('\n')[0]); }
    }
    await Promise.all(pending); await ctx.close();
  }
  fs.writeFileSync(path.join(__dirname, `itemlinks_${tag}.txt`), [...itemLinks].join('\n'));
  await browser.close();
  console.log('assets', seenAssets.size, 'api', apiSeen.size, 'items', itemLinks.size);
})();
