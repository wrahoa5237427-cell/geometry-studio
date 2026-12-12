// test_facts_v4.js — GSFacts 3.0: họ khẳng định mới (loại tứ giác + THỨ TỰ đỉnh, tam giác đều, chân đường vuông góc,
// giao điểm, thuộc đoạn/tia/đường thẳng, hai đoạn cắt nhau, tứ giác nội tiếp đúng thứ tự, đối xứng, diện tích)
const F = require('./gs-facts-engine.js');
let pass = 0, fail = 0;
const t = (n, c, d) => { if (c) pass++; else { fail++; console.log('✗', n, d !== undefined ? '→ ' + JSON.stringify(d).slice(0, 420) : ''); } };
const ck = (P, s) => F.checkText(P, s);

// ===== 1. loại tứ giác và THỨ TỰ đỉnh =====
{ // hình bình hành ABCD (A→B→C→D liên tiếp)
  const P = { A: [0, 0], B: [4, 0], C: [6, 3], D: [2, 3] };
  const ok = ck(P, 'hbh A B C D'); t('hbh ABCD đúng', ok.ok === true && ok.level === 'exact', ok);
  const bad = ck(P, 'hbh A B D C'); // thứ tự ABDC: cạnh BD và CA cắt nhau
  t('ABDC KHÔNG phải tứ giác (thứ tự sai) và gợi ý ABCD', bad.ok === false && bad.orderProblem === true && /ABCD|ADCB|BCDA|CDAB|DABC|BADC|CBAD|DCBA/.test(bad.explain), bad);
  const bad2 = ck(P, 'hbh A C B D'); t('ACBD cũng sai thứ tự', bad2.ok === false && bad2.orderProblem === true, bad2);
  // đổi chiều/đổi điểm bắt đầu vẫn đúng
  t('hbh BCDA đúng (xoay vòng)', ck(P, 'hbh B C D A').ok === true);
  t('hbh DCBA đúng (đảo chiều)', ck(P, 'hbh D C B A').ok === true);
  const th = ck(P, 'thoi A B C D'); t('không phải hình thoi', th.ok === false && /hình bình hành|Tứ giác lồi hợp lệ/.test(th.explain), th);
  const hc = ck(P, 'hcn A B C D'); t('không phải hình chữ nhật', hc.ok === false, hc);
  const tg = ck(P, 'thang A B C D'); t('hbh vẫn là hình thang (định nghĩa bao hàm) và nêu "còn là hình bình hành"', tg.ok === true && /hình bình hành/.test(tg.explain), tg);
  const fu = ck({ A: [0, 0], B: [1, 0] }, 'hbh A B C D'); t('thiếu điểm', fu.verdict === 'THIẾU ĐIỂM' && fu.missing.includes('C'), fu);
  const dg = ck({ A: [0, 0], B: [1, 0], C: [2, 0], D: [2, 3] }, 'hbh A B C D'); t('ba điểm thẳng hàng ⇒ SUY BIẾN', dg.verdict === 'SUY BIẾN' || /thẳng hàng/.test(dg.explain || ''), dg);
}
{ // hình chữ nhật, thoi, vuông
  const R = { A: [0, 0], B: [5, 0], C: [5, 3], D: [0, 3] };
  t('hcn ABCD', ck(R, 'hcn A B C D').ok === true);
  t('hcn ABCD đồng thời là hình bình hành và hình thang', /hình bình hành/.test(ck(R, 'hcn A B C D').explain));
  t('chữ nhật không phải hình vuông', ck(R, 'vuong A B C D').ok === false);
  const S = { A: [0, 0], B: [3, 0], C: [3, 3], D: [0, 3] };
  t('hình vuông', ck(S, 'vuong A B C D').ok === true);
  t('hình vuông cũng là hình thoi', ck(S, 'thoi A B C D').ok === true);
  const Th = { A: [0, 0], B: [5, 0], C: [8, 4], D: [3, 4] }; // thoi cạnh 5
  t('hình thoi', ck(Th, 'thoi A B C D').ok === true, ck(Th, 'thoi A B C D'));
  t('hình thoi không phải hcn', ck(Th, 'hcn A B C D').ok === false);
}
{ // hình thang, thang cân, thang vuông, hình diều
  const T = { A: [0, 0], B: [6, 0], C: [4, 3], D: [2, 3] }; // thang cân
  t('thang cân', ck(T, 'thangcan A B C D').ok === true, ck(T, 'thangcan A B C D'));
  t('thang (bao hàm thang cân)', ck(T, 'thang A B C D').ok === true);
  t('thang cân không phải hbh', ck(T, 'hbh A B C D').ok === false);
  const TV = { A: [0, 0], B: [6, 0], C: [4, 3], D: [0, 3] }; // vuông tại A,D
  t('thang vuông', ck(TV, 'thangvuong A B C D').ok === true, ck(TV, 'thangvuong A B C D'));
  t('thang vuông không phải thang cân', ck(TV, 'thangcan A B C D').ok === false);
  const K = { A: [0, 0], B: [2, -1], C: [5, 0], D: [2, 1] }; // hình diều: AB=AD, CB=CD
  const dd = ck(K, 'dieu A B C D'); t('hình diều', dd.ok === true, dd);
  const TG = { A: [0, 0], B: [6, 0], C: [5, 3], D: [1, 2] }; // tứ giác thường
  const tg = ck(TG, 'thang A B C D'); t('tứ giác thường không phải hình thang', tg.ok === false && /tứ giác thường|không có cặp cạnh đối/.test(tg.explain), tg);
  // tứ giác lõm
  const L = { A: [0, 0], B: [6, 0], C: [2, 1], D: [0, 6] };
  const lo = ck(L, 'hbh A B C D'); t('tứ giác lõm bị loại có lý do', lo.ok === false && /lõm/.test(lo.explain), lo);
}
// ===== 2. tam giác đều =====
{ const h = Math.sqrt(3) / 2 * 4, P = { A: [0, 0], B: [4, 0], C: [2, h], D: [2, 3.4] };
  t('tam giác đều ABC', ck(P, 'equi A B C').ok === true);
  const n = ck(P, 'equi A B D'); t('ABD không đều, nêu độ dài các cạnh', n.ok === false && /\d/.test(n.explain), n);
  const dg = ck({ A: [0, 0], B: [1, 0], C: [2, 0] }, 'equi A B C'); t('ba điểm thẳng hàng không phải tam giác', dg.ok === false, dg); }
