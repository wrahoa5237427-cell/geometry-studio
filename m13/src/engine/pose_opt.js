/* pose_opt.js — chọn "thế hình đẹp" mà GIỮ NGUYÊN tính chất hình (bản 2, thay cho pose_search.py).
 *
 * Chạy được trong trình duyệt (window.PoseOpt) lẫn Node (module.exports). Chỉ cần MỘT hàm của engine:
 *     api.eval(x) -> Promise<mã TikZ do getTikz trả về cho thế x>   (null nếu engine từ chối thế đó)
 * trong đó x là vector các THAM SỐ TỰ DO của bài (toạ độ điểm tự do, góc quay, tỉ số...). Mọi thứ còn lại
 * (điểm, nét, đường tròn, nhãn) đọc ra từ chính mã TikZ, nên chạy được với MỌI hình dựng bằng Geometry Studio.
 *
 * Ba lớp bảo đảm "không đổi bản chất bài" (xem the_hinh_dep.md):
 *   L0  chỉ động vào tham số tự do  -> mọi quan hệ do phép dựng quyết định (vuông góc, trung điểm, tiếp xúc...) vẫn đúng nguyên;
 *   L1  CHỮ KÝ CẤU TRÚC của hình phải trùng thế gốc: mỗi điểm nằm phía nào của từng nét, nét nào cắt nét nào, điểm trong/ngoài
 *       đường tròn, đường thẳng cắt/tiếp xúc/không cắt đường tròn, loại góc (nhọn/vuông/tù), thứ tự điểm trên đường tròn;
 *   L2  "dò cấu trúc": rung ngẫu nhiên các tham số tự do để biết quan hệ nào là CẤU TRÚC (luôn đúng) và quan hệ nào chỉ là
 *       TRÙNG HỢP của thế vẽ (vd M nằm đúng trên trung tuyến). Trùng hợp bị phạt; cấu trúc được giữ và được kiểm lại ở thế mới.
 * Và một bộ chấm "độ thoáng + độ điển hình" đo bằng cm trên giấy (khoảng cách chấm–chấm, chấm–nét, góc giữa các nét,
 * góc đa giác không gần vuông/gần bẹt, cạnh không gần bằng nhau, nhãn dễ đặt...).
 */
