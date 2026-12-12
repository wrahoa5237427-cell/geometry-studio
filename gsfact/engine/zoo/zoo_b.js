'use strict';
// Kho định lý (phần B): đường tròn, tiếp tuyến, phương tích, định lý kinh điển.
const K = require('./kit.js');
const { add, sub, mul, mid, lerp, dist, inter, foot, refl, reflPt, circ3, lineCirc, second, circCirc, rot, incenter, excenter, centroid, ortho, bisFoot, tangPts, onCirc, rng, randTri, cross, dot, len } = K;
const rot90 = v => [-v[1], v[0]], unit = v => mul(v, 1 / len(v)), tri = r => randTri(r);
const Z = []; const def = o => Z.push(o);
const TAU = Math.PI * 2;
// các điểm tự do nằm theo GÓC (đã sắp tăng dần, cách nhau ≥ gap rad) quanh tâm O: build sẽ chiếu lên đường tròn
function ringFree(r, O, R, n, gap = 0.4) { for (;;) { const a = []; for (let i = 0; i < n; i++) a.push(r.range(0, TAU)); a.sort((x, y) => x - y); let ok = true; for (let i = 0; i < n; i++) { const d = (a[(i + 1) % n] - a[i] + TAU) % TAU; if (d < gap) ok = false; } if (ok) return a.map(t => { const k = r.range(0.7, 1.3); return [O[0] + R * k * Math.cos(t), O[1] + R * k * Math.sin(t)]; }); } }
const circO = r => [[r.range(-3, 3), r.range(-3, 3)], null];

def({ id: 'inscribed', title: 'Góc nội tiếp, góc ở tâm', gen: r => { const O = [r.range(-2, 2), r.range(-2, 2)], R = r.range(3, 6), th = r.range(0, TAU), al = r.range(3.4, 5.2), pos = [0, al * r.range(0.28, 0.4), al * r.range(0.6, 0.72), al, al + (TAU - al) * r.range(0.4, 0.6)].map(x => th + x); return [O, [O[0] + R, O[1]], ...pos.map(t => [O[0] + R * r.range(0.8, 1.2) * Math.cos(t), O[1] + R * r.range(0.8, 1.2) * Math.sin(t)])]; },
  build: ([O, Q, a, c, d, b, e]) => { const R = dist(O, Q), f = p => onCirc(O, R, p); return { pts: { O, A: f(a), C: f(c), D: f(d), B: f(b), E: f(e) }, circles: { O: { c: 'O', through: 'A' } } }; },
  T: ['ang A C B = ang A D B', 'angrel A C B ~ A D B : chancung', 'cyc A B C D E', 'on (O) : A B C D E', 'angx ∠AOB = 2*∠ACB', 'angx ∠AEB + ∠ACB = 180', 'cycquad A C D B', 'cycquad A C D B', 'angx ∠ACB = ∠ADB'],
  X: ['ang A C B = ang A E B', 'angrel A C B ~ A E B : chancung', 'angx ∠AOB = ∠ACB', 'cycquad A C B D', 'ang A E B = ang A D B', 'angx ∠AEB = 2*∠ACB'] });

def({ id: 'thalescircle', title: 'Góc nội tiếp chắn nửa đường tròn', gen: r => [[r.range(-4, -1), r.range(-2, 2)], [r.range(2, 5), r.range(-2, 2)], [r.range(-2, 2), r.range(2, 5)]],
  build: ([A, B, Q]) => { const O = mid(A, B), R = dist(A, B) / 2; return { pts: { A, B, C: onCirc(O, R, Q), O }, circles: { O: { c: 'O', through: 'A' } } }; },
  T: ['right A C B', 'diam A B : C', 'on (O;A) : A B C', 'eq OC = AB/2', 'iso O : A C', 'eq OA = OB = OC', 'mid O A B', 'on (O) : C'],
  X: ['right C A B', 'right A B C', 'diam A C : B', 'eq OC = AB', 'mid O A C'] });

