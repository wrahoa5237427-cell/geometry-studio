const { chromium } = require('playwright');
const S = process.argv[2], DIST = S + '/build/geometry-studio-dist';
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch(); const errs = [];
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  await ctx.route(/fonts\./, r => r.abort());
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + DIST + '/index.html'); await sleep(800);
  await p.evaluate(() => {
    objs.length = 0; nid = 1; sel = null; setTool('sel'); G.view.s = 60; 
    const [A, B, C] = [[-3, -1.5], [3, -1.5], [-0.6, 2.6]].map(q => mk('P', q));
    const ab = mk('Seg', [A.id, B.id]), bc = mk('Seg', [B.id, C.id]), ca = mk('Seg', [C.id, A.id]);
    ab.s.tk = 1; ca.s.tk = 1; bc.s.pm = 2;
    EXTRA.XDim.build([A.id, B.id]); EXTRA.XBrace.build([B.id, C.id]);
    mk('Call', [C.id, 1.6, 0.3, 'đỉnh']); recompute(); commit(); render();
  });
  await sleep(300);
  await p.screenshot({ path: S + '/shots/ann1-canvas.png', clip: { x: 300, y: 60, width: 820, height: 800 } });
  await p.evaluate(() => GSLib.open()); await sleep(300);
  await p.fill('#libq', 'chu thich'); await sleep(250);
  await p.screenshot({ path: S + '/shots/ann1-lib.png' });
  console.log(errs);
  await b.close();
})();
