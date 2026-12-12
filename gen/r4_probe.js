const { chromium } = require('playwright');
const S = process.argv[2];
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1600, height: 900 } });
  await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
  await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  p.on('console', m => { if (m.type() === 'error' && !/fonts\.g|ERR_FAILED|net::/.test(m.text())) errs.push('console: ' + m.text()); });
  await p.goto('file://' + S + '/build/geometry-studio-dist/index.html'); await sleep(900);
  const info = await p.evaluate(() => ({
    objs: objs.map(o => ({ id: o.id, t: o.t, n: o.n, a: o.a, v: o.v && (o.t === 'P' ? o.v : undefined), s: o.s })),
    view: G.view, fs: G.fs, tool, sel, TZ: { mode: TZ.mode, fit: TZ.fit, font: TZ.font, v: TZ.v, tfont: TZ.tfont },
    hdr: [...document.querySelectorAll('.top-actions button')].map(b => b.id || b.textContent.trim()),
    right: [...document.querySelectorAll('#right button[data-x]')].map(b => b.dataset.x + ':' + b.textContent.trim()),
    hint: document.querySelector('#hint').textContent
  }));
  console.log(JSON.stringify(info, null, 1).slice(0, 3500));
  console.log('ERRS', errs);
  await p.screenshot({ path: S + '/shots/r4-probe.png' });
  await b.close();
})();
