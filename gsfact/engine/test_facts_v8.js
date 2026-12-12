// test_facts_v8.js — bộ đọc lời giải v3.1: KHÔNG ĐỌC NHẦM, KHÔNG BỎ SÓT IM LẶNG.
//  1. dấu nhân ".", "·", "⋅", "×", "\cdot", chỉ số trên ² được hiểu; "⊥", "||", "‖", "//" là song song/vuông góc
//  2. mẩu khớp nằm trong biểu thức lớn hơn bị từ chối (không bao giờ báo "AC = AF" khi câu là "AE.AC = AF.AB")
//  3. câu đọc MỘT PHẦN được liệt kê riêng (partial), câu có ký hiệu mà không đọc được thì vào unparsed
//  4. biến thể bề mặt của cùng một mệnh đề ĐÚNG đều ra ĐÚNG; mệnh đề SAI (đổi tên) đều ra SAI/không ĐÚNG
//  5. fuzz: văn bản ngẫu nhiên không bao giờ làm đổ bộ đọc; câu có "=" và ≥ 2 điểm luôn hoặc ra khẳng định hoặc được liệt kê
const F = require('./gs-facts-engine.js'), X = require('./gs-facts-extract.js');
let pass = 0, fail = 0;
const t = (n, c, d) => { if (c) pass++; else { fail++; console.log('✗', n, d !== undefined ? '→ ' + JSON.stringify(d).slice(0, 600) : ''); } };
const nz = x => x.replace(/\s+/g, '');
const ext = s => X.extractAll(s);
const claims = s => ext(s).claims.map(c => c.claim);

// hình thử: tam giác ABC nhọn, đường cao BE, CF, trực tâm H; tam giác vuông tại A' = P với chân đường cao; đường tròn
const dot = (a, b) => a[0] * b[0] + a[1] * b[1], sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const foot = (P, Q, R) => { const d = sub(R, Q), u = dot(sub(P, Q), d) / dot(d, d); return [Q[0] + u * d[0], Q[1] + u * d[1]]; };
const inter = (A, B, C, D) => { const r = sub(B, A), s = sub(D, C), den = r[0] * s[1] - r[1] * s[0], q = sub(C, A), tt = (q[0] * s[1] - q[1] * s[0]) / den; return [A[0] + tt * r[0], A[1] + tt * r[1]]; };
function orthic(A, B, C) { const E = foot(B, A, C), Fp = foot(C, A, B), H = inter(B, E, C, Fp); return { A, B, C, E, F: Fp, H }; }
function rightTri(B, C, t) { const A = [B[0] + t * (C[0] - B[0]), B[1] + t * (C[1] - B[1])]; return null; }
const P1 = orthic([1.5, 3.5], [0, 0], [5, 0]);
// tam giác vuông tại A với đường cao AH, trung điểm M
const A2 = [0, 0], B2 = [6, 0], C2 = [0, 4.5], H2 = foot(A2, B2, C2), M2 = [(B2[0] + C2[0]) / 2, (B2[1] + C2[1]) / 2], P2 = { A: A2, B: B2, C: C2, H: H2, M: M2 };
// đường tròn tâm O bán kính 3, điểm M ngoài, cát tuyến MAB, MCD (phương tích) và tiếp tuyến MT
const O3 = [0, 0], r3 = 3, Mx = [7, 1];
function secant(angDeg) { const a = angDeg * Math.PI / 180, dir = [Math.cos(a), Math.sin(a)], rel = sub(O3, Mx), tt = dot(rel, dir), d2 = dot(rel, rel) - tt * tt, h = Math.sqrt(r3 * r3 - d2); return [[Mx[0] + (tt - h) * dir[0], Mx[1] + (tt - h) * dir[1]], [Mx[0] + (tt + h) * dir[0], Mx[1] + (tt + h) * dir[1]]]; }
const [Ap, Bp] = secant(186), [Cp, Dp] = secant(197);
const P3 = { M: Mx, A: Ap, B: Bp, C: Cp, D: Dp, O: O3 };
const verdict = (P, claim, circ) => F.checkWith(P, claim, { circles: circ || {} }).verdict;
const via = (P, sentence) => { const r = X.check(F, sentence, P, null, {}); return r; };

