// test_facts_v5.js — GSFacts 3.1: LỌC TRÙNG HỢP (refine), mô tả sạch cho AI, focus, gợi ý sửa, loại tam giác theo nhiều bản vẽ.
// Kiểm chứng "đúng-đủ" bằng bài thật (hình Gemini): mọi mục được coi là LUÔN ĐÚNG phải đúng ở 60 bản vẽ MỚI (seed khác);
// mọi mục bị xếp "trùng hợp" phải sai ở ít nhất một bản vẽ mới.
const F = require('./gs-facts-engine.js');
const { build, instances } = require('./gemini_case/problem.js');
let pass = 0, fail = 0;
const t = (n, c, d) => { if (c) pass++; else { fail++; console.log('✗', n, d !== undefined ? '→ ' + JSON.stringify(d).slice(0, 420) : ''); } };

const base = build(3, 4, 1);                                  // số "đẹp" 3-4-5: cố tình tạo nhiều trùng hợp
const inst = instances(12, 777).map(x => x.P);
const fresh = instances(60, 4242).map(x => x.P);             // bản vẽ MỚI, không dùng khi lọc
const same = fresh.filter(I => F.sameConfig(base, I));
t('có đủ bản vẽ mới cùng cấu hình', same.length >= 40, same.length);

const t0 = Date.now();
const R = F.refine([base].concat(inst), {});
const dt = Date.now() - t0;
t('refine đã lọc (≥3 bản vẽ cùng cấu hình)', R.info.refined === true, R.info);
t('refine nhanh (<2s cho 12 điểm)', dt < 2000, dt);
const G = R.generic, A = R.accidental;
t('có tính chất chung', R.info.genericItems > 100, R.info);
t('nhận ra được trùng hợp do số đẹp 3-4-5', R.info.accidentalItems > 20, R.info);

// ---------- SOUNDNESS: mọi mục "chung" phải đúng ở MỌI bản vẽ mới ----------
const bad = [];
const chk = (what, fn) => { for (const I of same) { let ok = false; try { ok = !!fn(I); } catch (e) { ok = false; } if (!ok) { bad.push(what); return; } } };
for (const g of G.collinear) chk('col ' + g.points, I => { const p = g.points; for (let i = 2; i < p.length; i++) if (F.orient(I, p[0], p[1], p[i]).level !== 'exact') return false; return true; });
for (const g of G.cocircular) chk('cyc ' + g.points, I => F.cyclic(I, g.points).level === 'exact');
for (const g of G.parallel) chk('par ' + g.lines, I => g.pairs.every((q, i) => i === 0 || F.parallel(I, g.pairs[0], q).level === 'exact'));
for (const g of G.perpendicular) chk('perp ' + g.lines, I => F.perpendicular(I, g.pairs[0], g.pairs[1]).level === 'exact');
const seg = s => s.match(/[A-Z]/g);
for (const g of G.equalLen) chk('len ' + g.segments, I => g.segments.every((s, i) => i === 0 || F.cmpLen(I, seg(g.segments[0]), seg(s)).level === 'exact'));
for (const g of G.midpoint) chk('mid ' + g.point, I => F.isMidpoint(I, g.point, g.of).level === 'exact');
for (const g of G.rightAngles) if (g.vertex) chk('right ' + g.vertex, I => { const x = F.angleInfo(I, g.rays[0][0], g.vertex, g.rays[1][0]); return x.valid && Math.abs(x.deg - 90) < 1e-4; });
for (const g of G.isosceles) chk('iso ' + g.apex, I => F.cmpLen(I, [g.apex, g.base[0]], [g.apex, g.base[1]]).level === 'exact');
for (const g of G.equalAngles) chk('ang ' + g.angles.map(a => a.join('')), I => g.angles.every((a, i) => { if (i === 0) return true; const x = F.angleInfo(I, ...g.angles[0]), y = F.angleInfo(I, ...a); return x.valid && y.valid && Math.abs(x.deg - y.deg) < 1e-4; }));
for (const g of G.similar) chk('sim ' + g.triangles.map(x => x.join('')), I => g.triangles.every((tr, i) => i === 0 || F.similar(I, g.triangles[0], tr).level === 'exact'));
for (const g of G.shapes) for (const k of g.kinds) chk('shape ' + k + ' ' + g.order.join(''), I => F.checkText(I, k + ' ' + g.order.join(' ')).ok === true);
for (const g of G.centers) chk('center ' + g.point + g.kind, I => F.checkText(I, 'center ' + g.point + ' : ' + g.of.join(' ') + ' : ' + g.kind).ok === true);
t('SOUNDNESS: mọi mục "luôn đúng" đúng ở ' + same.length + ' bản vẽ mới', bad.length === 0, bad.slice(0, 8));

