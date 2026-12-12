// #47: họ đường (Fam), đường bao (Env), vết lưu được, xuất TikZ (\foreach), nhiều khung hình, sửa công cụ "Quỹ tích"
const { chromium } = require('playwright');
const S = process.argv[2], DIST = S + '/build/geometry-studio-dist';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const len = a => Math.hypot(a[0], a[1]), sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
(async () => {
  const b = await chromium.launch();
  const errs = []; let fails = 0, total = 0;
  const ok = (name, cond, extra) => { total++; if (!cond) fails++; console.log((cond ? 'OK  ' : 'FAIL') + ' ' + name + (cond ? '' : ' ' + JSON.stringify(extra).slice(0, 400))); };
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
  await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
  const p = await ctx.newPage();
  p.on('pageerror', e => errs.push('pageerror ' + e.message));
  p.on('console', m => { if (m.type() === 'error' && !/fonts\./.test(m.text())) errs.push('console ' + m.text()) });
  await p.goto('file://' + DIST + '/index.html'); await sleep(800);
  const pos = (wx, wy) => p.evaluate(([wx, wy]) => { const r = cv.getBoundingClientRect(); return [r.left + G.view.ox + wx * G.view.s, r.top + G.view.oy - wy * G.view.s] }, [wx, wy]);
  const rclickW = async (wx, wy) => { await p.evaluate(() => { document.querySelector('#cm').style.display = 'none' }); const [x, y] = await pos(wx, wy); await p.mouse.click(x, y, { button: 'right' }); await sleep(150) };

  // ---------------- dựng cảnh ----------------
  const scene = kind => p.evaluate(kind => {
    objs.length = 0; nid = 1; G.grid = 0; G.axes = 0; G.view = { ox: cv.getBoundingClientRect().width / 2, oy: cv.getBoundingClientRect().height / 2, s: 40 };
    const P_ = (x, y) => mk('P', [x, y]), r = {};
    if (kind === 'parab') {            // đường bao các trung trực của FP, P chạy trên đường thẳng: parabol tiêu điểm F, đường chuẩn là đường thẳng
      const A = P_(-5, 0), B = P_(5, 0), l = mk('Line', [A.id, B.id]), F = P_(0, 2), P = mk('On', [l.id, 0.5]), X = mk('PBis', [F.id, P.id]);
      Object.assign(r, { P: P.id, X: X.id, F: F.id });
    } else if (kind === 'ellipse') {   // P chạy trên đường tròn, trung trực của AP: elip tiêu điểm O và A
      const O = P_(0, 0), B = P_(4, 0), g = mk('Circ', [O.id, B.id]), A = P_(1.5, 0), P = mk('On', [g.id, 0.7]), X = mk('PBis', [A.id, P.id]);
      Object.assign(r, { P: P.id, X: X.id, O: O.id, A: A.id });
    } else if (kind === 'circles') {   // đường tròn tâm P (P trên đường tròn tâm O, bán kính 3) đi qua A: bao là limaçon
      const O = P_(0, 0), B = P_(3, 0), g = mk('Circ', [O.id, B.id]), A = P_(1, 0), P = mk('On', [g.id, 0.4]), X = mk('Circ', [P.id, A.id]);
      Object.assign(r, { P: P.id, X: X.id, A: A.id });
    } else if (kind === 'ladder') {    // thang trượt: đoạn dài 4 có hai đầu trên hai trục, bao là astroid
      const O = P_(0, 0), E1 = P_(1, 0), E2 = P_(0, 1), lx = mk('Line', [O.id, E1.id]), ly = mk('Line', [O.id, E2.id]), P = mk('On', [lx.id, 3]), c = mk('CircR', [P.id, 4]), Q = mk('Inter', [c.id, ly.id, 1]), X = mk('Seg', [P.id, Q.id]);
      Object.assign(r, { P: P.id, X: X.id, Q: Q.id, qv: Q.v });
    } else if (kind === 'poly') {      // họ tam giác ABP, P chạy trên đường tròn
      const O = P_(0, 0), B = P_(2, 0), g = mk('Circ', [O.id, B.id]), A = P_(-3, -2), C = P_(3, -2), P = mk('On', [g.id, 1.2]), X = mk('Poly', [A.id, C.id, P.id]);
      Object.assign(r, { P: P.id, X: X.id });
    } else if (kind === 'trace') {
      const O = P_(0, 0), B = P_(3, 0), g = mk('Circ', [O.id, B.id]), A = P_(-2, 0), P = mk('On', [g.id, 0.3]), M = mk('Mid', [A.id, P.id]);
      Object.assign(r, { P: P.id, M: M.id });
    }
    recompute(); refresh(); return r;
  }, kind);
  const mkFam = (x, pp, s) => p.evaluate(([x, pp, s]) => { const o = famMake(x, pp); Object.assign(o.s, s || {}); recompute(); return { id: o.id, n: o.v.fam.length, kind: o.v.kind } }, [x, pp, s]);
  const mkEnv = fid => p.evaluate(fid => { const o = envMake(fid); return { id: o.id, runs: o.v.pts.length, pts: o.v.pts } }, fid);

  // ---------------- 0. công cụ "Quỹ tích" trên thanh công cụ ----------------
  let sc = await scene('ellipse');
  const loc = await p.evaluate(sc => {
    const M = mk('Mid', [sc.A, sc.P]); recompute(); tool = 'Loc'; pend = [M.id, sc.P]; fin();
    const L = objs.find(o => o.t === 'Locus'), bad = objs.find(o => o.t === 'Loc');
    return { has: !!L, bad: !!bad, n: L && L.v && L.v.pts.reduce((s, r) => s + r.length, 0), mid: M.id };
  }, sc);
  ok('công cụ Quỹ tích (Loc) tạo đối tượng Locus có nét vẽ', loc.has && !loc.bad && loc.n > 200, loc);
  const loc2 = await p.evaluate(sc => { const n0 = objs.length; tool = 'Loc'; pend = [sc.A, sc.P]; fin(); return { grew: objs.length > n0, locus: objs.filter(o => o.t === 'Locus').length } }, sc);
  ok('điểm thứ nhất không phụ thuộc điểm chạy: không tạo quỹ tích rác', !loc2.grew && loc2.locus === 1, loc2);

  // ---------------- 1. parabol: họ trung trực + đường bao ----------------
  sc = await scene('parab');
  const f1 = await mkFam(sc.X, sc.P);
  ok('họ đường thẳng: 20 vị trí, loại L', f1.n === 20 && f1.kind === 'L', f1);
  const pAfter = await p.evaluate(sc => objs.find(o => o.id === sc.P).a[1], sc);
  ok('điểm chạy được trả về giá trị cũ sau khi quét', pAfter === 0.5, pAfter);
  const mids = await p.evaluate(sc => { const f = objs.find(o => o.t === 'Fam'); return f.v.fam.map(m => ({ p: m.p, d: m.d })) }, sc);
  // mỗi vị trí là trung trực của F(0,2) và một điểm (x,0): đi qua trung điểm, vuông góc với FP
  let worst = 0; for (const m of mids) { const x = 2 * m.p[0], P = [x, 0], F = [0, 2], mid = [(x) / 2, 1]; worst = Math.max(worst, len(sub(m.p, mid)), Math.abs(m.d[0] * (P[0] - F[0]) + m.d[1] * (P[1] - F[1])) / (len(m.d) * len(sub(P, F)))) }
  ok('mỗi vị trí đúng là trung trực của F và điểm chạy', worst < 1e-9, worst);
  const e1 = await mkEnv(f1.id);
  let bad1 = 0, cnt1 = 0; for (const r of e1.pts) for (const q of r) { cnt1++; if (Math.abs(q[1] - (q[0] * q[0] / 4 + 1)) > 0.02) bad1++ }
  ok('đường bao của họ trung trực nằm trên parabol y = x²/4 + 1 (sai số < 0,02)', cnt1 > 100 && bad1 === 0, { cnt1, bad1 });
  ok('đường bao là một nét liền', e1.runs === 1, e1.runs);
  const idx = await p.evaluate(sc => { const f = objs.find(o => o.t === 'Fam'), e = objs.find(o => o.t === 'Env'); return { fi: objs.indexOf(f), ei: objs.indexOf(e), name: [f.n, e.n], cat: [catOf(f), catOf(e)], def: [defn(f), defn(e)] } }, sc);
  ok('tên, nhóm và định nghĩa hiển thị trong danh sách', idx.ei > idx.fi && idx.cat[0] === 'locus' && idx.cat[1] === 'locus' && /Family/.test(idx.def[0]) && /Envelope/.test(idx.def[1]), idx);

  // đổi số vị trí và khoảng chạy qua bảng thuộc tính
  await p.evaluate(id => { sel = id; msSet([id]); refresh() }, f1.id);
  const panel = await p.evaluate(() => ({ n: !!document.querySelector('#props [data-k=n]'), t0: !!document.querySelector('#props [data-k=t0]'), t1: !!document.querySelector('#props [data-k=t1]') }));
  ok('bảng thuộc tính có Số vị trí và Khoảng chạy cho họ đường', panel.n && panel.t0 && panel.t1, panel);
  await p.fill('#props [data-k=n]', '8'); await sleep(80);
  const n8 = await p.evaluate(() => objs.find(o => o.t === 'Fam').v.fam.length);
  ok('đổi số vị trí trong bảng thuộc tính tính lại ngay (8)', n8 === 8, n8);
  await p.evaluate(id => { objs.find(o => o.t === 'Fam').s.n = 20; recompute() }, f1.id);

  // vẽ SVG: một path cho cả họ, đường bao là nét riêng
  const svg = await p.evaluate(() => { render(); const s = document.querySelector('#cv').outerHTML; return { fam: (s.match(/<path d="(M[^"]*L[^"]*){15,}"/g) || []).length, len: s.length } });
  ok('SVG vẽ họ đường (path nhiều đoạn)', svg.fam >= 1, svg);

  // bấm chọn: nét của họ chọn được, nhưng không chiếm chỗ các nét khác
  const hits = await p.evaluate(() => {
    const f = objs.find(o => o.t === 'Fam'), e = objs.find(o => o.t === 'Env'), r = cv.getBoundingClientRect();
    const at = (wx, wy) => { const h = hit({ clientX: r.left + G.view.ox + wx * 40, clientY: r.top + G.view.oy - wy * 40 }); return h ? h.t : null };
    // điểm cách các nét khác: lấy một điểm trên một vị trí của họ, xa parabol
    const q = f.v.fam[2], c = clip(q.p, q.d, q.lo, q.hi, box()); const t = c[0] + (c[1] - c[0]) * .12, pt = [q.p[0] + q.d[0] * t, q.p[1] + q.d[1] * t];
    return { onFam: at(pt[0], pt[1]), onLine: at(2.5, 0), onPoint: at(0, 2), far: at(7, 6) };
  });
  ok('bấm vào nét của họ chọn Fam (hoặc đường bao)', hits.onFam === 'Fam' || hits.onFam === 'Env', hits);
  ok('đường thẳng gốc và điểm vẫn được chọn trước họ đường', hits.onLine === 'Line' && hits.onPoint === 'P', hits);

  // khung chứa hình (cbox) không bị đường bao kéo ra xa
  const cb = await p.evaluate(() => { const c = cboxObjs(); return [c.x0, c.x1, c.y0, c.y1].map(x => +x.toFixed(2)) });
  ok('khung hình không bị đường bao vô hạn kéo giãn', cb[1] - cb[0] < 30 && cb[3] - cb[2] < 30, cb);

  // ---------------- 2. TikZ ----------------
  const tk = await p.evaluate(() => { TZ.win = 'auto'; const t = tikz2({}); return t });
  ok('TikZ: họ đường gói trong một \\foreach', /\\foreach \\fa\/\\fb\/\\fc\/\\fd in \{/.test(tk) && /\\draw\[gs-them[^\]]*\] \(\\fa,\\fb\) -- \(\\fc,\\fd\);/.test(tk), tk.split('\n').filter(l => /foreach|\\fa/.test(l)).slice(0, 3));
  ok('TikZ: đường bao là plot[smooth] coordinates', /plot\[smooth\] coordinates \{\(/.test(tk), tk.slice(-400));
  ok('TikZ: họ đường nằm trong phạm vi cửa sổ (scope clip)', tk.indexOf('\\foreach') > tk.indexOf('\\clip'), tk.indexOf('\\foreach'));
  const r1 = await p.evaluate(src => { try { const r = TZX.render(src, {}); return { ok: !!r && !!r.svg, warns: (r.warnings || []).map(w => w.msg || w), paths: (r.svg.match(/<path/g) || []).length } } catch (e) { return { err: String(e) } } }, tk);
  ok('bộ dựng TZX đọc được \\foreach nhiều biến, không cảnh báo', r1.ok && !r1.warns.length && r1.paths >= 21, r1);
  // đối chiếu: số nét dựng lại từ TikZ bằng số vị trí
  const parity = await p.evaluate(tk => { const r = TZX.render(tk, {}); const n = (r.svg.match(/<path[^>]*stroke-dasharray/g) || []).length; return { solid: (r.svg.match(/<path/g) || []).length, n } }, tk);

  // ---------------- 3. elip: họ đóng kín, đường bao khép kín ----------------
  sc = await scene('ellipse');
  const f2 = await mkFam(sc.X, sc.P, { n: 24 });
  const e2 = await mkEnv(f2.id);
  let bad2 = 0, cnt2 = 0; for (const r of e2.pts) for (const q of r) { cnt2++; if (Math.abs(len(q) + len(sub(q, [1.5, 0])) - 4) > 0.02) bad2++ }
  ok('họ đường tròn vòng trọn: 24 vị trí không lặp vị trí đầu', f2.n === 24, f2);
  ok('đường bao là elip |XO| + |XA| = 4 (sai số < 0,02)', cnt2 > 150 && bad2 === 0, { cnt2, bad2 });
  ok('đường bao elip khép kín (điểm đầu trùng điểm cuối)', e2.runs === 1 && len(sub(e2.pts[0][0], e2.pts[0][e2.pts[0].length - 1])) < 1e-9, e2.pts[0].length);
  const mem2 = await p.evaluate(() => objs.find(o => o.t === 'Fam').v.fam.map(m => m.p));
  ok('các vị trí chia đều quanh vòng tròn (khác nhau từng đôi)', new Set(mem2.map(q => q.map(x => x.toFixed(6)).join())).size === 24, mem2.length);

  // ---------------- 4. họ đường tròn, bao hai nhánh/limaçon ----------------
  sc = await scene('circles');
  const f3 = await mkFam(sc.X, sc.P);
  ok('họ đường tròn: loại C, 20 vị trí', f3.kind === 'C' && f3.n === 20, f3);
  const e3 = await mkEnv(f3.id);
  let bad3 = 0, cnt3 = 0; for (const r of e3.pts) for (const q of r) { cnt3++; const d = sub(q, [1, 0]), l = len(d), u = [d[0] / l, d[1] / l]; if (Math.abs(l - (6 - 2 * u[0])) > 0.02) bad3++ }
  ok('đường bao họ đường tròn khớp limaçon X = A + (6 − 2A·u)u (sai số < 0,02)', cnt3 > 100 && bad3 === 0, { cnt3, bad3, runs: e3.runs });
  const tk3 = await p.evaluate(() => tikz2({}));
  ok('TikZ: họ đường tròn dùng \\foreach với circle', /\\foreach \\fa\/\\fb\/\\fc in/.test(tk3) && /circle \(\\fc\)/.test(tk3), tk3.split('\n').filter(l => /foreach|circle/.test(l)).slice(0, 3));
  const r3 = await p.evaluate(src => { const r = TZX.render(src, {}); return { warns: (r.warnings || []).map(w => w.msg || w), circles: (r.svg.match(/<path[^>]*d="M[^"]*C/g) || []).length } }, tk3);
  ok('TZX đọc họ đường tròn không cảnh báo', !r3.warns.length && r3.circles >= 20, r3);

  // ---------------- 5. thang trượt: đoạn thẳng, bao là astroid ----------------
  sc = await scene('ladder');
  const f4 = await mkFam(sc.X, sc.P, { t0: 0, t1: 3.99, n: 20 });
  const e4 = await mkEnv(f4.id);
  let bad4 = 0, cnt4 = 0; const T23 = Math.pow(4, 2 / 3); for (const r of e4.pts) for (const q of r) { cnt4++; if (Math.abs(Math.pow(Math.abs(q[0]), 2 / 3) + Math.pow(Math.abs(q[1]), 2 / 3) - T23) > 0.02) bad4++ }
  ok('họ đoạn thẳng (thang trượt): 20 vị trí', f4.n === 20 && f4.kind === 'L', f4);
  ok('đường bao thang trượt là astroid x^(2/3) + y^(2/3) = 4^(2/3)', cnt4 > 100 && bad4 === 0, { cnt4, bad4 });
  const sy4 = Math.sign(sc.qv[1]); ok('đường bao đoạn thẳng nằm gọn trong góc phần tư của thang (đoạn thật, không phải phần kéo dài)', e4.pts.every(r => r.every(q => q[0] >= -1e-6 && q[1] * sy4 >= -1e-6)), e4.pts[0].slice(0, 2));
  const cb4 = await p.evaluate(() => { const c = cboxObjs(); return [c.x0, c.x1, c.y0, c.y1] });
  ok('khung hình gồm cả đoạn thang và astroid', cb4[1] >= 4 && cb4[3] >= 4, cb4);

  // ---------------- 6. họ đa giác, không có đường bao ----------------
  sc = await scene('poly');
  const f5 = await mkFam(sc.X, sc.P, { n: 12 });
  ok('họ đa giác: 12 tam giác', f5.kind === 'G' && f5.n === 12, f5);
  const env5 = await p.evaluate(id => { try { envMake(id); return 'tạo được' } catch (e) { return e.message } }, f5.id);
  ok('đường bao của họ đa giác bị từ chối, có thông báo rõ', /họ đường thẳng hoặc họ đường tròn/.test(env5), env5);
  const tk5 = await p.evaluate(() => tikz2({}));
  ok('TikZ: họ đa giác xuất từng tam giác (-- cycle)', (tk5.match(/-- cycle;/g) || []).length >= 12, (tk5.match(/-- cycle;/g) || []).length);

  // ---------------- 7. kiểm tra đầu vào ----------------
  sc = await scene('parab');
  const chk = await p.evaluate(sc => {
    const msg = f => { try { f(); return 'không lỗi' } catch (e) { return e.message } };
    const pt = objs.find(o => o.t === 'P'), l = objs.find(o => o.t === 'Line'), P = objs.find(o => o.id === sc.P);
    return { freeDriver: msg(() => famMake(sc.X, pt.id)), noDep: msg(() => famMake(l.id, sc.P)), notShape: msg(() => famMake(pt.id, sc.P)), env: msg(() => envMake(sc.X)) }
  }, sc);
  ok('điểm chạy phải nằm trên một đường', /điểm nằm trên một đường/.test(chk.freeDriver), chk);
  ok('hình không phụ thuộc điểm chạy bị từ chối', /không phụ thuộc/.test(chk.noDep), chk);
  ok('chỉ nhận đường, đường tròn, đa giác', /đường thẳng, đoạn, tia/.test(chk.notShape), chk);
  ok('đường bao cần một họ đường', /Cần một họ đường/.test(chk.env), chk);
  // sau khi thử sai không để lại đối tượng rác
  const junk = await p.evaluate(() => objs.filter(o => o.t === 'Fam' || o.t === 'Env').length);
  ok('thử sai không để lại đối tượng Fam/Env thừa', junk === 0, junk);

  // ---------------- 8. xóa, hoàn tác, lệnh gõ ----------------
  sc = await scene('parab');
  await p.evaluate(sc => { const f = famMake(sc.X, sc.P); envMake(f.id); commit() }, sc);
  const n2 = await p.evaluate(() => objs.filter(o => o.t === 'Fam' || o.t === 'Env').length);
  await p.evaluate(sc => { del(sc.P); recompute(); refresh() }, sc);
  const n3 = await p.evaluate(() => objs.filter(o => o.t === 'Fam' || o.t === 'Env' || o.t === 'PBis').length);
  ok('xóa điểm chạy xóa luôn hình phụ thuộc, họ đường và đường bao', n2 === 2 && n3 === 0, [n2, n3]);
  sc = await scene('parab');
  const nm = await p.evaluate(sc => ({ px: objs.find(o => o.id === sc.P).n, xx: objs.find(o => o.id === sc.X).n }), sc);
  await p.fill('#ain', 'Family(' + nm.xx + ', ' + nm.px + ')'); await p.press('#ain', 'Enter'); await sleep(150);
  const afterCmd = await p.evaluate(() => ({ fam: objs.filter(o => o.t === 'Fam').length }));
  ok('lệnh gõ Family(hình, điểm chạy) tạo họ đường', afterCmd.fam === 1, afterCmd);
  const fnm = await p.evaluate(() => objs.find(o => o.t === 'Fam').n);
  await p.fill('#ain', 'Envelope(' + fnm + ')'); await p.press('#ain', 'Enter'); await sleep(150);
  const afterCmd2 = await p.evaluate(() => ({ env: objs.filter(o => o.t === 'Env').length }));
  ok('lệnh gõ Envelope(họ) tạo đường bao', afterCmd2.env === 1, afterCmd2);
  const ur = await p.evaluate(() => { const n0 = objs.length; undo(-1); const n1 = objs.length; undo(1); return { n0, n1, n2: objs.length, fam: objs.filter(o => o.t === 'Fam' && o.v).length, env: objs.filter(o => o.t === 'Env' && o.v).length } });
  ok('hoàn tác / làm lại giữ họ đường và đường bao, tính lại đúng', ur.n1 === ur.n0 - 1 && ur.n2 === ur.n0 && ur.fam === 1 && ur.env === 1, ur);

  // ---------------- 9. kéo điểm gốc: họ và đường bao chạy theo ----------------
  sc = await scene('parab');
  await p.evaluate(sc => { const f = famMake(sc.X, sc.P); envMake(f.id) }, sc);
  const before = await p.evaluate(sc => ({ y: objs.find(o => o.t === 'Env').v.pts[0].map(q => q[1]).reduce((a, c) => Math.min(a, c), 1e9) }), sc);
  await p.evaluate(sc => { const F = objs.find(o => o.id === sc.F); F.a = [0, 4]; recompute() }, sc);
  const after = await p.evaluate(() => ({ y: objs.find(o => o.t === 'Env').v.pts[0].map(q => q[1]).reduce((a, c) => Math.min(a, c), 1e9) }));
  ok('di chuyển tiêu điểm F: parabol dịch theo (đỉnh y: 1 → 2)', Math.abs(before.y - 1) < 0.03 && Math.abs(after.y - 2) < 0.03, [before, after]);

  // ---------------- 10. vết ----------------
  sc = await scene('trace');
  const tr = await p.evaluate(sc => {
    const M = objs.find(o => o.id === sc.M), P = objs.find(o => o.id === sc.P); M.s.tr = 1;
    for (let i = 0; i < 40; i++) { P.a[1] = 0.3 + i * 0.1; recompute(); draw() }
    const n1 = (M.s.trp || []).length; M.s.tr = 0; draw(); P.a[1] = 3; recompute(); draw();
    const n2 = M.s.trp.length, dots = (document.querySelector('#cv').outerHTML.match(/r="1\.60" fill="[^"]*" opacity="\.55"/g) || []).length;
    render(); const dots2 = (document.querySelector('#cv').outerHTML.match(/r="1\.60" fill="[^"]*" opacity="\.55"/g) || []).length;
    return { n1, n2, dots2, rnd: M.s.trp.every(q => String(q[0]).length < 10) };
  }, sc);
  ok('vết ghi lại khi kéo (tr bật), thưa theo khoảng cách ≥ 1,5 px', tr.n1 >= 10 && tr.n1 <= 40, tr);
  ok('tắt ghi vết thì vết cũ vẫn còn và vẫn được vẽ', tr.n2 === tr.n1 && tr.dots2 === tr.n1, tr);
  ok('toạ độ vết làm tròn 4 chữ số (gọn khi lưu)', tr.rnd, tr);
  const tk6 = await p.evaluate(() => { TZ.win = 'auto'; return tikz2({}) });
  ok('TikZ: vết xuất thành \\foreach \\fill circle có độ mờ', /% vết của/.test(tk6) && /\\foreach \\fa\/\\fb in \{/.test(tk6) && /\\fill\[fill=[^\]]*fill opacity=0\.55\] \(\\fa,\\fb\) circle \(0\.\d+pt\);/.test(tk6), tk6.split('\n').filter(l => /vết|fill opacity/.test(l)).slice(0, 3));
  const r6 = await p.evaluate(src => { const r = TZX.render(src, {}); return { warns: (r.warnings || []).map(w => w.msg || w), circ: (r.svg.match(/<path[^>]*d="M[^"]*C/g) || []).length } }, tk6);
  ok('TZX đọc vết (\\foreach hai biến) không cảnh báo', !r6.warns.length && r6.circ >= tr.n1, r6);
  // lưu / hoàn tác giữ vết
  const keep = await p.evaluate(sc => { commit(); const M = objs.find(o => o.id === sc.M), n = M.s.trp.length; P2 = objs.find(o => o.id === sc.P); P2.a[1] = 1; recompute(); commit(); undo(-1); const M2 = objs.find(o => o.id === sc.M); return { n, after: (M2.s.trp || []).length } }, sc);
  ok('hoàn tác giữ nguyên vết đã lưu', keep.after === keep.n && keep.n > 0, keep);
  // menu chuột phải: Xóa vết
  await p.evaluate(() => { G.view = { ox: cv.getBoundingClientRect().width / 2, oy: cv.getBoundingClientRect().height / 2, s: 40 }; recompute(); refresh() });
  const mpos = await p.evaluate(sc => { const M = objs.find(o => o.id === sc.M); return [M.v[0], M.v[1]] }, sc);
  await rclickW(mpos[0], mpos[1]);
  const menu = await p.evaluate(() => { const m = document.querySelector('#cm'); return m.style.display === 'none' ? [] : [...m.querySelectorAll('[data-a]')].map(e => ({ a: e.dataset.a, t: e.textContent.trim().slice(0, 30), on: e.classList.contains('on') })) });
  const hasTrx = menu.find(x => x.a === 'trx'), hasTr = menu.find(x => x.a === 'tr');
  ok('menu điểm có "Ghi vết khi kéo" và "Xóa vết (n điểm)"', !!hasTr && /Ghi vết/.test(hasTr.t) && !!hasTrx && /\(\d+ điểm\)/.test(hasTrx.t), menu.map(x => x.a));
  await p.click('#cm [data-a="trx"]'); await sleep(120);
  const cleared = await p.evaluate(sc => { const M = objs.find(o => o.id === sc.M); return { n: (M.s.trp || []).length, tr: M.s.tr } }, sc);
  ok('"Xóa vết" xóa hết điểm vết', cleared.n === 0, cleared);
  await rclickW(mpos[0], mpos[1]);
  const menu2 = await p.evaluate(() => [...document.querySelectorAll('#cm [data-a]')].map(e => e.dataset.a));
  ok('hết vết thì không còn mục "Xóa vết"', !menu2.includes('trx') && menu2.includes('tr'), menu2);
  await p.evaluate(() => { document.querySelector('#cm').style.display = 'none' });

  // ---------------- 11. menu họ đường ----------------
  sc = await scene('parab');
  const fid = await p.evaluate(sc => { const f = famMake(sc.X, sc.P); return f.id }, sc);
  await p.evaluate(() => { recompute(); refresh() });
  const fpt = await p.evaluate(() => { const f = objs.find(o => o.t === 'Fam'), q = f.v.fam[4], c = clip(q.p, q.d, q.lo, q.hi, box()), t = c[0] + (c[1] - c[0]) * .1; return [q.p[0] + q.d[0] * t, q.p[1] + q.d[1] * t] });
  await rclickW(fpt[0], fpt[1]);
  const fm = await p.evaluate(() => [...document.querySelectorAll('#cm [data-a]')].map(e => e.dataset.a));
  ok('menu họ đường có số vị trí và đặt lại khoảng chạy', ['fn10', 'fn20', 'fn40', 'fn80', 'ft'].every(a => fm.includes(a)), fm);
  await p.click('#cm [data-a="fn40"]'); await sleep(120);
  const n40 = await p.evaluate(() => objs.find(o => o.t === 'Fam').v.fam.length);
  ok('chọn "Số vị trí: 40" trong menu', n40 === 40, n40);

  // ---------------- 12. thư viện ----------------
  const lib = await p.evaluate(() => { const t = Object.keys(T).filter(k => /^X(Fam|Env)$/.test(k)); return t.map(k => ({ k, l: T[k].l, n: T[k].n })) });
  ok('thư viện có công cụ Họ đường (FP) và Đường bao (W)', lib.length === 2 && lib.find(x => x.k === 'XFam').n === 'FP' && lib.find(x => x.k === 'XEnv').n === 'W', lib);
  sc = await scene('parab');
  const viaTool = await p.evaluate(sc => { tool = 'XFam'; pend = [sc.X, sc.P]; fin(); const f = objs.find(o => o.t === 'Fam'); const a = !!f; tool = 'XEnv'; pend = [f.id]; fin(); return { fam: a, env: objs.filter(o => o.t === 'Env').length } }, sc);
  ok('công cụ thư viện tạo họ đường rồi đường bao', viaTool.fam && viaTool.env === 1, viaTool);
  const wrongOrder = await p.evaluate(sc => { objs.length = 0; nid = 1; return 1 }, sc);

  // ---------------- 13. xuất nhiều khung hình ----------------
  // (a) điểm chạy trên đường tròn: 4 khung, nhãn (a)...(d)
  sc = await scene('trace');
  const mf1 = await p.evaluate(sc => { TZ.mf = 1; TZ.mfd = sc.P; TZ.mfn = 4; TZ.mfc = 2; TZ.mfl = 'abc'; mfInit(); TZ.win = 'auto'; TZ.mode = 'auto'; return { r: [TZ.mf0, TZ.mf1], code: tzGenerate(TZ) } }, sc);
  const c1 = mf1.code;
  ok('nhiều khung: khoảng mặc định của điểm chạy trên đường tròn là 0 → 2π', Math.abs(mf1.r[0]) < 1e-9 && Math.abs(mf1.r[1] - 6.283) < 0.001, mf1.r);
  ok('nhiều khung: đúng 1 tikzpicture, 4 scope có xshift/yshift', (c1.match(/\\begin\{tikzpicture\}/g) || []).length === 1 && (c1.match(/\\begin\{scope\}\[xshift=/g) || []).length === 4 && (c1.match(/\\end\{tikzpicture\}/g) || []).length === 1, c1.split('\n').filter(l => /scope|tikzpicture/.test(l)));
  ok('nhiều khung: hàng 2 dịch xuống (yshift âm), cột 2 dịch phải', /xshift=0cm, yshift=0cm/.test(c1) && /xshift=[1-9][\d.]*cm, yshift=0cm/.test(c1) && /xshift=0cm, yshift=-[\d.]+cm/.test(c1), c1.split('\n').filter(l => /xshift/.test(l)));
  ok('nhiều khung: nhãn (a) (b) (c) (d)', ['(a)', '(b)', '(c)', '(d)'].every(t => c1.includes('{' + t + '}')), c1.split('\n').filter(l => /anchor=north/.test(l)));
  ok('nhiều khung: môi trường cân bằng', (c1.match(/\\begin\{scope\}/g) || []).length === (c1.match(/\\end\{scope\}/g) || []).length, 1);
  const coords = c1.split('\n').filter(l => /\\coordinate/.test(l)).length;
  ok('nhiều khung: mỗi khung có đủ lệnh dựng điểm (số \\coordinate chia hết cho 4)', coords > 0 && coords % 4 === 0, coords);
  const parsed = await p.evaluate(src => { try { const r = TZX.render(src, {}); return { ok: !!r && !!r.svg, warns: (r.warnings || []).map(w => w.msg || w), paths: (r.svg.match(/<path/g) || []).length } } catch (e) { return { err: String(e) } } }, c1);
  ok('nhiều khung: TZX đọc được toàn bộ dãy khung', parsed.ok && !parsed.warns.length, parsed);
  // trạng thái được trả về nguyên vẹn sau khi xuất
  const rest = await p.evaluate(sc => ({ t: objs.find(o => o.id === sc.P).a[1] }), sc);
  ok('xuất nhiều khung trả điểm chạy về giá trị cũ', Math.abs(rest.t - 0.3) < 1e-12, rest);
  // (b) thanh trượt điều khiển hàm số
  const mf2 = await p.evaluate(() => {
    objs.length = 0; nid = 1; G.view = { ox: cv.getBoundingClientRect().width / 2, oy: cv.getBoundingClientRect().height / 2, s: 40 };
    const s = mk('Slider', [1, 0, 3, 1]); s.n = 'a'; const f = mk('Fn', []); f.a = ['a*x^2/4']; recompute();
    TZ.mf = 1; TZ.mfd = s.id; TZ.mfn = 3; TZ.mfc = 3; TZ.mfl = 'val'; mfInit(); TZ.win = 'auto'; TZ.mode = 'auto';
    const code = tzGenerate(TZ); return { code, r: [TZ.mf0, TZ.mf1], vals: s.a[0] };
  });
  const c2 = mf2.code;
  ok('nhiều khung theo thanh trượt: khoảng lấy từ thanh trượt (0 → 3)', mf2.r[0] === 0 && mf2.r[1] === 3, mf2.r);
  ok('nhiều khung theo thanh trượt: nhãn ghi giá trị a', ['$a=0$', '$a=1.5$', '$a=3$'].filter(t => c2.includes(t)).length >= 2 && (c2.match(/\$a=[\d.{},]+\$/g) || []).length === 3, c2.split('\n').filter(l => /anchor=north/.test(l)));
  ok('nhiều khung: thanh trượt trả lại giá trị cũ (1)', mf2.vals === 1, mf2.vals);
  const sameWin = await p.evaluate(() => { const L = tzGenerate(TZ).split('\n').filter(l => /\\clip/.test(l)); return { n: L.length, uniq: new Set(L.map(l => l.trim())).size } });
  ok('nhiều khung: mọi khung dùng chung cửa sổ cắt (một giá trị clip)', sameWin.n === 3 && sameWin.uniq === 1, sameWin);
  await p.evaluate(() => { TZ.mf = 0 });

  // ---------------- 14. hộp thoại xuất ----------------
  sc = await scene('trace');
  await p.evaluate(() => { TZ.mf = 0 });
  await p.click('#exportBtn'); await sleep(500);
  const g0 = await p.evaluate(() => !!document.querySelector('#tzset [data-grp=mf]'));
  ok('hộp thoại xuất có nhóm "Nhiều khung hình"', g0, g0);
  await p.evaluate(() => { const d = document.querySelector('#tzset [data-grp=mf]'); if (d) d.open = true });
  await p.click('#tzset [data-z=mf]'); await sleep(700);
  const ui = await p.evaluate(() => ({ mfd: !!document.querySelector('#tzset [data-z=mfd]'), n: !!document.querySelector('#tzset [data-z=mfn]'), c: !!document.querySelector('#tzset [data-z=mfc]'), r0: !!document.querySelector('#tzset [data-z=mf0]'), code: document.querySelector('#tzta').value, mf: TZ.mf }));
  ok('bật "Xuất dãy hình": hiện biến, số khung, khoảng, số cột; mã đổi sang nhiều khung', ui.mfd && ui.n && ui.c && ui.r0 && /xshift=/.test(ui.code), { ...ui, code: ui.code.slice(0, 80) });
  await p.fill('#tzset [data-z=mfn]', '3'); await sleep(700);
  const c3 = await p.evaluate(() => (document.querySelector('#tzta').value.match(/\\begin\{scope\}\[xshift=/g) || []).length);
  ok('đổi số khung trong hộp thoại cập nhật mã ngay (3 khung)', c3 === 3, c3);
  await p.evaluate(() => { TZ.mf = 0; tzBuild(); tzRender(); document.querySelector('#tzx').click() });

  ok('không lỗi trang / console', errs.length === 0, errs.slice(0, 4));
  console.log(`\n${fails === 0 ? 'ALL PASS' : 'FAILED ' + fails}  (${total - fails}/${total})`);
  await b.close(); process.exit(fails ? 1 : 0);
})();