// ===== 1. dấu nhân và chỉ số trên =====
for (const [name, s, want] of [
  ['AE.AC dính liền', 'Do đó AE.AC = AF.AB.', 'eq AE*AC = AF*AB'],
  ['AE·AC (U+00B7)', 'Ta có AE·AC = AF·AB.', 'eq AE*AC = AF*AB'],
  ['AE⋅AC (U+22C5)', 'Ta có AE⋅AC = AF⋅AB.', 'eq AE*AC = AF*AB'],
  ['AE×AC', 'Ta có AE×AC = AF×AB.', 'eq AE*AC = AF*AB'],
  ['\\cdot', '$AE \\cdot AC = AF \\cdot AB$', 'eq AE*AC = AF*AB'],
  ['AB² Unicode', 'Hệ thức lượng: AB² = BH.BC.', 'eq AB*AB = BH*BC'],
  ['chuỗi MA.MB = MC.MD = MT^2', 'Phương tích: MA.MB = MC.MD = MT^2.', 'eq MA*MB = MC*MD = MT*MT'],
  ['⊥ (U+22A5)', 'Vì BE ⊥ AC nên', 'perp B E | A C'],
  ['|| ASCII', 'Do AB || CD nên', 'par A B | C D'],
  ['‖ (U+2016)', 'Do AB ‖ CD nên', 'par A B | C D'],
  ['\\perp', 'Ta có $AH \\perp BC$.', 'perp A H | B C'],
  ['AM ⟂ ED tại N → giao điểm', 'Ta có AM ⟂ ED tại N.', 'inter N : A M | E D'],
]) t(name + '  ⇒  ' + want, claims(s).some(c => nz(c) === nz(want)), claims(s));
t('"tại A. Gọi H" không bị dính thành tích', !/\*/.test(X.normalize('Tam giác vuông tại A. Gọi H là chân đường cao.')), X.normalize('Tam giác vuông tại A. Gọi H là chân đường cao.'));

// ===== 2. mẩu nằm trong biểu thức lớn hơn bị từ chối =====
{
  const r = ext('AB = AC^3');
  t('"AB = AC^3" không cho khẳng định nào', r.claims.length === 0, r.claims);
  t('… mà được liệt kê (có ghi chú)', r.partial.length + r.unparsed.length === 1 && /chưa đọc trọn/.test(JSON.stringify(r.partial.concat(r.unparsed))), r);
  const r2 = ext('Ta có AB = AC.AD.AE.');   // 3 tích: đọc trọn được
  t('chuỗi nhân nhiều nhân tử đọc trọn', r2.claims.some(c => nz(c.claim) === 'eqAB=AC*AD*AE'), r2.claims);
  const r3 = ext('Do đó AB = x + 3.');
  t('đại số "AB = x + 3" vào unparsed, không có khẳng định', r3.claims.length === 0 && r3.unparsed.length === 1, r3);
  const r4 = ext('Ta có x = 3 nên y = 4.');
  t('câu đại số không có điểm thì không bị coi là hình', r4.claims.length === 0 && r4.unparsed.length === 0, r4);
}

// ===== 3. đọc một phần =====
{
  const r = ext('Tam giác ABC vuông tại A có đường cao AH và trung tuyến AM.');
  t('đọc được "vuông tại A" nhưng báo thiếu H, M', r.claims.some(c => c.claim === 'right B A C') && r.partial.length === 1 && r.partial[0].missing.includes('H') && r.partial[0].missing.includes('M'), r);
  const r2 = ext('Vậy bốn điểm A, H, D, C cùng thuộc đường tròn tâm I, đường kính HC.');
  t('"đường tròn tâm I" chưa đọc → partial có I', r2.partial.some(p => p.missing && p.missing.includes('I')) || r2.claims.some(c => /I/.test(c.claim)), r2);
  const r3 = ext('Gọi H là trực tâm của tam giác ABC. Vì H là trực tâm nên AH ⟂ BC.');
  t('câu đọc trọn (có nêu tam giác) không bị gắn partial/unparsed', r3.partial.length === 0 && r3.unparsed.length === 0 && r3.claims.some(c => /^center H/.test(c.claim)), r3);
  const r4 = ext('Vì H là trực tâm nên AH ⟂ BC.');
  t('"H là trực tâm" không nêu tam giác → đọc AH ⟂ BC nhưng BÁO chưa đọc phần "trực tâm"', r4.claims.some(c => c.claim === 'perp A H | B C') && r4.partial.length === 1 && /trực tâm/.test(r4.partial[0].note), r4);
  const r5 = ext('Gọi H là trực tâm.');
  t('"Gọi H là trực tâm." (không có tam giác) không bị bỏ qua im lặng', r5.claims.length === 0 && r5.unparsed.length === 1, r5);
}

