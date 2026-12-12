/* gs_core.js — LÕI engine "Thế hình đẹp" cho Geometry Studio (chạy được trong trình duyệt: window.GSCore; và Node: module.exports).
 * Gom phần quyết định đã học từ 145 hình phiếu, không phụ thuộc cấu trúc cảnh của web (cầu nối ở gs_bridge.js lo việc đó):
 *   - autoOrient   : luật hướng mặc định (đáy = nét vẽ gần ngang, thấp nhất; khoá ±6°) — port nguyên văn autodef.py
 *   - chooseSize   : chọn cỡ hình nhỏ nhất mà điểm phạt phụ thuộc cm D(s) ≤ max(1.35·Dmin, Dmin+25)
 *   - SLOTS/sizeGrid/budgetFor : khung đặt hình, lưới cỡ, ngân sách tìm kiếm (port run.py)
 *   - solve        : quy trình thế hình → hướng → cỡ → so ứng viên (port opt_server.js::solve), chạy async, có huỷ + nhường giao diện
 *   - lintFeatures : bộ lint (chấm sát/trùng, nét ngắn, góc nhọn, thẳng hàng giả, nhãn đè...) trên hình đã dựng
 */
(function (root) {
  'use strict';
  const RAD = Math.PI / 180, DEG = 180 / Math.PI;
  const PO = () => (typeof module !== 'undefined' && module.exports ? require('./pose_opt.js') : root.PoseOpt);
  const PLB = () => (typeof module !== 'undefined' && module.exports ? require('./place_labels.js').placeLabels : root.placeLabels);

  /* ---------------------------------------------------------------- round(x,1) của Python (làm tròn về chẵn ở điểm giữa) */
  function pyRound1(x) {
    const q = x * 4;
    if (Number.isInteger(q) && Math.abs(q % 2) === 1) {            // x là bội lẻ của 0.25 => x*10 = n + 0.5 đúng: Python chọn chữ số chẵn
      const s = x * 10, lo = Math.floor(s), hi = lo + 1;
      return (lo % 2 === 0 ? lo : hi) / 10;
    }
    const r = Number(x.toFixed(1));
    return r === 0 ? 0 : r;
  }

  /* ---------------------------------------------------------------- luật hướng mặc định (autodef.py) */
  // names: tên các chấm có tên; X: [[x,y]...] (y hướng lên); segs: [[i,j]...] nét vẽ nối hai chấm có tên
  function autoOrient(names, X, segs, opts) {
    const o = Object.assign({ mode: 'lock', deg: 6, tol: 10 }, opts || {});
    const th = s => {
      const dx = X[s[1]][0] - X[s[0]][0], dy = X[s[1]][1] - X[s[0]][1];
      const a = (((Math.atan2(dy, dx) * DEG) % 180) + 180) % 180;
      return Math.min(a, 180 - a);
    };
    const L = s => Math.hypot(X[s[1]][0] - X[s[0]][0], X[s[1]][1] - X[s[0]][1]);
    const ok = segs.filter(s => s[0] !== s[1]);
    const hor = ok.filter(s => th(s) < o.tol);
    const mk = (s, lock, why) => ({ idx: [s[0], s[1]], pair: [names[s[0]], names[s[1]]], lock, why });
    if (hor.length) {
      let best = null, bk = null;
      for (const s of hor) {
        const k = [pyRound1((X[s[0]][1] + X[s[1]][1]) / 2), -L(s)];
        if (!bk || k[0] < bk[0] || (k[0] === bk[0] && k[1] < bk[1])) { best = s; bk = k; }
      }
      return mk(best, o.mode === 'lock' ? o.deg : null, 'đáy ngang thấp nhất');
    }
    if (ok.length) {
      let best = ok[0], bl = L(ok[0]);
      for (const s of ok) { const l = L(s); if (l > bl) { best = s; bl = l; } }
      return mk(best, null, 'nét dài nhất (không có nét ngang)');
    }
    return { idx: [0, 1], pair: [names[0], names[1]], lock: null, why: 'hai chấm đầu' };
  }
  // các nét nối hai chấm có tên, đọc từ cảnh PoseOpt.toCm (bỏ nét bị cắt ở mép khung)
  function strokePairs(sc) {
    const near = (x, y, p) => Math.hypot(x - p.x, y - p.y) < 2e-3 * Math.max(1, sc.u || 1) + 1e-6;
    const find = (x, y) => sc.P.findIndex(p => near(x, y, p));
    const out = [];
    for (const q of sc.S) {
      if (q.ext) continue;
      const a = find(q.ax, q.ay), b = find(q.bx, q.by);
      if (a >= 0 && b >= 0 && a !== b) out.push([a, b]);
    }
    return out;
  }

  /* ---------------------------------------------------------------- khung đặt hình + lưới cỡ + ngân sách */
  const WIDE = [12.0, 10.5];
  const SLOTS = {
    center: { id: 'center', label: 'giữa trang', capw: 9.0, caph: 7.5 },
    side: { id: 'side', label: 'cạnh đề', capw: 8.0, caph: 7.5 },
    pair: { id: 'pair', label: 'hai hình một hàng', capw: 8.2, caph: 7.5 },
    wide: { id: 'wide', label: 'dưới đề, riêng một hàng', capw: WIDE[0], caph: WIDE[1] },
  };
  function slotFor(place, w, h) {
    const s = Object.assign({}, SLOTS[place] || SLOTS.center);
    if (w > 0) s.capw = +w;
    if (h > 0) s.caph = +h;
    return s;
  }
  const linspace = (a, b, n) => Array.from({ length: n }, (_, i) => (n === 1 ? a : a + (b - a) * i / (n - 1)));
  function sizeGrid(G0, slot) {
    const gmax = Math.max(slot.capw, slot.caph) - 0.7;
    const lo = Math.min(Math.max(3.6, 0.7 * G0), gmax * 0.9);
    const n = gmax < 8 ? 9 : (gmax < 9 ? 11 : 13);
    const sizes = linspace(lo, gmax, n).map(s => Math.round(s * 1000) / 1000);
    return { sizes, gmax, size0: Math.min(Math.max(1.1 * G0, sizes[0]), gmax), smin: Math.min(Math.max(0.9 * G0, sizes[0]), gmax) };
  }
  function budgetFor(k, mode) {
    if (mode === 'full') return { global: Math.min(500, 60 + 70 * k), explore: Math.min(700, 80 + 120 * k), local: Math.min(150, 50 + 25 * k), seeds: Math.min(6, 2 + k), probes: 12, topK: 3 };
    return { global: Math.min(240, 40 + 40 * k), explore: Math.min(300, 50 + 60 * k), local: Math.min(80, 30 + 15 * k), seeds: Math.min(4, 2 + k), probes: 12, topK: 3 };
  }
  // số lần dựng ước tính (để vẽ thanh tiến độ)
  function expectedEvals(k, mode, nCand, nSizes, lock) {
    const b = budgetFor(k, mode), shape = k > 0 ? (b.global + b.explore + b.seeds * b.local + 14) : 0;
    const orient = nCand * (14 + (lock != null ? 7 + 5 + 1 : 36 + 5 + 1));
    const size = nCand * (14 + nSizes);
    return shape + orient + size + 40;
  }

  /* ---------------------------------------------------------------- chọn cỡ hình */
  const DEP = new Set(['label', 'pp', 'ps', 'pc', 'col', 'cs', 'cc', 'len']);
  const dep = parts => Object.entries(parts || {}).reduce((s, [k, v]) => s + (DEP.has(k) ? v : 0), 0);
  function chooseSize(tab, tol, slack, smin) {
    if (!tab.length) return null;
    const dmin = Math.min(...tab.map(t => t.d)), thr = Math.max(dmin * (1 + tol), dmin + slack);
    for (const t of tab) if (t.s >= smin && t.d <= thr) return t.s;
    return tab[tab.length - 1].s;
  }

  class Cancelled extends Error { constructor() { super('đã huỷ'); this.cancelled = true; } }

  /* ---------------------------------------------------------------- quy trình giải (port opt_server.js::solve)
   * api0.eval(x, size) -> TikZ (hoặc Promise<TikZ>). x = [tham số hình dạng (k), φ (rad), cỡ].
   * msg: { k, cfg (có free[k] hình dạng), size0, sizes[], smin, seed, budget, optimize, lockOrient (độ|null), tol, slack }
   * hooks: { tick(), cancelled() } — tick() được gọi ở mỗi lần dựng (nhường giao diện + báo tiến độ)                      */
  async function solve(api0, msg, hooks) {
    const PoseOpt = PO(), placeLabels = PLB(), H = hooks || {};
    const k = msg.k, base = msg.cfg;
    let curSize = msg.size0;
    const api = {
      async eval(x) {
        if (H.cancelled && H.cancelled()) throw new Cancelled();
        if (H.tick) await H.tick();
        return api0.eval(x, curSize);
      },
    };
    const shapeFree = base.free;
    const withPose = shapeFree.concat([{ id: 'phi', lo: -Math.PI, hi: Math.PI, ref: 0, kind: 'rot' }, { id: 'size', lo: msg.sizes[0], hi: msg.sizes[msg.sizes.length - 1], ref: msg.size0, kind: 'size' }]);
    const cfgShape = Object.assign({}, base, { free: shapeFree, placeLabels, noPhantom: true });
    const cfgPose = Object.assign({}, base, { free: withPose, placeLabels, noPhantom: true, orientPass: true });
    const cfgPose0 = Object.assign({}, base, { free: withPose, placeLabels, noPhantom: true, orientPass: false });
    const out = { notes: [] };
    const scan = (xs, orient) => PoseOpt.landscape(api, orient ? cfgPose : cfgPose0, xs);
    const zero = shapeFree.map(f => f.ref);

    // 1. thế hình
    const cands = [{ x: zero, shape: null, tag: 'goc' }];
    if (k > 0 && msg.optimize !== false) {
      curSize = msg.size0;
      const res = await PoseOpt.optimize(api, Object.assign({}, cfgShape, { seed: msg.seed || 1, budget: Object.assign({ topK: 3 }, msg.budget || {}) }));
      out.opt = { evals: res.evals, ms: res.ms, probes: res.probes, stats: res.stats, ref: res.ref, accidental: res.refAccidental, structure: res.structure };
      for (const r of res.results) cands.push({ x: r.x, shape: r.score, tag: 'top', summary: r });
    }
    // 2. hướng cho từng ứng viên
    const orientScan = async (x, size) => {
      const lockL = msg.lockOrient != null ? +msg.lockOrient : null;
      const grid = [];
      if (lockL != null) { for (let d = -lockL; d <= lockL + 1e-9; d += 2) grid.push(d * RAD); } else for (let d = -180; d < 180; d += 10) grid.push(d * RAD);
      const res = await scan(grid.map(p => x.concat([p, size])), true);
      const cand = [];
      res.forEach((r, i) => { if (r && r.ok && r.total != null) cand.push([r.total, grid[i], r.baseAngle, r.polyK, r.snap]); });
      if (!cand.length) return [0, null];
      cand.sort((a, b) => a[0] - b[0]);
      const [tot0, ph0, base0, k0] = cand[0];
      let ph;
      const LIM = lockL != null ? lockL * RAD + 1e-9 : Infinity;
      if (lockL != null) ph = [-2, -1, 0, 1, 2].map(d => ph0 + d * RAD).filter(p => Math.abs(p) <= LIM);
      else if (k0 === 3 && base0 != null) ph = [ph0 - base0 * RAD, ph0]; else ph = [-5, -2.5, 0, 2.5, 5].map(d => ph0 + d * RAD);
      const res2 = await scan(ph.map(p => x.concat([p, size])), true);
      const c2 = []; res2.forEach((r, i) => { if (r && r.ok && r.total != null) c2.push([r.total, ph[i], r.snap]); });
      if (!c2.length) return [ph0, tot0];
      c2.sort((a, b) => a[0] - b[0]);
      let [tot, phi, snap] = c2[0];
      if ((k0 !== 3 || lockL != null) && snap) {
        const p3 = phi + snap * RAD, r3 = Math.abs(p3) <= LIM ? (await scan([x.concat([p3, size])], true))[0] : null;
        if (r3 && r3.ok && r3.total != null && r3.total <= tot + Math.max(4.0, 0.015 * tot)) { phi = p3; tot = r3.total; }
      }
      return [phi, tot];
    };
    curSize = msg.size0;
    for (const c of cands) { const [phi, tot] = await orientScan(c.x, msg.size0); c.phi = phi; c.score = tot; }
    const valid = cands.filter(c => c.score != null).sort((a, b) => a.score - b.score);
    if (!valid.length) throw new Error('không ứng viên nào dựng được');
    // 3. cỡ hình: mỗi ứng viên quét cỡ riêng, rồi so các ứng viên bằng điểm ở cỡ cuối của chính nó
    const tolS = msg.tol == null ? 0.35 : msg.tol, slackS = msg.slack == null ? 25 : msg.slack;
    for (const c of valid) {
      const tabRes = await scan(msg.sizes.map(s => c.x.concat([c.phi, s])), true);
      const tab = [];
      tabRes.forEach((r, i) => { if (r && r.ok && r.total != null) tab.push({ s: msg.sizes[i], total: r.total, d: dep(r.parts), parts: r.parts }); });
      c.tab = tab; c.size = chooseSize(tab, tolS, slackS, msg.smin) || msg.size0;
      const at = tab.find(t => t.s === c.size);
      c.final = at ? at.total : Infinity; c.at = at || null; c.score0 = c.score;
    }
    valid.sort((a, b) => a.final - b.final);
    const best = valid[0], tab = best.tab, size = best.size;
    // 4. "trước" ở cùng cỡ (hình gốc, không xoay) để so công bằng
    const before = await scan([zero.concat([0, size]), zero.concat([0, msg.size0])], true);
    const beforeNoOr = await scan([zero.concat([0, size])], false);
    out.best = { x: best.x, phi: best.phi, size, score: best.final, tag: best.tag };
    out.cands = valid.map(c => ({ x: c.x, phi: c.phi, score: c.final, score0: c.score0, size: c.size, tag: c.tag, shape: c.shape, parts: c.at ? c.at.parts : null, tab: c.tab }));
    out.sizeTable = tab.map(t => ({ s: t.s, total: +t.total.toFixed(1), d: +t.d.toFixed(1), parts: t.parts }));
    const at = tab.find(t => t.s === size);
    out.after = at ? { total: at.total, parts: at.parts } : null;
    out.before = { at_size: before[0] ? { total: before[0].total, parts: before[0].parts, hard: before[0].hard } : null, at_size0: before[1] ? { total: before[1].total, parts: before[1].parts } : null, no_orient: beforeNoOr[0] ? { total: beforeNoOr[0].total, parts: beforeNoOr[0].parts } : null };
    const g = valid.find(c => c.tag === 'goc');
    out.before.goc_final = g && g.at ? { size: g.size, phi: g.phi, total: g.at.total, parts: g.at.parts } : null;
    return out;
  }

  /* ---------------------------------------------------------------- lint trên hình đã dựng (đo trực tiếp, không cần quét)
   * sc: PoseOpt.toCm(parseScene(tikz)); trả mảng {lv:'bad'|'warn'|'info', code, msg, objs[]}                                  */
  function lintFeatures(sc, opts) {
    const PoseOpt = PO(), placeLabels = PLB(), T = PoseOpt.TUNE, o = opts || {};
    const out = [], nm = i => sc.P[i].n, TOL = 3e-4;
    const fv = PoseOpt.featuresOf(sc, true), near = new Set((o.near || []).map(q => Math.min(q[0], q[1]) + ',' + Math.max(q[0], q[1])));
    const f2 = v => (Math.round(v * 100) / 100).toString();
    const onStroke = new Array(sc.P.length).fill(false);
    const nameS = s => { const q = sc.S[s]; const a = sc.P.find(p => Math.hypot(p.x - q.ax, p.y - q.ay) < 2e-3), b = sc.P.find(p => Math.hypot(p.x - q.bx, p.y - q.by) < 2e-3); return (a ? a.n : '·') + (b ? b.n : '·'); };
    fv.meta.forEach((mt, k) => {
      const v = fv.vals[k];
      if (mt.t === 'ps' && v <= TOL) onStroke[mt.i] = true;
      if (mt.t === 'pc' && v <= TOL) onStroke[mt.i] = true;
    });
    fv.meta.forEach((mt, k) => {
      const v = fv.vals[k], a = fv.aux[k];
      switch (mt.t) {
        case 'pp': {
          const nr = near.has(mt.i + ',' + mt.j);
          if (v < 0.05) out.push({ lv: 'bad', code: 'pp', msg: 'Hai chấm ' + nm(mt.i) + ' và ' + nm(mt.j) + ' trùng nhau (cách ' + f2(v) + ' cm)', objs: [nm(mt.i), nm(mt.j)] });
          else if (v < (nr ? 0.10 : 0.22)) out.push({ lv: 'bad', code: 'pp', msg: 'Hai chấm ' + nm(mt.i) + ' và ' + nm(mt.j) + ' dính nhau (cách ' + f2(v) + ' cm)', objs: [nm(mt.i), nm(mt.j)] });
          else if (v < T.pp.tau && !nr) out.push({ lv: 'warn', code: 'pp', msg: 'Hai chấm ' + nm(mt.i) + ' và ' + nm(mt.j) + ' khá sát nhau (' + f2(v) + ' cm; nên ≥ ' + T.pp.tau + ' cm)', objs: [nm(mt.i), nm(mt.j)] });
          break;
        }
        case 'ps': if (v > TOL && v < (sc.S[mt.s].role === 'them' ? T.ps.tauThem : T.ps.tau)) out.push({ lv: 'warn', code: 'ps', msg: 'Chấm ' + nm(mt.i) + ' sát nét ' + nameS(mt.s) + ' (' + f2(v) + ' cm) mà không nằm trên nét', objs: [nm(mt.i)] }); break;
        case 'pc': if (v > TOL && v < T.pc.tau) out.push({ lv: 'warn', code: 'pc', msg: 'Chấm ' + nm(mt.i) + ' sát đường tròn #' + (mt.c + 1) + ' (' + f2(v) + ' cm) mà không nằm trên đường tròn', objs: [nm(mt.i)] }); break;
        case 'col': if (v > TOL && a <= T.col.gap && v < T.col.tau) out.push({ lv: 'warn', code: 'col', msg: 'Ba chấm ' + nm(mt.i) + ', ' + nm(mt.j) + ', ' + nm(mt.k) + ' gần thẳng hàng (lệch ' + f2(v) + ' cm) nhưng không thẳng hàng theo cách dựng', objs: [nm(mt.i), nm(mt.j), nm(mt.k)] }); break;
        case 'sa': if (a <= T.sa.near && v > 0.08 && v < T.sa.tau) out.push({ lv: 'warn', code: 'sa', msg: 'Hai nét ' + nameS(mt.s) + ' và ' + nameS(mt.u) + ' gặp nhau ở góc nhọn ' + f2(v) + '° (nên ≥ ' + T.sa.tau + '°)', objs: [] }); else if (a <= T.sa.near && Math.abs(v - 90) > 0.08 && Math.abs(v - 90) < T.right.tau) out.push({ lv: 'info', code: 'right', msg: 'Hai nét ' + nameS(mt.s) + ' và ' + nameS(mt.u) + ' gần vuông (' + f2(v) + '°) nhưng không vuông theo cách dựng', objs: [] }); break;
        case 'len': if (v < T.len.tau) out.push({ lv: 'warn', code: 'len', msg: 'Nét ' + nameS(mt.s) + ' rất ngắn (' + f2(v) + ' cm)', objs: [] }); break;
        case 'eq': if (v > 2e-4 && v < T.eq.tau) out.push({ lv: 'info', code: 'eq', msg: 'Hai nét ' + nameS(mt.s) + ' và ' + nameS(mt.u) + ' gần bằng nhau (chênh ' + f2(v * 100) + '%) mà không bằng nhau theo cách dựng: dễ bị đọc là bằng nhau', objs: [] }); break;
        case 'cs': if (v > TOL && v < T.cs.tau) out.push({ lv: 'info', code: 'cs', msg: 'Nét ' + nameS(mt.s) + ' gần tiếp xúc đường tròn #' + (mt.c + 1) + ' (' + f2(v) + ' cm) mà không tiếp xúc', objs: [] }); break;
        case 'cc': if (v > TOL && v < T.cc.tau) out.push({ lv: 'info', code: 'cc', msg: 'Hai đường tròn #' + (mt.c + 1) + ' và #' + (mt.d + 1) + ' gần tiếp xúc (' + f2(v) + ' cm) mà không tiếp xúc', objs: [] }); break;
        case 'ext': if (v > T.ext.r0 + 0.3) out.push({ lv: 'info', code: 'ext', msg: 'Hình bị kéo giãn: khung toàn hình gấp ' + f2(v) + ' lần vật chính (điểm phụ ở xa làm hình thưa)', objs: [] }); break;
        default:
      }
    });
    // chấm treo: không thuộc nét nào, đường tròn nào (chỉ báo khi hình có nét)
    if (sc.S.length || sc.Cc.length) sc.P.forEach((p, i) => { if (!onStroke[i]) out.push({ lv: 'info', code: 'dangling', msg: 'Chấm ' + p.n + ' không nằm trên nét hay đường tròn nào (chấm "treo")', objs: [p.n] }); });
    // nhãn
    if (o.metrics) {
      const pts = sc.P.map(p => [p.n, p.x, p.y, p.lab || '', 45]), segs = sc.S.map(s => [[s.ax, s.ay], [s.bx, s.by]]).concat(sc.M.map(s => [[s.ax, s.ay], [s.bx, s.by]])), circs = sc.Cc.map(c => [[c.x, c.y], c.r]);
      const r = placeLabels(pts, segs, circs, [], 1, { metrics: o.metrics });
      for (const p of sc.P) if (p.lab) {
        const c = r.cost[p.n];
        if (c >= 1500) out.push({ lv: 'bad', code: 'label', msg: 'Nhãn ' + p.n + ' không còn chỗ trống: đè lên nhãn khác', objs: [p.n] });
        else if (c >= 600) out.push({ lv: 'bad', code: 'label', msg: 'Nhãn ' + p.n + ' đè lên chấm khác', objs: [p.n] });
        else if (c >= 40) out.push({ lv: 'warn', code: 'label', msg: 'Nhãn ' + p.n + ' khó đặt: vẫn chạm nét', objs: [p.n] });
        else if (r.far[p.n] > 0) out.push({ lv: 'info', code: 'label', msg: 'Nhãn ' + p.n + ' phải đặt xa chấm ' + f2(r.far[p.n]) + ' cm cho khỏi chạm nét', objs: [p.n] });
      }
    }
    // thứ tự: nặng trước
    const rank = { bad: 0, warn: 1, info: 2 };
    out.sort((a, b) => rank[a.lv] - rank[b.lv]);
    return out;
  }

  const API = { pyRound1, autoOrient, strokePairs, SLOTS, WIDE, slotFor, sizeGrid, budgetFor, expectedEvals, chooseSize, dep, solve, lintFeatures, Cancelled };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.GSCore = API;
})(typeof window !== 'undefined' ? window : this);
