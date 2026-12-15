/* test_audit.mjs — bộ kiểm lỗi trình bày (src/lint.js). Chạy:  node test/test_audit.mjs
 * Chuẩn: lời giải Bài IV thầy đã duyệt (fixtures/mau_bai_IV.tex) PHẢI đạt, không một cảnh báo;
 *        bản dài dòng cũ (fixtures/bai_IV_dai_dong.tex) PHẢI bị bắt hầu hết lỗi thầy đã chê.
 * Rồi cố ý làm hỏng bản chuẩn từng kiểu một: máy phải bắt đúng mã lỗi, và không bắt nhầm khi viết đúng. */
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { auditText, fold, labelKey, probKey, vi, splitMath, topLists, topItems } from '../src/lint.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const rd = rel => fs.readFileSync(path.join(here, rel), 'utf8');
const GOLD = rd('fixtures/mau_bai_IV.tex'), VERB = rd('fixtures/bai_IV_dai_dong.tex'), KHUNG = rd('../skill/giai-hinh-hoc/assets/khung_nhieu_bai.tex');

let n = 0, bad = 0;
const ok = (c, m) => { n++; if (!c) { bad++; console.log('  ✗', m); } else console.log('  ✓', m); };
const sec = s => console.log('--- ' + s);
const codes = (r, lvl = 'errors') => r[lvl].map(e => e.code);
const has = (r, c, lvl = 'errors') => codes(r, lvl).includes(c);
const run = (t, o = { bai: 'Bài IV' }) => auditText(t, o);
const mut = (t, from, to) => { if (!t.includes(from)) throw new Error('mẫu không có đoạn: ' + from.slice(0, 50)); return t.replace(from, to); };
const AFTER_SOL = '\\noindent\\textbf{Lời giải.}';
const solOnly = GOLD.slice(GOLD.indexOf(AFTER_SOL)).replace('\\end{document}', '');

sec('1. Chuẩn và bản dài dòng');
let r = run(GOLD);
ok(r.verdict === 'ĐẠT' && r.errors.length === 0 && r.warnings.length === 0, `mẫu chuẩn Bài IV: ĐẠT, 0 lỗi, 0 cảnh báo (${r.errors.length} lỗi, ${r.warnings.length} cảnh báo)`);
ok(r.problems.length === 1 && r.problems[0].parts === 3 && r.problems[0].items === 3 && r.problems[0].key === 'iv', 'nhận ra 1 bài, đề 3 ý, lời giải 3 ý, khoá "iv"');
ok(r.problems[0].solutionText.startsWith('\\textbf{Lời giải.}') && !/tikzpicture/.test(r.problems[0].solutionText) && /\\goc\{BFC\}/.test(r.problems[0].solutionText), 'solutionText bắt đầu từ "Lời giải." và đã bỏ mã TikZ');
r = run(VERB);
const need = ['E_SECTION', 'E_CAPTION', 'E_BUOC', 'E_APPENDIX', 'E_MARK', 'E_ENGINE', 'E_CUNG_CHUA', 'E_NO_SOLUTION', 'E_CONFIG', 'E_GREEK', 'E_BLACKSQUARE', 'E_PARTS'];
ok(r.verdict === 'CẦN SỬA' && need.every(c => has(r, c)), 'bản dài dòng: CẦN SỬA và có đủ ' + need.join(' ') + (need.filter(c => !has(r, c)).length ? ' — THIẾU ' + need.filter(c => !has(r, c)).join(',') : ''));
ok(r.errors.length >= 12, 'bản dài dòng: ít nhất 12 nhóm lỗi (' + r.errors.length + ')');
r = run(KHUNG, {});
ok(r.verdict === 'ĐẠT' && r.problems.length === 2 && r.problems[0].label === 'Bài 1' && r.problems[1].label === 'Bài 2' && r.problems[1].parts === 2 && r.problems[1].items === 2, 'khung nhiều bài: ĐẠT, 2 bài (Bài 1, Bài 2), bài 2 có 2 ý ' + JSON.stringify(r.errors.map(e => e.code + ':' + e.msg.slice(0, 50))));

