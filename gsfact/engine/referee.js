// referee.js — trọng tài độc lập cho GSBeauty (không dùng chung mã với engine)
//  1) bảo toàn tính chất: thứ tự/định hướng mọi bộ ba điểm, phía của điểm với đường tròn, loại đa giác (qua GSFacts),
//     quan hệ mất/sinh thêm (GSFacts.mine)
//  2) chất lượng: nhãn, giao cắt nhọn, trường hợp đặc biệt ngẫu nhiên, điểm sát nét
const Facts = require('./gs-facts-engine.js');
Facts.setTolerance({ exact: 1e-5, approx: 2e-3 }); // dung sai 'chính xác' khớp độ chính xác tọa độ của kho (5-6 chữ số thập phân)
const H = Math.hypot;
const cross = (u, v) => u[0] * v[1] - u[1] * v[0];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const dot = (u, v) => u[0] * v[0] + u[1] * v[1];

function scaleOf(ext) { return Math.max(ext.win.x1 - ext.win.x0, ext.win.y1 - ext.win.y0); }

// ---------- 1. chữ ký ca hình ----------
function orderSig(ext) { // chữ ký thô (giữ để tương thích): dấu + ghi chú thẳng hàng
  const names = Object.keys(ext.pts).sort(), sig = {};
  for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) for (let k = j + 1; k < names.length; k++) {
    const a = ext.pts[names[i]], b = ext.pts[names[j]], c = ext.pts[names[k]], u = sub(b, a), v = sub(c, a), Lm = Math.max(H(...u), H(...v), H(...sub(c, b)));
    const dev = Math.abs(cross(u, v)) / (Lm * Lm + 1e-300), cr = cross(u, v); let t;
    if (dev < 1e-7) { const d1 = dot(sub(b, a), sub(c, a)), d2 = dot(sub(a, b), sub(c, b)), d3 = dot(sub(a, c), sub(b, c)); t = 'L' + (d1 < 0 ? 'a' : (d2 < 0 ? 'b' : (d3 < 0 ? 'c' : 'x'))); }
    else t = (cr > 0 ? '+' : '-') + (dev < 6e-3 ? 'n' : '');   // 'n' = gần thẳng hàng về mặt thị giác (<0,6% cạnh dài nhất)
    sig[names[i] + '|' + names[j] + '|' + names[k]] = t; }
  return sig; }
// so sánh có phân loại: mất (thẳng hàng chính xác -> không còn), lật dấu (bộ ba không thẳng hàng đổi phía), hút (gần thẳng hàng -> thẳng hàng hẳn: ý đồ, chỉ báo)
function orderDiff(a, b) { let lost = 0, flip = 0, snapped = 0, shifted = 0; const bad = [];
  for (const k in a) { const x = a[k], y = b[k]; if (x === y) continue;
    if (x[0] === 'L') { lost++; if (bad.length < 4) bad.push('mất ' + k + ':' + x + '→' + y); }
    else if (y[0] === 'L') { if (x.endsWith('n')) snapped++; else { flip++; if (bad.length < 4) bad.push('thành thẳng hàng ' + k + ':' + x + '→' + y); } }
    else if (x[0] !== y[0]) { if (x.endsWith('n') && y.endsWith('n')) shifted++; else { flip++; if (bad.length < 4) bad.push('lật ' + k + ':' + x + '→' + y); } }
    else shifted++; /* chỉ đổi mức "gần thẳng hàng" */ }
  return { n: lost + flip, lost, flip, snapped, shifted, bad }; }
function circleSig(ext) {
  const sig = {};
  for (const c of ext.circles) for (const n in ext.pts) {
    const p = ext.pts[n], d = (H(p[0] - c.c[0], p[1] - c.c[1]) - c.r) / c.r;
    sig[c.id + '|' + n] = Math.abs(d) < 1e-7 ? 'on' : (d > 0 ? 'out' : 'in') + (Math.abs(d) < 6e-3 ? 'n' : ''); }
  return sig; }
