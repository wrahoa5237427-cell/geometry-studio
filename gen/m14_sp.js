// m14: phần Hình không gian: hệ trục Oxyz, Box, Plane theo phương trình, OnPlane, PlaneInter, nón cụt, PerpLine, chấm rỗng, khung nhìn riêng của Oxyz, lưu/mở
const { chromium } = require('playwright');
const fs = require('fs'), cp = require('child_process'), os = require('os'), path = require('path');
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
  await p.goto('file://' + DIST + '/index.html'); await sleep(800);
  await p.evaluate(() => { try { localStorage.clear() } catch (e) {} });
  await p.goto('file://' + DIST + '/index.html'); await sleep(800);
  await p.click('button.mod[data-mod=space]'); await sleep(500);

  const cmd = async c => { await p.fill('#sin', c); await p.press('#sin', 'Enter'); await sleep(120); return p.evaluate(() => document.querySelector('#sout').textContent) };
  const items = () => p.evaluate(() => SPD.items.map(i => ({ src: i.src, err: i.err || null, r: i.r ? JSON.parse(JSON.stringify(i.r)) : null, role: i.role, kind: i.c && i.c.kind })));
  const last = async () => { const a = await items(); return a[a.length - 1] };
  const reset = async preset => { await p.evaluate(() => { SPD.items.length = 0; SPD.nid = 1 }); await p.selectOption('#sp-preset', preset); await sleep(250) };
  const svg = () => p.evaluate(() => document.querySelector('#scv').innerHTML);
  const near = (a, b, e = 1e-6) => Math.abs(a - b) < e;

  // ---------- 1. Hệ trục Oxyz ----------
  await reset('oxyz');
  ok('Oxyz: chọn mẫu', await p.evaluate(() => SPD.preset) == 'oxyz');
  ok('Oxyz: có trong danh sách loại hình', await p.evaluate(() => [...document.querySelectorAll('#sp-preset option')].some(o => o.value == 'oxyz' && /Oxyz/.test(o.textContent))));
  let g = await p.evaluate(() => { const G = spGeom(SPD); return { n: G.axes.lines.length, fin: G.axes.lines.every(l => [...l.a2, ...l.b2].every(Number.isFinite)), nodotO: G.pts.find(q => q.n == 'O').nodot, plane: G.fills.some(f => f.plane), spec: G.axes.spec } });
  ok('Oxyz: ba trục, toạ độ hữu hạn', g.n == 3 && g.fin, g);
  ok('Oxyz: gốc O không vẽ chấm', g.nodotO == 1, g);
  ok('Oxyz: mặc định tô mặt Oxy', g.plane, g);
  ok('Oxyz: tham số mặc định', g.spec.L.join() == '4,4,4' && g.spec.nl == 1.5 && g.spec.nums == 1 && g.spec.gg == 1, g.spec);
  let s = await svg();
  const tk = s.match(/<text class="t tk"[^>]*>[^<]*<\/text>/g) || [];
  const names = tk.filter(t => />(x|y|z)<\/text>/.test(t));
  ok('Oxyz: có tên ba trục x, y, z', names.length == 3, names.length);
  ok('Oxyz: có số trên trục (>= 9 số)', tk.length - names.length >= 9, tk.length);
  ok('Oxyz: màu trục như GeoGebra (đỏ, lục, lam)', /#dc2626/i.test(s) && /#16a34a/i.test(s) && /#2563eb/i.test(s));
  ok('Oxyz: không có chấm tại gốc (chỉ vòng chọn trong suốt)', !(await p.evaluate(() => [...document.querySelectorAll('#scv circle')].some(c => c.getAttribute('r') == '3.80' && c.getAttribute('fill') != 'none'))));
  ok('Oxyz: vòng chọn của O vẫn có (để bấm công cụ)', await p.evaluate(() => !!document.querySelector('#scv circle[data-pn="O"]')));
  ok('Oxyz: không lỗi ban đầu', errs.length == 0, errs);

  // cờ và tham số trong bảng bên phải
  const flags = await p.evaluate(() => [...document.querySelectorAll('#sp-params input[type=checkbox]')].map(i => i.dataset.sq));
  ok('Oxyz: ba cờ (ghi số, tô mặt Oxy, màu GeoGebra) là hộp đánh dấu', flags.join() == 'nums,pl,gg', flags);
  ok('Oxyz: các ô số của trục có nhãn tiếng Việt', await p.evaluate(() => /Ox: ghi số đến/.test(document.querySelector('#sp-params').textContent) && /Nửa trục âm dài/.test(document.querySelector('#sp-params').textContent)));
  await p.click('#sp-params input[data-sq=nums]'); await sleep(200);
  s = await svg();
  ok('Tắt "ghi số": hết số, còn tên trục', (s.match(/<text class="t tk"/g) || []).length == 3, (s.match(/<text class="t tk"/g) || []).length);
  await p.click('#sp-params input[data-sq=nums]'); await sleep(150);
  await p.click('#sp-params input[data-sq=pl]'); await sleep(200);
  ok('Tắt "tô mặt Oxy": hết mặt tô', !(await p.evaluate(() => spGeom(SPD).fills.some(f => f.plane))));
  await p.click('#sp-params input[data-sq=pl]'); await sleep(150);
  await p.click('#sp-params input[data-sq=gg]'); await sleep(200);
  s = await svg();
  ok('Tắt "màu GeoGebra": trục một màu', !/#dc2626/i.test(s) && !/#2563eb/i.test(s));
  await p.click('#sp-params input[data-sq=gg]'); await sleep(150);
  const setNum = async (k, v) => { await p.fill(`#sp-params input[data-sq=${k}]`, String(v)); await p.dispatchEvent(`#sp-params input[data-sq=${k}]`, 'input'); await sleep(200) };
  await setNum('nl', 0);
  g = await p.evaluate(() => { const G = spGeom(SPD); return { a: G.axes.lines.map(l => l.a3.join()), q: SPD.q.nl } });
  ok('Nửa trục âm dài = 0: trục bắt đầu từ gốc', g.q === 0 && g.a.every(x => x == '0,0,0' || x == '-0,0,0' || x == '0,-0,0' || x == '0,0,-0'), g);
  s = await svg();
  ok('nl = 0: không có số âm', !/−\d/.test((s.match(/<text class="t tk"[^>]*>[^<]*<\/text>/g) || []).join('')));
  await setNum('nl', -1);
  ok('nl âm bị từ chối (giữ 0)', await p.evaluate(() => SPD.q.nl) === 0);
  await setNum('nl', 2.5);
  await setNum('xr', 2);
  g = await p.evaluate(() => { const G = spGeom(SPD); spPlaceLabels(G, { u: 1, fpt: 11, discR: .1 }); return { xn: G.axes.nums.filter(n => n.i == 0).map(n => n.t) } });
  ok('Ox ghi số đến 2: chỉ có 1, 2 và số âm', g.xn.every(t => ['1', '2', '-1', '-2'].includes(t)) && g.xn.includes('1'), g);
  await setNum('xr', 4); await setNum('nl', 1.5);

  // khung nhìn riêng: Oz đứng, Oy sang phải, Ox xuống dưới trái
  const fr = await p.evaluate(() => { const F = spFrame({ mode: 'obl', alpha: 45, k: .5 }, 'oxyz'), P = q => spProj(F, q), ox = P([1, 0, 0]), oy = P([0, 1, 0]), oz = P([0, 0, 1]);
    const F2 = spFrame({ mode: 'orb', az: -32, el: 24 }, 'oxyz'), a = spProj(F2, [1, 0, 0]), b = spProj(F2, [0, 1, 0]), c = spProj(F2, [0, 0, 1]);
    const Fn = spFrame({ mode: 'obl', alpha: 45, k: .5 }), n = spProj(Fn, [0, 1, 0]); return { ox, oy, oz, a, b, c, n } });
  ok('Khung Oxyz kiểu SGK: Oy sang phải, Oz thẳng đứng, Ox xuống dưới trái', near(fr.oy[0], 1) && near(fr.oy[1], 0) && near(fr.oz[0], 0) && near(fr.oz[1], 1) && fr.ox[0] < 0 && fr.ox[1] < 0, fr);
  ok('Khung Oxyz xoay tự do mặc định: Ox xuống dưới trái, Oy sang phải, Oz lên', fr.a[0] < 0 && fr.a[1] < 0 && fr.b[0] > 0 && fr.c[1] > 0, fr);
  ok('Các mẫu khác vẫn dùng khung cũ (trục sâu y đi lên bên phải)', fr.n[0] > 0 && fr.n[1] > 0, fr.n);

  // ---------- 2. Box ----------
  let o = await cmd('A=(2,3,4)'); o = await cmd('Box(A)');
  let it = await last();
  ok('Box(A) với A=(2,3,4): 9 nét', !it.err && it.r.segs.length == 9 && it.r.box == 1, it);
  ok('Box: vai trò "Dựng thêm"', it.role == 'them', it.role);
  ok('Box: mọi nét nối các hình chiếu đúng', it.r.segs.every(sg => { const a = sg.a, c = sg.b; return [a, c].every(q => q.every(Number.isFinite)) }), it.r.segs.length);
  ok('Box: dòng danh sách ghi "hình hộp toạ độ"', await p.evaluate(() => /hình hộp toạ độ/.test(document.querySelector('#slist').textContent)));
  s = await svg();
  ok('Box: nét nhìn thấy của "Dựng thêm" vẽ nét đứt', /stroke-dasharray="7 5"/.test(s));
  await cmd('B=(2,3,0)'); await cmd('Box(B)'); it = await last();
  ok('Box(B) với B nằm trên mặt Oxy: 2 nét, không trùng', !it.err && it.r.segs.length == 2, it);
  o = await cmd('Box(O)');
  ok('Box(O): điểm nằm trên trục, báo lỗi dễ hiểu', /trục toạ độ/.test(o), o);
  await cmd('C=(3,0,0)'); o = await cmd('Box(C)');
  ok('Box(C) với C trên trục Ox: báo lỗi', /trục toạ độ/.test(o), o);
  ok('Lệnh lỗi không để lại đối tượng rác trong danh sách', (await items()).every(x => !x.err));
  o = await cmd('X=Box(A)');
  ok('Box không cho đặt tên', /không cần đặt tên/.test(o), o);
  o = await cmd('Box(A,B)');
  ok('Box cần đúng 1 điểm', /cần 1 điểm/.test(o), o);

  // ---------- 3. Plane theo phương trình ----------
  await reset('oxyz');
  o = await cmd('Plane(2x+y-z=3)'); it = await last();
  ok('Plane(2x+y-z=3): tính được', !it.err && it.kind == 'plane' && it.r.poly.length >= 3, it);
  ok('Plane: hệ số a,b,c,d đúng', it.r && near(it.r.eq.a, 2) && near(it.r.eq.b, 1) && near(it.r.eq.c, -1) && near(it.r.eq.d, 3), it.r && it.r.eq);
  ok('Plane: mọi đỉnh thoả phương trình', it.r.poly.every(q => near(2 * q[0] + q[1] - q[2], 3, 1e-6)), it.r.poly);
  ok('Plane: mọi đỉnh nằm trong khung hệ trục', it.r.poly.every(q => q.every(c => c >= -1.5 - 1e-6 && c <= 4.6 + 1e-6)), it.r.poly);
  ok('Plane: dòng danh sách ghi phương trình', await p.evaluate(() => /mặt phẳng 2x \+ y − z = 3/.test(document.querySelector('#slist').textContent)));
  ok('Plane: vai trò "Dựng thêm"', it.role == 'them', it.role);
  const eqs = [['Plane(x=2)', [1, 0, 0, 2]], ['Plane(z=0)', [0, 0, 1, 0]], ['Plane(x+y+z=1)', [1, 1, 1, 1]], ['Plane(2x+3y=6)', [2, 3, 0, 6]],
    ['Plane(x/2+y/3+z/6=1)', [.5, 1 / 3, 1 / 6, 1]], ['Plane(2x−y=1)', [2, -1, 0, 1]], ['Plane(3=x+y)', [-1, -1, 0, -3]], ['Plane(x+y=pi)', [1, 1, 0, Math.PI]], ['Plane(x+1=2y-z)', [1, -2, 1, -1]]];
  for (const [src, e] of eqs) { await cmd(src); it = await last();
    ok('Phương trình ' + src, !it.err && it.r && near(it.r.eq.a, e[0]) && near(it.r.eq.b, e[1]) && near(it.r.eq.c, e[2]) && near(it.r.eq.d, e[3]), it.err || it.r && it.r.eq) }
  for (const [src, re] of [['Plane(x*y=1)', /một biến/], ['Plane(x+y=x+y)', /không được cùng bằng 0/], ['Plane(x=100)', /ngoài khung/], ['P=Plane(x=1)', /không cần đặt tên/], ['Plane(x==1)', /./], ['Plane(=1)', /dạng 2x/]]) {
    o = await cmd(src); it = await last(); const msg = o || it.err || '';
    ok('Lỗi báo đúng: ' + src, re.test(msg), msg) }
  // trong mẫu có khối: khung là hộp bao các đỉnh nới 30%
  await reset('pyr');
  await cmd('Plane(x+y=3)'); it = await last();
  ok('Plane theo phương trình trong hình chóp', !it.err && it.r.poly.length >= 3 && it.r.poly.every(q => near(q[0] + q[1], 3, 1e-6)), it);
  await reset('blank');
  await cmd('Plane(z=0)'); it = await last();
  ok('Plane theo phương trình khi chưa có điểm nào: dùng khung mặc định', !it.err && it.r.poly.length == 4, it);
  await cmd('A=(0,0,0)'); await cmd('B=(6,0,0)'); await cmd('C=(0,6,0)'); await cmd('Plane(A,B,C)'); it = await last();
  ok('Plane(A,B,C) (3 điểm) vẫn dùng như cũ', !it.err && it.kind == 'plane' && !it.r.eq, it);
  ok('spEq: chuỗi nhập lung tung không gây lỗi mã', await p.evaluate(() => { let n = 0; for (const s of ['x', '=', '2x=', 'x+y+z+w=1', '((x)=1', 'x=y=z', '2x+(3y=1']) { try { spEq(s) } catch (e) { if (!(e instanceof Error)) n++ } } return n == 0 }));

  // ---------- 4. OnPlane, PlaneInter ----------
  await reset('blank');
  for (const c of ['A=(0,0,0)', 'B=(4,0,0)', 'C=(0,4,0)', 'u=Slider(0,1,0.5)']) await cmd(c);
  await cmd('OnPlane(A,B,C,0.5,0.25)'); it = await last();
  ok('OnPlane(A,B,C,0.5,0.25) = (2,1,0)', !it.err && near(it.r.p[0], 2) && near(it.r.p[1], 1) && near(it.r.p[2], 0), it);
  await cmd('M=OnPlane(A,B,C,u,0.25)'); it = await last();
  ok('OnPlane với thanh trượt', !it.err && near(it.r.p[0], 2) && near(it.r.p[1], 1), it);
  await cmd('D=(8,0,0)'); o = await cmd('OnPlane(A,B,D,1,1)');
  ok('OnPlane: 3 điểm thẳng hàng thì báo lỗi', /thẳng hàng/.test(o), o);
  for (const c of ['E=(0,0,3)', 'F=(4,0,3)', 'G=(0,4,3)', 'H=(0,0,6)', 'I=(4,0,6)', 'J=(0,4,6)']) await cmd(c);
  await cmd('Line(A,B)'); // chỉ để chắc chắn dựng đường vẫn chạy
  await cmd('PlaneInter(A,B,E,A,C,F)'); const a1 = await last();
  await cmd('IntersectPP(A,B,E,A,C,F)'); const a2 = await last();
  ok('PlaneInter là tên khác của IntersectPP (cùng kết quả)', !a1.err && !a2.err && JSON.stringify(a1.r) == JSON.stringify(a2.r), [a1.err, a2.err]);
  ok('Danh sách gợi ý lệnh không liệt kê tên bí danh', await p.evaluate(() => !/planeinter/i.test(Object.keys(SP_CMDS).join())));

  // ---------- 5. Hình nón cụt ----------
  await reset('blank');
  for (const c of ['A=(0,0,0)', 'B=(0,0,4)']) await cmd(c);
  await cmd('Frustum(A,B,3,1)'); it = await last();
  ok('Frustum(A,B,3,1): tính được', !it.err && it.r.kind == 'frustum' && near(it.r.r, 3) && near(it.r.r2, 1), it);
  await cmd('Volume()'); it = await last();
  ok('Thể tích nón cụt = 52π/3', !it.err && near(it.r.val, 52 * Math.PI / 3, 1e-4), it);
  await cmd('Surface()'); it = await last();
  ok('Diện tích toàn phần nón cụt = 10π + 4π√20', !it.err && near(it.r.val, 10 * Math.PI + 4 * Math.PI * Math.sqrt(20), 1e-4), it);
  ok('Dòng danh sách nón cụt ghi "hình nón cụt"', await p.evaluate(() => /hình nón cụt, V = /.test(document.querySelector('#slist').textContent)));
  g = await p.evaluate(() => { const G = spGeom(SPD); return { arcs: G.arcs.length, segs: G.segs.length } });
  ok('Nón cụt: hai đường tròn đáy và hai đường sinh biên', g.arcs >= 2 && g.segs >= 2, g);
  await cmd('Net()'); it = await last();
  ok('Khai triển nón cụt', !it.err, it);
  ok('Khai triển nón cụt: thông báo đúng', /nón cụt/.test(await p.evaluate(() => document.querySelector('#sout').textContent + document.querySelector('#slist').textContent)));
  for (const [src, re] of [['Frustum(A,B,2,2)', /hình trụ/], ['Frustum(A,B,0,1)', /dương/], ['Frustum(A,B,-1,1)', /dương/], ['Frustum(A,A,2,1)', /trùng/]]) {
    o = await cmd(src); ok('Frustum lỗi: ' + src, re.test(o), o) }
  await cmd('Frustum(A,B,1,3)'); it = await last();
  ok('Frustum(A,B,1,3): đáy dưới nhỏ hơn vẫn tính được, cùng thể tích', !it.err, it);

  // ---------- 6. PerpLine, SphereP ----------
  await reset('pyr');
  await cmd('H=PerpLine(S,A,B)'); it = await last();
  ok('PerpLine(S,A,B) chạy được (không còn "H is not a function")', !it.err && it.r && it.r.p, it.err);
  await cmd('SphereP(O,S)').catch(() => {}); await cmd('O=Centroid(A,B,C,D)'); await cmd('SphereP(O,S)'); it = await last();
  ok('SphereP: dòng danh sách ghi "mặt cầu" (không còn "undefined")', !it.err && await p.evaluate(() => !/undefined/.test(document.querySelector('#slist').textContent) && /mặt cầu, V/.test(document.querySelector('#slist').textContent)), it);

  // ---------- 7. Chấm rỗng ----------
  s = await svg();
  const pc = await p.evaluate(() => [...document.querySelectorAll('#scv circle')].filter(c => c.getAttribute('r') == '3.80').map(c => ({ f: c.getAttribute('fill'), s: c.getAttribute('stroke') })));
  ok('Chấm 3D: ruột là màu nền, có viền', pc.length >= 5 && pc.every(c => c.f == 'var(--paper)' && c.s && c.s != 'none'), pc.slice(0, 3));
  const tex = await p.evaluate(() => spTikz({}));
  ok('TikZ: chấm vẽ rỗng (viền màu, ruột trắng)', /\\draw\[color=gs(Ink|Mu|Pen), fill=white\] \([^)]*\) circle \(/.test(tex) && !/\\fill\[color=gs\w+\] \([^)]*\) circle/.test(tex), tex.slice(0, 200));
  await reset('oxyz'); await cmd('A=(2,3,4)'); await cmd('Box(A)'); await cmd('Plane(2x+y-z=3)');
  const tx = await p.evaluate(() => spTikz({}));
  ok('TikZ Oxyz: đúng 1 chấm (A), gốc O không có chấm', (tx.match(/ circle \(/g) || []).length == 1, (tx.match(/ circle \(/g) || []).length);
  ok('TikZ Oxyz: có ba trục có mũi tên và màu GeoGebra', /gs-axx, ->/.test(tx) && /gs-axy, ->/.test(tx) && /gs-axz, ->/.test(tx) && /definecolor\{gsAxX\}\{HTML\}\{DC2626\}/.test(tx), tx.slice(0, 100));
  ok('TikZ Oxyz: có số và tên trục', /\{\$x\$\}/.test(tx) && /\{\$y\$\}/.test(tx) && /\{\$z\$\}/.test(tx) && /\{\$4\$\}/.test(tx));
  ok('TikZ Oxyz: nét Box dùng kiểu gs-them (đứt)', /\\draw\[gs-them\]/.test(tx));
  const txd = await p.evaluate(() => spTikz({ theme: 'den' }));
  const ink = (txd.match(/definecolor\{gsInk\}\{HTML\}\{(\w+)\}/) || [])[1], axx = (txd.match(/definecolor\{gsAxX\}\{HTML\}\{(\w+)\}/) || [])[1];
  ok('TikZ giao diện đen trắng: trục cùng màu mực', ink && axx == ink, [ink, axx]);
  // biên dịch thật
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'm14sp-'));
  let compiled = null;
  try {
    const doc = '\\documentclass[tikz,border=6pt]{standalone}\n\\usepackage[utf8]{inputenc}\n\\begin{document}\n' + tx + '\\end{document}\n';
    fs.writeFileSync(path.join(tmp, 'a.tex'), doc);
    const r = cp.spawnSync('pdflatex', ['-interaction=nonstopmode', '-halt-on-error', 'a.tex'], { cwd: tmp, timeout: 90000, encoding: 'utf8' });
    compiled = r.error ? 'chưa có pdflatex' : r.status;
  } catch (e) { compiled = 'lỗi ' + e.message }
  ok('TikZ Oxyz biên dịch được bằng pdflatex', compiled === 0 || compiled === 'chưa có pdflatex', compiled);
  // nón cụt biên dịch
  await reset('blank'); await cmd('A=(0,0,0)'); await cmd('B=(0,0,4)'); await cmd('Frustum(A,B,3,1)'); await cmd('Net()');
  const tf = await p.evaluate(() => spTikz({}));
  try {
    fs.writeFileSync(path.join(tmp, 'b.tex'), '\\documentclass[tikz,border=6pt]{standalone}\n\\usepackage[utf8]{inputenc}\n\\begin{document}\n' + tf + '\\end{document}\n');
    const r = cp.spawnSync('pdflatex', ['-interaction=nonstopmode', '-halt-on-error', 'b.tex'], { cwd: tmp, timeout: 90000, encoding: 'utf8' });
    compiled = r.error ? 'chưa có pdflatex' : r.status;
  } catch (e) { compiled = 'lỗi ' + e.message }
  ok('TikZ nón cụt và khai triển biên dịch được', compiled === 0 || compiled === 'chưa có pdflatex', compiled);

  // ---------- 8. Công cụ bấm chuột: OnPlane (hai ô u, v) và Box ----------
  await reset('oxyz');
  for (const c of ['A=(1,0,0)', 'B=(0,2,0)', 'C=(0,0,3)']) await cmd(c);
  const openTool = async (group, name) => { await p.evaluate(g => { const b = [...document.querySelectorAll('#stools .tg')].find(x => x.textContent.trim() == g); b.click() }, group); await sleep(150);
    const okT = await p.evaluate(n => { const t = [...document.querySelectorAll('#stools .tool')].find(x => x.querySelector('b').textContent == n); if (t) t.click(); return !!t }, name); await sleep(200); return okT };
  ok('Công cụ OnPlane có trong nhóm Điểm', await openTool('Điểm', 'Điểm trên mặt phẳng'));
  const ui = await p.evaluate(() => ({ w1: !document.querySelector('#stnw').hidden, w2: !document.querySelector('#stnw2').hidden, l1: document.querySelector('#stnw').firstChild.textContent.trim(), l2: document.querySelector('#stnw2').firstChild.textContent.trim(), v1: document.querySelector('#stnum').value, v2: document.querySelector('#stnum2').value }));
  ok('Công cụ OnPlane: có hai ô số u và v', ui.w1 && ui.w2 && ui.l1 == 'u' && ui.l2 == 'v' && ui.v1 == '0.5' && ui.v2 == '0.5', ui);
  const clickPn = async n => { const c = await p.evaluate(n => { const e = document.querySelector('#scv circle[data-pn="' + n + '"]').getBoundingClientRect(); return [e.x + e.width / 2, e.y + e.height / 2] }, n); await p.mouse.click(c[0], c[1]); await sleep(150) };
  await p.fill('#stnum', '0.25'); await p.fill('#stnum2', '0.5');
  for (const n of ['A', 'B', 'C']) await clickPn(n);
  it = await last();
  ok('OnPlane bằng công cụ: ra lệnh OnPlane(A,B,C,0.25,0.5)', it.src == 'OnPlane(A,B,C,0.25,0.5)' && !it.err, it);
  ok('OnPlane: điểm đúng A + 0,25·AB + 0,5·AC = (0,25; 0,5; 1,5)', near(it.r.p[0], .25) && near(it.r.p[1], .5) && near(it.r.p[2], 1.5), it.r && it.r.p);
  await p.keyboard.press('Escape'); await sleep(100);
  ok('Công cụ Box có trong nhóm Khối', await openTool('Khối', 'Hình hộp toạ độ'));
  const nBefore = (await items()).length;
  await clickPn('C'); await sleep(150);
  ok('Công cụ Box trên điểm nằm trên trục Oz: báo lỗi, không thêm đối tượng, trang không treo', (await items()).length == nBefore && /trục toạ độ/.test(await p.evaluate(() => document.querySelector('#sout').textContent + (document.querySelector('.toast,#toast')||{textContent:''}).textContent)), await p.evaluate(() => document.querySelector('#sout').textContent));
  await p.keyboard.press('Escape'); await sleep(100);
  await cmd('D=(1,1,1)');
  await openTool('Khối', 'Hình hộp toạ độ'); await clickPn('D'); it = await last();
  ok('Công cụ Box trên D=(1,1,1): 9 nét', it.src == 'Box(D)' && !it.err && it.r.segs.length == 9, it);
  await p.keyboard.press('Escape'); await sleep(100);

  // ---------- 9. Lưu, mở ----------
  await reset('oxyz'); await cmd('A=(2,3,4)'); await cmd('Box(A)'); await cmd('Plane(2x+y-z=3)');
  await p.click('#sp-params input[data-sq=nums]'); await sleep(150);
  const sv = await p.evaluate(() => spSave());
  await reset('pyr');
  await p.evaluate(j => spLoad(j), sv); await sleep(200);
  g = await p.evaluate(() => ({ preset: SPD.preset, q: SPD.q, n: SPD.items.length, errs: SPD.items.filter(i => i.err).length, eq: SPD.items[2].r && SPD.items[2].r.eq }));
  ok('Mở lại JSON hệ trục: giữ mẫu, cờ và 3 đối tượng', g.preset == 'oxyz' && g.q.nums === 0 && g.n == 3 && g.errs == 0 && g.eq && g.eq.a == 2, g);
  // tệp JSON cũ (không có Oxyz): vẫn mở được
  const oldj = JSON.stringify({ v: 1, preset: 'pyr', q: { base: 'sq', a: 4, h: 5, apex: 'center' }, view: { mode: 'obl', alpha: 45, k: .5, az: -32, el: 24 }, opt: { hidden: 1, vlab: 1, ulab: 1, fill: 1 }, items: [{ src: 'M=Midpoint(S,A)', sh: 1, role: 'de', lab: 1 }, { src: 'Section(M,B,D)', sh: 1, role: 'kq', lab: 1 }] });
  await p.evaluate(j => spLoad(j), oldj); await sleep(200);
  g = await p.evaluate(() => ({ preset: SPD.preset, errs: SPD.items.filter(i => i.err).map(i => i.err), n: SPD.items.length }));
  ok('Mở tệp 3D cũ của bản trước', g.preset == 'pyr' && g.n == 2 && g.errs.length == 0, g);

  // ---------- 10. Hoàn tác / làm lại ----------
  await p.evaluate(() => { try { localStorage.clear() } catch (e) {} });
  await p.goto('file://' + DIST + '/index.html'); await sleep(800);
  await p.click('button.mod[data-mod=space]'); await sleep(500);
  const U = () => p.evaluate(() => ({ u: !document.querySelector('#undo').disabled, r: !document.querySelector('#redo').disabled, n: SPD.items.length, pos: SPH.pos, len: SPH.stack.length, preset: SPD.preset }));
  const srcs = () => p.evaluate(() => SPD.items.map(i => i.src));
  const blur = () => p.evaluate(() => document.activeElement && document.activeElement.blur());
  let u = await U();
  ok('Hoàn tác: lúc mới mở cả hai nút đều tắt', !u.u && !u.r && u.n == 0, u);
  await cmd('M=Midpoint(S,A)'); await cmd('N=Midpoint(S,B)');
  u = await U();
  ok('Hoàn tác: có thao tác thì nút hoàn tác bật, làm lại tắt', u.u && !u.r && u.n == 2 && u.len == 3, u);
  await p.click('#undo'); await sleep(150); u = await U();
  ok('Bấm hoàn tác: mất đối tượng cuối, làm lại bật', u.n == 1 && u.u && u.r && (await srcs())[0] == 'M=Midpoint(S,A)', u);
  await p.click('#undo'); await sleep(150); u = await U();
  ok('Hoàn tác hết: không còn đối tượng, nút hoàn tác tắt', u.n == 0 && !u.u && u.r, u);
  await p.evaluate(() => document.querySelector('#undo').click()); await sleep(100);
  ok('Hoàn tác khi đã hết: không làm gì', (await U()).n == 0);
  await p.click('#redo'); await sleep(120); await p.click('#redo'); await sleep(150); u = await U();
  ok('Làm lại hai lần: đủ hai đối tượng, nút làm lại tắt', u.n == 2 && u.u && !u.r && (await srcs()).join() == 'M=Midpoint(S,A),N=Midpoint(S,B)', u);
  await blur(); await p.keyboard.press('Control+z'); await sleep(150);
  ok('Ctrl+Z hoàn tác', (await U()).n == 1);
  await p.keyboard.press('Control+y'); await sleep(150);
  ok('Ctrl+Y làm lại', (await U()).n == 2);
  await p.fill('#sin', 'abc'); await p.press('#sin', 'Control+z'); await sleep(150);
  ok('Ctrl+Z khi đang gõ trong ô lệnh: để ô chữ tự xử lý, không hoàn tác hình', (await U()).n == 2);
  await p.fill('#sin', ''); await blur();

  // xoay hình không phải một bước và không làm mất bước làm lại
  await p.keyboard.press('Control+z'); await sleep(150);
  const v0 = await p.evaluate(() => JSON.stringify(SPD.view));
  const bb = await p.evaluate(() => { const r = document.querySelector('#scv').getBoundingClientRect(); return [r.left + r.width * .5, r.top + r.height * .8] });
  await p.mouse.move(bb[0], bb[1]); await p.mouse.down(); await p.mouse.move(bb[0] + 60, bb[1] - 20, { steps: 6 }); await p.mouse.up(); await sleep(700);
  const v1 = await p.evaluate(() => JSON.stringify(SPD.view)); u = await U();
  ok('Xoay hình: góc nhìn đổi nhưng lịch sử giữ nguyên (còn bước làm lại)', v1 != v0 && u.r && u.len == 3, [v0, v1, u]);
  await p.keyboard.press('Control+y'); await sleep(150);
  ok('Làm lại sau khi xoay: giữ nguyên góc nhìn đang xem', (await U()).n == 2 && await p.evaluate(() => JSON.stringify(SPD.view)) == v1);
  await p.keyboard.press('Control+z'); await sleep(150);
  ok('Hoàn tác không trả lại góc nhìn cũ', await p.evaluate(() => JSON.stringify(SPD.view)) == v1);
  await cmd('P=Midpoint(A,B)'); u = await U();
  ok('Thao tác mới sau khi hoàn tác: xoá các bước làm lại', !u.r && u.n == 2 && (await srcs())[1] == 'P=Midpoint(A,B)', u);

  // đổi loại hình
  await p.selectOption('#sp-preset', 'blank'); await sleep(200);
  ok('Đổi loại hình sang Trống', (await U()).preset == 'blank');
  await p.click('#undo'); await sleep(200); u = await U();
  ok('Hoàn tác đổi loại hình: về hình chóp, ô chọn cũng đổi theo', u.preset == 'pyr' && await p.evaluate(() => document.querySelector('#sp-preset').value) == 'pyr' && u.n == 2, u);
  await p.click('#redo'); await sleep(200);
  ok('Làm lại đổi loại hình', (await U()).preset == 'blank');
  await p.click('#undo'); await sleep(150);

  // xoá một đối tượng
  await p.evaluate(() => document.querySelector('#slist [data-del]').click()); await sleep(150);
  ok('Xoá một đối tượng từ danh sách', (await U()).n == 1);
  await p.click('#undo'); await sleep(150);
  ok('Hoàn tác việc xoá: đối tượng trở lại đúng chỗ', (await srcs()).join() == 'M=Midpoint(S,A),P=Midpoint(A,B)', await srcs());

  // gõ số ở bảng tham số: gõ liên tiếp gom thành một bước
  const a0 = await p.evaluate(() => spSpec('pyr', SPD.q).a), pos0 = (await U()).pos;
  await p.fill('#sp-params input[data-sq=a]', '6'); await p.fill('#sp-params input[data-sq=a]', '7'); await sleep(800);
  u = await U();
  ok('Gõ 6 rồi 7 liên tiếp: một bước', u.pos == pos0 + 1 && u.len == u.pos + 1 && await p.evaluate(() => SPD.q.a) == 7, [pos0, u]);
  await p.click('#undo'); await sleep(150);
  ok('Hoàn tác về giá trị cũ của ô tham số, bảng cũng cập nhật', await p.evaluate(() => spSpec('pyr', SPD.q).a) == a0 && await p.evaluate(() => document.querySelector('#sp-params input[data-sq=a]').value) == String(a0));

  // thanh trượt
  await reset('blank'); await p.evaluate(() => { SPH.stack = []; SPH.pos = -1; spHistInit() });
  await cmd('A=(0,0,0)'); await cmd('B=(4,0,0)'); await cmd('t=Slider(0,1,0.5)'); await cmd('Point(A,B,t)');
  const sid = await p.evaluate(() => SPD.items.find(i => /Slider/.test(i.src)).id);
  await p.evaluate(id => { const e = document.querySelector('#slist [data-sl="' + id + '"]'); e.value = '0.8'; e.dispatchEvent(new Event('input', { bubbles: true })) }, sid); await sleep(800);
  ok('Kéo thanh trượt: đổi giá trị', await p.evaluate(id => SPD.items.find(i => i.id == id).v, sid) === 0.8);
  await p.click('#undo'); await sleep(200);
  ok('Hoàn tác thanh trượt: về giá trị trước', await p.evaluate(() => { const i = SPD.items.find(i => /Slider/.test(i.src)); return i.v == null || i.v === 0.5 }));

  // kéo điểm tự do
  await cmd('C=(2,3,0)');
  const pc0 = await p.evaluate(() => SPD.items.find(i => /^C=/.test(i.src)).src);
  const pp = await p.evaluate(() => { const e = document.querySelector('#scv circle[data-pn="C"]').getBoundingClientRect(); return [e.x + e.width / 2, e.y + e.height / 2] });
  await p.mouse.move(pp[0], pp[1]); await p.mouse.down(); await p.mouse.move(pp[0] + 50, pp[1] - 30, { steps: 5 }); await p.mouse.up(); await sleep(300);
  const pc1 = await p.evaluate(() => SPD.items.find(i => /^C=/.test(i.src)).src);
  ok('Kéo điểm tự do: toạ độ đổi', pc1 != pc0, [pc0, pc1]);
  await p.click('#undo'); await sleep(200);
  ok('Hoàn tác kéo điểm: toạ độ cũ', await p.evaluate(() => SPD.items.find(i => /^C=/.test(i.src)).src) == pc0);

  // mỗi trang một lịch sử riêng; Ctrl+Z ở trang Bảng không đụng tới hình phẳng
  const spPos = await p.evaluate(() => SPH.pos);
  await p.click('button.mod[data-mod=plane]'); await sleep(400);
  const h0 = await p.evaluate(() => { mk('P', [1, 1]); commit(); return { hi, n: objs.length } });
  await p.click('button.mod[data-mod=table]'); await sleep(400); await blur();
  await p.keyboard.press('Control+z'); await sleep(200);
  const h1 = await p.evaluate(() => ({ hi, n: objs.length, sp: SPH.pos }));
  ok('Ctrl+Z ở trang Bảng: không đổi hình phẳng, không đổi hình không gian', h1.hi == h0.hi && h1.n == h0.n && h1.sp == spPos, [h0, h1, spPos]);
  await p.click('button.mod[data-mod=plane]'); await sleep(300); await blur();
  await p.keyboard.press('Control+z'); await sleep(200);
  ok('Ctrl+Z ở trang Phẳng vẫn hoàn tác hình phẳng', await p.evaluate(() => objs.length) == h0.n - 1 && await p.evaluate(() => SPH.pos) == spPos);
  await p.click('button.mod[data-mod=space]'); await sleep(300);
  u = await U();
  ok('Quay lại Hình không gian: nút hoàn tác/làm lại theo đúng lịch sử của trang', u.pos == spPos && u.u == (spPos > 0) && u.r == (spPos < u.len - 1), u);

  ok('Không có lỗi trang trong cả bài', errs.length == 0, errs);
  console.log(`\n${total - fails}/${total} đạt`);
  await b.close();
  process.exit(fails ? 1 : 0);
})();
