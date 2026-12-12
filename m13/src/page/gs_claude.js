/* gs_claude.js — "Kết nối Claude" cho Geometry Studio: cho Claude (qua MCP) điều khiển CHÍNH trang này như người dùng.
 *
 *   Claude ──MCP──▶ Cloudflare Worker (miễn phí) ──WebSocket──▶ trang này ──▶ lệnh/kiểu dáng/engine/TikZ thật của web
 *
 * · Trang chủ động mở WebSocket tới máy chủ cầu nối của thầy (không mở cổng nào trên máy thầy).
 * · Mỗi lệnh của Claude chạy tuần tự, là MỘT bước hoàn tác (Ctrl+Z) và hiện trong "Nhật ký" của hộp thoại.
 * · Không sửa app.js: chỉ dùng hàm/biến toàn cục của web (runInput, commit, objs, TZ, tzRender, …) và engine (GSEngine) nếu có.
 */
(function (root) {
  'use strict';
  if (typeof objs === 'undefined' || typeof runInput !== 'function' || typeof TZ === 'undefined' || typeof commit !== 'function') { console.warn('[GS-claude] không thấy mã Geometry Studio'); return; }
  const doc = root.document, $1 = s => doc.querySelector(s), GE = root.GSEngine || null;
  if (doc.documentElement.classList.contains('embed')) return;           // bản nhúng trong website khác: không mở kết nối
  const BRIDGE_VER = '1.0', WEB_VER = '14.4';
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // Chờ bằng MessageChannel (không bị trình duyệt hãm khi tab chạy nền như setTimeout) để Claude vẫn làm việc khi thầy/cô chuyển sang tab khác.
  let _ch = null; const _q = [];
  const tick = () => new Promise(r => { if (typeof MessageChannel === 'undefined') { setTimeout(r, 0); return; } if (!_ch) { _ch = new MessageChannel(); _ch.port1.onmessage = () => { const f = _q.shift(); if (f) f(); }; } _q.push(r); _ch.port2.postMessage(0); });
  const sleep = async ms => { const t0 = performance.now(); do { await tick(); } while (performance.now() - t0 < ms); };
  const LEVEL = v => (v === 'full' || v === 'deep' || v === 'normal') ? 'full' : 'quick';
  const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* bỏ qua */ } };
  const KEY = { server: 'gs_claude_server', token: 'gs_claude_token', on: 'gs_claude_on', snaps: 'gs_claude_snaps' };
  const cfg = () => root.GS_CONFIG || {};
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
  const r4 = x => Math.round(x * 1e4) / 1e4;
  const TAB = Math.random().toString(36).slice(2, 8);

  /* =============================================================== tiện ích trạng thái web */
  const isPlane = () => typeof GS_CUR === 'undefined' || GS_CUR === 'plane';
  function needPlane(what) {
    if (!isPlane()) throw new Error(`Đang ở mô-đun "${GS_CUR}". ${what} chỉ dùng được ở Hình phẳng (plane): gọi gs_view {module:"plane"} trước, hoặc dùng gs_ui để thao tác tay ở mô-đun này.`);
  }
  const nameMap = () => { try { return names(); } catch (e) { return {}; } };
  function lev(a, b) { const m = a.length, n = b.length; if (!m) return n; if (!n) return m; let p = Array.from({ length: n + 1 }, (_, j) => j); for (let i = 1; i <= m; i++) { const q = [i]; for (let j = 1; j <= n; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = q; } return p[n]; }
  function closest(word, list, k = 3) { const w = String(word).toLowerCase(); return list.map(x => [x, lev(w, String(x).toLowerCase())]).filter(([x, d]) => d <= Math.max(2, Math.floor(w.length / 3)) || String(x).toLowerCase().startsWith(w)).sort((a, b) => a[1] - b[1]).slice(0, k).map(x => x[0]); }
  function findObj(n) {
    const m = nameMap(), o = m[n];
    if (o) return o;
    const all = objs.map(x => x.n), near = closest(n, all);
    throw new Error(`Không có đối tượng tên "${n}".` + (near.length ? ' Gần giống: ' + near.join(', ') + '.' : ' Đối tượng đang có: ' + (all.slice(0, 30).join(', ') || '(trống)') + '.'));
  }
  const typeName = o => (typeof TN !== 'undefined' && TN[o.t]) || o.t;
  const MEASURE = { Ang: o => r4(o.v.th * 180 / Math.PI), Len: o => r4(o.v.d), Area: o => r4(o.v.val), Slope: o => r4(o.v.val) };

  function objInfo(o, full) {
    const info = { name: o.n, kind: o.t, kindVn: typeName(o) };
    try { info.def = plain(defn(o)); } catch (e) { info.def = o.n; }
    try { info.value = o.v ? plain(valText(o)) : 'không xác định'; } catch (e) { info.value = '?'; }
    if (o.v && typeof isP === 'function' && isP(o) && Array.isArray(o.v)) info.xy = [r4(o.v[0]), r4(o.v[1])];
    if (o.v && MEASURE[o.t]) { try { info.number = MEASURE[o.t](o); } catch (e) { /* bỏ qua */ } }
    if (o.s && o.s.sh === 0) info.hidden = true;
    if (full) {
      try { info.deps = refs(o).map(id => byId(id)).filter(Boolean).map(x => x.n); } catch (e) { /* bỏ qua */ }
      info.style = Object.assign({}, o.s);
      try { if (typeof PAR !== 'undefined' && PAR[o.t]) info.params = PAR[o.t].map(([i, l]) => ({ index: i, label: l, value: o.a[i] })); } catch (e) { /* bỏ qua */ }
      try { info.role = roleOf(o); } catch (e) { /* bỏ qua */ }
    }
    return info;
  }
  const brief = o => { const i = objInfo(o, false); return { name: i.name, kind: i.kind, def: i.def, value: i.value, ...(i.xy ? { xy: i.xy } : {}), ...(i.number != null ? { number: i.number } : {}), ...(i.hidden ? { hidden: true } : {}) }; };
  /** Các nét đang hiện trên hình (mọi đối tượng nhìn thấy không phải điểm): để Claude đối chiếu với đề bài. */
  const strokeList = () => objs.filter(o => !isP(o) && !(o.s && o.s.sh === 0) && o.v && !['Expr', 'Slider', 'Txt', 'Check'].includes(o.t)).map(o => { let d = o.n; try { d = plain(defn(o)); } catch (e) { /* bỏ qua */ } return { name: o.n, kind: o.t, def: d }; });

  function pickTz() {
    const k = ['wrap', 'size', 'mode', 'fit', 'font', 'tfont', 'lw', 'pt', 'prec', 'engine', 'theme', 'axes', 'grid', 'win', 'docpt', 'place', 'slotW', 'engLab', 'engSize', 'cap', 'lab'], o = {};
    for (const x of k) if (TZ[x] !== undefined) o[x] = TZ[x];
    return o;
  }

  /* =============================================================== thao tác: status / scene */
  function opStatus() {
    const sup = GE ? GE.supported() : { ok: false, why: 'engine chưa nạp' };
    return {
      app: 'Geometry Studio', web: WEB_VER, bridge: BRIDGE_VER, module: typeof GS_CUR === 'undefined' ? 'plane' : GS_CUR,
      objects: objs.length, canUndo: hi > 0, canRedo: hi < hist.length - 1,
      engine: { available: !!GE, usable: !!sup.ok, why: sup.ok ? undefined : sup.why },
      facts: root.GSFactsApp ? { available: true, engine: root.GSFactsApp.engine, tools: ['gs_read_figure', 'gs_check_facts', 'gs_check_solution'] } : { available: false },
      view: { grid: !!G.grid, axes: !!G.axes, numbers: G.nums !== 0, snap: !!G.snap, decimals: G.dec, zoom: r4(G.view.s) },
      figureTheme: TZ.theme, export: pickTz(), tab: { visible: !doc.hidden },
      commands: Object.keys(CMDS).length,
    };
  }
  function opScene(a) {
    let list = objs;
    if (Array.isArray(a.names) && a.names.length) list = a.names.map(findObj);
    return { module: typeof GS_CUR === 'undefined' ? 'plane' : GS_CUR, count: list.length, objects: list.map(o => objInfo(o, a.detail === 'full')) };
  }

  /* =============================================================== thao tác: run */
  function normLines(c) {
    const arr = Array.isArray(c) ? c : String(c == null ? '' : c).split('\n');
    return arr.flatMap(x => String(x).split('\n')).map(x => x.trim()).filter(x => x && !x.startsWith('#') && !x.startsWith('//'));
  }
  // Tên đối tượng hợp lệ theo đúng luật của ô lệnh web: mỗi ký tự là chữ cái, hoặc chữ số (không đứng đầu).
  const validName = t => !!t && [...t].every((c, i) => (c.toLowerCase() !== c.toUpperCase()) || (i > 0 && '0123456789'.includes(c)));
  // Tên mới mà web hiểu là phép NHÂN các đối tượng đã có (vd "BC" khi B, C đã có) hoặc là tên hàm/hằng (tg, sin, pi...) thì ô lệnh không cho dùng làm tên.
  function looksLikeProduct(t, skip) {
    try { const N = Object.assign({}, nameMap()); if (skip) delete N[skip]; return !N[t] && typeof lex === 'function' && lex(t, N).length > 0; } catch (e) { return false; }
  }
  const isFnName = t => { try { return typeof lex === 'function' && lex(t, {}).length > 0; } catch (e) { return false; } };
  /** Tách t thành các đối tượng đang có (ưu tiên tên dài) và số; null nếu không tách được. */
  function splitProduct(t) {
    const keys = Object.keys(nameMap()).sort((a, b) => b.length - a.length), memo = new Map();
    const go = i => {
      if (i === t.length) return []; if (memo.has(i)) return memo.get(i);
      let res = null;
      for (const k of keys) if (t.startsWith(k, i)) { const r = go(i + k.length); if (r) { res = [k, ...r]; break; } }
      if (!res) { const m = /^\d+/.exec(t.slice(i)); if (m) { const r = go(i + m[0].length); if (r) res = [m[0], ...r]; } }
      memo.set(i, res); return res;
    };
    return go(0);
  }
  function didYouMean(line, msg) {
    const nm = /^\s*([^=\s(]+)\s*=(?!=)/.exec(line);
    if (nm) {
      const L = nm[1];
      if (!validName(L)) return `Tên "${L}" không dùng được trong ô lệnh: chỉ gồm chữ cái và chữ số (số không đứng đầu), không có dấu nháy (') hay gạch dưới (_). Ví dụ: A1, M, d, hb.`;
      if (looksLikeProduct(L)) {
        const sp = isFnName(L) ? null : splitProduct(L);
        return sp ? `Tên "${L}" bị web hiểu là phép nhân ${sp.join(' × ')} vì các đối tượng đó đã có (kể cả đối tượng tự đặt tên f, g, h… do lệnh lồng nhau tạo ra). Đặt tên chưa dùng, nên là từ ngắn có ít nhất một chữ chưa có đối tượng nào mang tên đó: tam, dcao, goc1, hb.`
          : `Tên "${L}" trùng tên hàm/hằng có sẵn của web (sin, cos, tan, tg, cotg, ln, log, pi, e...). Đặt tên khác, ví dụ tam, dcao, hb.`;
      }
    }
    if (/đã được dùng/.test(msg)) return 'Tên này đã có: chọn tên khác, hoặc xoá đối tượng cũ bằng gs_edit {action:"delete"}.';
    if (/Không kẻ được tiếp tuyến/.test(msg)) return 'Điểm nằm TRÊN hoặc TRONG đường tròn nên không có tiếp tuyến từ điểm đó. Tiếp tuyến tại điểm A thuộc đường tròn tâm O: k=Line(O,A) rồi t=PerpendicularLine(A,k).';
    const m = /([A-Za-z]+)\s*\(/.exec(line); if (!m) return undefined;
    const fn = m[1];
    if (CMDS[fn] !== undefined) return 'Cú pháp: ' + fn + CMDS[fn];
    const near = closest(fn, Object.keys(CMDS)); return near.length ? 'Lệnh "' + fn + '" không có. Gần giống: ' + near.map(k => k + CMDS[k]).join(' | ') : undefined;
  }
  /** Chạy một dòng như ô lệnh: lỗi thì hoàn nguyên dòng đó. Trả { ok, created[], changed[], error? }. Không commit. */
  function runLine(line) {
    const n0 = nid, before = new Map(objs.map(o => [o.id, JSON.stringify(o.a)]));
    try {
      runInput(line); recompute();
      const created = objs.filter(o => o.id >= n0), changed = objs.filter(o => o.id < n0 && before.has(o.id) && before.get(o.id) !== JSON.stringify(o.a)).map(o => o.n);
      return { ok: true, created: created.map(brief), changed };
    } catch (x) {
      objs = objs.filter(o => o.id < n0); nid = n0; recompute();
      const msg = String((x && x.message) || x), hint = didYouMean(line, msg);
      return { ok: false, error: msg, ...(hint ? { hint } : {}) };
    }
  }
  function runLines(lines, stop) {
    const results = []; let ok = 0, bad = 0;
    for (const line of lines) {
      const r = runLine(line);
      if (r.ok) { ok++; results.push({ line, ok: true, created: r.created, ...(r.changed.length ? { changed: r.changed } : {}) }); }
      else { bad++; results.push({ line, ok: false, error: r.error, ...(r.hint ? { hint: r.hint } : {}) }); if (stop) break; }
    }
    return { results, ok, bad, notRun: lines.length - results.length };
  }
  async function opRun(a) {
    needPlane('gs_run');
    const lines = normLines(a.commands); if (!lines.length) throw new Error('Không có lệnh nào để chạy.');
    const r = runLines(lines, a.stop_on_error !== false);
    if (r.ok) commit();
    // Lệnh nhiều thì thu gọn kết quả thành công (chỉ tên đối tượng) để khỏi tràn giới hạn kết quả của Claude.
    const results = lines.length > 25 ? r.results.map(x => x.ok ? { line: x.line, ok: true, created: x.created.map(c => c.name), ...(x.changed ? { changed: x.changed } : {}) } : x) : r.results;
    return { ok: r.bad === 0, ran: r.results.length, succeeded: r.ok, failed: r.bad, notRun: r.notRun, results, totalObjects: objs.length };
  }

  /* =============================================================== thao tác: edit */
  const COLORS = { red: '#c8281e', blue: '#1f4fd8', green: '#15803d', black: '#000000', gray: '#6f7c99', grey: '#6f7c99', orange: '#d97706', purple: '#7e22ce', brown: '#8b5a2b', white: '#ffffff', yellow: '#ca8a04', cyan: '#0e7490', pink: '#db2777' };
  const DASH = { solid: '', dashed: '6 4', 'long-dashed': '12 6', dotted: '1.5 5', dashdot: '10 4 1.5 4' };
  const toHex = c => { const s = String(c).trim().toLowerCase(); if (/^#[0-9a-f]{6}$/.test(s)) return s; if (/^#[0-9a-f]{3}$/.test(s)) return '#' + [...s.slice(1)].map(x => x + x).join(''); if (COLORS[s]) return COLORS[s]; throw new Error(`Màu "${c}" không hợp lệ: dùng #rrggbb hoặc một trong ${Object.keys(COLORS).join(', ')}.`); };
  const num = (v, lo, hi, what) => { const x = +v; if (!isFinite(x) || x < lo || x > hi) throw new Error(`${what} phải là số trong [${lo}, ${hi}].`); return x; };
  const oneOf = (v, arr, what) => { if (!arr.includes(v)) throw new Error(`${what} phải là một trong: ${arr.join(', ')}.`); return v; };
  const STYLE_FN = {
    color: (o, v) => { o.s.c = toHex(v); },
    width: (o, v) => { o.s.w = num(v, 0.5, 7, 'width'); },
    dash: (o, v) => { if (v === 'auto' || v === null) delete o.s.d; else { oneOf(v, Object.keys(DASH), 'dash'); o.s.d = DASH[v]; } },
    fill: (o, v) => { o.s.fo = num(v, 0, 0.8, 'fill'); },
    fillColor: (o, v) => { o.s.fc = toHex(v); },
    pointSize: (o, v) => { o.s.sz = num(v, 2, 9, 'pointSize'); },
    pointShape: (o, v) => { o.s.psh = oneOf(v, ['circle', 'square', 'diamond', 'cross', 'plus'], 'pointShape'); },
    pointFill: (o, v) => { o.s.pf = oneOf(v, ['auto', 'solid', 'hollow'], 'pointFill'); },
    role: (o, v) => { o.s.role = oneOf(v, ['de', 'them', 'kq', 'nhan'], 'role'); },
    ticks: (o, v) => { o.s.tk = num(v, 0, 3, 'ticks'); },
    angleStyle: (o, v) => { o.s.am = oneOf(v, ['int', 'ccw', 'ref'], 'angleStyle'); },
    arcs: (o, v) => { o.s.ar = num(v, 1, 3, 'arcs'); },
    visible: (o, v) => { o.s.sh = v ? 1 : 0; },
    condition: (o, v) => { if (!v) delete o.s.cond; else o.s.cond = String(v); },
    projection: (o, v) => { o.s.pj = oneOf(v, ['none', 'x', 'y', 'xy'], 'projection'); },
    label: (o, v) => {
      if (!v || typeof v !== 'object') throw new Error('label phải là {text, show, shift:[dx,dy], dir}.');
      if ('text' in v) { if (v.text === '' || v.text == null) delete o.s.lt; else o.s.lt = String(v.text); }
      if ('show' in v) o.s.ls = v.show ? 1 : 0;
      if ('shift' in v) { if (!Array.isArray(v.shift) || v.shift.length !== 2) throw new Error('label.shift phải là [dx, dy] (đơn vị em).'); o.s.lm = [+v.shift[0], +v.shift[1]]; }
      if ('dir' in v) { o.s.ld = num(v.dir, -360, 360, 'label.dir'); delete o.s.lo; }
    },
  };
  const RESET_KEY = { color: 'c', width: 'w', dash: 'd', fill: 'fo', fillColor: 'fc', pointSize: 'sz', pointShape: 'psh', pointFill: 'pf', role: 'role', ticks: 'tk', angleStyle: 'am', arcs: 'ar', visible: 'sh', condition: 'cond', projection: 'pj', label: 'lt', labelShift: 'lm', labelDir: 'ld', labelPos: 'lo' };
  function applyStyle(o, set, reset) {
    const done = [];
    for (const k of Object.keys(set || {})) {
      if (!STYLE_FN[k]) throw new Error(`Thuộc tính kiểu "${k}" không có. Có: ${Object.keys(STYLE_FN).join(', ')}.`);
      if (k === 'pointSize' || k === 'pointShape' || k === 'pointFill' || k === 'projection') { if (!isP(o)) throw new Error(`"${k}" chỉ dùng cho điểm (${o.n} là ${typeName(o)}).`); }
      if ((k === 'fill' || k === 'fillColor') && !(o.t === 'Poly' || isC(o) || o.t === 'Ineq')) throw new Error(`"${k}" chỉ dùng cho đa giác/đường tròn (${o.n} là ${typeName(o)}).`);
      if (k === 'ticks' && o.t !== 'Seg') throw new Error(`"ticks" (vạch bằng nhau) chỉ dùng cho đoạn thẳng (${o.n} là ${typeName(o)}).`);
      STYLE_FN[k](o, set[k]); done.push(k);
      if (k === 'angleStyle') recompute();
    }
    for (const k of reset || []) { const sk = RESET_KEY[k]; if (!sk) throw new Error(`Không đặt lại được "${k}". Có: ${Object.keys(RESET_KEY).join(', ')}.`); delete o.s[sk]; if (k === 'label') delete o.s.ls; done.push('reset:' + k); }
    return done;
  }
  function editActions(actions) {
    const out = [];
    for (const [i, a] of actions.entries()) {
      const tag = `#${i + 1} ${a.action}`;
      try {
        switch (a.action) {
          case 'style': {
            const ns = a.names || (a.name ? [a.name] : []); if (!ns.length) throw new Error('Thiếu names.');
            const os = ns.map(findObj), applied = new Set();
            for (const o of os) applyStyle(o, a.set, a.reset).forEach(x => applied.add(x));
            out.push({ action: tag, ok: true, objects: ns, applied: [...applied] }); break;
          }
          case 'show': case 'hide': {
            const ns = a.names || (a.name ? [a.name] : []); if (!ns.length) throw new Error('Thiếu names.');
            ns.map(findObj).forEach(o => { o.s.sh = a.action === 'show' ? 1 : 0; });
            out.push({ action: tag, ok: true, objects: ns }); break;
          }
          case 'move': {
            const o = findObj(a.name);
            if (!isFinite(+a.x) || !isFinite(+a.y)) throw new Error('Thiếu x, y.');
            if (o.t === 'P') { o.a = [+a.x, +a.y]; recompute(); out.push({ action: tag, ok: true, object: o.n, xy: [+a.x, +a.y] }); break; }
            if (o.t === 'On') {
              const L = byId(o.a[0]); if (!L) throw new Error('Đối tượng chứa điểm không còn.');
              if (L.t === 'Impl') { o.a[1] = +a.x; o.a[2] = +a.y; } else o.a[1] = par(L, [+a.x, +a.y]);
              recompute(); out.push({ action: tag, ok: true, object: o.n, note: 'điểm nằm trên ' + L.n + ' nên được đặt ở vị trí gần (x,y) nhất', xy: o.v ? [r4(o.v[0]), r4(o.v[1])] : null }); break;
            }
            throw new Error(`Chỉ dời được điểm TỰ DO (loại P) hoặc điểm trên một đường (loại Point(...)); "${o.n}" là ${typeName(o)} (${plain(defn(o))}). Điểm suy ra thì đổi các đối tượng nó phụ thuộc hoặc dựng lại.`);
          }
          case 'rename': {
            const o = findObj(a.name), to = String(a.to || '');
            if (!validName(to)) throw new Error(`Tên mới "${to}" không hợp lệ: chỉ chữ cái và chữ số (số không đứng đầu), không có dấu nháy (') hay gạch dưới.`);
            if (nameMap()[to] && nameMap()[to] !== o) throw new Error(`Tên "${to}" đã có.`);
            if (CMDS[to] !== undefined) throw new Error(`"${to}" là tên lệnh, chọn tên khác.`);
            if (isFnName(to)) throw new Error(`Tên "${to}" trùng tên hàm/hằng có sẵn của web (sin, cos, tan, tg, cotg, ln, log, pi, e...). Chọn tên khác.`);
            const old = o.n, prod = looksLikeProduct(to, o.n); o.n = to;
            out.push({ action: tag, ok: true, from: old, to, ...(prod ? { note: 'Tên này trông như tích của các đối tượng đã có: dùng được cho đối tượng này (nhãn hiện A₁, H₁...), nhưng ô lệnh không thể TỰ tạo đối tượng mới với tên như vậy.' } : {}) }); break;
          }
          case 'param': {
            const o = findObj(a.name), P = (typeof PAR !== 'undefined' && PAR[o.t]) || [];
            if (!P.some(([k]) => k === a.index)) throw new Error(`"${o.n}" (${typeName(o)}) không có tham số số ${a.index}. Có: ${P.map(([k, l]) => k + '=' + l).join('; ') || '(không có)'}.`);
            const v = a.value; o.a[a.index] = (typeof v === 'string' && v.trim() !== '' && !isNaN(+v)) ? +v : v; recompute();
            out.push({ action: tag, ok: true, object: o.n, index: a.index, value: o.a[a.index] }); break;
          }
          case 'delete': {
            const ns = a.names || (a.name ? [a.name] : []); if (!ns.length) throw new Error('Thiếu names.');
            const before = new Set(objs.map(o => o.n)), ids = ns.map(findObj).map(o => o.id);
            ids.forEach(id => { if (byId(id)) del(id); });
            const after = new Set(objs.map(o => o.n)), gone = [...before].filter(n => !after.has(n));
            out.push({ action: tag, ok: true, deleted: gone, alsoDeletedDependents: gone.filter(n => !ns.includes(n)) }); break;
          }
          default: throw new Error('action không có: ' + a.action);
        }
      } catch (x) { out.push({ action: tag, ok: false, error: String((x && x.message) || x) }); }
    }
    return out;
  }
  async function opEdit(a) {
    needPlane('gs_edit');
    if (!Array.isArray(a.actions) || !a.actions.length) throw new Error('Thiếu actions.');
    const results = editActions(a.actions), okN = results.filter(r => r.ok).length;
    if (okN) { recompute(); sel = null; commit(); }
    return { ok: okN === results.length, applied: okN, failed: results.length - okN, results, totalObjects: objs.length };
  }

  /* =============================================================== thao tác: view */
  function fitView() {
    const b = cboxObjs(), r = cvRect(), W = r.width || 800, H = r.height || 600, bw = b.x1 - b.x0, bh = b.y1 - b.y0;
    const s = Math.max(1, Math.min(5e4, Math.min(W / bw, H / bh) * 0.96));
    G.view.s = s; G.view.ox = W / 2 - ((b.x0 + b.x1) / 2) * s; G.view.oy = H / 2 + ((b.y0 + b.y1) / 2) * s;
  }
  const TZ_ALLOWED = new Set(['wrap', 'size', 'mode', 'fit', 'font', 'tfont', 'lw', 'pt', 'prec', 'engine', 'cap', 'lab', 'theme', 'axes', 'grid', 'win', 'x0', 'x1', 'y0', 'y1', 'xs', 'ys', 'xl', 'yl', 'tkd', 'tkl', 'arr', 'xn', 'yn', 'onm', 'pi', 'anm', 'dsep', 'docpt', 'place', 'slotW', 'engLab', 'engSize', 'pv']);
  function checkTzOptions(o) {
    const bad = Object.keys(o || {}).filter(k => !TZ_ALLOWED.has(k));
    if (bad.length) throw new Error('Tuỳ chọn xuất không có: ' + bad.join(', ') + '. Có: ' + [...TZ_ALLOWED].join(', ') + '.');
  }
  function cacheClear() { try { if (GE && GE.auto && GE.auto.cache) GE.auto.cache.clear(); } catch (e) { /* bỏ qua */ } }
  async function opView(a) {
    const done = [];
    if (a.module) {
      const mod = String(a.module);
      if (typeof GS_MODULES !== 'undefined' && !GS_MODULES.some(m => m.id === mod)) throw new Error('Mô-đun không có: ' + mod + '. Có: ' + GS_MODULES.map(m => m.id).join(', '));
      if (typeof GS_CUR === 'undefined' || GS_CUR !== mod) { showModule(mod); await sleep(60); }
      done.push('module=' + mod); send({ t: 'active', visible: !doc.hidden, module: typeof GS_CUR === 'undefined' ? 'plane' : GS_CUR });
    }
    const g = { grid: 'grid', axes: 'axes', numbers: 'nums', pi_axis: 'pi', snap: 'snap' };
    for (const k in g) if (k in a) { G[g[k]] = a[k] ? 1 : 0; if (k === 'pi_axis') { TZ.pi = G.pi; try { tzSave(); } catch (e) { /* bỏ qua */ } } done.push(k); }
    if ('decimals' in a) { G.dec = num(a.decimals, 0, 8, 'decimals'); done.push('decimals'); }
    if (a.figure_theme) { TZ.theme = oneOf(a.figure_theme, ['mau', 'den', 'sgk'], 'figure_theme'); try { tzSave(); } catch (e) { /* bỏ qua */ } done.push('figure_theme'); }
    if (a.ui_theme) { try { applyTheme(a.ui_theme); done.push('ui_theme'); } catch (e) { throw new Error('Không đổi được giao diện sáng/tối: ' + e.message); } }
    if (a.export) { checkTzOptions(a.export); for (const k in a.export) TZ[k] = k === 'docpt' ? String(a.export[k]) : a.export[k]; if (GE) { GE.syncDocPt(); cacheClear(); } try { tzSave(); } catch (e) { /* bỏ qua */ } done.push('export'); }
    if (isPlane()) {
      if (a.window) { const w = a.window, r = cvRect(), W = r.width || 800, H = r.height || 600; if (!(w.xmax > w.xmin && w.ymax > w.ymin)) throw new Error('window không hợp lệ.'); const s = Math.min(W / (w.xmax - w.xmin), H / (w.ymax - w.ymin)); G.view.s = s; G.view.ox = -w.xmin * s; G.view.oy = w.ymax * s; done.push('window'); }
      if (a.zoom) { const v = G.view, r = cvRect(), cx = (r.width || 800) / 2, cy = (r.height || 600) / 2, s = Math.min(5e4, Math.max(1, v.s * +a.zoom)); v.ox = cx - (cx - v.ox) * s / v.s; v.oy = cy - (cy - v.oy) * s / v.s; v.s = s; done.push('zoom'); }
      if (a.center) { const r = cvRect(); G.view.ox = (r.width || 800) / 2 - a.center[0] * G.view.s; G.view.oy = (r.height || 600) / 2 + a.center[1] * G.view.s; done.push('center'); }
      if (a.fit) { fitView(); done.push('fit'); }
    }
    try { $1('#set').innerHTML = setHTML(); } catch (e) { /* bỏ qua */ }
    render();
    return { ok: true, changed: done, status: opStatus() };
  }

  /* =============================================================== TikZ, ảnh */
  async function withTz(options, fn) {
    options = options || {}; checkTzOptions(options);
    const kept = {};
    for (const k of Object.keys(options)) { kept[k] = TZ[k]; TZ[k] = k === 'docpt' ? String(options[k]) : options[k]; }
    try {
      if (GE) { if ('docpt' in kept) GE.syncDocPt(); if (['place', 'slotW', 'engSize', 'docpt', 'font', 'mode', 'size', 'fit'].some(k => k in kept)) cacheClear(); }
      return await fn();
    } finally {
      for (const k in kept) { if (kept[k] === undefined) delete TZ[k]; else TZ[k] = kept[k]; }
      if (GE) { if ('docpt' in kept) GE.syncDocPt(); if (['place', 'slotW', 'engSize', 'docpt', 'font', 'mode', 'size', 'fit'].some(k => k in kept)) cacheClear(); }
    }
  }
  function geoInfo() {
    try {
      if (typeof tzGeo === 'undefined' || !tzGeo) return {};
      const g = tzGeo, fn = tzFont(TZ, g.K), o = { widthCm: r4(g.W / g.Z), heightCm: r4(g.H / g.Z), unitCm: r4(g.u), labelFont: fn };
      if (TZ.mode === 'auto') o.sizeChosenBy = TZ._autoEng ? 'engine' : 'web';
      if (TZ._autoEng && TZ._auto) o.engineSizeCm = r4(TZ._auto);
      return o;
    } catch (e) { return {}; }
  }
  async function tikzNow() {
    if (!isPlane()) return { tikz: tzGenerate({}), info: {} };
    if (GE) { try { await GE.ensureAuto({}); } catch (e) { /* bỏ qua */ } }
    tzRender();
    const code = $1('#tzta') ? $1('#tzta').value : tzGenerate({});
    return { tikz: code, info: geoInfo() };
  }
  async function opTikz(a) { const r = await withTz(a.options, tikzNow); return { ok: true, chars: r.tikz.length, ...r }; }

  const FZ = ['fill', 'fill-opacity', 'stroke', 'stroke-opacity', 'stroke-width', 'stroke-dasharray', 'stroke-dashoffset', 'stroke-linecap', 'stroke-linejoin', 'opacity', 'font-family', 'font-size', 'font-style', 'font-weight', 'text-anchor', 'dominant-baseline', 'paint-order', 'display', 'visibility'];
  function freezeSvg(svg) {
    const clone = svg.cloneNode(true), A = [svg, ...svg.querySelectorAll('*')], B = [clone, ...clone.querySelectorAll('*')];
    for (let i = 0; i < A.length; i++) {
      if (!(A[i] instanceof SVGElement)) continue;
      const cs = getComputedStyle(A[i]); let s = '';
      for (const p of FZ) { const v = cs.getPropertyValue(p); if (v) s += p + ':' + v + ';'; }
      B[i].setAttribute('style', s); for (const p of FZ) B[i].removeAttribute(p);
    }
    return clone;
  }
  function rasterize(svgStr, w, h) {
    return new Promise((res, rej) => {
      const img = new Image();
      img.onload = () => { try { const c = doc.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, w, h); res(c.toDataURL('image/png').split(',')[1]); } catch (x) { rej(x); } };
      img.onerror = () => rej(new Error('Không dựng được ảnh từ hình vẽ'));
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgStr);
    });
  }
  async function shotTikz(width) {
    if (!isPlane()) return shotCanvas(width);
    if (GE) { try { await GE.ensureAuto({}); } catch (e) { /* bỏ qua */ } }
    tzRender();
    const svg = $1('#tzpv svg'); if (!svg) throw new Error('Chưa có bản xem trước (hình trống?).');
    const vb = svg.getAttribute('viewBox').split(/\s+/).map(Number), w = Math.round(width), h = Math.max(20, Math.round(w * vb[3] / vb[2]));
    const clone = freezeSvg(svg); clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); clone.setAttribute('width', w); clone.setAttribute('height', h); clone.setAttribute('style', 'overflow:hidden;background:#fff');
    const data = await rasterize(new XMLSerializer().serializeToString(clone), w, h);
    return { mimeType: 'image/png', data, widthPx: w, heightPx: h };
  }
  async function shotCanvas(width) {
    const cv0 = $1('#cv') || $1('svg[role="application"]'); if (!cv0) throw new Error('Không thấy trang vẽ.');
    const root0 = doc.documentElement, prev = root0.getAttribute('data-theme');
    let clone, W, H;
    try {
      root0.setAttribute('data-theme', 'light');
      const r = cv0.getBoundingClientRect(); W = Math.max(50, Math.round(r.width)); H = Math.max(50, Math.round(r.height));
      clone = freezeSvg(cv0);
    } finally { if (prev === null) root0.removeAttribute('data-theme'); else root0.setAttribute('data-theme', prev); }
    const NS = 'http://www.w3.org/2000/svg', bg = doc.createElementNS(NS, 'rect');
    ['class', 'role', 'aria-label'].forEach(x => clone.removeAttribute(x));
    clone.setAttribute('xmlns', NS); clone.setAttribute('viewBox', `0 0 ${W} ${H}`);
    bg.setAttribute('x', 0); bg.setAttribute('y', 0); bg.setAttribute('width', W); bg.setAttribute('height', H); bg.setAttribute('fill', '#ffffff'); clone.insertBefore(bg, clone.firstChild);
    const w = Math.round(width), h = Math.round(w * H / W); clone.setAttribute('width', w); clone.setAttribute('height', h); clone.setAttribute('style', 'overflow:hidden');
    const data = await rasterize(new XMLSerializer().serializeToString(clone), w, h);
    return { mimeType: 'image/png', data, widthPx: w, heightPx: h };
  }
  async function opScreenshot(a) {
    const width = Math.max(300, Math.min(1600, +a.width || 900)), target = a.target === 'canvas' ? 'canvas' : 'tikz';
    if (!objs.length) throw new Error('Trang đang trống, chưa có gì để chụp.');
    const image = target === 'canvas' ? await shotCanvas(width) : await shotTikz(width);
    return { ok: true, target, image, ...(target === 'tikz' ? { info: geoInfo() } : {}) };
  }

  /* =============================================================== engine: optimize / evaluate */
  function needEngine() {
    if (!GE) throw new Error('Engine chưa được nạp trên trang này (bản web không có gs-engine).');
    const sup = GE.supported(); if (!sup.ok) throw new Error('Engine không dùng được ở hình này: ' + sup.why);
  }
  // Engine tối ưu bằng số nên để lại sai số ~1e-7 (hiện "(-0.00; 0.00)" trong danh sách): làm tròn toạ độ các điểm tự do (kiểu 'P') đến 1e-6, rồi tính lại.
  function tidyPoints() {
    let n = 0;
    for (const o of objs) {
      if (o.t !== 'P' || !Array.isArray(o.a) || o.a.length !== 2 || !o.a.every(Number.isFinite)) continue;
      const b = o.a.map(v => Math.round(v * 1e6) / 1e6 + 0);
      if (b[0] !== o.a[0] || b[1] !== o.a[1]) { o.a = b; n++; }
    }
    if (n) { try { recompute(); } catch (e) { /* bỏ qua */ } }
    return n;
  }
  async function optimizeCore(opts, apply, candidate) {
    needEngine(); opts = opts || {};
    const slot = GE.slot(opts.place, opts.slotW), model = await GE.prepare({ slot });
    const out = await GE.run({ model, shape: opts.shape !== false, freeRotate: !!opts.freeRotate, keepMeasures: opts.keepMeasures !== false, level: LEVEL(opts.level), fixedNames: opts.fixed || opts.fixedNames || [], slot });
    const res = {
      ok: true, ms: Math.round(out.ms), slot: out.slot.id, orient: { base: out.pair.pair, why: out.pair.why, lockDeg: out.lockDeg },
      freePoints: [...new Set(out.model.free.map(p => p.name))], pinned: out.model.pins, notes: out.notes, escalate: out.escalate || undefined,
      before: out.before && out.before.at_size ? { score: out.before.at_size.total, parts: out.before.at_size.parts } : null,
      candidates: out.cands.map((c, i) => ({ index: i, tag: c.tag, score: c.score, sizeCm: c.size, rotationDeg: +(((c.phi || 0) * 180 / Math.PI).toFixed(2)), parts: c.parts })),
      applied: false,
    };
    if (apply && out.cands.length) { const k = Math.max(0, Math.min(out.cands.length - 1, +candidate || 0)); GE.apply(out, k); res.applied = true; res.appliedCandidate = k; tidyPoints(); }
    else if (apply) res.note = 'Engine không tìm được phương án nào tốt hơn: giữ nguyên hình.';
    return res;
  }
  async function opOptimize(a) {
    needPlane('gs_optimize');
    const r = await optimizeCore(a.options, !!a.apply, a.candidate);
    if (r.applied) commit();
    return r;
  }
  async function evalCompact() {
    needEngine();
    const r = await GE.evaluate();
    if (!r.ok) return r;
    return { ok: true, verdict: r.verdict, score: r.score ? r.score.total : undefined, size: r.size, frame: r.frame, orient: r.orient, counts: r.counts, lint: (r.lint || []).map(q => ({ level: q.lv, code: q.code, message: q.msg })), unknownLabels: r.unknownLabels && r.unknownLabels.length ? r.unknownLabels : undefined };
  }
  async function opEvaluate() { needPlane('gs_evaluate'); if (!objs.length) throw new Error('Trang đang trống.'); return evalCompact(); }

  /* =============================================================== history, snapshots */
  const snaps = () => { try { return JSON.parse(lsGet(KEY.snaps) || '{}'); } catch (e) { return {}; } };
  const saveSnaps = m => { const ks = Object.keys(m).sort((a, b) => m[a].ts - m[b].ts); while (ks.length > 40) delete m[ks.shift()]; lsSet(KEY.snaps, JSON.stringify(m)); };
  function clearScene() { objs = []; nid = 1; sel = null; pend = []; try { msSet([]); } catch (e) { /* bỏ qua */ } recompute(); }
  async function opHistory(a) {
    const act = a.action, n = Math.max(1, Math.min(50, +a.steps || 1));
    switch (act) {
      case 'undo': { let k = 0; for (; k < n && hi > 0; k++) undo(-1); return { ok: true, undone: k, canUndo: hi > 0, canRedo: hi < hist.length - 1, objects: objs.length }; }
      case 'redo': { let k = 0; for (; k < n && hi < hist.length - 1; k++) undo(1); return { ok: true, redone: k, canUndo: hi > 0, canRedo: hi < hist.length - 1, objects: objs.length }; }
      case 'new': { needPlane('gs_history new'); clearScene(); commit(); return { ok: true, objects: 0 }; }
      case 'save': { if (!a.name) throw new Error('Thiếu name.'); const m = snaps(); m[a.name] = { json: snap(), ts: Date.now(), count: objs.length }; saveSnaps(m); return { ok: true, saved: a.name, objects: objs.length }; }
      case 'restore': { const m = snaps(), s = m[a.name]; if (!s) throw new Error(`Không có bản lưu "${a.name}". Có: ${Object.keys(m).join(', ') || '(chưa có)'}.`); load(s.json); commit(); return { ok: true, restored: a.name, objects: objs.length }; }
      case 'list': { const m = snaps(); return { ok: true, snapshots: Object.keys(m).map(k => ({ name: k, objects: m[k].count, savedAt: new Date(m[k].ts).toISOString() })) }; }
      case 'delete': { const m = snaps(); if (!m[a.name]) throw new Error(`Không có bản lưu "${a.name}".`); delete m[a.name]; saveSnaps(m); return { ok: true, deleted: a.name }; }
      default: throw new Error('action không có: ' + act);
    }
  }

  /* =============================================================== draw_figure: cả quy trình một lần */
  async function opDrawFigure(a) {
    needPlane('gs_draw_figure');
    const lines = normLines(a.commands); if (!lines.length) throw new Error('Không có lệnh nào.');
    const out = { title: a.title || undefined };
    if (a.view && typeof a.view === 'object') { const { module: _m, ...v } = a.view; if (Object.keys(v).length) await opView(v); }
    if (a.clear !== false) clearScene();
    const r = runLines(lines, true);
    out.built = { commands: lines.length, ran: r.results.length, failed: r.bad };
    out.objects = objs.map(o => o.n);
    if (r.bad) {
      const f = r.results[r.results.length - 1];
      commit();
      return { ok: false, stage: 'commands', error: `Lệnh số ${r.results.length} lỗi: ${f.line} → ${f.error}`, hint: f.hint, built: out.built, objects: out.objects, results: r.results.filter(x => !x.ok), note: 'Các lệnh trước dòng lỗi đã được dựng trên trang. Sửa bằng gs_run/gs_edit rồi gọi gs_optimize/gs_tikz, hoặc gọi lại gs_draw_figure với danh sách lệnh đã sửa.' };
    }
    if (Array.isArray(a.hide) && a.hide.length) {
      const bad = [];
      for (const n of a.hide) { try { findObj(n).s.sh = 0; } catch (x) { bad.push(String((x && x.message) || x)); } }
      out.hidden = a.hide.filter(n => { try { return findObj(n).s.sh === 0; } catch (e) { return false; } });
      if (bad.length) out.hideErrors = bad;
    }
    const failedStyles = [];
    for (const st of a.styles || []) { try { for (const n of st.names || []) applyStyle(findObj(n), st.set, st.reset); } catch (x) { failedStyles.push(String((x && x.message) || x)); } }
    if (failedStyles.length) out.styleErrors = failedStyles;
    recompute();
    out.strokes = strokeList();
    const level = a.optimize || 'quick';
    if (level !== 'none') {
      try { const o = await optimizeCore({ ...(a.optimize_options || {}), level }, true, 0); out.optimize = { applied: o.applied, ms: o.ms, before: o.before, after: o.candidates[o.appliedCandidate || 0], notes: o.notes, freePoints: o.freePoints, pinned: o.pinned && o.pinned.length ? o.pinned : undefined, note: o.note }; }
      catch (x) { out.optimize = { applied: false, skipped: String((x && x.message) || x) }; }
    }
    commit();
    if (a.include_evaluation !== false && GE) { try { out.evaluation = await evalCompact(); } catch (x) { out.evaluation = { ok: false, error: String((x && x.message) || x) }; } }
    if (a.include_tikz !== false || a.include_preview !== false) {
      await withTz(a.tikz_options, async () => {
        if (a.include_tikz !== false) { const t = await tikzNow(); out.tikz = t.tikz; out.tikzInfo = t.info; }
        if (a.include_preview !== false) { try { out.image = await shotTikz(900); } catch (x) { out.previewError = String((x && x.message) || x); } }
      });
    }
    if (a.save_as) { const m = snaps(); m[a.save_as] = { json: snap(), ts: Date.now(), count: objs.length }; saveSnaps(m); out.savedAs = a.save_as; }
    out.ok = true; out.totalObjects = objs.length;
    return out;
  }

  /* =============================================================== ui: thao tác tay trên giao diện */
  const UI_SKIP = el => !!el.closest('#gsc,#gsc-pill,#gscBtn');
  const UI_BLOCK_TEXT = /(^|\s)(tải|download)(\s|$)/i;
  const visibleEl = el => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'; };
  const labelOf = el => plain(el.getAttribute('aria-label') || el.getAttribute('title') || el.textContent || el.placeholder || el.value || '').slice(0, 80);
  function selectorFor(el) {
    if (el.id) return '#' + CSS.escape(el.id);
    const DATA = ['data-a', 'data-act', 'data-k', 'data-z', 'data-g', 'data-t', 'data-eng', 'data-o', 'data-tzs', 'data-theme', 'data-i', 'data-grp', 'data-kk', 'data-kt'];
    for (const d of DATA) { if (el.hasAttribute(d)) { const s = `${el.tagName.toLowerCase()}[${d}="${CSS.escape(el.getAttribute(d))}"]`; if (doc.querySelectorAll(s).length === 1) return s; } }
    const al = el.getAttribute('aria-label'); if (al) { const s = `${el.tagName.toLowerCase()}[aria-label="${al.replace(/"/g, '\\"')}"]`; if (doc.querySelectorAll(s).length === 1) return s; }
    const parts = []; let e = el;
    while (e && e.nodeType === 1 && e !== doc.body) { if (e.id) { parts.unshift('#' + CSS.escape(e.id)); break; } const p = e.parentElement; if (!p) break; const idx = [...p.children].indexOf(e) + 1; parts.unshift(`${e.tagName.toLowerCase()}:nth-child(${idx})`); e = p; }
    return parts.join(' > ');
  }
  function target(sel) {
    if (!sel) throw new Error('Thiếu selector.');
    let el; try { el = doc.querySelector(sel); } catch (e) { throw new Error('selector sai cú pháp: ' + sel); }
    if (!el) throw new Error('Không thấy phần tử: ' + sel + ' (thử action "list" để xem các điều khiển đang hiện).');
    if (UI_SKIP(el)) throw new Error('Không điều khiển hộp thoại Kết nối Claude.');
    if (!visibleEl(el)) throw new Error('Phần tử đang ẩn: ' + sel);
    return el;
  }
  async function opUi(a) {
    const act = a.action;
    if (act === 'list') {
      const scope = a.scope ? doc.querySelector(a.scope) : (doc.querySelector('dialog[open]') || doc.body);
      if (!scope) throw new Error('Không thấy scope: ' + a.scope);
      const els = [...scope.querySelectorAll('button,a[href],input,select,textarea,summary,[role="button"],[role="tab"]')].filter(e => !UI_SKIP(e) && visibleEl(e)).slice(0, Math.min(300, +a.limit || 120));
      return { ok: true, scope: scope === doc.body ? 'body' : (scope.id ? '#' + scope.id : scope.tagName.toLowerCase()), controls: els.map(e => { const o = { sel: selectorFor(e), tag: e.tagName.toLowerCase(), label: labelOf(e) }; if (e.type) o.type = e.type; if (e.type === 'checkbox' || e.type === 'radio') o.checked = e.checked; else if ('value' in e && e.type !== 'button' && e.tagName !== 'BUTTON') o.value = String(e.value).slice(0, 60); if (e.disabled) o.disabled = true; return o; }) };
    }
    const el = target(a.selector);
    if (act === 'click') {
      if (el.matches('input[type="file"]') || el.hasAttribute('download') || UI_BLOCK_TEXT.test(labelOf(el))) throw new Error('Nút tải/ tệp bị chặn (Claude không tải tệp về máy thầy/cô).');
      el.click(); await sleep(120); return { ok: true, clicked: labelOf(el), totalObjects: objs.length };
    }
    if (act === 'set') {
      if (el.matches('input[type="file"]')) throw new Error('Không chọn tệp.');
      if (el.type === 'checkbox' || el.type === 'radio') { const want = a.value === undefined ? true : !!a.value; if (el.checked !== want) el.click(); }
      else { el.focus(); el.value = String(a.value); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); }
      await sleep(120); return { ok: true, sel: a.selector, value: el.type === 'checkbox' ? el.checked : el.value };
    }
    if (act === 'type') {
      el.focus(); const v = String(a.text == null ? '' : a.text);
      if ('value' in el) { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); }
      if (a.enter) { el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true, cancelable: true })); }
      await sleep(150); return { ok: true, typed: v.length, totalObjects: objs.length };
    }
    if (act === 'press') {
      const k = String(a.key || ''); if (!k) throw new Error('Thiếu key.');
      el.focus(); for (const t of ['keydown', 'keyup']) el.dispatchEvent(new KeyboardEvent(t, { key: k, bubbles: true, cancelable: true }));
      await sleep(120); return { ok: true, pressed: k };
    }
    throw new Error('action không có: ' + act);
  }


  /* ---------- GSFacts ("Soi fact"): Claude hỏi SỰ THẬT về hình đang vẽ. Engine không chấm lập luận, chỉ kiểm điều Claude viết ra. ---------- */
  function needFacts(what) {
    needPlane(what);
    const A = root.GSFactsApp;
    if (!A || typeof A.check !== 'function') throw new Error('Trang này chưa có mô-đun "Soi fact" (GSFacts): cần bản web từ v14.4 trở lên.');
    return A;
  }
  function factsOpts(a) {
    const o = {};
    if (a.include_hidden != null) o.hidden = !!a.include_hidden;
    if (a.instances != null && Number.isFinite(+a.instances)) o.instances = Math.max(0, Math.min(40, Math.round(+a.instances)));
    if (a.focus != null && a.focus !== '') o.focus = a.focus;
    if (a.max_chars != null && Number.isFinite(+a.max_chars)) o.maxChars = Math.max(3000, Math.min(40000, Math.round(+a.max_chars)));
    if (a.coords != null) o.coords = !!a.coords;
    return o;
  }
  async function opFactsRead(a) { const F = needFacts('gs_read_figure'); const r = F.read(factsOpts(a)); return r; }
  async function opFactsCheck(a) {
    const F = needFacts('gs_check_facts'); let src = a.claims;
    if (typeof src === 'string') src = src.split(/\r?\n/);
    if (!Array.isArray(src)) throw new Error('claims phải là mảng chuỗi (mỗi phần tử một khẳng định) hoặc một chuỗi nhiều dòng.');
    return F.check(src.map(x => String(x)), factsOpts(a));
  }
  async function opFactsSolution(a) { const F = needFacts('gs_check_solution'); return F.solution(String(a.text == null ? '' : a.text), factsOpts(a)); }

  const OPS = { status: opStatus, scene: opScene, run: opRun, edit: opEdit, view: opView, tikz: opTikz, optimize: opOptimize, evaluate: opEvaluate, screenshot: opScreenshot, history: opHistory, draw_figure: opDrawFigure, ui: opUi, facts_read: opFactsRead, facts_check: opFactsCheck, facts_solution: opFactsSolution };

  /* =============================================================== nhật ký, trạng thái kết nối */
  const C = { on: false, status: 'off', error: '', ws: null, tries: 0, timer: null, ping: null, lastPong: 0, busy: 0, calls: 0, log: [], server: '', token: '', pingMs: 25000, deadMs: 75000, limitScale: 1 };
  const LOGMAX = 40;
  const SUMM = {
    status: () => 'Kiểm tra trang', scene: () => 'Đọc danh sách đối tượng', run: a => `Chạy ${normLines(a.commands).length} lệnh`, edit: a => `Chỉnh ${(a.actions || []).length} thao tác`, view: () => 'Đổi cách xem / cài đặt', tikz: () => 'Xuất mã TikZ',
    optimize: a => a.apply ? 'Thế hình đẹp (áp dụng)' : 'Thế hình đẹp (xem thử)', evaluate: () => 'Đánh giá hình', screenshot: a => 'Chụp hình' + (a.target === 'canvas' ? ' (trang vẽ)' : ''), history: a => 'Lịch sử: ' + ({ undo: 'hoàn tác', redo: 'làm lại', new: 'trang mới', save: 'lưu bản chụp', restore: 'khôi phục bản chụp', list: 'liệt kê bản chụp' }[a.action] || a.action),
    draw_figure: a => 'Vẽ hình' + (a.title ? ' “' + a.title + '”' : ''), ui: a => 'Thao tác giao diện: ' + a.action,
    facts_read: () => 'Soi fact: đọc hình', facts_check: a => 'Soi fact: kiểm ' + (Array.isArray(a.claims) ? a.claims.length : String(a.claims || '').split(/\r?\n/).filter(x => x.trim()).length) + ' khẳng định', facts_solution: () => 'Soi fact: kiểm lời giải',
  };
  function logStart(op, args) { const e = { t: Date.now(), op, text: (SUMM[op] || (() => op))(args || {}), state: 'run' }; C.log.unshift(e); if (C.log.length > LOGMAX) C.log.pop(); uiLog(); return e; }
  function logEnd(e, ok, err) { e.state = ok ? 'ok' : 'err'; e.ms = Date.now() - e.t; if (err) e.err = String(err).slice(0, 200); uiLog(); }

  function setStatus(st, err) { C.status = st; C.error = err || ''; uiStatus(); }
  function send(obj) { try { if (C.ws && C.ws.readyState === 1) { C.ws.send(typeof obj === 'string' ? obj : JSON.stringify(obj)); return true; } } catch (e) { /* bỏ qua */ } return false; }
  const wsBase = () => C.server.replace(/^http/i, 'ws');
  const connectorUrl = () => (C.server && C.token) ? C.server + '/mcp/' + C.token : '';

  function normServer(input) {
    let s = String(input || '').trim(); if (!s) return { origin: '' };
    if (!/^[a-z]+:\/\//i.test(s)) s = 'https://' + s;
    if (/\s/.test(s)) return { error: 'Địa chỉ không được có khoảng trắng.' };
    let u; try { u = new URL(s); } catch (e) { return { error: 'Địa chỉ không hợp lệ.' }; }
    if (!/^https?:$/.test(u.protocol)) return { error: 'Địa chỉ phải bắt đầu bằng https://' };
    if (!(/^\[[0-9a-f:.]+\]$/i.test(u.hostname) || /^(localhost|(\d{1,3}\.){3}\d{1,3}|([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,63})$/i.test(u.hostname))) return { error: 'Tên máy chủ không hợp lệ. Dạng đúng: https://geometry-claude.ten-ban.workers.dev' };
    const m = /\/mcp\/([A-Za-z0-9_-]{20,64})\/?$/.exec(u.pathname);
    return { origin: u.origin, token: m ? m[1] : undefined };
  }
  function newToken() { const a = new Uint8Array(18); crypto.getRandomValues(a); return btoa(String.fromCharCode(...a)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }

  function hello() { send({ t: 'hello', tab: TAB, app: 'Geometry Studio', ver: BRIDGE_VER, module: typeof GS_CUR === 'undefined' ? 'plane' : GS_CUR, visible: !doc.hidden, ua: (navigator.userAgent || '').slice(0, 100) }); }
  function startPing() { stopPing(); C.lastPong = Date.now(); C.ping = setInterval(() => { if (Date.now() - C.lastPong > C.deadMs) { try { C.ws && C.ws.close(); } catch (e) { /* bỏ qua */ } return; } send('ping'); }, C.pingMs); }
  function stopPing() { if (C.ping) { clearInterval(C.ping); C.ping = null; } }

  async function diagnose() {
    try {
      const r = await fetch(C.server + '/healthz', { cache: 'no-store' });
      if (!r.ok) return `Máy chủ trả mã ${r.status}: kiểm tra lại địa chỉ.`;
      return 'Máy chủ có phản hồi nhưng không mở được kết nối WebSocket: kiểm tra biến ALLOWED_ORIGINS của Worker (phải gồm địa chỉ website này) hoặc thử "Tạo mã mới".';
    } catch (e) { return 'Không gọi được máy chủ: sai địa chỉ, Worker chưa deploy, hoặc mạng chặn.'; }
  }
  function connect() {
    if (!C.on || C.ws) return;
    if (!C.server || !C.token) { setStatus('off'); return; }
    setStatus('connecting', C.tries > 1 ? C.error : '');
    let ws; try { ws = new WebSocket(wsBase() + '/ws/' + C.token); } catch (e) { setStatus('error', 'Địa chỉ máy chủ không hợp lệ.'); return; }
    C.ws = ws; let opened = false;
    // Chỉ socket hiện hành (C.ws) được phép đổi trạng thái: socket cũ đang đóng dở (do enable()/đổi mã) bị bỏ qua hoàn toàn.
    ws.onopen = () => { if (C.ws !== ws) { try { ws.close(); } catch (e) { /* bỏ qua */ } return; } opened = true; C.tries = 0; hello(); startPing(); setStatus('on'); };
    ws.onmessage = ev => { if (C.ws === ws) onMessage(ev.data); };
    ws.onclose = () => {
      if (C.ws !== ws) return;
      stopPing(); C.ws = null;
      if (!C.on) { setStatus('off'); return; }
      C.tries++;
      const wait = Math.min(30000, 1000 * Math.pow(2, Math.min(C.tries - 1, 5)));
      if (!opened && C.tries === 2) diagnose().then(m => { if (C.on && C.status !== 'on') setStatus('connecting', m); });
      else setStatus('connecting', C.error);
      clearTimeout(C.timer); C.timer = setTimeout(connect, wait);
    };
    ws.onerror = () => { /* onclose xử lý */ };
  }
  function disconnect(why) { C.on = false; lsSet(KEY.on, '0'); clearTimeout(C.timer); stopPing(); const w = C.ws; C.ws = null; if (w) { try { w.close(1000, why || 'user'); } catch (e) { /* bỏ qua */ } } setStatus('off'); }
  function enable() { C.on = true; lsSet(KEY.on, '1'); C.tries = 0; clearTimeout(C.timer); if (C.ws) { try { C.ws.close(); } catch (e) { /* bỏ qua */ } C.ws = null; } connect(); }

  // Mỗi thao tác có hạn chót ngắn hơn hạn của máy chủ một chút: treo thì trả lỗi rõ ràng và giải phóng hàng đợi.
  const LIMIT = { status: 10, scene: 15, run: 35, edit: 25, view: 15, tikz: 25, optimize: 110, evaluate: 55, screenshot: 35, history: 15, draw_figure: 140, ui: 15, facts_read: 50, facts_check: 55, facts_solution: 60 };
  function withLimit(op, p) {
    const ms = Math.max(50, (LIMIT[op] || 30) * 1000 * C.limitScale); let t;
    return Promise.race([p, new Promise((_, rej) => { t = setTimeout(() => rej(new Error(`Thao tác "${op}" chạy quá ${Math.round(ms / 100) / 10} giây nên trang bỏ qua để Claude làm tiếp (engine hoặc trình duyệt đang bận). Thử lại với level "quick" hoặc ít lệnh hơn.`)), ms); })]).finally(() => clearTimeout(t));
  }
  let chain = Promise.resolve();
  function onMessage(data) {
    if (data === 'pong') { C.lastPong = Date.now(); return; }
    let m; try { m = JSON.parse(data); } catch (e) { return; }
    if (m && m.t === 'call') { chain = chain.then(() => execCall(m)).catch(() => { /* đã trả lời */ }); }
  }
  async function execCall(m) {
    const e = logStart(m.op, m.args); C.busy++; C.calls++; uiBusy();
    let reply;
    try {
      const fn = OPS[m.op]; if (!fn) throw new Error('Thao tác không hỗ trợ: ' + m.op);
      const value = await withLimit(m.op, Promise.resolve().then(() => fn(m.args || {})));
      let s = JSON.stringify({ t: 'result', id: m.id, ok: true, value });
      if (s.length > 950000) s = JSON.stringify({ t: 'result', id: m.id, ok: false, error: 'Kết quả quá lớn để gửi (' + s.length + ' ký tự; tối đa ~950000). Hãy hỏi ít hơn (ví dụ gs_get_scene detail=brief, ảnh nhỏ hơn).' });
      reply = s;
      const soft = value && typeof value === 'object' && value.ok === false;   // thao tác chạy xong nhưng báo lỗi nghiệp vụ (vd. một lệnh sai) → nhật ký ghi ✗
      logEnd(e, !soft, soft ? (value.error || (value.failed ? value.failed + ' lệnh lỗi' : 'có lỗi, xem kết quả')) : '');
    } catch (x) {
      const msg = String((x && x.message) || x); reply = JSON.stringify({ t: 'result', id: m.id, ok: false, error: msg }); logEnd(e, false, msg);
    } finally { C.busy--; uiBusy(); }
    if (!send(reply)) logEnd(e, false, 'Mất kết nối trước khi gửi kết quả');
  }

  /* =============================================================== giao diện */
  const ICON = '<svg class="ic" viewBox="0 0 24 24" focusable="false" aria-hidden="true"><path d="M10 7H8a4 4 0 0 0 0 8h2"/><path d="M14 7h2a4 4 0 0 1 0 8h-2"/><path d="M8.5 11h7"/></svg>';
  doc.body.insertAdjacentHTML('beforeend',
    '<dialog id="gsc" aria-labelledby="gsct"><div class="gsc-h"><h2 id="gsct">Kết nối Claude</h2><span class="gsc-chip" id="gscchip"></span><button type="button" class="ghost" data-c="close">Đóng</button></div>' +
    '<div class="gsc-b" id="gscb"></div></dialog>' +
    '<div id="gsc-pill" class="gsc-pill" role="status" aria-live="polite" hidden><span class="gsc-spin" aria-hidden="true"></span><span id="gsc-pilltxt">Claude đang làm việc…</span></div>');
  const dlg = $1('#gsc'), body = $1('#gscb'), chip = $1('#gscchip'), pill = $1('#gsc-pill');
  const STT = { off: ['Chưa bật', 'off'], connecting: ['Đang kết nối…', 'wait'], on: ['Đã kết nối', 'on'], error: ['Lỗi', 'err'] };

  const topA = $1('.top-actions'), thmBtn = $1('#thm');
  const btn = doc.createElement('button'); btn.id = 'gscBtn'; btn.type = 'button'; btn.className = 'ib gsc-btn'; btn.innerHTML = ICON + '<i class="gsc-dot" aria-hidden="true"></i>';
  btn.title = 'Kết nối Claude: cho Claude vẽ hình ngay trên trang này'; btn.setAttribute('aria-label', 'Kết nối Claude');
  if (topA && thmBtn) topA.insertBefore(btn, thmBtn); else if (topA) topA.appendChild(btn);
  btn.addEventListener('click', () => openDlg());

  function uiStatus() {
    const [txt, cls] = STT[C.status] || STT.off;
    btn.dataset.st = cls; btn.title = 'Kết nối Claude — ' + txt.toLowerCase();
    chip.textContent = txt; chip.dataset.st = cls;
    if (dlg.open) render1();
  }
  function uiBusy() {
    btn.classList.toggle('busy', C.busy > 0);
    const cur = C.log.find(x => x.state === 'run');
    pill.hidden = !(C.busy > 0 && !dlg.open); const t = $1('#gsc-pilltxt'); if (t) t.textContent = 'Claude: ' + (cur ? cur.text : 'đang làm việc') + '…';
    if (dlg.open) uiLog();
  }
  const ago = t => { const s = Math.max(0, Math.round((Date.now() - t) / 1000)); return s < 60 ? s + ' giây trước' : Math.round(s / 60) + ' phút trước'; };
  function logHtml() {
    if (!C.log.length) return '<p class="gsc-mu">Chưa có thao tác nào từ Claude.</p>';
    return '<ul class="gsc-log">' + C.log.slice(0, 15).map(e => `<li class="${e.state}"><b>${esc(e.text)}</b><span>${e.state === 'run' ? 'đang chạy…' : e.state === 'ok' ? 'xong ' + (e.ms || 0) + ' ms' : 'Lỗi: ' + esc(e.err || 'không rõ')}</span><small>${ago(e.t)}</small></li>`).join('') + '</ul>';
  }
  function uiLog() { const el = $1('#gsc-log'); if (el) el.innerHTML = logHtml(); }
  function render1() {
    if (!dlg.open) return;
    const st = C.status, url = connectorUrl(), has = !!C.server;
    const active = doc.activeElement && body.contains(doc.activeElement) && doc.activeElement.id === 'gsc-srv' ? doc.activeElement.value : null;
    body.innerHTML =
      `<div class="gsc-stat ${STT[st][1]}"><i></i><div><b>${st === 'on' ? 'Claude có thể điều khiển trang này' : st === 'connecting' ? 'Đang nối tới máy chủ cầu nối…' : st === 'error' ? 'Chưa nối được' : 'Kết nối đang tắt'}</b>` +
      `<div class="gsc-mu">${st === 'on' ? 'Cứ để tab này mở rồi nhờ Claude vẽ. Mọi thao tác của Claude là một bước Ctrl+Z.' : C.error ? esc(C.error) : 'Bật kết nối để Claude nhìn thấy và vẽ trên trang này.'}</div></div>` +
      `<label class="gsc-sw"><input type="checkbox" data-c="toggle" ${C.on ? 'checked' : ''} ${!has ? 'disabled' : ''}><span>${C.on ? 'Đang bật' : 'Bật'}</span></label></div>` +
      '<ol class="gsc-steps">' +
      `<li><b>Địa chỉ máy chủ cầu nối</b><div class="gsc-mu">Địa chỉ Cloudflare Worker của thầy (xem hướng dẫn: tệp HUONG_DAN_KET_NOI_CLAUDE.md). Dán một lần.</div>` +
      `<div class="gsc-row"><input id="gsc-srv" type="url" spellcheck="false" autocomplete="off" placeholder="https://geometry-claude.<tên>.workers.dev" value="${esc(active != null ? active : C.server)}"><button type="button" class="primary" data-c="save">Lưu và kết nối</button></div><div id="gsc-srvmsg" class="gsc-err" hidden></div></li>` +
      `<li><b>Địa chỉ dán vào Claude</b><div class="gsc-mu">Đây là địa chỉ BÍ MẬT: ai có nó thì điều khiển được trang đang mở. Đừng gửi cho người khác.</div>` +
      `<div class="gsc-row"><input id="gsc-url" type="text" readonly value="${esc(url || 'Cần điền địa chỉ máy chủ ở bước trên')}" aria-label="Địa chỉ dán vào Claude"><button type="button" data-c="copy" ${url ? '' : 'disabled'}>Sao chép</button></div>` +
      `<div class="gsc-acts"><button type="button" class="sm" data-c="test" ${url ? '' : 'disabled'}>Thử nối (như Claude)</button><button type="button" class="sm" data-c="rotate">Tạo mã mới</button><span id="gsc-testmsg" class="gsc-mu"></span></div></li>` +
      '<li><b>Thêm vào Claude</b><div class="gsc-mu">claude.ai → Cài đặt → Trình kết nối → <i>Thêm trình kết nối tùy chỉnh</i> → đặt tên “Geometry” → dán địa chỉ ở trên → Thêm. Sau đó nhờ Claude, ví dụ: “Làm phiếu 5 bài hình học 9 về đường tròn, mỗi bài có hình”.</div></li></ol>' +
      '<h3 class="gsc-h3">Claude vừa làm gì</h3><div id="gsc-log">' + logHtml() + '</div>';
  }
  function openDlg() { if (!dlg.open) dlg.showModal(); render1(); uiBusy(); }
  const setMsg = (id, t, err) => { const el = $1('#' + id); if (el) { el.textContent = t; if (el.hidden !== undefined && err !== undefined) el.hidden = !t; } };
  dlg.addEventListener('click', async e => {
    const b = e.target.closest('[data-c]'); if (!b) return;
    switch (b.dataset.c) {
      case 'close': dlg.close(); break;
      case 'save': {
        const r = normServer($1('#gsc-srv').value);
        if (r.error || !r.origin) { setMsg('gsc-srvmsg', r.error || 'Hãy dán địa chỉ máy chủ.', 1); break; }
        C.server = r.origin; lsSet(KEY.server, C.server);
        if (r.token) { C.token = r.token; lsSet(KEY.token, C.token); }
        if (!C.token) { C.token = newToken(); lsSet(KEY.token, C.token); }
        enable(); render1(); break;
      }
      case 'copy': { const u = connectorUrl(); try { await navigator.clipboard.writeText(u); b.textContent = 'Đã chép'; } catch (x) { const i = $1('#gsc-url'); i.select(); doc.execCommand && doc.execCommand('copy'); b.textContent = 'Đã chép'; } setTimeout(() => { b.textContent = 'Sao chép'; }, 1800); break; }
      case 'rotate': { if (!confirm('Tạo mã mới? Địa chỉ cũ trong Claude sẽ ngừng dùng được, thầy phải dán lại địa chỉ mới.')) break; C.token = newToken(); lsSet(KEY.token, C.token); if (C.on) enable(); render1(); break; }
      case 'test': {
        const m = $1('#gsc-testmsg'); if (m) m.textContent = 'Đang thử…';
        try {
          if (C.status !== 'on') throw new Error('Kết nối chưa xanh: bật và đợi trạng thái "Đã kết nối".');
          const r = await fetch(connectorUrl(), { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'gs_status', arguments: {} } }) });
          const j = await r.json(), t = j.result && j.result.content && j.result.content[0] && j.result.content[0].text, st = t && JSON.parse(t);
          if (!st || !st.connected) throw new Error('Máy chủ trả lời nhưng không thấy trang này.');
          if (m) m.textContent = `Kết nối tốt: Claude sẽ thấy trang này (${st.module}, ${st.objects} đối tượng).`;
        } catch (x) { if (m) m.textContent = 'Lỗi: ' + (x && x.message || x); }
        break;
      }
    }
  });
  dlg.addEventListener('change', e => { const t = e.target; if (t.dataset && t.dataset.c === 'toggle') { if (t.checked) enable(); else disconnect(); render1(); } });
  dlg.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'gsc-srv') { e.preventDefault(); const b = dlg.querySelector('[data-c="save"]'); if (b) b.click(); } });
  dlg.addEventListener('close', uiBusy);

  /* =============================================================== khởi động */
  C.server = (lsGet(KEY.server) || cfg().claudeServer || '').replace(/\/+$/, '');
  C.token = lsGet(KEY.token) || '';
  C.on = lsGet(KEY.on) === '1' && !!C.server && !!C.token;
  uiStatus();
  doc.addEventListener('visibilitychange', () => { if (C.ws) send({ t: 'active', visible: !doc.hidden, module: typeof GS_CUR === 'undefined' ? 'plane' : GS_CUR }); });
  root.addEventListener('focus', () => { if (C.ws) send({ t: 'active', visible: !doc.hidden, module: typeof GS_CUR === 'undefined' ? 'plane' : GS_CUR }); });
  root.addEventListener('online', () => { if (C.on && !C.ws) { C.tries = 0; connect(); } });
  if (C.on) connect();
  root.GSClaude = { ops: OPS, state: C, enable, disconnect, openDlg, connectorUrl, version: BRIDGE_VER };
  console.info('[GS-claude] sẵn sàng · ' + (C.on ? 'đang kết nối' : 'chưa bật'));
})(window);
