/* lint.js — kiểm lỗi TRÌNH BÀY và NỘI DUNG THỪA của một lời giải LaTeX theo "format tối thượng" của thầy.
 * Thuần chữ, không phụ thuộc trang hay máy chủ (chạy được trên Worker lẫn Node). Máy KHÔNG chấm lập luận; chỉ bắt:
 *   · lỗi định dạng (thiếu \hfill $\blacksquare$, \section, chú thích hình, "Bước k", ngoặc/môi trường không cân, thiếu gói...)
 *   · chữ thừa (bổ đề, phụ lục, dấu kiểm, câu xét thế hình, nói về máy), đoạn quá dài, quá nhiều điểm phụ, ẩn phụ vô ích
 *   · kiến thức vượt cấp khi thầy chưa cho phép, thiếu phương pháp thầy yêu cầu.
 * auditText(text, { bai, method, allow, grade, parts }) → { verdict, errors, warnings, info, stats, problems }
 * Mẫu chuẩn (lời giải Bài IV thầy đã duyệt) phải ĐẠT, bản dài dòng cũ phải bị bắt (xem test/test_audit.mjs).
 */

/* ---------- tiện ích chữ ---------- */
export const fold = s => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
export const labelKey = s => fold(s).replace(/[^a-z0-9]+/g, '');
/** Khoá của một bài: "Bài 3.", "Câu 3", "bai3", "3" đều thành "3"; "Bài IV" thành "iv". Dùng chung cho lời giải, hồ sơ hình và sổ. */
export const probKey = s => { const k = labelKey(s); const m = /^(?:baitap|bai|cau|bt|problem|exercise|ex)(.+)$/.exec(k); return m ? m[1] : k; };

const CLS = { a: 'aàáảãạăằắẳẵặâầấẩẫậ', e: 'eèéẻẽẹêềếểễệ', i: 'iìíỉĩị', o: 'oòóỏõọôồốổỗộơờớởỡợ', u: 'uùúủũụưừứửữự', y: 'yỳýỷỹỵ', d: 'dđ' };
const WORD_END = '(?![A-Za-z0-9_\\u00C0-\\u024F\\u1E00-\\u1EFF])';
/** Viết mẫu bằng chữ KHÔNG dấu; trả RegExp khớp cả chữ có dấu (bỏ qua hoa thường). Ký tự sau \ và trong [..] giữ nguyên. */
export function vi(src, flags = 'gi') {
  let out = '', i = 0, inCls = false;
  while (i < src.length) {
    const c = src[i];
    if (c === '\\') {
      if (src[i + 1] === 'b' && !inCls) { out += WORD_END; i += 2; continue; }         // \b trong mẫu = hết từ, kể cả sau chữ có dấu (\b của JS chỉ hiểu chữ ASCII)
      out += c + (src[i + 1] || ''); i += 2; continue;
    }
    if (c === '[') inCls = true; else if (c === ']') inCls = false;
    if (!inCls && CLS[c.toLowerCase()]) out += '[' + CLS[c.toLowerCase()] + ']'; else out += c;
    i++;
  }
  return new RegExp(out, flags);
}

const stripComments = s => s.replace(/(^|[^\\])%.*$/gm, '$1');
const removeTikz = s => s.replace(/\\begin\{tikzpicture\}[\s\S]*?\\end\{tikzpicture\}/g, '').replace(/\\begin\{center\}\s*\\end\{center\}/g, '');
const LAYOUT = /\\(?:bigskip|medskip|smallskip|hrule|hrulefill|newpage|clearpage|pagebreak|par|noindent|centering|vfill)\b|\\vspace\*?\{[^}]*\}|\\rule\{[^}]*\}\{[^}]*\}|\\hline\b|\\\\(?:\[[^\]]*\])?/g;
const stripLayoutEnd = t => { let prev; do { prev = t; t = t.replace(/(?:\s|\\(?:bigskip|medskip|smallskip|hrule|hrulefill|newpage|clearpage|pagebreak|par|noindent|vfill)\b|\\vspace\*?\{[^}]*\}|\\\\)+$/, ''); } while (t !== prev); return t; };
const ex = (s, idx, len = 80) => { const a = Math.max(0, idx - 12); return s.slice(a, a + len).replace(/\s+/g, ' ').trim(); };

/** Tách chữ và công thức: trả { prose (công thức thay bằng ⟦m⟧), maths[], bad (số chỗ $ hay \[ không đóng) }. */
export function splitMath(s) {
  let prose = '', maths = [], i = 0, bad = 0; const n = s.length;
  const take = (open, close) => {                       // [open ... close] ; trả false nếu không đóng
    const j = s.indexOf(close, i + open.length);
    if (j < 0) return false;
    maths.push(s.slice(i + open.length, j)); prose += ' ⟦m⟧ '; i = j + close.length; return true;
  };
  while (i < n) {
    const c = s[i];
    if (c === '\\') {
      const d = s[i + 1];
      if (d === '[') { if (!take('\\[', '\\]')) { bad++; prose += s.slice(i); i = n; } continue; }
      if (d === '(') { if (!take('\\(', '\\)')) { bad++; prose += s.slice(i); i = n; } continue; }
      const m = /^\\begin\{(equation|align|gather|multline|eqnarray|flalign|displaymath)(\*?)\}/.exec(s.slice(i, i + 28));
      if (m) { const endTok = '\\end{' + m[1] + m[2] + '}'; if (!take(m[0], endTok)) { bad++; prose += s.slice(i); i = n; } continue; }
      prose += s.slice(i, i + 2); i += 2; continue;      // \$ \% \{ \\ ... và lệnh: giữ nguyên hai ký tự
    }
    if (c === '$') {
      if (s[i + 1] === '$') { if (!take('$$', '$$')) { bad++; prose += s.slice(i); i = n; } continue; }
      let j = i + 1;
      while (j < n && (s[j] !== '$' || s[j - 1] === '\\')) j++;
      if (j >= n) { bad++; prose += s.slice(i); i = n; continue; }
      maths.push(s.slice(i + 1, j)); prose += ' ⟦m⟧ '; i = j + 1; continue;
    }
    prose += c; i++;
  }
  return { prose, maths, bad };
}

