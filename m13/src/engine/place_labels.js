/* place_labels.js — bộ tự đặt nhãn điểm, MÔ HÌNH v2 (hộp MỰC thật + đặt nhãn đúng toạ độ). Port NGUYÊN VĂN từ place_labels2() trong labplace2.py.
 *
 * Dùng được cả trong trình duyệt (window.placeLabels) lẫn Node (module.exports).
 * Đã kiểm: cho kết quả TRÙNG HỆT bản Python trên cảnh thật + cảnh ngẫu nhiên (xem test_place_labels.js).
 *
 *   const {ang, far, pos, cost} = placeLabels(pts, segs, circs, fixed, ux, {metrics, r0});
 *     pts   : mảng [tên, x, y, nhãn, gócBanĐầu]   (x,y theo đơn vị toán; nhãn là chuỗi LaTeX như "$A'$")
 *             — liệt kê CẢ điểm không có nhãn (nhãn "$x$") vì chúng vẫn là chướng ngại
 *     segs  : mảng [[x1,y1],[x2,y2]]               (mọi nét thẳng: đoạn, cạnh đa giác, đường nét đứt, DẤU GÓC VUÔNG, vạch nhỏ...)
 *     circs : mảng [[cx,cy], r]                    (đường tròn, theo đơn vị toán)
 *     fixed : mảng tên điểm đã được người dùng/AI chỉ định hướng nhãn (không tự đặt lại, vẫn là chướng ngại)
 *     ux    : số cm cho một đơn vị toán            (mọi tính toán va chạm đo bằng cm)
 *     metrics: {nhãn: [cx, cy, rộng, cao]} số đo MỰC thật (cm) của nhãn: (cx,cy) = tâm mực so với điểm đặt nút anchor=center.
 *              Lấy bằng label_metrics.py (XeLaTeX) hoặc, trong web, bằng KaTeX/canvas.measureText. Thiếu thì dùng ước lượng.
 *     r0    : khoảng cách tối thiểu (cm) từ TÂM chấm tới hộp mực của nhãn (mặc định 0.15 = bán kính chấm 0.04 + khe ~0.11).
 *   Trả về: ang[tên] = hướng nhãn (độ, 0 = phải, 90 = trên, ngược chiều kim đồng hồ), far[tên] = khoảng đẩy thêm (cm: 0, 0.12, 0.25),
 *           pos[tên] = [dx, dy] cm: TÂM MỰC của nhãn so với chấm — vẽ nút nhãn tại chấm + pos − (cx,cy)/ux,
 *           cost[tên] = chi phí cuối (0 = rất tốt; ≥ 40 còn chạm nét; ≥ 600 đè chấm khác; ≥ 1500 đè nhãn khác).
 */
