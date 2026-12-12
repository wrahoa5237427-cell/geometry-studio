const { chromium } = require('playwright');
const S = process.argv[2], DIST = S + '/build/geometry-studio-dist';
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
  await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
  const p = await ctx.newPage();
  await p.goto('file://' + DIST + '/index.html'); await sleep(800);
  await p.evaluate(() => GSLib.open()); await sleep(400);
  await p.fill('#libq', 'họ đường'); await sleep(300);
  await p.screenshot({ path: S + '/shots/fam-lib2.png', clip: { x: 200, y: 60, width: 660, height: 420 } });
  const txt = await p.evaluate(() => [...document.querySelectorAll('#lib [data-id], #lib .lcard')].slice(0, 6).map(e => e.textContent.trim().replace(/\s+/g, ' ').slice(0, 200)));
  console.log(JSON.stringify(txt, null, 1));
  await b.close();
})();
