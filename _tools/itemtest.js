const { chromium } = require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1440,height:900}});
await p.goto('https://somasfoods.com/',{waitUntil:'load'});await p.waitForTimeout(5000);
await p.locator('text=View Menu').first().click().catch(()=>{});await p.waitForTimeout(1000);
await p.locator('text=12" Margherita Pizza').first().click();await p.waitForTimeout(3000);
await p.screenshot({path:'itemtest.png'});
const btns = await p.$$eval('button', bs=>bs.filter(b=>b.offsetParent).map(b=>b.innerText.trim()).filter(Boolean));
console.log(btns.join(' | '));await b.close();})();
