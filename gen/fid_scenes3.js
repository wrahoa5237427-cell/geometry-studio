// Cảnh cho các tính năng mới của v12.1 → tex/scenes/n_*.tex (so với pdfLaTeX thật)
const { chromium } = require('playwright');
const fs = require('fs');
const S = process.argv[2], DIST = S + '/build/geometry-studio-dist';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const SCENES = {
  n_axq1: { cmds: ['u(x)=x^2/2-1'], cfg: { axes: 1, grid: 'li', quad: 'q1', nums: 1 } },
  n_axup: { cmds: ['u(x)=sin(x)'], cfg: { axes: 1, grid: 'li', quad: 'up', nums: 1, pi: 1 } },
  n_axall: { cmds: ['u(x)=x^3/4-x'], cfg: { axes: 1, grid: 'dot', quad: 'all', nums: 1, xs: 2, ys: 1 } },
  n_ineq: { cmds: ['2x+3y>12', 'y>=2x-1', 'x+y<=9'], cfg: { axes: 1, grid: 'li', quad: 'all', nums: 1 } },
  n_integ: { cmds: ['u(x)=x^2-2', 'v(x)=x', 'Integral(u,0,2)', 'IntegralBetween(u,v,-1,2)'], cfg: { axes: 1, grid: 'li', quad: 'all', nums: 1 } },
  n_tan: { cmds: ['u(x)=x^3-3x', 'Tangent(1,u)', 'Tangent(A,u)', 'Tangent(-1.5,u)'], cfg: { axes: 1, grid: 'li', quad: 'all', nums: 1 } },
  n_pst: { cmds: ['Segment(A,B)', 'Midpoint(A,B)', 'Intersect(Line(A,B),Line(B,C))'], cfg: { axes: 0, grid: 'none' }, pst: 1 },
  n_extra1: { cmds: [], cfg: { axes: 0, grid: 'none' }, extra: [['XAlt', [0, 1, 2]], ['XNine', [0, 1, 2]]] },
  n_extra2: { cmds: [], cfg: { axes: 0, grid: 'none' }, extra: [['XIncircle', [0, 1, 2]], ['XExcircle', [0, 1, 2]], ['XEuler', [0, 1, 2]]] },
  n_extra3: { cmds: ['Circle(A,B)', 'Circle(C,3)'], cfg: { axes: 0, grid: 'none' }, extra: [['XRadAx', ['C0', 'C1']], ['XPara', [0, 1, 2]], ['XSquare', [0, 1]]] },
};
(async () => {
  fs.mkdirSync(S + '/tex/scenes', { recursive: true });
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1200, height: 800 } });
  await ctx.route(/fonts\.googleapis\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
  await ctx.route(/fonts\.gstatic\.com/, r => r.abort());
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push('pageerror ' + e.message));
  await p.goto('file://' + DIST + '/index.html'); await sleep(900);
  for (const [name, sc] of Object.entries(SCENES)) {
    const r = await p.evaluate(([sc]) => {
      const s0 = window.__s0 || (window.__s0 = snap());
      load(s0);
      const log = [];
      for (const c of sc.cmds) { try { runInput(c); } catch (e) { log.push(c + ' => ' + e.message); } }
      recompute();
      const pts = objs.filter(o => o.t === 'P'), circs = objs.filter(o => isC(o));
      for (const [id, a] of (sc.extra || [])) {
        try { const args = a.map(x => typeof x === 'number' ? pts[x].id : circs[+String(x).slice(1)].id); EXTRA[id].build(args); } catch (e) { log.push(id + ' => ' + e.message); }
      }
      recompute();
      if (sc.pst) { G.pst = 'hollow'; const ps = objs.filter(o => isP(o)); if (ps[0]) { ps[0].s.pf = '#d02030'; ps[0].s.pk = 1; ps[0].s.pc = '#1030c0'; } if (ps[1]) { ps[1].s.lc = '#108040'; ps[1].s.pk = 0; } if (ps[2]) { ps[2].s.pf = '#ffffff'; } }
      Object.assign(TZ, { mode: 'auto', font: 'normalsize', fit: false }, sc.cfg);
      return { code: tzGenerate({ ...TZ, wrap: 'tikz' }), log, n: objs.length };
    }, [sc]);
    fs.writeFileSync(S + '/tex/scenes/' + name + '.tex', r.code);
    console.log(name, r.code.length, 'objs', r.n, r.log.join(' | '));
  }
  console.log('errs', JSON.stringify(errs));
  await b.close();
})();