// ===== 4. biến thể bề mặt: mệnh đề ĐÚNG → ĐÚNG; mệnh đề SAI → không ĐÚNG =====
{
  const wraps = [s => s, s => 'Ta có ' + s + '.', s => 'Do đó ' + s + ' (hệ thức lượng).', s => '$' + s.replace(/\./g, ' \\cdot ') + '$', s => 'Suy ra ' + s + ', điều phải chứng minh.', s => s + ';'];
  const cases = [
    // [hình, câu đúng, câu sai]
    [P1, ['AE.AC = AF.AB', 'AE·AC = AF·AB', 'AH.HD = AH.HD'], ['AE.AB = AF.AC', 'AE.AC = AF.AC']],
    [P2, ['AB² = BH.BC', 'AH² = BH.CH', 'AC² = CH.CB', 'AM = BM = CM'], ['AB² = BH.CH', 'AH² = BH.BC', 'AM = AH']],
    [P3, ['MA.MB = MC.MD'], ['MA.MC = MB.MD', 'MA.MB = MC.MC']],
  ];
  let nTrue = 0, nFalse = 0, bad = [];
  for (const [P, good, wrong] of cases) {
    for (const g of good) for (const w of wraps) {
      const sent = w(g); if (/^AH\.HD/.test(g)) continue;   // H D không có trong hình P1: chỉ để kiểm cú pháp, bỏ qua
      const r = X.check(F, sent, P, null, {}); nTrue++;
      if (!(r.results.length >= 1 && r.results.every(x => x.verdict === 'ĐÚNG'))) bad.push(['phải ĐÚNG', sent, r.results.map(x => x.claim + ':' + x.verdict)]);
    }
    for (const g of wrong) for (const w of wraps) {
      const sent = w(g), r = X.check(F, sent, P, null, {}); nFalse++;
      if (!(r.results.length >= 1 && r.results.every(x => x.verdict !== 'ĐÚNG'))) bad.push(['phải KHÔNG ĐÚNG', sent, r.results.map(x => x.claim + ':' + x.verdict)]);
    }
  }
  t('biến thể bề mặt: %d câu đúng + %d câu sai đều ra đúng phán quyết'.replace('%d', nTrue).replace('%d', nFalse), bad.length === 0, bad.slice(0, 4));
}

