const { chromium } = require('playwright');
const S = process.argv[2];
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  for (const [w, h, touch] of [[390, 844, true], [390, 844, false], [1600, 900, false]]) {
    const b = await chromium.launch();
    const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch, deviceScaleFactor: 1 });
    await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType: 'text/css', body: '' })); await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto('file://' + S + '/build/geometry-studio-dist/index.html'); await sleep(800);
    await p.evaluate(() => cv.scrollIntoView({ block: 'center', behavior: 'instant' })); await sleep(600);
    const pos = await p.evaluate(() => { const o = byId(1), r = cv.getBoundingClientRect(), v = G.view; return [r.left + v.ox + o.v[0] * v.s, r.top + v.oy - o.v[1] * v.s]; });
    await p.mouse.move(pos[0], pos[1]); await sleep(50);
    await p.mouse.down({ button: 'right' }); await sleep(50);
    const mid = await p.evaluate(() => ({ down: down ? { mode: down.mode, h: down.h && down.h.n, btn: down.btn, touch: down.touch } : null }));
    await p.mouse.up({ button: 'right' }); await sleep(300);
    const end = await p.evaluate(() => ({ cm: document.querySelector('#cm').style.display, sel }));
    console.log(`[${w}x${h} touch=${touch}]`, JSON.stringify({ pos, mid, end, errs }));
    await b.close();
  }
})();