/** Các danh sách (enumerate/itemize) ở mức ngoài cùng trong s: [{name, opt, body, start, end}] */
export function topLists(s) {
  const out = [], re = /\\(begin|end)\{(enumerate|itemize|description)\}(\[[^\]]*\])?/g; let m, depth = 0, cur = null;
  while ((m = re.exec(s))) {
    if (m[1] === 'begin') { if (depth === 0) cur = { name: m[2], opt: (m[3] || '').slice(1, -1), start: m.index, bodyStart: m.index + m[0].length }; depth++; }
    else if (depth > 0) { depth--; if (depth === 0 && cur) { out.push({ ...cur, body: s.slice(cur.bodyStart, m.index), end: m.index + m[0].length }); cur = null; } }
  }
  return out;
}
/** Các \item ở mức ngoài cùng của thân một danh sách. */
export function topItems(body) {
  const re = /\\(begin|end)\{(enumerate|itemize|description)\}|\\item\b(\s*\[[^\]]*\])?/g; let m, depth = 0; const marks = [];
  while ((m = re.exec(body))) {
    if (m[1] === 'begin') depth++; else if (m[1] === 'end') depth--; else if (depth === 0) marks.push({ at: m.index, after: m.index + m[0].length });
  }
  return marks.map((k, i) => body.slice(k.after, i + 1 < marks.length ? marks[i + 1].at : body.length));
}

const ENDING = /\\hfill\s*(?:\$\s*\\blacksquare\s*\$|\\ensuremath\{\s*\\blacksquare\s*\}|\\blacksquare)\s*[.]?\s*$/;

/* ---------- bảng quy tắc ---------- */
const CONFIG = ['nam giua', 'nam o giua', 'nam trong (?:goc|tam giac|tu giac|doan)', 'nam ngoai (?:goc|tam giac|tu giac|doan)', 'cung phia', 'khac phia', 'hai phia', 'cung mot phia', '(?:tu|da) giac loi', 'theo thu tu', 'thu tu cac diem', 'khong suy bien', 'suy bien', 'cung huong', 'nguoc huong', 'vi tri tuong doi', 'tia [A-Z]{2} nam'];
const CONFIG_RE = CONFIG.map(p => vi(p));
const ADV2 = [[/ceva/i, 'Ceva'], [/menelaus/i, 'Menelaus'], [/desargues/i, 'Desargues'], [/pascal/i, 'Pascal'], [/brianchon/i, 'Brianchon'], [/ptol[eê]m/i, 'Ptolemy'], [/nghịch đảo/i, 'nghịch đảo'], [/đối cực|cực đối/i, 'cực và đối cực'], [/trục đẳng phương/i, 'trục đẳng phương'], [/vị tự/i, 'vị tự'], [/điều hòa|điều hoà/i, 'hàng điều hoà']];
const ADV3 = [[/tọa độ|toạ độ|hệ trục/i, 'tọa độ'], [/vectơ|vecto|véc-?tơ|\bvector/i, 'vectơ'], [/số phức/i, 'số phức'], [/định (?:lí|lý) (?:hàm số )?(?:sin|cosin|côsin)/i, 'định lí sin/cosin']];
const ENGINE_RE = [vi('GSFacts'), vi('Soi[ -]?fact'), vi('Geometry ?Studio'), vi('ALL_VERIFIED'), vi('TRUNG HOP'), /\bgs_[a-z_]{3,}/gi, vi('da (?:duoc )?kiem chung'), vi('kiem chung bang may'), vi('may (?:da )?kiem'), vi('kiem bang may'), /machine[- ]?check/gi];
const ENGLISH_RE = /(?<![\\A-Za-z])(Proof|Hence|Therefore|Thus|Claim|Lemma|Step|Case|Since|Let|Assume)(?![A-Za-z])/g;
const SOL_WRAP = vi('\\\\(?:textbf|textit|emph|underline|section\\*?|subsection\\*?|paragraph\\*?)\\{\\s*(?:loi giai|bai giai|giai)\\s*[.:]?\\s*\\}', 'i');
const SOL_BARE = vi('^[ \\t]*(?:\\\\noindent\\s*)?(?:loi giai|bai giai)\\s*[.:]', 'im');
const STMT_MARK = vi('\\\\(?:textbf|textit|emph|underline|section\\*?|subsection\\*?|paragraph\\*?)\\{\\s*(?:de bai|de)\\s*[.:]?\\s*\\}', 'i');
const HEADER = vi('(?:\\\\noindent\\s*)?\\\\textbf\\{\\s*(bai|cau)\\s+([^{}\\\\]{1,16}?)\\s*[.:]?\\s*\\}', 'gi');

