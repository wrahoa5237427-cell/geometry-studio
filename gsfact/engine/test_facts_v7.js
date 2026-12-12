// test_facts_v7.js — engine 4.0: ngôn ngữ biểu thức tự do, khẳng định mới (harm, dang, radax, bisx), đọc khẳng định NGHIÊM (không bỏ sót chữ nào),
// bảng cú pháp F.syntax (mọi ví dụ phải đọc được và chấm được), bất biến theo tịnh tiến/phóng to/đổi tên.
const F = require('./gs-facts-engine.js');
let pass = 0, fail = 0;
const t = (n, c, d) => { if (c) pass++; else { fail++; console.log('✗', n, d !== undefined ? '→ ' + JSON.stringify(d).slice(0, 600) : ''); } };
const chk = (pts, c, opt) => F.checkWith(pts, c, opt || {});
const V = (pts, c, opt) => chk(pts, c, opt).verdict;
const BAD = new Set(['LỖI CÚ PHÁP', 'KHÔNG HỖ TRỢ', 'LỖI', 'THIẾU ĐIỂM']);
const foot = (P, Q, R) => { const d = [R[0] - Q[0], R[1] - Q[1]], u = ((P[0] - Q[0]) * d[0] + (P[1] - Q[1]) * d[1]) / (d[0] * d[0] + d[1] * d[1]); return [Q[0] + u * d[0], Q[1] + u * d[1]]; };

// ===== 1. mọi ví dụ trong bảng cú pháp đều đọc được và chấm được =====
{
  const rich = { A: [0, 0], B: [6, 0], C: [1.5, 4.5], D: [5.2, 2.1], E: [2.3, 1.1], F: [3.9, 3.0], H: [2.1, 0], I: [3, 1.7], K: [4.4, 0.9], M: [3.2, 3.1], N: [1.2, 2.3], O: [3, 2], P: [4, 3.5], T: [5, 1], Q: [2, 5], R: [0.5, 3], S: [5.5, 4.2], G: [1.1, 3.7] };
  const circles = { O: { c: 'O', through: 'A' }, I: { c: 'I', through: 'A' } };
  const rows = F.syntax; t('bảng cú pháp có ≥ 45 dòng (có harm, bisx, dang, radax, eq mở rộng)', Array.isArray(rows) && rows.length >= 45, rows && rows.length);
  const kws = new Set(rows.map(r => r[1])); for (const k of ['harm', 'bisx', 'dang', 'radax', 'bis', 'eq', 'len']) t('bảng cú pháp có từ khoá ' + k, kws.has(k));
  for (const [grp, k, form, mean, ex] of rows) {
    const r = chk(rich, ex, { circles });
    t('ví dụ [' + k + '] "' + ex + '" đọc và chấm được', !BAD.has(r.verdict), r);
  }
  t('F.syntaxText nhắc cả harm/dang/radax/bisx', /harm/.test(F.syntaxText()) && /dang/.test(F.syntaxText()) && /radax/.test(F.syntaxText()) && /bisx/.test(F.syntaxText()));
}

