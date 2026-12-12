// test_facts_v6.js — bộ đọc lời giải (gs-facts-extract v3): ký hiệu LaTeX, các mẫu câu mới, báo câu không đọc được,
// và kiểm đầu-cuối trên lời giải có LỖI CỐ Ý về thế hình (ABCD↔ABDC, tam giác với ba điểm thẳng hàng, điểm ngoài đoạn…).
const F = require('./gs-facts-engine.js'), X = require('./gs-facts-extract.js');
let pass = 0, fail = 0;
const t = (n, c, d) => { if (c) pass++; else { fail++; console.log('✗', n, d !== undefined ? '→ ' + JSON.stringify(d).slice(0, 500) : ''); } };
const cl = s => X.extract(s).map(c => c.claim);
const nz = x => x.replace(/\s+/g, ''); const has = (s, want) => cl(s).some(c => nz(c) === nz(want));
const T = (name, s, want) => t(name + '  ⇒  ' + want, has(s, want), cl(s));

// ===== 1. ký hiệu / chuẩn hóa =====
T('\\Delta', 'Xét $\\Delta ABC \\sim \\Delta DEF$.', 'sim A B C ~ D E F');
T('\\triangle + \\backsim', '$\\triangle ABC \\backsim \\triangle DEF$', 'sim A B C ~ D E F');
T('\\cong → bằng nhau', '$\\triangle ABC \\cong \\triangle DEF$ (c.c.c)', 'cong A B C ~ D E F');
T('// song song', 'Vì $AB // CD$ nên', 'par A B | C D');
T('\\parallel', 'Ta có $AM \\parallel BC$.', 'par A M | B C');
T('\\perp', 'Ta có $AH \\perp BC$.', 'perp A H | B C');
T('overline độ dài', '$\\overline{AB} = \\overline{CD}$', 'eq AB = CD');
T('bình phương độ dài', 'Hệ thức lượng: $AB^2 = AH \\cdot AC$.', 'eq AB*AB = AH * AC');
T('bình phương dạng ^{2}', '$AB^{2}+AC^{2}=BC^{2}$', 'eq AB*AB+AC*AC=BC*BC');
T('diện tích S_{ABC}', 'Vì $S_{ABC} = S_{DBC}$ nên', 'eq S(ABC) = S(DBC)');
T('diện tích S_{\\triangle ABC}', '$S_{\\triangle ABC} = 2 S_{\\triangle AEC}$', 'eq S(ABC) = 2 S(AEC)');
T('góc \\widehat', '$\\widehat{ABC} = \\widehat{DEF}$', 'angx ∠ABC = ∠DEF');
T('góc \\angle', '$\\angle ABC = 90^\\circ$', 'angx ∠ABC = 90°');
t('vectơ không sinh khẳng định sai về độ dài', !cl('Ta có $\\overrightarrow{AB} = \\overrightarrow{DC}$.').some(c => /^eq/.test(c)), cl('Ta có $\\overrightarrow{AB} = \\overrightarrow{DC}$.'));
t('bất đẳng thức tam giác AB+BC>AC không bị cắt thành len BC > AC', !cl('Ta có $AB + BC > AC$.').some(c => /^len/.test(c)), cl('Ta có $AB + BC > AC$.'));

// môi trường align*: mỗi dòng là một chuỗi riêng, dòng bắt đầu bằng "=" nối tiếp dòng trước
{ const c = cl('\\begin{align*} AB &= CD \\\\ &= EF \\\\ GH &= IJ \\end{align*}');
  t('align*: chuỗi AB=CD=EF được nối', c.some(x => /AB\s*=\s*CD\s*=\s*EF/.test(x)), c);
  t('align*: dòng sau GH=IJ tách riêng, không dính vào chuỗi trước', c.some(x => /^eq GH\s*=\s*IJ$/.test(x)) && !c.some(x => /EF\s+GH/.test(x)), c); }
