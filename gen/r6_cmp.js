// So sánh bảng phải (điểm đang chọn) giữa hai bản dựng ở nhiều độ rộng.
// Dùng: node gen/r6_cmp.js <scratchpad> <thư mục dist> <tiền tố> [rộng1,rộng2,...]
const { chromium } = require('playwright');
const [S, DIST, PFX, WS] = [process.argv[2], process.argv[3], process.argv[4], (process.argv[5] || '1440,1291').split(',').map(Number)];
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch();
  for (const w of WS) {
    const ctx = await b.newContext({ viewport: { width: w, height: 896 }, deviceScaleFactor: 1 });
    await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
    await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
    const p = await ctx.newPage();
    p.on('pageerror', e => console.log('PAGEERROR', e.message));
    await p.goto('file://' + DIST + '/index.html'); await sleep(900);
    const [x, y] = await p.evaluate(() => { const o = objs.find(o => o.t === 'P' && o.v); const r = cv.getBoundingClientRect(), v = G.view; return [r.left + v.ox + o.v[0] * v.s, r.top + v.oy - o.v[1] * v.s]; });
    await p.mouse.click(x, y); await sleep(300);
    const info = await p.evaluate(() => {
      const R = document.querySelector('#right'); const rr = R.getBoundingClientRect();
      const bad = [];
      R.querySelectorAll('*').forEach(e => { const r = e.getBoundingClientRect(); if (r.width && (r.right > rr.right + 0.5 || r.left < rr.left - 0.5) && getComputedStyle(e).position !== 'fixed') bad.push((e.id || e.className || e.tagName) + ':' + Math.round(r.left) + '-' + Math.round(r.right)); });
      return { panel: [Math.round(rr.left), Math.round(rr.right)], scrollW: R.scrollWidth, clientW: R.clientWidth, overflow: bad.slice(0, 8) };
    });
    console.log(PFX, w, JSON.stringify(info));
    await p.screenshot({ path: `${S}/shots/${PFX}-${w}.png`, clip: { x: w - 360, y: 56, width: 360, height: 560 } });
    await ctx.close();
  }
  await b.close();
})();