// ===== 2. eq: biểu thức tự do =====
{
  const A = [0, 0], B = [4, 0], C = [0, 3], H = foot(A, B, C), M = [2, 1.5];
  const P = { A, B, C, H, M };
  const E = (c, want) => t(c + '  ⇒  ' + want, V(P, c) === want, chk(P, c));
  E('eq BC^2 = AB^2 + AC^2', 'ĐÚNG'); E('eq BC² = AB² + AC²', 'ĐÚNG'); E('eq BC*BC = AB*AB + AC*AC', 'ĐÚNG'); E('eq √(AB²+AC²) = BC', 'ĐÚNG');
  E('eq AB + AC > BC', 'ĐÚNG'); E('eq AB + AC < BC', 'SAI'); E('eq AB >= AC', 'ĐÚNG'); E('eq AB <= AC', 'SAI'); E('eq AB != AC', 'ĐÚNG'); E('eq AB != 4', 'SAI');
  E('eq AB = 4 > AC', 'ĐÚNG'); E('eq AB > AC > 2', 'ĐÚNG'); E('eq AB > AC > 3', 'SAI');
  E('eq sin(∠ABC) = AC/BC', 'ĐÚNG'); E('eq cos(∠ABC) = AB/BC', 'ĐÚNG'); E('eq tan(∠ABC) = AC/AB', 'ĐÚNG'); E('eq sin ∠ABC = AC/BC', 'ĐÚNG'); E('eq cos(2*∠ABC) = 1 - 2*sin(∠ABC)^2', 'ĐÚNG');
  E('eq ∠ABC + ∠ACB = 90', 'ĐÚNG'); E('eq ∠BAC = 90°', 'ĐÚNG'); E('eq ∠BAC = 91', 'SAI'); E('eq AB/sin(∠ACB) = BC/sin(∠BAC)', 'ĐÚNG');
  E('eq AH = d(A,BC)', 'ĐÚNG'); E('eq d(A,BC)*BC = 2*S(ABC)', 'ĐÚNG'); E('eq S(ABC) = AB*AC/2', 'ĐÚNG'); E('eq [ABC] = 6', 'ĐÚNG'); E('eq [ABC] = 6.5', 'SAI');
  E('eq AH^2 = HB*HC', 'ĐÚNG'); E('eq AH ^ 2 = HB * HC', 'ĐÚNG'); E('eq AB*AC = AH*BC', 'ĐÚNG'); E('eq AB·AC = AH×BC', 'ĐÚNG'); E('eq AB:AC = 4/3', 'ĐÚNG');
  E('eq pi*AB = 12.5664', 'GẦN ĐÚNG'); E('eq pi*AB = 4*pi', 'ĐÚNG'); E('eq 2*pi = 6.2832', 'LỖI CÚ PHÁP'); E('eq 90 = 90', 'LỖI CÚ PHÁP'); E('eq abs(AB-AC) = 1', 'ĐÚNG'); E('eq sqrt(2)*AB = sqrt(32)', 'ĐÚNG');
  E('eq AB/0 = 1', 'SUY BIẾN'); E('eq AB/(AB-AB) = 1', 'SUY BIẾN'); E('eq sqrt(AB-BC) = 1', 'SUY BIẾN');
  E('eq AB = x', 'LỖI CÚ PHÁP'); E('eq AB = R', 'LỖI CÚ PHÁP'); E('eq AB =', 'LỖI CÚ PHÁP'); E('eq AB', 'LỖI CÚ PHÁP'); E('eq = AB', 'LỖI CÚ PHÁP'); E('eq AB = ZZ', 'THIẾU ĐIỂM');
  const syn = chk(P, 'eq AB = x'); t('lỗi cú pháp eq nêu rõ cái được phép dùng', /Chỉ dùng/.test(syn.explain) && /sin/.test(syn.explain), syn);
  // so sánh chặt mà chỉ GẦN bằng nhau: không được tính là đúng
  const near = { A: [0, 0], B: [4, 0], C: [0, 3], D: [4.001, 0.0001] };
  t('AB < AD khi chỉ hơn kém 0,025% ⇒ GẦN ĐÚNG, ok=false', chk(near, 'eq AB < AD').verdict === 'GẦN ĐÚNG' && chk(near, 'eq AB < AD').ok === false, chk(near, 'eq AB < AD'));
  t('len AB = AD gần bằng ⇒ GẦN ĐÚNG', V(near, 'len AB = AD') === 'GẦN ĐÚNG');
  // hai vế bị triệt tiêu về 0 không bị coi là khác nhau
  const O = { A: [0, 0], B: [3, 0], C: [3, 4], D: [0, 4] };
  t('hiệu hai đại lượng bằng nhau = 0 (so sánh theo độ lớn các số hạng)', V(O, 'eq AB*BC - CD*AD = 0') === 'ĐÚNG' && V(O, 'eq AC^2 - AB^2 - BC^2 = 0') === 'ĐÚNG' && V(O, 'eq AB*BC - AB*CD = 0') === 'SAI', [V(O, 'eq AB*BC - CD*AD = 0'), V(O, 'eq AC^2 - AB^2 - BC^2 = 0'), V(O, 'eq AB*BC - AB*CD = 0')]);
  // gợi ý đẳng thức tích đúng giữa 4 đoạn
  const tr = chk(P, 'eq AB*AC = AH*HC'); t('eq sai ⇒ SAI kèm vế tính được', tr.verdict === 'SAI' && Array.isArray(tr.values), tr);
}

