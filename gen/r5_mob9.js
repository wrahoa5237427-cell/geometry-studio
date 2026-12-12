const { chromium } = require('playwright');
const S = process.argv[2];
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  for (const disable of [false, true]) {
    const b = await chromium.launch();
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
    await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType: 'text/css', body: '' })); await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
    const p = await ctx.newPage();
    const logs = []; p.on('console', m => logs.push(m.text()));
    await p.goto('file://' + S + '/build/geometry-studio-dist/index.html'); await sleep(800);
    await p.evaluate((disable) => {
      cv.scrollIntoView({ block: 'center', behavior: 'instant' });
      if (disable) { cv.onpointerdown = null; cv.onpointerup = null; }
      const T = () => Math.round(cv.getBoundingClientRect().top * 10) / 10;
      cv.addEventListener('pointerdown', () => console.log('cap', T()), true);
      cv.addEventListener('pointerdown', () => console.log('bub', T()), false);
      window.addEventListener('mousemove', () => console.log('mousemove', T()), true);
    }, disable);
    await sleep(500);
    const pos = await p.evaluate(() => { const o = byId(1), r = cv.getBoundingClientRect(), v = G.view; return [r.left + v.ox + o.v[0] * v.s, r.top + v.oy - o.v[1] * v.s]; });
    await p.mouse.move(pos[0], pos[1]); await sleep(100);
    await p.mouse.down({ button: 'right' }); await sleep(100);
    await p.mouse.up({ button: 'right' }); await sleep(100);
    console.log('disable handlers =', disable, JSON.stringify(logs));
    await b.close();
  }
})();