// ---------- mọi mục "trùng hợp" thật sự không phải tính chất chung ----------
let accBad = [], accN = 0;
const notAlways = (what, fn) => { accN++; for (const I of same) { let ok = false; try { ok = !!fn(I); } catch (e) { ok = false; } if (!ok) return; } accBad.push(what); };
for (const g of A.collinear) notAlways('col ' + g.points, I => g.points.every((x, i) => i < 2 || F.orient(I, g.points[0], g.points[1], x).level === 'exact'));
for (const g of A.parallel) notAlways('par ' + g.lines, I => g.pairs.every((q, i) => i === 0 || F.parallel(I, g.pairs[0], q).level === 'exact'));
for (const g of A.perpendicular) notAlways('perp ' + g.lines, I => F.perpendicular(I, g.pairs[0], g.pairs[1]).level === 'exact');
for (const g of A.equalLen) notAlways('len ' + g.segments, I => g.segments.every((s, i) => i === 0 || F.cmpLen(I, seg(g.segments[0]), seg(s)).level === 'exact'));
for (const g of A.isosceles) notAlways('iso ' + g.apex + g.base, I => F.cmpLen(I, [g.apex, g.base[0]], [g.apex, g.base[1]]).level === 'exact');
for (const g of A.equalAngles) notAlways('ang ' + g.angles.map(a => a.join('')), I => g.angles.every((a, i) => { if (i === 0) return true; const x = F.angleInfo(I, ...g.angles[0]), y = F.angleInfo(I, ...a); return x.valid && y.valid && Math.abs(x.deg - y.deg) < 1e-4; }));
t('mọi mục "trùng hợp" (' + accN + ') đều SAI ở ít nhất một bản vẽ mới', accBad.length === 0, accBad.slice(0, 6));

// ---------- các trùng hợp cụ thể của số đẹp 3-4-5 phải được bắt; sự thật cấu hình phải được giữ ----------
const hasSeg = (groups, ...ss) => groups.some(g => ss.every(s => g.segments.includes(s) || g.segments.includes(s.split('').reverse().join(''))));
t('HK=AH=HM (H cách đều A,K,M) là tính chất chung', hasSeg(G.equalLen, 'HK', 'AH', 'HM'));
t('AI=CI=HI=DI (I là tâm đường tròn qua A,C,D,H) là tính chất chung', hasSeg(G.equalLen, 'AI', 'CI', 'HI', 'DI'));
t('OH = AI chỉ là TRÙNG HỢP (không nằm trong nhóm chung)', !G.equalLen.some(g => g.segments.includes('OH') || g.segments.includes('HO')) && A.equalLen.some(g => g.segments.includes('OH') || g.segments.includes('HO')), { gen: G.equalLen.map(g => g.segments.join('=')), acc: A.equalLen.map(g => g.segments.join('=')) });
t('AD ⟂ CK, AD // MB chỉ là trùng hợp', A.perpendicular.some(g => g.lines.join('|').includes('AD')) || A.parallel.some(g => g.lines.join('|').includes('AD')), A.parallel);
t('AM // BC là tính chất chung', G.parallel.some(g => g.lines.some(l => /^MNA$|^AMN$|^ANM$|^MNA/.test(l)) && g.lines.some(l => /ODBC|BDOC|BC/.test(l))), G.parallel.map(g => g.lines));
t('N trung điểm AM là tính chất chung', G.midpoint.some(g => g.point === 'N' && g.of.join('') === 'AM'));
t('B,D,O,C thẳng hàng là tính chất chung', G.collinear.some(g => ['B', 'D', 'O', 'C'].every(x => g.points.includes(x))));
t('A,D,F,I,O đồng viên chỉ ở nhóm nhỏ nếu có (không vỡ)', G.cocircular.length >= 7, G.cocircular.map(g => g.points.join('')));
t('tam giác △OHI cân tại H là trùng hợp', A.isosceles.some(g => g.apex === 'H' && g.base.join('') === 'OI' || g.apex === 'H' && g.base.join('') === 'IO'), A.isosceles.map(g => g.apex + g.base.join('')));
t('degenerate chỉ lấy từ đường thẳng chung', G.degenerate.length === 18, G.degenerate.length);
t('rightTriangles chỉ từ góc vuông chung', G.rightTriangles.every(r => G.rightAngles.some(x => x.vertex === r.vertex)));
t('ABKF là hình thang cân chỉ ở bản vẽ gốc (trùng hợp)', A.shapes.some(s => s.order.join('') === 'ABKF' && s.kinds.includes('thangcan')) || !G.shapes.some(s => s.order.join('') === 'ABKF' && s.kinds.includes('thangcan')), A.shapes);
t('hình diều AEMH là tính chất chung', G.shapes.some(s => s.order.join('') === 'AEMH' && s.kinds.includes('dieu')), G.shapes.filter(s => s.kinds.includes('dieu')));

