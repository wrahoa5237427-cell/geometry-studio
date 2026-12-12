// problem.js — dựng hình của đề (tam giác ABC vuông tại A, AB<AC, đường tròn (O) đường kính BC, ...) bằng số.
// Tham số tự do: p=AB, q=AC (p<q), h=AH (0<h<p/2 để HB>HA). Mọi điểm khác đều dựng từ giả thiết.
const H = Math.hypot;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]], add = (a, b) => [a[0] + b[0], a[1] + b[1]], mul = (a, k) => [a[0] * k, a[1] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1], cr = (a, b) => a[0] * b[1] - a[1] * b[0];
const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
function foot(P, A, B) { const d = sub(B, A), t = dot(sub(P, A), d) / dot(d, d); return add(A, mul(d, t)); }
function lineInter(A, B, C, D) { const r = sub(B, A), s = sub(D, C), den = cr(r, s), t = cr(sub(C, A), s) / den; return add(A, mul(r, t)); }
function secondOnCircle(P, Q, O, R) { // đường thẳng PQ cắt (O,R); P thuộc đường tròn; trả giao điểm thứ hai
  const d = sub(Q, P), t = -2 * dot(d, sub(P, O)) / dot(d, d); return add(P, mul(d, t)); }

function build(p, q, h) {
  const A = [0, 0], B = [p, 0], C = [0, q], O = mid(B, C), R = H(...sub(B, O)), Hh = [h, 0];
  const D = foot(Hh, B, C);
  const E = lineInter(Hh, D, A, C);
  const F = secondOnCircle(C, Hh, O, R);
  // đường thẳng qua A vuông góc ED: hướng = pháp tuyến của ED
  const ed = sub(D, Hh), perpDir = [-ed[1], ed[0]], Aperp = add(A, perpDir);
  const M = lineInter(A, Aperp, D, F);
  const K = secondOnCircle(B, M, O, R);
  const N = lineInter(A, M, E, D);
  const I = mid(Hh, C);
  return { A, B, C, O, H: Hh, D, E, F, M, K, N, I };
}
function rnd(seed) { let a = seed >>> 0; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; }
function instances(n, seed) {
  const r = rnd(seed || 12345), out = [];
  while (out.length < n) {
    const p = 2 + 3 * r(), q = p * (1.15 + 1.6 * r()), h = p * (0.08 + 0.38 * r()); // AB<AC, AH<AB/2
    const P = build(p, q, h); if (Object.values(P).every(v => isFinite(v[0]) && isFinite(v[1]))) out.push({ p, q, h, P });
  }
  return out;
}
module.exports = { build, instances, sub, add, mul, dot, cr, mid, foot, lineInter, secondOnCircle };
