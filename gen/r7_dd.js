// Mở từng dropdown (select) ở mọi màn hình, đo cỡ chữ/độ nằm trong khung, chụp ảnh.
// Dùng: node gen/r7_dd.js <scratchpad> [dist] [tiền tố ảnh]
const { chromium } = require('playwright');
const S = process.argv[2];
const DIST = process.argv[3] || S + '/build/geometry-studio-dist';
const PFX = process.argv[4] || 'r7dd';
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0;
const ok = (name, cond, extra) => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra !== undefined ? '  ' + JSON.stringify(extra) : '')); if (!cond) { fails++; process.exitCode = 1; } };

(async () => {
  const b = await chromium.launch();
  const run = async (theme, w, h) => {
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
    await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
    const p = await ctx.newPage();
    const errs = [];
    p.on('pageerror', e => errs.push(e.message));
    await p.goto('file://' + DIST + '/index.html'); await sleep(800);
    if (theme === 'dark') { await p.click('#thm'); await sleep(300); }  // nút đổi giao diện thật (gán data-theme lên <html>)
    const tag = `${theme}-${w}`;
    const measure = async (label) => {
      const info = await p.evaluate(() => {
        const s = document.querySelector('select:open');
        if (!s) return null;
        const opts = [...s.options].map(o => { const r = o.getBoundingClientRect(), cs = getComputedStyle(o); return { fs: parseFloat(cs.fontSize), top: r.top, bottom: r.bottom, left: r.left, right: r.right, h: r.height }; });
        const sr = s.getBoundingClientRect();
        return { n: opts.length, minFs: Math.min(...opts.map(o => o.fs)), inView: opts.every(o => o.top >= 0 && o.bottom <= innerHeight && o.left >= 0 && o.right <= innerWidth), minH: Math.min(...opts.map(o => o.h)), sel: { x: sr.x, y: sr.y, w: sr.width, h: sr.height }, id: s.id || s.className || s.name || '' };
      });
      ok(`dropdown mở được: ${label}`, !!info, info);
      if (info) {
        ok(`dropdown ${label}: chữ ≥ 14px`, info.minFs >= 14, info.minFs);
        ok(`dropdown ${label}: nằm trọn trong cửa sổ`, info.inView, info);
        ok(`dropdown ${label}: mỗi mục cao ≥ 32px`, info.minH >= 32, info.minH);
      }
      return info;
    };
    const openAndShot = async (loc, label, name) => {
      await loc.scrollIntoViewIfNeeded().catch(() => {});
      await loc.click({ timeout: 4000 }); await sleep(350);
      const info = await measure(label);
      await p.screenshot({ path: `${S}/shots/${PFX}-${tag}-${name}.png` });
      await p.keyboard.press('Escape'); await sleep(200);
      return info;
    };
    // --- mặt phẳng: chọn điểm A rồi mở "Vai trò"/"Kiểu nét"/"Số thập phân"
    const [x, y] = await p.evaluate(() => { const o = objs.find(o => o.t === 'P' && o.v); const r = cv.getBoundingClientRect(), v = G.view; return [r.left + v.ox + o.v[0] * v.s, r.top + v.oy - o.v[1] * v.s]; });
    await p.mouse.click(x, y); await sleep(250);
    const n = await p.locator('#right select:visible').count();
    for (let i = 0; i < n; i++) await openAndShot(p.locator('#right select:visible').nth(i), `bảng phải #${i}`, `props${i}`);
    // --- hộp Xuất TikZ
    await p.click('#exportBtn'); await p.waitForSelector('dialog[open] select', { state: 'visible', timeout: 5000 }).catch(() => {}); await sleep(900);
    const nz = await p.locator('dialog[open] select:visible').count();
    for (let i = 0; i < nz; i++) await openAndShot(p.locator('dialog[open] select:visible').nth(i), `TikZ #${i}`, `tikz${i}`);
    await p.click('#tzx'); await sleep(300);
    // --- Cắt hình (chế độ Full)
    await p.click('#fullBtn'); await sleep(500); await p.click('#fsCrop'); await sleep(600);
    const info = await openAndShot(p.locator('#cdpi'), 'Cắt hình (độ nét)', 'crop');
    // Esc đóng dropdown nhưng KHÔNG hủy Cắt hình; Esc lần hai mới hủy
    await p.click('#cdpi'); await sleep(250);
    await p.keyboard.press('Escape'); await sleep(250);
    ok('Cắt hình: Esc khi dropdown mở chỉ đóng dropdown, bảng Cắt hình còn', await p.evaluate(() => !!document.querySelector('#croptool') && !document.querySelector('select:open')));
    await p.keyboard.press('Escape'); await sleep(250);
    ok('Cắt hình: Esc lần hai (dropdown đã đóng) hủy Cắt hình', await p.evaluate(() => !document.querySelector('#croptool')));
    await p.keyboard.press('Escape'); await sleep(300);
    await p.evaluate(() => document.documentElement.classList.contains('full') && document.querySelector('#fsExit') && document.querySelector('#fsExit').click()); await sleep(300);
    // --- hình không gian, bảng
    await p.click('button.mod[data-mod=space]'); await sleep(700);
    const ns = await p.locator('#scmd select, #stage select:visible, #space select:visible').count();
    const vis = await p.evaluate(() => [...document.querySelectorAll('select')].filter(s => { const r = s.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(s).visibility !== 'hidden'; }).map(s => s.id || s.className || s.name || s.parentElement.id));
    console.log(tag, 'select nhìn thấy ở Hình không gian:', JSON.stringify(vis));
    const sl = p.locator('select:visible');
    const cnt = await sl.count();
    for (let i = 0; i < cnt; i++) await openAndShot(sl.nth(i), `không gian #${i}`, `space${i}`);
    await p.click('button.mod[data-mod=table]'); await sleep(700);
    const tl = p.locator('select:visible'); const ct = await tl.count();
    console.log(tag, 'select nhìn thấy ở Bảng:', ct);
    for (let i = 0; i < ct; i++) await openAndShot(tl.nth(i), `bảng #${i}`, `table${i}`);
    ok(`không lỗi JS (${tag})`, errs.length === 0, errs);
    await ctx.close();
  };
  const only = process.argv[5] || 'all';
  if (only === 'all' || only === 'light') await run('light', 1440, 900);
  if (only === 'all' || only === 'dark') await run('dark', 1440, 900);
  if (only === 'all' || only === 'mobile') await run('light', 390, 844);
  console.log(fails ? 'CÓ ' + fails + ' LỖI' : 'TẤT CẢ ĐẠT');
  await b.close();
})();
