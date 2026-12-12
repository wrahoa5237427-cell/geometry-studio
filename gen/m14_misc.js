// #8 (gộp bản): kiểu điểm 2D (viền đen + lõi màu), lệnh đồ thị của v9.1, mở tệp v9 cũ, đổi cờ Trình chiếu v8, giao diện Trình chiếu.
// Chạy: NODE_PATH=$(npm root -g) node gen/m14_misc.js /home/claude/gs
const { chromium } = require('playwright');
const fs = require('fs');
const S = process.argv[2], DIST = S + '/build/geometry-studio-dist';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const AUDIT_SRC = fs.readFileSync(__dirname + '/r6.js', 'utf8').match(/const AUDIT = (\(\) => \{[\s\S]*?\n\};)/)[1].replace(/;\s*$/, '');
const V8DIR = '/home/claude/merge/v8/03-du-lieu-hinh/';
(async () => {
  const b = await chromium.launch();
  const errs = []; let fails = 0, total = 0;
  const ok = (name, cond, extra) => { total++; if (!cond) fails++; console.log((cond ? 'OK  ' : 'FAIL') + ' ' + name + (cond ? '' : ' ' + String(JSON.stringify(extra)).slice(0, 700))); };
  const newPage = async (vp, seed) => {
    const ctx = await b.newContext({ viewport: vp || { width: 1440, height: 900 }, deviceScaleFactor: 1, locale: 'vi-VN' });
    await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
    await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
    if (seed) await ctx.addInitScript(s => { try { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('gs', s); sessionStorage.setItem('seeded', '1') } } catch (e) {} }, seed);
    const p = await ctx.newPage();
    p.on('pageerror', e => errs.push('pageerror ' + e.message));
    p.on('console', m => { if (m.type() === 'error' && !/fonts\.|ERR_NAME/.test(m.text())) errs.push('console ' + m.text()) });
    p.on('dialog', d => d.accept());
    return [ctx, p];
  };
  const [ctx, p] = await newPage();
  await p.goto('file://' + DIST + '/index.html'); await sleep(600);
  await p.evaluate(() => { try { localStorage.clear() } catch (e) {} });
  await p.goto('file://' + DIST + '/index.html'); await sleep(600);
  const reset = () => p.evaluate(() => { objs.length = 0; nid = 1; G.pst = undefined; G.grid = 0; G.axes = 0; msSet([]); tool = 'sel'; pend = []; G.view = { ox: cv.getBoundingClientRect().width / 2, oy: cv.getBoundingClientRect().height / 2, s: 40 }; recompute(); render() });
  const cmd = async c => { await p.click('#ain'); await p.fill('#ain', c); await p.keyboard.press('Enter'); await sleep(120) };

  // ===== A. Kiểu điểm 2D: viền + lõi =====
  await reset();
  const A = await p.evaluate(() => {
    const P = mk('P', [0, 0]), Q = mk('P', [3, 0]), R = mk('P', [0, 3]), M = mk('Mid', [P.id, Q.id]);
    const info = o => { const s = ptStyle(o), d = new DOMParser().parseFromString('<svg xmlns="http://www.w3.org/2000/svg">' + draw(true) + '</svg>', 'image/svg+xml'), v = G.view, x = v.ox + o.v[0] * v.s, y = v.oy - o.v[1] * v.s;
      const c = [...d.querySelectorAll('circle')].filter(c => Math.abs(+c.getAttribute('cx') - x) < .02 && Math.abs(+c.getAttribute('cy') - y) < .02 && !/ac/.test(c.getAttribute('fill') || '')).pop();
      return { fill: s.fill, border: s.border, circle: c ? [c.getAttribute('fill'), c.getAttribute('stroke'), +c.getAttribute('stroke-width')] : null } };
    const out = {};
    out.def = info(P); out.mid = info(M);
    Q.s.pf = '#ff0000'; out.red = info(Q);
    R.s.pf = 'base'; R.s.pk = 0; out.solid = info(R);
    R.s.pf = '#ffffee'; delete R.s.pk; out.pale = info(R); R.s.pk = 0; out.paleNo = info(R); delete R.s.pf; delete R.s.pk;
    G.pst = 'solid'; out.legSolid = info(P); out.legSolidMid = info(M);
    G.pst = 'hollow'; P.s.c = '#00aa00'; out.legHollowC = info(P); G.pst = undefined; out.oldC = info(P); delete P.s.c;
    out.hex = [P.s.pf, P.s.pk];
    out.tikz = tzGenerate({ ...TZ, win: 'auto', axes: 0, wrap: 'tikz' });
    P.s.pf = 'base'; P.s.pk = 0; Q.s.pf = '#ff0000'; delete Q.s.pk;
    out.tikz2 = tzGenerate({ ...TZ, win: 'auto', axes: 0, wrap: 'tikz' });
    return out;
  });
  ok('A1 điểm tự do mặc định: viền đen, lõi trắng', A.def.fill == 'paper' && A.def.border && A.def.circle && A.def.circle[0] == '#fff' && A.def.circle[1] != 'none' && A.def.circle[2] > 0, A.def);
  ok('A2 điểm phụ thuộc (trung điểm) mặc định cũng viền + lõi trắng', A.mid.fill == 'paper' && A.mid.border && A.mid.circle[0] == '#fff' && A.mid.circle[1] != 'none', A.mid);
  ok('A3 lõi đổi màu (pf) vẫn giữ viền', A.red.fill == '#ff0000' && A.red.border && A.red.circle[0] == '#ff0000' && A.red.circle[1] != 'none', A.red);
  ok('A4 pf = base, pk = 0: chấm đặc không viền', A.solid.fill == 'base' && !A.solid.border && A.solid.circle[1] == 'none' && A.solid.circle[0] != '#fff', A.solid);
  ok('A5 lõi rất nhạt tự có viền; tắt rõ ràng (pk = 0) thì bỏ viền', A.pale.border && A.pale.circle[1] != 'none' && !A.paleNo.border && A.paleNo.circle[1] == 'none', [A.pale, A.paleNo]);
  ok('A6 tệp cũ G.pst = solid: điểm tự do đặc, điểm phụ thuộc vẫn rỗng', A.legSolid.fill == 'base' && !A.legSolid.border && A.legSolidMid.fill == 'paper' && A.legSolidMid.border, [A.legSolid, A.legSolidMid]);
  ok('A7 tệp cũ G.pst = hollow + màu chung s.c: rỗng, viền theo màu cũ', A.legHollowC.fill == 'paper' && A.legHollowC.border && A.legHollowC.circle[1] == '#00aa00', A.legHollowC);
  ok('A8 tệp cũ chỉ có màu chung s.c (không G.pst): điểm đặc theo màu cũ', A.oldC.fill == 'base' && !A.oldC.border && A.oldC.circle[0] == '#00aa00', A.oldC);
  ok('A9 TikZ: điểm mặc định giữ mã cũ “draw[...fill=white] (A) circle”', /\\draw\[color=[^\]]*fill=white\] \(A\) circle/.test(A.tikz), A.tikz.split('\n').filter(l => /circle/.test(l)).slice(0, 3));
  ok('A10 TikZ: điểm đặc (pf = base, pk = 0) dùng filldraw cùng màu; lõi đỏ có viền dùng filldraw[draw=…, fill=…]', /\\filldraw\[color=([^,\]]+), fill=\1\] \(A\) circle/.test(A.tikz2) && /\\filldraw\[draw=[^,\]]+, fill=gs[0-9A-F]{6}\] \(B\) circle/.test(A.tikz2), A.tikz2.split('\n').filter(l => /circle/.test(l)).slice(0, 4));
  // vòng lưu / mở giữ nguyên thuộc tính điểm và G.pst
  const A2 = await p.evaluate(() => { G.pst = 'solid'; const j = snap(); G.pst = undefined; load(j); const o = [G.pst, objs.map(o => JSON.stringify(o.s))]; return o });
  ok('A11 lưu → mở lại giữ G.pst và kiểu điểm', A2[0] == 'solid' && A2[1].some(s => /"pf":"#ff0000"/.test(s)), A2);

  // ===== B. Lệnh đồ thị của v9.1 =====
  const row = async cmds => { await reset(); for (const c of cmds) await cmd(c); return p.evaluate(() => objs.map(o => o.t + ':' + (o.v && o.v.txt != null ? o.v.txt : (o.v ? 'ok' : 'null'))).join(' | ')) };
  const exp = [
    [['x^2+y^2<=1'], 'IneqG:ok'], [['|x|+|y|<1'], 'IneqG:ok'], [['y>x^2'], 'IneqG:ok'], [['x>0 && y<x^2'], 'IneqG:ok | IneqG:ok'], [['-1<x<=3'], 'IneqG:ok | IneqG:ok'], [['2x+6>=4'], 'Ineq:ok'],
    [['x^2+y^2=1'], 'Impl:ok'], [['x*y=1'], 'Impl:ok'], [['sin(x)+sin(y)=1'], 'Impl:ok'], [['r=2sin(3t)'], 'Curve:ok'], [['Curve(cos(t),sin(t),t,0,2pi)'], 'Curve:ok'], [['x^x'], 'Fn:ok'], [['sin(1/x)'], 'Fn:ok'],
    [['f(x)=x^2', 'Integral(f,0,1)'], 'Fn:ok | FCalc:= 0.3333333333'], [['f(x)=sin(x)', 'Integral(f,0,pi)'], 'Fn:ok | FCalc:= 2'], [['f(x)=x^3', 'Integral(f,2,0)'], 'Fn:ok | FCalc:= -4'],
    [['f(x)=sin(x)/x', 'Limit(f,0)'], 'Fn:ok | FCalc:= 1'], [['f(x)=1/x', 'Limit(f,0)'], 'Fn:ok | FCalc:= không tồn tại'], [['f(x)=1/x^2', 'Limit(f,0)'], 'Fn:ok | FCalc:= ∞'], [['f(x)=2x+1', 'Limit(f,-inf)'], 'Fn:ok | FCalc:= −∞'],
    [['f(x)=x^2', 'LowerSum(f,0,1,100)'], 'Fn:ok | FCalc:= 0.32835'], [['f(x)=x^2', 'UpperSum(f,0,1,100)'], 'Fn:ok | FCalc:= 0.33835'], [['f(x)=x^2', 'TrapezoidalSum(f,0,1,100)'], 'Fn:ok | FCalc:= 0.33335'],
    [['f(x)=x', 'g(x)=x^2', 'IntegralBetween(f,g,0,1)'], 'Fn:ok | Fn:ok | FCalc:= 0.1666666667'], [['f(x)=1/x', 'LimitAbove(f,0)'], 'Fn:ok | FCalc:= ∞'], [['f(x)=1/x', 'LimitBelow(f,0)'], 'Fn:ok | FCalc:= −∞'],
    [['f(x)=1/x', 'Asymptote(f)'], 'Fn:ok | ALine:ok | ALine:ok'], [['f(x)=ln(x)', 'Asymptote(f)'], 'Fn:ok | ALine:ok'], [['f(x)=x^2', 'Asymptote(f)'], 'Fn:ok'],
    [['f(x)=x^3-3x', 'Roots(f,-3,3)'], 'Fn:ok | FPt:ok | FPt:ok | FPt:ok'], [['f(x)=x^3-3x', 'Extremum(f,-3,3)'], 'Fn:ok | FPt:ok | FPt:ok'], [['f(x)=x^2', 'Point(f)', 'Tangent(A,f)'], 'Fn:ok | On:ok | TanF:ok'],
  ];
  for (const [c, e] of exp) { const r = await row(c); ok('B ' + c.join(' ; ') + ' → ' + e, r == e, r) }
  // Taylor: giá trị đa thức
  await reset(); await cmd('f(x)=sin(x)'); await cmd('TaylorPolynomial(f,0,5)');
  const ty = await p.evaluate(() => { const o = objs[objs.length - 1]; return [o.t, +fnVal(o, 1).toFixed(5), +fnVal(o, 2).toFixed(4)] });
  ok('B Taylor sin(x), n = 5: T(1) = 0,84167; T(2) = 0,9333', ty[0] == 'Fn' && ty[1] == 0.84167 && ty[2] == 0.9333, ty);
  // điểm trên đường cong ẩn ở lại trên đường tròn khi kéo
  await reset(); await cmd('x^2+y^2=4'); const nm = await p.evaluate(() => objs[0].n); await cmd('Point(' + nm + ')');
  const pr = await p.evaluate(() => { const o = objs.find(o => o.t == 'On'); return o ? +Math.hypot(...o.v).toFixed(6) : null });
  ok('B Point(đường ẩn): điểm nằm trên đường tròn r = 2', pr === 2, pr);
  // quy trình lưu → mở với toàn bộ loại đối tượng đồ thị
  await reset(); for (const c of ['f(x)=x^2-2', 'Integral(f,0,2)', 'x^2+y^2<=4', 'x^2/9+y^2/4=1', 'r=1+2cos(t)', 'Asymptote(f)']) await cmd(c);
  const rt = await p.evaluate(() => { const a = objs.map(o => o.t).join(','), j = snap(); load(j); return [a, objs.map(o => o.t).join(','), objs.every(o => o.v)] });
  ok('B lưu → mở lại: giữ nguyên kiểu và tính lại được mọi đối tượng đồ thị', rt[0] == rt[1] && rt[2], rt);
  // xuất TikZ + lệnh GeoGebra không lỗi với đối tượng v9
  const ex = await p.evaluate(() => { try { return { tz: tzGenerate({ ...TZ, wrap: 'tikz' }).length, gg: gg0().length } } catch (e) { return 'ERR ' + e.message } });
  ok('B xuất TikZ và GeoGebra với đối tượng đồ thị không lỗi', ex.tz > 300 && ex.gg > 20, ex);

  // ===== C. Mở tệp cũ =====
  // C1: tệp v9: bất phương trình tổng quát cũ có kiểu Ineq, a = [vế trái, dấu, vế phải]
  const v9file = JSON.stringify({ nid: 4, objs: [{ id: 1, t: 'Fn', a: ['x^2'], n: 'f', s: {} }, { id: 2, t: 'Ineq', a: ['y', '<', 'x^2'], n: 'g', s: { fk: 'solid' } }, { id: 3, t: 'Ineq', a: ['|x|+|y|', '<=', '3'], n: 'h', s: {} }] });
  const C1 = await p.evaluate(j => { load(j); return objs.map(o => [o.t, !!o.v, o.s && o.s.fk || '']) }, v9file);
  ok('C1 tệp v9: Ineq tổng quát đổi thành IneqG và tính lại được', C1[1][0] == 'IneqG' && C1[2][0] == 'IneqG' && C1[1][1] && C1[2][1] && C1[1][2] == 'solid', C1);
  ok('C1 hàm số trong tệp v9 giữ nguyên', C1[0][0] == 'Fn' && C1[0][1], C1);
  // C2: bất phương trình bậc nhất của bản chính (a có 5 phần tử) không bị đổi
  const C2 = await p.evaluate(() => { reset0(); const A = mk('P', [0, 0]), B = mk('P', [2, 1]); const L = mk('Line', [A.id, B.id]); const j = snap(); load(j); return objs.map(o => o.t).join(',') ; function reset0() { objs.length = 0; nid = 1 } });
  ok('C2 các đối tượng của bản chính qua lưu/mở không bị đổi kiểu', C2 == 'P,P,Line', C2);
  await reset(); await cmd('2x+6>=4'); const C2b = await p.evaluate(() => { const j = snap(); load(j); return objs.map(o => o.t + ':' + o.a.length).join(',') });
  ok('C2 bất phương trình bậc nhất (bản chính) giữ kiểu Ineq sau lưu/mở', /^Ineq:\d+$/.test(C2b), C2b);

  // C3: cờ Trình chiếu của v8 (pw/po/pe/pc/pk/pm) → q*, không đụng cờ chấm/viền/dấu song song của bản chính
  const v8file = JSON.stringify({ nid: 12, objs: [
    { id: 1, t: 'P', a: [0, 0], n: 'A', s: { pk: 1, pc: '#ff0000' } },
    { id: 2, t: 'P', a: [4, 0], n: 'B', s: {} },
    { id: 3, t: 'P', a: [1, 3], n: 'C', s: { pc: 'Điểm C là đỉnh' } },
    { id: 4, t: 'Seg', a: [1, 2], n: 'a', s: { pm: 1, tk: 1 } },
    { id: 5, t: 'Seg', a: [2, 3], n: 'b', s: { pw: 1, po: 2, pe: 'seq', pc: 'Nối B với C', pk: 1, pm: [{ t: { 3: [2, 4] }, d: 1.5, e: 'smooth', tr: 0, tz: [] }] } },
    { id: 6, t: 'Mid', a: [1, 2], n: 'M', s: { pk: 0, pc: '#0000ff' } },
    { id: 7, t: 'Line', a: [1, 3], n: 'c', s: { pk: 1, sh: 0 } },
    { id: 8, t: 'P', a: [5, 5], n: 'D', s: { pc: 'base', pf: '#00ff00' } },
    { id: 9, t: 'Seg', a: [1, 8], n: 'd', s: { pc: 'Nối A với D' } }] });
  const sOf = async j => p.evaluate(j => { load(j); const o = {}; for (const x of objs) o[x.id] = JSON.parse(JSON.stringify(x.s)); return o }, j);
  const m = await sOf(v8file);
  ok('C3 điểm A giữ nguyên pk = 1, pc = #ff0000 (viền/màu viền của bản chính)', m[1].pk === 1 && m[1].pc === '#ff0000' && !('qk' in m[1]) && !('qc' in m[1]), m[1]);
  ok('C3 điểm C: lời thuyết minh pc (chữ) → qc', m[3].qc === 'Điểm C là đỉnh' && !('pc' in m[3]), m[3]);
  ok('C3 đoạn thẳng có pm = 1 (mũi tên song song) giữ nguyên, tk giữ nguyên', m[4].pm === 1 && m[4].tk === 1 && !('qm' in m[4]), m[4]);
  ok('C3 đoạn thẳng có đủ cờ v8: pw, po, pe, pc, pk, pm → qw, qo, qe, qc, qk, qm', m[5].qw === 1 && m[5].qo === 2 && m[5].qe === 'seq' && m[5].qc === 'Nối B với C' && m[5].qk === 1 && Array.isArray(m[5].qm) && m[5].qm[0].d === 1.5 && !['pw', 'po', 'pe', 'pc', 'pk', 'pm'].some(k => k in m[5]), m[5]);
  ok('C3 trung điểm (kiểu điểm) giữ nguyên pk = 0, pc = #0000ff', m[6].pk === 0 && m[6].pc === '#0000ff' && !('qk' in m[6]), m[6]);
  ok('C3 đường thẳng pk = 1 → qk = 1 (bỏ qua đường phụ)', m[7].qk === 1 && !('pk' in m[7]) && m[7].sh === 0, m[7]);
  ok('C3 điểm có pc = base và pf giữ nguyên', m[8].pc === 'base' && m[8].pf === '#00ff00' && !('qc' in m[8]), m[8]);
  // idempotent: mở lại bản đã đổi
  const m2 = await p.evaluate(() => { const j = snap(); load(j); const o = {}; for (const x of objs) o[x.id] = JSON.parse(JSON.stringify(x.s)); return o });
  ok('C3 mở lại tệp đã đổi cờ: không đổi gì thêm', JSON.stringify(m2) == JSON.stringify(m), [m2[5], m[5]]);

  // ===== D. Trình chiếu: hai hình mẫu của v8 + tệp cờ cũ + liên kết cũ =====
  /* hai hình mẫu của v8 nằm ngoài gói nguồn (thư mục merge/v8 của bạn): thiếu thì bỏ qua D1-D5 và nói rõ, không báo lỗi giả */
  const rdV8 = f => { try { return fs.readFileSync(V8DIR + f, 'utf8') } catch (e) { return null } };
  const imo = rdV8('imo2025-bai2.json'), hanoi = rdV8('hanoi-chuyen-toan-tin-10-cau4.json');
  const ready = async pg => { for (let i = 0; i < 80; i++) { if (await pg.evaluate('!!(window.GSPresent&&GSPresent.state&&GSPresent.state.ready)')) break; await sleep(120) } await pg.evaluate('GSPresent.pause()') };
  if (!imo) console.log('SKIP D1-D4 (thiếu tệp ' + V8DIR + 'imo2025-bai2.json)'); else {
  const [c2, p2] = await newPage({ width: 1280, height: 720 }, imo);
  await p2.goto('file://' + DIST + '/index.html'); await sleep(700);
  await p2.evaluate('GSPresent.open()'); await ready(p2);
  const st = await p2.evaluate('GSPresent.steps().length');
  ok('D1 IMO 2025 Bài 2: 25 bước', st == 25, st);
  // kiểm giao diện (cỡ chữ ≥ 14 px, không vạch viền một phía, không thanh giả bằng ::before/::after) ở nhiều trạng thái
  const FONT = () => { const bad = [], vis = e => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && cs.opacity !== '0' };
    for (const e of document.querySelectorAll('body *')) { if (!vis(e) || e.closest('svg') || ['SCRIPT', 'STYLE'].includes(e.tagName)) continue;
      const own = [...e.childNodes].filter(n => n.nodeType == 3 && n.textContent.trim()).map(n => n.textContent.trim()).join(' '); if (!own) continue;
      const fs = parseFloat(getComputedStyle(e).fontSize); if (fs < 14 - 1e-6) bad.push((e.id ? '#' + e.id : '') + (typeof e.className == 'string' && e.className ? '.' + e.className.trim().split(/\s+/).join('.') : e.tagName) + ' ' + fs + 'px “' + own.slice(0, 24) + '”') }
    return bad };
  const audit = async (pg, tag) => { const a = await pg.evaluate('(' + AUDIT_SRC + ')()'), f = await pg.evaluate('(' + FONT.toString() + ')()'); ok('D2 ' + tag + ': không viền một phía / thanh giả', a.length == 0, a.slice(0, 5)); ok('D2 ' + tag + ': mọi chữ ≥ 14 px', f.length == 0, f.slice(0, 6)) };
  await audit(p2, 'đang xem');
  await p2.evaluate('GSPresent.seek(GSPresent.state.T)'); await sleep(250); await audit(p2, 'thẻ cuối');
  await p2.evaluate('GSPresent.seek(8)'); await sleep(150);
  await p2.click('#pvEdit'); await sleep(250); await audit(p2, 'bảng chỉnh sửa');
  const lis = await p2.evaluate("document.querySelectorAll('#pvOl li').length"); ok('D3 bảng chỉnh sửa liệt kê đủ bước', lis >= 25, lis);
  await p2.click('#pvEdit'); await sleep(150);
  await p2.click('#pvShare'); await sleep(250); await audit(p2, 'menu chia sẻ');
  await p2.keyboard.press('Escape'); await sleep(150);
  await p2.evaluate('GSPresent.close()'); await sleep(300);
  ok('D4 sau khi thoát không còn lớp trình chiếu', await p2.evaluate("!document.documentElement.classList.contains('presenting')"), 0);
  // điện thoại dọc
  await p2.setViewportSize({ width: 390, height: 844 }); await sleep(200);
  await p2.evaluate('GSPresent.open()'); await ready(p2); await audit(p2, 'điện thoại dọc'); await p2.evaluate('GSPresent.close()'); await sleep(200);
  await c2.close();
  }

  // hình Hà Nội: 35 bước
  if (!hanoi) console.log('SKIP D5 (thiếu tệp ' + V8DIR + 'hanoi-chuyen-toan-tin-10-cau4.json)'); else {
  const [c3, p3] = await newPage({ width: 1280, height: 720 }, hanoi);
  await p3.goto('file://' + DIST + '/index.html'); await sleep(700);
  await p3.evaluate('GSPresent.open()'); await ready(p3);
  ok('D5 Hà Nội chuyên Toán-Tin Câu IV: 35 bước', (await p3.evaluate('GSPresent.steps().length')) == 35, await p3.evaluate('GSPresent.steps().length'));
  await c3.close();
  }

  // tệp có cờ v8: mở bằng localStorage → cờ đổi, lời thuyết minh và nhóm đi vào Trình chiếu
  const [c4, p4] = await newPage({ width: 1280, height: 720 }, v8file);
  await p4.goto('file://' + DIST + '/index.html'); await sleep(700);
  const lf = await p4.evaluate(() => objs.map(o => [o.id, Object.keys(o.s).sort().join(',')]));
  ok('D6 mở tệp cờ v8 từ bộ nhớ trình duyệt: đã đổi cờ khi tải', lf.find(x => x[0] == 5)[1].split(',').includes('qc') && !lf.find(x => x[0] == 5)[1].split(',').includes('pe'), lf);
  await p4.evaluate('GSPresent.open()'); await ready(p4);
  const steps = await p4.evaluate('JSON.stringify(GSPresent.steps().map(s=>[s.title,s.note,s.cap||s.caption||s.text||""]))');
  ok('D6 Trình chiếu dùng lời thuyết minh đã chuyển (“Điểm C là đỉnh”, “Nối A với D”)', /Điểm C là đỉnh/.test(steps) && /Nối A với D/.test(steps), steps.slice(0, 600));
  ok('D6 cờ qw (cùng lúc) gộp hai đoạn thành một bước; qm (chuyển động) thành bước “Dịch chuyển điểm C”', /Đường gấp khúc ABC/.test(steps) && /Dịch chuyển điểm C/.test(steps), steps.slice(0, 600));
  const hasLineStep = await p4.evaluate("GSPresent.steps().some(s=>/Đường thẳng/.test(s.title)&&!/Đoạn|Điểm/.test(s.title))");
  ok('D6 đường phụ đã đặt cờ ẩn (qk) không thành bước trình chiếu', !hasLineStep, steps.slice(0, 400));
  await p4.evaluate('GSPresent.close()'); await c4.close();

  // liên kết #gsp= tạo bởi v8 (không nén '0.'), cờ cũ
  const tok = '0.' + Buffer.from(v8file, 'utf8').toString('base64url');
  const [c5, p5] = await newPage({ width: 1280, height: 720 });
  await p5.goto('file://' + DIST + '/index.html#gsp=' + tok); await sleep(1200);
  await ready(p5);
  const lk = await p5.evaluate(() => ({ open: !!(window.GSPresent && GSPresent.state), flags: objs.filter(o => o.id == 5).map(o => Object.keys(o.s).sort().join(',')) }));
  ok('D7 liên kết chia sẻ kiểu v8 (#gsp=, cờ cũ): tự mở trình chiếu và đã đổi cờ', lk.open && /qc/.test(lk.flags[0] || '') && !/(^|,)pe(,|$)/.test(lk.flags[0] || ''), lk);
  await c5.close();

  ok('không có lỗi trang/console', errs.length == 0, errs.slice(0, 5));
  console.log(`\n${total - fails}/${total} đạt`);
  await b.close();
  process.exit(fails ? 1 : 0);
})();
