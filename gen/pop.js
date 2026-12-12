const { chromium } = require('playwright');
const S = process.argv[2];
const scheme = process.argv[3] || 'light';
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 2, colorScheme: scheme });
  await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType: 'text/css', body: [400,500,700].map(w=>`@font-face{font-family:'Roboto';font-weight:${w};src:local('FreeSans${w===700?' Bold':''}'),local('FreeSans')}`).join('') }));
  await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
  const p = await ctx.newPage();
  await p.goto('file://' + S + '/build/geometry-studio-dist/index.html'); await sleep(700);
  // 1) i của thanh lệnh (mở lên trên)
  await p.click('#cmd .i-btn'); await sleep(300);
  const r1 = await p.evaluate(() => { const e = document.querySelector('.i-pop'); const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, side: e.dataset.side, ax: getComputedStyle(e).getPropertyValue('--ax') }; });
  console.log('cmd pop', JSON.stringify(r1));
  await p.screenshot({ path: S + `/shots2/pop-cmd-${scheme}.png`, clip: { x: r1.x - 40, y: r1.y - 20, width: 460, height: r1.h + 150 } });
  await p.keyboard.press('Escape'); await sleep(150);
  // 2) i ở bảng phải (mở xuống dưới)
  const ib = await p.$$('#right .i-btn');
  await ib[1].click(); await sleep(300);
  const r2 = await p.evaluate(() => { const e = document.querySelector('.i-pop'); const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, side: e.dataset.side, ax: getComputedStyle(e).getPropertyValue('--ax') }; });
  console.log('right pop', JSON.stringify(r2));
  await p.screenshot({ path: S + `/shots2/pop-right-${scheme}.png`, clip: { x: r2.x - 220, y: r2.y - 60, width: 480, height: r2.h + 100 } });
  await b.close();
})();
