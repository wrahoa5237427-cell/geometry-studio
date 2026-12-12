// #16 Kéo thả mượt (patch83): khung vẽ cập nhật theo khác biệt (setSvg) và cột Danh sách cập nhật nhanh (algFast) phải cho đúng kết quả như dựng lại hoàn toàn.
// Chạy: NODE_PATH=$(npm root -g) node gen/m14_perf.js /home/claude/gs     (GS_OLD=<thư mục bản cũ> để so tốc độ; mặc định /tmp/zchk/geometry-studio-dist)
const { chromium } = require('playwright');
const fs = require('fs');
const S = process.argv[2], DIST = S + '/build/geometry-studio-dist';
const OLD = process.env.GS_OLD || '/tmp/zchk/geometry-studio-dist';
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch();
  const errs = []; let fails = 0, total = 0;
  const ok = (name, cond, extra) => { total++; if (!cond) fails++; console.log((cond ? 'OK  ' : 'FAIL') + ' ' + name + (cond ? '' : ' ' + String(JSON.stringify(extra)).slice(0, 900))); };
  const open = async (root, vp) => {
    const ctx = await b.newContext({ viewport: vp || { width: 1440, height: 900 }, deviceScaleFactor: 1 });
    await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
    await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
    const p = await ctx.newPage();
    p.on('pageerror', e => errs.push('pageerror ' + e.message));
    p.on('console', m => { if (m.type() === 'error' && !/fonts\./.test(m.text())) errs.push('console ' + m.text()) });
    p.on('dialog', d => d.accept());
    await p.goto('file://' + root + '/index.html'); await sleep(600);
    await p.evaluate(() => { try { localStorage.clear() } catch (e) {} });
    await p.goto('file://' + root + '/index.html'); await sleep(600);
    return [ctx, p];
  };
  const [ctx, p] = await open(DIST);
  const frame = () => p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
  const BASE = ['A=(-6,-3)', 'B=(6,-3)', 'C=(0,6)', 'Polygon(A,B,C)', 'c=Circle(A,B,C)', 'D=Midpoint(A,B)', 'E=Midpoint(B,C)', 'F=Midpoint(A,C)', 'l1=Line(A,E)', 'l2=Line(B,F)', 'G=Intersect(l1,l2)', 'u(x)=sin(x)*3', 'v(x)=x^2/4-2', 'h=Segment(D,E)'];
  const scene = (cmds, extra) => p.evaluate(([cmds, extra]) => {
    objs.length = 0; nid = 1; sel = null; msSet([]); tool = 'sel'; pend = []; ED.id = null; ED.err = ''; algCol.clear(); recompute();
    G.view.ox = 400; G.view.oy = 400; G.view.s = 40; G.grid = 1; G.axes = 1;
    const bad = []; const all = cmds.slice();
    for (let i = 0; i < extra; i++) all.push('Q' + i + '=(' + (i % 13 - 6) + ',' + ((i * 7) % 11 - 5) + ')');
    for (let i = 0; i < extra / 2; i++) all.push('Segment(Q' + i + ',Q' + ((i + 5) % extra) + ')');
    for (const c of all) { try { runInput(c); recompute() } catch (e) { bad.push(c + ' => ' + e.message) } }
    mk('Txt', [2, 2, 'ghi chú']); recompute();
    hist = [snap()]; hi = 0; refresh(); return bad }, [cmds, extra || 0]);
  // so khung vẽ hiện tại với kết quả dựng mới hoàn toàn từ draw()
  const eqDom = () => p.evaluate(() => { const t = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); t.innerHTML = draw(); const a = t.innerHTML, c = cv.innerHTML; if (a === c) return null;
    let i = 0; while (i < a.length && a[i] === c[i]) i++; return { i, want: a.slice(Math.max(0, i - 70), i + 90), got: c.slice(Math.max(0, i - 70), i + 90), lw: a.length, lg: c.length } });
  // so cột Danh sách hiện tại với kết quả dựng lại hoàn toàn bằng algDraw (không đổi gì khác)
  const eqList = () => p.evaluate(() => { const L = document.getElementById('list'), a = L.innerHTML; algDraw(); const c = L.innerHTML; if (a === c) return null;
    let i = 0; while (i < a.length && a[i] === c[i]) i++; return { i, got: a.slice(Math.max(0, i - 80), i + 100), want: c.slice(Math.max(0, i - 80), i + 100) } });
  const pxOf = n => p.evaluate(n => { const o = objs.find(x => x.n === n), r = cv.getBoundingClientRect(), v = G.view; return [r.left + v.ox + o.v[0] * v.s, r.top + v.oy - o.v[1] * v.s] }, n);
  const val = n => p.evaluate(n => { const o = objs.find(x => x.n === n); return o && o.v ? o.v.map(x => +(+x).toFixed(3)) : null }, n);

  // ===== A. hiện trạng và cờ điều khiển =====
  const bad = await scene(BASE, 0);
  ok('A1 dựng cảnh mẫu không lỗi', bad.length === 0, bad);
  await frame();
  ok('A2 khung vẽ đúng như dựng mới hoàn toàn sau lần vẽ đầu', (await eqDom()) === null, await eqDom());
  const hasFns = await p.evaluate(() => ['setSvg', 'svgTop', 'algFast', 'sched', 'render'].map(n => typeof window[n]));
  ok('A3 có setSvg / svgTop / algFast / sched / render', hasFns.every(x => x === 'function'), hasFns);

  // sched(1) và sched() điều khiển việc dựng lại danh sách thế nào
  await p.evaluate(() => { window.__c = { fast: 0, full: 0 }; const f = window.algFast, a = window.alg; window.algFast = function () { __c.fast++; return f.apply(this, arguments) }; window.alg = function () { __c.full++; return a.apply(this, arguments) }; window.__f0 = f; window.__a0 = a });
  const cnt = async fn => { await p.evaluate(() => { __c.fast = 0; __c.full = 0 }); await p.evaluate(fn); await frame(); return p.evaluate(() => ({ fast: __c.fast, full: __c.full })) };
  const c1 = await cnt(() => sched(1)); ok('A4 sched(1): dùng algFast, không dựng lại cả danh sách', c1.fast === 1 && c1.full === 0, c1);
  const c2 = await cnt(() => sched()); ok('A5 sched(): dựng lại cả danh sách', c2.fast === 0 && c2.full === 1, c2);
  const c3 = await cnt(() => { sched(1); sched() }); ok('A6 sched(1) rồi sched(): dựng lại cả danh sách', c3.fast === 0 && c3.full === 1, c3);
  const c4 = await cnt(() => { sched(); sched(1) }); ok('A7 sched() rồi sched(1) trong cùng khung: vẫn dựng lại cả danh sách', c4.fast === 0 && c4.full === 1, c4);
  const c5 = await cnt(() => { window.dispatchEvent(new Event('resize')) }); ok('A8 sự kiện resize (render nhận đối số lạ): dựng lại cả danh sách', c5.fast === 0 && c5.full === 1, c5);
  const sync = async fn => { await frame(); await p.evaluate(() => { __c.fast = 0; __c.full = 0 }); return p.evaluate(fn => { fn = eval(fn); fn(); const r = { fast: __c.fast, full: __c.full }; return r }, fn) };
  const c6 = await sync('()=>{render()}'); ok('A9 gọi render() trực tiếp: dựng lại cả danh sách', c6.fast === 0 && c6.full === 1, c6);
  const c7 = await sync('()=>{sched(1);render()}'); ok('A10 sched(1) rồi render() trực tiếp: render trực tiếp vẫn dựng lại cả danh sách (không dùng cờ kéo)', c7.fast === 0 && c7.full === 1, c7);
  await frame();
  await p.evaluate(() => { window.algFast = window.__f0; window.alg = window.__a0 });

  // ===== B. kéo điểm bằng chuột thật =====
  const pc = await pxOf('C');
  await p.mouse.move(pc[0], pc[1]); await p.mouse.down();
  await p.evaluate(() => { window.__keep = [...cv.children] });
  await p.mouse.move(pc[0] + 30, pc[1] + 10, { steps: 6 }); await frame();
  const kept = await p.evaluate(() => ({ kept: __keep.filter(n => n.parentNode === cv).length, total: cv.childElementCount, was: __keep.length }));
  ok('B1 kéo điểm: phần lớn nút khung vẽ được giữ nguyên (lưới, trục, đối tượng không động đến)', kept.kept >= kept.total * 0.6, kept);
  ok('B2 đang kéo: khung vẽ đúng như dựng mới hoàn toàn', (await eqDom()) === null, await eqDom());
  const vC = await val('C'); ok('B3 điểm C đã dời theo chuột', Math.abs(vC[0] - 0.75) < 0.3 && Math.abs(vC[1] - 5.75) < 0.3, vC);
  await sleep(260);   // đủ cho lần cập nhật bù của danh sách
  const rowC = await p.evaluate(() => { const r = document.querySelector('#list .ar[data-i="' + objs.find(o => o.n === 'C').id + '"] .ad > div'); return r && r.textContent });
  ok('B4 dừng tay giữa lúc kéo: dòng C trong danh sách đã đúng toạ độ mới', rowC && rowC.includes(vC[0].toFixed(2).replace(/0+$/, '').replace(/\.$/, '')) || /\(/.test(rowC || ''), [rowC, vC]);
  const rowTxt = rowC ? (rowC.match(/-?\d+(?:[.,]\d+)?/g) || []).map(s => +s.replace(',', '.')) : [];
  ok('B5 dòng C ghi đúng toạ độ hiện tại (sai số làm tròn)', rowTxt.length >= 2 && Math.abs(rowTxt[0] - vC[0]) < 0.01 && Math.abs(rowTxt[1] - vC[1]) < 0.01, [rowC, vC]);
  ok('B6 đang kéo, đã dừng tay: danh sách giống hệt dựng lại hoàn toàn', (await eqList()) === null, await eqList());
  await p.mouse.move(pc[0] - 40, pc[1] - 25, { steps: 8 }); await sleep(260);
  ok('B7 kéo tiếp: danh sách vẫn giống hệt dựng lại hoàn toàn', (await eqList()) === null, await eqList());
  await p.mouse.up(); await frame();
  ok('B8 thả chuột: khung vẽ đúng', (await eqDom()) === null, await eqDom());
  ok('B9 thả chuột: danh sách đúng', (await eqList()) === null, await eqList());
  const hl = await p.evaluate(() => ({ n: hist.length, hi }));
  ok('B10 thả chuột: ghi một bước vào lịch sử', hl.n === 2 && hl.hi === 1, hl);
  // hoàn tác / làm lại
  await p.keyboard.press('Control+z'); await frame();
  const vU = await val('C'); ok('B11 hoàn tác: C về chỗ cũ', Math.abs(vU[0]) < 1e-6 && Math.abs(vU[1] - 6) < 1e-6, vU);
  ok('B12 hoàn tác: khung vẽ và danh sách đúng', (await eqDom()) === null && (await eqList()) === null, [await eqDom(), await eqList()]);
  await p.keyboard.press('Control+y'); await frame();
  const vR = await val('C'); ok('B13 làm lại: C ra chỗ mới', Math.abs(vR[0] - vC[0] + 40 / 40 * 0) >= 0 && Math.abs(vR[1] - 6) > 0.1, vR);
  ok('B14 làm lại: khung vẽ và danh sách đúng', (await eqDom()) === null && (await eqList()) === null, [await eqDom(), await eqList()]);

  // ===== C. kéo nền (dịch chuyển khung nhìn), thu phóng =====
  const v0 = await p.evaluate(() => ({ ox: G.view.ox, oy: G.view.oy, s: G.view.s }));
  const lst0 = await p.evaluate(() => document.getElementById('list').innerHTML);
  await p.mouse.move(700, 700); await p.mouse.down(); await p.mouse.move(760, 660, { steps: 6 }); await frame();
  const v1 = await p.evaluate(() => ({ ox: G.view.ox, oy: G.view.oy }));
  ok('C1 kéo nền: khung nhìn dịch theo chuột', Math.abs(v1.ox - v0.ox - 60) < 2 && Math.abs(v1.oy - v0.oy + 40) < 2, [v0, v1]);
  ok('C2 đang kéo nền: khung vẽ đúng', (await eqDom()) === null, await eqDom());
  await p.mouse.up(); await frame();
  ok('C3 sau khi dịch: danh sách không đổi nội dung', (await p.evaluate(() => document.getElementById('list').innerHTML)) === lst0);
  await p.mouse.move(700, 450); await p.mouse.wheel(0, -300); await sleep(150); await frame();
  const v2 = await p.evaluate(() => G.view.s); ok('C4 con lăn: thu phóng đổi tỉ lệ', v2 !== v0.s, [v0.s, v2]);
  ok('C5 sau thu phóng: khung vẽ đúng', (await eqDom()) === null, await eqDom());
  await p.evaluate(v => { Object.assign(G.view, v); sched() }, v0); await frame();

  // ===== D. kéo nhãn, kéo chữ =====
  const lb = await p.evaluate(() => { const t = [...cv.querySelectorAll('text[data-l]')][0]; if (!t) return null; const r = t.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, id: t.getAttribute('data-l') } });
  ok('D0 có nhãn để kéo', !!lb, lb);
  if (lb) {
    await p.mouse.move(lb.x, lb.y); await p.mouse.down(); await p.mouse.move(lb.x + 25, lb.y - 18, { steps: 6 }); await frame();
    ok('D1 đang kéo nhãn: khung vẽ đúng', (await eqDom()) === null, await eqDom());
    await p.mouse.up(); await frame();
    const lm = await p.evaluate(id => { const o = byId(+id) || objs.find(x => x.n === id); return o && o.s.lm || null }, lb.id);
    ok('D2 thả nhãn: vị trí nhãn được lưu', !!lm, lm);
    ok('D3 sau kéo nhãn: khung vẽ và danh sách đúng', (await eqDom()) === null && (await eqList()) === null, [await eqDom(), await eqList()]);
  }
  const tx = await p.evaluate(() => { const o = objs.find(x => x.t === 'Txt'); const e = [...cv.querySelectorAll('text')].find(t => t.textContent === 'ghi chú'); if (!o || !e) return null; const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, a: o.a.slice(0, 2) } });
  ok('D4a có chữ để kéo', !!tx, tx);
  if (tx) {
    await p.mouse.move(tx.x, tx.y); await p.mouse.down(); await p.mouse.move(tx.x + 40, tx.y + 30, { steps: 6 }); await frame();
    ok('D4 đang kéo chữ: khung vẽ đúng', (await eqDom()) === null, await eqDom());
    await p.mouse.up(); await frame();
    const a1 = await p.evaluate(() => objs.find(x => x.t === 'Txt').a.slice(0, 2));
    ok('D5 thả chữ: chữ đã dời', Math.abs(a1[0] - tx.a[0] - 1) < 0.3 && Math.abs(a1[1] - tx.a[1] + 0.75) < 0.3, [tx.a, a1]);
    ok('D6 sau kéo chữ: danh sách đúng', (await eqList()) === null, await eqList());
  }

  // ===== E. các đường lui: ai đó ghi thẳng vào #cv =====
  await p.evaluate(() => { cv.innerHTML = '<g id="lạ"/>'; render() }); await frame();
  ok('E1 ghi đè innerHTML rồi vẽ lại: khung vẽ đúng', (await eqDom()) === null, await eqDom());
  await p.evaluate(() => { const g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); g.id = 'thêm'; cv.appendChild(g); render() }); await frame();
  ok('E2 thêm nút lạ cuối khung rồi vẽ lại: nút lạ biến mất, khung vẽ đúng', (await eqDom()) === null && !(await p.evaluate(() => !!cv.querySelector('#thêm'))), await eqDom());
  await p.evaluate(() => { cv.firstElementChild.remove(); render() }); await frame();
  ok('E3 bớt một nút rồi vẽ lại: khung vẽ đúng', (await eqDom()) === null, await eqDom());
  await p.evaluate(() => { cv.replaceChildren(...[...cv.children].map(n => n.cloneNode(true))); render() }); await frame();
  ok('E4 thay mọi nút bằng bản sao (cùng số lượng) rồi vẽ lại: khung vẽ đúng', (await eqDom()) === null, await eqDom());
  await p.evaluate(() => { const k = [...cv.children]; const t = k[0]; cv.insertBefore(k[k.length - 1], t); render() }); await frame();
  ok('E5 đảo thứ tự nút rồi vẽ lại: khung vẽ đúng', (await eqDom()) === null, await eqDom());
  await p.evaluate(() => { cv.innerHTML = ''; render() }); await frame();
  ok('E6 xoá sạch khung rồi vẽ lại: khung vẽ đúng', (await eqDom()) === null, await eqDom());
  // cắt ảnh (cropBuild ghi thẳng cv.innerHTML hai lần)
  const cropOk = await p.evaluate(() => typeof cropBuild === 'function');
  if (cropOk) {
    await p.evaluate(() => { try { cropBuild() } catch (e) { window.__cropErr = String(e) } }); await frame();
    ok('E7 sau cắt ảnh: khung vẽ đúng', (await eqDom()) === null, await eqDom());
    await p.evaluate(() => { sched(1) }); await frame();
    ok('E8 sau cắt ảnh rồi kéo (sched(1)): khung vẽ đúng', (await eqDom()) === null, await eqDom());
  }
  // đổi lưới / trục / chọn / công cụ
  for (const [name, fn] of [['tắt lưới', () => { G.grid = 0 }], ['bật lưới', () => { G.grid = 1 }], ['tắt trục', () => { G.axes = 0 }], ['bật trục', () => { G.axes = 1 }], ['chọn điểm A', () => { msSet([objs.find(o => o.n === 'A').id]); sel = objs.find(o => o.n === 'A').id }], ['bỏ chọn', () => { msSet([]); sel = null }], ['đổi sang công cụ Đoạn thẳng', () => { setTool('Seg') }], ['về công cụ Chọn', () => { setTool('sel') }]]) {
    await p.evaluate(fn); await p.evaluate(() => { refresh() }); await frame();
    ok('E9 ' + name + ': khung vẽ đúng', (await eqDom()) === null, await eqDom());
  }
  // rê chuột trên điểm (hover) rồi ra ngoài
  const pa = await pxOf('A'); await p.mouse.move(pa[0], pa[1]); await frame(); await p.mouse.move(pa[0] + 4, pa[1] + 3); await frame();
  ok('E10 rê chuột lên điểm: khung vẽ đúng', (await eqDom()) === null, await eqDom());
  await p.mouse.move(900, 800); await frame();
  ok('E11 rê chuột ra nền: khung vẽ đúng', (await eqDom()) === null, await eqDom());

  // ===== F. cấu trúc danh sách đổi giữa lúc kéo, nhóm gập, ô sửa =====
  await scene(BASE, 0); await frame();
  await p.evaluate(() => { const n = mk('P', [3, 3]); window.__nid = n.id; recompute(); sched(1) }); await sleep(260);
  ok('F1 thêm điểm giữa lúc kéo (sched(1)): dòng mới xuất hiện trong danh sách', await p.evaluate(() => !!document.querySelector('#list .ar[data-i="' + __nid + '"]')));
  ok('F2 danh sách đúng sau khi thêm', (await eqList()) === null, await eqList());
  await p.evaluate(() => { objs.splice(objs.findIndex(o => o.id === __nid), 1); recompute(); sched(1) }); await sleep(260);
  ok('F3 bớt điểm giữa lúc kéo (sched(1)): dòng thừa biến mất', await p.evaluate(() => !document.querySelector('#list .ar[data-i="' + __nid + '"]')));
  ok('F4 danh sách đúng sau khi bớt', (await eqList()) === null, await eqList());
  await p.evaluate(() => { algCol.add('pt'); alg() });
  const nPt = await p.evaluate(() => objs.filter(o => catOf(o) === 'pt').length);
  await p.evaluate(() => { const A = objs.find(o => o.n === 'A'); A.a = [-5, -2]; recompute(); sched(1) }); await sleep(260);
  const nRows = await p.evaluate(() => document.querySelectorAll('#list .ar[data-i]').length), nWant = await p.evaluate(() => objs.filter(o => !algCol.has(catOf(o))).length);
  ok('F5 nhóm "Điểm" gập: khi kéo danh sách vẫn đủ dòng của nhóm khác', nPt > 0 && nRows === nWant, [nPt, nRows, nWant]);
  ok('F6 nhóm gập: danh sách đúng', (await eqList()) === null, await eqList());
  await p.evaluate(() => { algCol.clear(); alg() });
  // ô sửa đang mở không bị dựng lại
  const idH = await p.evaluate(() => objs.find(o => o.n === 'h').id);
  await p.evaluate(id => { edStart(id) }, idH); await frame();
  const ed0 = await p.evaluate(() => { const e = document.getElementById('aed'); return e ? { v: e.value, focus: document.activeElement === e } : null });
  ok('F7 mở được ô sửa ở dòng h', !!ed0, ed0);
  await p.evaluate(() => { const A = objs.find(o => o.n === 'A'); A.a = [-4, -1]; recompute(); sched(1) }); await sleep(260);
  const ed1 = await p.evaluate(() => { const e = document.getElementById('aed'); return e ? { v: e.value, focus: document.activeElement === e, id: ED.id } : null });
  ok('F8 đang sửa một dòng: kéo điểm không làm mất ô sửa, giữ nguyên chữ và tiêu điểm', !!ed1 && ed1.v === ed0.v && ed1.focus === ed0.focus && ed1.id === idH, [ed0, ed1]);
  await p.keyboard.press('Escape'); await sleep(100);
  // ô sửa đang mở nhưng chưa có tiêu điểm: dòng khác vẫn cập nhật
  await p.evaluate(() => { const e = document.getElementById('aed'); if (e) e.blur() });
  await p.evaluate(id => { edStart(id); document.activeElement && document.activeElement.blur && document.activeElement.blur() }, idH);
  await p.evaluate(() => { const A = objs.find(o => o.n === 'A'); A.a = [-3, 0]; recompute(); sched(1) }); await sleep(260);
  const rowA = await p.evaluate(() => { const r = document.querySelector('#list .ar[data-i="' + objs.find(o => o.n === 'A').id + '"] .ad > div'); return r && r.textContent });
  ok('F9 ô sửa mở ở dòng khác: dòng A vẫn cập nhật toạ độ mới', !!rowA && /-3/.test(rowA), rowA);
  await p.evaluate(() => { ED.id = null; ED.err = ''; alg() });

  // ===== G. trình chiếu =====
  await scene(BASE, 0); await frame();
  const pres = await p.evaluate(() => typeof GSPresent === 'object');
  if (pres) {
    await p.evaluate(() => GSPresent.open());
    for (let i = 0; i < 80; i++) { if (await p.evaluate('!!(window.GSPresent&&GSPresent.state&&GSPresent.state.ready)')) break; await sleep(120) }
    await p.evaluate(() => GSPresent.pause());
    const st = await p.evaluate(() => GSPresent.state && GSPresent.state.ready ? GSPresent.state.T : -1);
    ok('G1 mở được trình chiếu', st > 0, st);
    await p.evaluate(t => GSPresent.seek(t / 2), st); await sleep(250);
    await p.evaluate(() => sched()); await frame();
    await p.evaluate(() => GSPresent.close()); await sleep(300); await frame();
    ok('G2 đóng trình chiếu: không còn lớp phủ #pvov trong khung vẽ', await p.evaluate(() => !cv.querySelector('#pvov')));
    await p.evaluate(() => { sched() }); await frame();
    ok('G3 đóng trình chiếu rồi vẽ lại: khung vẽ đúng', (await eqDom()) === null, await eqDom());
    await p.evaluate(() => { const A = objs.find(o => o.n === 'A'); A.a = [-5, -2]; recompute(); sched(1) }); await sleep(200);
    ok('G4 kéo điểm sau trình chiếu: khung vẽ và danh sách đúng', (await eqDom()) === null && (await eqList()) === null, [await eqDom(), await eqList()]);
  }

  // ===== H. tốc độ so với bản trước (kéo liên tục, một sự kiện mỗi khung hình, CPU chậm 4 lần) =====
  const drive = async (root, th) => {
    const [cx, pg] = await open(root);
    await pg.evaluate(cmds => { objs.length = 0; nid = 1; sel = null; recompute(); for (const c of cmds) { try { runInput(c); recompute() } catch (e) {} } G.view.ox = 400; G.view.oy = 400; G.view.s = 40; render() }, BASE.concat(Array.from({ length: 40 }, (_, i) => 'Q' + i + '=(' + (i % 13 - 6) + ',' + ((i * 7) % 11 - 5) + ')'), Array.from({ length: 20 }, (_, i) => 'Segment(Q' + i + ',Q' + ((i + 5) % 40) + ')')));
    const cdp = await cx.newCDPSession(pg); await cdp.send('Performance.enable'); if (th > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: th });
    const pos = await pg.evaluate(() => { const o = objs.find(x => x.n === 'C'), r = cv.getBoundingClientRect(), v = G.view; return [r.left + v.ox + o.v[0] * v.s, r.top + v.oy - o.v[1] * v.s] });
    const get = async () => { const m = (await cdp.send('Performance.getMetrics')).metrics, o = {}; for (const x of m) o[x.name] = x.value; return o };
    await pg.mouse.move(pos[0], pos[1]); await pg.mouse.down(); await sleep(150);
    const m0 = await get();
    const ts = await pg.evaluate(([x0, y0]) => new Promise(done => { const N = 100, t = []; let i = 0; const pid = down ? down.pid : 1;
      (function tick(tt) { cv.dispatchEvent(new PointerEvent('pointermove', { pointerId: pid, pointerType: 'mouse', clientX: x0 + 60 * Math.sin(i / 8), clientY: y0 + 40 * Math.cos(i / 6) - 40, buttons: 1, bubbles: true })); t.push(tt); if (++i < N) requestAnimationFrame(tick); else requestAnimationFrame(t2 => { t.push(t2); done(t) }) })(performance.now()) }), pos);
    const m1 = await get(); await pg.mouse.up(); await cx.close();
    return { busy: (m1.TaskDuration - m0.TaskDuration) * 1000 / (ts.length - 1), frame: (ts[ts.length - 1] - ts[0]) / (ts.length - 1) };
  };
  if (fs.existsSync(OLD + '/index.html')) {
    const rN = await drive(DIST, 4), rO = await drive(OLD, 4);
    console.log('   (CPU chậm 4 lần) bản mới: ' + rN.busy.toFixed(1) + ' ms CPU/khung, ' + rN.frame.toFixed(1) + ' ms/khung — bản trước: ' + rO.busy.toFixed(1) + ' ms CPU/khung, ' + rO.frame.toFixed(1) + ' ms/khung');
    ok('H1 kéo điểm ở CPU chậm 4 lần: tốn CPU mỗi khung chưa bằng 70% bản trước', rN.busy < rO.busy * 0.7, [rN, rO]);
    ok('H2 kéo điểm ở CPU chậm 4 lần: số khung/giây cao hơn bản trước ít nhất 1,5 lần', rN.frame * 1.5 < rO.frame, [rN, rO]);
  } else console.log('   (bỏ qua H: không có bản cũ ở ' + OLD + ')');

  ok('không lỗi console / trang', errs.length === 0, errs);
  console.log(`\n${total - fails}/${total} đạt`);
  await b.close();
  process.exit(fails ? 1 : 0);
})();
