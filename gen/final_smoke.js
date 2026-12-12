const { chromium } = require('playwright');
const S = process.argv[2];
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 } });
  await ctx.route(/fonts\.googleapis\.com|fonts\.gstatic\.com/, r => r.abort());
  const p = await ctx.newPage(); const errs = [], bad = [];
  p.on('pageerror', e => errs.push(e.message));
  p.on('requestfailed', r => { if (r.url().startsWith('file:')) bad.push(r.url()); });
  p.on('response', r => { if (r.url().startsWith('file:') && r.status() >= 400) bad.push(r.url()); });
  await p.goto('file://' + S + '/verify_zip/geometry-studio-dist/index.html'); await p.waitForTimeout(800);
  const r = await p.evaluate(() => ({
    lockup: !!document.querySelector('.brand svg.lk'), icons: document.querySelectorAll('svg.ic').length,
    title: document.title, favicon: document.querySelector('link[rel=icon]').getAttribute('href'),
    logoColor: getComputedStyle(document.querySelector('.brand')).color, dot: getComputedStyle(document.querySelector('.lk-dot')).fill
  }));
  console.log(JSON.stringify(r), 'errs', errs, 'tải lỗi (file://)', bad);
  await b.close();
})();