function allowed(allowList, ...keys) {
  const al = allowList.map(fold);
  return keys.some(k => { const f = fold(k); return al.some(a => a.includes(f) || f.includes(a)); });
}
/** Phương pháp thầy yêu cầu (gấp dấu, so với tên) → mẫu phải xuất hiện trong lời giải (chữ có dấu, NFC). */
const METHOD_TESTS = [[/phuong tich/, /phương tích/i], [/dong dang/, /đồng dạng|\\sim\b|\(g\.\s?g\)|\(c\.\s?g\.\s?c\)/i], [/thales|ta-?le|talet/, /thal[eè]s|ta-?l[eê]t|ta[ -]?lét/i], [/goc noi tiep|noi tiep/, /nội tiếp/i], [/duong trung binh/, /đường trung bình/i], [/vi tu/, /vị tự/i], [/toa do/, /tọa độ|toạ độ/i], [/vecto|vector/, /vectơ|vecto|vector|\\overrightarrow|\\vec\b/i], [/luong giac/, /lượng giác|\\(?:sin|cos|tan|cot)\b/i], [/truc dang phuong/, /trục đẳng phương/i], [/nghich dao/, /nghịch đảo/i], [/phan chung/, /phản chứng|giả sử/i], [/dien tich/, /diện tích/i], [/ceva/, /ceva/i], [/menelaus/, /menelaus/i], [/ptolem/, /ptol[eê]m/i], [/hinh binh hanh/, /hình bình hành/i], [/doi xung/, /đối xứng/i], [/phan giac/, /phân giác/i], [/trung tuyen/, /trung tuyến/i], [/cung chua/, /cung chứa/i]];