def({ id: 'cycquad', title: 'Tứ giác nội tiếp, Ptolemy, hai cát tuyến trong', gen: r => { const O = [r.range(-2, 2), r.range(-2, 2)], R = r.range(3, 6); return [O, [O[0] + R, O[1]], ...ringFree(r, O, R, 4, 0.7)]; },
  build: ([O, Q, a, b, c, d]) => { const R = dist(O, Q), f = p => onCirc(O, R, p), A = f(a), B = f(b), C = f(c), D = f(d); return { pts: { A, B, C, D, M: inter(A, C, B, D), O }, circles: { O: { c: 'O', through: 'A' } } }; },
  T: ['cycquad A B C D', 'cyc A B C D', 'angx ∠DAB + ∠BCD = 180', 'angx ∠ABC + ∠CDA = 180', 'eq AC*BD = AB*CD+AD*BC', 'ang B A C = ang B D C', 'ang A B D = ang A C D', 'eq MA*MC = MB*MD', 'sim M A B ~ M D C', 'segcross A C | B D', 'inter M : A C | B D', 'cquad A B C D', 'on (O) : A B C D', 'inside M : A B C D'],
  X: ['cycquad A B D C', 'eq AC*BD = AB*CD', 'ang B A C = ang B C A', 'sim M A B ~ M C D', 'ang B A C = ang A B D', 'cycquad A C B D'] });

def({ id: 'tangents', title: 'Hai tiếp tuyến từ một điểm', gen: r => { const O = [r.range(-2, 2), r.range(-2, 2)], R = r.range(2, 4); return [O, [O[0] + R, O[1]], add(O, mul([Math.cos(r.range(0, TAU)), Math.sin(r.range(0, TAU))], 0)), [r.range(5, 9), r.range(-1, 1)]]; },
  build: ([O, Q, , P0]) => { const R = dist(O, Q), P = add(O, mul(unit(sub(P0, O)), Math.max(1.8 * R, dist(P0, O)))), [A, B] = tangPts(P, O, R), M = inter(O, P, A, B); return { pts: { O, P, A, B, M }, circles: { O: { c: 'O', through: 'A' } } }; },
  T: ['tan P A | (O) : A', 'tan P B | (O) : B', 'eq PA = PB', 'perp O A | P A', 'cyc P A O B', 'bis P O : A P B', 'perp O P | A B', 'iso P : A B', 'cong P A O ~ P B O', 'mid M A B', 'eq OM*OP = OA*OA', 'right P A O', 'cycquad P A O B', 'on (O) : A B', 'eq PM*PO = PA*PA', 'diam P O : A B'],
  X: ['tan P A | (O) : B', 'eq PA = PO', 'right A P O', 'cycquad P A B O', 'cong P A O ~ P O B', 'mid M O P', 'diam A B : P'] });

def({ id: 'tanchord', title: 'Góc giữa tia tiếp tuyến và dây cung', gen: r => { const O = [r.range(-2, 2), r.range(-2, 2)], R = r.range(3, 5); return [O, [O[0] + R, O[1]], ...ringFree(r, O, R, 3, 0.9), [r.range(1.5, 4), 0]]; },
  build: ([O, Q, a, b, c, W]) => { const R = dist(O, Q), f = p => onCirc(O, R, p), A = f(a), B = f(b), C = f(c); let d = rot90(sub(A, O)); const sC = Math.sign(cross(sub(B, A), sub(C, A))); if (Math.sign(cross(sub(B, A), d)) === sC) d = mul(d, -1); const P = add(A, mul(unit(d), W[0])); return { pts: { O, A, B, C, P }, circles: { O: { c: 'O', through: 'A' } } }; },
  T: ['tan A P | (O) : A', 'angx ∠PAB = ∠ACB', 'ang P A B = ang A C B', 'perp O A | A P'],
  X: ['ang P A B = ang A B C', 'angx ∠PAB = 2*∠ACB', 'tan A P | (O) : P', 'ang P A B = ang B A C'] });

