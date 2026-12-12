// test_gemini.js — bộ test lấy từ lời giải Gemini của bài hình lớp 9 (tam giác ABC vuông tại A, (O) đường kính BC, ...).
// Mỗi dòng: [id, khẳng định (cú pháp gọn của GSFacts), mong đợi ok, các chuỗi PHẢI có trong lời giải thích của tool, ghi chú nguồn]
const F = require('../gs-facts-engine.js');
const { build, instances } = require('./problem.js');
const toPts = P => { const o = {}; for (const k in P) o[k] = P[k]; return o; };

const T = [
  // ---- phần a)
  ['a1', 'right H A C', true, [], '∠HAC = 90° (ABC vuông tại A, H ∈ AB)'],
  ['a2', 'eq IA = IH = IC = ID', true, [], 'IA = IH = IC = ID (I trung điểm HC)'],
  ['a3', 'cyc A H D C', true, [], 'A, H, D, C đồng viên'],
  ['a3b', 'diam H C : A D', true, [], '... đường kính HC'],
  // ---- phần b) ý 1
  ['b1', 'right E A H', true, [], '∠EAH = 90°'],
  ['b2', 'ang A E H = ang C E D', true, [], '∠AEH = ∠CED (về giá trị)'],
  ['F3', 'angrel A E H ~ C E D : doidinh', false, ['CÙNG MỘT góc'], 'SAI: gọi là "hai góc đối đỉnh" (thực ra là cùng một góc)'],
  ['b3', 'ang C E D = ang A B C', true, [], '∠CED = ∠ABC'],
  ['F1', 'sim E H A ~ B A C', false, ['BCA'], 'SAI: △EHA ~ △BAC (đúng phải là △EHA ~ △BCA)'],
  ['F2', 'eq EH/BA = AE/BC', false, ['EH·BA = AE·BC'], 'SAI: tỉ số EH/BA = AE/BC (đúng: AE·BC = EH·AB)'],
  ['b5', 'eq AE*BC = EH*AB', true, [], 'AE·BC = EH·AB'],
  // ---- phần b) ý 2
  ['b6', 'par A M | B C', true, [], 'AM // BC'],
  ['b7', 'perp A M | E D', true, [], 'AM ⟂ ED'],
  ['b7b', 'between A N M', true, [], 'N nằm giữa A và M'],
  ['b8', 'par A N | D C', true, [], 'AN // DC'],
  ['b9', 'eq AN/DC = EA/EC', true, [], 'AN/DC = EA/EC'],
  ['b9b', 'eq DN/ED = AC/EC', true, [], 'DN/ED = AC/EC'],
  ['F4', 'sim E D C ~ A B C', false, ['BAC'], 'SAI: △EDC ~ △ABC (đúng phải là △EDC ~ △BAC)'],
  ['b10', 'sim E D C ~ B A C', true, [], '△EDC ~ △BAC'],
  ['b11', 'eq ED/AB = EC/BC = DC/AC', true, [], 'ED/AB = EC/BC = DC/AC'],
  ['b12', 'between E A C', true, [], 'A nằm giữa E và C'],
  ['b12d', 'between B D C', true, [], 'D nằm giữa B và C'],
  ['F5', 'eq AC/EC = DC/BC', false, ['AC·EC = DC·BC'], 'SAI: AC/EC = DC/BC ("biến đổi" từ DC/AC = EC/BC)'],
  ['F5b', 'eq EA/EC = BD/BC', false, [], 'SAI: EA/EC = BD/BC'],
  ['F5c', 'eq AN = DC*BD/BC', false, [], 'SAI: AN = DC·BD/BC'],
  ['F5d', 'eq DN/ED = DC/BC', false, [], 'SAI: DN/ED = DC/BC'],
  ['b13', 'par M N | B D', true, [], 'MN // BD'],
  ['F6', 'eq MN/BD = DN/ED', false, [], 'SAI: MN/BD = DN/ED ("hệ quả Thalès" với ED, FD cắt nhau tại D)'],
  ['F7', 'eq MN = BD*DC/BC', false, [], 'SAI: MN = BD·DC/BC'],
  ['b16', 'mid N A M', true, [], 'N là trung điểm AM'],
  ['b16b', 'perpbis E D | A M', true, [], 'ED là trung trực của AM'],
  ['b16c', 'eq EA = EM', true, [], 'EA = EM'],
  ['b16d', 'eq HA = HM', true, [], 'HA = HM'],
  ['b17', 'right E M H', true, [], '∠EMH = 90°'],
  // ---- phần c)
  ['c1', 'between E H D', true, [], 'H nằm giữa E và D'],
  ['c1b', 'ang D H M = ang D H A', true, [], '∠DHM = ∠DHA'],
  ['c2', 'ang H M D = ang H A D', true, [], '∠HMD = ∠HAD'],
  ['c3', 'ang H A D = ang H C D', true, [], '∠HAD = ∠HCD (cùng chắn cung HD)'],
  ['c4', 'ang H M D = ang H C D', true, [], '∠HMD = ∠HCD'],
  ['c5a', 'ang H M D = ang H M F', true, ['CÙNG MỘT góc'], '∠HMD = ∠HMF (do F, M, D thẳng hàng)'],
  ['F8', 'ang H C D = ang H C F', false, ['SUY BIẾN', 'H, C, F thẳng hàng'], 'SAI: ∠HCD = ∠HCF ("do C, H, F thẳng hàng") — ∠HCF suy biến'],
  ['F8b', 'ang H M F = ang H C F', false, ['SUY BIẾN'], 'SAI: ∠HMF = ∠HCF'],
  ['F9a', 'quad H M C F', false, ['thẳng hàng', 'KHÔNG phải tứ giác'], 'SAI: "xét tứ giác HMCF" — H, C, F thẳng hàng nên không phải tứ giác'],
  ['F9b', 'cyc H M C F', false, ['thẳng hàng'], 'SAI: H, M, C, F cùng thuộc một đường tròn'],
  ['c7a', 'right B F C', true, [], '∠BFC = 90° (F ∈ (O))'],
  ['F10', 'ang H F C = 90', false, ['SUY BIẾN'], 'SAI: ∠HFC = 90° — ∠HFC suy biến (H, F, C thẳng hàng)'],
  ['F11', 'right H M C', false, [], 'SAI: ∠HMC = 90°'],
  ['c9a', 'right B K C', true, [], '∠BKC = 90° (K ∈ (O))'],
  ['c9b', 'right M K C', true, [], '∠MKC = 90° (B, M, K thẳng hàng)'],
  ['F12a', 'diam M C : K H', false, ['H'], 'SAI: M, K, H, C cùng thuộc đường tròn đường kính MC'],
  ['F12b', 'cyc M K H C', false, [], 'SAI: M, K, H, C đồng viên'],
  ['F13a', 'cyc A M H D C', false, ['A,H,D,C'], 'SAI: A, M, H, D, C đồng viên (M không thuộc đường tròn đường kính HC)'],
  ['F13b', 'diam H C : A M D', false, ['M'], 'SAI: A, M, H, D, C cùng thuộc đường tròn đường kính HC'],
  ['F14a', 'ang H K M = ang H C M', false, [], 'SAI: ∠HKM = ∠HCM (cùng chắn cung HM)'],
  ['F14b', 'angrel H C M ~ H A M : chancung', false, ['KHÔNG đồng viên'], 'SAI: ∠HCM, ∠HAM "cùng chắn cung HM"'],
  ['c13', 'angrel H A M ~ A B C : soletrong', true, [], '∠HAM = ∠ABC (so le trong, AM // BC)'],
  ['c14', 'ang H A M = ang H M A', true, [], '△AHM cân tại H (∠HAM = ∠HMA)'],
  ['F15', 'between B M K', false, ['B-K-M'], 'SAI: "M nằm giữa B và K" (đúng: K nằm giữa B và M)'],
  ['F16', 'ext B H M of K H M', false, ['KHÔNG phải góc ngoài'], 'SAI: ∠BHM là góc ngoài tại H của △KHM'],
  ['F17a', 'ang H M K = ang A B C', false, [], 'SAI: ∠HMK = ∠ABC'],
  ['F17b', 'ang H K M = ang A B C', false, [], 'SAI: ∠HKM = ∠ABC'],
  ['c17', 'ang H K M = ang H M K', true, [], '∠HKM = ∠HMK (kết luận đúng)'],
  ['c17b', 'iso H : K M', true, [], 'tam giác HKM cân tại H'],
  ['c17c', 'eq HK = HM', true, [], 'HK = HM'],
];

