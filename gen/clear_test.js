const { chromium } = require('playwright');
const S = process.argv[2];
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.route(/fonts\.googleapis\.com|fonts\.gstatic\.com/, r => r.abort());
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  p.on('dialog', d => d.accept());
  await p.goto('file://' + S + '/build/geometry-studio-dist/index.html'); await p.waitForTimeout(600);
  await p.click('[data-x="new"]'); await p.waitForTimeout(400);
  const r = await p.evaluate(() => ({ list: document.querySelector('#list').children.length, blank: !!document.querySelector('#blank') }));
  await p.fill('#ain', 'A=(1,2)'); await p.press('#ain', 'Enter'); await p.waitForTimeout(200);
  console.log(JSON.stringify(r), 'sau khi thêm A:', await p.evaluate(() => document.querySelector('#list').children.length), 'errs', errs);
  await p.screenshot({ path: S + '/shots2/cleared.png' });
  await b.close();
})();