(function (root) {
  'use strict';
  const RAD = Math.PI / 180, DEG = 180 / Math.PI;
  const TOL = 3e-4;            // cm: dưới mức này coi là "trùng" (TikZ làm tròn tới 1e-6 đơn vị toán khi prec=6)
  const TOL_ANG = 0.08;        // độ

  /* ---------------------------------------------------------------- tiện ích */
  function rng32(seed) {       // mulberry32
    let a = seed | 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  function segDist(px, py, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy;
    const t = L2 > 0 ? clamp(((px - ax) * dx + (py - ay) * dy) / L2, 0, 1) : 0;
    return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
  }
  function lineDist(px, py, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy);
    return L > 0 ? Math.abs((px - ax) * dy - (py - ay) * dx) / L : Math.hypot(px - ax, py - ay);
  }
  const orient = (ax, ay, bx, by, cx, cy) => (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
  function segCross(a, b, c, d) {   // cắt thật sự: mỗi đoạn có hai đầu mút nằm HẲN hai phía (cách > TOL) đường thẳng chứa đoạn kia
    // (không dung sai thì chữ T / chạm đầu mút — rất hay gặp: điểm đầu mút nằm ĐÚNG trên nét kia — bị nhiễu làm tròn tung đồng xu "cắt hay chạm" tuỳ cỡ hình)
    const la = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, lc = Math.hypot(d[0] - c[0], d[1] - c[1]) || 1;
    const o1 = orient(a[0], a[1], b[0], b[1], c[0], c[1]) / la, o2 = orient(a[0], a[1], b[0], b[1], d[0], d[1]) / la;
    const o3 = orient(c[0], c[1], d[0], d[1], a[0], a[1]) / lc, o4 = orient(c[0], c[1], d[0], d[1], b[0], b[1]) / lc;
    return ((o1 > TOL && o2 < -TOL) || (o1 < -TOL && o2 > TOL)) && ((o3 > TOL && o4 < -TOL) || (o3 < -TOL && o4 > TOL));
  }
  function segSegDist(a, b, c, d) {
    if (segCross(a, b, c, d)) return 0;
    return Math.min(segDist(a[0], a[1], c[0], c[1], d[0], d[1]), segDist(b[0], b[1], c[0], c[1], d[0], d[1]),
                    segDist(c[0], c[1], a[0], a[1], b[0], b[1]), segDist(d[0], d[1], a[0], a[1], b[0], b[1]));
  }
  const sgn = (v, tol) => (v > tol ? 1 : v < -tol ? -1 : 0);

  /* ------------------------------------------------- đọc cảnh từ mã TikZ của Geometry Studio */
  const ROLE = { 'gs-de': 'de', 'gs-them': 'them', 'gs-kq': 'kq', 'gs-nhan': 'nhan' };

  function parseScene(tikz) {
    const mu = /x=([\d.]+)cm,\s*y=([\d.]+)cm/.exec(tikz);
    if (!mu) throw new Error('không thấy x=..cm trong TikZ');
    const ux = +mu[1];
    const C = new Map();
    let m; const reC = /\\coordinate \(([^(),\s]+)\) at \((-?[\d.]+),(-?[\d.]+)\);/g;
    while ((m = reC.exec(tikz))) C.set(m[1], [+m[2], +m[3]]);
    const mc = /\\clip \((-?[\d.]+),(-?[\d.]+)\) rectangle \((-?[\d.]+),(-?[\d.]+)\);/.exec(tikz);
    const win = mc ? [+mc[1], +mc[2], +mc[3], +mc[4]] : null;
    const onWin = (x, y) => win && (Math.abs(x - win[0]) < 2e-3 || Math.abs(x - win[2]) < 2e-3 || Math.abs(y - win[1]) < 2e-3 || Math.abs(y - win[3]) < 2e-3);
    const pts = [], pieces = [], circles = [], marks = [], polys = [], unsupported = [];
    const tokRe = /\((?:-?[\d.]+,-?[\d.]+|[^(),\s]+)\)/g;
    const xy = tok => {
      const a = /^\((-?[\d.]+),(-?[\d.]+)\)$/.exec(tok);
      if (a) return { p: [+a[1], +a[2]], lit: true };
      const nm = tok.slice(1, -1); if (!C.has(nm)) throw new Error('toạ độ lạ ' + nm);
      return { p: C.get(nm), lit: false };
    };
    for (const ln of tikz.split('\n')) {
      const s = ln.trim();
      if (!s || s[0] === '%') continue;
      const mp = /^\\(?:filldraw|draw)\[color=(\w+), fill=(\w+)\] \(([^(),\s]+)\) circle \(([\d.]+)pt\)(?: node\[([a-z ]+), font=[^,]*, inner sep=[\d.]+pt, text=\w+\] \{(.*)\})?;$/.exec(s);
      if (mp && s.indexOf('--') < 0) {
        const c = C.get(mp[3]); if (!c) continue;
        pts.push({ n: mp[3], x: c[0], y: c[1], lab: mp[6] || null, hollow: mp[2] === 'white', col: mp[1] });
        continue;
      }
      const md = /^\\draw\[([^\]]*)\](.*);$/.exec(s);
      if (!md) continue;
      const toks = md[1].split(',').map(t => t.trim());
      const role = (toks.find(t => ROLE[t]) && ROLE[toks.find(t => ROLE[t])]) || null;
      const isMark = toks.some(t => /^line width=0\.[34]pt$/.test(t));
      const arrow = toks.some(t => t.indexOf('->') >= 0);
      const rest = md[2];
      const mcirc = /^\s*(\([^)]*\))\s*circle\s*\(([\d.]+)\)\s*$/.exec(rest);
      if (mcirc) { const c = xy(mcirc[1]).p; circles.push({ x: c[0], y: c[1], r: +mcirc[2], role: role || 'de' }); continue; }
      if (/\barc\b|ellipse|parabola|plot|\bto\b/.test(rest)) { unsupported.push(s.slice(0, 80)); continue; }
      const tk = rest.match(tokRe); if (!tk || tk.length < 2) continue;
      const cyc = /--\s*cycle/.test(rest);
      const P = tk.map(xy);
      if (toks.indexOf('gs-poly') >= 0) { if (cyc) polys.push({ id: polys.length, v: P.map(q => q.p) }); continue; }   // v3.1: khai báo đa giác (đa giác chính để định hướng), KHÔNG phải nét vẽ
      const ends = [];
      for (let i = 0; i + 1 < P.length; i++) ends.push([P[i], P[i + 1]]);
      if (cyc && P.length > 2) ends.push([P[P.length - 1], P[0]]);
      if (isMark) { for (const [a, b] of ends) marks.push({ ax: a.p[0], ay: a.p[1], bx: b.p[0], by: b.p[1] }); continue; }
      const pid = cyc ? polys.length : -1;
      if (cyc) polys.push({ id: pid, v: P.map(q => q.p) });
      ends.forEach(([a, b], k) => {
        const ea = a.lit && onWin(a.p[0], a.p[1]) ? 1 : 0, eb = b.lit && onWin(b.p[0], b.p[1]) ? 1 : 0;
        pieces.push({ ax: a.p[0], ay: a.p[1], bx: b.p[0], by: b.p[1], role: role || 'de', arrow, poly: pid, k, ext: ea + eb });
      });
    }
    return { ux, win, pts, pieces, circles, marks, polys, unsupported };
  }

  function toCm(scn) {
    const u = scn.ux;
    return {
      u, unsupported: scn.unsupported,
      P: scn.pts.map(p => ({ n: p.n, x: p.x * u, y: p.y * u, lab: p.lab, hollow: p.hollow })),
      S: scn.pieces.map(s => ({ ax: s.ax * u, ay: s.ay * u, bx: s.bx * u, by: s.by * u, role: s.role, arrow: s.arrow, poly: s.poly, k: s.k, ext: s.ext })),
      Cc: scn.circles.map(c => ({ x: c.x * u, y: c.y * u, r: c.r * u, role: c.role })),
      M: scn.marks.map(s => ({ ax: s.ax * u, ay: s.ay * u, bx: s.bx * u, by: s.by * u })),
      polys: scn.polys.map(p => ({ id: p.id, v: p.v.map(q => [q[0] * u, q[1] * u]) })),
      W: scn.win ? [(scn.win[2] - scn.win[0]) * u, (scn.win[3] - scn.win[1]) * u] : null,
    };
  }
  // hai chấm trùng nhau ở thế mới mà ở thế gốc không trùng = "nhánh" của một giao điểm đã đổi (vd Inter(...,k) chọn nhầm nghiệm) => thế suy biến
  function newCoincidence(a, b) {
    for (let i = 0; i < a.P.length; i++) for (let j = i + 1; j < a.P.length; j++)
      if (Math.hypot(a.P[i].x - a.P[j].x, a.P[i].y - a.P[j].y) < 0.02 && Math.hypot(b.P[i].x - b.P[j].x, b.P[i].y - b.P[j].y) >= 0.02) return true;
    return false;
  }
  const sameShape = (a, b) => a.P.length === b.P.length && a.S.length === b.S.length && a.Cc.length === b.Cc.length &&
    a.polys.length === b.polys.length && a.P.every((p, i) => p.n === b.P[i].n);

  /* ------------------------------------------------------------ đặc trưng đo được (mọi số đo bằng cm / độ) */
  // Thứ tự đặc trưng cố định theo (điểm, nét, đường tròn) của thế gốc => so được giữa các thế.
  function featuresOf(sc, wantMeta) {
    const { P, S, Cc, polys } = sc, n = P.length;
    const vals = [], aux = [], meta = wantMeta ? [] : null;
    const push = (v, a, mt) => { vals.push(v); aux.push(a); if (meta) meta.push(mt); };
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) push(Math.hypot(P[i].x - P[j].x, P[i].y - P[j].y), 0, { t: 'pp', i, j });
    for (let i = 0; i < n; i++) for (let s = 0; s < S.length; s++) { const q = S[s]; push(segDist(P[i].x, P[i].y, q.ax, q.ay, q.bx, q.by), 0, { t: 'ps', i, s }); }
    for (let i = 0; i < n; i++) for (let c = 0; c < Cc.length; c++) push(Math.abs(Math.hypot(P[i].x - Cc[c].x, P[i].y - Cc[c].y) - Cc[c].r), 0, { t: 'pc', i, c });
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) for (let k = j + 1; k < n; k++) {   // ba điểm gần thẳng hàng
      const dij = Math.hypot(P[i].x - P[j].x, P[i].y - P[j].y), dik = Math.hypot(P[i].x - P[k].x, P[i].y - P[k].y), djk = Math.hypot(P[j].x - P[k].x, P[j].y - P[k].y);
      let a, b, m, span;
      if (dij >= dik && dij >= djk) { a = i; b = j; m = k; span = dij; } else if (dik >= djk) { a = i; b = k; m = j; span = dik; } else { a = j; b = k; m = i; span = djk; }
      const gap = Math.max(Math.hypot(P[a].x - P[m].x, P[a].y - P[m].y), Math.hypot(P[b].x - P[m].x, P[b].y - P[m].y));
      push(lineDist(P[m].x, P[m].y, P[a].x, P[a].y, P[b].x, P[b].y), gap, { t: 'col', i, j, k, mid: m });
    }
    for (let s = 0; s < S.length; s++) for (let t = s + 1; t < S.length; t++) {                      // góc giữa hai nét
      const p = S[s], q = S[t];
      const u1 = [p.bx - p.ax, p.by - p.ay], u2 = [q.bx - q.ax, q.by - q.ay];
      const l1 = Math.hypot(u1[0], u1[1]), l2 = Math.hypot(u2[0], u2[1]);
      const cs = l1 > 0 && l2 > 0 ? Math.abs(u1[0] * u2[0] + u1[1] * u2[1]) / (l1 * l2) : 1;
      push(Math.acos(clamp(cs, 0, 1)) * DEG, segSegDist([p.ax, p.ay], [p.bx, p.by], [q.ax, q.ay], [q.bx, q.by]), { t: 'sa', s, u: t });
    }
    for (let s = 0; s < S.length; s++) if (S[s].ext === 0) push(Math.hypot(S[s].bx - S[s].ax, S[s].by - S[s].ay), 0, { t: 'len', s });
    for (let s = 0; s < S.length; s++) for (let t = s + 1; t < S.length; t++) if (S[s].ext === 0 && S[t].ext === 0) {
      const l1 = Math.hypot(S[s].bx - S[s].ax, S[s].by - S[s].ay), l2 = Math.hypot(S[t].bx - S[t].ax, S[t].by - S[t].ay);
      push(Math.abs(l1 - l2) / Math.max(l1, l2, 1e-9), 0, { t: 'eq', s, u: t });
    }
    for (let c = 0; c < Cc.length; c++) for (let s = 0; s < S.length; s++) push(Math.abs(lineDist(Cc[c].x, Cc[c].y, S[s].ax, S[s].ay, S[s].bx, S[s].by) - Cc[c].r), 0, { t: 'cs', c, s });
    for (let c = 0; c < Cc.length; c++) for (let d = c + 1; d < Cc.length; d++) {
      const dd = Math.hypot(Cc[c].x - Cc[d].x, Cc[c].y - Cc[d].y);
      push(Math.abs(dd - (Cc[c].r + Cc[d].r)), 0, { t: 'cc', c, d, k: 0 });
      push(Math.abs(dd - Math.abs(Cc[c].r - Cc[d].r)), 0, { t: 'cc', c, d, k: 1 });
    }
    // góc cắt giữa đường tròn và nét / giữa hai đường tròn (độ; 90 = không cắt; 0 = tiếp xúc). Nhỏ = "lưỡi liềm" mỏng, xấu.
    for (let c = 0; c < Cc.length; c++) for (let s = 0; s < S.length; s++) {
      const q = S[s], r = Cc[c].r, d = lineDist(Cc[c].x, Cc[c].y, q.ax, q.ay, q.bx, q.by);
      let th = 90;
      // TIẾP XÚC xét theo KHOẢNG CÁCH (|d−r| < TOL), không theo góc: acos(d/r) khuếch đại nhiễu làm tròn theo căn bậc hai (d/r = 1−ε ⇒ góc ≈ √(2ε))
      // nên tiếp xúc đúng có thể bị đo thành 0,05°…1° hoặc "không chạm" (90°) tuỳ cỡ hình => điểm phạt nhảy 0/22/45 khi đổi cỡ
      if (d <= r + TOL) {
        const dx = q.bx - q.ax, dy = q.by - q.ay, L2 = dx * dx + dy * dy || 1, h = Math.sqrt(Math.max(0, r * r - d * d));
        const t0 = ((Cc[c].x - q.ax) * dx + (Cc[c].y - q.ay) * dy) / L2, dt = h / Math.sqrt(L2), et = TOL / Math.sqrt(L2);
        const hit = q.ext > 0 || (t0 - dt >= -et && t0 - dt <= 1 + et) || (t0 + dt >= -et && t0 + dt <= 1 + et);
        if (hit) th = Math.abs(d - r) < TOL ? 0 : Math.acos(clamp(d / r, 0, 1)) * DEG;
      }
      push(th, 0, { t: 'ca', c, s });
    }
    // "ĐƯỜNG KÍNH GIẢ": nét (dây) đi sát tâm đường tròn mà không đi qua tâm theo dựng => người đọc tưởng là đường kính (đề không nói vậy), vd BC "gần như" đường kính khi D, E tuỳ ý trên đường tròn.
    // giá trị = khoảng cách tâm–nét (cm), aux = bán kính; phạt theo tỉ số khoảng cách / bán kính nhỏ (chỉ khi không phải tính chất của dựng: zero/konst)
    for (let c = 0; c < Cc.length; c++) for (let s = 0; s < S.length; s++) {
      const q = S[s];
      push(q.ext > 0 ? lineDist(Cc[c].x, Cc[c].y, q.ax, q.ay, q.bx, q.by) : segDist(Cc[c].x, Cc[c].y, q.ax, q.ay, q.bx, q.by), Cc[c].r, { t: 'cd', c, s });
    }
    // "HÌNH BỊ KÉO GIÃN": các điểm phụ (giao điểm ở xa, điểm đối xứng văng ra ngoài...) kéo khung hình to gấp nhiều lần vật chính (đường tròn, đa giác chính của đề)
    //   => vật chính bị nhỏ lại, hình thưa. Giá trị = max(rộng_toàn_hình / rộng_vật_chính, cao_toàn_hình / cao_vật_chính); phạt khi vượt T.ext.r0
    if (sc.mainNames && sc.mainNames.length >= 2 || Cc.length) {
      let m0 = [Infinity, Infinity], m1 = [-Infinity, -Infinity], a0 = [Infinity, Infinity], a1 = [-Infinity, -Infinity];
      const grow = (lo, hi, x, y) => { if (x < lo[0]) lo[0] = x; if (x > hi[0]) hi[0] = x; if (y < lo[1]) lo[1] = y; if (y > hi[1]) hi[1] = y; };
      (sc.mainNames || []).forEach(n => { const p = P.find(q => q.n === n); if (p) { grow(m0, m1, p.x, p.y); grow(a0, a1, p.x, p.y); } });
      Cc.forEach(c => { if (c.hidden) return; for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { grow(m0, m1, c.x + dx * c.r, c.y + dy * c.r); grow(a0, a1, c.x + dx * c.r, c.y + dy * c.r); } });
      P.forEach(p => grow(a0, a1, p.x, p.y));
      S.forEach(q => { if (q.ext === 0) { grow(a0, a1, q.ax, q.ay); grow(a0, a1, q.bx, q.by); } });
      const Wm = m1[0] - m0[0], Hm = m1[1] - m0[1];
      if (Wm > 0.3 && Hm > 0.3) push(Math.max((a1[0] - a0[0]) / Wm, (a1[1] - a0[1]) / Hm), 0, { t: 'ext' });
    }
    // DẤU GÓC (khai báo qua cfg.marks = [{v,a,b,r}] — tên chấm; r = bán kính cung ngoài cùng, cm): cung phải nằm gọn trong hai cạnh góc và không bị ép quá nhỏ
    //   'mk'  = min(|Va|,|Vb|) (cm), aux = r: cạnh ngắn hơn ~1.7·r thì cung tràn ra ngoài cạnh / dính chấm
    //   'mka' = số đo góc (độ): góc quá nhọn thì hai cung đôi chồng lên nhau, khó đọc
    (sc.mk || []).forEach((m, j) => {
      const iv = P.findIndex(p => p.n === m.v), ia = P.findIndex(p => p.n === m.a), ib = P.findIndex(p => p.n === m.b);
      if (iv < 0 || ia < 0 || ib < 0) return;
      const u = [P[ia].x - P[iv].x, P[ia].y - P[iv].y], w = [P[ib].x - P[iv].x, P[ib].y - P[iv].y], l1 = Math.hypot(u[0], u[1]), l2 = Math.hypot(w[0], w[1]);
      push(Math.min(l1, l2), m.r, { t: 'mk', j });
      push(Math.acos(clamp((u[0] * w[0] + u[1] * w[1]) / ((l1 * l2) || 1), -1, 1)) * DEG, 0, { t: 'mka', j });
    });
    for (let c = 0; c < Cc.length; c++) for (let d = c + 1; d < Cc.length; d++) {
      const dd = Math.hypot(Cc[c].x - Cc[d].x, Cc[c].y - Cc[d].y), r1 = Cc[c].r, r2 = Cc[d].r;
      let th = 90;
      if (dd <= r1 + r2 + TOL && dd >= Math.abs(r1 - r2) - TOL) {
        if (Math.abs(dd - (r1 + r2)) < TOL || Math.abs(dd - Math.abs(r1 - r2)) < TOL) th = 0;       // tiếp xúc (khoảng cách), xem ghi chú ở 'ca'
        else {
          const phi = Math.acos(clamp((r1 * r1 + r2 * r2 - dd * dd) / (2 * r1 * r2), -1, 1)) * DEG;
          th = Math.min(phi, 180 - phi);
        }
      }
      push(th, 0, { t: 'cca', c, d });
    }
    polys.forEach((pl, pi) => {
      const V = pl.v, k = V.length; let mn = 1e18, mx = 0;
      for (let i = 0; i < k; i++) {
        const a = V[(i + k - 1) % k], b = V[i], c = V[(i + 1) % k];
        const u = [a[0] - b[0], a[1] - b[1]], w = [c[0] - b[0], c[1] - b[1]];
        const l1 = Math.hypot(u[0], u[1]), l2 = Math.hypot(w[0], w[1]);
        push(Math.acos(clamp((u[0] * w[0] + u[1] * w[1]) / (l1 * l2 || 1), -1, 1)) * DEG, 0, { t: 'ang', pi, vi: i });
        mn = Math.min(mn, l1); mx = Math.max(mx, l1);
      }
      push(mx / Math.max(mn, 1e-9), 0, { t: 'ratio', pi });
    });
    return { vals, aux, meta };
  }

  /* ------------------------------------------------ CHỮ KÝ CẤU TRÚC (L1): hình "trông giống hệt về mặt tổ hợp"
   * CỨNG (tính chất của bài — đổi là bị loại):
   *   H1 chấm nằm trong/trên/ngoài từng đa giác        H2 thứ tự các chấm dọc từng nét (D nằm giữa B và C...)
   *   H3 loại góc (nhọn/vuông/tù) tại đỉnh đa giác      H4 chiều rẽ tại đỉnh đa giác (lồi/lõm)
   *   H5 đường tròn: chấm trong/trên/ngoài, đường thẳng cắt/tiếp xúc/không cắt, hai đường tròn, thứ tự các chấm trên đường tròn
   * MỀM (dáng bức tranh — đổi thì bị phạt, và được liệt kê trong báo cáo):
   *   S1 hai nét có cắt nhau không   S2 chấm nằm phía nào của từng nét   S3 loại góc ở các chỗ nét gặp nhau còn lại  */
  function pointInPoly(x, y, V) {
    let inside = false;
    for (let i = 0, j = V.length - 1; i < V.length; j = i++) {
      if (segDist(x, y, V[j][0], V[j][1], V[i][0], V[i][1]) < TOL) return 0;
      if ((V[i][1] > y) !== (V[j][1] > y) && x < ((V[j][0] - V[i][0]) * (y - V[i][1])) / (V[j][1] - V[i][1]) + V[i][0]) inside = !inside;
    }
    return inside ? 1 : -1;
  }
  // trọng số phạt khi MỀM đổi so với thế gốc (nhỏ so với điểm đẹp/xấu: chỉ để thế mới không trôi quá xa thế gốc khi không cần)
  const TLEN_TIE = 0.04;      // hai cạnh coi là bằng nhau nếu chênh < 4%
  const WS = { side: 0.3, cross: 2.5, angclass: 0.3, circ: 0.3, ord: 12, tlen: 4 };
  /* Chữ ký = bảng {khoá -> mã}. Ba loại mục:
   *   'H'  CỨNG luôn (chấm trong/ngoài đa giác, loại góc nhọn/tù, chiều rẽ): lấy theo thế gốc;
   *   'R'  QUAN HỆ TRÙNG (chấm thuộc đường tròn, tiếp xúc, thẳng hàng theo thứ tự, góc vuông...): CỨNG chỉ khi là CẤU TRÚC, tức là
   *        còn đúng ở mọi thế rung (L2). Nếu chỉ đúng ở đúng thế gốc => "trùng hợp ngẫu nhiên của thế gốc": KHÔNG giữ (và bị phạt như trùng hợp);
   *   'S'  MỀM (có trọng số): phía của chấm so với nét, nét cắt nét, loại góc ở chỗ nét gặp nhau, chấm trong/ngoài đường tròn... */
  // tam giác "đề cho": ba chấm LITERAL (do người vẽ đặt tay) nối với nhau bằng ba nét đoạn => đối xử như đa giác của đề (loại góc CỨNG)
  function litTriangles(sc, names) {
    if (!names || names.length < 3) return [];
    const idx = names.map(n => sc.P.findIndex(p => p.n === n)).filter(i => i >= 0), out = [];
    const near = (x, y, p) => Math.hypot(x - sc.P[p].x, y - sc.P[p].y) < 2e-3;
    const has = (a, b) => sc.S.some(q => q.ext === 0 && ((near(q.ax, q.ay, a) && near(q.bx, q.by, b)) || (near(q.ax, q.ay, b) && near(q.bx, q.by, a))));
    for (let i = 0; i < idx.length; i++) for (let j = i + 1; j < idx.length; j++) for (let k = j + 1; k < idx.length; k++)
      if (has(idx[i], idx[j]) && has(idx[j], idx[k]) && has(idx[k], idx[i])) out.push({ ids: [idx[i], idx[j], idx[k]], v: [idx[i], idx[j], idx[k]].map(q => [sc.P[q].x, sc.P[q].y]) });
    return out;
  }
  function signature(sc, opt) {
    const { P, S, Cc, polys } = sc, strict = opt && opt.sig === 'strict';
    const E = new Map();
    const add = (key, c, k, d, w, set) => E.set(key, { c, k: strict && k === 'S' ? 'H' : k, w: w || 0, d, set });
    // đa giác "đề cho" = mọi đỉnh là chấm literal (nếu không có danh sách literal thì coi mọi đa giác là của đề). Loại góc/chiều rẽ của đa giác đề cho là CỨNG;
    // đa giác phụ (vd tam giác chân đường cao vẽ thêm) chỉ MỀM: đổi loại góc là đổi dáng chứ không đổi bản chất bài.
    const litSet = opt && opt.literal ? new Set(opt.literal) : null;
    const given = V => !litSet || V.every(v => P.some(p => litSet.has(p.n) && Math.hypot(p.x - v[0], p.y - v[1]) < 2e-3));
    polys.forEach((pl, pi) => {
      const g = given(pl.v);
      P.forEach((p, i) => { const c = pointInPoly(p.x, p.y, pl.v); add('inpoly:' + pi + ':' + i, c, c === 0 ? 'R' : 'S', ['inpoly', pi, i], WS.side); });
      const V = pl.v, k = V.length;
      for (let i = 0; i < k; i++) {
        const a = V[(i + k - 1) % k], b = V[i], c = V[(i + 1) % k];
        const u = [a[0] - b[0], a[1] - b[1]], w = [c[0] - b[0], c[1] - b[1]], l1 = Math.hypot(u[0], u[1]), l2 = Math.hypot(w[0], w[1]) || 1;
        const ca = sgn((u[0] * w[0] + u[1] * w[1]) / (l1 * l2 || 1), 1e-3);
        add('polyang:' + pi + ':' + i, ca, ca === 0 ? 'R' : (g ? 'H' : 'S'), ['polyang', pi, i], WS.angclass);
        if (g) add('polyturn:' + pi + ':' + i, sgn((u[0] * w[1] - u[1] * w[0]) / (l1 * l2 || 1), 1e-6), 'H', ['polyturn', pi, i]);
      }
    });
    litTriangles(sc, opt && opt.literal).forEach((tr, ti) => {
      const V = tr.v;
      P.forEach((p, i) => { const c = pointInPoly(p.x, p.y, V); add('tinpoly:' + ti + ':' + i, c, 'S', ['tinpoly', ti, i], WS.side); });
      for (let i = 0; i < 3; i++) {
        const a = V[(i + 2) % 3], b = V[i], c = V[(i + 1) % 3];
        const u = [a[0] - b[0], a[1] - b[1]], w = [c[0] - b[0], c[1] - b[1]], l1 = Math.hypot(u[0], u[1]), l2 = Math.hypot(w[0], w[1]) || 1;
        const ca = sgn((u[0] * w[0] + u[1] * w[1]) / (l1 * l2 || 1), 1e-3);
        add('tang:' + ti + ':' + i, ca, ca === 0 ? 'R' : 'H', ['tang', ti, i]);
        add('tturn:' + ti + ':' + i, sgn((u[0] * w[1] - u[1] * w[0]) / (l1 * l2 || 1), 1e-6), 'H', ['tturn', ti, i]);
      }
    });
    // thứ tự độ dài ba cạnh của tam giác "đề cho": CỨNG nếu thế gốc phân biệt rõ (chênh >4%: vd AB<AC<BC là giả thiết), MỀM nếu gần bằng nhau
    litTriangles(sc, opt && opt.literal).forEach((tr, ti) => {
      const V = tr.v, L = [0, 1, 2].map(i => Math.hypot(V[(i + 1) % 3][0] - V[i][0], V[(i + 1) % 3][1] - V[i][1]));
      for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) {
        const c = sgn((L[i] - L[j]) / (Math.max(L[i], L[j]) || 1), TLEN_TIE);
        add('tlen:' + ti + ':' + i + ':' + j, c, c === 0 || (opt && opt.loose && opt.loose.indexOf('tlen') >= 0) ? 'S' : 'H', ['tlen', ti, i, j], WS.tlen);
      }
    });
    // giả thiết khai báo (!cond): so sánh độ dài hai đoạn, luôn CỨNG. op '<': a < b (cách biệt >4%), '!=': a khác b (>4%)
    if (opt && opt.conds) opt.conds.forEach((cd, i) => {
      const pt = n => P.find(p => p.n === n), len = ab => { const u = pt(ab[0]), v = pt(ab[1]); return u && v ? Math.hypot(u.x - v.x, u.y - v.y) : NaN; };
      const x = len(cd.a), y = len(cd.b), m = Math.max(x, y) || 1;
      add('cond:' + i, cd.op === '<' ? ((y - x) / m > TLEN_TIE ? 1 : 0) : (Math.abs(x - y) / m > TLEN_TIE ? 1 : 0), 'H', ['cond', cd.txt || String(i)]);
    });
    // thứ tự các chấm dọc từng nét (chỉ khi ≥3 chấm thẳng hàng trên nét)
    S.forEach((q, s) => {
      const L = Math.hypot(q.bx - q.ax, q.by - q.ay) || 1, on = [];
      P.forEach((p) => {
        const d = q.ext ? lineDist(p.x, p.y, q.ax, q.ay, q.bx, q.by) : segDist(p.x, p.y, q.ax, q.ay, q.bx, q.by);
        if (d < TOL) on.push([((p.x - q.ax) * (q.bx - q.ax) + (p.y - q.ay) * (q.by - q.ay)) / L, p.n]);
      });
      if (on.length >= 3) {
        const seq = on.sort((u, v) => u[0] - v[0]).map(u => u[1]), rev = seq.slice().reverse();
        add('ord:seg' + s, (seq.join(',') < rev.join(',') ? seq : rev).join(','), 'R', ['order', 'nét ' + pieceName(sc, s)], WS.ord, seq.slice().sort().join(','));
      }
    });
    Cc.forEach((C, c) => {
      P.forEach((p, i) => { const v = sgn(Math.hypot(p.x - C.x, p.y - C.y) - C.r, TOL); add('circpt:' + c + ':' + i, v, v === 0 ? 'R' : 'S', ['circpt', c, i], WS.circ); });
      S.forEach((q, s) => {
        const d = lineDist(C.x, C.y, q.ax, q.ay, q.bx, q.by);
        let cnt;
        if (Math.abs(d - C.r) < TOL) cnt = 'T'; else if (d > C.r) cnt = 0; else {
          const dx = q.bx - q.ax, dy = q.by - q.ay, L2 = dx * dx + dy * dy, h = Math.sqrt(Math.max(0, C.r * C.r - d * d));
          const t0 = ((C.x - q.ax) * dx + (C.y - q.ay) * dy) / L2, dt = h / Math.sqrt(L2);
          cnt = (t0 - dt >= 0 && t0 - dt <= 1 ? 1 : 0) + (t0 + dt >= 0 && t0 + dt <= 1 ? 1 : 0);
        }
        add('circseg:' + c + ':' + s, cnt, cnt === 'T' ? 'R' : 'S', ['circseg', c, s], WS.circ);
      });
      for (let d2 = c + 1; d2 < Cc.length; d2++) {
        const dd = Math.hypot(C.x - Cc[d2].x, C.y - Cc[d2].y), rs = C.r + Cc[d2].r, rd = Math.abs(C.r - Cc[d2].r);
        const tang = Math.abs(dd - rs) < TOL || Math.abs(dd - rd) < TOL;
        add('circcirc:' + c + ':' + d2, tang ? 'T' : dd < rs && dd > rd ? 2 : 0, tang ? 'R' : 'S', ['circcirc', c, d2], WS.circ);
      }
      const on = P.filter(p => Math.abs(Math.hypot(p.x - C.x, p.y - C.y) - C.r) < TOL)
        .map(p => ({ n: p.n, a: Math.atan2(p.y - C.y, p.x - C.x) })).sort((u, v) => u.a - v.a).map(u => u.n);
      if (on.length >= 3) {
        let mi = 0; on.forEach((nm, i) => { if (nm < on[mi]) mi = i; });
        add('ord:circ' + c, on.slice(mi).concat(on.slice(0, mi)).join(','), 'R', ['order', 'đường tròn #' + (c + 1)], WS.ord, on.slice().sort().join(','));
      }
    });
    // MỀM
    for (let s = 0; s < S.length; s++) {
      const q = S[s], L = Math.hypot(q.bx - q.ax, q.by - q.ay) || 1;
      for (let i = 0; i < P.length; i++) add('side:' + s + ':' + i, sgn(orient(q.ax, q.ay, q.bx, q.by, P[i].x, P[i].y) / L, TOL), 'S', ['side', s, i], WS.side);
    }
    const share = (p, q) => {
      for (const [e1x, e1y, o1x, o1y] of [[p.ax, p.ay, p.bx, p.by], [p.bx, p.by, p.ax, p.ay]])
        for (const [e2x, e2y, o2x, o2y] of [[q.ax, q.ay, q.bx, q.by], [q.bx, q.by, q.ax, q.ay]])
          if (Math.hypot(e1x - e2x, e1y - e2y) < 1e-3) return [[o1x - e1x, o1y - e1y], [o2x - e2x, o2y - e2y]];
      return null;
    };
    for (let s = 0; s < S.length; s++) for (let t = s + 1; t < S.length; t++) {
      const p = S[s], q = S[t], sh = share(p, q);
      if (sh) {
        const l1 = Math.hypot(sh[0][0], sh[0][1]), l2 = Math.hypot(sh[1][0], sh[1][1]);
        add('angclass:' + s + ':' + t, l1 > 0 && l2 > 0 ? sgn((sh[0][0] * sh[1][0] + sh[0][1] * sh[1][1]) / (l1 * l2), 1e-3) : 0, 'S', ['angclass', s, t], WS.angclass);
      } else {
        let c = segCross([p.ax, p.ay], [p.bx, p.by], [q.ax, q.ay], [q.bx, q.by]) ? 1 : 0;
        if (!c && p.ext === 0 && q.ext === 0 && segSegDist([p.ax, p.ay], [p.bx, p.by], [q.ax, q.ay], [q.bx, q.by]) < TOL) c = 2;      // chạm (chữ T)
        add('cross:' + s + ':' + t, c, 'S', ['cross', s, t], WS.cross);
      }
    }
    return { E };
  }
  // đánh dấu mục 'R' của thế gốc là TRÙNG NGẪU NHIÊN (acc) nếu có thế rung làm đổi nó; trả danh sách mục trùng ngẫu nhiên
  // keepAll (cfg.keepAcc): KHÔNG bỏ các quan hệ này — coi là GIẢ THIẾT của đề được dựng bằng hằng số (vd bán kính giải bằng số), tức là giữ CỨNG như quan hệ cấu trúc.
  function markAccidental(refSg, probeSgs, keepAll) {
    const acc = [], n = probeSgs.length;
    for (const [key, e] of refSg.E) {
      if (e.k !== 'R') continue;
      let bad = 0, orderOnly = 0;
      for (const sg of probeSgs) {
        const o = sg.E.get(key);
        if (!o) { bad++; continue; }
        if (o.c !== e.c) { if (e.set !== undefined && o.set === e.set) orderOnly++; else bad++; }
      }
      if (bad > 0.5 * n) { if (!keepAll) e.acc = true; acc.push(e); }       // đứt ở đa số thế rung => chỉ là trùng hợp của thế gốc (trừ khi keepAll: giữ cứng)
      else if (orderOnly > 0) e.k = 'S';                      // cùng tập chấm trên nét nhưng thứ tự đổi: dáng, không phải trùng hợp => MỀM
    }
    return acc;
  }
  // so với thế gốc: danh sách quan hệ CỨNG đã đổi và điểm phạt MỀM. Mục 'R' trùng-ngẫu-nhiên của thế gốc bị bỏ qua.
  function sigCompare(ref, sg) {
    const hard = [], soft = []; let pen = 0;
    for (const [key, e] of ref.E) {
      const o = sg.E.get(key), oc = o ? o.c : null;
      if (oc === e.c) continue;
      if (e.k === 'H' || (e.k === 'R' && !e.acc)) hard.push([e.d, e.c, oc]);
      else if (e.k === 'S') { soft.push([e.d, e.c, oc]); pen += e.w; }
    }
    return { hard, soft, pen };
  }

  /* --------------------------------------------- dò cấu trúc (L2): quan hệ nào luôn đúng khi rung tham số tự do */
  function classify(list, meta) {
    const K = list[0].vals.length, N = list.length, need = Math.ceil(0.75 * N), f = { zero: new Array(K), perp: new Array(K), konst: new Array(K) };
    for (let k = 0; k < K; k++) {
      const isAng = meta[k].t === 'sa' || meta[k].t === 'ang' || meta[k].t === 'ca' || meta[k].t === 'cca' || meta[k].t === 'mka';
      const tz = meta[k].t === 'eq' ? 2e-4 : isAng ? TOL_ANG : TOL;
      let nz = 0, np = 0; const vs = [];
      for (const fv of list) {
        const v = fv.vals[k]; vs.push(v);
        if (Math.abs(v) <= tz) nz++;
        if (meta[k].t === 'sa' && Math.abs(v - 90) <= TOL_ANG) np++;
      }
      // "luôn bằng 0 / luôn vuông": đúng ở ≥75% thế rung (một vài thế rung có thể rơi sang nhánh giao điểm khác)
      f.zero[k] = nz >= need; f.perp[k] = meta[k].t === 'sa' && np >= need;
      vs.sort((u, v) => u - v);
      const lo = vs[Math.floor(0.1 * (N - 1))], hi = vs[Math.ceil(0.9 * (N - 1))];       // cắt 10% hai đầu: bất biến "gần như" mọi thế rung
      f.konst[k] = (hi - lo) < (isAng ? TOL_ANG : meta[k].t === 'eq' ? 2e-4 : TOL);
    }
    return f;
  }

  /* ------------------------------------------------------------------ độ phạt */
  const TUNE = {
    pp: { tau: 0.80, w: 60 },        // chấm–chấm (cm)
    ps: { tau: 0.45, tauThem: 0.32, w: 40 },   // chấm–nét không thuộc nhau; nét đứt/phụ được phép sát hơn
    pc: { tau: 0.40, w: 30 },        // chấm–đường tròn
    col: { tau: 0.30, w: 30, gap: 2.2 },       // ba chấm LIỀN NHAU (khoảng cách liên tiếp ≤ gap cm) gần thẳng hàng mà không thẳng hàng theo dựng
    sa: { tau: 25, w: 25, near: 0.6 },         // góc nhỏ nhất giữa hai nét gặp/cắt nhau (độ)
    right: { tau: 10, w: 25 },       // "gần vuông mà không vuông" (độ)
    len: { tau: 0.8, w: 20 },        // nét quá ngắn (cm)
    eq: { tau: 0.08, w: 15 },        // hai nét dài gần bằng nhau mà không bằng nhau theo dựng (tỉ lệ)
    cs: { tau: 0.35, w: 20 },        // đường thẳng gần tiếp xúc đường tròn mà không tiếp xúc
    cc: { tau: 0.35, w: 20 },        // hai đường tròn gần tiếp xúc mà không tiếp xúc
    ca: { tau: 22, w: 20 },          // góc cắt đường tròn–nét / đường tròn–đường tròn (độ): quá nhỏ = lưỡi liềm mỏng
    ext: { r0: 1.7, w: 25 },         // tỉ lệ khung toàn hình / khung vật chính (đường tròn + đa giác chính): vượt r0 thì phạt bình phương
    mk: { tau: 1.7, w: 12 },         // cạnh góc / bán kính cung của dấu góc
    mka: { tau: 26, w: 10 },         // số đo góc có dấu (độ): quá nhọn thì cung chồng nhau
    cd: { tau: 0.30, w: 20 },        // dây gần đi qua tâm (khoảng cách tâm–nét / bán kính) mà không phải đường kính theo dựng
    ang: { acute: [40, 76], obtuse: [104, 135], any: [25, 155], w: 20, sc: 12 },   // góc đa giác "điển hình"
    ratio: { max: 2.4, w: 15 },      // cạnh dài nhất / ngắn nhất của đa giác
    label: { w: 0.25, cap: 100 },
    aspect: { lo: 0.55, hi: 1.9, w: 20 },
    // chỉ ở bước chọn hướng. Tam giác: đáy nằm ngang (độ lệch /12°)², tam giác nằm trên đáy (w). Tứ giác: cùng quy ước nhưng nhẹ (quad×w).
    // Đa giác ≥5 cạnh hoặc không có đa giác chính: KHÔNG có quy ước => chỉ giữ hướng gốc của người vẽ (keep: phạt theo (độ lệch/180°)²)
    orient: { w: 300, deg: 12, below: 0.6, quad: 0.15, keep: 150 },
    fid: 0,                          // ĐỘ TRUNG THÀNH (mặc định tắt): phạt khoảng cách (chuẩn hoá theo bề rộng miền) từ thế đang xét đến thế GỐC của tác giả, chỉ tính biến hình dạng (không tính xoay/cỡ).
                                     // Dùng khi sắp xếp lại hình CÓ SẴN (hai thế ngang điểm thì giữ thế gần bản gốc); GS tự dựng thì để 0.
    tail: 0.12, worst: 1.5,
  };
  const hinge = (x, tau, w, tail) => { const A = Math.max(0, 1 - x / tau), B = Math.max(0, 1 - x / (2 * tau)); return w * (A * A + tail * B * B); };

  function penalties(sc, fv, fl, ctx, T, detail) {
    const meta = ctx.meta, parts = {}; let tot = 0, worst = 0, minPP = 1e18; const det = detail ? [] : null;
    const add = (key, p, k) => { if (p <= 1e-9) return; tot += p; parts[key] = (parts[key] || 0) + p; if (p > worst) worst = p; if (det) det.push([p, k]); };
    for (let k = 0; k < meta.length; k++) {
      const mt = meta[k], x = fv.vals[k];
      switch (mt.t) {
        case 'pp': {   // !near: cặp chấm gần nhau do bản chất của đề -> chỉ cần >= 0,10 cm (cộng 0,12 để qua ngưỡng cứng 0,22) và phạt mềm nhẹ hơn
          const nr = ctx.nearSet && ctx.nearSet.has(mt.i + ',' + mt.j);
          minPP = Math.min(minPP, nr ? x + 0.12 : x); add('pp', nr ? hinge(x, 0.45, T.pp.w, T.tail) : hinge(x, T.pp.tau, T.pp.w, T.tail), k); break;
        }
        case 'ps': if (fl.zero[k]) break;
          add('ps', hinge(x, sc.S[mt.s].role === 'them' ? T.ps.tauThem : T.ps.tau, T.ps.w, T.tail), k); break;
        case 'pc': if (fl.zero[k]) break; add('pc', hinge(x, T.pc.tau, T.pc.w, T.tail), k); break;
        case 'col': if (fl.zero[k] || fv.aux[k] > T.col.gap) break; add('col', hinge(x, T.col.tau, T.col.w, T.tail), k); break;
        case 'sa':
          if (fv.aux[k] > T.sa.near || fl.zero[k] || fl.perp[k] || fl.konst[k]) break;
          add('sa', hinge(x, T.sa.tau, T.sa.w, T.tail), k);
          add('right', hinge(90 - x, T.right.tau, T.right.w, T.tail), k); break;
        case 'len': add('len', hinge(x, T.len.tau, T.len.w, T.tail), k); break;
        case 'eq': if (fl.zero[k] || fl.konst[k]) break; add('eq', hinge(x, T.eq.tau, T.eq.w, T.tail), k); break;
        case 'cs': if (fl.zero[k] || fl.konst[k]) break; add('cs', hinge(x, T.cs.tau, T.cs.w, T.tail), k); break;
        case 'cc': if (fl.zero[k] || fl.konst[k]) break; add('cc', hinge(x, T.cc.tau, T.cc.w, T.tail), k); break;
        case 'ca': case 'cca': if (fl.zero[k] || fl.konst[k]) break; add('ca', hinge(x, T.ca.tau, T.ca.w, T.tail), k); break;
        case 'ext': if (fl.konst[k]) break; add('ext', T.ext.w * Math.pow(Math.max(0, x - T.ext.r0), 2), k); break;
        case 'mk': if (fl.konst[k] || !(fv.aux[k] > 0)) break; add('mk', hinge(x / fv.aux[k], T.mk.tau, T.mk.w, T.tail), k); break;
        case 'mka': if (fl.konst[k]) break; add('mk', hinge(x, T.mka.tau, T.mka.w, T.tail), k); break;
        case 'cd': if (fl.zero[k] || fl.konst[k] || !(fv.aux[k] > 0)) break; add('cd', hinge(x / fv.aux[k], T.cd.tau, T.cd.w, T.tail), k); break;
        case 'ang': {
          if (fl.konst[k]) break;
          const cls = ctx.angClass[k], r = cls === 0 ? T.ang.any : cls < 0 ? T.ang.acute : T.ang.obtuse;
          const ex = x < r[0] ? r[0] - x : x > r[1] ? x - r[1] : 0;
          add('ang', T.ang.w * Math.pow(ex / T.ang.sc, 2), k); break;
        }
        case 'ratio': if (fl.konst[k]) break; add('ratio', T.ratio.w * Math.pow(Math.max(0, x / T.ratio.max - 1), 2) * 4, k); break;
      }
    }
    if (sc.W) {
      const asp = sc.W[0] / sc.W[1];
      add('aspect', T.aspect.w * Math.pow(Math.max(0, T.aspect.lo - asp, asp - T.aspect.hi), 2) * 25, -1);
    }
    return { tot, parts, worst, minPP, det };
  }

  /* HƯỚNG đặt hình (chỉ dùng ở bước chọn hướng, vì xoay cứng không đổi mọi quan hệ): tam giác/đa giác chính có "đáy" nằm ngang, hình ở phía trên.
   * Đa giác chính = đa giác (Poly) lớn nhất, hoặc tam giác đề cho lớn nhất. Tam giác: đáy = cạnh V2->V3 (đỉnh V1 ở trên); đa giác khác: đáy = V1->V2. */
  // tên các đỉnh của đa giác (khớp với chấm gần nhất)
  function vnames(sc, V) { return V.map(q => { let b = null, bd = 2e-3; sc.P.forEach(p => { const d = Math.hypot(p.x - q[0], p.y - q[1]); if (d < bd) { bd = d; b = p.n; } }); return b; }); }
  // Đa giác CHÍNH để định hướng: ưu tiên đa giác "đề cho" (mọi đỉnh là chấm literal) lớn nhất; nếu không có thì đa giác lớn nhất.
  // Tam giác: sắp đỉnh theo TÊN (đỉnh tên nhỏ nhất — thường là A — ở trên, đáy là hai đỉnh còn lại theo thứ tự tên, vd B→C), đúng quy ước vẽ tam giác ABC.
  function mainPoly(sc, cfg) {
    if (cfg && Array.isArray(cfg.mainPoly)) {                           // ĐỀ chỉ định đa giác chính (thứ tự: tam giác = đỉnh trên, rồi hai đầu đáy; tứ giác = hai đỉnh đầu là đáy); [] = không có quy ước hướng
      const pts = cfg.mainPoly.map(n => sc.P.find(q => q.n === n));
      return pts.length >= 3 && pts.every(Boolean) ? pts.map(q => [q.x, q.y]) : null;
    }
    const area = V => { let a = 0; for (let i = 0; i < V.length; i++) { const p = V[i], q = V[(i + 1) % V.length]; a += p[0] * q[1] - q[0] * p[1]; } return Math.abs(a) / 2; };
    const lit = cfg && cfg.literal ? new Set(cfg.literal) : null, cands = [];
    sc.polys.forEach(pl => cands.push({ v: pl.v, nm: vnames(sc, pl.v) }));
    litTriangles(sc, cfg && cfg.literal).forEach(tr => cands.push({ v: tr.v, nm: tr.ids.map(i => sc.P[i].n) }));
    const given = c => lit && c.nm.every(n => n && lit.has(n)), pool = cands.some(given) ? cands.filter(given) : cands;
    let best = null, ba = -1;
    pool.forEach(c => { const a = area(c.v); if (a > ba) { ba = a; best = c; } });
    if (!best) return null;
    if (best.v.length === 3 && best.nm.every(n => n)) {
      const o = [0, 1, 2].sort((i, j) => (best.nm[i] < best.nm[j] ? -1 : best.nm[i] > best.nm[j] ? 1 : 0));
      return o.map(i => best.v[i]);
    }
    return best.v;
  }
  // hướng "gốc" của hình (độ): đáy của đa giác chính; nếu không có đa giác thì hướng từ chấm literal thứ nhất tới chấm literal thứ hai
  function baseAngle(sc, cfg) {
    const V = mainPoly(sc, cfg);
    if (V) { const k = V.length, a = k === 3 ? V[1] : V[0], b = k === 3 ? V[2] : V[1]; return Math.atan2(b[1] - a[1], b[0] - a[0]) * DEG; }
    const nm = cfg && cfg.literal; if (!nm || nm.length < 2) return null;
    const p = sc.P.find(q => q.n === nm[0]), q = sc.P.find(r => r.n === nm[1]);
    return p && q ? Math.atan2(q.y - p.y, q.x - p.x) * DEG : null;
  }
  function orientPenalty(sc, cfg, T) {
    const V = mainPoly(sc, cfg), k = V ? V.length : 0;
    let pen = 0;
    if (k === 3 || k === 4) {
      const a = k === 3 ? V[1] : V[0], b = k === 3 ? V[2] : V[1];
      const d = Math.abs(Math.atan2(b[1] - a[1], b[0] - a[0]) * DEG);          // độ lệch của đáy so với hướng sang phải (0..180)
      let cx = 0, cy = 0; V.forEach(q => { cx += q[0]; cy += q[1]; }); cx /= k; cy /= k;
      const left = (b[0] - a[0]) * (cy - a[1]) - (b[1] - a[1]) * (cx - a[0]);   // >0: tâm đa giác ở bên trái khi đi a->b (tức phía trên nếu a->b sang phải)
      pen += (k === 3 ? 1 : T.orient.quad) * T.orient.w * (Math.min(1, Math.pow(d / T.orient.deg, 2)) + (left < 0 ? T.orient.below : 0));
    }
    if (k !== 3 && cfg && cfg.refBase != null) {                      // không có quy ước hướng: tôn trọng hướng người vẽ
      const bb = baseAngle(sc, cfg);
      if (bb != null) { const dl = Math.abs(((bb - cfg.refBase + 540) % 360) - 180); pen += T.orient.keep * Math.pow(dl / 180, 2); }
    }
    return pen;
  }
  // góc xoay nhỏ (độ, |δ|≤4) làm nét DÀI gần nằm ngang/thẳng đứng nhất trở nên ngang/đứng TUYỆT ĐỐI; null nếu không có. (đường hơi nghiêng 1° trông cẩu thả)
  function snapAngle(sc) {
    let best = null, L0 = 0; const lens = sc.S.filter(q => q.ext === 0).map(q => Math.hypot(q.bx - q.ax, q.by - q.ay));
    const Lmax = Math.max(0, ...lens); if (!Lmax) return null;
    sc.S.forEach((q, i) => {
      if (q.ext !== 0 || lens[i] < 0.55 * Lmax) return;
      const ang = Math.atan2(q.by - q.ay, q.bx - q.ax) * DEG, r = ang - Math.round(ang / 90) * 90;      // lệch so với trục gần nhất (-45..45)
      if (Math.abs(r) <= 4 && Math.abs(r) > 1e-4 && lens[i] > L0) { L0 = lens[i]; best = -r; }
    });
    return best;
  }

  /* nhãn: dùng bộ đặt nhãn v2 (placeLabels: hộp mực thật, đã kiểm trùng bản Python); dấu góc vuông cũng là chướng ngại */
  function labelPenalty(sc, PL, T, cfg) {
    const metrics = (cfg && cfg.labelMetrics) || {}, txt = (cfg && cfg.labelText) || {};
    const lab = p => (p.lab ? (txt[p.n] || p.lab) : null);
    const pts = sc.P.map(p => [p.n, p.x, p.y, lab(p) || (cfg && cfg.noPhantom ? '' : '$x$'), 45]);   // noPhantom: điểm không nhãn chỉ là chướng ngại (v3.1)
    const segs = sc.S.map(s => [[s.ax, s.ay], [s.bx, s.by]]).concat(sc.M.map(s => [[s.ax, s.ay], [s.bx, s.by]]));
    const circs = sc.Cc.map(c => [[c.x, c.y], c.r]);
    const r = PL(pts, segs, circs, [], 1, { metrics });
    let pen = 0, bad = 0, far = 0;
    for (const p of sc.P) if (p.lab) {
      const c = r.cost[p.n]; pen += T.label.w * Math.min(c, T.label.cap); if (c >= 40) bad++; if (r.far[p.n] > 0) far++;
    }
    return { pen, bad, far, res: r };
  }

  /* ----------------------------------------------------------------------------- tối ưu */
  async function prepare(api, cfg) {
    const T = Object.assign({}, TUNE, cfg.tune || {});
    const PL = cfg.placeLabels || root.placeLabels;
    if (!PL) throw new Error('thiếu placeLabels');
    const rnd = rng32(cfg.seed || 1), B = Object.assign({ global: 500, explore: 700, probes: 12, seeds: 6, local: 150, topK: 3 }, cfg.budget || {});
    const free = cfg.free, m = free.length, xref = free.map(f => f.ref);
    const range = free.map(f => f.hi - f.lo), lo = free.map(f => f.lo), hi = free.map(f => f.hi);
    const S = { T, PL, rnd, B, free, m, xref, range, lo, hi, evals: 0, cfg };
    S.evalPose = async function (x) {
      S.evals++;
      let tikz; try { tikz = await api.eval(x); } catch (e) { return null; }
      if (!tikz) return null;
      let sc; try { sc = toCm(parseScene(tikz)); } catch (e) { return null; }
      sc.mk = cfg.marks || []; sc.mainNames = cfg.mainPoly || [];
      return { x: x.slice(), sc };
    };
    const ref = await S.evalPose(xref);
    if (!ref) throw new Error('engine không dựng được thế gốc');
    ref.fv = featuresOf(ref.sc, true); const meta = ref.fv.meta;
    ref.sg = signature(ref.sc, cfg);
    if (cfg.conds) cfg.conds.forEach((cd, i) => { const e = ref.sg.E.get('cond:' + i); if (e && e.c !== 1) throw new Error('thế gốc đã vi phạm giả thiết: ' + (cd.txt || i)); });
    cfg.refBase = baseAngle(ref.sc, cfg);
    // L2: dò cấu trúc bằng cách rung tham số tự do
    const probeFv = [ref.fv], probeSg = [], probeX = [];
    // rung NHỎ (0.5%..4% bề rộng): đủ phá mọi trùng hợp ngẫu nhiên nhưng không làm đổi "nhánh" của giao điểm (rung lớn dễ làm quan hệ cấu trúc đứt giả)
    const PS = [0.005, 0.015, 0.04];
    for (let i = 0; i < B.probes; i++) {
      const x = xref.map((v, j) => (free[j].kind === 'rot' || free[j].kind === 'size' ? v : clamp(v + (rnd() * 2 - 1) * PS[i % PS.length] * range[j], lo[j], hi[j])));   // bỏ qua chiều xoay và cỡ hình: dò cấu trúc phải giống hệt khi có/không có góc xoay
      const p = await S.evalPose(x);
      if (p && sameShape(p.sc, ref.sc) && !newCoincidence(p.sc, ref.sc)) { probeFv.push(featuresOf(p.sc, false)); probeSg.push(signature(p.sc, cfg)); probeX.push(x); }
    }
    if (probeFv.length < 4) throw new Error('rung tham số: quá ít thế dựng được (' + probeFv.length + ')');
    S.ref = ref; S.meta = meta; S.probes = probeFv.length - 1;
    if (cfg.debug) S.probeDiff = probeSg.map((sg, i) => ({ x: probeX[i], diff: [...ref.sg.E].filter(([k, e]) => e.k === 'R' && (!sg.E.get(k) || sg.E.get(k).c !== e.c)).map(([k, e]) => k + ' ' + e.c + '->' + (sg.E.get(k) ? sg.E.get(k).c : null)) }));
    S.accidental = markAccidental(ref.sg, probeSg, !!cfg.keepAcc).map(e => describeHard(ref.sc, [e.d, e.c, null]));
    S.fl = classify(probeFv, meta);
    // keepAcc: mọi quan hệ ĐO ĐƯỢC bằng 0 (chấm thuộc nét/đường tròn, tiếp xúc, thẳng hàng, vuông góc, bằng nhau) ở thế gốc được coi là CỦA ĐỀ: không phạt như "gần mà không chạm"
    if (cfg.keepAcc) meta.forEach((mt, k) => {
      const isAng = mt.t === 'sa' || mt.t === 'ang' || mt.t === 'ca' || mt.t === 'cca' || mt.t === 'mka', tz = mt.t === 'eq' ? 2e-4 : isAng ? TOL_ANG : TOL, v = ref.fv.vals[k];
      if (['ps', 'pc', 'col', 'eq', 'cs', 'cc', 'ca', 'cca'].indexOf(mt.t) >= 0 && Math.abs(v) <= tz) S.fl.zero[k] = true;
      if (mt.t === 'sa') { if (Math.abs(v) <= tz) S.fl.zero[k] = true; else if (Math.abs(v - 90) <= TOL_ANG) S.fl.perp[k] = true; }
    });
    S.ctx = { nearSet: new Set((cfg.near || []).map(q => Math.min(q[0], q[1]) + ',' + Math.max(q[0], q[1]))), meta, angClass: meta.map((mt, k) => (mt.t === 'ang' ? (ref.fv.vals[k] < 90 - 1e-6 ? -1 : ref.fv.vals[k] > 90 + 1e-6 ? 1 : 0) : 0)) };
    S.cheap = p => { if (!p.fv) p.fv = featuresOf(p.sc, false); return penalties(p.sc, p.fv, S.fl, S.ctx, T, false); };
    S.sigOK = p => {
      if (!sameShape(p.sc, ref.sc)) return false;
      p.sg = p.sg || signature(p.sc, cfg);
      p.cmp = sigCompare(ref.sg, p.sg);
      return p.cmp.hard.length === 0;
    };
    const shapeIdx = free.map((f, j) => (f.kind === 'rot' || f.kind === 'size' ? -1 : j)).filter(j => j >= 0);
    S.fid = p => (T.fid && shapeIdx.length ? T.fid * Math.sqrt(shapeIdx.reduce((q, j) => q + Math.pow((p.x[j] - xref[j]) / range[j], 2), 0)) : 0);
    S.full = (p, bound, force) => {     // điểm phạt đầy đủ; bound: bỏ qua phần nhãn nếu phần hình học đã vượt; force: thế gốc luôn có điểm (kể cả khi hai điểm dính nhau)
      const c = S.cheap(p);
      if (c.minPP < 0.22 && !force) return null;
      const fd = S.fid(p), softPen = (p.cmp ? p.cmp.pen : 0) + fd;
      if (bound !== undefined && c.tot + softPen > bound) return { total: c.tot + softPen, pruned: true };
      const lb = labelPenalty(p.sc, PL, T, cfg);
      const orp = cfg.orientPass ? orientPenalty(p.sc, cfg, T) : 0;
      if (orp) c.parts.orient = orp;
      return { total: c.tot + softPen + lb.pen + orp + T.worst * c.worst, geo: c.tot, soft: softPen, parts: Object.assign({ label: lb.pen, mem: softPen - fd, fid: fd }, c.parts), worst: c.worst, lab: lb, pruned: false };
    };
    ref.cmp = { hard: [], soft: [], pen: 0 }; ref.score = S.full(ref, undefined, true);
    S.dist = (u, v) => Math.sqrt(u.reduce((s, a, j) => s + Math.pow((a - v[j]) / range[j], 2), 0));
    return S;
  }

  async function optimize(api, cfg) {
    const t0 = Date.now(), log = cfg.log || (() => {});
    const S = await prepare(api, cfg);
    const { T, B, rnd, free, m, xref, range, lo, hi, ref, dist } = S;
    log('thế gốc: ' + ref.score.total.toFixed(2));
    // pha toàn cục
    const pool = []; let nValid = 0;
    for (let i = 0; i < B.global; i++) {
      const x = free.map((f, j) => (rnd() < 0.5 ? lo[j] + rnd() * range[j] : clamp(xref[j] + (rnd() + rnd() + rnd() - 1.5) * 0.45 * range[j], lo[j], hi[j])));
      const p = await S.evalPose(x);
      if (!p || !S.sigOK(p)) continue;
      nValid++;
      const c = S.cheap(p); if (c.minPP < 0.22) continue;
      pool.push({ p, g: c.tot + p.cmp.pen + T.worst * c.worst });
    }
    // pha khám phá: vùng hợp lệ có thể rất mỏng (phép dựng dùng giao điểm của ĐOẠN thì chỉ tồn tại ở một vùng nhỏ) => từ các thế hợp lệ đã có,
    // đi bộ ngẫu nhiên (bước log-đều từ 1% đến 30% bề rộng) để mở rộng vùng hợp lệ; chỉ nhận thế hợp lệ.
    const pv = pool.map(e => e.p); pv.push(ref);
    for (let it = 0; it < B.explore; it++) {
      const base = pv[Math.floor(rnd() * pv.length)];
      const sg = Math.exp(Math.log(0.01) + rnd() * (Math.log(0.3) - Math.log(0.01)));
      const x = base.x.map((v, j) => (m === 1 || rnd() < 0.7 ? clamp(v + (rnd() + rnd() + rnd() - 1.5) * 2 * sg * range[j], lo[j], hi[j]) : v));
      const p = await S.evalPose(x);
      if (!p || !S.sigOK(p)) continue;
      nValid++;
      const c = S.cheap(p); if (c.minPP < 0.22) continue;
      pool.push({ p, g: c.tot + p.cmp.pen + T.worst * c.worst }); pv.push(p);
    }
    pool.sort((a, b) => a.g - b.g);
    log('pha toàn cục+khám phá: ' + nValid + '/' + (B.global + B.explore) + ' thế hợp lệ');
    const cand = [];
    for (const e of pool.slice(0, Math.max(30, 4 * B.seeds))) { const f = S.full(e.p); if (f) { e.p.score = f; cand.push(e.p); } }
    cand.push(ref);
    cand.sort((a, b) => a.score.total - b.score.total);
    const seeds = [];
    for (const c of cand) if (seeds.length < B.seeds && seeds.every(s => dist(s.x, c.x) > 0.10)) seeds.push(c);
    // pha cục bộ: tìm theo mẫu (pattern search) + vài hướng ngẫu nhiên, bước thích nghi
    const visited = [];
    for (const s of seeds) {
      let cur = s, step = free.map((f, j) => 0.08 * range[j]), used = 0;
      while (used < B.local && Math.max(...step.map((v, j) => v / range[j])) > 0.004) {
        let improved = false;
        const dirs = [];
        for (let j = 0; j < m; j++) { dirs.push(free.map((_, q) => (q === j ? step[j] : 0))); dirs.push(free.map((_, q) => (q === j ? -step[j] : 0))); }
        for (let r = 0; r < 2; r++) dirs.push(free.map((_, q) => (rnd() * 2 - 1) * step[q] * 1.5));
        for (const d of dirs) {
          if (used >= B.local) break;
          const x = cur.x.map((v, j) => clamp(v + d[j], lo[j], hi[j]));
          if (x.every((v, j) => v === cur.x[j])) continue;
          used++;
          const p = await S.evalPose(x);
          if (!p || !S.sigOK(p)) continue;
          const f = S.full(p, cur.score.total);
          if (!f || f.pruned) continue;
          p.score = f; visited.push(p);
          if (f.total < cur.score.total - 1e-9) { cur = p; improved = true; }
        }
        if (!improved) step = step.map(v => v * 0.5);
      }
      visited.push(cur);
    }
    const all = visited.concat(cand).filter(p => p.score && !p.score.pruned).sort((a, b) => a.score.total - b.score.total);
    const top = [];
    for (const p of all) if (top.length < B.topK && p !== ref && top.every(t => dist(t.x, p.x) > 0.06)) top.push(p);
    return {
      evals: S.evals, ms: Date.now() - t0, probes: S.probes, free: free.map(f => f.id),
      stats: { global: B.global, explore: B.explore, valid: nValid, seeds: seeds.length, seedScores: seeds.map(q => +q.score.total.toFixed(1)) },
      ref: summarize(ref, ref, S.fl, S.ctx, T, S.PL, cfg), refAccidental: S.accidental, accKept: !!cfg.keepAcc, probeDiff: S.probeDiff,
      results: top.map(p => summarize(p, ref, S.fl, S.ctx, T, S.PL, cfg)),
      structure: structureReport(S.meta, S.fl, ref),
      tune: T,
    };
  }

  // đo một danh sách thế (để vẽ "bản đồ" điểm phạt, kiểm tra thuật toán)
  async function landscape(api, cfg, xs) {
    const S = await prepare(api, cfg), out = [];
    for (const x of xs) {
      const p = await S.evalPose(x);
      if (!p) { out.push(null); continue; }
      const ok = S.sigOK(p); const f = ok ? S.full(p) : null;
      out.push({ x, ok, total: f ? +f.total.toFixed(2) : null, parts: f && f.parts ? Object.fromEntries(Object.entries(f.parts).map(([k, v]) => [k, +v.toFixed(1)])) : null,
        hard: p.cmp ? p.cmp.hard.slice(0, 6).map(h => describeHard(p.sc, h)) : [], shape: sameShape(p.sc, S.ref.sc), baseAngle: baseAngle(p.sc, cfg), snap: snapAngle(p.sc), polyK: (mainPoly(p.sc, cfg) || []).length,
        W: p.sc.W ? [+p.sc.W[0].toFixed(2), +p.sc.W[1].toFixed(2)] : null });
    }
    return out;
  }

  /* KHUNG NGẮM (cắt khung): hình có đường tròn/đường thẳng rất lớn so với phần chứa các chấm (vd tam giác nhỏ + ba đường tròn khổng lồ) thì cửa sổ mặc định
   * của công cụ (bao mọi thứ) làm phần chính nhỏ xíu. cropTikz thu cửa sổ về hộp chứa mọi chấm + lề pad (cm), rồi đặt lại đơn vị để cạnh dài nhất
   * của cửa sổ mới = size (cm). Chỉ làm đường tròn/đường thẳng bị cắt ở mép khung (\\clip); mọi quan hệ toán học giữ nguyên. Trả mã TikZ mới. */
  function cropTikz(tikz, size, pad) {
    const mu = /x=([\d.]+)cm, y=([\d.]+)cm/.exec(tikz), mc = /\\clip \((-?[\d.]+),(-?[\d.]+)\) rectangle \((-?[\d.]+),(-?[\d.]+)\);/.exec(tikz);
    if (!mu || !mc) return tikz;
    const [x0, y0, x1, y1] = mc.slice(1, 5).map(Number), re = /\\coordinate \(([^(),\s]+)\) at \((-?[\d.]+),(-?[\d.]+)\);/g;
    let bx0 = 1e18, by0 = 1e18, bx1 = -1e18, by1 = -1e18, m, n = 0;
    while ((m = re.exec(tikz))) { const x = +m[2], y = +m[3]; bx0 = Math.min(bx0, x); bx1 = Math.max(bx1, x); by0 = Math.min(by0, y); by1 = Math.max(by1, y); n++; }
    if (n < 2) return tikz;
    const L = Math.max(bx1 - bx0, by1 - by0) || 1, p = pad * L / Math.max(1e-6, size - 2 * pad);       // lề theo đơn vị toán, tính theo cỡ SAU khi cắt
    const nx0 = Math.max(x0, bx0 - p), ny0 = Math.max(y0, by0 - p), nx1 = Math.min(x1, bx1 + p), ny1 = Math.min(y1, by1 + p);
    const U = size / Math.max(nx1 - nx0, ny1 - ny0), f = v => (+v.toFixed(6)).toString();
    return tikz.replace(mu[0], 'x=' + f(U) + 'cm, y=' + f(U) + 'cm').replace(mc[0], '\\clip (' + f(nx0) + ',' + f(ny0) + ') rectangle (' + f(nx1) + ',' + f(ny1) + ');');
  }
  // tỉ lệ diện tích hộp chứa các chấm / cửa sổ mặc định: nhỏ (<0.5) nghĩa là các đường lớn làm phần chính bị nhỏ => nên xét cắt khung
  function cropRatio(tikz) {
    const mc = /\\clip \((-?[\d.]+),(-?[\d.]+)\) rectangle \((-?[\d.]+),(-?[\d.]+)\);/.exec(tikz); if (!mc) return 1;
    const [x0, y0, x1, y1] = mc.slice(1, 5).map(Number), re = /\\coordinate \(([^(),\s]+)\) at \((-?[\d.]+),(-?[\d.]+)\);/g;
    let bx0 = 1e18, by0 = 1e18, bx1 = -1e18, by1 = -1e18, m;
    while ((m = re.exec(tikz))) { const x = +m[2], y = +m[3]; bx0 = Math.min(bx0, x); bx1 = Math.max(bx1, x); by0 = Math.min(by0, y); by1 = Math.max(by1, y); }
    return ((bx1 - bx0) * (by1 - by0)) / Math.max(1e-9, (x1 - x0) * (y1 - y0));
  }

  /* ------------------------------------------------------------------ báo cáo & đối chiếu tính chất */
  function nameAt(sc, x, y) {
    for (const p of sc.P) if (Math.hypot(p.x - x, p.y - y) < 2e-3) return p.n;
    return null;
  }
  function pieceName(sc, s) {
    const q = sc.S[s], a = nameAt(sc, q.ax, q.ay), b = nameAt(sc, q.bx, q.by);
    const e = (nm, x, y, far) => nm || (far ? '∞' : '(' + (x / sc.u).toFixed(2) + ',' + (y / sc.u).toFixed(2) + ')');
    return e(a, q.ax, q.ay, q.ext >= 1 && !a) + e(b, q.bx, q.by, q.ext >= 1 && !b);
  }
  function describe(sc, mt) {
    const P = sc.P, pn = i => P[i].n;
    switch (mt.t) {
      case 'pp': return 'chấm ' + pn(mt.i) + ' – chấm ' + pn(mt.j);
      case 'ps': return 'chấm ' + pn(mt.i) + ' – nét ' + pieceName(sc, mt.s);
      case 'pc': return 'chấm ' + pn(mt.i) + ' – đường tròn #' + (mt.c + 1);
      case 'col': return 'ba chấm ' + pn(mt.i) + pn(mt.j) + pn(mt.k) + ' gần thẳng hàng';
      case 'sa': return 'góc giữa nét ' + pieceName(sc, mt.s) + ' và ' + pieceName(sc, mt.u);
      case 'len': return 'độ dài nét ' + pieceName(sc, mt.s);
      case 'eq': return 'nét ' + pieceName(sc, mt.s) + ' ≈ nét ' + pieceName(sc, mt.u);
      case 'cs': return 'đường tròn #' + (mt.c + 1) + ' – nét ' + pieceName(sc, mt.s) + ' (gần tiếp xúc)';
      case 'cc': return 'đường tròn #' + (mt.c + 1) + ' – #' + (mt.d + 1) + ' (gần tiếp xúc)';
      case 'ca': return 'góc cắt đường tròn #' + (mt.c + 1) + ' – nét ' + pieceName(sc, mt.s);
      case 'ext': return 'hình bị kéo giãn: điểm phụ ở xa làm khung to gấp nhiều lần đường tròn/đa giác chính';
      case 'mk': return 'cạnh của góc có dấu #' + (mt.j + 1) + ' quá ngắn so với cung';
      case 'mka': return 'góc có dấu #' + (mt.j + 1) + ' quá nhọn';
      case 'cd': return 'nét ' + pieceName(sc, mt.s) + ' gần đi qua tâm đường tròn #' + (mt.c + 1) + ' (đường kính giả)';
      case 'cca': return 'góc cắt đường tròn #' + (mt.c + 1) + ' – #' + (mt.d + 1);
      case 'ang': return 'góc đa giác #' + (mt.pi + 1) + ' đỉnh thứ ' + (mt.vi + 1);
      case 'ratio': return 'tỉ số cạnh dài/ngắn của đa giác #' + (mt.pi + 1);
    }
    return mt.t;
  }
  function describeSig(sc, d) {
    const P = sc.P, pn = i => (P[i] ? P[i].n : '?');
    switch (d[0]) {
      case 'side': return 'chấm ' + pn(d[2]) + ' so với đường ' + pieceName(sc, d[1]);
      case 'cross': return 'nét ' + pieceName(sc, d[1]) + ' × nét ' + pieceName(sc, d[2]);
      case 'angclass': return 'loại góc giữa nét ' + pieceName(sc, d[1]) + ' và ' + pieceName(sc, d[2]);
    }
    return describeHard(sc, [d, null, null]);
  }
  function describeHard(sc, h) {
    const d = h[0], P = sc.P, pn = i => (P[i] ? P[i].n : '?');
    if (!Array.isArray(d)) return String(d);
    switch (d[0]) {
      case 'inpoly': return 'chấm ' + pn(d[2]) + ' trong/ngoài đa giác #' + (d[1] + 1) + ': ' + h[1] + '→' + h[2];
      case 'polyang': return 'loại góc đa giác #' + (d[1] + 1) + ' đỉnh ' + (d[2] + 1) + ': ' + h[1] + '→' + h[2];
      case 'polyturn': return 'chiều rẽ đa giác #' + (d[1] + 1) + ' đỉnh ' + (d[2] + 1);
      case 'tang': return 'loại góc tam giác đề cho #' + (d[1] + 1) + ' đỉnh ' + (d[2] + 1) + ': ' + h[1] + '→' + h[2];
      case 'tturn': return 'chiều rẽ tam giác đề cho #' + (d[1] + 1);
      case 'tinpoly': return 'chấm ' + pn(d[2]) + ' trong/ngoài tam giác đề cho #' + (d[1] + 1);
      case 'circpt': return 'chấm ' + pn(d[2]) + ' thuộc đường tròn #' + (d[1] + 1) + ': ' + h[1] + '→' + h[2];
      case 'circseg': return 'nét ' + pieceName(sc, d[2]) + ' tiếp xúc đường tròn #' + (d[1] + 1);
      case 'circcirc': return 'hai đường tròn #' + (d[1] + 1) + ',#' + (d[2] + 1) + ' tiếp xúc';
      case 'order': return 'thứ tự chấm dọc ' + d[1] + ': ' + h[1] + ' → ' + h[2];
      case 'tlen': return 'thứ tự độ dài hai cạnh của tam giác đề cho #' + (d[1] + 1) + ' (cạnh ' + (d[2] + 1) + ' so với cạnh ' + (d[3] + 1) + '): ' + h[1] + '→' + h[2];
      case 'cond': return 'giả thiết ' + d[1] + ' bị phá';
    }
    return JSON.stringify(h);
  }
  function structureReport(meta, fl, ref) {
    const cnt = {};
    meta.forEach((mt, k) => {
      if (fl.zero[k] && mt.t !== 'pp' && mt.t !== 'len') cnt[mt.t + '=0'] = (cnt[mt.t + '=0'] || 0) + 1;
      if (fl.perp[k]) cnt['vuông góc'] = (cnt['vuông góc'] || 0) + 1;
    });
    return cnt;
  }
  function summarize(p, ref, fl, ctx, T, PL, cfg) {
    if (!p.fv) p.fv = featuresOf(p.sc, false);
    const sc = p.sc, meta = ctx.meta, vals = p.fv.vals;
    const pen = penalties(sc, p.fv, fl, ctx, T, true);
    const sc0 = p.score || { total: 0 };
    const lb = labelPenalty(sc, PL, T, cfg);
    const min = { pp: [1e18, -1], ps: [1e18, -1], pc: [1e18, -1], col: [1e18, -1], sa: [1e18, -1], len: [1e18, -1] };
    let nearRight = [];
    const angles = [];
    meta.forEach((mt, k) => {
      const x = vals[k];
      if (mt.t === 'pp' && x < min.pp[0]) min.pp = [x, k];
      if (mt.t === 'ps' && !fl.zero[k] && x < min.ps[0]) min.ps = [x, k];
      if (mt.t === 'pc' && !fl.zero[k] && x < min.pc[0]) min.pc = [x, k];
      if (mt.t === 'col' && !fl.zero[k] && p.fv.aux[k] <= T.col.gap && x < min.col[0]) min.col = [x, k];
      if (mt.t === 'sa' && p.fv.aux[k] <= T.sa.near && !fl.zero[k] && !fl.konst[k] && x < min.sa[0]) min.sa = [x, k];
      if (mt.t === 'sa' && p.fv.aux[k] <= T.sa.near && !fl.zero[k] && !fl.perp[k] && !fl.konst[k] && Math.abs(90 - x) < 12) nearRight.push([describe(sc, mt), +x.toFixed(1)]);
      if (mt.t === 'len' && x < min.len[0]) min.len = [x, k];
      if (mt.t === 'ang') angles.push([mt.pi, mt.vi, +x.toFixed(1), fl.konst[k] ? 'cố định' : 'tự do']);
    });
    const mm = {};
    for (const key in min) mm[key] = min[key][1] < 0 || !meta[min[key][1]] ? null : { cm: +min[key][0].toFixed(3), what: describe(ref.sc, meta[min[key][1]]) };
    // đối chiếu tính chất
    let held = 0, total = 0, worstRes = 0;
    meta.forEach((mt, k) => {
      if (!fl.zero[k] || mt.t === 'pp' || mt.t === 'len') return;
      total++; const r = mt.t === 'eq' ? vals[k] * 1 : Math.abs(vals[k]);
      const ok = mt.t === 'sa' || mt.t === 'ang' ? r < TOL_ANG : r < (mt.t === 'eq' ? 2e-4 : TOL);
      if (ok) held++; worstRes = Math.max(worstRes, r);
    });
    meta.forEach((mt, k) => { if (!fl.perp[k]) return; total++; const r = Math.abs(vals[k] - 90); if (r < TOL_ANG) held++; worstRes = Math.max(worstRes, r); });
    // trùng hợp mới: đặc trưng KHÔNG cấu trúc mà đo ≈ 0 ở thế này (vd chấm nằm đúng trên một nét)
    const accidental = [];
    meta.forEach((mt, k) => {
      if (fl.zero[k] || !(mt.t === 'ps' || mt.t === 'pc' || mt.t === 'col' || mt.t === 'eq' || mt.t === 'cs' || mt.t === 'cc' || mt.t === 'ca' || mt.t === 'cca')) return;
      const tz = mt.t === 'eq' ? 2e-4 : (mt.t === 'ca' || mt.t === 'cca') ? TOL_ANG : TOL; if (vals[k] < tz) accidental.push(describe(sc, mt));
    });
    const sd = p.sg || signature(sc, cfg || {}), cmp = sigCompare(ref.sg, sd);
    return {
      x: p.x, score: +(sc0.total || 0).toFixed(3), parts: Object.fromEntries(Object.entries(pen.parts).map(([k, v]) => [k, +v.toFixed(2)]).concat([['label', +lb.pen.toFixed(2)]])),
      min: mm, nearRight, angles, labels: { bad: lb.bad, far: lb.far, res: lb.res },
      offenders: pen.det.sort((a, b) => b[0] - a[0]).slice(0, 6).map(([v, k]) => [+v.toFixed(2), meta[k] ? describe(sc, meta[k]) : '?', +(vals[k] || 0).toFixed(3)]),
      props: { held, total, worstResidual: +worstRes.toExponential(2) }, accidental, sigHard: cmp.hard.length, sigSoft: cmp.soft.map(q => [describeSig(sc, q[0]), q[1], q[2]]).slice(0, 12), sigSoftN: cmp.soft.length, sigItems: sd.E.size,
      window: sc.W ? [+sc.W[0].toFixed(2), +sc.W[1].toFixed(2)] : null, unsupported: sc.unsupported,
    };
  }

  const API = { cropTikz, cropRatio, snapAngle, parseScene, toCm, featuresOf, signature, sigCompare, classify, penalties, labelPenalty, prepare, optimize, landscape, TUNE, rng32, segDist, lineDist, segCross, summarize, describe, describeHard, mainPoly, baseAngle, orientPenalty, vnames };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.PoseOpt = API;
})(typeof window !== 'undefined' ? window : this);
