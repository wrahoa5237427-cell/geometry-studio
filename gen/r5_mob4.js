const { chromium } = require('playwright');
const S = process.argv[2];
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: false, deviceScaleFactor: 1 });
  await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType: 'text/css', body: '' })); await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
  const p = await ctx.newPage();
  await p.goto('file://' + S + '/build/geometry-studio-dist/index.html'); await sleep(800);
  await p.evaluate(() => cv.scrollIntoView({ block: 'center' })); await sleep(200);
  const r = await p.evaluate(() => {
    const o = byId(1), rr = cv.getBoundingClientRect(), v = G.view;
    const x = rr.left + v.ox + o.v[0] * v.s, y = rr.top + v.oy - o.v[1] * v.s;
    const e = { clientX: x, clientY: y };
    const h = hit(e);
    return { x, y, rect: { l: rr.left, t: rr.top, w: rr.width, h: rr.height }, view: { ...v }, oA: { v: o.v, s: o.s, t: o.t, n: o.n }, h: h && h.n, vis: !!(o.v && o.s.sh !== 0 && condOk(o)), condOk: condOk(o) };
  });
  console.log(JSON.stringify(r));
  // và đang ở trang nào?
  console.log(await p.evaluate(() => ({ cur: GS_CUR, tool, ph: document.querySelector('#plane') && getComputedStyle(document.querySelector('#plane')).display, sx: scrollX, sy: scrollY, vv: [innerWidth, innerHeight] })));
  await b.close();
})();
