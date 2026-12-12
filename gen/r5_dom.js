const { chromium } = require('playwright');
const S = process.argv[2];
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1600, height: 900 } });
  await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType: 'text/css', body: '' })); await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
  const p = await ctx.newPage(); await p.goto('file://' + S + '/build/geometry-studio-dist/index.html'); await new Promise(r => setTimeout(r, 800));
  const out = await p.evaluate(() => { const c = [...cv.children].map(e => ({ tag: e.tagName, cls: e.getAttribute('class'), id: e.id, n: e.children.length, kids: [...e.children].slice(0, 4).map(k => k.tagName + '.' + (k.getAttribute('class') || '') + (k.dataset && k.dataset.l ? '[l=' + k.dataset.l + ']' : '')) })); return c; });
  console.log(JSON.stringify(out, null, 1).slice(0, 3000));
  await b.close();
})();
