'use strict';
// Bộ dựng hình mini cho bộ test quy mô lớn (KHÔNG thuộc engine): dựng hình từ vài điểm tự do bằng các phép dựng chuẩn.
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]], add = (a, b) => [a[0] + b[0], a[1] + b[1]], mul = (a, k) => [a[0] * k, a[1] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1], cross = (a, b) => a[0] * b[1] - a[1] * b[0], len = a => Math.hypot(a[0], a[1]);
const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const dist = (a, b) => len(sub(a, b));
function inter(A, B, C, D) { const r = sub(B, A), s = sub(D, C), den = cross(r, s); if (Math.abs(den) < 1e-12 * len(r) * len(s)) throw new Error('song song'); const t = cross(sub(C, A), s) / den; return add(A, mul(r, t)); }
function foot(P, A, B) { const d = sub(B, A), t = dot(sub(P, A), d) / dot(d, d); return add(A, mul(d, t)); }
const refl = (P, A, B) => sub(mul(foot(P, A, B), 2), P), reflPt = (P, O) => sub(mul(O, 2), P);
function circ3(A, B, C) {
  const d = 2 * (A[0] * (B[1] - C[1]) + B[0] * (C[1] - A[1]) + C[0] * (A[1] - B[1])); if (Math.abs(d) < 1e-12) throw new Error('thẳng hàng');
  const a2 = A[0] ** 2 + A[1] ** 2, b2 = B[0] ** 2 + B[1] ** 2, c2 = C[0] ** 2 + C[1] ** 2;
  const c = [(a2 * (B[1] - C[1]) + b2 * (C[1] - A[1]) + c2 * (A[1] - B[1])) / d, (a2 * (C[0] - B[0]) + b2 * (A[0] - C[0]) + c2 * (B[0] - A[0])) / d]; return { c, r: dist(A, c) };
}
function lineCirc(A, B, c, r) { const d = sub(B, A), f = sub(A, c), a = dot(d, d), b = 2 * dot(f, d), k = dot(f, f) - r * r, disc = b * b - 4 * a * k; if (disc < 0) throw new Error('không cắt'); const s = Math.sqrt(disc); return [(-b - s) / (2 * a), (-b + s) / (2 * a)].map(t => add(A, mul(d, t))); }
function second(A, B, c, r) { const p = lineCirc(A, B, c, r); return dist(p[0], A) > dist(p[1], A) ? p[0] : p[1]; }          // giao điểm thứ hai của đường AB với đường tròn, A nằm trên đường tròn
function circCirc(c1, r1, c2, r2) { const d = dist(c1, c2), a = (r1 * r1 - r2 * r2 + d * d) / (2 * d), h2 = r1 * r1 - a * a; if (h2 < 0) throw new Error('không cắt'); const h = Math.sqrt(h2), u = mul(sub(c2, c1), 1 / d), p = add(c1, mul(u, a)), n = [-u[1], u[0]]; return [add(p, mul(n, h)), sub(p, mul(n, h))]; }
const rot = (P, O, ang) => { const v = sub(P, O), c = Math.cos(ang), s = Math.sin(ang); return [O[0] + v[0] * c - v[1] * s, O[1] + v[0] * s + v[1] * c]; };
function incenter(A, B, C) { const a = dist(B, C), b = dist(C, A), c = dist(A, B), s = a + b + c; return [(a * A[0] + b * B[0] + c * C[0]) / s, (a * A[1] + b * B[1] + c * C[1]) / s]; }
function excenter(A, B, C, w) { const a = dist(B, C), b = dist(C, A), c = dist(A, B), W = w === 'A' ? [-a, b, c] : w === 'B' ? [a, -b, c] : [a, b, -c], s = W[0] + W[1] + W[2]; return [(W[0] * A[0] + W[1] * B[0] + W[2] * C[0]) / s, (W[0] * A[1] + W[1] * B[1] + W[2] * C[1]) / s]; }
const centroid = (A, B, C) => [(A[0] + B[0] + C[0]) / 3, (A[1] + B[1] + C[1]) / 3];
function ortho(A, B, C) { const O = circ3(A, B, C).c; return [A[0] + B[0] + C[0] - 2 * O[0], A[1] + B[1] + C[1] - 2 * O[1]]; }
function bisFoot(A, B, C) { const b = dist(A, C), c = dist(A, B); return lerp(B, C, c / (b + c)); }                                   // D trên BC, AD là phân giác trong
function tangPts(P, c, r) { const d = dist(P, c), a = r * r / d, h = Math.sqrt(Math.max(0, r * r - a * a)), u = mul(sub(P, c), 1 / d), n = [-u[1], u[0]], m = add(c, mul(u, a)); return [add(m, mul(n, h)), sub(m, mul(n, h))]; }
const onCirc = (c, r, Q) => { const v = sub(Q, c), l = len(v); return add(c, mul(v, r / l)); };                              // điểm trên đường tròn theo hướng của điểm tự do Q
const angleAt = (A, V, C) => Math.acos(Math.max(-1, Math.min(1, dot(sub(A, V), sub(C, V)) / (dist(A, V) * dist(C, V)))));
// ---- ngẫu nhiên
function rng(seed) { let a = (seed >>> 0) || 1; const r = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; r.range = (x, y) => x + (y - x) * r(); r.int = (x, y) => Math.floor(r.range(x, y + 1)); r.pick = a => a[Math.floor(r() * a.length)]; r.gauss = () => { let s = 0; for (let i = 0; i < 6; i++) s += r(); return Math.max(-2.5, Math.min(2.5, (s - 3) * 1.4142)); }; return r; }
// tam giác ngẫu nhiên: mọi góc trong [lo,hi] độ (mặc định nhọn, không quá lệch) → hình luôn "khỏe" (không suy biến, không gần đều/cân)
function randTri(r, lo = 42, hi = 78, obtuse = false) {
  for (let k = 0; k < 400; k++) {
    const A = [r.range(-6, 6), r.range(-6, 6)], B = add(A, [r.range(3, 9) * (r() < .5 ? 1 : -1), r.range(-3, 3)]), C = [r.range(-6, 6), r.range(-6, 6)];
    if (Math.abs(cross(sub(B, A), sub(C, A))) < 4) continue;
    const g = [angleAt(B, A, C), angleAt(A, B, C), angleAt(A, C, B)].map(x => x * 180 / Math.PI).sort((x, y) => x - y);
    if (obtuse ? (g[2] >= 100 && g[2] <= 130 && g[0] >= 15) : (g[0] >= lo && g[2] <= hi)) {
      // tránh tam giác gần cân / gần vuông: các góc cách nhau ≥ 7°
      if (g[1] - g[0] < 7 || g[2] - g[1] < 7) continue; return [A, B, C];
    }
  }
  throw new Error('không dựng được tam giác ngẫu nhiên');
}
// biến đổi đồng dạng (quay, đối xứng, phóng to, tịnh tiến)
function xf(pts, t) { const o = {}, c = Math.cos(t.rot || 0), s = Math.sin(t.rot || 0), k = t.scale || 1; for (const n in pts) { let [x, y] = pts[n]; if (t.flip) x = -x; x *= k; y *= k; o[n] = [x * c - y * s + (t.tx || 0), x * s + y * c + (t.ty || 0)]; } return o; }
module.exports = { sub, add, mul, dot, cross, len, mid, lerp, dist, inter, foot, refl, reflPt, circ3, lineCirc, second, circCirc, rot, incenter, excenter, centroid, ortho, bisFoot, tangPts, onCirc, angleAt, rng, randTri, xf };
