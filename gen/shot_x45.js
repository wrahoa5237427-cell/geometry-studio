const { chromium } = require('playwright');
const S = process.argv[2], DIST = S + '/build/geometry-studio-dist';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const TRI = [[-3, -1.5], [4, -1], [1, 3.5]];
const JOBS = [['XSimson', TRI], ['XGerg', TRI], ['XNagel', TRI], ['XLem', TRI], ['XFermat', TRI], ['XFeuer', TRI],
  ['XPedal', [...TRI, [0.8, 0.4]]], ['XIntouch', TRI], ['XHarm', [[-4, 0], [4, 0], [2, 0]]], ['XApol', [[-4, 0], [4, 0], [2, 0]]],
  ['XRadCen', [], [[[-2, 0], 2.2], [[2.5, 0.5], 1.8], [[0, 3], 2.4]]], ['XHomCen', [], [[[-3, 0], 1.2], [[2.5, 0], 2.2]]]];
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
  await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
  const p = await ctx.newPage();
  await p.goto('file://' + DIST + '/index.html'); await sleep(800);
  for (const [id, pts, circles] of JOBS) {
    await p.evaluate(([id, pts, circles]) => {
      objs.length = 0; nid = 1; sel = null; pend = []; setTool('sel');
      const args = pts.map(q => mk('P', q).id);
      for (const [c, r] of circles || []) { const o = mk('P', c), q = mk('P', [c[0] + r, c[1]]); args.push(mk('Circ', [o.id, q.id]).id) }
      recompute(); EXTRA[id].build(args); recompute(); commit();
    }, [id, pts, circles]);
    await p.evaluate(() => { const b = document.querySelector('#fsFit'); if (b) b.click() }); await sleep(250);
    const h = await p.evaluateHandle(() => cv);
    await h.asElement().screenshot({ path: S + '/shots/x45-' + id + '.png' });
  }
  await b.close();
})();
