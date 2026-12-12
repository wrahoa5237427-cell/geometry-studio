// #50 (2): nhập .ggb. Đọc tệp mẫu do gen/ggb_fixtures.py sinh (toạ độ trong tệp tính bằng công thức riêng), so với hình ứng dụng dựng lại:
// loại đối tượng, toạ độ, bán kính, số đo góc, kiểu dáng, tên, khung nhìn; một bước hoàn tác; tệp hỏng; không đụng vào hình cũ trước khi bấm nhập;
// phím tắt không lọt ra ngoài hộp thoại; hình nhập xong xuất được tkz-euclide biên dịch thật; giao diện hộp thoại.
const { chromium } = require('playwright');
const fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process');
const S = process.argv[2], DIST = S + '/build/geometry-studio-dist', FIX = S + '/gen/fix_ggb/';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const AUDIT_SRC = fs.readFileSync(__dirname + '/r6.js', 'utf8').match(/const AUDIT = (\(\) => \{[\s\S]*?\n\};)/)[1].replace(/;\s*$/, '');
const EXP = JSON.parse(fs.readFileSync(FIX + 'expected.json', 'utf8'));
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'gsggb-'));
const compile = (name, tex, eng = 'pdflatex') => {
  fs.writeFileSync(path.join(TMP, name + '.tex'), tex);
  const r = cp.spawnSync(eng, ['-interaction=nonstopmode', '-halt-on-error', name + '.tex'], { cwd: TMP, encoding: 'utf8', timeout: 280000 });
  const out = (r.stdout || '') + (r.stderr || '');
  return { rc: r.status, err: (out.match(/^!.*$/m) || [''])[0] };
};
const near = (a, b, t = 1e-6) => Array.isArray(a) && Array.isArray(b) && Math.hypot(a[0] - b[0], a[1] - b[1]) < t;
const D2 = 180 / Math.PI;
(async () => {
  const b = await chromium.launch();
  const errs = []; let fails = 0, total = 0;
  const ok = (name, cond, extra) => { total++; if (!cond) fails++; console.log((cond ? 'OK  ' : 'FAIL') + ' ' + name + (cond ? '' : ' ' + String(JSON.stringify(extra)).slice(0, 900))); };
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
  await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
  const p = await ctx.newPage();
  p.on('pageerror', e => errs.push('pageerror ' + e.message));
  p.on('console', m => { if (m.type() === 'error' && !/fonts\./.test(m.text())) errs.push('console ' + m.text()) });
  p.on('dialog', d => d.accept());
  const fresh = async () => {
    await p.goto('file://' + DIST + '/index.html'); await sleep(500);
    await p.evaluate(() => { try { localStorage.clear() } catch (e) {} });
    await p.goto('file://' + DIST + '/index.html'); await sleep(600);
  };
  // hình cũ gồm 2 điểm và 1 đoạn, để kiểm tra "thay hình" và hoàn tác
  const seed = () => p.evaluate(() => {
    objs.length = 0; nid = 1; msSet([]); tool = 'sel'; pend = [];
    const a = mk('P', [1, 1]), c = mk('P', [3, 1]); mk('Seg', [a.id, c.id]);
    recompute(); hist = [snap()]; hi = 0; refresh();
  });
  const figSig = () => p.evaluate(() => JSON.stringify([nid, objs.map(o => [o.id, o.n, o.t, o.a, o.s])]));
  const sig = () => p.evaluate(() => JSON.stringify([nid, hist.length, hi, G.axes, G.grid, objs.map(o => [o.id, o.n, o.t, o.a, o.s])]));
  const state = () => p.evaluate(() => { const d = document.querySelector('#ggb'), m = d.querySelector('#ggbmsg');
    return { open: d.open, msg: m.textContent, err: m.classList.contains('err'), apply: !d.querySelector('[data-act=apply]').disabled, res: d.querySelector('#ggbres').innerText } });
  const pick = async name => {
    await p.setInputFiles('#ggbfile', FIX + name);
    await p.waitForFunction(() => { const m = document.querySelector('#ggbmsg').textContent; return m && !/^Đang đọc/.test(m) }, null, { timeout: 30000 });
    return state();
  };
  const dump = () => p.evaluate(() => {
    const L = GSXchg.state().gg.labels, out = {};
    for (const [l, id] of Object.entries(L)) { const o = objs.find(x => x.id === id); out[l] = o ? { n: o.n, t: o.t, a: o.a, v: o.v ? JSON.parse(JSON.stringify(o.v)) : null, s: JSON.parse(JSON.stringify(o.s)) } : null }
    return out;
  });

  // ================= A. luồng chính với basic.ggb =================
  await fresh(); await seed();
  const sig0 = await sig(), fig0 = await figSig();
  await p.click('[data-x=ggb]'); await sleep(150);
  let st = await state();
  ok('nút nhập tệp GeoGebra mở hộp thoại; nút "Nhập vào hình" đang khoá; chưa có thông báo', st.open && !st.apply && st.msg === '', st);
  st = await pick('basic.ggb');
  ok('chọn basic.ggb: có thông báo đã đọc, nút "Nhập vào hình" mở khoá', !st.err && /^Đã đọc basic\.ggb/.test(st.msg) && st.apply, st);
  ok('tóm tắt: 46 đối tượng, 4 ẩn hoặc dựng thêm, bỏ qua 5, đổi dạng 3', /46 đối tượng.*4 đối tượng ẩn.*Bỏ qua 5 mục.*Đổi dạng 3 mục/s.test(st.res), st.res.slice(0, 200));
  ok('chọn tệp chưa đụng vào hình cũ (đối tượng, nid, lịch sử hoàn tác, trục, lưới)', (await sig()) === sig0, null);
  const rs = await p.evaluate(() => { const r = GSXchg.state().gg; return { total: r.total, skipped: r.skipped.map(x => x.label).sort(), conv: r.conv.map(x => x.label).sort(), warn: r.warn, axes: r.axes, grid: r.grid } });
  ok('bỏ qua đúng {d_1, loc1, q, s, text1}, đổi dạng đúng {N, W, e_1}, không cảnh báo vị trí', JSON.stringify(rs.skipped) === JSON.stringify(['d_1', 'loc1', 'q', 's', 'text1']) && JSON.stringify(rs.conv) === JSON.stringify(['N', 'W', 'e_1']) && rs.warn.length === 0, rs);
  ok('báo cáo có lý do bằng tiếng Việt cho từng mục (ClosestPoint, Locus, Distance, phụ thuộc “q”)', /ClosestPoint chưa hỗ trợ/.test(st.res) && /Locus chưa hỗ trợ/.test(st.res) && /Distance chưa hỗ trợ/.test(st.res) && /phụ thuộc “q”/.test(st.res), st.res);
  await p.click('#ggb [data-act=apply]'); await sleep(250);
  const ap = await p.evaluate(() => ({ open: document.querySelector('#ggb').open, n: objs.length, hl: hist.length, hi, toast: document.querySelector('#toast').textContent }));
  ok('bấm "Nhập vào hình": hộp thoại đóng, 46 đối tượng, đúng một bước mới trong lịch sử, có thông báo', !ap.open && ap.n === 46 && ap.hl === 2 && ap.hi === 1 && /Đã nhập 46 đối tượng từ GeoGebra, bỏ qua 5/.test(ap.toast), ap);
  await p.evaluate(() => document.activeElement && document.activeElement.blur());
  await p.keyboard.press('Control+z'); await sleep(150);
  const un = await p.evaluate(() => ({ hi, hl: hist.length }));
  ok('Ctrl+Z một lần trả lại đúng hình cũ (nid và từng đối tượng), con trỏ lịch sử về 0 và còn bước làm lại', (await figSig()) === fig0 && un.hi === 0 && un.hl === 2, [un, await figSig()]);
  await p.evaluate(() => undo(1)); await sleep(100);
  ok('làm lại (redo) dựng lại hình nhập', (await p.evaluate(() => objs.length)) === 46, null);

  const info = await dump();
  const KEYMAP = { M2: 'M_2', Cp: "C'", R2: 'R_2', T1: 'T_1', M3: 'M_3', M4: 'M_4', S1: 'S_1', O1: 'O_1', H2: 'H_2', G1: 'G_1', I1: 'I_1', Z1: 'Z_1', P1: 'P_1', P2: 'P_2', M5: 'M_5', H1: 'H_1' };
  const badPts = Object.entries(EXP.points).filter(([k, v]) => { const o = info[KEYMAP[k] || k]; return !(o && o.t !== undefined && near(o.v, v)) }).map(([k, v]) => [k, (info[KEYMAP[k] || k] || {}).v, v]);
  ok(Object.keys(EXP.points).length + ' toạ độ điểm khớp công thức riêng của tệp mẫu (sai số 1e-6), kể cả giao điểm đảo thứ tự và đối xứng, quay, vị tự, tâm tam giác', badPts.length === 0, badPts);
  const TYPES = { A: 'P', B: 'P', C: 'P', f: 'Seg', t1: 'Poly', D: 'Mid', b: 'Seg', M_2: 'Mid', i: 'PBis', j: 'Perp', k: 'Par', c_1: 'Circ', c_2: 'CircR', c_3: 'Circ3', E: 'Inter', F: 'Inter', G: 'Inter', H: 'Inter', H_1: 'Inter', l: 'ABis', K: 'Inter', alpha: 'Ang', beta: 'Ang', gamma: 'Ang', "C'": 'Rot', R_2: 'Rot', u: 'Vec', T_1: 'Tr', M_3: 'RefL', M_4: 'RefP', S_1: 'Dil', O_1: 'Cir', H_2: 'Orth', G_1: 'Cen', I_1: 'Inc', Z_1: 'Ctr', P_1: 'On', P_2: 'On', c_4: 'CircR', N: 'P', M_5: 'Mid', W: 'P', e_1: 'Line', s_1: 'Semi' };
  const badT = Object.entries(TYPES).filter(([l, t]) => !(info[l] && info[l].t === t)).map(([l, t]) => [l, t, info[l] && info[l].t]);
  ok(Object.keys(TYPES).length + ' đối tượng dựng lại đúng loại của ứng dụng (lệnh dựng thật, không phải điểm cố định)', badT.length === 0, badT);
  ok('cạnh đa giác không dùng đến thì không dựng; cạnh b được dùng nên dựng và ẩn', !('a' in info) && !('c' in info) && info.b && info.b.s.sh === 0, Object.keys(info));
  ok('bán kính các đường tròn khớp (c_1, c_2, c_3, c_4 lấy từ thanh trượt s=1.5)', Object.entries(EXP.radius).every(([l, r]) => info[l] && info[l].v && Math.abs(info[l].v.r - r) < 1e-6), EXP.radius);
  const an = l => info[l].v.th * D2;
  ok('số đo góc 45°, 45°, 63.4349° và kiểu đo: alpha ngược chiều kim đồng hồ, beta ≤ 180°, gamma ngược chiều', Math.abs(an('alpha') - 45) < 1e-6 && Math.abs(an('beta') - 45) < 1e-6 && Math.abs(an('gamma') - EXP.angles.gamma) < 1e-6 && info.alpha.s.am === 'ccw' && info.beta.s.am === 'int' && info.gamma.s.am === 'ccw', { a: an('alpha'), b: an('beta'), g: an('gamma'), am: [info.alpha.s.am, info.beta.s.am, info.gamma.s.am] });
  ok('góc quay 60° viết bằng độ và bằng radian (1.0471975511965976) cùng cho 60 chứ không phải 59.99999999999999', info["C'"].a[2] === 60 && info.R_2.a[2] === 60, [info["C'"].a, info.R_2.a]);
  ok('điểm trên đoạn P_1 giữ tham số 0.3 (toạ độ 1.2), điểm trên đường tròn P_2 giữ góc 100°', Math.abs(info.P_1.a[1] - 0.3) < 1e-9 && Math.abs(info.P_2.a[1] * D2 - 100) < 1e-9, [info.P_1.a, info.P_2.a]);
  // kiểu dáng
  ok('B: màu #ff0000, nhãn "Bê" (chú thích), cỡ chấm đổi; A: không chép màu hay cỡ mặc định', info.B.s.c === '#ff0000' && info.B.s.lt === 'Bê' && info.B.s.sz > 3.8 && info.A.s.c === undefined && info.A.s.sz === undefined && info.A.s.lt === undefined, [info.A.s, info.B.s]);
  ok('nét: j đỏ #cc0000 dày 2.52, c_2 dày 2.88 và nét đứt, i nét đứt; đường thường không chép độ dày mặc định', info.j.s.c === '#cc0000' && info.j.s.w === 2.52 && info.c_2.s.w === 2.88 && info.c_2.s.d === 1 && info.i.s.d === 1 && info.f.s.w === undefined, [info.j.s, info.c_2.s, info.i.s, info.f.s]);
  ok('tô màu: t1 độ đậm 0.25 (màu mặc định của GeoGebra không chép), c_1 xanh #0000ff tô 0.1', info.t1.s.fo === 0.25 && info.t1.s.c === undefined && info.c_1.s.c === '#0000ff' && info.c_1.s.fo === 0.1, [info.t1.s, info.c_1.s]);
  ok('ẩn hiện: k và b ẩn; nhãn A hiện, C ẩn; P_1 màu cam #ff8000', info.k.s.sh === 0 && info.b.s.sh === 0 && info.A.s.ls === 1 && info.C.s.ls === 0 && info.P_1.s.c === '#ff8000' && info.A.s.sh !== 0, [info.k.s, info.A.s, info.C.s]);
  // tên
  const names = await p.evaluate(() => objs.map(o => o.n));
  ok('tên đối tượng: không trùng, đều hợp lệ (chữ rồi chữ-số)', new Set(names).size === names.length && names.every(n => /^[A-Za-z][A-Za-z0-9]*$/.test(n)), names.filter((n, i) => names.indexOf(n) !== i || !/^[A-Za-z][A-Za-z0-9]*$/.test(n)));
  ok('nhãn tệp giữ nguyên (A, B, C, D, E, F, G, H, K, f, t1); chỉ số bỏ gạch: M_2→M2, c_1→c1, H_1→H1; dấu phẩy trên C\'→C1', ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'K', 'f', 't1'].every(l => info[l].n === l) && info.M_2.n === 'M2' && info.c_1.n === 'c1' && info.H_1.n === 'H1' && info["C'"].n === 'C1', Object.fromEntries(Object.entries(info).map(([l, o]) => [l, o.n])));
  // khung nhìn, trục, lưới
  const vw = await p.evaluate(() => { const r = cv.getBoundingClientRect(), V = G.view; const q = objs.filter(o => isP(o) && o.s.sh !== 0 && o.v).map(o => [V.ox + o.v[0] * V.s, V.oy - o.v[1] * V.s]);
    return { w: r.width, h: r.height, s: V.s, n: q.length, m: Math.min(...q.map(t => Math.min(t[0], r.width - t[0], t[1], r.height - t[1]))), axes: G.axes, grid: G.grid } });
  ok('khung nhìn tự vừa hình: mọi điểm đang hiện nằm trong khung, cách mép ≥ 8px, tỉ lệ hợp lý', vw.n >= 20 && vw.m >= 8 && vw.s > 5 && vw.s < 600, vw);
  ok('trục bật, lưới tắt theo tệp (axes=true, grid=false)', vw.axes === 1 && vw.grid === 0, vw);
  // tích hợp: xuất tkz-euclide và TikZ của hình vừa nhập
  const tk = await p.evaluate(() => { const B = objs.find(o => o.n === 'B'), lt = B.s.lt; delete B.s.lt; const t = GSXchg.tkzExport(); B.s.lt = lt; return { full: t.full, code: t.code, fullX: GSXchg.tkzExport({ engine: 'xelatex' }).full } });
  const cr = compile('imp', tk.full);
  ok('xuất tkz-euclide hình vừa nhập (bỏ nhãn có dấu vì máy thử không có T5): biên dịch được bằng pdfLaTeX thật', cr.rc === 0 && /\\begin\{tikzpicture\}/.test(tk.code), cr);
  const crx = compile('impx', tk.fullX, 'xelatex');
  ok('cùng hình, giữ nhãn "Bê", biên dịch được bằng xelatex', crx.rc === 0 && /Bê/.test(tk.fullX), crx);
  const tz = await p.evaluate(() => { try { const t = tzGenerate(TZ); return { ok: /\\begin\{tikzpicture\}/.test(t), len: t.length } } catch (e) { return { err: String(e) } } });
  ok('xuất TikZ thường hình vừa nhập không lỗi', tz.ok && tz.len > 500, tz);

  // ================= B. phím tắt không lọt ra ngoài hộp thoại =================
  await p.evaluate(() => { msSet([objs[0].id]); sel = objs[0].id });
  const k0 = await p.evaluate(() => JSON.stringify([objs.length, hi, hist.length, tool]));
  await p.click('[data-x=ggb]'); await sleep(150);
  for (const k of ['Delete', 'Backspace', 'Control+z', 'p', 's', 'Control+a']) { await p.keyboard.press(k); await sleep(30) }
  const k1 = await p.evaluate(() => JSON.stringify([objs.length, hi, hist.length, tool]));
  ok('khi hộp thoại mở: Delete, Backspace, Ctrl+Z, phím chọn công cụ, Ctrl+A không tác động hình bên dưới', k0 === k1, [k0, k1]);
  await p.keyboard.press('Escape'); await sleep(100);
  ok('Esc đóng hộp thoại và hình vẫn nguyên', !(await state()).open && (await p.evaluate(() => objs.length)) === 46, null);
  // mở lại: kết quả cũ không còn, nút nhập khoá
  await p.click('[data-x=ggb]'); await sleep(100); st = await state();
  ok('mở lại hộp thoại: danh sách cũ xoá, nút nhập khoá lại, không còn thông báo', !st.apply && st.msg === '' && st.res.trim() === '', st);
  await p.keyboard.press('Escape');

  // ================= C. định dạng tệp: zip không nén, XML trần, trục tắt lưới bật =================
  const keyOf = () => p.evaluate(() => JSON.stringify(objs.map(o => [o.n, o.t, o.a, o.s])));
  const sigs = {};
  for (const f of ['basic.ggb', 'basic_stored.ggb', 'basic.xml']) {
    await fresh(); await p.click('[data-x=ggb]'); await sleep(100);
    const r = await pick(f); await p.click('#ggb [data-act=apply]'); await sleep(200);
    sigs[f] = { k: await keyOf(), n: await p.evaluate(() => objs.length), msg: r.msg };
  }
  ok('zip có "data descriptor" (kiểu Java), zip không nén, XML trần cho cùng một hình', sigs['basic.ggb'].n === 46 && sigs['basic.ggb'].k === sigs['basic_stored.ggb'].k && sigs['basic.ggb'].k === sigs['basic.xml'].k, Object.fromEntries(Object.entries(sigs).map(([k, v]) => [k, v.n + ' ' + v.k.length])));
  await fresh(); await p.click('[data-x=ggb]'); await sleep(100);
  await pick('axes_off.ggb'); await p.click('#ggb [data-act=apply]'); await sleep(200);
  const ax = await p.evaluate(() => ({ axes: G.axes, grid: G.grid, n: objs.length }));
  ok('axes_off.ggb: trục tắt, lưới bật theo tệp', ax.axes === 0 && ax.grid === 1 && ax.n === 46, ax);

  // ================= D. tệp hỏng: báo lỗi tiếng Việt, không đụng vào hình =================
  await fresh(); await seed();
  const sigBad = await sig();
  await p.click('[data-x=ggb]'); await sleep(100);
  const BAD = [['bad_random.ggb', /Không nhập được/], ['bad_noxml.ggb', /Không nhập được.*geogebra\.xml/s], ['bad_xml.ggb', /Không nhập được/], ['bad_notgg.ggb', /Không nhập được/], ['bad_noconstruction.ggb', /Không nhập được/], ['bomb.ggb', /Không nhập được/], ['trunc.ggb', /Không nhập được/], ['empty.ggb', /Tệp không có đối tượng nào dựng lại được/]];
  for (const [f, re] of BAD) {
    const t0 = Date.now(); const r = await pick(f); const ms = Date.now() - t0;
    ok('tệp hỏng ' + f + ': báo lỗi tiếng Việt (“' + r.msg.slice(0, 70) + '”), nút nhập khoá, hình không đổi' + (f === 'bomb.ggb' ? ', trả lời trong ' + ms + 'ms' : ''),
      r.err && re.test(r.msg) && !r.apply && /[ăâêôơưđ]/i.test(r.msg) && (await sig()) === sigBad && (f !== 'bomb.ggb' || ms < 15000), { r, ms });
  }
  // sau khi gặp tệp hỏng vẫn đọc tiếp được tệp tốt
  st = await pick('basic.ggb');
  ok('sau tệp hỏng, chọn tệp tốt vẫn đọc được và thông báo lỗi đã xoá', st.apply && !st.err && /^Đã đọc/.test(st.msg), st);
  await p.keyboard.press('Escape');

  // ================= E. shapes.ggb: đa giác đều, điểm viết thẳng, tia, conic, cung, quạt =================
  await fresh(); await p.click('[data-x=ggb]'); await sleep(100);
  st = await pick('shapes.ggb');
  ok('shapes.ggb: đọc 32 đối tượng, không bỏ qua, không đổi dạng, không cảnh báo', /32 đối tượng/.test(st.res) && /Không bỏ qua mục nào/.test(st.res) && !/Giữ nhưng đổi dạng|Cần kiểm tra/.test(st.res), st.res.slice(0, 300));
  await p.click('#ggb [data-act=apply]'); await sleep(200);
  const sh = await dump();
  const shT = { sg: 'Seg', ry: 'Ray', poly1: 'Poly', C_1: 'RV', D_1: 'RV', E_1: 'RV', el: 'Ell', hy: 'Hyp', dd: 'Line', pa: 'Parab', arc1: 'ArcC', arc2: 'Arc3', sec1: 'SectC', sec2: 'Sect3' };
  const badS = Object.entries(shT).filter(([l, t]) => !(sh[l] && sh[l].t === t)).map(([l, t]) => [l, t, sh[l] && sh[l].t]);
  ok('shapes: đoạn viết thẳng toạ độ, tia, đa giác đều, elip, hypebol, parabol, cung, quạt dựng đúng loại', badS.length === 0, badS);
  ok('đa giác đều Polygon(A,B,5): 5 đỉnh, 3 đỉnh mới khớp công thức riêng (sai số 1e-6)', sh.poly1.a.length === 5 && ['C_1', 'D_1', 'E_1'].every(l => near(sh[l].v, EXP.shapes.pent[l.replace('_', '')])), [sh.C_1.v, sh.D_1.v, sh.E_1.v, EXP.shapes.pent]);
  const conicOk = await p.evaluate(() => {
    const L = GSXchg.state().gg.labels, get = l => objs.find(o => o.id === L[l]), P = l => get(l).v, pts = l => get(l).v.pts.flat(), d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    const F1 = P('F_1'), F2 = P('F_2'), el = pts('el'), hy = pts('hy'), pa = pts('pa');
    const e = Math.max(...el.map(q => Math.abs(d(q, F1) + d(q, F2) - 2 * Math.sqrt(8)))), h = Math.max(...hy.map(q => Math.abs(Math.abs(d(q, F1) - d(q, F2)) - (Math.sqrt(29) - Math.sqrt(5))))), pr = Math.max(...pa.map(q => Math.abs(q[1] - q[0] * q[0] / 4)));
    return { ne: el.length, nh: hy.length, np: pa.length, e, h, pr };
  });
  ok('elip qua Q có tổng khoảng cách tới hai tiêu điểm = 2√8, hypebol qua R có hiệu = √29−√5, parabol y = x²/4 (sai số 1e-6)', conicOk.ne > 50 && conicOk.nh > 50 && conicOk.np > 50 && conicOk.e < 1e-6 && conicOk.h < 1e-6 && conicOk.pr < 1e-6, conicOk);
  ok('cung/quạt: tâm (7,0) bán kính 2 quét 90°; ba điểm (10,0),(12,2),(14,0) cho tâm (12,0) bán kính 2, cung đi từ A qua B tới C (theo kim đồng hồ) rộng 180°', near(sh.arc1.v.c, [7, 0]) && Math.abs(sh.arc1.v.r - 2) < 1e-9 && Math.abs(sh.arc1.v.sw * D2 - 90) < 1e-6 && near(sh.arc2.v.c, [12, 0]) && Math.abs(Math.abs(sh.arc2.v.sw) * D2 - 180) < 1e-6 && Math.abs(sh.sec1.v.sw * D2 - 90) < 1e-6 && Math.abs(Math.abs(sh.sec2.v.sw) * D2 - 180) < 1e-6 && sh.arc2.v.sw < 0, [sh.arc1.v, sh.arc2.v, sh.sec1.v.sw, sh.sec2.v.sw]);
  ok('tia ry đi từ A qua C (vô hạn một phía), đoạn sg nối hai điểm ẩn (0,0)–(2,2)', sh.ry.v.hi === null && near(sh.sg.v.p, [0, 0]) && near([sh.sg.v.p[0] + sh.sg.v.d[0], sh.sg.v.p[1] + sh.sg.v.d[1]], [2, 2]) && sh.sg.v.lo === 0 && sh.sg.v.hi === 1, [sh.ry.v, sh.sg.v]);
  const shn = await p.evaluate(() => objs.filter(o => o.s.sh === 0).map(o => o.n));
  ok('điểm phụ ẩn đặt tên Q1, Q2 (không chiếm nhãn của tệp)', JSON.stringify(shn) === JSON.stringify(['Q1', 'Q2']), shn);
  const tk2 = await p.evaluate(() => { const t = GSXchg.tkzExport(); return { full: t.full } });
  ok('xuất tkz-euclide hình shapes biên dịch được', compile('shp', tk2.full).rc === 0, compile('shp', tk2.full));

  // ================= F. names.ggb: nhãn kiểu GeoGebra =================
  await fresh(); await p.click('[data-x=ggb]'); await sleep(100);
  st = await pick('names.ggb'); await p.click('#ggb [data-act=apply]'); await sleep(200);
  const nm = await dump();
  const nmAll = await p.evaluate(() => objs.map(o => o.n));
  ok('nhãn D, E đứng sau điểm viết thẳng trong lệnh vẫn giữ tên D, E (điểm phụ lấy Q2, Q3 vì Q1 là nhãn của tệp)', nm.D.n === 'D' && nm.E.n === 'E' && nm.Q_1.n === 'Q1' && nmAll.includes('Q2') && nmAll.includes('Q3'), nmAll);
  ok('nhãn có chỉ số/phẩy/Hy Lạp: A_1→A1, A_{12}→A12, B\'→B1, B\'\'→B2, α→alpha, β_1→beta1', nm.A_1.n === 'A1' && nm['A_{12}'].n === 'A12' && nm["B'"].n === 'B1' && nm["B''"].n === 'B2' && nm['α'].n === 'alpha' && nm['β_1'].n === 'beta1', Object.fromEntries(Object.entries(nm).map(([l, o]) => [l, o.n])));
  ok('nhãn trùng sau chuẩn hoá (P_1 và P\') vẫn cho hai tên khác nhau, hợp lệ', nm.P_1.n === 'P1' && nm["P'"].n !== 'P1' && /^[A-Za-z][A-Za-z0-9]*$/.test(nm["P'"].n) && new Set(nmAll).size === nmAll.length, [nm.P_1.n, nm["P'"].n]);
  ok('toạ độ names.ggb khớp: B\'(-4,0), B\'\'(6,6), P\'(4,0.5)', near(nm["B'"].v, [-4, 0]) && near(nm["B''"].v, [6, 6]) && near(nm["P'"].v, [4, 0.5]), [nm["B'"].v, nm["B''"].v, nm["P'"].v]);
  ok('góc β_1 ngược chiều kim đồng hồ (angleStyle 0) cho 296.565°', Math.abs(nm['β_1'].v.th * D2 - 296.565051177078) < 1e-6 && nm['β_1'].s.am === 'ccw', nm['β_1'].v);

  // ================= G. ngoài hình phẳng thì từ chối =================
  const guard = await p.evaluate(() => { const keep = GS_CUR; GS_CUR = 'space'; const r = GSXchg.openGgb(); const open = document.querySelector('#ggb') ? document.querySelector('#ggb').open : false; GS_CUR = keep; return { r, open } });
  ok('không phải hình phẳng thì không mở hộp nhập', guard.r === null && !guard.open, guard);

  // ================= H. giao diện hộp thoại (có danh sách kết quả) =================
  await fresh();
  for (const [theme, w] of [['light', 1440], ['dark', 1440], ['dark', 390]]) {
    await p.setViewportSize({ width: w, height: w > 600 ? 900 : 844 });
    await p.evaluate(t => document.documentElement.setAttribute('data-theme', t), theme);
    await p.evaluate(() => GSXchg.openGgb()); await sleep(100);
    await pick('basic.ggb'); await sleep(100);
    const rep = await p.evaluate(() => {
      const small = [], d = document.querySelector('#ggb');
      for (const el of d.querySelectorAll('*')) { const own = [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()); if (own && parseFloat(getComputedStyle(el).fontSize) < 14) small.push(el.tagName + '.' + el.className + ':' + getComputedStyle(el).fontSize) }
      const r = d.getBoundingClientRect(), bd = d.querySelector('.macb');
      return { small, emo: /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(d.innerText), fit: r.left >= 0 && r.right <= innerWidth + .5 && r.height <= innerHeight, over: bd.scrollWidth > bd.clientWidth + 1, prim: d.querySelectorAll('button.primary').length, pill: [...d.querySelectorAll('button')].some(x => parseFloat(getComputedStyle(x).borderTopLeftRadius) > 12), foot: (() => { const f = d.querySelector('.macf').getBoundingClientRect(); return f.bottom <= innerHeight + .5 && f.left >= 0 && f.right <= innerWidth + .5 })() };
    });
    const bar = await p.evaluate('(' + AUDIT_SRC + ')()');
    ok('hộp nhập .ggb (' + theme + ', ' + w + 'px): chữ ≥14px, không emoji, nằm gọn, thanh nút cuối thấy được, một nút chính, không nút viên thuốc, không vạch màu một cạnh', !rep.small.length && !rep.emo && rep.fit && !rep.over && rep.foot && rep.prim === 1 && !rep.pill && bar.length === 0, { rep, bar });
    await p.evaluate(() => { const d = document.querySelector('#ggb'); if (d.open) d.close() });
  }
  await p.evaluate(() => document.documentElement.removeAttribute('data-theme')); await p.setViewportSize({ width: 1440, height: 900 });
  ok('không có lỗi trang hay lỗi console', errs.length === 0, errs);
  console.log(fails ? `FAIL  (${total - fails}/${total})` : `ALL PASS  (${total}/${total})`);
  await b.close(); process.exit(fails ? 1 : 0);
})();