sec('2. Làm hỏng bản chuẩn từng kiểu');
const firstBlack = GOLD.indexOf('\\hfill $\\blacksquare$');
r = run(GOLD.slice(0, firstBlack) + GOLD.slice(firstBlack + '\\hfill $\\blacksquare$'.length));
ok(has(r, 'E_BLACKSQUARE') && r.errors.filter(e => e.code === 'E_BLACKSQUARE').length === 1 && /Ý 1/.test(r.errors[0].msg), 'bỏ blacksquare ở ý 1: đúng một lỗi nói rõ "Ý 1"');
r = run(mut(GOLD, '\\hfill $\\blacksquare$', '\\hfill\\ensuremath{\\blacksquare}'));
ok(r.verdict === 'ĐẠT', 'chấp nhận \\hfill\\ensuremath{\\blacksquare}');
r = run(mut(GOLD, AFTER_SOL, '\\section*{Câu 1}\n' + AFTER_SOL)); ok(has(r, 'E_SECTION'), '\\section thêm vào: E_SECTION');
r = run(mut(GOLD, '\\begin{center}', '\\begin{center}\\captionof{figure}{Hình 1}')); ok(has(r, 'E_CAPTION'), 'chú thích hình: E_CAPTION');
r = run(mut(GOLD, 'Vì $\\goc{BFC}', '\\textbf{Bước 1.} Vì $\\goc{BFC}')); ok(has(r, 'E_BUOC'), '"Bước 1." chữ đậm: E_BUOC');
r = run(mut(GOLD, 'Ta có $\\goc{EDF}', 'Bước 2: ta có $\\goc{EDF}')); ok(has(r, 'E_BUOC'), '"Bước 2:" giữa dòng: E_BUOC');
r = run(mut(GOLD, 'nên $E,F$ nằm', 'nên $E,F$ ✓ nằm')); ok(has(r, 'E_MARK'), 'dấu ✓: E_MARK');
r = run(mut(GOLD, 'nên $E,F$ nằm', 'nên $E,F$ $\\checkmark$ nằm')); ok(has(r, 'E_MARK'), '\\checkmark: E_MARK');
r = run(mut(GOLD, 'nên $E,F$ nằm', 'nên $E,F$ (đã được kiểm chứng bằng GSFacts) nằm')); ok(has(r, 'E_ENGINE'), 'nhắc GSFacts / đã kiểm chứng: E_ENGINE');
r = run(mut(GOLD, '\\begin{document}', '\\begin{document}\n% Geometry Studio ghi chú riêng\n')); ok(r.verdict === 'ĐẠT', 'GSFacts/Geometry Studio trong dòng chú thích % không bị bắt');
r = run(mut(GOLD, 'Gọi $M$ là giao điểm của $HI$ và $KP$.', 'Gọi $M$ là giao điểm của $HI$ và $KP$ (kiểm bằng máy: ALL_VERIFIED).')); ok(has(r, 'E_ENGINE'), 'ALL_VERIFIED trong bài: E_ENGINE');

