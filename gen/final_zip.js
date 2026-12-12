const { chromium } = require('playwright');
const D = process.argv[2]; const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1400, height: 900 } });
  await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType: 'text/css', body: '' })); await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()) });
  const reqs = []; p.on('request', r => { if (!r.url().startsWith('file://') && !/fonts\.g/.test(r.url())) reqs.push(r.url()) });
  await p.goto('file://' + D + '/index.html'); await sleep(900);
  await p.evaluate(() => TZX.ready()); await p.click('#exportBtn'); await sleep(500);
  const r = await p.evaluate(() => ({ svg: !!document.querySelector('#tzpv svg'), nodes: document.querySelectorAll('#tzpv .tzn[data-lm]').length, kx: typeof katex, tex: texOf('v(x)=sin(x)/x') }));
  console.log(JSON.stringify(r), 'external requests:', JSON.stringify(reqs), 'errs:', JSON.stringify(errs));
  await b.close();
})();
