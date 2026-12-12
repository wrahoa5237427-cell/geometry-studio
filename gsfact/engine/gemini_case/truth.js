// truth.js — mỗi khẳng định VỀ HÌNH trong lời giải Gemini được đo trên 300 cấu hình hợp lệ ngẫu nhiên của đề.
// ALWAYS = đúng với mọi hình (sự thật của cấu hình); NEVER = sai với mọi hình (nhầm fact); SOMETIMES = phụ thuộc hình.
const { instances, sub, dot, cr } = require('./problem.js');
const H = Math.hypot;
const D = (P, a, b) => H(...sub(P[a], P[b]));
const eq = (x, y) => Math.abs(x - y) <= 1e-7 * Math.max(1, Math.abs(x), Math.abs(y));
const ang = (P, a, v, c) => { const u = sub(P[a], P[v]), w = sub(P[c], P[v]); return Math.acos(Math.max(-1, Math.min(1, dot(u, w) / (H(...u) * H(...w))))) * 180 / Math.PI; };
const col = (P, a, b, c) => Math.abs(cr(sub(P[b], P[a]), sub(P[c], P[a]))) <= 1e-9 * D(P, a, b) * D(P, a, c);
const btw = (P, a, b, c) => col(P, a, b, c) && dot(sub(P[a], P[b]), sub(P[c], P[b])) < 0; // b nằm giữa a và c
const sameRay = (P, v, a, c) => cr(sub(P[a], P[v]), sub(P[c], P[v])) === 0 || (Math.abs(cr(sub(P[a], P[v]), sub(P[c], P[v]))) <= 1e-9 * D(P, v, a) * D(P, v, c) && dot(sub(P[a], P[v]), sub(P[c], P[v])) > 0);
const oppRay = (P, v, a, c) => Math.abs(cr(sub(P[a], P[v]), sub(P[c], P[v]))) <= 1e-9 * D(P, v, a) * D(P, v, c) && dot(sub(P[a], P[v]), sub(P[c], P[v])) < 0;
function circ3(P, a, b, c) { const A = P[a], B = P[b], C = P[c], d = 2 * (A[0] * (B[1] - C[1]) + B[0] * (C[1] - A[1]) + C[0] * (A[1] - B[1])); if (Math.abs(d) < 1e-12) return null;
  const ux = ((A[0] ** 2 + A[1] ** 2) * (B[1] - C[1]) + (B[0] ** 2 + B[1] ** 2) * (C[1] - A[1]) + (C[0] ** 2 + C[1] ** 2) * (A[1] - B[1])) / d, uy = ((A[0] ** 2 + A[1] ** 2) * (C[0] - B[0]) + (B[0] ** 2 + B[1] ** 2) * (A[0] - C[0]) + (C[0] ** 2 + C[1] ** 2) * (B[0] - A[0])) / d; return { c: [ux, uy], r: H(A[0] - ux, A[1] - uy) }; }
const cyc = (P, names) => { const C = circ3(P, names[0], names[1], names[2]); if (!C) return false; return names.every(n => Math.abs(H(P[n][0] - C.c[0], P[n][1] - C.c[1]) - C.r) <= 1e-7 * C.r); };
const onDiam = (P, p, q, x) => eq(ang(P, p, x, q), 90);                 // x thuộc đường tròn đường kính pq
const par = (P, a, b, c, d) => Math.abs(cr(sub(P[b], P[a]), sub(P[d], P[c]))) <= 1e-9 * D(P, a, b) * D(P, c, d);
const perp = (P, a, b, c, d) => Math.abs(dot(sub(P[b], P[a]), sub(P[d], P[c]))) <= 1e-9 * D(P, a, b) * D(P, c, d);
const ratioEq = (x1, y1, x2, y2) => eq(x1 * y2, x2 * y1);

