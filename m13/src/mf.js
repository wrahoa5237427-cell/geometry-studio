/* mf.js — ô gõ công thức kiểu GeoGebra: gõ tới đâu hiện đúng dạng toán tới đó.
 * Mô hình: một "hàng" là mảng phần tử; phần tử là ký tự {k:'c',c}, số mũ {k:'sup',r}, phân số {k:'frac',n,d} hoặc căn {k:'sqrt',r}.
 * Văn bản đi vào / đi ra dùng đúng cú pháp của ô Nhập (x^2, (a)/(b), sqrt(x), pi, <=…), nên mọi bộ phân tích của ứng dụng giữ nguyên.
 * Cách đọc khớp bộ tính của ứng dụng: 1/2x = (1/2)·x ; x^2x = x²·x ; x^2^3 = x^(2^3) ; -x^2 = -(x²).
 */
(function (root) {
  'use strict';
  const isL = c => c.toLowerCase() !== c.toUpperCase();
  const isD = c => c >= '0' && c <= '9';
  const isAl = c => isL(c) || isD(c) || c === '_';
  const ch = c => ({ k: 'c', c });
  const SENT = '​';
  const T2 = { '≤': '<=', '≥': '>=', '≠': '!=', 'π': 'pi', '·': '*', '×': '*', '÷': '/', '−': '-', '–': '-' };
  const DISP = { '*': '·', '-': '−', "'": '′' };
  const PAIR = { '(': ')', '[': ']', '{': '}' }, CLOSE = { ')': '(', ']': '[', '}': '{' };
  const FUNCS = new Set(['sin', 'cos', 'tan', 'cot', 'sec', 'csc', 'asin', 'acos', 'atan', 'arcsin', 'arccos', 'arctan', 'sinh', 'cosh', 'tanh', 'ln', 'lg', 'log', 'exp', 'sqrt', 'cbrt', 'abs', 'floor', 'ceil', 'round', 'sign', 'sgn', 'min', 'max', 'mod', 'gcd', 'lcm', 'deg', 'rad', 'det']);
  const OPND = new Set(['.', "'", '°', 'π', '!', '%', '*', '·', '×', '_']);

  /* ---------- mô hình ---------- */
  function link(row, owner, slot) {
    row.owner = owner || null; row.slot = slot || '';
    for (const it of row) {
      it.host = row;
      if (it.k === 'sup' || it.k === 'sqrt') link(it.r, it, 'r');
      else if (it.k === 'frac') { link(it.n, it, 'n'); link(it.d, it, 'd'); }
    }
  }
  const cl = row => row.map(it => it.k === 'c' ? { k: 'c', c: it.c } : it.k === 'frac' ? { k: 'frac', n: cl(it.n), d: cl(it.d) } : { k: it.k, r: cl(it.r) });
  const isEmptyItem = it => it.k === 'sup' || it.k === 'sqrt' ? !it.r.length : it.k === 'frac' ? !it.n.length && !it.d.length : false;
  function pathOf(row, i) {
    const p = [i]; let r = row;
    while (r.owner) { const o = r.owner, h = o.host; p.unshift(h.indexOf(o), o.k === 'frac' ? (r === o.n ? 'n' : 'd') : 'r'); r = h; }
    return p;
  }
  function fromPath(rootRow, p) {
    let r = rootRow;
    for (let k = 0; k + 2 < p.length; k += 2) {
      const it = r[p[k]]; if (!it) break;
      r = it.k === 'frac' ? (p[k + 1] === 'n' ? it.n : it.d) : it.r;
    }
    return { row: r, i: Math.max(0, Math.min(p[p.length - 1], r.length)) };
  }

  /* ---------- văn bản -> mô hình ---------- */
  function matchParen(A, i) {
    let d = 0;
    for (let j = i; j < A.length; j++) { const c = A[j]; if (c === '(') d++; else if (c === ')') { d--; if (d === 0) return j; } }
    return -1;
  }
  function openIdx(row, k) {
    let d = 0;
    for (let j = k; j >= 0; j--) { const it = row[j]; if (it.k !== 'c') continue; if (it.c === ')') d++; else if (it.c === '(') { d--; if (d === 0) return j; } }
    return -1;
  }
  // lấy ra (khỏi row) chuỗi nhân liền trước vị trí end: tử số của dấu "/"
  function absorb(row, end) {
    let e = end;
    while (e > 0 && row[e - 1].k === 'c' && row[e - 1].c === ' ') e--;
    let k = e;
    while (k > 0) {
      const it = row[k - 1];
      if (it.k !== 'c') { k--; continue; }
      const c = it.c;
      if (c === ')') { const o = openIdx(row, k - 1); if (o < 0) break; k = o; while (k > 0 && row[k - 1].k === 'c' && isL(row[k - 1].c)) k--; continue; }
      if (isAl(c) || OPND.has(c)) { k--; continue; }
      if (c === ' ') {
        let m = k - 1; while (m > 0 && row[m - 1].k === 'c' && row[m - 1].c === ' ') m--;
        const p = m > 0 ? row[m - 1] : null;
        if (p && (p.k !== 'c' || isAl(p.c) || OPND.has(p.c) || p.c === ')')) { k = m; continue; }
        break;
      }
      break;
    }
    let items = row.splice(k, e - k);
    row.splice(k, end - e);
    const L = items.length;
    if (L >= 2 && items[0].k === 'c' && items[0].c === '(' && items[L - 1].k === 'c' && items[L - 1].c === ')' && openIdx(items, L - 1) === 0) items = items.slice(1, -1);
    return { items, start: k };
  }
  function parseAtom(A, i, hi, K) {
    const c = A[i];
    if (i >= hi || c === undefined) return null;
    if (c === '(') {
      const k = matchParen(A, i); if (k < 0 || k >= hi) return null;
      const inner = parseA(A, i + 1, k, K);
      return { group: true, inner, items: [ch('('), ...inner, ch(')')], j: k + 1 };
    }
    if (isD(c) || (c === '.' && isD(A[i + 1] || ''))) {
      let j = i; while (j < hi && isD(A[j])) j++;
      if (A[j] === '.' && isD(A[j + 1] || '')) { j++; while (j < hi && isD(A[j])) j++; }
      return { items: A.slice(i, j).map(ch), j };
    }
    if (isL(c)) {
      let j = i; while (j < hi && isL(A[j])) j++;
      const w = A.slice(i, j).join('');
      if (A[j] === '(') {
        const k = matchParen(A, j);
        if (k > 0 && k < hi) {
          if (w === 'sqrt') return { items: [{ k: 'sqrt', r: parseA(A, j + 1, k, K) }], j: k + 1 };
          return { items: parseA(A, i, k + 1, K), j: k + 1 };
        }
      }
      if (w === 'pi') return { items: [ch('π')], j };
      if (w.length === 1) return { items: [ch(w)], j };
      if (K && K.known && K.known(w)) return { items: [...w].map(ch), j };
      return { items: [ch(A[i])], j: i + 1 };
    }
    if (c === 'π') return { items: [ch('π')], j: i + 1 };
    if (c === '√') {
      const r = parseAtom(A, i + 1, hi, K);
      if (r) return { items: [{ k: 'sqrt', r: r.group ? r.inner : r.items }], j: r.j };
    }
    return null;
  }
  function parseExp(A, i, hi, K) {
    let j = i, neg = false;
    if (A[j] === '-' || A[j] === '−') { neg = true; j++; }
    const at = parseAtom(A, j, hi, K); if (!at) return null;
    const row = at.group && !neg ? at.inner : (neg ? [ch('-'), ...at.items] : at.items.slice());
    j = at.j;
    if (A[j] === '^' && j < hi) { const r = parseExp(A, j + 1, hi, K); if (r) { row.push({ k: 'sup', r: r.row }); j = r.j; } }
    return { row, j };
  }
  function parseOperand(A, i, hi, K) {
    let j = i, neg = false;
    if (A[j] === '-' || A[j] === '−') { neg = true; j++; }
    const at = parseAtom(A, j, hi, K); if (!at) return null;
    j = at.j;
    const pow = A[j] === '^';
    const row = at.group && !neg && !pow ? at.inner : (neg ? [ch('-'), ...at.items] : at.items.slice());
    while (A[j] === '^' && j < hi) { const r = parseExp(A, j + 1, hi, K); if (!r) break; row.push({ k: 'sup', r: r.row }); j = r.j; }
    return { row, j };
  }
  function parseA(A, lo, hi, K) {
    const row = []; let i = lo;
    while (i < hi) {
      const c = A[i];
      if (c === '"') {
        let j = i + 1; while (j < hi && A[j] !== '"') j++;
        for (let k = i; k <= Math.min(j, hi - 1); k++) row.push(ch(A[k]));
        i = j + 1; continue;
      }
      if (c === '^') { const r = parseExp(A, i + 1, hi, K); if (r) { row.push({ k: 'sup', r: r.row }); i = r.j; continue; } }
      else if (c === '/') {
        const r = parseOperand(A, i + 1, hi, K);
        if (r) { const a = absorb(row, row.length); row.push({ k: 'frac', n: a.items, d: r.row }); i = r.j; continue; }
      }
      else if (c === '²' || c === '³' || c === '⁴') { row.push({ k: 'sup', r: [ch({ '²': '2', '³': '3', '⁴': '4' }[c])] }); i++; continue; }
      else if (c === '√') {
        const r = parseAtom(A, i + 1, hi, K);
        if (r) { row.push({ k: 'sqrt', r: r.group ? r.inner : r.items }); i = r.j; continue; }
      }
      else if (c === 's' && A[i + 1] === 'q' && A[i + 2] === 'r' && A[i + 3] === 't' && A[i + 4] === '(' && !(i > lo && isAl(A[i - 1]))) {
        const k = matchParen(A, i + 4);
        if (k > 0 && k < hi) { row.push({ k: 'sqrt', r: parseA(A, i + 5, k, K) }); i = k + 1; continue; }
      }
      else if (c === '<' && A[i + 1] === '=') { row.push(ch('≤')); i += 2; continue; }
      else if (c === '>' && A[i + 1] === '=') { row.push(ch('≥')); i += 2; continue; }
      else if (c === '!' && A[i + 1] === '=') { row.push(ch('≠')); i += 2; continue; }
      else if (c === 'p' && A[i + 1] === 'i' && !(i > lo && isL(A[i - 1])) && !(i + 2 < hi && isAl(A[i + 2]))) { row.push(ch('π')); i += 2; continue; }
      row.push(ch(c)); i++;
    }
    return row;
  }
  const parse = (s, K) => { const A = [...String(s == null ? '' : s)]; return parseA(A, 0, A.length, K); };

  /* ---------- mô hình -> văn bản ---------- */
  const isGroup = t => t[0] === '(' && t[t.length - 1] === ')' && matchParen([...t], 0) === [...t].length - 1;
  function topBin(t) {
    let d = 0;
    for (let i = 0; i < t.length; i++) {
      const c = t[i];
      if (c === '(' || c === '[' || c === '{') d++;
      else if (c === ')' || c === ']' || c === '}') d--;
      else if (!d) {
        if (',;=<>&|:'.includes(c)) return true;
        if ((c === '+' || c === '-') && i > 0 && !'^*/(,=<>&|:'.includes(t[i - 1])) return true;
      }
    }
    return false;
  }
  const SIMPLE_E = /^-?(\d+(\.\d+)?|[A-Za-z]|pi)$/;
  const SIMPLE_D = /^-?(\d+(\.\d+)?|[A-Za-z]|pi)(\^(-?(\d+(\.\d+)?|[A-Za-z]|pi)|\([^()]*\)))?$/;
  const callWhole = t => { const i = t.indexOf('('); return i > 0 && /^[A-Za-z]+$/.test(t.slice(0, i)) && matchParen([...t], i) === [...t].length - 1; };
  function wrapExp(e, nf) {
    if (e === '') return '()';
    if (isGroup(e)) return e;
    const force = nf && (isD(nf) || nf === '.' || nf === '(' || (isL(nf) && /[A-Za-z]$/.test(e)));
    return !force && SIMPLE_E.test(e) ? e : '(' + e + ')';
  }
  const wrapNum = t => t === '' ? '()' : isGroup(t) ? t : topBin(t) ? '(' + t + ')' : t;
  function wrapDen(t, nf) {
    if (t === '') return '()';
    if (isGroup(t)) return t;
    const force = nf && (isD(nf) || nf === '.' || (nf === '(' && /[A-Za-z]$/.test(t)));
    return !force && (SIMPLE_D.test(t) || callWhole(t)) ? t : '(' + t + ')';
  }
  function firstCh(it) { if (it.k === 'c') return (T2[it.c] || it.c)[0]; const t = ser([it]); return t[0] || ''; }
  function ser(row, a, b) {
    a = a || 0; if (b == null) b = row.length;
    let s = '';
    for (let i = a; i < b; i++) {
      const it = row[i];
      if (it.k === 'c') {
        let t = T2[it.c] || it.c;
        if (it.c === 'π') {
          const p = row[i - 1], nx = row[i + 1];
          if (p && p.k === 'c' && isL(p.c)) t = '*' + t;
          if (nx && nx.k === 'c' && (isAl(nx.c) || nx.c === '(')) t += '*';
        }
        s += t; continue;
      }
      const nxt = i + 1 < b ? row[i + 1] : null, nf = nxt ? firstCh(nxt) : '';
      if (it.k === 'sup') s += '^' + wrapExp(ser(it.r), nf);
      else if (it.k === 'sqrt') s += 'sqrt(' + ser(it.r) + ')';
      else { let f = wrapNum(ser(it.n)) + '/' + wrapDen(ser(it.d), nf); if (nxt && nxt.k === 'sup') f = '(' + f + ')'; s += f; }
    }
    return s;
  }

  /* ---------- dựng giao diện ---------- */
  const NS = 'http://www.w3.org/2000/svg';
  function el(tag, cls, txt) { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function svgRad() {
    const s = document.createElementNS(NS, 'svg'); s.setAttribute('class', 'mrd'); s.setAttribute('viewBox', '0 0 10 20'); s.setAttribute('preserveAspectRatio', 'none'); s.setAttribute('aria-hidden', 'true');
    const p = document.createElementNS(NS, 'path'); p.setAttribute('d', 'M0.4 11.5 L2.4 9.8 L5 18.6 L9.7 0.7'); p.setAttribute('vector-effect', 'non-scaling-stroke'); s.appendChild(p); return s;
  }
  const BINOP = '+-=<>≤≥≠·*×÷', UNARY_AFTER = '(,=<>≤≥≠*·×÷+-^[{';
  function kinds(row, o) {
    const n = row.length, out = new Array(n).fill(''); let q = false;
    for (let i = 0; i < n; i++) {
      const it = row[i]; if (it.k !== 'c') continue;
      const c = it.c;
      if (c === '"') { q = !q; out[i] = 'mx mqt'; continue; }
      if (q) { out[i] = c === ' ' ? 'msp' : 'mx mqt'; continue; }
      if (isL(c)) {
        let j = i; while (j < n && row[j].k === 'c' && isL(row[j].c)) j++;
        const w = row.slice(i, j).map(x => x.c).join(''), call = row[j] && row[j].k === 'c' && row[j].c === '(';
        let cls = 'mv';
        if (w.length > 1 && (call || FUNCS.has(w))) cls = FUNCS.has(w) ? 'mfn' : ((o && o.isCmd && o.isCmd(w)) || w[0] !== w[0].toLowerCase()) ? 'mcmd' : 'mfn';
        for (let k = i; k < j; k++) out[k] = cls;
        i = j - 1; continue;
      }
      if (isD(c) || c === '.') out[i] = 'mn';
      else if (c === ' ') out[i] = 'msp';
      else if (c === ',') out[i] = 'mcm';
      else if (BINOP.includes(c)) {
        const p = row[i - 1];
        out[i] = (c === '+' || c === '-') && (!p || (p.k === 'c' && UNARY_AFTER.includes(p.c))) ? 'mu' : 'mo';
      }
      else if ('()[]{}'.includes(c)) out[i] = 'mp';
      else out[i] = 'mx';
    }
    for (let i = 0; i < n; i++) if (out[i] === 'msp') {
      const p = row[i - 1], nx = row[i + 1];
      if ((p && p.k === 'c' && (BINOP + ',(').includes(p.c)) || (nx && nx.k === 'c' && (BINOP + ',)').includes(nx.c))) out[i] = 'msp msp0';
    }
    const st = [];
    for (let i = 0; i < n; i++) {
      const it = row[i]; if (it.k !== 'c') continue;
      if (it.c === '(') st.push(i);
      else if (it.c === ')' && st.length) {
        const a = st.pop();
        let tall = false; for (let k = a + 1; k < i; k++) if (row[k].k === 'frac' || row[k].k === 'sqrt') { tall = true; break; }
        if (tall) { out[a] += ' mtall'; out[i] += ' mtall'; }
      }
    }
    return out;
  }

  class MF {
    constructor(h, o) {
      o = o || {}; this.h = h; this.o = o;
      this.root = []; this.row = this.root; this.i = 0; this.anchor = null; this.arow = null;
      this.und = []; this.red = []; this.lk = ''; this.lt = 0; this.comp = null; this.rows = [];
      h.classList.add('mf'); h.textContent = ''; h.mf = this;
      const ta = this.ta = el('textarea', 'mf-in');
      ta.rows = 1; ta.wrap = 'off'; ta.spellcheck = false; ta.autocomplete = 'off'; ta.autocapitalize = 'off';
      ta.setAttribute('autocorrect', 'off'); ta.setAttribute('data-gramm', 'false'); ta.setAttribute('enterkeyhint', o.enter || 'done');
      ta.setAttribute('aria-label', o.label || h.getAttribute('aria-label') || 'Nhập công thức'); ta.value = SENT;
      this.vp = el('div', 'mf-vp'); this.cn = el('div', 'mf-c'); this.vp.appendChild(this.cn);
      this.ph = el('span', 'mf-ph', o.placeholder || h.getAttribute('data-ph') || '');
      this.car = el('i', 'mcar'); this.car.setAttribute('aria-hidden', 'true');
      h.append(ta, this.vp);
      ta.addEventListener('keydown', e => this.key(e));
      ta.addEventListener('input', e => this.inp(e));
      ta.addEventListener('compositionstart', () => { this.comp = { row: this.row, start: this.i, len: 0 }; });
      ta.addEventListener('compositionend', () => this.compEnd());
      ta.addEventListener('paste', e => this.paste(e));
      ta.addEventListener('copy', e => this.copy(e, false));
      ta.addEventListener('cut', e => this.copy(e, true));
      ta.addEventListener('focus', () => { h.classList.add('f'); this.place(); if (o.onFocus) o.onFocus(this); });
      ta.addEventListener('blur', () => { h.classList.remove('f'); if (o.onBlur) o.onBlur(this); });
      h.addEventListener('pointerdown', e => this.pdown(e));
      h.addEventListener('dblclick', e => this.dbl(e));
      h.tabIndex = -1;
      h.focus = opt => { this.focus(opt); };
      h.blur = () => { this.ta.blur(); };
      Object.defineProperty(h, 'value', { configurable: true, get: () => this.value, set: v => { this.value = v; } });
      if (typeof ResizeObserver !== 'undefined') { this.ro = new ResizeObserver(() => this.place()); this.ro.observe(this.cn); }
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => this.place());
      this.render();
    }
    /* --- giá trị --- */
    get value() { return ser(this.root); }
    set value(t) {
      this.root = parse(t, this.o); link(this.root, null);
      this.row = this.root; this.i = this.root.length; this.anchor = null; this.und = []; this.red = []; this.lk = ''; this.comp = null;
      this.render();
    }
    get focused() { return document.activeElement === this.ta; }
    before() { return ser(this.row, 0, this.i); }
    focus(opt) { this.ta.focus(Object.assign({ preventScroll: true }, opt || {})); }
    blur() { this.ta.blur(); }
    getCaret() { return pathOf(this.row, this.i); }
    setCaret(p) { const c = fromPath(this.root, p); this.row = c.row; this.i = c.i; this.anchor = null; this.render(); }
    clear() { this.save('s'); this.root = []; link(this.root, null); this.row = this.root; this.i = 0; this.anchor = null; this.changed(); }
    /* --- lịch sử --- */
    snapshot() { return { t: cl(this.root), p: pathOf(this.row, this.i) }; }
    restore(s) {
      this.root = cl(s.t); link(this.root, null);
      const c = fromPath(this.root, s.p); this.row = c.row; this.i = c.i; this.anchor = null;
    }
    save(kind) {
      const t = Date.now();
      if (!(kind === 't' && this.lk === 't' && t - this.lt < 900 && this.und.length)) { this.und.push(this.snapshot()); if (this.und.length > 200) this.und.shift(); }
      this.lk = kind; this.lt = t; this.red.length = 0;
    }
    undo() { if (!this.und.length) return false; this.red.push(this.snapshot()); this.restore(this.und.pop()); this.lk = ''; this.changed(); return true; }
    redo() { if (!this.red.length) return false; this.und.push(this.snapshot()); this.restore(this.red.pop()); this.lk = ''; this.changed(); return true; }
    changed() { link(this.root, null); this.render(); this.notify(); }
    notify() {
      if (this.o.onChange) this.o.onChange(this.value, this);
      this.h.dispatchEvent(new Event('input', { bubbles: true }));
    }
    fix() { link(this.root, null); }
    /* --- chọn --- */
    hasSel() { return this.anchor != null && this.arow === this.row && this.anchor !== this.i; }
    range() { return this.anchor < this.i ? [this.anchor, this.i] : [this.i, this.anchor]; }
    delSel() {
      if (!this.hasSel()) { this.anchor = null; return false; }
      const [a, b] = this.range(); this.row.splice(a, b - a); this.i = a; this.anchor = null; return true;
    }
    selectAll() { this.row = this.root; this.arow = this.root; this.anchor = 0; this.i = this.root.length; this.lk = ''; this.render(); }
    /* --- gõ --- */
    inQuote() { let q = false; for (let k = 0; k < this.i; k++) { const it = this.row[k]; if (it.k === 'c' && it.c === '"') q = !q; } return q; }
    wordBefore() { let k = this.i, s = ''; const r = this.row; while (k > 0 && r[k - 1].k === 'c' && isL(r[k - 1].c)) { s = r[k - 1].c + s; k--; } return s; }
    typeChar(c) {
      if (this.hasSel()) this.delSel(); else this.anchor = null;
      const row = this.row, i = this.i;
      if (c === '\n' || c === '\r' || c === '\t') return;
      if (!this.inQuote()) {
        switch (c) {
          case '^': this.mkSup(); this.fix(); return;
          case '/': this.mkFrac(); this.fix(); return;
          case '²': case '³': case '⁴': {
            this.mkSup(); this.fix(); const s = this.row.owner; this.row.push(ch({ '²': '2', '³': '3', '⁴': '4' }[c]));
            this.row = s.host; this.i = s.host.indexOf(s) + 1; this.fix(); return;
          }
          case '√': this.mkSqrt(); this.fix(); return;
          case '(': case '[': case '{': this.openB(c); this.fix(); return;
          case ')': case ']': case '}': this.closeB(c); this.fix(); return;
          case '=': {
            const p = row[i - 1];
            if (p && p.k === 'c' && (p.c === '<' || p.c === '>' || p.c === '!')) { p.c = { '<': '≤', '>': '≥', '!': '≠' }[p.c]; return; }
            break;
          }
          case 'i': {
            const p = row[i - 1], q = row[i - 2], nx = row[i];
            if (p && p.k === 'c' && p.c === 'p' && !(q && q.k === 'c' && isL(q.c)) && !(nx && nx.k === 'c' && isAl(nx.c))) { p.c = 'π'; return; }
            break;
          }
        }
      }
      row.splice(i, 0, ch(c)); this.i = i + 1;
    }
    mkSup() {
      const row = this.row, i = this.i, p = row[i - 1], s = { k: 'sup', r: [] };
      if (p && p.k === 'sup') {
        let t = p; while (t.r.length && t.r[t.r.length - 1].k === 'sup') t = t.r[t.r.length - 1];
        t.r.push(s);
      } else row.splice(i, 0, s);
      this.row = s.r; this.i = 0;
    }
    mkFrac() {
      const a = absorb(this.row, this.i), f = { k: 'frac', n: a.items, d: [] };
      this.row.splice(a.start, 0, f); this.row = f.d; this.i = 0;
    }
    mkSqrt() { const s = { k: 'sqrt', r: [] }; this.row.splice(this.i, 0, s); this.row = s.r; this.i = 0; }
    openB(c) {
      const row = this.row, i = this.i;
      if (c === '(' && this.wordBefore() === 'sqrt') { row.splice(i - 4, 4); this.i = i - 4; this.mkSqrt(); return; }
      const nx = row[i], auto = !nx || (nx.k === 'c' && ' )]},;=+-*/<>≤≥≠·×'.includes(nx.c));
      row.splice(i, 0, ch(c), ...(auto ? [ch(PAIR[c])] : [])); this.i = i + 1;
    }
    closeB(c) {
      const open = CLOSE[c], r0 = this.row, i0 = this.i;
      let r = r0, i = i0;
      const openBefore = (rr, ii) => { let d = 0; for (let k = 0; k < ii; k++) { const it = rr[k]; if (it.k !== 'c') continue; if (it.c === open) d++; else if (it.c === c && d > 0) d--; } return d > 0; };
      for (;;) {
        const nx = r[i];
        if (nx && nx.k === 'c' && nx.c === c) { this.row = r; this.i = i + 1; return; }
        if (openBefore(r, i)) { r.splice(i, 0, ch(c)); this.row = r; this.i = i + 1; return; }
        const o = r.owner; if (!o) break;
        if (o.k === 'sqrt' && c === ')') { this.row = o.host; this.i = o.host.indexOf(o) + 1; return; }
        r = o.host; i = o.host.indexOf(o) + 1;
      }
      r0.splice(i0, 0, ch(c)); this.row = r0; this.i = i0 + 1;
    }
    typeKey(k) { this.save('t'); this.typeChar(k); this.changed(); }
    insert(text) {
      this.save('s'); this.delSel();
      for (const c of [...String(text)]) this.typeChar(c);
      this.changed();
    }
    replaceBefore(n, text) {
      this.save('s');
      const k = Math.min(n, this.i); this.row.splice(this.i - k, k); this.i -= k; this.anchor = null;
      for (const c of [...String(text)]) this.typeChar(c);
      this.changed();
    }
    /* --- xoá --- */
    del(dir) {
      if (this.hasSel()) { this.save('s'); this.delSel(); this.changed(); return; }
      this.save('s');
      const ok = dir < 0 ? this.back() : this.fwd();
      if (ok) this.changed(); else { this.und.pop(); }
    }
    removeItem(o) { const h = o.host, idx = h.indexOf(o); h.splice(idx, 1); this.row = h; this.i = idx; }
    back() {
      const row = this.row, i = this.i;
      if (i > 0) {
        const it = row[i - 1];
        if (it.k === 'c') {
          const nx = row[i];
          if (PAIR[it.c] && nx && nx.k === 'c' && nx.c === PAIR[it.c]) { row.splice(i - 1, 2); this.i = i - 1; return true; }
          row.splice(i - 1, 1); this.i = i - 1; return true;
        }
        if (isEmptyItem(it)) { row.splice(i - 1, 1); this.i = i - 1; return true; }
        this.enter(it, 'end'); return true;
      }
      const o = row.owner; if (!o) return false;
      if (o.k === 'frac' && row === o.d) {
        if (!o.n.length && !o.d.length) { this.removeItem(o); return true; }
        this.row = o.n; this.i = o.n.length; return true;
      }
      if (isEmptyItem(o)) { this.removeItem(o); return true; }
      this.row = o.host; this.i = o.host.indexOf(o); return true;
    }
    fwd() {
      const row = this.row, i = this.i;
      if (i < row.length) {
        const it = row[i];
        if (it.k === 'c') {
          const pv = row[i - 1];
          if (PAIR[it.c] && row[i + 1] && row[i + 1].k === 'c' && row[i + 1].c === PAIR[it.c]) { row.splice(i, 2); return true; }
          row.splice(i, 1); return true;
        }
        if (isEmptyItem(it)) { row.splice(i, 1); return true; }
        this.enter(it, 'start'); return true;
      }
      const o = row.owner; if (!o) return false;
      if (o.k === 'frac' && row === o.n) {
        if (!o.n.length && !o.d.length) { this.removeItem(o); return true; }
        this.row = o.d; this.i = 0; return true;
      }
      if (isEmptyItem(o)) { this.removeItem(o); return true; }
      this.row = o.host; this.i = o.host.indexOf(o) + 1; return true;
    }
    enter(it, where) {
      if (it.k === 'frac') { if (where === 'end') { this.row = it.d; this.i = it.d.length; } else { this.row = it.n; this.i = 0; } }
      else { this.row = it.r; this.i = where === 'end' ? it.r.length : 0; }
    }
    /* --- di chuyển --- */
    move(dir, ext) {
      this.lk = '';
      if (ext) {
        if (this.anchor == null || this.arow !== this.row) { this.anchor = this.i; this.arow = this.row; }
        this.i = Math.max(0, Math.min(this.row.length, this.i + dir)); this.render(); return;
      }
      if (this.hasSel()) { const [a, b] = this.range(); this.i = dir < 0 ? a : b; this.anchor = null; this.render(); return; }
      this.anchor = null;
      const row = this.row, i = this.i, n = row.length;
      if (dir < 0) {
        if (i > 0) { const it = row[i - 1]; if (it.k === 'c') this.i = i - 1; else this.enter(it, 'end'); }
        else if (row.owner) { const o = row.owner; if (o.k === 'frac' && row === o.d) { this.row = o.n; this.i = o.n.length; } else { this.row = o.host; this.i = o.host.indexOf(o); } }
      } else {
        if (i < n) { const it = row[i]; if (it.k === 'c') this.i = i + 1; else this.enter(it, 'start'); }
        else if (row.owner) { const o = row.owner; if (o.k === 'frac' && row === o.n) { this.row = o.d; this.i = 0; } else { this.row = o.host; this.i = o.host.indexOf(o) + 1; } }
      }
      this.render();
    }
    vertical(dir) {
      const row = this.row, o = row.owner;
      if (o && o.k === 'frac') {
        if (dir < 0 && row === o.d) { this.toRowNear(o.n); return true; }
        if (dir > 0 && row === o.n) { this.toRowNear(o.d); return true; }
      }
      if (o && o.k === 'sup' && dir > 0) { this.row = o.host; this.i = o.host.indexOf(o) + 1; this.anchor = null; this.render(); return true; }
      if (dir < 0) { const nx = row[this.i]; if (nx && nx.k === 'sup') { this.row = nx.r; this.i = 0; this.anchor = null; this.render(); return true; } }
      return false;
    }
    slotXs(row) {
      const re = this.rows.find(e => e._r === row); if (!re) return [];
      const kids = re.children, n = row.length;
      if (!n) { const k0 = kids[0], r = k0 && k0.classList.contains('mph') ? k0.getBoundingClientRect() : re.getBoundingClientRect(); return [(r.left + r.right) / 2]; }
      const xs = []; for (let k = 0; k < n; k++) xs.push(kids[k].getBoundingClientRect().left);
      xs.push(kids[n - 1].getBoundingClientRect().right); return xs;
    }
    toRowNear(target) {
      const x = this.car.getBoundingClientRect().left, xs = this.slotXs(target);
      let bi = 0, bd = 1e9; xs.forEach((v, k) => { const d = Math.abs(v - x); if (d < bd) { bd = d; bi = k; } });
      this.row = target; this.i = bi; this.anchor = null; this.lk = ''; this.render();
    }
    toEdge(home, ext) {
      this.lk = '';
      if (ext && this.row === this.root) { if (this.anchor == null || this.arow !== this.row) { this.anchor = this.i; this.arow = this.row; } } else this.anchor = null;
      this.row = this.root; this.i = home ? 0 : this.root.length; this.render();
    }
    /* --- bàn phím --- */
    key(e) {
      if (e.isComposing || e.keyCode === 229) return;
      const o = this.o;
      if (o.onKey && o.onKey(e, this) === true) return;
      const k = e.key, ctrl = e.ctrlKey || e.metaKey, sh = e.shiftKey, alt = e.altKey;
      if (ctrl && !alt) {
        const l = k.length === 1 ? k.toLowerCase() : k;
        if (l === 'a') { e.preventDefault(); this.selectAll(); return; }
        if (l === 'z') { e.preventDefault(); if (sh) this.redo(); else this.undo(); return; }
        if (l === 'y') { e.preventDefault(); this.redo(); return; }
        return;
      }
      switch (k) {
        case 'ArrowLeft': case 'ArrowRight': e.preventDefault(); this.move(k === 'ArrowLeft' ? -1 : 1, sh); return;
        case 'ArrowUp': case 'ArrowDown': {
          if (sh || alt) return;
          const d = k === 'ArrowUp' ? -1 : 1;
          if (this.vertical(d)) { e.preventDefault(); return; }
          if (o.onVert && o.onVert(d, e, this) === true) e.preventDefault();
          return;
        }
        case 'Home': case 'End': e.preventDefault(); this.toEdge(k === 'Home', sh); return;
        case 'Backspace': e.preventDefault(); this.del(-1); return;
        case 'Delete': e.preventDefault(); this.del(1); return;
        case 'Enter': if (o.onEnter) { e.preventDefault(); o.onEnter(e, this); } return;
        case 'Escape': if (o.onEscape) { e.preventDefault(); o.onEscape(e, this); } return;
        case 'Tab': if (o.onTab && o.onTab(e, this) === true) e.preventDefault(); return;
      }
      if ([...k].length === 1 && !e.metaKey && (!e.ctrlKey || (e.getModifierState && e.getModifierState('AltGraph')))) { e.preventDefault(); this.typeKey(k); }
    }
    reset() { this.ta.value = SENT; try { this.ta.setSelectionRange(1, 1); } catch (x) { } }
    inp() {
      if (this.comp) { this.compUpdate(this.ta.value.replace(/​/g, '')); return; }
      const v = this.ta.value;
      if (v === SENT) return;
      if (v === '') { this.reset(); this.del(-1); return; }
      const t = v.replace(/​/g, ''); this.reset();
      if (t) { this.save('t'); for (const c of [...t]) this.typeChar(c); this.changed(); }
    }
    compUpdate(v) {
      const c = this.comp; if (!c) return;
      const row = c.row; row.splice(c.start, c.len);
      const items = [...v].map(ch); row.splice(c.start, 0, ...items); c.len = items.length;
      this.row = row; this.i = c.start + c.len; this.anchor = null; this.render();
    }
    compEnd() {
      const c = this.comp; if (!c) return;
      const v = this.ta.value.replace(/​/g, '');
      this.comp = null; this.reset();
      const row = c.row; row.splice(c.start, c.len);
      this.row = row; this.i = c.start; this.save('t');
      for (const x of [...v]) this.typeChar(x);
      this.changed();
    }
    copy(e, cut) {
      if (!this.hasSel()) return;
      const [a, b] = this.range(); e.clipboardData.setData('text/plain', ser(this.row, a, b)); e.preventDefault();
      if (cut) { this.save('s'); this.delSel(); this.changed(); }
    }
    paste(e) {
      e.preventDefault();
      let t = (e.clipboardData || root.clipboardData).getData('text'); if (!t) return;
      t = t.replace(/[\r\n]+/g, ' ');
      this.save('s'); this.delSel();
      const it = parse(t, this.o); this.row.splice(this.i, 0, ...it); this.i += it.length; this.changed();
    }
    /* --- chuột --- */
    slotAt(x, y) {
      let best = null, bd = 1e9;
      for (const re of this.rows) {
        const row = re._r, rr = re.getBoundingClientRect(), dy = y < rr.top ? rr.top - y : y > rr.bottom ? y - rr.bottom : 0;
        const xs = this.slotXs(row); if (!xs.length) continue;
        let bi = 0, bx = 1e9; xs.forEach((v, k) => { const d = Math.abs(v - x); if (d < bx) { bx = d; bi = k; } });
        const inside = dy === 0 && x >= rr.left && x <= rr.right;
        const sc = bx + dy * 4 - (inside && row.owner ? 3 : 0);
        if (sc < bd) { bd = sc; best = { row, i: bi }; }
      }
      return best;
    }
    setCaretAt(x, y, ext) {
      const s = this.slotAt(x, y); if (!s) return;
      if (ext) { if (this.anchor == null || this.arow !== this.row) { this.anchor = this.i; this.arow = this.row; } if (s.row !== this.row) { this.render(); return; } }
      else this.anchor = null;
      this.row = s.row; this.i = s.i; this.lk = ''; this.render();
    }
    pdown(e) {
      if (e.target === this.ta) return;
      if (e.pointerType === 'mouse') {
        if (e.button !== 0) return;
        e.preventDefault(); this.focus();
        this.setCaretAt(e.clientX, e.clientY, e.shiftKey);
        if (!e.shiftKey) { this.anchor = this.i; this.arow = this.row; }
        const mv = ev => {
          const s = this.slotAt(ev.clientX, ev.clientY);
          if (s && s.row === this.arow) { this.row = s.row; this.i = s.i; this.render(); }
        };
        const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); if (!this.hasSel()) this.anchor = null; };
        addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
      } else {
        const x0 = e.clientX, y0 = e.clientY;
        const up = ev => {
          removeEventListener('pointerup', up); removeEventListener('pointercancel', cancel);
          if (Math.abs(ev.clientX - x0) < 8 && Math.abs(ev.clientY - y0) < 8) { this.focus(); this.setCaretAt(ev.clientX, ev.clientY, false); }
        };
        const cancel = () => { removeEventListener('pointerup', up); removeEventListener('pointercancel', cancel); };
        addEventListener('pointerup', up); addEventListener('pointercancel', cancel);
      }
    }
    dbl(e) {
      const s = this.slotAt(e.clientX, e.clientY); if (!s) return;
      const r = s.row; let a = s.i, b = s.i;
      while (a > 0 && r[a - 1].k === 'c' && isAl(r[a - 1].c)) a--;
      while (b < r.length && r[b].k === 'c' && isAl(r[b].c)) b++;
      if (a === b) return;
      this.row = r; this.arow = r; this.anchor = a; this.i = b; this.render();
    }
    /* --- vẽ --- */
    rowEl(row, top) {
      const e = el('span', 'mr' + (top ? ' mr0' : '')); e._r = row; this.rows.push(e);
      if (!row.length && !top) e.appendChild(el('span', 'mph'));
      const K = kinds(row, this.o);
      for (let i = 0; i < row.length; i++) e.appendChild(this.itemEl(row[i], K[i]));
      return e;
    }
    itemEl(it, cls) {
      if (it.k === 'c') { const e = el('span', 'mi mc ' + cls, cls.indexOf('msp') >= 0 ? '' : (DISP[it.c] || it.c)); e._it = it; return e; }
      if (it.k === 'sup') { const e = el('span', 'mi ms'); e._it = it; e.appendChild(this.rowEl(it.r)); return e; }
      if (it.k === 'sqrt') { const e = el('span', 'mi msq'), b = el('span', 'mbd'); e._it = it; b.appendChild(this.rowEl(it.r)); e.append(svgRad(), b); return e; }
      const e = el('span', 'mi mfr'), nu = el('span', 'mnu'), de = el('span', 'mde'); e._it = it;
      nu.appendChild(this.rowEl(it.n)); de.appendChild(this.rowEl(it.d)); e.append(nu, de); return e;
    }
    render() {
      link(this.root, null); this.rows = [];
      const re = this.rowEl(this.root, true);
      this.ph.textContent = this.o.placeholder || this.h.getAttribute('data-ph') || '';
      this.cn.replaceChildren(this.ph, re, this.car);
      this.h.classList.toggle('mf-empty', !this.root.length);
      if (this.hasSel()) {
        const [a, b] = this.range(), rr = this.rows.find(e => e._r === this.row);
        if (rr) for (let k = a; k < b; k++) { const c = rr.children[k]; if (c) c.classList.add('msel'); }
      }
      this.place();
      this.h.setAttribute('aria-description', this.value);
    }
    place() {
      if (!this.cn.isConnected) return;
      const re = this.rows.find(e => e._r === this.row); if (!re) return;
      const cr = this.cn.getBoundingClientRect(), rr = re.getBoundingClientRect(), kids = re.children, n = this.row.length;
      let x;
      if (!n) { const k0 = kids[0]; x = k0 && k0.classList.contains('mph') ? k0.getBoundingClientRect().left + 3 : rr.left; }
      else if (this.i < n) x = kids[this.i].getBoundingClientRect().left;
      else x = kids[n - 1].getBoundingClientRect().right;
      const car = this.car;
      car.style.left = (x - cr.left) + 'px'; car.style.top = (rr.top - cr.top) + 'px'; car.style.height = Math.max(rr.height, 8) + 'px';
      car.style.animation = 'none'; void car.offsetWidth; car.style.animation = '';
      this.ta.style.left = Math.max(0, x - cr.left) + 'px'; this.ta.style.top = (rr.top - cr.top) + 'px';
      const vr = this.vp.getBoundingClientRect();
      if (x < vr.left + 6) this.vp.scrollLeft += x - vr.left - 6;
      else if (x > vr.right - 10) this.vp.scrollLeft += x - vr.right + 10;
    }
  }
  MF.parse = parse; MF.ser = ser; MF.kinds = kinds;
  root.MF = MF;
})(typeof window !== 'undefined' ? window : this);
