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
  const cdp = await ctx.newCDPSession(p);
  const touch = async (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const posA = () => p.evaluate(() => { R = null; const o = byId(1), r = cv.getBoundingClientRect(), v = G.view; return [r.left + v.ox + o.v[0] * v.s, r.top + v.oy - o.v[1] * v.s]; });
  await p.evaluate(() => { cv.scrollIntoView({ block: 'center', behavior: 'instant' }); R = null; }); await sleep(300);
  let [x, y] = await posA();
  // chạm nhanh: chọn, không mở menu
  await touch('touchStart', x, y); await sleep(80); await touch('touchEnd'); await sleep(250);
  ok('chạm nhanh vào điểm: chọn điểm, không mở menu', await p.evaluate(() => sel === 1 && document.querySelector('#cm').style.display !== 'block'), await p.evaluate(() => ({ sel, cm: document.querySelector('#cm').style.display })));
  // nhấn giữ: mở menu
  await p.evaluate(() => { msSet([]); sel = null; refresh(); }); await sleep(100);
  [x, y] = await posA();
  await touch('touchStart', x, y); await sleep(750);
  const open = await p.evaluate(() => document.querySelector('#cm').style.display === 'block');
  await touch('touchEnd'); await sleep(250);
  ok('nhấn giữ lên điểm: mở menu khi đang giữ', open);
  ok('nhấc ngón tay: menu vẫn mở (không bị cú click giả đóng mất)', await p.evaluate(() => document.querySelector('#cm').style.display === 'block'));
  await p.screenshot({ path: S + '/shots/r5-touch-menu.png' });
  // chạm ra ngoài: đóng menu
  await touch('touchStart', 20, 330); await sleep(60); await touch('touchEnd'); await sleep(250);
  ok('chạm ra ngoài: menu đóng', await p.evaluate(() => document.querySelector('#cm').style.display !== 'block'));
  // kéo điểm bằng cảm ứng
  await p.evaluate(() => { msSet([]); sel = null; refresh(); R = null; }); [x, y] = await posA();
  const a0 = await p.evaluate(() => byId(1).a.slice());
  await touch('touchStart', x, y); await sleep(40); for (let i = 1; i <= 6; i++) { await touch('touchMove', x + i * 6, y - i * 4); await sleep(20); } await touch('touchEnd'); await sleep(250);
  const a1 = await p.evaluate(() => byId(1).a.slice());
  ok('kéo điểm bằng ngón tay: điểm di chuyển', Math.abs(a1[0] - a0[0]) > 0.3 && a1[1] > a0[1], { a0, a1 });
  // kéo vùng trống bằng một ngón: dịch hình (không vẽ vùng chọn, không xóa gì)
  await p.evaluate(() => { msSet([]); sel = null; refresh(); R = null; });
  const vw0 = await p.evaluate(() => ({ ox: G.view.ox, oy: G.view.oy, n: objs.length }));
  await touch('touchStart', 300, 400); await sleep(40); for (let i = 1; i <= 6; i++) { await touch('touchMove', 300 - i * 8, 400 + i * 8); await sleep(20); } await touch('touchEnd'); await sleep(200);
  const vw1 = await p.evaluate(() => ({ ox: G.view.ox, oy: G.view.oy, n: objs.length, rb: !!rb, msn: msN() }));
  ok('kéo một ngón trên nền: hình dịch theo, không vùng chọn, không xóa', Math.abs((vw1.ox - vw0.ox) + 48) < 4 && Math.abs((vw1.oy - vw0.oy) - 48) < 4 && !vw1.rb && vw1.n === vw0.n && vw1.msn === 0, { vw0, vw1 });
  ok('không có lỗi JS', errs.length === 0, errs);
  console.log(fails ? 'CÓ ' + fails + ' LỖI' : 'TẤT CẢ ĐẠT');
  await b.close();
})();
