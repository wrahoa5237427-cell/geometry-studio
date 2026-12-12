'use strict';
/* Bộ test quy mô lớn cho GSFacts: kho định lý × nhiều bản vẽ ngẫu nhiên.
 *   node zoo/run_zoo.js [--trials 12] [--seed 1] [--inst 8] [--only id1,id2] [--v] [--strict]
 * Với mỗi định lý và mỗi lần thử:
 *   1) dựng hình ngẫu nhiên, rồi (lần lẻ) biến đổi đồng dạng: quay, đối xứng, phóng 0,01–100 lần, tịnh tiến xa;
 *   2) T = khẳng định ĐÚNG phải ra ĐÚNG, và phải "LUÔN ĐÚNG" khi vẽ lại 8 lần (không bị coi là trùng hợp);
 *   3) X = khẳng định SAI/SUY BIẾN (lỗi AI hay gặp: đảo thứ tự đỉnh, đồng dạng sai thứ tự đỉnh, tam giác suy biến…) phải bị bác (SAI hoặc SUY BIẾN);
 *   4) đổi tên điểm ngẫu nhiên → kết luận không đổi;
 *   5) (hai lần đầu) mọi "sự thật LUÔN ĐÚNG" mà bộ khai thác nêu phải đúng ở các bản vẽ ngẫu nhiên MỚI cùng cấu hình (không có sự thật giả). */
