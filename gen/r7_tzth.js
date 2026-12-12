// Hộp Xuất TikZ: bấm vào ô cài đặt khi giao diện tối KHÔNG được đổi giao diện hình (TZ.theme) và KHÔNG dựng lại hộp.
const { chromium } = require('playwright');
const S = process.argv[2], DIST = process.argv[3] || S + '/build/geometry-studio-dist';
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (n, c, x) => { console.log((c ? 'PASS ' : 'FAIL ') + n + (x !== undefined ? '  ' + JSON.stringify(x) : '')); if (!c) fails++; };
(async () => {
  const b = await chromium.launch();
  for (const mode of ['light-chưa-bấm', 'dark-nút-thật', 'light-sau-khi-bấm-hai-lần']) {
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
    await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
    await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto('file://' + DIST + '/index.html'); await sleep(800);
    if (mode === 'dark-nút-thật') { await p.click('#thm'); await sleep(250); }
    if (mode === 'light-sau-khi-bấm-hai-lần') { await p.click('#thm'); await sleep(150); await p.click('#thm'); await sleep(250); }
    await p.click('#exportBtn'); await sleep(1300);
    const th0 = await p.evaluate(() => TZ.theme);
    // bấm vào select "mode", mở ra rồi đóng bằng Esc; bấm vào vài chỗ khác trong ô cài đặt
    const sel = p.locator('dialog[open] select:visible').first();
    await sel.click(); await sleep(400);
    const open1 = await p.evaluate(() => !!document.querySelector('dialog[open] select:open'));
    ok(`[${mode}] bấm select đầu: danh sách mở và giữ mở`, open1);
    await p.keyboard.press('Escape'); await sleep(300);
    ok(`[${mode}] Esc chỉ đóng danh sách, hộp TikZ còn`, await p.evaluate(() => !!document.querySelector('dialog[open]') && !document.querySelector('select:open')));
    const inp = p.locator('dialog[open] input[type=checkbox]:visible').first();
    if (await inp.count()) { await inp.click(); await sleep(200); await inp.click(); await sleep(200); }
    const th1 = await p.evaluate(() => TZ.theme);
    ok(`[${mode}] giao diện hình giữ nguyên (không bị gán 'dark'/'light')`, th0 === th1 && !/^(dark|light)$/.test(th1), { th0, th1 });
    ok(`[${mode}] ô mã LaTeX vẫn sinh ra mã`, await p.evaluate(() => $('#tzta').value.includes('tikzpicture')));
    ok(`[${mode}] không lỗi JS`, errs.length === 0, errs);
    // chọn một giao diện hình khác vẫn hoạt động
    const cards = p.locator('dialog[open] button.theme'); const nc = await cards.count();
    if (nc > 1) { await cards.nth(1).click(); await sleep(300); const k = await p.evaluate(() => TZ.theme); ok(`[${mode}] bấm thẻ giao diện hình thứ 2 đổi được`, k !== th1 && !/^(dark|light)$/.test(k), { k }); }
    await ctx.close();
  }
  console.log(fails ? 'CÓ ' + fails + ' LỖI' : 'TẤT CẢ ĐẠT');
  await b.close();
})();