function circleDiff(a, b) { let lost = 0, flip = 0, snapped = 0; const bad = [];
  for (const k in a) { const x = a[k], y = b[k]; if (x === y) continue;
    if (x === 'on') { lost++; if (bad.length < 4) bad.push('mất ' + k); }
    else if (y === 'on') { if (x.endsWith('n')) snapped++; else { flip++; if (bad.length < 4) bad.push(k + ':' + x + '→on'); } }
    else if (x.replace('n', '') !== y.replace('n', '')) { flip++; if (bad.length < 4) bad.push(k + ':' + x + '→' + y); } }
  return { n: lost + flip, lost, flip, snapped, bad }; }
function polySig(ext) { // cấu trúc từng đa giác: đơn/lồi/chiều và loại góc tại đỉnh (N nhọn <88,3°, T tù >91,7°, V ≈ vuông)
  const out = [];
  for (const pl of ext.polys) {
    try {
      const r = Facts.polygon(ext.pts, pl.names), n = pl.names.length, ang = [];
      for (let k = 0; k < n; k++) { const a = Facts.angle(ext.pts, pl.names[(k + n - 1) % n], pl.names[k], pl.names[(k + 1) % n]); ang.push(a > 91.7 ? 'T' : (a < 88.3 ? 'N' : 'V')); }
      out.push({ id: pl.names.join(''), simple: !!r.simple, convex: !!r.convex, orient: r.orientation, ang });
    } catch (e) { out.push({ id: 'ERR', ang: [] }); }
  }
  return out;
}
// vi phạm = đổi đơn/lồi/chiều hoặc một góc đổi NHỌN <-> TÙ (đi qua vuông thì không tính: là "hút" về vuông có chủ ý hoặc đổi nhẹ)
function polyDiff(a, b) { let n = 0; const bad = [];
  for (let i = 0; i < a.length; i++) { const x = a[i], y = b[i]; if (!y) continue; let v = x.simple !== y.simple || x.convex !== y.convex || x.orient !== y.orient;
    if (!v) for (let k = 0; k < x.ang.length; k++) if ((x.ang[k] === 'N' && y.ang[k] === 'T') || (x.ang[k] === 'T' && y.ang[k] === 'N')) v = true;
    if (v) { n++; if (bad.length < 3) bad.push(x.id + ':' + x.ang.join('') + '→' + y.ang.join('')); } }
  return { n, bad }; }
function diffSig(a, b) { let n = 0; const bad = []; for (const k in a) if (a[k] !== b[k]) { n++; if (bad.length < 4) bad.push(k + ':' + a[k] + '→' + b[k]); } return { n, bad }; }

