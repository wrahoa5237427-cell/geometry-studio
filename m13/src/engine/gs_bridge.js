/* gs_bridge.js — CẦU NỐI giữa cảnh của Geometry Studio (objs, TZ, tikz2, recompute...) và lõi engine (GSCore + PoseOpt).
 * Chạy sau app.js/features.js (cùng phạm vi toàn cục) nên gọi thẳng objs, TZ, recompute, tikz2... như chính web.
 *
 * Nguyên tắc AN TOÀN (đề của thầy: "tính chất và nét lấy theo đề, thế hình đẹp nhất mà KHÔNG đổi tính chất"):
 *   1. Tham số tự do của cảnh = toạ độ điểm tự do (P), vị trí điểm trên đường (On), bán kính gõ số (CircR).
 *   2. Mỗi tham số được "lắc" riêng 3% cỡ hình; nếu làm hỏng một quan hệ đang đúng chính xác (thuộc nét/đường tròn,
 *      thẳng hàng, song song, vuông góc, bằng nhau, tiếp xúc, đường kính) thì tham số đó bị GHIM, không bao giờ đổi.
 *      => điểm gõ bằng toạ độ mà tạo vuông góc/cân/hình chữ nhật... vẫn giữ nguyên tính chất.
 *   3. Cảnh dựng bằng lệnh (trung điểm, chân đường cao, giao điểm, tiếp tuyến...) giữ tính chất theo cách dựng.
 *   4. Cấu trúc (thứ tự, cắt nhau, loại góc của đa giác chính, thứ tự điểm trên đường tròn) do PoseOpt giữ cứng.
 *   5. Mọi phương án đều được KIỂM LẠI trên hình thật: phương án làm hỏng quan hệ được bảo vệ bị loại.
 *   6. Mọi thử nghiệm đổi tham số đều được HOÀN LẠI (restore) — chỉ "Áp dụng" mới ghi vào cảnh, qua commit() nên Ctrl+Z hoàn tác được.
 */