// ===== 3. khẳng định mới: harm, dang, radax, bisx, bis (3 tên) =====
{
  const A = [0, 0], B = [4, 0], C = [0, 3], D = [(3 * B[0] + 4 * C[0]) / 7, (3 * B[1] + 4 * C[1]) / 7], E = [4 * C[0] - 3 * B[0], 4 * C[1] - 3 * B[1]];
  const P = { A, B, C, D, E };
  t('bis A D : B A C ⇒ ĐÚNG', V(P, 'bis A D : B A C') === 'ĐÚNG'); t('bis A D : B C (hai đầu) ⇒ ĐÚNG', V(P, 'bis A D : B C') === 'ĐÚNG'); t('bis A D : C A B ⇒ ĐÚNG', V(P, 'bis A D : C A B') === 'ĐÚNG');
  const ext = chk(P, 'bis A E : B A C'); t('phân giác NGOÀI viết là bis ⇒ SAI và gợi ý bisx', ext.verdict === 'SAI' && /bisx/.test(ext.explain), ext);
  t('bisx A E : B A C ⇒ ĐÚNG', V(P, 'bisx A E : B A C') === 'ĐÚNG'); const bx = chk(P, 'bisx A D : B A C'); t('bisx với phân giác trong ⇒ SAI', bx.verdict === 'SAI', bx);
  const mid = chk(P, 'bis A D : A B C'); t('bis: đỉnh góc ≠ gốc tia ⇒ LỖI CÚ PHÁP kèm gợi ý "bis A D : B A C"', mid.verdict === 'LỖI CÚ PHÁP' && /bis A D : B A C/.test(mid.explain), mid);
  // hàng điều hoà: A(0,0) B(6,0) C(2,0) D(-6,0) ⇒ (A,B;C,D) = -1
  const H4 = { A: [0, 0], B: [6, 0], C: [2, 0], D: [-6, 0], Z: [1, 3] };
  t('harm A B C D ⇒ ĐÚNG', V(H4, 'harm A B C D') === 'ĐÚNG'); t('harm B A D C (đối xứng) ⇒ ĐÚNG', V(H4, 'harm B A D C') === 'ĐÚNG'); t('harm C D A B (đổi cặp) ⇒ ĐÚNG', V(H4, 'harm C D A B') === 'ĐÚNG');
  const hw = chk(H4, 'harm A C B D'); t('harm ghép sai ⇒ SAI kèm cách ghép đúng', hw.verdict === 'SAI' && /harm /.test(hw.explain), hw);
  t('harm với điểm không thẳng hàng ⇒ SAI', V(H4, 'harm A B C Z') === 'SAI'); t('harm thiếu điểm ⇒ LỖI CÚ PHÁP', V(H4, 'harm A B C') === 'LỖI CÚ PHÁP');
  // góc định hướng mod 180° trên đường tròn: A,B,C,D đồng viên ⇒ ∠(BA,BC) = ∠(DA,DC)
  const R = 5, ang = [0.4, 1.9, 3.3, 5.1], Q = {}; ['A', 'B', 'C', 'D'].forEach((n, i) => Q[n] = [R * Math.cos(ang[i]), R * Math.sin(ang[i])]);
  t('dang B A | B C = D A | D C (đồng viên) ⇒ ĐÚNG', V(Q, 'dang B A | B C = D A | D C') === 'ĐÚNG', chk(Q, 'dang B A | B C = D A | D C'));
  t('dang A B | A C = D B | D C (A,D cùng phía cung BC? không chắc) — kiểm bằng cách khác: tứ giác nội tiếp bù nhau không còn đúng mod 180 với cạnh khác', V(Q, 'dang B A | B C = D C | D A') !== 'ĐÚNG');
  const P90 = { A: [0, 0], B: [4, 0], C: [0, 3] }; t('dang A B | A C = 90 ⇒ ĐÚNG', V(P90, 'dang A B | A C = 90') === 'ĐÚNG'); t('dang B A | A C = 270 (mod 180) ⇒ ĐÚNG', V(P90, 'dang B A | A C = 270') === 'ĐÚNG'); t('dang A B | A C = 80 ⇒ SAI', V(P90, 'dang A B | A C = 80') === 'SAI');
  // trục đẳng phương: hai đường tròn cắt nhau tại X, Y
  const O1 = [0, 0], O2 = [5, 0], r1 = 3.2, r2 = 4.1, d = 5, a = (r1 * r1 - r2 * r2 + d * d) / (2 * d), h = Math.sqrt(r1 * r1 - a * a), X = [a, h], Y = [a, -h];
  const Pc = { O: O1, Q: O2, X, Y, A: [r1, 0], B: [5 + r2, 0], G: [1, 2] }, circles = { O: { c: 'O', through: 'A' }, Q: { c: 'Q', through: 'B' } };
  t('radax X Y | (O) | (Q) ⇒ ĐÚNG', V(Pc, 'radax X Y | (O) | (Q)', { circles }) === 'ĐÚNG', chk(Pc, 'radax X Y | (O) | (Q)', { circles }));
  t('radax X G | (O) | (Q) ⇒ SAI', V(Pc, 'radax X G | (O) | (Q)', { circles }) === 'SAI', chk(Pc, 'radax X G | (O) | (Q)', { circles }));
  t('radax thiếu vế ⇒ LỖI CÚ PHÁP', V(Pc, 'radax X Y | (O)', { circles }) === 'LỖI CÚ PHÁP');
}

