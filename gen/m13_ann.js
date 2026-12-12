// #44: chú thích sách giáo khoa — dấu song song, đường ghi kích thước, ngoặc nhọn, chú thích có mũi tên
const { chromium } = require('playwright');
const S = process.argv[2], DIST = S + '/build/geometry-studio-dist';
const sleep = ms => new Promise(r => setTimeout(r, ms));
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
  const toPage = (x, y) => p.evaluate(([x, y]) => { const r = cv.getBoundingClientRect(), v = G.view; return { x: r.left + v.ox + x * v.s, y: r.top + v.oy - y * v.s } }, [x, y]);
  const scene = () => p.evaluate(() => {
    objs.length = 0; nid = 1; sel = null; pend = []; setTool('sel');
    const [A, B, C, D] = [[-4, -2], [2, -2], [4, 1.5], [-2, 1.5]].map(q => mk('P', q));
    const ab = mk('Seg', [A.id, B.id]), bc = mk('Seg', [B.id, C.id]), cd = mk('Seg', [C.id, D.id]), da = mk('Seg', [D.id, A.id]);
    recompute(); commit();
    return { A: A.id, B: B.id, C: C.id, D: D.id, ab: ab.id, bc: bc.id, cd: cd.id, da: da.id };
  });
  const O = id => p.evaluate(id => { const o = byId(id); return o ? { t: o.t, a: o.a, s: o.s, v: o.v ? JSON.parse(JSON.stringify(o.v)) : null, n: o.n } : null }, id);
  const find = t => p.evaluate(t => objs.filter(o => o.t === t).map(o => o.id), t);

  // 1) đăng ký công cụ + thư viện
  let ids = await scene();
  const reg = await p.evaluate(() => ({ has: ['XDim', 'XBrace', 'XCall'].map(k => !!EXTRA[k]), cat: Object.values(EXTRA).filter(e => /^X(Dim|Brace|Call)$/.test(e.id || '')).length, t: ['XDim', 'XBrace', 'XCall'].map(k => T[k] && T[k].l), ic: ['XDim', 'XBrace', 'XCall'].map(k => (ICONS[k] || '').length > 30), sect: JSON.stringify(EXTRA_SECTIONS).includes('Chú thích') }));
  ok('ba công cụ chú thích đã đăng ký (không có biểu tượng hình vẽ)', reg.has.every(Boolean) && reg.ic.every(x => !x) && reg.sect, reg);
  await p.evaluate(() => GSLib.open()); await sleep(300);
  await p.fill('#libq', 'kich thuoc'); await sleep(150);
  const sr = await p.evaluate(() => [...document.querySelectorAll('#libgrid .lcard')].map(c => c.dataset.id));
  ok('thư viện tìm "kich thuoc" ra XDim', sr.includes('XDim'), sr);
  await p.fill('#libq', 'ngoac'); await sleep(150);
  const sr2 = await p.evaluate(() => [...document.querySelectorAll('#libgrid .lcard')].map(c => c.dataset.id));
  ok('thư viện tìm "ngoac" ra XBrace', sr2.includes('XBrace'), sr2);
  await p.fill('#libq', 'chu thich'); await sleep(150);
  const sr3 = await p.evaluate(() => [...document.querySelectorAll('#libgrid .lcard')].map(c => c.dataset.id));
  ok('thư viện tìm "chu thich" ra cả ba', ['XDim', 'XBrace', 'XCall'].every(k => sr3.includes(k)), sr3);
  await p.evaluate(() => document.getElementById('lib').close()); await sleep(100);

  // 2) công cụ Đánh dấu: một đoạn đổi vòng 0→1→2→3 vạch →1→2 mũi tên →0
  const mid = await toPage(-1, -2);
  await p.evaluate(() => setTool('Mark'));
  const seq = [];
  for (let i = 0; i < 6; i++) { await p.mouse.click(mid.x, mid.y); await sleep(60); const o = await O(ids.ab); seq.push((+o.s.tk || 0) + '/' + (+o.s.pm || 0)) }
  ok('Đánh dấu đổi vòng 1,2,3 vạch → 1,2 mũi tên → bỏ', JSON.stringify(seq) === JSON.stringify(['1/0', '2/0', '3/0', '0/1', '0/2', '0/0']), seq);
  await p.mouse.click(mid.x, mid.y); await p.mouse.click(mid.x, mid.y); await p.mouse.click(mid.x, mid.y); await p.mouse.click(mid.x, mid.y); await sleep(60); // pm=1
  const svgPm = await p.evaluate(() => (draw(true).match(/stroke-width="1\.6" stroke-linejoin="round"/g) || []).length);
  ok('một mũi tên song song vẽ ra đúng 1 nét ">"', svgPm === 1, svgPm);
  // hai cạnh đối cùng chiều dù vẽ ngược (CD vẽ từ C sang D)
  await p.evaluate(([ab, cd]) => { byId(ab).s.pm = 1; byId(cd).s.pm = 1; recompute(); render() }, [ids.ab, ids.cd]);
  const dirs = await p.evaluate(([ab, cd]) => { const g = o => annChev([0, 0], [1, 0], 1, x => x) && null; const code = tzGenerate({ ...TZ, wrap: 'tikz' }); const L = code.split('\n').filter(l => /line width=0\.4pt\] \([^)]*\) -- \([^)]*\) -- \(/.test(l)); const tip = l => { const m = [...l.matchAll(/\(([-\d.]+),([-\d.]+)\)/g)].map(x => [+x[1], +x[2]]); return m[1][0] - m[0][0] }; return L.map(tip) }, [ids.ab, ids.cd]);
  ok('mũi tên của hai cạnh song song cùng chiều trong TikZ', dirs.length >= 2 && dirs.every(d => d < 0 === dirs[0] < 0), dirs);

  // 3) bảng thuộc tính của đoạn thẳng có "Mũi tên song song"
  await p.evaluate(() => setTool('sel'));
  await p.mouse.click(mid.x, mid.y); await sleep(120);
  const hasField = await p.evaluate(() => /Mũi tên song song/.test(document.getElementById('props').textContent));
  ok('bảng thuộc tính đoạn có ô "Mũi tên song song"', hasField);
  await p.evaluate(() => { const s = document.querySelector('#props select[data-k="pm"]'); s.value = '2'; s.dispatchEvent(new Event('input', { bubbles: true })); s.dispatchEvent(new Event('change', { bubbles: true })) }); await sleep(100);
  ok('đổi ô → s.pm = 2', (await O(ids.ab)).s.pm == 2, (await O(ids.ab)).s);
  await p.evaluate(([a, c]) => { byId(a).s.pm = 0; byId(c).s.pm = 0; recompute(); render() }, [ids.ab, ids.cd]);
  // menu chuột phải của đoạn có mục "Mũi tên song song"
  await p.mouse.click(5, 5); await p.mouse.click(mid.x, mid.y, { button: 'right' }); await sleep(200);
  // v14.3: menu chia nhóm, mục cùng chức năng gộp thành một hàng nút ("Song song: 1 | 2 | Bỏ"); nghĩa đầy đủ nằm ở tên truy cập (aria-label)
  const cmTxt = await p.evaluate(() => { const m = document.getElementById('cm'); if (m.style.display === 'none') return ''; return [...m.querySelectorAll('[data-a]')].map(e => e.dataset.a + '=' + e.textContent.trim() + '|' + (e.getAttribute('aria-label') || '')).join(' ; ') + ' || ' + [...m.querySelectorAll('.cmh,.cml')].map(e => e.textContent).join(',') });
  ok('menu chuột phải đoạn có "Mũi tên song song" (nhóm Ký hiệu, hàng Song song: 1 | 2 | Bỏ)', /pm2=2\|Mũi tên song song: 2/.test(cmTxt) && /pm0=Bỏ\|Bỏ mũi tên song song/.test(cmTxt) && /Ký hiệu,.*Song song/.test(cmTxt), cmTxt.slice(0, 300));
  await p.click('#cm [data-a="pm2"]'); await sleep(120);
  ok('chọn mục menu → s.pm = 2', (await O(ids.ab)).s.pm == 2, (await O(ids.ab)).s);
  await p.mouse.click(mid.x, mid.y, { button: 'right' }); await sleep(150); await p.click('#cm [data-a="pm0"]'); await sleep(100);
  ok('"Bỏ mũi tên song song" → s.pm = 0', !(+(await O(ids.ab)).s.pm), (await O(ids.ab)).s);

  // 4) dựng bằng công cụ (nhấp điểm) — phía mặc định ra ngoài hình
  const pA = await toPage(-4, -2), pB = await toPage(2, -2), pC = await toPage(4, 1.5), pD = await toPage(-2, 1.5);
  await p.evaluate(() => setTool('XDim')); await p.mouse.click(pA.x, pA.y); await p.mouse.click(pB.x, pB.y); await sleep(100);
  const dim = (await find('Dim'))[0], dimO = await O(dim);
  ok('XDim: dựng Dim(A,B), khoảng cách âm (xuống dưới, ra ngoài hình)', dimO && dimO.t === 'Dim' && dimO.a[0] === ids.A && dimO.a[1] === ids.B && dimO.a[2] < 0 && Math.abs(dimO.v.d - 6) < 1e-9, dimO);
  await p.evaluate(() => setTool('XBrace')); await p.mouse.click(pD.x, pD.y); await p.mouse.click(pC.x, pC.y); await sleep(100);
  const brace = (await find('Brace'))[0], brO = await O(brace);
  ok('XBrace: dựng Brace(D,C), phía trên (ra ngoài hình)', brO && brO.t === 'Brace' && brO.a[2] > 0, brO);
  await p.evaluate(() => setTool('XCall')); await p.mouse.click(pC.x, pC.y); await sleep(200);
  const dlg = await p.evaluate(() => { const d = document.getElementById('md'); return d.open ? { open: true, title: document.getElementById('mdt').textContent } : { open: false } });
  ok('XCall: hỏi nội dung chữ', dlg.open && /chú thích/i.test(dlg.title), dlg);
  await p.fill('#mdf [data-f="t"]', 'Đỉnh C'); await p.click('#mdo'); await sleep(150);
  const call = (await find('Call'))[0], caO = await O(call);
  ok('XCall: dựng Call(C) với chữ đã nhập', caO && caO.a[0] === ids.C && caO.a[3] === 'Đỉnh C' && Math.abs(caO.a[1]) > 0 && Math.abs(caO.a[2]) > 0, caO);
  await p.evaluate(id => { const o = byId(id); o.a[1] = 2.2; o.a[2] = 1.6; recompute(); commit() }, call); // đường dẫn dài hơn, nhấp giữa không trúng nhãn điểm C
  await p.evaluate(() => setTool('sel'));
  const names = await p.evaluate(() => ['Dim', 'Brace', 'Call'].map(t => objs.find(o => o.t === t).n));
  ok('tên đối tượng riêng (kt, ng, cc), không chiếm chữ cái của đường', JSON.stringify(names) === JSON.stringify(['kt', 'ng', 'cc']), names);
  const algTxt = await p.evaluate(() => document.getElementById('alg') ? document.getElementById('alg').textContent : [...document.querySelectorAll('.ac')].map(e => e.textContent).join('|'));
  ok('danh sách đại số có nhóm "Chú thích"', /Chú thích/.test(algTxt), algTxt.slice(0, 200));

  // 5) chọn bằng nhấp chuột: đường kích thước, ngoặc, mũi tên dẫn, chữ
  const geo = await p.evaluate(([d, br, c]) => { const D = byId(d), B = byId(br), C = byId(c); const gd = annGeom(D, pt => pt * 1.5 / G.view.s), gb = annGeom(B, pt => pt * 1.5 / G.view.s), gc = annGeom(C, pt => pt * 1.5 / G.view.s, 0, 0); return { dimMid: gd.mid, tip: gb.tip, leadMid: gc.lead ? [(gc.lead.a[0] + gc.lead.b[0]) / 2, (gc.lead.a[1] + gc.lead.b[1]) / 2] : null, T: callT(C) } }, [dim, brace, call]);
  const selId = () => p.evaluate(() => sel);
  const clickAt = async q => { const w = await toPage(q[0], q[1]); await p.mouse.click(w.x, w.y); await sleep(80); return selId() };
  await p.mouse.click(5, 5); await sleep(50);
  ok('nhấp lên đường kích thước → chọn Dim', (await clickAt([geo.dimMid[0] + 0.5, geo.dimMid[1]])) === dim);
  ok('nhấp lên đỉnh ngoặc → chọn Brace', (await clickAt(geo.tip)) === brace);
  const selLead = geo.leadMid ? await clickAt(geo.leadMid) : null; const dbgH = await p.evaluate(([x, y]) => { const r = cv.getBoundingClientRect(), v = G.view; const h = hit({ clientX: r.left + v.ox + x * v.s, clientY: r.top + v.oy - y * v.s }); return h ? h.t + ':' + h.id : null }, geo.leadMid);
  ok('nhấp lên mũi tên dẫn → chọn Call', selLead === call, { selLead, call, dbgH, geo });
  await p.mouse.click(5, 5); await sleep(50);
  ok('nhấp lên chữ chú thích → chọn Call', (await clickAt(geo.T)) === call);
  await p.mouse.click(5, 5); await sleep(50);
  ok('nhấp chỗ trống → không chọn gì', (await clickAt([0, 4.2])) == null, await selId());

  // 6) kéo chữ chú thích: dời tương đối so với điểm, điểm đứng yên
  const before = await O(call), pBefore = await O(ids.C);
  const t0 = await toPage(geo.T[0], geo.T[1]);
  await p.mouse.move(t0.x, t0.y); await p.mouse.down(); await p.mouse.move(t0.x + 30, t0.y - 20, { steps: 5 }); await p.mouse.move(t0.x + 60, t0.y - 40, { steps: 5 }); await p.mouse.up(); await sleep(120);
  const after = await O(call), s = await p.evaluate(() => G.view.s);
  ok('kéo chữ: a[1], a[2] dời theo chuột', Math.abs((after.a[1] - before.a[1]) - 60 / s) < 0.03 && Math.abs((after.a[2] - before.a[2]) - 40 / s) < 0.03, { b: before.a, a: after.a, s });
  ok('kéo chữ: điểm C không dời', JSON.stringify((await O(ids.C)).a) === JSON.stringify(pBefore.a));
  await p.evaluate(() => undo(-1)); await sleep(80);
  ok('hoàn tác đưa chữ về chỗ cũ', JSON.stringify((await O(call)).a) === JSON.stringify(before.a), (await O(call)).a);
  await p.evaluate(() => undo(1)); await sleep(80);

  // 7) phụ thuộc: kéo điểm → số đo, ngoặc, chữ chạy theo; xoá điểm → chú thích mất theo
  await p.evaluate(id => { byId(id).a = [3, -2]; recompute(); render() }, ids.B);
  const d2 = await O(dim);
  ok('dời B: Dim cập nhật độ dài 7', Math.abs(d2.v.d - 7) < 1e-9, d2.v);
  const code1 = await p.evaluate(() => tzGenerate({ ...TZ, wrap: 'tikz' }));
  ok('TikZ có số đo mới $7.00$', /\$7\.00\$/.test(code1));
  ok('TikZ có đủ: mũi tên hai đầu, ngoặc Bézier, mũi tên dẫn, chữ chú thích', /\[gs-de, <->\]/.test(code1) && /\.\. controls/.test(code1) && /\[gs-de, ->\]/.test(code1) && /\{Đỉnh C\}/.test(code1));
  ok('TikZ không có NaN/undefined', !/NaN|undefined/.test(code1));
  const svg = await p.evaluate(() => draw(true));
  ok('SVG xuất ra có chữ "7.00" và "Đỉnh C"', />7\.00</.test(svg) && />Đỉnh C</.test(svg));
  await p.evaluate(id => { byId(id).s.lt = '$c$'; recompute(); render() }, dim);
  const code2 = await p.evaluate(() => tzGenerate({ ...TZ, wrap: 'tikz' }));
  ok('số ghi tuỳ ý $c$ thay số đo tự động', /\{\$c\$\}/.test(code2) && !/\$7\.00\$/.test(code2));
  await p.evaluate(id => { byId(id).s.lt = ''; byId(id).s.ls = 0; recompute(); render() }, dim);
  ok('bỏ "Hiện" thì không in số đo', !/\$7\.00\$/.test(await p.evaluate(() => tzGenerate({ ...TZ, wrap: 'tikz' }))));
  await p.evaluate(id => { byId(id).s.ls = 1; recompute(); render() }, dim);

  // 8) bảng thuộc tính của chú thích
  await p.evaluate(id => { sel = id; refresh() }, dim); await sleep(100);
  const pr = await p.evaluate(() => document.getElementById('props').textContent);
  ok('Dim: có ô "Khoảng cách", "Số ghi"', /Khoảng cách/.test(pr) && /Số ghi/.test(pr), pr.slice(0, 160));
  await p.evaluate(id => { sel = id; refresh() }, brace); await sleep(100);
  const pr2 = await p.evaluate(() => document.getElementById('props').textContent);
  ok('Brace: có ô "Độ sâu", "Chữ ghi"', /Độ sâu/.test(pr2) && /Chữ ghi/.test(pr2), pr2.slice(0, 160));
  await p.evaluate(id => { sel = id; refresh() }, call); await sleep(100);
  const pr3 = await p.evaluate(() => document.getElementById('props').textContent);
  ok('Call: có ô "Nội dung", "Dời ngang"', /Nội dung/.test(pr3) && /Dời ngang/.test(pr3), pr3.slice(0, 160));
  await p.evaluate(() => { const i = document.querySelector('#props input[data-ai="3"]'); i.value = 'Điểm C'; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })) }); await sleep(100);
  ok('sửa ô Nội dung đổi chữ chú thích', (await O(call)).a[3] === 'Điểm C', (await O(call)).a);
  // bấm đúp vào chữ → hộp sửa
  const tt = await toPage(geo.T[0] + (after.a[1] - before.a[1]), geo.T[1] + (after.a[2] - before.a[2]));
  await p.mouse.click(5, 5); await p.mouse.dblclick(tt.x, tt.y); await sleep(250);
  const dl2 = await p.evaluate(() => { const d = document.getElementById('md'); return d.open ? { open: true, v: d.querySelector('[data-f]').value } : { open: false } });
  ok('bấm đúp chữ chú thích mở hộp sửa với nội dung hiện tại', dl2.open && dl2.v === 'Điểm C', dl2);
  if (dl2.open) { await p.fill('#mdf [data-f="t"]', 'Góc C'); await p.click('#mdo'); await sleep(100) }
  ok('sửa xong: nội dung mới "Góc C"', (await O(call)).a[3] === 'Góc C', (await O(call)).a);

  // 9) lưu/nạp JSON giữ nguyên chú thích và dấu song song
  await p.evaluate(([ab]) => { byId(ab).s.pm = 2; recompute() }, [ids.ab]);
  const rt = await p.evaluate(() => { const j = snap(); load(j); return { n: objs.filter(isAnn).length, pm: objs.find(o => o.t === 'Seg').s.pm, ok: objs.filter(isAnn).every(o => o.v) } });
  ok('lưu → nạp lại: còn 3 chú thích, dấu song song, tính lại được', rt.n === 3 && rt.pm == 2 && rt.ok, rt);

  // 10) xoá điểm → chú thích phụ thuộc mất theo
  const nBefore = await p.evaluate(() => objs.length);
  const bw = await toPage(3, -2);
  await p.mouse.click(bw.x, bw.y); await sleep(80); await p.keyboard.press('Delete'); await sleep(150);
  const left = await p.evaluate(() => objs.filter(isAnn).map(o => o.t));
  ok('xoá điểm B → Dim mất theo, Brace/Call còn', !left.includes('Dim') && left.includes('Brace') && left.includes('Call'), left);

  // 11) suy biến: hai điểm trùng
  const dg = await p.evaluate(() => { const P1 = mk('P', [1, 1]), P2 = mk('P', [1, 1]); const d = mk('Dim', [P1.id, P2.id, .5]), b = mk('Brace', [P1.id, P2.id, .5]); recompute(); render(); let e = null; try { tzGenerate({ ...TZ, wrap: 'tikz' }); draw(true) } catch (x) { e = x.message } return { dv: d.v, bv: b.v, e } });
  ok('hai điểm trùng: không lỗi, không vẽ', dg.dv == null && dg.bv == null && dg.e == null, dg);

  // 12) mã TikZ khớp cỡ chữ & chế độ standalone
  const sa = await p.evaluate(() => tzGenerate({ ...TZ, wrap: 'standalone', docpt: '12' }));
  ok('standalone 12pt có tikz hoàn chỉnh', /\\begin\{tikzpicture\}/.test(sa) && /\\end\{tikzpicture\}/.test(sa));

  // 13) xem trước: kéo nhãn số đo bằng chuột → s.tl, mã dùng shift
  await p.evaluate(() => { objs.length = 0; nid = 1; sel = null;
    const [A, B, C] = [[0, 0], [6, 0], [3, 4]].map(q => mk('P', q)); mk('Seg', [A.id, B.id]); mk('Seg', [B.id, C.id]); mk('Seg', [C.id, A.id]);
    mk('Dim', [A.id, B.id, -.8]); mk('Brace', [A.id, C.id, -.6]).s.lt = 'm'; mk('Call', [C.id, 2.2, .6, 'top']); recompute(); commit() });
  await p.evaluate(() => TZX.ready()); await p.click('#exportBtn'); await sleep(900);
  const lblBox = async txt => p.evaluate(txt => { const g = [...document.querySelectorAll('#tzpv .tzn[data-lm]')].find(n => n.textContent.replace(/\s/g, '') === txt); if (!g) return null; const r = g.querySelector('.tzhit').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } }, txt);
  for (const [txt, key] of [['6.00', 'Dim'], ['m', 'Brace'], ['top', 'Call']]) {
    const bb = await lblBox(txt);
    if (!bb) { ok('xem trước có nhãn kéo được: ' + txt, false, 'không thấy'); continue }
    await p.mouse.move(bb.x, bb.y); await p.mouse.down(); await p.mouse.move(bb.x + 14, bb.y - 10, { steps: 4 }); await p.mouse.up(); await sleep(250);
    const tl = await p.evaluate(t => { const o = objs.find(o => o.t === t); return o.s.tl }, key);
    ok('kéo nhãn ' + key + ' trong xem trước → s.tl lưu độ dời', Array.isArray(tl) && (Math.abs(tl[0]) > 3 || Math.abs(tl[1]) > 3), tl);
  }
  const code3 = await p.evaluate(() => tzGenerate({ ...TZ, wrap: 'tikz' }));
  ok('mã TikZ dùng [shift={…}] cho nhãn đã kéo', (code3.match(/\[shift=\{\(/g) || []).length >= 3, (code3.match(/\[shift=\{\(/g) || []).length);
  const warn = await p.evaluate(() => { const w = document.getElementById('tzwarn'); return w && w.style.display !== 'none' ? w.textContent : '' });
  ok('xem trước không cảnh báo cấu trúc lạ', warn === '', warn);
  await p.screenshot({ path: S + '/shots/m13-ann-preview.png' });

  console.log('errs', JSON.stringify(errs));
  ok('không có lỗi JS', errs.length === 0, errs);
  console.log(fails ? 'FAILS ' + fails : 'ALL PASS');
  await b.close();
  process.exit(fails ? 1 : 0);
})();
