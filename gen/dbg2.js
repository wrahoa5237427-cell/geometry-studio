const { chromium } = require('playwright');
const S = process.argv[2];
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 3 });
  await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
  await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
  const p = await ctx.newPage();
  await p.goto('file://' + S + '/build/geometry-studio-dist/index.html'); await sleep(700);
  const info = await p.evaluate(() => {
    const bt = document.querySelector('#cmd .i-btn');
    const cs = getComputedStyle(bt), b = getComputedStyle(bt, '::before');
    return {
      rect: JSON.stringify(bt.getBoundingClientRect()),
      display: cs.display, fontSize: cs.fontSize, color: cs.color, bg: cs.backgroundColor, w: cs.width, h: cs.height, pos: cs.position,
      before: { content: b.content, display: b.display, w: b.width, h: b.height, bg: b.backgroundColor, mask: b.webkitMaskImage.slice(0, 60), maskSize: b.webkitMaskSize, maskRepeat: b.webkitMaskRepeat }
    };
  });
  console.log(JSON.stringify(info, null, 1));
  const el = await p.$('#cmd .i-btn');
  await el.screenshot({ path: S + '/shots/dbg-ibtn.png' });
  await b.close();
})();
