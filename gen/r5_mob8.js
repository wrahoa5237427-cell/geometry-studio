const { chromium } = require('playwright');
const S = process.argv[2];
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType: 'text/css', body: '' })); await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
  const p = await ctx.newPage();
  p.on('console', m => console.log('  [page]', m.text()));
  await p.goto('file://' + S + '/build/geometry-studio-dist/index.html'); await sleep(800);
  await p.evaluate(() => {
    cv.scrollIntoView({ block: 'center', behavior: 'instant' });
    const all = () => [...document.querySelectorAll('body *')].filter(e => e.getBoundingClientRect().width > 0);
    const snap = () => all().map(el => { const c = getComputedStyle(el), r = el.getBoundingClientRect(); return { el, top: Math.round(r.top * 10) / 10, h: Math.round(r.height * 10) / 10, mt: c.marginTop, pt: c.paddingTop, pos: c.position, disp: c.display, tr: c.transform, topv: c.top, ht: c.height, mh: c.minHeight }; });
    let A = null;
    cv.addEventListener('pointerdown', () => { A = snap(); }, true);
    const spc = cv.setPointerCapture.bind(cv);
    cv.setPointerCapture = (id) => {
      const B = snap(), out = [];
      for (let i = 0; i < Math.min(A.length, B.length); i++) { const a = A[i], b = B[i]; if (a.el !== b.el) { out.push('ORDER?'); break; } for (const k of ['top', 'h', 'mt', 'pt', 'pos', 'disp', 'tr', 'topv', 'ht', 'mh']) if (a[k] !== b[k]) out.push((a.el.tagName + '#' + a.el.id + '.' + (a.el.getAttribute('class') || '')).slice(0, 36) + ' ' + k + ': ' + a[k] + ' -> ' + b[k]); }
      console.log('DIFFS', A.length, B.length, JSON.stringify(out.slice(0, 20)));
      return spc(id);
    };
  });
  await sleep(500);
  const pos = await p.evaluate(() => { const o = byId(1), r = cv.getBoundingClientRect(), v = G.view; return [r.left + v.ox + o.v[0] * v.s, r.top + v.oy - o.v[1] * v.s]; });
  await p.mouse.move(pos[0], pos[1]); await sleep(50);
  await p.mouse.down({ button: 'right' }); await sleep(100);
  await p.mouse.up({ button: 'right' }); await sleep(100);
  await b.close();
})();
