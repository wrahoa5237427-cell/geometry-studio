// node gen/icons_view.js <scratchpad> [light|dark]  -> shots2/dock-<scheme>.png và shots2/tpop-<scheme>-<i>.png
const { chromium } = require('playwright');
const S = process.argv[2], scheme = process.argv[3] || 'light';
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: scheme, deviceScaleFactor: 2 });
  await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType: 'text/css', body: [400,500,700].map(x=>`@font-face{font-family:'Roboto';font-weight:${x};src:local('FreeSans${x===700?' Bold':''}'),local('FreeSans')}`).join('') }));
  await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
  const p = await ctx.newPage();
  p.on('pageerror', e => console.log('PAGEERR', e.message));
  await p.goto('file://' + S + '/build/geometry-studio-dist/index.html'); await sleep(700);
  const box = async sel => (await (await p.$(sel)).boundingBox());
  let r = await box('#toolbar');
  await p.screenshot({ path: S + `/shots2/dock-${scheme}.png`, clip: { x: r.x - 8, y: r.y - 8, width: r.width + 16, height: r.height + 16 } });
  const tgs = await p.$$('#tools .tg');
  console.log('nhóm công cụ:', tgs.length);
  for (let i = 0; i < tgs.length; i++) {
    await tgs[i].click(); await sleep(250);
    let bb = null;
    for (const el of await p.$$('.tpop')) { const x = await el.boundingBox(); if (x && x.width > 20) { bb = x; break; } }
    if (!bb) { console.log('không thấy popup', i); continue; }
    await p.screenshot({ path: S + `/shots2/tpop-${scheme}-${i}.png`, clip: { x: bb.x - 6, y: bb.y - 6, width: bb.width + 12, height: bb.height + 12 } });
    await p.keyboard.press('Escape'); await sleep(120);
    await p.mouse.click(700, 700); await sleep(120);
  }
  // chọn một công cụ để hiện "ribbon" (icon + tên công cụ trong thanh lệnh)
  await tgs[1].click(); await sleep(200);
  for (const el of await p.$$('.tpop .tool')) { if (await el.boundingBox()) { await el.click(); await sleep(250); break; } }
  r = await box('#cmd');
  await p.screenshot({ path: S + `/shots2/cmd-${scheme}.png`, clip: { x: r.x - 8, y: r.y - 8, width: r.width + 16, height: r.height + 16 } });
  const hd = await box('header');
  await p.screenshot({ path: S + `/shots2/header-${scheme}.png`, clip: { x: 0, y: 0, width: 1440, height: hd.height } });
  await b.close();
})();
