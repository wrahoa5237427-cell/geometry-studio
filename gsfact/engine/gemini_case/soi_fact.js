// soi_fact.js — ĐƯA CHÍNH LỜI GIẢI GEMINI VÀO TOOL: trích khẳng định về hình từ file LaTeX rồi kiểm trên hình của đề.
const fs = require('fs'), path = require('path');
const F = require('../gs-facts-engine.js'), X = require('../gs-facts-extract.js');
const { build, instances } = require('./problem.js');
const _a = process.argv.slice(2), fileArg = _a.find((a, i) => !a.startsWith('-') && _a[i - 1] !== '--md'); const tex = fs.readFileSync(fileArg || path.join(__dirname, 'gemini_solution.tex'), 'utf8');
const P0 = build(3, 4.4, 1.1), inst = instances(40, 4242).map(i => i.P);
const R = X.check(F, tex, P0, inst);
console.log('Đã trích', R.results.length, 'khẳng định về hình. Tổng kết:', JSON.stringify(R.summary));
const verbose = process.argv.includes('-v');
if (verbose) { console.log('\n--- KHẲNG ĐỊNH ĐƯỢC TOOL XÁC NHẬN ĐÚNG ---'); for (const r of R.results.filter(r => r.ok === true)) console.log('  ✓', r.claim); }
const total = inst.length + 1;
const okAll = R.results.filter(r => r.ok === true), okGen = okAll.filter(r => r.holdsIn === total + '/' + total).length;
const bad = R.results.filter(r => r.ok === false || r.ok === null), badNever = bad.filter(r => r.holdsIn === '0/' + total).length;
console.log('Kiểm chéo trên ' + total + ' cấu hình ngẫu nhiên của đề: ' + okGen + '/' + okAll.length + ' khẳng định ĐÚNG đúng ở MỌI cấu hình; ' + badNever + '/' + bad.length + ' khẳng định bị báo sai thì sai ở MỌI cấu hình.');
const warns = R.results.filter(r => r.ok === true && r.warn); if (warns.length) { console.log('\n--- CẢNH BÁO (đúng nhưng cần lưu ý) ---'); for (const r of warns) console.log('⚠ ' + r.claim + ' → ' + r.explain.slice(0, 200)); }
console.log('\n--- KHẲNG ĐỊNH BỊ TOOL BÁO KHÔNG ĐÚNG ---');
for (const r of R.wrong) console.log('✗ [' + r.verdict + '] ' + r.claim + '   (' + (r.holdsIn || '') + ')\n     câu gốc: "' + r.src + '"\n     tool: ' + (r.explain || '').replace(/\s+/g, ' ').slice(0, 250));

const mdArg = process.argv.indexOf('--md'); if (mdArg > 0) {
  const lines = ['| # | Câu trong lời giải Gemini | Khẳng định (cú pháp GSFacts) | Tool kết luận | Lý do tool đưa ra |', '|---|---|---|---|---|'];
  R.wrong.forEach((r, i) => lines.push('| ' + (i + 1) + ' | ' + r.src.replace(/\|/g, '/') + ' | `' + r.claim + '` | **' + r.verdict + '** | ' + (r.explain || '').replace(/\s+/g, ' ').replace(/\|/g, '/').slice(0, 330) + ' |'));
  fs.writeFileSync(process.argv[mdArg + 1], lines.join('\n') + '\n');
}
