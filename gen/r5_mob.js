const { chromium } = require('playwright');
const S = process.argv[2];
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, deviceScaleFactor: 2 });
  await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType: 'text/css', body: '' })); await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + S + '/build/geometry-studio-dist/index.html'); await sleep(800);
  await p.evaluate(() => cv.scrollIntoView({ block: 'center' })); await sleep(200);
  const info = await p.evaluate(() => { const o = byId(1), r = cv.getBoundingClientRect(), v = G.view; const x = r.left + v.ox + o.v[0] * v.s, y = r.top + v.oy - o.v[1] * v.s; const el = document.elementFromPoint(x, y); return { x, y, el: el && (el.tagName + '#' + el.id + '.' + (el.getAttribute('class') || '')), cv: { l: r.left, t: r.top, w: r.width, h: r.height }, view: { ...v }, sy: scrollY }; });
  console.log(JSON.stringify(info));
  await p.screenshot({ path: S + '/shots/r5-mob-1.png' });
  // thử chuột phải
  await p.mouse.click(info.x, info.y, { button: 'right' }); await sleep(400);
  console.log('menu:', await p.evaluate(() => document.querySelector('#cm').style.display));
  // thử nhấn giữ (cảm ứng)
  await p.evaluate(() => { document.querySelector('#cm').style.display = 'none'; });
  const cdp = await ctx.newCDPSession(p);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: info.x, y: info.y }] }); await sleep(800);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(300);
  console.log('menu (nhấn giữ):', await p.evaluate(() => document.querySelector('#cm').style.display), errs);
  await p.screenshot({ path: S + '/shots/r5-mob-2.png' });
  await b.close();
})();
