// Thăm dò: khi dropdown tùy biến (base-select) mở, phím được gửi tới phần tử nào?
// Dùng: node gen/r7_probe.js <scratchpad> [dist]
const { chromium } = require('playwright');
const S = process.argv[2];
const DIST = process.argv[3] || S + '/build/geometry-studio-dist';
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
  await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
  const p = await ctx.newPage();
  p.on('pageerror', e => console.log('PAGEERROR', e.message));
  await p.goto('file://' + DIST + '/index.html'); await sleep(900);
  console.log('base-select dùng được:', await p.evaluate(() => CSS.supports('appearance', 'base-select')));
  console.log('refine.css v7 nạp:', await p.evaluate(() => [...document.styleSheets].some(s => /refine\.css$/.test(s.href || '')) && getComputedStyle(document.querySelector('#right select') || document.body).appearance));
  const [x, y] = await p.evaluate(() => { const o = objs.find(o => o.t === 'P' && o.v); const r = cv.getBoundingClientRect(), v = G.view; return [r.left + v.ox + o.v[0] * v.s, r.top + v.oy - o.v[1] * v.s]; });
  await p.mouse.click(x, y); await sleep(300);
  await p.evaluate(() => { window.__k = []; addEventListener('keydown', e => window.__k.push({ key: e.key, t: e.target.tagName, inSel: !!(e.target.closest && e.target.closest('select')), open: (() => { try { return !!document.querySelector('select:open') } catch (_) { return null } })() }), true); });
  const n = await p.evaluate(() => document.querySelectorAll('#right select').length);
  console.log('số select trong bảng phải:', n);
  const sel = p.locator('#right select').nth(1);
  await sel.click(); await sleep(400);
  console.log('sau khi click: activeElement =', await p.evaluate(() => { const a = document.activeElement; return a.tagName + (a.id ? '#' + a.id : '') }), '| select:open =', await p.evaluate(() => !!document.querySelector('select:open')));
  const snap = () => p.evaluate(() => ({ sel, sh: byId(sel) ? byId(sel).s.sh : null, tool, objs: objs.length, open: !!document.querySelector('select:open'), ae: document.activeElement.tagName }));
  console.log('trước:', JSON.stringify(await snap()));
  await p.screenshot({ path: S + '/shots/r7-probe-open.png' });
  for (const k of ['ArrowDown', 'h', 'Backspace', 'Escape']) {
    await p.keyboard.press(k); await sleep(250);
    console.log('sau phím', k, JSON.stringify(await snap()));
  }
  console.log('keydown ghi được:', JSON.stringify(await p.evaluate(() => window.__k)));
  await b.close();
})();