let fail = 0, nTrue = 0, nFalse = 0;
const P0 = toPts(build(3, 4.4, 1.1));
const inst = instances(60, 777).map(i => toPts(i.P));
for (const [id, claim, want, has, note] of T) {
  const r = F.checkText(P0, claim);
  let bad = [];
  if (r.ok !== want) bad.push('ok=' + r.ok + ' (' + r.verdict + ') mong đợi ' + want);
  for (const s of has) if (!(r.explain || '').includes(s)) bad.push('thiếu "' + s + '" trong lời giải thích');
  // nhất quán trên 60 cấu hình ngẫu nhiên: sự thật của cấu hình không được phụ thuộc cách vẽ
  const a = F.checkAcross([P0].concat(inst), claim);
  if (want && a.holdsIn !== (inst.length + 1) + '/' + (inst.length + 1)) bad.push('không đúng ở mọi cấu hình: ' + a.holdsIn);
  if (!want && a.holdsIn !== '0/' + (inst.length + 1)) bad.push('có cấu hình mà khẳng định SAI lại đúng: ' + a.holdsIn);
  want ? nTrue++ : nFalse++;
  if (bad.length) { fail++; console.log('✗', id, claim, '→', bad.join(' | '), '\n    ', (r.explain || '').slice(0, 260)); }
}
// ---- sự thật ẩn (lời giải Gemini không dùng) mà tool phải phát hiện, và phải LUÔN ĐÚNG ở mọi cấu hình
const HID = ['col E F B', 'cyc A E H M', 'diam E H : A M F', 'cyc B H K O', 'eq HA = HK = HM', 'perp B F | C H', 'between D H N', 'between E N H', 'between B K M', 'between D F M', 'between C H F', 'perpbis E D | A M', 'mid N A M'];
let hfail = 0; for (const c of HID) { const a = F.checkAcross([P0].concat(inst), c); if (a.holdsIn !== (inst.length + 1) + '/' + (inst.length + 1)) { hfail++; console.log('✗ sự thật ẩn', c, a.holdsIn, a.explain.slice(0, 120)); } }
{ const m = F.mine(P0), has = (arr, f) => arr.some(f);
  const checks = [['H cách đều A, K, M', has(m.equidistant, g => g.center === 'H' && ['A', 'K', 'M'].every(x => g.points.includes(x)))],
    ['ED là trung trực của AM', has(m.perpBisectors, g => g.of.join('') === 'AM' && ['E', 'D', 'H'].every(x => g.line.includes(x)))],
    ['EH là đường kính của đường tròn qua A, F, M', has(m.diameters, d => d.diameter.join('') === 'EH' && ['A', 'F', 'M'].every(x => d.others.includes(x)))],
    ['E, F, B thẳng hàng', has(m.collinear, g => ['E', 'F', 'B'].every(x => g.points.includes(x)))],
    ['bộ ba suy biến {C,H,F} được liệt kê', has(m.degenerate, t => [...t].sort().join('') === 'CFH')]];
  for (const [n, ok] of checks) if (!ok) { hfail++; console.log('✗ mine không thấy:', n); }
  const G = F.generic([P0].concat(inst)); const acc = G.filter(x => !x.generic); if (acc.length) { hfail++; console.log('✗ có sự thật nguyên tử chỉ trùng hợp ở bản vẽ chuẩn:', acc.length); } }
fail += hfail;
console.log('\n' + (T.length - (fail - hfail)) + '/' + T.length + ' đạt  (khẳng định đúng: ' + nTrue + ', khẳng định SAI Gemini: ' + nFalse + ')');
console.log('Sự thật ẩn + phân loại luôn-đúng: ' + (hfail ? hfail + ' lỗi' : 'đạt hết'));
process.exit(fail ? 1 : 0);
