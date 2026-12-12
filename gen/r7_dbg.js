const { chromium } = require('playwright');
const S = process.argv[2], THEME = process.argv[3] || 'dark';
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
  await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
  const p = await ctx.newPage();
  await p.goto('file://' + S + '/build/geometry-studio-dist/index.html'); await sleep(800);
  if (THEME === 'dark') { await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; }); await sleep(250); }
  const [x, y] = await p.evaluate(() => { const o = objs.find(o => o.t === 'P' && o.v); const r = cv.getBoundingClientRect(), v = G.view; return [r.left + v.ox + o.v[0] * v.s, r.top + v.oy - o.v[1] * v.s]; });
  await p.mouse.click(x, y); await sleep(250);
  await p.click('#exportBtn'); await sleep(1200);
  const list = () => p.evaluate(() => [...document.querySelectorAll('dialog[open] select')].map(s => { const r = s.getBoundingClientRect(); return { z: s.dataset.z || s.id || s.getAttribute('aria-label'), vis: r.width > 0 && r.height > 0, val: s.value, y: Math.round(r.y), w: Math.round(r.width), open: s.matches(':open') }; }));
  console.log(THEME, 'ban đầu', JSON.stringify(await list()));
  const s0 = p.locator('dialog[open] select:visible').first();
  await s0.click(); await sleep(400);
  console.log('sau click 1', JSON.stringify(await list()));
  await p.keyboard.press('Escape'); await sleep(300);
  console.log('sau Esc', JSON.stringify(await list()));
  console.log('dialog còn mở?', await p.evaluate(() => !!document.querySelector('dialog[open]')));
  await b.close();
})();
