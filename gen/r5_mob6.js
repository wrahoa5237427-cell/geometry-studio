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
    const cs = el => { const c = getComputedStyle(el), o = {}; for (const k of c) o[k] = c.getPropertyValue(k); return o; };
    let a = null;
    const take = () => { const st = document.querySelector('#stage'); return { cv: cs(cv), st: cs(st), top: cv.getBoundingClientRect().top, stTop: st.getBoundingClientRect().top, stH: st.getBoundingClientRect().height, act: document.activeElement && (document.activeElement.tagName + '#' + document.activeElement.id), vv: window.visualViewport && [visualViewport.offsetTop, visualViewport.height] }; };
    cv.addEventListener('pointerdown', () => { a = take(); }, true);
    cv.addEventListener('pointerdown', () => { const b = take(); const d = []; for (const w of ['cv', 'st']) for (const k in a[w]) if (a[w][k] !== b[w][k]) d.push(w + ':' + k + ' ' + a[w][k] + ' -> ' + b[w][k]); console.log('DIFF', JSON.stringify(d.slice(0, 15)), 'top', a.top, b.top, 'stTop', a.stTop, b.stTop, 'stH', a.stH, b.stH, 'act', a.act, b.act, 'vv', JSON.stringify(a.vv), JSON.stringify(b.vv)); }, false);
  });
  await sleep(500);
  const pos = await p.evaluate(() => { const o = byId(1), r = cv.getBoundingClientRect(), v = G.view; return [r.left + v.ox + o.v[0] * v.s, r.top + v.oy - o.v[1] * v.s]; });
  await p.mouse.move(pos[0], pos[1]); await sleep(50);
  await p.mouse.down({ button: 'right' }); await sleep(100);
  await p.mouse.up({ button: 'right' });
  await b.close();
})();
