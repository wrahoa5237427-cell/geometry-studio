const { chromium } = require('playwright');
const S = process.argv[2], THEME = process.argv[3] || 'light';
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
  await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + S + '/build/geometry-studio-dist/index.html'); await sleep(900);
  if (THEME === 'dark') { await p.click('#thm'); await sleep(250); }
  for (const c of ['u(x)=x^2-3*x+2', 'v(x)=sin(x)/x', 'w(x)=sqrt(x+1)/(x-1)', 'r(x)=(x^3+2*x^2-5)/(x^2+1)^2']) { await p.fill('#ain', c); await p.press('#ain', 'Enter'); await sleep(250); }
  await p.fill('#ain', 'q(x)=(x^2+1)/(x-1)+sqrt(2)'); await sleep(300);
  const box = await p.evaluate(() => {
    const a = document.querySelector('#list .katex'); a.scrollIntoView({ block: 'center' });
    const L = document.querySelector('#left').getBoundingClientRect();
    const rows = [...document.querySelectorAll('#list .katex')].map(k => k.getBoundingClientRect());
    const ain = document.querySelector('#ain').getBoundingClientRect();
    return { L: { x: L.x, y: L.y, w: L.width, h: L.height }, rows: rows.map(r => ({ y: r.y, h: r.height, w: r.width })), ain: { y: ain.y, h: ain.height }, ovf: document.querySelector('#left').scrollWidth > document.querySelector('#left').clientWidth };
  });
  console.log(JSON.stringify(box));
  await p.screenshot({ path: S + '/shots/r10-kx-' + THEME + '.png', clip: { x: box.L.x, y: 100, width: Math.min(box.L.w, 420), height: 780 } });
  console.log('errs', JSON.stringify(errs));
  await b.close();
})();