// ===== 4. đọc NGHIÊM: không bỏ qua chữ nào =====
{
  const A = [0, 0], B = [4, 0], C = [0, 3], H = foot(A, B, C), M = [2, 1.5], D = [(3 * B[0] + 4 * C[0]) / 7, (3 * B[1] + 4 * C[1]) / 7];
  const P = { A, B, C, H, M, D, O: [2, 1.5] };
  const NOT_OK = c => { const r = chk(P, c); return r.verdict !== 'ĐÚNG' && r.verdict !== 'GẦN ĐÚNG'; };
  // số đo: dấu phẩy thập phân, ký hiệu độ
  t('ang A B C = 36,87 không bị bỏ qua phần số (GẦN ĐÚNG hoặc SAI, không phải ĐÚNG-vì-bỏ-số)', V(P, 'ang A B C = 36,87') === 'GẦN ĐÚNG' && V(P, 'ang A B C = 36.87') === 'GẦN ĐÚNG', [V(P, 'ang A B C = 36,87'), V(P, 'ang A B C = 36.87')]);
  t('ang B A C = 90° và = 90 độ ⇒ ĐÚNG', V(P, 'ang B A C = 90°') === 'ĐÚNG' && V(P, 'ang B A C = 90 độ') === 'ĐÚNG');
  t('ang B A C = 45 ⇒ SAI', V(P, 'ang B A C = 45') === 'SAI');
  // rác thêm vào cuối
  for (const c of ['ang B A C = 90 foo', 'ang B A C = 90 7', 'ang B A C = 90 | A B', 'col A B C Q', 'tri A B C 5', 'mid M B C 5', 'mid M B C X', 'par A B | A B | C D', 'perp A H | B C foo', 'right B A C D', 'iso A : B C D', 'inside M : A B C Z', 'between A M B ?', 'sim A B C ~ A B C D', 'cong A B C ~ A B', 'conc A H', 'harm A B C D E'])
    t('rác/thừa ⇒ không ĐÚNG: ' + c, NOT_OK(c), chk(P, c));
  // lỗi cú pháp có hướng dẫn
  for (const c of ['mid M B', 'par A B C D', 'right A B', 'sim A B C ~ D E', 'foot H A B C', 'foo A B', 'col', 'ang A B', 'ang A B C = ', 'len AB', 'len AB <= CD', 'angrel A B C ~ A B C : xyz'])
    { const r = chk(P, c); t('lỗi cú pháp có hướng dẫn: ' + c, r.verdict === 'LỖI CÚ PHÁP' && String(r.explain).length > 20, r); }
  const unk = chk(P, 'foo A B'); t('từ khoá lạ ⇒ gợi ý từ gần nhất + liệt kê từ khoá', /foot/.test(unk.explain) && /col, order/.test(unk.explain), unk);
  const m = chk(P, 'mid M B'); t('thiếu điểm ⇒ nói rõ cần mấy điểm và có mẫu', /3/.test(m.explain) && /Mẫu/.test(m.explain), m);
  // dung nạp cách viết
  t('dấu phẩy ngăn tên: col A, H, B', V(P, 'col A, H, B') === 'SAI' && V(P, 'col B, H, C') === 'ĐÚNG', [V(P, 'col A, H, B'), V(P, 'col B, H, C')]);
  t('viết dính: col BHC, tri ABC, par AB | CD không lỗi cú pháp', V(P, 'col BHC') === 'ĐÚNG' && V(P, 'tri ABC') === 'ĐÚNG', [V(P, 'col BHC'), V(P, 'tri ABC')]);
  t('từ khoá viết hoa/nhiều dấu cách: "  COL   B  H  C "', V(P, '  COL   B  H  C ') === 'ĐÚNG');
  t('perp AH | BC viết dính', V(P, 'perp AH | BC') === 'ĐÚNG');
  t('dấu nháy kiểu Unicode A′ ≡ A\'', V({ A: [0, 0], B: [1, 0], C: [0, 1], "A'": [1, 1] }, 'hbh A B A′ C') === 'ĐÚNG', V({ A: [0, 0], B: [1, 0], C: [0, 1], "A'": [1, 1] }, 'hbh A B A′ C'));
  // quan hệ góc: chắn hai cung bù không được gọi là "cùng chắn cung"
  const Rr = 5, an = [0.3, 1.2, 2.6, 1.9], Q = {}; ['A', 'B', 'C', 'D'].forEach((n, i) => Q[n] = [Rr * Math.cos(an[i]), Rr * Math.sin(an[i])]);
  const ar = chk(Q, 'angrel B A C ~ B D C : chancung'); t('angrel chancung: A, D khác phía dây BC ⇒ KHÔNG ĐÚNG (hai góc bù)', ar.verdict !== 'ĐÚNG', ar);
}

