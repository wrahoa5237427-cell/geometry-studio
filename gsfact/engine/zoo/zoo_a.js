'use strict';
// Kho định lý (phần A): tam giác, điểm đặc biệt, tứ giác. Mỗi mục:
//   id, title, gen(r)→[điểm tự do], build(F)→{pts,circles?}, T: khẳng định ĐÚNG (mọi bản vẽ), X: khẳng định SAI/SUY BIẾN (lỗi AI hay gặp)
//   needs: tính năng engine cần có (để báo riêng nếu chưa có)
const K = require('./kit.js');
const { add, sub, mul, mid, lerp, dist, inter, foot, refl, reflPt, circ3, second, circCirc, rot, incenter, excenter, centroid, ortho, bisFoot, tangPts, onCirc, rng, randTri } = K;
const rot90 = v => [-v[1], v[0]], kcross = K.cross;
const tri = r => randTri(r), triObt = r => randTri(r, 0, 0, true);
const Z = [];
const def = o => Z.push(o);

def({ id: 'midline', title: 'Đường trung bình tam giác', gen: tri,
  build: ([A, B, C]) => ({ pts: { A, B, C, M: mid(A, B), N: mid(A, C) } }),
  T: ['mid M A B', 'mid N A C', 'par M N | B C', 'eq MN = BC/2', 'len MN < BC', 'sim A M N ~ A B C', 'eq AM/AB = AN/AC', 'eq AM*AC = AN*AB', 'tri A M N'],
  X: ['par M N | A B', 'mid M A C', 'sim A M N ~ A C B', 'eq MN = BC', 'col A M C', 'tri M N B'.replace('tri M N B', 'col M N B')] });

def({ id: 'centroid', title: 'Trọng tâm và trung tuyến', gen: tri,
  build: ([A, B, C]) => ({ pts: { A, B, C, M: mid(B, C), N: mid(C, A), P: mid(A, B), G: centroid(A, B, C) } }),
  T: ['center G : A B C : G', 'col A G M', 'conc A M | B N | C P', 'eq AG = 2*GM', 'eq AG/AM = 2/3', 'eq S(GBC) = S(ABC)/3', 'par N P | B C', 'between A G M', 'order A G M'],
  X: ['center G : A B C : O', 'eq AG = GM', 'center G : A B C : H', 'mid G A M', 'order G A M'] });

def({ id: 'circumcenter', title: 'Tâm đường tròn ngoại tiếp', gen: tri,
  build: ([A, B, C]) => ({ pts: { A, B, C, O: circ3(A, B, C).c, D: mid(B, C), M: mid(A, B) }, circles: { O: { c: 'O', through: 'A' } } }),
  T: ['center O : A B C : O', 'on (O) : A B C', 'on (O;A) : B C', 'eq OA = OB = OC', 'iso O : A B', 'angx ∠AOB = 2*∠ACB', 'perp O D | B C', 'perpbis O D | B C', 'perpbis O M | A B', 'cyc A B C'],
  X: ['center O : A B C : I', 'eq OA = AB', 'on (O) : A B C M', 'center O : A B C : H', 'right A O B'] });

def({ id: 'orthocenter', title: 'Trực tâm, chân đường cao, tứ giác nội tiếp', gen: tri,
  build: ([A, B, C]) => ({ pts: { A, B, C, H: ortho(A, B, C), D: foot(A, B, C), E: foot(B, A, C), F: foot(C, A, B) } }),
  T: ['center H : A B C : H', 'perp A H | B C', 'foot D A | B C', 'foot E B | A C', 'foot F C | A B', 'conc A D | B E | C F', 'cyc B C E F', 'cyc A E H F', 'cyc B D H F', 'cyc C D H E', 'sim A E F ~ A B C', 'angx ∠BHC = 180 - ∠BAC', 'eq AH*HD = BH*HE', 'eq HA*HD = HC*HF', 'center H : D E F : I', 'bis D A : E D F', 'cycquad B C E F', 'cycquad A F H E', 'right A D B', 'onseg D B C'],
  X: ['cyc A B H C', 'center H : A B C : I', 'sim A E F ~ A C B', 'tri B D C', 'cycquad B C F E', 'cyc B C D E', 'quad A B D C', 'right A D H'.replace('right A D H', 'right A H D')] });

