const { chromium } = require('playwright');
const S = process.argv[2];
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1600, height: 900 } });
  await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType: 'text/css', body: '' })); await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + S + '/build/geometry-studio-dist/index.html'); await sleep(800);
  await p.click('.i-btn[data-help="sec.props"]'); await sleep(400);
  const r = await p.evaluate(() => { const pp = document.querySelector('.hpop, #hpop, [role=tooltip], .pop'); return pp ? { t: pp.textContent.slice(0, 400), r: pp.getBoundingClientRect().toJSON() } : null; });
  console.log(JSON.stringify(r), errs);
  await p.screenshot({ path: S + '/shots/r5-help.png' });
  await b.close();
})();
