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
    await p.click('#algt'); await sleep(300);
    const r = await p.evaluate(() => ({
      stage: document.querySelector('#stage').getBoundingClientRect().width,
      right: document.querySelector('#right').getBoundingClientRect().width,
      cols: getComputedStyle(document.querySelector('main')).gridTemplateColumns
    }));
    console.log(tag, JSON.stringify(r));
    await p.screenshot({ path: S+`/shots/repro-${tag}.png` });
    // focus bug
    await p.click('#algt'); await sleep(200);
    await p.click('#ain'); await p.keyboard.type('Foo(1'); 
    await p.mouse.click(900, 500); await sleep(200);
    const f = await p.evaluate(() => document.activeElement && (document.activeElement.id || document.activeElement.tagName));
    console.log(tag, 'after canvas click, activeElement =', f);
    await p.click('#akb'); await sleep(200);
    await p.mouse.click(900, 500); await sleep(200);
    const kb = await p.evaluate(() => ({ kbVisible: !!document.querySelector('#kb') && document.querySelector('#kb').offsetHeight>0, active: document.activeElement.id||document.activeElement.tagName }));
    console.log(tag, 'keyboard open, after canvas click:', JSON.stringify(kb));
    await ctx.close();
  }
  await b.close();
})();