def({ id: 'incenter', title: 'Tâm đường tròn nội tiếp, tiếp điểm', gen: tri,
  build: ([A, B, C]) => { const I = incenter(A, B, C); return { pts: { A, B, C, I, D: foot(I, B, C), E: foot(I, C, A), F: foot(I, A, B) }, circles: { I: { c: 'I', through: 'D' } } }; },
  T: ['center I : A B C : I', 'bis A I : B A C', 'bis B I : A B C', 'bis C I : A C B', 'angx ∠BIC = 90 + ∠BAC/2', 'foot D I | B C', 'eq ID = IE = IF', 'on (I) : D E F', 'on (I;D) : E F', 'tan B C | (I;D) : D', 'tan A B | (I;D) : F', 'tan C A | (I;D) : E', 'eq AE = AF', 'eq BD = BF', 'eq CD = CE', 'cyc A E I F', 'perp A I | E F', 'eq AB+AC-BC = 2*AE', 'cycquad A F I E', 'onseg D B C'],
  X: ['center I : A B C : O', 'angx ∠BIC = 90 - ∠BAC/2', 'tan A B | (I;D) : D', 'eq AE = BD', 'cycquad A I F E', 'bis A I : B A I'.replace('bis A I : B A I', 'bis A I : B A D')] });

def({ id: 'euler', title: 'Đường thẳng Euler và đường tròn chín điểm', gen: tri,
  build: ([A, B, C]) => { const O = circ3(A, B, C).c, H = ortho(A, B, C), Q = mid(O, H); return { pts: { A, B, C, O, H, G: centroid(A, B, C), Q, L: mid(B, C), M: mid(C, A), N: mid(A, B), D: foot(A, B, C), E: foot(B, A, C), F: foot(C, A, B), X: mid(A, H), Y: mid(B, H), Z: mid(C, H) } }; },
  T: ['col O G H', 'eq HG = 2*GO', 'mid Q O H', 'center Q : A B C : N', 'cyc L M N D E F X Y Z', 'on (Q;L) : D E F X Y Z M N', 'eq QL = OA/2', 'between O G H', 'order O G H'],
  X: ['col O G L', 'cyc L M N A', 'mid Q O G', 'order G O H', 'eq HG = GO'] });

def({ id: 'angbis', title: 'Phân giác trong và định lý đường phân giác', gen: tri,
  build: ([A, B, C]) => ({ pts: { A, B, C, D: bisFoot(A, B, C) } }),
  T: ['bis A D : B A C', 'eq DB/DC = AB/AC', 'eq DB*AC = DC*AB', 'onseg D B C', 'eq BD = AB*BC/(AB+AC)', 'eq AD*AD = AB*AC - DB*DC', 'ang B A D = ang D A C', 'sim A B D ~ A B D'.replace('sim A B D ~ A B D', 'tri A B D')],
  X: ['eq DB/DC = AC/AB', 'mid D B C', 'foot D A | B C', 'bis A D : B A C'.replace('bis A D : B A C', 'bis B D : A B C'), 'ang B A D = ang A D B'] });

def({ id: 'righttri', title: 'Tam giác vuông: đường cao, trung tuyến, hệ thức lượng', gen: r => { const [A, B] = [[r.range(-5, 5), r.range(-5, 5)], [r.range(-5, 5), r.range(-5, 5)]]; if (dist(A, B) < 4) return Z.find(z => z.id === 'righttri').gen(r); return [A, B, [r.range(-1, 1) * 3 + 1, r.range(2, 5)]]; },
  build: ([A, B, K]) => { const u = sub(B, A), kk = K[1] / 5, k = kk < 0.5 ? 0.45 + 0.35 * (kk / 0.5) : 1.3 + 0.6 * ((kk - 0.5) / 0.5), C = add(A, mul(rot90(u), k)); const M = mid(B, C), H = foot(A, B, C); return { pts: { A, B, C, M, H }, circles: { M: { c: 'M', through: 'A' } } }; },
  T: ['right B A C', 'eq BC*BC = AB*AB+AC*AC', 'eq AM = BC/2', 'eq AM = BM = CM', 'eq AH*BC = AB*AC', 'eq AB*AB = BH*BC', 'eq AH*AH = BH*HC', 'sim H B A ~ A B C', 'sim H A C ~ A B C', 'sim H B A ~ H A C', 'on (M;A) : B C', 'diam B C : A', 'iso M : A B', 'foot H A | B C', 'ang B A C = 90', 'angx ∠ABC + ∠ACB = 90', 'eq AB^2+AC^2 = BC^2'],
  X: ['sim H B A ~ A C B', 'right A B C', 'eq AH = AM', 'right B C A', 'diam A B : C', 'eq AB*AB = BH*HC'], needs: ['pow'] });