// ===== 5. fuzz: không đổ, không bỏ sót im lặng =====
{
  let seed = 20261208; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296, pick = a => a[Math.floor(rnd() * a.length)];
  const names = ['A', 'B', 'C', 'D', 'E', 'F', 'H', 'M', 'N', 'O', 'K', 'I'], seg = () => pick(names) + pick(names);
  const ops = ['=', '<', '>', '≤', '∥', '⟂', '⊥', '||', '//', '~', '≠', '+', '*', '.', '·', '×', '/', '^2', '²', '^3', '-', ' và ', ', ', ' nên ', ' tại ', ' (hai góc đối đỉnh)', ' thẳng hàng', ' vuông góc ', ' song song '];
  const words = ['Ta có', 'Do đó', 'Vì', 'Gọi', 'Xét tam giác', 'tứ giác', 'đường tròn', 'trung điểm', '∠', '△', 'x', '3', '90°', '(', ')', '$', '\\cdot', '\\frac{', '}', '{'];
  let threw = 0, silent = 0, total = 0, example = null;
  for (let i = 0; i < 20000; i++) {
    let s = ''; const n = 2 + Math.floor(rnd() * 8);
    for (let k = 0; k < n; k++) { s += (rnd() < 0.55 ? seg() : pick(words)) + (rnd() < 0.7 ? pick(ops) : ' '); }
    total++;
    try {
      const r = ext(s);
      // bất biến "không im lặng": mỗi khối có dấu so sánh/quan hệ + ≥ 2 điểm phải hoặc cho khẳng định hoặc được liệt kê
      const blocks = X.normalize(s).split(/\n+|(?<=[.;])\s+(?=\S)/).map(b => b.replace(/\s+/g, ' ').trim()).filter(Boolean);
      const accounted = r.claims.length + r.unparsed.length + r.partial.length;
      const mathy = blocks.some(b => /[=<>≤≥≠∥⟂~]/.test(b) && new Set(b.match(/(?<![A-Za-zÀ-ỹ0-9'_\\])[A-Z](?![a-zà-ỹ])/g) || []).size >= 2 && !/^(?:Lời giải|Giải|Chứng minh|Bài|Câu)\b/i.test(b));
      if (mathy && accounted === 0) { silent++; if (!example) example = s; }
    } catch (e) { threw++; if (!example) example = s + ' ⇒ ' + e.message; }
  }
  t('fuzz %d chuỗi: không ném lỗi'.replace('%d', total), threw === 0, example);
  t('fuzz: không bỏ sót im lặng câu có quan hệ + ≥ 2 điểm KHÁC NHAU', silent === 0, example);
}


// ===== 6. câu tiếng Việt thường gặp được đọc đúng =====
{
  const want = [
    ['Góc BAC bằng 90°.', 'angx ∠BAC = 90°'], ['góc BAC = 90 độ', 'angx ∠BAC = 90°'], ['góc BAC là góc vuông', 'angx ∠BAC = 90°'],
    ['góc AEF bằng góc ABC', 'angx ∠AEF = ∠ABC'], ['hai góc AEF và ABC bằng nhau', 'angx ∠AEF = ∠ABC'], ['góc ABC = 36,87 độ', 'angx ∠ABC = 36.87°'],
    ['AB bằng AC', 'eq AB = AC'], ['AB lớn hơn AC', 'len AB > AC'], ['AB nhỏ hơn CD', 'len AB < CD'], ['AB dài hơn CD', 'len AB > CD'],
    ['ABC là tam giác vuông tại A', 'right B A C'], ['ABC là tam giác cân tại A', 'iso A : B C'], ['ABC là tam giác đều', 'equi A B C'],
    ['ABCD là tứ giác nội tiếp', 'cycquad A B C D'], ['ABCD nội tiếp', 'cycquad A B C D'], ['ABCD là hình bình hành', 'hbh A B C D'],
    ['Hai đường thẳng AB và CD song song.', 'par A B | C D'], ['AB và CD song song với nhau', 'par A B | C D'], ['AB và CD vuông góc với nhau', 'perp A B | C D'],
    ['K là trực tâm tam giác ABC', 'center K : A B C : H'],
  ];
  const bad = [];
  for (const [sent, c] of want) { const got = claims(sent); if (!got.some(x => nz(x) === nz(c))) bad.push([sent, c, got]); }
  t('%d câu tiếng Việt thông dụng đều đọc ra khẳng định đúng'.replace('%d', want.length), bad.length === 0, bad.slice(0, 5));

  // câu chứa quan hệ mà bộ đọc không hiểu hết: không bao giờ im lặng, và phần chưa đọc được nêu tên
  const part = [
    ['BCEF nội tiếp đường tròn đường kính BC', 'đường kính'],
    ['Tam giác ABC vuông tại A có đường cao AH và trung tuyến AM.', 'trung tuyến'],
    ['Vì E và H cùng nằm trên đường thẳng ED nên theo tính chất đường trung trực, ta có EA = EM.', 'trung trực'],
    ['∠HAD = ∠HCD (hai góc nội tiếp cùng chắn cung HD).', 'nội tiếp'],
  ];
  const bad2 = [];
  for (const [sent, w] of part) { const r = ext(sent); if (!(r.partial.length === 1 && r.partial[0].note.includes(w) && r.partial[0].relations.includes(w))) bad2.push([sent, r.partial]); }
  t('câu có quan hệ chưa đọc hết: được báo partial và nêu đúng quan hệ chưa đọc', bad2.length === 0, bad2.slice(0, 3));

  // đọc trọn thì KHÔNG gắn partial (không báo động giả)
  const full = ['ABC là tam giác vuông tại A', 'Do tam giác ABC đều nên AB = BC = CA.', 'Hai đường thẳng AB và CD song song.', 'góc BAC bằng 90°', 'ABCD là tứ giác nội tiếp', 'Gọi M là trung điểm BC.', 'AM là trung tuyến của tam giác ABC.', 'Vì AB = AC nên tam giác ABC cân tại A.'];
  const bad3 = [];
  for (const sent of full) { const r = ext(sent); if (r.partial.length || r.unparsed.length || !r.claims.length) bad3.push([sent, r.partial, r.unparsed]); }
  t('câu đọc trọn không bị báo động giả', bad3.length === 0, bad3.slice(0, 4));

  // câu sai đọc ra SAI, câu đúng đọc ra ĐÚNG (hình P2 = tam giác vuông tại A có đường cao AH, trung điểm M)
  const okV = ['ABC là tam giác vuông tại A', 'Góc BAC bằng 90°', 'góc BAC là góc vuông', 'AM bằng BM', 'BC lớn hơn AB', 'AH nhỏ hơn AB', 'AH và BC vuông góc với nhau', 'Hai đường thẳng AH và BC vuông góc'];
  const noV = ['ABC là tam giác vuông tại B', 'Góc ABC bằng 90°', 'AM bằng AH', 'BC nhỏ hơn AB', 'AH lớn hơn AB', 'AH và BC song song', 'Hai đường thẳng AB và BC song song'];
  const bad4 = [];
  for (const sent of okV) { const r = X.check(F, sent, P2, null, {}); if (!(r.results.length && r.results.every(x => x.verdict === 'ĐÚNG'))) bad4.push(['phải ĐÚNG', sent, r.results.map(x => x.claim + ':' + x.verdict)]); }
  for (const sent of noV) { const r = X.check(F, sent, P2, null, {}); if (!(r.results.length && r.results.some(x => x.verdict !== 'ĐÚNG') && !r.results.every(x => x.verdict === 'ĐÚNG'))) bad4.push(['phải có SAI', sent, r.results.map(x => x.claim + ':' + x.verdict)]); }
  t('%d câu tiếng Việt: đúng → ĐÚNG, sai → không ĐÚNG'.replace('%d', okV.length + noV.length), bad4.length === 0, bad4.slice(0, 4));
}

// ===== 7. không im lặng với câu có từ chỉ quan hệ hình học =====
{
  const rels = ['trung điểm', 'đường kính', 'tiếp tuyến', 'phân giác', 'trung trực', 'trực tâm', 'trọng tâm', 'đồng quy', 'thẳng hàng', 'đồng dạng', 'đối xứng', 'hình chiếu', 'đường cao', 'nội tiếp', 'song song', 'vuông góc'];
  const frames = [r => 'Gọi H là ' + r + '.', r => 'Ta có K là ' + r + ' của AB.', r => 'Vì ' + r + ' nên MN = PQ.', r => 'Do ' + r + ' của BC nên điểm D thỏa mãn.'];
  const silent = [];
  for (const r of rels) for (const f of frames) { const s = f(r), q = ext(s); if (q.claims.length + q.unparsed.length + q.partial.length === 0) silent.push(s); }
  t('%d câu chứa từ chỉ quan hệ hình học: không câu nào bị bỏ qua im lặng'.replace('%d', rels.length * frames.length), silent.length === 0, silent.slice(0, 5));
}

console.log('==== test_facts_v8: %d đạt, %d lỗi', pass, fail);

process.exit(fail ? 1 : 0);