(function (root) {
  'use strict';
  const RAD = Math.PI / 180;               // phải là PI/180 rồi nhân (giống math.radians của Python) để trùng từng bit
  const SLACK = 0.01, R0 = 0.15, EXTRA = [0.0, 0.12, 0.25], EXTRA_COST = { 0: 0, 0.12: 8, 0.25: 24 };

  function inkFallback(lab) {              // = ink_fallback() của labplace2.py
    const core = lab.replace(/^\$+|\$+$/g, '').replace(/\\[A-Za-z]+/g, 'x');
    const subs = (core.match(/_\{?[^}]*\}?/g) || []).length;
    const letters = core.replace(/_\{?[^}]*\}?/g, '').replace(/'/g, '').replace(/\{/g, '').replace(/\}/g, '').length;
    const primes = (core.match(/'/g) || []).length;
    return [0.0, 0.0, 0.27 * Math.max(letters, 1) + 0.12 * subs + 0.08 * primes, 0.25 + (subs > 0 ? 0.05 : 0)];
  }

  function boxCentre(th, hw, hh, r) {      // tâm hộp [±hw, ±hh] trên tia góc th sao cho khoảng cách gốc→hộp đúng bằng r (chia đôi 40 lần)
    const c = Math.cos(th * RAD), s = Math.sin(th * RAD);
    const dist = t => Math.hypot(Math.max(Math.abs(t * c) - hw, 0.0), Math.max(Math.abs(t * s) - hh, 0.0));
    let lo = 0.0, hi = r + hw + hh + 0.5;
    for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (dist(mid) < r) lo = mid; else hi = mid; }
    return [hi * c, hi * s];
  }

  function segBoxHit(a, b, cx, cy, hw, hh, pad) {   // = _seg_box_hit (lấy mẫu dọc đoạn, bước ~0.03 cm)
    const n = Math.max(2, Math.trunc(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.03));
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t;
      if (Math.abs(x - cx) <= hw + pad && Math.abs(y - cy) <= hh + pad) return true;
    }
    return false;
  }

  function placeLabels(ptsIn, segsIn, circsIn, fixedIn, ux, opts) {
    const metrics = (opts && opts.metrics) || {}, r0 = (opts && opts.r0) || R0;
    const names = ptsIn.map(p => p[0]);
    const info = new Map(ptsIn.map(p => [p[0], { x: p[1], y: p[2], lab: p[3], th0: p[4] }]));
    const P = new Map(ptsIn.map(p => [p[0], [p[1] * ux, p[2] * ux]]));
    const S = segsIn.map(([a, b]) => [[a[0] * ux, a[1] * ux], [b[0] * ux, b[1] * ux]]);
    const C = circsIn.map(([c, r]) => [[c[0] * ux, c[1] * ux], r * ux]);
    const fixed = new Set(fixedIn);
    const noLab = new Set(ptsIn.filter(p => !p[3]).map(p => p[0]));   // nhãn rỗng "" = điểm KHÔNG có nhãn: chỉ là chướng ngại (v3.1)
    const half = new Map(names.map(k => { if (noLab.has(k)) return [k, [0, 0]]; const m = metrics[info.get(k).lab] || inkFallback(info.get(k).lab); return [k, [m[2] / 2 + SLACK, m[3] / 2 + SLACK]]; }));
    const placed = new Map();              // tên -> [cx, cy, hw, hh]
    ((opts && opts.boxes) || []).forEach((b, i) => placed.set('#box' + i, [b[0], b[1], b[2], b[3]]));   // hộp chữ rời (số đo, góc...) đã đặt sẵn: chướng ngại, toạ độ cm (v3.1)
    const crowd = k => names.reduce((s, j) => s + (j !== k && Math.hypot(P.get(j)[0] - P.get(k)[0], P.get(j)[1] - P.get(k)[1]) < 1.2 ? 1 : 0), 0);
    const order = names.filter(k => !noLab.has(k)).map((k, i) => [k, i, -crowd(k)]).sort((u, v) => (u[2] - v[2]) || (u[1] - v[1])).map(u => u[0]);
    const ang = {}, far = {}, pos = {}, cost = {};
    const centre = (k, th, e) => { const [hw, hh] = half.get(k), [dx, dy] = boxCentre(th, hw, hh, r0 + e); const pk = P.get(k); return [pk[0] + dx, pk[1] + dy, dx, dy]; };
    for (const k of names) if (fixed.has(k) && !noLab.has(k)) {
      ang[k] = info.get(k).th0; far[k] = 0.0;
      const [cx, cy, dx, dy] = centre(k, ang[k], 0.0);
      placed.set(k, [cx, cy, half.get(k)[0], half.get(k)[1]]); pos[k] = [dx, dy];
    }
    for (const k of order) {
      if (fixed.has(k)) continue;
      const [hw, hh] = half.get(k), pk = P.get(k);
      let best = info.get(k).th0, bc = 1e18, bex = 0.0;
      for (const ex of EXTRA) for (let th = 0; th < 360; th += 15) {
        const [cx, cy] = centre(k, th, ex);
        let cst = 0.4 * Math.abs((((th - 45) + 180) % 360 + 360) % 360 - 180) / 180 + EXTRA_COST[ex];
        for (const [a, b] of S) {
          if (Math.hypot(a[0] - pk[0], a[1] - pk[1]) < 1e-6 || Math.hypot(b[0] - pk[0], b[1] - pk[1]) < 1e-6) {
            if (segBoxHit(a, b, cx, cy, hw, hh, 0.0)) cst += 40;
          } else if (segBoxHit(a, b, cx, cy, hw, hh, 0.03)) cst += 40;
          else if (segBoxHit(a, b, cx, cy, hw, hh, 0.10)) cst += 4;
        }
        for (const [c, r] of C) {
          const own = Math.abs(Math.hypot(pk[0] - c[0], pk[1] - c[1]) - r) < 1e-3;
          const pad = own ? -0.02 : 0.03;
          const n = Math.max(24, Math.trunc(2 * Math.PI * r / 0.05));
          let hit = 0;
          for (let i = 0; i < n; i++) {
            const x = c[0] + r * Math.cos(2 * Math.PI * i / n), y = c[1] + r * Math.sin(2 * Math.PI * i / n);
            if (Math.abs(x - cx) <= hw + pad && Math.abs(y - cy) <= hh + pad) { hit = 1; break; }
          }
          cst += 40 * hit;
        }
        const dself = Math.hypot(cx - pk[0], cy - pk[1]);
        for (const [j, q] of P) {
          if (j === k) continue;
          if (Math.abs(q[0] - cx) <= hw + 0.09 && Math.abs(q[1] - cy) <= hh + 0.09) cst += 600;   // đè lên chấm điểm khác
          const dq = Math.hypot(cx - q[0], cy - q[1]);
          if (dq < dself * 1.0 + 0.05) cst += 70;        // có chấm khác gần nhãn hơn chấm của nó: dễ đọc nhầm
          else if (dq < dself * 1.5) cst += 12;
        }
        for (const [, [qx, qy, qw, qh]] of placed) {
          const ox = hw + qw - Math.abs(cx - qx), oy = hh + qh - Math.abs(cy - qy);
          if (ox > -0.05 && oy > -0.05) cst += 1500;      // đè lên nhãn khác
        }
        if (cst < bc) { bc = cst; best = th; bex = ex; }
      }
      const [cx, cy, dx, dy] = centre(k, best, bex);
      ang[k] = best; far[k] = bex; pos[k] = [dx, dy]; cost[k] = bc; placed.set(k, [cx, cy, hw, hh]);
    }
    return { ang, far, pos, cost };
  }

  placeLabels.inkFallback = inkFallback; placeLabels.boxCentre = boxCentre;
  if (typeof module !== 'undefined' && module.exports) module.exports = { placeLabels, inkFallback, boxCentre };
  else root.placeLabels = placeLabels;
})(typeof window !== 'undefined' ? window : this);