// [id, mô tả (trích lời giải Gemini), hàm kiểm]
const CLAIMS = [
  ['a1', '∠HAC = 90° (vì ABC vuông tại A, H ∈ AB)', P => eq(ang(P, 'H', 'A', 'C'), 90)],
  ['a2', 'IA = IH = IC = ID = HC/2 (I trung điểm HC)', P => [D(P, 'I', 'A'), D(P, 'I', 'H'), D(P, 'I', 'C'), D(P, 'I', 'D')].every(v => eq(v, D(P, 'H', 'C') / 2))],
  ['a3', 'A, H, D, C cùng thuộc đường tròn đường kính HC', P => cyc(P, ['A', 'H', 'D', 'C']) && onDiam(P, 'H', 'C', 'A') && onDiam(P, 'H', 'C', 'D')],
  ['b1', '∠EAH = ∠BAC = 90°', P => eq(ang(P, 'E', 'A', 'H'), 90) && eq(ang(P, 'B', 'A', 'C'), 90)],
  ['b2', '∠AEH = ∠CED (về giá trị)', P => eq(ang(P, 'A', 'E', 'H'), ang(P, 'C', 'E', 'D'))],
  ['b2v', '∠AEH và ∠CED là "hai góc đối đỉnh"', P => oppRay(P, 'E', 'A', 'C') && oppRay(P, 'E', 'H', 'D')],
  ['b2s', '∠AEH và ∠CED là CÙNG MỘT góc (tia EA≡EC, tia EH≡ED)', P => sameRay(P, 'E', 'A', 'C') && sameRay(P, 'E', 'H', 'D')],
  ['b3', '∠CED = 90° − ∠ACB = ∠ABC', P => eq(ang(P, 'C', 'E', 'D'), 90 - ang(P, 'A', 'C', 'B')) && eq(ang(P, 'C', 'E', 'D'), ang(P, 'A', 'B', 'C'))],
  ['b4', '△EHA ~ △BAC (E→B, H→A, A→C)', P => { const k = D(P, 'E', 'H') / D(P, 'B', 'A'); return eq(D(P, 'H', 'A') / D(P, 'A', 'C'), k) && eq(D(P, 'A', 'E') / D(P, 'C', 'B'), k); }],
  ['b4r', 'tỉ số "EH/BA = AE/BC" (Gemini nêu khi suy ra từ △EHA ~ △BAC)', P => ratioEq(D(P, 'E', 'H'), D(P, 'B', 'A'), D(P, 'A', 'E'), D(P, 'B', 'C'))],
  ['b4t', 'tỉ số đúng: AE/AB = EH/BC = AH/AC (△AEH ~ △ABC)', P => ratioEq(D(P, 'A', 'E'), D(P, 'A', 'B'), D(P, 'E', 'H'), D(P, 'B', 'C')) && ratioEq(D(P, 'E', 'H'), D(P, 'B', 'C'), D(P, 'A', 'H'), D(P, 'A', 'C'))],
  ['b9c', 'DN/ED = DC/BC (Gemini viết "= AC/EC = DC/BC")', P => ratioEq(D(P, 'D', 'N'), D(P, 'E', 'D'), D(P, 'D', 'C'), D(P, 'B', 'C'))],
  ['b12b', 'AC/EC = DC/BC (Gemini "biến đổi" từ DC/AC = EC/BC)', P => ratioEq(D(P, 'A', 'C'), D(P, 'E', 'C'), D(P, 'D', 'C'), D(P, 'B', 'C'))],
  ['b12c', 'EA/EC = BD/BC', P => ratioEq(D(P, 'E', 'A'), D(P, 'E', 'C'), D(P, 'B', 'D'), D(P, 'B', 'C'))],
  ['b15a', 'AN = DC·BD/BC', P => eq(D(P, 'A', 'N'), D(P, 'D', 'C') * D(P, 'B', 'D') / D(P, 'B', 'C'))],
  ['b15b', 'MN = BD·DC/BC', P => eq(D(P, 'M', 'N'), D(P, 'B', 'D') * D(P, 'D', 'C') / D(P, 'B', 'C'))],
  ['b15c', 'DC/AC = EC/BC (đúng, từ △EDC ~ △BAC)', P => ratioEq(D(P, 'D', 'C'), D(P, 'A', 'C'), D(P, 'E', 'C'), D(P, 'B', 'C'))],
  ['b5', 'AE·BC = EH·AB', P => eq(D(P, 'A', 'E') * D(P, 'B', 'C'), D(P, 'E', 'H') * D(P, 'A', 'B'))],
  ['b6', 'AM ∥ BC', P => par(P, 'A', 'M', 'B', 'C')],
  ['b7', 'AM ⟂ ED tại N; N nằm giữa A và M', P => perp(P, 'A', 'M', 'E', 'D') && btw(P, 'A', 'N', 'M')],
  ['b8', 'AN ∥ DC (Thalès trong △EDC; A ∈ EC, N ∈ ED)', P => par(P, 'A', 'N', 'D', 'C') && col(P, 'E', 'A', 'C') && col(P, 'E', 'N', 'D')],
  ['b9', 'AN/DC = EA/EC và DN/ED = AC/EC', P => ratioEq(D(P, 'A', 'N'), D(P, 'D', 'C'), D(P, 'E', 'A'), D(P, 'E', 'C')) && ratioEq(D(P, 'D', 'N'), D(P, 'E', 'D'), D(P, 'A', 'C'), D(P, 'E', 'C'))],
  ['b10a', '△EDC ~ △ABC (theo đúng thứ tự đỉnh E→A, D→B, C→C)', P => { const k = D(P, 'E', 'D') / D(P, 'A', 'B'); return eq(D(P, 'D', 'C') / D(P, 'B', 'C'), k) && eq(D(P, 'E', 'C') / D(P, 'A', 'C'), k); }],
  ['b10b', '△EDC ~ △BAC (E→B, D→A, C→C) — thứ tự đúng', P => { const k = D(P, 'E', 'D') / D(P, 'B', 'A'); return eq(D(P, 'D', 'C') / D(P, 'A', 'C'), k) && eq(D(P, 'E', 'C') / D(P, 'B', 'C'), k); }],
  ['b11', 'ED/AB = EC/BC = DC/AC', P => ratioEq(D(P, 'E', 'D'), D(P, 'A', 'B'), D(P, 'E', 'C'), D(P, 'B', 'C')) && ratioEq(D(P, 'E', 'C'), D(P, 'B', 'C'), D(P, 'D', 'C'), D(P, 'A', 'C'))],
  ['b12', 'A nằm giữa E và C; D nằm giữa B và C (EA = EC − AC, BD = BC − DC)', P => btw(P, 'E', 'A', 'C') && btw(P, 'B', 'D', 'C')],
  ['b13', 'MN ∥ BD', P => par(P, 'M', 'N', 'B', 'D')],
  ['b14', 'MN/BD = DN/ED ("Thalès" với ED, FD cắt nhau tại D)', P => ratioEq(D(P, 'M', 'N'), D(P, 'B', 'D'), D(P, 'D', 'N'), D(P, 'E', 'D'))],
  ['b16', 'N là trung điểm AM; ED là trung trực của AM (EA=EM, HA=HM)', P => eq(D(P, 'A', 'N'), D(P, 'N', 'M')) && eq(D(P, 'E', 'A'), D(P, 'E', 'M')) && eq(D(P, 'H', 'A'), D(P, 'H', 'M'))],
  ['b17', '∠EMH = 90°', P => eq(ang(P, 'E', 'M', 'H'), 90)],
  ['c1', 'E–H–D thẳng hàng, H giữa E và D; ∠DHM = ∠DHA', P => btw(P, 'E', 'H', 'D') && eq(ang(P, 'D', 'H', 'M'), ang(P, 'D', 'H', 'A'))],
  ['c2', '∠HMD = ∠HAD (△AHD = △MHD)', P => eq(ang(P, 'H', 'M', 'D'), ang(P, 'H', 'A', 'D'))],
  ['c3', '∠HAD = ∠HCD (cùng chắn cung HD; A, C cùng phía HD)', P => eq(ang(P, 'H', 'A', 'D'), ang(P, 'H', 'C', 'D'))],
  ['c4', '∠HMD = ∠HCD', P => eq(ang(P, 'H', 'M', 'D'), ang(P, 'H', 'C', 'D'))],
  ['c5a', '∠HMD = ∠HMF (F, M, D thẳng hàng, M KHÔNG nằm giữa D và F)', P => col(P, 'F', 'M', 'D') && !btw(P, 'D', 'M', 'F')],
  ['c5b', '∠HCD = ∠HCF ("do C, H, F thẳng hàng")', P => eq(ang(P, 'H', 'C', 'D'), ang(P, 'H', 'C', 'F'))],
  ['c5c', 'C, H, F thẳng hàng (H giữa C và F)', P => btw(P, 'C', 'H', 'F')],
  ['c6', 'H, M, C, F cùng thuộc một đường tròn ("tứ giác HMCF")', P => cyc(P, ['H', 'M', 'C', 'F'])],
  ['c7a', '∠BFC = 90° (F ∈ (O) đường kính BC)', P => eq(ang(P, 'B', 'F', 'C'), 90)],
  ['c7b', '∠HFC = 90°', P => eq(ang(P, 'H', 'F', 'C'), 90)],
  ['c8', '∠HMC = 90° (đường tròn ngoại tiếp HMCF có đường kính HC)', P => eq(ang(P, 'H', 'M', 'C'), 90)],
  ['c9a', '∠BKC = 90° (K ∈ (O))', P => eq(ang(P, 'B', 'K', 'C'), 90)],
  ['c9b', '∠MKC = 90° (B, M, K thẳng hàng)', P => eq(ang(P, 'M', 'K', 'C'), 90)],
  ['c10', 'M, K, H, C cùng thuộc đường tròn đường kính MC', P => onDiam(P, 'M', 'C', 'K') && onDiam(P, 'M', 'C', 'H')],
  ['c10b', 'M, K, H, C cùng thuộc một đường tròn (không nói đường kính)', P => cyc(P, ['M', 'K', 'H', 'C'])],
  ['c11', 'A, M, H, D, C cùng thuộc đường tròn đường kính HC', P => cyc(P, ['A', 'M', 'H', 'D', 'C'])],
  ['c12a', '∠HKM = ∠HCM (cùng chắn cung HM)', P => eq(ang(P, 'H', 'K', 'M'), ang(P, 'H', 'C', 'M'))],
  ['c12b', '∠HCM = ∠HAM (cùng chắn cung HM)', P => eq(ang(P, 'H', 'C', 'M'), ang(P, 'H', 'A', 'M'))],
  ['c13', '∠HAM = ∠ABC (so le trong, AM ∥ BC)', P => eq(ang(P, 'H', 'A', 'M'), ang(P, 'A', 'B', 'C'))],
  ['c14', '∠AHM = 180° − 2∠ABC và ∠BHM = 2∠ABC', P => eq(ang(P, 'A', 'H', 'M'), 180 - 2 * ang(P, 'A', 'B', 'C')) && eq(ang(P, 'B', 'H', 'M'), 2 * ang(P, 'A', 'B', 'C'))],
  ['c15', 'M nằm giữa B và K', P => btw(P, 'B', 'M', 'K')],
  ['c16a', 'B, H, K thẳng hàng (để ∠BHM là góc ngoài tại H của △KHM)', P => col(P, 'B', 'H', 'K')],
  ['c16b', '∠BHM = ∠HKM + ∠HMK', P => eq(ang(P, 'B', 'H', 'M'), ang(P, 'H', 'K', 'M') + ang(P, 'H', 'M', 'K'))],
  ['c17a', '∠HMK = ∠ABC', P => eq(ang(P, 'H', 'M', 'K'), ang(P, 'A', 'B', 'C'))],
  ['c17b', '∠HKM = ∠ABC', P => eq(ang(P, 'H', 'K', 'M'), ang(P, 'A', 'B', 'C'))],
  ['c17c', '∠HKM = ∠HMK (tam giác HKM cân tại H)', P => eq(ang(P, 'H', 'K', 'M'), ang(P, 'H', 'M', 'K'))],
  ['c17d', 'HK = HM', P => eq(D(P, 'H', 'K'), D(P, 'H', 'M'))],
];