def({ id: 'power', title: 'Phương tích của một điểm, hai cát tuyến, tiếp tuyến', gen: r => { const O = [r.range(-2, 2), r.range(-2, 2)], R = r.range(2.5, 4), P = add(O, mul([Math.cos(r.range(0, TAU)), Math.sin(r.range(0, TAU))], R * r.range(2, 3.5))); const d = unit(sub(O, P)), half = Math.asin(R / dist(P, O)); const f = (s) => add(P, mul(rot(add(P, d), P, s * half * r.range(0.25, 0.8)), 0)); const dir = s => { const v = rot(add(P, mul(d, 5)), P, s * half * r.range(0.25, 0.8)); return v; }; return [O, [O[0] + R, O[1]], P, dir(1), dir(-1)]; },
  build: ([O, Q, P, F1, F2]) => { const R = dist(O, Q), srt = (X) => lineCirc(P, X, O, R).sort((u, v) => dist(u, P) - dist(v, P)), [A, B] = srt(F1), [C, D] = srt(F2), [T1] = tangPts(P, O, R); return { pts: { O, P, A, B, C, D, T: T1 }, circles: { O: { c: 'O', through: 'A' } } }; },
  T: ['eq PA*PB = PC*PD', 'eq PT*PT = PA*PB', 'eq PT^2 = PC*PD', 'sim P A C ~ P D B', 'cyc A B C D', 'order P A B', 'order P C D', 'tan P T | (O) : T', 'cycquad A C D B', 'cycquad A B D C', 'on (O) : A B C D T'],
  X: ['eq PA*PC = PB*PD', 'eq PA*PB = PT', 'sim P A C ~ P B D', 'cycquad A B C D', 'tan P T | (O) : A', 'order A P B'], needs: ['pow'] });

def({ id: 'tangcircles', title: 'Hai đường tròn tiếp xúc ngoài', gen: r => [[r.range(-6, -2), r.range(-2, 2)], [r.range(2, 6), r.range(-2, 2)], [r.range(0.3, 0.7), 0], [r.range(1, 3), 0]],
  build: ([O, Q, S, W]) => { const T = lerp(O, Q, S[0]), U = add(T, mul(unit(rot90(sub(Q, O))), W[0])); return { pts: { O, Q, T, U } }; },
  T: ['tan2 (O;T) | (Q;T)', 'col O T Q', 'between O T Q', 'eq OQ = OT+TQ', 'tan U T | (O;T) : T', 'tan U T | (Q;T) : T', 'perp U T | O Q', 'order O T Q'],
  X: ['between T O Q', 'eq OQ = OT', 'tan U T | (O;T) : U', 'perp U T | U O'.replace('perp U T | U O', 'perp U O | O Q')] });

def({ id: 'tanin', title: 'Hai đường tròn tiếp xúc trong', gen: r => [[r.range(-3, 3), r.range(-3, 3)], [r.range(3, 7), r.range(-2, 2)], [r.range(0.3, 0.7), 0]],
  build: ([O, T0, S]) => { const T = add(O, mul(sub(T0, O), 1)), Q = lerp(O, T, S[0]); return { pts: { O, Q, T } }; },
  T: ['tan2 (O;T) | (Q;T)', 'col O Q T', 'between O Q T', 'eq OQ = OT-QT', 'order O Q T'],
  X: ['between Q O T', 'eq OQ = OT+QT', 'between O T Q'] });

def({ id: 'radaxis', title: 'Ba đường tròn, ba trục đẳng phương đồng quy', gen: r => [...tri(r), [r.range(0.3, 0.9), 0]],
  build: ([O, Q, R, E]) => { const d12 = dist(O, Q), d23 = dist(Q, R), d13 = dist(O, R), eps = E[0] * Math.min(d12, d23, d13) * 0.4, r1 = (d12 + d13 - d23) / 2 + eps, r2 = (d12 + d23 - d13) / 2 + eps, r3 = (d13 + d23 - d12) / 2 + eps; const [A, B] = circCirc(O, r1, Q, r2), [C, D] = circCirc(Q, r2, R, r3), [E1, F] = circCirc(O, r1, R, r3); return { pts: { O, Q, R, A, B, C, D, E: E1, F }, circles: { O: { c: 'O', through: 'A' }, Q: { c: 'Q', through: 'A' }, R: { c: 'R', through: 'C' } } }; },
  T: ['conc A B | C D | E F', 'perp A B | O Q', 'perp C D | Q R', 'perp E F | O R', 'perpbis O Q | A B', 'eq OA = OB', 'on (O) : A B E F', 'on (Q) : A B C D', 'on (R) : C D E F'],
  X: ['conc A B | C E | D F', 'perp A B | O R', 'on (O) : A B C', 'eq OA = QA'] });