// ===== 2. mẫu câu mới =====
T('so sánh độ dài', 'Vì $AB < AC$ nên', 'len AB < AC');
T('nội tiếp tứ giác', 'Tứ giác $ABCD$ nội tiếp đường tròn $(O)$.', 'cycquad A B C D');
T('nội tiếp — nội tiếp trước', 'Xét tứ giác nội tiếp $MKHC$', 'cycquad M K H C');
T('hình bình hành', 'Do đó $ABCD$ là hình bình hành.', 'hbh A B C D');
T('hình bình hành (danh từ trước)', 'Xét hình bình hành $ABCD$ có', 'hbh A B C D');
T('hình chữ nhật', 'Tứ giác $ABCD$ là hình chữ nhật', 'hcn A B C D');
T('hình thoi', '$ABCD$ là hình thoi', 'thoi A B C D');
T('hình vuông', '$AEDF$ là hình vuông', 'vuong A E D F');
T('hình thang cân', '$ABCD$ là hình thang cân', 'thangcan A B C D');
T('hình thang vuông', '$ABCD$ là hình thang vuông', 'thangvuong A B C D');
T('hình thang', '$ABCD$ là hình thang', 'thang A B C D');
T('tam giác đều', 'Tam giác $ABC$ đều nên', 'equi A B C');
T('tam giác vuông cân', '$\\triangle ABC$ vuông cân tại $A$', 'iso A : B C');
T('tam giác vuông (từ chữ)', 'Tam giác $ABC$ vuông tại $A$', 'right B A C');
T('chân đường vuông góc', '$H$ là chân đường vuông góc hạ từ $A$ xuống $BC$.', 'foot H A | B C');
T('chân đường cao', '$H$ là chân đường cao hạ từ $A$ xuống đường thẳng $BC$', 'foot H A | B C');
T('hình chiếu', '$H$ là hình chiếu vuông góc của $A$ lên $BC$', 'foot H A | B C');
T('đường cao của tam giác', '$AH$ là đường cao của tam giác $ABC$', 'foot H A | B C');
T('giao điểm hai đường thẳng', 'Gọi $N$ là giao điểm của đường thẳng $AM$ và đường thẳng $ED$.', 'inter N : A M | E D');
T('cắt nhau tại', '$AB$ cắt $CD$ tại $X$.', 'inter X : A B | C D');
T('hai đường thẳng cắt nhau tại', 'Hai đường thẳng $ED$, $FD$ cắt nhau tại $D$', 'inter D : E D | F D');
T('hai đoạn cắt nhau', 'Đoạn thẳng $AC$ cắt đoạn thẳng $BD$ tại $O$', 'segcross A C | B D');
T('thuộc đoạn', '$M$ thuộc đoạn $AB$', 'onseg M A B');
T('nằm trên tia', '$K$ nằm trên tia $AB$', 'onray K A B');
T('thuộc đường thẳng', '$P$ thuộc đường thẳng $AB$', 'online P A B');
T('thuộc đường tròn', '$F$ thuộc đường tròn $(O)$', 'on (O) : F');
T('∈ đường tròn', '$K \\in (O)$', 'on (O) : K');
T('∈ đoạn/đường', '$H \\in AB$', 'online H A B');
T('đối xứng qua đường thẳng', '$A\'$ đối xứng với $A$ qua đường thẳng $BC$', "symm A A' | B C");
T('đối xứng qua điểm', '$D$ đối xứng với $A$ qua điểm $O$', 'symm A D : O');
T('trung tuyến → trung điểm', '$AI$ là đường trung tuyến ứng với cạnh huyền $HC$', 'mid I H C');
T('song song bằng lời', '$AM$ song song với $BC$', 'par A M | B C');
T('vuông góc bằng lời', '$AH$ vuông góc với $BC$', 'perp A H | B C');
T('cùng thuộc không có chữ "điểm"', '$A, B, C, D$ cùng thuộc một đường tròn', 'cyc A B C D');
T('đồng viên', 'Bốn điểm $A, B, C, D$ đồng viên', 'cyc A B C D');
T('tâm ngoại tiếp', '$O$ là tâm đường tròn ngoại tiếp tam giác $ABC$', 'center O : A B C : O');

// ===== 3. KHÔNG đọc được thì phải báo =====
{ const r = X.extractAll('Gọi $I$ là trung điểm của $HC$. Vì $\\sqrt{AB}$ đồng dạng khó nói với hình vẽ này nên ta dùng phương pháp đại số.\nTa có nghiệm của phương trình là $x=3$.\nKhi đó đường thẳng nối tâm hai đường tròn cắt nhau và đi qua điểm chung của chúng.');
  t('câu nói về hình nhưng không đọc được thì được liệt kê', r.unparsed.length >= 1 && r.unparsed.some(u => /đường thẳng nối tâm/.test(u.src)), r.unparsed);
  t('câu đại số thuần không bị liệt kê', !r.unparsed.some(u => /nghiệm/.test(u.src)), r.unparsed);
  t('câu đã đọc được không bị liệt kê', !r.unparsed.some(u => /trung điểm/.test(u.src)), r.unparsed);
  const r2 = X.extractAll('$H$ là trung điểm $AB$. $H$ là trung điểm $AB$.'); t('câu lặp lại không bị coi là không đọc được', r2.unparsed.length === 0 && r2.claims.length === 1, r2); }