def({ id: 'thales', title: 'Định lý Thales (đường thẳng song song một cạnh)', gen: r => [...tri(r), [r.range(0.3, 0.7), 0]],
  build: ([A, B, C, T]) => { const t = T[0]; return { pts: { A, B, C, D: lerp(A, B, t), E: lerp(A, C, t) } }; },
  T: ['par D E | B C', 'sim A D E ~ A B C', 'eq AD/AB = AE/AC', 'eq DE/BC = AD/AB', 'thang D E C B', 'onseg D A B', 'onseg E A C', 'cquad D E C B'],
  X: ['sim A D E ~ A C B', 'par D E | A B', 'thang D C E B', 'eq AD = AE', 'cquad D C E B'] });

def({ id: 'parallelogram', title: 'Hình bình hành', gen: r => { const A = [r.range(-3, 3), r.range(-3, 3)], B = add(A, [r.range(3, 7), r.range(-1, 1)]), D = add(A, [r.range(-2, 2), r.range(2.5, 5)]); return [A, B, D]; },
  build: ([A, B, D]) => { const C = add(B, sub(D, A)); return { pts: { A, B, C, D, O: mid(A, C) } }; },
  T: ['hbh A B C D', 'mid O A C', 'mid O B D', 'par A B | D C', 'par A D | B C', 'eq AB = DC', 'eq AD = BC', 'cquad A B C D', 'eq S(ABC) = S(ACD)', 'eq S(ABCD) = 2*S(ABC)', 'angx ∠ABC + ∠BCD = 180', 'ang A B C = ang C D A', 'segcross A C | B D', 'inter O : A C | B D', 'quad A B C D'],
  X: ['hbh A B D C', 'hcn A B C D', 'thoi A B C D', 'quad A B D C', 'eq AC = BD', 'perp A C | B D', 'hbh B A C D'.replace('hbh B A C D', 'hbh A C B D')] });

def({ id: 'rectangle', title: 'Hình chữ nhật', gen: r => [[r.range(-3, 3), r.range(-3, 3)], [r.range(4, 8), r.range(-2, 2)], [r.range(1.5, 4), 0]],
  build: ([A, B, K]) => { const u = sub(B, A), D = add(A, mul(rot90(u), K[0] / dist(A, B) * (dist(A, B) > 0 ? 1 : 1))), C = add(B, sub(D, A)); return { pts: { A, B, C, D, O: mid(A, C) }, circles: { O: { c: 'O', through: 'A' } } }; },
  T: ['hcn A B C D', 'hbh A B C D', 'eq AC = BD', 'cyc A B C D', 'cycquad A B C D', 'right A B C', 'right B C D', 'perp A B | B C', 'on (O;A) : A B C D', 'diam A C : B D', 'iso O : A B', 'mid O B D'],
  X: ['thoi A B C D', 'vuong A B C D', 'cycquad A C B D', 'hcn A B D C', 'eq AB = BC', 'perp A C | B D'] });

def({ id: 'rhombus', title: 'Hình thoi', gen: r => [[r.range(-3, 3), r.range(-3, 3)], [r.range(4, 8), r.range(-1, 1)], [r.range(-1, 1), r.range(2.5, 5)]],
  build: ([A, B, K]) => { const L = dist(A, B), v = sub(K, A); if (Math.abs(kcross(sub(B, A), v)) < 0.15 * L * Math.hypot(v[0], v[1])) throw new Error('hình thoi quá mỏng (góc < 9°): engine coi góc ~0 là suy biến'); const D = add(A, mul(v, L / Math.hypot(v[0], v[1]))), C = add(B, sub(D, A)); return { pts: { A, B, C, D, O: mid(A, C) } }; },
  T: ['thoi A B C D', 'hbh A B C D', 'perp A C | B D', 'bis A C : B A D', 'bis B D : A B C', 'eq AB = BC = CD = DA', 'mid O A C', 'right A O B', 'cquad A B C D'],
  X: ['vuong A B C D', 'thoi A B D C', 'eq AC = BD', 'hcn A B C D', 'cycquad A B C D'] });

