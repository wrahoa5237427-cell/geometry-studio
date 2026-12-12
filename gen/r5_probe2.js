const { chromium } = require('playwright');
const S = process.argv[2];
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1600, height: 900 } });
  await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType: 'text/css', body: '' })); await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
  const p = await ctx.newPage(); await p.goto('file://' + S + '/build/geometry-studio-dist/index.html'); await sleep(800);
  await p.click('button.mod[data-mod=space]'); await sleep(800);
  const sp = await p.evaluate(() => { const ts = [...document.querySelectorAll('#scv text')].map(t => ({ t: t.textContent, fs: getComputedStyle(t).fontSize, cls: t.getAttribute('class') })); const sv = document.querySelector('#scv'); return { texts: ts.slice(0, 8), svg: { w: sv.getAttribute('width'), vb: sv.getAttribute('viewBox'), r: sv.getBoundingClientRect().width } }; });
  console.log('SPACE', JSON.stringify(sp));
  await p.click('button.mod[data-mod=table]'); await sleep(800);
  const tb = await p.evaluate(() => { const sv = document.querySelector('#dpaper svg'); const ts = [...sv.querySelectorAll('text')].slice(0, 5).map(t => ({ t: t.textContent, fs: getComputedStyle(t).fontSize })); return { w: sv.getAttribute('width'), h: sv.getAttribute('height'), vb: sv.getAttribute('viewBox'), style: sv.getAttribute('style'), r: sv.getBoundingClientRect().width, paper: document.querySelector('#dpaper').getBoundingClientRect().width, ts }; });
  console.log('TABLE', JSON.stringify(tb));
  await b.close();
})();