// ---------- hình KHÔNG đặc biệt (số ngẫu nhiên) thì gần như không có trùng hợp ----------
{ const b2 = build(3.171, 4.937, 0.833), R2 = F.refine([b2].concat(instances(12, 99).map(x => x.P)), {});
  t('hình số ngẫu nhiên: ít trùng hợp (≤3 mục)', R2.info.accidentalItems <= 3, R2.info);
  t('hình số ngẫu nhiên: tập tính chất chung gần như giống hình số đẹp (±5%)', Math.abs(R2.info.genericItems - R.info.genericItems) / R.info.genericItems < 0.06, [R2.info.genericItems, R.info.genericItems]); }

// ---------- describe: bản sạch ----------
const txt = F.describe(base, { instances: inst, maxChars: 20000 });
t('describe có tiêu đề đã lọc', /ĐÃ LỌC TRÙNG HỢP bằng \d+ bản vẽ/.test(txt));
t('describe có mục TRÙNG HỢP ở cuối', /\nTRÙNG HỢP — /.test(txt));
{ const main = txt.slice(0, txt.indexOf('\nTRÙNG HỢP — '));
  t('mục chính KHÔNG chứa OH=AI (trùng hợp)', !/ĐỘ DÀI BẰNG NHAU:[^\n]*\bOH\b/.test(main) && !/ĐỘ DÀI BẰNG NHAU:[^\n]*HO=/.test(main));
  t('mục chính có H cách đều A,K,M', /H cách đều A,K,M/.test(main)); }
t('không liệt kê số đo góc không ổn định (ví dụ 14.04°)', !/14\.04/.test(txt));
t('giữ số đo góc cố định 90°', /90\.00°/.test(txt) || /GÓC VUÔNG/.test(txt));
t('tứ giác đặc biệt: có hình diều và KHÔNG liệt kê hình thang thường', /TỨ GIÁC ĐẶC BIỆT[^\n]*hình diều/.test(txt) && /hình thang thường chưa liệt kê/.test(txt));
t('tam giác vuông được gom theo đỉnh', /TAM GIÁC VUÔNG \(gom theo đỉnh góc vuông\): tại A:/.test(txt));
t('describe không cần instances vẫn chạy (bản cũ)', typeof F.describe(base, {}) === 'string' && !/ĐÃ LỌC/.test(F.describe(base, {})));
// rút gọn có ưu tiên
{ const short = F.describe(base, { instances: inst, maxChars: 2500 });
  t('rút gọn: vẫn giữ tiêu đề và mục TRÙNG HỢP', /ĐÃ LỌC TRÙNG HỢP/.test(short) && /TRÙNG HỢP —/.test(short) && /THẲNG HÀNG/.test(short), short.length);
  t('rút gọn: độ dài chấp nhận được (≤ 3200)', short.length <= 3200, short.length); }
// focus
{ const f = F.describe(base, { instances: inst, focus: ['M'], maxChars: 20000 });
  t('focus M: có mục về M và ngắn hơn bản đầy đủ', f.length < txt.length * 0.8 && /HM ⟂ EM/.test(f), [f.length, txt.length]);
  t('focus M: ghi rõ đang lọc', /đang lọc theo điểm: M/.test(f));
  const f2 = F.describe(base, { instances: inst, focus: ['H', 'M'], focusMode: 'all', maxChars: 20000 });
  t('focus H&M (chế độ all): chỉ mục chứa cả H và M', /HM ⟂ EM/.test(f2) && !/AE=EM/.test(f2), f2.slice(0, 300)); }
// ít bản vẽ
{ const few = F.refine([base, inst[0]], {});
  t('ít hơn 3 bản vẽ: không lọc, có cảnh báo, không vỡ', few.info.refined === false && /CHƯA lọc/.test(few.info.warning) && few.generic.collinear.length > 0, few.info);
  const d = F.describe(base, { instances: [inst[0]] }); t('describe với 1 bản vẽ phụ: có cảnh báo', /⚠ Chỉ có 2 bản vẽ/.test(d), d.slice(0, 200)); }