def({ id: 'square', title: 'Hình vuông', gen: r => [[r.range(-3, 3), r.range(-3, 3)], [r.range(4, 8), r.range(-2, 2)]],
  build: ([A, B]) => { const D = add(A, rot90(sub(B, A))), C = add(B, sub(D, A)); return { pts: { A, B, C, D, O: mid(A, C) } }; },
  T: ['vuong A B C D', 'hcn A B C D', 'thoi A B C D', 'eq AC = BD', 'perp A C | B D', 'cycquad A B C D', 'right A O B', 'iso O : A B', 'ang C A B = 45', 'angx ∠CAB = ∠CAD', 'eq AC*AC = 2*AB*AB'],
  X: ['equi A B C', 'ang A C B = 60', 'vuong A B D C', 'ang C A B = 30', 'eq AC = AB'] });

def({ id: 'isotrap', title: 'Hình thang cân', gen: r => [[r.range(2, 5), r.range(0, 1)], [r.range(1, 2.2), r.range(2.5, 5)]],
  build: ([P1, P2]) => ({ pts: { A: [-P1[0], P1[1]], B: [P1[0], P1[1]], C: [P2[0], P2[1]], D: [-P2[0], P2[1]] } }),
  T: ['thangcan A B C D', 'thang A B C D', 'par A B | D C', 'eq AD = BC', 'eq AC = BD', 'cycquad A B C D', 'ang D A B = ang A B C', 'cquad A B C D'],
  X: ['hbh A B C D', 'thangcan A B D C', 'eq AB = CD', 'thang A D C B'.replace('thang A D C B', 'thang A B D C'), 'hcn A B C D'] });

def({ id: 'kite', title: 'Hình diều', gen: r => [[r.range(2, 4), r.range(1.5, 3)], [r.range(1.5, 4), 0]],
  build: ([P, Q]) => ({ pts: { A: [-P[0], 0], B: [0, P[1]], C: [Q[0], 0], D: [0, -P[1]] } }),
  T: ['dieu A B C D', 'perp A C | B D', 'bis A C : B A D', 'eq AB = AD', 'eq CB = CD', 'cquad A B C D'],
  X: ['thoi A B C D', 'dieu A B D C', 'eq AB = CB', 'hbh A B C D'] });

def({ id: 'altangle', title: 'Góc so le trong, đồng vị', gen: r => [...tri(r), [r.range(0.5, 1.5), 0]],
  build: ([A, B, C, T]) => { const t = T[0], D = add(A, mul(sub(B, C), t)), E = add(A, mul(sub(C, B), t)); return { pts: { A, B, C, D, E } }; },
  T: ['par A D | B C', 'ang D A B = ang A B C', 'angx ∠DAB = ∠ABC', 'angrel D A B ~ A B C : soletrong', 'angrel D A B ~ A B C : equal', 'col D A E', 'ang E A C = ang A C B', 'angx ∠DAB + ∠BAC + ∠CAE = 180', 'between D A E'],
  X: ['ang D A B = ang A C B', 'angrel D A B ~ A B C : dongvi', 'ang E A C = ang A B C', 'angx ∠DAB = ∠BAC'] });

def({ id: 'isoceles', title: 'Tam giác cân và đường cao đồng thời trung tuyến', gen: r => { const A = [r.range(-2, 2), r.range(3, 6)], M = [r.range(-2, 2), r.range(-2, 0)]; return [A, M, [r.range(1.5, 3), 0]]; },
  build: ([A, M, S]) => { const u = sub(A, M), n = rot90(u), s = dist(S, M) * 0.6 / dist(A, M) + 0.2; const B = add(M, mul(n, s)), C = sub(mul(M, 2), B); return { pts: { A, B, C, M } }; },
  T: ['iso A : B C', 'foot M A | B C', 'mid M B C', 'bis A M : B A C', 'ang A B C = ang A C B', 'eq AB = AC', 'perpbis A M | B C', 'sim A M B ~ A M C', 'cong A M B ~ A M C', 'tri A B C'],
  X: ['iso B : A C', 'equi A B C', 'sim A M B ~ A C M', 'cong A M B ~ A B M', 'right B A C'.replace('right B A C', 'ang B A C = 90')] });