(function (root) {
  'use strict';
  const GE = root.GSEngine = root.GSEngine || {};
  const Core = () => root.GSCore, PO = () => root.PoseOpt, Met = () => root.GSMetrics;
  const ORIG = (GE.ORIG = GE.ORIG || {});          // hàm gốc của web (lưu trước khi bọc)
  const GRAPH_T = new Set(['Fn', 'Curve', 'Ineq', 'Impl', 'FCalc', 'FPt', 'TanF']);
  const TOL = 3e-4, TOLANG = 0.08, TOLEQ = 2e-4;
  const PHI = { id: 'phi', lo: -Math.PI, hi: Math.PI, ref: 0, kind: 'rot' };

  /* ------------------------------------------------------------------ nhường giao diện + huỷ + tiến độ */
  let _ch = null; const _q = [];
  function yieldUI() {
    if (typeof MessageChannel === 'undefined') return new Promise(r => setTimeout(r, 0));
    if (!_ch) { _ch = new MessageChannel(); _ch.port1.onmessage = () => { const r = _q.shift(); if (r) r(); }; }
    return new Promise(r => { _q.push(r); _ch.port2.postMessage(0); });
  }
  GE.yieldUI = yieldUI;
  function makeHooks(onProgress, token, expected) {
    let n = 0, last = performance.now();
    return {
      cancelled: () => !!(token && token.cancel),
      async tick() {
        n++;
        const t = performance.now();
        if (t - last > 28) { if (onProgress) onProgress(Math.min(0.97, n / Math.max(1, expected)), n); await yieldUI(); last = performance.now(); }
      },
      count: () => n,
    };
  }

  /* ------------------------------------------------------------------ điều kiện dùng engine */
  const planeOK = () => typeof GS_CUR === 'undefined' || GS_CUR === 'plane';
  const hasGraph = () => objs.some(o => GRAPH_T.has(o.t) && o.s && o.s.sh !== 0);
  const on = v => v == null ? true : !!+v;               // cờ cài đặt: chưa đặt = bật
  GE.labOK = () => planeOK() && !TZ.axes && !hasGraph();
  /* Điều kiện dùng engine, từng cái một (✓/✗). supported() trả cái đầu tiên chưa đạt; hộp "Thế hình đẹp" liệt kê cả bốn kèm nút sửa.
   * Lưu ý: "hệ trục" ở đây là tuỳ chọn của HÌNH XUẤT (hộp Xuất hình sang LaTeX → Hệ trục và lưới → Vẽ hệ trục), không phải hệ trục trên trang vẽ. */
  const axState = () => (typeof G !== 'undefined' && G.axes) ? 'đang bật' : 'đang tắt';
  GE.checks = function () {
    const pl = planeOK();
    const pts = objs.some(o => isP(o) && o.v && o.s.sh !== 0);
    const g = objs.find(o => GRAPH_T.has(o.t) && o.s && o.s.sh !== 0);
    const ax = !!TZ.axes, win = TZ.win === 'custom' || TZ.win === 'view';
    return [
      { k: 'plane', ok: pl, label: 'Đang ở mục “Phẳng và đồ thị”', bad: 'Engine dùng cho hình phẳng (mục "Mặt phẳng").' },
      { k: 'pts', ok: !pl || pts, label: 'Trang có điểm để dựng hình', bad: 'Chưa có điểm nào để dựng hình.' },
      { k: 'graph', ok: !g, label: 'Không có đồ thị hàm số trên trang', bad: g ? 'Cảnh có đồ thị hàm số (' + (g.n || g.t) + '): engine chỉ xử lý hình hình học thuần tuý.' : '' },
      { k: 'axes', ok: !ax, label: 'Hình xuất ra không vẽ hệ trục toạ độ',
        bad: (g && !TZ._axSet)
          ? 'Hình xuất ra đang vẽ hệ trục vì trên trang có đồ thị (trục tự theo hình, độc lập với trục trên trang vẽ: ' + axState() + '). Ẩn hoặc xoá đồ thị thì trục này tự tắt.'
          : 'Hình xuất ra đang vẽ hệ trục: tuỳ chọn “Vẽ hệ trục” trong hộp Xuất hình sang LaTeX (mục Hệ trục và lưới), độc lập với trục trên trang vẽ (' + axState() + '). Engine chỉ xử lý hình hình học thuần tuý.',
        fix: (g && !TZ._axSet) ? null : { label: 'Tắt hệ trục của hình xuất', run() { TZ.axes = 0; TZ._axSet = 1; try { tzSave(); } catch (e) { /* bỏ qua */ } } } },
      { k: 'win', ok: !win, label: 'Khung cắt hình của hình xuất ở “Tự động”',
        bad: 'Khung cắt hình đang đặt tay (“Cửa sổ nhìn”): đổi về Tự động để engine tính cỡ hình.',
        fix: { label: 'Đặt Cửa sổ nhìn về Tự động', run() { TZ.win = 'auto'; try { tzSave(); } catch (e) { /* bỏ qua */ } } } },
    ];
  };
  GE.supported = function () {
    const c = GE.checks().find(x => !x.ok);
    return c ? { ok: false, why: c.bad, code: c.k, fix: c.fix, fixLabel: c.fix && c.fix.label } : { ok: true };
  };
  GE.applyFix = function (code) {
    const c = GE.checks().find(x => x.k === code && !x.ok && x.fix);
    if (!c) return false;
    c.fix.run(); return true;
  };

  /* ------------------------------------------------------------------ cỡ chữ, khung đặt hình, TikZ dùng cho đo */
  function evalOp(size) {
    return Object.assign({}, TZ, { mode: 'max', size, wrap: 'tikz', prec: 6, fit: false, axes: 0, grid: 'none', win: 'auto' });
  }
  GE.evalOp = evalOp;
  GE.fontInfo = function () {
    const op = evalOp(6), fn = tzFont(op, 1);
    return { name: fn, pt: TZ_NAMED[fn] };
  };
  function fontPtOf(opN) {
    try { const b = cbox(opN), u = tzUnit(opN, b), K = tzK(opN, b, u); return TZ_NAMED[tzFont(opN, K)]; }
    catch (e) { return TZ_NAMED[tzFont(opN, 1)] || 10.95; }
  }
  GE.slot = function (place, w) {
    const pl = place || TZ.place || 'center';
    return Core().slotFor(pl, pl === 'side' ? (+(w != null ? w : TZ.slotW) || 8) : 0, 0);
  };
  const winBox = () => tzWindow({ win: 'auto', axes: 0 });
  function capSize(size, slot) {
    const b = winBox(), w = b.x1 - b.x0, h = b.y1 - b.y0, m = Math.max(w, h);
    if (!(m > 0) || !(w > 0) || !(h > 0)) return size;
    return Math.min(size, (slot.capw - 0.7) * m / w, (slot.caph - 0.7) * m / h);
  }
  GE.capSize = capSize;
  function estG0() {
    const n = objs.filter(o => isP(o) && o.v && o.s.sh !== 0 && lab(o)).length;
    return n <= 10 ? 5.8 : (n >= 12 ? 8.5 : 7.2);          // cỡ "tự nhiên" thay thế (web không có cỡ cm gốc); hiệu chuẩn trên 145 kết quả
  }
  function featOf(tikz) {
    const P = PO();
    try { const sc = P.toCm(P.parseScene(tikz)), fv = P.featuresOf(sc, true); return { sc, fv }; } catch (e) { return null; }
  }
  const nameS = (sc, s) => {
    const q = sc.S[s];
    const a = sc.P.find(p => Math.hypot(p.x - q.ax, p.y - q.ay) < 2e-3), b = sc.P.find(p => Math.hypot(p.x - q.bx, p.y - q.by) < 2e-3);
    return (a ? a.n : '·') + (b ? b.n : '·');
  };

  /* ------------------------------------------------------------------ tham số của cảnh */
  function collectParams() {
    const ps = [];
    for (const o of objs) {
      const nm = o.n || ('#' + o.id);
      if (o.t === 'P') {
        for (const i of [0, 1]) if (typeof o.a[i] === 'number' && isFinite(o.a[i])) ps.push({ id: nm + (i ? '.y' : '.x'), name: nm, o, i, kind: 'xy', ref: o.a[i] });
      } else if (o.t === 'On') {
        const h = byId(o.a[0]);
        if (h && h.v && typeof o.a[1] === 'number' && (isL(h) || isC(h)) && h.t !== 'ALine' && h.t !== 'TanF') ps.push({ id: nm + '.t', name: nm, o, i: 1, kind: isC(h) ? 'ang' : 't', host: h, ref: o.a[1] });
      } else if (o.t === 'CircR' && typeof o.a[1] === 'number' && o.a[1] > 0) {
        ps.push({ id: nm + '.r', name: nm, o, i: 1, kind: 'r', ref: o.a[1] });
      }
    }
    return ps;
  }
  function domainOf(p, G0s) {
    const R = 0.5 * G0s;
    if (p.kind === 'xy') return [p.ref - R, p.ref + R];
    if (p.kind === 'ang') return [p.ref - Math.PI, p.ref + Math.PI];
    if (p.kind === 'r') { const d = 0.35 * Math.max(Math.abs(p.ref), 1); return [Math.max(0.05, p.ref - d), p.ref + d]; }
    const l = p.host.v, dl = (l.d ? Math.hypot(l.d[0], l.d[1]) : 1) || 1, span = 0.6 * G0s / dl;       // kind 't': tham số theo vectơ chỉ phương
    if (isFinite(l.lo) && isFinite(l.hi)) return [Math.min(0.03, p.ref), Math.max(0.97, p.ref)];
    if (isFinite(l.lo)) return [Math.min(0.03, p.ref), p.ref + span];
    return [p.ref - span, p.ref + span];
  }
  function sceneExtent() {
    let x0 = 1e18, x1 = -1e18, y0 = 1e18, y1 = -1e18, n = 0;
    for (const o of objs) if (isP(o) && o.v && o.s.sh !== 0 && isFinite(o.v[0]) && isFinite(o.v[1])) { x0 = Math.min(x0, o.v[0]); x1 = Math.max(x1, o.v[0]); y0 = Math.min(y0, o.v[1]); y1 = Math.max(y1, o.v[1]); n++; }
    return n ? Math.max(x1 - x0, y1 - y0, 1e-6) : 1;
  }
  function mainPolygon() {
    let best = null, ba = -1;
    for (const o of objs) {
      if (o.t !== 'Poly' || o.s.sh === 0 || !Array.isArray(o.v) || o.v.length < 3) continue;
      const names = o.a.map(id => { const q = byId(id); return q && q.n; });
      if (names.some(n => !n)) continue;
      let a = 0; for (let i = 0; i < o.v.length; i++) { const p = o.v[i], q = o.v[(i + 1) % o.v.length]; a += p[0] * q[1] - q[0] * p[1]; }
      a = Math.abs(a) / 2; if (a > ba) { ba = a; best = names; }
    }
    return best;
  }
  function markList() {
    const out = [], g = angGeo(1);
    for (const o of objs) {
      if (o.t !== 'Ang' || o.s.sh === 0 || !o.v || isRightAng(o)) continue;
      const a = byId(o.a[0]), v = byId(o.a[1]), b = byId(o.a[2]);
      if (a && v && b && a.n && v.n && b.n) out.push({ v: v.n, a: a.n, b: b.n, r: g.R + (Math.max(1, +o.s.ar || 1) - 1) * g.sp });
    }
    return out;
  }

  /* ------------------------------------------------------------------ SỐ ĐO ĐANG HIỆN TRÊN HÌNH (góc, độ dài, diện tích, hệ số góc): coi là giả thiết của đề → giữ nguyên */
  const MEAS_T = ['Ang', 'Len', 'Area', 'Slope'];
  const measDec = () => (typeof G !== 'undefined' && G && G.dec != null ? +G.dec : 2);
  const measTol = () => 0.4 * Math.pow(10, -measDec());           // chưa tới nửa đơn vị hiển thị (0,004 với 2 chữ số): chữ hiện trên hình không đổi
  function measVal(o) { try { if (!o.v) return NaN; return o.t === 'Ang' ? o.v.th * 180 / Math.PI : o.t === 'Len' ? o.v.d : +o.v.val; } catch (e) { return NaN; } }
  const pnm = id => { const q = byId(id); return q && q.n ? q.n : '?'; };
  function measName(o) {
    if (o.t === 'Ang') return 'góc ' + pnm(o.a[0]) + pnm(o.a[1]) + pnm(o.a[2]);
    if (o.t === 'Len') return 'độ dài ' + pnm(o.a[0]) + pnm(o.a[1]);
    if (o.t === 'Area') { const pl = byId(o.a[0]); return 'diện tích ' + (pl && Array.isArray(pl.a) ? pl.a.map(pnm).join('') : (pl && pl.n) || '?'); }
    return 'hệ số góc ' + pnm(o.a[0]);
  }
  const fmtMeas = (o, v) => v.toFixed(measDec()).replace('.', ',') + (o.t === 'Ang' ? '°' : '');
  function measuresOf() {
    const out = [];
    for (const o of objs) {
      if (!MEAS_T.includes(o.t) || !o.s || o.s.sh === 0) continue;
      const v = measVal(o); if (!isFinite(v)) continue;
      out.push({ o, val0: v, text: measName(o) + ' = ' + fmtMeas(o, v) });
    }
    return out;
  }
  const readMeas = ms => ms.map(m => measVal(m.o));
  function measBroken(ms, vals) { const tol = measTol(); for (let i = 0; i < ms.length; i++) if (!isFinite(vals[i]) || Math.abs(vals[i] - ms[i].val0) > tol) return i; return -1; }
  GE.measuresOf = () => measuresOf().map(m => m.text);

  /* ------------------------------------------------------------------ quan hệ được bảo vệ */
  function protectedOf(fv) {
    const out = [];
    fv.meta.forEach((mt, k) => {
      const v = fv.vals[k];
      if (['ps', 'pc', 'col', 'cs', 'cc', 'cd'].includes(mt.t)) { if (Math.abs(v) <= TOL) out.push({ k, cls: 'zero' }); }
      else if (mt.t === 'eq') { if (Math.abs(v) <= TOLEQ) out.push({ k, cls: 'zero' }); }
      else if (mt.t === 'ca' || mt.t === 'cca') { if (Math.abs(v) <= TOLANG) out.push({ k, cls: 'zero' }); }
      else if (mt.t === 'sa') { if (Math.abs(v) <= TOLANG) out.push({ k, cls: 'zero' }); else if (Math.abs(v - 90) <= TOLANG) out.push({ k, cls: 'perp' }); }
      else if (mt.t === 'ang') { if (Math.abs(v - 90) <= TOLANG) out.push({ k, cls: 'perp' }); }
    });
    return out;
  }
  function brokenRel(f, f0, prot) {                    // chỉ số quan hệ bảo vệ bị phá trong hình f (so với gốc f0), hoặc -1
    if (!f || f.fv.meta.length !== f0.fv.meta.length) return -2;
    for (const { k, cls } of prot) {
      const v = f.fv.vals[k], mt = f0.fv.meta[k];
      const broke = (mt.t === 'sa' || mt.t === 'ang') ? (cls === 'perp' ? Math.abs(v - 90) > TOLANG : Math.abs(v) > TOLANG)
        : (mt.t === 'ca' || mt.t === 'cca') ? Math.abs(v) > TOLANG
        : Math.abs(v) > (mt.t === 'eq' ? TOLEQ : TOL);
      if (broke) return k;
    }
    return -1;
  }
  function relText(sc, mt, cls) {
    const pn = i => (sc.P[i] ? sc.P[i].n : '?');
    switch (mt.t) {
      case 'ps': return 'chấm ' + pn(mt.i) + ' nằm trên nét ' + nameS(sc, mt.s);
      case 'pc': return 'chấm ' + pn(mt.i) + ' nằm trên đường tròn';
      case 'col': return 'ba chấm ' + pn(mt.i) + pn(mt.j) + pn(mt.k) + ' thẳng hàng';
      case 'sa': return cls === 'perp' ? 'nét ' + nameS(sc, mt.s) + ' vuông góc nét ' + nameS(sc, mt.u) : 'nét ' + nameS(sc, mt.s) + ' song song nét ' + nameS(sc, mt.u);
      case 'ang': return 'góc vuông của đa giác';
      case 'eq': return 'nét ' + nameS(sc, mt.s) + ' bằng nét ' + nameS(sc, mt.u);
      case 'cs': return 'nét ' + nameS(sc, mt.s) + ' tiếp xúc đường tròn';
      case 'cc': return 'hai đường tròn tiếp xúc';
      case 'ca': case 'cca': return 'đường tròn tiếp xúc/trực giao';
      case 'cd': return 'nét ' + nameS(sc, mt.s) + ' đi qua tâm đường tròn';
      default: return 'quan hệ ' + mt.t;
    }
  }

  /* ------------------------------------------------------------------ MÔ HÌNH: tham số + dựng TikZ + khôi phục */
  GE.prepare = async function (opt) {
    opt = opt || {};
    const sup = GE.supported(); if (!sup.ok) throw new Error(sup.why);
    const C = Core(), slot = opt.slot || GE.slot();
    const saved = objs.filter(o => o.t === 'P' || o.t === 'On' || o.t === 'CircR' || o.t === 'Txt').map(o => [o, o.a.slice()]);
    const params = collectParams(), G0s = sceneExtent();
    const model = { params, saved, G0s, slot, free: [], rotOK: false, pins: [], gauge: null, notes: [] };
    const restore = () => { for (const [o, a] of saved) for (let i = 0; i < a.length; i++) o.a[i] = a[i]; recompute(); };
    model.restore = restore;
    params.forEach(p => { const d = domainOf(p, G0s); p.lo = d[0]; p.hi = d[1]; p.range = Math.max(1e-9, p.hi - p.lo); });
    // quay quanh trọng tâm các điểm P: mọi P, Txt quay cứng; góc On trên đường tròn cộng thêm φ
    const rotPts = objs.filter(o => o.t === 'P' || o.t === 'Txt');
    let cx = 0, cy = 0; const nP = objs.filter(o => o.t === 'P' && typeof o.a[0] === 'number' && typeof o.a[1] === 'number');
    nP.forEach(o => { cx += o.a[0]; cy += o.a[1]; }); cx /= nP.length || 1; cy /= nP.length || 1;
    const rotAng = params.filter(p => p.kind === 'ang');
    const refAll = params.map(p => p.ref);
    model.refAll = refAll;
    model.setAll = (vals, phi) => {
      for (const [o, a] of saved) for (let i = 0; i < a.length; i++) o.a[i] = a[i];
      params.forEach((p, j) => { p.o.a[p.i] = vals[j]; });
      if (phi) {
        const cs = Math.cos(phi), sn = Math.sin(phi);
        for (const o of rotPts) { if (typeof o.a[0] !== 'number' || typeof o.a[1] !== 'number') continue; const x = o.a[0] - cx, y = o.a[1] - cy; o.a[0] = cx + x * cs - y * sn; o.a[1] = cy + x * sn + y * cs; }
        for (const p of rotAng) p.o.a[1] += phi;
      }
      recompute();
    };
    model.tikzRaw = (size, sl) => ORIG.tikz2(evalOp(capSize(size, sl || slot)));
    const size0 = opt.size0 || C.sizeGrid(estG0(), slot).size0;
    model.size0 = size0;
    // ---- 1. TikZ gốc và nhãn
    let tk0 = null;
    try { model.setAll(refAll, 0); tk0 = model.tikzRaw(size0); } finally { restore(); }
    const f0 = featOf(tk0);
    if (!f0 || f0.sc.P.length < 2) throw new Error('Engine không đọc được hình này (cần ít nhất hai điểm có tên).');
    model.f0 = f0; model.tk0 = tk0;
    { // điểm trùng/quá sát nhau (< 2,2 mm ở cỡ thăm dò) thì engine không đo được hình
      let dm = 1e9, pa = null, pb = null;
      for (let i = 0; i < f0.sc.P.length; i++) for (let j = i + 1; j < f0.sc.P.length; j++) { const d = Math.hypot(f0.sc.P[i].x - f0.sc.P[j].x, f0.sc.P[i].y - f0.sc.P[j].y); if (d < dm) { dm = d; pa = f0.sc.P[i].n; pb = f0.sc.P[j].n; } }
      if (dm < 0.22) throw new Error('Hai điểm ' + pa + ' và ' + pb + (dm < 0.02 ? ' trùng nhau' : ' quá sát nhau') + ': hãy kéo chúng ra xa nhau rồi thử lại.');
    }
    const fi = GE.fontInfo();
    const labels = f0.sc.P.map(p => p.lab).filter(Boolean);
    const lm = Met().forLabels(labels, fi.pt);
    model.labelMetrics = lm.metrics; model.unknownLabels = lm.unknown; model.fpt = fi.pt; model.fontName = fi.name;
    model.unsupported = (f0.sc.unsupported || []).filter(s => /plot|ellipse|parabola/.test(s)).length;
    // ---- 2. xoay được không? (mọi điểm/đường tròn phải quay cứng theo)
    try {
      const th = 0.4, cs = Math.cos(th), sn = Math.sin(th), tol = 1e-6 * (1 + G0s);
      model.setAll(refAll, 0);
      const before = objs.filter(o => o.v && isP(o)).map(o => [o, o.v.slice()]);
      const cc = objs.filter(o => o.v && isC(o) && o.v.c).map(o => [o, o.v.c.slice(), o.v.r]);
      model.setAll(refAll, th);
      let okR = !objs.some(o => o.t === 'ALine' || o.t === 'Slope' || o.t === 'SL');
      for (const [o, v] of before) {
        if (!o.v) { okR = false; break; }
        const x = v[0] - cx, y = v[1] - cy;
        if (Math.hypot(o.v[0] - (cx + x * cs - y * sn), o.v[1] - (cy + x * sn + y * cs)) > tol) { okR = false; break; }
      }
      if (okR) for (const [o, c, r] of cc) {
        if (!o.v || !o.v.c) { okR = false; break; }
        const x = c[0] - cx, y = c[1] - cy;
        if (Math.hypot(o.v.c[0] - (cx + x * cs - y * sn), o.v.c[1] - (cy + x * sn + y * cs)) > tol || Math.abs(o.v.r - r) > tol) { okR = false; break; }
      }
      model.rotOK = okR;
    } catch (e) { model.rotOK = false; } finally { restore(); }
    if (!model.rotOK) model.notes.push('Hình có đối tượng phụ thuộc hệ trục/toạ độ tuyệt đối nên không xoay được; chỉ chọn cỡ hình và đặt nhãn.');
    // ---- 3. GHIM tham số làm hỏng quan hệ đang đúng chính xác (và số đo đang hiện trên hình)
    const prot = protectedOf(f0.fv);
    model.prot = prot;
    const meas = measuresOf(); model.meas = meas;
    try {
      for (let j = 0; j < params.length && (prot.length || meas.length); j++) {
        const p = params[j];
        let d = 0.03 * p.range; if (p.ref + d > p.hi) d = -d;
        const x = refAll.slice(); x[j] = p.ref + d;
        let tk = null, mv = null;
        try { model.setAll(x, 0); if (prot.length) tk = model.tikzRaw(size0); if (meas.length) mv = readMeas(meas); } finally { restore(); }
        if (prot.length) {
          const f = featOf(tk), k = brokenRel(f, f0, prot);
          if (k >= 0) { const cls = prot.find(q => q.k === k).cls; p.pinned = relText(f0.sc, f0.fv.meta[k], cls); }
          else if (k === -2) p.pinned = 'đổi tham số này làm hình đổi cấu trúc (xuất hiện/mất nét)';
        }
        if (mv) { const i = measBroken(meas, mv); if (i >= 0) p.pinnedM = 'giữ nguyên số đo đang hiện: ' + meas[i].text; }
        if (j % 4 === 3) await yieldUI();
      }
    } finally { restore(); }
    return model;
  };

  // chọn tham số tự do cuối cùng: ghim theo quan hệ (đã dò) + điểm người dùng giữ cố định + cố định hệ quy chiếu khi không có ghim nào
  GE.finalize = function (model, o) {
    o = o || {};
    const params = model.params, fixed = new Set(o.fixedNames || []);
    const keepM = o.keepMeasures !== false && !!(model.meas && model.meas.length);
    model.keepM = keepM;
    params.forEach(p => { p.free = false; p.gauge = false; p.fixedBy = null; p.pinX = p.pinned || (keepM && p.pinnedM) || null; });
    params.forEach(p => { if (!p.pinX && fixed.has(p.name)) p.fixedBy = 'bạn chọn giữ nguyên điểm này'; });
    model.gauge = null;
    if (!params.some(p => p.pinX || p.fixedBy) && o.shape !== false) {
      const pref = o.pairNames || [], pts = [...new Set(params.filter(p => p.kind === 'xy').map(p => p.name))];
      pts.sort((a, b) => (pref.includes(b) ? 1 : 0) - (pref.includes(a) ? 1 : 0));
      if (pts.length >= 3) { const g = new Set(pts.slice(0, 2)); params.forEach(p => { if (p.kind === 'xy' && g.has(p.name)) p.gauge = true; }); model.gauge = [...g]; }
    }
    model.free = o.shape === false ? [] : params.filter(p => !p.pinX && !p.fixedBy && !p.gauge);
    model.free.forEach(p => { p.free = true; });
    model.pins = params.filter(p => p.pinX || p.fixedBy).map(p => ({ id: p.id, name: p.name, why: p.pinX || p.fixedBy }));
    model.tikzAt = (x, size, sl) => {
      const k = model.free.length, phi = x.length > k ? x[k] : 0, G = x.length > k + 1 ? x[k + 1] : size;
      const vals = model.refAll.slice(); model.free.forEach((p, i) => { vals[params.indexOf(p)] = x[i]; });
      model.setAll(vals, phi);
      return model.tikzRaw(G, sl);
    };
    return model;
  };
  // tóm tắt theo TÊN điểm để hiện lên giao diện
  GE.describeModel = function (model) {
    const by = new Map();
    for (const p of model.params) {
      let e = by.get(p.name); if (!e) { e = { name: p.name, n: 0, free: 0, why: [], gauge: false }; by.set(p.name, e); }
      e.n++; if (p.free) e.free++; if (p.pinX) e.why.push(p.pinX); else if (p.fixedBy) e.why.push(p.fixedBy); if (p.gauge) e.gauge = true;
    }
    return [...by.values()].map(e => Object.assign(e, { why: [...new Set(e.why)] }));
  };

  /* ------------------------------------------------------------------ cấu hình PoseOpt */
  const freeSpec = p => ({ id: p.id, lo: p.lo, hi: p.hi, ref: p.ref, kind: 'pt' });
  function poseCfg(model, o) {
    const free = model.free.map(freeSpec);
    const cfg = { free, tune: { fid: o.fid == null ? 60 : o.fid }, labelMetrics: model.labelMetrics, keepAcc: true, noPhantom: true, near: [], marks: markList() };
    const poly = mainPolygon() || [], pair = o.pair || [];
    if (o.freeRotate) { cfg.literal = poly.length ? poly.slice() : pair.slice(); }                       // xoay tự do: quy ước đa giác chính (tam giác: đáy ngang, đỉnh trên)
    else { cfg.literal = pair.concat(poly.filter(n => !pair.includes(n))); cfg.mainPoly = []; }          // luật mặc định: tôn trọng hướng đã vẽ
    return cfg;
  }

  /* ------------------------------------------------------------------ nhãn: vị trí mực → độ lệch s.lo của web */
  const LABCACHE = new Map();
  GE.labelOffsets = function (sc, metrics) {
    const pts = sc.P.map(p => [p.n, p.x, p.y, p.lab || '', 45]);
    const segs = sc.S.map(s => [[s.ax, s.ay], [s.bx, s.by]]).concat(sc.M.map(s => [[s.ax, s.ay], [s.bx, s.by]]));
    const circs = sc.Cc.map(c => [[c.x, c.y], c.r]);
    const r = root.placeLabels(pts, segs, circs, [], 1, { metrics });
    const out = {}, u = sc.u || 1;
    for (const p of sc.P) {
      if (!p.lab || !r.pos[p.n]) continue;
      const m = metrics[p.lab] || [0, 0, 0, 0], pos = r.pos[p.n];
      out[p.n] = [+((pos[0] - m[0]) / u).toFixed(4), +((pos[1] - m[1]) / u).toFixed(4)];   // tâm nút = chấm + (tâm mực − tâm mực lệch)/u
    }
    return { off: out, cost: r.cost, far: r.far };
  };
  function offsetsFor(tk, fpt) {
    const key = fpt + '|' + tk;
    let r = LABCACHE.get(key);
    if (!r) {
      const P = PO(), sc = P.toCm(P.parseScene(tk)), labels = sc.P.map(p => p.lab).filter(Boolean), lm = Met().forLabels(labels, fpt);
      r = GE.labelOffsets(sc, lm.metrics); r.unknown = lm.unknown;
      LABCACHE.set(key, r); if (LABCACHE.size > 40) LABCACHE.delete(LABCACHE.keys().next().value);
    }
    return r;
  }
  // điểm đủ điều kiện để engine đặt nhãn: có nhãn, người dùng chưa tự đặt vị trí/hướng/dịch nhãn
  function eligibleLabelPts() {
    return objs.filter(o => isP(o) && o.v && o.s.sh !== 0 && lab(o) && !o.s.lo && o.s.ld == null && !(o.s.lm && (o.s.lm[0] || o.s.lm[1])));
  }
  // chạy fn() khi các điểm đủ điều kiện mang s.lo TẠM (nhãn do engine đặt); trả kết quả của fn (s.lo luôn được hoàn lại)
  function withEngineLabels(opN, fn) {
    const pts = eligibleLabelPts();
    if (!pts.length) return fn();
    const key0 = snap(), prevKey = GE._snapKey; GE._snapKey = key0;
    let off = null;
    try {
      const tk = ORIG.tikz2(Object.assign({}, opN, { wrap: 'tikz' }));
      off = offsetsFor(tk, fontPtOf(opN)).off;
    } catch (e) { off = null; }
    try {
      if (off) for (const o of pts) if (off[o.n]) o.s.lo = off[o.n].slice();
      return fn();
    } finally {
      for (const o of pts) delete o.s.lo;
      GE._snapKey = prevKey;
    }
  }
  GE.withEngineLabels = withEngineLabels;

  /* ------------------------------------------------------------------ vẽ hình thu nhỏ (cùng đường vẽ với bản xem trước của hộp xuất TikZ) */
  GE.svgOf = function (op, idn) {
    const run = () => {
      const b = cbox(op), Z = 40, u = tzUnit(op, b), K = tzK(op, b, u), fn = tzFont(op, K), fpt = TZ_NAMED[fn], M = Math.round(0.7 * Z);
      const W = Math.max(20, (b.x1 - b.x0) * u * Z), H = Math.max(20, (b.y1 - b.y0) * u * Z);
      const sv = Object.assign({}, G.view), sR = R, sg = G.grid, sa = G.axes, sf = G.fs;
      let gx = '', tx = '', axs = '';
      try { G.view = { ox: -b.x0 * u * Z, oy: b.y1 * u * Z, s: u * Z }; R = { left: 0, top: 0, width: W, height: H }; G.grid = 0; G.axes = 0; G.fs = fpt * Z / 28.45274; LWS = op.lw * K * .35; PS = op.pt * K * .47; PV = { Z, u, K, fpt, pt: op.pt, b }; [gx, tx] = draw('pv'); axs = PV.ax || ''; }
      finally { G.view = sv; R = sR; G.grid = sg; G.axes = sa; G.fs = sf; LWS = 1; PS = 1; PV = null; }
      const VW = W + 2 * M, VH = H + 2 * M, id = 'gsc' + idn;
      return { svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-M} ${-M} ${VW.toFixed(1)} ${VH.toFixed(1)}" style="width:100%;height:auto;overflow:visible"><defs><clipPath id="${id}"><rect width="${W.toFixed(1)}" height="${H.toFixed(1)}"/></clipPath></defs><rect x="${-M}" y="${-M}" width="${VW.toFixed(1)}" height="${VH.toFixed(1)}" fill="#fff"/>${axs}<g clip-path="url(#${id})">${gx}</g>${tx.split('class="t"').join('class="tp"')}</svg>`, w: W / Z, h: H / Z, u, font: fn, fpt };
    };
    const prev = GE._inLab; GE._inLab = true;                  // chặn lớp bọc draw('pv') chạy lồng
    try { return on(TZ.engLab) && GE.labOK() ? withEngineLabels(op, run) : run(); } finally { GE._inLab = prev; }
  };
  // vẽ một trạng thái (which = 'before' hoặc chỉ số phương án) rồi hoàn lại cảnh
  GE.renderState = function (out, which, idn) {
    const model = out.model, vals = model.refAll.slice();
    let phi = 0, size = out.best.size;
    if (which !== 'before') {
      const c = out.cands[which]; model.free.forEach((p, i) => { vals[model.params.indexOf(p)] = c.x[i]; }); phi = c.phi || 0; size = c.size;
    }
    try { model.setAll(vals, phi); const op = evalOp(capSize(size, out.slot)); const r = GE.svgOf(op, idn); r.eff = op.size; return r; }
    finally { model.restore(); }
  };

  /* ------------------------------------------------------------------ KIỂM LẠI một phương án: còn nguyên mọi quan hệ được bảo vệ? */
  function verifyCand(model, c) {
    const needM = model.keepM && model.meas.length;
    if ((!model.prot.length && !needM) || !model.free.length) return null;
    let tk = null, mv = null;
    try { tk = model.tikzAt(c.x.concat([c.phi || 0, c.size]), c.size); if (needM) mv = readMeas(model.meas); } finally { model.restore(); }
    if (needM) { const i = measBroken(model.meas, mv); if (i >= 0) return 'đổi số đo đang hiện: ' + model.meas[i].text; }
    if (!model.prot.length) return null;
    const f = featOf(tk), k = brokenRel(f, model.f0, model.prot);
    if (k === -1) return null;
    if (k === -2) return 'đổi cấu trúc hình';
    return 'phá quan hệ: ' + relText(model.f0.sc, model.f0.fv.meta[k], model.prot.find(q => q.k === k).cls);
  }

  // đáy theo luật hướng mặc định (autodef): cặp điểm + độ khoá
  GE.orientPair = function (model, freeMode) {
    const C = Core(), sc0 = model.f0.sc;
    return C.autoOrient(sc0.P.map(p => p.n), sc0.P.map(p => [p.x, p.y]), C.strokePairs(sc0), { mode: freeMode ? 'free' : 'lock', deg: 6 });
  };

  /* ------------------------------------------------------------------ CHẠY "THẾ HÌNH ĐẸP" */
  GE.run = async function (opt, onProgress, token) {
    opt = opt || {};
    const C = Core(), P = PO();
    const slot = opt.slot || GE.slot();
    const model = opt.model || await GE.prepare({ slot });
    model.slot = slot;
    const freeMode = !!opt.freeRotate;
    const pair = GE.orientPair(model, freeMode);
    GE.finalize(model, { pairNames: pair.pair, fixedNames: opt.fixedNames, shape: opt.shape !== false, keepMeasures: opt.keepMeasures });
    const allowRot = model.rotOK, k = model.free.length;
    const lockDeg = allowRot ? (freeMode ? null : pair.lock) : 0;           // luật autodef: có nét ngang → khoá ±6°; không có → xoay mềm theo nét dài nhất
    const cfgBase = poseCfg(model, { freeRotate: freeMode && allowRot, pair: pair.pair, fid: opt.fid });
    const grid = C.sizeGrid(estG0(), slot);
    const mode = opt.level === 'full' ? 'full' : 'quick';
    const msg = { k, cfg: cfgBase, size0: grid.size0, sizes: grid.sizes, smin: grid.smin, seed: opt.seed || 1, budget: C.budgetFor(Math.max(k, 1), mode), optimize: k > 0, lockOrient: lockDeg, tol: 0.35, slack: 25 };
    const expected = C.expectedEvals(k, mode, 1 + (k > 0 ? 3 : 0), grid.sizes.length, lockDeg) + (slot.id !== 'wide' ? 40 : 0);
    const hooks = makeHooks(onProgress, token, expected);
    const t0 = performance.now();
    let out;
    try {
      out = await C.solve({ eval: async (x, size) => model.tikzAt(x, size) }, msg, hooks);
      out.ms = performance.now() - t0;
      // ---- kiểm lại trên hình thật: loại phương án phá quan hệ được bảo vệ
      const okC = [];
      for (const c of out.cands) {
        if (hooks.cancelled()) throw new C.Cancelled();
        const why = c.tag === 'goc' ? null : verifyCand(model, c);
        if (why) { c.violation = why; out.notes.push('Bỏ một phương án vì ' + why); } else okC.push(c);
      }
      if (!okC.length) throw new Error('Không có phương án nào giữ nguyên tính chất của hình.');
      if (okC[0] !== out.cands[0]) {
        const b = okC[0]; out.best = { x: b.x, phi: b.phi, size: b.size, score: b.score, tag: b.tag };
        out.sizeTable = b.tab.map(t => ({ s: t.s, total: +t.total.toFixed(1), d: +t.d.toFixed(1), parts: t.parts }));
        out.after = b.parts ? { total: b.score, parts: b.parts } : null;
      }
      out.cands = okC;
      // ---- đề xuất khung lớn khi hình dày (không tự đổi khung)
      out.escalate = null;
      const dmin = Math.min(...out.sizeTable.map(t => t.d));
      out.dmin = dmin;
      if (!opt.noEscalate && slot.id !== 'wide' && dmin > 90) {
        try {
          const wide = C.slotFor('wide'), g2 = C.sizeGrid(estG0(), wide), best = out.best;
          const cfgW = Object.assign({}, cfgBase, { free: model.free.map(freeSpec).concat([PHI, { id: 'size', lo: g2.sizes[0], hi: g2.sizes[g2.sizes.length - 1], ref: g2.size0, kind: 'size' }]), placeLabels: root.placeLabels, noPhantom: true, orientPass: true });
          const apiW = { eval: async xs => { if (hooks.cancelled()) throw new C.Cancelled(); await hooks.tick(); return model.tikzAt(xs, xs[k + 1], wide); } };
          const res = await P.landscape(apiW, cfgW, g2.sizes.map(s => best.x.concat([best.phi || 0, s])));
          const tabW = []; res.forEach((r, i) => { if (r && r.ok && r.total != null) tabW.push({ s: g2.sizes[i], d: C.dep(r.parts), total: r.total }); });
          if (tabW.length) {
            const dW = Math.min(...tabW.map(t => t.d)), sW = C.chooseSize(tabW, 0.35, 25, g2.smin);
            if (dW <= 0.8 * dmin || dmin - dW >= 60) out.escalate = { slot: 'wide', label: wide.label, d_base: +dmin.toFixed(1), d_alt: +dW.toFixed(1), size: sW };
          }
        } catch (e) { if (e && e.cancelled) throw e; out.notes.push('Không thử được khung lớn: ' + (e.message || e)); }
      }
    } finally { model.restore(); }
    out.evals = hooks.count();
    Object.assign(out, { model, pair, slot, k, allowRot, lockDeg, freeMode: freeMode && allowRot, cfg: cfgBase });
    return out;
  };

  /* ------------------------------------------------------------------ ÁP DỤNG một phương án vào cảnh (ghi vào objs; gọi commit() để hoàn tác được) */
  GE.apply = function (out, idx) {
    const model = out.model, cand = out.cands[idx || 0];
    if (!cand) throw new Error('Không có phương án #' + idx);
    const vals = model.refAll.slice(); model.free.forEach((p, i) => { vals[model.params.indexOf(p)] = cand.x[i]; });
    model.setAll(vals, cand.phi || 0);            // giữ nguyên trạng thái này trong cảnh (không restore)
    return { size: cand.size, phi: cand.phi || 0 };
  };

  /* ------------------------------------------------------------------ CỠ HÌNH TỰ ĐỘNG (thay tzAutoUnit của web): quét cỡ, không đổi cảnh */
  const AUTO = (GE.auto = { cache: new Map(), pending: new Set(), last: null });
  GE.scanAuto = async function (opt) {
    opt = opt || {};
    const C = Core(), P = PO();
    const sup = GE.supported(); if (!sup.ok) throw new Error(sup.why);
    const slot = opt.slot || GE.slot(), fi = GE.fontInfo();
    const g0 = C.sizeGrid(estG0(), slot);
    const tk = ORIG.tikz2(evalOp(capSize(g0.size0, slot)));
    const f0 = featOf(tk); if (!f0) throw new Error('Engine không đọc được TikZ của hình này.');
    const labels = f0.sc.P.map(p => p.lab).filter(Boolean), lm = Met().forLabels(labels, fi.pt);
    const scanSlot = async sl => {
      const g = C.sizeGrid(estG0(), sl);
      const cfg = { free: [{ id: 'size', lo: g.sizes[0], hi: g.sizes[g.sizes.length - 1], ref: g.size0, kind: 'size' }], labelMetrics: lm.metrics, keepAcc: true, noPhantom: true, placeLabels: root.placeLabels, mainPoly: [], literal: [], tune: { fid: 0 } };
      const api = { eval: async x => { await yieldUI(); return ORIG.tikz2(evalOp(capSize(x[0], sl))); } };
      const res = await P.landscape(api, cfg, g.sizes.map(s => [s]));
      const tab = []; res.forEach((r, i) => { if (r && r.ok && r.total != null) tab.push({ s: g.sizes[i], d: C.dep(r.parts), total: r.total, parts: r.parts }); });
      return { grid: g, tab, s: tab.length ? C.chooseSize(tab, 0.35, 25, g.smin) : null };
    };
    const base = await scanSlot(slot);
    if (base.s == null) throw new Error('Không đo được cỡ hình.');
    const at = base.tab.find(t => t.s === base.s), dmin = Math.min(...base.tab.map(t => t.d));
    const r = { size: capSize(base.s, slot), grid: base.s, tab: base.tab.map(t => ({ s: t.s, d: +t.d.toFixed(1), total: +t.total.toFixed(1) })), slot: slot.id, slotLabel: slot.label, dmin: +dmin.toFixed(1), d: at ? +at.d.toFixed(1) : null, parts: at ? at.parts : null, escalate: null, unknown: lm.unknown };
    if (dmin > 90 && slot.id !== 'wide') {
      const wide = C.slotFor('wide'), w = await scanSlot(wide);
      if (w.s != null) {
        const dW = Math.min(...w.tab.map(t => t.d));
        if (dW <= 0.8 * dmin || dmin - dW >= 60) r.escalate = { slot: 'wide', label: wide.label, size: capSize(w.s, wide), d_base: +dmin.toFixed(1), d_alt: +dW.toFixed(1) };
      }
    }
    return r;
  };
  function autoKey(op, b) {
    return (GE._snapKey || snap()) + '|' + [TZ.docpt, op.font, op.pt, TZ.place, TZ.slotW].join(',') + '|' + [b.x0, b.x1, b.y0, b.y1].map(x => x.toFixed(3)).join(',');
  }
  GE.scheduleAuto = function (key) {
    if (AUTO.pending.has(key)) return;
    AUTO.pending.add(key);
    setTimeout(async () => {
      const k0 = snap();
      try {
        const r = await GE.scanAuto();
        if (snap() === k0) { AUTO.cache.set(key, r); AUTO.last = r; if (AUTO.cache.size > 40) AUTO.cache.delete(AUTO.cache.keys().next().value); }
      } catch (e) { AUTO.cache.set(key, { fail: String((e && e.message) || e) }); }
      finally { AUTO.pending.delete(key); if (typeof GE.onAuto === 'function') GE.onAuto(); }
    }, 20);
  };
  // dùng cho tzAutoUnit: kết quả engine cho đúng cảnh này nếu đã có, ngược lại null (và xếp lịch tính)
  GE.autoFor = function (op, b) {
    if (!on(TZ.engSize) || !planeOK() || op.fit || op.axes || op.win !== 'auto' || !GE.supported().ok) return null;
    const key = autoKey(op, b), e = AUTO.cache.get(key);
    if (e) return e.fail ? null : e;
    GE.scheduleAuto(key);
    return null;
  };
  // chờ có kết quả cỡ hình engine cho cảnh hiện tại (API nhúng, xuất không qua hộp thoại)
  GE.ensureAuto = async function (op0) {
    const op = Object.assign({}, TZ, op0 || {});
    if (op.mode !== 'auto' || !(on(TZ.engSize) && GE.supported().ok && !op.fit && !op.axes && op.win === 'auto')) return null;
    const b = cbox(op), key = autoKey(op, b);
    if (!AUTO.cache.has(key)) {
      const k0 = snap();
      try { const r = await GE.scanAuto(); if (snap() === k0) { AUTO.cache.set(key, r); AUTO.last = r; } else return r; }
      catch (e) { AUTO.cache.set(key, { fail: String((e && e.message) || e) }); }
    }
    const e = AUTO.cache.get(key); return e && !e.fail ? e : null;
  };

  /* ------------------------------------------------------------------ ĐÁNH GIÁ hình hiện tại (k = 0): lint + cỡ + hướng + khung */
  GE.evaluate = async function () {
    const C = Core(), P = PO();
    const sup = GE.supported(); if (!sup.ok) return { ok: false, why: sup.why };
    const slot = GE.slot(), fi = GE.fontInfo(), res = { ok: true };
    let auto = null; try { auto = await GE.scanAuto({ slot }); } catch (e) { res.autoError = String((e && e.message) || e); }
    // cỡ hình sẽ xuất theo cài đặt hiện tại của thầy (tự chọn thì lấy cỡ engine)
    const b = winBox(), w = b.x1 - b.x0, h = b.y1 - b.y0, m = Math.max(w, h) || 1;
    let size;
    if (TZ.mode === 'max') size = +TZ.size; else if (TZ.mode === 'width') size = TZ.size * m / w; else if (TZ.mode === 'height') size = TZ.size * m / h; else if (TZ.mode === 'unit') size = TZ.size * m;
    else size = auto ? auto.size : 6;
    if (!(size > 0)) size = 6;
    const tk = ORIG.tikz2(evalOp(size));
    const f = featOf(tk); if (!f) return { ok: false, why: 'Engine không đọc được TikZ của hình này.' };
    const labels = f.sc.P.map(p => p.lab).filter(Boolean), lm = Met().forLabels(labels, fi.pt);
    res.size = { used: +size.toFixed(2), mode: TZ.mode, recommended: auto ? +auto.size.toFixed(2) : null, grid: auto ? auto.grid : null, table: auto ? auto.tab : null, slot: slot.id, slotLabel: slot.label, escalate: auto ? auto.escalate : null, d: auto ? auto.d : null, dmin: auto ? auto.dmin : null };
    res.frame = { w: +(size * w / m).toFixed(2), h: +(size * h / m).toFixed(2), capw: slot.capw, caph: slot.caph };
    res.lint = C.lintFeatures(f.sc, { metrics: lm.metrics });
    if (res.frame.w > slot.capw - 0.7 + 1e-6 || res.frame.h > slot.caph - 0.7 + 1e-6) res.lint.unshift({ lv: 'warn', code: 'frame', msg: 'Hình rộng ' + res.frame.w + ' × ' + res.frame.h + ' cm, vượt khung "' + slot.label + '" (' + slot.capw + ' × ' + slot.caph + ' cm, trừ lề 0,7 cm)', objs: [] });
    res.unknownLabels = lm.unknown;
    const ao = C.autoOrient(f.sc.P.map(p => p.n), f.sc.P.map(p => [p.x, p.y]), C.strokePairs(f.sc), { mode: 'lock', deg: 6 });
    const snapA = P.snapAngle(f.sc);
    res.orient = { base: ao.pair, why: ao.why, lock: ao.lock, snapDeg: snapA == null ? null : +snapA.toFixed(2) };
    if (snapA != null) res.lint.push({ lv: 'info', code: 'snap', msg: 'Nét dài nhất lệch ' + Math.abs(snapA).toFixed(1) + '° so với phương ngang/đứng: xoay ' + (snapA > 0 ? '+' : '') + snapA.toFixed(1) + '° cho thẳng hẳn (nút "Thế hình đẹp" làm việc này)', objs: [] });
    res.counts = { points: f.sc.P.length, strokes: f.sc.S.length, circles: f.sc.Cc.length };
    try {
      const cfg = { free: [{ id: 'size', lo: size * 0.99, hi: size * 1.01, ref: size, kind: 'size' }], labelMetrics: lm.metrics, keepAcc: true, noPhantom: true, placeLabels: root.placeLabels, mainPoly: [], literal: [], tune: { fid: 0 } };
      const r = await P.landscape({ eval: async x => ORIG.tikz2(evalOp(x[0])) }, cfg, [[size]]);
      if (r[0] && r[0].ok) res.score = { total: +r[0].total.toFixed(1), parts: r[0].parts };
    } catch (e) { /* bỏ qua */ }
    const nb = res.lint.filter(q => q.lv === 'bad').length, nw = res.lint.filter(q => q.lv === 'warn').length;
    res.verdict = nb ? 'bad' : (nw ? 'warn' : 'ok');
    return res;
  };

  /* ------------------------------------------------------------------ cài lớp bọc lên hàm của web */
  GE.install = function () {
    if (GE.installed) return; GE.installed = true;
    ORIG.tikz2 = root.tikz2; ORIG.tzAutoUnit = root.tzAutoUnit; ORIG.wrapTikz = root.wrapTikz; ORIG.draw = root.draw;
    // nhãn do engine đặt (tạm, qua s.lo): bọc tikz2 (mã TikZ) và draw('pv') (bản xem trước) để cả hai cùng khớp
    root.tikz2 = function (op) {
      if (GE._inLab || !on(TZ.engLab) || !GE.labOK()) return ORIG.tikz2.apply(this, arguments);
      GE._inLab = true;
      try { const opN = Object.assign({}, TZ, op || {}); return withEngineLabels(opN, () => ORIG.tikz2.call(this, op)); } finally { GE._inLab = false; }
    };
    root.draw = function (ex) {
      if (ex !== 'pv' || GE._inLab || !on(TZ.engLab) || !GE.labOK()) return ORIG.draw.apply(this, arguments);
      GE._inLab = true;
      try { return withEngineLabels(Object.assign({}, TZ), () => ORIG.draw.call(this, ex)); } finally { GE._inLab = false; }
    };
    root.tzAutoUnit = function (op, b) {
      const e = GE.autoFor(op, b);
      if (!e) { TZ._autoEng = 0; return ORIG.tzAutoUnit.apply(this, arguments); }
      const m = Math.max((b.x1 - b.x0) || 1, (b.y1 - b.y0) || 1);
      TZ._auto = e.size; TZ._autoEng = 1;
      const el = document.querySelector('#tzset [data-auto]'); if (el) el.textContent = e.size.toFixed(1) + ' cm';
      return e.size / m;
    };
    // cỡ chữ tài liệu: \documentclass[Npt]
    root.wrapTikz = function (code, op) {
      let r = ORIG.wrapTikz.apply(this, arguments);
      const n = [10, 11, 12].includes(+TZ.docpt) ? +TZ.docpt : 12;
      if (op && op.wrap === 'article') r = r.replace('\\documentclass[12pt]{article}', '\\documentclass[' + n + 'pt]{article}');
      else if (op && op.wrap === 'standalone' && n !== 10) r = r.replace('\\documentclass[tikz,border=4pt]{standalone}', '\\documentclass[tikz,border=4pt,' + n + 'pt]{standalone}');   // standalone mặc định đã là 10pt
      return r;
    };
  };
  // bảng cỡ chữ của web theo lớp tài liệu 10/11/12 pt (TZ_NAMED/TZ_PT là const nhưng sửa được từng khoá)
  GE.syncDocPt = function () {
    const n = [10, 11, 12].includes(+TZ.docpt) ? +TZ.docpt : 12, use = on(TZ.engLab) || on(TZ.engSize);
    if (!GE._tab0) GE._tab0 = { n: Object.assign({}, TZ_NAMED), p: Object.assign({}, TZ_PT) };   // bảng gốc của web (tài liệu 10 pt)
    const t = use ? Met().NAMED[n] : GE._tab0.n, tp = use ? t : GE._tab0.p;
    for (const k of Object.keys(t)) TZ_NAMED[k] = t[k];
    for (const k of Object.keys(TZ_PT)) if (tp[k] != null) TZ_PT[k] = tp[k];
    GE.docpt = n; GE.tabOn = use;
    AUTO.cache.clear();
  };
})(typeof window !== 'undefined' ? window : this);