/* ---------- kiểm một phân đoạn (một bài, hoặc cả văn bản nếu chỉ một bài) ---------- */
function auditSegment(seg, ctx) {
  const { add, opts, hasPreamble } = ctx;
  const bai = seg.label;
  const A = (level, code, msg, o = {}) => add(level, code, msg, { bai, ...o });
  const full = seg.text;                                   // đã bỏ chú thích và TikZ
  const sol = seg.solution;
  const stm = seg.statement.replace(/\\noindent|\s+/g, '').length > 20 ? seg.statement : (ctx.opts.statement ? removeTikz(stripComments(ctx.opts.statement)) : seg.statement);
  const solP = splitMath(sol), stmP = splitMath(stm);
  const fullP = splitMath(full);

  /* --- cấu trúc & lỗi chắc chắn --- */
  const rx = (re, text, f) => { re.lastIndex = 0; let m, n = 0; const ex_ = []; while ((m = re.exec(text))) { n++; if (ex_.length < 3) ex_.push(ex(text, m.index)); if (m[0] === '') re.lastIndex++; } if (n) f(n, ex_); };
  rx(/\\(?:sub)*section\*?\s*\{|\\paragraph\*?\s*\{|\\subparagraph|\\chapter\b/g, full, (n, e) => A('error', 'E_SECTION', 'Không dùng \\section, \\subsection, \\paragraph cho từng câu hay bước: dùng enumerate (mỗi ý một \\item), tiêu đề bài chỉ là một dòng \\textbf.', { count: n, at: e }));
  rx(/\\caption(?:of)?\*?\s*\{/g, full, (n, e) => A('error', 'E_CAPTION', 'Hình không có chú thích: bỏ \\caption/\\captionof; đặt mã TikZ trong \\begin{center}…\\end{center}.', { count: n, at: e }));
  rx(/\\begin\{(?:figure|wrapfigure|subfigure)\*?\}/g, full, (n, e) => A('warn', 'W_FIGURE_ENV', 'Dùng \\begin{center} cho hình, không dùng môi trường figure (nó đánh số và trôi trang).', { count: n, at: e }));
  rx(vi('(?:\\\\(?:textbf|emph|textit|(?:sub)*section\\*?|paragraph)\\{\\s*|^[ \\t]*(?:\\\\noindent\\s*)?)buoc\\s*[0-9IVX]+|buoc\\s*[0-9]+(?:\\.[0-9]+)?\\s*[:.]', 'gim'), full, (n, e) => A('error', 'E_BUOC', 'Không ghi "Bước 1, Bước 2…": viết thẳng lập luận, mỗi ý một đoạn.', { count: n, at: e }));
  rx(/\\appendix\b/g, full, (n, e) => A('error', 'E_APPENDIX', 'Không có phụ lục. Bằng chứng kiểm chứng nằm ở bản nháp (gs_ledger draft), không ở bài giải.', { count: n, at: e }));
  rx(vi('phu luc|quy uoc va cach doc|cach doc dau|dau kiem'), full, (n, e) => A('error', 'E_APPENDIX', 'Bỏ phụ lục, bảng quy ước, phần "cách đọc dấu kiểm". Bằng chứng nằm ở bản nháp.', { count: n, at: e }));
  rx(/\\checkmark|\\surd\b|✓|✔|✗|✘|⚠|☑/g, full, (n, e) => A('error', 'E_MARK', 'Không đặt dấu kiểm/dấu máy trong bài giải (✓ \\checkmark…): người đọc không cần.', { count: n, at: e }));
  if (/\\(?:newcommand|renewcommand|def)\s*\{?\\ok\b/.test(ctx.raw)) rx(/\\ok\b/g, full, (n, e) => A('error', 'E_MARK', 'Macro dấu kiểm \\ok đang được dùng: bỏ hẳn.', { count: n, at: e }));
  rx(vi('quy tich cung chua|cung chua goc'), solP.prose, (n, e) => { if (!allowed(opts.allow, 'cung chua', ...(opts.method ? [opts.method] : []))) A('error', 'E_CUNG_CHUA', 'Đừng viện "quỹ tích cung chứa góc" để chứng minh các điểm cùng thuộc đường tròn: dùng dấu hiệu tứ giác nội tiếp (hai góc bằng nhau cùng nhìn một đoạn, tổng hai góc đối bằng 180°).', { count: n, at: e }); });
  rx(/\\begin\{(?:lemma|theorem|proposition|claim|corollary)\*?\}/g, full, (n, e) => A('error', 'E_LEMMA', 'Không dùng khối bổ đề/định lí riêng: chứng minh một dòng ngay tại chỗ dùng.', { count: n, at: e }));
  { const lem = []; rx(vi('(?:^|\\n\\s*\\n|\\\\item\\s*(?:\\[[^\\]]*\\])?)\\s*(?:\\\\noindent\\s*)?(?:\\\\textbf\\{|\\\\emph\\{|\\\\textit\\{)?\\s*(?:bo de|lemma)\\b', 'gi'), sol, (n, e) => lem.push(...e)); if (lem.length) A('error', 'E_LEMMA', 'Không tách "Bổ đề" thành khối riêng: chứng minh một dòng ngay tại chỗ dùng.', { count: lem.length, at: lem.slice(0, 3) });
    else if (!allowed(opts.allow, 'bo de')) rx(vi('bo de|lemma'), solP.prose, (n, e) => A('warn', 'W_LEMMA', 'Có nhắc "bổ đề": nếu là bổ đề tự lập thì chứng minh gọn tại chỗ, không đặt tên.', { count: n, at: e })); }

  /* --- thiếu phần Lời giải --- */
  if (!seg.hasSolutionMark && (ctx.multi || seg.statementMark)) A('error', 'E_NO_SOLUTION', 'Không có mục "Lời giải.": sau đề bài và hình đặt \\noindent\\textbf{Lời giải.} rồi mới viết lời giải (không dùng \\section).');
  if (ctx.multi && !seg.hasStatement) A('warn', 'W_NO_STATEMENT', 'Không thấy đề của bài này (nên chép đề trước lời giải).');
  if (!sol.replace(/\s+/g, '').length) { A('error', 'E_EMPTY', 'Lời giải trống.'); return { items: 0, words: 0 }; }

  /* --- ý (enumerate) và \hfill $\blacksquare$ --- */
  const solLists = topLists(sol).filter(l => l.name === 'enumerate');
  const stmLists = topLists(stm).filter(l => l.name === 'enumerate');
  const stmParts = stmLists.length ? Math.max(...stmLists.map(l => topItems(l.body).length)) : (opts.parts || 0);
  const items = solLists.flatMap(l => topItems(l.body));
  const trimEnd = stripLayoutEnd;
  if (items.length) {
    items.forEach((t, i) => { if (!ENDING.test(trimEnd(t))) A('error', 'E_BLACKSQUARE', `Ý ${i + 1} của lời giải chưa kết thúc bằng \\hfill $\\blacksquare$ (đặt ở cuối cùng của ý, sau câu "Vậy ...").`, { at: [ex(trimEnd(t), Math.max(0, trimEnd(t).length - 60))] }); });
    const after = sol.slice(Math.max(...solLists.map(l => l.end))).replace(LAYOUT, ' ').replace(/\\end\{document\}/g, '').trim();
    if (after.replace(/\s+/g, '').length > 3) A('warn', 'W_AFTER_ENUM', 'Còn chữ sau \\end{enumerate} của lời giải: đưa vào ý cuối, để mỗi ý kết thúc bằng \\hfill $\\blacksquare$.', { at: [ex(after, 0)] });
    if (stmParts >= 2 && items.length !== stmParts) A('error', 'E_PARTS', `Đề có ${stmParts} ý nhưng lời giải có ${items.length} \\item: mỗi ý của đề một \\item, đúng thứ tự.`);
  } else {
    const body = sol.replace(/\\end\{document\}[\s\S]*$/, '').replace(SOL_WRAP, '').replace(SOL_BARE, '').trim();
    if (stmParts >= 2) A('error', 'E_PARTS', `Đề có ${stmParts} ý: lời giải phải dùng enumerate, mỗi ý một \\item (không viết "Câu 1", "a)" thành tiêu đề).`);
    if (!ENDING.test(trimEnd(body))) A('error', 'E_BLACKSQUARE', 'Lời giải chưa kết thúc bằng \\hfill $\\blacksquare$ (cuối đoạn kết luận).', { at: [ex(trimEnd(body), Math.max(0, trimEnd(body).length - 60))] });
  }
  rx(vi('^[ \\t]*(?:\\\\noindent\\s*)?(?:\\\\textbf\\{\\s*)?(?:cau|y|phan|muc)\\s+(?:[0-9]+[a-z]?|[a-z])\\s*[.:)]', 'gim'), sol, (n, e) => A('error', 'E_CAU_HEADING', 'Không viết "Câu 1.", "Ý 2:" thành tiêu đề trong lời giải: dùng enumerate, mỗi ý của đề một \\item.', { count: n, at: e }));
  if (stmLists.length && solLists.length) {
    const lab = o => ((/label\s*=\s*([^,\]]+)/.exec(o) || [])[1] || '').trim();
    const a = lab(stmLists[0].opt), b = lab(solLists[0].opt);
    if (a && b && a !== b) A('warn', 'W_LABEL', `Nhãn ý khác nhau: đề dùng "${a}" còn lời giải dùng "${b}": cho giống nhau.`);
  }

  /* --- độ dài, xuống dòng --- */
  const clean = sol.replace(/\\begin\{(?:enumerate|itemize)\}(?:\[[^\]]*\])?/g, '\n\n').replace(/\\end\{(?:enumerate|itemize)\}/g, '\n\n').replace(/\\item\b(?:\s*\[[^\]]*\])?/g, '\n\n').replace(SOL_WRAP, '\n\n');
  const paras = clean.split(/\n\s*\n/).map(p => p.trim()).filter(p => p.replace(/\\[a-zA-Z]+|[\s{}]/g, '').length > 0);
  const visLen = p => { const q = splitMath(p); return q.prose.replace(/⟦m⟧/g, '').replace(/\\[a-zA-Z]+/g, '').replace(/\s+/g, ' ').length + q.maths.reduce((s, m) => s + Math.min(m.length, 26), 0); };
  let longest = 0, longIdx = -1; paras.forEach((p, i) => { const L = visLen(p); if (L > longest) { longest = L; longIdx = i; } });
  if (longest > 1000) A('error', 'E_LONG_PARA', `Có đoạn quá dài (khoảng ${longest} ký tự hiển thị): xuống dòng sau mỗi mốc lập luận, chuỗi biến đổi dài đặt trong \\[ … \\]. Mỗi đoạn một ý, không quá khoảng 5 dòng in.`, { at: [ex(paras[longIdx], 0)] });
  else if (longest > 650) A('warn', 'W_LONG_PARA', `Có đoạn khá dài (khoảng ${longest} ký tự hiển thị): nên tách ở chỗ chuyển ý.`, { at: [ex(paras[longIdx], 0)] });
  const plainWords = t => (splitMath(t).prose.replace(/\\[a-zA-Z]+/g, ' ').match(/[\p{L}]{2,}/gu) || []).length;
  const words = plainWords(sol);
  const perItem = items.map(plainWords);
  const maxItem = perItem.length ? Math.max(...perItem) : 0;
  if (maxItem > 600 || words > 1400) A('error', 'E_TOO_LONG', `Lời giải quá dài (${words} chữ${maxItem ? `, ý dài nhất ${maxItem} chữ` : ''}): tìm cách ngắn hơn (quay lại bước khám phá), bỏ câu phòng thủ và nhắc lại.`);
  else if (maxItem > 380 || words > 900) A('warn', 'W_TOO_LONG', `Lời giải khá dài (${words} chữ${maxItem ? `, ý dài nhất ${maxItem} chữ` : ''}): mẫu chuẩn là 60 đến 200 chữ mỗi ý, ý khó nhất không quá khoảng 350.`);

  /* --- câu xét thế hình --- */
  { let total = 0; const exs = [];
    for (const re of CONFIG_RE) { re.lastIndex = 0; let m; while ((m = re.exec(solP.prose))) { total++; if (exs.length < 4) exs.push(ex(solP.prose, m.index)); if (m[0] === '') re.lastIndex++; } }
    if (total >= 3) A('error', 'E_CONFIG', `Có ${total} chỗ xét thế hình (nằm giữa, cùng/khác phía, tứ giác lồi, theo thứ tự, không suy biến…): người đọc đã nhìn hình, bỏ hết các câu này. Thế hình đã kiểm ở bản nháp; nếu bước nào dựa vào vị trí, đổi cách chứng minh (cộng góc khác, góc định hướng).`, { count: total, at: exs });
    else if (total) A('warn', 'W_CONFIG', `Có ${total} chỗ nghe như xét thế hình: xoá nếu không bắt buộc.`, { count: total, at: exs }); }
  rx(vi('nhan xet|luu y|chu y|ghi chu|nhan manh|remark'), solP.prose, (n, e) => A('warn', 'W_REMARK', 'Lời giải không cần nhận xét/lưu ý/ghi chú: bỏ, hoặc ghi vào bản nháp (gs_ledger note).', { count: n, at: e }));
  rx(vi('cach (?:2|hai|khac|thu hai)\\b'), solP.prose, (n, e) => A('info', 'I_ALT', 'Có "cách khác": chỉ giữ một cách đẹp nhất, trừ khi thầy yêu cầu nhiều cách.', { count: n, at: e }));
  rx(ENGLISH_RE, solP.prose, (n, e) => A('warn', 'W_ENGLISH', 'Còn chữ tiếng Anh (Proof, Hence, Thus…): viết tiếng Việt.', { count: n, at: e }));

  /* --- ẩn phụ Hy Lạp --- */
  { const solRaw = sol; const names = ['alpha', 'beta', 'gamma', 'delta', 'varphi'];
    const aliases = [];
    for (const g of names) {
      const def = new RegExp('\\\\' + g + '\\s*=\\s*\\\\(?:goc|widehat|angle|hat)\\s*\\{?\\s*[A-Z]{3}\\s*\\}?', 'g');
      if (def.test(solRaw)) aliases.push(g);
    }
    const uses = g => (solRaw.match(new RegExp('\\\\' + g + '(?![A-Za-z])', 'g')) || []).length;
    const defined = names.filter(g => new RegExp('(?:Đặt|Gọi|Kí hiệu|Ký hiệu)[^.]{0,30}\\\\' + g + '(?![A-Za-z])', 'i').test(solRaw) || aliases.includes(g));
    if (!allowed(opts.allow, 'an phu', 'alpha', 'greek', 'bien phu')) {
      if (aliases.length >= 3) A('error', 'E_GREEK', `Ẩn phụ ${aliases.map(g => '\\' + g).join(', ')} chỉ đặt tên cho các góc đã có tên ngắn (\\goc{BAC}…): bỏ, viết thẳng góc như mẫu chuẩn.`);
      else if (aliases.length) A('warn', 'W_GREEK', `Ẩn phụ ${aliases.map(g => '\\' + g).join(', ')} chỉ đổi tên một góc đã có tên ngắn: nên viết thẳng \\goc{...}; chỉ giữ ẩn phụ khi nó rút gọn một biểu thức dài lặp từ bốn lần.`);
      else for (const g of defined) if (uses(g) < 4) A('warn', 'W_GREEK', `Ẩn phụ \\${g} được đặt nhưng chỉ dùng ${uses(g)} lần: bỏ.`);
    } }

  /* --- điểm phụ: điểm được "Gọi/Lấy/Kẻ/Dựng ... $X$ là ..." mà đề không có --- */
  { const stmLetters = new Set(); for (const t of stmP.maths) for (const m of t.matchAll(/[A-Z][0-9]?(?![a-z])/g)) stmLetters.add(m[0]);
    for (const m of stm.matchAll(/\b[A-Z][0-9]?\b/g)) stmLetters.add(m[0]);
    const aux = new Set();
    const re = vi('(?:goi them|goi|lay them|lay|ke them|ke|dung them|dung|ve them|ve|dat)\\b[^$.]{0,48}?\\$\\s*([A-Z][0-9\']?(?:\\s*,\\s*[A-Z][0-9\']?)*)\\s*\\$\\s*(?:la|lan luot|sao cho|thuoc|bat ky|doi xung|tren)', 'gi');
    let m; while ((m = re.exec(sol))) for (const t of m[1].split(',')) { const L = t.trim(); if (L && !stmLetters.has(L)) aux.add(L); }
    const list = [...aux], cap = stm.replace(/\s+/g, '').length ? 5 : 7;          // không có đề trong văn bản: dễ đếm nhầm điểm của đề, nới ngưỡng
    if (list.length >= cap) A('error', 'E_AUX', `Đặt thêm ${list.length} điểm phụ (${list.join(', ')}): quá nhiều, là dấu hiệu chưa tìm ra cách hay. Giữ tối đa một đến hai điểm phụ tự nhiên.`);
    else if (list.length >= 3) A('warn', 'W_AUX', `Đặt thêm ${list.length} điểm phụ (${list.join(', ')}): thử tìm cách ít điểm phụ hơn.${stm.replace(/\s+/g, '').length ? '' : ' (Văn bản không có đề nên có thể đếm nhầm điểm của đề; truyền statement để đếm chính xác.)'}`);
    ctx.stats.aux = list; }

  /* --- kiến thức vượt cấp --- */
  { const lvl = [];
    const okMethod = name => opts.method && fold(opts.method).includes(fold(name));
    const bad = (list, level) => { for (const [re, name] of list) if (re.test(sol) && !allowed(opts.allow, name) && !okMethod(name)) lvl.push([name, level]); };
    bad(ADV2, 2); bad(ADV3, 3);
    if (/\\(?:vec|overrightarrow)\b/.test(sol) && !allowed(opts.allow, 'vectơ') && !okMethod('vectơ')) lvl.push(['vectơ', 3]);
    const names = [...new Set(lvl.map(x => x[0]))];
    if (names.length) A(opts.grade === 'thpt' ? 'warn' : 'error', 'E_ADVANCED', `Dùng kiến thức vượt cấp THCS mà thầy chưa cho phép: ${names.join(', ')}. Tìm cách sơ cấp (góc, đồng dạng, đường trung bình, phương tích...); nếu thầy đã cho phép thì gọi lại với allow=["…"].`);
    if (/\\(?:sin|cos|tan|cot)\b/.test(sol) && !allowed(opts.allow, 'lượng giác', 'sin', 'cos') && !(opts.method && /luong giac|sin|cos|tan/.test(fold(opts.method)))) A('warn', 'W_TRIG', 'Có tỉ số lượng giác (\\sin, \\cos…): chỉ giữ nếu không có cách đồng dạng/góc ngắn hơn.'); }

  /* --- chuỗi tỉ số --- */
  { const per = items.length ? items.map(t => (t.match(/\\[dt]?frac\b/g) || []).length) : [(sol.match(/\\[dt]?frac\b/g) || []).length];
    const tot = per.reduce((a, b) => a + b, 0);
    if (Math.max(...per) > 8 || tot > 14) A('warn', 'W_FRAC', `Nhiều phân số/tỉ số (${tot}): chuỗi biến đổi tỉ số liên tiếp thường là dấu hiệu chưa có cách hay; thử cộng góc, tam giác đồng dạng, đường trung bình trước.`);
    ctx.stats.fracs = tot; }

  /* --- phương pháp thầy yêu cầu --- */
  if (opts.method) {
    const need = String(opts.method).split(/[;|\n]+/).map(x => x.trim()).filter(Boolean);
    const foldedSol = fold(solP.prose + ' ' + solP.maths.join(' '));
    for (const k of need) {
      const fk = fold(k), ts = METHOD_TESTS.filter(([name]) => name.test(fk));
      const either = /(?:^|\s)(?:hoac|hay)(?:\s|$)|\//.test(fk);                  // "phương tích hoặc đồng dạng": một trong hai là đủ
      if (!ts.length) {                                                              // phương pháp lạ: không có mẫu để kiểm chắc → chỉ nhắc, không bắt lỗi
        if (!foldedSol.includes(fk)) A('warn', 'W_METHOD', `Thầy yêu cầu phương pháp "${k}": máy không có mẫu để tự kiểm tên này. Tự rà lại lời giải có dùng đúng phương pháp đó không (và để tên của nó xuất hiện trong lời giải nếu hợp lí).`);
        continue;
      }
      const hit = ts.map(([, re]) => re.test(sol)), found = either ? hit.some(Boolean) : hit.every(Boolean);
      if (!found) A('error', 'E_METHOD', `Thầy yêu cầu phương pháp "${k}" nhưng lời giải không nhắc tới ${either ? 'phương pháp nào trong đó' : 'nó'}. Giải đúng bằng phương pháp đó và để tên quen thuộc của nó xuất hiện trong lời giải (ví dụ "theo phương tích của điểm A đối với đường tròn …").`);
    }
  }
  ctx.stats.words += words; ctx.stats.longest = Math.max(ctx.stats.longest, longest); ctx.stats.paragraphs += paras.length;
  return { items: items.length, words, parts: stmParts };
}

/* ---------- LaTeX: cân bằng và gói ---------- */
function auditLatex(text, ctx) {
  const { add } = ctx;
  const t = removeTikz(text);
  const envs = []; const re = /\\(begin|end)\{([A-Za-z*]+)\}/g; let m;
  while ((m = re.exec(t))) {
    if (m[1] === 'begin') envs.push({ n: m[2], at: m.index });
    else { const top = envs.pop(); if (!top) { add('error', 'E_LATEX', `\\end{${m[2]}} không có \\begin tương ứng.`, { at: [ex(t, m.index)] }); return; } if (top.n !== m[2]) { add('error', 'E_LATEX', `Môi trường không khớp: \\begin{${top.n}} đóng bằng \\end{${m[2]}}.`, { at: [ex(t, top.at)] }); return; } }
  }
  if (envs.length) add('error', 'E_LATEX', `Thiếu \\end{${envs[envs.length - 1].n}}.`, { at: [ex(t, envs[envs.length - 1].at)] });
  { const u = t.replace(/\\\\/g, '').replace(/\\[{}]/g, ''); let d = 0, neg = false; for (const ch of u) { if (ch === '{') d++; else if (ch === '}') { d--; if (d < 0) neg = true; } } if (d !== 0 || neg) add('error', 'E_LATEX', `Ngoặc { } không cân (${d > 0 ? 'thiếu ' + d + ' dấu }' : 'thừa ' + (-d) + ' dấu }'}).`); }
  const left = (t.match(/\\left\b/g) || []).length, right = (t.match(/\\right\b/g) || []).length;
  if (left !== right) add('error', 'E_LATEX', `\\left và \\right không cân (${left} và ${right}).`);
  const sp = splitMath(t); if (sp.bad) add('error', 'E_LATEX', 'Có công thức không đóng ($, $$, \\[ hoặc \\( thiếu cặp): kiểm lại dấu $ lẻ.');
  if (/\$\s*\$/.test(t.replace(/\$\$/g, ''))) add('warn', 'W_LATEX', 'Có cặp $ $ trống.');
}
function auditPackages(raw, ctx) {
  if (!/\\documentclass/.test(raw)) return;
  const has = p => new RegExp('\\\\usepackage(?:\\[[^\\]]*\\])?\\{[^}]*\\b' + p + '\\b[^}]*\\}').test(raw);
  const body = removeTikz(raw.slice(raw.search(/\\begin\{document\}/) + 1));
  const need = (cond, pkg, why) => { if (cond && !pkg.some(has)) ctx.add('error', 'E_PACKAGE', `Thiếu \\usepackage{${pkg[0]}} (${why}): file sẽ không biên dịch được.`); };
  need(/label\s*=/.test(body), ['enumitem'], 'dùng enumerate [label=…]');
  need(/\\blacksquare/.test(body), ['amssymb', 'amsfonts', 'unicode-math'], 'dùng \\blacksquare');
  need(/\\[dt]frac|\\begin\{(?:align|gather|multline|cases)/.test(body), ['amsmath', 'mathtools'], 'dùng \\dfrac hoặc align/cases');
  need(/\\begin\{tikzpicture\}/.test(raw), ['tikz', 'pgf'], 'có hình TikZ');
  if (/\\goc\b/.test(body) && !/\\(?:newcommand|renewcommand|providecommand|DeclareMathOperator)\s*\{?\\goc\b|\\def\s*\\goc\b/.test(raw)) ctx.add('error', 'E_PACKAGE', 'Dùng \\goc{...} nhưng chưa định nghĩa: thêm \\newcommand{\\goc}[1]{\\widehat{#1}} vào phần đầu file (như mẫu chuẩn).');
}

/* ---------- vào chính ---------- */
export function auditText(input, o = {}) {
  const opts = { bai: o.bai || null, statement: o.statement ? String(o.statement) : '', method: o.method ? String(o.method) : '', allow: Array.isArray(o.allow) ? o.allow.map(String) : (o.allow ? String(o.allow).split(/[;,|]+/).map(s => s.trim()).filter(Boolean) : []), grade: o.grade === 'thpt' ? 'thpt' : 'thcs', parts: Number.isInteger(o.parts) ? o.parts : 0 };
  const raw = String(input == null ? '' : input).normalize('NFC').replace(/\r\n?/g, '\n');
  const errors = [], warnings = [], info = [], groups = new Map();
  const add = (level, code, msg, x = {}) => {
    const key = level + '|' + code + '|' + (x.bai || '') + '|' + (code === 'E_BLACKSQUARE' || code === 'E_LATEX' || code === 'E_METHOD' || code === 'W_GREEK' ? msg : '');
    const lst = level === 'error' ? errors : level === 'warn' ? warnings : info;
    const g = groups.get(key);
    if (g) { g.count = (g.count || 1) + (x.count || 1); if (x.at && g.at && g.at.length < 3) g.at.push(...x.at.slice(0, 3 - g.at.length)); return; }
    const e = { code, ...(x.bai ? { bai: x.bai } : {}), msg, ...(x.count > 1 ? { count: x.count } : {}), ...(x.at && x.at.length ? { at: x.at.slice(0, 3) } : {}) };
    groups.set(key, e); lst.push(e);
  };
  const ctx = { add, opts, raw, multi: false, stats: { words: 0, longest: 0, paragraphs: 0, aux: [], fracs: 0 } };

  if (!raw.replace(/\s+/g, '').length) { add('error', 'E_EMPTY', 'Văn bản trống.'); return { verdict: 'CẦN SỬA', errors, warnings, info, stats: {}, problems: [] }; }
  const noComment = stripComments(raw);
  auditPackages(noComment, ctx);
  let bodyStart = noComment.search(/\\begin\{document\}/);
  let body = bodyStart >= 0 ? noComment.slice(bodyStart + '\\begin{document}'.length) : noComment;
  body = body.replace(/\\end\{document\}[\s\S]*$/, '');
  const hasTikz = /\\begin\{tikzpicture\}/.test(body);
  body = removeTikz(body);
  auditLatex(noComment.replace(/\\begin\{document\}|\\end\{document\}/g, ''), ctx);   // cân bằng tính trên cả file (đã bỏ TikZ)

  for (const re of ENGINE_RE) { re.lastIndex = 0; let n = 0, m2; const at = []; const src = removeTikz(noComment); while ((m2 = re.exec(src))) { n++; if (at.length < 3) at.push(ex(src, m2.index)); if (m2[0] === '') re.lastIndex++; } if (n) add('error', 'E_ENGINE', 'Văn bản nhắc tới máy kiểm chứng (GSFacts, Geometry Studio, "đã kiểm chứng"…): xoá. Điều đó nói với thầy trong khung chat, còn bằng chứng nằm ở bản nháp do máy tự ghi.', { count: n, at }); }

  /* tách bài */
  const heads = []; HEADER.lastIndex = 0; let m;
  while ((m = HEADER.exec(body))) heads.push({ at: m.index, end: m.index + m[0].length, label: (m[1][0].toUpperCase() + m[1].slice(1).toLowerCase()) + ' ' + m[2].trim() });
  const rawSegs = [];
  if (!heads.length) rawSegs.push({ label: opts.bai, text: body });
  else for (let i = 0; i < heads.length; i++) rawSegs.push({ label: heads[i].label, text: body.slice(heads[i].end, i + 1 < heads.length ? heads[i + 1].at : body.length) });
  let front = heads.length ? body.slice(0, heads[0].at) : '';
  const solMark = t => { const a = SOL_WRAP.exec(t), b = SOL_BARE.exec(t); SOL_WRAP.lastIndex = 0; SOL_BARE.lastIndex = 0; const cand = [a, b].filter(Boolean).sort((x, y) => x.index - y.index); return cand[0] || null; };
  if (heads.length && solMark(front)) { rawSegs.unshift({ label: opts.bai, text: front }); front = ''; }   // lời giải bắt đầu trước tiêu đề đầu tiên: phần đầu là một bài không nhãn
  const segs = [];
  for (const s of rawSegs) {
    const mk = solMark(s.text);
    if (!mk && segs.length && heads.length && segs[segs.length - 1].hasSolutionMark) {      // "Câu 2" nằm trong lời giải bài trước
      const prev = segs[segs.length - 1]; add('error', 'E_CAU_HEADING', `Tiêu đề "${s.label}" nằm trong lời giải của ${prev.label || 'bài trước'}: không viết "Câu k" thành tiêu đề, dùng enumerate (mỗi ý một \\item).`, { bai: prev.label });
      prev.solution += '\n' + s.text; prev.text += '\n' + s.text; continue;
    }
    const sm = STMT_MARK.exec(s.text);
    let statement = '', solution = '';
    if (mk) { statement = s.text.slice(0, mk.index); solution = s.text.slice(mk.index); }
    else if (sm) {                                      // có "Đề bài" mà không có "Lời giải": đề = tới hết danh sách đầu (hoặc đoạn đầu), còn lại coi là lời giải
      const from = sm.index + sm[0].length, after = s.text.slice(from), L = topLists(after)[0];
      let cut = L && after.slice(0, L.start).replace(/\s+/g, '').length < 500 ? L.end : (() => { const k = after.search(/\n\s*\n/); return k < 0 ? after.length : k; })();
      statement = s.text.slice(0, from + cut); solution = s.text.slice(from + cut);
    } else solution = s.text;
    segs.push({ label: s.label, text: s.text, hasSolutionMark: !!mk, statementMark: !!sm, hasStatement: statement.replace(/\s+/g, '').length > 20, statement, solution });
  }
  ctx.multi = heads.length > 0;
  const problems = [];
  for (const s of segs) {
    const pk = s.label ? probKey(s.label) : (opts.bai ? probKey(opts.bai) : null);
    const extra = (typeof o.per === 'function' && pk ? o.per(pk) : null) || {};          // yêu cầu riêng của bài này (sổ kế hoạch): phương pháp, được phép dùng, số ý
    ctx.opts = { ...opts, method: [opts.method, extra.method].filter(Boolean).join(' ; '), allow: [...opts.allow, ...(Array.isArray(extra.allow) ? extra.allow.map(String) : [])], parts: Number.isInteger(extra.parts) && extra.parts > 0 ? extra.parts : opts.parts };
    const r = auditSegment(s, ctx);
    ctx.opts = opts;
    problems.push({ label: s.label, key: s.label ? probKey(s.label) : (opts.bai ? probKey(opts.bai) : null), parts: r.parts || 0, items: r.items, words: r.words, hasSolution: s.hasSolutionMark || !!s.solution.trim(), hasStatement: s.hasStatement, solutionText: s.solution.trim() });
  }
  if (!hasTikz && /\\documentclass/.test(noComment) && ctx.multi === false) add('info', 'I_NO_FIGURE', 'Trong file chưa có hình TikZ (mẫu chuẩn có hình ngay sau đề bài).');
  if (front && /\\(?:sub)*section\*?\s*\{/.test(front)) add('error', 'E_SECTION', 'Không dùng \\section cho tiêu đề: một dòng \\begin{center}\\textbf{\\large …}\\end{center} là đủ.');

  const stats = { problems: problems.length, ...ctx.stats };
  const verdict = errors.length ? 'CẦN SỬA' : 'ĐẠT';
  return { verdict, errors, warnings, info, stats, problems };
}
