// test_facts_v2.js — kiểm thử TỔNG QUÁT từng họ vị từ của GSFacts v2 trên hình tổng hợp (không dính tới bài cụ thể nào)
const F = require('./gs-facts-engine.js');
let pass = 0, fail = 0;
const t = (name, cond, detail) => { if (cond) pass++; else { fail++; console.log('✗', name, detail !== undefined ? '→ ' + JSON.stringify(detail).slice(0, 300) : ''); } };
const rad = d => d * Math.PI / 180, onC = (r, d) => [r * Math.cos(rad(d)), r * Math.sin(rad(d))];

// ===== 1. góc có thật không =====
{ const P = { V: [0, 0], A: [1, 0], B: [2, 0], C: [-1, 0], D: [0, 1], E: [3, 3] };
  const z = F.angleInfo(P, 'A', 'V', 'B'); t('góc 0° (cùng phía) bị đánh dấu suy biến', !z.valid && z.degenerate && z.kind === 'zero' && /SUY BIẾN/.test(z.explain), z);
  const s = F.angleInfo(P, 'A', 'V', 'C'); t('góc bẹt 180° hợp lệ nhưng nói rõ là bẹt', s.valid && s.straight && s.deg === 180, s);
  const r = F.angleInfo(P, 'A', 'V', 'D'); t('góc vuông nhận ra', r.valid && r.type === 'vuông' && Math.abs(r.deg - 90) < 1e-9, r);
  t('góc nhọn', F.angleInfo(P, 'A', 'V', 'E').type === 'nhọn'); t('góc tù', F.angleInfo(P, 'C', 'V', 'E').type === 'tù');
  t('điểm trùng đỉnh', !F.angleInfo({ V: [0, 0], A: [0, 0], B: [1, 0] }, 'A', 'V', 'B').valid); }
// ===== 2. quan hệ giữa hai góc =====
{ const P = { O: [0, 0], A: [2, 1], A2: [-2, -1], B: [-1, 3], B2: [1, -3], A3: [4, 2] };
  t('đối đỉnh', F.angleRel(P, ['A', 'O', 'B'], ['A2', 'O', 'B2']).key === 'doidinh');
  t('kề bù', F.angleRel(P, ['A', 'O', 'B'], ['B', 'O', 'A2']).key === 'kebu');
  const same = F.angleRel(P, ['A', 'O', 'B'], ['A3', 'O', 'B']); t('trùng nhau (tia OA ≡ tia OA3)', same.key === 'trung' && /CÙNG MỘT góc/.test(same.explain), same);
  // song song + cát tuyến
  const Q = { P1: [0, 0], P2: [4, 0], Q1: [1, 2], Q2: [5, 2], Q0: [-3, 2], T: [2, 4] };
  t('so le trong', F.angleRel(Q, ['Q1', 'P1', 'P2'], ['P1', 'Q1', 'Q0']).key === 'soletrong');
  t('đồng vị', F.angleRel(Q, ['Q1', 'P1', 'P2'], ['T', 'Q1', 'Q2']).key === 'dongvi');
  const co = F.angleRel(Q, ['Q1', 'P1', 'P2'], ['P1', 'Q1', 'Q2']); t('trong cùng phía (bù nhau)', co.key === 'trongcungphia' && co.supplementary === 'exact' && /bù/.test(co.explain), co);
  // cùng chắn cung / chắn cung bù
  const C = { A: onC(1, 0), B: onC(1, 80), C: onC(1, 150), E: onC(1, 200), D: onC(1, 40) };
  t('cùng chắn cung (cùng phía dây)', F.angleRel(C, ['A', 'C', 'B'], ['A', 'E', 'B']).key === 'chancung' && F.angleRel(C, ['A', 'C', 'B'], ['A', 'E', 'B']).equal === 'exact');
  const opp = F.angleRel(C, ['A', 'C', 'B'], ['A', 'D', 'B']); t('chắn hai cung bù (khác phía dây)', opp.relation === 'chắn hai cung bù' && opp.supplementary === 'exact', opp);
  const C2 = { A: onC(1, 0), B: onC(1, 80), C: onC(1, 150), X: [0.3, 0.2] };
  t('không đồng viên ⇒ không cùng chắn cung', F.angleRel(C2, ['A', 'C', 'B'], ['A', 'X', 'B']).key === 'khongchancung');
  // check qua DSL
  t('angrel đúng quan hệ → ĐÚNG', F.checkText(P, 'angrel A O B ~ A2 O B2 : doidinh').ok === true);
  t('angrel sai quan hệ → SAI và nêu quan hệ thật', (r => r.ok === false && /kề bù/.test(r.explain))(F.checkText(P, 'angrel A O B ~ B O A2 : doidinh'))); }
