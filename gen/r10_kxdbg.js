const { chromium } = require('playwright');
const S = process.argv[2];
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
  await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
  const p = await ctx.newPage();
  await p.goto('file://' + S + '/build/geometry-studio-dist/index.html'); await sleep(900);
  await p.fill('#ain', 'k(x)=(x^4+3*x^3-2*x^2+x-7)/(x^3-x^2+4*x+9)+sqrt(x^2+1)/(x-1)-1/x'); await p.press('#ain', 'Enter'); await sleep(300);
  const r = await p.evaluate(() => {
    const k = [...document.querySelectorAll('#list .katex')].pop();
    const bases = [...k.querySelectorAll('.base')].map(e => { const q = e.getBoundingClientRect(), cs = getComputedStyle(e); return { top: Math.round(q.top), h: Math.round(q.height), disp: cs.display, va: cs.verticalAlign, mt: cs.marginTop, lh: cs.lineHeight, strut: (e.querySelector('.strut') || {}).style && e.querySelector('.strut').getAttribute('style') } });
    const html = k.querySelector('.katex-html'); const hs = getComputedStyle(html);
    return { bases, htmlDisp: hs.display, htmlLh: hs.lineHeight, kLh: getComputedStyle(k).lineHeight, kFs: getComputedStyle(k).fontSize, ws: hs.whiteSpace };
  });
  console.log(JSON.stringify(r, null, 1));
  await b.close();
})();
