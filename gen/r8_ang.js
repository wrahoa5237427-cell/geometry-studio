// Tái hiện lỗi: góc bé -> nhãn góc + đường dẫn thò ra ngoài nêm góc
const { chromium } = require('playwright');
const S = process.argv[2], DIST = S + '/build/geometry-studio-dist';
const tag = process.argv[3] || 'before';
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1200, height: 800 }, deviceScaleFactor: 2 });
  await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
  await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + DIST + '/index.html'); await sleep(900);
  await p.evaluate(()=>{const r=cv.getBoundingClientRect();G.view.s=135;G.view.ox=327;G.view.oy=407;});
  const cases = {
    userEx: [[-1.51, -0.75], [1.48, -0.75], [-1.48, 2.47]], // đúng như ảnh người dùng (135 px/đơn vị)
    userTri: [[-4, -3.4], [4, -3.4], [-4, 3.4]],
    thin: [[-5, -1], [5, -1], [4.2, 0.2]],            // góc bé ở B
    thin2: [[-5, -1], [5, -1], [-4.3, 0.2]],          // góc bé ở A
    tiny: [[-5, -1], [5, -1], [-4.9, 3]],             // góc bé ở C
  };
  for (const [name, pts] of Object.entries(cases)) {
    await p.evaluate(nm => { if (nm !== 'userEx') { G.view.s = 55; G.view.ox = 285; G.view.oy = 345; } else { G.view.s = 135; G.view.ox = 327; G.view.oy = 407; } }, name);
    await p.evaluate(pts => { [1, 2, 3].forEach((id, i) => { byId(id).a = [pts[i][0], pts[i][1]]; }); recompute(); commit(); }, pts);
    await sleep(250);
    const info = await p.evaluate(() => {
      const out = []; const C = lpCtx(lpCanvas(G.view, box(), G.fs, PS));
      for (const o of objs.filter(o => o.t == 'Ang')) {
        const q = angLabelPos(o, C);
        out.push({ id: o.id, deg: +(o.v.th * 180 / Math.PI).toFixed(2), lbl: q && [+q.x.toFixed(2), +q.y.toFixed(2)], leader: !!(q && q.leader), cost: q && Math.round(q.cost) });
      }
      return out;
    });
    console.log(name, JSON.stringify(info));
    const r = await p.evaluate(() => { const r = cv.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
    await p.screenshot({ path: S + '/shots/r8-ang-' + tag + '-' + name + '.png', clip: { x: r.x, y: r.y, width: r.w, height: r.h } });
  }
  console.log('errs', JSON.stringify(errs));
  await b.close();
})();
