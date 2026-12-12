// Cảnh phủ nhiều loại đối tượng + nhãn kéo (tl) → tex/scenes/c_*.tex để so với pdfLaTeX thật
const { chromium } = require('playwright');
const fs = require('fs');
const S = process.argv[2], DIST = S + '/build/geometry-studio-dist';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const SCENES = {
  c_lines: { cmds: ['Segment(A,B)', 'Ray(A,C)', 'Vector(B,C)', 'Line(A,B)', 'PerpendicularBisector(B,C)', 'AngleBisector(A,B,C)', 'Midpoint(A,B)'], cfg: { axes: 0, grid: 'none' } },
  c_circles: { cmds: ['Circle(A,B)', 'Circle(C,1.5)', 'Circle(A,B,C)', 'Semicircle(A,B)', 'CircularArc(A,B,C)', 'CircumcircularSector(A,B,C)', 'Center(Circle(A,B,C))'], cfg: { axes: 0, grid: 'none' } },
  c_conics: { cmds: ['Ellipse(A,B,C)', 'Hyperbola(A,B,C)', 'Parabola(C,Line(A,B))', 'Tangent(C,Circle(A,1))'], cfg: { axes: 1, grid: 'none' } },
  c_fn: { cmds: ['u(x)=sin(x)', 'v(x)=x^2-2', 'w(x)=1/x', 'r(x)=sqrt(x+3)', 't(x)=ln(x)', 'e(x)=exp(x)/3'], cfg: { axes: 1, grid: 'li' } },
  c_fn2: { cmds: ['u(x)=x^3-3x', 'Roots(u,-3,3)', 'Extremum(u,-3,3)', 'q(x)=abs(x)', 's(x)=tan(x)'], cfg: { axes: 1, grid: 'dot' } },
  c_trans: { cmds: ['Reflect(C,Line(A,B))', 'Rotate(C,60°,A)', 'Dilate(C,2,A)', 'Translate(C,Vector(A,B))', 'Intersect(Line(A,B),Line(B,C))'], cfg: { axes: 0, grid: 'none' } },
  c_poly: { cmds: ['Polygon(A,B,5)', 'Polyline(A,B,C)', 'Area(Polygon(A,B,C))', 'Angle(A,B,C)', 'Distance(A,B)', 'PerpendicularLine(C,Line(A,B))', 'Slope(Line(A,B))'], cfg: { axes: 0, grid: 'none' } },
  c_tl: { cmds: ['Midpoint(A,B)', 'Segment(A,C)', 'Segment(M,C)', 'Distance(A,B)', 'Circle(A,B,C)'], cfg: { axes: 0, grid: 'none' }, tl: { 1: [-13.3, 0.1], 2: [9, -4.5], 3: [-7, 8], ang0: [6, -2.5], ang1: [-5, 3], ang2: [2.5, 6] } },
  c_tl_ax: { cmds: ['u(x)=sin(x)', 'Midpoint(A,C)'], cfg: { axes: 1, grid: 'li' }, tl: { 1: [-3, 9], 2: [6, 6], 3: [-8, -7] } },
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
    const code = await p.evaluate(([sc]) => {
      const s0 = window.__s0 || (window.__s0 = snap());
      load(s0);
      const log = [];
      for (const c of sc.cmds) { try { runInput(c); } catch (e) { log.push(c + ' => ' + e.message); } }
      recompute();
      if (sc.tl) {
        const angs = objs.filter(o => o.t === 'Ang');
        for (const [k, v] of Object.entries(sc.tl)) {
          const o = /^ang/.test(k) ? angs[+k.slice(3)] : byId(+k);
          if (o) o.s.tl = v;
        }
        // nhãn độ dài và điểm giữa nếu có
        for (const o of objs) if ((o.t === 'Len' || o.t === 'Mid') && !o.s.tl) o.s.tl = [4, 5];
      }
      Object.assign(TZ, { mode: 'auto', font: 'normalsize', fit: false }, sc.cfg);
      return { code: tzGenerate({ ...TZ, wrap: 'tikz' }), log };
    }, [sc]);
    fs.writeFileSync(S + '/tex/scenes/' + name + '.tex', code.code);
    console.log(name, code.code.length, code.log.join(' | '));
  }
  console.log('errs', JSON.stringify(errs));
  await b.close();
})();