if (require.main === module) {
  { const I = instances(300, 20251126); const ords = {}; const lines = [['E','A','C'],['E','H','N','D'],['C','H','F'],['D','M','F'],['B','M','K'],['A','N','M'],['B','D','C'],['A','H','B']];
    for (const { P } of I) for (const L of lines) { const k = L.join('') + ': ' + orderOn(P, L.slice().sort((x,y)=>0)); ords[k] = (ords[k] || 0) + 1; }
    // thứ tự trên đường thẳng: sắp theo tham số t dọc theo đường, lấy đầu mút = hai điểm xa nhất
    const pos = {}; for (const { P } of I) for (const L of lines) { let best = [0, 1, -1]; for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const d = D(P, L[i], L[j]); if (d > best[2]) best = [i, j, d]; }
      const a = P[L[best[0]]], b = P[L[best[1]]], dv = sub(b, a); const o = L.map(n => ({ n, t: dot(sub(P[n], a), dv) / dot(dv, dv) })).sort((x, y) => x.t - y.t).map(x => x.n); const key = (o[0] < o[o.length-1] ? o : o.slice().reverse()).join('-'); const kk = L.join('') + ' → ' + key; pos[kk] = (pos[kk] || 0) + 1; }
    console.log('THỨ TỰ THẬT (số cấu hình/300):'); for (const k in pos) console.log('  ', k, pos[k]); console.log(); }
  const inst = instances(300, 20251126);
  const rows = [];
  for (const [id, text, f] of CLAIMS) { let t = 0; for (const { P } of inst) { let v = false; try { v = !!f(P); } catch (e) { v = false; } if (v) t++; }
    rows.push({ id, verdict: t === inst.length ? 'ALWAYS' : (t === 0 ? 'NEVER' : 'SOMETIMES ' + t + '/' + inst.length), text }); }
  for (const r of rows) console.log(r.id.padEnd(5), r.verdict.padEnd(18), r.text);
}
module.exports.CLAIMS = CLAIMS;
function orderOn(P, names) { const a = P[names[0]], b = P[names[names.length - 1]], d = sub(b, a); return names.map(n => ({ n, t: dot(sub(P[n], a), d) / dot(d, d) })).sort((x, y) => x.t - y.t).map(x => x.n).join('-'); }
module.exports.orderOn = orderOn;
Object.assign(module.exports, { ang, col, btw, eq, D, cyc, onDiam, sameRay, oppRay, par, perp });
