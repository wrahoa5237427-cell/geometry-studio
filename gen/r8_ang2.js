const { chromium } = require('playwright');
const S = process.argv[2], DIST = S + '/build/geometry-studio-dist';
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1000, height: 700 }, deviceScaleFactor: 3 });
  await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
  await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + DIST + '/index.html'); await sleep(900);
  await p.evaluate(() => { [[0, 0], [0.45, 0], [0.12, 0.3]].forEach((q, i) => { byId(i + 1).a = q; }); recompute(); G.view.s = 100; G.view.ox = 440; G.view.oy = 380; commit(); });
  await sleep(300);
  const info = await p.evaluate(() => [...document.querySelectorAll('#cv path[fill="none"]')].map(x => x.getAttribute('d')).filter(d => /A/.test(d)).map(d => d.slice(0, 80)));
  console.log(JSON.stringify(info), JSON.stringify(errs));
  await p.screenshot({ path: S + '/shots/r8-ang-short.png', clip: { x: 360, y: 280, width: 200, height: 130 } });
  await b.close();
})();