sec('3. Xét thế hình, bổ đề, ẩn phụ, điểm phụ, kiến thức cao');
r = run(mut(GOLD, 'Ta có $\\goc{EDF}=\\goc{ADF}', 'Vì $F$ nằm giữa $A$ và $B$, $E,F$ cùng phía với $AD$ nên tứ giác lồi, ta có $\\goc{EDF}=\\goc{ADF}'));
ok(has(r, 'E_CONFIG'), 'ba câu xét thế hình (nằm giữa, cùng phía, tứ giác lồi): E_CONFIG');
r = run(mut(GOLD, 'Ta có $\\goc{EDF}=\\goc{ADF}', 'Vì $F$ nằm giữa $A$ và $B$ nên ta có $\\goc{EDF}=\\goc{ADF}'));
ok(r.verdict === 'ĐẠT' && has(r, 'W_CONFIG', 'warnings'), 'một câu xét thế hình: chỉ cảnh báo, vẫn ĐẠT');
r = run(mut(GOLD, 'Ta có $\\goc{EDF}=\\goc{ADF}', 'Theo quỹ tích cung chứa góc, ta có $\\goc{EDF}=\\goc{ADF}')); ok(has(r, 'E_CUNG_CHUA'), '"quỹ tích cung chứa góc": E_CUNG_CHUA');
r = run(mut(GOLD, 'Ta có $\\goc{EDF}=\\goc{ADF}', 'Theo quỹ tích cung chứa góc, ta có $\\goc{EDF}=\\goc{ADF}'), { bai: 'Bài IV', allow: ['cung chứa góc'] }); ok(!has(r, 'E_CUNG_CHUA'), 'thầy cho phép cung chứa góc: không bắt');
r = run(mut(GOLD, '  \\item Gọi $M$', '  \\item \\textbf{Bổ đề 1.} Tam giác nào đó có tính chất nào đó. Gọi $M$')); ok(has(r, 'E_LEMMA'), 'khối "Bổ đề 1.": E_LEMMA');
r = run(mut(GOLD, 'Ta có $\\goc{EDF}=\\goc{ADF}', 'Theo bổ đề quen thuộc, ta có $\\goc{EDF}=\\goc{ADF}')); ok(!has(r, 'E_LEMMA') && has(r, 'W_LEMMA', 'warnings') && r.verdict === 'ĐẠT', 'nhắc "bổ đề" giữa câu: chỉ cảnh báo');
const alias = mut(GOLD, '  \\item Gọi $M$ là giao điểm của $HI$ và $KP$.', '  \\item Đặt $\\alpha=\\goc{BAC}$, $\\beta=\\goc{ABC}$, $\\gamma=\\goc{ACB}$. Gọi $M$ là giao điểm của $HI$ và $KP$.');
r = run(alias); ok(has(r, 'E_GREEK'), 'đặt α β γ = ba góc có tên ngắn: E_GREEK');
r = run(alias, { bai: 'Bài IV', allow: ['ẩn phụ'] }); ok(!has(r, 'E_GREEK') && !has(r, 'W_GREEK', 'warnings'), 'thầy cho phép ẩn phụ: không bắt');
r = run(mut(GOLD, '  \\item Gọi $M$ là giao điểm của $HI$ và $KP$.', '  \\item Đặt $\\alpha=\\goc{BAC}$. Gọi $M$ là giao điểm của $HI$ và $KP$.')); ok(!has(r, 'E_GREEK') && has(r, 'W_GREEK', 'warnings'), 'chỉ một ẩn phụ vô ích: cảnh báo, chưa phải lỗi');
const aux = n => mut(GOLD, 'Gọi $M$ là giao điểm của $HI$ và $KP$.', 'Gọi $M$ là giao điểm của $HI$ và $KP$. ' + ['X1', 'X2', 'X3', 'X4', 'X5', 'X6'].slice(0, n).map(x => `Gọi $${x[0]}$ là trung điểm của $AB$.`).join(' '));
r = run(mut(GOLD, 'Gọi $M$ là giao điểm của $HI$ và $KP$.', 'Gọi $M$ là giao điểm của $HI$ và $KP$. Gọi $N$ là trung điểm của $AB$. Gọi $R$ là trung điểm của $AC$. Gọi $S$ là trung điểm của $BC$.'));
ok(!has(r, 'E_AUX') && has(r, 'W_AUX', 'warnings'), 'bốn điểm phụ (M, N, R, S): cảnh báo');
r = run(mut(GOLD, 'Gọi $M$ là giao điểm của $HI$ và $KP$.', 'Gọi $M$ là giao điểm của $HI$ và $KP$. Gọi $N$ là trung điểm của $AB$. Gọi $R$ là trung điểm của $AC$. Gọi $S$ là trung điểm của $BC$. Gọi $T$ là trung điểm của $EF$. Gọi $U$ là trung điểm của $DF$.'));
ok(has(r, 'E_AUX'), 'sáu điểm phụ: E_AUX');
r = run(mut(GOLD, 'Gọi $M$ là giao điểm của $HI$ và $KP$.', 'Gọi $M$ là giao điểm của $HI$ và $KP$. Gọi $I$ là trung điểm của $BC$. Gọi $K$ là giao điểm của $DF$ và $BH$. Gọi $L$ là điểm đối xứng với $K$ qua $H$.'));
ok(!has(r, 'E_AUX') && !has(r, 'W_AUX', 'warnings'), 'nhắc lại điểm đã có trong đề (I, K, L): không tính là điểm phụ');
r = run(mut(GOLD, 'Ta có $\\goc{EDF}=\\goc{ADF}', 'Theo định lí Ceva, ta có $\\goc{EDF}=\\goc{ADF}')); ok(has(r, 'E_ADVANCED'), 'Ceva khi chưa cho phép: E_ADVANCED');
r = run(mut(GOLD, 'Ta có $\\goc{EDF}=\\goc{ADF}', 'Theo định lí Ceva, ta có $\\goc{EDF}=\\goc{ADF}'), { bai: 'Bài IV', allow: ['Ceva'] }); ok(!has(r, 'E_ADVANCED'), 'thầy cho phép Ceva: không bắt');
r = run(mut(GOLD, 'Ta có $\\goc{EDF}=\\goc{ADF}', 'Theo định lí Ceva, ta có $\\goc{EDF}=\\goc{ADF}'), { bai: 'Bài IV', method: 'Ceva' }); ok(!has(r, 'E_ADVANCED') && !has(r, 'E_METHOD'), 'thầy yêu cầu phương pháp Ceva và bài có Ceva: đạt');
r = run(mut(GOLD, 'Ta có $\\goc{EDF}=\\goc{ADF}', 'Dùng tọa độ, ta có $\\goc{EDF}=\\goc{ADF}'), { bai: 'Bài IV', grade: 'thpt' }); ok(!has(r, 'E_ADVANCED') && has(r, 'E_ADVANCED', 'warnings'), 'cấp THPT: kiến thức cao chỉ cảnh báo');
r = run(mut(GOLD, 'Vì $\\goc{AFC}=\\goc{ADC}=90^\\circ$ nên', 'Vì từ $\\goc{AFC}=\\goc{ADC}=90^\\circ$ nên')); ok(!has(r, 'E_ADVANCED'), '"vì từ" không bị nhầm với "vị tự" (đã gấp dấu)');
r = run(mut(GOLD, 'Ta có $\\goc{EDF}=\\goc{ADF}', 'Ta có $\\sin\\goc{B}=\\dfrac12$ và $\\goc{EDF}=\\goc{ADF}')); ok(r.verdict === 'ĐẠT' && has(r, 'W_TRIG', 'warnings'), 'dùng \\sin: chỉ cảnh báo');

