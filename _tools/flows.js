const { chromium, devices } = require('playwright');
const fs = require('fs'), path = require('path');
const OUT = path.resolve(__dirname, '..'); const mk = d => fs.mkdirSync(d, { recursive: true });
const days = JSON.parse(fs.readFileSync(path.join(OUT, 'data/menu/menu_friday.decoded.json'))).data.flat();
const items = []; for (const c of days) for (const s of c.subcat || []) (s.item || []).forEach((i, k) => items.push({ cat: c.name, sub: s.name, name: i.name, id: i.id, firstOfSub: k === 0 }));
const LIMIT = +(process.argv[2] || 9999);
const fname = s => s.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase();

async function openHome(page) {
  await page.goto('https://somasfoods.com/', { waitUntil: 'load', timeout: 90000 });
  await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {}); await page.waitForTimeout(2500);
  const v = page.locator('text=View Menu').first(); if (await v.isVisible().catch(() => false)) { await v.click(); await page.waitForTimeout(1000); }
}
async function findItem(page, name) {
  const loc = page.getByText(name, { exact: true }).filter({ visible: true }).last();
  for (let i = 0; i < 120; i++) {
    if (await loc.count()) { await loc.scrollIntoViewIfNeeded({ timeout: 5000 }); return loc; }
    const vp = page.viewportSize(); await page.mouse.move(vp.width / 2, vp.height / 2); await page.mouse.wheel(0, vp.height * .7); await page.waitForTimeout(300);
  }
  throw new Error('item not found: ' + name);
}
async function findModal(page) {
  return page.evaluateHandle(() => { let n = document.querySelector('[data-testid$="item_detail_modal_header"]');
    while (n && n.parentElement && n.getBoundingClientRect().height < Math.min(innerHeight * .75, 700)) n = n.parentElement; return n; });
}
async function closeModal(page) {
  const x = page.locator('[data-testid$="item_modal_close_icon"]').first();
  if (await x.isVisible().catch(() => false)) { await x.click(); await page.waitForTimeout(700); }
  if (await x.isVisible().catch(() => false)) { await page.keyboard.press('Escape'); await page.waitForTimeout(700); }
  if (await x.isVisible().catch(() => false)) throw new Error('modal did not close');
}

async function itemModals(browser, profile, opts, onlyFirst) {
  const ctx = await browser.newContext({ ...opts, locale: 'en-GB' }); const page = await ctx.newPage();
  const dir = path.join(OUT, 'screenshots', 'item-popups', profile); mk(dir); const tdir = path.join(OUT, 'text', 'item-popups'); mk(tdir);
  await openHome(page); let n = 0;
  for (const it of items.filter(i => !onlyFirst || i.firstOfSub).slice(0, LIMIT)) {
    const base = `${fname(it.cat)}__${fname(it.name)}__${it.id}`;
    for (let attempt = 0; attempt < 2; attempt++) {
    if (profile === 'mobile') { await page.goto('https://somasfoods.com/order-now/' + it.cat.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''), { waitUntil: 'load' }); await page.waitForTimeout(4000); const v = page.locator('text=View Menu').first(); if (await v.isVisible().catch(() => false)) { await v.click(); await page.waitForTimeout(1500); } }
    else if (attempt > 0) await openHome(page);
    try {
      const loc = await findItem(page, it.name); await loc.click({ timeout: 8000 }); await page.waitForTimeout(1800);
      await page.screenshot({ path: path.join(dir, base + '.png') });
      const modal = await findModal(page);
      if (profile === 'desktop') fs.writeFileSync(path.join(tdir, base + '.txt'), `${it.cat} > ${it.sub} > ${it.name} (${it.id})\n\n` + await modal.evaluate(m => m ? m.innerText : ''));
      // scroll inner option list to capture all options
      for (let k = 2; k <= 8; k++) {
        const moved = await modal.evaluate(m => { if (!m) return false; const sc = [...m.querySelectorAll('*')].filter(e => e.scrollHeight > e.clientHeight + 20 && /auto|scroll/.test(getComputedStyle(e).overflowY)); const e = sc[0]; if (!e) return false; const b = e.scrollTop; e.scrollTop += e.clientHeight - 60; return e.scrollTop > b; });
        if (!moved) break; await page.waitForTimeout(400); await page.screenshot({ path: path.join(dir, `${base}__${k}.png`) });
      }
      await closeModal(page); n++;
      console.log(profile, 'ITEM', it.name); break;
    } catch (e) { console.log(profile, attempt ? 'ITEMFAIL' : 'retry', it.name, e.message.split('\n')[0]); await page.screenshot({ path: path.join(OUT, '_tools', 'fail_' + profile + '.png') }).catch(() => {}); }
    }
  }
  await ctx.close(); return n;
}

