// #18–#21 (v14.3): không "bôi đen" chữ; xem trước khi dựng hình đúng; engine ↔ hệ trục của hình xuất; bảng thuộc tính chia nhóm có nhãn.
// Chạy: NODE_PATH=$(npm root -g) node gen/m14_ui.js /home/claude/gs      (GS_OLD=<thư mục bản v14.2> để chứng minh lỗi cũ)
const { chromium } = require('playwright');
const S = process.argv[2], DIST = S + '/build/geometry-studio-dist';
const OLD = process.env.GS_OLD || '';
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch();
  const errs = []; let fails = 0, total = 0;
  const ok = (name, cond, extra) => { total++; if (!cond) fails++; console.log((cond ? 'OK  ' : 'FAIL') + ' ' + name + (cond ? '' : ' ' + String(JSON.stringify(extra)).slice(0, 900))); };
  const open = async (root, vp, tag) => {
    const ctx = await b.newContext({ viewport: vp || { width: 1440, height: 900 }, deviceScaleFactor: 1 });
    await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
    await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
    const p = await ctx.newPage();
    p.on('pageerror', e => errs.push((tag || '') + ' pageerror ' + e.message));
    p.on('console', m => { if (m.type() === 'error' && !/fonts\./.test(m.text())) errs.push((tag || '') + ' console ' + m.text()) });
    p.on('dialog', d => d.accept());
    await p.goto('file://' + root + '/index.html'); await sleep(500);
    await p.evaluate(() => { try { localStorage.clear() } catch (e) {} });
    await p.goto('file://' + root + '/index.html'); await sleep(600);
    return [ctx, p];
  };
  const BASE = ['A=(-6,4)', 'B=(2,5)', 'C=(5,-4)', 'D=(-5,-4)', 'Polygon(A,B,C,D)', 'g=Segment(A,C)', 'M=Midpoint(A,C)', 'c=Circle(M,3)', 'F=Point(Segment(D,C))'];
  const scene = (p, cmds, axes) => p.evaluate(([cmds, axes]) => {
    objs.length = 0; nid = 1; sel = null; msSet([]); tool = 'sel'; pend = []; hov = []; ED.id = null; algCol.clear(); recompute();
    G.view.ox = 560; G.view.oy = 430; G.view.s = 38; G.grid = 1; G.axes = axes ? 1 : 0;
    const bad = [];
    for (const c of cmds) { try { runInput(c); recompute() } catch (e) { bad.push(c + ' => ' + e.message) } }
    hist = [snap()]; hi = 0; refresh(); return bad }, [cmds, axes]);
  const px = (p, n) => p.evaluate(n => { const o = objs.find(x => x.n === n), r = cv.getBoundingClientRect(), v = G.view; return [r.left + v.ox + o.v[0] * v.s, r.top + v.oy - o.v[1] * v.s] }, n);
  const [ctx, p] = await open(DIST, null, 'new');
  const frame = () => p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));

  // ======================= 1. không bôi đen chữ =======================
  console.log('--- 1. chọn chữ');
  ok('dựng cảnh', (await scene(p, BASE, true)).length === 0);
  await frame();
  const selTxt = () => p.evaluate(() => (getSelection().toString() || '').trim());
  // số trên trục: bấm đúp
  const nums = await p.evaluate(() => { const r = cv.getBoundingClientRect(); return [...cv.querySelectorAll('text')].filter(t => /^[−-]?\d+$/.test(t.textContent.trim())).slice(0, 3).map(t => { const b = t.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2, t.textContent] }) });
  ok('có số trên trục để thử', nums.length >= 2, nums);
  for (const n of nums.slice(0, 2)) { await p.mouse.dblclick(n[0], n[1]); await sleep(60); }
  ok('bấm đúp số trên trục: không có chữ nào bị chọn', (await selTxt()) === '', await selTxt());
  // kéo chuột ngang qua nhãn điểm
  const lb = await p.evaluate(() => { const t = [...cv.querySelectorAll('text.t')][0]; const b = t.getBoundingClientRect(); return [b.left - 30, b.top + b.height / 2, b.right + 30] });
  await p.mouse.move(lb[0], lb[1]); await p.mouse.down(); await p.mouse.move(lb[2], lb[1], { steps: 6 }); await p.mouse.up(); await sleep(60);
  ok('kéo chuột ngang qua nhãn: không chọn chữ', (await selTxt()) === '', await selTxt());
  // rê, kéo điểm, bấm đúp điểm
  const A = await px(p, 'A'); await p.mouse.move(A[0], A[1]); await p.mouse.down(); await p.mouse.move(A[0] + 40, A[1] + 25, { steps: 5 }); await p.mouse.up(); await p.mouse.dblclick(A[0] + 40, A[1] + 25); await sleep(80);
  ok('kéo rồi bấm đúp điểm: không chọn chữ', (await selTxt()) === '', await selTxt());
  ok('CSS: user-select của trang vẽ và nhãn là none', await p.evaluate(() => { const t = cv.querySelector('text'); return getComputedStyle(cv).userSelect === 'none' && getComputedStyle(t).userSelect === 'none' }));
  ok('CSS: danh sách và thanh công cụ không chọn chữ', await p.evaluate(() => ['#list', '#toolbar', '#right', '#top'].every(s => getComputedStyle(document.querySelector(s)).userSelect === 'none')));
  // chọn sẵn một đoạn chữ trong hộp thoại rồi bấm vào trang vẽ: vùng chọn bị xoá
  await p.evaluate(() => { const r = document.createRange(); r.selectNodeContents(document.getElementById('hint')); const s = getSelection(); s.removeAllRanges(); s.addRange(r) });
  await p.mouse.click(A[0] + 200, A[1] + 200); await sleep(60);
  ok('bấm vào trang vẽ gỡ vùng chọn còn sót', (await selTxt()) === '', await selTxt());
  // vẫn chọn được ở ô nhập và vùng mã
  await p.click('#ain'); await p.keyboard.type('A=(1,2)'); await p.keyboard.press('Control+A'); await sleep(50);
  ok('ô nhập lệnh vẫn chọn được chữ (Ctrl+A)', await p.evaluate(() => { const i = document.getElementById('ain'); return i.selectionEnd - i.selectionStart === i.value.length && i.value.length > 3 }));
  await p.keyboard.press('Delete'); await p.keyboard.press('Escape');
  await p.click('#exportBtn'); await sleep(700);
  ok('vùng mã LaTeX chọn được', await p.evaluate(() => { const t = document.getElementById('tzta'); t.focus(); t.select(); return t.selectionEnd - t.selectionStart === t.value.length && getComputedStyle(t).userSelect !== 'none' }));
  ok('nút trong hộp thoại không chọn chữ', await p.evaluate(() => getComputedStyle(document.getElementById('tzcp')).userSelect === 'none'));
  await p.evaluate(() => document.getElementById('tz').close());

  // ======================= 2. xem trước khi dựng hình =======================
  console.log('--- 2. xem trước dựng hình');
  ok('dựng lại cảnh', (await scene(p, BASE, false)).length === 0);
  // mô phỏng trạng thái: công cụ + các điểm đã chọn + đối tượng đang trỏ vào + vị trí con trỏ (toạ độ toán)
  const ghost = (tool0, pendNames, hovName, w) => p.evaluate(([tool0, pendNames, hovName, w]) => {
    tool = tool0; pend = pendNames.map(n => objs.find(o => o.n === n).id); hov = hovName ? [objs.find(o => o.n === hovName || o.t === hovName).id] : []; mw = w;
    const out = addGhost(); const last = out[out.length - 1];
    const r = out.length ? { n: out.length, t: last.t, v: last.v, ids: out.map(o => o.id), ghostDrawn, a: last.a } : { n: 0 };
    for (const g of out) { const i = objs.indexOf(g); if (i >= 0) objs.splice(i, 1) }
    const left = objs.filter(o => o.id < 0).length; tool = 'sel'; pend = []; hov = []; mw = null; r.left = left; return r }, [tool0, pendNames, hovName, w]);
  const dirOf = n => p.evaluate(n => { const o = objs.find(x => x.n === n); return o.v.d }, 'g');
  const dAC = await dirOf();
  // 2a. Song song: đã chọn F, rê vào đoạn g = AC => đường thẳng qua F song song AC (trước đây: nằm ngang theo trục Ox)
  const gPar = await ghost('Par', ['F'], 'g', [0, 0]);
  const Fv = await p.evaluate(() => objs.find(o => o.n === 'F').v);
  ok('Par: có đối tượng xem trước', gPar.n >= 1 && gPar.t === 'Par', gPar);
  const cr = (a, b) => a[0] * b[1] - a[1] * b[0];
  ok('Par: song song với đoạn AC đang trỏ vào (không phải trục Ox)', gPar.v && Math.abs(cr(gPar.v.d, dAC)) < 1e-9 * (1 + Math.hypot(...gPar.v.d) * Math.hypot(...dAC)) && Math.abs(gPar.v.d[1]) > 1e-3, { v: gPar.v, dAC });
  ok('Par: đi qua F', gPar.v && Math.abs(cr([Fv[0] - gPar.v.p[0], Fv[1] - gPar.v.p[1]], gPar.v.d)) < 1e-9 * (1 + Math.hypot(...gPar.v.d)), gPar.v);
  ok('Par: mã ảo ≤ -1e9, không trùng trục và gỡ sạch sau khi vẽ', gPar.ids.every(i => i <= -1e9) && gPar.left === 0, gPar);
  // 2b. Vuông góc
  const gPerp = await ghost('Perp', ['F'], 'g', [0, 0]);
  ok('Perp: vuông góc với AC qua F', gPerp.n >= 1 && gPerp.v && Math.abs(gPerp.v.d[0] * dAC[0] + gPerp.v.d[1] * dAC[1]) < 1e-9 * Math.hypot(...gPerp.v.d) * Math.hypot(...dAC) && Math.abs(cr([Fv[0] - gPerp.v.p[0], Fv[1] - gPerp.v.p[1]], gPerp.v.d)) < 1e-8, gPerp);
  // 2c. Chưa chọn gì mà rê vào đường: điểm ảo ở con trỏ
  const gPar0 = await ghost('Par', [], 'g', [1, -2]);
  ok('Par chưa chọn điểm, đang trỏ vào AC: đường thẳng qua con trỏ song song AC', gPar0.n >= 1 && gPar0.v && Math.abs(cr(gPar0.v.d, dAC)) < 1e-9 * Math.hypot(...gPar0.v.d) * Math.hypot(...dAC) && Math.abs(cr([1 - gPar0.v.p[0], -2 - gPar0.v.p[1]], gPar0.v.d)) < 1e-8, gPar0);
  // 2d. Chân đường vuông góc
  const gFoot = await ghost('Foot', ['B'], 'g', [0, 0]);
  ok('Foot: chân đường vuông góc từ B xuống AC', gFoot.n >= 1 && gFoot.t === 'Foot' && gFoot.v && gFoot.v.length === 2, gFoot);
  // 2e. Các công cụ một điểm cuối: điểm ảo ở con trỏ
  for (const [tl, pn, w, t] of [['Seg', ['A'], [3, 3], 'Seg'], ['Line', ['A'], [3, 3], 'Line'], ['Ray', ['A'], [3, 3], 'Ray'], ['Circ', ['M'], [3, 3], 'Circ'], ['Mid', ['A'], [3, 3], 'Mid'], ['Circ3', ['A', 'B'], [3, -1], 'Circ3'], ['Perp', ['A'], [3, 3], null]]) {
    const g = await ghost(tl, pn, null, w);
    if (t) ok(tl + ': xem trước hiện khi đã chọn ' + pn.join(',') + ' và rê chuột', g.n >= 1 && g.t === t && g.v && g.ghostDrawn, g);
    else ok(tl + ': chưa đủ (cần đường) thì không vẽ gì', g.n === 0, g);
  }
  // 2f. Rê vào một điểm có sẵn: dùng đúng điểm đó
  const gSeg = await ghost('Seg', ['A'], 'C', [5, -4]);
  const idC = await p.evaluate(() => objs.find(o => o.n === 'C').id);
  ok('Seg: đang trỏ vào điểm C thì xem trước nối A với C (không dùng điểm ảo)', gSeg.n === 1 && gSeg.a[1] === idC, gSeg);
  // 2g. Đa giác đều
  const gRP = await ghost('RegPoly', ['A'], null, [4, 2]);
  ok('RegPoly: xem trước đa giác đều khi đã chọn một đỉnh và rê', gRP.n >= 2 && gRP.t === 'Poly' && gRP.ids.every(i => i <= -1e9), gRP);
  // 2h. Hover trục khi trục đang hiện
  await scene(p, BASE, true);
  const gAx = await p.evaluate(() => { tool = 'Par'; pend = [objs.find(o => o.n === 'F').id]; hov = [-1]; mw = [0, 0]; const out = addGhost(); const r = out.length ? { t: out[out.length - 1].t, d: out[out.length - 1].v && out[out.length - 1].v.d } : null; for (const g of out) objs.splice(objs.indexOf(g), 1); tool = 'sel'; pend = []; hov = []; mw = null; return r });
  ok('Par: trỏ vào trục Ox thật thì xem trước nằm ngang (đúng)', gAx && gAx.t === 'Par' && Math.abs(gAx.d[1]) < 1e-9, gAx);
  // 2i. Qua chuột thật: rê đoạn AC, vẽ ra DOM có nét đứt xanh "7 5" song song AC
  await scene(p, BASE, false); await p.evaluate(() => setTool('Par')); await sleep(80);
  const F = await px(p, 'F'), Ap = await px(p, 'A'), Cp = await px(p, 'C');
  await p.mouse.move(F[0], F[1]); await sleep(60); await p.mouse.click(F[0], F[1]); await sleep(120);
  const mid = [Ap[0] + 0.12 * (Cp[0] - Ap[0]), Ap[1] + 0.12 * (Cp[1] - Ap[1])];   // 12% dọc AC: xa trung điểm M và giao với đường tròn c
  await p.mouse.move(mid[0] - 25, mid[1] - 25, { steps: 4 }); await p.mouse.move(mid[0], mid[1], { steps: 4 }); await sleep(180);
  const dom = await p.evaluate(() => { const ps = [...cv.querySelectorAll('path[stroke="#2563eb"][stroke-dasharray="7 5"]')]; return ps.map(e => e.getAttribute('d')).filter(Boolean) });
  ok('chuột thật: có nét xem trước xanh đứt "7 5" trên trang vẽ', dom.length >= 1, dom);
  if (dom.length) {
    const nums2 = dom[0].match(/-?\d+(\.\d+)?/g).map(Number);
    const dx = nums2[2] - nums2[0], dy = nums2[3] - nums2[1];
    const acx = Cp[0] - Ap[0], acy = Cp[1] - Ap[1];
    ok('chuột thật: nét xem trước song song AC trên màn hình (không nằm ngang)', Math.abs(dx * acy - dy * acx) / (Math.hypot(dx, dy) * Math.hypot(acx, acy)) < 0.02 && Math.abs(dy) > 5, { dom0: dom[0], dx, dy });
  }
  await p.mouse.click(mid[0], mid[1]); await sleep(200);
  ok('bấm xong: đã tạo đường song song thật và không còn đối tượng ảo', await p.evaluate(() => { const o = objs[objs.length - 1]; return o.t === 'Par' && objs.every(x => x.id > -1e9 + 1) && objs.filter(x => x.id < 0).length === 0 }));
  ok('đường song song thật cùng hướng AC', await p.evaluate(() => { const o = objs[objs.length - 1], g = objs.find(x => x.n === 'g'); return Math.abs(o.v.d[0] * g.v.d[1] - o.v.d[1] * g.v.d[0]) < 1e-9 * Math.hypot(...o.v.d) * Math.hypot(...g.v.d) }));

  // ======================= 3. engine ↔ hệ trục của hình xuất =======================
  console.log('--- 3. engine và hệ trục của hình xuất');
  await scene(p, BASE, false);
  ok('hình thuần: hệ trục hình xuất tắt, engine dùng được', await p.evaluate(() => TZ.axes === 0 && GSEngine.supported().ok === true));
  // vẽ đồ thị: tự bật; xoá đồ thị: tự tắt lại
  await p.evaluate(() => { runInput('u(x)=x^2/4-3'); recompute(); commit() });
  ok('vẽ đồ thị hàm số: hệ trục hình xuất tự bật', await p.evaluate(() => TZ.axes === 1 && !TZ._axSet));
  ok('...engine báo có đồ thị', await p.evaluate(() => { const s = GSEngine.supported(); return !s.ok && s.code === 'graph' }));
  await p.evaluate(() => { const o = objs.find(x => x.t === 'Fn'); del(o.id); recompute(); commit() });
  ok('xoá hết đồ thị: hệ trục hình xuất tự tắt lại (không dính)', await p.evaluate(() => TZ.axes === 0 && GSEngine.supported().ok === true), await p.evaluate(() => ({ ax: TZ.axes, s: GSEngine.supported() })));
  // trạng thái "dính" từ bản cũ: TZ.axes=1 mà không có đồ thị, chưa tự chọn => lần dựng sau tự sửa
  await p.evaluate(() => { TZ.axes = 1; delete TZ._axSet; runInput('H=(1,1)'); recompute(); commit() });
  ok('cờ trục "dính" từ bản cũ tự về 0 khi không có đồ thị', await p.evaluate(() => TZ.axes === 0));
  // người dùng tự bật trục trong hộp xuất => được giữ nguyên, engine nêu đúng chỗ + sửa một cú bấm
  await p.click('#exportBtn'); await sleep(700);
  await p.evaluate(() => { const d = document.querySelector('#tzset [data-grp="axes"]'); if (d) d.open = true });
  await p.evaluate(() => { const c = document.querySelector('#tzset input[data-z="axes"]'); c.checked = true; c.dispatchEvent(new Event('input', { bubbles: true })); c.dispatchEvent(new Event('change', { bubbles: true })) }); await sleep(250);
  ok('tự bật trục trong hộp xuất: TZ.axes=1 và _axSet', await p.evaluate(() => TZ.axes === 1 && TZ._axSet === 1));
  const stat = await p.evaluate(() => { const e = document.getElementById('engstat'); return { t: e ? e.textContent : null, btn: !!(e && e.querySelector('[data-engfix]')) } });
  ok('hộp xuất: dòng trạng thái engine nêu đúng "Vẽ hệ trục" và có nút sửa', stat.t && /Vẽ hệ trục/.test(stat.t) && /trang vẽ/.test(stat.t) && stat.btn, stat);
  await p.click('#engstat [data-engfix]'); await sleep(300);
  ok('nút sửa: tắt trục hình xuất, engine dùng được, hộp xuất đồng bộ', await p.evaluate(() => TZ.axes === 0 && GSEngine.supported().ok && !document.querySelector('#tzset input[data-z="axes"]').checked && !document.querySelector('#engstat [data-engfix]')));
  await p.evaluate(() => document.getElementById('tz').close());
  // nút "Thế hình đẹp" trên thanh trên khi chưa dùng được: hộp thoại liệt kê điều kiện + sửa + chạy tiếp
  await p.evaluate(() => { TZ.axes = 1; TZ._axSet = 1; tzSave() });
  await p.click('#gsbBtn'); await sleep(400);
  const blk = await p.evaluate(() => { const d = document.getElementById('gsb'); return { open: d.open, items: [...d.querySelectorAll('.gsb-chk li')].map(li => li.className + ':' + li.querySelector('b').textContent), fix: !!d.querySelector('[data-a="fix"]'), all: !!d.querySelector('[data-a="fixall"]'), txt: d.querySelector('.gsb-chk li.bad small') && d.querySelector('.gsb-chk li.bad small').textContent } });
  ok('Thế hình đẹp khi trục hình xuất đang bật: hộp thoại liệt kê điều kiện', blk.open && blk.items.length === 5 && blk.items.filter(x => x.startsWith('bad')).length === 1 && /hệ trục/.test(blk.items.find(x => x.startsWith('bad'))), blk);
  ok('...nêu rõ chỗ đặt và tách khỏi trục trên trang vẽ', blk.txt && /Vẽ hệ trục/.test(blk.txt) && /trang vẽ/.test(blk.txt) && /đang tắt/.test(blk.txt), blk);
  ok('...có nút sửa và nút "Sửa và tiếp tục"', blk.fix && blk.all, blk);
  await p.click('#gsb [data-a="fixall"]'); await sleep(900);
  const aft = await p.evaluate(() => ({ ax: TZ.axes, mode: document.getElementById('gsbt').textContent, hasRun: !!document.querySelector('#gsb [data-a="run"]'), wait: !!document.querySelector('#gsb .gsb-wait') }));
  ok('"Sửa và tiếp tục": trục hình xuất tắt và vào thẳng bước tuỳ chọn của Thế hình đẹp', aft.ax === 0 && (aft.hasRun || aft.wait) && aft.mode === 'Thế hình đẹp', aft);
  await p.evaluate(() => document.getElementById('gsb').close());
  // đồ thị: không có nút sửa tự động (người dùng phải ẩn đồ thị), vẫn có lời báo rõ
  await p.evaluate(() => { runInput('u(x)=x^2'); recompute(); commit() });
  await p.click('#gsbEval'); await sleep(350);
  const blk2 = await p.evaluate(() => { const d = document.getElementById('gsb'); return { open: d.open, t: d.querySelector('.gsb-chk li.bad small') && d.querySelector('.gsb-chk li.bad small').textContent, all: !!d.querySelector('[data-a="fixall"]') } });
  ok('có đồ thị: hộp thoại nêu rõ lý do, không có "Sửa và tiếp tục"', blk2.open && /đồ thị/.test(blk2.t || '') && !blk2.all, blk2);
  await p.evaluate(() => document.getElementById('gsb').close());
  // trục hình xuất tự bật vì đồ thị (người dùng chưa chọn): dòng hệ trục nói đúng nguyên nhân, không đưa nút "Tắt hệ trục" vô nghĩa
  await p.evaluate(() => { delete TZ._axSet; autoAxes(); tzSave() });
  await p.click('#gsbEval'); await sleep(350);
  const blk3 = await p.evaluate(() => { const d = document.getElementById('gsb'), li = [...d.querySelectorAll('.gsb-chk li.bad')].find(l => /hệ trục/.test(l.textContent)); return { n: d.querySelectorAll('.gsb-chk li.bad').length, ax: TZ.axes, t: li ? li.textContent : null, fix: !!(li && li.querySelector('[data-engfix]')), all: !!d.querySelector('[data-a="fixall"]') } });
  ok('...trục tự bật vì có đồ thị: dòng hệ trục ghi "vì trên trang có đồ thị", không có nút tắt trục, không có "Sửa và tiếp tục"', blk3.ax === 1 && blk3.n === 2 && /vì trên trang có đồ thị/.test(blk3.t || '') && !blk3.fix && !blk3.all, blk3);
  await p.evaluate(() => document.getElementById('gsb').close());


  // ======================= 4. giao diện chia nhóm có nhãn =======================
  console.log('--- 4. chia nhóm có nhãn');
  const SC2 = [...BASE, 'u(x)=x^2', 'k=Angle(A,B,C)', 'sl=Slider(1,5)'];
  ok('dựng cảnh phần 4', (await scene(p, SC2, false)).length === 0); await frame();
  const idOf = n => p.evaluate(n => { const o = objs.find(x => x.n === n); return o ? o.id : null }, n);
  const pickO = async n => { const id = await idOf(n); await p.evaluate(id => { msSet([id]); sel = id; refresh() }, id); await sleep(60) };
  const groupsOf = () => p.evaluate(() => { const s = document.getElementById('props'); return { pg: [...s.querySelectorAll('details.pg')].map(d => d.querySelector('.pgt').textContent), open: [...s.querySelectorAll('details.pg')].map(d => d.open ? 1 : 0), notes: [...s.querySelectorAll('details.pg>summary small')].map(e => e.textContent.trim()), loose: [...s.querySelectorAll('.fld')].filter(f => !f.closest('details.pg')).length, flds: s.querySelectorAll('.fld').length } });
  const J = JSON.stringify;
  const EXP = { A: ['Nhãn', 'Nét và màu', 'Chấm điểm', 'Đường gióng', 'Điều kiện hiển thị'], g: ['Nhãn', 'Nét và màu', 'Ký hiệu', 'Điều kiện hiển thị'], c: ['Thông số', 'Nhãn', 'Nét và màu', 'Tô màu', 'Điều kiện hiển thị'], u: ['Thông số', 'Nhãn', 'Nét và màu', 'Điều kiện hiển thị'] };
  for (const n of Object.keys(EXP)) {
    await pickO(n); const g = await groupsOf();
    ok(`bảng "Đối tượng" của ${n}: các dòng xếp theo nhóm ${EXP[n].join(' | ')}`, J(g.pg) === J(EXP[n]) && g.loose === 0 && g.flds >= 6, g);
    ok(`...${n}: mỗi nhóm có ghi chú ngắn ở tiêu đề`, g.notes.length === g.pg.length && g.notes.every(t => t.length > 0 && t.length <= 28), g.notes);
  }
  await pickO('A'); const gA = await groupsOf();
  ok('nhóm hay dùng mở sẵn, nhóm ít dùng (Đường gióng, Điều kiện hiển thị) gập sẵn', J(gA.open) === J([1, 1, 1, 0, 0]), gA.open);
  for (const n of ['k', 'sl', 'f', 'F']) { await pickO(n); const g = await groupsOf(); ok(`${n}: không có dòng nào nằm ngoài nhóm`, g.loose === 0 && g.pg.length >= 3, g) }

  // gập nhóm: nhớ trạng thái (dùng chung cho mọi đối tượng cùng loại nhóm) và sống qua tải lại trang
  await pickO('A');
  await p.click('#props details.pg[data-pg="o.lab"]>summary'); await sleep(120);
  ok('bấm tiêu đề: nhóm Nhãn gập lại, trạng thái lưu vào gs_pg', await p.evaluate(() => { const d = document.querySelector('#props details.pg[data-pg="o.lab"]'); let j = {}; try { j = JSON.parse(localStorage.getItem('gs_pg') || '{}') } catch (e) {} return !d.open && j['o.lab'] === 0 }));
  await pickO('g');
  ok('chọn đối tượng khác: nhóm Nhãn vẫn gập (trạng thái dùng chung)', await p.evaluate(() => !document.querySelector('#props details.pg[data-pg="o.lab"]').open));
  // menu "Đổi tên nhãn…" phải mở nhóm đang gập chứa ô nhãn rồi mới trỏ vào ô
  const pA = await px(p, 'A');
  await p.mouse.click(pA[0], pA[1], { button: 'right' }); await sleep(220);
  await p.click('#cm [data-a="ren"]'); await sleep(200);
  ok('"Đổi tên nhãn…" mở nhóm Nhãn đang gập và đưa con trỏ vào ô nhãn', await p.evaluate(() => { const a = document.activeElement; return a && a.dataset && a.dataset.k === 'lt' && !!a.closest('details.pg[data-pg="o.lab"]').open }));
  // chấm báo: nhóm gập mà bên trong có thiết lập thì hiện chấm
  await p.evaluate(() => { const o = objs.find(x => x.n === 'g'); o.s.cond = 'sl>2'; msSet([o.id]); sel = o.id; refresh() }); await sleep(100);
  ok('nhóm đang có thiết lập tự mở (Điều kiện hiển thị có điều kiện)', await p.evaluate(() => document.querySelector('#props details.pg[data-pg="o.cond"]').open));
  await p.click('#props details.pg[data-pg="o.cond"]>summary'); await sleep(120);
  ok('...gập lại thì hiện chấm báo "có thiết lập"', await p.evaluate(() => { const d = document.querySelector('#props details.pg[data-pg="o.cond"]'); return !d.open && !!d.querySelector('summary .pgdot') }));
  await p.evaluate(() => { const o = objs.find(x => x.n === 'g'); delete o.s.cond; refresh() });
  // tải lại trang: nhóm Nhãn vẫn gập
  await p.reload(); await sleep(700);
  await p.evaluate(() => { runInput('Q=(1,1)'); recompute(); const o = objs.find(x => x.n === 'Q'); msSet([o.id]); sel = o.id; refresh() }); await sleep(100);
  ok('tải lại trang: nhóm Nhãn vẫn gập, nhóm Nét và màu vẫn mở', await p.evaluate(() => !document.querySelector('#props details.pg[data-pg="o.lab"]').open && document.querySelector('#props details.pg[data-pg="o.sty"]').open));
  await p.evaluate(() => { try { localStorage.removeItem('gs_pg') } catch (e) {} });

  // bảng "Trang vẽ" và khu "Xuất và lưu"
  ok('dựng lại cảnh', (await scene(p, SC2, false)).length === 0); await frame();
  await p.reload(); await sleep(700);
  await scene(p, SC2, false); await frame();
  const pg = await p.evaluate(() => { const r = document.getElementById('right'); return { pg: [...r.querySelectorAll('details.pg')].map(d => d.querySelector('.pgt').textContent), xl: [...r.querySelectorAll('.xg .xl')].map(e => e.textContent), loose: [...r.querySelectorAll('.fld')].filter(f => !f.closest('details.pg')).length, roles: [...r.querySelectorAll('.xg')].every(g => g.getAttribute('role') === 'group' && g.getAttribute('aria-labelledby')) } });
  ok('bảng "Trang vẽ": Hệ trục và lưới | Điểm và số | Miền nghiệm', J(pg.pg) === J(['Hệ trục và lưới', 'Điểm và số', 'Miền nghiệm']) && pg.loose === 0, pg);
  ok('"Xuất và lưu": ba cụm Xuất ra | Tệp | Trang vẽ, mỗi cụm là một nhóm có nhãn', J(pg.xl) === J(['Xuất ra', 'Tệp', 'Trang vẽ']) && pg.roles, pg);
  const nBtn = await p.evaluate(() => document.querySelectorAll('#right .xg button').length);
  ok('...đủ 9 nút (không mất nút nào)', nBtn === 9, nBtn);
  await p.evaluate(() => { const o = objs.find(x => x.n === 'A'); o.s.sh = 0; refresh() });
  await p.click('#right [data-x="show"]'); await sleep(150);
  ok('"Hiện tất cả" trong cụm Trang vẽ hoạt động', await p.evaluate(() => objs.every(o => o.s.sh !== 0)));
  await p.click('#right [data-x="tikz"]'); await sleep(700);
  ok('"Xuất TikZ…" trong cụm Xuất ra mở hộp xuất', await p.evaluate(() => document.getElementById('tz').open));

  // hộp Xuất TikZ: nhóm lớn chia tiếp thành mục nhỏ có tên, xếp dọc
  await p.evaluate(() => { for (const d of document.querySelectorAll('#tzset details.grp')) d.open = true }); await sleep(250);
  const tz = await p.evaluate(() => { const s = document.getElementById('tzset'), subs = [...s.querySelectorAll('.pgs')];
    return { grp: [...s.querySelectorAll('details.grp>summary')].map(e => (e.querySelector('.pgt') || e).textContent.trim().replace(/\s+/g, ' ')), sub: subs.map(e => e.querySelector('.pgsh').textContent),
      vertical: subs.every(e => { const h = e.querySelector('.pgsh'), f = e.querySelector('.fld'); return getComputedStyle(e).display === 'block' && (!f || h.getBoundingClientRect().bottom <= f.getBoundingClientRect().top + 1) && e.getBoundingClientRect().width > 0.9 * e.parentElement.getBoundingClientRect().width }),
      loose: [...s.querySelectorAll('.fld')].filter(f => !f.closest('details.grp')).length, z: s.querySelectorAll('[data-z]').length } });
  ok('hộp Xuất TikZ: 6 nhóm lớn', J(tz.grp.map(t => t.split(' ')[0] + ' ' + (t.split(' ')[1] || ''))) !== '[]' && tz.grp.length === 6, tz.grp);
  ok('...Cỡ hình | Chữ, nét, điểm | Hệ trục | Lưới | Vạch chia và số | Cửa sổ nhìn | Tệp xuất | Biên dịch và mã | Xem trước', J(tz.sub) === J(['Cỡ hình', 'Chữ, nét, điểm', 'Hệ trục', 'Lưới', 'Vạch chia và số', 'Cửa sổ nhìn', 'Tệp xuất', 'Biên dịch và mã', 'Xem trước']), tz.sub);
  ok('...mục nhỏ xếp dọc: tiêu đề nằm trên các dòng, rộng đủ cột', tz.vertical, tz);
  ok('...không có dòng nào nằm ngoài nhóm, đủ điều khiển', tz.loose === 0 && tz.z >= 28, { loose: tz.loose, z: tz.z });
  // ghi chú "Vẽ hệ trục": tự theo hình, rồi do người dùng chọn, rồi trở lại tự theo hình
  const axn = () => p.evaluate(() => { const n = document.querySelector('#tzset .tznote'); return { t: n ? n.textContent.replace(/\s+/g, ' ').trim() : '', btn: !!(n && n.querySelector('[data-axauto]')), ax: TZ.axes, set: !!TZ._axSet } });
  await p.evaluate(() => { delete TZ._axSet; autoAxes(); tzSave(); tzBuild() }); await sleep(150);
  let an = await axn(); ok('ghi chú trục: chưa chọn thì nói "Tự theo hình" và "độc lập với hệ trục trên trang vẽ"; có đồ thị nên trục tự bật', /Tự theo hình/.test(an.t) && /độc lập với hệ trục trên trang vẽ/.test(an.t) && !an.btn && an.ax === 1 && !an.set, an);
  await p.evaluate(() => { const i = document.querySelector('#tzset input[data-z="axes"]'); i.checked = false; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })) }); await sleep(250);
  an = await axn(); ok('...người dùng tự tắt trục: ghi nhận "Bạn đã tự chọn", hiện nút "Theo hình", hình vẫn có đồ thị mà trục tắt', /Bạn đã tự chọn/.test(an.t) && an.btn && an.ax === 0 && an.set, an);
  await p.click('#tzset [data-axauto]'); await sleep(250);
  an = await axn(); ok('...bấm "Theo hình": trở lại tự động (có đồ thị thì bật trục), nút biến mất', !an.btn && an.ax === 1 && !an.set && /Tự theo hình/.test(an.t), an);
  await p.evaluate(() => document.getElementById('tz').close());

  // thanh trên: nút xếp theo chức năng, ngăn bằng vạch
  const tb = await p.evaluate(() => { const t = document.querySelector('.sep.auto').parentElement, ch = [...t.children], seps = ch.filter(e => e.classList.contains('sep') && e.classList.contains('auto'));
    return { seps: seps.length, edge: ch[0].classList.contains('sep') || ch[ch.length - 1].classList.contains('sep'), dbl: ch.some((e, i) => i && e.classList.contains('sep') && ch[i - 1].classList.contains('sep')), aria: seps.every(e => e.getAttribute('aria-hidden') === 'true') } });
  ok('thanh trên: các cụm nút ngăn bằng vạch (không ở mép, không liền nhau)', tb.seps >= 3 && !tb.edge && !tb.dbl && tb.aria, tb);

  // ghi chú tiêu đề nhóm: hiện nguyên câu hoặc ẩn hẳn, không bao giờ bị cắt nửa chừng
  const noteFit = pp => pp.evaluate(() => { const out = { shown: 0, hidden: 0, cut: [] };
    for (const sm of document.querySelectorAll('#right details.pg>summary small')) { const w = sm.closest('.pgw').getBoundingClientRect(), r = sm.getBoundingClientRect(); if (!w.width) continue;
      if (r.top >= w.bottom - 1) out.hidden++; else { out.shown++; if (r.right > w.right + 1 || r.left < w.left - 1 || sm.scrollWidth > sm.clientWidth + 1) out.cut.push(sm.textContent) } } return out });
  await p.evaluate(() => { msSet([]); sel = null; refresh() }); await pickO('g'); await sleep(100);
  let nf = await noteFit(p); ok('độ rộng mặc định: mọi ghi chú nhóm hiện đủ chữ', nf.shown >= 7 && nf.hidden === 0 && nf.cut.length === 0, nf);
  const [ctx2, p2] = await open(DIST, null, 'hẹp');
  await p2.evaluate(() => { try { localStorage.setItem('gs_split', JSON.stringify({ l: 296, r: 240 })) } catch (e) {} }); await p2.reload(); await sleep(700);
  await scene(p2, SC2, false); await p2.evaluate(() => { const o = objs.find(x => x.n === 'g'); msSet([o.id]); sel = o.id; refresh() }); await sleep(200);
  const rw = await p2.evaluate(() => Math.round(document.getElementById('right').getBoundingClientRect().width)); nf = await noteFit(p2);
  ok(`cột phải hẹp (${rw}px): ghi chú không đủ chỗ thì ẩn hẳn, không cái nào bị cắt dở`, rw <= 260 && nf.hidden >= 1 && nf.cut.length === 0, { rw, nf });
  await ctx2.close();

  // ======================= 5. menu chuột phải chia nhóm =======================
  console.log('--- 5. menu chuột phải');
  await scene(p, SC2, false); await frame();
  const cmInfo = () => p.evaluate(() => { const m = document.getElementById('cm'), r = m.getBoundingClientRect(); return { open: m.style.display === 'block', h: Math.round(r.height), bottom: Math.round(r.bottom), top: Math.round(r.top), vh: innerHeight, scroll: m.scrollHeight > m.clientHeight, grp: [...m.querySelectorAll('.cmh')].map(e => e.textContent), acts: [...m.querySelectorAll('[data-a]')].map(e => e.dataset.a), rows: [...m.querySelectorAll('.cmr')].map(e => e.querySelector('.cml').textContent), on: [...m.querySelectorAll('.cmb.on')].map(e => e.dataset.a) } });
  const rcl = async (x, y) => { await p.evaluate(() => { document.getElementById('cm').style.display = 'none' }); await p.mouse.click(x, y, { button: 'right' }); await sleep(220) };
  await rcl(...await px(p, 'A')); let cm = await cmInfo();
  ok('menu của điểm: Hiển thị và nhãn | Điểm | Màu | Chuyển động', cm.open && J(cm.grp) === J(['Hiển thị và nhãn', 'Điểm', 'Màu', 'Chuyển động']) && J(cm.rows) === J(['Cỡ điểm']), cm);
  ok('...đủ các mục cũ (hiện, nhãn, đổi tên, 4 cỡ, màu, vết, xóa)', ['vis', 'lab', 'ren', 's1', 's2', 's3', 's4', 'c', 'tr', 'del'].every(a => cm.acts.includes(a)), cm.acts);
  ok('...cỡ điểm là MỘT hàng nút chọn một, mục đang dùng được đánh dấu (Vừa)', J(cm.on) === J(['s3']), cm.on);
  const [lx, ly] = await p.evaluate(() => { const r = cv.getBoundingClientRect(), v = G.view, x = -6 + .12 * 11, y = 4 - .12 * 8; return [r.left + v.ox + x * v.s, r.top + v.oy - y * v.s] });
  await p.evaluate(() => { const o = objs.find(x => x.n === 'g'); o.s.tk = 2 });
  await rcl(lx, ly); cm = await cmInfo();
  ok('menu của đoạn: Hiển thị và nhãn | Nét | Màu | Ký hiệu', cm.open && J(cm.grp) === J(['Hiển thị và nhãn', 'Nét', 'Màu', 'Ký hiệu']), cm);
  ok('...đủ các mục cũ của đoạn (nét, kiểu nét, vạch, mũi tên song song)', ['vis', 'lab', 'ren', 'w1', 'w2', 'w3', 'd1', 'd2', 'd3', 'c', 'tk1', 'tk2', 'tk3', 'tk0', 'pm1', 'pm2', 'pm0', 'del'].every(a => cm.acts.includes(a)), cm.acts);
  ok('...hàng: Độ dày | Kiểu nét | Bằng nhau | Song song; đang dùng "2 vạch"', J(cm.rows) === J(['Độ dày', 'Kiểu nét', 'Bằng nhau', 'Song song']) && cm.on.includes('tk2'), cm);
  ok('...menu đoạn thấp hơn 660px và nằm gọn trong màn hình (trước đây ~750px)', cm.h <= 660 && cm.top >= 0 && cm.bottom <= cm.vh && !cm.scroll, cm);
  await p.click('#cm [data-a="w3"]'); await sleep(150);
  ok('bấm "Đậm": nét dày 3', await p.evaluate(() => objs.find(x => x.n === 'g').s.w) === 3);
  await rcl(lx, ly); cm = await cmInfo(); ok('mở lại: "Đậm" được đánh dấu, "Mảnh"/"Vừa" thì không', cm.on.includes('w3') && !cm.on.includes('w1') && !cm.on.includes('w2'), cm.on);
  await p.click('#cm [data-a="d2"]'); await sleep(150);
  ok('bấm "Đứt": kiểu nét 7 5', await p.evaluate(() => objs.find(x => x.n === 'g').s.d) === '7 5');
  await rcl(lx, ly); cm = await cmInfo(); ok('...và "Đứt" được đánh dấu', cm.on.includes('d2'), cm.on);
  const aria = await p.evaluate(() => { const e = document.querySelector('#cm [data-a="pm2"]'); return { r: e.getAttribute('role'), l: e.getAttribute('aria-label'), c: e.getAttribute('aria-checked'), grp: e.closest('[role=group]').getAttribute('aria-label') } });
  ok('nút "2" của hàng Song song có tên đầy đủ cho trình đọc màn hình', aria.r === 'menuitemradio' && /Mũi tên song song: 2/.test(aria.l) && aria.c === 'false' && aria.grp === 'Song song', aria);
  await p.click('#cm [data-a="pm2"]'); await sleep(120);
  ok('bấm "2" ở hàng Song song: s.pm = 2', await p.evaluate(() => objs.find(x => x.n === 'g').s.pm) === 2);
  // nhiều đối tượng + miền
  await p.evaluate(() => { const c = objs.find(x => x.n === 'c'), g = objs.find(x => x.n === 'g'); msSet([c.id, g.id], c.id); refresh() });
  const [cx, cy] = await p.evaluate(() => { const o = objs.find(x => x.n === 'c'), r = cv.getBoundingClientRect(), v = G.view; return [r.left + v.ox + (o.v.c[0]) * v.s, r.top + v.oy - (o.v.c[1] - o.v.r) * v.s] });
  await p.mouse.click(cx, cy, { button: 'right' }); await sleep(220); cm = await cmInfo();
  ok('menu khi chọn nhiều đối tượng: tiêu đề "2 đối tượng" và nhóm Nét, Màu', cm.open && cm.grp.includes('Nét') && cm.grp.includes('Màu') && await p.evaluate(() => document.querySelector('#cm>b').textContent) === '2 đối tượng', cm);
  await p.evaluate(() => { document.getElementById('cm').style.display = 'none' });
  // màn hình thấp: menu cuộn được thay vì tràn khỏi màn hình
  const [ctx3, p3] = await open(DIST, { width: 1280, height: 520 }, 'thấp');
  await scene(p3, SC2, false);
  const [lx3, ly3] = await p3.evaluate(() => { const r = cv.getBoundingClientRect(), v = G.view, x = -6 + .12 * 11, y = 4 - .12 * 8; return [r.left + v.ox + x * v.s, r.top + v.oy - y * v.s] });
  await p3.mouse.click(lx3, ly3, { button: 'right' }); await sleep(250);
  const low = await p3.evaluate(() => { const m = document.getElementById('cm'), r = m.getBoundingClientRect(); m.scrollTop = m.scrollHeight; const del = m.querySelector('[data-a="del"]').getBoundingClientRect(); return { open: m.style.display === 'block', top: r.top, bottom: r.bottom, vh: innerHeight, scroll: m.scrollHeight > m.clientHeight, delVisible: del.top >= 0 && del.bottom <= innerHeight } });
  ok('màn hình cao 520px: menu nằm trong màn hình, cuộn được, cuộn xuống tới mục "Xóa"', low.open && low.top >= 0 && low.bottom <= low.vh && low.scroll && low.delVisible, low);
  await ctx3.close();

  console.log('---- hết phần 1–2 ----', 'errs:', errs.length);
  if (errs.length) console.log(errs.slice(0, 8).join('\n'));
  await b.close();
  console.log(`\n${total - fails}/${total} đạt`);
  process.exit(fails || errs.length ? 1 : 0);
})();