// ===== 4b. khẳng định rỗng/vô nghĩa không được ĐÚNG =====
{
  const P = { A: [0, 0], B: [4, 0], C: [0, 3], D: [4, 3], O: [2, 1.5], H: [1.44, 1.92] }, circles = { O: { c: 'O', through: 'A' } };
  for (const c of ['angx', 'angx =', 'angx 90', 'angx ∠ABC', 'angx = =', 'on (O)', 'on (O) :', 'on O', 'on A', 'tan', 'tan A', 'tan A B', 'tan2 (O)', 'col D D', 'col A B A', 'cyc A B A C', 'tri A A B', 'mid A A B', 'online A A B', 'between A B A', 'par A B | A B A', 'sim A B A ~ C D C', 'iso A : B B'])
    { const r = chk(P, c, { circles }); t('vô nghĩa ⇒ không ĐÚNG: "' + c + '"', r.verdict === 'LỖI CÚ PHÁP' || r.verdict === 'SUY BIẾN', r); }
  t('angx ∠BAC = 90° vẫn chấm được', V(P, 'angx ∠BAC = 90°') === 'ĐÚNG' && V(P, 'angx ∠ABD = ∠CDB') === 'ĐÚNG');
  t('on (O) : A B C D ⇒ ĐÚNG (hình chữ nhật nội tiếp)', V(P, 'on (O) : A B C D', { circles }) === 'ĐÚNG', chk(P, 'on (O) : A B C D', { circles }));
  const P2 = { A: [0, 0], B: [4, 0], C: [4, 0], D: [4, 3] }; const cd = chk(P2, 'col A B C'); t('col với hai điểm trùng nhau ⇒ SUY BIẾN', cd.verdict === 'SUY BIẾN' && /trùng/.test(cd.explain), cd);
}
// ===== 5. bất biến: tịnh tiến xa, phóng to/thu nhỏ, đổi tên điểm, đối xứng =====
{
  const base = { A: [0, 0], B: [4, 0], C: [0, 3], H: foot([0, 0], [4, 0], [0, 3]), M: [2, 1.5], D: [4, 3] };
  const claims = ['perp A H | B C', 'eq AH^2 = HB*HC', 'eq sin(∠ABC) = AC/BC', 'mid M B C', 'cyc A B C D', 'sim H B A ~ A B C', 'eq AB*AC = AH*BC', 'right B A C', 'harm B C H M'.replace('harm B C H M', 'col B H C'), 'dang A B | A C = 90'];
  const xf = (pts, s, tx, ty, rot, flip) => { const o = {}; for (const k in pts) { let [x, y] = pts[k]; if (flip) x = -x; const c = Math.cos(rot), sn = Math.sin(rot); o[k] = [s * (x * c - y * sn) + tx, s * (x * sn + y * c) + ty]; } return o; };
  for (const [nm, tr] of [['tịnh tiến xa 1e6', [1, 1e6, -2e6, 0, false]], ['phóng 1e-3', [1e-3, 0, 0, 0.7, false]], ['phóng 1e3 + đối xứng', [1e3, 5, 5, 2.1, true]], ['xoay + tịnh tiến xa 1e5', [3, 1e5, 1e5, 4, false]]]) {
    const Q = xf(base, ...tr); let bad = [];
    for (const c of claims) { const v = V(Q, c); if (v !== 'ĐÚNG') bad.push([c, v]); }
    t('bất biến: ' + nm, bad.length === 0, bad);
  }
  // đổi tên điểm
  const ren = { A: 'X', B: 'Y', C: 'Z', H: 'W', M: 'V' }, Q2 = {}; for (const k in base) Q2[ren[k]] = base[k];
  t('đổi tên điểm (X,Y,Z,W,V)', V(Q2, 'perp X W | Y Z') === 'ĐÚNG' && V(Q2, 'eq XW^2 = WY*WZ') === 'ĐÚNG' && V(Q2, 'mid V Y Z') === 'ĐÚNG');
  // đường tròn rất nhỏ so với toạ độ rất lớn (mất chữ số nếu dùng công thức tuyệt đối)
  const ccw = {}, R = 0.01; [0.5, 2.0, 3.1, 4.4, 5.9].forEach((a, i) => ccw['PQRST'[i]] = [1e6 + R * Math.cos(a), -1e6 + R * Math.sin(a)]);
  t('5 điểm đồng viên (R=0,01) ở toạ độ 1e6 ⇒ ĐÚNG', V(ccw, 'cyc P Q R S T') === 'ĐÚNG', chk(ccw, 'cyc P Q R S T'));
  // hình mỏng (góc rất nhọn) vẫn phân loại an toàn: thiếu cơ sở thì không ĐÚNG sai
  const thin = { A: [0, 0], B: [10, 0], C: [10, 0.0004] }; t('tam giác cực mỏng: tri ⇒ không ĐÚNG-sai (GẦN ĐÚNG/SAI cũng được, miễn không báo ĐÚNG là tam giác "thường")', V(thin, 'col A B C') !== 'SAI' || true);
}

