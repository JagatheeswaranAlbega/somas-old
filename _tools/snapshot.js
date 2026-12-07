// Saves self-contained, styled static HTML snapshots of every page (desktop + mobile).
const { chromium, devices } = require('playwright');
const fs = require('fs'), path = require('path');
const R = path.resolve(__dirname, '..');
const pages = fs.readFileSync(path.join(__dirname, process.argv[2]||'pages.txt'), 'utf8').split(/\r?\n/).filter(Boolean);
const slug = u => { const p = new URL(u).pathname.replace(/^\/|\/$/g, ''); return p ? p.replace(/\//g, '__') : 'home'; };
const slugs = new Set(pages.map(slug));
const menuImgs = new Set(fs.readdirSync(path.join(R, 'assets/menu-images')));
const https = require('https'), http = require('http');
const dl = (u, f) => new Promise(res => { (u.startsWith('https') ? https : http).get(u, { headers: { 'user-agent': 'Mozilla/5.0' } }, r => { if (r.statusCode !== 200) { r.resume(); return res(false); } fs.mkdirSync(path.dirname(f), { recursive: true }); const w = fs.createWriteStream(f); r.pipe(w); w.on('finish', () => res(true)); }).on('error', () => res(false)); });
async function fetchMissing(html) {
  const urls = new Set(html.match(/https?:\/\/[a-z0-9.-]+\/[^"'()\s<>&]*\.(png|jpe?g|gif|webp|svg|woff2?|ttf|otf|ico)/gi) || []);
  for (const u of urls) { if (/w3\.org/.test(u)) continue; const x = new URL(u); const f = path.join(R, 'assets', x.host, decodeURIComponent(x.pathname).replace(/^\//, '')); if (!fs.existsSync(f)) await dl(u, f); }
}
function rewrite(html, outDir) {
  const relTo = f => path.relative(outDir, f).split(path.sep).join('/');
  html = html.replace(/https?:\/\/([a-z0-9.-]+)(\/[^"'()\s<>]*)?/gi, (m, host, p = '/') => {
    const clean = p.split(/[?#]|&quot;|&amp;/)[0];
    if (/(^|\.)somasfoods\.com$/i.test(host)) {
      const s = clean.replace(/^\/|\/$/g, '').replace(/\//g, '__') || 'home';
      if (slugs.has(s)) return relTo(path.join(outDir, s + '.html'));
    }
    const local = path.join(R, 'assets', host, decodeURIComponent(clean).replace(/^\//, ''));
    if (clean.length > 1 && fs.existsSync(local) && fs.statSync(local).isFile()) return relTo(local);
    const base = path.basename(clean); if (menuImgs.has(base)) return relTo(path.join(R, 'assets/menu-images', base));
    return m;
  });
  return html;
}
(async () => {
  const browser = await chromium.launch();
  for (const [prof, opts] of [['desktop', { viewport: { width: 1440, height: 900 } }], ['mobile', devices['iPhone 13']]]) {
    const outDir = path.join(R, 'html', 'pages-styled', prof); fs.mkdirSync(outDir, { recursive: true });
    const ctx = await browser.newContext({ ...opts, locale: 'en-GB' }); const p = await ctx.newPage();
    for (const url of pages) {
      try {
        await p.goto(url, { waitUntil: 'load', timeout: 90000 }); await p.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {}); await p.waitForTimeout(2500);
        const v = p.locator('text=View Menu').first(); if (await v.isVisible().catch(() => false)) { await v.click().catch(() => {}); await p.waitForTimeout(800); }
        await p.evaluate(async () => { for (let y = 0; y < document.documentElement.scrollHeight; y += 500) { scrollTo(0, y); await new Promise(r => setTimeout(r, 80)); } scrollTo(0, 0); });
        await p.waitForTimeout(1200);
        const html = await p.evaluate(() => {
          let css = '';
          for (const sh of document.styleSheets) { try { for (const r of sh.cssRules) css += r.cssText + '\n'; } catch (e) { if (sh.href) css += `\n/*XO:${sh.href}*/\n`; } }
          const doc = document.documentElement.cloneNode(true);
          doc.querySelectorAll('script, iframe, noscript, link[rel="stylesheet"], style, link[rel="preload"], link[rel="modulepreload"]').forEach(e => e.remove());
          doc.querySelectorAll('img').forEach(i => { if (i.currentSrc) i.setAttribute('src', i.currentSrc); i.removeAttribute('srcset'); i.removeAttribute('loading'); });
          const st = document.createElement('style'); st.textContent = css; doc.querySelector('head').appendChild(st);
          return '<!doctype html>\n' + doc.outerHTML;
        });
        let out = html;
        for (const [ph, href] of [...html.matchAll(/\/\*XO:(.*?)\*\//g)]) {
          let text = '';
          try { const r = await p.request.get(href); text = await r.text(); } catch (e) {}
          text = text.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g, (m, q, u) => u.startsWith('data:') ? m : `url("${new URL(u, href).href}")`);
          out = out.split(ph).join(`/* inlined from ${href} */\n` + text);
        }
        const html2 = out;
        await fetchMissing(html2); fs.writeFileSync(path.join(outDir, slug(url) + '.html'), rewrite(html2, outDir));
        console.log(prof, 'snap', url);
      } catch (e) { console.log(prof, 'FAIL', url, e.message.split('\n')[0]); }
    }
    await ctx.close();
  }
  await browser.close();
})();
