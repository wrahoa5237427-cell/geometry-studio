const { chromium } = require('playwright');
const S = process.argv[2];
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch();
  for (const [tag, path] of [['orig','src_zip/geometry-studio-dist/index.html'],['mine','build/geometry-studio-dist/index.html']]) {
    const ctx = await b.newContext({ viewport:{width:1600,height:900} });
    await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType:'text/css', body:'' }));
    await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
    const p = await ctx.newPage();
    await p.goto('file://'+S+'/'+path); await sleep(600);
    const vis = () => p.evaluate(() => { const k=document.querySelector('#kb'); return { cls:k.className, h:k.offsetHeight, display:getComputedStyle(k).display, empty:k.innerHTML==='' } });
    console.log(tag,'initial', JSON.stringify(await vis()));
    await p.click('#akb'); await sleep(150); console.log(tag,'after open', JSON.stringify(await vis()));
    await p.click('#akb'); await sleep(150); console.log(tag,'after 2nd click (should be closed)', JSON.stringify(await vis()));
    await ctx.close();
  }
  await b.close();
})();
