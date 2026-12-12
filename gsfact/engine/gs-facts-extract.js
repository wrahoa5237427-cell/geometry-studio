/*! GSFacts-Extract v3 — trích khẳng định VỀ HÌNH từ lời giải LaTeX/tiếng Việt, đổi thành cú pháp khẳng định gọn của GSFacts.
 *  Chỉ trích những gì nói về HÌNH: thẳng hàng, nằm giữa, thuộc đoạn/tia/đường thẳng, giao điểm, đồng viên (+ đường kính), tứ giác/tam giác
 *  (đúng thứ tự đỉnh), loại tứ giác (hình bình hành, chữ nhật, thoi, vuông, thang…), tứ giác nội tiếp, tam giác vuông/cân/đều,
 *  song song/vuông góc, đồng dạng/bằng nhau, trung điểm/trung trực/trung tuyến, chân đường vuông góc, đối xứng, tiếp tuyến, phân giác,
 *  góc ngoài, đẳng thức góc / độ dài / diện tích, so sánh độ dài, quan hệ giữa hai góc.
 *  KHÔNG đánh giá lập luận. Câu nói về hình nhưng không đọc được thì được LIỆT KÊ riêng (unparsed); câu đọc được MỘT PHẦN
 *  (còn từ chỉ quan hệ hoặc điểm chưa có trong khẳng định nào) được liệt kê ở partial — không bị lờ đi.
 */
