#!/usr/bin/env node
// facts_cli.js — lớp vỏ dòng lệnh/MCP cho GSFacts: đọc JSON từ stdin, ghi JSON ra stdout.
//   echo '{"op":"check","pts":{"A":[0,0],"B":[4,0],"C":[0,3]},"claim":"right B A C"}' | node facts_cli.js
//   ops: check | batch | describe | mine | angle | angleRel | facts | generic | extract
//   - batch:   {"op":"batch","pts":{...},"claims":["col A B C","ang A B C = 90"]}
//   - extract: {"op":"extract","pts":{...},"tex":"<lời giải LaTeX>"}  -> trích khẳng định về hình từ lời giải rồi kiểm
//   - instances (tùy chọn, mảng bản đồ điểm của CÙNG cấu hình): phân biệt "luôn đúng" và "trùng hợp ở bản vẽ"
const F = require('./gs-facts-engine.js'), X = require('./gs-facts-extract.js');
let buf = ''; process.stdin.setEncoding('utf8');
process.stdin.on('data', d => buf += d);
process.stdin.on('end', () => {
  let req; try { req = JSON.parse(buf); } catch (e) { console.log(JSON.stringify({ error: 'JSON không hợp lệ: ' + e.message })); return; }
  try {
    if (req.tolerance) F.setTolerance(req.tolerance); else if (req.decimals != null) F.setTolerance(F.toleranceFor(req.pts, req.decimals));
    const out = req.op === 'extract' ? (() => { const r = X.check(F, req.tex, req.pts, req.instances); return { summary: r.summary, wrong: r.wrong.map(w => ({ claim: w.claim, verdict: w.verdict, explain: w.explain, src: w.src })), total: r.results.length }; })() : F.run(req);
    console.log(JSON.stringify(out));
  } catch (e) { console.log(JSON.stringify({ error: String(e && e.message || e) })); }
});
