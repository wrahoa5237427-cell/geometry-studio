const { chromium } = require('playwright'); const fs = require('fs');
const S = process.argv[2], scene = process.argv[3], DIST = S + '/build/geometry-studio-dist';
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext();
  await ctx.route(/fonts\.g/, r => r.abort());
  const p = await ctx.newPage(); await p.goto('file://' + DIST + '/index.html'); await new Promise(r => setTimeout(r, 800));
  const code = fs.readFileSync(S + '/tex/scenes/' + scene + '.tex', 'utf8');
  const r = await p.evaluate(async (code) => { await TZX.ready(); const r = TZX.render(code, { docpt: 12, border: 4 }); return { ok: r.ok, err: r.error, bbox: r.bbox, page: r.page, warnings: r.warnings, nodes: (r.nodes || []).map(n => ({ ln: n.ln, text: n.text, anchor: n.anchor, cx: +n.cx.toFixed(2), cy: +n.cy.toFixed(2), hw: +n.hw.toFixed(2), hh: +n.hh.toFixed(2) })) }; }, code);
  console.log(JSON.stringify({ ok: r.ok, err: r.err, bbox: r.bbox, page: r.page, warn: r.warnings }));
  const nx = r.nodes.map(n => ({ ...n, l: +(n.cx - n.hw).toFixed(1), r: +(n.cx + n.hw).toFixed(1) })).sort((a, b) => a.l - b.l).slice(0, 5);
  console.log('nodes by left edge:', JSON.stringify(nx));
  await b.close();
})();
