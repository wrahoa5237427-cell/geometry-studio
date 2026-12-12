// #45: 12 công cụ thư viện mới — kiểm tra bằng số các tính chất hình học (đồng quy, thẳng hàng, góc 120°, tiếp xúc, phương tích…)
const { chromium } = require('playwright');
const S = process.argv[2], DIST = S + '/build/geometry-studio-dist';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]], add = (a, b) => [a[0] + b[0], a[1] + b[1]], mul = (a, k) => [a[0] * k, a[1] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1], crs = (a, b) => a[0] * b[1] - a[1] * b[0], len = a => Math.hypot(a[0], a[1]);
const bary = (P, w) => { const s = w[0] + w[1] + w[2]; return [(w[0] * P[0][0] + w[1] * P[1][0] + w[2] * P[2][0]) / s, (w[0] * P[0][1] + w[1] * P[1][1] + w[2] * P[2][1]) / s] };
const near = (p, q, e = 1e-7) => p && q && len(sub(p, q)) < e;
const sides = P => { const [A, B, C] = P; return { a: len(sub(B, C)), b: len(sub(C, A)), c: len(sub(A, B)) } };
const circ = P => { const [[ax, ay], [bx, by], [cx, cy]] = P, d = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by));
  const ux = ((ax * ax + ay * ay) * (by - cy) + (bx * bx + by * by) * (cy - ay) + (cx * cx + cy * cy) * (ay - by)) / d, uy = ((ax * ax + ay * ay) * (cx - bx) + (bx * bx + by * by) * (ax - cx) + (cx * cx + cy * cy) * (bx - ax)) / d;
  return { O: [ux, uy], R: len(sub([ax, ay], [ux, uy])) } };
