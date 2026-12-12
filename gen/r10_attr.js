const { chromium } = require('playwright');
const S = process.argv[2], DIST = S + '/build/geometry-studio-dist';
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1400, height: 900 } });
  await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
  await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
  const p = await ctx.newPage();
  await p.goto('file://' + DIST + '/index.html'); await sleep(900);
  await p.evaluate(() => TZX.ready());
  await p.click('#exportBtn'); await sleep(400);
  const r = await p.evaluate(() => ({
    attrs: [...document.querySelectorAll('#tzpv .tzn')].map(g => g.getAttribute('data-lm')),
    lm: JSON.stringify(window.__TZ_LM),
  }));
  console.log(JSON.stringify(r, null, 1));
  await b.close();
})();
