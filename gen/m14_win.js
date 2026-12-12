// #8 (gộp từ bản thử): cửa sổ xuất tự căn theo đồ thị hàm số, chữ O tránh đường cong, bước nhãn π, vạch trục y khi khung thấp.
// Chạy: NODE_PATH=$(npm root -g) node gen/m14_win.js /home/claude/gs
const { chromium } = require('playwright');
const S = process.argv[2], DIST = S + '/build/geometry-studio-dist';
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch();
  const errs = []; let fails = 0, total = 0;
  const ok = (name, cond, extra) => { total++; if (!cond) fails++; console.log((cond ? 'OK  ' : 'FAIL') + ' ' + name + (cond ? '' : ' ' + String(JSON.stringify(extra)).slice(0, 600))); };
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
  await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
  const p = await ctx.newPage();
  p.on('pageerror', e => errs.push('pageerror ' + e.message));
  p.on('console', m => { if (m.type() === 'error' && !/fonts\./.test(m.text())) errs.push('console ' + m.text()) });
  p.on('dialog', d => d.accept());
  await p.goto('file://' + DIST + '/index.html'); await sleep(600);
  await p.evaluate(() => { try { localStorage.clear() } catch (e) {} });
  await p.goto('file://' + DIST + '/index.html'); await sleep(600);

  // dựng cảnh mới từ các dòng lệnh thật trong ô Nhập; trả các kiểu đối tượng đã tạo
  const scene = async cmds => {
    await p.evaluate(() => { objs.length = 0; nid = 1; G.grid = 0; G.axes = 0; msSet([]); tool = 'sel'; pend = []; G.view = { ox: cv.getBoundingClientRect().width / 2, oy: cv.getBoundingClientRect().height / 2, s: 40 }; recompute(); hist = [snap()]; hi = 0; refresh() });
    for (const c of cmds) { await p.click('#ain'); await p.fill('#ain', c); await p.keyboard.press('Enter'); await sleep(160) }
    return p.evaluate(() => objs.map(o => o.t + ':' + o.n).join(','));
  };
  // cửa sổ tự động (có trục), chữ O, bước chia
  const win = (opt, sc) => p.evaluate(([opt, sc]) => { const o = { ...TZ, win: 'auto', axes: 1, quad: 'all', pi: 0, xs: 0, ys: 0, ...(opt || {}) }, w = tzWindow(o), a = tzAxes(w, o, sc || 2), v = box();
    return { w: [w.x0, w.x1, w.y0, w.y1], v: [v.x0, v.x1, v.y0, v.y1], sx: a.sx, sy: a.sy, oa: a.oa, tx: a.tx.length, ty: a.ty.length } }, [opt, sc]);
  const inside = (r, x, y) => r.w[0] <= x && x <= r.w[1] && r.w[2] <= y && y <= r.w[3];
  const sameView = r => r.w[0] <= r.v[0] + 1e-9 && r.w[1] >= r.v[1] - 1e-9 && r.w[2] <= r.v[2] + 1e-9 && r.w[3] >= r.v[3] - 1e-9;

  // 1. parabol: khung ôm nghiệm, đỉnh, giao Oy; không phải khung nhìn của canvas
  let k = await scene(['f(x)=x^2-4x+3']);
  ok('1 tạo được hàm số', k == 'Fn:f', k);
  let r = await win();
  ok('1 khung chứa nghiệm 1, 3', inside(r, 1, 0) && inside(r, 3, 0), r);
  ok('1 khung chứa đỉnh (2; −1) và giao Oy (0; 3)', inside(r, 2, -1) && inside(r, 0, 3), r);
  ok('1 khung gọn (rộng ≤ 12, cao ≤ 12), không phải khung nhìn', r.w[1] - r.w[0] <= 12 && r.w[3] - r.w[2] <= 12 && !sameView(r), r);
  // độc lập với độ phóng / vị trí khung vẽ
  const r2 = await p.evaluate(() => { G.view = { ox: 100, oy: 700, s: 9 }; const w = tzWindow({ ...TZ, win: 'auto', axes: 1, quad: 'all', pi: 0 }); return [w.x0, w.x1, w.y0, w.y1] });
  ok('1 phóng/kéo khung vẽ không đổi khung xuất', JSON.stringify(r2) == JSON.stringify(r.w), [r2, r.w]);
  const r3 = await win({ win: 'view' });
  ok('1 win=view vẫn là khung nhìn', r3.w[0] != r.w[0] || r3.w[1] != r.w[1], r3);

  // 2. sin: ±2π khi chọn nhãn π, y ôm [−1; 1]
  k = await scene(['f(x)=sin(x)']);
  r = await win();
  ok('2 sin: khung rộng hơn 2 chu kỳ', r.w[0] <= -6.3 && r.w[1] >= 6.3 && inside(r, 0, 1) && inside(r, 0, -1), r);
  r = await win({ pi: 1 });
  ok('2 sin + nhãn π: x đúng [−2π; 2π]', Math.abs(r.w[0] + 2 * Math.PI) < 1e-9 && Math.abs(r.w[1] - 2 * Math.PI) < 1e-9 && inside(r, 0, 1) && inside(r, 0, -1), r);

  // 3. 1/x: tiệm cận không kéo khung y ra vô cực
  k = await scene(['f(x)=1/x']);
  r = await win();
  ok('3 1/x: khung hữu hạn, cao ≤ 12', r.w.every(Number.isFinite) && r.w[3] - r.w[2] <= 12 && r.w[1] - r.w[0] <= 16, r);

  // 4. hàm bậc nhất: O sang phải-dưới vì đồ thị đi qua góc dưới-trái
  k = await scene(['f(x)=x']);
  r = await win();
  ok('4 y = x: chữ O tránh góc III', r.oa == 'north west', r);
  k = await scene(['f(x)=x^2-4x+3']);
  r = await win();
  ok('4 parabol: chữ O giữ góc dưới-trái (không bị cắt)', r.oa == 'north east', r);
  k = await scene(['f(x)=x']);
  r = await win({ quad: 'q1' });
  ok('4 chỉ góc phần tư I: chữ O theo góc phần tư, không theo hàm', r.oa == 'north east', r);

  // 5. hàm + điểm: khung gồm cả điểm
  k = await scene(['f(x)=x^2', 'A=(5,20)']);
  r = await win();
  ok('5 hàm + điểm xa: khung chứa điểm A(5; 20)', k == 'Fn:f,P:A' && inside(r, 5, 20) && inside(r, 0, 0), [k, r]);

  // 6. hai hàm
  k = await scene(['f(x)=x^2-2', 'g(x)=x']);
  r = await win();
  ok('6 hai hàm: chứa nghiệm ±√2 của f và gốc', inside(r, 1.4142, 0) && inside(r, -1.4142, 0) && inside(r, 0, -2), r);

  // 7. có miền / tích phân / bất phương trình: khung như cũ (gộp khung nhìn)
  k = await scene(['f(x)=x^2-2', 'y<x']);
  r = await win();
  ok('7 hàm + bất phương trình: khung ⊇ khung nhìn', /Ineq/.test(k) && sameView(r), [k, r]);
  k = await scene(['f(x)=x^2-2', 'Integral(f,0,2)']);
  r = await win();
  ok('7 hàm + tích phân: khung ⊇ khung nhìn', /FCalc|Integ/.test(k) && sameView(r), [k, r]);

  // 8. tuỳ chọn tự đặt vẫn nguyên
  k = await scene(['f(x)=x^2']);
  r = await win({ win: 'custom', x0: -2, x1: 3, y0: -1, y1: 9 });
  ok('8 win=custom giữ đúng số đã đặt', r.w[0] == -2 && r.w[1] == 3 && r.w[2] == -1 && r.w[3] == 9, r);

  // 9. bước nhãn π theo cỡ hình (đơn vị trên mỗi cm)
  const ps = sc => p.evaluate(sc => { const o = { ...TZ, win: 'custom', x0: -7, x1: 7, y0: -2, y1: 2, axes: 1, quad: 'all', pi: 1, xs: 0, ys: 0 }; return tzAxes(tzWindow(o), o, sc).sx / Math.PI }, sc);
  ok('9 π: không biết cỡ → π/2', Math.abs(await ps(0) - .5) < 1e-9, await ps(0));
  ok('9 π: 2 đơn vị/cm → bước π (nhãn cách ≥ 1,15 cm)', Math.abs(await ps(2) - 1) < 1e-9, await ps(2));
  ok('9 π: 1 đơn vị/cm → bước π/2', Math.abs(await ps(1) - .5) < 1e-9, await ps(1));
  ok('9 π: 6 đơn vị/cm → bước ≥ 2π, nhãn không chen nhau', await ps(6) >= 2, await ps(6));

  // 10. khung thấp: trục y vẫn có vạch (bước 2 không rơi vào [−1; 1])
  const lo = await p.evaluate(() => { const o = { ...TZ, win: 'custom', x0: -3, x1: 3, y0: -1, y1: 1, axes: 1, quad: 'all', pi: 0, xs: 0, ys: 0 }, a = tzAxes(tzWindow(o), o, 2); return { sy: a.sy, ty: a.ty.length, ty2: a.ty } });
  ok('10 khung y ∈ [−1; 1], 2 đơn vị/cm: vẫn có vạch chia trên Oy', lo.ty > 0 && lo.sy < 2, lo);
  const hi2 = await p.evaluate(() => { const o = { ...TZ, win: 'custom', x0: -3, x1: 3, y0: -9, y1: 9, axes: 1, quad: 'all', pi: 0, xs: 0, ys: 0 }, a = tzAxes(tzWindow(o), o, 2); return { sy: a.sy, ty: a.ty.length } });
  ok('10 khung cao bình thường: bước chia không bị đổi', hi2.sy >= 2 && hi2.ty > 0, hi2);

  // 11. xuất TikZ thật cho cảnh hàm số tự căn: mã chứa trục, nhãn π, không NaN
  k = await scene(['f(x)=sin(x)']);
  const code = await p.evaluate(() => { try { return tzGenerate({ ...TZ, win: 'auto', axes: 1, quad: 'all', pi: 1, wrap: 'tikz' }) } catch (e) { return 'ERR ' + e.message } });
  ok('11 mã TikZ không lỗi', typeof code == 'string' && !/^ERR/.test(code) && code.length > 200, String(code).slice(0, 200));
  ok('11 mã TikZ có nhãn π, hàm sin, không có NaN/Infinity', /\\pi/.test(code) && /plot|sin/.test(code) && !/NaN|Infinity|undefined/.test(code), String(code).slice(0, 400));
  const code2 = await p.evaluate(() => tzGenerate({ ...TZ, win: 'auto', axes: 1, quad: 'all', pi: 0, wrap: 'tikz' }));
  ok('11 cùng cảnh, không chọn π: có nhãn số thường, không có \\pi trên nhãn trục', !/node\[[^\]]*\] at \([^)]*\) \{\$\\(frac\{)?\\pi/.test(code2) && /\{\$-?\d/.test(code2), code2.slice(0, 500));

  ok('không có lỗi trang/console', errs.length == 0, errs);
  console.log(`\n${total - fails}/${total} đạt`);
  await b.close();
  process.exit(fails ? 1 : 0);
})();
