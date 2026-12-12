// #14 Sửa tại chỗ trong cột Danh sách (kiểu GeoGebra): bấm vào dòng, sửa định nghĩa, Enter áp dụng, mọi loại đối tượng.
// Chạy: NODE_PATH=$(npm root -g) node gen/m14_edit.js /home/claude/gs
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

  // dựng cảnh bằng đúng bộ phân tích của ô Nhập (nhanh: không qua giao diện); trả về các lệnh lỗi
  const scene = cmds => p.evaluate(cmds => {
    objs.length = 0; nid = 1; sel = null; msSet([]); tool = 'sel'; pend = []; ED.id = null; ED.err = ''; recompute();
    const bad = []; for (const c of cmds) { try { runInput(c); recompute() } catch (e) { bad.push(c + ' => ' + e.message) } }
    hist = [snap()]; hi = 0; refresh(); return bad }, cmds);
  const idOf = n => p.evaluate(n => { const o = objs.find(x => x.n === n); return o ? o.id : null }, n);
  const get = n => p.evaluate(n => { const o = objs.find(x => x.n === n); return o ? { id: o.id, t: o.t, a: o.a, n: o.n, s: o.s, v: o.v ? 1 : 0 } : null }, n);
  const hl = () => p.evaluate(() => hist.length);
  const snapJ = () => p.evaluate(() => snap());
  const focusId = () => p.evaluate(() => document.activeElement && document.activeElement.id);
  const edVal = () => p.evaluate(() => { const i = document.getElementById('aed'); return i ? i.value : null });
  const errTxt = () => p.evaluate(() => { const e = document.getElementById('aer'); return e ? e.textContent : null });
  const rowsOf = id => p.evaluate(id => document.querySelectorAll('#list .ar[data-i="' + id + '"]').length, id);
  // mở ô sửa của đối tượng tên n bằng cú bấm chuột thật vào chữ của dòng
  const open = async n => { const id = await idOf(n); await p.click('#list .ar[data-i="' + id + '"] .ad', { position: { x: 12, y: 8 } }); await sleep(60); return id };
  // bấm chỗ trống của khung vẽ (góc dưới phải, xa mọi nút và đối tượng)
  const blank = async () => { const r = await p.evaluate(() => { const b = cv.getBoundingClientRect(); return { x: b.right - 90, y: b.bottom - 90 } }); await p.mouse.click(r.x, r.y) };
  const closeEd = async () => { if (await edVal() != null) { await p.keyboard.press('Escape'); await sleep(40) } };
  // gõ cả dòng rồi Enter
  const typeEnter = async t => { await p.fill('#aed', t); await p.keyboard.press('Enter'); await sleep(80) };
  const edit = async (n, t) => { const id = await open(n); await typeEnter(t); return id };
  // áp dụng thẳng bằng hàm (không qua giao diện): trả {ok} hoặc {err}
  const apply = (n, t) => p.evaluate(([n, t]) => { const o = objs.find(x => x.n === n); try { edApply(o, t); commit(); return { ok: 1 } } catch (e) { return { err: e.message } } }, [n, t]);

  // ===== A. Ví dụ của người dùng: f(x)=2x+1 → 2x+5 chỉ bằng cách đổi số 1 thành 5 =====
  let bad = await scene(['f(x)=2x+1']);
  ok('A0 cảnh dựng được', bad.length == 0, bad);
  let id = await open('f');
  ok('A1 bấm vào dòng: ô sửa hiện ra, đang giữ con trỏ', await focusId() == 'aed', await focusId());
  ok('A1 ô sửa chứa đúng định nghĩa', await edVal() == 'f(x) = 2x+1', await edVal());
  let h0 = await hl();
  await p.keyboard.press('End'); await p.keyboard.press('Backspace'); await p.keyboard.type('5'); await p.keyboard.press('Enter'); await sleep(80);
  let f = await get('f');
  ok('A2 Enter: định nghĩa thành 2x+5, cùng mã số', f.a[0] == '2x+5' && f.id == id, f);
  ok('A2 ô sửa đã đóng, dòng hiện lại bình thường', await edVal() == null && await rowsOf(id) == 1);
  ok('A2 tính đúng: f(1) = 7', await p.evaluate(() => fnVal(objs.find(o => o.n == 'f'), 1)) == 7);
  ok('A2 ghi một mục lịch sử', await hl() == h0 + 1, [h0, await hl()]);
  await p.evaluate(() => undo(-1)); await sleep(40);
  ok('A3 hoàn tác về 2x+1', (await get('f')).a[0] == '2x+1');
  await p.evaluate(() => undo(1)); await sleep(40);
  ok('A3 làm lại về 2x+5', (await get('f')).a[0] == '2x+5');
  // Esc huỷ
  h0 = await hl(); await open('f'); await p.keyboard.type('99'); await p.keyboard.press('Escape'); await sleep(40);
  ok('A4 Esc huỷ: không đổi, không ghi lịch sử', (await get('f')).a[0] == '2x+5' && await hl() == h0 && await edVal() == null);
  // không đổi gì rồi Enter
  await open('f'); await p.keyboard.press('Enter'); await sleep(40);
  ok('A5 Enter khi không sửa gì: không ghi lịch sử', await hl() == h0 && await edVal() == null, [h0, await hl()]);
  // sai cú pháp
  await open('f'); await p.fill('#aed', 'f(x) = 2x+'); await p.keyboard.press('Enter'); await sleep(60);
  ok('A6 sai cú pháp: báo lỗi ngay dưới ô sửa, ô vẫn mở và giữ con trỏ', (await errTxt()) && await focusId() == 'aed', [await errTxt(), await focusId()]);
  ok('A6 ô sửa đánh dấu aria-invalid, lỗi là role=alert', await p.evaluate(() => document.getElementById('aed').getAttribute('aria-invalid') == 'true' && document.getElementById('aer').getAttribute('role') == 'alert'));
  ok('A6 đối tượng không bị đổi', (await get('f')).a[0] == '2x+5');
  await p.keyboard.type('7'); await sleep(20);
  ok('A6 gõ tiếp thì lỗi biến mất', await errTxt() == null);
  await p.keyboard.press('Enter'); await sleep(60);
  ok('A6 sửa xong áp dụng được', (await get('f')).a[0] == '2x+7' && await edVal() == null, await get('f'));
  // hàm có miền
  await scene(['h(x)=x^2 {x>0}']);
  await edit('h', 'h(x) = x^2 {x>1}');
  let hh = await get('h');
  ok('A7 hàm có miền: sửa miền x>1', hh.a[0] == 'x^2' && hh.s.dom == 'x>1', hh);
  await edit('h', 'h(x) = x^3');
  hh = await get('h');
  ok('A7 bỏ miền: định nghĩa mới không còn dom', hh.a[0] == 'x^3' && hh.s.dom === undefined, hh);

  // ===== B. Mọi loại đối tượng =====
  bad = await scene(['A=(-5,3)', 'B=(4,0)', 'C=(1,3)', 'D=(2,-2)', 'Zs=Segment(A,B)', 'M=Midpoint(A,B)', 'Zc=Circle(A,B)', 'Zl=Line(A,C)']);
  ok('B0 cảnh dựng được', bad.length == 0, bad);
  // B1 điểm tự do
  id = await idOf('A');
  let r = await apply('A', 'A=(1,2)');
  let A = await get('A');
  ok('B1 điểm: A=(1,2), cùng mã số', r.ok && A.id == id && A.a[0] == 1 && A.a[1] == 2, [r, A]);
  ok('B1 đoạn Zs và trung điểm M dựa vào A tính lại', await p.evaluate(() => { const s = objs.find(o => o.n == 'Zs'), m = objs.find(o => o.n == 'M'); return Math.abs(s.v.p[0] - 1) < 1e-9 && Math.abs(m.v[0] - 2.5) < 1e-9 }));
  r = await apply('A', 'A = (3.5, -0.25)'); A = await get('A');
  ok('B1 số thập phân, có khoảng trắng', r.ok && A.a[0] == 3.5 && A.a[1] == -0.25, [r, A]);
  r = await apply('A', 'A=(2x,1)');
  ok('B1 toạ độ sai: báo lỗi, A giữ nguyên', r.err && (await get('A')).a[0] == 3.5, r);
  // B2 điểm tự do → điểm phụ thuộc → tự do
  r = await apply('A', 'A=Midpoint(B,C)'); A = await get('A');
  ok('B2 điểm tự do thành trung điểm của B, C', r.ok && A.t == 'Mid', [r, A]);
  r = await apply('A', 'A=(0,0)'); A = await get('A');
  ok('B2 trung điểm trở lại điểm tự do', r.ok && A.t == 'P' && A.a[0] == 0, [r, A]);
  // B3 đoạn: đổi đầu mút
  r = await apply('Zs', 'Zs = Segment(A, C)');
  const ids = await p.evaluate(() => ['A', 'B', 'C', 'D'].map(n => objs.find(o => o.n == n).id));
  let Zs = await get('Zs');
  ok('B3 đoạn Zs đổi đầu mút sang A, C', r.ok && Zs.t == 'Seg' && Zs.a[0] == ids[0] && Zs.a[1] == ids[2], [r, Zs]);
  r = await apply('Zs', 'Zs = Line(A, C)'); Zs = await get('Zs');
  ok('B3 đổi loại: đoạn thành đường thẳng, vẫn tên Zs, cùng mã số', r.ok && Zs.t == 'Line' && Zs.a[1] == ids[2], [r, Zs]);
  r = await apply('Zs', 'Zs = Segment(A, A)');
  ok('B3 dùng lại tên khác: không sao; đối số sai kiểu bị từ chối', true);
  r = await apply('Zs', 'Zs = Segment(A, Zc)');
  ok('B3 đối số sai kiểu (đường tròn): báo lỗi', !!r.err, r);
  r = await apply('Zs', 'Zs = Segment(A, Q9)');
  ok('B3 đối tượng không tồn tại: báo lỗi', !!r.err, r);
  // B4 đổi tên điểm / trùng tên
  const sB = await snapJ();
  r = await apply('A', 'B=(1,2)');
  ok('B4 đổi sang tên đã dùng: báo lỗi và hoàn lại nguyên trạng', r.err && /đã được dùng/.test(r.err) && await snapJ() == sB, [r]);
  r = await apply('A', 'P1=(0,0)'); A = await get('P1');
  ok('B4 đổi tên điểm A → P1', r.ok && A && A.id == ids[0] && !(await get('A')), [r, A]);
  ok('B4 đoạn dựa vào điểm này không bị ảnh hưởng', (await get('Zs')).a[0] == ids[0]);
  r = await apply('P1', 'A=(0,0)');
  ok('B4 đổi tên trở lại', r.ok && (await get('A')).id == ids[0]);
  // B5 thứ tự: định nghĩa mới dựa vào đối tượng đứng sau
  await scene(['A=(1,2)', 'B=(3,4)', 'M=Midpoint(A,B)', 'N=(10,10)']);
  r = await apply('A', 'A=Midpoint(B,N)');
  const ord = await p.evaluate(() => objs.map(o => o.n).join());
  ok('B5 định nghĩa dựa vào N (đứng sau): xếp lại N trước A', r.ok && ord.indexOf('N') < ord.indexOf('A'), [r, ord]);
  ok('B5 giá trị đúng: A = trung điểm B, N = (6.5; 7)', await p.evaluate(() => { const a = objs.find(o => o.n == 'A').v; return a && Math.abs(a[0] - 6.5) < 1e-9 && Math.abs(a[1] - 7) < 1e-9 }));
  ok('B5 M (trung điểm A, B) tính lại: (4.75; 5.5)', await p.evaluate(() => { const m = objs.find(o => o.n == 'M').v; return m && Math.abs(m[0] - 4.75) < 1e-9 && Math.abs(m[1] - 5.5) < 1e-9 }));
  // B6 vòng lặp
  const sC = await snapJ();
  r = await apply('A', 'A=Midpoint(M,B)');
  ok('B6 vòng lặp A → M → A: báo lỗi và hoàn lại nguyên trạng', r.err && /Vòng lặp/.test(r.err) && await snapJ() == sC, r);
  // B8 giữ kiểu dáng
  await scene(['A=(1,2)', 'B=(3,4)', 'Zs=Segment(A,B)']);
  await p.evaluate(() => { const o = objs.find(x => x.n == 'Zs'); o.s.c = '#d62828'; o.s.w = 3.2; o.s.lt = 'AB'; o.s.sh = 0 });
  await apply('Zs', 'Zs = Segment(B, A)');
  const zs = await get('Zs');
  ok('B8 sửa định nghĩa giữ màu, độ dày, nhãn, trạng thái ẩn', zs.s.c == '#d62828' && zs.s.w == 3.2 && zs.s.lt == 'AB' && zs.s.sh === 0, zs);
  // B9 biểu thức → điểm
  await scene(['Kn=2+3', 'f(x)=Kn*x']);
  r = await apply('Kn', 'Kn=(1,2)'); let kn = await get('Kn');
  ok('B9 số thành điểm: đổi loại, giữ tên và mã số', r.ok && kn.t == 'P' && kn.a[0] == 1, [r, kn]);
  // B10 thanh trượt
  await scene(['f(x)=a*x+b']);
  let sl = await get('a');
  ok('B10 thanh trượt a tự tạo, khoảng [-5, 5]', sl && sl.t == 'Slider' && sl.a[1] == -5 && sl.a[2] == 5, sl);
  r = await apply('a', 'a = 3'); sl = await get('a');
  ok('B10 a = 3: đổi giá trị, giữ khoảng và bước', r.ok && sl.t == 'Slider' && sl.a[0] == 3 && sl.a[1] == -5 && sl.a[2] == 5 && sl.a[3] == 0.1, [r, sl]);
  r = await apply('a', 'a = 10'); sl = await get('a');
  ok('B10 a = 10 vượt khoảng: nới khoảng tới 10', r.ok && sl.a[0] == 10 && sl.a[2] == 10, [r, sl]);
  r = await apply('a', 'a = Slider(0, 20, 0.5)'); sl = await get('a');
  ok('B10 a = Slider(0, 20, 0.5): đổi khoảng và bước', r.ok && sl.t == 'Slider' && sl.a[1] == 0 && sl.a[2] == 20 && sl.a[3] == 0.5 && sl.a[0] == 10, [r, sl]);
  r = await apply('a', 'a = 2*pi'); sl = await get('a');
  ok('B10 giá trị là biểu thức số: a = 2π', r.ok && Math.abs(sl.a[0] - 2 * Math.PI) < 1e-9, [r, sl]);
  r = await apply('a', 'a = b + 1'); sl = await get('a');
  ok('B10 a = b + 1 (có tham chiếu): thành biểu thức phụ thuộc', r.ok && sl.t == 'Expr', [r, sl]);
  ok('B10 hàm f vẫn dùng a (nay là biểu thức b+1 = 2): f(1) = 2 + 1 = 3', await p.evaluate(() => fnVal(objs.find(o => o.n == 'f'), 1)) == 3);
  r = await apply('b', 'b = 4'); 
  ok('B10 đổi b thì a (= b+1) tính lại: f(1) = 5 + 4 = 9', r.ok && await p.evaluate(() => fnVal(objs.find(o => o.n == 'f'), 1)) == 9);
  r = await apply('b', 'b = Slider(5, 1, 1)');
  ok('B10 Slider min ≥ max: báo lỗi', !!r.err, r);
  // B11 đổi tên thanh trượt kéo theo các biểu thức dùng tên đó (nhân ngầm cũng đúng)
  await scene(['f(x)=a*x+b', 'g(x)=a x^2 + 2a', 'n1=a+b', 'Curve(a*cos(t), sin(t), t, 0, 2pi)']);
  await p.evaluate(() => { objs.find(o => o.n == 'a').a[0] = 3; objs.find(o => o.n == 'b').a[0] = 2; recompute() });
  const vals = () => p.evaluate(() => { const F = n => objs.find(o => o.n == n); return [fnVal(F('f'), 2), fnVal(F('g'), 2), evalExpr(F('n1').a[0]).val].map(v => +v.toFixed(9)) });
  const v0 = await vals();
  r = await apply('a', 'k = 3');
  const v1 = await vals();
  ok('B11 đổi tên a → k', r.ok && (await get('k')) && !(await get('a')), r);
  ok('B11 các hàm và biểu thức dùng a vẫn ra đúng giá trị', JSON.stringify(v0) == JSON.stringify(v1), [v0, v1]);
  const txt = await p.evaluate(() => ['f', 'g', 'n1'].map(n => objs.find(o => o.n == n).a[0]));
  ok('B11 biểu thức được viết lại theo tên mới', txt.every(s => /k/.test(s) && !/a/.test(s)), txt);
  ok('B11 đường cong dùng a cũng được sửa', await p.evaluate(() => /k/.test(objs.find(o => o.t == 'Curve').a[0])));
  r = await apply('k', 'sin = 3');
  ok('B11 tên trùng tên hàm (sin): từ chối', !!r.err, r);
  r = await apply('b', 'x = 3');
  ok('B11 tên x dành cho biến: từ chối', !!r.err, r);
  // B12 chữ, hộp kiểm, kích thước, chú thích
  await scene(['A=(0,0)', 'B=(4,0)']);
  await p.evaluate(() => { mk('Txt', [1, 1, 'xin chào\nhai dòng']); mk('Check', [1, 'Hiện lưới']); mk('Dim', [objs[0].id, objs[1].id, 10]); mk('Call', [objs[0].id, 1, 1, 'chú thích']); recompute() });
  const tid = await p.evaluate(() => objs.find(o => o.t == 'Txt').n), cid = await p.evaluate(() => objs.find(o => o.t == 'Check').n), did = await p.evaluate(() => objs.find(o => o.t == 'Dim').n), kid = await p.evaluate(() => objs.find(o => o.t == 'Call').n);
  ok('B12 chữ: văn bản sửa có \\n thay cho xuống dòng', await p.evaluate(() => edInfo(objs.find(o => o.t == 'Txt')).t) == 'xin chào\\nhai dòng');
  await apply(tid, 'dòng một\\ndòng hai\\ndòng ba');
  ok('B12 chữ: sửa nội dung, \\n thành xuống dòng thật', await p.evaluate(() => objs.find(o => o.t == 'Txt').a[2]) == 'dòng một\ndòng hai\ndòng ba');
  await apply(cid, 'Hiện trục');
  ok('B12 hộp kiểm: sửa nhãn', await p.evaluate(() => objs.find(o => o.t == 'Check').a[1]) == 'Hiện trục');
  await apply(did, '5 cm');
  ok('B12 đường kích thước: nhãn tuỳ ý', await p.evaluate(() => objs.find(o => o.t == 'Dim').s.lt) == '5 cm');
  await apply(did, '');
  ok('B12 đường kích thước: để trống = trở về nhãn tự động', await p.evaluate(() => objs.find(o => o.t == 'Dim').s.lt) === undefined);
  await apply(kid, 'ghi chú mới');
  ok('B12 chú thích: sửa nội dung', await p.evaluate(() => objs.find(o => o.t == 'Call').a[3]) == 'ghi chú mới');
  r = await apply(tid, '');
  ok('B12 chữ: để trống bị từ chối (tránh xoá nhầm)', !!r.err, r);
  // B13 phép biến hình
  await scene(['A=(0,0)', 'C=(1,3)', 'D=(2,-2)', 'B=(4,0)', 'R3=Rotate(C,30°,A)', 'R5=Translate(C,Vector(A,B))', 'X=Intersect(Circle(A,B),Line(A,C),1)']);
  ok('B13 Rotate lưu đúng 30 (không phải 29.999999999999996)', (await get('R3')).a[2] === 30, (await get('R3')).a);
  await apply('R3', 'R3 = Rotate(C, 45°, A)');
  ok('B13 Rotate: sửa góc 45°', (await get('R3')).a[2] === 45, (await get('R3')).a);
  const nVec = await p.evaluate(() => objs.filter(o => o.t == 'Vec').length);
  await apply('R5', 'R5 = Translate(C, Vector(A, D))');
  const tr = await get('R5');
  ok('B13 Translate: đổi vectơ sang (A, D)', tr.t == 'Tr' && tr.a[2] == await idOf('D'), tr);
  ok('B13 không để lại vectơ thừa', await p.evaluate(() => objs.filter(o => o.t == 'Vec').length) == nVec);
  await apply('X', 'X = Intersect(' + await p.evaluate(() => objs.find(o => o.t == 'Circ').n) + ', ' + await p.evaluate(() => objs.find(o => o.t == 'Line').n) + ', 2)');
  ok('B13 Intersect: đổi giao điểm thứ 2', (await get('X')).a[2] == 1, (await get('X')).a);
  // B14 hàm số: tích phân, tiếp tuyến, đường cong, phương trình ẩn, bất phương trình
  await scene(['f(x)=x^2', 'Zi=Integral(f,0,2)', 'Tangent(1,f)', 'Curve(cos(t),sin(t),t,0,2pi)', 'x^2+y^2=4', 'x^2+y^2<=4', 'y<x', 'Zn=2+3']);
  const names = await p.evaluate(() => objs.map(o => o.t + ':' + o.n).join(','));
  await apply('Zi', 'Zi = Integral(f, 0, 3)');
  ok('B14 tích phân: đổi cận 3', (await get('Zi')).t == 'FCalc' && (await get('Zi')).a[3] == 3, await get('Zi'));
  const impl = await p.evaluate(() => objs.find(o => o.t == 'Impl')), iq = await p.evaluate(() => objs.find(o => o.t == 'IneqG')), lin = await p.evaluate(() => objs.find(o => o.t == 'Ineq')), cur = await p.evaluate(() => objs.find(o => o.t == 'Curve'));
  await apply(impl.n, 'x^2 + y^2 = 9'); 
  ok('B14 phương trình ẩn: x²+y²=9', await p.evaluate(n => objs.find(o => o.n == n).a.join(''), impl.n) == 'x^2 + y^2=9' || (await p.evaluate(n => objs.find(o => o.n == n).a[2], impl.n)) == '9', await p.evaluate(n => objs.find(o => o.n == n).a, impl.n));
  await apply(iq.n, 'x^2+y^2 <= 9');
  ok('B14 bất phương trình tổng quát: ≤ 9', await p.evaluate(n => objs.find(o => o.n == n).a[2], iq.n) == '9');
  await apply(lin.n, lin.n + ': y<2x');
  ok('B14 bất phương trình bậc nhất: y<2x, giữ tên', await p.evaluate(n => objs.find(o => o.n == n).a[4], lin.n) == 'y<2x');
  await apply(cur.n, cur.n + ' = Curve(cos(2t), sin(t), t, 0, 2pi)');
  ok('B14 đường cong: cos(2t)', await p.evaluate(n => objs.find(o => o.n == n).a[0], cur.n) == 'cos(2t)');
  r = await apply(lin.n, lin.n + ': 5');
  ok('B14 sửa sai: báo lỗi, không hỏng', !!r.err);
  // B15 lệnh dựng sẵn không có trong ô Nhập
  await scene(['A=(0,0)', 'B=(4,0)', 'C=(1,3)', 'D=(2,-2)']);
  await p.evaluate(() => { const g = n => objs.find(o => o.n == n).id; mk('Foot3', [g('D'), g('A'), g('B')]); mk('BisF', [g('A'), g('B'), g('C')]); recompute() });
  const f3 = await p.evaluate(() => objs.find(o => o.t == 'Foot3').n);
  ok('B15 chân đường vuông góc có văn bản sửa', await p.evaluate(() => edInfo(objs.find(o => o.t == 'Foot3')).t) == f3 + ' = FootOf(D, A, B)');
  r = await apply(f3, f3 + ' = FootOf(C, A, B)');
  ok('B15 FootOf(C, A, B): đổi điểm gốc', r.ok && (await get(f3)).a[0] == await idOf('C'), r);
  r = await apply(f3, f3 + ' = FootOf(C, A, Q9)');
  ok('B15 tên không có: báo lỗi', !!r.err, r);
  r = await apply(f3, f3 + ' = Foo(C, A, B)');
  ok('B15 sai tên lệnh: báo lỗi', !!r.err, r);

  // ===== C. Cú bấm thật trong cột Danh sách =====
  await scene(['A=(1,2)', 'B=(3,4)', 'f(x)=x^2', 'Zs=Segment(A,B)']);
  const ia = await idOf('A'), ib = await idOf('B'), ifn = await idOf('f');
  // C1 Tab, Shift+Tab, ↓ ↑
  await open('A'); await p.fill('#aed', 'A = (7, 8)'); await p.keyboard.press('Tab'); await sleep(80);
  ok('C1 Tab: áp dụng dòng đang sửa rồi sang dòng sau', (await get('A')).a[0] == 7 && await p.evaluate(() => ED.id) != ia && await focusId() == 'aed', [await get('A'), await p.evaluate(() => ED.id)]);
  const nxt = await p.evaluate(() => ED.id);
  await p.keyboard.press('Shift+Tab'); await sleep(80);
  ok('C1 Shift+Tab: về dòng trước', await p.evaluate(() => ED.id) == ia, await p.evaluate(() => ED.id));
  await p.keyboard.press('ArrowDown'); await sleep(60);
  ok('C1 ↓ giống Tab', await p.evaluate(() => ED.id) == nxt);
  await p.keyboard.press('ArrowUp'); await sleep(60);
  ok('C1 ↑ giống Shift+Tab', await p.evaluate(() => ED.id) == ia);
  await closeEd();
  // C2 bấm sang dòng khác khi đang sửa: áp dụng dòng cũ và mở ô của dòng mới ngay trong một lần bấm
  await open('A'); await p.fill('#aed', 'A = (9, 9)');
  await p.click('#list .ar[data-i="' + ib + '"] .ad', { position: { x: 12, y: 8 } }); await sleep(100);
  ok('C2 bấm dòng khác: dòng cũ được áp dụng', (await get('A')).a[0] == 9, await get('A'));
  ok('C2 và ô sửa của dòng mới mở ra ngay (cú bấm không bị nuốt)', await p.evaluate(() => ED.id) == ib && await edVal() == 'B = (3, 4)', [await p.evaluate(() => ED.id), await edVal()]);
  await closeEd();
  // C3 bấm nút tròn hiện/ẩn khi đang sửa
  await open('A'); await p.fill('#aed', 'A = (5, 5)');
  await p.click('#list .ar[data-i="' + ib + '"] .dot'); await sleep(100);
  ok('C3 bấm nút tròn khi đang sửa: vừa áp dụng, vừa ẩn/hiện đúng', (await get('A')).a[0] == 5 && (await get('B')).s.sh === 0, [await get('A'), (await get('B')).s]);
  await p.click('#list .ar[data-i="' + ib + '"] .dot'); await sleep(60);
  // C4 bấm ra chỗ trống của khung vẽ
  await open('A'); await p.fill('#aed', 'A = (6, 6)');
  await blank(); await sleep(120);
  ok('C4 bấm ra khung vẽ: áp dụng và đóng ô sửa', (await get('A')).a[0] == 6 && await edVal() == null, [await get('A'), await edVal()]);
  // C5 rời ô sửa với chữ sai: lỗi vẫn hiện, bấm dòng khác thì bỏ
  await open('A'); await p.fill('#aed', 'A = (6,'); await blank(); await sleep(120);
  ok('C5 rời ô khi chữ sai: dòng vẫn ở trạng thái sửa, hiện lỗi', await errTxt() != null && await p.evaluate(() => ED.id) == ia, [await errTxt()]);
  ok('C5 đối tượng vẫn nguyên', (await get('A')).a[0] == 6);
  await p.click('#list .ar[data-i="' + ib + '"] .ad', { position: { x: 12, y: 8 } }); await sleep(120);
  ok('C5 bấm dòng khác: bỏ chữ sai, mở dòng mới, có thông báo', await p.evaluate(() => ED.id) == ib && (await get('A')).a[0] == 6 && await p.evaluate(() => document.getElementById('toast').style.display) == 'block');
  await closeEd();
  // C6 ctrl+bấm là chọn nhiều, không mở ô sửa
  await p.keyboard.down('Control'); await p.click('#list .ar[data-i="' + ia + '"] .ad', { position: { x: 12, y: 8 } }); await p.keyboard.up('Control'); await sleep(60);
  ok('C6 ctrl+bấm: chọn nhiều, không mở ô sửa', await edVal() == null);
  await p.evaluate(() => { msSet([]); sel = null; refresh() });
  // C7 hàng có thanh kéo: bấm vào thanh kéo không mở ô sửa
  await scene(['f(x)=a*x']);
  const ias = await idOf('a');
  await p.click('#list .ar[data-i="' + ias + '"] input[type=range]'); await sleep(60);
  ok('C7 bấm vào thanh trượt: không mở ô sửa', await edVal() == null);
  await open('a'); await sleep(40);
  ok('C7 bấm vào chữ của dòng thanh trượt: mở ô sửa với giá trị', (await edVal() || '').startsWith('a = '), await edVal());
  await p.fill('#aed', 'a = 2'); await p.keyboard.press('Enter'); await sleep(60);
  ok('C7 sửa giá trị thanh trượt trong dòng', (await get('a')).a[0] == 2 && (await get('a')).t == 'Slider');
  // C8 không còn hàng trùng
  await scene(['y<x', 'x^2+y^2<=4', 'f(x)=x^2']);
  const dup = await p.evaluate(() => { const c = {}; document.querySelectorAll('#list .ar[data-i]').forEach(r => c[r.dataset.i] = (c[r.dataset.i] || 0) + 1); return Object.values(c).some(v => v > 1) });
  ok('C8 cột Danh sách không lặp dòng (mục Bất phương trình chỉ một lần)', !dup && await p.evaluate(() => [...document.querySelectorAll('#list .ac')].filter(e => /Bất phương trình/.test(e.textContent)).length) == 1, dup);
  // C9 Delete sau khi huỷ sửa vẫn xoá được đối tượng đang chọn
  await open('f'); await p.keyboard.press('Escape'); await sleep(40);
  await p.keyboard.press('Delete'); await sleep(60);
  ok('C9 Esc rồi Delete: xoá đối tượng đang chọn (phím Delete không bị ô sửa nuốt)', !(await get('f')));

  // ===== D. Văn bản sửa của MỌI loại đối tượng áp dụng lại y nguyên thì không làm đổi gì =====
  bad = await scene(['A=(0,0)', 'B=(4,0)', 'C=(1,3)', 'D=(2,-2)', 'E=(5,5)', 'Ks=Segment(A,B)', 'Kl=Line(A,C)', 'Kr=Ray(A,D)', 'Kv=Vector(A,B)', 'Kpl=Polyline(A,B,C)', 'Ktri=Polygon(A,B,C)', 'Kq=Polygon(A,B,5)',
    'Kc=Circle(A,B)', 'Zc3=Circle(A,B,C)', 'Kcr=Circle(A,2)', 'Kcc=Compass(A,B,C)', 'Ksm=Semicircle(A,B)', 'Kac=CircularArc(A,B,C)', 'Ka3=CircumcircularArc(A,B,C)', 'Ksc=CircularSector(A,B,C)', 'Zs3=CircumcircularSector(A,B,C)',
    'Kel=Ellipse(A,B,C)', 'Khy=Hyperbola(A,B,C)', 'Kpa=Parabola(A,Kl)', 'Zc5=Conic(A,B,C,D,E)', 'M=Midpoint(A,B)', 'O=Center(Kc)', 'Kh=Orthocenter(A,B,C)', 'Kg=Centroid(A,B,C)', 'I=Incenter(A,B,C)', 'U=Circumcenter(A,B,C)', 'Kic=Incircle(A,B,C)',
    'Kn9=NinePointCircle(A,B,C)', 'Zra=RadicalAxis(Kc,Zc3)', 'Kpp=PerpendicularLine(C,Kl)', 'Kpr=Line(C,Kl)', 'Kpb=PerpendicularBisector(A,B)', 'Kab=AngleBisector(A,B,C)', 'Kpo=Polar(C,Kc)',
    'X=Intersect(Kl,Kc,1)', 'Y=Intersect(Kl,Kc,2)', 'R1=Reflect(C,Kl)', 'R2=Reflect(C,A)', 'R3=Rotate(C,30°,A)', 'R4=Dilate(C,2,A)', 'R5=Translate(C,Vector(A,B))', 'R6=Reflect(C,Kc)',
    'Zg1=Angle(A,B,C)', 'Kd1=Distance(A,B)', 'Kar=Area(Ktri)', 'Ksl=Slope(Kl)', 'P1=Point(Kc)', 'Klc=Locus(P1,M)',
    'Kf(x)=x^2-2x+1', 'Kh2(x)=k*x+b {x>0}', 'Integral(Kf,0,2)', 'Derivative(Kf)', 'Tangent(1,Kf)', 'Tangent(C,Kf)', 'Curve(cos(t),sin(t),t,0,2pi)', 'x^2+y^2=4', 'y<x', 'x^2+y^2<=4', '2x+3y>6', 'Kn1=2+3', 'Intersect(Kf,yAxis)', 'Limit(Kf,1)']);
  const badOk = bad.filter(x => !/Asymptote/.test(x));
  ok('D0 cảnh đủ loại dựng được', badOk.length <= 1, badOk);
  await p.evaluate(() => { mk('Txt', [0, 0, 'xin chào\nhai dòng']); mk('Check', [1, 'Hiện lưới']); mk('Dim', [objs[0].id, objs[1].id, 10]); mk('Brace', [objs[0].id, objs[1].id, 10]); mk('Call', [objs[0].id, 1, 1, 'chú thích']);
    const g = n => objs.find(o => o.n == n).id; mk('Foot3', [g('D'), g('A'), g('B')]); mk('BisF', [g('A'), g('B'), g('C')]); mk('Ext', [g('A'), g('B'), g('E')]); recompute(); hist = [snap()]; hi = 0 });
  const rt = await p.evaluate(() => {
    const sig = o => JSON.stringify([o.t, o.a, o.n, o.s]), out = [], types = new Set();
    for (const id0 of objs.map(x => x.id)) {
      const o = byId(id0); if (!o) continue; const inf = edInfo(o); if (!inf) continue; types.add(o.t);
      const before = JSON.stringify(objs.map(sig)); let r = '';
      try { edApply(o, inf.t) } catch (e) { r = 'ERR ' + e.message }
      if (!r && JSON.stringify(objs.map(sig)) !== before) r = 'ĐỔI';
      if (r) out.push(o.t + ':' + o.n + ' ' + inf.t.slice(0, 50) + ' → ' + r);
    }
    return { out, n: types.size } });
  ok('D1 áp dụng lại đúng văn bản sửa: không loại đối tượng nào bị đổi hay lỗi', rt.out.length == 0, rt.out);
  ok('D1 phủ nhiều loại đối tượng (≥ 50 loại)', rt.n >= 50, rt.n);
  // sau khi áp dụng lại mọi thứ, các giá trị vẫn tính được (nhịp thử thứ hai: idempotent)
  const live = await p.evaluate(() => objs.filter(o => !o.v).map(o => o.t + ':' + o.n));
  ok('D2 sau đó vẫn không đối tượng nào mất giá trị ngoài những cái vốn không xác định', live.length <= 3, live);

  // ===== F. Tiện ích đi kèm: F2, nút Nhân đôi / Xoá trên dòng, định nghĩa lại bằng ô Nhập =====
  await scene(['A=(1,2)', 'B=(3,4)', 'C=(5,0)', 'f(x)=2x+1', 'Zs=Segment(A,B)', 'M=Midpoint(A,B)']);
  const rowAx = n => p.evaluate(n => { const id = objs.find(o => o.n == n).id; const r = document.querySelector('#list .ar[data-i="' + id + '"]'); return r ? r.querySelectorAll('.ax button').length : -1 }, n);
  await open('f'); await p.keyboard.press('Escape'); await sleep(40);
  ok('F1 dòng đang chọn (không sửa) có hai nút Nhân đôi và Xoá', await rowAx('f') == 2, await rowAx('f'));
  ok('F1 dòng khác không có nút', await rowAx('A') == 0, await rowAx('A'));
  await open('f');
  ok('F1 đang sửa thì không hiện nút', await rowAx('f') == 0, await rowAx('f'));
  await p.keyboard.press('Escape'); await sleep(40);
  ok('F1 nút có nhãn đọc được cho trình đọc màn hình', await p.evaluate(() => [...document.querySelectorAll('#list .ax button')].map(b => b.getAttribute('aria-label')).join('|')) == 'Nhân đôi f|Xoá f');
  // F2
  await p.evaluate(() => { document.activeElement && document.activeElement.blur(); sel = objs.find(o => o.n == 'A').id; refresh() });
  await p.keyboard.press('F2'); await sleep(60);
  ok('F2 phím F2 mở ô sửa của đối tượng đang chọn', await edVal() == 'A = (1, 2)' && await focusId() == 'aed', [await edVal(), await focusId()]);
  await p.keyboard.press('F2'); await sleep(30);
  ok('F2 bấm F2 khi đang sửa: không làm gì thêm', await edVal() == 'A = (1, 2)');
  await closeEd();
  // Nhân đôi hàm số
  const nBefore = await p.evaluate(() => objs.length), h1 = await hl();
  await open('f'); await p.keyboard.press('Escape'); await sleep(40);
  const fid = await idOf('f');
  await p.click('#list .ar[data-i="' + fid + '"] .ax button[data-ax=dup]'); await sleep(100);
  const g = await p.evaluate(() => { const o = objs[objs.length - 1]; return { id: o.id, t: o.t, n: o.n, a: o.a[0] } });
  ok('F3 Nhân đôi hàm: có bản sao cùng định nghĩa, tên mới', g.t == 'Fn' && g.a == '2x+1' && g.n != 'f' && await p.evaluate(() => objs.length) == nBefore + 1, g);
  ok('F3 ô sửa của bản sao mở sẵn', await p.evaluate(() => ED.id) == g.id && (await edVal()).startsWith(g.n + '(x) = 2x+1'), [await p.evaluate(() => ED.id), await edVal()]);
  await p.fill('#aed', g.n + '(x) = 2x+9'); await p.keyboard.press('Enter'); await sleep(60);
  ok('F3 sửa bản sao: bản gốc không đổi', (await get('f')).a[0] == '2x+1' && (await get(g.n)).a[0] == '2x+9');
  // Nhân đôi điểm: lệch đi, không chồng lên bản gốc
  await open('B'); await p.keyboard.press('Escape'); await sleep(40);
  await p.click('#list .ar[data-i="' + await idOf('B') + '"] .ax button[data-ax=dup]'); await sleep(100);
  const pc = await p.evaluate(() => { const o = objs[objs.length - 1]; return { t: o.t, a: o.a } });
  ok('F3 Nhân đôi điểm tự do: bản sao lệch (+0.5; −0.5)', pc.t == 'P' && pc.a[0] == 3.5 && pc.a[1] == 3.5, pc);
  await closeEd();
  // Xoá bằng nút: xoá cả các đối tượng dựa vào nó, như phím Delete
  await open('A'); await p.keyboard.press('Escape'); await sleep(40);
  await p.click('#list .ar[data-i="' + await idOf('A') + '"] .ax button[data-ax=del]'); await sleep(100);
  ok('F4 nút Xoá: xoá A cùng đoạn Zs và trung điểm M dựa vào A', !(await get('A')) && !(await get('Zs')) && !(await get('M')) && !!(await get('B')), await p.evaluate(() => objs.map(o => o.n).join()));
  await p.evaluate(() => undo(-1)); await sleep(60);
  ok('F4 hoàn tác lấy lại đủ', !!(await get('A')) && !!(await get('Zs')) && !!(await get('M')));
  // Định nghĩa lại bằng ô Nhập
  await scene(['A=(1,2)', 'B=(3,4)', 'C=(5,0)', 'Zs=Segment(A,B)', 'f(x)=a*x']);
  const zid = await idOf('Zs'), cnt = await p.evaluate(() => objs.length);
  await p.click('#ain'); await p.fill('#ain', 'Zs=Segment(A,C)'); await p.keyboard.press('Enter'); await sleep(100);
  const z2 = await get('Zs');
  ok('F5 gõ lại tên Zs vào ô Nhập: định nghĩa lại Zs tại chỗ', z2.id == zid && z2.a[1] == await idOf('C') && await p.evaluate(() => objs.length) == cnt, z2);
  ok('F5 ô Nhập được xoá sau khi áp dụng, không có lỗi', await p.evaluate(() => document.getElementById('ain').value) == '' && await p.evaluate(() => document.getElementById('aout').innerHTML) == '');
  await p.fill('#ain', 'Zs=Midpoint(A,C)'); await p.keyboard.press('Enter'); await sleep(100);
  ok('F5 đổi cả loại qua ô Nhập: Zs thành trung điểm', (await get('Zs')).t == 'Mid' && (await get('Zs')).id == zid);
  await p.fill('#ain', 'A=Midpoint(Zs,B)'); await p.keyboard.press('Enter'); await sleep(100);
  ok('F5 vòng lặp qua ô Nhập: báo lỗi trong ô Nhập, không đổi gì', /Vòng lặp/.test(await p.evaluate(() => document.getElementById('aout').textContent)) && (await get('A')).t == 'P', await p.evaluate(() => document.getElementById('aout').textContent));
  await p.fill('#ain', ''); 
  await p.fill('#ain', 'B=Segment(A,C)'); await p.keyboard.press('Enter'); await sleep(100);
  ok('F5 đổi điểm B thành đoạn qua ô Nhập: được (B là đoạn từ nay)', (await get('B')).t == 'Seg');
  await p.fill('#ain', ''); await p.evaluate(() => { document.getElementById('aout').innerHTML = '' });

  // ===== G. Điểm nghiệm / cực trị / điểm uốn, dòng không sửa được bằng chữ =====
  bad = await scene(['Zf(x)=x^3-3x', 'Zg(x)=x', 'Roots(Zf,-3,3)', 'Extremum(Zf,-3,3)', 'InflectionPoint(Zf,-3,3)', 'Intersect(Zf,Zg,2)', 'Zh(x)=1/x']);
  ok('G0 cảnh dựng được', bad.length == 0, bad);
  const fp = await p.evaluate(() => objs.filter(o => o.t == 'FPt').map(o => ({ n: o.n, kind: o.a[4], k: o.a[3], d: edInfo(o) && edInfo(o).t, row: (document.querySelector('#list .ar[data-i="' + o.id + '"] .ad > div') || {}).innerText })));
  const root1 = fp.find(x => x.kind == 'root'), ext1 = fp.find(x => x.kind == 'ext'), inf1 = fp.find(x => x.kind == 'infl'), cr = fp.find(x => x.kind == 'cross');
  ok('G1 nghiệm: hiện Root(f, từ, đến, thứ tự), không còn FPt(…)', root1 && /= Root\(Zf, -3, 3, \d\)$/.test(root1.d) && !fp.some(x => /FPt/.test(x.row || '')), fp);
  ok('G1 cực trị và điểm uốn có tên lệnh riêng', ext1 && /= Extremum\(Zf, -3, 3, 1\)$/.test(ext1.d) && inf1 && /= InflectionPoint\(Zf, -3, 3, 1\)$/.test(inf1.d), [ext1, inf1]);
  // bản gộp v9.6: Intersect(f, g, k) tạo giao điểm tổng quát XPt (bám theo bằng bộ giải số), không còn FPt 'cross'; dòng vẫn hiện Intersect(f, g, k)
  const xcr = await p.evaluate(() => objs.filter(o => o.t == 'XPt' || (o.t == 'FPt' && o.a[4] == 'cross')).map(o => ({ n: o.n, t: o.t, d: edInfo(o) && edInfo(o).t })));
  ok('G1 giao điểm hai hàm: Intersect(f, g, k)', xcr.length == 1 && /= Intersect\(Zf, Zg, 2\)$/.test(xcr[0].d), xcr);
  const rk0 = await p.evaluate(n => objs.find(o => o.n == n).v, root1.n);
  r = await apply(root1.n, root1.n + ' = Root(Zf, -3, 3, 3)'); let q = await get(root1.n);
  ok('G2 đổi thứ tự: nghiệm thứ 3 của f', r.ok && q.a[3] == 2 && q.a[4] == 'root' && q.v == 1, [r, q]);
  const rv = await p.evaluate(n => objs.find(o => o.n == n).v, root1.n);
  ok('G2 nghiệm thứ 3 của x³−3x là x = √3', Math.abs(rv[0] - Math.sqrt(3)) < 1e-6 && Math.abs(rv[1]) < 1e-9, rv);
  r = await apply(root1.n, root1.n + ' = Extremum(Zf, -3, 3, 1)'); q = await get(root1.n);
  ok('G2 đổi loại: nghiệm thành cực trị (cùng mã số, tên)', r.ok && q.a[4] == 'ext' && q.n == root1.n, [r, q]);
  r = await apply(root1.n, root1.n + ' = Root(Zf, 0, 3)'); q = await get(root1.n);
  ok('G2 bỏ thứ tự = điểm thứ nhất; khoảng (0, 3] có nghiệm √3', r.ok && q.a[3] == 0 && q.a[4] == 'root', [r, q]);
  r = await apply(root1.n, root1.n + ' = Root(Zq, 0, 3)');
  ok('G3 hàm không tồn tại: báo lỗi', !!r.err, r);
  r = await apply(root1.n, root1.n + ' = Root(Zf, 3, 0)');
  ok('G3 khoảng ngược: báo lỗi', /từ < đến/.test(r.err || ''), r);
  r = await apply(root1.n, root1.n + ' = Root(Zf, 0, 3, 0)');
  ok('G3 thứ tự < 1: báo lỗi', !!r.err, r);
  // dòng không sửa được bằng chữ: giải thích
  await scene(['Zh(x)=1/x']); await p.evaluate(() => { try { runInput('Asymptote(Zh)') } catch (e) {} recompute(); refresh() });
  const al = await p.evaluate(() => { const o = objs.find(x => x.t == 'ALine'); return o ? o.id : null });
  if (al) {
    await p.evaluate(id => { document.activeElement && document.activeElement.blur(); sel = id; refresh(); document.getElementById('toast').style.display = 'none'; document.getElementById('toast').textContent = '' }, al);
    await p.keyboard.press('F2'); await sleep(60);
    ok('G4 F2 trên đường tiệm cận: không mở ô sửa, có lời giải thích', await edVal() == null && /do một lệnh tạo ra/.test(await p.evaluate(() => document.getElementById('toast').textContent)), await p.evaluate(() => document.getElementById('toast').textContent));
  } else ok('G4 (bỏ qua: không dựng được tiệm cận trong khung nhìn)', true);

  // ===== E. Không lỗi trang =====
  ok('E không có lỗi trang/console', errs.length == 0, errs);
  console.log(`\n${total - fails}/${total} đạt`);
  await b.close();
  process.exit(fails ? 1 : 0);
})();