def({ id: 'equilateral', title: 'Tam giác đều', gen: r => [[r.range(-3, 3), r.range(-3, 3)], [r.range(3, 7), r.range(-2, 2)]],
  build: ([A, B]) => { const C = rot(B, A, Math.PI / 3); return { pts: { A, B, C, G: centroid(A, B, C), M: mid(B, C) } }; },
  T: ['equi A B C', 'ang A B C = 60', 'center G : A B C : G', 'center G : A B C : O', 'center G : A B C : H', 'center G : A B C : I', 'iso A : B C', 'iso B : A C', 'iso C : A B', 'cong A B C ~ B C A', 'sim A B C ~ C A B', 'foot M A | B C', 'eq AM*AM = 3*BM*BM'],
  X: ['right A B C', 'ang A B C = 90', 'center G : A B C : Ia', 'ang A B C = 45', 'foot M A | A B'] });

def({ id: 'exterior', title: 'Góc ngoài của tam giác', gen: r => [...tri(r), [r.range(0.4, 1.2), 0]],
  build: ([A, B, C, T]) => ({ pts: { A, B, C, D: add(C, mul(sub(C, B), T[0])) } }),
  T: ['ext A C D of A B C', 'angx ∠ACD = ∠CAB + ∠CBA', 'angx ∠ACD = 180 - ∠ACB', 'col B C D', 'order B C D', 'between B C D', 'tri A C D', 'ang B C D = 180'],
  X: ['ext A B D of A B C', 'angx ∠ACD = ∠CAB', 'order B D C', 'tri B C D', 'ext B C D of A B C'.replace('ext B C D of A B C', 'ext A C B of A B C')] });

const convexQuad = P => { let s = 0; for (let i = 0; i < 4; i++) { const c = K.cross(sub(P[(i + 1) % 4], P[i]), sub(P[(i + 2) % 4], P[(i + 1) % 4])); if (Math.abs(c) < 3) return false; const g = c > 0 ? 1 : -1; if (!s) s = g; else if (s !== g) return false; } return true; };
const randConvexQuad = r => { for (;;) { const a = [], base = r.range(0, 6.28); for (let i = 0; i < 4; i++) { const th = base + i * Math.PI / 2 + r.range(-0.5, 0.5), R = r.range(3, 6); a.push([R * Math.cos(th), R * Math.sin(th)]); } if (convexQuad(a)) return a; } };
def({ id: 'varignon', title: 'Định lý Varignon (trung điểm các cạnh tứ giác)', gen: randConvexQuad,
  build: ([A, B, C, D]) => { const M = mid(A, B), N = mid(B, C), P = mid(C, D), Q = mid(D, A); return { pts: { A, B, C, D, M, N, P, Q, O: mid(M, P) } }; },
  T: ['hbh M N P Q', 'par M N | A C', 'par N P | B D', 'eq MN = AC/2', 'eq S(MNPQ) = S(ABCD)/2', 'mid O M P', 'mid O N Q', 'cquad A B C D', 'cquad M N P Q'],
  X: ['hbh M N Q P', 'hcn M N P Q', 'thoi M N P Q', 'eq S(MNPQ) = S(ABCD)/3', 'quad M N Q P'] });

def({ id: 'trapmid', title: 'Đường trung bình hình thang', gen: r => [[r.range(-6, -3), r.range(-1, 1)], [r.range(2, 5), r.range(-1, 1)], [r.range(0.5, 2), r.range(2.5, 5)], [r.range(0.35, 0.6), 0]],
  build: ([A, B, C, K]) => { const D = sub(C, mul(sub(B, A), K[0])); return { pts: { A, B, C, D, M: mid(A, D), N: mid(B, C) } }; },
  T: ['thang A B C D', 'par M N | A B', 'par M N | D C', 'eq MN = (AB+CD)/2', 'mid M A D', 'mid N B C', 'cquad A B C D'],
  X: ['eq MN = AB', 'par M N | A D', 'hbh A B C D', 'eq MN = AB+CD'] });

