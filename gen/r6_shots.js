// Chụp ảnh giao diện v4 + refine.css (v6) để soát bằng mắt.
// Dùng: node gen/r6_shots.js <scratchpad> [tiền tố ảnh]
const { chromium } = require('playwright');
const S = process.argv[2];
const PFX = process.argv[3] || 'r6';
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const b = await chromium.launch();
  const mk = async (w, h, extra = {}) => {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, ...extra });
    await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
    await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
    const p = await ctx.newPage();
    p.on('pageerror', e => console.log('PAGEERROR', e.message));
    await p.goto('file://' + S + '/build/geometry-studio-dist/index.html'); await sleep(900);
    return { ctx, p };
  };
  const shot = (p, n) => p.screenshot({ path: `${S}/shots/${PFX}-${n}.png` });
  const M = (p, x, y) => p.evaluate(([x, y]) => { const r = cv.getBoundingClientRect(), v = G.view; return [r.left + v.ox + x * v.s, r.top + v.oy - y * v.s]; }, [x, y]);
  const firstPt = p => p.evaluate(() => { const o = objs.find(o => o.t === 'P' && o.v); return o ? o.v : null; });

  // ---- máy tính, sáng ----
  {
    const { ctx, p } = await mk(1440, 900);
    await shot(p, 'light-start');
    const v = await firstPt(p);
    const [x, y] = await M(p, v[0], v[1]);
    await p.mouse.click(x, y); await sleep(300);
    await shot(p, 'light-sel');
    await p.mouse.click(x, y, { button: 'right' }); await sleep(400);
    await shot(p, 'light-ctx');
    await p.keyboard.press('Escape'); await p.mouse.click(700, 760); await sleep(150);
    await p.click('#right .i-btn[data-help="sec.props"]'); await sleep(300);
    await shot(p, 'light-help');
    await p.keyboard.press('Escape'); await sleep(100);
    // module không gian / bảng
    await p.click('button.mod[data-mod=space]'); await sleep(700); await shot(p, 'light-space');
    await p.click('button.mod[data-mod=table]'); await sleep(700); await shot(p, 'light-table');
    await p.click('button.mod[data-mod=plane]'); await sleep(500);
    // Full
    await p.click('#fullBtn'); await sleep(600); await shot(p, 'light-full');
    await p.click('#fsCrop'); await sleep(700); await shot(p, 'light-crop');
    await p.keyboard.press('Escape'); await sleep(200);
    await p.keyboard.press('Escape'); await sleep(500);
    // TikZ
    await p.click('#exportBtn'); await sleep(900); await shot(p, 'light-tikz');
    await ctx.close();
  }
  // ---- máy tính, tối ----
  {
    const { ctx, p } = await mk(1440, 900);
    await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; }); await sleep(300);
    await shot(p, 'dark-start');
    const v = await firstPt(p);
    const [x, y] = await M(p, v[0], v[1]);
    await p.mouse.click(x, y); await sleep(300);
    await p.mouse.click(x, y, { button: 'right' }); await sleep(400);
    await shot(p, 'dark-ctx');
    await p.keyboard.press('Escape'); await p.mouse.click(700, 760); await sleep(150);
    await p.click('#fullBtn'); await sleep(600);
    await p.click('#fsCrop'); await sleep(700); await shot(p, 'dark-crop');
    await ctx.close();
  }
  // ---- điện thoại ----
  {
    const { ctx, p } = await mk(390, 844, { hasTouch: true, isMobile: true });
    await shot(p, 'mob-start');
    await ctx.close();
  }
  await b.close();
})();
