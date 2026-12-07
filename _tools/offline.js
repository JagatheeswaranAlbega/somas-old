// Opens the archived somasfoods.com in a real browser window, fully offline.
// Usage: node offline.js [desktop|mobile] [start-url]
const { chromium, devices } = require('playwright');
const fs = require('fs'), path = require('path');
const { keyOf, looseKeyOf } = require('./archive_lib');
const A = path.resolve(__dirname, '..', 'archive');
const index = JSON.parse(fs.readFileSync(path.join(A, 'index.json')));
const prof = process.argv[2] || 'desktop';
const start = process.argv[3] || 'https://somasfoods.com/';
const missLog = path.join(__dirname, 'offline_misses.log'); fs.writeFileSync(missLog, '');
const homeDoc = index.exact[keyOf('GET', 'https://somasfoods.com/')];
(async () => {
  let browser;
  try { browser = await chromium.launch({ channel: 'chrome', headless: false }); } catch { browser = await chromium.launch({ headless: false }); }
  const opts = prof === 'mobile' ? { ...devices['iPhone 13'] } : { viewport: null };
  const ctx = await browser.newContext({ ...opts, locale: 'en-GB', serviceWorkers: 'block' });
  await ctx.route('**/*', async route => {
    const req = route.request(); const url = req.url(); const m = req.method();
    if (url.startsWith('data:') || url.startsWith('blob:')) return route.continue();
    let rec = index.exact[keyOf(m, url)] || index.loose[looseKeyOf(m, url)];
    if (!rec && m !== 'GET') rec = index.exact[keyOf('GET', url)] || index.loose[looseKeyOf('GET', url)];
    if (!rec && req.resourceType() === 'document' && new URL(url).host.endsWith('somasfoods.com')) rec = homeDoc; // SPA fallback
    if (!rec) {
      fs.appendFileSync(missLog, `${m} ${url}\n`);
      if (m !== 'GET') return route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
      return route.fulfill({ status: 404, body: '' });
    }
    route.fulfill({ status: rec.status, headers: { ...rec.headers, 'access-control-allow-origin': '*' }, body: fs.readFileSync(path.join(A, 'bodies', rec.body)) });
  });
  const page = await ctx.newPage(); await page.goto(start);
  console.log('Offline site open (' + prof + '). Close the browser window to exit.');
  browser.on('disconnected', () => process.exit(0));
  ctx.on('close', () => process.exit(0));
})();
