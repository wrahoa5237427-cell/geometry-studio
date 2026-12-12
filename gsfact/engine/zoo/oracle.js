'use strict';
/* TRỌNG TÀI ĐỘC LẬP cho bộ test đột biến: tính chân lý của một khẳng định bằng công thức thô trên toạ độ,
 * KHÔNG dùng một dòng nào của engine. Trả true / false / null (null = suy biến, mơ hồ, hoặc ngoài phạm vi → bỏ qua).
 * Hai ngưỡng: sai lệch tương đối < T1 (1e-9) → "đúng"; > T2 (1e-5) → "sai"; ở giữa → null (không đủ cơ sở).        */
const T1 = 1e-9, T2 = 1e-5;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]], add = (a, b) => [a[0] + b[0], a[1] + b[1]], mul = (a, k) => [a[0] * k, a[1] * k];
const cr = (u, v) => u[0] * v[1] - u[1] * v[0], dt = (u, v) => u[0] * v[0] + u[1] * v[1], nrm = u => Math.hypot(u[0], u[1]);
const NM = /[A-Z][0-9']*/g;
const tern = (dev, hi = T2, lo = T1) => dev < lo ? true : (dev > hi ? false : null);   // sai lệch → true/false/null
function parseClaim(c) {
  const m = String(c).trim().match(/^(\S+)\s*(.*)$/); if (!m) return null;
  const kw = m[1].toLowerCase(), clauses = m[2].split(/[:|~]/).map(x => x.match(NM) || []);
  return { kw, cl: clauses, rest: m[2] };
}

// ---- biểu thức (eq / angx / ang … = …): chuyển thành mã JS rồi để chính JS tính — hoàn toàn độc lập với bộ đọc biểu thức của engine
function oracleExpr(pts, text, S) {
  let s = String(text).trim().replace(/^(eq|angx)\s+/i, '');
  if (/[^\x00-\x7F∠°²³√π·×÷−–—]/.test(s)) return null;
  s = s.replace(/[·×]/g, '*').replace(/÷/g, '/').replace(/[−–—]/g, '-').replace(/²/g, '**2').replace(/³/g, '**3').replace(/°/g, '').replace(/π/g, 'PI').replace(/√/g, 'fn_sqrt').replace(/\^/g, '**').replace(/\s+/g, '');
  const parts = s.split(/(<=|>=|!=|<|>|=)/), pieces = [], ops = []; parts.forEach((p, i) => (i % 2 ? ops.push(p) : pieces.push(p)));
  if (pieces.length < 2 || pieces.some(p => !p)) return null;
  const P = n => pts[n]; for (const n of (s.match(/[A-Z]/g) || [])) if (!pts[n]) return null;
  const L = (a, b) => nrm(sub(P(a), P(b)));
  const AR = names => { const n = names.split(''); let a = 0; for (let i = 0; i < n.length; i++) { const p = P(n[i]), q = P(n[(i + 1) % n.length]); a += p[0] * q[1] - q[0] * p[1]; } return Math.abs(a) / 2; };
  const ANG = (a, v, c) => { const u = sub(P(a), P(v)), w = sub(P(c), P(v)); if (nrm(u) < 1e-9 * S || nrm(w) < 1e-9 * S) throw new Error('deg'); if (Math.abs(cr(u, w)) / (nrm(u) * nrm(w)) < 1e-5 && dt(u, w) > 0) throw new Error('góc 0° (suy biến)'); return Math.abs(Math.atan2(cr(u, w), dt(u, w))) * 180 / Math.PI; };
  const DL = (p, a, b) => { if (b === undefined) return L(p, a); const u = sub(P(b), P(a)); if (nrm(u) < 1e-9 * S) throw new Error('deg'); return Math.abs(cr(u, sub(P(p), P(a)))) / nrm(u); };
  const D2R = Math.PI / 180, F = { fn_sin: x => Math.sin(x * D2R), fn_cos: x => Math.cos(x * D2R), fn_tan: x => Math.tan(x * D2R), fn_cot: x => 1 / Math.tan(x * D2R), fn_sqrt: Math.sqrt, fn_abs: Math.abs, fn_asin: x => Math.asin(x) / D2R, fn_acos: x => Math.acos(x) / D2R, fn_atan: x => Math.atan(x) / D2R };
  const conv = e => e.replace(/∠([A-Z])([A-Z])([A-Z])/g, 'ANG("$1","$2","$3")').replace(/(?:S\(|\[)([A-Z]{3,})(?:\)|\])/g, 'AR("$1")').replace(/\bd\(([A-Z]),([A-Z])([A-Z])\)/g, 'DL("$1","$2","$3")').replace(/\bd\(([A-Z]),([A-Z])\)/g, 'DL("$1","$2")')
    .replace(/\b(sin|cos|tan|cot|sqrt|abs|asin|acos|atan)\(/g, 'fn_$1(').replace(/(?<![A-Za-z_"])([A-Z])([A-Z])(?![A-Za-z"(])/g, 'L("$1","$2")');
  const vals = [];
  for (const p of pieces) {
    const e = conv(p); if (/[A-Z]/.test(e.replace(/ANG|AR|DL|PI|L\(|"[A-Z]+"/g, ''))) return null;      // còn chữ hoa lạ → không hiểu
    try { const v = new Function('L', 'AR', 'ANG', 'DL', 'PI', 'fn_sin', 'fn_cos', 'fn_tan', 'fn_cot', 'fn_sqrt', 'fn_abs', 'fn_asin', 'fn_acos', 'fn_atan', '"use strict";return (' + e + ')')(L, AR, ANG, DL, Math.PI, F.fn_sin, F.fn_cos, F.fn_tan, F.fn_cot, F.fn_sqrt, F.fn_abs, F.fn_asin, F.fn_acos, F.fn_atan); if (!Number.isFinite(v)) return null; vals.push(v); } catch (e2) { return null; }
  }
  let res = true;
  for (let i = 0; i < ops.length; i++) {
    const x = vals[i], y = vals[i + 1], m = (Math.abs(x) + Math.abs(y)) / 2, d = Math.abs(x - y); if (Math.abs(x) < 1e-9 && Math.abs(y) < 1e-9) return null;   // cả hai vế ~0: phụ thuộc nhiễu làm tròn
    const rel = m > 0 ? d / m : 0; let t;
    switch (ops[i]) { case '=': t = tern(rel); break; case '!=': t = tern(rel); t = t === null ? null : !t; break;
      case '<': case '>': case '<=': case '>=': { if (rel < 2.5e-3) return null;    // gần bằng nhau (trong dải "xấp xỉ" 2e-3 của engine) → không đủ cơ sở khẳng định bất đẳng thức chặt
         t = (ops[i][0] === '<') === (x < y); break; } }
    if (t === null) return null; if (!t) res = false;
  }
  return res;
}

function oracle(pts, claim) {
  const q = parseClaim(claim); if (!q) return null;
  const { kw, cl } = q, P = n => pts[n];
  let S = 0; for (const k in pts) for (const j in pts) S = Math.max(S, nrm(sub(pts[k], pts[j]))); if (!(S > 0)) return null;
  const all = [].concat(...cl); for (const n of all) if (!pts[n]) return null;
  if (!['eq', 'angx', 'ang', 'len', 'dang'].includes(kw)) for (const c of cl) if (new Set(c).size !== c.length) return null;   // tên lặp trong một vế → bỏ qua (trừ biểu thức)
  const L = (a, b) => nrm(sub(P(a), P(b)));
  const dist2line = (X, A, B) => Math.abs(cr(sub(P(B), P(A)), sub(P(X), P(A)))) / nrm(sub(P(B), P(A)));
  const small = d => d < 1e-6 * S;
  const orient = (a, b, c) => cr(sub(P(b), P(a)), sub(P(c), P(a))) / (S * S);
  const sgn = (x) => Math.abs(x) < 1e-6 ? 0 : (x > 0 ? 1 : -1);
  const circ = (names) => { // đường tròn qua bộ ba có diện tích lớn nhất; trả null nếu mọi bộ ba thẳng hàng
    let best = null, ba = 0;
    for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) for (let k = j + 1; k < names.length; k++) { const a = Math.abs(orient(names[i], names[j], names[k])); if (a > ba) { ba = a; best = [names[i], names[j], names[k]]; } }
    if (!best || ba < 1e-6) return null;
    const A = P(best[0]), B = P(best[1]), C = P(best[2]), b = sub(B, A), c = sub(C, A), d = 2 * cr(b, c);
    const ux = (c[1] * dt(b, b) - b[1] * dt(c, c)) / d, uy = (b[0] * dt(c, c) - c[0] * dt(b, b)) / d;
    return { c: add(A, [ux, uy]), r: Math.hypot(ux, uy) };
  };
  const concyclic = names => { const C = circ(names); if (!C) return null; let w = 0; for (const n of names) w = Math.max(w, Math.abs(nrm(sub(P(n), C.c)) - C.r) / C.r); return tern(w); };
  const segCross = (a, b, c, d) => { const o = [orient(a, b, c), orient(a, b, d), orient(c, d, a), orient(c, d, b)]; if (o.some(x => Math.abs(x) < 1e-6)) return null; return o[0] * o[1] < 0 && o[2] * o[3] < 0; };
  switch (kw) {
    case 'col': { const n = cl[0]; if (n.length < 3) return null; let bp = null, bd = 0; for (let i = 0; i < n.length; i++) for (let j = i + 1; j < n.length; j++) { const d = L(n[i], n[j]); if (d > bd) { bd = d; bp = [n[i], n[j]]; } } if (small(bd)) return null;
      let w = 0; for (const x of n) w = Math.max(w, dist2line(x, bp[0], bp[1]) / S); return tern(w); }
    case 'online': { const [X, A, B] = cl[0]; if (small(L(A, B))) return null; return tern(dist2line(X, A, B) / S); }
    case 'par': case 'perp': { const [a, b] = [cl[0], cl[1]]; if (a.length !== 2 || b.length !== 2) return null; const u = sub(P(a[1]), P(a[0])), v = sub(P(b[1]), P(b[0])); if (small(nrm(u)) || small(nrm(v))) return null;
      if (kw === 'par') { if (dist2line(b[0], a[0], a[1]) / S < T2 && dist2line(b[1], a[0], a[1]) / S < T2) return null; return tern(Math.abs(cr(u, v)) / (nrm(u) * nrm(v))); }
      return tern(Math.abs(dt(u, v)) / (nrm(u) * nrm(v))); }
    case 'mid': { const [M, A, B] = cl[0]; if (small(L(A, B))) return null; return tern(nrm(sub(P(M), mul(add(P(A), P(B)), 0.5))) / S); }
    case 'cyc': { if (cl[0].length < 4) return null; return concyclic(cl[0]); }
    case 'right': { const [X, V, Y] = cl[0]; const u = sub(P(X), P(V)), v = sub(P(Y), P(V)); if (small(nrm(u)) || small(nrm(v))) return null; return tern(Math.abs(dt(u, v)) / (nrm(u) * nrm(v))); }
    case 'tri': { const [A, B, C] = cl[0]; const l = Math.max(L(A, B), L(B, C), L(C, A)); if (small(l)) return null; const d = Math.abs(orient(A, B, C)) * S * S / (l * l); const t = d < T1 ? false : (d > 1e-3 ? true : null); return t; }
    case 'iso': { if (cl.length !== 2 || cl[0].length !== 1 || cl[1].length !== 2) return null; const [A] = cl[0], [B, C] = cl[1]; const l = Math.max(L(A, B), L(A, C), L(B, C)); if (small(l) || Math.abs(orient(A, B, C)) * S * S / (l * l) < 1e-3) return null; return tern(Math.abs(L(A, B) - L(A, C)) / l); }
    case 'equi': { const [A, B, C] = cl[0]; const l = Math.max(L(A, B), L(B, C), L(C, A)); if (small(l) || Math.abs(orient(A, B, C)) * S * S / (l * l) < 1e-3) return null; return tern(Math.max(Math.abs(L(A, B) - L(B, C)), Math.abs(L(B, C) - L(C, A))) / l); }
    case 'eq': case 'angx': return oracleExpr(pts, claim, S);
    case 'ang': { const t = String(claim).trim().replace(/^ang\s+/i, '').replace(/°/g, ''); const m1 = t.match(/^([A-Z])\s*([A-Z])\s*([A-Z])\s*=\s*(\d+(?:\.\d+)?)$/); if (m1) return oracleExpr(pts, 'eq ∠' + m1[1] + m1[2] + m1[3] + ' = ' + m1[4], S);
      const m2 = t.match(/^([A-Z])\s*([A-Z])\s*([A-Z])\s*=\s*ang\s+([A-Z])\s*([A-Z])\s*([A-Z])$/i); if (m2) return oracleExpr(pts, 'eq ∠' + m2[1] + m2[2] + m2[3] + ' = ∠' + m2[4] + m2[5] + m2[6], S); return null; }
    case 'len': { const m = String(claim).trim().match(/^len\s+([A-Z])([A-Z])\s*(<|>|=)\s*([A-Z])([A-Z])\s*$/); if (!m) return null; return oracleExpr(pts, 'eq ' + m[1] + m[2] + ' ' + m[3] + ' ' + m[4] + m[5], S); }
    case 'harm': { const n = cl[0]; if (n.length !== 4) return null; const [A, B, C, D] = n; if (small(L(A, B))) return null; let w = 0; for (const x of n) w = Math.max(w, dist2line(x, A, B) / S); if (tern(w) !== true) return tern(w) === false ? false : null;
      const u = sub(P(B), P(A)), t = x => dt(sub(P(x), P(A)), u) / nrm(u), a = t(A), b = t(B), c = t(C), d = t(D); const den = (b - c) * (a - d); if (Math.abs(den) < 1e-9 * S * S) return null; return tern(Math.abs(((c - a) * (d - b)) / den + 1) / 2); }
    case 'dang': { const sides = String(claim).trim().replace(/^dang\s+/i, '').split('='); if (sides.length < 2) return null; const vals = [];
      for (const sd of sides) { const x = sd.trim(); if (/^-?\d+(\.\d+)?$/.test(x)) { vals.push(((parseFloat(x) % 180) + 180) % 180); continue; } const ps = x.split('|'); if (ps.length !== 2) return null; const a = ps[0].match(NM) || [], b = ps[1].match(NM) || []; if (a.length !== 2 || b.length !== 2) return null;
        if (a.concat(b).some(n => !pts[n])) return null; const u = sub(P(a[1]), P(a[0])), v = sub(P(b[1]), P(b[0])); if (small(nrm(u)) || small(nrm(v))) return null; vals.push((((Math.atan2(cr(u, v), dt(u, v)) * 180 / Math.PI) % 180) + 180) % 180); }
      let ok = true; for (let i = 1; i < vals.length; i++) { let d = Math.abs(vals[i] - vals[i - 1]); d = Math.min(d, 180 - d); const t = tern(d / 180); if (t === null) return null; if (!t) ok = false; } return ok; }
    case 'between': case 'onseg': { const [A, H, B] = kw === 'between' ? cl[0] : [cl[0][1], cl[0][0], cl[0][2]]; if (small(L(A, B)) || small(L(H, A)) || small(L(H, B))) return null; const d = dist2line(H, A, B) / S; const col = tern(d); if (col === null) return null; if (!col) return false; const t = dt(sub(P(H), P(A)), sub(P(B), P(A))) / dt(sub(P(B), P(A)), sub(P(B), P(A))); return t > 1e-6 && t < 1 - 1e-6 ? true : (t < -1e-6 || t > 1 + 1e-6 ? false : null); }
    case 'sim': case 'cong': { if (cl.length !== 2 || cl[0].length !== 3 || cl[1].length !== 3) return null; const [A, B, C] = cl[0], [D, E, F] = cl[1];
      const l1 = Math.max(L(A, B), L(B, C), L(C, A)), l2 = Math.max(L(D, E), L(E, F), L(F, D)); if (small(l1) || small(l2) || Math.abs(orient(A, B, C)) * S * S / (l1 * l1) < 1e-3 || Math.abs(orient(D, E, F)) * S * S / (l2 * l2) < 1e-3) return null;
      const r = [L(D, E) / L(A, B), L(E, F) / L(B, C), L(F, D) / L(C, A)], mx = Math.max(...r), mn = Math.min(...r);
      if (kw === 'sim') return tern((mx - mn) / mx); return tern(Math.max(Math.abs(r[0] - 1), Math.abs(r[1] - 1), Math.abs(r[2] - 1))); }
    case 'cquad': case 'cycquad': case 'quad': case 'hbh': case 'thoi': case 'hcn': case 'vuong': {
      if (cl.length !== 1 || cl[0].length !== 4) return null; const [A, B, C, D] = cl[0];
      const o = [orient(A, B, C), orient(B, C, D), orient(C, D, A), orient(D, A, B)]; if (o.some(x => Math.abs(x) < 1e-4)) return null;   // gần suy biến → bỏ qua
      const convex = o.every(x => x > 0) || o.every(x => x < 0);
      if (kw === 'cquad') return convex;
      if (kw === 'quad') { const a = segCross(A, B, C, D), b = segCross(B, C, D, A); if (a === null || b === null) return null; return !a && !b; }
      if (kw === 'cycquad') { const c = concyclic([A, B, C, D]); if (c === null) return null; return c && convex; }
      const hb = nrm(sub(add(P(A), P(C)), add(P(B), P(D)))) / S, hbT = tern(hb); if (hbT === null) return null; if (!hbT) return false;
      const ab = L(A, B), bc = L(B, C), side = tern(Math.abs(ab - bc) / Math.max(ab, bc)), rt = tern(Math.abs(dt(sub(P(A), P(B)), sub(P(C), P(B)))) / (ab * bc));
      if (kw === 'hbh') return true; if (kw === 'thoi') return side; if (kw === 'hcn') return rt; if (side === null || rt === null) return null; return side && rt; }
    case 'foot': { if (cl.length !== 2 || cl[0].length !== 2 || cl[1].length !== 2) return null; const [H, A] = cl[0], [B, C] = cl[1]; if (small(L(B, C)) || dist2line(A, B, C) / S < T2) return null;
      const d1 = dist2line(H, B, C) / S, d2 = Math.abs(dt(sub(P(H), P(A)), sub(P(C), P(B)))) / (nrm(sub(P(H), P(A))) * L(B, C) + 1e-300); if (small(L(H, A))) return false; const a = tern(d1), b = tern(d2); if (a === false || b === false) return false; if (a === null || b === null) return null; return true; }
    case 'inter': { if (cl.length !== 3 || cl[0].length !== 1 || cl[1].length !== 2 || cl[2].length !== 2) return null; const [K] = cl[0], [A, B] = cl[1], [C, D] = cl[2]; const u = sub(P(B), P(A)), v = sub(P(D), P(C)); if (small(nrm(u)) || small(nrm(v)) || Math.abs(cr(u, v)) / (nrm(u) * nrm(v)) < 1e-4) return null;
      const a = tern(dist2line(K, A, B) / S), b = tern(dist2line(K, C, D) / S); if (a === false || b === false) return false; if (a === null || b === null) return null; return true; }
    case 'symm': { if (cl.length === 2 && cl[0].length === 2 && cl[1].length === 1) { const [A, D] = cl[0], [O] = cl[1]; return tern(nrm(sub(P(O), mul(add(P(A), P(D)), 0.5))) / S); }
      if (cl.length === 2 && cl[0].length === 2 && cl[1].length === 2) { const [A, D] = cl[0], [B, C] = cl[1]; if (small(L(B, C))) return null; const u = sub(P(C), P(B)), w = sub(P(A), P(B)), t = dt(w, u) / dt(u, u), F = add(P(B), mul(u, t)), R = sub(mul(F, 2), P(A)); return tern(nrm(sub(R, P(D))) / S); } return null; }
    case 'inside': { if (cl.length !== 2 || cl[0].length !== 1 || cl[1].length !== 3) return null; const [X] = cl[0], [A, B, C] = cl[1]; const T = orient(A, B, C); if (Math.abs(T) < 1e-4) return null;
      const a = orient(X, B, C) / T, b = orient(A, X, C) / T, c = orient(A, B, X) / T; const mn = Math.min(a, b, c); return mn > 1e-6 ? true : (mn < -1e-6 ? false : null); }
    case 'segcross': { if (cl.length !== 2 || cl[0].length !== 2 || cl[1].length !== 2) return null; return segCross(cl[0][0], cl[0][1], cl[1][0], cl[1][1]); }
    case 'conc': { if (cl.length < 3 || cl.some(c => c.length !== 2)) return null; const ls = cl.map(([a, b]) => ({ A: P(a), u: sub(P(b), P(a)) })); if (ls.some(l => small(nrm(l.u)))) return null; const a = ls[0], b = ls[1], den = cr(a.u, b.u); if (Math.abs(den) / (nrm(a.u) * nrm(b.u)) < 1e-4) return null;
      const t = cr(sub(b.A, a.A), b.u) / den, X = add(a.A, mul(a.u, t)); let w = 0; for (let i = 2; i < ls.length; i++) w = Math.max(w, Math.abs(cr(ls[i].u, sub(X, ls[i].A))) / nrm(ls[i].u) / S); return tern(w); }
    case 'bis': { if (cl.length !== 2 || cl[0].length !== 2 || cl[1].length !== 3) return null; const [A, D] = cl[0], [B, A2, C] = cl[1]; if (A !== A2) return null; const u1 = sub(P(B), P(A)), u2 = sub(P(C), P(A)); if (small(nrm(u1)) || small(nrm(u2)) || small(L(A, D))) return null;
      const e1 = mul(u1, 1 / nrm(u1)), e2 = mul(u2, 1 / nrm(u2)); if (Math.abs(cr(e1, e2)) < 1e-3) return null; const dir = add(e1, e2), v = sub(P(D), P(A)); const s = Math.abs(cr(dir, v)) / (nrm(dir) * nrm(v)), a = tern(s); if (a === false) return false; if (a === null) return null; return dt(dir, v) > 0 ? true : null; }
    case 'perpbis': { if (cl.length !== 2 || cl[0].length !== 2 || cl[1].length !== 2) return null; const [E, D] = cl[0], [A, M] = cl[1]; if (small(L(A, M)) || small(L(E, D))) return null;
      const w = Math.max(Math.abs(L(E, A) - L(E, M)), Math.abs(L(D, A) - L(D, M))) / S; return tern(w); }
    case 'diam': { if (cl.length !== 2 || cl[0].length !== 2) return null; const [B, C] = cl[0]; if (small(L(B, C))) return null; const M = mul(add(P(B), P(C)), 0.5); let w = 0; for (const X of cl[1]) w = Math.max(w, Math.abs(nrm(sub(P(X), M)) - L(B, C) / 2) / L(B, C)); return tern(w); }
    default: return null;
  }
}
module.exports = { oracle, KINDS: ['col', 'online', 'par', 'perp', 'mid', 'cyc', 'right', 'tri', 'iso', 'equi', 'eq', 'angx', 'ang', 'len', 'harm', 'dang', 'between', 'onseg', 'sim', 'cong', 'cquad', 'cycquad', 'quad', 'hbh', 'thoi', 'hcn', 'vuong', 'foot', 'inter', 'symm', 'inside', 'segcross', 'conc', 'bis', 'perpbis', 'diam'] };
