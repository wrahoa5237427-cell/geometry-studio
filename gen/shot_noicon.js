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
  await p.click('#tools .tgw[data-g="Công cụ bổ sung"] .tg'); await sleep(300);
  await p.screenshot({ path: S + '/shots/noicon-pop.png', clip: { x: 0, y: 0, width: 1440, height: 520 } });
  await p.click('#tools .tgw[data-g="Công cụ bổ sung"] .tool[data-t="XNine"]'); await sleep(300);
  await p.screenshot({ path: S + '/shots/noicon-ribbon.png', clip: { x: 0, y: 0, width: 1440, height: 130 } });
  await p.evaluate(() => GSLib.open()); await sleep(400);
  await p.screenshot({ path: S + '/shots/noicon-lib.png' });
  await b.close();
})();
