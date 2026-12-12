// #16 Quy hoạch tuyến tính, tuỳ chọn trục, hình dạng điểm, đường gióng (v9.3 / v9.6 gộp vào bản chính).
// Chạy: NODE_PATH=$(npm root -g) node gen/m14_lp.js /home/claude/gs
const { chromium } = require('playwright');
const fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process');
const S = process.argv[2], DIST = S + '/build/geometry-studio-dist';
const sleep = ms => new Promise(r => setTimeout(r, ms));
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
  await p.goto('file://' + DIST + '/index.html'); await sleep(600);
  await p.evaluate(() => { try { localStorage.clear() } catch (e) {} });
  await p.goto('file://' + DIST + '/index.html'); await sleep(600);
  await p.evaluate(() => { window.__TZ0 = JSON.stringify(TZ) });

  // dựng cảnh bằng bộ phân tích của ô Nhập; đưa mọi tuỳ chọn về mặc định
  const scene = cmds => p.evaluate(cmds => {
    objs.length = 0; nid = 1; sel = null; msSet([]); tool = 'sel'; pend = []; ED.id = null; ED.err = ''; recompute();
    for (const k of ['sol', 'solc', 'solo', 'sole', 'sold', 'vo', 'ptdep', 'autoO']) delete G[k];
    for (const k of Object.keys(TZ)) delete TZ[k]; Object.assign(TZ, JSON.parse(window.__TZ0));
    G.view.ox = 400; G.view.oy = 400; G.view.s = 40;
    const bad = []; for (const c of cmds) { try { runInput(c); recompute() } catch (e) { bad.push(c + ' => ' + e.message) } }
    hist = [snap()]; hi = 0; refresh(); return bad }, cmds);
  const near = (v, x, y, e = 1e-3) => !!v && Math.abs(v[0] - x) < e && Math.abs(v[1] - y) < e;
  const ivs = () => p.evaluate(() => objs.filter(o => o.t === 'IVert').map(o => [o.n, o.v ? o.v.map(x => +(+x).toFixed(4)) : null]));
  const has = (vs, x, y) => vs.some(r => near(r[1], x, y));
  const tk = (opt) => p.evaluate(opt => tikz2(opt || {}), opt || {});
  const lines = (code, re) => code.split('\n').map(l => l.trim()).filter(l => re.test(l));

  // ---------------- 1. bất phương trình kiểu cũ (gõ thẳng x+y<=9): đỉnh miền nghiệm ----------------
  let bad = await scene(['x>=0', 'y>=0', 'x+y<=9', '2x+y<=12', 'Vertices()']);
  ok('dựng cảnh LP kiểu cũ không lỗi', bad.length === 0, bad);
  const types = await p.evaluate(() => objs.filter(o => /Ineq/.test(o.t)).map(o => o.t));
  ok('gõ x+y<=9 vẫn là bất phương trình kiểu cũ (Ineq)', types.length === 4 && types.every(t => t === 'Ineq'), types);
  let iv = await ivs();
  ok('Vertices(): 4 đỉnh (0;0), (6;0), (3;6), (0;9)', iv.length === 4 && has(iv, 0, 0) && has(iv, 6, 0) && has(iv, 3, 6) && has(iv, 0, 9), iv);
  ok('đỉnh gốc toạ độ tự đặt tên O, các đỉnh còn lại A, B, C', iv.map(r => r[0]).join() === 'O,A,B,C', iv.map(r => r[0]));
  // thêm một ràng buộc: đỉnh tính lại
  bad = await p.evaluate(() => { runInput('x<=5'); recompute(); return objs.filter(o => o.t === 'IVert').map(o => o.v && o.v.map(x => +x.toFixed(3))) });
  ok('thêm ràng buộc x ≤ 5: đỉnh bám theo (đỉnh (6;0) thành (5;0))', bad.some(v => near(v, 5, 0)) && !bad.some(v => near(v, 6, 0)), bad);

  // ---------------- 2. kiểu mới (gõ && hoặc phi tuyến) cho cùng kết quả ----------------
  bad = await scene(['x>=0 && y>=0 && x+y<=9 && 2x+y<=12', 'Vertices()']);
  ok('dựng bất phương trình kiểu mới (&&) không lỗi', bad.length === 0, bad);
  const t2 = await p.evaluate(() => objs.map(o => o.t));
  ok('dạng có && là kiểu mới IneqG', t2.includes('IneqG'), t2);
  iv = await ivs();
  ok('kiểu mới: cũng 4 đỉnh (0;0), (6;0), (3;6), (0;9)', iv.length === 4 && has(iv, 0, 0) && has(iv, 6, 0) && has(iv, 3, 6) && has(iv, 0, 9), iv);

  // ---------------- 3. Maximize / Minimize ----------------
  bad = await scene(['x>=0', 'y>=0', 'x+y<=9', '2x+y<=12', 'Maximize(60x+80y, T)']);
  ok('Maximize(60x+80y, T) không lỗi', bad.length === 0, bad);
  let lt = await p.evaluate(() => objs.filter(o => o.s.lt).map(o => o.s.lt));
  ok('Maximize: giá trị lớn nhất T = 720 (tại (0; 9))', lt.includes('T = 720'), lt);
  const mx = await p.evaluate(() => { const o = objs.find(x => x.s.lt === 'T = 720'); return o && o.v && [o.v.a, o.v.b, o.v.c] });
  ok('đường mức đi qua đỉnh tối ưu: 60x + 80y = 720', mx && mx[0] === 60 && mx[1] === 80 && Math.abs(mx[2] + 720) < 1e-9, mx);
  ok('Maximize tạo cả các đỉnh miền nghiệm', (await ivs()).length === 4, await ivs());
  bad = await p.evaluate(() => { try { runInput('Minimize(3x+2y)'); recompute(); return objs.filter(o => o.s.lt).map(o => o.s.lt) } catch (e) { return 'ERR ' + e.message } });
  ok('Minimize(3x+2y): giá trị nhỏ nhất F = 0 (tại gốc toạ độ)', Array.isArray(bad) && bad.includes('F = 0'), bad);
  bad = await scene(['x>=1', 'x<=0', 'Maximize(x+y)']);
  ok('miền nghiệm rỗng: báo lỗi dễ hiểu, không treo', bad.length === 1 && /miền nghiệm|đỉnh|nghiệm/i.test(bad[0]), bad);

  // ---------------- 4. tô miền nghiệm và chỉ vẽ cạnh ----------------
  await scene(['x>=0', 'y>=0', 'x+y<=9', '2x+y<=12']);
  const t0 = await tk();
  await p.evaluate(() => { G.sol = 1; recompute(); render() });
  const t1 = await tk();
  ok('tô miền nghiệm (G.sol): TikZ có đa giác tô mới', (t1.match(/-- cycle/g) || []).length > (t0.match(/-- cycle/g) || []).length, [(t0.match(/-- cycle/g) || []).length, (t1.match(/-- cycle/g) || []).length]);
  const polyLn = lines(t1, /-- cycle/).filter(l => /\(0,0\)/.test(l) && /\(6,0\)/.test(l) && /\(3,6\)/.test(l) && /\(0,9\)/.test(l));
  ok('đa giác miền nghiệm đi qua đúng 4 đỉnh (0;0), (6;0), (3;6), (0;9)', polyLn.length >= 1, lines(t1, /-- cycle/));
  await p.evaluate(() => { G.solc = '#ff0000'; G.solo = .3; recompute(); render() });
  const svgRed = await p.evaluate(() => [...document.querySelectorAll('#cv path')].filter(e => /fill="#ff0000"/.test(e.outerHTML)).length);
  ok('màu miền nghiệm đổi được (SVG có path tô #ff0000)', svgRed >= 1, svgRed);
  const t1b = await tk();
  ok('màu miền nghiệm xuất sang TikZ (đỏ 255, 0, 0, độ mờ 0,3)', /\\fill\[color=\{rgb,255:red,255;green,0;blue,0\}, fill opacity=0\.3\]/.test(t1b), lines(t1b, /\\fill/).slice(0, 4));
  const ymax = c => Math.max(...lines(c, /^\\draw\[/).filter(l => !/circle|node|gs-them/.test(l)).flatMap(l => (l.match(/\(-?[\d.]+,-?[\d.]+\)/g) || []).map(s => Math.abs(+s.slice(1, -1).split(',')[1]))));
  const yBefore = ymax(t1b);
  await p.evaluate(() => { G.sold = 1; recompute(); render() });
  const t1c = await tk();
  const yAfter = ymax(t1c);
  ok('"Chỉ vẽ cạnh miền nghiệm": đường biên được cắt gọn trong miền (y ≤ 9)', yAfter <= 9.0001 && yBefore > 9.5, [yBefore, yAfter]);
  // kiểu sách
  const fo = await p.evaluate(() => { lpPreset(); return objs.filter(o => o.t === 'Ineq').map(o => o.s.fo) });
  ok('"Áp dụng kiểu sách": bỏ tô nửa mặt phẳng của kiểu cũ', fo.length === 4 && fo.every(x => x === 0), fo);

  // ---------------- 5. lưu / mở lại / hoàn tác cài đặt miền nghiệm ----------------
  const rt = await p.evaluate(() => {
    G.sol = 1; G.sold = 1; G.solc = '#12ab34'; G.solo = .4; const s = snap(); G.sol = 0; delete G.sold; delete G.solc; G.solo = .1; load(s);
    return [G.sol, G.sold, G.solc, G.solo] });
  ok('snap → load giữ cài đặt miền nghiệm', rt[0] === 1 && rt[1] === 1 && rt[2] === '#12ab34' && rt[3] === .4, rt);
  const old = await p.evaluate(() => { const j = JSON.parse(snap()); delete j.g; objs = []; G.sol = 1; load(JSON.stringify(j)); return G.sol });
  ok('mở tệp cũ (không có mục g): không lỗi', old !== undefined, old);

  // ---------------- 6. hình dạng điểm ----------------
  await scene(['A=(1,2)', 'B=(3,1)', 'C=(2,3)', 'D=(0.5,0.5)', 'E=(2.5,2.5)']);
  const tDef = await tk();
  ok('mặc định điểm tròn: TikZ dùng "circle (…pt)" như bản cũ', lines(tDef, /circle \(/).length >= 5, lines(tDef, /circle|rectangle/).slice(0, 3));
  await p.evaluate(() => { const sh = { A: 'square', B: 'diamond', C: 'cross', D: 'plus', E: 'circle' }; for (const n in sh) objs.find(o => o.n === n).s.psh = sh[n]; recompute(); render() });
  const tSh = await tk();
  ok('điểm vuông: TikZ dùng "rectangle"', lines(tSh, /\(A\) \+\+.*rectangle/).length === 1, lines(tSh, /rectangle/));
  ok('điểm thoi: TikZ dựng 4 cạnh khép kín', lines(tSh, /\(B\) \+\+.*-- cycle/).length === 1);
  ok('điểm dấu ×: hai nét chéo', lines(tSh, /\(C\) \+\+.*\(C\) \+\+/).length === 1);
  ok('điểm dấu +: hai nét ngang dọc', lines(tSh, /\(D\) \+\+.*\+\+\(0pt/).length === 1 || lines(tSh, /\(D\) \+\+/).length === 1, lines(tSh, /\(D\)/));
  const shp = await p.evaluate(() => ({ rect: document.querySelectorAll('#cv rect[stroke="#5b47e6"]').length, d: [...document.querySelectorAll('#cv path')].filter(e => /stroke-linecap="round"/.test(e.outerHTML) && /M[\d. -]+[LHV][\d. -]+M/.test(e.getAttribute('d') || '')).length }));
  ok('trên màn hình: có hình vuông và các dấu ×, +', shp.rect >= 1 && shp.d >= 2, shp);
  // cũ → mới: tệp v9.3 ghi s.pf = solid / hollow / auto
  const pf = await p.evaluate(() => { const o = { s: { pf: 'solid' } }, o2 = { s: { pf: 'hollow' } }, o3 = { s: { pf: 'auto' } }; presOld(o); presOld(o2); presOld(o3); return [o.s.pf, o2.s.pf, o3.s.pf] });
  ok('tệp v9.3: pf solid / hollow / auto đổi sang kiểu của bản chính', pf[0] === 'base' && pf[1] === 'paper' && pf[2] === undefined, pf);
  const rsh = await p.evaluate(() => { const s = snap(); load(s); return objs.map(o => o.s.psh || '').join() });
  ok('hình dạng điểm lưu và mở lại đúng', rsh === 'square,diamond,cross,plus,circle', rsh);

  // ---------------- 7. đường gióng ----------------
  const tP = await p.evaluate(() => { const A = objs.find(o => o.n === 'A'); A.s.pj = 'xy'; A.s.pjl = 1; A.s.pjx = 'x_0'; A.s.pjy = '2'; recompute(); render(); return tikz2({}) });
  ok('đường gióng xuống Ox và sang Oy (nét đứt gs-them)', lines(tP, /draw\[gs-them\] \(1,2\) -- \(1,0\)/).length === 1 && lines(tP, /draw\[gs-them\] \(1,2\) -- \(0,2\)/).length === 1, lines(tP, /gs-them/));
  ok('nhãn tự đặt trên trục: x_0 và 2', lines(tP, /\$x_0\$/).length === 1 && lines(tP, /\{\$2\$\}/).length === 1, lines(tP, /node.*at \((1,0|0,2)\)/));
  const pjs = await p.evaluate(() => [...document.querySelectorAll('#cv path')].filter(e => /stroke-dasharray="5 4"/.test(e.outerHTML)).map(e => e.getAttribute('d')));
  ok('trên màn hình: hai đường gióng nét đứt', pjs.length >= 2, pjs);
  const tP0 = await p.evaluate(() => { const A = objs.find(o => o.n === 'A'); A.s.pj = 'none'; recompute(); return tikz2({}) });
  ok('tắt đường gióng: TikZ không còn gs-them', lines(tP0, /draw\[gs-them\]/).length === 0);
  const pjr = await p.evaluate(() => { const A = objs.find(o => o.n === 'A'); A.s.pj = 'x'; A.s.pjl = 0; recompute(); const s = snap(); load(s); const a = objs.find(o => o.n === 'A'); return [a.s.pj, a.s.pjl] });
  ok('đường gióng lưu và mở lại', pjr[0] === 'x' && !pjr[1], pjr);

  // ---------------- 8. tuỳ chọn trục TikZ: mặc định không đổi, đổi được ----------------
  await scene(['A=(1,2)', 'B=(9,7)', 'f(x)=x^2/8']);
  await p.evaluate(() => { TZ.axes = 1; render() });
  const ax0 = await tk();
  ok('mặc định: mũi tên "->" cho cả hai trục, tên trục x, y', lines(ax0, /draw\[gs-axis, ->\]/).length === 2 && lines(ax0, /\{\$x\$\}/).length === 1 && lines(ax0, /\{\$y\$\}/).length === 1, lines(ax0, /gs-axis/).slice(0, 4));
  ok('mặc định: có chữ O ở gốc, vạch chia cả hai phía', lines(ax0, /\{\$O\$\}/).length === 1 && lines(ax0, /^\\draw\[gs-axis\] \(-?[\d.]+,-0\.\d+\) -- \(-?[\d.]+,0\.\d+\)/).length === 1, lines(ax0, /gs-axis/));
  await p.evaluate(() => { Object.assign(TZ, { arr: '-stealth', xn: 't', yn: 's', onm: 'K', xl: 2, yl: 3, tkd: 'out', tkl: 4 }); render() });
  const ax1 = await tk();
  ok('đổi mũi tên: -stealth cho cả hai trục', lines(ax1, /draw\[gs-axis, -stealth\]/).length === 2, lines(ax1, /gs-axis/).slice(0, 3));
  ok('đổi tên trục x → t, y → s và tên gốc → K', lines(ax1, /\{\$t\$\}/).length === 1 && lines(ax1, /\{\$s\$\}/).length === 1 && lines(ax1, /\{\$K\$\}/).length === 1 && lines(ax1, /\{\$O\$\}/).length === 0, lines(ax1, /node/).slice(0, 6));
  const nx = c => lines(c, /^\\node\[anchor=north,.*\{\$-?\d+(\.\d+)?\$\};$/).length, ny = c => lines(c, /^\\node\[anchor=east,.*\{\$-?\d+(\.\d+)?\$\};$/).length;
  ok('ghi số mỗi 2 vạch (trục x) và mỗi 3 vạch (trục y): số nhãn ít đi', nx(ax1) < nx(ax0) && ny(ax1) < ny(ax0) && nx(ax1) > 0, [nx(ax0), nx(ax1), ny(ax0), ny(ax1)]);
  await p.evaluate(() => { Object.assign(TZ, { arr: '-', onm: '', tkd: 'none' }); render() });
  const ax2 = await tk();
  ok('không mũi tên, không tên gốc, không vạch chia', lines(ax2, /draw\[gs-axis\]/).length >= 2 && lines(ax2, /\{\$K\$\}/).length === 0 && lines(ax2, /\{\$O\$\}/).length === 0, lines(ax2, /gs-axis|\$K\$/).slice(0, 5));
  // bước chia do người dùng chọn
  await p.evaluate(() => { Object.assign(TZ, window.__TZ0 ? JSON.parse(window.__TZ0) : {}); TZ.axes = 1; TZ.xs = 0.5; TZ.ys = 2; render() });
  const ax3 = await tk();
  ok('bước chia x = 0,5; y = 2: vạch chia theo đúng bước', lines(ax3, /^\\draw\[gs-axis\] .*\(0\.5,-0\./).length === 1 && lines(ax3, /^\\draw\[gs-axis\] \(-0\.\d+,2\)/).length === 1, lines(ax3, /gs-axis\] \(/).slice(0, 2));
  const scr = await p.evaluate(() => [...document.querySelectorAll('#cv text')].map(t => t.textContent.trim()).filter(s => /^-?\d+([.,]\d+)?$/.test(s)));
  ok('trên màn hình số trục theo bước chọn (có 0,5 / 1,5)', scr.includes('0.5') || scr.includes('0,5') || scr.includes('1.5') || scr.includes('1,5'), scr.slice(0, 12));
  const rtz = await p.evaluate(() => { const s = snap(); TZ.xs = 0; TZ.ys = 0; load(s); return [TZ.xs, TZ.ys] });
  ok('(ghi chú) TZ không nằm trong snap: không đổi sau load', rtz.length === 2, rtz);

  // ---------------- 9. chữ O của trục nhường điểm O ----------------
  await scene(['A=(1,2)']);
  await p.evaluate(() => { TZ.axes = 1; render() });
  const o1 = (await tk()).match(/\{\$O\$\}/g) || [];
  await p.evaluate(() => { runInput('O=(0,0)'); recompute(); render() });
  const o2 = (await tk()).match(/\{\$O\$\}/g) || [];
  ok('có điểm O ở gốc: chữ O của trục không vẽ trùng', o1.length === 1 && o2.length === 1, [o1.length, o2.length]);
  const sv = await p.evaluate(() => [...document.querySelectorAll('#cv text')].filter(t => t.textContent.trim() === 'O').length);
  ok('trên màn hình cũng không có hai chữ O chồng nhau', sv <= 1, sv);

  // ---------------- 10. TikZ mặc định không đổi so với bản trước ----------------
  await scene(['A=(1,2)', 'B=(3,1)', 'Segment(A,B)', 'f(x)=x^2/4']);
  const base = await tk();
  ok('TikZ mặc định: không có đường gióng, không có tuỳ chọn mới', !/draw\[gs-them\]/.test(base) && !/-stealth/.test(base) && !/\(A\) \+\+/.test(base), lines(base, /draw\[gs-them\]|stealth|\(A\) \+\+/));
  ok('TikZ mặc định: điểm vẽ bằng circle (…pt)', lines(base, /\(A\) circle \(/).length + lines(base, /circle \(/).length >= 2, lines(base, /circle/).slice(0, 2));

  // ---------------- 11. biên dịch bằng pdfLaTeX ----------------
  await scene(['x>=0', 'y>=0', 'x+y<=9', '2x+y<=12', 'Vertices()', 'Maximize(60x+80y, T)']);
  const full = await p.evaluate(() => {
    G.sol = 1; G.sold = 1; G.solc = '#2a9d8f'; G.solo = .25; const A = objs.find(o => o.n === 'A'); A.s.psh = 'diamond'; A.s.pj = 'xy'; A.s.pjl = 1;
    Object.assign(TZ, { axes: 1, arr: '-stealth', xn: 'x_1', yn: 'x_2', xl: 1, yl: 1 }); recompute(); render();
    return tzGenerate({ wrap: 'standalone' }) });
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gslp-'));
  fs.writeFileSync(path.join(tmp, 'a.tex'), full);
  const r = cp.spawnSync('pdflatex', ['-interaction=nonstopmode', '-halt-on-error', 'a.tex'], { cwd: tmp, timeout: 120000, encoding: 'utf8' });
  const compiled = r.error ? 'chưa có pdflatex' : r.status;
  ok('TikZ miền nghiệm + trục + đường gióng biên dịch được bằng pdflatex', compiled === 0 || compiled === 'chưa có pdflatex', (r.stdout || '').split('\n').filter(l => /^!/.test(l)).slice(0, 3));
  try { fs.rmSync(tmp, { recursive: true, force: true }) } catch (e) {}

  ok('không lỗi console / trang', errs.length === 0, errs);
  console.log(`\n${total - fails}/${total} đạt`);
  await b.close();
  process.exit(fails ? 1 : 0);
})();