// ===== 4. kiểm ĐẦU-CUỐI: lời giải có lỗi cố ý về thế hình =====
// Hình bình hành ABCD (A=(0,0), B=(4,0), C=(6,3), D=(2,3)); E nằm ngoài đoạn AB; A, B, X thẳng hàng; M trung điểm AC.
const P = { A: [0, 0], B: [4, 0], C: [6, 3], D: [2, 3], E: [7, 0], X: [8, 0], M: [3, 1.5] };
const sol = `
Vì $ABDC$ là hình bình hành nên $AB = CD$.
Xét tam giác $ABX$ có $AX = AB + BX$.
Điểm $E$ thuộc đoạn $AB$.
Gọi $M$ là trung điểm của $AC$ nên $M$ cũng là trung điểm của $BD$.
Vì $ABCD$ là hình bình hành nên $AD \\parallel BC$.
Hai đường chéo $AC$ và $BD$ cắt nhau tại $M$.
Tứ giác $ABDC$ nội tiếp đường tròn.
`;
const R = X.check(F, sol, P);
const by = c => R.results.find(r => r.claim === c);
t('ABDC là hình bình hành → SAI + gợi ý thứ tự ABCD', by('hbh A B D C') && by('hbh A B D C').ok === false && /ABCD/.test(by('hbh A B D C').explain), by('hbh A B D C'));
t('tam giác ABX suy biến → SUY BIẾN', by('tri A B X') && by('tri A B X').verdict === 'SUY BIẾN', by('tri A B X'));
t('E thuộc đoạn AB → SAI (nằm ngoài đoạn, phía B)', by('onseg E A B') && by('onseg E A B').ok === false && /NGOÀI/.test(by('onseg E A B').explain), by('onseg E A B'));
t('M trung điểm AC → ĐÚNG', by('mid M A C') && by('mid M A C').ok === true, by('mid M A C'));
t('M trung điểm BD → ĐÚNG', by('mid M B D') && by('mid M B D').ok === true, by('mid M B D'));
t('AD // BC → ĐÚNG', by('par A D | B C') && by('par A D | B C').ok === true, by('par A D | B C'));
t('AC và BD cắt nhau tại M → ĐÚNG', by('inter M : A C | B D') && by('inter M : A C | B D').ok === true, by('inter M : A C | B D'));
t('tứ giác ABDC nội tiếp → bị phát hiện sai thứ tự/không nội tiếp', by('cycquad A B D C') && by('cycquad A B D C').ok === false, by('cycquad A B D C'));
t('tổng kết có cả ĐÚNG, SAI, SUY BIẾN', R.summary['ĐÚNG'] >= 4 && R.summary['SAI'] >= 3 && R.summary['SUY BIẾN'] >= 1, R.summary);
t('X.check trả về unparsed', Array.isArray(R.unparsed), R);

// ===== 5. bài thật (Gemini) =====
{ const fs = require('fs'), path = require('path'), { build, instances } = require('./gemini_case/problem.js');
  const tex = fs.readFileSync(path.join(__dirname, 'gemini_case', 'gemini_solution.tex'), 'utf8');
  const P0 = build(3, 4.4, 1.1), inst = instances(40, 4242).map(i => i.P), RR = X.check(F, tex, P0, inst), tot = inst.length + 1;
  t('Gemini: trích ≥ 108 khẳng định', RR.results.length >= 108, RR.results.length);
  t('Gemini: tổng kết 82/27/4 (thêm 2 khẳng định "tại N / tại D" nay đã được trích)', RR.summary['ĐÚNG'] === 82 && RR.summary['SAI'] === 27 && RR.summary['SUY BIẾN'] === 4, RR.summary);
  const okAll = RR.results.filter(r => r.ok === true), bad = RR.results.filter(r => r.ok !== true);
  t('Gemini: mọi khẳng định ĐÚNG đúng ở MỌI cấu hình', okAll.every(r => r.holdsIn === tot + '/' + tot), okAll.filter(r => r.holdsIn !== tot + '/' + tot).map(r => r.claim));
  t('Gemini: mọi khẳng định SAI sai ở MỌI cấu hình', bad.every(r => r.holdsIn === '0/' + tot), bad.filter(r => r.holdsIn !== '0/' + tot).map(r => [r.claim, r.holdsIn]));
  t('Gemini: không còn câu nào bị bỏ sót', RR.unparsed.length === 0, RR.unparsed);
  const hmcf = RR.results.find(r => r.claim === 'cycquad H M C F'); t('Gemini: tứ giác nội tiếp HMCF (C,H,F thẳng hàng) → SUY BIẾN', hmcf && hmcf.verdict === 'SUY BIẾN', hmcf);
  const mkhc = RR.results.find(r => r.claim === 'cycquad M K H C'); t('Gemini: tứ giác nội tiếp MKHC bị phát hiện SAI', mkhc && mkhc.ok === false, mkhc); }

console.log('\n' + pass + ' đạt, ' + fail + ' lỗi');
process.exit(fail ? 1 : 0);