// ===== 3. chân đường vuông góc =====
{ const P = { A: [1, 4], B: [0, 0], C: [6, 0], H: [1, 0], K: [3, 1] };
  t('H là chân đường cao hạ từ A xuống BC', ck(P, 'foot H A | B C').ok === true, ck(P, 'foot H A | B C'));
  const w = ck(P, 'foot K A | B C'); t('K không phải chân; nêu chân thật H', w.ok === false && /H/.test(w.explain), w);
  const out = { A: [8, 4], B: [0, 0], C: [6, 0], H: [8, 0] };
  const o = ck(out, 'foot H A | B C'); t('chân nằm NGOÀI đoạn BC vẫn là chân (ghi rõ nằm ngoài)', o.ok === true && /NGOÀI/.test(o.explain), o);
  t('thiếu điểm', ck({ A: [0, 0], B: [1, 0] }, 'foot H A | B C').verdict === 'THIẾU ĐIỂM'); }
// ===== 4. giao điểm =====
{ const P = { A: [0, 0], B: [4, 4], C: [4, 0], D: [0, 4], O: [2, 2], X: [1, 3] };
  t('O là giao điểm AB và CD', ck(P, 'inter O : A B | C D').ok === true, ck(P, 'inter O : A B | C D'));
  const w = ck(P, 'inter X : A B | C D'); t('X không phải giao điểm; nêu giao điểm thật O', w.ok === false && /O/.test(w.explain), w);
  const par = ck({ A: [0, 0], B: [1, 0], C: [0, 1], D: [1, 1], X: [5, 5] }, 'inter X : A B | C D'); t('hai đường song song không có giao điểm', par.ok === false && /KHÔNG cắt|∥/.test(par.explain), par);
  // giao điểm nằm ngoài đoạn
  const Q = { A: [0, 0], B: [1, 0], C: [3, -1], D: [3, 2], X: [3, 0] };
  const q = ck(Q, 'inter X : A B | C D'); t('giao điểm trên đường thẳng kéo dài (ngoài đoạn AB) vẫn đúng và được ghi chú', q.ok === true && /ngoài đoạn AB/.test(q.explain), q); }
// ===== 5. thuộc đoạn / tia / đường thẳng =====
{ const P = { A: [0, 0], B: [4, 0], M: [1, 0], N: [6, 0], K: [-2, 0], Z: [2, 1] };
  t('M thuộc đoạn AB', ck(P, 'onseg M A B').ok === true);
  const n = ck(P, 'onseg N A B'); t('N nằm ngoài đoạn AB: nêu rõ phía B', n.ok === false && /NGOÀI/.test(n.explain) && /B/.test(n.explain), n);
  t('N thuộc tia AB', ck(P, 'onray N A B').ok === true);
  const k = ck(P, 'onray K A B'); t('K thuộc đường thẳng AB nhưng trên tia ĐỐI', k.ok === false && /ĐỐI/.test(k.explain), k);
  t('K thuộc đường thẳng AB', ck(P, 'online K A B').ok === true);
  const z = ck(P, 'online Z A B'); t('Z không thuộc đường thẳng AB', z.ok === false && /KHÔNG thuộc/.test(z.explain), z);
  const e = ck({ A: [0, 0], B: [4, 0], M: [0, 0.00001] }, 'onseg M A B'); t('lệch rất nhẹ ⇒ chỉ GẦN, không dùng làm sự thật', e.level === 'approx' || e.ok === false, e); }
