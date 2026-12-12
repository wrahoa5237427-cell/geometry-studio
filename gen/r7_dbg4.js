const { chromium } = require('playwright');
const S = process.argv[2];
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
  await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
  const p = await ctx.newPage(); p.on('pageerror', e => console.log('PAGEERROR', e.message));
  await p.goto('file://' + S + '/build/geometry-studio-dist/index.html'); await sleep(900);
  const snap = async (l) => console.log(l, JSON.stringify(await p.evaluate(() => ({ sel, tool, sh: byId(1).s.sh, ae: document.activeElement.tagName + (document.activeElement.id ? '#' + document.activeElement.id : ''), s: byId(1).s }))));
  const pos = () => p.evaluate(() => { R = null; const o = byId(1), r = cv.getBoundingClientRect(), v = G.view; return [r.left + v.ox + o.v[0] * v.s, r.top + v.oy - o.v[1] * v.s]; });
  let [ax, ay] = await pos();
  await p.mouse.click(ax, ay); await sleep(250); await snap('chọn A');
  // KHÔNG đụng dropdown: chỉ bấm h
  await p.keyboard.press('h'); await sleep(250); await snap('h lần 1 (không dropdown)');
  await p.keyboard.press('h'); await sleep(250); await snap('h lần 2');
  // sau khi hiện lại A có thể đã bị bỏ chọn khi ẩn? chọn lại
  await p.mouse.click(ax, ay); await sleep(250); await snap('click A lại');
  await p.keyboard.press('h'); await sleep(250); await snap('h lần 3');
  await b.close();
})();