def({ id: 'simson', title: 'Đường thẳng Simson', gen: r => [...tri(r), [r.range(-6, 6), r.range(-6, 6)], [r.range(0.2, 0.5), r.range(0.2, 0.4)], [r.range(-3, 3), r.range(-3, 3)]],
  build: ([A, B, C, Fp, W]) => { const cc = circ3(A, B, C), O = cc.c, R = cc.r, P = onCirc(O, R, Fp), P2 = add(A, add(mul(sub(B, A), W[0]), mul(sub(C, A), W[1]))); return { pts: { A, B, C, O, P, D: foot(P, B, C), E: foot(P, C, A), F: foot(P, A, B), P2, D2: foot(P2, B, C), E2: foot(P2, C, A), F2: foot(P2, A, B) }, circles: { O: { c: 'O', through: 'A' } } }; },
  T: ['col D E F', 'perp P D | B C', 'foot D P | B C', 'foot E P | C A', 'foot F P | A B', 'on (O) : A B C P', 'cyc A B C P', 'cyc P D C E', 'cyc P F B D', 'cyc P F A E'],
  X: ['col D2 E2 F2', 'cyc A B C P2', 'on (O) : P2', 'col D E F2', 'cyc P D C F'] });

def({ id: 'miquel', title: 'Điểm Miquel', gen: r => [...tri(r), [r.range(0.25, 0.75), 0], [r.range(0.25, 0.75), 0], [r.range(0.25, 0.75), 0]],
  build: ([A, B, C, t1, t2, t3]) => { const D = lerp(B, C, t1[0]), E = lerp(C, A, t2[0]), F = lerp(A, B, t3[0]), c1 = circ3(A, E, F), c2 = circ3(B, D, F), cand = circCirc(c1.c, c1.r, c2.c, c2.r), M = dist(cand[0], F) > dist(cand[1], F) ? cand[0] : cand[1]; return { pts: { A, B, C, D, E, F, M } }; },
  T: ['cyc A E F M', 'cyc B D F M', 'cyc C D E M', 'tri D E F'],
  X: ['cyc A B C M', 'cyc D E F M', 'cyc A D F M', 'col A M D'] });

def({ id: 'butterfly', title: 'Bài toán cánh bướm', gen: r => { const O = [r.range(-2, 2), r.range(-2, 2)], R = r.range(4, 6), M = add(O, mul([Math.cos(r.range(0, TAU)), Math.sin(r.range(0, TAU))], R * r.range(0.25, 0.6))); return [O, [O[0] + R, O[1]], M, add(M, mul([Math.cos(r.range(0.2, 1.2)), Math.sin(r.range(0.2, 1.2))], 2)), add(M, mul([Math.cos(r.range(1.9, 2.9)), Math.sin(r.range(1.9, 2.9))], 2))]; },
  build: ([O, Q, M, F1, F2]) => { const R = dist(O, Q), pq = lineCirc(M, add(M, rot90(sub(M, O))), O, R), [P, Q2] = pq, [A, B] = lineCirc(M, F1, O, R), [C, D] = lineCirc(M, F2, O, R); const Xp = inter(A, D, P, Q2), Yp = inter(B, C, P, Q2); return { pts: { O, M, P, Q: Q2, A, B, C, D, X: Xp, Y: Yp }, circles: { O: { c: 'O', through: 'P' } } }; },
  T: ['mid M P Q', 'mid M X Y', 'eq MX = MY', 'on (O) : P Q A B C D', 'col X M Y', 'perp O M | P Q'],
  X: ['mid M A B', 'eq MX = MP', 'mid X M Y', 'perp O M | A B'] });

def({ id: 'pascal', title: 'Định lý Pascal', gen: r => { const O = [r.range(-2, 2), r.range(-2, 2)], R = r.range(3, 6); return [O, [O[0] + R, O[1]], ...ringFree(r, O, R, 6, 0.5)]; },
  build: ([O, Q, ...p]) => { const R = dist(O, Q), [A, B, C, D, E, F] = p.map(x => onCirc(O, R, x)); return { pts: { O, A, B, C, D, E, F, X: inter(A, B, D, E), Y: inter(B, C, E, F), Z: inter(C, D, F, A), W: inter(B, D, A, E) }, circles: { O: { c: 'O', through: 'A' } } }; },
  T: ['col X Y Z', 'on (O) : A B C D E F', 'cyc A B C D E F'],
  X: ['col X Y W', 'col X Y A', 'col X Z W'] });