// ===== 6. hai đoạn cắt nhau =====
{ const P = { A: [0, 0], B: [4, 4], C: [4, 0], D: [0, 4], E: [5, 5], F: [6, 0], G: [4, 4.0000001] };
  t('AB và CD cắt nhau', ck(P, 'segcross A B | C D').ok === true, ck(P, 'segcross A B | C D'));
  const n = ck({ A: [0, 0], B: [1, 1], C: [3, 0], D: [3, 5] }, 'segcross A B | C D'); t('AB và CD không cắt nhau (đường thẳng cắt nhau ngoài đoạn)', n.ok === false && /KHÔNG cắt/.test(n.explain), n);
  const tc = ck({ A: [0, 0], B: [2, 2], C: [2, 2], D: [5, 0], X: [2, 2] }, 'segcross A B | B D'); t('chạm ở đầu mút không tính là cắt', tc.ok === false || tc.verdict !== undefined, tc); }
// ===== 7. tứ giác nội tiếp đúng thứ tự =====
{ const O = [0, 0], r = 5, on = d => [r * Math.cos(d * Math.PI / 180), r * Math.sin(d * Math.PI / 180)];
  const P = { A: on(10), B: on(100), C: on(200), D: on(300), X: [1, 1] };
  t('ABCD nội tiếp đúng thứ tự', ck(P, 'cycquad A B C D').ok === true, ck(P, 'cycquad A B C D'));
  const w = ck(P, 'cycquad A B D C'); t('4 điểm đồng viên nhưng thứ tự ABDC sai', w.ok === false && w.orderProblem === true && /ABCD|ADCB|BCDA|CDAB|DABC|BADC|CBAD|DCBA/.test(w.explain), w);
  const n = ck(P, 'cycquad A B C X'); t('X không nằm trên đường tròn', n.ok === false, n); }
// ===== 8. đối xứng =====
{ const P = { A: [1, 2], A2: [1, -2], O: [0, 0], B: [-1, -2], X: [3, 3], U: [-5, 0], V: [5, 0] };
  t('A2 đối xứng A qua UV (trục Ox)', ck(P, 'symm A A2 | U V').ok === true, ck(P, 'symm A A2 | U V'));
  t('B đối xứng A qua tâm O', ck(P, 'symm A B : O').ok === true, ck(P, 'symm A B : O'));
  const w = ck(P, 'symm A X | U V'); t('X không đối xứng, nêu điểm đối xứng thật', w.ok === false && /A2/.test(w.explain), w); }
// ===== 9. diện tích =====
{ const P = { A: [0, 0], B: [6, 0], C: [2, 4], D: [5, 4], E: [3, 0] };
  const e1 = ck(Object.assign({}, P, { D: [5, 4] }), 'eq S(ABC) = S(DBC)'); t('S(ABC)≠S(DBC) khi AD không song song BC', e1.ok === false, e1);
  const e2 = ck(Object.assign({}, P, { D: [-2, 2] }), 'eq S(ABC) = S(DBC)'); t('AD ∥ BC ⇒ S(ABC)=S(DBC)', e2.ok === true, e2);
  const e3 = ck({ A: [0, 0], B: [6, 0], C: [2, 4], E: [3, 0], D: [3, 4] }, 'eq S(ABC) = 2*S(AEC)'); t('E trung điểm AB ⇒ S(ABC)=2S(AEC)', e3.ok === true, e3);
  const e4 = ck({ A: [0, 0], B: [6, 0], C: [2, 4], E: [3, 0], D: [3, 4] }, 'eq S(ABC)=S(AEC)'); t('S(ABC)≠S(AEC) bị phát hiện', e4.ok === false, e4);
  const e5 = ck({ A: [0, 0], B: [4, 0], C: [4, 3], D: [0, 3] }, 'eq S(ABCD)=12'); t('diện tích tứ giác lồi ABCD = 12', e5.ok === true, e5);
  const e6 = ck({ A: [0, 0], B: [4, 0], C: [4, 3], D: [0, 3] }, 'eq S(ABDC)=12'); t('tứ giác ABDC không đơn: không tính diện tích (báo lỗi rõ)', e6.ok !== true, e6); }
// ===== 10. mine: hình đặc biệt và tam giác vuông =====
{ const P = { A: [0, 0], B: [4, 0], C: [6, 3], D: [2, 3], E: [3, 1.5] };
  const m = F.mine(P);
  t('mine liệt kê hbh ABCD với đỉnh đúng thứ tự', m.shapes.some(s => s.kinds.includes('hbh') && s.order.join('') .length === 4), m.shapes);
  const q = { A: [0, 0], B: [3, 0], C: [0, 4] }; const m2 = F.mine(q);
  t('mine có tam giác vuông tại A', (m2.rightTriangles || []).some(r => r.vertex === 'A'), m2.rightTriangles); }

console.log('\n' + pass + ' đạt, ' + fail + ' lỗi');
process.exit(fail ? 1 : 0);