def({ id: 'areas', title: 'Diện tích tam giác, tỉ số diện tích', gen: tri,
  build: ([A, B, C]) => ({ pts: { A, B, C, D: bisFoot(A, B, C), M: mid(B, C), G: centroid(A, B, C) } }),
  T: ['eq S(ABD)/S(ACD) = BD/DC', 'eq S(ABD)+S(ADC) = S(ABC)', 'eq S(ABM) = S(ACM)', 'eq S(GAB) = S(GBC) = S(GCA)', 'eq S(ABD)/S(ACD) = AB/AC', 'eq S(ABM)*2 = S(ABC)'],
  X: ['eq S(ABD) = S(ACD)', 'eq S(ABD)/S(ACD) = AC/AB', 'eq S(GAB) = S(ABC)/2', 'eq S(ABM) = S(ABC)'] });

def({ id: 'homothety', title: 'Phép vị tự', gen: r => [...tri(r), [r.range(-5, 5), r.range(-5, 5)], [r.pick([-2, -1.5, -0.6, 0.5, 1.6, 2.5]), 0]],
  build: ([A, B, C, O, Kk]) => { const k = Kk[0], f = P => add(O, mul(sub(P, O), k)); return { pts: { A, B, C, O, U: f(A), V: f(B), W: f(C) } }; },
  T: ['par A B | U V', 'par B C | V W', 'col O A U', 'col O B V', 'conc A U | B V | C W', 'sim A B C ~ U V W', 'eq OU/OA = OV/OB', 'eq UV/AB = OU/OA', 'tri U V W'],
  X: ['sim A B C ~ U W V', 'par A B | V W', 'eq OU = OA', 'col O A V'] });

def({ id: 'varia', title: 'Tam giác: các điểm bẫy thứ tự đỉnh và suy biến (lỗi AI hay gặp)', gen: r => [...tri(r), [r.range(0.3, 0.7), 0], [r.range(0.3, 0.7), 0]],
  build: ([A, B, C, T, T2]) => ({ pts: { A, B, C, D: lerp(B, C, T[0]), E: lerp(A, B, T2[0]) } }),
  T: ['tri A B D', 'tri A D C', 'angx ∠ADB + ∠ADC = 180', 'ang B D C = 180', 'col B D C', 'order B D C', 'between B D C', 'quad A B C D'.replace('quad A B C D', 'tri A E D'), 'tri B E D'],
  X: ['tri B D C', 'quad A B D C', 'cyc A B D C', 'sim A B D ~ A D C', 'ang B D C = 60', 'col A D E', 'order D B C', 'cquad A B D C', 'tri A B E', 'tri B E A'.replace('tri B E A', 'col A E C')] });


def({ id: 'quadorder', title: 'Thứ tự đỉnh tứ giác lồi (ABCD khác ABDC)', gen: randConvexQuad,
  build: ([A, B, C, D]) => ({ pts: { A, B, C, D } }),
  T: ['quad A B C D', 'cquad A B C D', 'quad B C D A', 'quad D C B A', 'cquad C D A B', 'cquad A D C B', 'tri A B C', 'tri A B D'],
  X: ['quad A B D C', 'quad A C B D', 'cquad A C B D', 'quad A C D B', 'cquad A B D C', 'quad A D B C', 'cyc A B C D'] });

def({ id: 'quadconcave', title: 'Tứ giác lõm (điểm D nằm trong tam giác ABC)', gen: r => [...tri(r), [r.range(0.2, 0.45), r.range(0.2, 0.4)]],
  build: ([A, B, C, W]) => { const a = W[0], b = W[1]; const D = add(A, add(mul(sub(B, A), a), mul(sub(C, A), b))); return { pts: { A, B, C, D } }; },
  T: ['quad A B C D', 'quad A B D C', 'quad A D B C', 'inside D : A B C', 'tri A B D', 'tri B C D'],
  X: ['cquad A B C D', 'cquad A B D C', 'cyc A B C D', 'cquad A D B C', 'hbh A B C D'] });

module.exports = Z;