async function orderFlow(browser, profile, opts) {
  const vdir = path.join(OUT, 'recordings', 'flows'); mk(vdir); const sdir = path.join(OUT, 'screenshots', 'ui-states', profile); mk(sdir);
  const size = opts.viewport; const ctx = await browser.newContext({ ...opts, locale: 'en-GB', recordVideo: { dir: vdir, size } }); const page = await ctx.newPage();
  const step = async (n, fn) => { try { await fn(); } catch (e) { console.log(profile, 'STEPFAIL', n, e.message.split('\n')[0]); await page.keyboard.press('Escape').catch(()=>{}); } };
  const shot = async n => { await page.waitForTimeout(1200); await page.screenshot({ path: path.join(sdir, n + '.png') }); };
  const reload = async () => { await page.goto('https://somasfoods.com/', { waitUntil: 'load' }); await page.waitForTimeout(4500); await page.locator('text=View Menu').first().click({ timeout: 3000 }).catch(() => {}); await page.waitForTimeout(800); };
  await step('open', async () => { await page.goto('https://somasfoods.com/', { waitUntil: 'load' }); await page.waitForTimeout(5000); await shot('01-store-closed-popup'); await page.locator('text=View Menu').first().click({ timeout: 3000 }).catch(() => {}); await shot('02-home'); });
  await step('more', async () => { const more = page.getByText('More', { exact: true }).filter({ visible: true }).first(); await more.click({ timeout: 5000 }); await shot('03-more-menu'); });
  await reload();
  await step('gift', async () => { await page.getByText('Get a Free Gift').filter({ visible: true }).first().click({ timeout: 5000 }); await shot('04-free-gift-offer'); });
  await reload();
  await step('cat', async () => { if (size.width < 800) { await page.getByText('Menu', { exact: true }).filter({ visible: true }).first().click({ timeout: 5000 }); await shot('05a-mobile-category-menu'); }
    await page.getByText('BURGERS', { exact: true }).filter({ visible: true }).first().click({ timeout: 5000 }); await shot('05-category-burgers'); });
  await reload();
  await step('item', async () => { const loc = await findItem(page, '12" Margherita Pizza'); await loc.click({ timeout: 5000 }); await shot('06-item-popup');
    for (const t of ['Mushroom', 'Onion']) await page.getByText(t, { exact: true }).filter({ visible: true }).first().click({ timeout: 3000 }).catch(() => {});
    await shot('07-item-options-selected');
    await page.getByText(/^ADD/).filter({ visible: true }).first().click({ timeout: 5000 }); await shot('08-after-add'); });
  await step('basket', async () => { await page.evaluate(() => scrollTo(0, 0)); await shot('09-page-with-basket');
    const b = page.getByText(/view basket|basket|cart|view order/i).filter({ visible: true }).first(); await b.click({ timeout: 5000 }); await shot('10-basket-open'); });
  await step('checkout', async () => { await page.getByText(/checkout|proceed|continue/i).filter({ visible: true }).first().click({ timeout: 5000 }); await page.waitForTimeout(3000); await shot('11-checkout'); });
  await reload();
  await step('search', async () => { const s = page.locator('input[type="search"], input[placeholder*="earch"]').filter({ visible: true }).first();
    if (!(await s.isVisible().catch(() => false))) { await page.mouse.click(size.width > 800 ? 1405 : size.width - 30, size.width > 800 ? 92 : 35); await page.waitForTimeout(1000); }
    await shot('12-search-open'); await page.keyboard.type('chicken', { delay: 120 }); await shot('13-search-chicken'); });
  const v = page.video(); await ctx.close(); const t = path.join(vdir, `order-flow-${profile}.webm`); if (fs.existsSync(t)) fs.unlinkSync(t); await v.saveAs(t); await v.delete();
  console.log(profile, 'FLOW done');
}

(async () => {
  const browser = await chromium.launch(); const mode = process.argv[3] || 'all';
  const D = { viewport: { width: 1440, height: 900 } }, M = { ...devices['iPhone 13'] };
  if (mode !== 'items') { await orderFlow(browser, 'desktop', D); await orderFlow(browser, 'mobile', M); }
  if (mode !== 'flow') { console.log('desktop items', await itemModals(browser, 'desktop', D, false)); console.log('mobile items', await itemModals(browser, 'mobile', M, true)); }
  await browser.close();
})();
