const { chromium } = require('playwright');
const D = process.argv[2], OUT = process.argv[3] || '/tmp/m13_smoke.png';
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1600, height: 900 } });
  await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
  await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push('pageerror ' + e.message));
  p.on('console', m => { if (['error', 'warning'].includes(m.type())) errs.push(m.type() + ' ' + m.text().slice(0, 200)) });
  await p.goto('file://' + D + '/index.html'); await sleep(1200);
  const info = await p.evaluate(() => ({ tzx: typeof TZX, gsm: typeof GSM, katex: typeof katex, objs: typeof objs !== 'undefined' ? objs.length : -1, tools: document.querySelectorAll('#tools button').length, texOf: texOf('v(x)=sin(x)/x') }));
  console.log(JSON.stringify(info));
  // vẽ một hình mẫu
  for (const c of ['A=(0,0)', 'B=(5,0)', 'C=(1.5,4)', 'Polygon(A,B,C)', 'f(x)=sin(x)/x']) { await p.fill('#ain', c); await p.press('#ain', 'Enter'); await sleep(150) }
  await sleep(400);
  await p.screenshot({ path: OUT });
  console.log('errors:', JSON.stringify(errs, null, 1));
  await b.close();
})();