def({ id: 'cevamen', title: 'Ceva và Menelaus', gen: r => [...tri(r), [r.range(0.15, 0.45), r.range(0.15, 0.45)], [r.range(-8, 8), r.range(-8, 8)], [r.range(-8, 8), r.range(-8, 8)]],
  build: ([A, B, C, W, Q1, Q2]) => { const u = W[0], v = W[1], w = 1 - u - v, P = add(add(mul(A, u), mul(B, v)), mul(C, w)), D = inter(A, P, B, C), E = inter(B, P, C, A), F = inter(C, P, A, B), X = inter(Q1, Q2, B, C), Y = inter(Q1, Q2, C, A), Zp = inter(Q1, Q2, A, B); return { pts: { A, B, C, P, D, E, F, X, Y, Z: Zp } }; },
  T: ['conc A D | B E | C F', 'eq AF*BD*CE = FB*DC*EA', 'eq (AF/FB)*(BD/DC)*(CE/EA) = 1', 'col X Y Z', 'eq (AZ/ZB)*(BX/XC)*(CY/YA) = 1', 'onseg D B C', 'inside P : A B C'],
  X: ['eq (AF/FB)*(BD/DC)*(CE/EA) = 2', 'conc A D | B E | C X', 'col D E F', 'eq AF*BD*CE = FB*DC*AE+1'.replace('+1', '*2')] });

def({ id: 'desargues', title: 'Định lý Desargues', gen: r => [...tri(r), [r.range(-5, 5), r.range(-5, 5)], [r.range(0.4, 1.9), 0], [r.range(0.4, 1.9), 0], [r.range(0.4, 1.9), 0]],
  build: ([A, B, C, P, k1, k2, k3]) => { const f = (X, k) => add(P, mul(sub(X, P), k[0])); const U = f(A, k1), V = f(B, k2), W = f(C, k3); return { pts: { A, B, C, P, U, V, W, X: inter(B, C, V, W), Y: inter(C, A, W, U), Z: inter(A, B, U, V) } }; },
  T: ['col X Y Z', 'conc A U | B V | C W', 'col P A U', 'col P B V', 'col P C W'],
  X: ['col X Y P', 'conc A V | B U | C W', 'col A U V'] });

def({ id: 'pappus', title: 'Định lý Pappus', gen: r => [[r.range(-5, 5), r.range(-5, 5)], [r.range(-5, 5), r.range(-5, 5)], [r.range(-5, 5), r.range(-5, 5)], [r.range(-5, 5), r.range(-5, 5)], [r.range(0, 1), 0], [r.range(0, 1), 0], [r.range(0, 1), 0], [r.range(0, 1), 0], [r.range(0, 1), 0], [r.range(0, 1), 0]],
  build: ([p1, q1, p2, q2, a, b, c, d, e, f]) => { const g = (p, q, t) => lerp(p, q, -1 + 3 * t[0]); const A = g(p1, q1, a), B = g(p1, q1, b), C = g(p1, q1, c), D = g(p2, q2, d), E = g(p2, q2, e), F = g(p2, q2, f); return { pts: { A, B, C, D, E, F, X: inter(A, E, B, D), Y: inter(A, F, C, D), Z: inter(B, F, C, E) } }; },
  T: ['col X Y Z', 'col A B C', 'col D E F'],
  X: ['col X Y A', 'col A E D', 'col X Z F'] });

def({ id: 'excenter', title: 'Tâm bàng tiếp, điểm chính giữa cung', gen: tri,
  build: ([A, B, C]) => { const cc = circ3(A, B, C), O = cc.c, I = incenter(A, B, C), J = excenter(A, B, C, 'A'), Kp = second(A, I, O, cc.r); return { pts: { A, B, C, O, I, J, K: Kp }, circles: { O: { c: 'O', through: 'A' }, K: { c: 'K', through: 'B' } } }; },
  T: ['center J : A B C : Ia', 'col A I J', 'cyc B C I J', 'right I B J', 'right I C J', 'mid K I J', 'eq KB = KI = KC = KJ', 'on (K;B) : B C I J', 'on (O;A) : A B C K', 'bis A K : B A C', 'iso K : B C', 'col A I K', 'center I : A B C : I'],
  X: ['eq KB = KA', 'center J : A B C : I', 'mid K A I', 'right I A J', 'center I : A B C : Ia'] });