const area = P => Math.abs(crs(sub(P[1], P[0]), sub(P[2], P[0]))) / 2;
const ang = (F, X, Y) => { const u = sub(X, F), v = sub(Y, F); return Math.acos(dot(u, v) / (len(u) * len(v))) * 180 / Math.PI };
const TRIS = { 'nhọn': [[-3, -1.5], [4, -1], [1, 3.5]], 'tù': [[0, 0], [6, 0], [-0.5, 2]], 'vuông': [[0, 0], [4, 0], [0, 3]] };
(async () => {
  const b = await chromium.launch();
  const errs = []; let fails = 0;
  const ok = (name, cond, extra) => { if (!cond) fails++; console.log((cond ? 'OK  ' : 'FAIL') + ' ' + name + (cond ? '' : ' ' + JSON.stringify(extra))); };
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
  await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
  const p = await ctx.newPage();
  p.on('pageerror', e => errs.push('pageerror ' + e.message));
  p.on('console', m => { if (m.type() === 'error' && !/fonts\./.test(m.text())) errs.push('console ' + m.text()) });
  await p.goto('file://' + DIST + '/index.html'); await sleep(800);

  // dựng cảnh: các điểm tự do rồi chạy công cụ; trả về mọi đối tượng sau đó
  const run = (id, pts, circles) => p.evaluate(([id, pts, circles]) => {
    objs.length = 0; nid = 1; sel = null; pend = []; setTool('sel');
    const ps = pts.map(q => mk('P', q).id), args = [...ps];
    for (const [c, r] of circles || []) { const o = mk('P', c), q = mk('P', [c[0] + r, c[1]]); args.push(mk('Circ', [o.id, q.id]).id) }
    recompute(); const before = objs.length; EXTRA[id].build(args); recompute();
    const dump = () => objs.map(o => ({ id: o.id, t: o.t, n: o.n, sh: o.s.sh, role: o.s.role, a: o.a, v: o.v ? JSON.parse(JSON.stringify(o.v)) : null }));
    return { args, before, all: dump() };
  }, [id, pts, circles]);
  const dump = () => p.evaluate(() => objs.map(o => ({ id: o.id, t: o.t, n: o.n, sh: o.s.sh, role: o.s.role, a: o.a, v: o.v ? JSON.parse(JSON.stringify(o.v)) : null })));
  const byN = (all, n) => all.find(o => o.n === n);

  // ---- đăng ký ----
  const reg = await p.evaluate(() => ({ n: Object.keys(EXTRA).length, sect: EXTRA_SECTIONS.map(s => s[0] + ':' + s[1].length), ic: Object.keys(EXTRA).filter(k => ICONS[k]).length, news: ['XSimson', 'XPedal', 'XIntouch', 'XGerg', 'XNagel', 'XLem', 'XFermat', 'XFeuer', 'XHarm', 'XRadCen', 'XHomCen', 'XApol'].map(k => !!EXTRA[k]) }));
  ok('38 công cụ (có 12 công cụ #45, 2 công cụ Quỹ tích và 4 công cụ Tô miền), không có biểu tượng', reg.n === 38 && reg.news.every(Boolean) && reg.ic === 0, reg);
  ok('thứ tự mục: Tam giác, Điểm đặc biệt, Dựng hình, Đường tròn, Quỹ tích, Tô miền, Chú thích', reg.sect.join('|') === 'Tam giác:13|Điểm đặc biệt:5|Dựng hình:5|Đường tròn:6|Quỹ tích:2|Tô miền:4|Chú thích:3', reg.sect);

  for (const [tn, P] of Object.entries(TRIS)) {
    const { a, b: bb, c } = sides(P), s = (a + bb + c) / 2, I = bary(P, [a, bb, c]), r = area(P) / s;
    // ---- Gergonne ----
    let r1 = await run('XGerg', P), J = byN(r1.all, 'J');
    ok(`Gergonne (${tn}): J = (1/(s−a) : 1/(s−b) : 1/(s−c))`, J && near(J.v, bary(P, [1 / (s - a), 1 / (s - bb), 1 / (s - c)])), J);
    const touch = r1.all.filter(o => o.t === 'Foot3' && o.sh !== 0).map(o => o.v);
    ok(`Gergonne (${tn}): 3 tiếp điểm cách I đúng r`, touch.length === 3 && touch.every(t => Math.abs(len(sub(t, I)) - r) < 1e-9), touch);
    ok(`Gergonne (${tn}): J thẳng hàng với đỉnh C và tiếp điểm trên AB (đoạn thứ ba)`, Math.abs(crs(sub(J.v, P[2]), sub(touch[2], P[2]))) < 1e-9, 0);
    // ---- Nagel ----
    r1 = await run('XNagel', P); const N = byN(r1.all, 'N');
    ok(`Nagel (${tn}): N = (s−a : s−b : s−c)`, N && near(N.v, bary(P, [s - a, s - bb, s - c])), N);
    const nt = r1.all.filter(o => o.t === 'Foot3').map(o => o.v);
    ok(`Nagel (${tn}): tiếp điểm bàng tiếp cách đỉnh đúng s−b, s−c`, nt.length === 3 && Math.abs(len(sub(nt[0], P[1])) - (s - c)) < 1e-9 && Math.abs(len(sub(nt[0], P[2])) - (s - bb)) < 1e-9, nt);
    // ---- Lemoine ----
    r1 = await run('XLem', P); const K = byN(r1.all, 'K');
    ok(`Lemoine (${tn}): K = (a² : b² : c²)`, K && near(K.v, bary(P, [a * a, bb * bb, c * c])), K);
    const feet = r1.all.filter(o => o.t === 'Inter' && o.n !== 'K').map(o => o.v), segs = r1.all.filter(o => o.t === 'Seg' && o.role === 'them');
    ok(`Lemoine (${tn}): 3 chân đối trung, 3 đoạn`, feet.length === 3 && segs.length === 3, { f: feet.length, s: segs.length });
    ok(`Lemoine (${tn}): BD/DC = c²/b² (đối trung kẻ từ A)`, feet.length === 3 && Math.abs(len(sub(feet[0], P[1])) / len(sub(feet[0], P[2])) - c * c / (bb * bb)) < 1e-9, feet[0]);
    ok(`Lemoine (${tn}): K nằm trên đối trung từ B và C`, feet.length === 3 && Math.abs(crs(sub(K.v, P[1]), sub(feet[1], P[1]))) < 1e-9 && Math.abs(crs(sub(K.v, P[2]), sub(feet[2], P[2]))) < 1e-9, 0);
    // ---- Feuerbach ----
    r1 = await run('XFeuer', P); const T = byN(r1.all, 'T'), nine = r1.all.find(o => o.t === 'Nine'), inc = r1.all.find(o => o.t === 'InCirc');
    ok(`Feuerbach (${tn}): T trên đường tròn nội tiếp`, T && Math.abs(len(sub(T.v, inc.v.c)) - inc.v.r) < 1e-9, T);
    ok(`Feuerbach (${tn}): T trên đường tròn Euler (tiếp xúc trong: IN = R/2 − r)`, T && Math.abs(len(sub(T.v, nine.v.c)) - nine.v.r) < 1e-9 && Math.abs(len(sub(inc.v.c, nine.v.c)) - (nine.v.r - inc.v.r)) < 1e-9, { T, nine: nine && nine.v });
    // ---- tam giác tiếp điểm ----
    r1 = await run('XIntouch', P); const pol = r1.all.find(o => o.t === 'Poly');
    ok(`Tam giác tiếp điểm (${tn}): 3 đỉnh cách I đúng r`, pol && pol.v.length === 3 && pol.v.every(q => Math.abs(len(sub(q, I)) - r) < 1e-9), pol);
  }

  // ---- Fermat: góc 120° (nhọn ngược chiều, nhọn cùng chiều, tù < 120°) ----
  for (const [tn, P] of [['nhọn, ngược chiều kim đồng hồ', TRIS['nhọn']], ['nhọn, cùng chiều', [TRIS['nhọn'][0], TRIS['nhọn'][2], TRIS['nhọn'][1]]], ['tù 104°', TRIS['tù']]]) {
    const r1 = await run('XFermat', P), F = byN(r1.all, 'F');
    ok(`Fermat (${tn}): có điểm F`, !!(F && F.v), F);
    if (F && F.v) {
      const g = [ang(F.v, P[0], P[1]), ang(F.v, P[1], P[2]), ang(F.v, P[2], P[0])];
      ok(`Fermat (${tn}): ba góc AFB, BFC, CFA đều 120°`, g.every(x => Math.abs(x - 120) < 1e-6), g);
      // tổng khoảng cách tới ba đỉnh nhỏ hơn tại vài điểm lân cận
      const sum = X => P.reduce((t, q) => t + len(sub(X, q)), 0), f0 = sum(F.v);
      ok(`Fermat (${tn}): cực tiểu tổng khoảng cách tới ba đỉnh`, [[.01, 0], [-.01, 0], [0, .01], [0, -.01]].every(d => sum(add(F.v, d)) > f0), f0);
    }
    const apex = r1.all.filter(o => o.t === 'Rot').map(o => o.n);
    ok(`Fermat (${tn}): đỉnh tam giác đều đặt tên A', B', C'`, apex.join() === "A',B',C'", apex);
    // tam giác đều dựng ngoài: đỉnh xa đỉnh còn lại hơn là gần
    const q = r1.all.filter(o => o.t === 'Rot');
    ok(`Fermat (${tn}): ba tam giác đều nằm ngoài (đỉnh đối diện xa tâm hơn)`, q.length === 3 && q.every((o, i) => len(sub(o.v, bary(P, [1, 1, 1]))) > len(sub(P[i], bary(P, [1, 1, 1]))) * .5), q.map(o => o.v));
  }
  { const r1 = await run('XFermat', [[0, 0], [6, 0], [-3, 1]]); ok('Fermat: góc ≥ 120° → không có F (không dựng điểm giả)', !byN(r1.all, 'F') || !byN(r1.all, 'F').v, byN(r1.all, 'F')); }

  // ---- Simson ----
  {
    const P = TRIS['nhọn'], r1 = await run('XSimson', P), Pt = byN(r1.all, 'P'), cc = r1.all.find(o => o.t === 'Circ3'), line = r1.all.find(o => o.t === 'Line');
    ok('Simson: P nằm trên đường tròn ngoại tiếp', Pt && Math.abs(len(sub(Pt.v, cc.v.c)) - cc.v.r) < 1e-9, Pt);
    const cg = circ(P);
    ok('Simson: đường tròn trùng đường tròn ngoại tiếp tính độc lập', near(cc.v.c, cg.O, 1e-9) && Math.abs(cc.v.r - cg.R) < 1e-9, cc.v);
    const arcSide = Pt && (crs(sub(P[2], P[1]), sub(P[0], P[1])) * crs(sub(P[2], P[1]), sub(Pt.v, P[1])) < 0);
    ok('Simson: P ở cung BC không chứa A (khác phía A đối với BC)', arcSide, Pt);
    const feet = r1.all.filter(o => o.t === 'Foot3').map(o => o.v);
    ok('Simson: ba chân thẳng hàng và nằm trên đường thẳng Simson', feet.length === 3 && Math.abs(crs(sub(feet[1], feet[0]), sub(feet[2], feet[0]))) < 1e-9 && line.v && feet.every(f => Math.abs(crs(line.v.d, sub(f, line.v.p))) < 1e-9 * len(line.v.d)), { feet, line: line && line.v });
    // kéo P quanh đường tròn: luôn thẳng hàng; kéo đỉnh: vẫn thẳng hàng
    const sweep = await p.evaluate(() => { const On = objs.find(o => o.t === 'On'), res = [];
      for (const th of [0.3, 1.1, 2.2, 3.7, 5.0, 6.1]) { On.a[1] = th; recompute(); const f = objs.filter(o => o.t === 'Foot3').map(o => o.v); res.push(Math.abs((f[1][0] - f[0][0]) * (f[2][1] - f[0][1]) - (f[1][1] - f[0][1]) * (f[2][0] - f[0][0]))) }
      const A = objs.find(o => o.t === 'P'); A.a = [A.a[0] - 1, A.a[1] + 0.7]; recompute(); const f = objs.filter(o => o.t === 'Foot3').map(o => o.v); res.push(Math.abs((f[1][0] - f[0][0]) * (f[2][1] - f[0][1]) - (f[1][1] - f[0][1]) * (f[2][0] - f[0][0])));
      return res });
    ok('Simson: kéo P quanh đường tròn và kéo đỉnh A, ba chân vẫn thẳng hàng', sweep.every(x => x < 1e-9), sweep);
    const ext = r1.all.filter(o => o.t === 'Ext').length, perp = r1.all.filter(o => o.t === 'Seg').length;
    ok('Simson: 3 đoạn vuông góc, 3 nét kéo dài', ext === 3 && perp === 3, { ext, perp });
  }
  // ---- Pedal: diện tích = |R² − OP²| / (4R²) · diện tích ABC ----
  {
    const P = TRIS['nhọn'], X = [0.8, 0.4], r1 = await run('XPedal', [...P, X]), pol = r1.all.find(o => o.t === 'Poly' && o.v.length === 3 && o.sh !== 0 && o.a.length === 3 && !o.a.includes(r1.args[0]));
    const cg = circ(P), want = Math.abs(cg.R * cg.R - dot(sub(X, cg.O), sub(X, cg.O))) / (4 * cg.R * cg.R) * area(P);
    ok('Bàn đạp: có tam giác bàn đạp, diện tích đúng công thức Euler', pol && Math.abs(area(pol.v) - want) < 1e-9, { got: pol && area(pol.v), want });
    const feet = r1.all.filter(o => o.t === 'Foot3');
    ok('Bàn đạp: mỗi chân vuông góc với cạnh', feet.length === 3 && feet.every((f, i) => { const [s1, s2] = [[P[1], P[2]], [P[2], P[0]], [P[0], P[1]]][i]; return Math.abs(dot(sub(f.v, X), sub(s2, s1))) < 1e-9 && Math.abs(crs(sub(f.v, s1), sub(s2, s1))) < 1e-9 }), 0);
  }
  // ---- Liên hợp điều hòa ----
  for (const [A, B, C] of [[[0, 0], [6, 0], [2, 0]], [[0, 0], [6, 0], [9, 0]], [[1, 1], [5, 4], [2, 1.75]]]) {
    const r1 = await run('XHarm', [A, B, C]), Dp = r1.all.find(o => o.t === 'RefC');
    const d = sub(B, A), t = q => dot(sub(q, A), d) / dot(d, d), tc = t(C), td = Dp && Dp.v && t(Dp.v);
    ok(`Liên hợp điều hòa C=${JSON.stringify(C)}: (A,B;C,D) = −1 và D nằm trên AB`, Dp && Dp.v && Math.abs(crs(sub(Dp.v, A), d)) < 1e-9 * len(d) && Math.abs((tc / (tc - 1)) / (td / (td - 1)) + 1) < 1e-9, { D: Dp && Dp.v });
  }
  // ---- Apollonius ----
  {
    const A = [0, 0], B = [6, 0], C = [2, 0], r1 = await run('XApol', [A, B, C]), cir = r1.all.filter(o => o.t === 'Circ').pop(), k = len(sub(C, A)) / len(sub(C, B));
    ok('Apollonius: tâm (−2; 0), bán kính 4', cir && near(cir.v.c, [-2, 0], 1e-9) && Math.abs(cir.v.r - 4) < 1e-9, cir && cir.v);
    const rs = [0.2, 1.3, 2.9, 4.4, 5.6].map(th => { const M = [cir.v.c[0] + cir.v.r * Math.cos(th), cir.v.c[1] + cir.v.r * Math.sin(th)]; return Math.abs(len(sub(M, A)) / len(sub(M, B)) - k) });
    ok('Apollonius: mọi điểm M trên đường tròn có MA/MB = CA/CB', rs.every(x => x < 1e-9), rs);
  }
  // ---- Tâm đẳng phương ----
  {
    const cs = [[[0, 0], 2], [[5, 0.5], 1.5], [[2, 4], 2.5]], r1 = await run('XRadCen', [], cs), R = byN(r1.all, 'R');
    const pw = (X, [c, r]) => dot(sub(X, c), sub(X, c)) - r * r;
    ok('Tâm đẳng phương: có phương tích bằng nhau với cả ba đường tròn', R && R.v && Math.abs(pw(R.v, cs[0]) - pw(R.v, cs[1])) < 1e-9 && Math.abs(pw(R.v, cs[1]) - pw(R.v, cs[2])) < 1e-9, R);
    const rads = r1.all.filter(o => o.t === 'Rad');
    ok('Tâm đẳng phương: dựng 3 trục (nét dựng thêm)', rads.length === 3 && rads.every(o => o.role === 'them'), rads.length);
  }
  // ---- Tâm vị tự ----
  {
    const r1 = await run('XHomCen', [], [[[0, 0], 1], [[5, 0], 2]]), pts = r1.all.filter(o => o.t === 'Inter').map(o => o.v);
    ok('Tâm vị tự: ngoài (−5; 0) và trong (5/3; 0)', pts.length === 2 && pts.some(q => near(q, [-5, 0], 1e-9)) && pts.some(q => near(q, [5 / 3, 0], 1e-9)), pts);
    ok('Tâm vị tự: 4 tiếp tuyến chung + đường nối tâm', r1.all.filter(o => o.t === 'CTan').length === 4 && r1.all.filter(o => o.t === 'Line').length === 1, 0);
    const r2 = await run('XHomCen', [], [[[0, 0], 2], [[6, 0], 2]]), p2 = r2.all.filter(o => o.t === 'Inter').map(o => o.v);
    ok('Tâm vị tự: hai đường tròn bằng nhau → chỉ có tâm trong (3; 0)', p2.length === 1 && near(p2[0], [3, 0], 1e-9) && r2.all.filter(o => o.t === 'CTan').length === 4, p2);
    const r3 = await run('XHomCen', [], [[[0, 0], 2], [[3, 0], 2]]), p3 = r3.all.filter(o => o.t === 'Inter');
    ok('Tâm vị tự: hai đường tròn cắt nhau → không có tiếp tuyến trong, không để lại đối tượng rỗng', r3.all.every(o => o.v) && r3.all.filter(o => o.t === 'CTan').length === 2 && p3.length === 0, { ct: r3.all.filter(o => o.t === 'CTan').length, int: p3.length });
    const r4 = await run('XHomCen', [], [[[0, 0], 5], [[1, 0], 1]]);
    ok('Tâm vị tự: một đường tròn nằm trong đường kia → không có tiếp tuyến, không lỗi', r4.all.every(o => o.v), r4.all.length);
  }

  // ---- tên và nét ẩn ----
  {
    const r1 = await run('XGerg', TRIS['nhọn']), vis = r1.all.filter(o => o.t === 'P' || (o.sh !== 0 && ['Foot3', 'Inter'].includes(o.t))).map(o => o.n).sort().join(''), hid = r1.all.filter(o => o.sh === 0);
    ok('Gergonne: điểm hiện có tên A B C D E F J (nét trung gian không chiếm chữ cái)', vis === 'ABCDEFJ', vis);
    ok('Gergonne: nét trung gian ẩn và có tên h<số>', hid.length >= 1 && hid.every(o => /^h\d+$/.test(o.n)), hid.map(o => o.n));
    const r2 = await run('XLem', TRIS['nhọn']), v2 = r2.all.filter(o => o.sh !== 0 && (o.t === 'P' || o.t === 'Inter')).map(o => o.n).sort().join('');
    ok('Lemoine: điểm hiện có tên A B C D E F K', v2 === 'ABCDEFK', v2);
    // tên K đã có người dùng → giữ tên tự đặt, không trùng
    const r3 = await p.evaluate(() => { objs.length = 0; nid = 1; const ids = [[-3, -1.5], [4, -1], [1, 3.5]].map(q => mk('P', q).id), k = mk('P', [5, 5]); k.n = 'K'; recompute(); EXTRA.XLem.build(ids); recompute(); const names = objs.filter(o => o.sh !== 0 || o.s.sh !== 0).filter(o => (o.t === 'P' || o.t === 'Inter') && o.s.sh !== 0).map(o => o.n); return { names, uniq: new Set(names).size === names.length } });
    ok('Lemoine: nếu tên K đã dùng thì giữ tên tự đặt (không trùng tên)', r3.uniq, r3);
  }

  // ---- thao tác thật: chọn công cụ, bấm điểm, một lần hoàn tác gỡ cả bộ ----
  {
    await p.evaluate(() => { objs.length = 0; nid = 1; sel = null; pend = []; setTool('sel'); [[-3, -1.5], [4, -1], [1, 3.5], [0.8, 0.4]].forEach(q => mk('P', q)); recompute(); commit() });
    const pts = await p.evaluate(() => objs.filter(o => o.t === 'P').map(o => { const r = cv.getBoundingClientRect(), v = G.view; return { x: r.left + v.ox + o.v[0] * v.s, y: r.top + v.oy - o.v[1] * v.s } }));
    const nBefore = (await dump()).length;
    await p.evaluate(() => setTool('XSimson')); await sleep(100);
    for (const q of pts.slice(0, 3)) { await p.mouse.click(q.x, q.y); await sleep(80) }
    const afterSim = await dump();
    ok('thao tác: chọn Simson + bấm 3 đỉnh dựng xong cả bộ', afterSim.length > nBefore + 8 && afterSim.some(o => o.t === 'Circ3') && afterSim.some(o => o.n === 'P' && o.t === 'On'), afterSim.length);
    await p.click('#undo'); await sleep(150);
    const afterUndo = (await dump()).length;
    ok('thao tác: một lần Hoàn tác gỡ toàn bộ', afterUndo === nBefore, { afterUndo, nBefore });
    await p.click('#redo'); await sleep(150);
    ok('thao tác: Làm lại dựng lại đủ bộ', (await dump()).length === afterSim.length, 0);
    await p.evaluate(() => { objs.length = 0; nid = 1; sel = null; pend = []; setTool('sel'); [[-3, -1.5], [4, -1], [1, 3.5], [0.8, 0.4]].forEach(q => mk('P', q)); recompute(); commit() });
    await p.evaluate(() => setTool('XPedal')); await sleep(100);
    for (const q of pts) { await p.mouse.click(q.x, q.y); await sleep(80) }
    const ped = await dump();
    ok('thao tác: Bàn đạp cần đúng 4 điểm, bấm 4 lần là dựng', ped.some(o => o.t === 'Poly') && ped.filter(o => o.t === 'Foot3').length === 3, ped.length);
  }
  ok('không có lỗi JS/console', errs.length === 0, errs);
  console.log(fails ? 'CÓ LỖI: ' + fails : 'TẤT CẢ ĐẠT');
  await b.close(); process.exit(fails ? 1 : 0);
})();
