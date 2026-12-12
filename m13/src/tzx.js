/* TZX: bộ dựng TikZ chạy ngay trong trình duyệt, không cần mạng.
   Đọc đúng tập lệnh mà Geometry Studio xuất ra (và phần lớn TikZ thông dụng) rồi dựng SVG theo quy tắc hình học của pgf/TikZ.
   Các số liệu dưới đây đều đo từ pdfLaTeX thật (TeX Live) và được đối chiếu lại bằng gen/fid.js:
   - khung bao = mọi điểm của đường dẫn (kể cả điểm điều khiển Bézier) cộng nửa bề dày nét nếu có vẽ nét, giao với vùng \clip;
     nút (node) tính theo viền trong (chữ + inner sep), không tính outer sep; standalone thêm border (mặc định 4pt)
   - circle: 4 cung Bézier, hệ số 0,5523; arc: tách thành các đoạn ≤ 90°, tay đòn 4/3·tan(Δ/4)
   - plot[smooth]: điểm điều khiển = P(i) ± 0,13875·(P(i+1) − P(i−1)); đầu/cuối trùng với điểm mút
   - mũi tên "to": co đường lại 0,21pt + 0,625·bề dày, đầu mũi tên đo theo bề dày nét
   - nút chữ: hộp chữ do KaTeX đo (Computer Modern), anchor tính trên viền ngoài = viền trong + outer sep, tâm hộp ở (cao − sâu)/2 trên đường cơ sở */
