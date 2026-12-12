const { chromium } = require('playwright');
const S = process.argv[2], scheme = process.argv[3] || 'light';
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: scheme, deviceScaleFactor: 1 });
  await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType: 'text/css', body: [400,500,700].map(x=>`@font-face{font-family:'Roboto';font-weight:${x};src:local('FreeSans${x===700?' Bold':''}'),local('FreeSans')}`).join('') }));
  await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
  const p = await ctx.newPage(); const errs=[]; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + S + '/build/geometry-studio-dist/index.html'); await sleep(600);
  const m = await p.$$('#modules .mod'); await m[2].click(); await sleep(800);
  await p.screenshot({ path: S + `/shots2/table-${scheme}.png` });
  console.log('errs', errs);
  await b.close();
})();
