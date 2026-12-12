/* gs_facts.js — "Soi fact" cho Geometry Studio: đưa engine GSFacts (đọc hình, kiểm khẳng định, kiểm lời giải) vào chính trang này.
 *
 *   hình thật trên trang ──(tọa độ thật)──▶ GSFacts ──▶ SỰ THẬT VỀ HÌNH  (không chấm lập luận, không giải bài)
 *
 * · Lấy hình từ chính các đối tượng của web (điểm, đoạn, đa giác, đường tròn) — không đọc lại từ ảnh hay từ lời mô tả.
 * · "Vẽ lại" hình nhiều lần (điểm tự do nhích nhẹ, điểm dựng tính lại theo đúng cách dựng) để tách TÍNH CHẤT CỦA HÌNH
 *   khỏi TRÙNG HỢP do toạ độ đẹp. Làm xong trả trạng thái về y nguyên: không đổi hình, không tạo bước Ctrl+Z.
 * · API cho Claude (MCP) và cho hộp thoại: window.GSFactsApp = { read, check, solution, scene, instances, syntax, openDlg }.
 * · Cần: gs-facts-core.js (engine GSFacts + bộ đọc lời giải) nạp trước file này.
 */
(function (root) {
  'use strict';
  const doc = root.document;
  if (typeof objs === 'undefined' || typeof recompute !== 'function' || typeof isP !== 'function' || typeof byId !== 'function' || typeof condOk !== 'function') { console.warn('[GS-facts] không thấy mã Geometry Studio'); return; }
  const F = root.GSFacts, X = root.GSFactsExtract;
  if (!F || !X || !F.checkWith || !F.formatReport) { console.warn('[GS-facts] thiếu engine GSFacts (cần gs-facts-core.js phiên bản ≥ 3.2)'); return; }
  const $1 = s => doc.querySelector(s);
  const VER = '1.0';
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clean = s => String(s).replace(/\u26A0\uFE0F?[ \t]?/g, 'Lưu ý: ').replace(/[\u2713\u2717]\uFE0F?[ \t]?/g, '');
  const cleanDeep = v => typeof v === 'string' ? clean(v) : Array.isArray(v) ? v.map(cleanDeep) : (v && typeof v === 'object') ? Object.keys(v).reduce((o, k) => { o[k] = cleanDeep(v[k]); return o; }, {}) : v;
  /* defn()/valText() trả HTML có KaTeX (tên, "A=(0.00; 0.00)", góc °, bình phương ²…). Gỡ thẻ thẳng tay thì mỗi công thức hiện 3 lần
     (MathML + annotation + bản hiển thị), nên thay mỗi khối .katex bằng đúng nguồn TeX của nó, rồi trả các ký hiệu về như app hiện ở chế độ chữ thường. */
  const untex = t => String(t).replace(/\\text\{([^{}]*)\}/g, '$1').replace(/\^\\circ/g, '\u00b0').replace(/\^2/g, '\u00b2').replace(/\\int/g, '\u222b').replace(/\\[,;:! ]/g, ' ').replace(/_\{(\w+)\}/g, '_$1');
  const plain = h => {
    const s = String(h == null ? '' : h);
    if (s.indexOf('katex') >= 0) {
      try {
        const d = new DOMParser().parseFromString(s, 'text/html');
        d.querySelectorAll('.katex').forEach(k => { const a = k.querySelector('annotation'); k.replaceWith(d.createTextNode(untex(a ? a.textContent : k.textContent))); });
        return d.body.textContent.replace(/[\u200b\u2060\ufeff]/g, '').replace(/\u2033/g, "''").replace(/\u2032/g, "'").replace(/\s+/g, ' ').trim();
      } catch (e) { /* rơi xuống cách gỡ thẻ thường */ }
    }
    return s.replace(/<math[\s\S]*?<\/math>/g, '').replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
  };
  const now = () => (root.performance && performance.now) ? performance.now() : Date.now();

  /* =============================================================== lấy hình từ trang */
  const isPlane = () => typeof GS_CUR === 'undefined' || GS_CUR === 'plane';
  const NAME_RE = /^[A-Z][0-9']*$/;                       // tên điểm mà khẳng định gọi được: A, B1, C'
  const okPt = v => Array.isArray(v) && v.length >= 2 && Number.isFinite(v[0]) && Number.isFinite(v[1]);
  const hiddenObj = o => { try { return !!(o.s && o.s.sh === 0) || !condOk(o); } catch (e) { return false; } };
  const idName = id => { const q = byId(id); return q ? q.n : null; };
  const GEO = new Set(['Seg', 'Line', 'Ray', 'Circ', 'Circ3', 'Perp', 'Par', 'PBis', 'ABis', 'Poly', 'CircR', 'CircC', 'Polar', 'Vec', 'PLine', 'Semi', 'ArcC', 'Arc3', 'SectC', 'Sect3', 'TanF', 'Ell', 'Hyp', 'Parab']);
  const dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
  const scaleOf = pts => { let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; for (const k in pts) { const p = pts[k]; if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; } const s = Math.max(x1 - x0, y1 - y0); return Number.isFinite(s) && s > 1e-12 ? s : 1; };
  function needPlane() { if (!isPlane()) throw new Error('Đang ở mô-đun "' + GS_CUR + '". Soi fact chỉ dùng ở Hình phẳng (plane).'); }

  /* đường tròn khai báo trong hình: khóa = tên tâm (để hiểu "(O)" trong khẳng định); tính lại theo từng bản vẽ */
  function circleDecls(pts, notes) {
    const full = {}, arcs = {}, byName = {};
    const add = (map, c, spec) => { (map[c] = map[c] || []).push(spec); };
    const nm = (o, i) => { const n = idName(o.a[i]); return n && pts[n] ? n : null; };
    const radius = s => s.through ? dist(pts[s.c], pts[s.through]) : s.rad ? dist(pts[s.rad[0]], pts[s.rad[1]]) : s.r;
    let dropped = 0; const unsup = [];
    for (const o of objs) {
      if (!Array.isArray(o.a) || !o.v) continue;
      switch (o.t) {
        case 'InCirc': case 'ExCirc': case 'Nine': if (!hiddenObj(o)) unsup.push(o.n); break;
        case 'Circ': { const c = nm(o, 0), t = nm(o, 1); if (c && t) add(full, c, { c, through: t }); else dropped++; break; }
        case 'CircR': { const c = nm(o, 0), r = typeof o.a[1] === 'number' ? o.a[1] : (Number.isFinite(o.v.r) ? o.v.r : null); if (c && r != null) add(full, c, { c, r }); else dropped++; break; }
        case 'CircC': { const x = nm(o, 0), y = nm(o, 1), c = nm(o, 2); if (x && y && c) add(full, c, { c, rad: [x, y] }); else dropped++; break; }
        case 'ArcC': case 'SectC': { const c = nm(o, 0), t = nm(o, 1); if (c && t) add(arcs, c, { c, through: t }); break; }
        case 'Circ3': { const t = [nm(o, 0), nm(o, 1), nm(o, 2)]; if (t.every(Boolean)) byName[o.n] = { through: t }; else dropped++; break; }
      }
    }
    const circles = Object.assign({}, byName), ambiguous = [];
    for (const c of Object.keys(full)) {
      const L = full[c], r0 = radius(L[0]);
      if (L.every(s => Math.abs(radius(s) - r0) <= 1e-9 * (1 + r0))) circles[c] = L[0]; else ambiguous.push(c);
    }
    for (const c of Object.keys(arcs)) if (!full[c] && !circles[c]) circles[c] = arcs[c][0];
    if (ambiguous.length) notes.push('Có nhiều đường tròn cùng tâm ' + ambiguous.join(', ') + ': viết (O;B) (tâm O, đi qua B) thay cho (O) để rõ là đường tròn nào.');
    if (unsup.length) notes.push('Chưa đọc được đường tròn ' + unsup.join(', ') + ' (lệnh Incircle / Excircle / NinePointCircle): khẳng định về chúng sẽ báo chưa khai báo. Muốn kiểm, dựng thêm Circle(tâm, điểm trên đường tròn), ví dụ tâm I và một tiếp điểm D, rồi viết (I;D).');
    if (dropped) notes.push(dropped + ' đường tròn bị bỏ qua vì dùng điểm đang ẩn (bật "gồm cả điểm ẩn" nếu cần).');
    return circles;
  }

  /* cảnh: điểm (mặc định chỉ điểm đang hiện), cạnh (đoạn/đa giác đang vẽ), đường tròn */
  function scene(opts) {
    opts = opts || {};
    const pts = {}, ptObj = {}, skipped = [], hidden = [], notes = [];
    for (const o of objs) {
      if (!isP(o)) continue;
      if (!okPt(o.v)) { skipped.push({ name: o.n, why: 'chưa xác định vị trí' }); continue; }
      if (hiddenObj(o) && !opts.hidden) { hidden.push(o.n); continue; }
      if (!NAME_RE.test(o.n)) { skipped.push({ name: o.n, why: 'tên không phải chữ HOA (có thể kèm số) nên khẳng định không gọi được' }); continue; }
      pts[o.n] = [o.v[0], o.v[1]]; ptObj[o.n] = o;
    }
    const edges = [], seen = new Set();
    const addEdge = (a, b) => { if (!a || !b || a === b || !pts[a] || !pts[b]) return; const k = a < b ? a + '|' + b : b + '|' + a; if (!seen.has(k)) { seen.add(k); edges.push([a, b]); } };
    for (const o of objs) {
      if (!Array.isArray(o.a) || hiddenObj(o)) continue;
      if (o.t === 'Seg' || o.t === 'Vec') addEdge(idName(o.a[0]), idName(o.a[1]));
      else if (o.t === 'Poly') for (let k = 0; k < o.a.length; k++) addEdge(idName(o.a[k]), idName(o.a[(k + 1) % o.a.length]));
      else if (o.t === 'PLine') for (let k = 0; k + 1 < o.a.length; k++) addEdge(idName(o.a[k]), idName(o.a[k + 1]));
    }
    const circles = circleDecls(pts, notes);
    if (hidden.length) notes.push(hidden.length + ' điểm đang ẩn không được tính (' + hidden.slice(0, 8).join(', ') + (hidden.length > 8 ? '…' : '') + '); bật "gồm cả điểm ẩn" nếu đề có nhắc tới.');
    if (skipped.length) notes.push('Bỏ qua điểm: ' + skipped.slice(0, 8).map(s => s.name + ' (' + s.why + ')').join('; ') + (skipped.length > 8 ? '…' : '') + '.');
    return { pts, ptObj, edges, circles, skipped, hidden, notes };
  }

  /* =============================================================== vẽ lại hình nhiều lần (cùng cấu hình) */
  function rngFor(seed) { let a = (seed >>> 0) || 1; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const gauss = r => { let s = 0; for (let i = 0; i < 6; i++) s += r(); return Math.max(-2.5, Math.min(2.5, (s - 3) * 1.4142)); };
  function freeTargets() {
    const T = [];
    for (const o of objs) {
      if (!Array.isArray(o.a)) continue;
      if (o.t === 'P' && typeof o.a[0] === 'number' && typeof o.a[1] === 'number') T.push({ o, kind: 'P', a0: o.a });
      else if (o.t === 'On' && o.a.length === 2 && typeof o.a[1] === 'number') { const h = byId(o.a[0]); if (h && h.t !== 'Impl') T.push({ o, kind: 'On', a0: o.a, host: h }); }
    }
    return T;
  }
  function jitterOne(t, amp, scale, r) {
    if (t.kind === 'P') { const sd = amp * scale * (0.5 + r()); return [t.a0[0] + gauss(r) * sd, t.a0[1] + gauss(r) * sd]; }
    const v = t.host.v || {}, g = gauss(r) * (0.5 + r());
    let step;
    if (Array.isArray(v.d)) step = amp * scale / (Math.hypot(v.d[0], v.d[1]) || 1);             // đường/đoạn/tia: tham số tính theo vectơ chỉ phương
    else if (Number.isFinite(v.r) && v.r > 0) step = Math.min(0.35, amp * scale / v.r);        // đường tròn/cung: tham số là góc
    else step = amp * scale;
    let p = t.a0[1] + g * step;
    if (Array.isArray(v.d)) { const m = 1e-3; if (Number.isFinite(v.lo) && p < v.lo + m) p = v.lo + m; if (Number.isFinite(v.hi) && p > v.hi - m) p = v.hi - m; }   // không để điểm văng khỏi đoạn/tia
    return [t.a0[0], p];
  }
  /* Trả {list, info}. Chỉ giữ bản vẽ CÙNG CẤU HÌNH với bản gốc (F.sameConfig) — biên độ tự giảm nếu hình nhạy.
     LUÔN trả trạng thái web về y nguyên (try/finally), không render, không commit. */
  function genInstances(sc, want, opts) {
    opts = opts || {};
    const t0 = now(), budget = opts.budgetMs || 2500, T = freeTargets(), names = Object.keys(sc.pts), list = [];
    const info = { want, tried: 0, got: 0, free: T.length, amp: null, ms: 0, note: null };
    if (!T.length) { info.note = 'Hình không có điểm tự do hay điểm di động nào để nhích (mọi điểm đều dựng cứng), nên không lọc được trùng hợp.'; return { list, info }; }
    const r = rngFor(opts.seed || 12345), scale = scaleOf(sc.pts), saved = T.map(t => t.a0);
    const amps = [opts.amp || 0.012, 0.006, 0.003, 0.001];
    try {
      outer: for (const amp of amps) {
        info.amp = amp; let tries = 0;
        while (list.length < want && tries < want * 4) {
          const el = now() - t0;
          if (el > budget * 3 || (el > budget && list.length >= 3)) break outer;
          tries++; info.tried++;
          for (const t of T) t.o.a = jitterOne(t, amp, scale, r);
          recompute();
          const inst = {}; let ok = true;
          for (const n of names) { const v = sc.ptObj[n].v; if (!okPt(v)) { ok = false; break; } inst[n] = [v[0], v[1]]; }
          if (ok && F.sameConfig(sc.pts, inst)) list.push(inst);
        }
        if (list.length >= want) break;
      }
    } finally {
      T.forEach((t, i) => { t.o.a = saved[i]; });
      recompute();
    }
    info.got = list.length; info.ms = Math.round(now() - t0);
    if (list.length < 3) info.note = 'Chỉ vẽ lại được ' + list.length + ' bản vẽ cùng cấu hình (cần ≥ 3): hình rất nhạy hoặc điểm tự do đang đặt ràng buộc "bằng tay" (ví dụ điểm H đặt đúng trên AB bằng toạ độ thay vì Point(AB)). Hãy dựng điểm đó bằng ràng buộc.';
    return { list, info };
  }
  const instancesOf = (n, opts) => { needPlane(); const sc = scene(opts); return genInstances(sc, Math.max(1, n | 0 || 12), opts); };

  /* =============================================================== đọc hình */
  const clipTxt = (s, n) => { s = String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
  function describeObj(o) { try { return plain(defn(o)); } catch (e) { return o.n; } }
  /* điểm thuộc đối tượng h? (đường/đoạn/tia hoặc đường tròn/cung) — dùng để nói rõ "giao điểm KHÁC C" khi đường cắt đường tròn tại hai điểm */
  function onHost(h, p, scale) {
    const v = h && h.v; if (!v || !okPt(p)) return false;
    if (Array.isArray(v.d) && Array.isArray(v.p)) { const dl = Math.hypot(v.d[0], v.d[1]) || 1; return Math.abs(v.d[0] * (p[1] - v.p[1]) - v.d[1] * (p[0] - v.p[0])) / dl < 1e-7 * scale; }
    if (Number.isFinite(v.r) && Array.isArray(v.c)) return Math.abs(Math.hypot(p[0] - v.c[0], p[1] - v.c[1]) - v.r) < 1e-7 * scale;
    return false;
  }
  function otherRoot(o, pts) {
    if (o.t !== 'Inter' || !Array.isArray(o.a)) return '';
    const A = byId(o.a[0]), B = byId(o.a[1]); if (!A || !B) return '';
    const sc = scaleOf(pts), isCirc = h => h.v && Number.isFinite(h.v.r) && Array.isArray(h.v.c);
    if (!isCirc(A) && !isCirc(B)) return '';                               // hai đường thẳng: chỉ một giao điểm
    for (const q of Object.keys(pts)) if (q !== o.n && onHost(A, pts[q], sc) && onHost(B, pts[q], sc)) return ' (giao điểm KHÁC ' + q + ')';
    return '';
  }
  function composeExtra(sc, opts) {
    const out = [];
    if (opts.construction !== false) {
      const free = [], onl = [], built = [];
      for (const o of objs) {
        if (!isP(o) || !sc.pts[o.n]) continue;
        if (o.t === 'P') free.push(o.n);
        else if (o.t === 'On') { const h = byId(o.a[0]); onl.push(o.n + ' ∈ ' + (h ? h.n : '?')); }
        else built.push(clipTxt(describeObj(o), 90) + otherRoot(o, sc.pts));
      }
      const parts = [];
      if (free.length) parts.push('điểm tự do: ' + free.join(', '));
      if (onl.length) parts.push('điểm di động trên đường: ' + onl.join(', '));
      if (built.length) parts.push('điểm dựng: ' + built.slice(0, 50).join('; ') + (built.length > 50 ? '… (+' + (built.length - 50) + ')' : ''));
      if (parts.length) {
        out.push('CÁCH DỰNG (lấy từ web) — ' + parts.join(' | '));
        out.push('  ⇒ Điều suy ra TRỰC TIẾP từ cách dựng là GIẢ THIẾT của đề; mọi sự thật khác ở trên là HỆ QUẢ, phải được chứng minh bằng lý luận.');
      }
    }
    if (opts.strokes !== false) {
      const st = [];
      for (const o of objs) { if (isP(o) || !GEO.has(o.t) || hiddenObj(o)) continue; st.push(clipTxt(describeObj(o), 80)); }
      if (st.length) out.push('NÉT ĐÃ VẼ: ' + st.slice(0, 40).join('; ') + (st.length > 40 ? '… (+' + (st.length - 40) + ')' : ''));
    }
    return out.join('\n');
  }
  function focusList(f, pts) { if (!f) return null; const a = (Array.isArray(f) ? f : String(f).split(/[\s,;]+/)).map(s => String(s).trim()).filter(Boolean); const ok = a.filter(n => pts[n]); return ok.length ? ok : null; }
  /* mỗi lần gọi dựng MỘT ngữ cảnh (cảnh + các bản vẽ) dùng chung cho mọi khẳng định trong lần gọi đó */
  function context(opts) {
    needPlane();
    const sc = scene(opts), n = Object.keys(sc.pts).length;
    if (n < 3) throw new Error('Hình có ' + n + ' điểm hiển thị có tên chữ HOA (cần ≥ 3).' + (sc.hidden.length ? ' Đang ẩn ' + sc.hidden.length + ' điểm: bật "gồm cả điểm ẩn".' : ''));
    const want = opts.instances == null ? 12 : Math.max(0, Math.min(40, opts.instances | 0));
    const gi = want >= 3 ? genInstances(sc, want, opts) : { list: [], info: { want, tried: 0, got: 0, free: 0, amp: null, ms: 0, note: want ? null : 'Không đối chiếu nhiều bản vẽ (theo yêu cầu).' } };
    return { sc, gi, n };
  }
  const instInfo = gi => ({ want: gi.info.want, got: gi.list.length, refined: gi.list.length >= 3, amp: gi.info.amp, ms: gi.info.ms, free: gi.info.free, note: gi.info.note || undefined });
  function readFigure0(opts) {
    opts = opts || {};
    const t0 = now();
    try {
      const cx = context(opts), sc = cx.sc, names = Object.keys(sc.pts);
      const extra = composeExtra(sc, opts);
      const maxChars = Math.max(3000, opts.maxChars || 9000);
      const desc = F.describe(sc.pts, { instances: cx.gi.list, edges: sc.edges, focus: focusList(opts.focus, sc.pts), header: 1, maxChars: Math.max(2500, maxChars - extra.length - 700) });
      const head = ['GEOMETRY STUDIO · HÌNH ĐANG VẼ · GSFacts ' + F.version,
        '(Mọi dòng dưới đây là SỰ THẬT VỀ HÌNH, tính từ toạ độ thật trên trang — KHÔNG phải lời giải. Dùng để biết hình có gì rồi tự lập luận; kết luận vẫn phải CHỨNG MINH bằng lý luận, không được viện "đo thấy đúng".)'];
      const notes = sc.notes.concat(cx.gi.info.note ? [cx.gi.info.note] : []);
      if (/^TRÙNG HỢP — /m.test(desc)) notes.push('Mục TRÙNG HỢP: nếu đó là GIẢ THIẾT của đề (ví dụ ba điểm cho sẵn thẳng hàng, một góc cho bằng 60°) thì phải DỰNG bằng ràng buộc (Point(đường), Midpoint, Intersect, Circle…) thay vì đặt tay toạ độ; nếu không, Soi fact coi đó là trùng hợp.');
      const r4 = x => Math.round(x * 1e4) / 1e4;
      const coords = opts.coords ? '\nTOẠ ĐỘ (chỉ để KIỂM CHỨNG con số; không dùng toạ độ làm lập luận chứng minh): ' + names.map(n => n + '(' + r4(sc.pts[n][0]) + '; ' + r4(sc.pts[n][1]) + ')').join(' ') : '';
      const text = head.join('\n') + '\n' + desc + (extra ? '\n' + extra : '') + coords + (notes.length ? '\nLƯU Ý: ' + notes.join(' ') : '');
      return { ok: true, text, points: names.length, names, hidden: sc.hidden, skipped: sc.skipped, circles: Object.keys(sc.circles), instances: instInfo(cx.gi), ms: Math.round(now() - t0), version: F.version };
    } catch (e) { return { ok: false, error: String((e && e.message) || e) }; }
  }

  /* =============================================================== kiểm khẳng định / lời giải */
  const COUNT_ORDER = ['ĐÚNG', 'SAI', 'GẦN ĐÚNG', 'SUY BIẾN', 'THIẾU ĐIỂM', 'LỖI CÚ PHÁP', 'KHÔNG HỖ TRỢ', 'LỖI'];
  const isAcc = r => r.ok === true && /CHỈ ĐÚNG|CÙNG THỨ TỰ/.test(r.generic || '');
  const slim = r => { const o = { claim: r.claim, verdict: r.verdict, ok: r.ok, explain: r.explain }; if (r.src) o.src = r.src; if (r.suggest) o.suggest = r.suggest; if (r.holdsIn) o.holdsIn = r.holdsIn; if (r.generic) o.generic = r.generic; if (r.level) o.level = r.level; if (isAcc(r)) o.accidental = true; return o; };
  const summarize = res => { const counts = {}; for (const r of res) counts[r.verdict] = (counts[r.verdict] || 0) + 1; return { counts, accidental: res.filter(isAcc).length, wrong: res.filter(r => r.ok === false || r.ok === null).length }; };
  const checkOne = (cx, claim) => F.checkWith(cx.sc.pts, claim, { instances: cx.gi.list.length >= 3 ? cx.gi.list : null, circles: cx.sc.circles });
  function claimLines(src) {
    const lines = Array.isArray(src) ? src : String(src || '').split(/\r?\n/);
    return lines.map(s => String(s).trim()).filter(s => s && !/^(#|\/\/|%)/.test(s));
  }
  const HELP_FAIL = 'Không đọc được. Viết theo cú pháp gọn (vd: right B A C) hoặc câu như "Tam giác ABC vuông tại A" — xem mục "Cú pháp".';
  function runLine(cx, raw) {
    let compact = true; try { F.parse(raw); } catch (e) { compact = false; }
    if (compact) { const r = checkOne(cx, raw); return [r]; }
    const ex = X.extractAll(raw);
    if (ex.claims.length) {
      const out = ex.claims.map(c => Object.assign(checkOne(cx, c.claim), { src: raw, claim: c.claim }));
      // Câu tự nhiên chỉ đọc được MỘT PHẦN: phần đã đọc vẫn được kiểm, nhưng cả dòng không được tính là đã kiểm trọn — buộc viết lại bằng cú pháp gọn.
      const pn = ex.partial && ex.partial.length ? ex.partial[0].note : (ex.unparsed && ex.unparsed.length ? 'có phần câu chưa đọc được' : '');
      if (pn) out.push({ claim: raw, ok: null, verdict: 'LỖI CÚ PHÁP', explain: 'Câu này chỉ được đọc MỘT PHẦN (' + pn + '): phần chưa đọc KHÔNG được kiểm chứng. Viết lại từng ý thành khẳng định cú pháp gọn (mục "Cú pháp").' });
      return out;
    }
    return [{ claim: raw, ok: null, verdict: 'LỖI CÚ PHÁP', explain: HELP_FAIL }];
  }
  function checkClaims0(src, opts) {
    opts = opts || {};
    const t0 = now();
    try {
      const lines = claimLines(src);
      if (!lines.length) return { ok: false, error: 'Chưa có khẳng định nào. Mỗi dòng một khẳng định (cú pháp gọn hoặc câu tiếng Việt).' };
      if (lines.length > 300) return { ok: false, error: 'Tối đa 300 dòng mỗi lần (đang có ' + lines.length + ').' };
      const cx = context(opts), res = [];
      for (const ln of lines) for (const r of runLine(cx, ln)) res.push(r);
      const sm = summarize(res);
      return Object.assign({ ok: true, total: res.length, results: res.map(slim), report: F.formatReport({ results: res }, { maxChars: opts.maxChars || 12000 }), instances: instInfo(cx.gi), notes: cx.sc.notes, ms: Math.round(now() - t0) }, sm);
    } catch (e) { return { ok: false, error: String((e && e.message) || e) }; }
  }
  function checkSolution0(text, opts) {
    opts = opts || {};
    const t0 = now();
    try {
      const tx = String(text == null ? '' : text);
      if (tx.trim().length < 5) return { ok: false, error: 'Chưa có lời giải. Dán lời giải (LaTeX hoặc chữ thường).' };
      if (tx.length > 60000) return { ok: false, error: 'Lời giải quá dài (' + tx.length + ' ký tự, tối đa 60000): kiểm từng phần.' };
      const cx = context(opts);
      const R = X.check(F, tx, cx.sc.pts, cx.gi.list.length >= 3 ? cx.gi.list : null, cx.sc.circles);
      const sm = summarize(R.results);
      const noClaims = !R.results.length;
      return Object.assign({ ok: true, total: R.results.length, results: R.results.map(slim), unparsed: (R.unparsed || []).map(u => u.src || u), partial: (R.partial || []).map(u => ({ src: u.src, note: u.note })), report: F.formatReport(R, { maxChars: opts.maxChars || 12000 }), instances: instInfo(cx.gi), notes: cx.sc.notes, warning: noClaims ? 'Không trích được khẳng định nào về hình từ văn bản này: kiểm tra xem đã dán đúng lời giải chưa, hoặc viết từng khẳng định theo cú pháp gọn (công cụ "Kiểm khẳng định").' : undefined, ms: Math.round(now() - t0) }, sm);
    } catch (e) { return { ok: false, error: String((e && e.message) || e) }; }
  }

  const readFigure = o => cleanDeep(readFigure0(o)), checkClaims = (a, o) => cleanDeep(checkClaims0(a, o)), checkSolution = (a, o) => cleanDeep(checkSolution0(a, o));
  const API = { version: VER, engine: F.version, scene, instances: instancesOf, read: readFigure, check: checkClaims, solution: checkSolution, syntax: () => F.syntaxText(), openDlg: () => { }, isPlane };
  root.GSFactsApp = API;

  /* =============================================================== giao diện */
  if (doc.documentElement.classList.contains('embed')) { console.info('[GS-facts] sẵn sàng (bản nhúng: không có giao diện)'); return; }
  const ICON = '<svg class="ic" viewBox="0 0 24 24" focusable="false" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5.5 5.5"/><path d="m8 10.5 2 2 3.5-4"/></svg>';
  doc.body.insertAdjacentHTML('beforeend',
    '<dialog id="gsf" aria-labelledby="gsft"><div class="gsf-h"><h2 id="gsft">Soi fact</h2><span class="gsf-chip" id="gsfchip"></span><button type="button" class="ghost" data-f="close">Đóng</button></div>' +
    '<div class="gsf-tabbar"><div class="tzseg" role="tablist" aria-label="Chức năng Soi fact">' +
    '<button type="button" role="tab" id="gsf-tab-read" data-f="tab" data-t="read" aria-controls="gsf-p-read">Đọc hình</button>' +
    '<button type="button" role="tab" id="gsf-tab-claims" data-f="tab" data-t="claims" aria-controls="gsf-p-claims">Kiểm khẳng định</button>' +
    '<button type="button" role="tab" id="gsf-tab-sol" data-f="tab" data-t="sol" aria-controls="gsf-p-sol">Kiểm lời giải</button></div></div>' +
    '<div class="gsf-b">' +
    /* --- đọc hình --- */
    '<section id="gsf-p-read" role="tabpanel" aria-labelledby="gsf-tab-read">' +
    '<p class="gsf-mu">Liệt kê những gì hình <b>thật sự</b> có (thẳng hàng theo thứ tự, vuông góc, đồng viên, tam giác cân…) và các <b>bẫy</b> (ba điểm thẳng hàng không phải tam giác, ABDC không phải tứ giác ABCD…). Sao chép cho AI trước khi nhờ giải, để AI khỏi “hiểu sai thế hình”.</p>' +
    '<div class="gsf-row"><label class="gsf-chk"><input type="checkbox" id="gsf-hid"> Gồm cả điểm ẩn</label>' +
    '<label class="gsf-fld">Đối chiếu <input type="number" id="gsf-n" min="0" max="40" value="12" inputmode="numeric"> bản vẽ</label>' +
    '<label class="gsf-fld gsf-grow">Chỉ quanh điểm <input type="text" id="gsf-focus" placeholder="vd: H D E (bỏ trống = cả hình)" spellcheck="false" autocomplete="off"></label></div>' +
    '<div class="gsf-row"><button type="button" class="primary" data-f="read">Đọc hình</button><button type="button" data-f="copy" data-w="read">Sao chép cho AI</button></div>' +
    '<div class="gsf-st" id="gsf-st-read" role="status" aria-live="polite"></div><pre class="gsf-pre" id="gsf-out-read" tabindex="0" aria-label="Kết quả đọc hình"></pre></section>' +
    /* --- kiểm khẳng định --- */
    '<section id="gsf-p-claims" role="tabpanel" aria-labelledby="gsf-tab-claims" hidden>' +
    '<p class="gsf-mu">Mỗi dòng một khẳng định về hình — viết theo cú pháp gọn hoặc câu tiếng Việt. Kết quả cho biết <b>đúng / sai / chỉ trùng hợp</b> và vì sao.</p>' +
    '<label class="gsf-lb" for="gsf-claims">Khẳng định</label><textarea id="gsf-claims" rows="5" spellcheck="false" placeholder="Tam giác ABC vuông tại A&#10;A, H, B thẳng hàng&#10;sim E D C ~ B A C&#10;quad A B D C"></textarea>' +
    '<div class="gsf-row"><button type="button" class="primary" data-f="check">Kiểm</button><button type="button" data-f="example">Điền ví dụ</button><button type="button" data-f="copy" data-w="claims">Sao chép kết quả</button></div>' +
    '<details class="gsf-syn"><summary>Cú pháp gọn và ví dụ</summary><div id="gsf-syn"></div></details>' +
    '<div class="gsf-st" id="gsf-st-claims" role="status" aria-live="polite"></div><div id="gsf-out-claims" class="gsf-cards"></div></section>' +
    /* --- kiểm lời giải --- */
    '<section id="gsf-p-sol" role="tabpanel" aria-labelledby="gsf-tab-sol" hidden>' +
    '<p class="gsf-mu">Dán lời giải (LaTeX hoặc chữ thường). Soi fact chỉ kiểm các khẳng định <b>về hình</b> trong lời giải (tam giác, thẳng hàng, song song, góc bằng, đồng dạng…) so với hình đang vẽ; <b>không chấm lập luận</b>, không giải bài.</p>' +
    '<label class="gsf-lb" for="gsf-sol">Lời giải</label><textarea id="gsf-sol" rows="9" spellcheck="false" placeholder="Dán lời giải vào đây…"></textarea>' +
    '<div class="gsf-row"><button type="button" class="primary" data-f="solve">Kiểm lời giải</button><button type="button" data-f="copy" data-w="sol">Sao chép báo cáo cho AI</button></div>' +
    '<div class="gsf-st" id="gsf-st-sol" role="status" aria-live="polite"></div><div class="gsf-chips" id="gsf-chips-sol"></div><pre class="gsf-pre" id="gsf-out-sol" tabindex="0" aria-label="Báo cáo kiểm lời giải"></pre></section>' +
    '</div></dialog>');
  const dlg = $1('#gsf'), chip = $1('#gsfchip');
  const topA = $1('.top-actions'), thmBtn = $1('#thm');
  const btn = doc.createElement('button'); btn.id = 'gsfBtn'; btn.type = 'button'; btn.className = 'ib gsf-btn'; btn.innerHTML = ICON;
  btn.title = 'Soi fact: kiểm hình và lời giải bằng toạ độ thật'; btn.setAttribute('aria-label', 'Soi fact');
  if (topA && thmBtn) topA.insertBefore(btn, thmBtn); else if (topA) topA.appendChild(btn);

  const S = { tab: 'read', last: { read: '', claims: '', sol: '' }, busy: false };
  const paint = () => new Promise(r => root.setTimeout(r, 30));
  const setSt = (w, msg, cls) => { const el = $1('#gsf-st-' + w); if (el) { el.textContent = msg || ''; el.dataset.k = cls || ''; } };
  const fmtMs = ms => ms < 950 ? ms + ' ms' : (ms / 1000).toFixed(1).replace('.', ',') + ' giây';
  const instMsg = i => i.refined ? 'đã đối chiếu ' + i.got + ' bản vẽ cùng cấu hình' : (i.want ? 'Lưu ý: chưa lọc được trùng hợp (chỉ ' + i.got + ' bản vẽ)' : 'không đối chiếu nhiều bản vẽ');
  function tab(t) {
    S.tab = t;
    for (const b of dlg.querySelectorAll('[data-f=tab]')) { const on = b.dataset.t === t; b.setAttribute('aria-selected', on ? 'true' : 'false'); b.tabIndex = on ? 0 : -1; }
    for (const id of ['read', 'claims', 'sol']) { const p = $1('#gsf-p-' + id); if (p) p.hidden = id !== t; }
  }
  function chipUpdate() {
    let n = 0; try { n = Object.keys(scene({ hidden: !!($1('#gsf-hid') || {}).checked }).pts).length; } catch (e) { /* bỏ qua */ }
    chip.textContent = isPlane() ? n + ' điểm' : 'chỉ Hình phẳng'; chip.dataset.st = isPlane() ? 'on' : 'err';
  }
  function opts() { return { hidden: !!$1('#gsf-hid').checked, instances: Math.max(0, Math.min(40, parseInt($1('#gsf-n').value, 10) || 0)), focus: $1('#gsf-focus').value.trim() || null }; }
  async function busy(fn, w, label) {
    if (S.busy) return; S.busy = true;
    const prev = doc.activeElement, bs = dlg.querySelectorAll('button'); bs.forEach(b => { b.disabled = true; });
    setSt(w, label || 'Đang làm…', 'run'); await paint();
    try { await fn(); } catch (e) { setSt(w, String((e && e.message) || e), 'err'); }
    finally {
      S.busy = false; bs.forEach(b => { b.disabled = false; }); chipUpdate();
      /* nút đang có tiêu điểm bị vô hiệu hoá thì trình duyệt bỏ mất tiêu điểm: trả lại cho người dùng */
      if (prev && prev !== doc.body && prev.isConnected && dlg.contains(prev) && doc.activeElement !== prev && !prev.disabled) prev.focus({ preventScroll: true });
    }
  }
  const doRead = () => busy(async () => {
    const r = readFigure(opts()), out = $1('#gsf-out-read');
    if (!r.ok) { out.textContent = ''; S.last.read = ''; setSt('read', r.error, 'err'); return; }
    out.textContent = r.text; S.last.read = r.text;
    setSt('read', r.points + ' điểm · ' + instMsg(r.instances) + ' · ' + fmtMs(r.ms) + (r.instances.note ? ' — ' + r.instances.note : ''), r.instances.refined || !r.instances.want ? 'ok' : 'warn');
  }, 'read', 'Đang đọc hình…');
  const VCLS = r => r.accidental ? 'warn' : r.ok === true ? 'ok' : r.ok === false ? 'bad' : 'warn';
  function cardHtml(r) {
    const v = r.accidental ? 'ĐÚNG (trùng hợp)' : r.verdict;
    return '<div class="gsf-card ' + VCLS(r) + '"><div class="gsf-c1"><span class="gsf-v">' + esc(v) + '</span><code>' + esc(r.claim) + '</code></div>' +
      (r.src && r.src !== r.claim ? '<div class="gsf-src">câu gốc: ' + esc(clipTxt(r.src, 160)) + '</div>' : '') +
      '<div class="gsf-ex">' + esc(r.explain || '') + '</div>' +
      (r.suggest ? '<div class="gsf-sg">Gợi ý: ' + esc(r.suggest) + '</div>' : '') +
      (r.holdsIn ? '<div class="gsf-gn">' + (r.accidental ? 'Lưu ý: ' : '') + esc(r.generic || ('đúng ở ' + r.holdsIn + ' bản vẽ')) + '</div>' : '') + '</div>';
  }
  const doCheck = () => busy(async () => {
    const r = checkClaims($1('#gsf-claims').value, opts()), out = $1('#gsf-out-claims');
    if (!r.ok) { out.innerHTML = ''; S.last.claims = ''; setSt('claims', r.error, 'err'); return; }
    out.innerHTML = r.results.map(cardHtml).join(''); S.last.claims = r.report;
    const bits = COUNT_ORDER.filter(k => r.counts[k]).map(k => k + ' ' + r.counts[k]);
    setSt('claims', bits.join(' · ') + (r.accidental ? ' · ' + r.accidental + ' chỉ do trùng hợp' : '') + ' — ' + instMsg(r.instances) + ' · ' + fmtMs(r.ms), r.wrong || r.accidental ? 'warn' : 'ok');
  }, 'claims', 'Đang kiểm…');
  const doSolve = () => busy(async () => {
    const r = checkSolution($1('#gsf-sol').value, opts()), out = $1('#gsf-out-sol'), ch = $1('#gsf-chips-sol');
    if (!r.ok) { out.textContent = ''; ch.innerHTML = ''; S.last.sol = ''; setSt('sol', r.error, 'err'); return; }
    out.textContent = r.report; S.last.sol = r.report;
    ch.innerHTML = COUNT_ORDER.filter(k => r.counts[k]).map(k => '<span class="gsf-k ' + (k === 'ĐÚNG' ? 'ok' : k === 'SAI' ? 'bad' : 'warn') + '">' + esc(k) + ' ' + r.counts[k] + '</span>').join('') + (r.accidental ? '<span class="gsf-k warn">trùng hợp ' + r.accidental + '</span>' : '') + (r.unparsed && r.unparsed.length ? '<span class="gsf-k warn">chưa đọc được ' + r.unparsed.length + ' câu</span>' : '') + (r.partial && r.partial.length ? '<span class="gsf-k warn">đọc một phần ' + r.partial.length + ' câu</span>' : '');
    setSt('sol', r.total + ' khẳng định về hình — ' + instMsg(r.instances) + ' · ' + fmtMs(r.ms) + (r.warning ? ' — ' + r.warning : ''), r.warning || r.wrong ? 'warn' : 'ok');
  }, 'sol', 'Đang kiểm lời giải…');
  async function copyText(txt, b) {
    const old = b ? b.textContent : '';
    try { await navigator.clipboard.writeText(txt); }
    catch (e) { const ta = doc.createElement('textarea'); ta.value = txt; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0'; dlg.appendChild(ta); ta.select(); try { doc.execCommand('copy'); } catch (x) { /* bỏ qua */ } ta.remove(); }
    if (b) { b.textContent = 'Đã chép'; root.setTimeout(() => { b.textContent = old; }, 1700); }
  }
  function example() {
    let nm = []; try { nm = Object.keys(scene({ hidden: !!$1('#gsf-hid').checked }).pts); } catch (e) { /* bỏ qua */ }
    const [a, b, c, d] = nm.length >= 4 ? nm : ['A', 'B', 'C', 'D'];
    $1('#gsf-claims').value = ['tri ' + a + ' ' + b + ' ' + c, 'Ba điểm ' + a + ', ' + b + ', ' + c + ' thẳng hàng', 'Tam giác ' + a + b + c + ' vuông tại ' + b, 'quad ' + a + ' ' + b + ' ' + c + ' ' + d, 'quad ' + a + ' ' + b + ' ' + d + ' ' + c, 'len ' + a + b + ' < ' + c + d].join('\n');
  }
  function synHtml() {
    let g = '', h = '';
    for (const [grp, , form, mean] of F.syntax) { if (grp !== g) { if (g) h += '</tbody>'; g = grp; h += '<tbody><tr class="gsf-sg-h"><th colspan="2">' + esc(grp) + '</th></tr>'; } h += '<tr><td><code>' + esc(form) + '</code></td><td>' + esc(mean) + '</td></tr>'; }
    return '<table class="gsf-tbl">' + h + '</tbody></table><p class="gsf-mu">Tên điểm viết HOA, cách nhau dấu cách. Thứ tự đỉnh quan trọng: <code>quad A B C D</code> khác <code>quad A B D C</code>. Mọi câu tiếng Việt/LaTeX cũng được: “A, H, B thẳng hàng”, “$\\triangle EDC \\sim \\triangle BAC$”.</p>';
  }
  function openDlg(t) {
    if (!dlg.open) dlg.showModal();
    if (t) tab(t);
    chipUpdate();
    if (!$1('#gsf-syn').firstChild) $1('#gsf-syn').innerHTML = synHtml();
    if (S.tab === 'read' && !S.last.read && isPlane()) doRead();
  }
  API.openDlg = openDlg;
  btn.addEventListener('click', () => openDlg());
  dlg.addEventListener('click', e => {
    const b = e.target.closest('[data-f]'); if (!b || b.disabled) return;
    switch (b.dataset.f) {
      case 'close': dlg.close(); break;
      case 'tab': tab(b.dataset.t); break;
      case 'read': doRead(); break;
      case 'check': doCheck(); break;
      case 'solve': doSolve(); break;
      case 'example': example(); $1('#gsf-claims').focus(); break;
      case 'copy': { const w = b.dataset.w, t = S.last[w]; if (!t) { setSt(w, 'Chưa có kết quả để sao chép: bấm nút kiểm trước.', 'warn'); break; } copyText(t, b); break; }
    }
  });
  dlg.addEventListener('keydown', e => {
    const t = e.target;
    if (t && t.getAttribute && t.getAttribute('role') === 'tab' && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
      const ids = ['read', 'claims', 'sol'], i = ids.indexOf(S.tab), j = (i + (e.key === 'ArrowRight' ? 1 : 2)) % 3; tab(ids[j]); $1('#gsf-tab-' + ids[j]).focus(); e.preventDefault();
    }
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { if (S.tab === 'claims') doCheck(); else if (S.tab === 'sol') doSolve(); else doRead(); e.preventDefault(); }
  });
  $1('#gsf-hid').addEventListener('change', () => { chipUpdate(); S.last.read = ''; });
  tab('read');
  console.info('[GS-facts] sẵn sàng · engine ' + F.version);
})(window);