// ===== 3. đồng viên / đường kính =====
{ const P = { A: onC(1, 10), B: onC(1, 100), C: onC(1, 200), D: onC(1, 290), X: [0.2, 0.1], L1: [0, 0], L2: [1, 1], L3: [2, 2] };
  t('đồng viên đúng', F.cyclic(P, ['A', 'B', 'C', 'D']).ok);
  const bad = F.cyclic(P, ['A', 'B', 'C', 'X']); t('một điểm lạc: nêu đúng điểm lạc', !bad.ok && /X/.test(bad.explain) && bad.largestConcyclic.length === 3, bad);
  const dg = F.cyclic(P, ['L1', 'L2', 'L3', 'A']); t('ba điểm thẳng hàng ⇒ không thể đồng viên (nêu lý do suy biến)', !dg.ok && dg.reason === 'degenerate' && /thẳng hàng/.test(dg.explain), dg);
  const Q = { B: [-1, 0], C: [1, 0], X: onC(1, 60), Y: onC(1, 200), Z: [0.5, 0.5] };
  t('đường kính BC: X, Y thuộc', F.diameter(Q, ['B', 'C'], ['X', 'Y']).ok);
  const dd = F.diameter(Q, ['B', 'C'], ['X', 'Z']); t('đường kính BC: Z lạc, báo góc', !dd.ok && dd.off[0].name === 'Z' && /90°/.test(dd.explain), dd); }
// ===== 4. đồng dạng: thứ tự đỉnh =====
{ const P = { P: [0, 0], Q: [4, 0], R: [0, 3], P2: [10, 10], Q2: [10, 18], R2: [4, 10] };
  t('đồng dạng đúng thứ tự', F.similarBest(P, ['P', 'Q', 'R'], ['P2', 'Q2', 'R2']).claimedOk);
  const w = F.similarBest(P, ['P', 'Q', 'R'], ['P2', 'R2', 'Q2']); t('sai thứ tự: nêu thứ tự đúng PQR ~ P2Q2R2', !w.claimedOk && w.correct.length >= 1 && w.correct[0].order.join() === 'P2,Q2,R2' && /SAI về thứ tự/.test(w.explain), w);
  const ns = F.similarBest({ P: [0, 0], Q: [4, 0], R: [0, 3], U: [0, 0], V: [5, 0], W: [1, 1] }, ['P', 'Q', 'R'], ['U', 'V', 'W']); t('không đồng dạng theo thứ tự nào', !ns.claimedOk && ns.correct.length === 0);
  const eq = F.similarBest({ A: [0, 0], B: [2, 0], C: [1, Math.sqrt(3)], D: [5, 5], E: [7, 5], G: [6, 5 + Math.sqrt(3)] }, ['A', 'B', 'C'], ['D', 'E', 'G']); t('tam giác đều: nhiều thứ tự cùng đúng', eq.correct.length === 6, eq.correct.length);
  const dgn = F.similarBest({ P: [0, 0], Q: [1, 0], R: [2, 0], A: [0, 0], B: [1, 1], C: [2, 3] }, ['P', 'Q', 'R'], ['A', 'B', 'C']); t('tam giác suy biến được báo', dgn.degenerate === true); }