def({ id: 'eulerformula', title: 'Công thức Euler OI² = R² − 2Rr', gen: tri,
  build: ([A, B, C]) => { const cc = circ3(A, B, C), I = incenter(A, B, C); return { pts: { A, B, C, O: cc.c, I, D: foot(I, B, C) } }; },
  T: ['eq OI^2 = OA^2 - 2*OA*ID', 'eq OI*OI = OA*OA - 2*OA*ID', 'center I : A B C : I', 'center O : A B C : O'],
  X: ['eq OI*OI = OA*OA + 2*OA*ID', 'eq OI*OI = OA*OA - OA*ID', 'eq OI = OA - 2*ID'], needs: ['pow'] });

def({ id: 'reflH', title: 'Đối xứng của trực tâm', gen: tri,
  build: ([A, B, C]) => { const cc = circ3(A, B, C), O = cc.c, H = ortho(A, B, C), L = mid(B, C); return { pts: { A, B, C, O, H, L, D: foot(A, B, C), H2: refl(H, B, C), H3: reflPt(H, L) }, circles: { O: { c: 'O', through: 'A' } } }; },
  T: ['symm H H2 | B C', 'on (O) : A B C H2', 'col H D H2', 'mid D H H2', 'symm H H3 : L', 'diam A H3 : B C', 'on (O) : H3', 'par B H | C H3', 'hbh B H C H3', 'eq AH = 2*OL', 'mid L H H3'],
  X: ['symm H H2 : L', 'on (O) : A B C H', 'hbh B H H3 C', 'mid L H H2', 'diam A H2 : B C'] });

def({ id: 'apollonius', title: 'Định lý đường trung tuyến', gen: tri,
  build: ([A, B, C]) => ({ pts: { A, B, C, M: mid(B, C) } }),
  T: ['eq AB^2+AC^2 = 2*(AM^2+BM^2)', 'eq AB*AB+AC*AC = 2*AM*AM+BC*BC/2', 'eq AM*AM = (2*AB*AB+2*AC*AC-BC*BC)/4'],
  X: ['eq AB*AB+AC*AC = AM*AM+BC*BC/2', 'eq AM = (AB+AC)/2', 'eq AB^2+AC^2 = AM^2+BM^2'], needs: ['pow'] });

def({ id: 'heron', title: 'Công thức Heron', gen: tri,
  build: ([A, B, C]) => ({ pts: { A, B, C } }),
  T: ['eq 16*S(ABC)*S(ABC) = (AB+BC+CA)*(AB+BC-CA)*(AB-BC+CA)*(-AB+BC+CA)', 'eq 2*S(ABC) = AB*AC*sin(∠BAC)'],
  X: ['eq 16*S(ABC)*S(ABC) = (AB+BC+CA)*(AB+BC-CA)*(AB-BC+CA)', 'eq 2*S(ABC) = AB*AC*cos(∠BAC)'], needs: ['trig'] });

def({ id: 'trig', title: 'Định lý hàm sin, hàm cos, bất đẳng thức tam giác', gen: tri,
  build: ([A, B, C]) => ({ pts: { A, B, C, O: circ3(A, B, C).c } }),
  T: ['eq BC/sin(∠BAC) = 2*OA', 'eq AB/sin(∠ACB) = AC/sin(∠ABC)', 'eq BC^2 = AB^2+AC^2-2*AB*AC*cos(∠BAC)', 'eq AB+AC > BC', 'eq AB-AC < BC', 'eq sin(∠BAC)^2+cos(∠BAC)^2 = 1', 'eq AB*sin(∠ABC) = AC*sin(∠ACB)', 'eq BC = 2*OA*sin(∠BAC)'],
  X: ['eq BC/sin(∠BAC) = OA', 'eq AB+AC < BC', 'eq BC^2 = AB^2+AC^2', 'eq AB/sin(∠ABC) = AC/sin(∠ACB)', 'eq AB+AC = BC'], needs: ['trig'] });