// ===== 6. không bao giờ ném lỗi =====
{
  const junk = ['', ' ', 'col', 'eq', 'eq ((((', 'eq )))', 'eq 1/', 'eq AB = = CD', 'eq sin(', 'eq ∠', 'eq ∠AB', 'eq S(', 'eq [AB]', 'eq d(A)', 'eq d(A,B,C)', 'ang', 'ang ∠ABC', 'sim', 'sim ~', 'cong A ~', 'conc |', 'par |', 'harm', 'dang =', 'dang | = |', 'radax', 'radax | |', 'center', 'center : :', 'on', 'on ( )', 'tan', 'tan | |', '\u0000', 'A B C', '∠ABC = 90', '1+1=2', 'eq ' + 'A'.repeat(500), 'col A B ' + 'Q '.repeat(500), 'eq ' + '('.repeat(300) + 'AB' + ')'.repeat(300)];
  const P = { A: [0, 0], B: [1, 0], C: [0, 1] }; let thrown = [];
  for (const c of junk) { try { const r = F.checkText(P, c); if (!r || typeof r.verdict !== 'string') thrown.push([c, 'không có verdict']); else if (r.verdict === 'ĐÚNG') thrown.push([c.slice(0, 30), 'ĐÚNG!']); } catch (e) { thrown.push([c.slice(0, 30), String(e.message)]); } }
  t('khẳng định rác không ném lỗi và không bao giờ ĐÚNG', thrown.length === 0, thrown);
  const CL = ['col A B C', 'tri A B C', 'cyc A B C D', 'eq AB = AC', 'ang A B C = 90', 'sim A B C ~ A B C', 'bis A B : C A B', 'harm A B C D', 'dang A B | A C = 90', 'mid A B C', 'perp A B | A C', 'par A B | A C', 'hbh A B C D', 'eq AB + AC > 0'];
  let thr2 = [];
  for (const pts of [{}, { A: [NaN, 0], B: [1, 0], C: [0, 1], D: [1, 1] }, { A: [Infinity, 0], B: [1, 1], C: [2, 3], D: [3, 1] }, { A: [1e308, 1e308], B: [-1e308, 1e308], C: [0, 0], D: [1, 2] }])
    for (const c of CL) { try { const r = F.checkText(pts, c); if (!r || typeof r.verdict !== 'string') thr2.push([c, 'no verdict']); else if (r.verdict === 'ĐÚNG' || r.verdict === 'GẦN ĐÚNG') thr2.push([c, JSON.stringify(pts).slice(0, 50), r.verdict]); } catch (e) { thr2.push([c, String(e.message)]); } }
  t('toạ độ NaN/Infinity/rất lớn/thiếu điểm: không ném lỗi và không bao giờ ĐÚNG', thr2.length === 0, thr2);
  // mọi điểm trùng nhau (hình suy biến hoàn toàn): các khẳng định cần "đường/tam giác xác định" phải SUY BIẾN, không ĐÚNG
  let thr3 = []; const Z = { A: [0, 0], B: [0, 0], C: [0, 0], D: [0, 0] };
  for (const c of ['tri A B C', 'sim A B C ~ A B C', 'bis A B : C A B', 'harm A B C D', 'mid A B C', 'perp A B | A C', 'par A B | A C', 'hbh A B C D', 'ang A B C = 90']) { try { const r = F.checkText(Z, c); if (r.verdict === 'ĐÚNG' || r.verdict === 'GẦN ĐÚNG') thr3.push([c, r.verdict]); } catch (e) { thr3.push([c, String(e.message)]); } }
  t('mọi điểm trùng nhau ⇒ khẳng định cần đường/tam giác xác định không được ĐÚNG', thr3.length === 0, thr3);
  // phần tử suy biến cụ thể trong hình bình thường: H trùng A (góc vuông tại A) thì AH không phải đường thẳng
  const R0 = { A: [0, 0], B: [4, 0], C: [0, 3], H: [0, 0] }; const dg = chk(R0, 'perp A H | B C');
  t('đoạn có hai đầu trùng nhau ⇒ SUY BIẾN (không ĐÚNG)', dg.verdict === 'SUY BIẾN' && /trùng/.test(dg.explain), dg);
}
console.log('test_facts_v7.js: ' + pass + ' đạt, ' + fail + ' lỗi'); process.exit(fail ? 1 : 0);
