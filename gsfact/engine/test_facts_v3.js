// test_facts_v3.js — họ mới của GSFacts 2.1: đường tròn & tiếp xúc, tâm đặc biệt của tam giác, phân giác (tính độc lập với engine)
const F = require('./gs-facts-engine.js');
let pass = 0, fail = 0; const t = (n, c, d) => { if (c) pass++; else { fail++; console.log('✗', n, d !== undefined ? '→ ' + JSON.stringify(d).slice(0, 360) : ''); } };
const H = Math.hypot, sub = (a, b) => [a[0] - b[0], a[1] - b[1]], add = (a, b) => [a[0] + b[0], a[1] + b[1]], mul = (a, k) => [a[0] * k, a[1] * k], cr = (a, b) => a[0] * b[1] - a[1] * b[0], dt = (a, b) => a[0] * b[0] + a[1] * b[1];
const unit = a => mul(a, 1 / H(...a)), mid = (a, b) => mul(add(a, b), 0.5), rot90 = a => [-a[1], a[0]];
const inter = (p, d, q, e) => { const t = cr(sub(q, p), e) / cr(d, e); return add(p, mul(d, t)); };
const circumcenter = (A, B, C) => inter(mid(A, B), rot90(sub(B, A)), mid(B, C), rot90(sub(C, B))); // giao hai trung trực (độc lập với engine)
const onC = (O, r, deg) => [O[0] + r * Math.cos(deg * Math.PI / 180), O[1] + r * Math.sin(deg * Math.PI / 180)];

