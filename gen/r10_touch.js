// Kéo nhãn trong Xem trước bằng ngón tay (điện thoại 390x844)
const { chromium } = require('playwright');
const S = process.argv[2];
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (n, c, x) => { console.log((c ? 'PASS ' : 'FAIL ') + n + (x !== undefined ? '  ' + JSON.stringify(x) : '')); if (!c) fails++; };
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType: 'text/css', body: '' })); await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + S + '/build/geometry-studio-dist/index.html'); await sleep(900);
  await p.evaluate(() => TZX.ready());
  const cdp = await ctx.newCDPSession(p);
  const touch = async (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  await p.evaluate(() => document.getElementById('exportBtn').click()); await sleep(600);
  const lay = await p.evaluate(() => { const d = document.getElementById('tz'), r = document.getElementById('tzpv').getBoundingClientRect(); return { open: d.open, pv: { x: r.x, y: r.y, w: r.width, h: r.height }, sw: document.documentElement.scrollWidth, vw: innerWidth, seg: document.getElementById('tzseg').getBoundingClientRect().height }; });
  ok('điện thoại: hộp Xuất TikZ mở, khung xem trước nằm trong màn hình, không tràn ngang', lay.open && lay.pv.x >= 0 && lay.pv.x + lay.pv.w <= lay.vw + 1 && lay.sw <= lay.vw + 1, lay);
  const nodeC = () => p.evaluate(() => { const g = [...document.querySelectorAll('#tzpv .tzn[data-lm]')].find(g => JSON.parse(g.getAttribute('data-lm')).id === 3); g.scrollIntoView({ block: 'center' }); const r = g.querySelector('.tzhit').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, r.width, r.height]; });
  let [x, y, w, h] = await nodeC();
  ok('vùng chạm của nhãn đủ lớn cho ngón tay (≥ 24px mỗi chiều)', w >= 24 && h >= 24, { w, h });
  const y0 = await p.evaluate(() => scrollY);
  await touch('touchStart', x, y); await sleep(60);
  for (let i = 1; i <= 8; i++) { await touch('touchMove', x + i * 4, y - i * 3); await sleep(20); }
  await touch('touchEnd'); await sleep(350);
  const st = await p.evaluate(() => ({ tl: byId(3).s.tl || null, sy: scrollY, ta: /\[shift=\{\(/.test(document.getElementById('tzta').value) }));
  ok('kéo nhãn C bằng ngón tay: có vị trí riêng (tl), mã có shift', !!st.tl && st.ta, st);
  ok('kéo nhãn bằng ngón tay không làm trang cuộn', Math.abs(st.sy - y0) < 2, { y0, sy: st.sy });
  // chạm hai lần liên tiếp: về tự động
  [x, y] = await nodeC();
  await touch('touchStart', x, y); await sleep(50); await touch('touchEnd'); await sleep(120);
  [x, y] = await nodeC();
  await touch('touchStart', x, y); await sleep(50); await touch('touchEnd'); await sleep(350);
  ok('chạm hai lần vào nhãn: về vị trí tự động', await p.evaluate(() => byId(3).s.tl === undefined));
  ok('không lỗi script', errs.length === 0, errs);
  await p.screenshot({ path: S + '/shots/r10-touch.png' });
  console.log(fails ? fails + ' KIỂM TRA HỎNG' : 'TẤT CẢ ĐẠT');
  await b.close();
})();
