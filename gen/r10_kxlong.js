const { chromium } = require('playwright');
const S = process.argv[2];
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
  await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + S + '/build/geometry-studio-dist/index.html'); await sleep(900);
  for (const c of ['k(x)=(x^4+3*x^3-2*x^2+x-7)/(x^3-x^2+4*x+9)+sqrt(x^2+1)/(x-1)-1/x', 'm(x)=sin(x)^2+cos(x)^2+tan(x)/x+ln(x+1)']) { await p.fill('#ain', c); await p.press('#ain', 'Enter'); await sleep(250); }
  await p.fill('#ain', 'z(x)=(x^2+1)/(x-1)'); await sleep(300);
  const r = await p.evaluate(() => {
    const L = document.querySelector('#left'); const ks = [...document.querySelectorAll('#list .katex')].slice(-2);
    ks.forEach(k => k.scrollIntoView({ block: 'center' }));
    const lr = L.getBoundingClientRect();
    return { scrollW: L.scrollWidth, clientW: L.clientWidth, rows: ks.map(k => { const q = k.getBoundingClientRect(), par = k.parentElement.getBoundingClientRect(); return { w: Math.round(q.width), right: Math.round(q.right), parRight: Math.round(par.right), leftRight: Math.round(lr.right), cs: getComputedStyle(k.parentElement).overflowX } }), aout: document.querySelector('#aout') && document.querySelector('#aout').innerHTML.slice(0, 60) };
  });
  console.log(JSON.stringify(r));
  await p.screenshot({ path: S + '/shots/r10-kx-long.png', clip: { x: 0, y: 100, width: 420, height: 780 } });
  console.log('errs', JSON.stringify(errs));
  await b.close();
})();
