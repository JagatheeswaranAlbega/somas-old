const { chromium } = require('playwright'); const url = require('url'); const path = require('path');
(async () => { const b = await chromium.launch(); const c = await b.newContext({ viewport: { width: 1440, height: 900 } });
  await c.route(/^https?:/, r => r.abort()); const p = await c.newPage();
  await p.goto(url.pathToFileURL(path.resolve(process.argv[2])).href); await p.waitForTimeout(1500);
  await p.screenshot({ path: process.argv[3] }); await b.close(); })();
