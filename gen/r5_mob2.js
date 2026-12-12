const { chromium } = require('playwright');
const S = process.argv[2];
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, deviceScaleFactor: 2 });
  await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType: 'text/css', body: '' })); await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  p.on('console', m => console.log('  [page]', m.text()));
  await p.goto('file://' + S + '/build/geometry-studio-dist/index.html'); await sleep(800);
  await p.evaluate(() => {
    cv.scrollIntoView({ block: 'center' });
    const cm = document.querySelector('#cm');
    new MutationObserver(() => console.log('cm style ->', cm.style.display, 'rect', JSON.stringify(cm.getBoundingClientRect()))).observe(cm, { attributes: true, attributeFilter: ['style'] });
    for (const t of ['pointerdown', 'pointerup', 'pointercancel', 'contextmenu', 'click', 'touchstart', 'touchend']) document.addEventListener(t, e => console.log(t, e.pointerType || '', 'btn', e.button, 'target', e.target.tagName + '#' + e.target.id), true);
  });
  await sleep(200);
  const pos = await p.evaluate(() => { const o = byId(1), r = cv.getBoundingClientRect(), v = G.view; return [r.left + v.ox + o.v[0] * v.s, r.top + v.oy - o.v[1] * v.s]; });
  console.log('--- right click at', pos);
  await p.mouse.click(pos[0], pos[1], { button: 'right' }); await sleep(500);
  console.log('menu now:', await p.evaluate(() => document.querySelector('#cm').style.display));
  await b.close();
})();