def({ id: 'pentagon', title: 'Ngũ giác đều', gen: r => [[r.range(-3, 3), r.range(-3, 3)], [r.range(2, 5), r.range(-3, 3)]],
  build: ([O, A]) => { const p = [A]; for (let i = 1; i < 5; i++) p.push(rot(A, O, i * TAU / 5)); const [a, b, c, d, e] = p; return { pts: { O, A: a, B: b, C: c, D: d, E: e } }; },
  T: ['eq AB = BC = CD = DE = EA', 'cyc A B C D E', 'par A B | E C', 'eq AC = AD', 'angx ∠ABC = 108', 'cycquad A B C D', 'eq AC = BD = CE', 'iso A : B E', 'on (O;A) : B C D E', 'eq AC/AB = 2*cos(36)'.replace('eq AC/AB = 2*cos(36)', 'eq AB = BC')],
  X: ['par A B | E D', 'eq AC = AB', 'angx ∠ABC = 120', 'cycquad A C B D', 'equi A B C'] });

def({ id: 'hexagon', title: 'Lục giác đều', gen: r => [[r.range(-3, 3), r.range(-3, 3)], [r.range(2, 5), r.range(-3, 3)]],
  build: ([O, A]) => { const p = [A]; for (let i = 1; i < 6; i++) p.push(rot(A, O, i * TAU / 6)); const [a, b, c, d, e, f] = p; return { pts: { O, A: a, B: b, C: c, D: d, E: e, F: f } }; },
  T: ['equi O A B', 'par A B | E D', 'eq AD = 2*AB', 'hcn A B D E', 'cyc A B C D E F', 'equi A C E', 'cycquad A B C D E F'.replace('cycquad A B C D E F', 'cycquad A B C D'), 'mid O A D', 'thoi O A B C'],
  X: ['hcn A B C D', 'eq AC = AB', 'equi A B D', 'par A B | E F', 'thoi A B C D'] });

def({ id: 'arcmid', title: 'Điểm chính giữa cung', gen: r => { const O = [r.range(-2, 2), r.range(-2, 2)], R = r.range(3, 5); return [O, [O[0] + R, O[1]], ...ringFree(r, O, R, 3, 0.9)]; },
  build: ([O, Q, a, b, c]) => { const R = dist(O, Q), f = p => onCirc(O, R, p), A = f(a), B = f(b), C = f(c), u = unit(sub(mid(A, B), O)), m1 = add(O, mul(u, R)), m2 = add(O, mul(u, -R)); const sC = Math.sign(cross(sub(B, A), sub(C, A))); const M = Math.sign(cross(sub(B, A), sub(m1, A))) !== sC ? m1 : m2, M2 = M === m1 ? m2 : m1; return { pts: { O, A, B, C, M, M2 }, circles: { O: { c: 'O', through: 'A' } } }; },
  T: ['eq MA = MB', 'perp O M | A B', 'perpbis O M | A B', 'bis C M : A C B', 'iso M : A B', 'on (O) : A B C M M2', 'eq M2A = M2B'],
  X: ['bis C M2 : A C B', 'mid O M M2'.replace('mid O M M2', 'mid M A B'), 'eq MA = MC'],
  R: ['bis C M : A B C'] });

def({ id: 'inradiusright', title: 'Bán kính đường tròn nội tiếp tam giác vuông', gen: r => [[r.range(-4, 4), r.range(-4, 4)], [r.range(-4, 4), r.range(-4, 4)], [r.range(0.6, 1.6), 0]],
  build: ([A, B, K]) => { if (dist(A, B) < 3) throw new Error('ngắn'); const C = add(A, mul(rot90(sub(B, A)), K[0])), I = incenter(A, B, C); return { pts: { A, B, C, I, F: foot(I, A, B), E: foot(I, A, C), D: foot(I, B, C) } }; },
  T: ['right B A C', 'eq IF = (AB+AC-BC)/2', 'vuong A F I E', 'eq IF = IE = ID', 'center I : A B C : I', 'eq AF = AE = IF'],
  X: ['eq IF = (AB+AC+BC)/2', 'vuong A F E I', 'eq AF = AB/2', 'eq IF = AF+1'.replace('eq IF = AF+1', 'eq IF = BF')] });

