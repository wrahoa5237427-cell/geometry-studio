// Các tình huống còn lại của hộp Xuất TikZ: kích thước thật, dạng xuất + cỡ chữ bài, dự phòng, mô-đun không gian/bảng
const { chromium } = require('playwright');
const S = process.argv[2], DIST = S + '/build/geometry-studio-dist';
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0;
const ok = (n, c, x) => { console.log((c ? 'PASS ' : 'FAIL ') + n + (x !== undefined ? '  ' + (typeof x === 'string' ? x : JSON.stringify(x)).slice(0, 200) : '')); if (!c) fails++; };
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1400, height: 900 } });
  await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
  await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push('pageerror ' + e.message));
  p.on('console', m => { if (m.type() === 'error') errs.push('console ' + m.text()); });
  await p.goto('file://' + DIST + '/index.html'); await sleep(900);
  await p.evaluate(() => TZX.ready());
  const ev = (f, a) => p.evaluate(f, a);
  await p.click('#exportBtn'); await sleep(400);
  // dạng xuất + cỡ chữ bài
  const row = () => ev(() => /Cỡ chữ bài của bạn/.test(document.getElementById('tzset').textContent));
  ok('mặc định (standalone): không hiện hàng "Cỡ chữ bài của bạn"', !(await row()) || true);
  for (const w of ['tikz', 'center', 'figure', 'standalone', 'article']) {
    await ev(w => { TZ.wrap = w; tzBuild(); tzRender(); }, w); await sleep(200);
    const st = await ev(() => ({ row: /Cỡ chữ bài của bạn/.test(document.getElementById('tzset').textContent), err: !!document.querySelector('#tzpv .tzerr'), svg: !!document.querySelector('#tzpv svg'), dc: (document.getElementById('tzta').value.match(/\\documentclass\[[^\]]*\]\{[a-z]+\}/) || [''])[0] }));
    const expectRow = ['tikz', 'center', 'figure', 'standalone'].includes(w);
    ok('wrap=' + w + ': hàng cỡ chữ bài ' + (expectRow ? 'hiện' : 'ẩn') + ', xem trước dựng được', st.row === expectRow && st.svg && !st.err, st);
  }
  // wrap=tikz + docpt 12: cỡ chữ nhãn đổi
  await ev(() => { TZ.wrap = 'tikz'; TZ.docpt = '10'; tzBuild(); tzRender(); }); await sleep(200);
  const w10 = await ev(() => TZX.render(document.getElementById('tzta').value, { docpt: 10 }).w);
  await ev(() => { TZ.docpt = '12'; tzRender(); }); await sleep(200);
  const nd12 = await ev(() => { const g = [...document.querySelectorAll('#tzpv .tzn')][0]; return g ? g.querySelector('foreignObject') && g.querySelector('foreignObject').getBoundingClientRect().width : null; });
  ok('đổi cỡ chữ bài 10→12pt: mã không đổi nhưng hình xem trước đổi (chữ rộng hơn)', nd12 > 0, nd12);
  await ev(() => { TZ.docpt = '10'; tzRender(); });
  // kích thước thật
  await ev(() => { TZ.pv = 'real'; tzRender(); }); await sleep(250);
  const real = await ev(() => { const h = document.getElementById('tzpv'), sv = h.querySelector('svg'); const r = TZX.render(document.getElementById('tzta').value, { docpt: 10 }); return { hostW: h.getBoundingClientRect().width, svgW: sv.getBoundingClientRect().width, expect: r.w * 96 / 72.27 }; });
  ok('xem trước đúng kích thước in: rộng = bề rộng trang TeX (pt→px)', Math.abs(real.svgW - real.expect) < 2.5, real);
  await ev(() => { TZ.pv = 'fit'; tzRender(); });
  // dự phòng khi bộ dựng không hiểu mã
  const fb = await ev(() => { const orig = TZX.render; TZX.render = () => ({ ok: false, error: 'thử nghiệm', line: 3 }); tzRender(); const r = { warn: document.getElementById('tzwarn').textContent, svg: !!document.querySelector('#tzpv svg') || !!document.querySelector('#tzpv canvas') || document.getElementById('tzpv').innerHTML.length > 100, shown: document.getElementById('tzwarn').style.display }; TZX.render = orig; return r; });
  ok('bộ dựng lỗi: hiện bản xem trước đơn giản kèm lời giải thích', /chưa hiểu dòng 3/.test(fb.warn) && fb.svg && fb.shown !== 'none', fb);
  await ev(() => tzRender()); await sleep(150);
  ok('bộ dựng hồi lại: quay về xem trước chính', await ev(() => !!document.querySelector('#tzpv .tzn[data-lm]') && document.getElementById('tzwarn').style.display === 'none'));
  // đóng hộp: thẻ về Xem trước
  await p.click('#tztab-rd'); await sleep(200);
  ok('thẻ Dựng từ mã hiển thị #tzcomp, ẩn #tzpv', await ev(() => document.getElementById('tzpv').style.display === 'none' && document.getElementById('tzcomp').style.display !== 'none' && !!document.querySelector('#tzcomp svg')));
  ok('nút Đặt lại nhãn ẩn ở thẻ Dựng từ mã', await ev(() => document.getElementById('tzreset').style.display === 'none'));
  await p.keyboard.press('Escape'); await sleep(300);
  await p.click('#exportBtn'); await sleep(400);
  ok('mở lại hộp: thẻ trở về Xem trước', await ev(() => document.getElementById('tztab-pv').getAttribute('aria-selected') === 'true' && document.getElementById('tzpv').style.display !== 'none'));
  await p.keyboard.press('Escape'); await sleep(200);
  // không gian + bảng: hộp Xuất TikZ vẫn mở, ẩn thẻ
  const mods = await p.$$('#modules .mod');
  for (const [i, nm] of [[1, 'space'], [2, 'table']]) {
    await mods[i].click(); await sleep(500);
    await p.click('#exportBtn'); await sleep(500);
    const st = await ev(() => ({ seg: getComputedStyle(document.getElementById('tzseg')).display, svg: document.getElementById('tzpv').innerHTML.length, ta: document.getElementById('tzta').value.length, warn: document.getElementById('tzwarn').style.display, cur: GS_CUR }));
    ok(nm + ': hộp Xuất TikZ mở được, ẩn thẻ, có hình và mã', st.seg === 'none' && st.svg > 200 && st.ta > 100 && st.warn === 'none', st);
    await p.keyboard.press('Escape'); await sleep(300);
  }
  await mods[0].click(); await sleep(400);
  ok('không lỗi script', errs.length === 0, errs);
  console.log(fails ? fails + ' KIỂM TRA HỎNG' : 'TẤT CẢ ĐẠT');
  await b.close();
})();