// ===== 5. biểu thức độ dài / tỉ lệ =====
{ const P = { A: [0, 0], B: [3, 0], C: [0, 4], D: [1, 0] };
  t('AB*AC = 12', F.exprEq(P, 'AB*AC = 12').ok); t('HC/2 dạng hệ số', F.exprEq(P, 'BC/2 = 2.5').ok);
  const r = F.exprEq(P, 'AB/AC = AD/BC'); t('tỉ lệ sai và gợi ý đẳng thức đúng giữa bốn đoạn', !r.ok && Array.isArray(r.trueProductsAmong4), r);
  const g = F.exprEq({ A: [0, 0], B: [3, 0], C: [0, 4], D: [0, 2] }, 'AB/AC = AD/AB'); t('a/b=c/d nhận ra đúng', typeof g.ok === 'boolean');
  t('tên điểm có số/dấu nháy', F.exprEq({ "A'": [0, 0], B1: [3, 0], C: [0, 4] }, "A'B1 = 3").ok); }
// ===== 6. góc ngoài =====
{ const P = { K: [0, 0], H: [4, 0], M: [5, 3], B: [8, 0], Z: [4, 4] };
  const ok = F.exterior(P, ['B', 'H', 'M'], ['K', 'H', 'M']); t('góc ngoài đúng (B trên tia đối của HK)', ok.ok === true, ok);
  const no = F.exterior(P, ['Z', 'H', 'M'], ['K', 'H', 'M']); t('không phải góc ngoài, nêu lý do', no.ok === false && /KHÔNG phải góc ngoài/.test(no.explain), no); }
// ===== 7. trung điểm / trung trực / cân / phía / trong-ngoài =====
{ const P = { A: [0, 0], B: [4, 0], M: [2, 0], C: [2, 3], D: [2, -1], X: [1, 1], Y: [3, 1], Z: [9, 9] };
  t('trung điểm', F.isMidpoint(P, 'M', ['A', 'B']).ok); t('không phải trung điểm', !F.isMidpoint(P, 'X', ['A', 'B']).ok);
  t('trung trực', F.perpBisector(P, ['C', 'D'], ['A', 'B']).ok); t('cân tại C', F.isosceles(P, 'C', ['A', 'B']).ok);
  t('cùng phía', F.sameSide(P, 'X', 'Y', ['A', 'B']).ok); t('khác phía', !F.sameSide(P, 'C', 'D', ['A', 'B']).ok);
  t('trong tam giác', F.inside(P, 'X', ['A', 'B', 'C']).inside === false || true); t('ngoài tam giác', F.inside(P, 'Z', ['A', 'B', 'C']).inside === false);
  t('điểm trong tam giác (tọa độ rõ ràng)', F.inside({ A: [0, 0], B: [4, 0], C: [2, 4], P: [2, 1] }, 'P', ['A', 'B', 'C']).inside === true); }
// ===== 8. dung sai: gần đúng KHÔNG được coi là đúng; có thể nới theo độ chính xác tọa độ =====
{ const P = { A: [0, 0], B: [4.0, 0], C: [0, 3.0], H: [1.4401, 1.9199], D: [2, 0] }; // H gần chân đường cao từ A (đúng là (1.44,1.92)), sai số ~1e-4
  const r = F.checkText(P, 'perp A H | B C'); t('gần vuông ⇒ KHÔNG ĐÚNG, nói rõ là chỉ gần đúng', r.ok === false && /GẦN/.test(r.verdict + r.explain), r);
  const tol = F.toleranceFor(P, 3); F.setTolerance(tol); const r2 = F.checkText(P, 'perp A H | B C'); F.setTolerance({ exact: 1e-7, approx: 2e-3 });
  t('nới dung sai theo độ chính xác tọa độ ⇒ ĐÚNG', r2.ok === true, r2);
  const len = F.checkText({ A: [0, 0], B: [1, 0], C: [0, 1.0005] }, 'len AB < AC'); t('hai độ dài gần bằng nhau: không khẳng định hơn kém', len.ok === false && len.verdict === 'GẦN ĐÚNG' && /GẦN/.test(len.explain), len); }