const F = require('../gs-facts-engine.js');
const K = require('./kit.js');
const ORA = require('./oracle.js');
const Z = [].concat(require('./zoo_a.js'), require('./zoo_b.js'));
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 && args[i + 1] !== undefined ? args[i + 1] : d; };
const TRIALS = +opt('trials', 12), SEED = +opt('seed', 1), NINST = +opt('inst', 8), ONLY = opt('only', null), VERB = args.includes('--v'), STRICT = args.includes('--strict'), DUMP = args.includes('--dump'), ORA_TRIALS = +opt('ora', 3), MUT = +opt('mut', 6);
const BAD_SYNTAX = new Set(['LỖI CÚ PHÁP', 'KHÔNG HỖ TRỢ', 'LỖI']);
const hash = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const bbox = pts => { let a = Infinity, b = -Infinity, c = Infinity, d = -Infinity; for (const k in pts) { a = Math.min(a, pts[k][0]); b = Math.max(b, pts[k][0]); c = Math.min(c, pts[k][1]); d = Math.max(d, pts[k][1]); } return Math.max(b - a, d - c) || 1; };
// đổi tên điểm trong một khẳng định (không đụng tới từ khoá, "S(" của diện tích, và loại tâm sau dấu : của "center")
function renameClaim(c, map) {
  const sub = s => s.replace(/S\(|[A-Z][0-9']*/g, m => m === 'S(' ? m : (map[m[0]] || m[0]) + m.slice(1));
  if (/^center\b/.test(c)) { const p = c.split(':'); return [sub(p[0]), sub(p[1]), p.slice(2).join(':')].join(':'); }
  return sub(c);
}
const fails = [], gaps = [], stat = { entries: 0, figs: 0, claims: 0, checks: 0, ms: 0, jitterSkipped: 0, badDraw: 0, factsChecked: 0, factsGeneric: 0, relabel: 0, descMs: 0, descN: 0 };
const per = {};
const note = (kind, z, trial, claim, r, extra) => { const rec = { cur: DUMP ? global.__cur : undefined, kind, id: z.id, trial, claim, verdict: r && r.verdict, explain: r && String(r.explain || '').slice(0, 230), generic: r && r.generic, extra }; const gap = z.needs && r && BAD_SYNTAX.has(r.verdict); (gap ? gaps : fails).push(rec); per[z.id].bad++; };


// ---- biến đổi BẢO TOÀN chân lý (đối xứng của khẳng định): kết luận phải giữ nguyên (ĐÚNG vẫn ĐÚNG; SAI vẫn không ĐÚNG)
function symVariant(c, r) {
  const m = c.trim().match(/^(\S+)\s*(.*)$/); if (!m) return null;
  const kw = m[1].toLowerCase(), parts = m[2].split(/([:|~])/), cl = parts.filter((_, i) => i % 2 === 0).map(x => x.match(/[A-Z][0-9']*/g) || []), seps = parts.filter((_, i) => i % 2 === 1);
  if (kw === 'eq') { const mm = c.trim().match(/^eq\s+([A-Z])([A-Z])\s*=\s*([A-Z])([A-Z])\s*$/); if (!mm) return null; let a = [mm[1], mm[2]], b = [mm[3], mm[4]]; if (r() < 0.5) a.reverse(); if (r() < 0.5) b.reverse(); if (r() < 0.5) [a, b] = [b, a]; return 'eq ' + a.join('') + ' = ' + b.join(''); }
  const shuf = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const sw = a => r() < 0.5 ? a.slice().reverse() : a.slice();
  let out = cl.map(x => x.slice());
  switch (kw) {
    case 'col': case 'cyc': case 'tri': case 'equi': out[0] = shuf(out[0]); break;
    case 'inside': if (out[1].length === 3) out[1] = shuf(out[1]); else { const k = Math.floor(r() * out[1].length); out[1] = out[1].slice(k).concat(out[1].slice(0, k)); if (r() < 0.5) out[1].reverse(); } break;
    case 'par': case 'perp': case 'segcross': out = out.map(sw); if (r() < 0.5) out.reverse(); break;
    case 'mid': out[0] = [out[0][0], ...sw(out[0].slice(1))]; break;
    case 'sim': case 'cong': { const p = shuf([...Array(out[0].length).keys()]); out = out.map(x => p.map(i => x[i])); if (r() < 0.5) out.reverse(); break; }
    case 'quad': case 'cquad': case 'cycquad': case 'hbh': case 'thoi': case 'hcn': case 'vuong': { let a = out[0]; const k = Math.floor(r() * 4); a = a.slice(k).concat(a.slice(0, k)); if (r() < 0.5) a = a.slice().reverse(); out[0] = a; break; }
    case 'iso': out[1] = sw(out[1]); break;
    case 'right': out[0] = [out[0][0], out[0][1], out[0][2]]; if (r() < 0.5) out[0] = [out[0][2], out[0][1], out[0][0]]; break;
    case 'between': out[0] = sw(out[0]); break;
    case 'onseg': out[0] = [out[0][0], ...sw(out[0].slice(1))]; break;
    case 'conc': out = shuf(out.map(sw)); break;
    case 'foot': out[1] = sw(out[1]); break;
    case 'inter': out[1] = sw(out[1]); out[2] = sw(out[2]); if (r() < 0.5) { const t = out[1]; out[1] = out[2]; out[2] = t; } break;
    case 'symm': out[0] = sw(out[0]); if (out[1].length === 2) out[1] = sw(out[1]); break;
    case 'bis': out[1] = [out[1][2], out[1][1], out[1][0]]; if (r() < 0.5) out[1] = [out[1][2], out[1][1], out[1][0]]; break;
    case 'diam': out[0] = sw(out[0]); out[1] = shuf(out[1]); break;
    case 'perpbis': out[0] = sw(out[0]); out[1] = sw(out[1]); break;
    case 'harm': { out[0] = [out[0][0], out[0][1], out[0][2], out[0][3]]; /* (A,B;C,D)=(B,A;D,C)=(C,D;A,B)=(D,C;B,A) */ const v = Math.floor(r() * 4); const [a, b, c2, d] = out[0]; out[0] = [[a, b, c2, d], [b, a, d, c2], [c2, d, a, b], [d, c2, b, a]][v]; break; }
    default: return null;
  }
  let s = kw + ' ' + out[0].join(' '); for (let i = 0; i < seps.length; i++) s += ' ' + seps[i] + ' ' + out[i + 1].join(' ');
  return s;
}

function drawFigure(z, seed) {
  for (let k = 0; k < 30; k++) {
    const r = K.rng(seed + k * 7919);
    try { const free = z.gen(r); const b = z.build(free); if (Object.values(b.pts).every(p => Number.isFinite(p[0]) && Number.isFinite(p[1]))) return { r, free, built: b }; } catch (e) { stat.badDraw++; }
  }
  return null;
}
function jitterFree(free, size, r, amp) { return free.map(p => p && [p[0] + r.gauss() * amp * size * (0.5 + r()), p[1] + r.gauss() * amp * size * (0.5 + r())]); }

for (const z of Z) {
  if (ONLY && !ONLY.split(',').includes(z.id)) continue;
  stat.entries++; per[z.id] = { figs: 0, claims: z.T.length + z.X.length + (z.R || []).length, bad: 0 };
  for (let t = 0; t < TRIALS; t++) {
    const seed = SEED * 100003 + hash(z.id) % 99991 * 13 + t * 104729;
    const D = drawFigure(z, seed); if (!D) { note('draw', z, t, '(không dựng được hình)', null); continue; }
    const { r, free, built } = D, size0 = bbox(built.pts);
    const tf = t % 2 === 1 ? { rot: r.range(0, 6.2832), flip: r() < 0.5, scale: Math.exp(r.range(Math.log(0.01), Math.log(100))), tx: 0, ty: 0 } : { rot: 0, scale: 1, tx: 0, ty: 0 };
    if (t % 2 === 1) { const s = size0 * tf.scale; tf.tx = r.range(-30, 30) * s; tf.ty = r.range(-30, 30) * s; }
    const T = p => K.xf(p, tf), pts = T(built.pts), circles = built.circles;
    stat.figs++; per[z.id].figs++; global.__cur = { pts, circles };
    // --- các bản vẽ lại (cùng cấu hình)
    const insts = [];
    for (let j = 0, tries = 0; j < NINST && tries < NINST * 4; tries++) {
      try { const b2 = z.build(jitterFree(free, size0, r, 0.01)), q = T(b2.pts); if (F.sameConfig(pts, q)) { insts.push(q); j++; } else stat.jitterSkipped++; } catch (e) { stat.jitterSkipped++; }
    }
    const tt0 = Date.now();
    const rep = {};
    const run = (claim, withInst) => { const t1 = Date.now(); const rr = F.checkWith(pts, claim, { circles, instances: withInst ? insts : null }); stat.ms += Date.now() - t1; stat.checks++; return rr; };
    for (const c of z.T) {
      stat.claims++;
      const a = run(c, false), b = insts.length >= 3 ? run(c, true) : null; rep[c] = a.verdict;
      if (a.verdict !== 'ĐÚNG') note('T-sai', z, t, c, a);
      else if (b && !/^LUÔN ĐÚNG/.test(b.generic || '')) note('T-trùng-hợp', z, t, c, b);
    }
    for (const c of z.X) {
      stat.claims++;
      const a = run(c, false); rep[c] = a.verdict;
      if (a.verdict === 'GẦN ĐÚNG') stat.near = (stat.near || 0) + 1;                    // trùng hợp gần đúng của hình ngẫu nhiên: engine báo đúng là "chỉ gần", không dùng được
      else if (a.verdict !== 'SAI' && a.verdict !== 'SUY BIẾN') note('X-lọt', z, t, c, a);
      if (a.ok === true) note('X-ok-true', z, t, c, a);
    }
    // đột biến: thêm "rác" vào khẳng định ĐÚNG (điểm lạ, số lạ, chữ lạ, ký tự lạ, mệnh đề thừa) — engine không được báo ĐÚNG/GẦN ĐÚNG (tức là không được âm thầm bỏ qua phần thừa)
    if (t < 4) for (const c of z.T) for (const suf of [' Q9', ' 7', ' foo', ' ?', ' | A B', ' : A', ', 5', ' (O)']) {
      if (suf === ' | A B' && /^conc\b/.test(c)) continue;       // conc A B | C D | E F | A B vẫn là khẳng định ĐÚNG (thêm một đường trùng) — không phải rác
      const a = run(c + suf, false); stat.mut = (stat.mut || 0) + 1;
      if (a.verdict === 'ĐÚNG' || a.verdict === 'GẦN ĐÚNG') note('đột-biến-lọt', z, t, c + suf, a);
    }
    // đối xứng (bảo toàn chân lý): viết lại khẳng định theo cách tương đương → kết luận không đổi
    if (t < ORA_TRIALS) for (const c0 of z.T.concat(z.X)) for (let m = 0; m < 3; m++) {
      const c1 = symVariant(c0, r); if (!c1 || c1 === c0) continue; const a = run(c1, false); stat.symN = (stat.symN || 0) + 1;
      const was = rep[c0];
      if (was === 'ĐÚNG' && a.verdict !== 'ĐÚNG') note('đối-xứng-mất-đúng', z, t, c0 + '   ⇒   ' + c1, a, 'gốc: ' + was);
      else if (was !== 'ĐÚNG' && was !== 'GẦN ĐÚNG' && a.verdict === 'ĐÚNG') note('đối-xứng-thành-đúng', z, t, c0 + '   ⇒   ' + c1, a, 'gốc: ' + was);
    }
    // đột biến NGỮ NGHĨA: thay ngẫu nhiên tên điểm trong khẳng định (hầu hết thành SAI) rồi so với TRỌNG TÀI ĐỘC LẬP (oracle.js, không dùng engine)
    if (t < ORA_TRIALS) {
      const names1 = Object.keys(pts).filter(n => n.length === 1), claimsAll = z.T.concat(z.X);
      for (const c0 of claimsAll) {
        const kw = c0.trim().split(/\s+/)[0].toLowerCase(); if (!ORA.KINDS.includes(kw)) continue;
        for (let m = 0; m < MUT; m++) {
          let c1 = c0.replace(/[A-Z][0-9']*/g, n => (n.length === 1 && r() < 0.45) ? names1[Math.floor(r() * names1.length)] : n); if (c1 === c0) continue;
          const truth = ORA.oracle(pts, c1); if (truth === null) continue;
          const a = run(c1, false); stat.oraN = (stat.oraN || 0) + 1; if (truth) stat.oraT = (stat.oraT || 0) + 1;
          if (truth === true && a.verdict !== 'ĐÚNG') note('oracle-bỏ-sót', z, t, c1, a, 'trọng tài: ĐÚNG');
          else if (truth === false && (a.verdict === 'ĐÚNG')) note('oracle-lọt', z, t, c1, a, 'trọng tài: SAI');
        }
      }
    }
    // R = khẳng định bị TỪ CHỐI hợp lệ (viết sai quy tắc cú pháp/ngữ nghĩa, ví dụ phân giác mà đỉnh góc không trùng gốc tia): được phép SAI/SUY BIẾN/LỖI CÚ PHÁP, TUYỆT ĐỐI không ĐÚNG
    for (const c of (z.R || [])) {
      stat.claims++;
      const a = run(c, false); rep[c] = a.verdict;
      if (a.verdict === 'GẦN ĐÚNG') stat.near = (stat.near || 0) + 1;
      else if (!['SAI', 'SUY BIẾN', 'LỖI CÚ PHÁP'].includes(a.verdict)) note('R-lọt', z, t, c, a);
      if (a.ok === true) note('R-ok-true', z, t, c, a);
    }
    // --- đổi tên điểm ngẫu nhiên → cùng kết luận
    if (t < 3) {
      const letters = [...new Set(Object.keys(pts).map(n => n[0]))].filter(x => x !== 'S'), perm = letters.slice(); for (let i = perm.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [perm[i], perm[j]] = [perm[j], perm[i]]; }
      const map = {}; letters.forEach((l, i) => { map[l] = perm[i]; });
      const rn = n => (map[n[0]] || n[0]) + n.slice(1), pts2 = {}, circ2 = {};
      for (const n in pts) pts2[rn(n)] = pts[n];
      for (const k in (circles || {})) { const v = circles[k]; circ2[rn(k)] = Object.assign({}, v, { c: rn(v.c), through: v.through ? rn(v.through) : undefined }); }
      for (const c of z.T.concat(z.X, z.R || [])) {
        const c2 = renameClaim(c, map), rr = F.checkWith(pts2, c2, { circles: circ2 }); stat.relabel++;
        if (rr.verdict !== rep[c]) note('đổi-tên', z, t, c + '  →  ' + c2, rr, 'trước: ' + rep[c]);
      }
    }
    // --- sự thật "luôn đúng" mà bộ khai thác nêu có thật sự đúng ở bản vẽ mới không?
    if (t < 2 && insts.length >= 3) {
      const t1 = Date.now(); let G, desc;
      try { G = F.generic([pts].concat(insts), {}); desc = F.describe(pts, { instances: insts, header: 1, maxChars: 1e9 }); } catch (e) { note('khai-thác-lỗi', z, t, 'generic/describe', { verdict: 'LỖI', explain: e.message }); G = []; }
      stat.descMs += Date.now() - t1; stat.descN++;
      const base0 = built.pts, fresh = [];
      for (let k = 0; k < 8 && fresh.length < 6; k++) { try { const D2 = drawFigure(z, seed + 500009 * (k + 1)); if (D2 && F.sameConfig(base0, D2.built.pts)) fresh.push(D2.built.pts); } catch (e) { /* bỏ qua */ } }
      const inverse = T0 => { // đưa bản vẽ gốc (chưa biến đổi) về cùng không gian tên
        return T0; };
      const facts = G.filter(g => g.generic);
      stat.factsGeneric += facts.length;
      // tính trên bản chưa biến đổi: dùng F.evalFact trên fresh (cùng tên điểm)
      if (fresh.length >= 2) for (const g of facts) {
        stat.factsChecked++;
        const bad = fresh.filter(P => { try { const lv = F.evalFact(P, { k: g.k, a: g.a }).level; return lv !== 'exact' && lv !== 'inconclusive'; } catch (e) { return true; } }); // 'inconclusive' = bản vẽ mới suy biến (ví dụ O trung điểm BT làm góc OBT = 0): không đủ cơ sở kết luận sai
        if (bad.length) note('sự-thật-giả', z, t, F.fmtFact ? F.fmtFact({ k: g.k, a: g.a }) : g.k, { verdict: 'GIẢ', explain: 'luôn đúng ở ' + (NINST + 1) + ' bản vẽ nhích nhẹ nhưng SAI ở ' + bad.length + '/' + fresh.length + ' bản vẽ mới cùng cấu hình' }, DUMP ? { fact: g, bad: bad.map(P => { const ev = F.evalFact(P, { k: g.k, a: g.a }); return { pts: P, level: ev.level, dev: ev.dev, explain: ev.explain }; }) } : undefined);
      }
    }
    stat.descMs += 0;
  }
}
// ------------------------------------------------------------------ báo cáo
const pad = (s, n) => String(s).padEnd(n);
console.log('Kho định lý: ' + stat.entries + ' mục · ' + stat.figs + ' hình · ' + stat.claims + ' khẳng định · ' + stat.checks + ' lần kiểm (' + (stat.ms / Math.max(1, stat.checks)).toFixed(2) + ' ms/lần) · ' + stat.relabel + ' lần đổi tên · ' + (stat.mut || 0) + ' đột biến + ' + (stat.symN || 0) + ' đối xứng + ' + (stat.oraN || 0) + ' có trọng tài (' + (stat.oraT || 0) + ' đúng) · ' + stat.factsChecked + ' sự thật khai thác được thử lại · khai thác+lọc ' + (stat.descMs / Math.max(1, stat.descN)).toFixed(0) + ' ms/hình' + (stat.near ? ' · ' + stat.near + ' lần hình ngẫu nhiên gần-trùng-hợp (engine báo GẦN ĐÚNG, không coi là đúng)' : ''));
const by = {}; for (const f of fails) (by[f.kind] = by[f.kind] || []).push(f);
console.log('\nLỖI THẬT: ' + fails.length + (fails.length ? '' : '  ✓'));
for (const k of Object.keys(by)) { console.log('  [' + k + '] ' + by[k].length); const seen = new Set(); for (const f of by[k]) { const key = f.id + '|' + f.claim; if (seen.has(key) && !VERB) continue; seen.add(key); if (seen.size > (VERB ? 999 : 14)) break; console.log('    · ' + pad(f.id, 14) + ' lần ' + f.trial + '  ' + f.claim + '  → ' + (f.verdict || '?') + (f.generic ? ' / ' + f.generic : '') + (f.extra ? ' (' + f.extra + ')' : '') + '\n        ' + (f.explain || '')); } }
console.log('\nCHƯA HỖ TRỢ CÚ PHÁP (đã khai báo needs): ' + gaps.length);
const gk = {}; for (const g of gaps) gk[g.id + '|' + g.claim] = g; for (const k of Object.keys(gk).slice(0, 40)) console.log('    · ' + pad(gk[k].id, 14) + gk[k].claim + '  → ' + gk[k].verdict);
if (VERB) for (const z of Z) if (per[z.id]) console.log(pad(z.id, 16) + per[z.id].figs + ' hình, ' + per[z.id].claims + ' khẳng định, ' + per[z.id].bad + ' lỗi');
if (DUMP) for (const f of fails) console.log('DUMP', f.id, f.claim, JSON.stringify(f.cur), '\nEXTRA', JSON.stringify(f.extra));
process.exit(fails.length || (STRICT && gaps.length) ? 1 : 0);