def({ id: 'trapdiag', title: 'Hình thang: giao điểm hai đường chéo', gen: r => [[r.range(-6, -3), r.range(-1, 1)], [r.range(2, 5), r.range(-1, 1)], [r.range(0.5, 2), r.range(2.5, 5)], [r.range(0.35, 0.6), 0]],
  build: ([A, B, C, K]) => { const D = sub(C, mul(sub(B, A), K[0])), M = inter(A, C, B, D), P = inter(M, add(M, sub(B, A)), A, D), Q = inter(M, add(M, sub(B, A)), B, C); return { pts: { A, B, C, D, M, P, Q } }; },
  T: ['thang A B C D', 'sim M A B ~ M C D', 'eq MA/MC = MB/MD', 'eq MA/MC = AB/CD', 'mid M P Q', 'par P Q | A B', 'inter M : A C | B D', 'segcross A C | B D'],
  X: ['sim M A B ~ M D C', 'mid M A C', 'eq MA = MC', 'hbh A B C D'] });

def({ id: 'isogonal', title: 'AH và AO đối xứng qua phân giác', gen: tri,
  build: ([A, B, C]) => ({ pts: { A, B, C, H: ortho(A, B, C), O: circ3(A, B, C).c, I: incenter(A, B, C), D: foot(A, B, C) } }),
  T: ['ang B A H = ang O A C', 'bis A I : H A O', 'ang H A I = ang I A O', 'angx ∠BAH = 90 - ∠ABC', 'angx ∠OAC = 90 - ∠ABC', 'foot D A | B C'],
  X: ['ang B A H = ang O A B', 'bis A I : B A H', 'angx ∠BAH = ∠ABC', 'ang H A I = ang O A C'] });

def({ id: 'twocircles', title: 'Hai đường tròn cắt nhau, cát tuyến chung', gen: r => [[r.range(-6, -2), r.range(-1, 1)], [r.range(2, 6), r.range(-1, 1)], [r.range(0.8, 1.4), 0], [r.range(1.05, 1.35), 0], [r.range(-3, 3), r.range(-5, -2)]],
  build: ([O, Q, rr1, rr2, W]) => { const d = dist(O, Q), r1 = rr1[0] * d * 0.6, r2 = rr2[0] * d * 0.6; if (!(r1 + r2 > d * 1.05 && Math.abs(r1 - r2) < d * 0.9)) throw new Error('không cắt'); const [A, B] = circCirc(O, r1, Q, r2), C = second(A, W, O, r1), D = second(A, W, Q, r2); return { pts: { O, Q, A, B, C, D }, circles: { O: { c: 'O', through: 'A' }, Q: { c: 'Q', through: 'A' } } }; },
  T: ['perp A B | O Q', 'perpbis O Q | A B', 'eq OA = OB', 'eq QA = QB', 'cong O A Q ~ O B Q', 'on (O) : A B C', 'on (Q) : A B D', 'col C A D'],
  X: ['eq OA = QA', 'cyc A B C D', 'perp A B | C D', 'cong O A Q ~ O Q B'] });

def({ id: 'feuerbach', title: 'Định lý Feuerbach', gen: tri,
  build: ([A, B, C]) => { const cc = circ3(A, B, C), O = cc.c, H = ortho(A, B, C), I = incenter(A, B, C), Q = mid(O, H); return { pts: { A, B, C, O, H, I, Q, L: mid(B, C), D: foot(I, B, C) } }; },
  T: ['tan2 (Q;L) | (I;D)', 'mid Q O H', 'center Q : A B C : N'],
  X: ['tan2 (O;A) | (I;D)', 'tan2 (Q;L) | (O;A)', 'center Q : A B C : H'] });

def({ id: 'harmonic', title: 'Hàng điểm điều hoà (tứ giác toàn phần)', gen: r => [...tri(r), [r.range(-0.6, 0.6), r.range(-0.6, 0.6)]],
  build: ([A, B, C, W]) => { const P = add(centroid(A, B, C), W), D = inter(A, P, B, C), E = inter(B, P, C, A), F = inter(C, P, A, B), X = inter(E, F, B, C); return { pts: { A, B, C, P, D, E, F, X } }; },
  T: ['conc A D | B E | C F', 'eq DB/DC = XB/XC', 'eq DB*XC = DC*XB', 'harm B C D X', 'harm C B D X', 'harm B C X D', 'col X E F', 'col B C D X'],
  X: ['harm B C D P', 'eq DB/DC = XC/XB', 'harm B D C X', 'eq XB = XC'], needs: ['harm'] });

module.exports = Z;
