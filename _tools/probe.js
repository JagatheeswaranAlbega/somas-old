const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  const apis = [];
  p.on('response', r => { const ct = r.headers()['content-type']||''; if (ct.includes('json')) apis.push(r.status()+' '+r.url()); });
  await p.goto(process.argv[2], { waitUntil: 'networkidle', timeout: 90000 });
  await p.waitForTimeout(3000);
  const links = await p.$$eval('a[href]', as => [...new Set(as.map(a => a.href))]);
  console.log('TITLE', await p.title());
  console.log('HEIGHT', await p.evaluate(() => document.body.scrollHeight));
  console.log('LINKS\n' + links.join('\n'));
  console.log('APIS\n' + apis.join('\n'));
  await b.close();
})();