sec('4. Cấu trúc: ý, độ dài, xuống dòng');
r = run(mut(GOLD, '\\end{enumerate}\n\n\\begin{center}', '  \\item Ý thứ tư của đề.\n\\end{enumerate}\n\n\\begin{center}'));
ok(has(r, 'E_PARTS') && /4 ý/.test(r.errors.find(e => e.code === 'E_PARTS').msg), 'đề 4 ý mà lời giải 3 \\item: E_PARTS');
const noEnum = (() => { const i = GOLD.indexOf(AFTER_SOL); let tail = GOLD.slice(i); tail = tail.replace(/\\begin\{enumerate\}[^\n]*\n/, '').replace(/\n\\end\{enumerate\}/, '').replace(/\\item /g, ''); return GOLD.slice(0, i) + tail; })();
r = run(noEnum); ok(has(r, 'E_PARTS'), 'đề 3 ý mà lời giải không dùng enumerate: E_PARTS');
r = run(mut(GOLD, '  \\item Gọi $M$', '  \\item[(b)] Gọi $M$')); ok(r.verdict === 'ĐẠT', '\\item[nhãn] vẫn được đếm là một ý');
r = run(mut(GOLD, '\\hfill $\\blacksquare$\n\n  \\item Gọi $M$', '  \\hfill $\\blacksquare$   \n\n  \\item Gọi $M$'));
ok(r.verdict === 'ĐẠT', 'khoảng trắng thừa quanh \\hfill $\\blacksquare$ không làm mất nhận diện');
const longPara = 'Ta có ' + Array.from({ length: 40 }, (_, i) => `góc $\\goc{A${i % 9 + 1}BC}$ bằng góc $\\goc{DEF}$ nên cạnh tương ứng bằng nhau`).join(', ') + '.';
r = run(mut(GOLD, 'Ta có $\\goc{EDF}=\\goc{ADF}', longPara + ' Ta có $\\goc{EDF}=\\goc{ADF}')); ok(has(r, 'E_LONG_PARA'), 'đoạn dài hơn 1000 ký tự: E_LONG_PARA');
const midPara = 'Ta có ' + 'góc bằng góc nên cạnh tương ứng bằng nhau, '.repeat(17) + 'xong.';
r = run(mut(GOLD, 'Ta có $\\goc{EDF}=\\goc{ADF}', midPara + ' Ta có $\\goc{EDF}=\\goc{ADF}')); ok(r.verdict === 'ĐẠT' && has(r, 'W_LONG_PARA', 'warnings'), 'đoạn khá dài (khoảng 750 ký tự): chỉ cảnh báo, vẫn ĐẠT');
r = run(mut(GOLD, 'label=\\arabic*),leftmargin=*,topsep=2pt,itemsep=4pt', 'label=(\\alph*),leftmargin=*,topsep=2pt,itemsep=4pt')); ok(has(r, 'W_LABEL', 'warnings'), 'nhãn ý đề khác lời giải: W_LABEL');
r = run(mut(GOLD, '\\hfill $\\blacksquare$\n\n  \\item Gọi $M$', '\\hfill $\\blacksquare$\n\n\\textbf{Câu 2.}\n  \\item Gọi $M$')); ok(has(r, 'E_CAU_HEADING'), '"Câu 2." làm tiêu đề trong lời giải: E_CAU_HEADING');

