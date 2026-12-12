const { chromium } = require('playwright');
const S = process.argv[2];
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType: 'text/css', body: '' })); await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
  const p = await ctx.newPage(); p.on('console', m => console.log('  [page]', m.text()));
  await p.goto('file://' + S + '/build/geometry-studio-dist/index.html'); await sleep(900);
  const cdp = await ctx.newCDPSession(p);
  const touch = async (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  await p.evaluate(() => {
    cv.scrollIntoView({ block: 'center', behavior: 'instant' }); R = null;
    const cm = document.querySelector('#cm'); const t0 = performance.now();
    new MutationObserver(() => console.log(Math.round(performance.now() - t0), 'cm ->', cm.style.display)).observe(cm, { attributes: true, attributeFilter: ['style'] });
    for (const t of ['pointerdown', 'pointerup', 'pointercancel', 'contextmenu', 'click', 'mousedown', 'mouseup', 'touchstart', 'touchend']) document.addEventListener(t, e => console.log(Math.round(performance.now() - t0), t, e.pointerType || '', e.target.tagName + '#' + (e.target.id || '')), true);
  });
  await sleep(300);
  const [x, y] = await p.evaluate(() => { R = null; const o = byId(1), r = cv.getBoundingClientRect(), v = G.view; return [r.left + v.ox + o.v[0] * v.s, r.top + v.oy - o.v[1] * v.s]; });
  console.log('--- touchStart'); await touch('touchStart', x, y); await sleep(750);
  console.log('--- touchEnd'); await touch('touchEnd'); await sleep(500);
  console.log('final', await p.evaluate(() => document.querySelector('#cm').style.display));
  await b.close();
})();
