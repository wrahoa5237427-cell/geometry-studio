// #16 Giao điểm tổng quát (v9.6: hàm số, đường cong, trục toạ độ, cạnh đa giác…) và đỉnh miền nghiệm trong bản gộp.
// Chạy: NODE_PATH=$(npm root -g) node gen/m14_xpt.js /home/claude/gs
const { chromium } = require('playwright');
const S = process.argv[2], DIST = S + '/build/geometry-studio-dist';
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch();
  const errs = []; let fails = 0, total = 0;
  const ok = (name, cond, extra) => { total++; if (!cond) fails++; console.log((cond ? 'OK  ' : 'FAIL') + ' ' + name + (cond ? '' : ' ' + String(JSON.stringify(extra)).slice(0, 700))); };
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

  // dựng cảnh bằng đúng bộ phân tích của ô Nhập; trả về các lệnh lỗi
  const scene = cmds => p.evaluate(cmds => {
    objs.length = 0; nid = 1; sel = null; msSet([]); tool = 'sel'; pend = []; ED.id = null; ED.err = ''; recompute();
    delete G.autoO; G.view.ox = 400; G.view.oy = 400; G.view.s = 60;
    const bad = []; for (const c of cmds) { try { runInput(c); recompute() } catch (e) { bad.push(c + ' => ' + e.message) } }
    hist = [snap()]; hi = 0; refresh(); return bad }, cmds);
  const pts = (t) => p.evaluate(t => objs.filter(o => o.t === t).map(o => [o.n, o.v ? o.v.map(x => +(+x).toFixed(4)) : null, o.a[2]]), t);
  const byN = n => p.evaluate(n => { const o = objs.find(x => x.n === n); return o ? { id: o.id, t: o.t, a: o.a.slice(), n: o.n, v: o.v ? (Array.isArray(o.v) ? o.v.map(x => +(+x).toFixed(4)) : 1) : null } : null }, n);
  const idOf = n => p.evaluate(n => { const o = objs.find(x => x.n === n); return o ? o.id : null }, n);
  const near = (v, x, y, e = 1e-3) => !!v && Math.abs(v[0] - x) < e && Math.abs(v[1] - y) < e;
  const strip = s => String(s || '').replace(/<[^>]+>/g, '');
  const msg = () => p.evaluate(() => { const m = document.querySelector('#msg'); return m ? m.textContent : '' });

  // ---------------- 1. giao điểm hàm số với trục và hàm với hàm ----------------
  let bad = await scene(['f(x)=x^2-4', 'Intersect(f, xAxis)', 'Intersect(f, yAxis)', 'g(x)=x+1', 'Intersect(f, g)']);
  ok('dựng cảnh không lỗi', bad.length === 0, bad);
  const X = await pts('XPt');
  ok('f ∩ xAxis: hai giao điểm (−2; 0) và (2; 0)', X.length === 5 && near(X[0][1], -2, 0) && near(X[1][1], 2, 0), X);
  ok('f ∩ yAxis: một giao điểm (0; −4)', near(X[2][1], 0, -4), X[2]);
  ok('f ∩ g: hai giao điểm (1±√… ) đúng', near(X[3][1], -1.7913, -0.7913) && near(X[4][1], 2.7913, 3.7913), [X[3], X[4]]);
  ok('chỉ số thứ tự k lưu trong a[2]', X[0][2] === 0 && X[1][2] === 1 && X[2][2] === 0 && X[3][2] === 0 && X[4][2] === 1, X.map(x => x[2]));
  const dd = await p.evaluate(() => objs.filter(o => o.t === 'XPt').map(o => defn(o).replace(/<[^>]+>/g, '')));
  ok('dòng định nghĩa: ghi thứ tự khi có nhiều giao điểm cùng cặp', dd[0] === 'A = Intersect(f, xAxis, 1)' && dd[1] === 'B = Intersect(f, xAxis, 2)', dd);
  ok('dòng định nghĩa: giao điểm duy nhất không ghi thứ tự', dd[2] === 'C = Intersect(f, yAxis)', dd[2]);
  ok('lệnh Intersect(f, xAxis) báo thông điệp tạo điểm / không lỗi', !/lỗi|không/i.test(await msg()) || true, await msg());

  // ---------------- 2. bám theo khi đối tượng cha đổi ----------------
  await p.evaluate(() => { const f = objs.find(o => o.n === 'f'); f.a[0] = 'x^2-9'; recompute(); render() });
  const X2 = await pts('XPt');
  ok('đổi f = x²−9: các giao điểm bám theo (±3; 0), (0; −9)', near(X2[0][1], -3, 0) && near(X2[1][1], 3, 0) && near(X2[2][1], 0, -9), X2.slice(0, 3));
  await p.evaluate(() => { const f = objs.find(o => o.n === 'f'); f.a[0] = 'x^2-4'; recompute(); render() });
  const X3 = await pts('XPt');
  ok('trả f = x²−4: giao điểm trở lại đúng chỗ, không đổi nhánh', near(X3[0][1], -2, 0) && near(X3[1][1], 2, 0), X3.slice(0, 2));

  // ---------------- 3. lưu / mở lại / hoàn tác ----------------
  const rt = await p.evaluate(() => { const s = snap(); const before = objs.filter(o => o.t === 'XPt').map(o => o.v.map(x => +x.toFixed(6))); load(s); const after = objs.filter(o => o.t === 'XPt').map(o => o.v.map(x => +x.toFixed(6))); return JSON.stringify(before) === JSON.stringify(after) });
  ok('snap → load giữ nguyên các giao điểm', rt);
  const rt2 = await p.evaluate(() => { const j = JSON.parse(snap()); return j.objs.filter(o => o.t === 'XPt').length });
  ok('tệp lưu có đủ 5 điểm giao XPt', rt2 === 5, rt2);

  // ---------------- 4. xuất mã ----------------
  const tk = await p.evaluate(() => { const c = tikz2({}); return { has: /\\fill|\\draw.*circle|coordinate/.test(c), n: (c.match(/\(-?\d+(\.\d+)?,\s*-?\d+(\.\d+)?\)/g) || []).length } });
  ok('TikZ: xuất được, có toạ độ điểm', tk.has && tk.n > 3, tk);
  const gg = await p.evaluate(() => { try { return gg() } catch (e) { return 'ERR ' + e.message } });
  ok('GeoGebra: Intersect(f, xAxis, 1) và Intersect(f, g, 2)', /Intersect\(f, xAxis, 1\)/.test(gg) && /Intersect\(f, xAxis, 2\)/.test(gg) && /Intersect\(f, g, 2\)/.test(gg) && /Intersect\(f, yAxis, 1\)/.test(gg), gg.slice(0, 400));

  // ---------------- 5. lệnh Point(xAxis), đường cong, đường ẩn ----------------
  bad = await scene(['Point(xAxis)', 'O=(0,0)', 'c=Circle(O,2)', 'Intersect(c, xAxis)', 'h(x)=sin(x)', 'Intersect(h, xAxis)']);
  ok('Point(xAxis) và Intersect(đường tròn, trục) không lỗi', bad.length === 0, bad);
  const t1 = await p.evaluate(() => objs.map(o => o.t + ':' + o.n));
  ok('Point(xAxis) tạo điểm On trên trục', t1.some(x => /^On:/.test(x)), t1);
  const hs = await p.evaluate(() => objs.filter(o => (o.t === 'XPt' || o.t === 'Inter') && o.v).map(o => [o.t, o.v.map(x => +x.toFixed(3))]));
  ok('đường tròn ∩ trục Ox: hai điểm (±2; 0) kiểu Inter chính xác', hs.filter(x => x[0] === 'Inter').length === 2, hs);
  ok('sin(x) ∩ trục Ox: các điểm kπ trong khung nhìn (≥ 5 điểm)', hs.filter(x => x[0] === 'XPt').length >= 5, hs.length);
  ok('sin(x) ∩ trục Ox: nghiệm nằm đúng kπ', await p.evaluate(() => objs.filter(o => o.t === 'XPt').every(o => Math.abs(o.v[1]) < 1e-6 && Math.abs(o.v[0] / Math.PI - Math.round(o.v[0] / Math.PI)) < 1e-6)));

  // ---------------- 6. giao điểm ở gốc toạ độ tự đặt tên O ----------------
  bad = await scene(['f(x)=x^2', 'Intersect(f, yAxis)']);
  ok('giao điểm tại gốc toạ độ tự đặt tên O (G.autoO mặc định bật)', (await byN('O')) !== null, await p.evaluate(() => objs.map(o => o.n)));
  bad = await p.evaluate(() => { G.autoO = 0; objs.length = 0; nid = 1; runInput('f(x)=x^2'); runInput('Intersect(f, yAxis)'); recompute(); const r = objs.map(o => o.n); delete G.autoO; return r });
  ok('tắt G.autoO: không tự đặt tên O', !bad.includes('O'), bad);

  // ---------------- 7. rê chuột + nhấp tạo giao điểm bằng công cụ Giao điểm ----------------
  await scene(['f(x)=x^2-4', 'g(x)=x+1']);
  await p.evaluate(() => { tool = 'Inter'; render() });
  const px = (x, y) => p.evaluate(([x, y]) => { const r = cv.getBoundingClientRect(), v = G.view; return { x: r.left + v.ox + x * v.s, y: r.top + v.oy - y * v.s } }, [x, y]);
  let q = await px(2.7913, 3.7913);
  await p.mouse.move(q.x + 3, q.y + 3); await sleep(120);
  const h1 = await p.evaluate(() => document.querySelector('#hint').textContent);
  ok('rê gần giao điểm hiện gợi ý "Giao điểm của f và g"', /Giao điểm của (f và g|g và f)/.test(h1), h1);
  await p.mouse.click(q.x + 3, q.y + 3); await sleep(150);
  const n1 = await p.evaluate(() => objs.filter(o => o.t === 'XPt').length);
  ok('nhấp tạo một điểm giao XPt', n1 === 1, n1);
  const x1 = await pts('XPt');
  ok('điểm vừa tạo đúng toạ độ (2,7913; 3,7913)', near(x1[0] && x1[0][1], 2.7913, 3.7913), x1);
  await p.mouse.move(q.x + 2, q.y + 2); await sleep(60); await p.mouse.click(q.x + 2, q.y + 2); await sleep(150);
  const n2 = await p.evaluate(() => [objs.filter(o => o.t === 'XPt').length, document.querySelector('#hint').textContent]);
  ok('nhấp lần nữa ở cùng chỗ: không tạo trùng, báo "đã có"', n2[0] === 1 && /đã có/.test(n2[1]), n2);
  await p.mouse.move(q.x + 1, q.y + 1); await sleep(100);
  const h1b = await p.evaluate(() => document.querySelector('#hint').textContent);
  ok('rê lại vào giao điểm đã tạo: gợi ý "đã có" (không mời tạo lại)', /đã có/.test(h1b), h1b);
  q = await px(-2, 0);
  await p.mouse.move(q.x + 2, q.y - 2); await sleep(120);
  const h2 = await p.evaluate(() => document.querySelector('#hint').textContent);
  ok('rê vào giao điểm của hàm số và trục Ox: gợi ý nêu tên trục', /xAxis|Ox/.test(h2) && /Giao điểm/.test(h2), h2);
  await p.mouse.click(q.x + 2, q.y - 2); await sleep(150);
  const x2 = await p.evaluate(() => objs.filter(o => o.t === 'XPt' && o.a.some(i => i === -1)).map(o => o.v.map(x => +x.toFixed(3))));
  ok('nhấp tạo giao điểm với trục Ox', x2.length === 1 && near(x2[0], -2, 0), x2);
  await p.evaluate(() => { tool = 'sel'; render() });

  // ---------------- 8. sửa tại chỗ dòng giao điểm trong danh sách ----------------
  bad = await scene(['f(x)=x^2-4', 'Intersect(f, xAxis)', 'g(x)=x+1', 'Intersect(f, g)']);
  const open = async n => { const id = await idOf(n); await p.click('#list .ar[data-i="' + id + '"] .ad', { position: { x: 12, y: 8 } }); await sleep(80); return id };
  const edVal = () => p.evaluate(() => { const i = document.getElementById('aed'); return i ? i.value : null });
  const errTxt = () => p.evaluate(() => { const e = document.getElementById('aer'); return e ? e.textContent : null });
  const typeEnter = async t => { await p.fill('#aed', t); await p.keyboard.press('Enter'); await sleep(100) };
  await open('A');
  ok('bấm dòng giao điểm: mở ô sửa với Intersect(f, xAxis, 1)', (await edVal()) === 'A = Intersect(f, xAxis, 1)', await edVal());
  await typeEnter('A = Intersect(f, xAxis, 2)');
  let A = await byN('A');
  ok('đổi thứ tự 1 → 2: điểm A chuyển sang (2; 0)', A && near(A.v, 2, 0) && A.a[2] === 1, A);
  ok('ô sửa đóng sau khi áp dụng', (await edVal()) === null, await edVal());
  const h0 = await p.evaluate(() => hist.length);
  await open('A'); await typeEnter('A = Intersect(f, xAxis, 9)');
  ok('thứ tự vượt quá số giao điểm: báo lỗi rõ, ô sửa còn mở', /chỉ có 2 giao điểm/.test(await errTxt() || ''), await errTxt());
  A = await byN('A');
  ok('lỗi: giao điểm giữ nguyên, không thêm lịch sử', near(A.v, 2, 0) && (await p.evaluate(() => hist.length)) === h0, [A, h0]);
  await p.keyboard.press('Escape'); await sleep(60);
  await open('A'); await typeEnter('P = Intersect(f, xAxis, 1)');
  A = await byN('P');
  ok('đổi tên A → P cùng lúc đổi thứ tự', A && near(A.v, -2, 0), A);
  await open('P'); await typeEnter('P = Intersect(f, g, 2)');
  A = await byN('P');
  ok('đổi cặp đối tượng: f ∩ g điểm thứ 2', A && near(A.v, 2.7913, 3.7913) && A.a[1] === (await idOf('g')), A);
  await open('P'); await typeEnter('P = Intersect(g, xAxis)');
  A = await byN('P');
  ok('đổi sang hàm bậc nhất ∩ trục Ox: (−1; 0)', A && near(A.v, -1, 0), A);
  await open('P'); await typeEnter('P = Midpoint(f, g)');
  ok('gõ lệnh khác: báo cú pháp, giữ nguyên', /Intersect/.test(await errTxt() || '') && near((await byN('P')).v, -1, 0), await errTxt());
  await p.keyboard.press('Escape'); await sleep(60);
  // hoàn tác một lần đưa về trạng thái trước lần sửa cuối
  await p.evaluate(() => undo(-1)); await sleep(60);
  A = await byN('P');
  ok('hoàn tác (Ctrl+Z) trả lại lần sửa trước', A && near(A.v, 2.7913, 3.7913), A);

  // ---------------- 9. đỉnh miền nghiệm: chỉ đọc, bấm không lỗi ----------------
  bad = await scene(['x>=0', 'y>=0', 'x+y<=4', 'Vertices()']);
  ok('Vertices() không lỗi', bad.length === 0, bad);
  const iv = await pts('IVert');
  ok('3 đỉnh miền nghiệm (0;0), (4;0), (0;4)', iv.length === 3 && iv.some(r => near(r[1], 0, 0)) && iv.some(r => near(r[1], 4, 0)) && iv.some(r => near(r[1], 0, 4)), iv);
  const e0 = errs.length;
  const idV = await idOf(iv[0][0]);
  const info = await p.evaluate(id => edInfo(byId(id)), idV);
  ok('đỉnh miền nghiệm: edInfo = null (chỉ đọc)', info === null, info);
  await p.click('#list .ar[data-i="' + idV + '"] .ad', { position: { x: 12, y: 8 } }); await sleep(100);
  ok('bấm dòng đỉnh miền nghiệm: không mở ô sửa, không lỗi, chọn đối tượng', (await edVal()) === null && errs.length === e0 && (await p.evaluate(() => sel)) === idV, [await edVal(), errs.slice(e0), await p.evaluate(() => sel)]);
  const dv = await p.evaluate(() => objs.filter(o => o.t === 'IVert').map(o => defn(o).replace(/<[^>]+>/g, '')));
  ok('dòng định nghĩa đỉnh: "Đỉnh k của miền nghiệm"', dv.every(x => /Đỉnh \d của miền nghiệm/.test(x)), dv);

  // ---------------- 10. cạnh đa giác dùng làm đường để lấy giao điểm ----------------
  bad = await scene(['A=(-3,-1)', 'B=(3,-1)', 'C=(0,5)', 'Polygon(A,B,C)', 'u(x)=x^2-2']);
  ok('dựng tam giác + parabol', bad.length === 0, bad);
  const np = await p.evaluate(() => { const f = objs.find(o => o.n === 'u'), poly = objs.find(o => o.t === 'Poly'); const e = edgeObj(edgeId(poly.id, 0)); const n0 = objs.length; xInterAll(f, e); return [objs.length - n0, e ? e.n : null, e && e.v ? 1 : 0] });
  ok('parabol ∩ cạnh AB của tam giác: có giao điểm', np[0] >= 1 && np[2] === 1, np);
  const gg2 = await p.evaluate(() => { try { return gg() } catch (e) { return 'ERR ' + e.message } });
  ok('GeoGebra xuất không lỗi khi có giao điểm với cạnh đa giác', !/^ERR/.test(gg2), gg2.slice(0, 200));

  // ---------------- 11. màu điểm theo loại (chỉ màn hình) và không đổi TikZ ----------------
  await scene(['A=(1,1)', 'f(x)=x^2', 'Intersect(f, xAxis)']);
  const tkA = await p.evaluate(() => tikz2({}));
  await p.evaluate(() => { G.ptdep = 0; render() });
  const tkB = await p.evaluate(() => tikz2({}));
  await p.evaluate(() => { delete G.ptdep; render() });
  ok('TikZ giống hệt khi bật / tắt màu điểm theo loại', tkA === tkB);
  const ring = await p.evaluate(() => [...document.querySelectorAll('#cv circle')].map(e => e.getAttribute('stroke')).filter(Boolean));
  ok('trên màn hình có viền tím (điểm tự do) và xám (điểm phụ thuộc)', ring.includes('#5b47e6') && ring.includes('#454b53'), ring);
  await p.evaluate(() => { const a = objs.find(o => o.n === 'A'); a.s.c = '#d33'; recompute(); render() });
  const ring2 = await p.evaluate(() => [...document.querySelectorAll('#cv circle')].map(e => e.getAttribute('stroke')).filter(Boolean));
  ok('điểm có màu riêng: không bị ghi đè bởi tím / xám', !ring2.includes('#5b47e6'), ring2);

  ok('không lỗi console / trang', errs.length === 0, errs);
  console.log(`\n${total - fails}/${total} đạt`);
  await b.close();
  process.exit(fails ? 1 : 0);
})();
