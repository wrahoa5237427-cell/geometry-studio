const { chromium } = require('playwright');
const S = process.argv[2], DIST = S + '/build/geometry-studio-dist';
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1200, height: 800 } });
  await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
  await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + DIST + '/index.html'); await sleep(900);
  const which = process.argv[3] || 'default';
  if (which === 'rich') {
    await p.evaluate(() => {
      const A = byId(1), B = byId(2), C = byId(3);
      const M = mk('Mid', [A.id, B.id]); const c = mk('Circ3', [A.id, B.id, C.id]);
      mk('Seg', [A.id, C.id]); mk('Seg', [M.id, C.id]);
      const f = mk('Fn', ['sin(x)']); 
      const l = mk('Line', [A.id, C.id]);
      byId(5).s.ar = 2;
      recompute(); commit();
    });
  }
  const code = await p.evaluate(() => { TZ.axes = 0; return tzGenerate({ ...TZ, wrap: 'tikz' }); });
  console.log(code);
  console.log('errs', JSON.stringify(errs));
  await b.close();
})();
