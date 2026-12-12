const { chromium } = require('playwright');
const S = process.argv[2];
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
  await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
  const p = await ctx.newPage(); p.on('pageerror', e => console.log('PAGEERROR', e.message));
  await p.goto('file://' + S + '/build/geometry-studio-dist/index.html'); await sleep(900);
  console.log('objs:', await p.evaluate(() => objs.map(o => o.t + ':' + o.n + (o.v && o.v.length ? '(' + o.v.map(x => (+x).toFixed(2)).join(',') + ')' : '')).join(' ')));
  await p.click('#exportBtn'); await sleep(1200);
  const code0 = await p.evaluate(() => document.querySelector('#tzta').value);
  const lab = p.locator('#tzpv [data-l]').first();
  const bb = await lab.boundingBox();
  console.log('label bbox', JSON.stringify(bb), await lab.evaluate(e => e.outerHTML.slice(0, 200)));
  await p.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2); await p.mouse.down();
  for (let i = 1; i <= 8; i++) { await p.mouse.move(bb.x + bb.width / 2 + i * 6, bb.y + bb.height / 2 - i * 5); await sleep(20); }
  await p.mouse.up(); await sleep(500);
  const code1 = await p.evaluate(() => document.querySelector('#tzta').value);
  const d0 = code0.split('\n'), d1 = code1.split('\n');
  console.log('code changed:', code0 !== code1, '| lines', d0.length, d1.length);
  for (let i = 0; i < Math.max(d0.length, d1.length); i++) if (d0[i] !== d1[i]) console.log('- ' + (d0[i] || '').trim().slice(0, 200) + '\n+ ' + (d1[i] || '').trim().slice(0, 200));
  console.log('lo/lm:', await p.evaluate(() => objs.filter(o => o.s.lo || o.s.lm).map(o => o.n + ' lo=' + JSON.stringify(o.s.lo) + ' lm=' + JSON.stringify(o.s.lm))));
  await b.close();
})();
