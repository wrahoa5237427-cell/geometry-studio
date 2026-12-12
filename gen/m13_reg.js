// #46: miền tô theo phép toán (RegOp): đúng/sai của từng điểm (so với công thức độc lập), điểm ảnh thật của SVG, TikZ, menu, thuộc tính, undo
const { chromium } = require('playwright');
const S = process.argv[2], DIST = S + '/build/geometry-studio-dist';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]], len = a => Math.hypot(a[0], a[1]), crs = (a, b) => a[0] * b[1] - a[1] * b[0];
// ----- công thức độc lập (không dùng rgShape/rgIn) -----
const mod = x => ((x % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
function inRaw(o, p) {
  const v = o.v;
  if (o.circ) return len(sub(p, v.c)) <= v.r;
  if (o.t === 'Poly') { let c = false; for (let i = 0, j = v.length - 1; i < v.length; j = i++) { const a = v[i], b = v[j]; if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c } return c }
  if (len(sub(p, v.c)) > v.r) return false;
  const rel = v.sw >= 0 ? mod(Math.atan2(p[1] - v.c[1], p[0] - v.c[0]) - v.a0) : mod(v.a0 - Math.atan2(p[1] - v.c[1], p[0] - v.c[0]));
  if (/^Sect/.test(o.t)) return rel <= Math.abs(v.sw);
  // cung khép bằng dây: cùng phía với điểm giữa cung đối với dây
  const e = t => [v.c[0] + v.r * Math.cos(t), v.c[1] + v.r * Math.sin(t)], E0 = e(v.a0), E1 = e(v.a0 + v.sw), M = e(v.a0 + v.sw / 2), d = sub(E1, E0);
  return crs(d, sub(p, E0)) * crs(d, sub(M, E0)) >= 0;
}
const evalOp = (op, ins) => { const n = ins.length; return op === 'u' ? ins.some(Boolean) : op === 'x' ? ins.filter(Boolean).length % 2 === 1 : op === 'd' ? ins[0] && !ins.slice(1).some(Boolean) : op === 'e' ? ins[n - 1] && !ins.slice(0, n - 1).some(Boolean) : ins.every(Boolean) };
// ----- các hình thử -----
const SH = {
  c1: { k: 'circ', c: [-1, 0], r: 2.2 }, c2: { k: 'circ', c: [1, 0.5], r: 2.0 }, c3: { k: 'circ', c: [0, -1.5], r: 1.5 },
  sq: { k: 'poly', p: [[-2, -2], [1, -2], [1, 1], [-2, 1]] },                    // ngược chiều kim đồng hồ
  tri: { k: 'poly', p: [[-1, 2], [2.5, 2], [0.5, -2.5]] },                        // cùng chiều kim đồng hồ (kiểm chuẩn hóa)
  semi: { k: 'semi', a: [-3, 0.2], b: [2.5, -0.3] },                              // nửa hình tròn
  q4: { k: 'sectC', o: [0, 0], b: [2.5, 0], c: [0, 2.5] },                        // quạt 90°
  s250: { k: 'sectC', o: [0.3, 0.2], b: [2.5, 0.2], c: [1.2, -1.2] },             // quạt lớn hơn 180°
  a100: { k: 'arcC', o: [0, 0], b: [2.6, 0.3], c: [-0.5, 2.5] },                  // viên phân nhỏ
  a250: { k: 'arcC', o: [0.2, 0], b: [2.4, 0], c: [1.5, -1.8] },                  // viên phân lớn
  s3cw: { k: 'sect3', a: [2.5, 0.5], b: [0, 2.7], c: [-2.4, 0.3] },               // quạt ba điểm đi ngược chiều
  s3ccw: { k: 'sect3', a: [-2.4, 0.3], b: [0, 2.7], c: [2.5, 0.5] },
  arc3: { k: 'arc3', a: [-2, -1], b: [0.4, -2.6], c: [2.3, -0.8] }
};
(async () => {
  const b = await chromium.launch();
  const errs = []; let fails = 0, total = 0;
  const ok = (name, cond, extra) => { total++; if (!cond) fails++; console.log((cond ? 'OK  ' : 'FAIL') + ' ' + name + (cond ? '' : ' ' + JSON.stringify(extra))); };
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
  await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
  const p = await ctx.newPage();
  p.on('pageerror', e => errs.push('pageerror ' + e.message));
  p.on('console', m => { if (m.type() === 'error' && !/fonts\./.test(m.text())) errs.push('console ' + m.text()) });
  await p.goto('file://' + DIST + '/index.html'); await sleep(800);

  // dựng cảnh: các hình (ẩn) và trả về dữ liệu thô
  const scene = names => p.evaluate(([names, SH]) => {
    objs.length = 0; nid = 1; sel = null; pend = []; setTool('sel');
    const hp = q => { const o = mk('P', q); o.s.sh = 0; return o.id }, ids = [], raw = [];
    for (const n of names) {
      const s = SH[n]; let o;
      if (s.k === 'circ') { const c = hp(s.c), e = hp([s.c[0] + s.r, s.c[1]]); o = mk('Circ', [c, e]) }
      else if (s.k === 'poly') o = mk('Poly', s.p.map(hp));
      else if (s.k === 'semi') o = mk('Semi', [hp(s.a), hp(s.b)]);
      else if (s.k === 'sectC') o = mk('SectC', [hp(s.o), hp(s.b), hp(s.c)]);
      else if (s.k === 'arcC') o = mk('ArcC', [hp(s.o), hp(s.b), hp(s.c)]);
      else if (s.k === 'sect3') o = mk('Sect3', [hp(s.a), hp(s.b), hp(s.c)]);
      else if (s.k === 'arc3') o = mk('Arc3', [hp(s.a), hp(s.b), hp(s.c)]);
      o.s.sh = 0; ids.push(o.id); raw.push({ t: o.t, circ: s.k === 'circ', v: o.v ? JSON.parse(JSON.stringify(o.v)) : null });
    }
    recompute(); return { ids, raw };
  }, [names, SH]);
  const mkReg = (ids, op, extra) => p.evaluate(([ids, op, extra]) => { const o = mk('RegOp', ids, Object.assign({ op, fc: '#ff0000', fo: .25 }, extra || {})); return { id: o.id, ok: !!o.v, n: o.n } }, [ids, op, extra]);
  const insideAt = (id, pts) => p.evaluate(([id, pts]) => { const o = byId(id); return pts.map(q => rgInside(o, q)) }, [id, pts]);
  // điểm ảnh thật của SVG: alpha tại điểm (nằm trong miền → ≈ 64, ngoài → 0)
  const pixels = (px) => p.evaluate(async (px) => {
    const r = cv.getBoundingClientRect(), W = Math.round(r.width), H = Math.round(r.height);
    G.view = { ox: W / 2, oy: H / 2, s: 40 }; G.grid = 0; G.axes = 0;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${draw(true)}</svg>`;
    const img = new Image(); await new Promise((res, rej) => { img.onload = res; img.onerror = () => rej(new Error('svg lỗi')); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg) });
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.drawImage(img, 0, 0);
    return px.map(q => g.getImageData(q[0], q[1], 1, 1).data[3]);
  }, px);
  const dims = await p.evaluate(() => { const r = cv.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)] });
  const pxWorld = q => [(q[0] + 0.5 - dims[0] / 2) / 40, (dims[1] / 2 - (q[1] + 0.5)) / 40];   // tâm điểm ảnh -> toạ độ thế giới
  let seed = 12345; const rnd = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
  const samples = []; for (let i = 0; i < 900; i++) samples.push([-6 + 12 * rnd(), -5 + 10 * rnd()]);

  // ---- 1) đăng ký công cụ ----
  const reg = await p.evaluate(() => ({ n: Object.keys(EXTRA).length, tools: ['XRegI', 'XRegU', 'XRegD', 'XRegX'].map(k => !!EXTRA[k] && EXTRA[k].cat + '|' + EXTRA[k].n), secs: EXTRA_SECTIONS.map(s => s[0]) }));
  ok('4 công cụ Tô miền có trong thư viện, mã nhập HH', reg.tools.every(t => /^Tô miền\|HH$/.test(t)), reg.tools);
  ok('mục "Tô miền" nằm trước "Chú thích"', reg.secs.indexOf('Tô miền') >= 0 && reg.secs.indexOf('Tô miền') < reg.secs.indexOf('Chú thích'), reg.secs);

  // ---- 2) đúng/sai từng điểm so với công thức độc lập ----
  const names = Object.keys(SH), OPS = ['i', 'u', 'd', 'e', 'x'];
  let bad = 0, cnt = 0, firstBad = null;
  const pairs = []; for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) pairs.push([names[i], names[j]]);
  const triples = [['c1', 'c2', 'c3'], ['sq', 'c1', 'q4'], ['tri', 'semi', 'c2'], ['a100', 'a250', 'sq'], ['s250', 's3cw', 'tri'], ['c1', 'c2', 'c3', 'sq']];
  for (const combo of [...pairs, ...triples]) {
    const sc = await scene(combo);
    if (sc.raw.some(r => !r.v)) { bad++; firstBad = firstBad || ['hình không dựng được', combo]; continue }
    for (const op of OPS) {
      const rg = await mkReg(sc.ids, op); if (!rg.ok) { bad++; firstBad = firstBad || ['RegOp null', combo, op]; continue }
      const got = await insideAt(rg.id, samples);
      for (let i = 0; i < samples.length; i++) { const exp = !!evalOp(op, sc.raw.map(o => inRaw(o, samples[i]))); cnt++; if (exp !== got[i]) { bad++; firstBad = firstBad || [combo, op, samples[i], exp, got[i]] } }
      await p.evaluate(id => del(id), rg.id);
    }
  }
  ok(`rgInside khớp công thức độc lập (${pairs.length + triples.length} tổ hợp × 5 phép × 900 điểm = ${cnt})`, bad === 0, firstBad);

  // ---- 3) SVG thật: điểm ảnh trong/ngoài miền, mọi phép toán ----
  let pbad = 0, pcnt = 0, pFirst = null;
  const pxSamples = []; for (let i = 0; i < 260; i++) pxSamples.push([Math.round(dims[0] / 2 - 240 + 480 * rnd()), Math.round(dims[1] / 2 - 200 + 400 * rnd())]);
  const pxCombos = [['c1', 'c2'], ['c1', 'sq'], ['sq', 'tri'], ['semi', 'c2'], ['q4', 'c1'], ['s250', 'sq'], ['a100', 'c2'], ['a250', 'tri'], ['s3cw', 'c3'], ['s3ccw', 'arc3'], ['arc3', 'c1'], ...triples];
  for (const combo of pxCombos) {
    const sc = await scene(combo);
    for (const op of OPS) {
      const rg = await mkReg(sc.ids, op);
      // chỉ thử điểm cách xa biên (8 lân cận ±3px cùng kết quả)
      const pxs = pxSamples, dd = 3 / 40, all = [];
      for (const q of pxs) { const w = pxWorld(q); all.push(w); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) all.push([w[0] + dx * dd, w[1] + dy * dd]) }
      const ins = await insideAt(rg.id, all), al = await pixels(pxs);
      for (let i = 0; i < pxs.length; i++) {
        const grp = ins.slice(i * 9, i * 9 + 9); if (!grp.every(x => x === grp[0])) continue;
        pcnt++; const a = al[i]; if (grp[0] ? !(a >= 55 && a <= 75) : !(a <= 3)) { pbad++; pFirst = pFirst || [combo, op, pxWorld(pxs[i]), grp[0], a] }
      }
      await p.evaluate(id => del(id), rg.id);
    }
  }
  ok(`SVG: điểm ảnh khớp miền (${pxCombos.length} tổ hợp × 5 phép, ${pcnt} điểm xa biên)`, pbad === 0 && pcnt > 5000, { pbad, pcnt, pFirst });

  // ---- 4) hit, tên, thuộc tính, đại số ----
  const sc2 = await scene(['c1', 'c2']);
  const rg2 = await mkReg(sc2.ids, 'i'); await p.evaluate(() => { for (const o of objs) if (o.t !== 'RegOp') o.s.sh = 1; G.view = { ox: 720, oy: 450, s: 40 }; recompute(); refresh() });
  const hitAt = (wx, wy) => p.evaluate(([wx, wy]) => { const r = cv.getBoundingClientRect(), h = hit({ clientX: r.left + 720 + wx * 40, clientY: r.top + 450 - wy * 40 }); return h ? { t: h.t, id: h.id } : null }, [wx, wy]);
  const inLens = await hitAt(0.2, 0.3), edgeC1 = await hitAt(-1, 2.2), outside = await hitAt(5.5, 4);
  ok('bấm vào bên trong miền chọn được RegOp', inLens && inLens.t === 'RegOp' && inLens.id === rg2.id, inLens);
  ok('bấm gần nét của hình gốc vẫn chọn hình gốc (ưu tiên hơn miền)', edgeC1 && edgeC1.t === 'Circ', edgeC1);
  ok('bấm ra ngoài không chọn gì', outside === null, outside);
  ok('tên mặc định là mt', rg2.n === 'mt', rg2.n);
  const ph = await p.evaluate(id => { const o = byId(id); sel = id; msSet([id]); refresh(); const h = propsHTML(o); return { hasOp: /data-k="op"/.test(h), n: (h.match(/<option value="[iudex]"/g) || []).length, noRole: !/data-k="role"/.test(h), noW: !/data-k="w"/.test(h), hasFo: /data-k="fo"/.test(h), hasFc: /data-k="fc"/.test(h), ops: [...h.matchAll(/<option value="([iudex])"[^>]*>([^<]*)</g)].map(m => m[2]) } }, rg2.id);
  ok('bảng thuộc tính: có Phép toán (5 mục), có Tô màu, không có vai trò/độ dày', ph.hasOp && ph.n === 5 && ph.noRole && ph.noW && ph.hasFo && ph.hasFc, ph);
  ok('mô tả phép toán dùng tên toán hạng', ph.ops[0] === 'Giao: A ∩ B' || /Giao: [a-zA-Z]\d* ∩ /.test(ph.ops[0]), ph.ops);
  const al = await p.evaluate(() => { alg(); return [...document.querySelectorAll('#list .ar')].map(e => e.textContent).find(t => /mt/.test(t)) || '' });
  ok('danh sách đại số có dòng miền tô', /mt\s*=/.test(al), al);
  // đổi phép toán bằng ô chọn trong bảng thuộc tính
  const chg = await p.evaluate(id => { const s = document.querySelector('#props select[data-k="op"]'); s.value = 'x'; s.dispatchEvent(new Event('input', { bubbles: true })); s.dispatchEvent(new Event('change', { bubbles: true })); return byId(id).s.op }, rg2.id);
  ok('đổi phép toán ở bảng thuộc tính', chg === 'x', chg);
  // thanh trượt độ đậm và màu tô
  const fo = await p.evaluate(id => { const s = document.querySelector('#props input[data-k="fo"]'); s.value = '.5'; s.dispatchEvent(new Event('input', { bubbles: true })); const c = document.querySelector('#props input[data-k="fc"]'); c.value = '#00aa00'; c.dispatchEvent(new Event('input', { bubbles: true })); const o = byId(id); return [o.s.fo, o.s.fc] }, rg2.id);
  ok('thanh trượt và màu tô của RegOp hoạt động', fo[0] === 0.5 && fo[1] === '#00aa00', fo);

  // sửa lỗi cũ: thanh trượt tô màu của Ineq/Sys/Integ trước đây bị bỏ qua
  const old = await p.evaluate(() => { objs.length = 0; nid = 1; const q = ineqFrom('x+y<4'); recompute(); sel = q.id; msSet([q.id]); refresh(); const s = document.querySelector('#props input[data-k="fo"]'); if (!s) return 'no-slider'; s.value = '.5'; s.dispatchEvent(new Event('input', { bubbles: true })); return q.s.fo });
  ok('thanh trượt tô màu của bất phương trình giờ có tác dụng', old === 0.5, old);
  const sct = await p.evaluate(() => { objs.length = 0; nid = 1; const a = mk('P', [0, 0]), b = mk('P', [2, 0]), c = mk('P', [0, 2]), s = mk('SectC', [a.id, b.id, c.id]); recompute(); sel = s.id; msSet([s.id]); refresh(); const sl = document.querySelector('#props input[data-k="fo"]'); if (!sl) return 'no-slider'; sl.value = '.4'; sl.dispatchEvent(new Event('input', { bubbles: true })); return s.s.fo });
  ok('quạt tròn có thanh trượt tô màu', sct === 0.4, sct);

  // ---- 5) menu chuột phải (chuột phải thật trên canvas) ----
  const origin = await p.evaluate(() => { const b = cv.getBoundingClientRect(); return [b.left, b.top] });
  const rclick = async (wx, wy) => { await p.evaluate(() => { document.querySelector('#cm').style.display = 'none' }); await p.mouse.click(origin[0] + 720 + wx * 40, origin[1] + 450 - wy * 40, { button: 'right' }); await sleep(150) };
  const items = () => p.evaluate(() => { const m = document.querySelector('#cm'); return m.style.display === 'none' ? [] : [...m.querySelectorAll('[data-a]')].map(e => ({ a: e.dataset.a, on: e.classList.contains('on') })) });
  const pick = pred => p.evaluate(pred => { const f = new Function('objs', 'return ' + pred); msSet(f(objs).map(o => o.id)); refresh() }, pred);
  await p.evaluate(() => { objs.length = 0; nid = 1; sel = null; pend = []; setTool('sel'); const hp = q => mk('P', q).id; mk('Circ', [hp([-1, 0]), hp([1, 0])]); mk('Circ', [hp([1, 0]), hp([3, 0])]); mk('Poly', [hp([-2, -2]), hp([2, -2]), hp([0, 2])]); recompute(); commit(); G.view = { ox: 720, oy: 450, s: 40 }; refresh() });
  await pick("objs.filter(o => o.t === 'Circ')"); await rclick(-1, 2);
  const menu1 = (await items()).map(m => m.a);
  ok('hai đường tròn được chọn: menu có Tô giao, hợp, hiệu, hiệu đối xứng', ['rg_i', 'rg_u', 'rg_d', 'rg_x'].every(a => menu1.includes(a)), menu1);
  await pick("[objs.find(o => o.t === 'Circ')]"); await rclick(-1, 2);
  const menu0 = (await items()).map(m => m.a);
  ok('chỉ một hình: không có mục tô miền', menu0.length > 0 && !menu0.some(a => a.startsWith('rg_')), menu0);
  await pick("[objs.find(o => o.t === 'Circ'), objs.find(o => o.t === 'P')]"); await rclick(-1, 2);
  const menuPt = (await items()).map(m => m.a);
  ok('chọn lẫn điểm: không có mục tô miền', menuPt.length > 0 && !menuPt.some(a => a.startsWith('rg_')), menuPt);
  const nBefore = await p.evaluate(() => objs.length);
  await pick("objs.filter(o => o.t === 'Circ')"); await rclick(-1, 2);
  await p.click('#cm [data-a="rg_d"]'); await sleep(120);
  const made = await p.evaluate(() => { const r = objs.find(o => o.t === 'RegOp'); return r ? { op: r.s.op, a: r.a, ok: !!r.v, sel: sel === r.id, n: objs.length } : null });
  ok('menu tạo RegOp hiệu từ hai đường tròn và chọn nó', made && made.op === 'd' && made.a.length === 2 && made.ok && made.sel && made.n === nBefore + 1, made);
  await rclick(-2.5, 0.3);                                   // bên trong miền (c1 trừ c2), xa mọi nét
  const menu2 = await items();
  ok('menu của RegOp: 5 phép toán, phép hiện tại có dấu', menu2.filter(m => m.a.startsWith('rs_')).length === 5 && !!menu2.find(m => m.a === 'rs_d' && m.on), menu2);
  ok('menu của RegOp không có "Hiện nhãn" và nét', menu2.length > 0 && !menu2.some(m => m.a === 'lab' || /^w\d$/.test(m.a)), menu2.map(m => m.a));
  await p.click('#cm [data-a="rs_e"]'); await sleep(120);
  ok('đổi phép toán từ menu', (await p.evaluate(() => objs.find(o => o.t === 'RegOp').s.op)) === 'e');
  // ba hình → một RegOp ba toán hạng
  await pick("objs.filter(o => o.t === 'Circ' || o.t === 'Poly')"); await rclick(-1, 2);
  await p.click('#cm [data-a="rg_i"]'); await sleep(120);
  const tri3 = await p.evaluate(() => { const rs = objs.filter(o => o.t === 'RegOp'); return { n: rs.length, last: rs[rs.length - 1].a.length, ok: !!rs[rs.length - 1].v } });
  ok('chọn 3 hình: RegOp có 3 toán hạng', tri3.n === 2 && tri3.last === 3 && tri3.ok, tri3);
  // undo / redo
  await p.evaluate(() => undo(-1)); const u1 = await p.evaluate(() => objs.filter(o => o.t === 'RegOp').length);
  await p.evaluate(() => undo(1)); const u2 = await p.evaluate(() => { const rs = objs.filter(o => o.t === 'RegOp'); return { n: rs.length, op: rs[0] && rs[0].s.op, v: rs.every(r => !!r.v) } });
  ok('hoàn tác / làm lại giữ phép toán và miền', u1 === 1 && u2.n === 2 && u2.op === 'e' && u2.v, { u1, u2 });
  // xóa toán hạng → RegOp bị xóa theo
  const dl = await p.evaluate(() => { const c = objs.find(o => o.t === 'Circ'); del(c.id); recompute(); return objs.filter(o => o.t === 'RegOp').length });
  ok('xóa một toán hạng thì miền phụ thuộc cũng bị xóa', dl === 0, dl);

  // ---- 6) công cụ trong thư viện (bấm lần lượt hai hình) ----
  const tl = await p.evaluate(() => {
    objs.length = 0; nid = 1; sel = null; pend = []; const hp = q => mk('P', q).id;
    const c1 = mk('Circ', [hp([-1, 0]), hp([1, 0])]), c2 = mk('Circ', [hp([1, 0]), hp([3, 0])]), out = {};
    for (const [k, op] of [['XRegI', 'i'], ['XRegU', 'u'], ['XRegD', 'd'], ['XRegX', 'x']]) { setTool(k); click([0, 0], c1); click([0, 0], c2); const r = objs[objs.length - 1]; out[k] = r && r.t === 'RegOp' && r.s.op === op && r.a[0] === c1.id && r.a[1] === c2.id && !!r.v; if (!out[k]) out[k + '_dbg'] = r && [r.t, r.s.op] }
    // hai hình rời nhau → giao rỗng nhưng vẫn là miền hợp lệ (không để lại đối tượng rỗng)
    const f1 = mk('Circ', [hp([20, 20]), hp([21, 20])]); const n0 = objs.length; setTool('XRegI'); click([0, 0], c1); click([0, 0], f1);
    out.disjoint = objs.length - n0;
    setTool('sel'); return out });
  ok('4 công cụ tạo đúng RegOp khi bấm hai hình', tl.XRegI && tl.XRegU && tl.XRegD && tl.XRegX, tl);
  ok('giao của hai hình rời nhau vẫn tạo miền (rỗng nhưng hợp lệ)', tl.disjoint === 1, tl.disjoint);
  // chọn điểm làm toán hạng không được (không phải hình khép kín)
  const bad2 = await p.evaluate(() => { const q = objs.find(o => o.t === 'P'), c = objs.find(o => o.t === 'Circ'); const n0 = objs.length; setTool('XRegU'); click([0, 0], q); click([0, 0], c); const r = pend.length; pend = []; setTool('sel'); return { n: objs.length - n0, pend: r } });
  ok('điểm không được nhận làm toán hạng', bad2.n === 0 && bad2.pend === 1, bad2);

  // ---- 7) khung hình và TikZ ----
  const cb = await p.evaluate(() => { objs.length = 0; nid = 1; const hp = q => mk('P', q).id; const c1 = mk('Circ', [hp([0, 0]), hp([1, 0])]), c2 = mk('Circ', [hp([1, 0]), hp([2, 0])]), r = mk('RegOp', [c1.id, c2.id], { op: 'i' }); objs.forEach(o => { if (o.t !== 'RegOp') o.s.sh = 0 }); recompute(); const bx = cboxObjs(); return { bx, rg: rgBox(r) } });
  ok('cửa sổ hình chứa miền khi toán hạng bị ẩn (khung giao, không phải khung hợp)', cb.bx.x1 - cb.bx.x0 < 2.2 && cb.bx.x0 <= cb.rg[0] && cb.bx.x1 >= cb.rg[2], cb);
  const tk = await p.evaluate(() => {
    const out = {}, mkAll = op => { objs.length = 0; nid = 1; const hp = q => mk('P', q).id; const c1 = mk('Circ', [hp([-1, 0]), hp([1, 0])]), sq = mk('Poly', [hp([0, -1]), hp([3, -1]), hp([3, 2]), hp([0, 2])]), sc = mk('SectC', [hp([1, 3]), hp([3, 3]), hp([1, 5])]); mk('RegOp', [c1.id, sq.id, sc.id].slice(0, op === 'u' ? 3 : 2), { op }); recompute(); return tikz2({}) };
    for (const op of ['i', 'u', 'd', 'e', 'x']) out[op] = mkAll(op);
    return out });
  const grab = c => c.split('\n').filter(l => /fill\[fill=|clip|begin\{scope\}|end\{scope\}/.test(l) && !/rectangle \(-?[\d.]+,-?[\d.]+\);$/.test(l) || /clip\[even odd/.test(l)).map(s => s.trim());
  ok('TikZ giao: scope + clip + fill', /\\begin\{scope\}\s*\n\s*\\clip [^\n]*circle[^\n]*;\s*\n\s*\\fill\[fill=gs[0-9A-F]*|\\fill\[fill=gsInk/.test(tk.i) || /\\clip \(/.test(tk.i), grab(tk.i));
  ok('TikZ hợp: một lệnh fill, không scope', /\\fill\[fill=[^\]]*\] [^\n]*circle[^\n]*;/.test(tk.u) && !/even odd/.test(tk.u), grab(tk.u));
  ok('TikZ hiệu: scope[even odd rule] + clip hình chữ nhật + hình trừ', /\\begin\{scope\}\[even odd rule\]\s*\n\s*\\clip \([^)]*\) rectangle \([^)]*\) [^\n]*;/.test(tk.d) && !/\\clip\[/.test(tk.d), grab(tk.d));
  ok('TikZ hiệu ngược: scope[even odd rule] và không có clip[...] (không hợp lệ trong TikZ)', /\\begin\{scope\}\[even odd rule\]/.test(tk.e) && !/\\clip\[/.test(tk.e), grab(tk.e));
  ok('TikZ hiệu đối xứng: fill even odd rule', /\\fill\[fill=[^\]]*, even odd rule\]/.test(tk.x), grab(tk.x));
  const parsed = await p.evaluate(src => { try { const r = TZX.render(src, {}); return { ok: !!r && !!r.svg, warns: (r.warnings || []).map(w => w.msg || w), hasEvenodd: /evenodd/.test(r.svg) } } catch (e) { return { err: String(e && e.message || e) } } }, tk.x);
  ok('bộ dựng TZX đọc được mã hiệu đối xứng (evenodd)', parsed.ok && parsed.hasEvenodd && !parsed.warns.length, parsed);

  ok('không lỗi trang / console', errs.length === 0, errs.slice(0, 4));
  console.log(`\n${fails === 0 ? 'ALL PASS' : 'FAILED ' + fails}  (${total - fails}/${total})`);
  await b.close(); process.exit(fails ? 1 : 0);
})();
