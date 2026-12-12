// #49: công cụ tự định nghĩa (macro) dựng bằng lệnh gõ, đăng ký vào thư viện, xuất/nhập JSON không kèm hình
const { chromium } = require('playwright');
const S = process.argv[2], DIST = S + '/build/geometry-studio-dist';
const sleep = ms => new Promise(r => setTimeout(r, ms));
// dùng lại bộ quét "vạch màu một cạnh" của r6.js để soát luôn hộp thoại này
const AUDIT_SRC = require('fs').readFileSync(__dirname + '/r6.js', 'utf8').match(/const AUDIT = (\(\) => \{[\s\S]*?\n\};)/)[1].replace(/;\s*$/, '');
(async () => {
  const b = await chromium.launch();
  const errs = []; let fails = 0, total = 0;
  const ok = (name, cond, extra) => { total++; if (!cond) fails++; console.log((cond ? 'OK  ' : 'FAIL') + ' ' + name + (cond ? '' : ' ' + String(JSON.stringify(extra)).slice(0, 600))); };
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, acceptDownloads: true });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: 'file://' }).catch(() => {});
  await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
  await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
  const p = await ctx.newPage();
  p.on('pageerror', e => errs.push('pageerror ' + e.message));
  p.on('console', m => { if (m.type() === 'error' && !/fonts\./.test(m.text())) errs.push('console ' + m.text()) });
  p.on('dialog', d => d.accept());
  const load = async () => { await p.goto('file://' + DIST + '/index.html'); await sleep(700) };
  await load();
  await p.evaluate(() => { try { localStorage.clear() } catch (e) {} });
  await load();

  const pos = (wx, wy) => p.evaluate(([wx, wy]) => { const r = cv.getBoundingClientRect(); return [r.left + G.view.ox + wx * G.view.s, r.top + G.view.oy - wy * G.view.s] }, [wx, wy]);
  const clickW = async (wx, wy) => { const [x, y] = await pos(wx, wy); await p.mouse.click(x, y); await sleep(60) };
  const state = () => p.evaluate(() => ({ snap: snap(), hl: hist.length, hi, n: objs.length, nid, names: objs.map(o => o.n) }));
  const scene = () => p.evaluate(() => {
    objs.length = 0; nid = 1; G.grid = 0; G.axes = 0; msSet([]); tool = 'sel'; pend = [];
    G.view = { ox: cv.getBoundingClientRect().width / 2, oy: cv.getBoundingClientRect().height / 2, s: 40 };
    mk('P', [-4, -2]); mk('P', [4.3, -2.5]); mk('P', [0.4, 4]);
    recompute(); hist = [snap()]; hi = 0; refresh();
  });
  const save = def => p.evaluate(d => GSMacro.save(d), def);
  const MID = { name: 'Đường trung trực của đoạn', params: 'A, B', body: 'M=Midpoint(A,B)\ns=Segment(A,B)\nl=PerpendicularLine(M,s)', desc: 'Dựng trung điểm, đoạn thẳng và đường vuông góc đi qua trung điểm.' };

  // ---------------- 1. kiểm tra định nghĩa ----------------
  const chk = def => p.evaluate(d => GSMacro.check(d), def);
  const bad = async (name, def, re, f) => { const e = await chk(def); ok(name, e && re.test(e.m) && (!f || e.f === f), e) };
  await bad('thiếu tên', { name: '', params: 'A', body: 'Midpoint(A,A)' }, /tên công cụ/i, 'name');
  await bad('điểm đầu vào sai cú pháp', { name: 'x1', params: '1a', body: 'Midpoint(A,B)' }, /không hợp lệ/, 'params');
  await bad('điểm đầu vào trùng nhau', { name: 'x2', params: 'A, A', body: 'Midpoint(A,B)' }, /bị trùng/, 'params');
  await bad('điểm đầu vào trùng tên hàm', { name: 'x3', params: 'A, x', body: 'Midpoint(A,x)' }, /trùng tên lệnh hoặc hàm/, 'params');
  ok('tên điểm hoa X, Y, E, T dùng được (chỉ x, y, t, e, pi… viết thường mới là tên có sẵn)', (await chk({ name: 'hoa', params: 'X, Y, E, T', body: 'M=Midpoint(X,Y)\nN=Midpoint(E,T)' })) === null);
  await bad('điểm đầu vào trùng tên lệnh', { name: 'x4', params: 'A, Segment', body: 'Midpoint(A,Segment)' }, /trùng tên lệnh hoặc hàm/, 'params');
  await bad('quá nhiều điểm đầu vào', { name: 'x5', params: 'A,B,C,D,E,F,G', body: 'Midpoint(A,B)' }, /Tối đa 6/, 'params');
  await bad('thân rỗng', { name: 'x6', params: 'A, B', body: '  \n ' }, /ít nhất một lệnh/, 'body');
  await bad('ví dụ trong đề (Perp không phải lệnh gõ được): báo đúng dòng', { name: 'x7', params: 'A, B', body: 'M=Midpoint(A,B)\nl=Perp(M,AB)' }, /^Dòng 2: chưa có lệnh “Perp”/, 'body');
  await bad('dòng sai dạng', { name: 'x8', params: 'A, B', body: 'M=Midpoint(A,B)\nA+B' }, /^Dòng 2: cần dạng/, 'body');
  await bad('đặt lại điểm đầu vào ở vế trái', { name: 'x9', params: 'A, B', body: 'A=Midpoint(A,B)' }, /^Dòng 1: “A” là điểm đầu vào/, 'body');
  await bad('hai dòng cùng tên', { name: 'x10', params: 'A, B', body: 'M=Midpoint(A,B)\nM=Midpoint(A,B)' }, /^Dòng 2: tên “M” đã dùng/, 'body');
  const s0 = await state();
  let r = await save({ name: 'Tên lạ', params: 'A, B', body: 'q=Segment(A,Q)' });
  ok('tên lạ trong thân (Q không phải đầu vào): chạy thử bắt được, báo đúng dòng', !r.ok && /^Dòng 1: .*Q/.test(r.msg), r);
  await p.evaluate(() => { objs.length = 0; nid = 1; const a = mk('P', [0, 0]), q = mk('P', [3, 1]); q.n = 'Q'; recompute() });
  r = await save({ name: 'Tên lạ 2', params: 'A, B', body: 'q=Segment(A,Q)' });
  ok('dù hình hiện tại có điểm tên Q, thân công cụ vẫn không được dùng nó (chạy thử trong hình trống)', !r.ok && /^Dòng 1:/.test(r.msg), r);
  const afterBad = await state();
  ok('lưu không được thì không đăng ký gì, hình giữ nguyên (chạy thử không để lại dấu vết)', afterBad.n === 2 && afterBad.nid === 3 && await p.evaluate(() => GSMacro.list().length === 0 && !Object.keys(EXTRA).some(k => /^Mac/.test(k))), afterBad);

  // ---------------- 2. lưu và đăng ký vào thư viện ----------------
  await scene(); const st0 = await state();
  r = await save(MID);
  ok('lưu công cụ hợp lệ', r.ok === true && /^Mac\d+$/.test(r.id), r);
  const MID_ID = r.id;
  ok('lưu xong không đụng tới hình (chỉ đăng ký công cụ)', (await state()).snap === st0.snap);
  const reg = await p.evaluate(id => ({ e: EXTRA[id] && { cat: EXTRA[id].cat, l: EXTRA[id].l, n: EXTRA[id].n, h: EXTRA[id].h }, t: T[id], sec0: EXTRA_SECTIONS[0] && EXTRA_SECTIONS[0][0], pinned: GSLib.pinned().includes(id) }), MID_ID);
  ok('đăng ký vào EXTRA: nhóm "Công cụ của tôi", mã đầu vào PP, có gợi ý', reg.e && reg.e.cat === 'Công cụ của tôi' && reg.e.n === 'PP' && /Chọn lần lượt A, B/.test(reg.e.h) && reg.t && reg.t.l === MID.name, reg);
  ok('nhóm "Công cụ của tôi" nằm đầu thư viện', reg.sec0 === 'Công cụ của tôi', reg);
  ok('công cụ mới lưu được ghim vào khay Bổ sung', reg.pinned === true, reg);
  await p.evaluate(() => GSLib.open()); await sleep(150);
  const libc = await p.evaluate(id => { const c = document.querySelector('#lib .lcard[data-id="' + id + '"]'); return { has: !!c, txt: c && c.innerText, firstSec: document.querySelector('#lib .lsec').innerText, on: c && c.classList.contains('on'), btn: !!document.querySelector('#libmac') } }, MID_ID);
  ok('thư viện có thẻ chữ của công cụ (tên, mô tả, "2 điểm"), đã ghim', libc.has && /Đường trung trực của đoạn/.test(libc.txt) && /2 điểm/.test(libc.txt) && libc.on, libc);
  ok('thư viện: mục đầu tiên là "Công cụ của tôi" và có nút mở hộp thoại', /^Công cụ của tôi/.test(libc.firstSec) && libc.btn, libc);
  await p.evaluate(() => document.querySelector('#libx').click());
  const pop = await p.evaluate(id => { const bt = document.querySelector('#tools .tpop .tool[data-t="' + id + '"]'); return bt && { txt: bt.innerText.trim(), svg: bt.querySelectorAll('svg,img').length } }, MID_ID);
  ok('trên thanh công cụ: thẻ chữ, không biểu tượng', pop && pop.txt === MID.name && pop.svg === 0, pop);

  // ---------------- 3. dùng công cụ trên hình ----------------
  await scene(); const before = await state();
  await p.evaluate(id => setTool(id), MID_ID);
  await clickW(-4, -2); await clickW(0.4, 4);          // A rồi C
  let after = await state();
  ok('chọn hai điểm: dựng 3 đối tượng, đúng một bước Hoàn tác', after.n === before.n + 3 && after.hl === before.hl + 1 && after.hi === before.hi + 1, [before.n, after.n, before.hl, after.hl]);
  const made = await p.evaluate(n0 => objs.slice(n0).map(o => ({ t: o.t, n: o.n, a: o.a, ok: o.v != null })), before.n);
  ok('đối tượng dựng ra: Mid, Seg, Perp, đều xác định', made.map(m => m.t).join() === 'Mid,Seg,Perp' && made.every(m => m.ok), made);
  ok('tên đặt tự động, không trùng nhau', new Set(after.names).size === after.names.length && !after.names.some(n => /^Zq|^__/.test(n)), after.names);
  ok('đối tượng phụ thuộc đầu vào: Mid theo A và C, Seg nối A và C', await p.evaluate(() => { const A = objs[0], C = objs[2], M = objs[3], s = objs[4]; return M.a[0] === A.id && M.a[1] === C.id && s.a[0] === A.id && s.a[1] === C.id }));
  await p.evaluate(() => { objs[0].a = [-6, 1]; recompute() });
  ok('kéo A thì trung điểm chạy theo', await p.evaluate(() => { const M = objs[3].v, A = objs[0].v, C = objs[2].v; return Math.abs(M[0] - (A[0] + C[0]) / 2) < 1e-9 && Math.abs(M[1] - (A[1] + C[1]) / 2) < 1e-9 }));
  await p.evaluate(() => { objs[0].a = [-4, -2]; recompute() });
  await clickW(4.3, -2.5); await clickW(0.4, 4);       // B rồi C: công cụ vẫn đang chọn
  after = await state();
  ok('dùng lần nữa: thêm bộ mới, tên không trùng', after.n === before.n + 6 && new Set(after.names).size === after.names.length, after.names);
  await p.evaluate(() => undo(-1)); await p.evaluate(() => undo(-1)); await sleep(60);
  ok('hai lần Hoàn tác đưa hình về đúng như trước khi dùng công cụ (từng byte)', (await state()).snap === before.snap);
  await p.evaluate(() => setTool('sel'));

  // thứ tự đầu vào: chọn C rồi A thì đường vuông góc khác
  await scene(); await p.evaluate(id => setTool(id), MID_ID);
  await clickW(0.4, 4); await clickW(-4, -2);
  ok('thứ tự chọn quyết định tham số: C trước A thì trung điểm vẫn là trung điểm CA', await p.evaluate(() => { const M = objs[3]; return M.t === 'Mid' && M.a[0] === objs[2].id && M.a[1] === objs[0].id }));
  await p.evaluate(() => setTool('sel'));

  // ---------------- 4. lỗi lúc dùng: gỡ sạch, không tạo bước Hoàn tác trống ----------------
  await scene(); const b4 = await state();
  const fail = await p.evaluate(id => { const keep = CMDS.Midpoint; delete CMDS.Midpoint; setTool(id); return keep }, MID_ID).then(() => null);
  await clickW(-4, -2); await clickW(0.4, 4);
  const a4 = await state(); const toast = await p.evaluate(() => document.querySelector('#toast').innerText);
  ok('lệnh hỏng lúc dùng: hình không đổi, không thêm bước lịch sử, có thông báo nêu dòng', a4.snap === b4.snap && a4.hl === b4.hl && a4.hi === b4.hi && /không dựng được/.test(toast) && /Dòng 1/.test(toast), [toast, a4.hl, b4.hl]);
  await p.evaluate(() => { CMDS.Midpoint = '( <A>, <B> )  trung điểm'; setTool('sel') });
  ok('sau khi lệnh hỏng, công cụ vẫn dùng được bình thường', await (async () => { await scene(); await p.evaluate(id => setTool(id), MID_ID); await clickW(-4, -2); await clickW(0.4, 4); return (await state()).n === 6 })());
  await p.evaluate(() => setTool('sel'));
  // lệnh không có nghiệm (hai đường song song): gỡ sạch, nêu dòng, không thêm bước lịch sử
  r = await save({ name: 'Giao hai đường', params: 'A, B, C, D', body: 's=Line(A,B)\nu=Line(C,D)\nX=Intersect(s,u)' });
  ok('công cụ giao hai đường lưu được', r.ok, r);
  const GID = r.id;
  await p.evaluate(() => { objs.length = 0; nid = 1; G.grid = 0; G.axes = 0; msSet([]); tool = 'sel'; pend = []; G.view = { ox: cv.getBoundingClientRect().width / 2, oy: cv.getBoundingClientRect().height / 2, s: 40 }; mk('P', [-3, 0]); mk('P', [-1, 0]); mk('P', [1, 2]); mk('P', [3, 2]); recompute(); hist = [snap()]; hi = 0; refresh() });
  const bp = await state();
  await p.evaluate(id => setTool(id), GID);
  for (const [x, y] of [[-3, 0], [-1, 0], [1, 2], [3, 2]]) await clickW(x, y);
  const ap = await state(), tp = await p.evaluate(() => document.querySelector('#toast').innerText);
  ok('hai đường song song: không dựng gì, báo "Dòng 3: Không có giao điểm", không thêm bước Hoàn tác', ap.snap === bp.snap && ap.hl === bp.hl && /không dựng được/.test(tp) && /Dòng 3: Không có giao điểm/.test(tp), [tp, ap.hl, bp.hl]);
  await p.evaluate(() => setTool('sel'));
  // đối tượng chưa xác định nhưng không lỗi (đường tròn qua ba điểm thẳng hàng): vẫn dựng, nhưng báo
  r = await save({ name: 'Đường tròn qua ba điểm', params: 'A, B, C', body: 'c=Circle(A,B,C)' });
  ok('công cụ đường tròn qua ba điểm lưu được (trên điểm mẫu xác định)', r.ok, r);
  const CID = r.id;
  await p.evaluate(() => { objs.length = 0; nid = 1; mk('P', [-3, -1]); mk('P', [0, 0.5]); mk('P', [3, 2]); recompute(); hist = [snap()]; hi = 0; refresh() });
  const bu = await state();
  await p.evaluate(id => setTool(id), CID);
  for (const [x, y] of [[-3, -1], [0, 0.5], [3, 2]]) await clickW(x, y);
  const au = await state(), tu = await p.evaluate(() => document.querySelector('#toast').innerText);
  ok('ba điểm thẳng hàng: vẫn dựng đường tròn nhưng báo "chưa xác định", có một bước Hoàn tác', au.n === bu.n + 1 && au.hl === bu.hl + 1 && /chưa xác định/.test(tu), [tu, au.n, bu.n]);
  await p.evaluate(() => setTool('sel'));

  // ---------------- 5. bền vững khi tải lại trang ----------------
  await save({ name: 'Hình thoi từ ba điểm', params: 'A, B, C', body: 'D=Translate(C,Vector(B,A))\nPolygon(A,B,C,D)', desc: 'Dựng đỉnh thứ tư và đa giác.' });
  const lst0 = await p.evaluate(() => GSMacro.list());
  await load();
  const lst1 = await p.evaluate(() => GSMacro.list()), pin1 = await p.evaluate(() => GSLib.pinned());
  ok('tải lại trang: các công cụ còn nguyên (tên, đầu vào, lệnh)', JSON.stringify(lst1) === JSON.stringify(lst0) && lst1.length === 4, lst1.map(x => x.name));
  ok('tải lại trang: vẫn nằm trong thư viện và vẫn được ghim', lst1.every(m => pin1.includes(m.id)) && await p.evaluate(() => Object.keys(EXTRA).filter(k => /^Mac/.test(k)).length === 4));
  await scene(); await p.evaluate(id => setTool(id), MID_ID); await clickW(-4, -2); await clickW(0.4, 4);
  ok('tải lại trang: công cụ chạy được', (await state()).n === 6);
  await p.evaluate(() => setTool('sel'));
  const ROMB = lst1.find(m => /Hình thoi/.test(m.name)).id;
  await scene(); await p.evaluate(id => setTool(id), ROMB); await clickW(-4, -2); await clickW(4.3, -2.5); await clickW(0.4, 4);
  const rb = await p.evaluate(() => objs.slice(3).map(o => o.t + ':' + o.n));
  ok('công cụ ba đầu vào (Translate + Polygon, có lệnh lồng Vector): dựng vectơ phụ, điểm và đa giác', rb.some(x => /^Vec:/.test(x)) && rb.some(x => /^Tr:/.test(x)) && rb.some(x => /^Poly:/.test(x)), rb);
  await p.evaluate(() => setTool('sel'));

  // ---------------- 6. xuất và nhập ----------------
  const ex = await p.evaluate(() => GSMacro.exportText()), exj = JSON.parse(ex);
  ok('xuất: có danh sách công cụ, không có hình', exj.kind === 'macros' && exj.macros.length === 4 && !('objs' in exj) && !('nid' in exj) && !/"objs"/.test(ex), Object.keys(exj));
  ok('xuất: mỗi công cụ chỉ có tên, đầu vào, lệnh, mô tả (không có mã nội bộ)', exj.macros.every(m => Object.keys(m).sort().join() === 'body,desc,name,params' && Array.isArray(m.params) && Array.isArray(m.body)), exj.macros[0]);
  await p.evaluate(() => { for (const m of GSMacro.list()) GSMacro.remove(m.id) });
  ok('xoá hết: thư viện và khay không còn công cụ tự định nghĩa', await p.evaluate(() => GSMacro.list().length === 0 && !Object.keys(EXTRA).some(k => /^Mac/.test(k)) && !GSLib.pinned().some(k => /^Mac/.test(k)) && !document.querySelector('#lib .lcard[data-id^="Mac"]') && !document.querySelector('#tools .tool[data-t^="Mac"]')));
  let im = await p.evaluate(t => GSMacro.importText(t), ex);
  ok('nhập lại bản đã xuất: được 4 công cụ, giữ nguyên nội dung', im.added.length === 4 && !im.bad.length && JSON.stringify((await p.evaluate(() => JSON.parse(GSMacro.exportText()).macros))) === JSON.stringify(exj.macros), im);
  ok('nhập không tự ghim', await p.evaluate(() => !GSLib.pinned().some(k => /^Mac/.test(k))));
  im = await p.evaluate(t => GSMacro.importText(t), ex);
  ok('nhập lần hai cùng bản: bỏ qua vì trùng cả tên lẫn nội dung', im.added.length === 0 && im.same === 4 && !im.bad.length && await p.evaluate(() => GSMacro.list().length === 4), im);
  const ex2 = JSON.parse(ex); ex2.macros[0].body = ex2.macros[0].body.concat(['Segment(A,B)']);
  im = await p.evaluate(t => GSMacro.importText(t), JSON.stringify(ex2));
  ok('trùng tên nhưng khác nội dung: thêm với tên có số (2)', im.added.length === 1 && /\(2\)$/.test(im.added[0]) && im.same === 3, im);
  const mix = { app: 'geometry-studio', kind: 'macros', version: 1, macros: [{ name: 'Tốt', params: ['P', 'Q'], body: ['N=Midpoint(P,Q)'], desc: '' }, { name: 'Lệnh lạ', params: ['A'], body: ['X=Hack(A)'] }, { name: 'Tên lạ', params: ['A'], body: ['s=Segment(A,Z9)'] }, 42, { name: '', params: ['A'], body: ['Midpoint(A,A)'] }] };
  im = await p.evaluate(t => GSMacro.importText(t), JSON.stringify(mix));
  ok('nhập hỗn hợp: nhận công cụ tốt, nêu rõ từng công cụ bị bỏ và lý do', im.added.length === 1 && im.bad.length === 4 && /Lệnh lạ/.test(im.bad.join(' ')) && /chưa có lệnh “Hack”/.test(im.bad.join(' ')) && /Tên lạ/.test(im.bad.join(' ')) && /không đọc được/.test(im.bad.join(' ')), im);
  const msgm = await p.evaluate(r => GSMacro.importMsg(r), im);
  ok('thông báo nhập nêu số công cụ đã thêm và số bị bỏ', /Đã nhập 1 công cụ/.test(msgm) && /Không nhập được 4 công cụ/.test(msgm), msgm);
  const listBefore = await p.evaluate(() => JSON.stringify(GSMacro.list()));
  for (const [nm, txt, re] of [['JSON hỏng', '{"macros":[', /Không đọc được JSON/], ['sai loại tệp', JSON.stringify({ kind: 'figure', objs: [] }), /không phải danh sách công cụ/], ['không có danh sách', '{"a":1}', /không phải danh sách công cụ/]]) {
    const f = await p.evaluate(t => GSMacro.importText(t), txt);
    ok('nhập ' + nm + ': báo lỗi rõ, danh sách không đổi', f.fatal && re.test(f.fatal) && listBefore === await p.evaluate(() => JSON.stringify(GSMacro.list())), f);
  }
  await p.evaluate(() => GSMacro.importText('{"kind":"macros","macros":[{"name":"p","params":["A","B"],"body":["Midpoint(A,B)"],"__proto__":{"polluted":1}}]}'));
  ok('JSON có __proto__ không làm ô nhiễm Object.prototype', await p.evaluate(() => ({}).polluted === undefined));
  await p.evaluate(() => { for (const m of GSMacro.list()) GSMacro.remove(m.id) });

  // ---------------- 7. hộp thoại ----------------
  await scene(); await p.evaluate(() => GSLib.open()); await sleep(120);
  await p.click('#libmac'); await sleep(150);
  let ui = await p.evaluate(() => ({ lib: document.querySelector('#lib').open, mac: document.querySelector('#mac').open, title: document.querySelector('#mact').innerText, prim: document.querySelectorAll('#mac button.primary').length, txt: document.querySelector('#macbody').innerText }));
  ok('nút "Công cụ của tôi…" đóng thư viện và mở hộp thoại; danh sách rỗng có lời hướng dẫn', !ui.lib && ui.mac && ui.title === 'Công cụ của tôi' && ui.prim === 1 && /Chưa có công cụ nào/.test(ui.txt), ui);
  await p.click('[data-act=new]'); await sleep(80);
  ui = await p.evaluate(() => ({ title: document.querySelector('#mact').innerText, prim: document.querySelectorAll('#mac button.primary').length, focus: document.activeElement && document.activeElement.id, fields: ['mname', 'mpar', 'mbody', 'mdesc'].every(i => document.getElementById(i)), ref: document.querySelectorAll('.macref dt').length }));
  ok('màn tạo công cụ: một nút chính, ô tên được focus, đủ bốn ô, có danh sách lệnh dùng được', ui.title === 'Tạo công cụ mới' && ui.prim === 1 && ui.focus === 'mname' && ui.fields && ui.ref > 20, ui);
  await p.fill('#mname', 'Tam giác đều trên cạnh'); await p.fill('#mpar', 'A, B'); await p.fill('#mbody', 'C=Rotate(B,60,A)\nPolygon(A,B,C)'); await p.fill('#mdesc', 'Dựng đỉnh C và tam giác ABC.');
  await p.click('[data-act=save]'); await sleep(120);
  ui = await p.evaluate(() => ({ title: document.querySelector('#mact').innerText, msg: document.querySelector('#macmsg').innerText, rows: [...document.querySelectorAll('.macrow')].map(r => r.innerText.replace(/\s+/g, ' ')), n: GSMacro.list().length }));
  ok('lưu bằng giao diện: về danh sách, có thông báo "Đã lưu…khay Bổ sung", một hàng', ui.title === 'Công cụ của tôi' && /Đã lưu “Tam giác đều trên cạnh”/.test(ui.msg) && /khay Bổ sung/.test(ui.msg) && ui.rows.length === 1 && /Đầu vào: A, B\. 2 lệnh/.test(ui.rows[0]) && ui.n === 1, ui);
  const TID = await p.evaluate(() => GSMacro.list()[0].id);
  await p.evaluate(() => document.querySelector('#mac').close()); await sleep(150); await p.evaluate(() => { const l = document.querySelector('#lib'); if (l.open) l.close() }); await sleep(100);
  await scene(); await p.evaluate(id => setTool(id), TID); await clickW(-4, -2); await clickW(4.3, -2.5);
  const rot = await p.evaluate(() => { const o = objs.slice(3); return { t: o.map(x => x.t + ':' + x.n), d: o[0] && o[0].v ? Math.hypot(o[0].v[0] - objs[0].v[0], o[0].v[1] - objs[0].v[1]) - Math.hypot(objs[1].v[0] - objs[0].v[0], objs[1].v[1] - objs[0].v[1]) : null, toast: document.querySelector('#toast').innerText } });
  ok('công cụ tạo bằng giao diện (Rotate) chạy được: điểm quay cách tâm đúng bằng AB, kèm đa giác', rot.t[0] && /^Rot:/.test(rot.t[0]) && rot.t.some(x => /^Poly:/.test(x)) && rot.d !== null && Math.abs(rot.d) < 1e-9, rot);
  await p.evaluate(() => setTool('sel'));
  // lỗi hiện ngay trong hộp thoại, không đóng, không lưu
  await p.evaluate(() => GSMacro.open()); await p.click('[data-act=new]');
  await p.fill('#mname', 'Hỏng'); await p.fill('#mpar', 'A, B'); await p.fill('#mbody', 'M=Midpoint(A,B)\nl=Perp(M,AB)');
  await p.click('[data-act=save]'); await sleep(100);
  ui = await p.evaluate(() => ({ title: document.querySelector('#mact').innerText, msg: document.querySelector('#macmsg').innerText, err: document.querySelector('#macmsg').classList.contains('err'), inv: document.querySelector('#mbody').getAttribute('aria-invalid'), focus: document.activeElement.id, n: GSMacro.list().length }));
  ok('lỗi ở dòng 2: thông báo ngay trong hộp thoại, ô lệnh được đánh dấu và focus, chưa lưu', ui.title === 'Tạo công cụ mới' && /^Dòng 2: chưa có lệnh “Perp”/.test(ui.msg) && ui.err && ui.inv === 'true' && ui.focus === 'mbody' && ui.n === 1, ui);
  await p.fill('#mname', 'Tam giác đều trên cạnh'); await p.fill('#mbody', 'M=Midpoint(A,B)');
  await p.click('[data-act=save]'); await sleep(80);
  ok('trùng tên công cụ đã có: báo, đánh dấu ô tên', await p.evaluate(() => /Đã có công cụ tên/.test(document.querySelector('#macmsg').innerText) && document.querySelector('#mname').getAttribute('aria-invalid') === 'true'));
  await p.click('[data-act=back]'); await sleep(60);
  // sửa
  await p.click('[data-act=edit]'); await sleep(80);
  ok('sửa: các ô điền sẵn', await p.evaluate(() => document.querySelector('#mname').value === 'Tam giác đều trên cạnh' && document.querySelector('#mpar').value === 'A, B' && /Rotate/.test(document.querySelector('#mbody').value) && document.querySelector('#mact').innerText === 'Sửa công cụ'));
  await p.fill('#mname', 'Tam giác đều'); await p.click('[data-act=save]'); await sleep(100);
  ok('sửa tên: giữ mã, vẫn được ghim, thư viện đổi tên', await p.evaluate(id => GSMacro.list()[0].id === id && GSMacro.list()[0].name === 'Tam giác đều' && GSLib.pinned().includes(id) && T[id].l === 'Tam giác đều', TID));
  // xuất và nhập trong hộp thoại
  await p.click('[data-act=swap]'); await sleep(80);
  ui = await p.evaluate(() => ({ title: document.querySelector('#mact').innerText, prim: document.querySelectorAll('#mac button.primary').length, val: document.querySelector('#mjson').value }));
  ok('màn xuất và nhập: một nút chính, ô JSON chứa danh sách hiện có', ui.title === 'Xuất và nhập công cụ' && ui.prim === 1 && JSON.parse(ui.val).macros.length === 1, ui);
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-act=dl]')]);
  const dlText = await require('fs').promises.readFile(await dl.path(), 'utf8');
  ok('Tải về: tên tệp .json và nội dung đúng', dl.suggestedFilename() === 'cong-cu-geometry-studio.json' && JSON.parse(dlText).macros[0].name === 'Tam giác đều', dl.suggestedFilename());
  await p.click('[data-act=copy]'); await sleep(150);
  const clip = await p.evaluate(() => navigator.clipboard.readText().catch(() => null));
  ok('Sao chép: có thông báo và nội dung vào bộ nhớ tạm', await p.evaluate(() => /Đã sao chép/.test(document.querySelector('#macmsg').innerText)) && (clip === null || clip === ui.val), clip && clip.slice(0, 40));
  const file = { app: 'geometry-studio', kind: 'macros', version: 1, macros: [{ name: 'Điểm giữa', params: ['A', 'B'], body: ['M=Midpoint(A,B)'], desc: '' }, { name: 'Sai', params: ['A'], body: ['X=Nope(A)'], desc: '' }] };
  await p.setInputFiles('#mfile', { name: 'tools.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(file)) }); await sleep(200);
  ok('Chọn tệp: nội dung nạp vào ô và có hướng dẫn bấm nhập', await p.evaluate(() => JSON.parse(document.querySelector('#mjson').value).macros.length === 2 && /Đã nạp tệp “tools.json”/.test(document.querySelector('#macmsg').innerText)));
  await p.click('[data-act=imp]'); await sleep(120);
  ui = await p.evaluate(() => ({ title: document.querySelector('#mact').innerText, msg: document.querySelector('#macmsg').innerText, n: GSMacro.list().length, val: document.querySelector('#mjson') && document.querySelector('#mjson').value }));
  ok('Nhập từ ô: thêm 1, bỏ 1 và nói rõ lý do', /Đã nhập 1 công cụ/.test(ui.msg) && /Không nhập được 1 công cụ: “Sai”: Dòng 1: chưa có lệnh “Nope”/.test(ui.msg) && ui.n === 2, ui);
  await p.click('[data-act=back]'); await sleep(50);
  await p.click('.macrow:last-child [data-act=del]'); await sleep(100);
  ok('Xóa (có hỏi lại): công cụ biến khỏi danh sách và thư viện', await p.evaluate(() => GSMacro.list().length === 1 && document.querySelectorAll('.macrow').length === 1 && /Đã xóa/.test(document.querySelector('#macmsg').innerText)));
  // bàn phím
  await p.evaluate(() => { objs.length = 0; nid = 1; mk('P', [1, 1]); mk('P', [2, 2]); recompute(); msSet([objs[0].id]) });
  const nObj = await p.evaluate(() => objs.length);
  await p.evaluate(() => { document.querySelector('#mac').close() }); await sleep(100);
  await p.evaluate(() => { GSLib.open() }); await sleep(100); await p.click('#libmac'); await sleep(150);
  await p.focus('#mac [data-act=swap]'); await p.keyboard.press('Delete'); await p.keyboard.press('Control+z'); await sleep(60);
  ok('Delete / Ctrl+Z trong hộp thoại không tác động lên hình', await p.evaluate(() => objs.length) === nObj);
  await p.keyboard.press('Escape'); await sleep(250);
  ui = await p.evaluate(() => ({ mac: document.querySelector('#mac').open, lib: document.querySelector('#lib').open }));
  ok('Esc đóng hộp thoại và quay lại thư viện (vì mở từ thư viện)', !ui.mac && ui.lib, ui);
  await p.evaluate(() => document.querySelector('#libx').click());

  // ---------------- 8. cỡ chữ, emoji, vạch màu, màn hình hẹp ----------------
  const views = ['list', 'edit', 'swap'];
  for (const [theme, w] of [['light', 1440], ['dark', 1440], ['dark', 390]]) {
    await p.setViewportSize({ width: w, height: w > 600 ? 900 : 844 });
    await p.evaluate(t => document.documentElement.setAttribute('data-theme', t), theme);
    for (const v of views) {
      await p.evaluate(v => { GSMacro.open(); document.querySelector('[data-act=' + (v === 'list' ? 'close' : v === 'edit' ? 'new' : 'swap') + ']'); if (v === 'edit') document.querySelector('[data-act=new]').click(); if (v === 'swap') document.querySelector('[data-act=swap]').click(); const d = document.querySelector('.macref'); if (d) d.open = true }, v);
      await sleep(80);
      const rep = await p.evaluate(() => {
        const small = [], d = document.querySelector('#mac');
        for (const el of d.querySelectorAll('*')) { const own = [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()); if (own && parseFloat(getComputedStyle(el).fontSize) < 14) small.push(el.tagName + '.' + el.className + ':' + getComputedStyle(el).fontSize) }
        const r = d.getBoundingClientRect(), bd = d.querySelector('.macb');
        return { small, emo: /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(d.innerText), fit: r.left >= 0 && r.right <= innerWidth + .5 && r.height <= innerHeight, over: bd.scrollWidth > bd.clientWidth + 1, prim: d.querySelectorAll('button.primary').length, pill: [...d.querySelectorAll('button')].some(x => parseFloat(getComputedStyle(x).borderTopLeftRadius) > 12) };
      });
      const bar = await p.evaluate('(' + AUDIT_SRC + ')()');
      ok('hộp thoại ' + v + ' (' + theme + ', ' + w + 'px): chữ ≥14px, không emoji, nằm gọn, một nút chính, không nút viên thuốc, không vạch màu một cạnh', !rep.small.length && !rep.emo && rep.fit && !rep.over && rep.prim === 1 && !rep.pill && bar.length === 0, { rep, bar });
      await p.evaluate(() => { const d = document.querySelector('#mac'); if (d.open) d.close() });
      await p.evaluate(() => document.querySelector('#lib').close && 0);
    }
  }
  await p.evaluate(() => document.documentElement.removeAttribute('data-theme')); await p.setViewportSize({ width: 1440, height: 900 });

  ok('không có lỗi trang hay lỗi console', errs.length === 0, errs);
  console.log(fails ? `FAIL  (${total - fails}/${total})` : `ALL PASS  (${total}/${total})`);
  await b.close(); process.exit(fails ? 1 : 0);
})();