sec('5. LaTeX biên dịch được');
r = run(mut(GOLD, 'Vì $\\goc{BFC}=\\goc{BEC}=90^\\circ$ nên', 'Vì $\\goc{BFC}=\\goc{BEC}=90^\\circ nên')); ok(has(r, 'E_LATEX'), 'thiếu một dấu $: E_LATEX');
r = run(mut(GOLD, '\\end{enumerate}\n\n\\begin{center}', '\\end{itemize}\n\n\\begin{center}')); ok(has(r, 'E_LATEX'), 'đóng sai môi trường: E_LATEX');
r = run(mut(GOLD, '$\\goc{EIF}=2\\goc{EBF}', '$\\goc{EIF}=2\\goc{EBF')); ok(has(r, 'E_LATEX'), 'thiếu dấu } trong công thức: E_LATEX');
r = run(mut(GOLD, '\\newcommand{\\goc}[1]{\\widehat{#1}}', '')); ok(has(r, 'E_PACKAGE'), 'dùng \\goc mà không định nghĩa: E_PACKAGE');
r = run(mut(GOLD, '\\usepackage{enumitem}', '')); ok(has(r, 'E_PACKAGE'), 'dùng [label=…] mà thiếu enumitem: E_PACKAGE');
r = run(mut(GOLD, '\\usepackage{amsmath,amssymb}', '\\usepackage{amsmath}')); ok(has(r, 'E_PACKAGE'), 'dùng \\blacksquare mà thiếu amssymb: E_PACKAGE');
r = run(mut(GOLD, 'Ta có $\\goc{EDF}=\\goc{ADF}', 'Ta có $\\left(\\goc{EDF}=\\goc{ADF}')); ok(has(r, 'E_LATEX'), '\\left không có \\right: E_LATEX');

