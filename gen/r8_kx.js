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
  for (const c of ['u(x)=x^2-3*x+2', 'v(x)=sin(x)/x', 'w(x)=sqrt(x+1)/(x-1)', 'Circle(A,2)']) { await p.fill('#ain', c); await p.press('#ain', 'Enter'); await sleep(250); }
  await p.fill('#ain', 'q(x)=(x^2+1)/(x-1)'); await sleep(300);
  const info = await p.evaluate(() => {
    const k = document.querySelector('#list .katex'), kp = document.querySelector('#aout .katex');
    const cs = k && getComputedStyle(k);
    const fam = [...document.fonts].filter(f => /KaTeX/.test(f.family) && f.status === 'loaded').map(f => f.family + ' ' + f.style).slice(0, 8);
    const sup = document.querySelector('#list .katex .msupsub .sizing'), sc = sup && getComputedStyle(sup);
    return { n: document.querySelectorAll('#list .katex').length, fs: cs && cs.fontSize, ff: cs && cs.fontFamily, scriptFs: sc && sc.fontSize, preview: kp ? kp.getBoundingClientRect().width : null, fam, bodyFs: getComputedStyle(document.body).fontSize, listFs: getComputedStyle(document.querySelector('#list .ad')).fontSize };
  });
  console.log(JSON.stringify(info));
  const r = await p.evaluate(() => { const l = document.querySelector('#left'); const r = l.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
  await p.screenshot({ path: S + '/shots/r8-kx-' + THEME + '.png', clip: { x: r.x, y: Math.max(0, r.y), width: Math.min(r.w + 40, 420), height: Math.min(r.h, 600) } });
  console.log('errs', JSON.stringify(errs));
  await b.close();
})();
