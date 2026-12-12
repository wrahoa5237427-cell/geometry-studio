// Thử nạp TZX: sinh mã TikZ từ app rồi dựng SVG
const { chromium } = require('playwright');
const S = process.argv[2], DIST = S + '/build/geometry-studio-dist';
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1200, height: 800 }, deviceScaleFactor: 2 });
  await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
  await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await p.goto('file://' + DIST + '/index.html'); await sleep(900);
  const which = process.argv[3] || 'default';
  if (which === 'rich') {
    await p.evaluate(() => {
      const A = byId(1), B = byId(2), C = byId(3);
      const M = mk('Mid', [A.id, B.id]); mk('Circ3', [A.id, B.id, C.id]);
      mk('Seg', [A.id, C.id]); mk('Seg', [M.id, C.id]);
      mk('Fn', ['sin(x)']); mk('Line', [A.id, C.id]);
      byId(5).s.ar = 2; recompute(); commit();
    });
  }
  const r = await p.evaluate(async () => {
    const t0 = performance.now();
    await TZX.ready();
    const t1 = performance.now();
    TZ.axes = 0;
    const code = tzGenerate({ ...TZ, wrap: 'tikz' });
    const res = TZX.render(code, {});
    const t2 = performance.now();
    if (res.ok) {
      document.body.insertAdjacentHTML('beforeend', '<div id="tzxtest" style="position:fixed;left:20px;top:20px;z-index:99999;background:#ddd;padding:20px">' + res.svg + '</div>');
    }
    return { fonts: t1 - t0, render: t2 - t1, ok: res.ok, error: res.error, line: res.line, warnings: res.warnings, w: res.w, h: res.h, nodes: res.nodes && res.nodes.length, bbox: res.bbox, code, prov: res.provisional };
  });
  console.log(r.code);
  console.log(JSON.stringify({ ...r, code: undefined }, null, 1));
  console.log('errs', JSON.stringify(errs));
  await p.screenshot({ path: S + '/shots/tzx1-' + which + '.png' });
  await b.close();
})();