sec('6. Phương pháp thầy yêu cầu');
r = run(GOLD, { bai: 'Bài IV', method: 'phương tích' }); ok(has(r, 'E_METHOD'), 'yêu cầu "phương tích" mà bài không dùng: E_METHOD');
r = run(mut(GOLD, 'Ta có $\\goc{EDF}=\\goc{ADF}', 'Theo phương tích của điểm $H$ đối với đường tròn $(O)$, ta có $\\goc{EDF}=\\goc{ADF}'), { bai: 'Bài IV', method: 'phương tích' }); ok(!has(r, 'E_METHOD'), 'có nhắc "phương tích": đạt');
r = run(GOLD, { bai: 'Bài IV', method: 'tam giác đồng dạng' }); ok(r.verdict === 'ĐẠT', 'yêu cầu "tam giác đồng dạng": bài chuẩn có dùng → ĐẠT');
r = run(GOLD, { bai: 'Bài IV', method: 'đồng dạng' }); ok(r.verdict === 'ĐẠT', 'yêu cầu "đồng dạng": bài chuẩn có dùng → ĐẠT');
r = run(GOLD, { bai: 'Bài IV', method: 'tứ giác nội tiếp; đồng dạng' }); ok(r.verdict === 'ĐẠT', 'nhiều phương pháp (dấu ;) đều có mặt: ĐẠT');
r = run(GOLD, { bai: 'Bài IV', method: 'đồng dạng; trục đẳng phương' }); ok(r.errors.filter(e => e.code === 'E_METHOD').length === 1 && /trục đẳng phương/.test(r.errors.find(e => e.code === 'E_METHOD').msg), 'nhiều phương pháp: chỉ báo thiếu cái còn thiếu');
r = run(GOLD, { bai: 'Bài IV', method: 'Phuong tich' }); ok(has(r, 'E_METHOD'), 'tên phương pháp gõ không dấu vẫn nhận ra (và bắt thiếu)');

