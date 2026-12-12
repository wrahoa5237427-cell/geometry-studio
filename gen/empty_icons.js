const { chromium } = require('playwright');
const S = process.argv[2];
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.route(/fonts\.googleapis\.com|fonts\.gstatic\.com/, r => r.abort());
  const p = await ctx.newPage(); const errs=[]; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + S + '/build/geometry-studio-dist/index.html'); await sleep(600);
  const count = () => p.evaluate(() => ({ total: document.querySelectorAll('svg.ic').length, empty: [...document.querySelectorAll('svg.ic')].filter(s => !s.childElementCount).map(s => s.parentElement && (s.parentElement.id || s.parentElement.className || s.parentElement.tagName)) }));
  console.log('mặt phẳng', JSON.stringify(await count()));
  // mở hết các nhóm công cụ để dựng toàn bộ icon trong popup
  const tgs = await p.$$('#tools .tg');
  for (const t of tgs) { await t.click(); await sleep(100); console.log('popup', JSON.stringify(await count())); await p.keyboard.press('Escape'); }
  const m = await p.$$('#modules .mod');
  for (const k of [1, 2]) { await m[k].click(); await sleep(600); console.log('module', k, JSON.stringify(await count())); }
  // tất cả icon trong ICONS đều được dựng ra?
  const all = await p.evaluate(() => Object.keys(ICONS).length);
  console.log('khóa ICONS:', all, 'errs', errs);
  await b.close();
})();