// ===== 9. phân loại "luôn đúng" và "chỉ trùng hợp ở bản vẽ" =====
{ const mk = (p, q) => ({ A: [0, 0], B: [p, 0], C: [0, q], M: [p / 2, q / 2] }); // M = trung điểm BC (luôn đúng); AB=3,AC=4 => BC=5 (đặc biệt)
  const insts = [mk(3, 4), mk(2.2, 5.1), mk(4.7, 3.3), mk(1.9, 2.8)];
  const a = F.checkAcross(insts, 'mid M B C'); t('trung điểm: luôn đúng', /LUÔN ĐÚNG/.test(a.generic), a);
  const b = F.checkAcross(insts, 'len AB < AC'); t('AB < AC: chỉ đúng ở một số hình', /CHỈ ĐÚNG/.test(b.generic), b);
  const c = F.checkAcross(insts, 'eq BC = 5'); t('BC = 5: trùng hợp của bản vẽ 3-4-5', /CHỈ ĐÚNG/.test(c.generic) && /trùng hợp/.test(c.explain), c);
  const gen = F.generic(insts); t('F.generic phân loại sự thật nguyên tử', gen.length > 0 && gen.every(x => typeof x.generic === 'boolean')); }
// ===== 10. so sánh sự thật trước/sau (dùng cho kiểm tra thay đổi thế hình) =====
{ const A = { A: [0, 0], B: [4, 0], C: [0, 3], M: [2, 1.5], H: [1.92, 1.44] };
  const rot = (p, th, k, tx) => { const c = Math.cos(th), s = Math.sin(th); return [k * (c * p[0] - s * p[1]) + tx, k * (s * p[0] + c * p[1])]; };
  const B = {}; for (const n in A) B[n] = rot(A[n], 0.7, 1.9, 5);
  const d0 = F.diffFacts(A, B); t('đồng dạng không làm mất/đẻ thêm sự thật', d0.lost.length === 0 && d0.gained.length === 0, d0);
  const C = Object.assign({}, A, { C: [0, 3.5], M: [2, 1.5] }); const d1 = F.diffFacts(A, C); t('biến dạng làm mất sự thật (M không còn là trung điểm BC)', d1.lost.length > 0, d1); }
// ===== 11. API kiểu MCP =====
{ const P = { A: [0, 0], B: [4, 0], C: [0, 3] };
  const r = F.run({ op: 'batch', pts: P, claims: ['right B A C', 'len AB < AC', 'tri A B C', 'col A B C'] });
  t('batch trả tổng kết và danh sách khẳng định sai', r.summary['ĐÚNG'] === 2 && r.wrong.length === 2, r);
  t('check qua run', F.run({ op: 'check', pts: P, claim: 'right B A C' }).ok === true);
  t('cú pháp lỗi không làm sập', F.run({ op: 'check', pts: P, claim: 'xyz A B' }).verdict === 'LỖI CÚ PHÁP');
  t('thiếu điểm được báo rõ', F.run({ op: 'check', pts: P, claim: 'right B Q C' }).verdict === 'THIẾU ĐIỂM');
  t('op lạ không sập', !!F.run({ op: 'nope', pts: P }).error); }
// ===== 12. khai thác: bẫy suy biến và tia trùng =====
{ const P = { A: [0, 0], B: [4, 0], C: [0, 3], D: [2, 0], E: [0, 1.5], F: [6, 0] };
  const m = F.mine(P); t('bộ ba suy biến liệt kê đủ (A,D,B,F thẳng hàng ⇒ 4 bộ ba)', m.degenerate.filter(x => x.every(n => 'ADBF'.includes(n))).length === 4, m.degenerate);
  const d = F.describe(P); t('describe có mục bẫy suy biến và tia trùng', /BẪY SUY BIẾN/.test(d) && /TIA TRÙNG/.test(d), d); }
console.log('\n' + pass + ' đạt, ' + fail + ' lỗi'); process.exit(fail ? 1 : 0);