sec('7. Văn bản chỉ có lời giải, nhiều bài, đề đi kèm');
r = auditText(solOnly, { bai: 'Bài IV' });
ok(r.verdict === 'ĐẠT' && r.problems.length === 1 && r.problems[0].items === 3 && r.problems[0].parts === 0, 'chỉ có phần lời giải (không phần đầu file, không đề): ĐẠT, nhận 3 ý');
r = auditText(solOnly, { bai: 'Bài IV', parts: 3 }); ok(r.verdict === 'ĐẠT', 'truyền parts=3 khớp 3 ý: ĐẠT');
r = auditText(solOnly, { bai: 'Bài IV', parts: 4 }); ok(has(r, 'E_PARTS'), 'truyền parts=4 mà lời giải 3 ý: E_PARTS');
r = auditText(solOnly, { bai: 'Bài IV', statement: 'Cho tam giác $ABC$.\\begin{enumerate}\\item Một.\\item Hai.\\end{enumerate}' }); ok(has(r, 'E_PARTS'), 'truyền statement 2 ý: E_PARTS');
const one = '\\noindent\\textbf{Lời giải.}\nVì $AB=AC$ nên tam giác $ABC$ cân tại $A$.\n\nVậy $\\goc{B}=\\goc{C}$. \\hfill $\\blacksquare$\n';
r = auditText(one, { bai: 'Bài 3' }); ok(r.verdict === 'ĐẠT' && r.problems[0].key === '3', 'bài một ý không enumerate, kết bằng blacksquare: ĐẠT');
r = auditText(one.replace('\\hfill $\\blacksquare$', ''), { bai: 'Bài 3' }); ok(has(r, 'E_BLACKSQUARE'), 'bài một ý thiếu blacksquare: E_BLACKSQUARE');
r = auditText(one + '\n\\bigskip\\hrule\\bigskip\n', { bai: 'Bài 3' }); ok(r.verdict === 'ĐẠT', 'dải phân cách \\bigskip\\hrule cuối bài không làm mất blacksquare');
const multi = KHUNG.replace(/\n\\end\{document\}/, '') + '\n';
const m2 = mut(KHUNG, 'Đoạn kết. \\hfill $\\blacksquare$', 'Đoạn kết.');
r = auditText(m2, {}); const e2 = r.errors.filter(e => e.code === 'E_BLACKSQUARE');
ok(e2.length === 1 && e2[0].bai === 'Bài 2' && /Ý 2/.test(e2[0].msg), 'nhiều bài: lỗi thiếu blacksquare gắn đúng "Bài 2", "Ý 2"');
r = auditText(mut(KHUNG, '\\noindent\\textbf{Bài 2.}', '\\noindent\\textbf{Bài 2.}\n\\section*{Tiêu đề}'), {}); ok(r.errors.some(e => e.code === 'E_SECTION' && e.bai === 'Bài 2'), 'nhiều bài: lỗi \\section gắn đúng "Bài 2"');
r = auditText(mut(KHUNG, '\\noindent\\textbf{Lời giải.}\nBài một ý', 'Bài một ý'), {}); ok(r.errors.some(e => e.code === 'E_NO_SOLUTION' && e.bai === 'Bài 1'), 'nhiều bài: bài không có "Lời giải." bị báo E_NO_SOLUTION');
r = auditText('', {}); ok(r.verdict === 'CẦN SỬA' && has(r, 'E_EMPTY'), 'văn bản trống: E_EMPTY');
r = auditText('Vì $AB=AC$ nên tam giác cân. \\hfill $\\blacksquare$', {}); ok(r.verdict === 'ĐẠT', 'đoạn rời không có tiêu đề: ĐẠT nếu kết bằng blacksquare');

sec('8. Tiện ích');
ok(fold('Đường tròn Ơ ở') === 'duong tron o o' && labelKey('Bài 3.') === 'bai3' && labelKey('Bài IV') === 'baiiv', 'fold và labelKey gấp dấu, bỏ ký tự lạ');
ok(['Bài 3.', 'Câu 3', 'bai3', '3', ' BÀI  3 '].every(x => probKey(x) === '3') && probKey('Bài IV') === 'iv' && probKey('Bài 12a') === '12a' && probKey('Hình 2') === 'hinh2', 'probKey: Bài 3 / Câu 3 / 3 cùng một khoá');
ok(vi('nam giua').test('A nằm giữa B') && vi('cung phia').test('CÙNG PHÍA') && !vi('vi tu').test('xyz'), 'vi(): mẫu không dấu khớp chữ có dấu, hoa thường');
const sp = splitMath('a $x$ b \\[ y \\] c $$z$$ d \\$5 e'); ok(sp.maths.length === 3 && sp.bad === 0 && /\\\$5/.test(sp.prose), 'splitMath: ba công thức, \\$ giữ làm chữ, không lệch');
ok(splitMath('a $x b').bad === 1, 'splitMath: $ lẻ được đếm');
const tl = topLists('\\begin{enumerate}[a]\\item x\\begin{enumerate}\\item y\\item z\\end{enumerate}\\item w\\end{enumerate}'); ok(tl.length === 1 && topItems(tl[0].body).length === 2 && tl[0].opt === 'a', 'topLists/topItems: chỉ đếm \\item mức ngoài cùng');

console.log('==== audit: %d/%d đạt', n - bad, n);
process.exit(bad ? 1 : 0);
