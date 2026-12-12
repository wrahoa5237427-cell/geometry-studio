const { chromium } = require('playwright');
const S = process.argv[2], DIST = S + '/build/geometry-studio-dist';
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1200, height: 800 } });
  await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
  await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
  const p = await ctx.newPage();
  await p.goto('file://' + DIST + '/index.html'); await sleep(900);
  const r = await p.evaluate(() => {
    const a = tzGenerate({ ...TZ, wrap: 'tikz' });
    byId(1).s.tl = [-13.3, 0.1]; byId(3).s.lm = [0, 1.25];
    const b2 = tzGenerate({ ...TZ, wrap: 'tikz' });
    return { l1: a.split('\n').filter(l => /\{\$[ABC]\$\}/.test(l)), l2: b2.split('\n').filter(l => /\{\$[ABC]\$\}/.test(l)) };
  });
  console.log(JSON.stringify(r, null, 1));
  await b.close();
})();
