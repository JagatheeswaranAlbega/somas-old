const { chromium } = require('playwright'); const url = require('url');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1440,height:1200}});
await p.goto(url.pathToFileURL(process.argv[2]).href);
await p.evaluate(y=>{document.body.style.margin=0;scrollTo(0,y)},+process.argv[3]);await p.screenshot({path:process.argv[4]});await b.close();})();
