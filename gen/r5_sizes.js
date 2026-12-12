// Kiểm tra cỡ chữ >= 14px và vùng chạm ở các giao diện mới (cắt hình, Full, menu, hộp TikZ, chọn nhiều)
const { chromium } = require('playwright');
const S = process.argv[2];
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0;
(async () => {
  const b = await chromium.launch();
  for (const [w, h, scheme] of [[1600, 900, 'light'], [1600, 900, 'dark'], [390, 844, 'light']]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, colorScheme: scheme, hasTouch: w < 500 });
    await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType: 'text/css', body: '' })); await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto('file://' + S + '/build/geometry-studio-dist/index.html'); await sleep(800);
    const scan = (label) => p.evaluate((label) => {
      const bad = [];
      const roots = [...document.querySelectorAll('#crop,#fsbar,#cm,dialog[open],#props,#top,#list,#cmd,#toolbar,#hint')];
      for (const r of roots) {
        const cs0 = getComputedStyle(r); if (cs0.display === 'none') continue;
        const walker = document.createTreeWalker(r, NodeFilter.SHOW_TEXT);
        let n; while ((n = walker.nextNode())) {
          const t = n.textContent.trim(); if (!t) continue; const el = n.parentElement; if (!el || el.closest('svg')) continue;
          const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden') continue;
          const rc = el.getBoundingClientRect(); if (rc.width === 0 || rc.height === 0) continue;
          const kr = el.closest('.katex'); if (kr && kr.closest('.katex-mathml, [aria-hidden="false"]') ) continue; const fs = kr ? parseFloat(getComputedStyle(kr).fontSize) : parseFloat(cs.fontSize); if (fs < 13.95 && !el.closest('.i-btn')) bad.push(Math.round(fs * 10) / 10 + 'px ' + el.tagName + '.' + (el.className || '') + ' "' + t.slice(0, 24) + '"');
        }
      }
      return bad;
    }, label);
    const res = {};
    res.base = await scan('base');
    await p.evaluate(() => document.querySelector('#cropBtn').click()); await sleep(400); res.crop = await scan('crop'); await p.keyboard.press('Escape'); await sleep(100);
    await p.evaluate(() => document.querySelector('#fullBtn').click()); await sleep(500); res.full = await scan('full'); await p.evaluate(() => document.querySelector('#fsExit').click()); await sleep(300);
    // menu
    await p.evaluate(() => { cv.scrollIntoView({ block: 'center', behavior: 'instant' }); R = null; }); await sleep(250);
    const pos = await p.evaluate(() => { const o = byId(1), r = cv.getBoundingClientRect(), v = G.view; return [r.left + v.ox + o.v[0] * v.s, r.top + v.oy - o.v[1] * v.s]; });
    if (pos[0] > 0 && pos[0] < w && pos[1] > 0 && pos[1] < h) { await p.mouse.click(pos[0], pos[1], { button: 'right' }); await sleep(350); }
    res.menu = await scan('menu'); res.menuOpen = (await p.evaluate(() => document.querySelector('#cm').style.display === 'block')) ? [] : ['menu không mở ở ' + w + 'x' + h + ' tại ' + JSON.stringify(pos)];
    await p.keyboard.press('Escape'); await p.evaluate(() => { document.querySelector('#cm').style.display = 'none'; msSet([1, 2, 3]); refresh(); }); await sleep(200); res.multi = await scan('multi');
    await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /Xuất TikZ/.test(x.textContent)); b.click(); }); await sleep(1500); res.tz = await scan('tz');
    console.log(`[${w}x${h} ${scheme}]`, JSON.stringify(res), errs.length ? 'ERR ' + errs : '');
    for (const k in res) if (res[k].length) fails++;
    await ctx.close();
  }
  console.log(fails ? 'CÓ MỤC DƯỚI 14px' : 'TẤT CẢ ≥ 14px');
  await b.close();
})();