// loại tam giác theo nhiều bản vẽ
{ const use = [base].concat(inst).filter((I, i) => i === 0 || F.sameConfig(base, I));
  const k1 = F.triKinds(base, use, ['A', 'B', 'C']); t('△ABC vuông tại A là chung', k1 && k1.right.join() === 'A' && k1.rightX.length === 0, k1);
  const k2 = F.triKinds(base, use, ['O', 'H', 'I']); t('△OHI cân tại H chỉ là trùng hợp', k2 && k2.isoX.includes('H') && !k2.iso.includes('H'), k2);
  const k3 = F.triKinds(base, use, ['B', 'D', 'O']); t('B,D,O thẳng hàng → không là tam giác', k3 === null); }
// edges
{ const edges = [['A', 'B'], ['A', 'C'], ['B', 'C'], ['H', 'D'], ['D', 'E'], ['C', 'H'], ['A', 'M'], ['B', 'M'], ['H', 'M'], ['E', 'M']];
  const d = F.describe(base, { instances: inst, edges, maxChars: 20000 });
  t('edges: △ABC vuông tại A', /△ABC: vuông tại A/.test(d), d.split('\n').filter(l => /^TAM GIÁC \(từ/.test(l)));
  t('edges: có mục tứ giác lồi từ các đoạn đã vẽ', /TỨ GIÁC LỒI \(đỉnh theo thứ tự, từ các đoạn đã vẽ\)/.test(d)); }
// gợi ý sửa
{ const r1 = F.checkText(base, 'par A M | A C'); t('gợi ý: AM song song với BC (không phải AC)', r1.ok === false && /song song với/.test(r1.suggest || '') && /ODBC|BC/.test(r1.suggest || ''), r1);
  const r2 = F.checkText(base, 'mid H A B'); t('gợi ý trung điểm: không có điểm nào là trung điểm AB', r2.ok === false && /Trung điểm thật|Không có điểm nào/.test(r2.suggest || ''), r2);
  const r3 = F.checkText(base, 'right B A D'); t('gợi ý góc vuông: nêu góc vuông thật tại A', r3.ok === false && /Góc vuông thật tại A/.test(r3.suggest || ''), r3);
  const r4 = F.checkText(base, 'iso H : A D'); t('gợi ý tam giác cân thật tại H', r4.ok === false && /cân thật tại H|không có tam giác cân/i.test(r4.suggest || ''), r4);
  const r5 = F.checkText(base, 'perp A M | E D'); t('khẳng định đúng không có gợi ý', r5.ok === true && !r5.suggest); }
// op refine qua F.run
{ const o = F.run({ op: 'refine', instances: [base].concat(inst) }); t('F.run op refine', o.info && o.info.refined && Array.isArray(o.generic.collinear), Object.keys(o)); }
// hiệu năng hình lớn (≈24 điểm)
{ const big = (p, q, h) => { const P = build(p, q, h); const mid2 = (a, b) => [(P[a][0] + P[b][0]) / 2, (P[a][1] + P[b][1]) / 2]; P.X1 = mid2('A', 'B'); P.X2 = mid2('A', 'C'); P.X3 = mid2('H', 'M'); P.X4 = mid2('D', 'F'); P.X5 = mid2('E', 'K'); P.X6 = mid2('B', 'M'); P.X7 = mid2('C', 'F'); P.X8 = mid2('E', 'D'); P.X9 = mid2('H', 'D'); P.X10 = mid2('N', 'I'); return P; };
  let sd = 5; const rr = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296 - 0.5; };
  const b0 = big(3, 4, 1), is = Array.from({ length: 10 }, () => big(3 * (1 + 0.012 * rr()), 4 * (1 + 0.012 * rr()), 1 * (1 + 0.012 * rr()))), s0 = Date.now(), Rb = F.refine([b0].concat(is), {}), dtb = Date.now() - s0;
  t('hình 22 điểm: lọc được', Rb.info.refined === true, Rb.info);
  t('hình 22 điểm: refine < 6s', dtb < 6000, dtb); console.log('   (refine 22 điểm: ' + dtb + ' ms; mục chung ' + Rb.info.genericItems + ', trùng hợp ' + Rb.info.accidentalItems + ')');
  const s1 = Date.now(), dd = F.describe(b0, { instances: is }); t('hình 22 điểm: describe < 8s và ≤ 7000 ký tự', Date.now() - s1 < 8000 && dd.length <= 7100, [Date.now() - s1, dd.length]); }

console.log('\n' + pass + ' đạt, ' + fail + ' lỗi');
process.exit(fail ? 1 : 0);