(function (root) {
  'use strict';
  const NAME = "[A-Z][0-9']*", N2 = NAME + NAME, N3 = NAME + NAME + NAME, N4 = N3 + NAME;
  const X = { version: '3.2' };
  // ----- chuẩn hóa LaTeX -----
  function braced(s, i) { let d = 0, j = i; for (; j < s.length; j++) { if (s[j] === '{') d++; else if (s[j] === '}') { d--; if (d === 0) break; } } return [s.slice(i + 1, j), j + 1]; }
  function cmd(s, name, nargs, fn) {
    const key = '\\' + name; let out = '', i = 0;
    for (;;) { const k = s.indexOf(key, i); if (k < 0) { out += s.slice(i); break; }
      const after = s[k + key.length]; if (after && /[A-Za-z]/.test(after)) { out += s.slice(i, k + key.length); i = k + key.length; continue; }
      out += s.slice(i, k); let p = k + key.length; const args = [];
      for (let a = 0; a < nargs; a++) { while (s[p] === ' ') p++; if (s[p] !== '{') break; const [c, e] = braced(s, p); args.push(c); p = e; }
      if (args.length < nargs) { out += key; i = k + key.length; continue; }
      out += fn(...args); i = p; }
    return out; }
  X.normalize = function (tex) {
    let s = String(tex).replace(/%.*$/gm, '');
    s = s.replace(/\\\\/g, '\n');   // \\ (xuống dòng trong align) phải xử lý TRƯỚC \\+dấu cách
    s = s.replace(/\\\[/g, '\n').replace(/\\\]/g, '\n').replace(/\\begin\{[^}]*\}|\\end\{[^}]*\}/g, '\n').replace(/&/g, ' ');
    for (const c of ['textbf', 'textit', 'text', 'mathrm', 'mathbf', 'mathit', 'emph', 'underline', 'boxed']) s = cmd(s, c, 1, x => x);
    s = cmd(s, 'overline', 1, x => x.replace(/\s+/g, '')); s = cmd(s, 'overrightarrow', 1, () => ' § '); s = cmd(s, 'vec', 1, () => ' § ');
    s = cmd(s, 'widehat', 1, c => '∠' + c.replace(/\s+/g, '')); s = cmd(s, 'hat', 1, c => '∠' + c.replace(/\s+/g, ''));
    for (const c of ['dfrac', 'frac', 'tfrac']) s = cmd(s, c, 2, (a, b) => '(' + a + ')/(' + b + ')');
    s = s.replace(/\\angle\s*/g, '∠').replace(/\\(?:triangle|bigtriangleup|vartriangle|Delta)\s*/g, '△').replace(/[Δ∆]/g, '△')
      .replace(/\\(?:sim|backsim|thicksim)\b|[∼∽]/g, '~').replace(/\\cong\b|≅/g, '=').replace(/\\(?:parallel|Vert)\b|\\\|/g, '∥').replace(/\s\/\/\s|(?<=[A-Z0-9'])\/\/(?=[A-Z])|‖|(?<=[A-Z0-9'])\s*\|\|\s*(?=[A-Z])/g, ' ∥ ')
      .replace(/\\(?:perp|bot)\b|[⊥]/g, '⟂').replace(/\\(cdot|times)\b/g, '*').replace(/\^\s*\{?\s*\\circ\s*\}?/g, '°').replace(/\\(?:neq|ne)\b/g, '≠')
      .replace(/\\in\b/g, '∈').replace(/\\notin\b/g, '∉').replace(/\\(Rightarrow|Leftrightarrow|implies|iff|Longrightarrow|Leftarrow)\b/g, '⇒')
      .replace(/\\(quad|qquad)\b/g, ' ').replace(/\\[;,!: ]/g, ' ').replace(/\\left|\\right/g, '').replace(/\\(section\*?|subsection\*?|paragraph\*?)\{?/g, ' ');
    s = s.replace(/\n\s*(?=[=⇒])/g, ' ');   // dòng tiếp theo bắt đầu bằng = (align) thuộc cùng chuỗi
    // diện tích: S_{ABC}, S_{\triangle ABC}, S_{ABCD}  →  S(ABC)
    s = s.replace(new RegExp('\\bS\\s*_\\s*\\{\\s*(?:△\\s*)?((?:' + NAME + '){3,})\\s*\\}', 'g'), 'S($1)').replace(new RegExp('\\bS\\s*_\\s*(?:△\\s*)?((?:' + NAME + '){3,})', 'g'), 'S($1)');
    // bình phương độ dài: AB^2 → AB*AB
    s = s.replace(new RegExp('\\b(' + N2 + ')\\s*\\^\\s*\\{?\\s*2\\s*\\}?', 'g'), '$1*$1');
    s = s.replace(new RegExp('(?<![A-Za-zÀ-ỹ0-9\'])(' + N2 + ')\\s*²', 'g'), '$1*$1');        // AB² (chỉ số trên Unicode)
    // dấu nhân viết bằng · ⋅ ∙ × hoặc "." dính liền giữa hai tên đoạn:  AE.AC = AF.AB  →  AE*AC = AF*AB  (không đụng "tại A. Gọi H")
    s = s.replace(/[·⋅∙×]/g, '*');
    for (let k = 0; k < 6; k++) { const t = s.replace(new RegExp('(?<![A-Za-zÀ-ỹ0-9\'])(' + N2 + ')\\.(' + N2 + ')(?![A-Za-zÀ-ỹ0-9\'])', 'g'), '$1*$2'); if (t === s) break; s = t; }
    s = s.replace(/\$/g, '').replace(/[{}]/g, ' ');
    // từ khóa tiếng Việt ở đầu câu viết hoa → viết thường để các mẫu câu khớp (không đụng tới tên điểm A–Z)
    s = s.replace(/(^|[\s(.:;,])(Tứ giác|Tam giác|Điểm|Đường thẳng|Đường tròn|Đường cao|Đường trung|Đoạn thẳng|Đoạn|Hình|Hai|Bốn|Năm|Ba|Tia|Góc|Các|Khi đó|Vì|Do|Mà|Lại|Gọi|Xét|Nên|Suy|Từ)(?=[\s,])/g, (m, a, b) => a + b[0].toLowerCase() + b.slice(1));
    // ----- cách nói tiếng Việt thường gặp → dạng chuẩn mà các mẫu bên dưới đã đọc được -----
    const N3s = '((?:' + NAME + '){3})', N2s = '(' + N2 + ')', N4s = '((?:' + NAME + '){4})', NB = '(?<![A-Za-zÀ-ỹ0-9\'])', NA = '(?![A-Za-zÀ-ỹ0-9\'])';
    s = s.replace(/(\d)\s*,\s*(\d+)\s*(?=°|độ)/g, '$1.$2').replace(/(\d)\s*độ(?![a-zà-ỹ])/g, '$1°');          // 36,87 độ → 36.87°
    s = s.replace(new RegExp('hai\\s+góc\\s+' + N3s + '\\s+và\\s+' + N3s + '\\s+bằng\\s+nhau', 'g'), '∠$1 = ∠$2');
    s = s.replace(new RegExp(NB + 'góc\\s+' + N3s + NA, 'g'), '∠$1');                                         // góc BAC → ∠BAC
    s = s.replace(new RegExp('(∠(?:' + NAME + '){3})\\s+là\\s+(?:một\\s+)?góc\\s+vuông', 'g'), '$1 = 90°');
    s = s.replace(new RegExp('(∠(?:' + NAME + '){3}|' + NB + N2 + ')\\s+bằng\\s+(?=∠|\\d|' + N2 + NA + ')', 'g'), '$1 = ');   // "bằng" giữa góc/đoạn/số đo
    s = s.replace(new RegExp(NB + N2s + '\\s+(?:lớn hơn|dài hơn)\\s+' + N2s + NA, 'g'), '$1 > $2').replace(new RegExp(NB + N2s + '\\s+(?:nhỏ hơn|ngắn hơn)\\s+' + N2s + NA, 'g'), '$1 < $2');
    s = s.replace(new RegExp(NB + N3s + '\\s+là\\s+tam giác\\s+', 'g'), 'tam giác $1 ').replace(new RegExp(NB + N4s + '\\s+là\\s+tứ giác\\s+', 'g'), 'tứ giác $1 ');
    s = s.replace(new RegExp('hai\\s+đường\\s+thẳng\\s+' + N2s + '\\s+và\\s+' + N2s + '\\s+(song song|vuông góc)(?:\\s+(?:với\\s+)?nhau)?', 'g'), '$1 $3 $2')
      .replace(new RegExp(NB + N2s + '\\s+và\\s+' + N2s + '\\s+(song song|vuông góc)(?:\\s+(?:với\\s+)?nhau)?(?![A-Za-zÀ-ỹ])', 'g'), '$1 $3 $2');
    s = s.replace(new RegExp(NB + N4s + '\\s+(?:là\\s+)?nội tiếp', 'g'), 'tứ giác $1 nội tiếp');
    s = s.replace(new RegExp('(?:△|tam giác\\s+)' + N3s + '\\s+đồng dạng(?:\\s+với)?\\s+(?:△|tam giác\\s+)' + N3s, 'g'), '△$1 ~ △$2')
      .replace(new RegExp('(?:△|tam giác\\s+)' + N3s + '\\s+bằng\\s+(?:△|tam giác\\s+)' + N3s, 'g'), '△$1 = △$2');
    return s;
  };
  const unwrap = c => { for (;;) { c = c.trim(); if (c[0] !== '(' || c[c.length - 1] !== ')') return c; let d = 0, ok = true; for (let i = 0; i < c.length; i++) { if (c[i] === '(') d++; else if (c[i] === ')') { d--; if (d === 0 && i < c.length - 1) { ok = false; break; } } } if (!ok) return c; c = c.slice(1, -1); } };
  const names = str => (str.match(new RegExp(NAME, 'g')) || []);
  const list = str => str.split(/\s*,\s*|\s+và\s+/).map(t => t.trim()).filter(t => new RegExp('^' + NAME + '$').test(t));
  const balance = s => { let d = 0, out = ''; for (const ch of s) { if (ch === '(') d++; else if (ch === ')') { if (d === 0) break; d--; } out += ch; } while (/[\s(+\-*/−]$/.test(out)) out = out.replace(/[\s(+\-*/−]$/, ''); let o = 0; for (const ch of out) { if (ch === '(') o++; else if (ch === ')') o--; } while (o > 0) { const k = out.lastIndexOf('('); out = out.slice(0, k).replace(/[\s+\-*/−]+$/, ''); o--; } return out.trim(); };
  const LT = "(?:\\d+(?:\\.\\d+)?|S\\((?:" + NAME + "){3,}\\)|" + NAME + NAME + "|[()*/+\\-−])", AT = "(?:∠" + N3 + "|\\d+(?:\\.\\d+)?°?|[()*/+\\-−])";
  const REL_LEN = new RegExp("(?:" + LT + "\\s*)+(?:=\\s*(?:" + LT + "\\s*)+)+", 'g');
  const REL_ANG = new RegExp("(?:" + AT + "\\s*)+(?:=\\s*(?:" + AT + "\\s*)+)+", 'g');
  const RELS = [['đối đỉnh', 'doidinh'], ['so le trong', 'soletrong'], ['đồng vị', 'dongvi'], ['cùng chắn cung', 'chancung']];
  const SHAPE = { 'bình hành': 'hbh', 'chữ nhật': 'hcn', 'thoi': 'thoi', 'vuông': 'vuong', 'thang cân': 'thangcan', 'thang vuông': 'thangvuong', 'thang': 'thang', 'diều': 'dieu' };
  const SHAPE_RE = '(bình hành|chữ nhật|thoi|vuông|thang cân|thang vuông|thang|diều)';
  // câu nhắc tới tính chất của hình (để báo "không đọc được" thay vì lờ đi)
  const GEOM = /∠|△|∥|⟂|S\(|tứ giác|đường tròn|thẳng hàng|tiếp tuyến|tiếp xúc|phân giác|trung điểm|trung trực|trung tuyến|đồng dạng|bằng nhau|nằm giữa|cắt nhau|song song|vuông góc|đối xứng|đường cao|nội tiếp|ngoại tiếp|hình (?:bình hành|chữ nhật|thoi|vuông|thang|diều)|cân tại|đều|giao điểm|thuộc (?:đoạn|tia|đường)|nằm trên|chân đường|hình chiếu|cùng nhìn|đồng quy|đồng viên/i;
  // Từ chỉ quan hệ trong câu ↔ loại khẳng định (từ khoá đầu của claim) có thể diễn đạt nó. Câu có từ mà không có loại tương ứng ⇒ phần đó KHÔNG được đọc.
  const NEED = [['đường kính', ['diam']], ['tiếp xúc|tiếp tuyến', ['tan', 'tan2']], ['phân giác', ['bis', 'bisx']], ['trung điểm', ['mid']], ['trung trực', ['perpbis']], ['trung tuyến', ['mid', 'col']],
    ['song song', ['par', 'hbh', 'thang', 'thangcan', 'thangvuong']], ['vuông góc', ['perp', 'foot', 'right', 'angx', 'ang']], ['đồng quy', ['conc']], ['thẳng hàng', ['col', 'order']],
    ['đồng dạng', ['sim']], ['bằng nhau', ['cong', 'eq', 'angx']], ['cắt nhau', ['inter', 'segcross']], ['nằm giữa', ['between', 'onseg', 'order']], ['đối xứng', ['symm']], ['đường cao', ['foot', 'perp']],
    ['trực tâm|trọng tâm|tâm đường tròn', ['center']], ['cân', ['iso']], ['đều', ['equi']], ['nội tiếp|cùng thuộc', ['cyc', 'cycquad', 'on', 'center']], ['bán kính', ['eq', 'len', 'on']], ['hình chiếu', ['foot']]]
    .map(([w, k]) => [new RegExp('(?<![a-zà-ỹ])(?:' + w + ')(?![a-zà-ỹ])'), new Set(k)]);
  const REL_ANY = /bằng|lớn hơn|nhỏ hơn|dài hơn|ngắn hơn|thuộc|nằm|đi qua|cắt|tâm|bán kính|đường kính|cung|chắn|cân|đều|tỉ lệ|tỷ lệ/;
  const missingRel = (b, claimList, seenCenters) => {
    const kws = new Set(claimList.map(c => c.split(/\s+/)[0])), out = [];
    for (const [re, ok] of NEED) {
      const mm = b.match(re); if (!mm || [...ok].some(k => kws.has(k))) continue;
      if (ok.has('center') && seenCenters && [...nameLetters(b)].some(x => seenCenters.has(x))) continue;   // "H là trực tâm" đã được nêu và kiểm ở câu trước
      out.push(mm[0]);
    }
    return out;
  };
  // tên điểm xuất hiện trong một đoạn chữ (dãy HOA liền nhau tách thành từng điểm; từ tiếng Việt viết hoa như "Vì", "Nếu" không tính)
  const nameLetters = str => { const set = new Set(), re = /(?<![A-Za-zÀ-ỹ0-9'_\\])((?:[A-Z][0-9']*)+)(?![a-zà-ỹ])/g; let m; while ((m = re.exec(str))) for (const t of m[1].match(/[A-Z][0-9']*/g)) set.add(t); return set; };
  // một mẩu khớp nằm giữa biểu thức lớn hơn (toán tử/chữ dính liền hai phía) thì KHÔNG phải khẳng định trọn vẹn
  const isFragment = (str, idx, matched) => {
    const len = matched.replace(/[\s(+\-*/−]+$/, '').length;   // phần khớp thật sự (bỏ khoảng trắng/dấu mở ngoặc/toán tử nuốt thừa ở đuôi)
    const pre = str[idx - 1], pre2 = str[idx - 2], post = str[idx + len], post2 = str[idx + len + 1];
    if (pre !== undefined && (/[A-Za-z0-9'^_√]/.test(pre) || (pre === '.' && pre2 !== undefined && /[A-Za-z0-9]/.test(pre2)))) return true;
    if (post !== undefined && (/[A-Za-z0-9'^_²³√]/.test(post) || (post === '.' && post2 !== undefined && /[A-Za-z0-9]/.test(post2)))) return true;
    return false;
  };
  // ----- trích -----
  X.extractAll = function (tex) {
    const text = X.normalize(tex), blocks = text.split(/\n+|(?<=[.;])\s+(?=\S)/).map(b => b.replace(/\s+/g, ' ').trim()).filter(Boolean);   // tách theo CÂU (dấu . hoặc ; rồi khoảng trắng) để "câu gốc" đúng câu
    const out = [], seen = new Set(), unparsed = [], partial = []; let bi = 0, cur = 0;
    const clipSrc = (b, pos) => { if (b.length <= 110) return b; const p = (pos >= 0 && pos < b.length) ? pos : 0; let a = Math.max(0, p - 30); const e = Math.min(b.length, a + 108); a = Math.max(0, e - 108); return (a > 0 ? '…' : '') + b.slice(a, e) + (e < b.length ? '…' : ''); };
    let blockClaims = []; const seenCenters = new Set();
    const push = (claim, src, pos) => { cur++; blockClaims.push(claim); if (claim.startsWith('center ')) seenCenters.add(claim.split(' ')[1]); if (seen.has(claim)) return; seen.add(claim); out.push({ claim, src: clipSrc(src, pos), order: bi * 1e5 + pos }); };
    for (const b of blocks) {
      bi++; cur = 0; blockClaims = []; let m;
      const each = (re, fn) => { re.lastIndex = 0; while ((m = re.exec(b))) fn(m); };
      // thẳng hàng; nằm giữa
      each(new RegExp('((?:' + NAME + '\\s*,\\s*)+' + NAME + '|' + NAME + '\\s+và\\s+' + NAME + ')\\s+thẳng hàng', 'g'), m => push('col ' + list(m[1]).join(' '), b, m.index));
      each(new RegExp('(' + NAME + ')\\s+nằm giữa\\s+(' + NAME + ')\\s+và\\s+(' + NAME + ')', 'g'), m => push('between ' + m[2] + ' ' + m[1] + ' ' + m[3], b, m.index));
      // giao điểm của hai đường thẳng (giờ kiểm cả vị trí giao điểm, không chỉ thẳng hàng)
      each(new RegExp('(' + NAME + ')\\s+là giao điểm của\\s+(?:đường thẳng\\s+)?(' + NAME + ')(' + NAME + ')\\s+và\\s+(?:đường thẳng\\s+)?(' + NAME + ')(' + NAME + ')', 'g'), m => push('inter ' + m[1] + ' : ' + m[2] + ' ' + m[3] + ' | ' + m[4] + ' ' + m[5], b, m.index));
      each(new RegExp('(?<![A-Z0-9\'])(' + NAME + ')(' + NAME + ')\\s+cắt\\s+(?:đường thẳng\\s+)?(' + NAME + ')(' + NAME + ')\\s+tại\\s+(' + NAME + ')', 'g'), m => push('inter ' + m[5] + ' : ' + m[1] + ' ' + m[2] + ' | ' + m[3] + ' ' + m[4], b, m.index));
      each(new RegExp('(?:(?:hai\\s+)?đường thẳng\\s+)?(' + NAME + ')(' + NAME + ')\\s*(?:,|và)\\s*(?:đường thẳng\\s+)?(' + NAME + ')(' + NAME + ')\\s+cắt nhau tại\\s+(' + NAME + ')', 'g'), m => push('inter ' + m[5] + ' : ' + m[1] + ' ' + m[2] + ' | ' + m[3] + ' ' + m[4], b, m.index));
      each(new RegExp('đoạn(?:\\s+thẳng)?\\s+(' + NAME + ')(' + NAME + ')\\s+cắt\\s+đoạn(?:\\s+thẳng)?\\s+(' + NAME + ')(' + NAME + ')(?:\\s+tại\\s+(' + NAME + '))?', 'g'), m => { push('segcross ' + m[1] + ' ' + m[2] + ' | ' + m[3] + ' ' + m[4], b, m.index); if (m[5]) push('inter ' + m[5] + ' : ' + m[1] + ' ' + m[2] + ' | ' + m[3] + ' ' + m[4], b, m.index + 1); });
      each(new RegExp('(' + NAME + ')\\s+và\\s+(' + NAME + ')\\s+cùng nằm trên đường thẳng\\s+(' + NAME + ')(' + NAME + ')', 'g'), m => push('col ' + [...new Set([m[3], m[4], m[1], m[2]])].join(' '), b, m.index));
      // thuộc đoạn / tia / đường thẳng; thuộc đường tròn
      each(new RegExp('(?<![A-Z0-9\'])(' + NAME + ')\\s+(?:thuộc|nằm trên)\\s+đoạn(?:\\s+thẳng)?\\s+(' + NAME + ')(' + NAME + ')', 'g'), m => push('onseg ' + m[1] + ' ' + m[2] + ' ' + m[3], b, m.index));
      each(new RegExp('(?<![A-Z0-9\'])(' + NAME + ')\\s+(?:thuộc|nằm trên)\\s+tia\\s+(' + NAME + ')(' + NAME + ')', 'g'), m => push('onray ' + m[1] + ' ' + m[2] + ' ' + m[3], b, m.index));
      each(new RegExp('(?<![A-Z0-9\'])(' + NAME + ')\\s+(?:thuộc|nằm trên)\\s+đường thẳng\\s+(' + NAME + ')(' + NAME + ')', 'g'), m => push('online ' + m[1] + ' ' + m[2] + ' ' + m[3], b, m.index));
      each(new RegExp('(?<![A-Z0-9\'])(' + NAME + ')\\s*∈\\s*(?!\\()(' + NAME + ')(' + NAME + ')(?![A-Z0-9\'])', 'g'), m => push('online ' + m[1] + ' ' + m[2] + ' ' + m[3], b, m.index));
      const CIR = '\\(\\s*((?:' + NAME + ';' + NAME + ')|' + NAME + '|(?:' + NAME + '){2,3})\\s*\\)';
      each(new RegExp('(?<![A-Z0-9\'])(' + NAME + ')\\s*(?:∈|(?:thuộc|nằm trên)\\s+đường tròn)\\s*' + CIR, 'g'), m => push('on (' + m[2] + ') : ' + m[1], b, m.index));
      // đồng viên (+ đường kính)
      each(new RegExp('(?:điểm\\s+)?((?:' + NAME + '\\s*,\\s*)+' + NAME + ')\\s+(?:cùng thuộc|cùng nằm trên|đồng viên)\\s*(?:một\\s+)?(?:đường tròn)?(?:\\s+tâm\\s+' + NAME + '\\s*,?)?(?:\\s+đường kính\\s+(' + NAME + ')(' + NAME + '))?', 'g'), m => { const L = list(m[1]); if (L.length >= 3) push('cyc ' + L.join(' '), b, m.index); if (m[2]) push('diam ' + m[2] + ' ' + m[3] + ' : ' + L.filter(x => x !== m[2] && x !== m[3]).join(' '), b, m.index + 1); });
      each(new RegExp('(' + NAME + ')\\s+thuộc\\s+đường tròn\\s*\\(\\s*' + NAME + '\\s*\\)\\s+đường kính\\s+(' + NAME + ')(' + NAME + ')', 'g'), m => push('diam ' + m[2] + ' ' + m[3] + ' : ' + m[1], b, m.index));
      each(new RegExp('đường tròn ngoại tiếp tứ giác\\s+((?:' + NAME + '){4})\\s+có đường kính(?:\\s+là)?\\s+(' + NAME + ')(' + NAME + ')', 'g'), m => { const q = names(m[1]); push('diam ' + m[2] + ' ' + m[3] + ' : ' + q.filter(x => x !== m[2] && x !== m[3]).join(' '), b, m.index); });
      // tứ giác (phải tồn tại, đúng thứ tự đỉnh); tứ giác nội tiếp; loại tứ giác
      each(new RegExp('tứ giác\\s+((?:' + NAME + '){4})(?![A-Z0-9\'])', 'g'), m => push('quad ' + names(m[1]).join(' '), b, m.index));
      each(new RegExp('tứ giác\\s+((?:' + NAME + '){4})(?![A-Z0-9\'])\\s*(?:\\(.{0,30}\\)\\s*)?(?:là\\s+tứ giác\\s+)?nội tiếp', 'g'), m => push('cycquad ' + names(m[1]).join(' '), b, m.index));
      each(new RegExp('tứ giác\\s+nội tiếp\\s+((?:' + NAME + '){4})(?![A-Z0-9\'])', 'g'), m => push('cycquad ' + names(m[1]).join(' '), b, m.index));
      each(new RegExp('đường tròn ngoại tiếp tứ giác\\s+((?:' + NAME + '){4})(?![A-Z0-9\'])', 'g'), m => push('cycquad ' + names(m[1]).join(' '), b, m.index));
      each(new RegExp('((?:' + NAME + '){4})(?![A-Z0-9\'])\\s+là\\s+(?:một\\s+)?hình\\s+' + SHAPE_RE, 'g'), m => push(SHAPE[m[2]] + ' ' + names(m[1]).join(' '), b, m.index));
      each(new RegExp('hình\\s+' + SHAPE_RE + '\\s+((?:' + NAME + '){4})(?![A-Z0-9\'])', 'g'), m => push(SHAPE[m[1]] + ' ' + names(m[2]).join(' '), b, m.index));
      // tam giác được nhắc tới phải thật sự tồn tại
      each(new RegExp('(?:△|tam giác\\s+)(' + NAME + ')(' + NAME + ')(' + NAME + ')(?![A-Z0-9\'])', 'g'), m => push('tri ' + m[1] + ' ' + m[2] + ' ' + m[3], b, m.index));
      // tam giác vuông / cân / đều
      each(new RegExp('(?:△|tam giác\\s+)(' + NAME + ')(' + NAME + ')(' + NAME + ')\\s+vuông(\\s+cân)?\\s+tại\\s+(' + NAME + ')', 'g'), m => { const o = [m[1], m[2], m[3]].filter(x => x !== m[5]); if (o.length === 2) { push('right ' + o[0] + ' ' + m[5] + ' ' + o[1], b, m.index); if (m[4]) push('iso ' + m[5] + ' : ' + o.join(' '), b, m.index + 1); } });
      each(new RegExp('(?:tam giác\\s+|△)(' + NAME + ')(' + NAME + ')(' + NAME + ')\\s+cân tại\\s+(' + NAME + ')', 'g'), m => { const o = [m[1], m[2], m[3]].filter(x => x !== m[4]); if (o.length === 2) push('iso ' + m[4] + ' : ' + o.join(' '), b, m.index); });
      each(new RegExp('(?:tam giác\\s+|△)(' + NAME + ')(' + NAME + ')(' + NAME + ')\\s+đều', 'g'), m => push('equi ' + m[1] + ' ' + m[2] + ' ' + m[3], b, m.index));
      // trung điểm, trung trực, trung tuyến
      each(new RegExp('(' + NAME + ')(?:\\s+cũng)?\\s+là trung điểm(?:\\s+của)?(?:\\s+đoạn thẳng)?\\s+(' + NAME + ')(' + NAME + ')', 'g'), m => push('mid ' + m[1] + ' ' + m[2] + ' ' + m[3], b, m.index));
      each(new RegExp('(' + NAME + ')(' + NAME + ')\\s+là(?:\\s+đường)?\\s+trung trực(?:\\s+của)?(?:\\s+đoạn thẳng)?\\s+(' + NAME + ')(' + NAME + ')', 'g'), m => push('perpbis ' + m[1] + ' ' + m[2] + ' | ' + m[3] + ' ' + m[4], b, m.index));
      each(new RegExp('(' + NAME + ')(' + NAME + ')\\s+là\\s+(?:đường\\s+)?trung tuyến\\s+ứng với\\s+(?:cạnh\\s+(?:huyền\\s+)?)?(' + NAME + ')(' + NAME + ')', 'g'), m => push('mid ' + m[2] + ' ' + m[3] + ' ' + m[4], b, m.index));
      // chân đường vuông góc / đường cao
      each(new RegExp('(' + NAME + ')\\s+là\\s+chân\\s+đường\\s+(?:vuông góc|cao)(?:\\s+hạ|\\s+kẻ)?\\s+từ\\s+(' + NAME + ')\\s+(?:xuống|đến|tới|lên|trên)?\\s*(?:đường thẳng\\s+|cạnh\\s+)?(' + NAME + ')(' + NAME + ')', 'g'), m => push('foot ' + m[1] + ' ' + m[2] + ' | ' + m[3] + ' ' + m[4], b, m.index));
      each(new RegExp('(' + NAME + ')\\s+là\\s+hình chiếu(?:\\s+vuông góc)?\\s+của\\s+(' + NAME + ')\\s+(?:lên|trên|xuống)\\s+(?:đường thẳng\\s+|cạnh\\s+)?(' + NAME + ')(' + NAME + ')', 'g'), m => push('foot ' + m[1] + ' ' + m[2] + ' | ' + m[3] + ' ' + m[4], b, m.index));
      each(new RegExp('(' + NAME + ')(' + NAME + ')\\s+là\\s+đường cao(?:\\s+(?:của|trong))?\\s+(?:tam giác\\s+|△)(' + NAME + ')(' + NAME + ')(' + NAME + ')', 'g'), m => { const T = [m[3], m[4], m[5]]; if (T.includes(m[1])) { const o = T.filter(x => x !== m[1]); push('foot ' + m[2] + ' ' + m[1] + ' | ' + o.join(' '), b, m.index); } });
      // đối xứng
      each(new RegExp('(' + NAME + ')\\s+đối xứng với\\s+(' + NAME + ')\\s+qua\\s+(?:điểm\\s+(' + NAME + ')(?![A-Z0-9\'])|(?:đường thẳng\\s+|trục\\s+)?(' + NAME + ')(' + NAME + '))', 'g'), m => push(m[3] ? 'symm ' + m[2] + ' ' + m[1] + ' : ' + m[3] : 'symm ' + m[2] + ' ' + m[1] + ' | ' + m[4] + ' ' + m[5], b, m.index));
      // góc ngoài
      each(new RegExp('∠(' + NAME + ')(' + NAME + ')(' + NAME + ')\\s+là góc ngoài tại(?:\\s+đỉnh)?\\s+(' + NAME + ')\\s+của\\s+(?:tam giác\\s+)?△?(' + NAME + ')(' + NAME + ')(' + NAME + ')', 'g'), m => push('ext ' + m[1] + ' ' + m[2] + ' ' + m[3] + ' of ' + m[5] + ' ' + m[6] + ' ' + m[7], b, m.index));
      // tâm đặc biệt của tam giác
      const TRI = '(?:\\s+tam giác)?\\s*(?:△)?\\s*(' + NAME + ')(' + NAME + ')(' + NAME + ')';
      for (const [kw, kind] of [['trực tâm', 'H'], ['trọng tâm', 'G'], ['tâm đường tròn ngoại tiếp', 'O'], ['tâm đường tròn nội tiếp', 'I']])
        each(new RegExp('(' + NAME + ')\\s+là\\s+' + kw + '(?:\\s+của)?' + TRI, 'g'), m => push('center ' + m[1] + ' : ' + m[2] + ' ' + m[3] + ' ' + m[4] + ' : ' + kind, b, m.index));
      // tiếp tuyến, phân giác
      each(new RegExp('(' + NAME + ')(' + NAME + ')\\s+(?:là tiếp tuyến(?:\\s+của)?|tiếp xúc(?:\\s+với)?)\\s+(?:đường tròn\\s*)?' + CIR + '(?:\\s+tại\\s+(' + NAME + '))?', 'g'), m => push('tan ' + m[1] + ' ' + m[2] + ' | (' + m[3] + ')' + (m[4] ? ' : ' + m[4] : ''), b, m.index));
      each(new RegExp('(' + NAME + ')(' + NAME + ')\\s+là\\s+(?:tia\\s+|đường\\s+)?phân giác(?:\\s+trong)?(?:\\s+của)?(?:\\s+góc)?\\s*∠?(' + NAME + ')(' + NAME + ')(' + NAME + ')', 'g'), m => { if (m[1] === m[4]) push('bis ' + m[1] + ' ' + m[2] + ' : ' + m[3] + ' ' + m[5], b, m.index); });
      each(new RegExp('(?<![A-Z0-9\'])(' + NAME + ')(' + NAME + ')\\s+là\\s+tiếp tuyến\\s+tại\\s+(' + NAME + ')\\s+của\\s+(?:đường tròn\\s*)?' + CIR, 'g'), m => push('tan ' + m[1] + ' ' + m[2] + ' | (' + m[4] + ') : ' + m[3], b, m.index));
      // phân giác / trung tuyến / đường cao của một tam giác nêu tên
      const TRI3 = '(?:tam giác\\s+|△)(' + NAME + ')(' + NAME + ')(' + NAME + ')(?![A-Z0-9\'])';
      const lineOf = (T, v, fn) => { if (T.includes(v)) fn(T.filter(x => x !== v)); };
      each(new RegExp('(?<![A-Z0-9\'])(' + NAME + ')(' + NAME + ')\\s+là\\s+(?:tia\\s+|đường\\s+)?phân giác(?:\\s+(trong|ngoài))?(?:\\s+của)?\\s+(?:góc\\s+)?' + TRI3, 'g'), m => lineOf([m[4], m[5], m[6]], m[1], o => push(m[3] === 'ngoài' ? 'bisx ' + m[1] + ' ' + m[2] + ' : ' + o[0] + ' ' + m[1] + ' ' + o[1] : 'bis ' + m[1] + ' ' + m[2] + ' : ' + o[0] + ' ' + o[1], b, m.index)));
      each(new RegExp('(?:đường\\s+)?phân giác(?:\\s+(trong|ngoài))?\\s+(' + NAME + ')(' + NAME + ')\\s+(?:của|trong)\\s+' + TRI3, 'g'), m => lineOf([m[4], m[5], m[6]], m[2], o => push(m[1] === 'ngoài' ? 'bisx ' + m[2] + ' ' + m[3] + ' : ' + o[0] + ' ' + m[2] + ' ' + o[1] : 'bis ' + m[2] + ' ' + m[3] + ' : ' + o[0] + ' ' + o[1], b, m.index)));
      each(new RegExp('(?<![A-Z0-9\'])(' + NAME + ')(' + NAME + ')\\s+là\\s+(?:đường\\s+)?trung tuyến(?:\\s+(?:của|trong))?\\s+' + TRI3, 'g'), m => { if (![m[3], m[4], m[5]].includes(m[2])) lineOf([m[3], m[4], m[5]], m[1], o => push('mid ' + m[2] + ' ' + o.join(' '), b, m.index)); });
      each(new RegExp('(?:đường\\s+)?trung tuyến\\s+(' + NAME + ')(' + NAME + ')\\s+(?:của|trong)\\s+' + TRI3, 'g'), m => { if (![m[3], m[4], m[5]].includes(m[2])) lineOf([m[3], m[4], m[5]], m[1], o => push('mid ' + m[2] + ' ' + o.join(' '), b, m.index)); });
      each(new RegExp('(?:đường\\s+)?cao\\s+(' + NAME + ')(' + NAME + ')\\s+(?:của|trong)\\s+' + TRI3, 'g'), m => lineOf([m[3], m[4], m[5]], m[1], o => push('foot ' + m[2] + ' ' + m[1] + ' | ' + o.join(' '), b, m.index)));
      // đồng quy
      each(new RegExp('(?<![A-Z0-9\'])(' + NAME + ')(' + NAME + ')\\s*,\\s*(' + NAME + ')(' + NAME + ')\\s*(?:,|và)\\s*(' + NAME + ')(' + NAME + ')\\s+đồng quy(?:\\s+tại\\s+(' + NAME + ')(?![A-Z0-9\']))?', 'g'), m => { push('conc ' + m[1] + ' ' + m[2] + ' | ' + m[3] + ' ' + m[4] + ' | ' + m[5] + ' ' + m[6], b, m.index); if (m[7]) push('inter ' + m[7] + ' : ' + m[1] + ' ' + m[2] + ' | ' + m[3] + ' ' + m[4], b, m.index + 1); });
      // song song / vuông góc (ký hiệu và lời)
      each(new RegExp('(' + NAME + ')(' + NAME + ')\\s*(∥|⟂)\\s*(' + NAME + ')(' + NAME + ')', 'g'), m => push((m[3] === '∥' ? 'par ' : 'perp ') + m[1] + ' ' + m[2] + ' | ' + m[4] + ' ' + m[5], b, m.index));
      each(new RegExp('(?<![A-Z0-9\'])(' + NAME + ')(' + NAME + ')\\s+(song song|vuông góc)\\s+(?:với\\s+)?(?:đường thẳng\\s+)?(' + NAME + ')(' + NAME + ')(?![A-Z0-9\'])', 'g'), m => push((m[3] === 'song song' ? 'par ' : 'perp ') + m[1] + ' ' + m[2] + ' | ' + m[4] + ' ' + m[5], b, m.index));
      // "AM ⟂ ED tại N": hai đường cắt nhau tại N (và vuông góc)
      each(new RegExp('(' + NAME + ')(' + NAME + ')\\s*⟂\\s*(' + NAME + ')(' + NAME + ')\\s+tại\\s+(' + NAME + ')(?![A-Z0-9\'])', 'g'), m => push('inter ' + m[5] + ' : ' + m[1] + ' ' + m[2] + ' | ' + m[3] + ' ' + m[4], b, m.index));
      // đồng dạng / bằng nhau
      each(new RegExp('△(' + NAME + ')(' + NAME + ')(' + NAME + ')\\s*~\\s*△(' + NAME + ')(' + NAME + ')(' + NAME + ')', 'g'), m => push('sim ' + m[1] + ' ' + m[2] + ' ' + m[3] + ' ~ ' + m[4] + ' ' + m[5] + ' ' + m[6], b, m.index));
      each(new RegExp('△(' + NAME + ')(' + NAME + ')(' + NAME + ')\\s*=\\s*△(' + NAME + ')(' + NAME + ')(' + NAME + ')', 'g'), m => push('cong ' + m[1] + ' ' + m[2] + ' ' + m[3] + ' ~ ' + m[4] + ' ' + m[5] + ' ' + m[6], b, m.index));
      // so sánh độ dài hai đoạn
      each(new RegExp('(?<![+\\-*/(−]\\s*)(?<![A-Z0-9\'∠])(' + NAME + ')(' + NAME + ')\\s*(<|>)\\s*(' + NAME + ')(' + NAME + ')(?![A-Z0-9\'])(?!\\s*[*/+\\-−(])', 'g'), m => push('len ' + m[1] + m[2] + ' ' + m[3] + ' ' + m[4] + m[5], b, m.index));
      // chuỗi đẳng thức góc (có thể kèm quan hệ nêu trong ngoặc: đối đỉnh, so le trong, cùng chắn cung)
      const chains = [];
      REL_ANG.lastIndex = 0;
      let fragNote = null;
      while ((m = REL_ANG.exec(b))) { const c = unwrap(balance(m[0])); if (c.includes('∠') && c.includes('=')) { if (isFragment(b, m.index, m[0])) { fragNote = fragNote || 'đẳng thức góc nằm trong biểu thức lớn hơn, chưa đọc trọn'; continue; } chains.push(c); push('angx ' + c.replace(/\s+/g, ' '), b, m.index); } }
      for (const [kw, key] of RELS) if (b.includes(kw)) for (const c of chains) { const mm = c.match(new RegExp('^∠(' + N3 + ')\\s*=\\s*∠(' + N3 + ')$')); if (mm) { const A = names(mm[1]), B = names(mm[2]); push('angrel ' + A.join(' ') + ' ~ ' + B.join(' ') + ' : ' + key, b, 5e4); } }
      // chuỗi đẳng thức độ dài / diện tích (không chứa góc)
      const bNoAng = b.replace(/∠\S+/g, ' @ ');
      REL_LEN.lastIndex = 0;
      while ((m = REL_LEN.exec(bNoAng))) { const c = unwrap(balance(m[0])); if (c.includes('=') && !c.includes('@') && !c.includes('§') && /[A-Z]/.test(c)) { if (isFragment(bNoAng, m.index, m[0])) { fragNote = fragNote || 'đẳng thức độ dài nằm trong biểu thức lớn hơn, chưa đọc trọn'; continue; } push('eq ' + c.replace(/\s+/g, ' '), b, m.index); } }
      const clipU = x => x.length > 220 ? x.slice(0, 217) + '…' : x;
      if (cur === 0) {
        if (!/^(?:Lời giải|Giải|Chứng minh|Bài|Câu)\b/i.test(b) && ((b.length > 12 && (GEOM.test(b) || fragNote)) || (nameLetters(b).size >= 2 && (/[=<>≤≥≠∥⟂~]/.test(b) || REL_ANY.test(b))) || (nameLetters(b).size >= 1 && NEED.some(n => n[0].test(b))))) unparsed.push({ src: clipU(b), note: fragNote || undefined });
      } else {
        // câu đọc được MỘT PHẦN: điểm nào / quan hệ nào của câu không có trong khẳng định nào thì báo, không im lặng coi như đã đủ
        const have = nameLetters(blockClaims.join(' ')), miss = [...nameLetters(b)].filter(x => !have.has(x)), rel = missingRel(b, blockClaims, seenCenters);
        if (fragNote || miss.length || rel.length) {
          const notes = []; if (fragNote) notes.push(fragNote); if (rel.length) notes.push('chưa đọc phần nói về: ' + rel.join(', ')); if (miss.length) notes.push('chưa đọc phần có điểm: ' + miss.join(', '));
          partial.push({ src: clipU(b), note: 'chỉ đọc được MỘT PHẦN câu này; ' + notes.join('; '), missing: miss, relations: rel });
        }
      }
    }
    const claims = out.sort((a, b) => a.order - b.order).map(({ claim, src }) => ({ claim, src }));
    return { claims, unparsed, partial, text };
  };
  X.extract = function (tex) { const r = X.extractAll(tex), a = r.claims; a.unparsed = r.unparsed; a.partial = r.partial; return a; };
  // trích + kiểm trên một hình (pts: tên -> [x,y]); instances (tùy chọn): nhiều bản vẽ để phân biệt "luôn đúng" và "trùng hợp"
  // circles (tùy chọn): các đường tròn khai báo trong hình, để hiểu "(O)" — xem F.checkWith
  X.check = function (F, tex, pts, instances, circles) {
    const ex = X.extractAll(tex), res = [];
    for (const c of ex.claims) {
      const r = F.checkWith ? F.checkWith(pts, c.claim, { instances: instances && instances.length ? instances : null, circles })
        : (instances ? F.checkAcross([pts].concat(instances), c.claim) : F.checkText(pts, c.claim));
      res.push(Object.assign({ src: c.src }, r, { claim: c.claim }));
    }
    const cnt = {}; for (const r of res) cnt[r.verdict] = (cnt[r.verdict] || 0) + 1;
    return { results: res, summary: cnt, wrong: res.filter(r => r.ok === false || r.ok === null), unparsed: ex.unparsed, partial: ex.partial };
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = X; root.GSFactsExtract = X;
})(typeof window !== 'undefined' ? window : globalThis);
