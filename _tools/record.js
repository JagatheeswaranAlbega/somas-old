const { chromium, devices } = require('playwright');
const fs = require('fs'), path = require('path');
const OUT = path.resolve(__dirname, '..', 'recordings');
const pages = fs.readFileSync(process.argv[2], 'utf8').split(/\r?\n/).filter(Boolean);
const slug = u => { const p = new URL(u).pathname.replace(/^\/|\/$/g, ''); return p ? p.replace(/\//g, '__') : 'home'; };
(async () => {
  const browser = await chromium.launch();
  const profiles = {
    desktop: { viewport: { width: 1440, height: 900 }, size: { width: 1440, height: 900 } },
    mobile: { ...devices['iPhone 13'], size: { width: 390, height: 844 } },
  };
  for (const [name, { size, ...opts }] of Object.entries(profiles)) {
    const dir = path.join(OUT, name); fs.mkdirSync(dir, { recursive: true });
    for (const url of pages) {
      const ctx = await browser.newContext({ ...opts, locale: 'en-GB', recordVideo: { dir, size } });
      const page = await ctx.newPage();
      try {
        await page.goto(url, { waitUntil: 'load', timeout: 90000 }); await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
        await page.waitForTimeout(2500);
        for (const sel of ['button:has-text("View Menu")', 'text=View Menu']) { const el = page.locator(sel).first(); if (await el.isVisible().catch(() => false)) { await page.waitForTimeout(1200); await el.click().catch(() => {}); await page.waitForTimeout(1000); break; } }
        await page.evaluate(async () => {
          const H = () => document.body.scrollHeight - innerHeight;
          const step = Math.max(6, Math.round(H() / 1500)); // cap length ~ 25s
          for (let y = 0; y <= H(); y += step) { scrollTo(0, y); await new Promise(r => setTimeout(r, 16)); }
        });
        await page.waitForTimeout(1500);
      } catch (e) { console.log(name, 'FAIL', url, e.message.split('\n')[0]); }
      const v = page.video(); await ctx.close();
      const target = path.join(dir, slug(url) + '.webm');
      if (fs.existsSync(target)) fs.unlinkSync(target);
      await v.saveAs(target); await v.delete();
      console.log(name, 'REC', url);
    }
  }
  await browser.close();
})();
