const { chromium, devices } = require('playwright'); const path = require('path');
const OUT = path.resolve(__dirname, '..', 'screenshots', 'ui-states');
(async () => { const b = await chromium.launch();
  for (const [prof, opts] of [['desktop', { viewport: { width: 1440, height: 900 } }], ['mobile', devices['iPhone 13']]]) {
    const ctx = await b.newContext({ ...opts, locale: 'en-GB' }); const p = await ctx.newPage();
    try {
      await p.goto('https://somasfoods.com/order-now/pizzas', { waitUntil: 'load' }); await p.waitForTimeout(5000);
      await p.locator('text=View Menu').first().click({ timeout: 3000 }).catch(() => {}); await p.waitForTimeout(1000);
      await p.getByText('15" Margherita Pizza', { exact: true }).filter({ visible: true }).last().click(); await p.waitForTimeout(2000);
      await p.getByText(/^ADD/).filter({ visible: true }).first().click(); await p.waitForTimeout(2000);
      await p.getByText('BASKET', { exact: true }).filter({ visible: true }).first().click(); await p.waitForTimeout(9000);
      await p.screenshot({ path: path.join(OUT, prof, '10-basket-open.png') });
      await p.screenshot({ path: path.join(OUT, prof, '10b-basket-full.png'), fullPage: true });
      const c = p.getByText(/checkout|proceed|continue|place order/i).filter({ visible: true }).first();
      if (await c.count()) { await c.click(); await p.waitForTimeout(8000); await p.screenshot({ path: path.join(OUT, prof, '11-checkout.png') }); }
      console.log(prof, 'ok', p.url());
    } catch (e) { console.log(prof, 'fail', e.message.split('\n')[0]); }
    await ctx.close(); }
  await b.close(); })();