// ---------- 2. quan hệ (GSFacts.mine) mất / sinh thêm ----------
function factKeys(ext, tol) {
  const m = Facts.mine(ext.pts, tol ? { tol } : {});
  const K = new Set();
  const seq = a => { const s = a.join(','), r = a.slice().reverse().join(','); return s < r ? s : r; };
  for (const g of m.collinear) K.add('col:' + seq(g.points));
  for (const g of m.cocircular) K.add('cyc:' + g.points.slice().sort().join(','));
  for (const g of m.parallel) K.add('par:' + g.lines.slice().sort().join('//'));
  for (const g of m.perpendicular) K.add('perp:' + g.lines.slice().sort().join('_|_'));
  for (const g of m.equalLen) K.add('eq:' + g.segments.slice().sort().join('='));
  for (const g of m.midpoint) K.add('mid:' + g.point + ':' + g.of.slice().sort().join(''));
  if (m.concurrent) for (const g of m.concurrent) K.add('conc:' + g.lines.slice().sort().join(','));
  if (m.tangent) for (const g of m.tangent) K.add('tan:' + g.key);
  return K;
}
function factsDiff(pre, post) { // so sánh sự thật NGUYÊN TỬ (GSFacts.diffFacts): mất = sự thật chính xác trước không còn chính xác sau; sinh thêm = sự thật mới mà trước đó không gần đúng
  const d = Facts.diffFacts(pre.pts, post.pts, { similarMax: 0 });
  return { before: d.before, after: d.after, lost: d.lost.map(f => f.k + ':' + JSON.stringify(f.a)), gained: d.gained.map(f => f.k + ':' + JSON.stringify(f.a)) };
}
// ---------- 3. chất lượng ----------
function segInBox(p, q, R) { // độ dài (đơn vị thế giới) của đoạn pq nằm trong hình chữ nhật R (Liang–Barsky)
  let t0 = 0, t1 = 1; const dx = q[0] - p[0], dy = q[1] - p[1];
  const P = [-dx, dx, -dy, dy], Q = [p[0] - R.x0, R.x1 - p[0], p[1] - R.y0, R.y1 - p[1]];
  for (let i = 0; i < 4; i++) { if (Math.abs(P[i]) < 1e-18) { if (Q[i] < 0) return 0; } else { const t = Q[i] / P[i]; if (P[i] < 0) { if (t > t1) return 0; if (t > t0) t0 = t; } else { if (t < t0) return 0; if (t < t1) t1 = t; } } }
  return Math.max(0, t1 - t0) * H(dx, dy);
}
function circInBox(c, R, nsamp) { // độ dài cung nằm trong hộp (lấy mẫu)
  nsamp = nsamp || 720; let inside = 0;
  for (let i = 0; i < nsamp; i++) { const th = (i + 0.5) * 2 * Math.PI / nsamp, x = c.c[0] + c.r * Math.cos(th), y = c.c[1] + c.r * Math.sin(th); if (x >= R.x0 && x <= R.x1 && y >= R.y0 && y <= R.y1) inside++; }
  return inside / nsamp * 2 * Math.PI * c.r;
}
function labelMetrics(ext, S, fpt) {
  fpt = fpt || 12; const em = fpt * 0.03514598, Wd = 0.78 * em + 0.06, Hd = 1.0 * em + 0.04;
  const win = ext.win, u = S / Math.max(win.x1 - win.x0, win.y1 - win.y0);
  const labs = Object.keys(ext.pts).filter(n => ext.lab[n]);
  const boxes = {}; let missing = 0;
  for (const n of labs) { const o = ext.offs[ext.id[n]]; if (!o) { missing++; continue; } const c = [ext.pts[n][0] + o[0], ext.pts[n][1] + o[1]]; boxes[n] = { x0: c[0] - Wd / 2 / u, x1: c[0] + Wd / 2 / u, y0: c[1] - Hd / 2 / u, y1: c[1] + Hd / 2 / u }; }
  const diagW = H(Wd, Hd) / u; let hits = 0, sev = 0, hitNames = [];
  for (const n of Object.keys(boxes)) {
    const R = boxes[n]; let s = 0;
    for (const sg of ext.segs) s += segInBox(sg.p, sg.q, R) / diagW;
    for (const c of ext.circles) s += circInBox(c, R) / diagW;
    const pad = 0.05 / u;
    for (const m in ext.pts) { if (m === n) continue; const q = ext.pts[m]; if (q[0] > R.x0 - pad && q[0] < R.x1 + pad && q[1] > R.y0 - pad && q[1] < R.y1 + pad) s += 1; }
    for (const m in boxes) { if (m <= n) continue; const B = boxes[m], pd = 0.03 / u; if (!(R.x1 + pd < B.x0 || B.x1 + pd < R.x0 || R.y1 + pd < B.y0 || B.y1 + pd < R.y0)) { s += 1; sev += 0; if (!hitNames.includes(m)) hitNames.push(m); } }
    sev += s; if (s > 0.15) { hits++; hitNames.push(n); }
  }
  return { hits, sev: +sev.toFixed(2), missing, n: labs.length };
}
function geomMetrics(ext, S) {
  const win = ext.win, u = S / Math.max(win.x1 - win.x0, win.y1 - win.y0), M = Math.max(win.x1 - win.x0, win.y1 - win.y0) / 1.12;
  const labs = Object.keys(ext.pts).filter(n => ext.lab[n]);
  let closeLab = 0, minLab = 1e9;
  for (let i = 0; i < labs.length; i++) for (let j = i + 1; j < labs.length; j++) { const d = H(...sub(ext.pts[labs[i]], ext.pts[labs[j]])) * u; minLab = Math.min(minLab, d); if (d < 0.62) closeLab++; }
  // điểm có nhãn sát nét không thuộc nó
  let nearCurve = 0;
  for (const n of labs) { const p = ext.pts[n]; let hit = false;
    for (const s of ext.segs) { const d = segDist(p, s.p, s.q) * u; if (d > 0.02 && d < 0.30) hit = true; }
    for (const c of ext.circles) { const d = Math.abs(H(p[0] - c.c[0], p[1] - c.c[1]) - c.r) * u; if (d > 0.02 && d < 0.30) hit = true; }
    if (hit) nearCurve++; }
  // giao cắt nhọn và quan hệ ngẫu nhiên giữa các nét (đủ dài)
  const S2 = ext.segs.filter(s => H(...sub(s.q, s.p)) * u >= 0.6);
  let acute = 0, accPar = 0, accPerp = 0, accEq = 0;
  for (let i = 0; i < S2.length; i++) for (let j = i + 1; j < S2.length; j++) {
    const A = S2[i], B = S2[j], a = sub(A.q, A.p), b = sub(B.q, B.p), la = H(a[0], a[1]), lb = H(b[0], b[1]);
    const sin = Math.abs(cross(a, b)) / (la * lb), cs = Math.abs(dot(a, b)) / (la * lb);
    const ang = Math.atan2(sin, cs) * 180 / Math.PI, an = Math.min(ang, 180 - ang);
    const den = cross(a, b); let crossing = false;
    const shares = (x, y) => H(x[0] - y[0], x[1] - y[1]) < 1e-9 * M;
    if (shares(A.p, B.p) || shares(A.p, B.q) || shares(A.q, B.p) || shares(A.q, B.q)) crossing = true;
    else if (Math.abs(den) > 1e-12) { const w = sub(B.p, A.p), t = cross(w, b) / den, s = cross(w, a) / den; crossing = t >= -0.01 && t <= 1.01 && s >= -0.01 && s <= 1.01; }
    if (crossing && an > 1e-4 && an < 20) acute++;
    if (sin > 1e-6 && sin < 0.05) accPar++;
    if (cs > 1e-6 && cs < 0.04 && crossing) accPerp++;
    const e = Math.abs(la - lb) / Math.max(la, lb); if (e > 1e-6 && e < 0.03 && Math.min(la, lb) > 0.18 * M) accEq++;
  }
  // thẳng hàng ngẫu nhiên giữa các điểm có nhãn
  let accCol = 0;
  for (let i = 0; i < labs.length; i++) for (let j = i + 1; j < labs.length; j++) { const a = ext.pts[labs[i]], b = ext.pts[labs[j]], L = H(...sub(b, a)); if (L * u < 1.0) continue;
    for (let k = 0; k < labs.length; k++) { if (k === i || k === j) continue; const c = ext.pts[labs[k]], d = Math.abs(cross(sub(b, a), sub(c, a))) / L / L; if (d > 1e-7 && d < 0.02) { const t = dot(sub(c, a), sub(b, a)) / (L * L); if (t > -0.3 && t < 1.3) accCol++; } } }
  return { minLab_cm: +minLab.toFixed(2), closeLab, nearCurve, acute, accPar, accPerp, accEq, accCol };
}
function segDist(p, a, b) { const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy; let t = L < 1e-18 ? 0 : ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L; t = Math.max(0, Math.min(1, t)); return H(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); }

// điểm tổng hợp (càng thấp càng tốt) — dùng chung công thức cho trước/sau và các phiên bản engine
function quality(lm, gm) { return +(6 * lm.hits + 2 * lm.sev + 4 * gm.closeLab + 3 * gm.nearCurve + 1.5 * gm.acute + 2 * gm.accPar + 3 * gm.accPerp + 2.5 * gm.accEq + 3 * gm.accCol).toFixed(1); }

module.exports = { orderSig, orderDiff, circleSig, circleDiff, polySig, polyDiff, diffSig, factsDiff, labelMetrics, geomMetrics, quality };
