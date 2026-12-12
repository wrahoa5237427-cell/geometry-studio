const { chromium } = require('playwright');
const S = process.argv[2];
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1600, height: 900 } });
  await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
  await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
  const p = await ctx.newPage();
  p.on('pageerror', e => console.log('pageerror', e.message));
  await p.goto('file://' + S + '/build/geometry-studio-dist/index.html'); await sleep(700);
  console.log('list innerHTML len:', await p.evaluate(() => document.querySelector('#list').innerHTML.length), JSON.stringify(await p.evaluate(() => document.querySelector('#list').innerHTML.slice(0, 200))));
  console.log('blank display:', await p.evaluate(() => getComputedStyle(document.querySelector('#blank')).display));
  console.log('has support:', await p.evaluate(() => CSS.supports('selector(:has(*))')));
  console.log('pointer:fine', await p.evaluate(() => matchMedia('(pointer:fine)').matches));
  await p.click('#akb'); await sleep(200);
  console.log('after akb: kb class', await p.evaluate(() => document.querySelector('#kb').className), 'active', await p.evaluate(() => document.activeElement.id));
  // listener probe
  await p.evaluate(() => { document.addEventListener('pointerdown', e => console.log('PD target=' + (e.target.id || e.target.tagName) + ' inCV=' + document.querySelector('#cv').contains(e.target)), true); });
  p.on('console', m => console.log('  [page]', m.text()));
  const st = await p.evaluate(() => { const r = document.querySelector('#stage').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height } });
  await p.mouse.click(st.x + st.w / 2, st.y + st.h / 2 - 40); await sleep(250);
  console.log('after blank click: kb class', await p.evaluate(() => document.querySelector('#kb').className), 'active', await p.evaluate(() => document.activeElement.id || document.activeElement.tagName));
  await b.close();
})();
