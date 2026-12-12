const { chromium } = require('playwright');
const [,, file, out, w, h, dsf] = process.argv;
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: +w || 1200, height: +h || 800 }, deviceScaleFactor: +dsf || 1 });
  const p = await ctx.newPage();
  await p.goto('file://' + file);
  await p.waitForTimeout(300);
  await p.screenshot({ path: out, fullPage: true });
  await b.close();
})();