(function () {
'use strict';
var CM = 28.4527559055, PLOT_F = 0.13875, KAPPA = 0.5522847498;
var UNITS = { pt: 1, cm: CM, mm: CM / 10, 'in': 72.27, bp: 72.27 / 72, pc: 12, dd: 1238 / 1157, cc: 12 * 1238 / 1157, sp: 1 / 65536 };
var SIZES = {
  10: { tiny: 5, scriptsize: 7, footnotesize: 8, small: 9, normalsize: 10, large: 12, Large: 14.4, LARGE: 17.28, huge: 20.74, Huge: 24.88 },
  11: { tiny: 6, scriptsize: 8, footnotesize: 9, small: 10, normalsize: 10.95, large: 12, Large: 14.4, LARGE: 17.28, huge: 20.74, Huge: 24.88 },
  12: { tiny: 6, scriptsize: 8, footnotesize: 10, small: 10.95, normalsize: 12, large: 14.4, Large: 17.28, LARGE: 20.74, huge: 24.88, Huge: 24.88 }
};
var OPT = {
  10: {tiny: {r:1.3816,d:[0.197, 0.2453, 0.3015, 0.2526],c:0.2225,s:0.2339}, scriptsize: {r:1.1418,d:[0.0865, 0.1191, 0.1282, 0.1262],c:0.1092,s:0.0773}, footnotesize: {r:1.0574,d:[0.0882, 0.1051, 0.132, 0.1091],c:0.0365,s:0.0221}, small: {r:1.0256,d:[0.0485, 0.0624, 0.0691, 0.067],c:0.0686,s:0.0403}, normalsize: {r:1.0,d:[0.0486, 0.0575, 0.0719, 0.0597],c:0.0145,s:-0.0001}, large: {r:0.9789,d:[0.0116, 0.0105, 0.0126, 0.0116],c:-0.0068,s:-0.0216}, Large: {r:0.9789,d:[0.0046, 0.0047, 0.0074, 0.0046],c:-0.0026,s:-0.0037}, LARGE: {r:0.9582,d:[0.0046, 0.0041, 0.0079, 0.0118],c:-0.0026,s:-0.0037}, huge: {r:0.9582,d:[0.0045, 0.004, 0.0078, 0.0118],c:-0.0026,s:-0.0038}, Huge: {r:0.9582,d:[0.0469, 0.0744, 0.1176, 0.0814],c:0.0593,s:0.0861}},
  11: {tiny: {r:1.2286,d:[0.1371, 0.1765, 0.2078, 0.1834],c:0.1564,s:0.1426}, scriptsize: {r:1.0574,d:[0.0882, 0.1051, 0.132, 0.1091],c:0.0365,s:0.0221}, footnotesize: {r:1.0256,d:[0.0485, 0.0624, 0.0691, 0.067],c:0.0686,s:0.0403}, small: {r:1.0,d:[0.0486, 0.0575, 0.0719, 0.0597],c:0.0145,s:-0.0001}, normalsize: {r:1.0,d:[0.0381, 0.0378, 0.0547, 0.0381],c:0.0224,s:0.0196}, large: {r:0.9789,d:[0.0116, 0.0105, 0.0126, 0.0116],c:-0.0068,s:-0.0216}, Large: {r:0.9789,d:[0.0046, 0.0047, 0.0074, 0.0046],c:-0.0026,s:-0.0037}, LARGE: {r:0.9582,d:[0.0046, 0.0041, 0.0079, 0.0118],c:-0.0026,s:-0.0037}, huge: {r:0.9582,d:[0.0045, 0.004, 0.0078, 0.0118],c:-0.0026,s:-0.0038}, Huge: {r:0.9582,d:[0.0469, 0.0744, 0.1176, 0.0814],c:0.0593,s:0.0861}},
  12: {tiny: {r:1.2286,d:[0.1371, 0.1765, 0.2078, 0.1834],c:0.1564,s:0.1426}, scriptsize: {r:1.0574,d:[0.0882, 0.1051, 0.132, 0.1091],c:0.0365,s:0.0221}, footnotesize: {r:1.0,d:[0.0486, 0.0575, 0.0719, 0.0597],c:0.0145,s:-0.0001}, small: {r:1.0,d:[0.0381, 0.0378, 0.0547, 0.0381],c:0.0224,s:0.0196}, normalsize: {r:0.9789,d:[0.0116, 0.0105, 0.0126, 0.0116],c:-0.0068,s:-0.0216}, large: {r:0.9789,d:[0.0046, 0.0047, 0.0074, 0.0046],c:-0.0026,s:-0.0037}, Large: {r:0.9582,d:[0.0046, 0.0041, 0.0079, 0.0118],c:-0.0026,s:-0.0037}, LARGE: {r:0.9582,d:[0.0045, 0.004, 0.0078, 0.0118],c:-0.0026,s:-0.0038}, huge: {r:0.9582,d:[0.0469, 0.0744, 0.1176, 0.0814],c:0.0593,s:0.0861}, Huge: {r:0.9582,d:[0.0469, 0.0744, 0.1176, 0.0814],c:0.0593,s:0.0861}}
};
/* hiệu chỉnh quang học: TeX dùng phông cmr5…cmr17 thiết kế riêng cho từng cỡ nên rộng hơn/hẹp hơn bản thu phóng của cmr10 (KaTeX).
   r = hệ số rộng cơ sở; d = chữ-số / chữ thường / chữ HOA / dấu độ ở chỉ số trên-dưới, cộng thêm (em của cỡ chữ cơ sở). Đo từ pdfLaTeX thật (tex/wd5.py). */
var NOOPT = { key: '10normalsize', r: 1, d: [0.0486, 0.0575, 0.0719, 0.0597], c: 0.0145, s: 0 };
function optFor(docpt, name) { var t = OPT[docpt] || OPT[10], o = t[name] || t.normalsize; return { key: (OPT[docpt] ? docpt : 10) + name, r: o.r, d: o.d, c: o.c, s: o.s }; }
var NAMED = { black: '#000000', white: '#ffffff', red: '#ff0000', green: '#00ff00', blue: '#0000ff', cyan: '#00ffff', magenta: '#ff00ff', yellow: '#ffff00',
  gray: '#808080', darkgray: '#404040', lightgray: '#bfbfbf', brown: '#bf8040', lime: '#bfff00', olive: '#808000', orange: '#ff8000', pink: '#ffbfbf', purple: '#bf0040', teal: '#008080', violet: '#800080' };
var THICK = { 'ultra thin': 0.1, 'very thin': 0.2, thin: 0.4, semithick: 0.6, thick: 0.8, 'very thick': 1.2, 'ultra thick': 1.6 };
var POS = { above: 'south', below: 'north', left: 'east', right: 'west', 'above left': 'south east', 'above right': 'south west', 'below left': 'north east', 'below right': 'north west' };

function TzxError(msg, line, kind) { var e = new Error(msg); e.line = line || 0; e.kind = kind || 'parse'; return e; }
var fmt = function (v) { v = Math.round(v * 1000) / 1000; return String(v === 0 ? 0 : v); };

/* ---------------- biểu thức số ---------------- */
function evalExpr(s) {
  var i = 0; s = String(s).trim();
  function ws() { while (i < s.length && s.charCodeAt(i) <= 32) i++; }
  function atom() {
    ws(); var c = s[i];
    if (c === '(') { i++; var v = expr(); ws(); if (s[i] !== ')') throw 0; i++; return v; }
    if (c === '-') { i++; return -unary(); }
    if (c === '+') { i++; return unary(); }
    var m = /^(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?/.exec(s.slice(i));
    if (m) { i += m[0].length; return parseFloat(m[0]); }
    m = /^[a-zA-Z]+/.exec(s.slice(i));
    if (m) {
      var nm = m[0]; i += nm.length; ws();
      if (nm === 'pi') return Math.PI; if (nm === 'e') return Math.E;
      if (s[i] !== '(') throw 0;
      i++; var args = [expr()]; ws(); while (s[i] === ',') { i++; args.push(expr()); ws(); } if (s[i] !== ')') throw 0; i++;
      var a = args[0], R = Math.PI / 180;
      switch (nm) {
        case 'sin': return Math.sin(a * R); case 'cos': return Math.cos(a * R); case 'tan': return Math.tan(a * R);
        case 'sqrt': return Math.sqrt(a); case 'abs': return Math.abs(a); case 'exp': return Math.exp(a); case 'ln': return Math.log(a);
        case 'log10': return Math.log(a) / Math.LN10; case 'deg': return a / R; case 'rad': return a * R; case 'floor': return Math.floor(a);
        case 'ceil': return Math.ceil(a); case 'round': return Math.round(a); case 'min': return Math.min.apply(null, args); case 'max': return Math.max.apply(null, args);
        case 'pow': return Math.pow(a, args[1]); case 'atan': return Math.atan(a) / R; case 'asin': return Math.asin(a) / R; case 'acos': return Math.acos(a) / R;
        default: throw 0;
      }
    }
    throw 0;
  }
  function unary() { return atom(); }
  function pow() { var b = atom(); ws(); if (s[i] === '^') { i++; return Math.pow(b, pow()); } return b; }
  function term() { var v = pow(); for (;;) { ws(); if (s[i] === '*') { i++; v *= pow(); } else if (s[i] === '/') { i++; v /= pow(); } else return v; } }
  function expr() { var v = term(); for (;;) { ws(); if (s[i] === '+') { i++; v += term(); } else if (s[i] === '-') { i++; v -= term(); } else return v; } }
  try { var r = expr(); ws(); return i === s.length && isFinite(r) ? r : NaN; } catch (e) { return NaN; }
}
function parseDim(s, em) {
  s = String(s).trim();
  var m = /^([+-]?(?:\d+\.?\d*|\.\d+))\s*(pt|cm|mm|in|bp|pc|dd|cc|sp|em|ex)$/.exec(s);
  if (m) { var u = m[2]; return { unit: true, pt: parseFloat(m[1]) * (u === 'em' ? (em || 10) : u === 'ex' ? 0.43 * (em || 10) : UNITS[u]) }; }
  var n = evalExpr(s);
  return isNaN(n) ? null : { unit: false, v: n };
}

/* ---------------- tách chuỗi theo dấu ở cấp ngoài cùng ---------------- */
function splitTop(s, sep) {
  var out = [], d = 0, cur = '';
  for (var i = 0; i < s.length; i++) {
    var c = s[i];
    if (c === '\\') { cur += c + (s[i + 1] || ''); i++; continue; }
    if (c === '{' || c === '[' || c === '(') d++; else if (c === '}' || c === ']' || c === ')') d--;
    if (c === sep && d === 0) { out.push(cur); cur = ''; } else cur += c;
  }
  out.push(cur); return out;
}
function topIndex(s, ch) {
  var d = 0;
  for (var i = 0; i < s.length; i++) {
    var c = s[i];
    if (c === '\\') { i++; continue; }
    if (c === '{' || c === '[' || c === '(') d++; else if (c === '}' || c === ']' || c === ')') d--;
    else if (c === ch && d === 0) return i;
  }
  return -1;
}
function unbrace(v) {
  v = v.trim();
  if (v.charAt(0) === '{' && v.charAt(v.length - 1) === '}') {
    var d = 0;
    for (var i = 0; i < v.length; i++) { var c = v[i]; if (c === '\\') { i++; continue; } if (c === '{') d++; else if (c === '}') { d--; if (d === 0 && i < v.length - 1) return v; } }
    return v.slice(1, -1).trim();
  }
  return v;
}

/* ---------------- ma trận 2×3 ---------------- */
function mmul(A, B) { return [A[0] * B[0] + A[2] * B[1], A[1] * B[0] + A[3] * B[1], A[0] * B[2] + A[2] * B[3], A[1] * B[2] + A[3] * B[3], A[0] * B[4] + A[2] * B[5] + A[4], A[1] * B[4] + A[3] * B[5] + A[5]]; }
function mapp(M, x, y) { return { x: M[0] * x + M[2] * y + M[4], y: M[1] * x + M[3] * y + M[5] }; }

/* ---------------- đo chữ bằng KaTeX ---------------- */
var cache = Object.create(null), fontsReady = false, readyP = null, MC = null;
function loadFonts() {
  if (readyP) return readyP;
  if (typeof document === 'undefined' || !document.fonts || !document.fonts.load) { fontsReady = true; readyP = Promise.resolve(); return readyP; }
  var fs = ['16px KaTeX_Main', 'italic 16px KaTeX_Main', 'bold 16px KaTeX_Main', 'italic 16px KaTeX_Math', '16px KaTeX_AMS', '16px KaTeX_Size1', '16px KaTeX_Size2', '16px KaTeX_Size3', '16px KaTeX_Size4'];
  readyP = Promise.all(fs.map(function (f) { return document.fonts.load(f).catch(function () { return []; }); })).then(function () { fontsReady = true; cache = Object.create(null); });
  return readyP;
}
function katexHTML(content) {
  var t = String(content).trim(), src;
  if (/^\$[^$]*\$$/.test(t)) src = t.slice(1, -1); else src = '\\text{' + t + '}';
  var h = window.katex.renderToString(src, { output: 'html', throwOnError: false, strict: false });
  return h.replace('<span class="katex">', '<span class="katex" style="font-size:1em;line-height:normal">');
}
function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
function dOf(ch, d) {
  if (ch >= '0' && ch <= '9') return d[0];
  if (ch >= 'a' && ch <= 'z') return d[1];
  if (ch >= 'A' && ch <= 'Z') return d[2];
  if (ch === '∘' || ch === '°') return d[3];
  var c = ch.charCodeAt(0);
  if (c >= 0x3b1 && c <= 0x3c9) return d[1];
  if (c >= 0x391 && c <= 0x3a9) return d[2];
  return (d[0] + d[1]) / 2;
}
function measure(content, o) {
  o = o || NOOPT;
  var key = o.key + '|' + content, c = cache[key]; if (c) return c;
  var html, r;
  if (typeof window === 'undefined' || !window.katex || typeof document === 'undefined') {
    var n = String(content).replace(/\$/g, '').length;
    return { wEm: 0.5 * n * o.r, htEm: 0.68, dpEm: 0.1, byEm: 0.9, bxEm: 0, html: '<span style="font-style:italic;font-family:serif">' + esc(String(content).replace(/\$/g, '')) + '</span>', lhEm: 1.2, r: o.r, fallback: true };
  }
  html = katexHTML(content);
  if (!MC) {
    MC = document.createElement('div'); MC.className = 'tzk'; MC.setAttribute('aria-hidden', 'true');
    MC.style.cssText = 'position:fixed;left:-20000px;top:0;visibility:hidden;pointer-events:none;font-size:100px;line-height:normal;font-family:KaTeX_Main,Times,serif;white-space:nowrap;margin:0;padding:0;border:0';
    document.body.appendChild(MC);
  }
  MC.innerHTML = '<div style="position:absolute;left:0;top:0;white-space:nowrap">' + html + '</div>';
  var box = MC.firstChild, kh = box.querySelector('.katex-html') || box;
  /* chữ số mũ / chỉ số: TeX dùng cmr7, cmmi7… rộng hơn bản thu nhỏ → cộng khoảng cách chữ cho đúng độ rộng */
  [].forEach.call(box.querySelectorAll('.mtight'), function (el) {
    if (el.children.length) return;
    var t = el.textContent; if (!t) return;
    var sum = 0, q; for (q = 0; q < t.length; q++) sum += dOf(t.charAt(q), o.d);
    var ls = sum / t.length * 100 / o.r;
    if (ls > 0.01) el.style.letterSpacing = ls.toFixed(2) + 'px';
  });
  var probe = document.createElement('span'); probe.style.cssText = 'display:inline-block;width:0;height:0';
  kh.insertBefore(probe, kh.firstChild);
  var rb = box.getBoundingClientRect(), rk = kh.getBoundingClientRect(), rp = probe.getBoundingClientRect();
  var ht = 0, dp = 0;
  [].forEach.call(kh.querySelectorAll('.base'), function (b) {
    var s1 = b.querySelector('.strut'); if (!s1) return;
    var hh = parseFloat(s1.style.height) || 0, d = -(parseFloat(s1.style.verticalAlign) || 0);
    if (hh - d > ht) ht = hh - d; if (d > dp) dp = d;
  });
  probe.parentNode.removeChild(probe);
  /* chiều cao khi có số mũ: cmsy/cmr thiết kế riêng từng cỡ nên nâng số mũ khác bản thu phóng */
  if (/\^/.test(content)) ht += /\\circ|\u00b0/.test(content) ? o.c : o.s;
  r = { wEm: rk.width / 100 * o.r, htEm: ht, dpEm: dp, byEm: (rp.bottom - rb.top) / 100, bxEm: (rk.left - rb.left) / 100 * o.r, html: box.innerHTML, lhEm: rb.height / 100, r: o.r };
  if (fontsReady) cache[key] = r;
  return r;
}

/* ---------------- bộ thông dịch ---------------- */
function render(code, opts) {
  opts = opts || {};
  var warn = [], colors = {}, styles = {}, names = {}, prims = [], nodeInfo = [], quiet = 0, warned = {};
  Object.keys(NAMED).forEach(function (k) { colors[k] = NAMED[k]; });
  var docpt = opts.docpt || 10, SZ = SIZES[docpt] || SIZES[10];
  var xv = [CM, 0], yv = [0, CM], M = [1, 0, 0, 1, 0, 0];
  var bb = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity }, clipBB = null, clipN = 0, nodeN = 0;
  var scopeStack = [], openClips = 0, lmap = opts.lm || {};
  function wn(msg, ln) { if (ln) msg = 'dòng ' + ln + ': ' + msg; if (quiet || warned[msg]) return; warned[msg] = 1; warn.push(msg); }
  /* gợi ý khi gõ sai tên lệnh (LaTeX thật sẽ báo Undefined control sequence) */
  var KNOWN_CMDS = ['draw', 'fill', 'filldraw', 'path', 'clip', 'node', 'coordinate', 'foreach', 'definecolor', 'tikzset', 'usetikzlibrary', 'usepackage'];
  function lev(a, b) { var d = [], x, y; for (x = 0; x <= a.length; x++) { d[x] = [x]; } for (y = 1; y <= b.length; y++) d[0][y] = y; for (x = 1; x <= a.length; x++) for (y = 1; y <= b.length; y++) d[x][y] = Math.min(d[x - 1][y] + 1, d[x][y - 1] + 1, d[x - 1][y - 1] + (a[x - 1] === b[y - 1] ? 0 : 1)); return d[a.length][b.length]; }
  function suggestCmd(c) { var best = null, bd = 3; KNOWN_CMDS.forEach(function (k) { var dd = lev(c, k); if (dd < bd) { bd = dd; best = k; } }); return c.length >= 3 ? best : null; }

  /* ---- màu ---- */
  function hex2rgb(h) { h = h.replace('#', ''); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; }
  function rgb2hex(r) { return '#' + r.map(function (v) { v = Math.max(0, Math.min(255, Math.round(v))); return (v < 16 ? '0' : '') + v.toString(16); }).join(''); }
  function color(spec) {
    spec = unbrace(String(spec || '')).trim();
    if (!spec) return '#000000';
    var parts = spec.split('!');
    function base(n) { n = n.trim(); if (colors[n]) return colors[n]; if (/^#[0-9a-f]{6}$/i.test(n)) return n; wn('Màu "' + n + '" chưa khai báo, dùng đen'); return '#000000'; }
    var c = base(parts[0]);
    if (parts.length === 1) return c;
    var p = parseFloat(parts[1]) / 100, c2 = parts.length > 2 && parts[2] ? base(parts[2]) : '#ffffff', a = hex2rgb(c), b = hex2rgb(c2);
    return rgb2hex([a[0] * p + b[0] * (1 - p), a[1] * p + b[1] * (1 - p), a[2] * p + b[2] * (1 - p)]);
  }

  /* ---- kiểu ---- */
  function newStyle() { return { lw: 0.4, cap: 'butt', join: 'miter', dash: null, color: null, drawColor: null, fillColor: null, textColor: null, dopa: 1, fopa: 1, topa: 1, eo: false, arrow: { s: false, e: false }, font: SZ.normalsize, fname: 'normalsize', isep: null, osep: null, anchor: null, nshift: [0, 0], minw: 0, minh: 0, drawFlag: undefined, fillFlag: undefined, name: null, pos: null, shape: 'rectangle' }; }
  function cloneStyle(st) { var c = {}; for (var k in st) c[k] = st[k]; c.arrow = { s: st.arrow.s, e: st.arrow.e }; c.nshift = st.nshift.slice(); c.dash = st.dash ? (st.dash.t ? st.dash : st.dash.slice()) : null; return c; }
  var styleStack = [newStyle()];
  function cur() { return styleStack[styleStack.length - 1]; }

  /* ---- toạ độ ---- */
  function evalCoordList(str, ln, linearOnly) {
    str = str.trim();
    if (str.charAt(0) === '(' && str.charAt(str.length - 1) === ')') str = str.slice(1, -1);
    var pm = topIndex(str, ',') < 0 ? /^([^:]+):(.+)$/.exec(str) : null;
    if (pm && !isNaN(evalExpr(pm[1]))) {   // dạng cực góc:bán kính (dùng cho +(30:1), ++(30:1), shift={(30:1)})
      var pang = evalExpr(pm[1]) * Math.PI / 180, prd = parseDim(pm[2], 10);
      if (!prd) throw TzxError('Không đọc được tọa độ cực (' + str + ')', ln);
      var prx = prd.unit ? prd.pt : prd.v * Math.hypot(xv[0], xv[1]), pry = prd.unit ? prd.pt : prd.v * Math.hypot(yv[0], yv[1]);
      return linearOnly ? mapp([M[0], M[1], M[2], M[3], 0, 0], prx * Math.cos(pang), pry * Math.sin(pang)) : mapp(M, prx * Math.cos(pang), pry * Math.sin(pang));
    }
    var parts = splitTop(str, ',');
    if (parts.length < 2) throw TzxError('Tọa độ không hợp lệ: (' + str + ')', ln);
    var dx = parseDim(parts[0], 10), dy = parseDim(parts[1], 10);
    if (!dx || !dy) throw TzxError('Không đọc được tọa độ (' + str + ')', ln);
    var lx = dx.unit ? [dx.pt, 0] : [dx.v * xv[0], dx.v * xv[1]], ly = dy.unit ? [0, dy.pt] : [dy.v * yv[0], dy.v * yv[1]];
    var px = lx[0] + ly[0], py = lx[1] + ly[1];
    return linearOnly ? mapp([M[0], M[1], M[2], M[3], 0, 0], px, py) : mapp(M, px, py);
  }
  function applyTransform(k, v, ln) {
    var d, p;
    if (k === 'shift') { p = evalCoordList(unbrace(v), ln, true); M = mmul(M, [1, 0, 0, 1, p.x, p.y]); }
    else if (k === 'xshift') { d = parseDim(v, 10); M = mmul(M, [1, 0, 0, 1, d.unit ? d.pt : d.v * xv[0], 0]); }
    else if (k === 'yshift') { d = parseDim(v, 10); M = mmul(M, [1, 0, 0, 1, 0, d.unit ? d.pt : d.v * yv[1]]); }
    else if (k === 'scale') { d = evalExpr(v); M = mmul(M, [d, 0, 0, d, 0, 0]); }
    else if (k === 'xscale') { d = evalExpr(v); M = mmul(M, [d, 0, 0, 1, 0, 0]); }
    else if (k === 'yscale') { d = evalExpr(v); M = mmul(M, [1, 0, 0, d, 0, 0]); }
    else if (k === 'rotate') { d = evalExpr(v) * Math.PI / 180; M = mmul(M, [Math.cos(d), Math.sin(d), -Math.sin(d), Math.cos(d), 0, 0]); }
  }
  function applyOpts(str, st, kind, ln) {
    splitTop(str, ',').forEach(function (raw) {
      var t = raw.trim(); if (!t) return;
      var eq = topIndex(t, '='), k, v;
      if (eq > 0) { k = t.slice(0, eq).trim(); v = t.slice(eq + 1).trim(); } else { k = t; v = null; }
      k = k.replace(/\s+/g, ' ');
      if (v !== null) v = unbrace(v);
      if (/\/\.(append )?style$/.test(k)) { var nm = k.replace(/\/\.(append )?style$/, '').trim(); styles[nm] = (/append/.test(k) && styles[nm] ? styles[nm] + ',' : '') + v; return; }
      if (v === null && Object.prototype.hasOwnProperty.call(styles, k)) { applyOpts(styles[k], st, kind, ln); return; }
      var d;
      switch (k) {
        case 'x': d = parseDim(v, 10); xv = [d.unit ? d.pt : d.v * CM, 0]; return;
        case 'y': d = parseDim(v, 10); yv = [0, d.unit ? d.pt : d.v * CM]; return;
        case 'scale': case 'xscale': case 'yscale': case 'rotate': case 'shift':
          if (kind === 'picture' || kind === 'scope') applyTransform(k, v, ln); else wn('Tùy chọn "' + k + '" trên nút/nét chưa được hỗ trợ'); return;
        case 'xshift': case 'yshift':
          if (kind === 'picture' || kind === 'scope') applyTransform(k, v, ln);
          else { d = parseDim(v, st.font); if (d) { var val = d.unit ? d.pt : d.v * (k === 'xshift' ? xv[0] : yv[1]); if (k === 'xshift') st.nshift[0] += val; else st.nshift[1] += val; } }
          return;
        case 'line width': d = parseDim(v, st.font); if (d) st.lw = d.unit ? d.pt : d.v; return;
        case 'line cap': st.cap = v === 'rect' ? 'square' : v; return;
        case 'line join': st.join = v; return;
        case 'step': st.xstep = st.ystep = v; return;
        case 'xstep': st.xstep = v; return;
        case 'ystep': st.ystep = v; return;
        case 'color': st.color = color(v); return;
        case 'draw': if (v === null) st.drawFlag = true; else if (v === 'none') st.drawFlag = false; else { st.drawFlag = true; st.drawColor = color(v); } return;
        case 'fill': if (v === null) st.fillFlag = true; else if (v === 'none') st.fillFlag = false; else { st.fillFlag = true; st.fillColor = color(v); } return;
        case 'text': st.textColor = color(v); return;
        case 'opacity': st.dopa = st.fopa = st.topa = evalExpr(v); return;
        case 'draw opacity': st.dopa = evalExpr(v); return;
        case 'fill opacity': st.fopa = evalExpr(v); return;
        case 'text opacity': st.topa = evalExpr(v); return;
        case 'even odd rule': st.eo = true; return;
        case 'nonzero rule': st.eo = false; return;
        case 'dash pattern': {
          var tk = v.trim().split(/\s+/), arr = [];
          for (var q = 0; q + 1 < tk.length; q += 2) { var a = parseDim(tk[q + 1], 10); if (a) arr.push(a.unit ? a.pt : a.v); }
          st.dash = arr.length ? arr : null; return;
        }
        case 'dashed': st.dash = [3, 3]; return;
        case 'densely dashed': st.dash = [3, 2]; return;
        case 'loosely dashed': st.dash = [3, 6]; return;
        case 'dotted': st.dash = { t: 'dot', off: 2 }; return;
        case 'densely dotted': st.dash = { t: 'dot', off: 1 }; return;
        case 'loosely dotted': st.dash = { t: 'dot', off: 4 }; return;
        case 'solid': st.dash = null; return;
        case '->': st.arrow = { s: false, e: true }; return;
        case '<-': st.arrow = { s: true, e: false }; return;
        case '<->': st.arrow = { s: true, e: true }; return;
        case '-': st.arrow = { s: false, e: false }; return;
        case '>': return;
        case 'font': { var fm = /\\(tiny|scriptsize|footnotesize|small|normalsize|large|Large|LARGE|huge|Huge)(?![a-zA-Z])/.exec(v || ''); if (fm) { st.font = SZ[fm[1]]; st.fname = fm[1]; } return; }
        case 'inner sep': d = parseDim(v, st.font); if (d) st.isep = d.unit ? d.pt : d.v; return;
        case 'outer sep': d = parseDim(v, st.font); if (d) st.osep = d.unit ? d.pt : d.v; return;
        case 'inner xsep': case 'inner ysep': wn('inner xsep/ysep chưa hỗ trợ, dùng inner sep'); return;
        case 'minimum width': d = parseDim(v, st.font); if (d) st.minw = d.unit ? d.pt : d.v; return;
        case 'minimum height': d = parseDim(v, st.font); if (d) st.minh = d.unit ? d.pt : d.v; return;
        case 'minimum size': d = parseDim(v, st.font); if (d) st.minw = st.minh = d.unit ? d.pt : d.v; return;
        case 'anchor': st.anchor = v; return;
        case 'name': st.name = v; return;
        case 'shape': st.shape = v; if (v !== 'rectangle' && v !== 'coordinate') wn('Hình dạng nút "' + v + '" được vẽ như hình chữ nhật'); return;
        case 'midway': st.pos = 0.5; return;
        case 'near start': st.pos = 0.25; return;
        case 'near end': st.pos = 0.75; return;
        case 'at start': st.pos = 0; return;
        case 'at end': st.pos = 1; return;
        case 'very near start': st.pos = 0.125; return;
        case 'very near end': st.pos = 0.875; return;
        case 'pos': st.pos = evalExpr(v); return;
        default: break;
      }
      if (THICK.hasOwnProperty(k) && v === null) { st.lw = THICK[k]; return; }
      if (POS.hasOwnProperty(k)) {
        st.anchor = POS[k];
        if (v !== null) { d = parseDim(v, st.font); if (d) { var o = d.unit ? d.pt : d.v * CM, dx = /right/.test(k) ? o : /left/.test(k) ? -o : 0, dy = /above/.test(k) ? o : /below/.test(k) ? -o : 0; st.nshift[0] += dx; st.nshift[1] += dy; } }
        return;
      }
      if (v === null && /^[A-Za-z][A-Za-z0-9]*(![0-9.]+)?(![A-Za-z][A-Za-z0-9]*)?$/.test(k) && colors[k.split('!')[0]]) { st.color = color(k); return; }
      wn('Tùy chọn "' + k + '" chưa hỗ trợ, bỏ qua');
    });
  }

  /* ---- hộp bao ---- */
  function bbUnion(x0, y0, x1, y1) {
    if (clipBB) { x0 = Math.max(x0, clipBB.x0); y0 = Math.max(y0, clipBB.y0); x1 = Math.min(x1, clipBB.x1); y1 = Math.min(y1, clipBB.y1); if (x0 > x1 || y0 > y1) return; }
    if (x0 < bb.x0) bb.x0 = x0; if (y0 < bb.y0) bb.y0 = y0; if (x1 > bb.x1) bb.x1 = x1; if (y1 > bb.y1) bb.y1 = y1;
  }
  function segExtents(segs) {
    var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    function pt(x, y) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    segs.forEach(function (g) { if (g.t === 'M' || g.t === 'L') pt(g.x, g.y); else if (g.t === 'C') { pt(g.x1, g.y1); pt(g.x2, g.y2); pt(g.x, g.y); } });
    return { x0: x0, y0: y0, x1: x1, y1: y1 };
  }

  /* ---- nút chữ ---- */
  function nodeGeom(tex, st) {
    var m = measure(tex, optFor(docpt, st.fname)), fp = st.font;
    var isep = st.isep != null ? st.isep : 0.3333 * fp, osep = st.osep != null ? st.osep : st.lw / 2;
    var w = m.wEm * fp, ht = m.htEm * fp, dp = m.dpEm * fp;
    return { m: m, fp: fp, w: w, ht: ht, dp: dp, isep: isep, osep: osep, hw: Math.max(w / 2 + isep, st.minw / 2), hh: Math.max((ht + dp) / 2 + isep, st.minh / 2) };
  }
  function nodeAnchor(box, anc, ln) {
    var ax = box.hw + box.osep, ay = box.hh + box.osep, cx = box.cx, cy = box.cy, base = cy - (box.ht - box.dp) / 2, a = String(anc).replace(/\s+/g, ' ');
    switch (a) {
      case 'center': return { x: cx, y: cy };
      case 'mid': return { x: cx, y: base + 0.2152 * box.fp };
      case 'north': return { x: cx, y: cy + ay }; case 'south': return { x: cx, y: cy - ay };
      case 'east': return { x: cx + ax, y: cy }; case 'west': return { x: cx - ax, y: cy };
      case 'north east': return { x: cx + ax, y: cy + ay }; case 'north west': return { x: cx - ax, y: cy + ay };
      case 'south east': return { x: cx + ax, y: cy - ay }; case 'south west': return { x: cx - ax, y: cy - ay };
      case 'base': return { x: cx, y: base }; case 'base west': return { x: cx - ax, y: base }; case 'base east': return { x: cx + ax, y: base };
      case 'mid west': return { x: cx - ax, y: base + 0.2152 * box.fp }; case 'mid east': return { x: cx + ax, y: base + 0.2152 * box.fp };
      case 'text': return { x: cx - box.w / 2, y: base };
      default: {
        var ang = parseFloat(a);
        if (!isNaN(ang)) { var t = ang * Math.PI / 180, c = Math.cos(t), s2 = Math.sin(t), k = 1 / Math.max(Math.abs(c) / ax, Math.abs(s2) / ay, 1e-9); return { x: cx + c * k, y: cy + s2 * k }; }
        throw TzxError('Anchor "' + a + '" chưa hỗ trợ', ln);
      }
    }
  }
  function placeNode(spec, pos, ln) {
    var st = spec.st;
    if (st.shape === 'coordinate') { if (st.name) names[st.name] = { x: pos.x, y: pos.y }; return; } /* \coordinate không làm rộng khung hình (đo bằng pdfLaTeX: bỏ hẳn các dòng \coordinate thì khung không đổi) */
    var g = nodeGeom(spec.text, st), anchor = st.anchor || 'center';
    var probe = nodeAnchor({ cx: 0, cy: 0, hw: g.hw, hh: g.hh, osep: g.osep, ht: g.ht, dp: g.dp, fp: g.fp, w: g.w }, anchor, ln);
    var cx = pos.x + st.nshift[0] - probe.x, cy = pos.y + st.nshift[1] - probe.y;
    var box = { cx: cx, cy: cy, hw: g.hw, hh: g.hh, osep: g.osep, ht: g.ht, dp: g.dp, fp: g.fp, w: g.w };
    var drawn = st.drawFlag === true, filled = st.fillFlag === true, infl = drawn ? st.lw / 2 : 0;
    bbUnion(pos.x, pos.y, pos.x, pos.y);
    bbUnion(cx - g.hw - infl, cy - g.hh - infl, cx + g.hw + infl, cy + g.hh + infl);
    if (st.name) names[st.name] = { x: cx, y: cy, box: box };
    var id = nodeN++, tcol = st.textColor || st.color || '#000000';
    nodeInfo.push({ id: id, ln: ln, cx: cx, cy: cy, hw: g.hw, hh: g.hh, w: g.w, ht: g.ht, dp: g.dp, fp: g.fp, text: spec.text, anchor: anchor, at: { x: pos.x, y: pos.y }, lm: lmap[ln] });
    prims.push({ k: 'node', id: id, ln: ln, box: box, g: g, color: tcol, opa: st.topa, lm: lmap[ln],
      border: drawn ? { c: st.drawColor || st.color || '#000000', o: st.dopa, lw: st.lw, dash: st.dash, join: st.join } : null,
      bfill: filled ? { c: st.fillColor || st.color || '#000000', o: st.fopa } : null });
  }
  function anchorPoint(nm, anc, ln) {
    var r = names[nm]; if (!r) throw TzxError('Chưa khai báo điểm/nút "' + nm + '"', ln);
    if (!anc || !r.box) return { x: r.x, y: r.y };
    return nodeAnchor(r.box, anc, ln);
  }
  function evalCoord(str, ln) {
    str = str.trim();
    var shiftOpts = null, m;
    if (str.charAt(0) === '[') { var d = 0, j; for (j = 0; j < str.length; j++) { var c = str[j]; if (c === '{') d++; else if (c === '}') d--; else if (c === ']' && d === 0) break; } shiftOpts = str.slice(1, j); str = str.slice(j + 1).trim(); }
    if (str.charAt(0) === '$') throw TzxError('Cú pháp tính tọa độ $…$ (calc) chưa được hỗ trợ', ln, 'unsupported');
    var p;
    if (topIndex(str, ',') >= 0) p = evalCoordList(str, ln);
    else if ((m = /^([^:]+):(.+)$/.exec(str)) && !isNaN(evalExpr(m[1]))) {
      var ang = evalExpr(m[1]) * Math.PI / 180, rd = parseDim(m[2], 10);
      var rx = rd.unit ? rd.pt : rd.v * Math.hypot(xv[0], xv[1]), ry = rd.unit ? rd.pt : rd.v * Math.hypot(yv[0], yv[1]);
      p = mapp(M, rx * Math.cos(ang), ry * Math.sin(ang));
    } else {
      m = /^([^.\s]+)(?:\.(.+))?$/.exec(str);
      if (!m) throw TzxError('Tọa độ không đọc được: (' + str + ')', ln);
      p = anchorPoint(m[1], m[2], ln);
    }
    if (shiftOpts) {
      var tmp = { x: 0, y: 0 };
      splitTop(shiftOpts, ',').forEach(function (o) {
        var e = topIndex(o, '='); if (e < 0) return; var k = o.slice(0, e).trim(), v = unbrace(o.slice(e + 1));
        if (k === 'shift') { var q = evalCoordList(v, ln, true); tmp.x += q.x; tmp.y += q.y; }
        else if (k === 'xshift' || k === 'yshift') { var dd = parseDim(v, 10), val = dd.unit ? dd.pt : dd.v * (k === 'xshift' ? xv[0] : yv[1]); if (k === 'xshift') tmp.x += val; else tmp.y += val; }
        else wn('Tùy chọn "' + k + '" trong tọa độ chưa hỗ trợ');
      });
      p = { x: p.x + tmp.x, y: p.y + tmp.y };
    }
    return p;
  }

  /* ---- hình học đường dẫn ---- */
  function bez(P0, P1, P2, P3) { return { t: 'C', x1: P1.x, y1: P1.y, x2: P2.x, y2: P2.y, x: P3.x, y: P3.y }; }
  function arcSegs(c, rx, ry, a0, a1) {
    var segs = [], total = a1 - a0, sgn = total < 0 ? -1 : 1, rem = Math.abs(total), th = a0;
    while (rem > 1e-9) {
      var d = Math.min(rem, 90) * sgn, t0 = th * Math.PI / 180, t1 = (th + d) * Math.PI / 180, k = 4 / 3 * Math.tan((t1 - t0) / 4);
      var P0 = { x: c.x + rx * Math.cos(t0), y: c.y + ry * Math.sin(t0) }, P3 = { x: c.x + rx * Math.cos(t1), y: c.y + ry * Math.sin(t1) };
      var P1 = { x: P0.x - k * rx * Math.sin(t0), y: P0.y + k * ry * Math.cos(t0) }, P2 = { x: P3.x + k * rx * Math.sin(t1), y: P3.y - k * ry * Math.cos(t1) };
      segs.push(bez(P0, P1, P2, P3)); th += d; rem -= Math.abs(d);
    }
    return segs;
  }
  function posOn(seg0, seg1, t) {
    if (seg1.t === 'L') return { x: seg0.x + (seg1.x - seg0.x) * t, y: seg0.y + (seg1.y - seg0.y) * t };
    if (seg1.t === 'C') { var u = 1 - t; return { x: u * u * u * seg0.x + 3 * u * u * t * seg1.x1 + 3 * u * t * t * seg1.x2 + t * t * t * seg1.x, y: u * u * u * seg0.y + 3 * u * u * t * seg1.y1 + 3 * u * t * t * seg1.y2 + t * t * t * seg1.y }; }
    return { x: seg1.x, y: seg1.y };
  }
  function applyArrows(segs, st, stroke, tips) {
    var lw = st.lw, sh = 0.21 + 0.625 * lw, a = 0.84 + 0.9 * lw, b = 1.12 + 1.2 * lw;
    function tip(px, py, dx, dy) {
      var L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L;
      function T(lx, ly) { return { x: px + lx * dx - ly * dy, y: py + lx * dy + ly * dx }; }
      var p0 = T(-a, b), c1 = T(-a * 11 / 12, 0.625 * b), c2 = T(0, 0.0625 * b), p1 = T(0.25 * a, 0), c3 = T(0, -0.0625 * b), c4 = T(-a * 11 / 12, -0.625 * b), p2 = T(-a, -b);
      tips.push({ k: 'path', fill: null, stroke: { c: stroke.c, o: stroke.o, lw: 0.8 * lw, dash: null, cap: 'round', join: 'round' },
        segs: [{ t: 'M', x: p0.x, y: p0.y }, { t: 'C', x1: c1.x, y1: c1.y, x2: c2.x, y2: c2.y, x: p1.x, y: p1.y }, { t: 'C', x1: c3.x, y1: c3.y, x2: c4.x, y2: c4.y, x: p2.x, y: p2.y }] });
    }
    if (st.arrow.e) {
      var li = segs.length - 1; while (li >= 0 && segs[li].t === 'Z') li--;
      var g = segs[li], pv = segs[li - 1];
      if (g && pv && (g.t === 'L' || g.t === 'C') && pv.t !== 'Z') {
        var from = g.t === 'C' ? { x: g.x2, y: g.y2 } : { x: pv.x, y: pv.y }, dx = g.x - from.x, dy = g.y - from.y;
        if (Math.hypot(dx, dy) < 1e-9 && g.t === 'C') { dx = g.x - g.x1; dy = g.y - g.y1; }
        var L = Math.hypot(dx, dy);
        if (L > sh) { g.x -= dx / L * sh; g.y -= dy / L * sh; if (g.t === 'C') { g.x2 -= dx / L * sh; g.y2 -= dy / L * sh; } tip(g.x, g.y, dx, dy); }
      }
    }
    if (st.arrow.s) {
      var f = segs[0], g2 = segs[1];
      if (f && g2 && f.t === 'M' && (g2.t === 'L' || g2.t === 'C')) {
        var to = g2.t === 'C' ? { x: g2.x1, y: g2.y1 } : { x: g2.x, y: g2.y }, dx2 = f.x - to.x, dy2 = f.y - to.y, L2 = Math.hypot(dx2, dy2);
        if (L2 > sh) { f.x -= dx2 / L2 * sh; f.y -= dy2 / L2 * sh; tip(f.x, f.y, dx2, dy2); }
      }
    }
  }
  function foreachValues(list) {
    var items = splitTop(list, ',').map(function (x) { return x.trim(); }).filter(function (x) { return x !== ''; }), out = [];
    for (var q = 0; q < items.length; q++) {
      if (items[q] === '...' && out.length >= 1 && q + 1 < items.length) {
        var z = parseFloat(items[q + 1]), a, b, st;
        if (out.length >= 2) { a = parseFloat(out[out.length - 2]); b = parseFloat(out[out.length - 1]); st = b - a; }
        else { a = parseFloat(out[0]); b = a; st = z >= a ? 1 : -1; }
        if (st) for (var v = b + st; st > 0 ? v <= z + 1e-9 : v >= z - 1e-9; v += st) out.push(String(Math.round(v * 1e6) / 1e6));
        q++; if (!(out.length && parseFloat(out[out.length - 1]) === z)) out.push(items[q]);
        continue;
      }
      out.push(items[q]);
    }
    return out;
  }
  function beginScope(optStr, ln) {
    scopeStack.push({ clips: 0, clipBB: clipBB, M: M.slice(), xv: xv.slice(), yv: yv.slice() });
    var st = cloneStyle(cur()); styleStack.push(st); if (optStr) applyOpts(optStr, st, 'scope', ln);
  }
  function endScope() {
    var f = scopeStack.pop(); if (!f) return;
    for (var q = 0; q < f.clips; q++) { prims.push({ k: 'unclip' }); openClips--; }
    clipBB = f.clipBB; M = f.M; xv = f.xv; yv = f.yv; styleStack.pop();
  }

  /* ---- đọc mã ---- */
  function run(s, baseLine, starts) {
    var i = 0, n = s.length;
    function lineAt(p) {
      if (starts) { var lo = 0, hi = starts.length - 1; while (lo < hi) { var mid = (lo + hi + 1) >> 1; if (starts[mid] <= p) lo = mid; else hi = mid - 1; } return lo + 1; }
      var c = baseLine; for (var q = 0; q < p && q < n; q++) if (s.charCodeAt(q) === 10) c++; return c;
    }
    function ws() { for (;;) { var c = s.charCodeAt(i); if (c === 32 || c === 9 || c === 10 || c === 13) { i++; continue; } if (c === 37) { while (i < n && s.charCodeAt(i) !== 10) i++; continue; } break; } }
    function startsWith(t) { return s.substr(i, t.length) === t; }
    function word() { var m = /^[a-zA-Z]+/.exec(s.substr(i, 24)); return m ? m[0] : ''; }
    function readGroup(open, close) {
      var start = i, br = 0, pr = 0, bk = 0, j;
      for (j = i; j < n; j++) {
        var c = s[j];
        if (c === '\\') { j++; continue; }
        if (open === '{') { if (c === '{') br++; else if (c === '}') { br--; if (br === 0) break; } }
        else if (open === '[') { if (c === '{') br++; else if (c === '}') br--; else if (br === 0) { if (c === '[') bk++; else if (c === ']') { bk--; if (bk === 0) break; } } }
        else { if (c === '(') pr++; else if (c === ')') { pr--; if (pr === 0) break; } }
      }
      if (j >= n) throw TzxError('Thiếu dấu đóng "' + close + '"', lineAt(start));
      i = j + 1; return s.slice(start + 1, j);
    }
    /* bỏ qua phần còn lại của câu lệnh không hiểu: tới dấu ; ở cấp ngoài cùng, hoặc trước câu lệnh vẽ kế tiếp ở đầu dòng */
    function skipStatement() {
      var br = 0, bk = 0;
      while (i < n) {
        var c = s[i];
        if (c === '\\') { if (br === 0 && bk === 0 && /\n\s*$/.test(s.slice(Math.max(0, i - 40), i)) && /^\\(draw|fill|filldraw|path|node|coordinate|clip|foreach|begin|end|definecolor|tikzset)\b/.test(s.substr(i, 14))) return; i += 2; continue; }
        if (c === '{') br++; else if (c === '}') br--; else if (c === '[') bk++; else if (c === ']') bk--; else if (c === ';' && br <= 0 && bk <= 0) { i++; return; }
        i++;
      }
    }
    /* đọc một câu lệnh trần tới dấu ; ở cấp ngoài cùng (thân \foreach không có ngoặc) */
    function readStatement(lnx) {
      var st0 = i, br = 0, bk = 0, pr = 0;
      while (i < n) {
        var c = s[i];
        if (c === '\\') { i += 2; continue; }
        if (c === '{') br++; else if (c === '}') br--; else if (c === '[') bk++; else if (c === ']') bk--; else if (c === '(') pr++; else if (c === ')') pr--;
        else if (c === ';' && br <= 0 && bk <= 0 && pr <= 0) { i++; return s.slice(st0, i); }
        i++;
      }
      throw TzxError('Thiếu dấu ; ở cuối thân \\foreach', lnx);
    }
    function parseNodeSpec(stPath, ln) {
      var spec = { st: cloneStyle(stPath), text: '', at: null };
      var sp = spec.st; sp.drawFlag = undefined; sp.fillFlag = undefined; sp.anchor = null; sp.nshift = [0, 0]; sp.name = null; sp.pos = null; sp.minw = 0; sp.minh = 0; sp.isep = null; sp.osep = null; sp.shape = 'rectangle';
      var nameSeen = null;
      for (;;) {
        ws();
        if (s[i] === '[') { applyOpts(readGroup('[', ']'), sp, 'node', ln); continue; }
        if (s[i] === '(') { nameSeen = readGroup('(', ')').trim(); continue; }
        if (startsWith('at') && /[\s(]/.test(s[i + 2] || '')) { i += 2; ws(); spec.at = evalCoord(readGroup('(', ')'), ln); continue; }
        if (s[i] === '{') { spec.text = readGroup('{', '}'); break; }
        break;
      }
      if (nameSeen) sp.name = nameSeen;
      return spec;
    }
    function pathCmd(cmd, ln0) {
      var st = cloneStyle(cur()), segs = [], P = { cur: null, start: null }, pendOp = null, nodes = [], lastSeg0 = null, lastSeg1 = null;
      ws();
      if (cmd === 'node' || cmd === 'coordinate') {
        var sp0 = parseNodeSpec(st, ln0);
        if (cmd === 'coordinate') sp0.st.shape = 'coordinate';
        if (!sp0.at) throw TzxError('\\' + cmd + ' thiếu "at (x,y)"', ln0);
        placeNode(sp0, sp0.at, ln0);
        ws(); if (s[i] === ';') i++;
        return;
      }
      if (s[i] === '[') applyOpts(readGroup('[', ']'), st, 'path', ln0);
      function moveTo(p) { segs.push({ t: 'M', x: p.x, y: p.y }); P.cur = p; P.start = p; lastSeg0 = null; lastSeg1 = null; }
      function lineTo(p) { if (!P.cur) { moveTo(p); return; } var prev = P.cur; segs.push({ t: 'L', x: p.x, y: p.y }); lastSeg0 = prev; lastSeg1 = segs[segs.length - 1]; P.cur = p; }
      var readPtTok = function (lnx) {
        ws(); var rel = 0; if (startsWith('++')) { rel = 2; i += 2; } else if (s[i] === '+') { rel = 1; i++; }
        ws(); if (s[i] !== '(') throw TzxError('Thiếu tọa độ (x,y) trong ".. controls .."', lnx);
        return { rel: rel, txt: readGroup('(', ')') };
      };
      var resolvePt = function (tk, base, lnx) {
        if (!tk.rel) return evalCoord(tk.txt, lnx);
        var q = evalCoordList(tk.txt, lnx, true); return { x: base.x + q.x, y: base.y + q.y };
      };
      for (;;) {
        ws();
        if (i >= n) throw TzxError('Thiếu dấu ; ở cuối lệnh \\' + cmd, ln0);
        var c = s[i], ln = lineAt(i);
        if (c === ';') { i++; break; }
        if (c === '+') {
          var rel = startsWith('++'); i += rel ? 2 : 1; ws();
          if (s[i] !== '(') throw TzxError('Sau dấu + phải là một tọa độ', ln);
          var q = evalCoordList(readGroup('(', ')'), ln, true);
          if (!P.cur) throw TzxError('Tọa độ tương đối cần điểm đầu', ln);
          var p2 = { x: P.cur.x + q.x, y: P.cur.y + q.y }, keep = P.cur;
          if (pendOp === 'line') lineTo(p2); else moveTo(p2);
          if (!rel) P.cur = keep;
          pendOp = null; continue;
        }
        if (c === '(') {
          var p = evalCoord(readGroup('(', ')'), ln);
          if (pendOp === 'line') lineTo(p);
          else if (pendOp === 'hv') { lineTo({ x: p.x, y: P.cur.y }); lineTo(p); }
          else if (pendOp === 'vh') { lineTo({ x: P.cur.x, y: p.y }); lineTo(p); }
          else moveTo(p);
          pendOp = null; continue;
        }
        if (startsWith('--')) { i += 2; pendOp = 'line'; continue; }
        if (startsWith('-|')) { i += 2; pendOp = 'hv'; continue; }
        if (startsWith('|-')) { i += 2; pendOp = 'vh'; continue; }
        if (startsWith('..')) {
          i += 2; ws();
          if (!startsWith('controls')) throw TzxError('Sau ".." phải là "controls"', ln, 'unsupported');
          i += 8;
          if (!P.cur) throw TzxError('".. controls .." cần điểm đầu', ln);
          var ct1 = readPtTok(ln), ct2 = null; ws();
          if (startsWith('and')) { i += 3; ct2 = readPtTok(ln); ws(); }
          if (!startsWith('..')) throw TzxError('".. controls .." thiếu ".." trước điểm cuối', ln);
          i += 2; var cte = readPtTok(ln);
          var cpS = P.cur, cpE = resolvePt(cte, cpS, ln), cp1 = resolvePt(ct1, cpS, ln), cp2 = ct2 ? resolvePt(ct2, cpE, ln) : cp1;
          segs.push(bez(cpS, cp1, cp2, cpE)); P.cur = cpE; lastSeg0 = null; lastSeg1 = null; pendOp = null; continue;
        }
        var w = word();
        if (!w) throw TzxError('Ký tự lạ "' + c + '" trong đường dẫn', ln, 'unsupported');
        i += w.length;
        if (w === 'cycle') { segs.push({ t: 'Z' }); if (P.start) P.cur = P.start; pendOp = null; continue; }
        if (w === 'circle' || w === 'ellipse') {
          ws(); var ro = null, rxv = null, ryv = null;
          if (s[i] === '[') { splitTop(readGroup('[', ']'), ',').forEach(function (o) { var e = topIndex(o, '='); if (e < 0) return; var k = o.slice(0, e).trim(), v = o.slice(e + 1).trim(); if (k === 'radius') ro = v; else if (k === 'x radius') rxv = v; else if (k === 'y radius') ryv = v; }); ws(); }
          if (s[i] === '(') { var pr = readGroup('(', ')').split(/\s+and\s+/); if (pr.length === 2) { rxv = pr[0]; ryv = pr[1]; } else ro = pr[0]; }
          if (ro != null) { if (rxv == null) rxv = ro; if (ryv == null) ryv = ro; }
          if (rxv == null) throw TzxError('circle thiếu bán kính', ln);
          var dx = parseDim(rxv, st.font), dy = parseDim(ryv, st.font);
          if (!dx || !dy) throw TzxError('Bán kính circle không đọc được', ln);
          var rx = dx.unit ? dx.pt : dx.v * Math.hypot(xv[0], xv[1]) * Math.hypot(M[0], M[1]), ry = dy.unit ? dy.pt : dy.v * Math.hypot(yv[0], yv[1]) * Math.hypot(M[2], M[3]);
          if (!P.cur) throw TzxError('circle cần điểm tâm', ln);
          var cc = P.cur, k = KAPPA;
          segs.push({ t: 'M', x: cc.x + rx, y: cc.y });
          segs.push({ t: 'C', x1: cc.x + rx, y1: cc.y + k * ry, x2: cc.x + k * rx, y2: cc.y + ry, x: cc.x, y: cc.y + ry });
          segs.push({ t: 'C', x1: cc.x - k * rx, y1: cc.y + ry, x2: cc.x - rx, y2: cc.y + k * ry, x: cc.x - rx, y: cc.y });
          segs.push({ t: 'C', x1: cc.x - rx, y1: cc.y - k * ry, x2: cc.x - k * rx, y2: cc.y - ry, x: cc.x, y: cc.y - ry });
          segs.push({ t: 'C', x1: cc.x + k * rx, y1: cc.y - ry, x2: cc.x + rx, y2: cc.y - k * ry, x: cc.x + rx, y: cc.y });
          segs.push({ t: 'Z' }); segs.push({ t: 'M', x: cc.x, y: cc.y }); P.cur = cc; P.start = cc; pendOp = null; continue;
        }
        if (w === 'arc') {
          ws();
          var a0 = null, a1 = null, da = null, rr = null, rxs = null, rys = null, shortArc = false;
          if (s[i] === '(') {
            var ap = splitTop(readGroup('(', ')'), ':');
            if (ap.length !== 3) throw TzxError('arc (góc đầu:góc cuối:bán kính) cần đủ ba giá trị cách nhau bằng dấu :', ln);
            a0 = evalExpr(ap[0]); a1 = evalExpr(ap[1]); var rp = ap[2].split(/\s+and\s+/);
            if (rp.length === 2) { rxs = rp[0].trim(); rys = rp[1].trim(); } else rr = rp[0].trim();
            shortArc = true;
          } else if (s[i] !== '[') throw TzxError('arc cần (góc đầu:góc cuối:bán kính) hoặc [start angle=…, end angle=…, radius=…]', ln);
          if (!shortArc)
          splitTop(readGroup('[', ']'), ',').forEach(function (o) { var e = topIndex(o, '='); if (e < 0) return; var k2 = o.slice(0, e).trim().replace(/\s+/g, ' '), v = unbrace(o.slice(e + 1)); if (k2 === 'start angle') a0 = evalExpr(v); else if (k2 === 'end angle') a1 = evalExpr(v); else if (k2 === 'delta angle') da = evalExpr(v); else if (k2 === 'radius') rr = v; else if (k2 === 'x radius') rxs = v; else if (k2 === 'y radius') rys = v; });
          if (a0 == null || (a1 == null && da == null) || (rr == null && rxs == null)) throw TzxError('arc thiếu tham số', ln);
          if (a1 == null) a1 = a0 + da;
          var ax = parseDim(rxs != null ? rxs : rr, st.font), ay = parseDim(rys != null ? rys : (rr != null ? rr : rxs), st.font);
          if (!ax || !ay) throw TzxError('Bán kính arc không đọc được', ln);
          var arx = ax.unit ? ax.pt : ax.v * Math.hypot(xv[0], xv[1]) * Math.hypot(M[0], M[1]), ary = ay.unit ? ay.pt : ay.v * Math.hypot(yv[0], yv[1]) * Math.hypot(M[2], M[3]);
          if (!P.cur) throw TzxError('arc cần điểm đầu', ln);
          var t0 = a0 * Math.PI / 180, ctr = { x: P.cur.x - arx * Math.cos(t0), y: P.cur.y - ary * Math.sin(t0) }, as = arcSegs(ctr, arx, ary, a0, a1);
          as.forEach(function (g) { segs.push(g); });
          if (as.length) { var lg = as[as.length - 1]; P.cur = { x: lg.x, y: lg.y }; }
          pendOp = null; continue;
        }
        if (w === 'rectangle') {
          ws(); if (s[i] !== '(') throw TzxError('rectangle cần một tọa độ', ln);
          var r2 = evalCoord(readGroup('(', ')'), ln), r1 = P.cur;
          if (!r1) throw TzxError('rectangle cần điểm đầu', ln);
          segs.push({ t: 'M', x: r1.x, y: r1.y }, { t: 'L', x: r2.x, y: r1.y }, { t: 'L', x: r2.x, y: r2.y }, { t: 'L', x: r1.x, y: r2.y }, { t: 'Z' }, { t: 'M', x: r2.x, y: r2.y });
          P.cur = r2; P.start = r2; pendOp = null; continue;
        }
        if (w === 'plot') {
          ws(); var smooth = false;
          if (s[i] === '[') { var popt = readGroup('[', ']'); smooth = /(^|,)\s*smooth\s*(,|$)/.test(popt); if (/const plot|ycomb|xcomb|only marks|mark|sharp plot|polar|domain|samples/.test(popt)) wn('Tùy chọn plot "' + popt.trim() + '" chưa hỗ trợ'); ws(); }
          if (!startsWith('coordinates')) throw TzxError('plot chỉ hỗ trợ dạng "coordinates {…}"', ln, 'unsupported');
          i += 11; ws(); if (s[i] !== '{') throw TzxError('coordinates cần {…}', ln);
          var pl = readGroup('{', '}'), pts = [], j = 0;
          while (j < pl.length) { var a = pl.indexOf('(', j); if (a < 0) break; var d = 0, b = a; for (; b < pl.length; b++) { if (pl[b] === '(') d++; else if (pl[b] === ')') { d--; if (d === 0) break; } } pts.push(evalCoord(pl.slice(a + 1, b), ln)); j = b + 1; }
          if (!pts.length) throw TzxError('plot không có điểm', ln);
          if (segs.length === 0 || pendOp !== 'line') moveTo(pts[0]); else lineTo(pts[0]);
          var np = pts.length - 1;
          if (smooth && np >= 2) {
            for (var q2 = 0; q2 < np; q2++) {
              var p0 = pts[q2], p1 = pts[q2 + 1], pm = q2 > 0 ? pts[q2 - 1] : null, pn = q2 + 2 <= np ? pts[q2 + 2] : null;
              segs.push(bez(p0, pm ? { x: p0.x + PLOT_F * (p1.x - pm.x), y: p0.y + PLOT_F * (p1.y - pm.y) } : p0, pn ? { x: p1.x - PLOT_F * (pn.x - p0.x), y: p1.y - PLOT_F * (pn.y - p0.y) } : p1, p1));
            }
          } else { for (var q3 = 1; q3 <= np; q3++) segs.push({ t: 'L', x: pts[q3].x, y: pts[q3].y }); }
          P.cur = pts[np]; lastSeg0 = null; lastSeg1 = null; pendOp = null; continue;
        }
        if (w === 'to') { ws(); if (s[i] === '[') readGroup('[', ']'); pendOp = 'line'; continue; }
        if (w === 'node' || w === 'coordinate') {
          var spec = parseNodeSpec(st, ln);
          if (w === 'coordinate') spec.st.shape = 'coordinate';
          var pos = spec.at || (spec.st.pos != null && lastSeg1 ? posOn(lastSeg0, lastSeg1, spec.st.pos) : P.cur);
          if (!pos) throw TzxError('node không có vị trí', ln);
          nodes.push({ spec: spec, pos: pos, ln: ln });
          continue;
        }
        if (w === 'grid') {
          ws(); var gopt = null; if (s[i] === '[') gopt = readGroup('[', ']');
          ws(); if (s[i] !== '(') throw TzxError('grid cần tọa độ góc thứ hai, ví dụ (0,0) grid (4,3)', ln);
          var g2 = evalCoord(readGroup('(', ')'), ln), g1 = P.cur;
          if (!g1) throw TzxError('grid cần điểm góc đầu', ln);
          var gst = cloneStyle(st); if (gopt) applyOpts(gopt, gst, 'path', ln);
          if (Math.abs(M[0] - 1) > 1e-9 || Math.abs(M[3] - 1) > 1e-9 || Math.abs(M[1]) > 1e-9 || Math.abs(M[2]) > 1e-9 || Math.abs(M[4] || 0) > 1e-9 || Math.abs(M[5] || 0) > 1e-9 || Math.abs(xv[1]) > 1e-9 || Math.abs(yv[0]) > 1e-9)
            throw TzxError('grid trong hệ trục đã dịch/xoay/co giãn chưa được hỗ trợ', ln, 'unsupported');
          var gdx = parseDim(gst.xstep || '1cm', gst.font), gdy = parseDim(gst.ystep || '1cm', gst.font);
          if (!gdx || !gdy) throw TzxError('Bước của grid không đọc được', ln);
          var gsx = gdx.unit ? gdx.pt : gdx.v * Math.hypot(xv[0], xv[1]), gsy = gdy.unit ? gdy.pt : gdy.v * Math.hypot(yv[0], yv[1]);
          if (!(gsx > 1e-6) || !(gsy > 1e-6)) throw TzxError('Bước của grid phải dương', ln);
          var gx0 = Math.min(g1.x, g2.x), gx1 = Math.max(g1.x, g2.x), gy0 = Math.min(g1.y, g2.y), gy1 = Math.max(g1.y, g2.y);
          if ((gx1 - gx0) / gsx + (gy1 - gy0) / gsy > 5000) throw TzxError('grid có quá nhiều đường', ln);
          for (var gq = Math.ceil(gy0 / gsy - 1e-7); gq * gsy <= gy1 + 1e-7 * gsy; gq++) segs.push({ t: 'M', x: gx0, y: gq * gsy }, { t: 'L', x: gx1, y: gq * gsy });
          for (var gp = Math.ceil(gx0 / gsx - 1e-7); gp * gsx <= gx1 + 1e-7 * gsx; gp++) segs.push({ t: 'M', x: gp * gsx, y: gy0 }, { t: 'L', x: gp * gsx, y: gy1 });
          segs.push({ t: 'M', x: g2.x, y: g2.y }); P.cur = g2; P.start = g2; lastSeg0 = null; lastSeg1 = null; pendOp = null; continue;
        }
        throw TzxError('Từ khóa "' + w + '" trong đường dẫn chưa được hỗ trợ', ln, 'unsupported');
      }
      var doDraw = false, doFill = false, doClip = false;
      if (cmd === 'draw') doDraw = true; else if (cmd === 'fill') doFill = true; else if (cmd === 'filldraw') { doDraw = true; doFill = true; } else if (cmd === 'clip') doClip = true;
      if (st.drawFlag === true) doDraw = true; else if (st.drawFlag === false) doDraw = false;
      if (st.fillFlag === true) doFill = true; else if (st.fillFlag === false) doFill = false;
      if (segs.length) {
        var ex = segExtents(segs), infl = doDraw ? st.lw / 2 : 0;
        if (doClip) {
          bbUnion(ex.x0, ex.y0, ex.x1, ex.y1);
          clipBB = clipBB ? { x0: Math.max(clipBB.x0, ex.x0), y0: Math.max(clipBB.y0, ex.y0), x1: Math.min(clipBB.x1, ex.x1), y1: Math.min(clipBB.y1, ex.y1) } : ex;
          prims.push({ k: 'clip', id: ++clipN, segs: segs, eo: st.eo }); openClips++;
          if (scopeStack.length) scopeStack[scopeStack.length - 1].clips++;
        } else {
          bbUnion(ex.x0 - infl, ex.y0 - infl, ex.x1 + infl, ex.y1 + infl);
          if (doDraw || doFill) {
            var dash = st.dash; if (dash && dash.t === 'dot') dash = [st.lw, dash.off];
            var stroke = doDraw ? { c: st.drawColor || st.color || '#000000', o: st.dopa, lw: st.lw, dash: dash, cap: st.cap, join: st.join } : null;
            var fill = doFill ? { c: st.fillColor || st.color || '#000000', o: st.fopa } : null, tips = [];
            if (stroke && (st.arrow.s || st.arrow.e)) applyArrows(segs, st, stroke, tips);
            prims.push({ k: 'path', segs: segs, stroke: stroke, fill: fill, eo: st.eo });
            tips.forEach(function (tp) { prims.push(tp); });
          }
        }
      }
      nodes.forEach(function (nd) { placeNode(nd.spec, nd.pos, nd.ln); });
    }

    for (;;) {
      ws();
      if (i >= n) return;
      var ln = lineAt(i);
      if (startsWith('\\end{scope}')) { i += 11; endScope(); continue; }
      if (startsWith('\\end{tikzpicture}')) { i = n; return; }
      if (startsWith('\\begin{scope}')) { i += 13; ws(); var so = ''; if (s[i] === '[') so = readGroup('[', ']'); beginScope(so, ln); continue; }
      if (s[i] !== '\\') { i++; continue; }
      i++;
      var cmd = word(); i += cmd.length;
      if (cmd === 'definecolor') {
        ws(); var nm = readGroup('{', '}').trim(); ws(); var mdl = readGroup('{', '}').trim(); ws(); var spec = readGroup('{', '}').trim();
        if (mdl === 'HTML') colors[nm] = '#' + spec.toLowerCase();
        else if (mdl === 'rgb') { var r = spec.split(',').map(parseFloat); colors[nm] = rgb2hex([r[0] * 255, r[1] * 255, r[2] * 255]); }
        else if (mdl === 'RGB') colors[nm] = rgb2hex(spec.split(',').map(parseFloat));
        else if (mdl === 'gray') { var gv = parseFloat(spec) * 255; colors[nm] = rgb2hex([gv, gv, gv]); }
        else wn('Mô hình màu "' + mdl + '" chưa hỗ trợ');
        continue;
      }
      if (cmd === 'tikzset') { ws(); applyOpts(readGroup('{', '}'), newStyle(), 'picture', ln); continue; }
      if (cmd === 'foreach') {
        ws(); var vars = [];
        for (;;) { var vm = /^\\[a-zA-Z]+/.exec(s.substr(i, 24)); if (!vm) break; vars.push(vm[0]); i += vm[0].length; ws(); if (s[i] === '/') { i++; ws(); continue; } break; }
        if (!vars.length) throw TzxError('\\foreach thiếu tên biến, ví dụ \\x', ln);
        if (!startsWith('in')) throw TzxError('\\foreach thiếu "in"', ln);
        i += 2; ws();
        if (s[i] !== '{') throw TzxError('\\foreach thiếu danh sách {…} sau "in"', ln);
        var list = readGroup('{', '}'); ws();
        var body = s[i] === '{' ? readGroup('{', '}') : readStatement(ln);
        var fvals = foreachValues(list);
        if (fvals.length > 3000) throw TzxError('\\foreach có quá nhiều giá trị', ln);
        fvals.forEach(function (v) {
          var parts = vars.length > 1 ? splitTop(v, '/') : [v], b2 = body;
          vars.forEach(function (vn, q) { var val = String(parts[q] != null ? parts[q] : parts[parts.length - 1]).trim(); b2 = b2.replace(new RegExp(vn.replace(/\\/g, '\\\\') + '(?![A-Za-z])', 'g'), function () { return val; }); });
          run(b2, ln, null);
        });
        continue;
      }
      if (cmd === 'draw' || cmd === 'fill' || cmd === 'filldraw' || cmd === 'path' || cmd === 'clip' || cmd === 'node' || cmd === 'coordinate') { pathCmd(cmd, ln); continue; }
      if (cmd === 'usetikzlibrary' || cmd === 'usepackage') { ws(); if (s[i] === '[') readGroup('[', ']'); ws(); if (s[i] === '{') readGroup('{', '}'); continue; }
      if (cmd === 'begin' || cmd === 'end') { ws(); var env = s[i] === '{' ? readGroup('{', '}') : ''; wn('Môi trường {' + env + '} chưa được hỗ trợ, bỏ qua dòng này', ln); continue; }
      var sug = suggestCmd(cmd);
      if (sug) throw TzxError('Lệnh \\' + cmd + ' không tồn tại (LaTeX báo Undefined control sequence). Ý bạn là \\' + sug + '?', ln);
      wn('lệnh \\' + cmd + ' chưa được hỗ trợ nên bị bỏ qua', ln);
      skipStatement();
    }
  }

  /* ---- tìm phần tikzpicture ---- */
  var src = String(code), bi = src.indexOf('\\begin{tikzpicture}');
  if (bi < 0) throw TzxError('Không thấy \\begin{tikzpicture}', 1);
  var after = bi + 19, head = src.slice(0, bi);
  function lineStarts(t) { var a = [0]; for (var q = 0; q < t.length; q++) if (t.charCodeAt(q) === 10) a.push(q + 1); return a; }
  if (/\\definecolor|\\tikzset/.test(head)) { quiet++; try { run(head, 1, lineStarts(head)); } catch (e) { /* phần đầu không phải hình */ } quiet--; }
  var pic = head.replace(/[^\n]/g, ' ') + '                   ' + src.slice(after);
  var j0 = after; while (j0 < pic.length && /\s/.test(pic[j0])) j0++;
  if (pic[j0] === '[') {
    var br = 0, bk = 0, e0;
    for (e0 = j0; e0 < pic.length; e0++) { var ch = pic[e0]; if (ch === '\\') { e0++; continue; } if (ch === '{') br++; else if (ch === '}') br--; else if (br === 0) { if (ch === '[') bk++; else if (ch === ']') { bk--; if (bk === 0) break; } } }
    applyOpts(pic.slice(j0 + 1, e0), cur(), 'picture', 1);
    pic = pic.slice(0, j0) + pic.slice(j0, e0 + 1).replace(/[^\n]/g, ' ') + pic.slice(e0 + 1);
  }
  run(pic, 1, lineStarts(pic));
  while (scopeStack.length) endScope();
  for (var q5 = 0; q5 < openClips; q5++) prims.push({ k: 'unclip' });
  if (!isFinite(bb.x0)) throw TzxError('Hình rỗng: chưa có đường dẫn nào', 1);
  return buildResult(prims, nodeInfo, bb, warn, opts, !fontsReady);
}

/* ---------------- xuất SVG ---------------- */
function buildResult(prims, nodeInfo, bb, warn, opts, provisional) {
  var border = opts.border == null ? 4 : opts.border, pad = opts.pad || 0, U = opts.uu || 10;   /* U = đơn vị SVG trên mỗi pt: trình duyệt làm tròn chữ HTML theo đơn vị người dùng nguyên, nên dùng 0,1 pt */
  var page = { x0: bb.x0 - border, y0: bb.y0 - border, x1: bb.x1 + border, y1: bb.y1 + border };
  var view = opts.view ? { x0: opts.view.x0, y0: opts.view.y0, x1: opts.view.x1, y1: opts.view.y1 } : { x0: page.x0 - pad, y0: page.y0 - pad, x1: page.x1 + pad, y1: page.y1 + pad };
  var W = view.x1 - view.x0, H = view.y1 - view.y0;
  var X = function (x) { return fmt((x - view.x0) * U); }, Y = function (y) { return fmt((view.y1 - y) * U); }, L = function (v) { return fmt(v * U); };
  function dpath(segs) {
    var d = '';
    for (var q = 0; q < segs.length; q++) {
      var g = segs[q];
      if (g.t === 'M') d += 'M' + X(g.x) + ' ' + Y(g.y); else if (g.t === 'L') d += 'L' + X(g.x) + ' ' + Y(g.y);
      else if (g.t === 'C') d += 'C' + X(g.x1) + ' ' + Y(g.y1) + ' ' + X(g.x2) + ' ' + Y(g.y2) + ' ' + X(g.x) + ' ' + Y(g.y); else d += 'Z';
    }
    return d;
  }
  function strokeAttr(s) {
    var a = ' stroke="' + s.c + '" stroke-width="' + L(s.lw) + '" stroke-linecap="' + (s.cap || 'butt') + '" stroke-linejoin="' + (s.join || 'miter') + '" stroke-miterlimit="10"';
    if (s.o != null && s.o !== 1) a += ' stroke-opacity="' + s.o + '"';
    if (s.dash && s.dash.length) a += ' stroke-dasharray="' + s.dash.map(L).join(' ') + '"';
    return a;
  }
  var defs = '', body = '', open = 0;
  prims.forEach(function (p) {
    if (p.k === 'clip') { defs += '<clipPath id="tzc' + p.id + '"><path d="' + dpath(p.segs) + '"' + (p.eo ? ' clip-rule="evenodd"' : '') + '/></clipPath>'; body += '<g clip-path="url(#tzc' + p.id + ')">'; open++; }
    else if (p.k === 'unclip') { body += '</g>'; open--; }
    else if (p.k === 'path') {
      body += '<path d="' + dpath(p.segs) + '" fill="' + (p.fill ? p.fill.c : 'none') + '"' + (p.fill && p.fill.o !== 1 ? ' fill-opacity="' + p.fill.o + '"' : '') + (p.eo ? ' fill-rule="evenodd" clip-rule="evenodd"' : '') + (p.stroke ? strokeAttr(p.stroke) : '') + '/>';
    } else if (p.k === 'node') {
      var b = p.box, g = p.g, m = g.m, fp = g.fp, bx = b.cx - g.w / 2, by = b.cy - (g.ht - g.dp) / 2;
      var lmAttr = p.lm != null ? ' data-lm="' + esc(typeof p.lm === 'string' ? p.lm : JSON.stringify(p.lm)).replace(/"/g, '&quot;') + '"' : '';
      body += '<g class="tzn" data-n="' + p.id + '"' + lmAttr + '>';
      if (p.bfill) body += '<rect x="' + X(b.cx - b.hw) + '" y="' + Y(b.cy + b.hh) + '" width="' + L(2 * b.hw) + '" height="' + L(2 * b.hh) + '" fill="' + p.bfill.c + '"' + (p.bfill.o !== 1 ? ' fill-opacity="' + p.bfill.o + '"' : '') + '/>';
      if (p.border) body += '<rect x="' + X(b.cx - b.hw) + '" y="' + Y(b.cy + b.hh) + '" width="' + L(2 * b.hw) + '" height="' + L(2 * b.hh) + '" fill="none"' + strokeAttr({ c: p.border.c, lw: p.border.lw, o: p.border.o, dash: p.border.dash, join: p.border.join, cap: 'butt' }) + '/>';
      var fx = (bx - view.x0) - m.bxEm * fp, fy = (view.y1 - by) - m.byEm * fp;
      body += '<foreignObject x="' + L(fx) + '" y="' + L(fy) + '" width="' + L(g.w + 2 * fp) + '" height="' + L(m.lhEm * fp + 4) + '" style="overflow:visible;pointer-events:none"><div xmlns="http://www.w3.org/1999/xhtml" class="tzk" style="position:absolute;left:0;top:0;margin:0;padding:0;white-space:nowrap;line-height:normal;font-family:KaTeX_Main,Times,serif;font-size:100px;transform-origin:0 0;transform:scale(' + (m.r * fp * U / 100).toFixed(5) + ',' + (fp * U / 100).toFixed(5) + ');color:' + p.color + (p.opa !== 1 ? ';opacity:' + p.opa : '') + '">' + m.html + '</div></foreignObject>';
      if (p.lm != null) { var HIT = 2.5; body += '<rect class="tzhit" x="' + X(b.cx - b.hw - HIT) + '" y="' + Y(b.cy + b.hh + HIT) + '" width="' + L(2 * (b.hw + HIT)) + '" height="' + L(2 * (b.hh + HIT)) + '" rx="' + L(1) + '" fill="transparent" pointer-events="all"/>'; }
      body += '</g>';
    }
  });
  while (open-- > 0) body += '</g>';
  var svg = '<svg xmlns="http://www.w3.org/2000/svg" class="tzsvg" viewBox="0 0 ' + L(W) + ' ' + L(H) + '" width="' + fmt(W) + '" height="' + fmt(H) + '" style="overflow:visible"><defs>' + defs + '</defs>' +
    (opts.stage ? '<rect width="' + L(W) + '" height="' + L(H) + '" fill="' + opts.stage + '"/>' : '') +
    '<rect x="' + X(page.x0) + '" y="' + Y(page.y1) + '" width="' + L(page.x1 - page.x0) + '" height="' + L(page.y1 - page.y0) + '" fill="#fff"' + (opts.stage ? ' stroke="rgba(0,0,0,.18)" stroke-width="' + L(0.5) + '"' : '') + '/>' + body + '</svg>';
  return { ok: true, svg: svg, bbox: bb, page: page, view: view, w: W, h: H, uu: U, nodes: nodeInfo, warnings: warn, provisional: !!provisional,
    toTikz: function (px, py) { return { x: px / U + view.x0, y: view.y1 - py / U }; } };
}

function safeRender(code, opts) {
  try { return render(code, opts); }
  catch (e) { return { ok: false, error: e && e.message || String(e), line: e && e.line || 0, kind: e && e.kind || 'parse', warnings: [] }; }
}

window.TZX = {
  version: 1, render: safeRender, ready: loadFonts, isReady: function () { return fontsReady; }, measure: function (tex, o) { o = o || {}; return measure(tex, optFor(o.docpt || 10, o.size || 'normalsize')); }, optFor: optFor, measureRaw: function (tex) { return measure(tex, { key: 'raw', r: 1, d: [0, 0, 0, 0], c: 0, s: 0 }); }, sizes: SIZES, CM: CM,
  _reset: function () { cache = Object.create(null); }
};
if (typeof document !== 'undefined') { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', loadFonts); else loadFonts(); }
})();
