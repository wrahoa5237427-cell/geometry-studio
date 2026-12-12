const { chromium } = require('playwright');
const S = process.argv[2], DIST = S + '/build/geometry-studio-dist';
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1400, height: 900 }, deviceScaleFactor: 1 });
  await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
  await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
  const p = await ctx.newPage();
  await p.goto('file://' + DIST + '/index.html'); await sleep(800);
  await p.evaluate(() => TZX.ready());
  await p.click('#exportBtn'); await sleep(500);
  const r = await p.evaluate(() => {
    const labels = [...document.querySelectorAll('label,.fl,.fld,.f')].filter(e => /Cỡ chữ bài/.test(e.textContent));
    const sel = [...document.querySelectorAll('select')].find(s => [...s.options].some(o => /12 pt/.test(o.textContent)));
    return { n: labels.length, sel: sel ? { id: sel.id, name: sel.name, v: sel.value, opts: [...sel.options].map(o => o.textContent + (o.selected ? ' *' : '')) } : null, wrap: TZ.wrap };
  });
  console.log(JSON.stringify(r));
  await p.screenshot({ path: S + '/shots/m13-41.png' });
  await b.close();
})();
