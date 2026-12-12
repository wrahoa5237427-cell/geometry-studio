'use strict';
/* fuzz.js — khẳng định rác / toạ độ rác: engine KHÔNG ĐƯỢC ném lỗi, KHÔNG ĐƯỢC treo, luôn trả verdict hợp lệ.
 * dùng: node zoo/fuzz.js [--n 30000] [--seed 1]                                                           */
const F = require('../gs-facts-engine.js');
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const N = +opt('n', 30000); let seed = +opt('seed', 1) >>> 0 || 1;
const r = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const pick = a => a[Math.floor(r() * a.length)];
const OK = new Set(['ĐÚNG', 'SAI', 'GẦN ĐÚNG', 'SUY BIẾN', 'THIẾU ĐIỂM', 'LỖI CÚ PHÁP', 'KHÔNG HỖ TRỢ', 'LỖI']);
const KW = F.syntax.map(x => x[1]).concat(['foo', 'COL', 'Par', '', 'eq', 'eq', 'eq', 'ang', 'ang', 'len', 'center', 'on', 'tan', 'angrel', 'ext', 'angx']);
const TOK = ['A', 'B', 'C', 'D', 'E', 'H', 'M', 'O', 'ZZ', 'A1', "A'", 'AB', 'CD', 'ABC', 'AB*CD', 'S(ABC)', '[ABC]', '∠ABC', 'sin(∠ABC)', 'd(A,BC)', '90', '36,87', '0', '1e5', '-3', '.', ',', ':', '|', '~', '=', '<', '>', '<=', '!=', '(', ')', '(O)', '(O;A)', '(ABC)', '^', '²', '√', 'π', '°', 'độ', 'of', 'ang', 'chancung', 'foo', '?', '!', '#', '\u0000', '​', '🙂', 'ĐÚNG', '∥', '⟂', '\n', '\t', ' '.repeat(40)];
const P = { A: [0, 0], B: [4, 0], C: [0, 3], D: [4, 3], E: [2, 1.5], H: [1.44, 1.92], M: [2, 1.5], O: [2, 1.5] };
const CIRC = { O: { c: 'O', through: 'A' } };
let bad = [], t0 = Date.now(), n = 0, byV = {};
const note = (c, why) => { if (bad.length < 25) bad.push([String(c).slice(0, 80), why]); };
for (let i = 0; i < N; i++) {
  const k = pick(KW), len = Math.floor(r() * 9); let s = k; for (let j = 0; j < len; j++) s += (r() < 0.12 ? '' : ' ') + pick(TOK);
  if (r() < 0.03) s = s.repeat(Math.floor(r() * 40) + 2);
  for (const pts of [P, i % 7 === 0 ? { A: [NaN, 1], B: [Infinity, 0], C: [0, 3], D: [1e300, 1e300], E: [0, 0], H: [0, 0], M: [0, 0], O: [0, 0] } : P]) {
    const t1 = Date.now(); let res;
    try { res = F.checkWith(pts, s, { circles: CIRC }); } catch (e) { note(s, 'ném lỗi: ' + String(e && e.message).slice(0, 100)); continue; }
    n++; if (Date.now() - t1 > 1500) note(s, 'chậm ' + (Date.now() - t1) + ' ms');
    if (!res || typeof res.verdict !== 'string' || !OK.has(res.verdict)) { note(s, 'verdict lạ: ' + JSON.stringify(res && res.verdict)); continue; }
    if (typeof res.explain !== 'string' && res.verdict !== 'ĐÚNG') note(s, 'thiếu explain (' + res.verdict + ')');
    byV[res.verdict] = (byV[res.verdict] || 0) + 1;
    if (pts !== P && (res.verdict === 'ĐÚNG' || res.verdict === 'GẦN ĐÚNG') && !/^(col|eq|ang)\b/i.test(s.trim())) { /* toạ độ NaN/∞: một khẳng định chỉ chứa điểm hữu hạn vẫn có thể đúng; chỉ cảnh báo khi dính điểm A/B/D */ if (/\b[ABD]\b/.test(s)) note(s, 'ĐÚNG trên toạ độ NaN/∞/1e300 (dính A/B/D)'); }
  }
  // các hàm phụ cũng không được ném
  if (i % 50 === 0) { for (const f of ['parse', 'checkText']) { try { F[f](s, f === 'checkText' ? undefined : undefined); } catch (e) { /* parse ném lỗi cú pháp là bình thường */ } } try { F.checkText(P, s); F.exprEq(P, s); } catch (e) { note(s, 'F.checkText/exprEq ném lỗi: ' + String(e && e.message).slice(0, 80)); } }
}
console.log('fuzz: ' + n + ' lần chấm khẳng định rác trong ' + (Date.now() - t0) + ' ms · phân bố ' + JSON.stringify(byV));
if (bad.length) { console.log('LỖI: ' + bad.length); bad.forEach(b => console.log('  ✗', JSON.stringify(b))); process.exit(1); }
console.log('fuzz: 0 lỗi ✓');
