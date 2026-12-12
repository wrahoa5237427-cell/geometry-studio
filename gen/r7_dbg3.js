const { chromium } = require('playwright');
const S = process.argv[2], THEME = process.argv[3] || 'dark';
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
  await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
  const p = await ctx.newPage();
  p.on('pageerror', e => console.log('PAGEERROR', e.message));
  p.on('console', m => { if (/^TZB/.test(m.text())) console.log(m.text()); });
  await p.goto('file://' + S + '/build/geometry-studio-dist/index.html'); await sleep(800);
  if (THEME === 'dark') { await p.click('#thm'); await sleep(300); }
  const [x, y] = await p.evaluate(() => { const o = objs.find(o => o.t === 'P' && o.v); const r = cv.getBoundingClientRect(), v = G.view; return [r.left + v.ox + o.v[0] * v.s, r.top + v.oy - o.v[1] * v.s]; });
  await p.mouse.click(x, y); await sleep(250);
  await p.evaluate(() => {
    const t0 = performance.now(); window.__t0 = t0;
    const orig = window.tzBuild; window.tzBuild = function () { console.log('TZB @' + Math.round(performance.now() - window.__t0) + 'ms ' + (new Error().stack.split('\n').slice(2, 6).map(s => s.trim().replace(/file:\/\/.*\//, '')).join(' <- '))); return orig.apply(this, arguments); };
    for (const t of ['input', 'change', 'pointerup', 'mouseup', 'click']) addEventListener(t, e => console.log('TZB ev ' + t + ' @' + Math.round(performance.now() - window.__t0) + 'ms target=' + e.target.tagName + (e.target.dataset && e.target.dataset.z ? '[' + e.target.dataset.z + ']' : '') + ' val=' + (e.target.value || '')), true);
  });
  console.log('--- mở hộp'); await p.click('#exportBtn');
  await sleep(1500);
  console.log('--- bấm select đầu @' + await p.evaluate(() => Math.round(performance.now() - window.__t0)));
  const first = p.locator('dialog[open] select:visible').first();
  await first.click(); await sleep(700);
  console.log('mode hiện tại:', await p.evaluate(() => TZ.mode + ' | font=' + TZ.font));
  await b.close();
})();
