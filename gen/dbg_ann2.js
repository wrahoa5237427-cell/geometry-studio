const { chromium } = require('playwright');
const S = process.argv[2], DIST = S + '/build/geometry-studio-dist';
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch(); const errs = [];
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.route(/fonts\./, r => r.abort());
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + DIST + '/index.html'); await sleep(700);
  const r = await p.evaluate(() => {
    objs.length = 0; nid = 1; setTool('sel');
    const [A, B, C, D] = [[-4, -2], [2, -2], [4, 1.5], [-2, 1.5]].map(q => mk('P', q));
    mk('Seg', [A.id, B.id]); mk('Seg', [B.id, C.id]); mk('Seg', [C.id, D.id]); mk('Seg', [D.id, A.id]);
    const c = mk('Call', [C.id, 0.92, 0.72, 'Đỉnh C']); recompute(); render();
    const v = G.view, rr = cv.getBoundingClientRect();
    const g = annGeom(c, pt => pt * 1.5 / v.s, 0, 0);
    const lm = [(g.lead.a[0] + g.lead.b[0]) / 2, (g.lead.a[1] + g.lead.b[1]) / 2];
    const ev = { clientX: rr.left + v.ox + lm[0] * v.s, clientY: rr.top + v.oy - lm[1] * v.s };
    const h = hit(ev);
    const bb = callBox(c);
    return { lm, h: h && h.t, lead: g.lead, T: g.T, bb, ev, s: v.s, dist: annDist(c, [ev.clientX - rr.left, ev.clientY - rr.top], q => [v.ox + q[0] * v.s, v.oy - q[1] * v.s], v.s) };
  });
  console.log(JSON.stringify(r), errs);
  await b.close();
})();
