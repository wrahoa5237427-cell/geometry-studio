// #50 (1): xuất tkz-euclide. Biên dịch bằng pdfLaTeX + tkz-euclide thật và so toạ độ từng điểm với ứng dụng; thử cả hình ngẫu nhiên
// (thứ tự giao điểm đường–tròn, tròn–tròn theo mọi hướng), báo cáo mục không xuất, kiểu dáng, giao diện hộp thoại.
const { chromium } = require('playwright');
const fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process');
const S = process.argv[2], DIST = S + '/build/geometry-studio-dist';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const AUDIT_SRC = fs.readFileSync(__dirname + '/r6.js', 'utf8').match(/const AUDIT = (\(\) => \{[\s\S]*?\n\};)/)[1].replace(/;\s*$/, '');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'gstkz-'));
const compile = (name, tex) => {
  fs.writeFileSync(path.join(TMP, name + '.tex'), tex);
  const r = cp.spawnSync('pdflatex', ['-interaction=nonstopmode', '-halt-on-error', name + '.tex'], { cwd: TMP, encoding: 'utf8', timeout: 280000 });
  const out = (r.stdout || '') + (r.stderr || '');
  return { rc: r.status, out, err: (out.match(/^!.*$/m) || [''])[0], pdf: path.join(TMP, name + '.pdf') };
};
const pdfSize = f => { const r = cp.spawnSync('pdfinfo', [f], { encoding: 'utf8' }); const m = /Page size:\s+([\d.]+) x ([\d.]+)/.exec(r.stdout || ''); const pg = /Pages:\s+(\d+)/.exec(r.stdout || ''); return m ? { w: +m[1], h: +m[2], pages: pg ? +pg[1] : 0 } : null };
(async () => {
  const b = await chromium.launch();
  const errs = []; let fails = 0, total = 0;
  const ok = (name, cond, extra) => { total++; if (!cond) fails++; console.log((cond ? 'OK  ' : 'FAIL') + ' ' + name + (cond ? '' : ' ' + String(JSON.stringify(extra)).slice(0, 700))); };
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, acceptDownloads: true });
  await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
  await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
  const p = await ctx.newPage();
  p.on('pageerror', e => errs.push('pageerror ' + e.message));
  p.on('console', m => { if (m.type() === 'error' && !/fonts\./.test(m.text())) errs.push('console ' + m.text()) });
  p.on('dialog', d => d.accept());
  await p.goto('file://' + DIST + '/index.html'); await sleep(700);
  await p.evaluate(() => { try { localStorage.clear() } catch (e) {} });
  await p.goto('file://' + DIST + '/index.html'); await sleep(700);

  // chạy một hàm dựng hình trong trang rồi xuất; trả mã, báo cáo, toạ độ ứng dụng của các điểm đang hiện
  const run = (fn, arg) => p.evaluate(([src, a]) => {
    objs.length = 0; nid = 1; G.grid = 0; G.axes = 0; msSet([]); tool = 'sel'; pend = [];
    G.view = { ox: cv.getBoundingClientRect().width / 2, oy: cv.getBoundingClientRect().height / 2, s: 40 };
    (new Function('a', src))(a);
    recompute(); hist = [snap()]; hi = 0; refresh();
    const t = GSXchg.tkzExport();
    return { code: t.code, full: t.full, body: t.body, report: t.report, extra: t.extra, total: t.total, u: t.u, names: t.names,
      pts: objs.filter(o => isP(o) && o.v && o.s.sh !== 0).map(o => ({ id: o.id, n: o.n, t: o.t, v: o.v })) };
  }, [fn.toString().replace(/^[^{]*\{/, '').replace(/\}\s*$/, ''), arg]);

  // ============ 1. hình đủ loại dựng: biên dịch và so toạ độ ============
  const S1 = () => {
    const A = mk('P', [-3.1, -1.7]), B = mk('P', [3.4, -0.9]), C = mk('P', [0.6, 3.3]);
    const sAB = mk('Seg', [A.id, B.id]); mk('Line', [A.id, C.id]); mk('Ray', [B.id, C.id]); mk('Poly', [A.id, B.id, C.id]);
    const M = mk('Mid', [A.id, B.id]), pb = mk('PBis', [A.id, B.id]), ab = mk('ABis', [A.id, B.id, C.id]), pr = mk('Perp', [C.id, sAB.id]), pa = mk('Par', [C.id, sAB.id]);
    mk('Foot', [C.id, sAB.id]); mk('Foot3', [A.id, B.id, C.id]); mk('Foot', [A.id, pa.id]);
    mk('Orth', [A.id, B.id, C.id]); mk('Cen', [A.id, B.id, C.id]); mk('Cir', [A.id, B.id, C.id]); mk('Inc', [A.id, B.id, C.id]);
    mk('RefP', [C.id, M.id]); mk('RefL', [C.id, pb.id]); mk('RefL', [A.id, ab.id]); mk('Rot', [B.id, A.id, 37]); mk('Dil', [C.id, M.id, -1.5]); mk('Tr', [C.id, A.id, B.id]); mk('SL', [A.id, 2.2, 35]);
    const cs = [mk('Circ', [M.id, C.id]), mk('Circ3', [A.id, B.id, C.id]), mk('CircR', [A.id, 2.4]), mk('CircC', [A.id, M.id, C.id]), mk('InCirc', [A.id, B.id, C.id]), mk('Nine', [A.id, B.id, C.id])];
    const lines = [], ls = [];
    cs.forEach((c, i) => {
      const Z = mk('Ctr', [c.id]), Y = mk('P', [Z.v[0] - .45 - .1 * i, Z.v[1] + .8 + .05 * i]), W = mk('P', [Z.v[0] + 1.3, Z.v[1] + .4 - .1 * i]);
      const L = mk('Line', [Y.id, W.id]); ls.push(L);
      mk('Inter', [L.id, c.id, 0]); mk('Inter', [L.id, c.id, 1]);
    });
    mk('Inter', [pb.id, ab.id, 0]); mk('Inter', [pr.id, ab.id, 0]); mk('Inter', [pa.id, pb.id, 0]);
    mk('Inter', [cs[0].id, cs[1].id, 0]); mk('Inter', [cs[0].id, cs[1].id, 1]);
    // đường quay về điểm phụ thuộc đường phụ: giao đường trung trực với đường tròn, giao tia với đường tròn
    mk('Inter', [pb.id, cs[1].id, 0]); mk('Inter', [pb.id, cs[1].id, 1]); mk('Inter', [ab.id, cs[0].id, 0]); mk('Inter', [pr.id, cs[3].id, 0]);
    mk('Ang', [A.id, B.id, C.id], { am: 'int' }); mk('Ang', [B.id, C.id, A.id], { am: 'ccw' });
  };
  const s1 = await run(S1);
  const scenes = [{ name: 'S1', r: s1 }];

  // ============ 2. hình ngẫu nhiên: giao đường–tròn và tròn–tròn ============
  const rnd = seed => run(function (a) {
    const rn = (() => { let s = a >>> 0; return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } })();
    const R = (lo, hi) => lo + (hi - lo) * rn();
    const kind = a % 3;
    if (kind === 0) { // hai đường tròn cắt nhau, hướng nối hai tâm tuỳ ý
      const r1 = R(1.5, 3.5), r2 = R(1.2, 3.5), phi = R(0, 2 * Math.PI), d = R(Math.abs(r1 - r2) + .4, r1 + r2 - .4), x = R(-2, 2), y = R(-2, 2);
      const O1 = mk('P', [x, y]), O2 = mk('P', [x + d * Math.cos(phi), y + d * Math.sin(phi)]);
      const a1 = R(0, 6.28), a2 = R(0, 6.28), P1 = mk('P', [x + r1 * Math.cos(a1), y + r1 * Math.sin(a1)]);
      const c1 = mk('Circ', [O1.id, P1.id]);
      const c2 = a % 2 ? mk('CircR', [O2.id, r2]) : mk('Circ', [O2.id, mk('P', [O2.v[0] + r2 * Math.cos(a2), O2.v[1] + r2 * Math.sin(a2)]).id]);
      mk('Inter', [c1.id, c2.id, 0]); mk('Inter', [c1.id, c2.id, 1]);
    } else { // đường (nhiều kiểu dựng) cắt đường tròn
      const Q1 = mk('P', [R(-3, 3), R(-3, 3)]), Q2 = mk('P', [Q1.v[0] + R(-4, 4), Q1.v[1] + R(-4, 4)]), Q3 = mk('P', [R(-3, 3), R(-3, 3)]);
      const L0 = mk('Line', [Q1.id, Q2.id]), types = ['Line', 'Par', 'Perp', 'PBis', 'ABis'], ty = types[Math.floor(a / 3) % 5];
      const H = ty === 'Line' ? L0 : ty === 'Par' ? mk('Par', [Q3.id, L0.id]) : ty === 'Perp' ? mk('Perp', [Q3.id, L0.id]) : ty === 'PBis' ? mk('PBis', [Q1.id, Q2.id]) : mk('ABis', [Q1.id, Q3.id, Q2.id]);
      const v = H.v, dn = v.d, l = Math.hypot(dn[0], dn[1]), nn = [-dn[1] / l, dn[0] / l], t0 = R(-3, 3), off = R(-.5, .5), r = R(1.4, 2.6);
      const O = mk('P', [v.p[0] + dn[0] / l * t0 + nn[0] * off, v.p[1] + dn[1] / l * t0 + nn[1] * off]);
      const c = a % 2 ? mk('Circ', [O.id, mk('P', [O.v[0] + r, O.v[1]]).id]) : mk('CircR', [O.id, r]);
      mk('Inter', [H.id, c.id, 0]); mk('Inter', [H.id, c.id, 1]);
    }
  }, seed);
  const N = 36;
  for (let i = 0; i < N; i++) scenes.push({ name: 'R' + i, r: await rnd(1000 + i * 7) });

  // tài liệu chung: mỗi hình một tikzpicture, chèn lệnh in toạ độ từng điểm trước \end{tikzpicture}
  let doc = '\\documentclass{article}\n\\usepackage[margin=.8cm]{geometry}\n\\usepackage{tkz-euclide}\n\\usetikzlibrary{arrows.meta}\n\\newcommand{\\GSQ}[2]{\\tkzGetPointCoord(#2){c}\\typeout{GS:#1:#2=\\cx,\\cy}}\n\\pagestyle{empty}\\begin{document}\n';
  scenes.forEach((s, k) => {
    const nm = new Map(s.r.names);
    const inj = s.r.pts.map(o => `  \\GSQ{${k}}{${nm.get(o.id)}}`).join('\n');
    doc += s.r.body.replace(/\\end\{tikzpicture\}\s*$/, inj + '\n\\end{tikzpicture}') + '\n\n\\newpage\n';
  });
  doc += '\\end{document}\n';
  const t0 = Date.now(), cr = compile('all', doc);
  ok('pdfLaTeX biên dịch được ' + scenes.length + ' hình tkz-euclide (' + Math.round((Date.now() - t0) / 1000) + ' s)', cr.rc === 0, { err: cr.err, tail: cr.out.slice(-600) });
  const got = new Map();
  for (const m of cr.out.matchAll(/^GS:(\d+):([A-Za-z0-9]+)=(-?[\d.]+),(-?[\d.]+)/gm)) got.set(m[1] + ':' + m[2], [+m[3], +m[4]]);
  let maxErr = 0, bad = [], seen = 0, want = 0;
  scenes.forEach((s, k) => {
    const nm = new Map(s.r.names);
    for (const o of s.r.pts) {
      want++; const g = got.get(k + ':' + nm.get(o.id)); if (!g) { bad.push(s.name + ' ' + o.n + ' thiếu'); continue }
      seen++; const e = Math.hypot(g[0] - o.v[0] * s.r.u, g[1] - o.v[1] * s.r.u); maxErr = Math.max(maxErr, e);
      if (e > 5e-3) bad.push(s.name + ' ' + o.n + '(' + o.t + ') lệch ' + e.toFixed(4) + ' cm');
    }
  });
  ok('mọi điểm (' + want + ') có toạ độ trong tệp biên dịch', seen === want, { seen, want, bad: bad.slice(0, 6) });
  ok('toạ độ tkz-euclide khớp ứng dụng trong 0,05 mm (lệch lớn nhất ' + maxErr.toFixed(5) + ' cm)', bad.length === 0, bad.slice(0, 8));

  // hình S1: dựng bằng lệnh tkz, chỉ điểm trượt mới phải xuất theo toạ độ
  const r1 = s1.report;
  ok('S1: không có mục nào xuất theo toạ độ ngoài giao điểm hai nghiệm gần trùng (nếu có)', r1.every(x => x.kind === 'coord' && /gần cách đều/.test(x.why)) || r1.length === 0, r1);
  for (const cmd of ['tkzDefMidPoint', 'tkzDefLine[mediator]', 'tkzDefLine[bisector]', 'tkzDefLine[perpendicular=through', 'tkzDefLine[parallel=through', 'tkzDefPointBy[projection=onto', 'tkzDefTriangleCenter[ortho]', 'tkzDefTriangleCenter[centroid]', 'tkzDefTriangleCenter[circum]', 'tkzDefTriangleCenter[in]', 'tkzDefPointBy[symmetry=center', 'tkzDefPointBy[reflection=over', 'tkzDefPointBy[rotation=center', 'tkzDefPointBy[homothety=center', 'tkzDefPointBy[translation=from', 'tkzDefCircle[circum]', 'tkzDefCircle[in]', 'tkzDefCircle[euler]', 'tkzInterLL', 'tkzInterLC[near]', 'tkzInterCC', 'tkzDrawPolygon', 'tkzDrawSegment', 'tkzDrawLine', 'tkzDrawCircle', 'tkzMarkAngle', 'tkzDrawPoints', 'tkzLabelPoint', 'clip (', 'tkzDefPoints'])
    ok('mã S1 có lệnh ' + cmd, s1.code.includes(cmd.startsWith('clip') ? '\\' + cmd : '\\' + cmd), s1.code.slice(0, 200));
  ok('mã S1 không dùng \\tkzInit (lệnh này dời gốc toạ độ khi xmin/ymin dương)', !/\\tkzInit\[/.test(s1.code), null);
  const inter = scenes.slice(1).map(s => s.r.code);
  const nInterPts = scenes.slice(1).reduce((a, s) => a + s.r.pts.filter(o => o.t === 'Inter').length, 0);
  const nTkz = inter.reduce((a, c) => a + (c.match(/\\tkzInter(LC|CC)/g) || []).length, 0);
  ok('hình ngẫu nhiên: ít nhất 90% giao điểm xuất bằng \\tkzInterLC/\\tkzInterCC (không đổi sang toạ độ)', nTkz >= .9 * nInterPts, { nTkz, nInterPts });
  ok('hình ngẫu nhiên: có cả \\tkzGetFirstPoint lẫn \\tkzGetSecondPoint (thứ tự được chọn theo hình)', inter.join('').includes('GetFirstPoint') && inter.join('').includes('GetSecondPoint'), null);

  // ============ 3. giao điểm gần trùng thứ tự → xuất toạ độ, có báo cáo ============
  const amb = await run(function () {
    const O = mk('P', [0, 0]), P = mk('P', [2, 0]), c = mk('Circ', [O.id, P.id]), Q1 = mk('P', [0, 1]), Q2 = mk('P', [3, 1]), L = mk('Line', [Q1.id, Q2.id]);
    mk('Inter', [L.id, c.id, 0]); mk('Inter', [L.id, c.id, 1]);
  });
  ok('giao điểm cách đều đầu đường thẳng → xuất toạ độ và nói rõ lý do', amb.report.length === 2 && amb.report.every(x => x.kind === 'coord' && /gần cách đều/.test(x.why)) && !/tkzInterLC/.test(amb.code), amb.report);

  // ============ 4. loại không xuất được: báo cáo, không bỏ lặng lẽ ============
  const un = await run(function () {
    const A = mk('P', [0, 0]), B = mk('P', [4, 0]), C = mk('P', [1, 3]), s = mk('Seg', [A.id, B.id]);
    mk('On', [s.id, .3]); mk('RV', [A.id, B.id, 2, 5]);
    const hid = mk('Seg', [A.id, C.id], { sh: 0 }); window.__hid = hid.n; mk('Seg', [B.id, C.id], { pm: 1, tk: 2, ls: 1 });
    window.__err = [];
    for (const c of ['Ellipse(A, B, C)', 'q(x)=x^2/4', 'Excircle(A, B, C)']) { try { runInput(c) } catch (e) { window.__err.push(c + ': ' + e.message) } }
    const c1 = mk('Circ', [A.id, B.id]), c2 = mk('Circ', [C.id, B.id]);
    try { runInput('RadicalAxis(' + c1.n + ', ' + c2.n + ')') } catch (e) { window.__err.push('Rad: ' + e.message) }
  });
  const unInfo = await p.evaluate(() => ({ hid: window.__hid, err: window.__err, types: objs.map(o => o.t) }));
  ok('hình mẫu "không xuất được" dựng đủ các lệnh gõ', unInfo.err.length === 0, unInfo);
  const kinds = un.report.map(x => x.kind + ':' + x.t);
  ok('điểm trượt và đỉnh đa giác đều xuất theo toạ độ, có báo cáo', un.report.filter(x => x.kind === 'coord').map(x => x.t).join().includes('Điểm trên ĐT') && un.report.some(x => x.kind === 'coord' && /Đỉnh đa giác đều/.test(x.t)), kinds);
  ok('elip và hàm số không có lệnh tkz → báo "skip" và để dòng chú thích trong mã', un.report.some(x => x.kind === 'skip' && /Elip/.test(x.t)) && un.report.some(x => x.kind === 'skip' && /Hàm số/.test(x.t)) && /% Chưa xuất: Elip/.test(un.code) && /% Chưa xuất: Hàm số/.test(un.code), { kinds, code: un.code.slice(-400) });
  ok('dấu song song và nhãn đoạn chưa xuất cũng được báo ("attr")', un.report.some(x => x.kind === 'attr' && /song song/.test(x.why)) && un.report.some(x => x.kind === 'attr' && /Nhãn/.test(x.why)), kinds);
  ok('đối tượng bị ẩn không có trong mã và không có trong báo cáo', !un.report.some(x => x.n === unInfo.hid) && !/\(A,C\)/.test(un.code), { hid: unInfo.hid, code: un.code.slice(0, 900) });
  ok('đường tròn bàng tiếp và trục đẳng phương xuất theo toạ độ (báo cáo), vẫn vẽ được', un.report.some(x => x.kind === 'coord' && /Đường tròn bàng tiếp/.test(x.t)) && un.report.some(x => x.kind === 'coord' && /Trục đẳng phương/.test(x.t)) && /tkzDrawLine/.test(un.code), kinds);
  const cu = compile('un', un.full);
  ok('mã của hình có mục không xuất vẫn biên dịch được', cu.rc === 0, { err: cu.err });

  // ============ 5. kiểu dáng ============
  const st = await run(function () {
    const A = mk('P', [0, 0], { c: '#e02020', sz: 5.5 }), B = mk('P', [4, 0], { pf: '#ffffff', pk: 1 }), C = mk('P', [1, 3], { lt: 'Điểm Ạ', ld: 90 });
    mk('Seg', [A.id, B.id], { c: '#2060ff', w: 3, d: 1, tk: 2 }); mk('Vec', [B.id, C.id], { role: 'kq' }); mk('Seg', [A.id, C.id], { role: 'them' });
    mk('Poly', [A.id, B.id, C.id], { fo: .3, fc: '#40b040' }); mk('Circ', [A.id, C.id], { fo: .15, c: '#a020a0' });
    mk('Ang', [A.id, B.id, C.id], { am: 'int', ar: 2 }); mk('Ang', [B.id, A.id, C.id], { am: 'ccw' });
    const D = mk('P', [1, 0]); mk('Ang', [C.id, D.id, B.id], { am: 'int' });
  });
  ok('màu riêng được định nghĩa và dùng', /\\definecolor\{gsE02020\}\{HTML\}\{E02020\}/.test(st.code) && /color=gsE02020/.test(st.code), st.code.slice(0, 400));
  ok('nét đứt, độ dày, vạch đánh dấu đoạn, vectơ, tô đa giác, tô đường tròn', /dash pattern/.test(st.code) && /\\tkzMarkSegment\[mark=\|\|/.test(st.code) && /-\{Stealth\}/.test(st.code) && /fill opacity=0\.3/.test(st.code) && /fill opacity=0\.15/.test(st.code), st.code);
  ok('góc nhọn có cung, góc vuông dùng \\tkzMarkRightAngle, góc hai cung', /\\tkzMarkAngle\[size=\.6, arc=ll/.test(st.code) && /\\tkzMarkRightAngle/.test(st.code), st.code);
  ok('mào đầu nhắc arrows.meta khi có vectơ; pdfLaTeX có T5 khi nhãn có dấu tiếng Việt', /arrows\.meta/.test(st.code.split('\n').slice(0, 3).join()) && /usepackage\[T5\]\{fontenc\}/.test(st.full), st.full.slice(0, 300));
  const stx = await p.evaluate(() => GSXchg.tkzExport({ engine: 'xelatex' }).full);
  ok('xelatex/lualatex thì dùng fontspec thay cho T5', /usepackage\{fontspec\}/.test(stx) && !/T5/.test(stx), stx.slice(0, 300));
  // T5 không có sẵn trong bản TeX Live ở máy kiểm thử, nên bản có dấu được biên dịch bằng xelatex; bản pdfLaTeX kiểm bằng chuỗi ở trên
  const cs = (() => { fs.writeFileSync(path.join(TMP, 'stx.tex'), stx); const r = cp.spawnSync('xelatex', ['-interaction=nonstopmode', '-halt-on-error', 'stx.tex'], { cwd: TMP, encoding: 'utf8', timeout: 200000 }); const out = (r.stdout || '') + (r.stderr || ''); return { rc: r.status, err: (out.match(/^!.*$/m) || [''])[0], pdf: path.join(TMP, 'stx.pdf'), out } })();
  ok('tệp .tex đầy đủ (kiểu dáng, nhãn tiếng Việt) biên dịch được bằng xelatex và ra một trang', cs.rc === 0 && (pdfSize(cs.pdf) || {}).pages === 1, { err: cs.err, tail: cs.out.slice(-300) });
  const c1 = compile('s1full', s1.full), sz = pdfSize(c1.pdf), fr = s1.code.match(/\\clip \((-?[\d.]+),(-?[\d.]+)\) rectangle \((-?[\d.]+),(-?[\d.]+)\)/);
  ok('tệp .tex đầy đủ của S1 biên dịch được', c1.rc === 0, { err: c1.err });
  const fw = (fr[3] - fr[1]) * 28.4528, fh = (fr[4] - fr[2]) * 28.4528;
  ok('khổ trang PDF bằng khung hình ± viền 4pt (' + (sz && sz.w.toFixed(1)) + '×' + (sz && sz.h.toFixed(1)) + ' pt)', sz && Math.abs(sz.w - fw - 8) < 3 && Math.abs(sz.h - fh - 8) < 3, { sz, fw, fh });

  // ============ 6. giao diện ============
  await p.evaluate(() => { TZ.axes = 0; objs.length = 0; nid = 1; G.grid = 0; G.axes = 0; const A = mk('P', [0, 0]), B = mk('P', [4, 0]), C = mk('P', [1, 3]); mk('Poly', [A.id, B.id, C.id]); mk('Mid', [A.id, B.id]); mk('On', [mk('Seg', [A.id, C.id]).id, .4]); recompute(); hist = [snap()]; hi = 0; refresh() });
  const btn = await p.evaluate(() => { const x = document.querySelector('[data-x=tkz]'); return x && { txt: x.textContent, vis: x.getBoundingClientRect().width > 0, row: x.parentElement.className } });
  ok('nút "Xuất tkz-euclide…" nằm trong mục Xuất và lưu', btn && btn.vis && /tkz-euclide/.test(btn.txt), btn);
  await p.click('[data-x=tkz]'); await sleep(150);
  let ui = await p.evaluate(() => { const d = document.querySelector('#tkx'); return { open: d && d.open, len: d && d.querySelector('#tkxcode').value.length, rows: d ? d.querySelectorAll('#tkxrep .macrow').length : -1, note: d && d.querySelector('#tkxrep').innerText.slice(0, 200), ro: d && d.querySelector('#tkxcode').readOnly, dbg: { axes: TZ.axes, mf: TZ.mf, extra: (GSXchg.state().tk || {}).extra, G: G.axes } } });
  ok('bấm nút mở hộp thoại có mã và danh sách báo cáo', ui.open && ui.len > 200 && ui.rows === 1 && /Đã xuất \d+ đối tượng/.test(ui.note), ui);
  const nbefore = await p.evaluate(() => objs.length);
  await p.evaluate(() => { sel = objs[0].id; document.querySelector('#tkxcode').focus() }); await p.keyboard.press('Delete'); await sleep(60);
  ok('phím Delete trong hộp thoại không xoá đối tượng của hình', await p.evaluate(() => objs.length) === nbefore, null);
  await p.click('#tkx [data-act=copy]'); await sleep(150);
  ok('"Sao chép mã" báo kết quả', await p.evaluate(() => document.querySelector('#tkxmsg').textContent.length > 3), null);
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#tkx [data-act=dl]')]);
  const dp = path.join(TMP, 'dl.tex'); await dl.saveAs(dp);
  const dtxt = fs.readFileSync(dp, 'utf8');
  ok('"Tải tệp .tex" cho hinh-tkz.tex là tài liệu đầy đủ', dl.suggestedFilename() === 'hinh-tkz.tex' && /\\documentclass/.test(dtxt) && /\\usepackage\{tkz-euclide\}/.test(dtxt) && /\\end\{document\}/.test(dtxt), dtxt.slice(0, 200));
  ok('tệp tải về biên dịch được', compile('dl', dtxt).rc === 0, null);
  await p.keyboard.press('Escape'); await sleep(80);
  ok('Esc đóng hộp thoại', !(await p.evaluate(() => document.querySelector('#tkx').open)), null);
  for (const [theme, w] of [['light', 1440], ['dark', 1440], ['dark', 390]]) {
    await p.setViewportSize({ width: w, height: w > 600 ? 900 : 844 });
    await p.evaluate(t => document.documentElement.setAttribute('data-theme', t), theme);
    await p.evaluate(() => GSXchg.openTkz()); await sleep(100);
    const rep = await p.evaluate(() => {
      const small = [], d = document.querySelector('#tkx');
      for (const el of d.querySelectorAll('*')) { const own = [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()); if (own && parseFloat(getComputedStyle(el).fontSize) < 14) small.push(el.tagName + '.' + el.className + ':' + getComputedStyle(el).fontSize) }
      const r = d.getBoundingClientRect(), bd = d.querySelector('.macb');
      return { small, emo: /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(d.innerText), fit: r.left >= 0 && r.right <= innerWidth + .5 && r.height <= innerHeight, over: bd.scrollWidth > bd.clientWidth + 1, prim: d.querySelectorAll('button.primary').length, pill: [...d.querySelectorAll('button')].some(x => parseFloat(getComputedStyle(x).borderTopLeftRadius) > 12) };
    });
    const bar = await p.evaluate('(' + AUDIT_SRC + ')()');
    ok('hộp tkz (' + theme + ', ' + w + 'px): chữ ≥14px, không emoji, nằm gọn, một nút chính, không nút viên thuốc, không vạch màu một cạnh', !rep.small.length && !rep.emo && rep.fit && !rep.over && rep.prim === 1 && !rep.pill && bar.length === 0, { rep, bar });
    await p.evaluate(() => { const d = document.querySelector('#tkx'); if (d.open) d.close() });
  }
  await p.evaluate(() => document.documentElement.removeAttribute('data-theme')); await p.setViewportSize({ width: 1440, height: 900 });
  // chế độ không phải hình phẳng thì từ chối rõ ràng
  const guard = await p.evaluate(() => { const keep = GS_CUR; GS_CUR = 'space'; const r = GSXchg.openTkz(); GS_CUR = keep; return { r, open: document.querySelector('#tkx').open } });
  ok('không phải hình phẳng thì không mở hộp xuất', guard.r === null && !guard.open, guard);
  ok('không có lỗi trang hay lỗi console', errs.length === 0, errs);
  console.log(fails ? `FAIL  (${total - fails}/${total})` : `ALL PASS  (${total}/${total})`);
  await b.close(); process.exit(fails ? 1 : 0);
})();
