const { chromium } = require('playwright');
const S = process.argv[2], DIST = S + '/build/geometry-studio-dist';
const W = +(process.argv[3] || 1440), H = +(process.argv[4] || 900), OUT = process.argv[5] || S + '/shots/layout.png', THEME = process.argv[6] || 'light';
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, colorScheme: THEME });
  await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
  await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
  const p = await ctx.newPage();
  await p.goto('file://' + DIST + '/index.html'); await sleep(900);
  await p.screenshot({ path: OUT });
  const g = await p.evaluate(() => { const r = e => { const b = document.querySelector(e).getBoundingClientRect(); return [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)] }; return { main: r('main'), left: r('#left'), stage: r('#stage'), right: r('#right') } });
  console.log(JSON.stringify(g));
  await b.close();
})();