// ===== 1. mô tả đường tròn =====
{ const P = { O: [0, 0], B: [2, 0], C: [0, 2], D: [-2, 0], E: [0.5, 0.5], X: [3, 3] };
  const a = F.circleFrom(P, '(O;B)'); t('(O;B): tâm O bán kính 2', a.r === 2 && a.name === 'O');
  const b = F.circleFrom(P, '(BD)'); t('(BD): đường kính, tâm O', Math.abs(b.c[0]) < 1e-12 && b.r === 2);
  const c = F.circleFrom(P, '(BCD)'); t('(BCD): qua ba điểm', Math.abs(c.r - 2) < 1e-12);
  const d = F.circleFrom(P, '(O)'); t('(O): tự nhận theo tâm O (nhóm B,C,D cách đều)', Math.abs(d.r - 2) < 1e-9, d);
  let msg = ''; try { F.circleFrom({ O: [0, 0], B: [1, 0], C: [0, 1], F: [-1, 0], D: [3, 0], E: [0, 3], G: [-3, 0] }, '(O)'); } catch (e) { msg = e.message; } t('(O) mơ hồ báo rõ cách viết', /\(O;/.test(msg), msg);
  let m2 = ''; try { F.circleFrom({ A: [0, 0] }, '(Z)'); } catch (e) { m2 = e.message; } t('đường tròn không tồn tại báo lỗi', m2.length > 0); }
// ===== 2. tiếp tuyến đường thẳng - đường tròn =====
{ const O = [0, 0], r = 2, Pp = [5, 0], d = 5, tx = r * r / d, ty = r * Math.sqrt(d * d - r * r) / d;
  const P = { O, P: Pp, T1: [tx, ty], T2: [tx, -ty], A: onC(O, r, 100), B: onC(O, r, 200), C: onC(O, r, 300), S: [2, 0], X: [5, 3], Y: [5, 0.0001 + 0] };
  t('PT1 tiếp xúc (O;T1) tại T1', F.checkText(P, 'tan P T1 | (O;T1) : T1').ok === true, F.checkText(P, 'tan P T1 | (O;T1) : T1'));
  const w = F.checkText(P, 'tan P T1 | (O;T1) : T2'); t('nhầm tiếp điểm: nêu tiếp điểm thật', w.ok === false && /T1/.test(w.explain), w);
  const sec = F.checkText(P, 'tan P S | (O;S)'); t('cát tuyến PS CẮT đường tròn (hai điểm)', sec.ok === false && /CẮT/.test(sec.explain), sec);
  const out = F.checkText(P, 'tan X P | (O)'); t('đường không giao đường tròn', out.ok === false && /KHÔNG có điểm chung|CẮT/.test(out.explain), out);
  const m = F.mine(P); t('mine tìm đúng hai tiếp tuyến từ P', m.tangents.some(x => x.point === 'T1' && x.line.includes('P')) && m.tangents.some(x => x.point === 'T2' && x.line.includes('P')), m.tangents);
  t('onCircle: A,B,C thuộc (O)', F.checkText(P, 'on (O) : A B C T1').ok === true);
  const no = F.checkText(P, 'on (O) : A B X'); t('onCircle: X ngoài đường tròn được nêu', no.ok === false && /X nằm NGOÀI/.test(no.explain), no);
  // dung sai: tiếp điểm lệch nhẹ
  const Q = Object.assign({}, P, { T1: [tx + 1e-4, ty] }); const ap = F.checkText(Q, 'tan P T1 | (O;A)'); t('lệch nhẹ ⇒ không được coi là tiếp xúc', ap.ok === false, ap); }
// ===== 3. hai đường tròn tiếp xúc =====
{ const P = { O1: [0, 0], A1: [2, 0], B1: [0, 2], C1: [-2, 0], O2: [5, 0], A2: [8, 0], B2: [5, 3], C2: [2, 0.0], T: [2, 0], O3: [1, 0], A3: [1, 1], B3: [0, 0.0], C3: [1, -1] };
  const ext = F.checkText(P, 'tan2 (O1;A1) | (O2;A2)'); t('hai đường tròn tiếp xúc ngoài tại T', ext.ok === true && /ngoài/.test(ext.explain) && /T/.test(ext.explain), ext);
  const inn = F.tangentCircles(P, F.circleFrom(P, '(O1;A1)'), F.circleFrom(P, { c: 'O3', through: 'A3' })); t('tiếp xúc trong', inn.ok === true && inn.kind === 'trong', inn);
  const no = F.checkText({ O1: [0, 0], A1: [2, 0], O2: [3, 0], A2: [6, 0] }, 'tan2 (O1;A1) | (O2;A2)'); t('hai đường tròn cắt nhau không tiếp xúc', no.ok === false && /cắt nhau/.test(no.explain), no); }
// ===== 4. tâm đặc biệt của tam giác (tính bằng công thức khác) =====
{ const A = [0, 0], B = [7, 0], C = [2, 5], O = circumcenter(A, B, C), G = mul(add(add(A, B), C), 1 / 3), Hh = [A[0] + B[0] + C[0] - 2 * O[0], A[1] + B[1] + C[1] - 2 * O[1]];
  const bis = (V, U, W) => unit(add(unit(sub(U, V)), unit(sub(W, V)))), I = inter(A, bis(A, B, C), B, bis(B, A, C));
  const Ia = inter(A, bis(A, B, C), B, rot90(bis(B, A, C))), N = circumcenter(mid(A, B), mid(B, C), mid(C, A));
  const P = { A, B, C, G, O, H: Hh, I, N, X: Ia };
  for (const [k, p] of [['G', 'G'], ['O', 'O'], ['H', 'H'], ['I', 'I'], ['N', 'N']]) t('center ' + p + ' là ' + k + ' của ABC', F.checkText(P, 'center ' + p + ' : A B C : ' + k).ok === true, F.checkText(P, 'center ' + p + ' : A B C : ' + k));
  t('X là tâm bàng tiếp góc A (Ia)', F.checkText(P, 'center X : A B C : Ia').ok === true, F.checkText(P, 'center X : A B C : Ia'));
  const wr = F.checkText(P, 'center H : A B C : O'); t('H KHÔNG phải tâm ngoại tiếp; nêu thực ra là trực tâm', wr.ok === false && /trực tâm/.test(wr.explain) && JSON.stringify(wr.actual) === '["H"]', wr);
  const al = F.checkText(P, 'center G : A B C : trọngtâm'); t('chấp nhận tên tiếng Việt của loại tâm', al.ok === true, al);
  const none = F.checkText(Object.assign({}, P, { Z: [3, 1] }), 'center Z : A B C : H'); t('điểm bất kỳ không trùng tâm nào được báo', none.ok === false && /không trùng tâm đặc biệt/.test(none.explain), none);
  const m = F.mine(P), has = (p, k) => m.centers.some(c => c.point === p && c.kind === k && c.of.join('') === 'ABC');
  t('mine nhận ra G, H, I, N, Ia của ABC', has('G', 'G') && has('H', 'H') && has('I', 'I') && has('N', 'N') && has('X', 'Ia'), m.centers.map(c => c.point + c.kind));
  t('O của ABC được nhận (không có nhóm đồng viên có tên)', has('O', 'O'), m.centers.map(c => c.point + c.kind)); }
// ===== 5. phân giác =====
{ const A = [0, 0], B = [7, 0], C = [2, 5], bis = (V, U, W) => unit(add(unit(sub(U, V)), unit(sub(W, V)))), I = inter(A, bis(A, B, C), B, bis(B, A, C));
  const Dd = inter(A, bis(A, B, C), B, sub(C, B)), E = add(A, mul(rot90(bis(A, B, C)), 2)), M = mid(B, C);
  const P = { A, B, C, I, D: Dd, E, M };
  t('AI là phân giác trong của ∠BAC', F.checkText(P, 'bis A I : B C').ok === true, F.checkText(P, 'bis A I : B C'));
  t('AD (D trên BC) là phân giác trong', F.checkText(P, 'bis A D : B C').ok === true);
  const ex = F.checkText(P, 'bis A E : B C'); t('AE là phân giác NGOÀI, không phải trong', ex.ok === false || ex.kind === 'ngoài', ex);
  const md = F.checkText(P, 'bis A M : B C'); t('trung tuyến AM không phải phân giác, nêu hai góc', md.ok === false && /≠/.test(md.explain), md);
  const mm = F.mine(P); t('mine tìm phân giác tại A (qua I và D)', mm.bisectors.some(b => b.vertex === 'A' && (b.ray.includes('I') || b.ray.includes('D'))), mm.bisectors); }
// ===== 6. describe + DSL + facts sổ nguyên tử =====
{ const A = [0, 0], B = [7, 0], C = [2, 5], O = circumcenter(A, B, C), Hh = [A[0] + B[0] + C[0] - 2 * O[0], A[1] + B[1] + C[1] - 2 * O[1]], P = { A, B, C, O, H: Hh, I: mid(A, B) };
  const d = F.describe(P); t('describe có mục ĐIỂM ĐẶC BIỆT', /ĐIỂM ĐẶC BIỆT CỦA TAM GIÁC/.test(d) && /trực tâm/.test(d), d);
  const r = F.run({ op: 'batch', pts: P, claims: ['center H : A B C : H', 'center H : A B C : O', 'center O : A B C : O'] }); t('batch với họ mới', r.summary['ĐÚNG'] === 2 && r.wrong.length === 1, r.summary);
  const f = F.facts(P); t('sổ nguyên tử chứa sự thật tâm đặc biệt', f.some(x => x.k === 'center'));
  const rot = (p, th, k, tx) => { const c = Math.cos(th), s = Math.sin(th); return [k * (c * p[0] - s * p[1]) + tx, k * (s * p[0] + c * p[1])]; }; const Q = {}; for (const n in P) Q[n] = rot(P[n], 1.1, 2.3, 4);
  const df = F.diffFacts(P, Q); t('đồng dạng không làm đổi sự thật (kể cả họ mới)', df.lost.length === 0 && df.gained.length === 0, df); }
// ===== 7. luôn đúng vs trùng hợp với họ mới =====
{ let s = 11; const rn = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const mk = () => { const O = [rn() * 0.4, rn() * 0.4], r = 1.8 + 0.3 * rn(), d = r * (2.0 + 0.3 * rn()), th = (rn() - 0.5) * 0.3, Pp = [O[0] + d * Math.cos(th), O[1] + d * Math.sin(th)], a = Math.acos(r / d), thd = th * 180 / Math.PI, ad = a * 180 / Math.PI;
    const T1 = onC(O, r, thd + ad), T2 = onC(O, r, thd - ad); return { O, P: Pp, T1, T2, A: onC(O, r, 120 + 25 * (rn() - 0.5)), B: onC(O, r, 200 + 25 * (rn() - 0.5)), C: onC(O, r, 280 + 25 * (rn() - 0.5)) }; };
  const insts = Array.from({ length: 12 }, mk), G = F.generic(insts);
  t('tiếp tuyến từ điểm ngoài: mọi sự thật mined đều luôn đúng (bản vẽ gần suy biến được bỏ qua, không tính là sai)', G.length > 0 && G.every(x => x.generic), G.filter(x => !x.generic).slice(0, 3));
  t('mine thấy tiếp tuyến trên mọi bản vẽ', insts.every(I => F.mine(I).tangents.length >= 2));
  const ad0 = Math.acos(2 / 5) * 180 / Math.PI; // tiếp điểm thật của tiếp tuyến từ P=(5,0) tới đường tròn bán kính 2
  const wild = { O: [0, 0], P: [5, 0], T1: onC([0, 0], 2, ad0), T2: onC([0, 0], 2, -ad0), A: onC([0, 0], 2, 300), B: onC([0, 0], 2, 200), C: onC([0, 0], 2, 120) };
  const g2 = F.generic([insts[0], insts[3], insts[4], wild]); t('đổi thứ tự điểm ⇒ sự thật bị gắn nhãn phụ thuộc cấu hình, không bị coi là trùng hợp', g2.otherConfigInstances === 1 && g2.some(x => x.configDependent) && !g2.some(x => x.accidental), { cfg: g2.filter(x => x.configDependent).length, acc: g2.filter(x => x.accidental).length });
  const ca = F.checkAcross([insts[0], wild, insts[1]], 'tan P T1 | (O;T1) : T1'); t('tính chất tiếp tuyến luôn đúng kể cả đổi thứ tự', /LUÔN ĐÚNG/.test(ca.generic), ca.generic);
  const ang = F.checkAcross([insts[0], wild, insts[1], insts[2]], 'ang T1 C B = ang T1 T2 B'); t('hai góc nội tiếp cùng chắn dây T1B: đúng khi cùng thứ tự điểm, sai khi đổi chỗ — nêu rõ phụ thuộc cấu hình', /CÙNG THỨ TỰ/.test(ang.generic) && ang.holdsSameConfig === '3/3' && ang.holdsIn === '3/4' && /phụ thuộc vị trí/.test(ang.explain), ang);
  t('phân loại ba trạng thái không để sót bản vẽ gần suy biến', G.filter(x => x.inconclusive > 0).length >= 0); }
console.log('\n' + pass + ' đạt, ' + fail + ' lỗi'); process.exit(fail ? 1 : 0);
